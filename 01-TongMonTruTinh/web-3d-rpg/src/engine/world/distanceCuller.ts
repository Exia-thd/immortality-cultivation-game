import * as THREE from 'three';

interface Entry {
  object: THREE.Object3D;
  /** Bounds centre relative to the object's own position. */
  offset: THREE.Vector3;
  range: number;
  hiddenByUs: boolean;
}

const BASE_RANGE = 70;
/** Metres of draw distance per metre of size: a 2 m prop is about 10 pixels tall when it disappears. */
const RANGE_PER_METRE = 60;
const INTERVAL = 12;

/**
 * Hides small props of a group once they are only a few pixels tall. Game logic keeps full control of
 * `visible`: an object that was hidden by its owner is never switched back on here.
 */
export class DistanceCuller {
  private entries: Entry[] = [];
  private childCount = -1;
  private tick = 0;

  constructor(private readonly group: THREE.Group) {}

  update(viewer: THREE.Vector3): void {
    if (this.tick++ % INTERVAL !== 0) return;
    if (this.group.children.length !== this.childCount) this.rebuild();
    for (const e of this.entries) {
      const o = e.object;
      const dx = o.position.x + e.offset.x - viewer.x;
      const dy = o.position.y + e.offset.y - viewer.y;
      const dz = o.position.z + e.offset.z - viewer.z;
      const far = dx * dx + dy * dy + dz * dz > e.range * e.range;
      if (far && o.visible) {
        o.visible = false;
        e.hiddenByUs = true;
      } else if (!far && e.hiddenByUs) {
        o.visible = true;
        e.hiddenByUs = false;
      }
    }
  }

  private rebuild(): void {
    const known = new Map(this.entries.map((e) => [e.object, e]));
    this.childCount = this.group.children.length;
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    this.entries = [];
    for (const object of this.group.children) {
      const existing = known.get(object);
      if (existing) {
        this.entries.push(existing);
        continue;
      }
      if (!isCullable(object)) continue;
      object.updateWorldMatrix(true, true);
      box.setFromObject(object);
      if (box.isEmpty()) continue;
      const extent = box.getSize(size).length();
      if (extent > 40) continue;
      this.entries.push({
        object,
        offset: box.getCenter(new THREE.Vector3()).sub(object.position),
        range: BASE_RANGE + extent * RANGE_PER_METRE,
        hiddenByUs: false,
      });
    }
  }
}

function isCullable(root: THREE.Object3D): boolean {
  let ok = !root.userData.noCull;
  root.traverse((o) => {
    if ((o as THREE.Light).isLight || (o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.Points).isPoints) ok = false;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) ok = false; // Characters have their own visibility pass.
  });
  return ok;
}
