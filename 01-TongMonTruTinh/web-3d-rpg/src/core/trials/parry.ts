import { between, intBetween, rngOf, tick, type TrialRule, type TrialState } from './common';

export interface ParryLayout {
  /** Seconds after the start at which each blow lands. */
  beats: number[];
  misses: number;
}
export interface ParryState extends TrialState {
  clock: number;
  next: number;
  held: number;
  missed: number;
}
/** A guard raised at most this long before the blow holds it. */
export const GUARD_WINDOW = 0.34;
/** Shortest time between two blows: a raised guard needs that long to come up again. */
export const MIN_BEAT = 1.15;

/** A stone guardian strikes in rhythm; raise your guard just before each blow. */
export const PARRY: TrialRule<ParryLayout, ParryState, { guard?: boolean }> = {
  limit: 40,
  generate(seed) {
    const rng = rngOf(seed, 4);
    const count = intBetween(rng, 6, 9);
    const slow = between(rng, 1.7, 2.1);
    const quick = between(rng, MIN_BEAT, 1.35);
    const pattern = Array.from({ length: 3 }, () => rng() < 0.5);
    const beats: number[] = [];
    let t = 2.2;
    for (let i = 0; i < count; i++) {
      beats.push(Math.round(t * 100) / 100);
      t += pattern[i % 3] ? quick : slow;
    }
    return { beats, misses: 2 };
  },
  start: () => ({ status: 'run', time: PARRY.limit, clock: 0, next: 0, held: 0, missed: 0 }),
  step(l, s, input, dt) {
    if (s.status !== 'run' || tick(s, dt)) return s;
    s.clock += dt;
    const beat = l.beats[s.next];
    if (input.guard && beat - s.clock <= GUARD_WINDOW) {
      s.held += 1;
      s.next += 1;
    } else if (s.clock > beat + 0.05) {
      s.missed += 1;
      s.next += 1;
      if (s.missed > l.misses) s.status = 'lost';
    }
    if (s.status === 'run' && s.next === l.beats.length) s.status = 'won';
    return s;
  },
  isSolvable: (l) => l.beats[0] >= 1.5 && l.beats.every((b, i) => i === 0 || b - l.beats[i - 1] >= MIN_BEAT - 0.011) && l.beats[l.beats.length - 1] < PARRY.limit - 1,
};
