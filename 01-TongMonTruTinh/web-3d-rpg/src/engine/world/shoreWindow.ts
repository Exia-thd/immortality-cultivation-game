import * as THREE from 'three';
import type { WorkQueue } from './workQueue';

const RES = 384;
const TEXEL = 3.2;
const SPAN = RES * TEXEL;
/** Texels the player crosses before the next strip is refreshed. */
const STRIDE = 12;

export interface ShoreWindow {
  map: THREE.DataTexture;
  /** Metres covered by the map; it repeats beyond that. */
  worldSize: number;
  /** Middle of the valid area; the shader fades the foam out before its edge. */
  centre: THREE.Vector2;
  update: (x: number, z: number) => void;
  dispose: () => void;
}

/**
 * Bank heights around the player (-4 m..+4 m in the red channel), used for shoreline foam. The texture
 * wraps around like a treadmill: walking only refreshes the strip that came into range.
 */
export function createShoreWindow(height: (x: number, z: number) => number, waterLevel: number, queue: WorkQueue): ShoreWindow {
  const data = new Uint8Array(RES * RES);
  const map = new THREE.DataTexture(data, RES, RES, THREE.RedFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const centre = new THREE.Vector2();
  let cx = NaN;
  let cz = NaN;
  let disposed = false;

  const wrap = (v: number): number => ((v % RES) + RES) % RES;
  const put = (i: number, j: number): void => {
    const h = height((i + 0.5) * TEXEL, (j + 0.5) * TEXEL) - waterLevel;
    data[wrap(j) * RES + wrap(i)] = Math.max(0, Math.min(255, Math.round((h / 8 + 0.5) * 255)));
  };

  function* fill(fromX: number, fromZ: number, toX: number, toZ: number): Generator<void> {
    const half = RES / 2;
    const all = !(Math.abs(toX - fromX) < RES && Math.abs(toZ - fromZ) < RES);
    let done = 0;
    for (let i = toX - half; i < toX + half; i++) {
      const newColumn = all || i < fromX - half || i >= fromX + half;
      for (let j = toZ - half; j < toZ + half; j++) {
        if (!newColumn && j >= fromZ - half && j < fromZ + half) continue;
        put(i, j);
        if (++done % 400 === 0) yield;
      }
    }
    centre.set(toX * TEXEL, toZ * TEXEL);
    map.needsUpdate = true;
  }

  return {
    map,
    worldSize: SPAN,
    centre,
    update: (x, z) => {
      const nx = Math.round(x / TEXEL / STRIDE) * STRIDE;
      const nz = Math.round(z / TEXEL / STRIDE) * STRIDE;
      if (nx === cx && nz === cz) return;
      queue.add(fill(cx, cz, nx, nz), () => disposed);
      cx = nx;
      cz = nz;
    },
    dispose: () => {
      disposed = true;
      map.dispose();
    },
  };
}
