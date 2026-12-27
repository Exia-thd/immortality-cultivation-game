import { describe, expect, it } from 'vitest';
import { enemyStats, floorLevel, levelInBand, MAX_FLOOR_LEVEL, sideXp, STORY_LEVELS, xpForLevel } from '../src/core/enemyScaling';
import { computeMaxHp, computePlayerAttack, computePlayerDefense, createInitialPlayerState, grantXp } from '../src/core/combatMath';
import { generateDungeonBlueprint } from '../src/core/dungeonGenerator';
import { generateOpenZoneBlueprint, OPEN_WORLD_REGIONS } from '../src/core/openWorldGenerator';
import { GridMap } from '../src/core/gridPath';
import type { PlayerState, RealmIndex } from '../src/core/types';
import { ENEMY_ARCHETYPES } from '../src/data/enemies';
import { REALMS } from '../src/data/realms';
import { MAIN_STORY } from '../src/data/quests/mainStory';
import { foesWanted } from '../src/game/questWorld';

/** Plain blows a second, combo and crits included, from someone who attacks without a pause. */
const BLOWS_PER_SECOND = 4.5;

function heroAt(level: number): PlayerState {
  const p = createInitialPlayerState('ThuyTien', 'pham_nhan');
  p.realmIndex = (REALMS.filter((r) => r.minLevel <= level).length - 1) as RealmIndex;
  while (p.level < level) grantXp(p, p.xpToNext);
  p.maxHp = computeMaxHp(p.classId, p.level, p.realmIndex);
  return p;
}

const secondsToBeat = (kind: keyof typeof ENEMY_ARCHETYPES, level: number): number => {
  const foe = enemyStats(ENEMY_ARCHETYPES[kind], level);
  return foe.hp / Math.max(1, computePlayerAttack(heroAt(level)) - foe.defense * 0.55) / BLOWS_PER_SECOND;
};

describe('fight length', () => {
  it.each([5, 9, 12, 16, 19, 22, 25, 30])('stays in range for a hero without gear at level %i', (level) => {
    expect(secondsToBeat('goblin', level)).toBeGreaterThan(1.2);
    expect(secondsToBeat('paladin', level)).toBeLessThan(14);
    expect(secondsToBeat('miniboss', level)).toBeGreaterThan(14);
    expect(secondsToBeat('miniboss', level)).toBeLessThan(50);
    expect(secondsToBeat('boss', level)).toBeGreaterThan(50);
    expect(secondsToBeat('boss', level)).toBeLessThan(180);
  });

  it('makes a boss deadly to someone who never defends, yet never in a blow or two', () => {
    for (const level of [5, 12, 19, 25, 30]) {
      const p = heroAt(level);
      const blow = enemyStats(ENEMY_ARCHETYPES.boss, level).attack - computePlayerDefense(p) * 0.55;
      const blows = p.maxHp / blow;
      expect(blows).toBeGreaterThan(4);
      expect(blows).toBeLessThan(12);
    }
  });
});

describe('levels along the way', () => {
  it('has every zone cover the level at which the story comes through', () => {
    OPEN_WORLD_REGIONS.forEach((zone, i) => {
      expect(levelInBand(zone.levelBand, STORY_LEVELS[i])).toBe(STORY_LEVELS[i]);
      expect(zone.levelBand[1]).toBeGreaterThanOrEqual(STORY_LEVELS[i + 1]);
      expect(zone.subtitle).toContain(`Cấp ${zone.levelBand[0]}–${zone.levelBand[1]}`);
    });
  });

  it('brings a player through the story neither far behind nor far ahead', () => {
    const p = createInitialPlayerState('ThuyTien', 'pham_nhan');
    while (p.level < STORY_LEVELS[0]) grantXp(p, p.xpToNext);
    OPEN_WORLD_REGIONS.forEach((zone, i) => {
      expect(Math.abs(p.level - STORY_LEVELS[i])).toBeLessThanOrEqual(2);
      for (const q of MAIN_STORY.filter((d) => d.zoneId === zone.id)) {
        for (const o of q.objectives) {
          if (o.spec.kind !== 'kill') continue;
          const level = levelInBand(zone.levelBand, p.level);
          const kind = o.spec.tag === 'world_boss' || o.spec.tag === 'dungeon_boss' ? 'boss' : zone.mobPool[0];
          grantXp(p, enemyStats(ENEMY_ARCHETYPES[kind], level).xp * o.spec.count);
        }
        grantXp(p, q.rewards.xp ?? 0);
      }
    });
    expect(p.level).toBeGreaterThanOrEqual(27);
    expect(p.level).toBeLessThanOrEqual(32);
  });

  it('keeps side jobs worth doing in every zone', () => {
    OPEN_WORLD_REGIONS.forEach((_, i) => expect(sideXp(i) / xpForLevel(STORY_LEVELS[i])).toBeGreaterThan(0.08));
  });

  it('gives every spawn a level range, fixed inside the Secret Realm', () => {
    for (const sp of generateOpenZoneBlueprint('maple_hills', 'pham_nhan').enemySpawns) expect(sp.band[0]).toBeLessThan(sp.band[1]);
    for (const id of [1, 30, 9999]) for (const sp of generateDungeonBlueprint(id, 'tu_la').enemySpawns) expect(sp.band).toEqual([floorLevel(id), floorLevel(id)]);
    expect(floorLevel(9999)).toBe(MAX_FLOOR_LEVEL);
  });
});

describe('hunts', () => {
  it('knows which steps need demons to keep coming', () => {
    expect(foesWanted({ kind: 'kill', count: 6 }, 2)).toBe(4);
    expect(foesWanted({ kind: 'signal', key: 'skill:hit', count: 3 }, 1)).toBe(2);
    expect(foesWanted({ kind: 'collect', itemId: 'yeu_dan_ha', count: 3 }, 0)).toBe(3);
    expect(foesWanted({ kind: 'kill', count: 1, tag: 'world_boss' }, 0)).toBe(0);
    expect(foesWanted({ kind: 'collect', itemId: 'linh_thao', count: 3 }, 0)).toBe(0);
    expect(foesWanted({ kind: 'talk', npcId: 'x' }, 0)).toBe(0);
  });
});

describe('the arrow inside the Secret Realm', () => {
  it('leads round a wall instead of into it', () => {
    const wall = { id: 'w', minX: -10, maxX: 6, minZ: 9.5, maxZ: 10.5, active: true };
    const map = new GridMap([wall], -12, -2, 12, 22);
    const way = map.next({ x: 0, z: 0 }, { x: 0, z: 20 });
    expect(way.x).toBeGreaterThan(5);
    expect(way.length).toBeGreaterThan(22);
    const open = map.next({ x: 10, z: 0 }, { x: 10, z: 20 });
    expect(open).toMatchObject({ x: 10, z: 20 });
  });

  it.each([1, 2, 7, 40, 250, 9999])('finds the key and the gate on floor %i by walking', (id) => {
    const bp = generateDungeonBlueprint(id, 'pham_nhan');
    const map = new GridMap(bp.colliders, bp.bounds.minX - 2, bp.bounds.minZ - 2, bp.bounds.maxX + 2, bp.bounds.maxZ + 2);
    const walk = (from: { x: number; z: number }, to: { x: number; z: number }): number => {
      let at = from;
      for (let i = 0; i < 60; i++) {
        const n = map.next(at, to);
        at = { x: n.x, z: n.z };
        if (Math.hypot(at.x - to.x, at.z - to.z) < 0.1) return i + 1;
      }
      return -1;
    };
    const key = bp.chests.find((c) => c.grantsKey)!;
    expect(walk(bp.playerSpawn, key)).toBeGreaterThan(0);
    expect(walk(key, bp.bossGatePos)).toBeGreaterThan(0);
  });
});
