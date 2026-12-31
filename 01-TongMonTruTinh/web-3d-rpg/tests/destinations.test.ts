import { describe, expect, it } from 'vitest';
import { generateOpenZoneBlueprint, OPEN_WORLD_REGIONS, type OpenWorldRegionId } from '../src/core/openWorldGenerator';
import { isPointBlocked, nearestFreeSpot } from '../src/core/collision';
import { getZoneSurfaceHeight } from '../src/core/groundDetail';
import type { BoxCollider2D } from '../src/core/types';
import type { AssetLibrary } from '../src/engine/assetLoader';
import { buildPieces } from '../src/engine/world/pieces';
import { NPCS } from '../src/data/quests/npcs';
import { DESTINATIONS, PIECE_SIZE, type Piece } from '../src/data/zones/destinations';

const IDS = OPEN_WORLD_REGIONS.map((r) => r.id) as OpenWorldRegionId[];

const box = ([kind, x, z, turn = 0, scale = 1]: Piece) => {
  const [a, b] = PIECE_SIZE[kind];
  return { kind, x, z, hx: (turn % 2 ? b : a) * scale, hz: (turn % 2 ? a : b) * scale };
};
const gap = (b: ReturnType<typeof box>, x: number, z: number): number => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.hx), Math.max(0, Math.abs(z - b.z) - b.hz));

describe.each(IDS)('the heart of %s', (id) => {
  const bp = generateOpenZoneBlueprint(id, 'tu_la');
  const d = DESTINATIONS[id];
  const pieces = d.heart.map(box);

  it('leaves the roads, people, shrines and towers free', () => {
    const fixed = [
      { id: 'spawn', x: bp.playerSpawn.x, z: bp.playerSpawn.z },
      ...NPCS.filter((n) => n.zoneId === id), ...bp.elders.map((e) => ({ id: 'elder', x: e.x, z: e.z })), ...bp.waypoints, ...bp.pois, ...bp.vistas, ...bp.chests, ...(bp.portals ?? []),
    ].filter((p) => Math.hypot(p.x, p.z) < 60);
    expect(fixed.length).toBeGreaterThan(4);
    const hits: string[] = [];
    for (const p of pieces) {
      for (const f of fixed) if (gap(p, f.x, f.z) < 1.8) hits.push(`${p.kind}@${p.x},${p.z} on ${f.id}`);
      if (gap(p, 0, p.z) < 3.5) hits.push(`${p.kind}@${p.x},${p.z} on the north road`);
      if (gap(p, p.x, 0) < 1.5) hits.push(`${p.kind}@${p.x},${p.z} on the east road`);
      for (const q of pieces) if (q !== p && Math.abs(p.x - q.x) < p.hx + q.hx - 0.6 && Math.abs(p.z - q.z) < p.hz + q.hz - 0.6) hits.push(`${p.kind}@${p.x},${p.z} in ${q.kind}@${q.x},${q.z}`);
    }
    expect(hits).toEqual([]);
  });

  it('leaves the middle of the boss arena free to fight in', () => {
    for (const p of d.arena.map(box)) expect(gap(p, 0, 0), p.kind).toBeGreaterThan(11);
  });
});

describe('an old save in a new building', () => {
  it.each(IDS)('is set free beside every piece of %s', (id) => {
    const ground = (x: number, z: number): number => getZoneSurfaceHeight(id, x, z);
    const { solids } = buildPieces({} as AssetLibrary, id, DESTINATIONS[id].heart, { x: 0, z: 0 }, ground);
    const colliders = solids.map((b, i) => ({ id: `s${i}`, minX: b.x - b.halfX, maxX: b.x + b.halfX, minZ: b.z - b.halfZ, maxZ: b.z + b.halfZ, minY: b.minY, maxY: b.maxY, active: true })) as BoxCollider2D[];
    expect(colliders.length).toBeGreaterThan(2);
    for (const c of colliders) {
      const [x, z] = [(c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2];
      const at = nearestFreeSpot(x, z, colliders, ground);
      expect(isPointBlocked(at.x, at.z, colliders, 0.7, ground(at.x, at.z) + 0.9), c.id).toBe(false);
      expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(16);
    }
    // The sizes the clearance test relies on must hold what is really solid.
    for (const b of solids) {
      const inside = DESTINATIONS[id].heart.map(box).some((p) => Math.abs(b.x - p.x) + b.halfX <= p.hx + 0.8 && Math.abs(b.z - p.z) + b.halfZ <= p.hz + 0.8);
      expect(inside, `${b.x.toFixed(1)},${b.z.toFixed(1)}`).toBe(true);
    }
  });
});

describe('destinations side by side', () => {
  it('gives every zone a great landmark of its own', () => {
    const owners = new Map<string, string[]>();
    for (const id of IDS) for (const l of generateOpenZoneBlueprint(id, 'tu_la').landmarks) owners.set(l.prefab, [...new Set([...(owners.get(l.prefab) ?? []), id])]);
    expect(new Set(IDS.map((id) => DESTINATIONS[id].great)).size).toBe(IDS.length);
    for (const id of IDS) expect(owners.get(DESTINATIONS[id].great), id).toEqual([id]);
  });

  it('never repeats a plan', () => {
    // The share of ground, on a 2 m grid, that is built on in one zone and not in the other.
    const plan = (id: OpenWorldRegionId): Set<number> => {
      const out = new Set<number>();
      for (const p of DESTINATIONS[id].heart.map(box)) for (let x = -36; x <= 36; x += 2) for (let z = -36; z <= 36; z += 2) if (gap(p, x, z) === 0) out.add(x * 100 + z);
      return out;
    };
    const plans = new Map(IDS.map((id) => [id, plan(id)]));
    for (const a of IDS) for (const b of IDS) {
      if (a >= b) continue;
      const shared = [...plans.get(a)!].filter((c) => plans.get(b)!.has(c)).length;
      const all = new Set([...plans.get(a)!, ...plans.get(b)!]).size;
      expect(shared / all, `${a} ${b}`).toBeLessThan(0.45);
      const kinds = (id: OpenWorldRegionId): string => [...DESTINATIONS[id].heart.map((p) => p[0])].sort().join();
      expect(kinds(a), `${a} ${b}`).not.toBe(kinds(b));
    }
  });
});
