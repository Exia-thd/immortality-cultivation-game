import { between, intBetween, rngOf, round1, tick, type TrialRule, type TrialState } from './common';

export interface TowerPad {
  x: number;
  y: number;
  z: number;
  /** A step too high to jump: only the gust on the pad below carries a climber up here. */
  gust: boolean;
}
export interface TowerLayout {
  pads: TowerPad[];
  /** The wind blows for `blow` seconds out of every `period`. */
  period: number;
  blow: number;
}
export interface TowerState extends TrialState {
  clock: number;
  reached: number;
}
export const PAD_RADIUS = 2.3;
/** Three leaps in a row reach about 7.5 m; leave room for clumsy ones. */
export const JUMP_RISE = 4.2;
export const JUMP_GAP = 5.5;

export const windBlows = (l: TowerLayout, clock: number): boolean => clock % l.period < l.blow;

/** Climb from pad to pad; the high steps wait for the wind. */
export const TOWER: TrialRule<TowerLayout, TowerState, { on?: number; fell?: boolean }> = {
  limit: 100,
  generate(seed) {
    const rng = rngOf(seed, 5);
    const count = intBetween(rng, 6, 8);
    const hand = rng() < 0.5 ? 1 : -1;
    const step = between(rng, 0.75, 1.1);
    let a = rng() * Math.PI * 2;
    let y = 0;
    const pads = Array.from({ length: count }, (_, i): TowerPad => {
      const gust = i > 0 && (i % 3 === 2 || (i === count - 1 && rng() < 0.5));
      y += i === 0 ? 2.4 : gust ? between(rng, 9, 11) : between(rng, 2.4, JUMP_RISE);
      a += hand * step;
      const r = 7.5 + (i % 2) * 1.2;
      return { x: round1(Math.cos(a) * r), y: round1(y), z: round1(Math.sin(a) * r), gust };
    });
    return { pads, period: round1(between(rng, 5, 7)), blow: 2.6 };
  },
  start: () => ({ status: 'run', time: TOWER.limit, clock: 0, reached: -1 }),
  step(l, s, input, dt) {
    if (s.status !== 'run' || tick(s, dt)) return s;
    s.clock += dt;
    if (input.on === s.reached + 1) {
      s.reached += 1;
      if (s.reached === l.pads.length - 1) s.status = 'won';
    } else if (input.fell && s.reached >= 0) s.reached = -1;
    return s;
  },
  isSolvable(l) {
    let time = 5;
    for (let i = 1; i < l.pads.length; i++) {
      const a = l.pads[i - 1];
      const b = l.pads[i];
      const gap = Math.hypot(b.x - a.x, b.z - a.z) - PAD_RADIUS * 2;
      if (gap > JUMP_GAP || (!b.gust && b.y - a.y > JUMP_RISE + 0.1)) return false;
      time += b.gust ? l.period + 3 : 3;
    }
    return l.blow >= 2 && time < TOWER.limit * 0.8;
  },
};
