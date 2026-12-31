import { intBetween, rngOf, shuffled, type TrialRule, type TrialState } from './common';

/** Sides of a stone, clockwise: 0 north (-z), 1 east (+x), 2 south, 3 west. */
export type Channel = 'line' | 'bend';
export interface FlowLayout {
  cols: number;
  rows: number;
  /** Row where the qi enters on the west side, and where it must leave on the east side. */
  from: number;
  to: number;
  stones: Channel[];
  /** Quarter turns each stone starts with. */
  turns: number[];
}
export interface FlowState extends TrialState {
  turns: number[];
}

const DX = [0, 1, 0, -1];
const DZ = [-1, 0, 1, 0];
const opposite = (side: number): number => (side + 2) % 4;

/** Where qi entering a stone by `side` leaves it, or null when that side is closed. */
export function passes(kind: Channel, turns: number, side: number): number | null {
  const ends = kind === 'line' ? [turns % 4, (turns + 2) % 4] : [turns % 4, (turns + 1) % 4];
  const i = ends.indexOf(side);
  return i < 0 ? null : ends[1 - i];
}

/** The stones the qi reaches, and whether it gets out on the far side. */
export function flowPath(l: FlowLayout, turns: readonly number[]): { lit: number[]; open: boolean } {
  const lit: number[] = [];
  let x = 0;
  let z = l.from;
  let side = 3;
  while (x >= 0 && x < l.cols && z >= 0 && z < l.rows) {
    const i = z * l.cols + x;
    const out = passes(l.stones[i], turns[i], side);
    if (out === null || lit.includes(i)) return { lit, open: false };
    lit.push(i);
    x += DX[out];
    z += DZ[out];
    side = opposite(out);
  }
  return { lit, open: x === l.cols && z === l.to };
}

/** Turn the stones until the qi of the vein runs from the spring to the gate. */
export const FLOW: TrialRule<FlowLayout, FlowState, { touch?: number }> = {
  limit: Infinity,
  generate(seed) {
    const rng = rngOf(seed, 3);
    const cols = intBetween(rng, 3, 4);
    const rows = 3;
    const from = intBetween(rng, 0, rows - 1);
    // Walk east by a random road; the stones on it get the shape the road needs there.
    const road: Array<{ x: number; z: number; into: number; out: number }> = [];
    let z = from;
    let into = 3;
    for (let x = 0; x < cols; x++) {
      const target = intBetween(rng, 0, rows - 1);
      while (z !== target) {
        const out = target > z ? 2 : 0;
        road.push({ x, z, into, out });
        into = opposite(out);
        z += DZ[out];
      }
      road.push({ x, z, into, out: 1 });
      into = 3;
    }
    const stones = Array.from({ length: cols * rows }, (): Channel => (rng() < 0.5 ? 'line' : 'bend'));
    for (const r of road) stones[r.z * cols + r.x] = r.out === opposite(r.into) ? 'line' : 'bend';
    const layout: FlowLayout = { cols, rows, from, to: z, stones, turns: [] };
    do layout.turns = stones.map(() => intBetween(rng, 0, 3));
    while (flowPath(layout, layout.turns).open);
    return layout;
  },
  start: (l) => ({ status: 'run', time: Infinity, turns: [...l.turns] }),
  step(l, s, input) {
    if (s.status !== 'run' || input.touch === undefined) return s;
    s.turns[input.touch] = (s.turns[input.touch] + 1) % 4;
    if (flowPath(l, s.turns).open) s.status = 'won';
    return s;
  },
  isSolvable(l) {
    // Follow the qi, letting each stone take any turn that lets it through.
    const visit = (x: number, z: number, side: number, seen: ReadonlySet<number>): boolean => {
      if (x === l.cols && z === l.to) return true;
      if (x < 0 || x >= l.cols || z < 0 || z >= l.rows) return false;
      const i = z * l.cols + x;
      if (seen.has(i)) return false;
      const next = new Set(seen).add(i);
      return shuffled([0, 1, 2, 3], () => 0).some((t) => {
        const out = passes(l.stones[i], t, side);
        return out !== null && visit(x + DX[out], z + DZ[out], opposite(out), next);
      });
    };
    return visit(0, l.from, 3, new Set());
  },
};
