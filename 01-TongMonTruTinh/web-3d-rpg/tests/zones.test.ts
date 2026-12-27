import { describe, expect, it } from 'vitest';
import {
  generateOpenZoneBlueprint,
  getWalkableSurfaceHeight,
  getZoneBridges,
  getZoneTerrainHeight,
  OPEN_WORLD_REGIONS,
  OPEN_ZONE_PLAYABLE_RADIUS,
  type OpenWorldRegionId,
  WATER_LEVEL,
  ZONE_PORTALS,
} from '../src/core/openWorldGenerator';
import { createInitialQinggongState, stepQinggongPhysics, triggerJumpOrSoar } from '../src/core/qinggongPhysics';
import { canOfferBlood, EXPOSURE_MAX, EXPOSURE_WILD_CAP, exposureDamageRate, extendBoon, stepExposure } from '../src/core/zoneMechanics';
import { FAR_ZONES } from '../src/data/zones/far';
import { LAMP_COUNT, lightLamp, RING_COUNT, ringPath, rollLampOrder, trialReward } from '../src/core/poiTrials';
import { mulberry32 } from '../src/core/dungeonGenerator';
import { ZONE_LAYOUTS } from '../src/data/zones';
import { STELE_LORE } from '../src/data/zones/lore';
import { DIALOGUES } from '../src/data/dialogues';
import { getZoneNpcs } from '../src/data/quests/npcs';
import { QUEST_DEFS } from '../src/data/quests/quests';

const zones = OPEN_WORLD_REGIONS.map((r) => ({ id: r.id, bp: generateOpenZoneBlueprint(r.id, 'tu_la') }));

describe.each(zones)('open zone $id', ({ id, bp }) => {
  it('is deterministic', () => {
    expect(generateOpenZoneBlueprint(id, 'tu_la')).toEqual(bp);
  });

  it('puts something to do within 200 m of every reachable point', { timeout: 30_000 }, () => {
    const points = [
      ...bp.pois, ...bp.chests, ...bp.shrines, ...bp.altars, ...bp.portals, ...bp.waypoints, ...bp.elders,
      ...bp.landmarks, ...bp.enemySpawns, bp.playerSpawn,
    ].map((p) => ({ x: p.x, z: p.z }));
    const gaps: string[] = [];
    for (let x = -800; x <= 800; x += 50) {
      for (let z = -800; z <= 800; z += 50) {
        if (Math.hypot(x, z) > 800) continue;
        const d = Math.min(...points.map((p) => Math.hypot(p.x - x, p.z - z)));
        if (d > 200) gaps.push(`${x},${z}:${Math.round(d)}`);
      }
    }
    expect(gaps).toEqual([]);
  });

  it('has enough landmarks and POIs, with real reasons to travel', () => {
    expect(bp.landmarks.length).toBeGreaterThanOrEqual(3);
    expect(bp.pois.length).toBeGreaterThanOrEqual(12);
    const far = bp.pois.filter((p) => Math.hypot(p.x, p.z) >= 300 && Math.hypot(p.x, p.z) <= 800);
    expect(far.length).toBeGreaterThanOrEqual(6);
    expect(bp.pois.filter((p) => p.kind === 'stele')).toHaveLength(STELE_LORE[id].length);
    expect(new Set(bp.pois.map((p) => p.id)).size).toBe(bp.pois.length);
  });

  it('no longer mirrors four plateaus into the corners', () => {
    const quadrants = new Set(bp.plateaus.map((p) => `${Math.sign(p.x)},${Math.sign(p.z)}`));
    const radii = bp.plateaus.map((p) => Math.hypot(p.x, p.z));
    const spread = Math.max(...radii) - Math.min(...radii);
    expect(quadrants.size < 4 || spread > 120).toBe(true);
  });

  it('keeps POIs, NPCs and landmarks on dry ground inside the playable circle', () => {
    const wet: string[] = [];
    for (const p of [...bp.pois, ...bp.landmarks, ...getZoneNpcs(id)]) {
      expect(Math.hypot(p.x, p.z)).toBeLessThan(OPEN_ZONE_PLAYABLE_RADIUS);
      // Fire Valley caches sit on the trench floor on purpose.
      if (id === 'volcanic_basin' && 'kind' in p && p.kind === 'mechanic') continue;
      if (OPEN_WORLD_REGIONS.find((r) => r.id === id)!.liquidStyle === 'none') continue;
      const h = getZoneTerrainHeight(id, p.x, p.z);
      if (h < WATER_LEVEL + 0.3) wet.push(`${p.id}@${h.toFixed(1)}`);
    }
    for (const b of getZoneBridges(id)) expect(getZoneTerrainHeight(id, b.x, b.z)).toBeGreaterThan(WATER_LEVEL + 0.5);
    expect(wet).toEqual([]);
  });

  it('lets the player stand on and fly under every sky island', () => {
    for (const s of bp.floatingIslands) {
      expect(getWalkableSurfaceHeight(id, s.x, s.z, s.y + 0.5)).toBeCloseTo(s.y, 2);
      expect(getWalkableSurfaceHeight(id, s.x, s.z, 5)).toBeLessThan(s.y - 5);
    }
  });

  it('gives the zone a mechanic with sites and a guide quest whose dialogue exists', () => {
    expect(bp.pois.some((p) => p.kind === 'mechanic')).toBe(true);
    const quest = Object.values(QUEST_DEFS).find((q) => q.id.startsWith('mech_') && q.zoneId === id);
    expect(quest).toBeDefined();
    for (const npc of getZoneNpcs(id)) expect(DIALOGUES[npc.dialogueId], npc.dialogueId).toBeDefined();
  });
});

describe('zone set', () => {
  it('gives every zone its own silhouette', () => {
    const sig = Object.values(ZONE_LAYOUTS).map((l) => l.plateaus.map((p) => `${p.x},${p.z}`).join('|'));
    expect(new Set(sig).size).toBe(18);
  });

  it('gives every far zone its own ground, colours, rule, landmarks and people', () => {
    expect(FAR_ZONES).toHaveLength(12);
    const distinct = (pick: (z: (typeof FAR_ZONES)[number]) => unknown): number => new Set(FAR_ZONES.map((z) => JSON.stringify(pick(z)))).size;
    for (const pick of [
      (z) => z.name, (z) => z.palette, (z) => z.lesson.signal, (z) => z.boss.name, (z) => z.miniBoss.name, (z) => z.guide.name, (z) => z.elder.name,
      (z) => [z.gridCol, z.gridRow], (z) => [100, 300, 500, 700].map((x) => Math.round(getZoneTerrainHeight(z.id, x, 240))),
    ] as Array<(z: (typeof FAR_ZONES)[number]) => unknown>) expect(distinct(pick), String(pick)).toBe(12);
    const landmarks = OPEN_WORLD_REGIONS.flatMap((r) => ZONE_LAYOUTS[r.id].landmarks.map((l) => l.id));
    expect(new Set(landmarks).size).toBe(landmarks.length);
    const villages = FAR_ZONES.flatMap((z) => z.villages.map((v) => v.vi));
    expect(villages).toHaveLength(12 * 16);
    expect(new Set(villages).size).toBe(villages.length);
  });

  it('joins all zones into one land, walkable from the sect to the Heavenly Court', () => {
    const seen = new Set<string>(['sanctuary']);
    const queue: OpenWorldRegionId[] = ['sanctuary'];
    while (queue.length) for (const p of ZONE_PORTALS[queue.pop()!]) if (!seen.has(p.toZone)) queue.push((seen.add(p.toZone), p.toZone));
    expect(seen.size).toBe(18);
  });

  it('only places Fire Valley caches where low tide uncovers them', () => {
    const bp = generateOpenZoneBlueprint('volcanic_basin', 'tu_la');
    for (const p of bp.pois.filter((q) => q.kind === 'mechanic')) {
      const h = getZoneTerrainHeight('volcanic_basin', p.x, p.z);
      expect(h).toBeLessThan(WATER_LEVEL);
      expect(h).toBeGreaterThan(-3.6);
    }
  });
});

describe('rules of the far zones', () => {
  const air = { safe: false, active: true, gainPerS: 1.5, resist: 1, inHeart: true, difficulty: 'tu_la' as const };

  it('fills the gauge in the open, empties it at a shelter, and only hurts once it is full', () => {
    let v = 0;
    for (let i = 0; i < 60; i++) v = stepExposure(v, 1, air);
    expect(v).toBeCloseTo(90);
    expect(exposureDamageRate(v, 'tu_la')).toBe(0);
    for (let i = 0; i < 60; i++) v = stepExposure(v, 1, air);
    expect(v).toBe(EXPOSURE_MAX);
    expect(exposureDamageRate(v, 'tu_la')).toBeGreaterThan(exposureDamageRate(v, 'pham_nhan'));
    for (let i = 0; i < 5; i++) v = stepExposure(v, 1, { ...air, safe: true });
    expect(v).toBe(0);
  });

  it('never hurts travellers in the wide country, and lets a sleeping danger fade', () => {
    let v = 0;
    for (let i = 0; i < 600; i++) v = stepExposure(v, 1, { ...air, inHeart: false });
    expect(v).toBe(EXPOSURE_WILD_CAP);
    expect(stepExposure(100, 1, { ...air, inHeart: false })).toBeLessThan(100);
    expect(stepExposure(50, 1, { ...air, active: false })).toBeLessThan(50);
    expect(stepExposure(0, 10, { ...air, resist: 0.5 })).toBeLessThan(stepExposure(0, 10, air));
  });

  it('extends a running boon but never revives one, and refuses blood from the dying', () => {
    expect(extendBoon(10, 6, 45)).toBe(16);
    expect(extendBoon(44, 6, 45)).toBe(45);
    expect(extendBoon(0, 6, 45)).toBe(0);
    expect(canOfferBlood(100, 100)).toBe(true);
    expect(canOfferBlood(35, 100)).toBe(false);
  });

  it('jumps higher where the body floats', () => {
    const apex = (gravityScale: number): number => {
      const s = createInitialQinggongState();
      triggerJumpOrSoar(s);
      let y = 0;
      let top = 0;
      for (let i = 0; i < 400 && s.mode === 'air'; i++) {
        y = stepQinggongPhysics(s, { dt: 1 / 60, currentY: y, groundY: 0, isOpenWorld: true, moveLen: 0, cameraPitch: 0, ascendHeld: false, descendHeld: false, boostHeld: false, gravityScale }).nextY;
        top = Math.max(top, y);
      }
      return top;
    };
    expect(apex(0.42)).toBeGreaterThan(apex(1) * 2);
  });
});

describe('trial rules', () => {
  it('rolls every lamp exactly once and rejects a wrong order', () => {
    const order = rollLampOrder(mulberry32(7));
    expect([...order].sort()).toEqual(Array.from({ length: LAMP_COUNT }, (_, i) => i));
    expect(lightLamp(order, 0, order[1])).toBe('wrong');
    expect(order.map((l, i) => lightLamp(order, i, l))).toEqual(['ok', 'ok', 'ok', 'done']);
  });

  it('builds a climbing ring course and pays less on repeats', () => {
    const path = ringPath();
    expect(path).toHaveLength(RING_COUNT);
    for (let i = 1; i < path.length; i++) expect(path[i].y).toBeGreaterThan(path[i - 1].y);
    expect(trialReward(3, false).stones).toBeLessThan(trialReward(3, true).stones);
    expect(trialReward(3, false).skillPoints).toBe(0);
  });
});
