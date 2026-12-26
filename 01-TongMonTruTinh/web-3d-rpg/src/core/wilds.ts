import { mulberry32 } from './prng';
import type { L10n } from './quest/questTypes';
import type { PathSpec } from '../data/zones/types';
import { VILLAGE_NAMES } from '../data/zones/villages';
import type { OpenWorldRegionId } from './openWorldGenerator';

/** The hand-made heart of a zone ends here; beyond WILD_FULL the land is the zone's own wilds. */
export const WILD_START = 850;
export const WILD_FULL = 1040;
const WATER = -1.2;

const ZONE_INDEX: Record<OpenWorldRegionId, number> = {
  sanctuary: 0,
  bamboo_forest: 1,
  peach_valley: 2,
  snow_peaks: 3,
  volcanic_basin: 4,
  thunder_ruins: 5,
};

export interface VillageSpec {
  id: string;
  index: number;
  name: L10n;
  x: number;
  z: number;
  y: number;
}

const smooth = (t: number): number => {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
};
const step = (a: number, b: number, v: number): number => smooth((v - a) / (b - a));

export function hash2(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Value noise in -1..1. */
function noise(x: number, z: number, seed: number): number {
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

function fbm(x: number, z: number, seed: number): number {
  return noise(x, z, seed) * 0.62 + noise(x * 2.07 + 13.1, z * 2.07 - 7.7, seed + 1) * 0.27 + noise(x * 4.13 - 3.3, z * 4.13 + 9.2, seed + 2) * 0.11;
}

/** Carves winding valleys along the zero line of a noise field. Returns 0 on the river bed, 1 away from it. */
function riverBank(x: number, z: number, seed: number, size: number, width: number): number {
  const n = Math.abs(noise(x / size, z / size, seed) + noise(x / 170, z / 170, seed + 5) * 0.12);
  return step(width * 0.3, width, n);
}

/** Every zone has its own landform, so no two of them share a silhouette. */
function wildRelief(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const seed = 1000 + ZONE_INDEX[zoneId] * 97;
  switch (zoneId) {
    case 'sanctuary': {
      // Broad green downs with a few solitary mountains.
      const downs = 10 + fbm(x / 430, z / 430, seed) * 17;
      const peak = Math.pow(1 - Math.abs(noise(x / 300, z / 300, seed + 7)), 2) * step(0.1, 0.6, noise(x / 900, z / 900, seed + 9)) * 46;
      return mixBed(downs + peak, riverBank(x, z, seed + 11, 640, 0.1));
    }
    case 'bamboo_forest': {
      // Karst: flat misty ground broken by steep stone pillars.
      const floor = 5 + fbm(x / 260, z / 260, seed) * 7;
      const pillar = step(0.28, 0.62, noise(x / 88, z / 88, seed + 7)) * step(-0.25, 0.35, noise(x / 620, z / 620, seed + 9));
      return mixBed(floor + pillar * (34 + noise(x / 200, z / 200, seed + 3) * 18), riverBank(x, z, seed + 11, 480, 0.11));
    }
    case 'peach_valley': {
      // Rice-terrace hillsides stepping down to a wide valley.
      const slope = (15 + fbm(x / 520, z / 520, seed) * 26) / 6.5;
      const tread = Math.floor(slope);
      return mixBed((tread + step(0.45, 1, slope - tread)) * 6.5 + noise(x / 60, z / 60, seed + 3) * 0.8, riverBank(x, z, seed + 11, 760, 0.1));
    }
    case 'snow_peaks': {
      // Alpine ranges: long sharp ridges above glacier valleys.
      const ridge = Math.pow(1 - Math.abs(fbm(x / 560, z / 420, seed) * 1.25), 3);
      const spur = Math.pow(1 - Math.abs(noise(x / 170, z / 170, seed + 7)), 2);
      return mixBed(7 + ridge * 74 + spur * (5 + ridge * 14), riverBank(x, z, seed + 11, 700, 0.09));
    }
    case 'volcanic_basin': {
      // Ash plains with scattered cones, each holding its own crater.
      const cell = 640;
      let cone = 0;
      const cx = Math.floor(x / cell);
      const cz = Math.floor(z / cell);
      for (let i = cx - 1; i <= cx + 1; i++) {
        for (let k = cz - 1; k <= cz + 1; k++) {
          const px = (i + 0.25 + hash2(i, k, seed + 21) * 0.5) * cell;
          const pz = (k + 0.25 + hash2(i, k, seed + 22) * 0.5) * cell;
          const size = 0.55 + hash2(i, k, seed + 23) * 0.45;
          const d = Math.hypot(x - px, z - pz) / (270 * size);
          if (d >= 1) continue;
          const flank = Math.pow(1 - d, 1.5) * 105 * size;
          const lip = Math.pow(0.78, 1.5) * 105 * size;
          cone = Math.max(cone, d < 0.22 ? lip - (1 - d / 0.22) * 24 * size : flank);
        }
      }
      return mixBed(4.5 + fbm(x / 340, z / 340, seed) * 9 + cone, Math.max(riverBank(x, z, seed + 11, 560, 0.085), step(4, 14, cone)));
    }
    case 'thunder_ruins': {
      // Tableland: two levels of mesas cut apart by dry canyons.
      const f = fbm(x / 390, z / 390, seed);
      return 1.5 + noise(x / 90, z / 90, seed + 3) * 2 + step(-0.1, 0.02, f) * 21 + step(0.24, 0.35, f) * 24 + (1 - riverBank(x, z, seed + 11, 420, 0.1)) * -9;
    }
  }
}

function mixBed(h: number, bank: number): number {
  return h * bank + (WATER - 2.6) * (1 - bank);
}

interface RoadSegment {
  ax: number;
  az: number;
  ay: number;
  bx: number;
  bz: number;
  by: number;
}

interface WildRoads {
  villages: VillageSpec[];
  paths: PathSpec[];
  buckets: Map<number, RoadSegment[]>;
}

const ROAD_FLAT = 9;
const ROAD_REACH = 30;
const VILLAGE_FLAT = 48;
const VILLAGE_REACH = 105;
const BUCKET = 160;
const bucketKey = (ix: number, iz: number): number => (ix + 512) * 1024 + iz + 512;
const cache = new Map<OpenWorldRegionId, WildRoads>();

/** `gates` are the compass portals; the roads of the wilds start there. */
let gatesOf: (zoneId: OpenWorldRegionId) => ReadonlyArray<{ x: number; z: number }> = () => [];
export function setWildGates(fn: typeof gatesOf): void {
  gatesOf = fn;
}

function roads(zoneId: OpenWorldRegionId): WildRoads {
  const hit = cache.get(zoneId);
  if (hit) return hit;
  const zi = ZONE_INDEX[zoneId];
  const rng = mulberry32(52001 + zi * 613);
  const phase = 0.35 + zi * 0.41;
  // Even indices sit on the inner ring, odd ones on the frontier, so the ring road zigzags between them.
  const villages = Array.from({ length: 8 }, (_, i): VillageSpec => {
    const inner = i % 2 === 0;
    const at = phase + (i / 8) * Math.PI * 2 + (rng() - 0.5) * 0.24;
    const r = inner ? 1300 + rng() * 260 : 2150 + rng() * 430;
    const x = Math.round(Math.cos(at) * r);
    const z = Math.round(Math.sin(at) * r);
    const nameIndex = inner ? i / 2 : 4 + (i - 1) / 2;
    return {
      id: `v-${zoneId}-${i}`,
      index: i,
      name: VILLAGE_NAMES[zoneId][nameIndex],
      x,
      z,
      y: Math.max(2.2, Math.min(34, wildRelief(zoneId, x, z))),
    };
  });

  const paths: PathSpec[] = [];
  const segments: RoadSegment[] = [];
  const lay = (a: { x: number; z: number; y: number }, b: { x: number; z: number; y: number }): void => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const count = Math.max(3, Math.round(len / 90));
    const nx = -(b.z - a.z) / len;
    const nz = (b.x - a.x) / len;
    const bend = (rng() - 0.5) * len * 0.22;
    const pts: Array<{ x: number; z: number; y: number }> = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const side = i === 0 || i === count ? 0 : Math.sin(t * Math.PI) * bend + (rng() - 0.5) * 46;
      const x = a.x + (b.x - a.x) * t + nx * side;
      const z = a.z + (b.z - a.z) * t + nz * side;
      const land = Math.max(1, Math.min(40, wildRelief(zoneId, x, z)));
      pts.push({ x, z, y: i === 0 ? a.y : i === count ? b.y : land });
    }
    // Even out the climb so the road never turns into a staircase.
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < count; i++) pts[i].y = pts[i].y * 0.4 + (pts[i - 1].y + pts[i + 1].y) * 0.3;
    }
    for (let i = 1; i <= count; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      segments.push({ ax: p.x, az: p.z, ay: p.y, bx: q.x, bz: q.z, by: q.y });
    }
    paths.push(pts.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10] as const));
  };
  for (let i = 0; i < villages.length; i++) lay(villages[i], villages[(i + 1) % villages.length]);
  for (const g of gatesOf(zoneId)) {
    const inner = villages.filter((_, i) => i % 2 === 0);
    const nearest = inner.reduce((best, w) => (Math.hypot(w.x - g.x, w.z - g.z) < Math.hypot(best.x - g.x, best.z - g.z) ? w : best));
    const r = Math.hypot(g.x, g.z);
    lay({ x: (g.x / r) * 845, z: (g.z / r) * 845, y: 0.8 }, nearest);
  }

  // The far country: eight more settlements on a third and fourth ring, joined to the frontier. They come after
  // everything else so that the land laid out above stays where it was.
  const inland = villages.slice();
  for (let i = 0; i < 8; i++) {
    const at = phase + ((i + 0.5) / 8) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const r = i % 2 === 0 ? 3350 + rng() * 350 : 4150 + rng() * 400;
    const x = Math.round(Math.cos(at) * r);
    const z = Math.round(Math.sin(at) * r);
    villages.push({ id: `v-${zoneId}-${8 + i}`, index: 8 + i, name: VILLAGE_NAMES[zoneId][8 + i], x, z, y: Math.max(2.2, Math.min(34, wildRelief(zoneId, x, z))) });
  }
  const outer = villages.slice(8);
  outer.forEach((v, i) => {
    lay(v, outer[(i + 1) % 8]);
    if (i % 2 === 0) lay(v, inland.reduce((best, w) => (Math.hypot(w.x - v.x, w.z - v.z) < Math.hypot(best.x - v.x, best.z - v.z) ? w : best)));
  });

  const buckets = new Map<number, RoadSegment[]>();
  for (const s of segments) {
    const x0 = Math.floor((Math.min(s.ax, s.bx) - ROAD_REACH) / BUCKET);
    const x1 = Math.floor((Math.max(s.ax, s.bx) + ROAD_REACH) / BUCKET);
    const z0 = Math.floor((Math.min(s.az, s.bz) - ROAD_REACH) / BUCKET);
    const z1 = Math.floor((Math.max(s.az, s.bz) + ROAD_REACH) / BUCKET);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = bucketKey(ix, iz);
        const list = buckets.get(k);
        if (list) list.push(s);
        else buckets.set(k, [s]);
      }
    }
  }
  const made = { villages, paths, buckets };
  cache.set(zoneId, made);
  return made;
}

/** Sixteen settlements: 0-7 around the heart, 8-15 in the far country. */
export function getZoneVillages(zoneId: OpenWorldRegionId): readonly VillageSpec[] {
  return roads(zoneId).villages;
}

/** Where people stand: around the well, facing it, clear of houses and road. */
export function villagerSpots(v: VillageSpec): ReadonlyArray<{ x: number; z: number; rotY: number }> {
  return ([[5, -5], [-6, 4], [1, 8]] as const).map(([dx, dz]) => ({ x: v.x + dx, z: v.z + dz, rotY: Math.atan2(-dx, -dz) }));
}

export function getWildPaths(zoneId: OpenWorldRegionId): readonly PathSpec[] {
  return roads(zoneId).paths;
}

/** Metres to the nearest road of the wilds, or Infinity when none is close. */
export function wildRoadDistance(zoneId: OpenWorldRegionId, x: number, z: number): number {
  let best = Infinity;
  for (const s of roads(zoneId).buckets.get(bucketKey(Math.floor(x / BUCKET), Math.floor(z / BUCKET))) ?? []) {
    best = Math.min(best, segmentDistance(s, x, z).d);
  }
  return best;
}

const segmentHit = { d: 0, y: 0 };
function segmentDistance(s: RoadSegment, x: number, z: number): { d: number; y: number } {
  const ex = s.bx - s.ax;
  const ez = s.bz - s.az;
  const t = Math.max(0, Math.min(1, ((x - s.ax) * ex + (z - s.az) * ez) / (ex * ex + ez * ez)));
  segmentHit.d = Math.hypot(x - s.ax - ex * t, z - s.az - ez * t);
  segmentHit.y = s.ay + (s.by - s.ay) * t;
  return segmentHit;
}

/** Ground height beyond WILD_START. `core` supplies the inner landscape for the blend between the two. */
export function getWildHeight(zoneId: OpenWorldRegionId, x: number, z: number, dist: number, core: (x: number, z: number) => number): number {
  const w = step(WILD_START, WILD_FULL, dist);
  let h = w >= 1 ? wildRelief(zoneId, x, z) : core(x, z) * (1 - w) + (w > 0 ? wildRelief(zoneId, x, z) * w : 0);
  const { villages, buckets } = roads(zoneId);

  const near = buckets.get(bucketKey(Math.floor(x / BUCKET), Math.floor(z / BUCKET)));
  if (near) {
    let weight = 0;
    let sum = 0;
    let best = 0;
    for (const s of near) {
      const hit = segmentDistance(s, x, z);
      if (hit.d >= ROAD_REACH) continue;
      const f = 1 - smooth((hit.d - ROAD_FLAT) / (ROAD_REACH - ROAD_FLAT));
      const k = f * f * f * f + 1e-6;
      weight += k;
      sum += k * hit.y;
      if (f > best) best = f;
    }
    if (weight > 0) h += (sum / weight - h) * best;
  }
  if (dist > 1100) {
    for (const v of villages) {
      const dx = x - v.x;
      const dz = z - v.z;
      if (dx > VILLAGE_REACH || dx < -VILLAGE_REACH || dz > VILLAGE_REACH || dz < -VILLAGE_REACH) continue;
      const f = 1 - smooth((Math.hypot(dx, dz) - VILLAGE_FLAT) / (VILLAGE_REACH - VILLAGE_FLAT));
      h += (v.y - h) * f;
    }
  }
  return h;
}
