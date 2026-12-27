import { getZoneTerrainHeight, OPEN_ZONE_PLAYABLE_RADIUS, type OpenWorldRegionId, WATER_LEVEL } from '../openWorldGenerator';
import { hash2 } from '../wilds';
import type { L10n } from './questTypes';

/** Things a quest asks for that happen out in the world, not in a conversation. */
export interface Spot {
  x: number;
  z: number;
}

export type Deed =
  /** Follow tracks from one mark to the next. */
  | { kind: 'trail'; spots: readonly Spot[] }
  /** Hold a place against packs of demons. */
  | { kind: 'guard'; waves: number }
  /** Walk with someone who cannot fight. */
  | { kind: 'walk'; who: L10n; to: Spot; /** Metres; a child is shorter. */ height?: number };

export const TRAIL_MARKS = 4;
const TRAIL_STEP = 36;
export const WALK_LENGTH = 120;

function isDry(zoneId: OpenWorldRegionId, p: Spot): boolean {
  return Math.hypot(p.x, p.z) < OPEN_ZONE_PLAYABLE_RADIUS - 90 && getZoneTerrainHeight(zoneId, p.x, p.z) > WATER_LEVEL + 0.7;
}

/** Small islands have no room for the full length. */
const SHORTER = [1, 0.7, 0.45, 0.3, 0.2];

/** The driest of many ways that lead to `end`, from far to near, as long as the land allows. The same place always gives the same way. */
function wayTo(zoneId: OpenWorldRegionId, end: Spot, points: number, step: number, bend: number): Spot[] {
  const seed = Math.round(end.x * 3 + end.z * 7);
  let best: Spot[] = [];
  let bestWet = Infinity;
  for (let turn = 0; turn < 16 * SHORTER.length && bestWet > 0; turn++) {
    const reach = step * SHORTER[Math.floor(turn / 16)];
    let a = (hash2(seed, 0, 41) + turn / 16) * Math.PI * 2;
    const way: Spot[] = [end];
    let wet = 0;
    for (let i = 1; i < points; i++) {
      a += (hash2(seed, i, 42 + turn) - 0.5) * bend;
      const last = way[way.length - 1];
      const next = { x: Math.round(last.x + Math.sin(a) * reach), z: Math.round(last.z + Math.cos(a) * reach) };
      for (const share of [0.25, 0.5, 0.75, 1]) if (!isDry(zoneId, { x: last.x + (next.x - last.x) * share, z: last.z + (next.z - last.z) * share })) wet++;
      way.push(next);
    }
    if (wet < bestWet) [best, bestWet] = [way, wet];
  }
  return best.reverse();
}

/** Where the tracks lie; the last mark is `end` itself. */
export function trailTo(zoneId: OpenWorldRegionId, end: Spot): Spot[] {
  return wayTo(zoneId, end, TRAIL_MARKS, TRAIL_STEP, 1.5);
}

/** Where somebody bound for `end` waits for company. */
export function walkStart(zoneId: OpenWorldRegionId, end: Spot): Spot {
  return wayTo(zoneId, end, 5, WALK_LENGTH / 4, 0)[0];
}

/** Counter that a finished mark, pack or walk adds to. */
export function deedKey(questId: string, objectiveId: string): string {
  return `deed:${questId}:${objectiveId}`;
}

export function deedCount(deed: Deed): number {
  return deed.kind === 'trail' ? deed.spots.length : deed.kind === 'guard' ? deed.waves : 1;
}
