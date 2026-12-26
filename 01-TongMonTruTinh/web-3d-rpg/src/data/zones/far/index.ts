import type { HomeZoneId, OpenWorldRegionId } from '../../../core/openWorldGenerator';
import { AZURE_ISLES } from './azure_isles';
import { BLOOD_SEA } from './blood_sea';
import { CLOUD_ISLES } from './cloud_isles';
import { CORAL_PALACE } from './coral_palace';
import { CRYSTAL_REALM } from './crystal_realm';
import { DESERT_SEA } from './desert_sea';
import { HEAVEN_COURT } from './heaven_court';
import { LOTUS_MARSH } from './lotus_marsh';
import { MAPLE_HILLS } from './maple_hills';
import { NETHER_LAND } from './nether_land';
import { POISON_JUNGLE } from './poison_jungle';
import { STARFALL_PLAIN } from './starfall_plain';
import type { FarZoneId, FarZoneSpec } from './types';

export type { FarZoneId, FarZoneSpec } from './types';

/** The first six zones, in the order saved games know them by. */
const HOME_ZONES: readonly HomeZoneId[] = ['sanctuary', 'bamboo_forest', 'peach_valley', 'snow_peaks', 'volcanic_basin', 'thunder_ruins'];
export const HOME_ZONE_COUNT = HOME_ZONES.length;

/** In the order the second book of the main story walks through them. Append only: ids of people and quests count on it. */
export const FAR_ZONES: readonly FarZoneSpec[] = [
  LOTUS_MARSH, MAPLE_HILLS, POISON_JUNGLE, DESERT_SEA, AZURE_ISLES, CORAL_PALACE,
  BLOOD_SEA, NETHER_LAND, CRYSTAL_REALM, CLOUD_ISLES, STARFALL_PLAIN, HEAVEN_COURT,
];

export const ZONE_IDS: readonly OpenWorldRegionId[] = [...HOME_ZONES, ...FAR_ZONES.map((z) => z.id)];

const byId = new Map<OpenWorldRegionId, FarZoneSpec>(FAR_ZONES.map((z) => [z.id, z]));

export function farZone(id: OpenWorldRegionId): FarZoneSpec | undefined {
  return byId.get(id);
}

export function isFarZone(id: OpenWorldRegionId): id is FarZoneId {
  return byId.has(id);
}

/** One value per far zone, to be spread into a table that covers every zone. */
export function perFarZone<T>(pick: (zone: FarZoneSpec, index: number) => T): Record<FarZoneId, T> {
  return Object.fromEntries(FAR_ZONES.map((z, i) => [z.id, pick(z, i)])) as Record<FarZoneId, T>;
}
