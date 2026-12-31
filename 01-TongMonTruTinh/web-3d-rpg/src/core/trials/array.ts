import { intBetween, rngOf, type TrialRule, type TrialState } from './common';

export interface ArrayLayout {
  /** For every stone, the stones its touch turns over, itself among them. */
  links: number[][];
  lit: boolean[];
}
export interface ArrayState extends TrialState {
  lit: boolean[];
}

const press = (links: readonly number[][], lit: readonly boolean[], i: number): boolean[] => lit.map((on, k) => (links[i].includes(k) ? !on : on));

/** Stones of an old array: touching one wakes or silences those bound to it. Wake them all. */
export const ARRAY: TrialRule<ArrayLayout, ArrayState, { touch?: number }> = {
  limit: Infinity,
  generate(seed) {
    const rng = rngOf(seed, 7);
    const count = intBetween(rng, 5, 7);
    const reach = intBetween(rng, 1, 2);
    const links = Array.from({ length: count }, (_, i) => [...new Set(reach === 1 ? [i, (i + 1) % count, (i + count - 1) % count] : [i, (i + 2) % count])].sort((a, b) => a - b));
    // Start from the solved array and undo it: whatever comes out can be put right again.
    let lit = links.map(() => true);
    do for (let n = intBetween(rng, 2, 4); n > 0; n--) lit = press(links, lit, intBetween(rng, 0, count - 1));
    while (lit.every(Boolean));
    return { links, lit };
  },
  start: (l) => ({ status: 'run', time: Infinity, lit: [...l.lit] }),
  step(l, s, input) {
    if (s.status !== 'run' || input.touch === undefined) return s;
    s.lit = press(l.links, s.lit, input.touch);
    if (s.lit.every(Boolean)) s.status = 'won';
    return s;
  },
  isSolvable(l) {
    for (let mask = 1; mask < 1 << l.links.length; mask++) {
      let lit = l.lit;
      l.links.forEach((_, i) => {
        if (mask & (1 << i)) lit = press(l.links, lit, i);
      });
      if (lit.every(Boolean)) return true;
    }
    return false;
  },
};
