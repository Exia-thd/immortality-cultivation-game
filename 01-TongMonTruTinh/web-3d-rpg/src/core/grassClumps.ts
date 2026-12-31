import { hash2, noise } from './landNoise';

/** Grass grows in clumps around the jittered centres of cells of this size. */
export const CLUMP_CELL = 3.4;

export type GrassKind = 'short' | 'tall' | 'flower';

export interface GrassBlade {
  kind: GrassKind;
  /** Size relative to the zone's blade height. */
  scale: number;
  /** Direction in which the tuft leans, away from the middle of its clump. */
  lean: number;
  /** 0..1, shared by the clump: shifts its colour. */
  tone: number;
}

/** The tuft at a point, or null where the clump thins out. `roll` is a random number of that tuft. */
export function grassAt(x: number, z: number, roll: number, seed: number): GrassBlade | null {
  const cx = Math.floor(x / CLUMP_CELL);
  const cz = Math.floor(z / CLUMP_CELL);
  let best = Infinity;
  let second = Infinity;
  let bx = 0;
  let bz = 0;
  let dx = 0;
  let dz = 0;
  for (let i = cx - 1; i <= cx + 1; i++) {
    for (let j = cz - 1; j <= cz + 1; j++) {
      const ox = x - (i + 0.15 + hash2(i, j, seed) * 0.7) * CLUMP_CELL;
      const oz = z - (j + 0.15 + hash2(i, j, seed + 1) * 0.7) * CLUMP_CELL;
      const d = ox * ox + oz * oz;
      if (d < best) {
        second = best;
        best = d;
        bx = i;
        bz = j;
        dx = ox;
        dz = oz;
      } else if (d < second) second = d;
    }
  }
  // 1 in the middle of a clump, 0 on the border to the next one.
  const core = 1 - Math.sqrt(best / Math.max(second, 1e-6));
  const lush = noise(x / 34, z / 34, seed + 2) * 0.5 + 0.5;
  const tone = hash2(bx, bz, seed + 3);
  const tall = tone > 0.78 - lush * 0.3;
  if (roll > 0.2 + core * 1.1 + lush * 0.6) return null;
  const flowerField = noise(x / 46, z / 46, seed + 4) > 0.22;
  const flower = hash2(bx, bz, seed + 5) < (flowerField ? 0.42 : 0.05) && roll < 0.34;
  return {
    kind: flower ? 'flower' : tall ? 'tall' : 'short',
    scale: (tall ? 1.35 : 0.98) * (0.72 + core * 0.5 + roll * 0.25) * (0.8 + lush * 0.4),
    lean: Math.atan2(dz, dx),
    tone,
  };
}
