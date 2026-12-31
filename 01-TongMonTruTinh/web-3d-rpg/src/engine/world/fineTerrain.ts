import * as THREE from 'three';
import { DETAIL_SEGMENTS, DETAIL_STEP, DETAIL_TILE, DETAIL_TILES, getZoneSurfaceHeight, isFineTile, surfaceCorner } from '../../core/groundDetail';
import { OPEN_ZONE_HALF_SIZE, type OpenWorldRegionId } from '../../core/openWorldGenerator';
import { castInLayers } from './sunCascades';
import type { WorkQueue } from './workQueue';

/** Tiles this close use every corner of the fine grid; farther ones every second, up to MID_RANGE. */
export const NEAR_RANGE = 150;
export const MID_RANGE = 420;
const DROP_RANGE = 520;
const SKIRT = 1.6;
const UV_METRES = 2000;

/** Grid stride of the tile at `distance`, or 0 where the coarse ground is enough. */
export const strideAt = (distance: number): 0 | 1 | 2 => (distance <= NEAR_RANGE ? 1 : distance <= MID_RANGE ? 2 : 0);

export interface FineTerrain {
  group: THREE.Group;
  /** Whether a fine tile is drawn at this point. The coarse ground leaves those places out. */
  covers: (x: number, z: number) => boolean;
  update: (x: number, z: number) => void;
  dispose: () => void;
}

interface Tile {
  mesh: THREE.Mesh | null;
  /** Stride of the mesh in place, and of the one being built. */
  shown: number;
  wanted: number;
  dropped: boolean;
}

/** Index of a tile with a hanging edge that hides the hairline gap to a neighbour of another stride. */
function tileIndex(segs: number): THREE.BufferAttribute {
  const side = segs + 1;
  const out: number[] = [];
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * side + i;
      const c = a + side;
      out.push(a, c, a + 1, c, c + 1, a + 1);
    }
  }
  const rim = rimCorners(segs);
  const base = side * side;
  for (let k = 0; k < rim.length; k++) {
    const next = (k + 1) % rim.length;
    // Both faces: which side is seen depends on which neighbour lies lower.
    out.push(rim[k], rim[next], base + k, rim[next], base + next, base + k);
    out.push(rim[k], base + k, rim[next], rim[next], base + k, base + next);
  }
  return new THREE.BufferAttribute(new Uint16Array(out), 1);
}

function rimCorners(segs: number): number[] {
  const side = segs + 1;
  const rim: number[] = [];
  for (let i = 0; i < segs; i++) rim.push(i);
  for (let j = 0; j < segs; j++) rim.push(j * side + segs);
  for (let i = segs; i > 0; i--) rim.push(segs * side + i);
  for (let j = segs; j > 0; j--) rim.push(j * side);
  return rim;
}

export const tileVertexCount = (stride: number): number => {
  const segs = DETAIL_SEGMENTS / stride;
  return (segs + 1) ** 2 + segs * 4;
};

/** Detailed ground around the player: ledges, gullies and banks that the 11 m grid cannot show. */
export function createFineTerrain(o: {
  zoneId: OpenWorldRegionId;
  material: THREE.Material;
  color: (x: number, z: number, y: number, out: THREE.Color) => void;
  queue: WorkQueue;
  /** Called when a tile starts or stops being drawn, with its centre. */
  onCover: (x: number, z: number) => void;
}): FineTerrain {
  const group = new THREE.Group();
  group.name = 'FineTerrain';
  const tiles = new Map<number, Tile>();
  const indices = new Map<number, THREE.BufferAttribute>();
  const covered = new Uint8Array(DETAIL_TILES * DETAIL_TILES);
  const tint = new THREE.Color();

  function* build(tx: number, tz: number, tile: Tile, stride: number): Generator<void> {
    const segs = DETAIL_SEGMENTS / stride;
    const side = segs + 1;
    const x0 = tx * DETAIL_TILE - OPEN_ZONE_HALF_SIZE;
    const z0 = tz * DETAIL_TILE - OPEN_ZONE_HALF_SIZE;
    const cell = DETAIL_STEP * stride;
    const rim = rimCorners(segs);
    const count = side * side + rim.length;
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const color = new Float32Array(count * 3);
    const height = (i: number, j: number): number =>
      i >= 0 && j >= 0 && i <= segs && j <= segs
        ? surfaceCorner(o.zoneId, tx, tz, i * stride, j * stride)
        : getZoneSurfaceHeight(o.zoneId, x0 + i * cell, z0 + j * cell);
    let low = Infinity;
    let high = -Infinity;
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const n = j * side + i;
        const x = x0 + i * cell;
        const z = z0 + j * cell;
        const y = height(i, j);
        const nx = height(i - 1, j) - height(i + 1, j);
        const nz = height(i, j - 1) - height(i, j + 1);
        const len = Math.hypot(nx, 2 * cell, nz);
        position.set([x, y, z], n * 3);
        normal.set([nx / len, (2 * cell) / len, nz / len], n * 3);
        uv.set([x / UV_METRES + 0.5, 0.5 - z / UV_METRES], n * 2);
        o.color(x, z, y, tint);
        color.set([tint.r, tint.g, tint.b], n * 3);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
      if (j % 4 === 3) yield;
    }
    rim.forEach((from, k) => {
      const n = side * side + k;
      for (const [attr, size] of [[position, 3], [normal, 3], [uv, 2], [color, 3]] as const) {
        for (let c = 0; c < size; c++) attr[n * size + c] = attr[from * size + c];
      }
      position[n * 3 + 1] -= SKIRT;
    });
    let index = indices.get(segs);
    if (!index) indices.set(segs, (index = tileIndex(segs)));
    const geo = new THREE.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geo.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(x0 + DETAIL_TILE / 2, (low + high) / 2, z0 + DETAIL_TILE / 2),
      Math.hypot(DETAIL_TILE * Math.SQRT1_2, (high - low) / 2 + SKIRT)
    );
    const mesh = new THREE.Mesh(geo, o.material);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    castInLayers(mesh, [1, 2]);
    mesh.matrixAutoUpdate = false;
    remove(tile);
    tile.mesh = mesh;
    tile.shown = stride;
    group.add(mesh);
    cover(tx, tz, 1);
  }

  const cover = (tx: number, tz: number, value: number): void => {
    if (covered[tz * DETAIL_TILES + tx] === value) return;
    covered[tz * DETAIL_TILES + tx] = value;
    o.onCover((tx + 0.5) * DETAIL_TILE - OPEN_ZONE_HALF_SIZE, (tz + 0.5) * DETAIL_TILE - OPEN_ZONE_HALF_SIZE);
  };

  const remove = (tile: Tile): void => {
    if (!tile.mesh) return;
    group.remove(tile.mesh);
    // The index is shared; detach it so disposing one tile leaves the others alone.
    tile.mesh.geometry.setIndex(null);
    tile.mesh.geometry.dispose();
    tile.mesh = null;
  };

  const distance = (tx: number, tz: number, x: number, z: number): number => {
    const dx = tx * DETAIL_TILE - OPEN_ZONE_HALF_SIZE - x;
    const dz = tz * DETAIL_TILE - OPEN_ZONE_HALF_SIZE - z;
    return Math.hypot(Math.max(dx, 0, -dx - DETAIL_TILE), Math.max(dz, 0, -dz - DETAIL_TILE));
  };

  return {
    group,
    covers: (x, z) => {
      const tx = Math.floor((x + OPEN_ZONE_HALF_SIZE) / DETAIL_TILE);
      const tz = Math.floor((z + OPEN_ZONE_HALF_SIZE) / DETAIL_TILE);
      return tx >= 0 && tz >= 0 && tx < DETAIL_TILES && tz < DETAIL_TILES && covered[tz * DETAIL_TILES + tx] === 1;
    },
    update: (x, z) => {
      for (const [key, tile] of tiles) {
        const tx = Math.floor(key / 1000);
        const tz = key % 1000;
        if (distance(tx, tz, x, z) <= DROP_RANGE) continue;
        tile.dropped = true;
        remove(tile);
        cover(tx, tz, 0);
        tiles.delete(key);
      }
      const jobs: Array<{ tx: number; tz: number; d: number; stride: number }> = [];
      const cx = Math.floor((x + OPEN_ZONE_HALF_SIZE) / DETAIL_TILE);
      const cz = Math.floor((z + OPEN_ZONE_HALF_SIZE) / DETAIL_TILE);
      const reach = Math.ceil(MID_RANGE / DETAIL_TILE);
      for (let tx = Math.max(0, cx - reach); tx <= Math.min(DETAIL_TILES - 1, cx + reach); tx++) {
        for (let tz = Math.max(0, cz - reach); tz <= Math.min(DETAIL_TILES - 1, cz + reach); tz++) {
          const d = distance(tx, tz, x, z);
          const stride = strideAt(d);
          // A finer tile than needed stays: it is already paid for.
          const has = tiles.get(tx * 1000 + tz)?.wanted ?? 9;
          if (stride && stride < has && isFineTile(tx, tz)) jobs.push({ tx, tz, d, stride });
        }
      }
      jobs.sort((a, b) => a.d - b.d);
      for (const j of jobs) {
        const key = j.tx * 1000 + j.tz;
        let tile = tiles.get(key);
        if (!tile) tiles.set(key, (tile = { mesh: null, shown: 0, wanted: 0, dropped: false }));
        const t = tile;
        t.wanted = j.stride;
        o.queue.add(build(j.tx, j.tz, t, j.stride), () => t.dropped || t.wanted !== j.stride);
      }
    },
    dispose: () => {
      for (const t of tiles.values()) {
        t.dropped = true;
        remove(t);
      }
      tiles.clear();
    },
  };
}
