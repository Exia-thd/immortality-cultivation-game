import { BoxCollider2D } from './types';

export interface Vec2 {
  x: number;
  z: number;
}

interface SpatialGridCache {
  len: number;
  cellSize: number;
  cells: Map<number, BoxCollider2D[]>;
}

const SPATIAL_THRESHOLD = 64;
const GRID_CELL_SIZE = 24;
const spatialCache = new WeakMap<readonly BoxCollider2D[], SpatialGridCache>();

function cellKey(cx: number, cz: number): number {
  return ((cx + 32768) << 16) ^ (cz + 32768);
}

function getSpatialGrid(colliders: readonly BoxCollider2D[]): SpatialGridCache | null {
  if (colliders.length <= SPATIAL_THRESHOLD) return null;
  let cache = spatialCache.get(colliders);
  if (cache && cache.len === colliders.length) return cache;

  // Streaming only ever appends, so a longer list keeps its grid and adds the new boxes to it.
  const grown = cache !== undefined && cache.len < colliders.length;
  const cells = grown ? cache!.cells : new Map<number, BoxCollider2D[]>();
  const cs = GRID_CELL_SIZE;
  for (let i = grown ? cache!.len : 0; i < colliders.length; i++) {
    const box = colliders[i];
    const minCx = Math.floor(box.minX / cs);
    const maxCx = Math.floor(box.maxX / cs);
    const minCz = Math.floor(box.minZ / cs);
    const maxCz = Math.floor(box.maxZ / cs);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = cellKey(cx, cz);
        let bucket = cells.get(k);
        if (!bucket) {
          bucket = [];
          cells.set(k, bucket);
        }
        bucket.push(box);
      }
    }
  }
  cache = { len: colliders.length, cellSize: cs, cells };
  spatialCache.set(colliders, cache);
  return cache;
}

function collectNearbyColliders(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  colliders: readonly BoxCollider2D[],
  out: BoxCollider2D[],
  seen: Set<BoxCollider2D>
): readonly BoxCollider2D[] {
  const grid = getSpatialGrid(colliders);
  if (!grid) return colliders;

  out.length = 0;
  seen.clear();
  const cs = grid.cellSize;
  const cMinX = Math.floor(minX / cs);
  const cMaxX = Math.floor(maxX / cs);
  const cMinZ = Math.floor(minZ / cs);
  const cMaxZ = Math.floor(maxZ / cs);

  for (let cx = cMinX; cx <= cMaxX; cx++) {
    for (let cz = cMinZ; cz <= cMaxZ; cz++) {
      const bucket = grid.cells.get(cellKey(cx, cz));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const b = bucket[i];
        if (!seen.has(b)) {
          seen.add(b);
          out.push(b);
        }
      }
    }
  }
  return out;
}

const scratchBoxes: BoxCollider2D[] = [];
const scratchSeen = new Set<BoxCollider2D>();

function overlapsVertical(box: BoxCollider2D, entityY?: number, entityHeight = 1.75): boolean {
  if (entityY === undefined) return true;
  // Allow stepping/landing onto top or flying cleanly over obstacle
  if (box.maxY !== undefined && entityY >= box.maxY - 0.42) return false;
  // Allow walking cleanly underneath floating sky islands / high overhead arches
  if (box.minY !== undefined && entityY + entityHeight <= box.minY + 0.08) return false;
  return true;
}

/**
 * Resolves 3D-height-aware circle-vs-AABB collisions with smooth wall sliding so characters
 * never clip through dungeon walls, cliffs, boulders, trees, pavilions, or locked gates,
 * while still being able to fly over low props or stand atop walkable boulders/platforms.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: readonly BoxCollider2D[],
  entityY?: number,
  entityHeight = 1.75
): Vec2 {
  let px = x;
  let pz = z;

  const pad = radius + 2.5;
  const candidates = collectNearbyColliders(px - pad, px + pad, pz - pad, pz + pad, colliders, scratchBoxes, scratchSeen);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < candidates.length; i++) {
      const box = candidates[i];
      if (!box.active) continue;
      if (!overlapsVertical(box, entityY, entityHeight)) continue;

      const closestX = Math.max(box.minX, Math.min(px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));

      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += (dx / dist) * overlap;
          pz += (dz / dist) * overlap;
        } else {
          // Circle center is inside the box; push out along the shallowest axis
          const penLeft = Math.abs(px - box.minX);
          const penRight = Math.abs(box.maxX - px);
          const penTop = Math.abs(pz - box.minZ);
          const penBottom = Math.abs(box.maxZ - pz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);

          if (minPen === penLeft) px = box.minX - radius;
          else if (minPen === penRight) px = box.maxX + radius;
          else if (minPen === penTop) pz = box.minZ - radius;
          else pz = box.maxZ + radius;
        }
      }
    }
  }

  return { x: px, z: pz };
}

/**
 * Returns the highest walkable solid top surface (boulder, cliff ledge, stone altar, fire pit)
 * under (x, z) that the character can cleanly stand on without popping upward through ceilings.
 */
export function getSolidColliderSurfaceHeight(
  x: number,
  z: number,
  currentY: number,
  colliders: readonly BoxCollider2D[],
  baseGroundY: number,
  footPad = 0.28
): number {
  let bestY = baseGroundY;
  const candidates = collectNearbyColliders(
    x - footPad - 0.5,
    x + footPad + 0.5,
    z - footPad - 0.5,
    z + footPad + 0.5,
    colliders,
    scratchBoxes,
    scratchSeen
  );
  for (let i = 0; i < candidates.length; i++) {
    const box = candidates[i];
    if (!box.active || !box.walkableTop || box.maxY === undefined) continue;
    if (
      x >= box.minX - footPad &&
      x <= box.maxX + footPad &&
      z >= box.minZ - footPad &&
      z <= box.maxZ + footPad
    ) {
      // Allow smooth step-up (<= 0.72m) or landing from above onto boulder/cliff tops
      if (currentY >= box.maxY - 0.72 && box.maxY > bestY) {
        bestY = box.maxY;
      }
    }
  }
  return bestY;
}

export function isPointBlocked(
  x: number,
  z: number,
  colliders: readonly BoxCollider2D[],
  padding = 0.2,
  pointY?: number
): boolean {
  const candidates = collectNearbyColliders(
    x - padding - 0.5,
    x + padding + 0.5,
    z - padding - 0.5,
    z + padding + 0.5,
    colliders,
    scratchBoxes,
    scratchSeen
  );
  for (let i = 0; i < candidates.length; i++) {
    const box = candidates[i];
    if (!box.active) continue;
    if (pointY !== undefined) {
      if (box.maxY !== undefined && pointY > box.maxY) continue;
      if (box.minY !== undefined && pointY < box.minY) continue;
    }
    if (
      x >= box.minX - padding &&
      x <= box.maxX + padding &&
      z >= box.minZ - padding &&
      z <= box.maxZ + padding
    ) {
      return true;
    }
  }
  return false;
}

export interface RaycastHit2D {
  t: number; // 0..1 fraction along segment (origin -> target)
  x: number;
  z: number;
  collider: BoxCollider2D;
}

/** The place itself when somebody fits there, else the nearest one around it that is free. */
export function nearestFreeSpot(
  x: number,
  z: number,
  colliders: readonly BoxCollider2D[],
  groundAt: (x: number, z: number) => number,
  y = groundAt(x, z),
  radius = 0.7
): Vec2 {
  // Standing on top of something is standing free.
  const free = (px: number, pz: number, py: number): boolean => !isPointBlocked(px, pz, colliders, radius, py + 0.9);
  if (free(x, z, y)) return { x, z };
  for (let r = 1; r <= 60; r += 1) {
    const steps = Math.max(8, Math.round(r * 4));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      if (free(px, pz, groundAt(px, pz))) return { x: px, z: pz };
    }
  }
  return { x, z };
}

/**
 * Analytical 2D slab raycast against active AABB colliders (with spatial-grid acceleration & optional Y check).
 * Used for smooth spring-arm camera checks and enemy charge wall-slam detection.
 */
export function raycastColliders2D(
  ox: number,
  oz: number,
  tx: number,
  tz: number,
  colliders: readonly BoxCollider2D[],
  padding = 0,
  rayY?: number,
  forCamera = false
): RaycastHit2D | null {
  const dx = tx - ox;
  const dz = tz - oz;
  let bestT = 1.0;
  let bestCol: BoxCollider2D | null = null;

  const rMinX = Math.min(ox, tx) - padding - 0.5;
  const rMaxX = Math.max(ox, tx) + padding + 0.5;
  const rMinZ = Math.min(oz, tz) - padding - 0.5;
  const rMaxZ = Math.max(oz, tz) + padding + 0.5;
  const candidates = collectNearbyColliders(rMinX, rMaxX, rMinZ, rMaxZ, colliders, scratchBoxes, scratchSeen);

  for (let i = 0; i < candidates.length; i++) {
    const box = candidates[i];
    if (!box.active) continue;
    if (forCamera && box.ignoreCamera) continue;
    if (rayY !== undefined) {
      if (box.maxY !== undefined && rayY > box.maxY + 0.15) continue;
      if (box.minY !== undefined && rayY < box.minY - 0.15) continue;
    }
    const minX = box.minX - padding;
    const maxX = box.maxX + padding;
    const minZ = box.minZ - padding;
    const maxZ = box.maxZ + padding;

    let tmin = 0;
    let tmax = bestT;

    if (Math.abs(dx) < 1e-8) {
      if (ox < minX || ox > maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (minX - ox) * invD;
      let t2 = (maxX - ox) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-8) {
      if (oz < minZ || oz > maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (minZ - oz) * invD;
      let t2 = (maxZ - oz) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin < bestT) {
      bestT = tmin;
      bestCol = box;
    }
  }

  if (!bestCol) return null;
  return {
    t: bestT,
    x: ox + dx * bestT,
    z: oz + dz * bestT,
    collider: bestCol,
  };
}
