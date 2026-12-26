import * as THREE from 'three';
import type { PathSpec } from '../../data/zones/types';

/** One texel per ~2.6 m of a 10.5 km world; a single 8-bit channel, so 16 MB. */
const SIZE = 4096;

export interface TrailNetwork {
  /** 0 away from any trail, 1 on its centre line. */
  strength: (x: number, z: number) => number;
  mask: THREE.DataTexture;
}

/** Rasterises roads and footpaths once; the terrain shader and the plant placement read the same map. */
export function createTrailNetwork(roads: readonly PathSpec[], trails: readonly PathSpec[], worldSize: number): TrailNetwork {
  const data = new Uint8Array(SIZE * SIZE);
  const cell = worldSize / SIZE;
  const stamp = (path: PathSpec, half: number) => {
    const reach = half + 3.5;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1];
      const [bx, bz] = path[i];
      const len2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const toIdx = (v: number) => Math.floor((v + worldSize / 2) / cell);
      const x0 = Math.max(0, toIdx(Math.min(ax, bx) - reach));
      const x1 = Math.min(SIZE - 1, toIdx(Math.max(ax, bx) + reach));
      const z0 = Math.max(0, toIdx(Math.min(az, bz) - reach));
      const z1 = Math.min(SIZE - 1, toIdx(Math.max(az, bz) + reach));
      for (let iz = z0; iz <= z1; iz++) {
        const z = (iz + 0.5) * cell - worldSize / 2;
        for (let ix = x0; ix <= x1; ix++) {
          const x = (ix + 0.5) * cell - worldSize / 2;
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / len2));
          const d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
          const v = Math.round(255 * Math.max(0, Math.min(1, (reach - d) / (reach - half * 0.45))));
          const k = iz * SIZE + ix;
          if (v > data[k]) data[k] = v;
        }
      }
    }
  };
  for (const r of roads) stamp(r, 5);
  for (const t of trails) stamp(t, 2.6);

  const mask = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat, THREE.UnsignedByteType);
  mask.magFilter = THREE.LinearFilter;
  mask.minFilter = THREE.LinearFilter;
  mask.needsUpdate = true;

  const strength = (x: number, z: number): number => {
    const ix = Math.floor((x + worldSize / 2) / cell);
    const iz = Math.floor((z + worldSize / 2) / cell);
    if (ix < 0 || iz < 0 || ix >= SIZE || iz >= SIZE) return 0;
    return data[iz * SIZE + ix] / 255;
  };
  return { strength, mask };
}
