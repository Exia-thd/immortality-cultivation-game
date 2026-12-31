import * as THREE from 'three';
import { sharedStyleUniforms } from '../stylizedShaders';
import { applyStonePaint } from './stonePaint';
import { castInLayers } from './sunCascades';

const CELL = 256;
const GRID = 5;
const ATLAS = CELL * GRID;

interface ImpostorCell {
  index: number;
  /** Half width and height of the captured square, in prototype units. */
  half: number;
  centerY: number;
}

export interface FloraImpostors {
  material: THREE.Material;
  shadowMaterial: THREE.Material;
  geometry: THREE.BufferGeometry;
  cells: ReadonlyMap<string, ImpostorCell>;
  /** xy: player position on the ground, z: radius that shows full meshes, w: flora chunk size. */
  nearZone: THREE.Vector4;
  dispose: () => void;
}

/**
 * Photographs each tree and rock once into an atlas. Every distant plant of the zone is then two
 * crossed cards in one instanced draw call instead of a full photogrammetry mesh.
 */
export function createFloraImpostors(
  renderer: THREE.WebGLRenderer,
  keys: readonly string[],
  resolvePrototype: (key: string) => THREE.Object3D | null,
  isPlant: (key: string) => boolean
): FloraImpostors {
  const target = new THREE.WebGLRenderTarget(ATLAS, ATLAS, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  target.texture.anisotropy = 2;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const cells = new Map<string, ImpostorCell>();
  const flatMaterials: THREE.Material[] = [];

  const saved = {
    target: renderer.getRenderTarget(),
    autoClear: renderer.autoClear,
    color: renderer.getClearColor(new THREE.Color()),
    alpha: renderer.getClearAlpha(),
    shadows: renderer.shadowMap.autoUpdate,
  };
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.clear();

  for (const key of keys) {
    if (cells.size >= GRID * GRID) break;
    const proto = resolvePrototype(key);
    if (!proto) continue;
    proto.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const flat = (m: THREE.Material): THREE.Material => {
        const src = m as THREE.MeshStandardMaterial;
        const out = new THREE.MeshBasicMaterial({
          map: src.map ?? null,
          color: src.color,
          alphaTest: src.alphaTest,
          vertexColors: src.vertexColors,
          side: THREE.DoubleSide,
          fog: false,
        });
        if (src.userData.stonePaint) applyStonePaint(out, false);
        flatMaterials.push(out);
        return out;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(flat) : flat(mesh.material);
    });
    proto.updateMatrixWorld(true);
    box.setFromObject(proto);
    if (box.isEmpty()) continue;
    box.getSize(size);
    box.getCenter(centre);
    const half = Math.max(size.x, size.z, size.y) * 0.51;
    camera.left = camera.bottom = -half;
    camera.right = camera.top = half;
    camera.position.set(centre.x, centre.y, centre.z + half * 2 + 1);
    camera.far = half * 6 + 2;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const index = cells.size;
    target.viewport.set((index % GRID) * CELL, Math.floor(index / GRID) * CELL, CELL, CELL);
    renderer.setRenderTarget(target);
    scene.add(proto);
    renderer.render(scene, camera);
    scene.remove(proto);
    cells.set(key, { index, half, centerY: centre.y });
  }

  target.viewport.set(0, 0, ATLAS, ATLAS);
  renderer.setRenderTarget(saved.target);
  renderer.setClearColor(saved.color, saved.alpha);
  renderer.autoClear = saved.autoClear;
  renderer.shadowMap.autoUpdate = saved.shadows;
  for (const m of flatMaterials) m.dispose();

  // Two crossed unit cards. Normals lean upward so the cards catch light like a canopy, not a wall.
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const [i, angle] of [0, Math.PI / 2].entries()) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const x = u * 2 - 1;
      positions.push(x * c, v * 2 - 1, x * s);
      const n = new THREE.Vector3(x * c * 0.6, 0.8, x * s * 0.6).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(u, v);
    }
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const nearZone = new THREE.Vector4(0, 0, 0, 100);
  const material = new THREE.MeshStandardMaterial({ map: target.texture, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNearZone = { value: nearZone };
    shader.uniforms.uFoliageTint = sharedStyleUniforms.uFoliageTint;
    shader.uniforms.uFoliageTintAmount = sharedStyleUniforms.uFoliageTintAmount;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCell;\nuniform vec4 uNearZone;\nvarying float vPlant;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vMapUv = (vec2(mod(aCell.x, ${GRID}.0), floor(aCell.x / ${GRID}.0)) + clamp(uv, 0.004, 0.996)) / ${GRID}.0;
        vPlant = aCell.y;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Same chunk test as ProgressiveChunkedFlora: collapse the card where the real mesh stands.
        vec2 chunkCentre = (floor(instanceMatrix[3].xz / uNearZone.w) + 0.5) * uNearZone.w;
        if (distance(chunkCentre, uNearZone.xy) <= uNearZone.z) transformed = vec3(0.0);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uFoliageTint;\nuniform float uFoliageTintAmount;\nvarying float vPlant;')
      .replace(
        '#include <map_fragment>',
        `vec4 cardTexel = texture2D(map, vMapUv);
        // Mip levels blend with transparent black; dividing by alpha restores the leaf colour.
        diffuseColor = vec4(cardTexel.rgb / max(cardTexel.a, 0.05), cardTexel.a);
        float cardLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = mix(diffuseColor.rgb, uFoliageTint * (0.35 + cardLum * 2.2), uFoliageTintAmount * vPlant);`
      )
      // Both faces keep the upward normal.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  material.customProgramCacheKey = () => 'flora-impostor';

  // Casts for near plants too, so this one never collapses a card.
  const shadowMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: target.texture, alphaTest: 0.32, side: THREE.DoubleSide });
  shadowMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vMapUv = (vec2(mod(aCell.x, ${GRID}.0), floor(aCell.x / ${GRID}.0)) + clamp(uv, 0.004, 0.996)) / ${GRID}.0;`
      );
  };
  shadowMaterial.customProgramCacheKey = () => 'flora-impostor-shadow';

  const flags = new Map<string, ImpostorCell>(cells);
  for (const key of flags.keys()) plantFlags.set(key, isPlant(key) ? 1 : 0);

  return {
    material,
    shadowMaterial,
    geometry,
    cells,
    nearZone,
    dispose: () => {
      target.dispose();
      material.dispose();
      shadowMaterial.dispose();
      geometry.dispose();
    },
  };
}

const plantFlags = new Map<string, number>();

export interface ImpostorPlacement {
  key: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
}

/** One instanced mesh holding the card of every plant in the zone. */
export function buildImpostorField(impostors: FloraImpostors, placements: readonly ImpostorPlacement[]): THREE.InstancedMesh | null {
  const list = placements.filter((p) => impostors.cells.has(p.key));
  if (list.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.index = impostors.geometry.index;
  for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, impostors.geometry.getAttribute(name));
  const cell = new Float32Array(list.length * 2);
  const mesh = new THREE.InstancedMesh(geometry, impostors.material, list.length);
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  list.forEach((p, i) => {
    const c = impostors.cells.get(p.key)!;
    const r = c.half * p.scale;
    matrix.compose(new THREE.Vector3(p.x, p.y + c.centerY * p.scale, p.z), quat.setFromAxisAngle(up, p.rotY), new THREE.Vector3(r, r, r));
    mesh.setMatrixAt(i, matrix);
    cell[i * 2] = c.index;
    cell[i * 2 + 1] = plantFlags.get(p.key) ?? 0;
  });
  geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
  mesh.castShadow = true;
  mesh.customDepthMaterial = impostors.shadowMaterial;
  castInLayers(mesh, [1, 2]);
  mesh.receiveShadow = false;
  // Always in view, yet still asked about by the shadow layers, which skip meshes that are never culled.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return mesh;
}
