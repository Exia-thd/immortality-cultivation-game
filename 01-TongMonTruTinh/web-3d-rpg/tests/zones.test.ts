import { describe, expect, it } from 'vitest';
import {
  generateOpenZoneBlueprint,
  getWalkableSurfaceHeight,
  getZoneBridges,
  getZoneTerrainHeight,
  OPEN_WORLD_REGIONS,
  OPEN_ZONE_PLAYABLE_RADIUS,
  WATER_LEVEL,
} from '../src/core/openWorldGenerator';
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

  it('puts something to do within 200 m of every reachable point', () => {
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
    expect(new Set(sig).size).toBe(6);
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
