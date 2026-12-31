import { describe, expect, it } from 'vitest';
import { nearestFreeSpot, isPointBlocked } from '../src/core/collision';
import { generateOpenZoneBlueprint, getSiteActivities, getWildSites, OPEN_WORLD_REGIONS } from '../src/core/openWorldGenerator';
import { plainCampShare } from '../src/core/siteActivity';
import { TRIAL_KINDS } from '../src/core/trials';
import { SEAL_HINTS } from '../src/data/zones/seals';
import { showsArrow } from '../src/core/exploration';
import type { BoxCollider2D } from '../src/core/types';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

describe.each(OPEN_WORLD_REGIONS.map((r) => r.id))('activities of %s', (id) => {
  const bp = generateOpenZoneBlueprint(id, 'tu_la');
  const foes = new Map(bp.enemySpawns.map((e) => [e.id, e]));

  it('keeps ordinary camps to a third and lets the others sleep without foes or chests', () => {
    expect(plainCampShare(getWildSites(id), getSiteActivities(id))).toBeLessThanOrEqual(0.35);
    for (const s of getWildSites(id)) {
      if (getSiteActivities(id).get(s.id) !== 'dormant') continue;
      expect(foes.has(`z-${id}-${s.id}-m0`)).toBe(false);
    }
    expect(bp.ashes.length).toBeGreaterThan(50);
  });

  it('gives each kind of camp what it needs to play its part', () => {
    expect(new Set(bp.camps.map((c) => c.style)).size).toBe(5);
    for (const c of bp.camps) {
      expect(c.foes.length).toBeGreaterThanOrEqual(3);
      const all = c.foes.map((f) => foes.get(f)!);
      expect(all.every(Boolean)).toBe(true);
      expect(all.every((f) => Boolean(f.held) === (c.style === 'ambush'))).toBe(true);
      if (c.style === 'ambush' || c.style === 'hoard') expect(bp.chests.some((k) => k.id.startsWith(c.id)), c.id).toBe(true);
      if (c.style === 'nest') expect(all[0].bulk).toBeGreaterThan(1);
      if (c.style === 'patrol') expect(all[0].patrolRadius).toBeGreaterThan(5);
      if (c.style === 'feud') expect(c.foes.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('spreads all seven trials and seals a third of them behind the art of the zone', () => {
    const trials = bp.pois.filter((p) => p.trial);
    expect(new Set(trials.map((p) => p.trial!.kind)).size).toBe(TRIAL_KINDS.length);
    const sealed = trials.filter((p) => p.trial!.sealed);
    expect(sealed.length * 3).toBeGreaterThanOrEqual(trials.length);
    expect(sealed.length).toBeGreaterThanOrEqual(2);
    expect(SEAL_HINTS[id].vi && SEAL_HINTS[id].en).toBeTruthy();
    if (id === 'volcanic_basin') return;
    const nodes = bp.pois.filter((p) => p.kind === 'mechanic');
    for (const s of sealed) expect(Math.min(...nodes.map((n) => dist(n, s))), s.id).toBeLessThan(70);
  });

  it('has room for the towers and no two things with one name', () => {
    const ids = [...bp.pois, ...bp.vistas, ...bp.enemySpawns, ...bp.chests].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const v of bp.vistas) for (const p of bp.pois) expect(dist(v, p), `${v.id} ${p.id}`).toBeGreaterThan(9);
  });
});

describe('standing free', () => {
  const box = (minX: number, maxX: number, minZ: number, maxZ: number): BoxCollider2D => ({ id: 'b', minX, maxX, minZ, maxZ, minY: 0, maxY: 9, active: true }) as BoxCollider2D;
  const walls = [box(-6, 6, -4, 4), box(6, 12, -4, 4)];

  it('takes a hero out of a building that has risen around them', () => {
    const at = nearestFreeSpot(2, 1, walls, () => 0);
    expect(isPointBlocked(at.x, at.z, walls, 0.7, 0.9)).toBe(false);
    expect(Math.hypot(at.x - 2, at.z - 1)).toBeLessThan(6);
  });

  it('leaves everyone else where they were, also on a roof', () => {
    expect(nearestFreeSpot(30, 0, walls, () => 0)).toEqual({ x: 30, z: 0 });
    expect(nearestFreeSpot(0, 0, walls, () => 0, 9.1)).toEqual({ x: 0, z: 0 });
  });
});

describe('objective arrow', () => {
  const at = { openWorld: true, beginner: false, veteran: false, led: false };
  it('helps beginners, dungeons and old saves, and otherwise does as told', () => {
    expect(showsArrow('auto', at)).toBe(false);
    for (const k of ['beginner', 'veteran', 'led'] as const) expect(showsArrow('auto', { ...at, [k]: true })).toBe(true);
    expect(showsArrow('auto', { ...at, openWorld: false })).toBe(true);
    expect(showsArrow('on', at)).toBe(true);
    expect(showsArrow('off', { ...at, beginner: true, veteran: true })).toBe(false);
  });
});
