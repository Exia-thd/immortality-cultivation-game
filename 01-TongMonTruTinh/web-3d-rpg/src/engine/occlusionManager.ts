import * as THREE from 'three';

interface OccluderEntry {
  root: THREE.Object3D;
  x: number;
  z: number;
  hidden: boolean;
}

/** Props drawn by a static batch hide their instance through this hook; others toggle `visible`. */
function setHidden(root: THREE.Object3D, hidden: boolean): void {
  const hook = root.userData.setOccluded as ((hidden: boolean) => void) | undefined;
  if (hook) hook(hidden);
  else root.visible = !hidden;
}

const SPATIAL_RADIUS_SQ = 22 * 22;

/**
 * Zero-Allocation, Zero-Shader-Recompile Camera-to-Player Anti-Occlusion System:
 * Uses ultra-fast O(N) 2D sightline corridor testing instead of CPU triangle raycasting
 * and never clones materials with `transparent = true` (which triggered D3D11 HLSL stalls!).
 */
export class OcclusionManager {
  private entries: OccluderEntry[] = [];
  private readonly tmpPos = new THREE.Vector3();

  setOccluders(roots: readonly THREE.Object3D[]): void {
    this.clear();
    this.entries = [];

    for (const root of roots) {
      root.updateWorldMatrix(true, false);
      root.getWorldPosition(this.tmpPos);
      this.entries.push({ root, x: this.tmpPos.x, z: this.tmpPos.z, hidden: false });
    }
  }

  clear(): void {
    for (const e of this.entries) {
      if (e.hidden) {
        setHidden(e.root, false);
        e.hidden = false;
      }
    }
    this.entries = [];
  }

  update(cameraPos: THREE.Vector3, playerPos: THREE.Vector3, _dt: number): void {
    if (this.entries.length === 0) return;

    const segX = playerPos.x - cameraPos.x;
    const segZ = playerPos.z - cameraPos.z;
    const segLenSq = segX * segX + segZ * segZ;
    if (segLenSq <= 0.25) return;

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const dx = e.x - playerPos.x;
      const dz = e.z - playerPos.z;
      let shouldHide = false;

      if (dx * dx + dz * dz <= SPATIAL_RADIUS_SQ) {
        const relX = e.x - cameraPos.x;
        const relZ = e.z - cameraPos.z;
        const t = (relX * segX + relZ * segZ) / segLenSq;
        if (t > 0.08 && t < 0.88) {
          const projX = cameraPos.x + segX * t;
          const projZ = cameraPos.z + segZ * t;
          const perpDistSq = (e.x - projX) ** 2 + (e.z - projZ) ** 2;
          if (perpDistSq < 1.8) {
            shouldHide = true;
          }
        }
      }

      if (shouldHide !== e.hidden) {
        e.hidden = shouldHide;
        setHidden(e.root, shouldHide);
      }
    }
  }
}
