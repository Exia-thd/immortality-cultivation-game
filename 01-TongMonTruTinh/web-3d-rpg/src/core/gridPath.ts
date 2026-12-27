import type { BoxCollider2D } from './types';

/** Ways round walls on a one-metre grid, for the arrow inside the Secret Realm. */
export class GridMap {
  readonly width: number;
  readonly height: number;
  private readonly blocked: Uint8Array;

  constructor(
    colliders: readonly BoxCollider2D[],
    private readonly minX: number,
    private readonly minZ: number,
    maxX: number,
    maxZ: number,
    clearance = 0.55
  ) {
    this.width = Math.max(1, Math.ceil(maxX - minX) + 1);
    this.height = Math.max(1, Math.ceil(maxZ - minZ) + 1);
    this.blocked = new Uint8Array(this.width * this.height);
    for (const b of colliders) {
      // Low steps are walked over; the gate opens by itself once the key is there.
      if (!b.active || b.isGate || (b.maxY !== undefined && b.walkableTop && b.maxY < 0.5)) continue;
      const x0 = Math.max(0, Math.ceil(b.minX - clearance - minX));
      const x1 = Math.min(this.width - 1, Math.floor(b.maxX + clearance - minX));
      const z0 = Math.max(0, Math.ceil(b.minZ - clearance - minZ));
      const z1 = Math.min(this.height - 1, Math.floor(b.maxZ + clearance - minZ));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.blocked[z * this.width + x] = 1;
    }
  }

  private cell(x: number, z: number): number {
    const cx = Math.max(0, Math.min(this.width - 1, Math.round(x - this.minX)));
    const cz = Math.max(0, Math.min(this.height - 1, Math.round(z - this.minZ)));
    return cz * this.width + cx;
  }

  private at(cell: number): { x: number; z: number } {
    return { x: (cell % this.width) + this.minX, z: Math.floor(cell / this.width) + this.minZ };
  }

  private clear(ax: number, az: number, bx: number, bz: number): boolean {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let i = 1; i < n; i++) if (this.blocked[this.cell(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)]) return false;
    return true;
  }

  /** The furthest point of the way that is in plain sight, with the length of the whole way. */
  next(from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number; length: number } {
    const straight = { x: to.x, z: to.z, length: Math.hypot(to.x - from.x, to.z - from.z) };
    const start = this.cell(from.x, from.z);
    const came = new Int32Array(this.width * this.height).fill(-1);
    const queue = [start];
    came[start] = start;
    let best = start;
    let bestDist = straight.length;
    for (let head = 0; head < queue.length && bestDist > 1.5; head++) {
      const c = queue[head];
      const p = this.at(c);
      const d = Math.hypot(p.x - to.x, p.z - to.z);
      if (d < bestDist) [best, bestDist] = [c, d];
      const cx = c % this.width;
      for (const [dx, dz] of STEPS) {
        const nx = cx + dx;
        const n = c + dx + dz * this.width;
        if (nx < 0 || nx >= this.width || n < 0 || n >= came.length || came[n] >= 0 || this.blocked[n]) continue;
        if (dx && dz && (this.blocked[c + dx] || this.blocked[c + dz * this.width])) continue;
        came[n] = c;
        queue.push(n);
      }
    }
    // Shut in, or the goal stands inside something wide: the straight line is the best that can be said.
    if (bestDist > 5) return straight;
    const way: Array<{ x: number; z: number }> = [];
    for (let c = best; c !== start; c = came[c]) way.push(this.at(c));
    way.reverse();
    let length = bestDist;
    let last = from;
    for (const p of way) {
      length += Math.hypot(p.x - last.x, p.z - last.z);
      last = p;
    }
    for (let i = way.length - 1; i >= 0; i--) {
      if (!this.clear(from.x, from.z, way[i].x, way[i].z)) continue;
      return i === way.length - 1 ? { ...straight, length } : { ...way[i], length };
    }
    return way[0] ? { ...way[0], length } : straight;
  }
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
