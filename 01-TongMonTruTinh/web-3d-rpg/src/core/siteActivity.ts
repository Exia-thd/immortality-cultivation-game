import type { OpenWorldRegionId } from './openWorldGenerator';
import type { WildSite } from './wildSites';
import { hash2 } from './wilds';

/** How a camp plays: sentries, an ambush round a bait, guards of a treasure, a brood with its queen, two sides at war. */
export type CampStyle = 'patrol' | 'ambush' | 'hoard' | 'nest' | 'feud';
/** `dormant` camps are only cold ashes until a quest sends the player there; `trial` ones became a trial. */
export type SiteActivity = CampStyle | 'dormant' | 'trial' | 'other';

export const PLAIN_CAMP_SHARE = 0.34;
/** One sleeping camp in so many holds a trial instead. */
const TRIAL_EVERY = 9;
const PLAIN_STYLES: readonly CampStyle[] = ['patrol', 'ambush', 'feud', 'nest', 'hoard'];

const zoneSeed = (zoneId: string): number => 700 + [...zoneId].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
const siteHash = (seed: number, s: WildSite, salt: number): number => hash2(s.x, s.z, seed + salt);

/** What goes on at every wild site of a zone. The sites themselves, and their names, never change. */
export function planActivities(zoneId: OpenWorldRegionId, sites: readonly WildSite[]): Map<string, SiteActivity> {
  const seed = zoneSeed(zoneId);
  const plan = new Map<string, SiteActivity>();
  const camps = sites.filter((s) => s.kind === 'camp').sort((a, b) => siteHash(seed, a, 1) - siteHash(seed, b, 1) || a.x - b.x);
  // Trials come out of the sleeping camps, so count them before sharing out the rest.
  const trials = Math.floor((camps.length * 0.7) / TRIAL_EVERY);
  const others = sites.length - camps.length + trials;
  const awake = Math.min(camps.length - trials, Math.floor((others * PLAIN_CAMP_SHARE) / (1 - PLAIN_CAMP_SHARE)));
  camps.forEach((s, i) => plan.set(s.id, i < awake ? PLAIN_STYLES[i % PLAIN_STYLES.length] : i < awake + trials ? 'trial' : 'dormant'));
  for (const s of sites) {
    if (s.kind === 'camp') continue;
    plan.set(s.id, s.kind === 'gold_camp' ? (siteHash(seed, s, 2) < 0.7 ? 'hoard' : 'nest') : 'other');
  }
  return plan;
}

/** Share of ordinary camps among everything that is awake. */
export function plainCampShare(sites: readonly WildSite[], plan: ReadonlyMap<string, SiteActivity>): number {
  const awake = sites.filter((s) => plan.get(s.id) !== 'dormant');
  const camps = awake.filter((s) => s.kind === 'camp' && plan.get(s.id) !== 'trial');
  return camps.length / Math.max(1, awake.length);
}
