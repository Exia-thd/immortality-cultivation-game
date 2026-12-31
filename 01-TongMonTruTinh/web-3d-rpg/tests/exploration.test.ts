import { describe, expect, it } from 'vitest';
import { exploreOfOldSave, flightRealm, mayFly, openVista, createExplore, sanitizeExplore } from '../src/core/exploration';
import { getOpenWorldRegion, getZoneTerrainHeight, OPEN_WORLD_REGIONS, WATER_LEVEL } from '../src/core/openWorldGenerator';
import { getVistaTowers, towerOver } from '../src/core/vistas';
import { createInitialQinggongState, stepQinggongPhysics, toggleQinggongSoar, triggerJumpOrSoar } from '../src/core/qinggongPhysics';
import { createNewGameProgress, deserializeSaveV3, serializeSaveV2, serializeSaveV3 } from '../src/core/saveSystem';
import { createInitialPlayerState } from '../src/core/combatMath';
import { createInitialQuestState } from '../src/core/questSystem';

const zones = OPEN_WORLD_REGIONS.map((r) => r.id);

/** Whether someone on foot gets from the middle camp to a place: no deep liquid, nothing steeper than a stair. */
function walkable(id: (typeof zones)[number], to: { x: number; z: number }): boolean {
  const step = 3;
  const reach = 150;
  const key = (i: number, k: number): number => (i + 200) * 1000 + k + 200;
  const open: Array<[number, number]> = [[0, 7]];
  const seen = new Set([key(0, 7)]);
  while (open.length > 0) {
    const [i, k] = open.shift()!;
    const x = i * step;
    const z = k * step;
    if (Math.hypot(to.x - x, to.z - z) < 6) return true;
    const h = getZoneTerrainHeight(id, x, z);
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = (i + di) * step;
      const nz = (k + dk) * step;
      if (Math.hypot(nx, nz) > reach || seen.has(key(i + di, k + dk))) continue;
      const nh = getZoneTerrainHeight(id, nx, nz);
      if (Math.abs(nh - h) > step * 1.1) continue;
      if (getOpenWorldRegion(id).liquidStyle !== 'none' && nh < WATER_LEVEL - 0.6) continue;
      seen.add(key(i + di, k + dk));
      open.push([i + di, k + dk]);
    }
  }
  return false;
}

describe.each(zones)('vista towers of %s', (id) => {
  const towers = getVistaTowers(id);
  it('has five or more, the central one within a walk of the camp', () => {
    expect(towers.length).toBeGreaterThanOrEqual(5);
    expect(new Set(towers.map((t) => t.id)).size).toBe(towers.length);
    const centre = towers.filter((t) => t.central);
    expect(centre).toHaveLength(1);
    expect(walkable(id, centre[0])).toBe(true);
  });
  it('stands dry, and together the towers show the whole zone', () => {
    for (const t of towers) if (getOpenWorldRegion(id).liquidStyle !== 'none') expect(getZoneTerrainHeight(id, t.x, t.z)).toBeGreaterThan(WATER_LEVEL + 0.5);
    expect(new Set([[0, 0], [4000, 0], [-3000, 2500], [0, -4500]].map(([x, z]) => towerOver(id, x, z).id)).size).toBeGreaterThan(2);
  });
});

describe('flight rights', () => {
  it('a new game cannot fly at home until the central tower is open, whatever its realm', () => {
    const home = getOpenWorldRegion('sanctuary').recommendedRealm;
    const s = createNewGameProgress().explore;
    expect(mayFly(s, 'sanctuary', home, 7)).toBe(false);
    expect(openVista(s, 'sanctuary', getVistaTowers('sanctuary')[0])).toBe(true);
    expect(openVista(s, 'sanctuary', getVistaTowers('sanctuary')[0])).toBe(false);
    expect(mayFly(s, 'sanctuary', home, 0)).toBe(true);
    expect(mayFly(s, 'snow_peaks', getOpenWorldRegion('snow_peaks').recommendedRealm, 1)).toBe(false);
    expect(mayFly(s, 'snow_peaks', getOpenWorldRegion('snow_peaks').recommendedRealm, 2)).toBe(true);
  });

  it('knows the realm of every zone', () => {
    for (const id of zones) {
      const need = flightRealm(getOpenWorldRegion(id).recommendedRealm);
      if (need === null) expect(getOpenWorldRegion(id).recommendedRealm).toMatch(/^Luyện Khí/);
      else expect(need).toBeLessThanOrEqual(7);
    }
  });

  it('old saves fly and see the map wherever they have been', () => {
    const player = { ...createInitialPlayerState('KiemTu', 'tu_la'), currentZoneId: 'desert_sea' as const };
    const input = { player, quest: createInitialQuestState(4, true), unlockedWaypoints: ['wp-sanctuary', 'wp-snow_peaks-p2', 'wp-v-peach_valley-3'] };
    const been = ['sanctuary', 'snow_peaks', 'peach_valley', 'desert_sea'];
    const v3 = JSON.parse(serializeSaveV3(1, { ...input, progress: createNewGameProgress() }));
    delete v3.progress.explore;
    for (const raw of [serializeSaveV2(1, input), JSON.stringify(v3)]) {
      const { explore } = deserializeSaveV3(raw)!.progress;
      expect([...explore.flightZones].sort()).toEqual([...been].sort());
      expect(explore.mapZones).toEqual(explore.flightZones);
      expect(explore.veteran).toBe(true);
    }
  });

  it('a new save keeps what it opened, and rubbish is dropped', () => {
    const progress = createNewGameProgress();
    openVista(progress.explore, 'sanctuary', getVistaTowers('sanctuary')[0]);
    const raw = serializeSaveV3(1, { player: createInitialPlayerState('KiemTu', 'tu_la'), quest: createInitialQuestState(4, true), progress });
    expect(deserializeSaveV3(raw)!.progress.explore).toEqual(progress.explore);
    expect(sanitizeExplore({ flightZones: ['nowhere', 'sanctuary', 3], vistas: ['vista-a-0', '<b>', 1], veteran: 'yes' })).toEqual({ ...createExplore(), flightZones: ['sanctuary'], vistas: ['vista-a-0'] });
    expect(exploreOfOldSave([]).flightZones).toEqual([]);
  });
});

describe('stamina after flying', () => {
  const ground = (dt: number) => ({ dt, currentY: 0, groundY: 0, isOpenWorld: true, moveLen: 0, cameraPitch: 0, ascendHeld: false, descendHeld: false, boostHeld: false });
  const refill = (q: ReturnType<typeof createInitialQinggongState>): number => {
    let t = 0;
    for (; q.stamina < 99.99 && t < 30; t += 1 / 60) stepQinggongPhysics(q, ground(1 / 60));
    return t;
  };

  it('needs 8 s or more after an exhausting flight, but 28 per second after anything else', () => {
    const q = createInitialQinggongState();
    toggleQinggongSoar(q);
    let y = 5;
    for (let i = 0; i < 60 * 60 && q.mode === 'soar'; i++) y = stepQinggongPhysics(q, { ...ground(1 / 60), currentY: y, moveLen: 1, boostHeld: true }).nextY;
    expect(q.stamina).toBeLessThan(0.1);
    q.mode = 'ground';
    expect(refill(q)).toBeGreaterThanOrEqual(8);

    const run = createInitialQinggongState();
    run.stamina = 0;
    expect(refill(run)).toBeCloseTo(100 / 28, 1);
  });

  it('a jump key held back by the flight rule never takes off', () => {
    const q = createInitialQinggongState();
    for (let i = 0; i < 3; i++) triggerJumpOrSoar(q, false);
    expect(triggerJumpOrSoar(q, false).action).toBe('no_flight');
    expect(q.mode).toBe('air');
  });
});
