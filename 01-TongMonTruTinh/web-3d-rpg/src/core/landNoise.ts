/** Building blocks for landforms, shared by the wilds of every zone. */
const WATER = -1.2;

export const smooth = (t: number): number => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
};
export const step = (a: number, b: number, v: number): number => smooth((v - a) / (b - a));

export function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Value noise in -1..1. */
export function noise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return (a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w) * 2 - 1;
}

export function fbm(x: number, z: number, seed: number): number {
  return noise(x, z, seed) * 0.62 + noise(x * 2.07 + 13.1, z * 2.07 - 7.7, seed + 1) * 0.27 + noise(x * 4.13 - 3.3, z * 4.13 + 9.2, seed + 2) * 0.11;
}

/** Carves winding valleys along the zero line of a noise field. Returns 0 on the river bed, 1 away from it. */
export function riverBank(x: number, z: number, seed: number, size: number, width: number): number {
  const n = Math.abs(noise(x / size, z / size, seed) + noise(x / 170, z / 170, seed + 5) * 0.12);
  return step(width * 0.3, width, n);
}

/** `bank` 1 keeps the land, 0 sinks it to the bed under the water. */
export function mixBed(h: number, bank: number): number {
  return h * bank + (WATER - 2.6) * (1 - bank);
}
