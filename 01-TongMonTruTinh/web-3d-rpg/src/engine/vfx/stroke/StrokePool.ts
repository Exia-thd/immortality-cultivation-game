import * as THREE from 'three';
import { strokeRandom } from './palette';
import { createArcMaterial, createLinkMaterial, createRingMaterial, createStripMaterial, LINK_BENDS, setStrokeColor } from './strokeMaterials';

export interface ArcOptions {
  origin: THREE.Vector3;
  yaw: number;
  color: number;
  radius: number;
  /** Swing in radians: 0 is straight ahead, positive is the wielder's left. */
  from: number;
  to: number;
  /** Tilt of the swing plane; positive lifts its left side. */
  roll?: number;
  /** Tips the front of the plane up (positive) or down. */
  pitch?: number;
  height?: number;
  /** Width: 0 reaches the hilt, 1 is a hairline. */
  inner?: number;
  delay?: number;
  /** Seconds the blade needs for the swing. */
  sweep?: number;
  fade?: number;
  glow?: number;
  /** 0 smooth, 1 dry brush. */
  dry?: number;
  /** Forward drift in m/s. */
  drift?: number;
  order?: number;
}

export interface RingOptions {
  center: THREE.Vector3;
  radius: number;
  color: number;
  duration?: number;
  delay?: number;
  glow?: number;
  width?: number;
  start?: number;
}

export interface StripOptions {
  origin: THREE.Vector3;
  yaw: number;
  length: number;
  width: number;
  color: number;
  sweep?: number;
  hold?: number;
  fade?: number;
  delay?: number;
  glow?: number;
  /** 1: jagged crack, 0: clean cut. */
  jagged?: number;
}

export interface LinkOptions {
  from: THREE.Vector3;
  to: THREE.Vector3;
  color: number;
  /** Half width in metres at the start; `taper` is the share left at the end. */
  width: number;
  taper?: number;
  /** Sideways reach of the corners in metres: lightning. */
  jag?: number;
  /** Radius of a coil in metres: vines, ribbons of water, smoke. */
  wave?: number;
  turns?: number;
  /** Height of the arc between the two points. */
  bow?: number;
  sweep?: number;
  hold?: number;
  fade?: number;
  delay?: number;
  glow?: number;
  order?: number;
  /** Lines with the same seed take the same path, e.g. a colour over its ink. */
  seed?: number;
  /** The start follows the end instead of dissolving in place. */
  follow?: boolean;
}

type GroundFn = (x: number, z: number) => number;

interface Item {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  busy: boolean;
  held: boolean;
  time: number;
  duration: number;
  step: (t: number, dt: number) => void;
}

const ARC_STEPS = 48;
const RING_STEPS = 40;
const RING_BANDS = 4;
const STRIP_STEPS = 24;
const LIFT = 0.09;

/** Flat grid with uv; positions are filled in later. */
function grid(cols: number, rows: number): THREE.BufferGeometry {
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) uv.push(i / cols, j / rows);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = a + rows + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((uv.length / 2) * 3), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

const easeOut = (t: number): number => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3);

/** Reused meshes for blade arcs, ground rings and ground cuts. The oldest one is taken over when all are busy. */
export class StrokePool {
  readonly root = new THREE.Group();
  private readonly arcs: Item[] = [];
  private readonly rings: Item[] = [];
  private readonly strips: Item[] = [];
  private readonly links: Item[] = [];
  private readonly all: Item[] = [];

  constructor(private readonly groundY: GroundFn) {
    this.root.name = 'StrokePool';
    const arcGeo = grid(ARC_STEPS, 1);
    for (let i = 0; i < 18; i++) this.arcs.push(this.add(arcGeo, createArcMaterial()));
    for (let i = 0; i < 14; i++) this.rings.push(this.add(grid(RING_STEPS, RING_BANDS), createRingMaterial()));
    for (let i = 0; i < 12; i++) this.strips.push(this.add(grid(STRIP_STEPS, 2), createStripMaterial()));
    const linkGeo = grid(LINK_BENDS * 2, 2);
    for (let i = 0; i < 28; i++) this.links.push(this.add(linkGeo, createLinkMaterial()));
  }

  get active(): number {
    return this.all.filter((i) => i.busy).length;
  }

  private add(geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial): Item {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.rotation.order = 'YXZ';
    this.root.add(mesh);
    const item: Item = { mesh, mat, busy: false, held: false, time: 0, duration: 0, step: () => undefined };
    this.all.push(item);
    return item;
  }

  private take(items: Item[], delay: number, duration: number, step: Item['step']): Item {
    let item = items.find((i) => !i.busy);
    if (!item) {
      const free = items.filter((i) => !i.held);
      item = (free.length ? free : items).reduce((a, b) => (b.time / b.duration > a.time / a.duration ? b : a));
      if (item.held) this.release(item.mesh);
    }
    item.busy = true;
    item.held = false;
    item.time = -delay;
    item.duration = duration;
    item.step = step;
    item.mat.uniforms.uSeed.value = strokeRandom();
    item.mesh.visible = delay <= 0;
    return item;
  }

  arc(o: ArcOptions): void {
    const sweep = o.sweep ?? 0.12;
    const fade = o.fade ?? 0.2;
    const forward = new THREE.Vector3(Math.sin(o.yaw), 0, Math.cos(o.yaw)).multiplyScalar(o.drift ?? 0);
    const item = this.take(this.arcs, o.delay ?? 0, sweep + fade, (t, dt) => {
      const u = item.mat.uniforms;
      const past = Math.max(0, (t - sweep * 0.7) / (fade + sweep * 0.3));
      u.uHead.value = easeOut(t / sweep) * 1.06;
      u.uTail.value = past * past - 0.55 * (1 - past);
      u.uErode.value = past * past * 1.1;
      item.mesh.position.addScaledVector(forward, dt);
    });
    this.poseArc(item, o);
    item.step(0, 0);
  }

  /** A crescent that stays until `release`; used by flying blade waves. */
  heldArc(o: Omit<ArcOptions, 'origin' | 'yaw'>): THREE.Mesh {
    const item = this.take(this.arcs, 0, 1e6, () => {
      item.mat.uniforms.uSeed.value = (item.time * 1.7) % 1;
    });
    item.held = true;
    this.poseArc(item, { ...o, origin: new THREE.Vector3(), yaw: 0 });
    const u = item.mat.uniforms;
    u.uHead.value = 1.06;
    u.uTail.value = -0.55;
    u.uErode.value = 0.12;
    return item.mesh;
  }

  release(mesh: THREE.Object3D): void {
    const item = this.all.find((i) => i.mesh === mesh);
    if (!item) return;
    item.busy = false;
    item.held = false;
    mesh.visible = false;
    if (mesh.parent !== this.root) this.root.add(mesh);
  }

  private poseArc(item: Item, o: ArcOptions): void {
    const u = item.mat.uniforms;
    u.uFrom.value = o.from;
    u.uTo.value = o.to;
    u.uRadius.value = o.radius;
    u.uInner.value = o.inner ?? 0.42;
    u.uDry.value = o.dry ?? 0.12;
    u.uFloor.value = item.held ? -1e5 : o.origin.y + LIFT;
    setStrokeColor(item.mat, o.color, o.glow ?? 1);
    item.mesh.position.set(o.origin.x, o.origin.y + (o.height ?? 0), o.origin.z);
    item.mesh.rotation.set(-(o.pitch ?? 0), o.yaw, o.roll ?? 0);
    item.mesh.renderOrder = o.order ?? 5;
  }

  ring(o: RingOptions): void {
    const duration = o.duration ?? 0.5;
    const start = o.start ?? 0.12;
    const width = o.width ?? 0.22;
    const item = this.take(this.rings, o.delay ?? 0, duration, (t) => {
      const k = t / duration;
      const u = item.mat.uniforms;
      u.uFront.value = start + (0.95 - start) * easeOut(k * 1.1);
      u.uWidth.value = width * (1 - k * 0.6);
      u.uErode.value = Math.pow(k, 1.6) * 1.25;
    });
    setStrokeColor(item.mat, o.color, o.glow ?? 1);
    item.mesh.position.set(o.center.x, 0, o.center.z);
    item.mesh.renderOrder = 3;
    const pos = item.mesh.geometry.attributes.position as THREE.BufferAttribute;
    let v = 0;
    for (let i = 0; i <= RING_STEPS; i++) {
      const a = (i / RING_STEPS) * Math.PI * 2;
      for (let j = 0; j <= RING_BANDS; j++) {
        const r = (j / RING_BANDS) * o.radius;
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r;
        pos.setXYZ(v++, x, this.groundY(o.center.x + x, o.center.z + z) + LIFT, z);
      }
    }
    pos.needsUpdate = true;
    item.step(0, 0);
  }

  strip(o: StripOptions): void {
    const sweep = o.sweep ?? 0.16;
    const hold = o.hold ?? 0.2;
    const fade = o.fade ?? 0.45;
    const item = this.take(this.strips, o.delay ?? 0, sweep + hold + fade, (t) => {
      const u = item.mat.uniforms;
      u.uHead.value = easeOut(t / sweep) * 1.2;
      u.uErode.value = Math.pow(Math.max(0, (t - sweep - hold) / fade), 1.3) * 1.9;
    });
    setStrokeColor(item.mat, o.color, o.glow ?? 1);
    item.mat.uniforms.uLength.value = o.length;
    item.mat.uniforms.uJagged.value = o.jagged ?? 1;
    item.mesh.position.set(o.origin.x, 0, o.origin.z);
    // Solid ink lies under the colour.
    item.mesh.renderOrder = o.glow === 0 ? 1.5 : 2;
    const pos = item.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const sin = Math.sin(o.yaw);
    const cos = Math.cos(o.yaw);
    let v = 0;
    for (let i = 0; i <= STRIP_STEPS; i++) {
      const f = (i / STRIP_STEPS) * o.length;
      for (let j = 0; j <= 2; j++) {
        const s = (j / 2 - 0.5) * o.width;
        const x = sin * f + cos * s;
        const z = cos * f - sin * s;
        pos.setXYZ(v++, x, this.groundY(o.origin.x + x, o.origin.z + z) + LIFT, z);
      }
    }
    pos.needsUpdate = true;
    item.step(0, 0);
  }

  link(o: LinkOptions): void {
    const sweep = o.sweep ?? 0.08;
    const hold = o.hold ?? 0.1;
    const fade = o.fade ?? 0.18;
    const seed = o.seed ?? strokeRandom();
    let flickers = 0;
    const item = this.take(this.links, o.delay ?? 0, sweep + hold + fade, (t) => {
      const u = item.mat.uniforms;
      const out = Math.max(0, (t - sweep - hold) / fade);
      u.uHead.value = easeOut(t / sweep) * 1.1;
      u.uTail.value = o.follow ? out * 1.1 - 0.13 : -0.13;
      u.uErode.value = o.follow ? out * 0.4 : Math.pow(out, 1.2) * 1.5;
      // Lightning jumps to a new path a few times while it lasts.
      if (o.jag && t > sweep + flickers * 0.07) {
        flickers++;
        u.uSeed.value = (seed + flickers * 0.618) % 1;
      }
    });
    const u = item.mat.uniforms;
    setStrokeColor(item.mat, o.color, o.glow ?? 1);
    u.uSeed.value = seed;
    u.uA.value.copy(o.from);
    u.uB.value.copy(o.to);
    u.uWidth.value = o.width;
    u.uTaper.value.set(1, o.taper ?? 0.3);
    u.uJag.value = o.jag ?? 0;
    u.uWave.value = o.wave ?? 0;
    u.uTurns.value = o.turns ?? 2;
    u.uBow.value = o.bow ?? 0;
    item.mesh.renderOrder = o.order ?? 5;
    item.step(0, 0);
  }

  update(dt: number): void {
    for (const item of this.all) {
      if (!item.busy) continue;
      item.time += dt;
      if (item.time < 0) continue;
      if (item.time >= item.duration) {
        this.release(item.mesh);
        continue;
      }
      item.mesh.visible = true;
      item.step(item.time, dt);
    }
  }

  clear(): void {
    for (const item of this.all) if (item.busy) this.release(item.mesh);
  }
}
