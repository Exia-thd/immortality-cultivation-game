import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

function sameSkeleton(a: THREE.Skeleton, b: THREE.Skeleton): boolean {
  if (a.bones.length !== b.bones.length) return false;
  return a.bones.every(
    (bone, i) => bone === b.bones[i] && a.boneInverses[i].elements.every((v, k) => Math.abs(v - b.boneInverses[i].elements[k]) < 1e-6)
  );
}

/**
 * three.js sorts by a sphere it computes by skinning every vertex, for each new clone. The rest-pose
 * sphere sorts just as well; characters are culled as a whole in `updateCharacterVisibility`.
 */
export function useRestBounds(mesh: THREE.SkinnedMesh): void {
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  mesh.boundingSphere = mesh.geometry.boundingSphere!.clone();
}

/**
 * Clones a rigged character so that all its meshes share one skeleton. `SkeletonUtils.clone` gives
 * every mesh a private copy, and a hero made of eleven parts then updates and uploads the same
 * bones eleven times per frame.
 */
export function cloneRig(source: THREE.Object3D): THREE.Object3D {
  const cloned = SkeletonUtils.clone(source);
  const shared: THREE.Skeleton[] = [];
  cloned.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    useRestBounds(mesh);
    const match = shared.find((s) => sameSkeleton(s, mesh.skeleton));
    if (match) mesh.skeleton = match;
    else shared.push(mesh.skeleton);
  });
  return cloned;
}
