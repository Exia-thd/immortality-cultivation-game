import { describe, expect, it } from 'vitest';
import { assembleDungeon, FLOOR_BANDS, getFloorBand } from '../src/core/dungeonAssembler';
import { clampMapId, dungeonRng, generateDungeonBlueprint, getMapScaling, MAX_MAP_ID, TILE_SIZE } from '../src/core/dungeonGenerator';
import { DUNGEON_MODIFIERS, lootBonus, modifierPicks, modifierSet, rollModifierChoices } from '../src/core/dungeonModifiers';
import { BIOMES, LAYOUT_ARCHETYPES } from '../src/data/dungeon/biomes';
import { ROOM_BY_KIND, ROOM_TEMPLATES } from '../src/data/dungeon/rooms';

const SAMPLE = [...Array.from({ length: 60 }, (_, i) => i + 1), ...Array.from({ length: 180 }, (_, i) => clampMapId(61 + i * 55)), MAX_MAP_ID];

describe('room templates', () => {
  it('has at least 40 unique hand-made rooms of every kind', () => {
    expect(ROOM_TEMPLATES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(ROOM_TEMPLATES.map((r) => r.rows.join('/'))).size).toBe(ROOM_TEMPLATES.length);
    for (const pool of Object.values(ROOM_BY_KIND)) expect(pool.length).toBeGreaterThanOrEqual(3);
  });

  it.each(ROOM_TEMPLATES.map((r) => [r.id, r] as const))('%s is rectangular text, connected, and open on all four sides', (_id, t) => {
    const w = t.rows[0].length;
    expect(t.rows.every((r) => r.length === w && /^[.#ohcsad]+$/.test(r))).toBe(true);
    const floor = (x: number, z: number) => t.rows[z]?.[x] !== undefined && t.rows[z][x] !== '#';
    const all = t.rows.flatMap((r, z) => [...r].map((_, x) => [x, z] as const)).filter(([x, z]) => floor(x, z));
    const seen = new Set([all[0].join()]);
    const stack = [all[0]];
    while (stack.length) {
      const [x, z] = stack.pop()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = [x + dx, z + dz] as const;
        if (floor(...n) && !seen.has(n.join())) {
          seen.add(n.join());
          stack.push(n);
        }
      }
    }
    expect(seen.size).toBe(all.length);
    expect(t.rows[0]).toContain('.');
    expect(t.rows[t.rows.length - 1]).toContain('.');
    expect(t.rows.some((r) => r[0] === '.')).toBe(true);
    expect(t.rows.some((r) => r[w - 1] === '.')).toBe(true);
    if (t.kind === 'treasure') expect(t.rows.join('')).toContain('c');
    if (t.kind === 'rest') expect(t.rows.join('')).toContain('s');
  });
});

describe('assembled dungeons', () => {
  it('joins every room through doors that touch floor on both sides, at every depth', { timeout: 30_000 }, () => {
    for (const id of SAMPLE) {
      const bp = generateDungeonBlueprint(id, 'tu_la');
      const owner = new Map<string, string>();
      for (const r of bp.rooms) {
        for (const t of r.tiles) {
          expect(owner.has(`${t.tx},${t.tz}`), `overlap on map ${id}`).toBe(false);
          owner.set(`${t.tx},${t.tz}`, r.id);
        }
      }
      const links = new Map<string, Set<string>>();
      for (const s of bp.wallSegments.filter((w) => w.kind === 'wall_doorway' || w.kind === 'wall_gated')) {
        const [dx, dz] = s.rotY === 0 ? [0, 0.5] : [0.5, 0];
        const at = (k: number) => owner.get(`${Math.round(s.x / TILE_SIZE + dx * k)},${Math.round(s.z / TILE_SIZE + dz * k)}`);
        const [a, b] = [at(1), at(-1)];
        expect(a && b && a !== b, `dangling door on map ${id}`).toBe(true);
        for (const [p, q] of [[a!, b!], [b!, a!]]) links.set(p, (links.get(p) ?? new Set()).add(q));
      }
      const seen = new Set(['room-hub']);
      const queue = ['room-hub'];
      while (queue.length) for (const n of links.get(queue.pop()!) ?? []) if (!seen.has(n)) queue.push(n) && seen.add(n);
      expect(seen.size, `map ${id}`).toBe(bp.rooms.length);
      expect(links.get('room-boss')!.size).toBe(1);
    }
  });

  it('gets longer with depth and never puts monsters in rest rooms or walls', () => {
    const avg = (from: number) => {
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += generateDungeonBlueprint(from + i, 'tu_la').rooms.length;
      return sum / 24;
    };
    const sizes = [1, 60, 600, 5000].map(avg);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    for (const id of SAMPLE.slice(0, 80)) {
      const bp = generateDungeonBlueprint(id, 'dia_nguc');
      const role = new Map(bp.rooms.flatMap((r) => r.tiles.map((t) => [`${t.tx},${t.tz}`, r.role] as const)));
      for (const e of bp.enemySpawns) {
        const at = role.get(`${Math.round(e.x / TILE_SIZE)},${Math.round(e.z / TILE_SIZE)}`);
        expect(at, `${e.id}`).toBeDefined();
        expect(at).not.toBe('rest');
      }
    }
  });

  it('gives different floors different shapes', () => {
    const shape = (id: number) => generateDungeonBlueprint(id, 'tu_la').rooms.map((r) => `${r.txMin},${r.tzMin},${r.tiles.length}`).join('|');
    const ids = Array.from({ length: 200 }, (_, i) => 1 + i * 49);
    expect(new Set(ids.map(shape)).size).toBe(200);
  });

  it('keeps scaling monotonic and within reach of a geared party', () => {
    let last = 0;
    for (const id of [1, 10, 50, 51, 100, 500, 2000, 5000, 9999]) {
      const s = getMapScaling(id, 'pham_nhan');
      expect(s.hpScale).toBeGreaterThan(last);
      last = s.hpScale;
    }
    expect(last).toBeLessThan(250);
  });
});

describe('every floor', () => {
  it('finds a room arrangement for all 9,999 maps', () => {
    let rooms = 0;
    for (let id = 1; id <= MAX_MAP_ID; id++) {
      const layout = LAYOUT_ARCHETYPES[(id - 1) % LAYOUT_ARCHETYPES.length];
      rooms += assembleDungeon(id, layout, (id - 1) % BIOMES.length, dungeonRng(id)).rooms.length;
    }
    expect(rooms / MAX_MAP_ID).toBeGreaterThan(10);
  }, 30_000);
});

describe('modifiers', () => {
  it('has 12 modifiers and offers three stable, unused cards per pick', () => {
    expect(DUNGEON_MODIFIERS).toHaveLength(12);
    const a = rollModifierChoices(777, 0, []);
    expect(a).toEqual(rollModifierChoices(777, 0, []));
    expect(new Set(a.map((x) => x.id)).size).toBe(3);
    expect(rollModifierChoices(777, 1, [a[0].id]).some((x) => x.id === a[0].id)).toBe(false);
  });

  it('asks for more picks deeper down', () => {
    expect([1, 50, 51, 501, 2001, 9999].map(modifierPicks)).toEqual([0, 0, 1, 2, 3, 3]);
    expect(FLOOR_BANDS[FLOOR_BANDS.length - 1].to).toBe(MAX_MAP_ID);
    expect(getFloorBand(500).id).toBe('tham_uyen');
  });

  it('applies speed and elite modifiers to spawns', () => {
    const plain = generateDungeonBlueprint(120, 'pham_nhan');
    const fast = generateDungeonBlueprint(120, 'pham_nhan', ['cuong_phong']);
    expect(fast.enemySpawns[0].speedScale).toBeCloseTo(plain.enemySpawns[0].speedScale * 1.25);
    const elites = (bp: typeof plain) => bp.enemySpawns.filter((e) => e.eliteAffix).length;
    let base = 0;
    let boosted = 0;
    for (let id = 1; id <= 30; id++) {
      base += elites(generateDungeonBlueprint(id, 'pham_nhan'));
      boosted += elites(generateDungeonBlueprint(id, 'pham_nhan', ['tinh_anh']));
    }
    expect(boosted).toBeGreaterThan(base * 1.2);
  });

  it('adds up loot and only pays the time limit when it was met', () => {
    expect(lootBonus(['huyet_nguyet', 'thoi_han'], 200)).toBeCloseTo(0.6);
    expect(lootBonus(['huyet_nguyet', 'thoi_han'], 400)).toBeCloseTo(0.2);
    expect(modifierSet(['nope', 'don_dao', 'don_dao']).size).toBe(1);
  });
});
