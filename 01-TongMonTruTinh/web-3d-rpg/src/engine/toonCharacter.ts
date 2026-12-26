import * as THREE from 'three';
import { atmosphereUniforms } from './atmosphere';
import { useRestBounds } from './rigClone';

export type ToonRole = 'body' | 'hair' | 'face' | 'flat';

/** Chooses how a character material reacts to light, from the material names used by VRM and Sketchfab rigs. */
export function classifyToonRole(materialName: string): ToonRole {
  const n = materialName.toLowerCase();
  if (/eye|iris|pupil|brow|lash|mouth|teeth|tooth|tongue|highlight/.test(n)) return 'flat';
  if (/hair|bangs|ponytail|ahoge/.test(n)) return 'hair';
  if (/face|head_skin|facial/.test(n)) return 'face';
  return 'body';
}

const EFFECT_NAME = /fire|flame|glow|aura|effect|halo/i;

function isToonable(m: THREE.Material): boolean {
  return !EFFECT_NAME.test(m.name) && m.blending !== THREE.AdditiveBlending;
}

export function isToonMaterial(m: THREE.Material): boolean {
  return Boolean(m.defines?.TOON_CHARACTER);
}

export interface ToonOptions {
  rimStrength?: number;
  role?: ToonRole;
  /** Local axis the rig faces (+1 or -1 on Z). Only used by skinned face materials. */
  faceAxis?: 1 | -1;
}

/**
 * Turns a standard material into the shared character look: three-step light ramp, tinted shadow
 * side, hard rim, hair highlight and even face light. The shading itself lives in `atmosphere.ts`;
 * defines select it, so characters with the same feature set share one shader program.
 */
export function applyToonCharacterShader(material: THREE.MeshStandardMaterial, options: ToonOptions = {}): void {
  const role = options.role ?? classifyToonRole(material.name);
  const defines: Record<string, string> = { ...material.defines, TOON_CHARACTER: (options.rimStrength ?? 0.3).toFixed(2) };
  if (role === 'flat') defines.TOON_FLAT = '';
  if (role === 'hair') defines.TOON_HAIR = '';
  if (role === 'face' && options.faceAxis) defines.TOON_FACE = options.faceAxis.toFixed(1);
  material.defines = defines;
  material.metalness = Math.min(material.metalness, 0.35);
  material.userData.toonRole = role;
  material.needsUpdate = true;
}

/** Unlit VRM (MToon export) material → standard material, so every hero reacts to the same light. */
export function toLitMaterial(basic: THREE.MeshBasicMaterial): THREE.MeshStandardMaterial {
  const std = new THREE.MeshStandardMaterial({
    name: basic.name,
    map: basic.map,
    color: basic.color,
    alphaMap: basic.alphaMap,
    alphaTest: basic.alphaTest,
    transparent: basic.transparent,
    opacity: basic.opacity,
    side: basic.side,
    depthWrite: basic.depthWrite,
    vertexColors: basic.vertexColors,
    roughness: 0.82,
    metalness: 0,
  });
  return std;
}

/** Applies the toon look to one character mesh, converting unlit materials on the way. */
export function toonifyCharacterMesh(mesh: THREE.Mesh, rimStrength: number, faceAxis: 1 | -1): void {
  const convert = (m: THREE.Material): THREE.Material => {
    if (!isToonable(m)) return m;
    let std: THREE.MeshStandardMaterial;
    if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) std = toLitMaterial(m as THREE.MeshBasicMaterial);
    else if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) std = m as THREE.MeshStandardMaterial;
    else return m;
    const skinned = (mesh as THREE.SkinnedMesh).isSkinnedMesh;
    applyToonCharacterShader(std, { rimStrength, faceAxis: skinned ? faceAxis : undefined });
    return std;
  };
  mesh.material = Array.isArray(mesh.material) ? mesh.material.map(convert) : convert(mesh.material);
  const roles = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => m.userData.toonRole as ToonRole);
  // Hair and chin shadows on a face read as dirt in a toon style.
  if (roles.every((r) => r === 'face' || r === 'flat')) mesh.receiveShadow = false;
}

// --- Ink outline --------------------------------------------------------------------------------------

const OUTLINE_NAME = 'ToonOutline';
const OUTLINE_RANGE = 60;

const outlineVertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vec3 nView = normalize( normalMatrix * objectNormal );
  // Constant width on screen up close, capped in metres so distant figures do not turn black.
  float width = clamp( - mvPosition.z * 0.0019, 0.0022, 0.016 );
  mvPosition.xyz += nView * width;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;
const outlineFragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform vec3 uInk;
void main() {
  gl_FragColor = vec4( uInk * ( 0.4 + toonAmbient ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

let outlineShared: THREE.ShaderMaterial | null = null;

/** One ink material for every character in the game. */
function outlineMaterial(): THREE.ShaderMaterial {
  outlineShared ??= new THREE.ShaderMaterial({
    name: OUTLINE_NAME,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...atmosphereUniforms,
      uInk: { value: new THREE.Color(0x1d1622) },
    },
    vertexShader: outlineVertex,
    fragmentShader: outlineFragment,
    side: THREE.BackSide,
    fog: true,
  });
  return outlineShared;
}

export function isOutlineMesh(obj: THREE.Object3D): boolean {
  return obj.name === OUTLINE_NAME;
}

/** Hulls reference their character through `parent`, so only weak references may be kept globally. */
const outlinedRoots = new Set<WeakRef<THREE.Object3D>>();
const hullsByRoot = new WeakMap<THREE.Object3D, THREE.Object3D[]>();

interface HullBatch {
  /** Traversal index of one source mesh; its clone supplies skeleton, bind matrix and parent. */
  anchor: number;
  members: number[];
  geometry: THREE.BufferGeometry;
}

/** Hull geometry per loaded model, shared by all of its clones. */
const batchesByModel = new WeakMap<THREE.Object3D, HullBatch[]>();

/** Frees the outline meshes baked for a character model that leaves the asset cache. */
export function disposeOutlineBatches(model: THREE.Object3D): void {
  for (const batch of batchesByModel.get(model) ?? []) batch.geometry.dispose();
  batchesByModel.delete(model);
}

function characterMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !isOutlineMesh(o)) out.push(o as THREE.Mesh);
  });
  return out;
}

function canOutline(mesh: THREE.Mesh): boolean {
  if (Array.isArray(mesh.material)) return false;
  const m = mesh.material;
  const attrs = mesh.geometry.attributes;
  return isToonMaterial(m) && !m.transparent && m.userData.toonRole !== 'flat' && Boolean(attrs.normal && attrs.uv);
}

/** Copies the attributes an outline needs into one float geometry, whatever their packed source format. */
function mergeHullGeometry(meshes: readonly THREE.Mesh[], skinned: boolean): THREE.BufferGeometry {
  const layout: Array<[name: string, size: number]> = [['position', 3], ['normal', 3]];
  if (skinned) layout.push(['skinIndex', 4], ['skinWeight', 4]);
  const total = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
  const merged = new THREE.BufferGeometry();
  for (const [name, size] of layout) {
    const data = name === 'skinIndex' ? new Uint16Array(total * size) : new Float32Array(total * size);
    let at = 0;
    for (const mesh of meshes) {
      const src = mesh.geometry.getAttribute(name);
      for (let i = 0; i < src.count; i++) for (let c = 0; c < size; c++) data[at++] = src.getComponent(i, c);
    }
    merged.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  const index: number[] = [];
  let base = 0;
  for (const mesh of meshes) {
    const src = mesh.geometry.index;
    const uv = mesh.geometry.attributes.uv;
    const alphaAt = readAlpha(mesh.material as THREE.MeshStandardMaterial);
    const corners = src ? src.count : mesh.geometry.attributes.position.count;
    for (let i = 0; i + 2 < corners; i += 3) {
      const tri = [0, 1, 2].map((k) => (src ? src.getX(i + k) : i + k));
      if (alphaAt) {
        // Drop the see-through parts of hair and lace; the hull has no texture to cut them out later.
        const u = (uv.getX(tri[0]) + uv.getX(tri[1]) + uv.getX(tri[2])) / 3;
        const v = (uv.getY(tri[0]) + uv.getY(tri[1]) + uv.getY(tri[2])) / 3;
        if (alphaAt(u, v) < 0.45) continue;
      }
      index.push(tri[0] + base, tri[1] + base, tri[2] + base);
    }
    base += mesh.geometry.attributes.position.count;
  }
  merged.setIndex(index);
  return merged;
}

const alphaReaders = new WeakMap<THREE.Texture, (u: number, v: number) => number>();

/** Alpha lookup for cut-out materials, from a small copy of the texture. */
function readAlpha(mat: THREE.MeshStandardMaterial): ((u: number, v: number) => number) | null {
  if (mat.alphaTest <= 0 || !mat.map?.image || typeof document === 'undefined') return null;
  const cached = alphaReaders.get(mat.map);
  if (cached) return cached;
  const n = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(mat.map.image as CanvasImageSource, 0, 0, n, n);
  const pixels = ctx.getImageData(0, 0, n, n).data;
  const flip = mat.map.flipY;
  const wrap = (t: number): number => Math.min(n - 1, Math.floor((t - Math.floor(t)) * n));
  const reader = (u: number, v: number): number => pixels[(wrap(flip ? 1 - v : v) * n + wrap(u)) * 4 + 3] / 255;
  alphaReaders.set(mat.map, reader);
  return reader;
}

function buildHullBatches(model: THREE.Object3D): HullBatch[] {
  model.updateMatrixWorld(true);
  const groups = new Map<string, number[]>();
  const meshes = characterMeshes(model);
  meshes.forEach((mesh, i) => {
    if (!canOutline(mesh)) return;
    const skin = (mesh as THREE.SkinnedMesh).isSkinnedMesh ? (mesh as THREE.SkinnedMesh) : null;
    // Rigid parts hang from different bones, so only skinned parts on the same skeleton can merge.
    const rig = skin ? `${skin.skeleton.bones.map((b) => b.uuid).join()}|${skin.bindMatrix.elements.join()}|${mesh.matrixWorld.elements.join()}` : mesh.uuid;
    groups.set(rig, [...(groups.get(rig) ?? []), i]);
  });
  return [...groups.values()].map((members) => {
    const parts = members.map((i) => meshes[i]);
    return {
      anchor: members[0],
      members,
      geometry: mergeHullGeometry(parts, (parts[0] as THREE.SkinnedMesh).isSkinnedMesh),
    };
  });
}

/**
 * Adds an ink outline to a cloned character: an inverted hull with all parts merged, so a hero made
 * of twenty materials costs one or two extra draws. The hull also casts the shadow for its parts.
 */
export function addCharacterOutline(clone: THREE.Object3D, model: THREE.Object3D): void {
  let batches = batchesByModel.get(model);
  if (!batches) {
    batches = buildHullBatches(model);
    batchesByModel.set(model, batches);
  }
  const meshes = characterMeshes(clone);
  const hulls: THREE.Object3D[] = [];
  for (const batch of batches) {
    const anchor = meshes[batch.anchor];
    if (!anchor) continue;
    let hull: THREE.Mesh;
    if ((anchor as THREE.SkinnedMesh).isSkinnedMesh) {
      const src = anchor as THREE.SkinnedMesh;
      const skinned = new THREE.SkinnedMesh(batch.geometry, outlineMaterial());
      skinned.bindMode = src.bindMode;
      skinned.bind(src.skeleton, src.bindMatrix);
      useRestBounds(skinned);
      hull = skinned;
    } else {
      hull = new THREE.Mesh(batch.geometry, outlineMaterial());
    }
    hull.name = OUTLINE_NAME;
    hull.frustumCulled = false;
    hull.castShadow = true;
    hull.raycast = () => undefined;
    anchor.add(hull);
    for (const i of batch.members) if (meshes[i]) meshes[i].castShadow = false;
    hulls.push(hull);
  }
  outlinedRoots.add(new WeakRef(clone));
  hullsByRoot.set(clone, hulls);
}

const worldPos = new THREE.Vector3();
const viewFrustum = new THREE.Frustum();
const viewMatrix = new THREE.Matrix4();
const bounds = new THREE.Sphere();
const CHARACTER_RANGE = 230;

/**
 * Per-frame visibility of every character. Skinned meshes skip Three.js culling because their bounds
 * move with the animation, so whole figures are tested here instead. Outlines stop at 60 m and are
 * off on the fast preset.
 */
export function updateCharacterVisibility(camera: THREE.PerspectiveCamera, outlines: boolean): void {
  camera.updateMatrixWorld();
  viewFrustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const ref of outlinedRoots) {
    const root = ref.deref();
    if (!root) {
      outlinedRoots.delete(ref);
      continue;
    }
    if (!root.parent) continue;
    root.parent.getWorldPosition(worldPos);
    const distance = worldPos.distanceTo(camera.position);
    bounds.center.copy(worldPos).y += 1.5;
    bounds.radius = 5;
    // Close figures stay on even off-screen: their shadow may still fall into view.
    root.visible = distance < 24 || (distance < CHARACTER_RANGE && viewFrustum.intersectsSphere(bounds));
    for (const m of hullsByRoot.get(root) ?? []) m.visible = outlines && distance < OUTLINE_RANGE;
  }
}
