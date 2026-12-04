import { BoxCollider2D } from './types';

export interface Vec2 {
  x: number;
  z: number;
}

/**
 * Resolves circle-vs-AABB collisions with smooth wall sliding so characters
 * never clip through dungeon walls, pillars, or locked gates.
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  radius: number,
  colliders: readonly BoxCollider2D[]
): Vec2 {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (const box of colliders) {
      if (!box.active) continue;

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

export function isPointBlocked(x: number, z: number, colliders: readonly BoxCollider2D[], padding = 0.2): boolean {
  for (const box of colliders) {
    if (!box.active) continue;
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

/**
 * Analytical 2D slab raycast against active AABB colliders.
 * Used for smooth spring-arm camera checks and enemy charge wall-slam detection.
 */
export function raycastColliders2D(
  ox: number,
  oz: number,
  tx: number,
  tz: number,
  colliders: readonly BoxCollider2D[],
  padding = 0
): RaycastHit2D | null {
  const dx = tx - ox;
  const dz = tz - oz;
  let bestT = 1.0;
  let bestCol: BoxCollider2D | null = null;

  for (const box of colliders) {
    if (!box.active) continue;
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
