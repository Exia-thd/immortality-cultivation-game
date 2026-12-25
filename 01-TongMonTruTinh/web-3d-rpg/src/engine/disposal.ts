import * as THREE from 'three';

/** Frees the bone textures of cloned characters. Meshes and materials stay with the asset cache. */
export function disposeSkeletons(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) mesh.skeleton?.dispose();
  });
}

/**
 * Frees the GPU buffers of a world that is being torn down. Geometry shared with the asset cache
 * is uploaded again by three.js if another world still uses it.
 */
export function disposeWorldGroup(group: THREE.Object3D): void {
  disposeSkeletons(group);
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if ((mesh.isMesh || (o as THREE.Points).isPoints) && !(o as THREE.SkinnedMesh).isSkinnedMesh) mesh.geometry.dispose();
  });
}
