import { hash2, noise, step } from './landNoise';
import { getWildSites, getZoneTerrainHeight, OPEN_ZONE_HALF_SIZE, OPEN_ZONE_PLAYABLE_RADIUS, type OpenWorldRegionId, WATER_LEVEL, ZONE_PORTALS } from './openWorldGenerator';
import { getZoneVillages, wildRoadDistance, zoneIndexOf } from './wilds';

/**
 * Ground as the player sees and walks it: the landform of `getZoneTerrainHeight` plus ledges, gullies,
 * hummocks and stream banks.
 *
 * Villages, camps and quests choose their places by the plain landform, and saved games know them by
 * those places. So the landform never changes, and everything here fades out around them.
 */

/** Fine ground is cut into tiles of this size. */
export const DETAIL_TILE = 125;
export const DETAIL_SEGMENTS = 64;
export const DETAIL_STEP = DETAIL_TILE / DETAIL_SEGMENTS;

/** Fine tiles start outside the hand-made heart. Detail starts one tile diagonal later, so tiles meet at equal heights. */
const HEART_EDGE = 900;
const DETAIL_EDGE = HEART_EDGE + Math.ceil(DETAIL_TILE * Math.SQRT2);
const LEDGE = 6;
/** Land at least this high above the water counts as dry when places are chosen. It must stay dry. */
const DRY = WATER_LEVEL + 0.7;

interface KeepOut {
  x: number;
  z: number;
  inner: number;
  outer: number;
}

const KEEP_CELL = 200;
const keepOuts = new Map<OpenWorldRegionId, Map<number, KeepOut[]>>();
const cellKey = (ix: number, iz: number): number => (ix + 512) * 1024 + iz + 512;

function keepOutsOf(zoneId: OpenWorldRegionId): Map<number, KeepOut[]> {
  let cells = keepOuts.get(zoneId);
  if (cells) return cells;
  cells = new Map();
  const add = (k: KeepOut): void => {
    for (let ix = Math.floor((k.x - k.outer) / KEEP_CELL); ix <= Math.floor((k.x + k.outer) / KEEP_CELL); ix++) {
      for (let iz = Math.floor((k.z - k.outer) / KEEP_CELL); iz <= Math.floor((k.z + k.outer) / KEEP_CELL); iz++) {
        const list = cells!.get(cellKey(ix, iz));
        if (list) list.push(k);
        else cells!.set(cellKey(ix, iz), [k]);
      }
    }
  };
  for (const v of getZoneVillages(zoneId)) add({ x: v.x, z: v.z, inner: 105, outer: 140 });
  for (const s of getWildSites(zoneId)) add({ x: s.x, z: s.z, inner: 30, outer: 48 });
  for (const p of ZONE_PORTALS[zoneId]) add({ x: p.x, z: p.z, inner: 40, outer: 60 });
  keepOuts.set(zoneId, cells);
  return cells;
}

/** 0 where the plain landform must show, 1 where the ground is free. */
export function detailMask(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const dist = Math.hypot(x, z);
  let m = step(DETAIL_EDGE, DETAIL_EDGE + 120, dist) * (1 - step(OPEN_ZONE_PLAYABLE_RADIUS - 300, OPEN_ZONE_PLAYABLE_RADIUS - 200, dist));
  if (m <= 0) return 0;
  for (const k of keepOutsOf(zoneId).get(cellKey(Math.floor(x / KEEP_CELL), Math.floor(z / KEEP_CELL))) ?? []) {
    m *= step(k.inner, k.outer, Math.hypot(x - k.x, z - k.z));
    if (m <= 0) return 0;
  }
  return m * step(14, 30, wildRoadDistance(zoneId, x, z));
}

function shaped(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const base = getZoneTerrainHeight(zoneId, x, z);
  const mask = detailMask(zoneId, x, z);
  if (mask <= 0) return base;
  const seed = 5200 + zoneIndexOf(zoneId) * 61;
  const reach = 7;
  const slope = Math.hypot(
    getZoneTerrainHeight(zoneId, x + reach, z) - getZoneTerrainHeight(zoneId, x - reach, z),
    getZoneTerrainHeight(zoneId, x, z + reach) - getZoneTerrainHeight(zoneId, x, z - reach)
  ) / (reach * 2);

  // Slopes break into rock ledges: nearly level treads and steep faces.
  const steep = step(0.16, 0.36, slope) * step(-0.5, 0.05, noise(x / 95, z / 95, seed + 1));
  let d = 0;
  if (steep > 0) {
    const raw = (base + noise(x / 38, z / 38, seed + 2) * 2.4) / LEDGE;
    const t = raw - Math.floor(raw);
    d += (step(0.5, 0.86, t) - t + 0.02) * LEDGE * steep * 0.85;
  }
  // Level ground gets hummocks and dry gullies.
  const flat = 1 - step(0.14, 0.34, slope);
  d += noise(x / 13, z / 13, seed + 3) * 0.3 + noise(x / 5.5, z / 5.5, seed + 4) * 0.1;
  if (flat > 0 && base > WATER_LEVEL + 3.2) {
    const line = Math.abs(noise(x / 150, z / 150, seed + 5) + noise(x / 40, z / 40, seed + 6) * 0.14);
    d -= (1 - step(0.012, 0.055, line)) * 1.5 * flat;
  }
  // Streams cut a bank instead of sliding under the meadow.
  const over = base - WATER_LEVEL;
  if (over > 0 && over < 2.2) d += Math.sin((over / 2.2) * Math.PI) * 0.45;

  const h = base + d * mask;
  if (base >= DRY) return Math.max(h, DRY);
  if (base <= WATER_LEVEL) return Math.min(h, WATER_LEVEL - 0.02 - hash2(Math.round(x), Math.round(z), seed) * 0.02);
  return h;
}

const SIDE = DETAIL_SEGMENTS + 1;
export const DETAIL_TILES = Math.ceil((OPEN_ZONE_HALF_SIZE * 2) / DETAIL_TILE);
const MAX_TILES = 900;
const cornerTiles = new Map<string, Float32Array>();

function tileCorners(zoneId: OpenWorldRegionId, tx: number, tz: number): Float32Array {
  const key = `${zoneId}|${tx}|${tz}`;
  let t = cornerTiles.get(key);
  if (!t) {
    if (cornerTiles.size >= MAX_TILES) {
      // Oldest first; a tile that is needed again is simply worked out again.
      let drop = MAX_TILES / 3;
      for (const k of cornerTiles.keys()) {
        if (drop-- <= 0) break;
        cornerTiles.delete(k);
      }
    }
    cornerTiles.set(key, (t = new Float32Array(SIDE * SIDE).fill(NaN)));
  }
  return t;
}

function cornerAt(t: Float32Array, zoneId: OpenWorldRegionId, tx: number, tz: number, i: number, j: number): number {
  const at = j * SIDE + i;
  const known = t[at];
  if (known === known) return known;
  return (t[at] = shaped(zoneId, tx * DETAIL_TILE + i * DETAIL_STEP - OPEN_ZONE_HALF_SIZE, tz * DETAIL_TILE + j * DETAIL_STEP - OPEN_ZONE_HALF_SIZE));
}

/** Height of a corner of the fine grid, for the mesh builder. */
export function surfaceCorner(zoneId: OpenWorldRegionId, tx: number, tz: number, i: number, j: number): number {
  return cornerAt(tileCorners(zoneId, tx, tz), zoneId, tx, tz, i, j);
}

/** Whether the ground here is drawn with fine tiles. The heart and the rim keep the plain landform, triangle for triangle. */
export function isFineTile(tx: number, tz: number): boolean {
  const x0 = tx * DETAIL_TILE - OPEN_ZONE_HALF_SIZE;
  const z0 = tz * DETAIL_TILE - OPEN_ZONE_HALF_SIZE;
  const x1 = x0 + DETAIL_TILE;
  const z1 = z0 + DETAIL_TILE;
  const nearest = Math.hypot(Math.max(x0, 0, -x1), Math.max(z0, 0, -z1));
  const farthest = Math.hypot(Math.max(Math.abs(x0), Math.abs(x1)), Math.max(Math.abs(z0), Math.abs(z1)));
  return nearest >= HEART_EDGE && farthest <= OPEN_ZONE_PLAYABLE_RADIUS;
}

/** Ground height exactly as drawn near the player, so feet and trunks rest on it. */
export function getZoneSurfaceHeight(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const gx = (x + OPEN_ZONE_HALF_SIZE) / DETAIL_TILE;
  const gz = (z + OPEN_ZONE_HALF_SIZE) / DETAIL_TILE;
  const tx = Math.floor(gx);
  const tz = Math.floor(gz);
  if (!isFineTile(tx, tz)) return getZoneTerrainHeight(zoneId, x, z);
  const u = (gx - tx) * DETAIL_SEGMENTS;
  const w = (gz - tz) * DETAIL_SEGMENTS;
  const i = Math.min(DETAIL_SEGMENTS - 1, Math.floor(u));
  const j = Math.min(DETAIL_SEGMENTS - 1, Math.floor(w));
  const fx = u - i;
  const fz = w - j;
  const t = tileCorners(zoneId, tx, tz);
  const near = cornerAt(t, zoneId, tx, tz, i + 1, j);
  const far = cornerAt(t, zoneId, tx, tz, i, j + 1);
  if (fx + fz <= 1) {
    const c = cornerAt(t, zoneId, tx, tz, i, j);
    return c + (near - c) * fx + (far - c) * fz;
  }
  const c = cornerAt(t, zoneId, tx, tz, i + 1, j + 1);
  return c + (far - c) * (1 - fx) + (near - c) * (1 - fz);
}
