import type { L10n } from '../quest/questTypes';

/** Attributes the player raises with the points each level gives. */
export type AttrId = 'luc_dao' | 'can_cot' | 'ho_the' | 'ngo_tinh' | 'linh_can';

/** Things the game counts for daily work and achievements. */
export type CounterId =
  | 'kill' | 'miniboss' | 'boss' | 'execute' | 'parry' | 'chest' | 'waypoint' | 'main_quest' | 'side_quest'
  | 'craft' | 'upgrade' | 'floor' | 'herb' | 'trial';

export const COUNTER_IDS: readonly CounterId[] = [
  'kill', 'miniboss', 'boss', 'execute', 'parry', 'chest', 'waypoint', 'main_quest', 'side_quest',
  'craft', 'upgrade', 'floor', 'herb', 'trial',
];

export type ElixirId = 'cuong_huyet' | 'kim_cang' | 'linh_tam' | 'tay_tuy';

export interface DailyState {
  /** Local calendar day, YYYY-MM-DD. Empty until the first day is rolled. */
  day: string;
  counts: Partial<Record<CounterId, number>>;
  claimed: string[];
}

export interface CultivationState {
  attrs: Record<AttrId, number>;
  counters: Partial<Record<CounterId, number>>;
  /** Achievement tiers already collected, as `id:tier`. */
  claimed: string[];
  daily: DailyState;
  elixirs: Partial<Record<ElixirId, number>>;
  /** Elixirs at work, with the play seconds left. */
  buffs: Partial<Record<ElixirId, number>>;
  alchemyXp: number;
  /** Lessons already learned. */
  lessons: string[];
  lessonsOff: boolean;
  /** Achievement whose title is worn. */
  title: string | null;
}

export const ATTR_IDS: readonly AttrId[] = ['luc_dao', 'can_cot', 'ho_the', 'ngo_tinh', 'linh_can'];
export const ELIXIR_IDS: readonly ElixirId[] = ['cuong_huyet', 'kim_cang', 'linh_tam', 'tay_tuy'];

export const text = (vi: string, en: string): L10n => ({ vi, en });

export function createCultivation(): CultivationState {
  return {
    attrs: { luc_dao: 0, can_cot: 0, ho_the: 0, ngo_tinh: 0, linh_can: 0 },
    counters: {},
    claimed: [],
    daily: { day: '', counts: {}, claimed: [] },
    elixirs: {},
    buffs: {},
    alchemyXp: 0,
    lessons: [],
    lessonsOff: false,
    title: null,
  };
}
