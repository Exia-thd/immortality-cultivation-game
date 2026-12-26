import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, claimAchievement, hasTitle } from '../src/core/cultivation/achievements';
import { alchemyRank, brew, drinkElixir, ITEM_SOURCE, RECIPES, tickElixirs } from '../src/core/cultivation/alchemy';
import { MAX_ATTR, pointsLeft, raiseAttr, resetAttrs, totalBonuses } from '../src/core/cultivation/attributes';
import { claimDaily, count, DAILY_CHEST_ID, DAILY_COUNT, dailyTasks, rollDay } from '../src/core/cultivation/daily';
import { BASIC_LESSONS, learnedBy, LESSONS, pickLesson, type LessonContext } from '../src/core/cultivation/lessons';
import { sanitizeCultivation, trimAttrs } from '../src/core/cultivation/save';
import { createCultivation } from '../src/core/cultivation/state';
import { computeGearBonuses, createEquipment } from '../src/core/equipment';
import { createInitialPlayerState, computePlayerAttack } from '../src/core/combatMath';
import { createNewGameProgress, sanitizeQuestProgress } from '../src/core/saveSystem';
import { ITEMS } from '../src/data/quests/items';
import { ACTION_KEYS, MENU_KEYS } from '../src/systems/input/keymap';

const gauges = { level: 1, realm: 0, highestFloor: 0 };
const calm: LessonContext = {
  open: new Set(), level: 1, hpRatio: 1, mp: 100, pills: 3, inFight: false, inDungeon: false, nearInteraction: false, nearBrokenFoe: false,
  canBreakThrough: false, attrPoints: 0, skillPoints: 0, gearInBag: false, canBrew: false, bladeSpirit: 0,
};

describe('attributes', () => {
  it('gives three points a level and never lets them be overspent', () => {
    const c = createCultivation();
    expect(pointsLeft(c, 1)).toBe(0);
    expect(raiseAttr(c, 'luc_dao', 3, 5)).toBe(5);
    expect(raiseAttr(c, 'can_cot', 3, 5)).toBe(1);
    expect(raiseAttr(c, 'can_cot', 3)).toBe(0);
    resetAttrs(c);
    expect(pointsLeft(c, 3)).toBe(6);
    expect(raiseAttr(c, 'luc_dao', 99, 500)).toBe(MAX_ATTR);
  });

  it('makes the hero hit harder', () => {
    const c = createCultivation();
    const p = createInitialPlayerState('KiemTu');
    p.level = 11;
    const before = computePlayerAttack(p);
    raiseAttr(c, 'luc_dao', 11, 30);
    p.gear = totalBonuses(computeGearBonuses(createEquipment()), c);
    expect(computePlayerAttack(p) / before).toBeCloseTo(1.24, 1);
  });
});

describe('alchemy', () => {
  it('spends exactly the listed materials, and nothing when they are short', () => {
    for (const r of RECIPES) {
      const c = createCultivation();
      c.alchemyXp = 500;
      const items = Object.fromEntries(r.cost.map((x) => [x.itemId, x.count]));
      expect(brew(r.id, { items }, c, () => 0.99)).toBe(1);
      expect(Object.values(items).every((n) => n === 0)).toBe(true);
      expect(brew(r.id, { items }, c, () => 0.99)).toBe(0);
    }
  });

  it('elixirs work for a while, then stop', () => {
    const c = createCultivation();
    c.elixirs.cuong_huyet = 1;
    expect(drinkElixir(c, 'cuong_huyet')).toBe(true);
    expect(drinkElixir(c, 'cuong_huyet')).toBe(false);
    const none = computeGearBonuses(createEquipment());
    expect(totalBonuses(none, c).atkPct).toBeCloseTo(0.2);
    expect(tickElixirs(c, 299)).toEqual([]);
    expect(tickElixirs(c, 2)).toEqual(['cuong_huyet']);
    expect(totalBonuses(none, c).atkPct).toBe(0);
  });

  it('ranks rise with practice and every material says where it comes from', () => {
    expect([0, 7, 8, 25, 60, 120].map(alchemyRank)).toEqual([1, 1, 2, 3, 4, 5]);
    expect(Object.keys(ITEM_SOURCE).sort()).toEqual(Object.keys(ITEMS).sort());
  });
});

describe('daily work', () => {
  it('is the same all day, and a beginner only gets what is already open', () => {
    expect(dailyTasks('2026-12-27', 9)).toEqual(dailyTasks('2026-12-27', 9));
    for (let d = 1; d <= 28; d++) {
      const day = `2027-02-${String(d).padStart(2, '0')}`;
      expect(dailyTasks(day, 1)).toHaveLength(DAILY_COUNT);
      expect(dailyTasks(day, 1).every((t) => t.minLevel === 1)).toBe(true);
      expect(new Set(dailyTasks(day, 20).map((t) => t.id)).size).toBe(DAILY_COUNT);
    }
  });

  it('pays each task once and the chest only after all of them', () => {
    const c = createCultivation();
    rollDay(c, '2026-12-27');
    const tasks = dailyTasks(c.daily.day, 1);
    expect(claimDaily(c, tasks[0].id, tasks)).toBeNull();
    for (const t of tasks) count(c, t.counter, t.target);
    expect(claimDaily(c, tasks[0].id, tasks)).not.toBeNull();
    expect(claimDaily(c, tasks[0].id, tasks)).toBeNull();
    expect(claimDaily(c, DAILY_CHEST_ID, tasks)).not.toBeNull();
    expect(claimDaily(c, DAILY_CHEST_ID, tasks)).toBeNull();
    expect(rollDay(c, '2026-12-26')).toBe(false);
    expect(rollDay(c, '2026-12-28')).toBe(true);
    expect(c.daily.claimed).toEqual([]);
    expect(c.counters[tasks[0].counter]).toBe(tasks[0].target);
  });
});

describe('achievements', () => {
  it('go tier by tier and end in a title that gives its bonus when worn', () => {
    const c = createCultivation();
    c.counters.kill = 5000;
    const kill = ACHIEVEMENTS.find((a) => a.id === 'kill')!;
    for (const _ of kill.tiers) expect(claimAchievement('kill', c, gauges)).not.toBeNull();
    expect(claimAchievement('kill', c, gauges)).toBeNull();
    expect(hasTitle(kill, c)).toBe(true);
    const none = computeGearBonuses(createEquipment());
    expect(totalBonuses(none, c).atkPct).toBe(0);
    c.title = 'kill';
    expect(totalBonuses(none, c).atkPct).toBeCloseTo(0.04);
  });

  it('have rising goals and unique ids', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect([...a.tiers]).toEqual([...a.tiers].sort((x, y) => x - y));
  });
});

describe('lessons', () => {
  it('begin with looking and moving, and an urgent one jumps the queue', () => {
    expect(pickLesson([], calm)?.id).toBe('look');
    expect(pickLesson(['look'], calm)?.id).toBe('move');
    expect(pickLesson([], { ...calm, hpRatio: 0.3 })?.id).toBe('heal');
  });

  it('never teach a key that is still locked', () => {
    const busy = { ...calm, inFight: true, bladeSpirit: 100, attrPoints: 0 };
    const locked = ['skill', 'charge', 'ultimate', 'blade', 'parry', 'map', 'soar', 'party', 'forge', 'brew'];
    for (const id of locked) expect(LESSONS.find((l) => l.id === id)!.when(busy)).toBe(false);
    expect(learnedBy('ultimate', [], busy)).toEqual([]);
    expect(learnedBy('ultimate', [], { ...busy, open: new Set(['ultimate'] as const) })).toEqual(['ultimate']);
  });

  it('name keys that really exist', () => {
    const codes = new Set([...Object.keys(ACTION_KEYS), ...Object.keys(MENU_KEYS)]);
    const plain = new Set(['🖱️', 'W', 'A', 'S', 'D', 'Chuột trái', 'Giữ 5', 'Shift']);
    for (const l of LESSONS) {
      for (const k of l.keys) expect(plain.has(k) || codes.has(k) || codes.has(`Key${k}`) || codes.has(`Digit${k}`), `${l.id}: ${k}`).toBe(true);
    }
    expect(BASIC_LESSONS.every((id) => LESSONS.some((l) => l.id === id))).toBe(true);
  });
});

describe('saves', () => {
  it('survive a round trip', () => {
    const p = createNewGameProgress();
    p.cultivation.attrs.ho_the = 4;
    p.cultivation.counters.kill = 30;
    p.cultivation.claimed = ['kill:0'];
    p.cultivation.elixirs.tay_tuy = 2;
    p.cultivation.buffs.kim_cang = 120;
    p.cultivation.lessons = ['look', 'move'];
    rollDay(p.cultivation, '2026-12-27');
    expect(sanitizeQuestProgress(JSON.parse(JSON.stringify(p))).cultivation).toEqual(p.cultivation);
  });

  it('drop nonsense and points the level never paid for', () => {
    const c = sanitizeCultivation({ attrs: { luc_dao: 1e9, x: 3, can_cot: -5 }, claimed: ['kill:3', 'nope:0'], buffs: { tay_tuy: 50, kim_cang: 'x' }, title: '__proto__', daily: { day: 'soon' } }, false);
    expect(c.attrs.luc_dao).toBe(MAX_ATTR);
    expect(c.attrs.can_cot).toBe(0);
    expect(c.claimed).toEqual([]);
    expect(c.buffs).toEqual({});
    expect(c.title).toBeNull();
    expect(c.daily.day).toBe('');
    trimAttrs(c, 6);
    expect(c.attrs.luc_dao).toBe(6);
  });

  it('do not lecture people who already played', () => {
    expect(sanitizeCultivation(undefined, true).lessons).toEqual(BASIC_LESSONS);
    expect(sanitizeCultivation(undefined, false).lessons).toEqual([]);
  });
});
