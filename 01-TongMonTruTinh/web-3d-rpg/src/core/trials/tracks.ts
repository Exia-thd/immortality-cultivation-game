import { between, intBetween, rngOf, round1, type Spot, tick, type TrialRule, type TrialState, WALK_SPEED } from './common';

export interface TracksLayout {
  /** The way the beast took, from the first print to its den. */
  spots: Spot[];
  /** False scents: one beside each spot after the first. */
  decoys: Spot[];
  /** Seconds a scent lasts. */
  fresh: number;
}
export interface TracksState extends TrialState {
  next: number;
}
/** What following a false scent costs. */
export const DECOY_COST = 4;

/** Follow the bright prints of a spirit beast before the scent fades; the dull ones lead nowhere. */
export const TRACKS: TrialRule<TracksLayout, TracksState, { at?: number; decoy?: boolean }> = {
  limit: 13,
  generate(seed) {
    const rng = rngOf(seed, 6);
    const count = intBetween(rng, 5, 7);
    let a = rng() * Math.PI * 2;
    let at: Spot = { x: Math.cos(a) * 8, z: Math.sin(a) * 8 };
    const spots: Spot[] = [];
    const decoys: Spot[] = [];
    for (let i = 0; i < count; i++) {
      spots.push({ x: round1(at.x), z: round1(at.z) });
      const bend = between(rng, 0.35, 1.05) * (rng() < 0.5 ? -1 : 1);
      const far = between(rng, 13, 19);
      if (i < count - 1) decoys.push({ x: round1(at.x + Math.cos(a - bend) * far * 0.8), z: round1(at.z + Math.sin(a - bend) * far * 0.8) });
      a += bend;
      at = { x: at.x + Math.cos(a) * far, z: at.z + Math.sin(a) * far };
    }
    return { spots, decoys, fresh: TRACKS.limit };
  },
  start: (l) => ({ status: 'run', time: l.fresh, next: 0 }),
  step(l, s, input, dt) {
    if (s.status !== 'run') return s;
    if (input.decoy) s.time -= DECOY_COST;
    if (tick(s, dt)) return s;
    if (input.at === s.next) {
      s.next += 1;
      s.time = l.fresh;
      if (s.next === l.spots.length) s.status = 'won';
    }
    return s;
  },
  isSolvable: (l) =>
    l.spots.every((p, i) => {
      const from = i ? l.spots[i - 1] : { x: 0, z: 0 };
      return Math.hypot(p.x - from.x, p.z - from.z) / WALK_SPEED + DECOY_COST < l.fresh;
    }) && l.decoys.every((d, i) => Math.hypot(d.x - l.spots[i + 1].x, d.z - l.spots[i + 1].z) > 4),
};
