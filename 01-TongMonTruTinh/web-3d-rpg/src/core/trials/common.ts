import { mulberry32 } from '../prng';

export const TRIAL_KINDS = ['lamps', 'rings', 'flow', 'parry', 'tower', 'tracks', 'array'] as const;
export type TrialKind = (typeof TRIAL_KINDS)[number];

export interface TrialState {
  status: 'run' | 'won' | 'lost';
  /** Seconds left; Infinity where only the mind is tested. */
  time: number;
}

/** One kind of trial. Nothing here knows about Three.js: positions are metres from the pedestal. */
export interface TrialRule<L, S extends TrialState, I> {
  limit: number;
  generate(seed: number): L;
  start(layout: L): S;
  /** Moves the run on by `dt` seconds; changes and returns the same state. */
  step(layout: L, state: S, input: I, dt: number): S;
  /** Whether a careful player can win this very layout. */
  isSolvable(layout: L): boolean;
}

export interface Spot {
  x: number;
  z: number;
}

export const between = (rng: () => number, from: number, to: number): number => from + rng() * (to - from);
export const intBetween = (rng: () => number, from: number, to: number): number => Math.floor(between(rng, from, to + 1));
export const round1 = (n: number): number => Math.round(n * 10) / 10;

export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function rngOf(seed: number, salt: number): () => number {
  return mulberry32((seed * 7919 + salt * 104729) >>> 0);
}

/** Spends time; true when it has run out. */
export function tick(state: TrialState, dt: number): boolean {
  state.time -= dt;
  if (state.time > 0) return false;
  state.time = 0;
  state.status = 'lost';
  return true;
}

/** A steady run on foot, in m/s: slower than any hero, so tests of what is possible stay honest. */
export const WALK_SPEED = 4.5;
