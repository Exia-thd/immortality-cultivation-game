import type { DifficultyId } from './types';

/** Pure rules of the six signature zone mechanics. Rendering and input live in systems/world/zoneMechanics. */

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
