import type { AnimState } from '../engine/animator';

/**
 * Where each sword clip really cuts. The clips start with a long wind-up, so playback begins just
 * before the cut; the crescent uses the same time window, angles and tilt as the blade in the clip.
 * Angles are radians from straight ahead, positive to the left. Times are clip seconds.
 */
export interface AttackSwing {
  clip: AnimState;
  startAt: number;
  speed: number;
  lock: number;
  cut: readonly [number, number];
  from: number;
  to: number;
  roll: number;
}

export type SwingId = 'crossLeft' | 'crossRight' | 'diagonal' | 'finisher' | 'cleave';

export const ATTACK_SWINGS: Record<SwingId, AttackSwing> = {
  crossLeft: { clip: 'attack2', startAt: 0.27, speed: 1.4, lock: 0.34, cut: [0.32, 0.56], from: -1.8, to: 1.45, roll: 0.2 },
  crossRight: { clip: 'attack3', startAt: 0.73, speed: 1.3, lock: 0.34, cut: [0.79, 1.0], from: 1.85, to: -1.2, roll: -0.4 },
  diagonal: { clip: 'spin', startAt: 1.03, speed: 1.15, lock: 0.34, cut: [1.08, 1.24], from: -1.25, to: 1.2, roll: -0.85 },
  finisher: { clip: 'attack3', startAt: 0.66, speed: 1.2, lock: 0.62, cut: [0.75, 1.02], from: 2.5, to: -1.65, roll: -0.22 },
  cleave: { clip: 'spin', startAt: 0.99, speed: 0.9, lock: 0.72, cut: [1.08, 1.24], from: -1.7, to: 1.15, roll: -1.12 },
};

/** Four alternating cuts, then the wide finisher. */
export const COMBO_SWINGS: readonly SwingId[] = ['crossLeft', 'crossRight', 'crossLeft', 'diagonal', 'finisher'];

/** Seconds from the button press to the cut, and how long the cut lasts. */
export function swingTiming(s: AttackSwing): { delay: number; sweep: number } {
  return { delay: (s.cut[0] - s.startAt) / s.speed, sweep: (s.cut[1] - s.cut[0]) / s.speed };
}
