import { between, intBetween, rngOf, round1, shuffled, type Spot, tick, type TrialRule, type TrialState, WALK_SPEED } from './common';

export interface LampLayout {
  lamps: Spot[];
  order: number[];
}
export interface LampState extends TrialState {
  lit: number;
  /** Seconds of the opening show still to come. */
  preview: number;
}
export const PREVIEW_STEP = 0.75;
export const previewTime = (count: number): number => count * PREVIEW_STEP + 0.4;

/** The lamps glow once, in order; light them in the same order. */
export const LAMPS: TrialRule<LampLayout, LampState, { touch?: number }> = {
  limit: 45,
  generate(seed) {
    const rng = rngOf(seed, 1);
    const count = intBetween(rng, 4, 6);
    const shape = Math.floor(rng() * 3);
    const turn = rng() * Math.PI * 2;
    const reach = between(rng, 5.5, 8);
    const lamps = Array.from({ length: count }, (_, i): Spot => {
      if (shape === 0) {
        const a = turn + (i / count) * Math.PI * 2;
        return { x: round1(Math.cos(a) * reach), z: round1(Math.sin(a) * reach) };
      }
      if (shape === 1) {
        const a = turn + (i / (count - 1) - 0.5) * 2.9;
        return { x: round1(Math.cos(a) * (reach + 1)), z: round1(Math.sin(a) * (reach + 1)) };
      }
      const along = (Math.floor(i / 2) - (Math.ceil(count / 2) - 1) / 2) * 5;
      const side = i % 2 ? 4.6 : -4.6;
      return { x: round1(Math.cos(turn) * along - Math.sin(turn) * side), z: round1(Math.sin(turn) * along + Math.cos(turn) * side) };
    });
    return { lamps, order: shuffled(lamps.map((_, i) => i), rng) };
  },
  start: (l) => ({ status: 'run', time: LAMPS.limit, lit: 0, preview: previewTime(l.order.length) }),
  step(l, s, input, dt) {
    if (s.status !== 'run') return s;
    if (s.preview > 0) {
      s.preview -= dt;
      return s;
    }
    if (tick(s, dt) || input.touch === undefined || l.order.slice(0, s.lit).includes(input.touch)) return s;
    if (l.order[s.lit] !== input.touch) s.status = 'lost';
    else if (++s.lit === l.order.length) s.status = 'won';
    return s;
  },
  isSolvable(l) {
    if (new Set(l.order).size !== l.lamps.length) return false;
    let way = 0;
    let at: Spot = { x: 0, z: 0 };
    for (const i of l.order) {
      way += Math.hypot(l.lamps[i].x - at.x, l.lamps[i].z - at.z);
      at = l.lamps[i];
    }
    return way / WALK_SPEED < LAMPS.limit * 0.8;
  },
};
