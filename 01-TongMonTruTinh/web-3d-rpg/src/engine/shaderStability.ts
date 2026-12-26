import * as THREE from 'three';

/**
 * Keeps every compiled shader for the whole session. Effects create a material per cast and dispose
 * it a moment later; three.js then deletes the program with its last user, and the next cast stalls
 * the game while the same shader is compiled again.
 */
export class ProgramKeeper {
  private readonly kept = new WeakSet<object>();
  private seen = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  update(): void {
    const programs = this.renderer.info.programs;
    if (!programs || programs.length === this.seen) return;
    for (const p of programs) {
      if (this.kept.has(p)) continue;
      this.kept.add(p);
      (p as unknown as { usedTimes: number }).usedTimes++;
    }
    this.seen = programs.length;
  }
}

type Kind = 'plain' | 'instanced' | 'tinted' | 'skinned';

/** Instanced meshes come first: streamed chunks are added later and keep using the original material. */
const KINDS: readonly Kind[] = ['instanced', 'tinted', 'plain', 'skinned'];

function kindOf(mesh: THREE.Mesh): Kind {
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) return 'skinned';
  const inst = mesh as THREE.InstancedMesh;
  if (inst.isInstancedMesh) return inst.instanceColor ? 'tinted' : 'instanced';
  return 'plain';
}

const depthByKind = new Map<Kind, THREE.MeshDepthMaterial>();

function depthMaterialFor(kind: Kind): THREE.MeshDepthMaterial {
  let m = depthByKind.get(kind);
  if (!m) {
    m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depthByKind.set(kind, m);
  }
  return m;
}

/** Material.copy drops shader hooks and defines, so they are carried over by hand. */
function twinOf(source: THREE.Material): THREE.Material {
  const twin = source.clone();
  twin.defines = source.defines ? { ...source.defines } : undefined;
  twin.onBeforeCompile = source.onBeforeCompile;
  twin.customProgramCacheKey = source.customProgramCacheKey;
  if (twin.transparent && twin.side === THREE.DoubleSide) twin.forceSinglePass = true;
  return twin;
}

const instancedTwins = new WeakMap<THREE.Material, THREE.Material>();

/** The copy of a library material that streamed instanced meshes use, see `separateMaterialKinds`. */
export function instancedTwin(source: THREE.Material): THREE.Material {
  if (!(source as THREE.MeshStandardMaterial).isMeshStandardMaterial) return source;
  let twin = instancedTwins.get(source);
  if (!twin) instancedTwins.set(source, (twin = twinOf(source)));
  return twin;
}

/** Draws see-through double-sided meshes once instead of back then front, which re-resolves the shader twice a frame. */
export function drawInOnePass(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    for (const m of Array.isArray(mat) ? mat : [mat]) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true;
  });
}

/**
 * Gives plain, instanced and skinned meshes separate materials. three.js remembers only the shader a
 * material used last, so one material shared across kinds is looked up again on every single draw.
 * Applies to shadow materials too. Returns the materials it created.
 */
export function separateMaterialKinds(root: THREE.Object3D): THREE.Material[] {
  drawInOnePass(root);
  const firstKind = new Map<THREE.Material, Kind>();
  const twins = new Map<string, THREE.Material>();
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  // A fixed order, so the original stays with the same kind on every build.
  for (const kind of KINDS) {
    for (const mesh of meshes) {
      if (kindOf(mesh) !== kind) continue;
      const pick = (m: THREE.Material): THREE.Material => {
        // Unlit glows are recoloured at runtime through the original, so they stay shared.
        if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return m;
        const owner = firstKind.get(m);
        if (owner === undefined || owner === kind) {
          firstKind.set(m, kind);
          return m;
        }
        const key = `${m.uuid}|${kind}`;
        let twin = twins.get(key);
        if (!twin) {
          twin = twinOf(m);
          twins.set(key, twin);
        }
        return twin;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(pick) : pick(mesh.material);
      assignShadowMaterial(mesh, kind);
    }
  }
  return [...twins.values()];
}

/** Solid casters of one kind share a depth material; cut-out ones keep the per-material copy three.js makes. */
export function assignShadowMaterial(mesh: THREE.Mesh, kind = kindOf(mesh)): void {
  if (mesh.customDepthMaterial || kind === 'plain') return;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  if (mats.some((m) => m.alphaTest > 0)) return;
  mesh.customDepthMaterial = depthMaterialFor(kind);
}

const samples = new Map<string, THREE.Material>();

/**
 * Disposes a short-lived material. The first custom shader of each kind is kept instead: three.js
 * numbers shader sources by their living users, so without one the same source counts as new.
 */
export function releaseMaterial(m: THREE.Material): void {
  const shader = m as THREE.ShaderMaterial;
  if (shader.isShaderMaterial) {
    const source = shader.vertexShader + shader.fragmentShader;
    const sample = samples.get(source);
    if (!sample || sample === m) {
      samples.set(source, m);
      return;
    }
  }
  m.dispose();
}
