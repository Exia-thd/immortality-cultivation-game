import { between, intBetween, rngOf, round1, tick, type TrialRule, type TrialState } from './common';

export interface Ring {
  x: number;
  y: number;
  z: number;
  yaw: number;
}
export interface RingLayout {
  rings: Ring[];
}
export interface RingState extends TrialState {
  next: number;
}
export const RING_RADIUS = 3.2;
const FLIGHT_SPEED = 22;
const CLIMB_SPEED = 13;

/** Fly through the rings in order: a spiral, a serpent or a wide loop. */
export const RINGS: TrialRule<RingLayout, RingState, { through?: number }> = {
  limit: 50,
  generate(seed) {
    const rng = rngOf(seed, 2);
    const count = intBetween(rng, 6, 9);
    const shape = Math.floor(rng() * 3);
    const turn = rng() * Math.PI * 2;
    const hand = rng() < 0.5 ? 1 : -1;
    const lift = between(rng, 2, 3.4);
    const at = (i: number): [number, number] => {
      if (shape === 0) {
        const a = turn + hand * i * 0.85;
        const r = 13 + i * 2.4;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }
      if (shape === 1) {
        const along = 10 + i * 5.6;
        const side = Math.sin(i * 1.3) * 11 * hand;
        return [Math.cos(turn) * along - Math.sin(turn) * side, Math.sin(turn) * along + Math.cos(turn) * side];
      }
      const a = turn + (hand * i * Math.PI * 2) / count;
      return [Math.cos(a) * 24, Math.sin(a) * 24];
    };
    const points = Array.from({ length: count }, (_, i) => at(i));
    return {
      rings: points.map(([x, z], i) => {
        // Each ring faces the way from the one before to the one after.
        const [ax, az] = points[Math.max(0, i - 1)];
        const [bx, bz] = points[Math.min(count - 1, i + 1)];
        return { x: round1(x), y: round1(5 + (shape === 2 ? 4 + Math.sin(i * 1.7) * 3 : i * lift)), z: round1(z), yaw: Math.atan2(bx - ax, bz - az) };
      }),
    };
  },
  start: () => ({ status: 'run', time: RINGS.limit, next: 0 }),
  step(l, s, input, dt) {
    if (s.status !== 'run' || tick(s, dt)) return s;
    if (input.through === s.next && ++s.next === l.rings.length) s.status = 'won';
    return s;
  },
  isSolvable(l) {
    let time = 2;
    let at = { x: 0, y: 1, z: 0 };
    for (const r of l.rings) {
      const flat = Math.hypot(r.x - at.x, r.z - at.z);
      time += Math.max(flat / FLIGHT_SPEED, Math.abs(r.y - at.y) / CLIMB_SPEED);
      if (flat < RING_RADIUS) return false;
      at = r;
    }
    return time < RINGS.limit * 0.6;
  },
};
