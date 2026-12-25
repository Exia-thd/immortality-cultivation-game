import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Meshes above this size are batched per cell, so the ones behind the camera are still culled. */
const HEAVY_VERTICES = 1200;
const HEAVY_CELL = 34;

/**
 * Collects repeated decoration (lanterns, island crags) and draws every copy of a mesh with one
 * instanced call. Only for objects nothing will move afterwards. A batched root can still be hidden
 * by the camera occlusion check through `userData.setOccluded`.
 */
export class StaticBatcher {
  private readonly roots = new Set<THREE.Object3D>();

  add(root: THREE.Object3D): void {
    this.roots.add(root);
  }

  /** Takes an object back out: it will be moved, opened or destroyed individually. */
  remove(root: THREE.Object3D): void {
    this.roots.delete(root);
  }

  /** Replaces the collected objects under `parent`. Returns the number of draw calls left. */
  build(parent: THREE.Object3D): { calls: number; dispose: () => void } {
    const groups = new Map<string, THREE.Mesh[]>();
    const slots = new Map<THREE.Mesh, { inst: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 }>();
    parent.updateMatrixWorld(true);
    const parentInverse = parent.matrixWorld.clone().invert();
    for (const root of this.roots) {
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material.map((m) => m.uuid).join() : mesh.material.uuid;
        const heavy = mesh.geometry.attributes.position.count > HEAVY_VERTICES;
        const e = mesh.matrixWorld.elements;
        const cell = heavy ? `${Math.floor(e[12] / HEAVY_CELL)}_${Math.floor(e[14] / HEAVY_CELL)}` : '';
        const key = `${mesh.geometry.uuid}|${mats}|${mesh.castShadow}|${cell}`;
        groups.set(key, [...(groups.get(key) ?? []), mesh]);
      });
    }
    const built: THREE.InstancedMesh[] = [];
    const matrix = new THREE.Matrix4();
    for (const meshes of groups.values()) {
      const inst = new THREE.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
      inst.name = 'StaticBatch';
      inst.castShadow = meshes[0].castShadow;
      inst.receiveShadow = meshes[0].receiveShadow;
      meshes.forEach((m, i) => {
        inst.setMatrixAt(i, matrix.multiplyMatrices(parentInverse, m.matrixWorld));
        slots.set(m, { inst, index: i, matrix: matrix.clone() });
      });
      inst.computeBoundingSphere();
      parent.add(inst);
      built.push(inst);
    }
    const collapsed = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const root of this.roots) {
      const own: { inst: THREE.InstancedMesh; index: number; matrix: THREE.Matrix4 }[] = [];
      root.traverse((o) => {
        const slot = slots.get(o as THREE.Mesh);
        if (slot) own.push(slot);
      });
      root.userData.setOccluded = (hidden: boolean): void => {
        for (const s of own) {
          s.inst.setMatrixAt(s.index, hidden ? collapsed : s.matrix);
          s.inst.instanceMatrix.needsUpdate = true;
        }
      };
      root.removeFromParent();
    }
    this.roots.clear();
    return { calls: built.length, dispose: () => built.forEach((b) => b.dispose()) };
  }
}

/** Bakes the parts of a small rigid prop into one mesh per material. */
export function mergeRigidParts(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const byMaterial = new Map<THREE.Material, THREE.Mesh[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    byMaterial.set(mesh.material, [...(byMaterial.get(mesh.material) ?? []), mesh]);
  });
  for (const [material, meshes] of byMaterial) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld));
    });
    const geometry = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    if (!geometry) continue;
    const merged = new THREE.Mesh(geometry, material);
    merged.castShadow = meshes[0].castShadow;
    merged.receiveShadow = meshes[0].receiveShadow;
    for (const m of meshes) m.removeFromParent();
    root.add(merged);
  }
}
