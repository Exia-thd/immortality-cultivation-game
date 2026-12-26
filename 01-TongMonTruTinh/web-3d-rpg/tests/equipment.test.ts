import { describe, expect, it } from 'vitest';
import {
  addCore,
  addGear,
  BAG_LIMIT,
  computeGearBonuses,
  coreKindForBiome,
  createEquipment,
  equipGear,
  GearItem,
  GearSlot,
  GearTier,
  MAX_ATK_BONUS,
  MAX_GEAR_LEVEL,
  maxTierForFloor,
  rollGear,
  rollTier,
  salvageGear,
  sanitizeEquipment,
  socketCore,
  TIER_MIN_FLOOR,
  TIER_SUBS,
  upgradeCost,
  upgradeGear,
} from '../src/core/equipment';
import { createDungeonProgress, formatClock, recordClear, sanitizeDungeonProgress } from '../src/core/dungeonRun';
import { computeMaxHp, computePlayerAttack, createInitialPlayerState } from '../src/core/combatMath';
import { mulberry32 } from '../src/core/prng';
import { deserializeSaveV3, serializeSaveV3, createNewGameProgress } from '../src/core/saveSystem';
import { createInitialQuestState } from '../src/core/questSystem';
import { BIOMES } from '../src/data/dungeon/biomes';
import { AMBUSH_MULT, canSentrySee, COLD_MAX, coldDamageRate, getLavaTide, LAVA_HIGH, LAVA_LOW, LAVA_PERIOD, stepCold } from '../src/core/zoneMechanics';

const gear = (slot: GearSlot, tier: GearTier, level = 0): GearItem => ({ id: `${slot}${tier}`, slot, tier, level, subs: [] });

describe('gear drops', () => {
  it('never drops a tier above what the floor allows', () => {
    const rng = mulberry32(11);
    for (const floor of [1, 29, 30, 299, 300, 1499, 1500, 4999, 5000, 9999]) {
      for (let i = 0; i < 300; i++) expect(TIER_MIN_FLOOR[rollTier(floor, 1.5, rng)]).toBeLessThanOrEqual(floor);
    }
    expect([29, 30, 1500, 5000].map(maxTierForFloor)).toEqual([1, 2, 4, 5]);
  });

  it('gives better odds with a loot bonus and the right number of distinct sub stats', () => {
    const top = (bonus: number) => {
      const rng = mulberry32(3);
      return Array.from({ length: 2000 }, () => rollTier(9999, bonus, rng)).filter((t) => t === 5).length;
    };
    expect(top(0.8)).toBeGreaterThan(top(0) * 1.4);
    const eq = createEquipment();
    const rng = mulberry32(5);
    for (let i = 0; i < 200; i++) {
      const g = rollGear(eq, 9999, 0, rng);
      expect(g.subs).toHaveLength(TIER_SUBS[g.tier]);
      expect(new Set(g.subs.map((s) => s.stat)).size).toBe(g.subs.length);
    }
  });
});

describe('gear use', () => {
  it('raises attack by exactly 60% at tier 5, level 5, and HP with a talisman', () => {
    const eq = createEquipment();
    addGear(eq, gear('phap_bao', 5, MAX_GEAR_LEVEL));
    addGear(eq, gear('ho_phu', 3));
    equipGear(eq, 'phap_bao5');
    equipGear(eq, 'ho_phu3');
    const b = computeGearBonuses(eq);
    expect(b.atkPct).toBeCloseTo(MAX_ATK_BONUS);
    const p = createInitialPlayerState('KiemTu');
    const before = computePlayerAttack(p);
    p.gear = b;
    expect(computePlayerAttack(p) / before).toBeCloseTo(1.6, 1);
    expect(computeMaxHp('KiemTu', 1, 0, b.hpPct)).toBeGreaterThan(computeMaxHp('KiemTu', 1, 0));
  });

  it('swaps the old item back into the bag and salvages the weakest when full', () => {
    const eq = createEquipment();
    addGear(eq, gear('phap_bao', 1));
    addGear(eq, gear('phap_bao', 2));
    equipGear(eq, 'phap_bao1');
    equipGear(eq, 'phap_bao2');
    expect(eq.bag.map((g) => g.id)).toEqual(['phap_bao1']);
    for (let i = 0; i < BAG_LIMIT; i++) addGear(eq, { ...gear('ho_phu', 3), id: `h${i}` });
    expect(eq.bag).toHaveLength(BAG_LIMIT);
    expect(eq.bag.some((g) => g.id === 'phap_bao1')).toBe(false);
    expect(eq.shards).toBeGreaterThan(0);
  });

  it('charges for upgrades and stops at the cap', () => {
    const eq = createEquipment();
    addGear(eq, gear('phap_bao', 2));
    expect(upgradeGear(eq, 'phap_bao2', 99999).reason).toBe('poor');
    eq.shards = 1000;
    const cost = upgradeCost(eq.bag[0]);
    expect(upgradeGear(eq, 'phap_bao2', cost.stones)).toEqual({ ok: true, stonesSpent: cost.stones });
    for (let i = 0; i < 10; i++) upgradeGear(eq, 'phap_bao2', 1e9);
    expect(eq.bag[0].level).toBe(MAX_GEAR_LEVEL);
  });

  it('returns a socketed core when it is replaced or its pendant is salvaged', () => {
    const eq = createEquipment();
    addCore(eq, { id: 'a', kind: 'hoa', name: 'A' });
    addCore(eq, { id: 'b', kind: 'loi', name: 'B' });
    expect(socketCore(eq, 'a')).toBe(false);
    addGear(eq, gear('ngoc_boi', 1));
    addGear(eq, gear('ngoc_boi', 2));
    equipGear(eq, 'ngoc_boi1');
    socketCore(eq, 'a');
    socketCore(eq, 'b');
    expect(eq.cores.map((c) => c.id)).toEqual(['a']);
    equipGear(eq, 'ngoc_boi2');
    salvageGear(eq, 'ngoc_boi1');
    expect(eq.cores.map((c) => c.id).sort()).toEqual(['a', 'b']);
    expect(new Set(BIOMES.map((b) => coreKindForBiome(b.id, b.treeStyle))).size).toBe(4);
  });
});

describe('gear and dungeon saves', () => {
  it('round-trips gear, records and Dao fruits, and ignores forged bonuses', () => {
    const progress = createNewGameProgress();
    addGear(progress.equipment, rollGear(progress.equipment, 9999, 0, mulberry32(2)));
    progress.dungeon.modifiers = ['don_dao'];
    recordClear(progress.dungeon, 120, 'tu_la', 95);
    progress.daoFruits = ['van_kiem_quy_tong'];
    const player = { ...createInitialPlayerState('KiemTu'), gear: { ...computeGearBonuses(progress.equipment), atkPct: 99 } };
    const back = deserializeSaveV3(serializeSaveV3(1, { player, quest: createInitialQuestState(), progress }))!;
    expect(back.progress.equipment.bag[0]).toMatchObject({ slot: progress.equipment.bag[0].slot, tier: progress.equipment.bag[0].tier });
    expect(back.progress.dungeon).toEqual(progress.dungeon);
    expect(back.progress.daoFruits).toEqual(['van_kiem_quy_tong']);
    expect(back.player.gear).toBeUndefined();
  });

  it('clamps hostile data', () => {
    const eq = sanitizeEquipment({
      equipped: { phap_bao: { slot: 'phap_bao', tier: 99, level: 50, subs: [{ stat: 'crit', value: 50 }, { stat: 'crit', value: 1 }, { stat: '__proto__', value: 1 }] }, ho_phu: { slot: 'phap_bao', tier: 1 } },
      bag: [null, 3, { slot: 'x' }],
      cores: [{ kind: 'toString' }],
      shards: Infinity,
    });
    expect(eq.equipped.phap_bao).toMatchObject({ tier: 5, level: 5, subs: [{ stat: 'crit', value: 0.05 }] });
    expect(eq.equipped.ho_phu).toBeUndefined();
    expect([eq.bag.length, eq.cores.length, eq.shards]).toEqual([0, 0, 0]);
    expect(sanitizeDungeonProgress({ modifiers: ['x', 'don_dao', 4], highest: { tu_la: 1e9 }, best: 'no' })).toEqual({ modifiers: ['don_dao'], highest: { tu_la: 9999 }, best: {} });
  });

  it('keeps only better records', () => {
    const p = createDungeonProgress();
    expect(recordClear(p, 60, 'tu_la', 100)).toEqual({ newHighest: true, newBest: true });
    expect(recordClear(p, 55, 'tu_la', 200)).toEqual({ newHighest: false, newBest: false });
    expect(p.best).toEqual({ tham_uyen: 100 });
    expect(formatClock(65)).toBe('1:05');
  });
});

describe('zone mechanic rules', () => {
  it('builds up cold outdoors, melts it by a fire and only hurts when full', () => {
    const out = { nearFire: false, fireHero: false, difficulty: 'tu_la' } as const;
    const cold = stepCold(20, 1, out);
    expect(cold).toBeGreaterThan(20);
    expect(stepCold(20, 1, { ...out, fireHero: true })).toBeLessThan(cold);
    expect(stepCold(20, 1, { ...out, difficulty: 'pham_nhan' })).toBeLessThan(cold);
    expect(stepCold(20, 1, { ...out, nearFire: true })).toBe(0);
    expect(coldDamageRate(COLD_MAX - 1, 'tu_la')).toBe(0);
    expect(coldDamageRate(COLD_MAX, 'pham_nhan')).toBeLessThan(coldDamageRate(COLD_MAX, 'tu_la'));
  });

  it('runs the lava tide in a continuous 90 s cycle', () => {
    expect(getLavaTide(5)).toMatchObject({ phase: 'low', level: LAVA_LOW });
    expect(getLavaTide(60)).toMatchObject({ phase: 'high', level: LAVA_HIGH });
    expect(getLavaTide(5 + LAVA_PERIOD)).toEqual(getLavaTide(5));
    for (let t = 0; t < LAVA_PERIOD; t += 0.1) expect(Math.abs(getLavaTide(t + 0.1).level - getLavaTide(t).level)).toBeLessThan(0.08);
  });

  it('lets sentries see ahead but not behind or into thickets', () => {
    const base = { dist: 8, aggroRange: 14, angleOff: 0, hidden: false };
    expect(canSentrySee(base)).toBe(true);
    expect(canSentrySee({ ...base, angleOff: Math.PI })).toBe(false);
    expect(canSentrySee({ ...base, hidden: true })).toBe(false);
    expect(canSentrySee({ ...base, hidden: true, dist: 1 })).toBe(true);
    expect(AMBUSH_MULT).toBe(2.5);
  });
});
