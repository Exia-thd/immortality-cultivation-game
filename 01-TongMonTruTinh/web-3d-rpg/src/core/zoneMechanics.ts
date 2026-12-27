import type { DifficultyId } from './types';

/** Pure rules of the signature zone mechanics. Rendering and input live in systems/world/zoneMechanics. */

// --- Tuyết Lĩnh: Hàn Khí ------------------------------------------------------------------------
export const COLD_MAX = 100;
export const COLD_SLOW_AT = 70;
const COLD_GAIN_PER_S = 1.5;
const COLD_WARM_PER_S = 24;

export interface ColdInput {
  nearFire: boolean;
  fireHero: boolean;
  difficulty: DifficultyId;
}

export function stepCold(cold: number, dt: number, input: ColdInput): number {
  if (input.nearFire) return Math.max(0, cold - COLD_WARM_PER_S * dt);
  const resist = (input.fireHero ? 0.45 : 1) * (input.difficulty === 'pham_nhan' ? 0.5 : 1);
  return Math.min(COLD_MAX, cold + COLD_GAIN_PER_S * resist * dt);
}

/** Share of max HP lost per second. Zero until the gauge is completely full. */
export function coldDamageRate(cold: number, difficulty: DifficultyId): number {
  if (cold < COLD_MAX) return 0;
  return difficulty === 'pham_nhan' ? 0.01 : 0.02;
}

// --- Hỏa Cốc: Dung Nham Triều -------------------------------------------------------------------
export const LAVA_PERIOD = 90;
export const LAVA_LOW = -3.9;
export const LAVA_HIGH = -0.55;

export interface LavaTide {
  phase: 'low' | 'rising' | 'high' | 'falling';
  level: number;
  secondsLeft: number;
}

const LAVA_PHASES: ReadonlyArray<{ phase: LavaTide['phase']; until: number }> = [
  { phase: 'low', until: 32 },
  { phase: 'rising', until: 44 },
  { phase: 'high', until: 78 },
  { phase: 'falling', until: LAVA_PERIOD },
];

export function getLavaTide(time: number): LavaTide {
  const t = ((time % LAVA_PERIOD) + LAVA_PERIOD) % LAVA_PERIOD;
  let start = 0;
  for (const p of LAVA_PHASES) {
    if (t < p.until) {
      const k = (t - start) / (p.until - start);
      const s = k * k * (3 - 2 * k);
      const level =
        p.phase === 'low' ? LAVA_LOW
        : p.phase === 'high' ? LAVA_HIGH
        : p.phase === 'rising' ? LAVA_LOW + (LAVA_HIGH - LAVA_LOW) * s
        : LAVA_HIGH + (LAVA_LOW - LAVA_HIGH) * s;
      return { phase: p.phase, level, secondsLeft: p.until - t };
    }
    start = p.until;
  }
  return { phase: 'low', level: LAVA_LOW, secondsLeft: 0 };
}

// --- Trúc Lâm: Ẩn Thân --------------------------------------------------------------------------
export const AMBUSH_MULT = 2.5;
export const THICKET_RADIUS = 7;
const VIEW_HALF_ANGLE = (60 * Math.PI) / 180;

/** Sentries in the bamboo see a 120° cone; behind it they only notice someone very close. */
export function canSentrySee(opts: {
  dist: number;
  aggroRange: number;
  /** Angle between where the sentry looks and the player, in radians. */
  angleOff: number;
  hidden: boolean;
}): boolean {
  if (opts.hidden) return opts.dist < 1.6;
  const inCone = Math.abs(Math.atan2(Math.sin(opts.angleOff), Math.cos(opts.angleOff))) <= VIEW_HALF_ANGLE;
  return opts.dist <= (inCone ? opts.aggroRange * 1.15 : 3.2);
}

// --- Lôi Đỉnh: Thiên Lôi ------------------------------------------------------------------------
export const STRIKE_TRACK_TIME = 2;
export const STRIKE_LOCK_TIME = 1;
export const STRIKE_RADIUS = 3.6;
export const ROD_RADIUS = 10;

export function nextStrikeDelay(difficulty: DifficultyId, roll: number): number {
  return (difficulty === 'pham_nhan' ? 24 : difficulty === 'dia_nguc' ? 9 : 14) + roll * 6;
}

// --- Thanh Vân: Linh Mạch · Đào Hoa: Dạ Hồ -------------------------------------------------------
export const VEIN_CHANNEL_TIME = 2.4;
export const VEIN_COOLDOWN = 300;
export const FOX_ALTAR_COOLDOWN = 240;
export const NIGHT_ATTACK_MULT = 1.25;
export const NIGHT_REWARD_MULT = 1.5;

// --- Far zones ----------------------------------------------------------------------------------
export const EXPOSURE_MAX = 100;
/** Outside the heart of a zone the air is thinner: the gauge stops here and never hurts. */
export const EXPOSURE_WILD_CAP = 60;
export const HEART_RADIUS = 900;
const EXPOSURE_RELIEF_PER_S = 26;

export interface ExposureInput {
  /** Standing in a spring, by a lamp, inside a bubble, at a camp or in a village. */
  safe: boolean;
  /** False while the zone's danger sleeps, such as the desert sun at night: the gauge then empties slowly. */
  active: boolean;
  gainPerS: number;
  /** 1 for most heroes, less for those at home in this element. */
  resist: number;
  inHeart: boolean;
  difficulty: DifficultyId;
}

/** Poison, heat, Yin and lost breath all fill the same way. */
export function stepExposure(value: number, dt: number, input: ExposureInput): number {
  if (input.safe) return Math.max(0, value - EXPOSURE_RELIEF_PER_S * dt);
  if (!input.active) return Math.max(0, value - 3 * dt);
  const cap = input.inHeart ? EXPOSURE_MAX : EXPOSURE_WILD_CAP;
  if (value >= cap) return Math.max(cap, value - 3 * dt);
  const ease = input.difficulty === 'pham_nhan' ? 0.5 : 1;
  return Math.min(cap, value + input.gainPerS * input.resist * ease * dt);
}

/** Share of max HP lost per second; nothing until the gauge is full. */
export function exposureDamageRate(value: number, difficulty: DifficultyId): number {
  if (value < EXPOSURE_MAX) return 0;
  return difficulty === 'pham_nhan' ? 0.01 : 0.02;
}

export const BOON_COOLDOWN = 90;
/** Seconds a killed enemy adds to a running boon, never beyond its full length. */
export function extendBoon(left: number, seconds: number, duration: number): number {
  return left <= 0 ? 0 : Math.min(duration, left + seconds);
}

/** Share of life a blood altar takes, and the least one must have to offer it. */
export const BLOOD_PRICE = 0.3;
export const BLOOD_MINIMUM = 0.4;
export const canOfferBlood = (hp: number, maxHp: number): boolean => hp >= maxHp * BLOOD_MINIMUM;

export const UPDRAFT_RADIUS = 4;
export const UPDRAFT_HEIGHT = 58;
export const UPDRAFT_SPEED = 21;

export const STAR_RADIUS = 5;
export const STAR_WARNING = 2.6;
export const SHARD_LIFETIME = 13;
export function nextStarDelay(difficulty: DifficultyId, roll: number): number {
  return (difficulty === 'pham_nhan' ? 26 : difficulty === 'dia_nguc' ? 12 : 18) + roll * 8;
}
