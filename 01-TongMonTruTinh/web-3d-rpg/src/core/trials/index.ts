import { hash2 } from '../wilds';
import { ARRAY, type ArrayLayout } from './array';
import { TRIAL_KINDS, type TrialKind, type TrialRule, type TrialState } from './common';
import { FLOW, type FlowLayout } from './flow';
import { LAMPS, type LampLayout } from './lamps';
import { PARRY, type ParryLayout } from './parry';
import { RINGS, type RingLayout } from './rings';
import { TOWER, type TowerLayout } from './tower';
import { TRACKS, type TracksLayout } from './tracks';

export * from './common';

export type TrialLayout =
  | { kind: 'lamps'; layout: LampLayout }
  | { kind: 'rings'; layout: RingLayout }
  | { kind: 'flow'; layout: FlowLayout }
  | { kind: 'parry'; layout: ParryLayout }
  | { kind: 'tower'; layout: TowerLayout }
  | { kind: 'tracks'; layout: TracksLayout }
  | { kind: 'array'; layout: ArrayLayout };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TRIAL_RULES: Record<TrialKind, TrialRule<any, TrialState, any>> = {
  lamps: LAMPS, rings: RINGS, flow: FLOW, parry: PARRY, tower: TOWER, tracks: TRACKS, array: ARRAY,
};

/** The same place always holds the same trial. */
export function trialSeed(x: number, z: number): number {
  return Math.floor(hash2(x, z, 5501) * 1_000_000);
}

export interface TrialSite {
  id: string;
  x: number;
  z: number;
  /** Old saves know these places as lamps or rings; they stay what they were. */
  fixed?: TrialKind;
  /** The zone's own art is needed to open it. */
  sealed?: boolean;
}

export const TRIAL_SPACING = 1500;

/**
 * Gives every trial of a zone its kind and layout. Neighbours of one kind always differ, and the kinds are shared
 * out evenly.
 */
export function planTrials(sites: readonly TrialSite[]): Map<string, { kind: TrialKind; seed: number }> {
  const plan = new Map<string, { kind: TrialKind; seed: number; x: number; z: number; look: string }>();
  const used = new Map<TrialKind, number>(TRIAL_KINDS.map((k) => [k, 0]));
  for (const s of sites) {
    let seed = trialSeed(s.x, s.z);
    const near = [...plan.values()].filter((o) => Math.hypot(o.x - s.x, o.z - s.z) < TRIAL_SPACING);
    const turn = seed % TRIAL_KINDS.length;
    const cost = (k: TrialKind): number => near.filter((o) => o.kind === k).length * 3 + used.get(k)! * 0.4 + ((TRIAL_KINDS.indexOf(k) + turn) % TRIAL_KINDS.length) * 0.05;
    const kind = s.fixed ?? TRIAL_KINDS.reduce((best, k) => (cost(k) < cost(best) ? k : best));
    const looks = new Set(near.filter((o) => o.kind === kind).map((o) => o.look));
    let look = JSON.stringify(TRIAL_RULES[kind].generate(seed));
    while (looks.has(look)) look = JSON.stringify(TRIAL_RULES[kind].generate(++seed));
    plan.set(s.id, { kind, seed, x: s.x, z: s.z, look });
    used.set(kind, used.get(kind)! + 1);
  }
  return new Map([...plan].map(([id, { kind, seed }]) => [id, { kind, seed }]));
}
