import * as THREE from 'three';
import type { GraphicsQualityPreset } from '../worldTypes';

/** Must match the cascade count in the light shader, see `installAtmosphere`. */
export const SUN_CASCADES = 3;

interface CascadeSpec {
  /** Half the width of the shadow box around the player, in metres. */
  span: number;
  /** How far the light stands back; the box reaches twice as deep. */
  reach: number;
  /** Casters with a smaller bounding radius are left out. */
  minRadius: number;
  bias: number;
  normalBias: number;
}

const SPECS: readonly CascadeSpec[] = [
  { span: 20, reach: 115, minRadius: 0, bias: -0.00028, normalBias: 0.032 },
  { span: 90, reach: 260, minRadius: 0.7, bias: -0.0005, normalBias: 0.12 },
  { span: 350, reach: 700, minRadius: 2.5, bias: -0.0007, normalBias: 0.5 },
];

/** The farthest layer is redrawn after this much walking, and now and then for things that streamed in. */
export const FAR_STEP = 12;
export const FAR_SECONDS = 2;

/** Sets the shadow layers an object is drawn into. Without it every layer takes it, if it is large enough. */
export function castInLayers(o: THREE.Object3D, layers: readonly number[]): void {
  o.userData.shadowLayers = layers;
}

export function castsIn(o: THREE.Object3D, layer: number, minRadius: number, radius: number): boolean {
  const only = o.userData.shadowLayers as readonly number[] | undefined;
  return only ? only.includes(layer) : radius >= minRadius;
}

/** The shadow pass asks its frustum about every caster, which makes it the place to pick casters per layer. */
class CasterFrustum extends THREE.Frustum {
  private readonly sphere = new THREE.Sphere();

  constructor(private readonly layer: number, private readonly minRadius: number) {
    super();
  }

  override intersectsObject(object: THREE.Object3D): boolean {
    const mesh = object as THREE.Mesh & { boundingSphere?: THREE.Sphere | null; computeBoundingSphere?: () => void };
    if (mesh.boundingSphere !== undefined) {
      if (mesh.boundingSphere === null) mesh.computeBoundingSphere?.();
      if (!mesh.boundingSphere) return true;
      this.sphere.copy(mesh.boundingSphere);
    } else {
      if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
      this.sphere.copy(mesh.geometry.boundingSphere!);
    }
    this.sphere.applyMatrix4(mesh.matrixWorld);
    return castsIn(object, this.layer, this.minRadius, this.sphere.radius) && this.intersectsSphere(this.sphere);
  }
}

const right = new THREE.Vector3();
const up = new THREE.Vector3();

/**
 * Moves `centre` onto the grid of shadow texels as the light sees them. Without this the edges of all
 * shadows crawl while the player walks. `toSun` is a unit vector.
 */
export function snapToTexels(centre: THREE.Vector3, toSun: THREE.Vector3, texel: number, out: THREE.Vector3): THREE.Vector3 {
  right.set(0, 1, 0).cross(toSun).normalize();
  up.crossVectors(toSun, right);
  const r = centre.dot(right);
  const u = centre.dot(up);
  return out
    .copy(centre)
    .addScaledVector(right, Math.round(r / texel) * texel - r)
    .addScaledVector(up, Math.round(u / texel) * texel - u);
}

export interface FarLayerState {
  moved: number;
  seconds: number;
  sunMoved: boolean;
}

export const farLayerDue = (s: FarLayerState): boolean => s.sunMoved || s.moved >= FAR_STEP || s.seconds >= FAR_SECONDS;

const MAP_SIZE: Record<GraphicsQualityPreset, readonly number[]> = {
  fast: [1024, 1024, 1024],
  balanced: [2048, 2048, 2048],
  ultra: [3072, 2048, 3072],
};

/**
 * One sun, three shadow layers around the player: crisp, middle and far. The first light shines; the
 * other two are black and only carry their shadow maps, which the shared light shader reads.
 */
export class SunCascades {
  readonly sun: THREE.DirectionalLight;
  private readonly lights: THREE.DirectionalLight[];
  private readonly toSun = new THREE.Vector3(0, 1, 0);
  private readonly lastSun = new THREE.Vector3();
  private readonly farAt = new THREE.Vector3(Infinity, 0, 0);
  private farAge = 0;
  private frame = 0;
  private enabled = true;

  constructor(parent: THREE.Object3D, color: THREE.ColorRepresentation, intensity: number) {
    this.lights = SPECS.map((spec, layer) => {
      const light = new THREE.DirectionalLight(layer === 0 ? color : 0x000000, layer === 0 ? intensity : 0);
      light.name = `Sun${layer}`;
      light.castShadow = true;
      const { shadow } = light;
      shadow.camera.left = shadow.camera.bottom = -spec.span;
      shadow.camera.right = shadow.camera.top = spec.span;
      shadow.camera.near = 1;
      shadow.camera.far = spec.reach * 2;
      shadow.camera.updateProjectionMatrix();
      shadow.bias = spec.bias;
      shadow.normalBias = spec.normalBias;
      shadow.mapSize.setScalar(MAP_SIZE.balanced[layer]);
      shadow.autoUpdate = layer === 0;
      shadow.needsUpdate = true;
      (shadow as unknown as { _frustum: THREE.Frustum })._frustum = new CasterFrustum(layer, spec.minRadius);
      parent.add(light, light.target);
      return light;
    });
    this.sun = this.lights[0];
  }

  /** `sunOffset` points from the player to the sun, in any length. */
  update(player: THREE.Vector3, sunOffset: THREE.Vector3, dt: number): void {
    if (!this.enabled) return;
    this.toSun.copy(sunOffset).normalize();
    const sunMoved = this.toSun.distanceToSquared(this.lastSun) > 1e-6;
    this.lastSun.copy(this.toSun);
    this.frame++;
    this.farAge += dt;
    this.place(0, player);
    if (sunMoved || this.frame % 2 === 0) this.redraw(1, player);
    if (farLayerDue({ moved: this.farAt.distanceTo(player), seconds: this.farAge, sunMoved })) {
      this.redraw(2, player);
      this.farAt.copy(player);
      this.farAge = 0;
    }
  }

  private redraw(layer: number, player: THREE.Vector3): void {
    this.place(layer, player);
    this.lights[layer].shadow.needsUpdate = true;
  }

  private place(layer: number, player: THREE.Vector3): void {
    const light = this.lights[layer];
    const { span, reach } = SPECS[layer];
    snapToTexels(player, this.toSun, (span * 2) / light.shadow.mapSize.x, light.target.position);
    light.position.copy(light.target.position).addScaledVector(this.toSun, reach);
  }

  setQuality(quality: GraphicsQualityPreset): void {
    this.enabled = quality !== 'fast';
    this.lights.forEach((light, layer) => {
      const size = MAP_SIZE[quality][layer];
      if (!this.enabled || light.shadow.mapSize.x !== size) this.release(light);
      light.shadow.mapSize.setScalar(size);
      light.shadow.needsUpdate = true;
    });
    this.farAt.setX(Infinity);
  }

  private release(light: THREE.DirectionalLight): void {
    light.shadow.map?.dispose();
    light.shadow.map = null;
  }

  dispose(): void {
    for (const light of this.lights) {
      this.release(light);
      light.dispose();
    }
  }
}
