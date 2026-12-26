import { findDrySpot, type OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { L10n, QuestObjective, QuestReward } from '../../core/quest/questTypes';
import type { RealmIndex } from '../../core/types';
import { getZoneVillages } from '../../core/wilds';
import { ZONE_LAYOUTS } from '../zones';
import { villagerId } from './village/villagers';

/** The building blocks of the main story's chapters. */

export const t = (vi: string, en: string): L10n => ({ vi, en });
type Line = readonly [vi: string, en: string];
export type Step = (questId: string, index: number) => QuestObjective;
type Place = string | { village: number } | { x: number; z: number };

/** Worked out on first use: finding dry ground needs the finished terrain. */
function lazyMarker(zoneId: OpenWorldRegionId, place: Place, reach: number): () => { zoneId: OpenWorldRegionId; x: number; z: number } {
  let found: { zoneId: OpenWorldRegionId; x: number; z: number } | null = null;
  return () => {
    if (found) return found;
    let at = { x: 0, z: 0 };
    if (typeof place === 'string') {
      const lm = ZONE_LAYOUTS[zoneId].landmarks.find((l) => l.id === place);
      if (!lm) throw new Error(`Main story: unknown landmark ${place}`);
      const d = Math.hypot(lm.x, lm.z) || 1;
      at = { x: lm.x - (lm.x / d) * reach, z: lm.z - (lm.z / d) * reach };
    } else if ('village' in place) {
      const v = getZoneVillages(zoneId)[place.village];
      const d = Math.hypot(v.x, v.z);
      at = { x: v.x - (v.x / d) * 150, z: v.z - (v.z / d) * 150 };
    } else at = place;
    found = { zoneId, ...findDrySpot(zoneId, at.x, at.z) };
    return found;
  };
}

function withMarker(o: Omit<QuestObjective, 'marker'>, marker: () => QuestObjective['marker']): QuestObjective {
  return Object.defineProperty({ ...o } as QuestObjective, 'marker', { get: marker, enumerable: true });
}

export const talk = (npcId: string, text: Line, ...speech: Line[]): Step => (_, i) => ({
  id: `s${i}`,
  text: t(...text),
  spec: { kind: 'talk', npcId },
  speech: speech.map((l) => t(...l)),
});
export const look = (zoneId: OpenWorldRegionId, place: Place, text: Line, prop: 'clue' | 'incense' = 'clue'): Step => (questId, i) =>
  withMarker({ id: `s${i}`, text: t(...text), spec: { kind: 'interact', targetId: `clue:${questId}:${i}`, prop } }, lazyMarker(zoneId, place, 26));
export const duel = (zoneId: OpenWorldRegionId, place: Place, foe: Line, text: Line): Step => (questId, i) =>
  withMarker({ id: `s${i}`, text: t(...text), spec: { kind: 'kill', count: 1, tag: `nemesis:${questId}:${i}`, foe: t(...foe) } }, lazyMarker(zoneId, place, 46));
export const hunt = (zoneId: OpenWorldRegionId, count: number, text: Line): Step => (_, i) => {
  const camp = ZONE_LAYOUTS[zoneId].camps[0];
  return { id: `s${i}`, text: t(...text), spec: { kind: 'kill', count, zoneId }, marker: { zoneId, x: camp.x, z: camp.z } };
};
export const boss = (zoneId: OpenWorldRegionId, text: Line): Step => (_, i) => {
  const at = ZONE_LAYOUTS[zoneId].bossPos!;
  return { id: `s${i}`, text: t(...text), spec: { kind: 'kill', count: 1, zoneId, tag: 'world_boss' }, marker: { zoneId, x: at.x, z: at.z } };
};
export const dungeon = (text: Line): Step => (_, i) => ({
  id: `s${i}`,
  text: t(...text),
  spec: { kind: 'kill', count: 1, tag: 'dungeon_boss' },
  marker: { zoneId: 'sanctuary', x: 0, z: -20 },
});
export const realm = (minRealm: RealmIndex, text: Line): Step => (_, i) => ({ id: `s${i}`, text: t(...text), spec: { kind: 'realm', minRealm } });
/** Asks for the zone's own trick; the marker shows the nearest place to try it when `zoneId` is given. */
export const practise = (key: string, count: number, text: Line, zoneId?: OpenWorldRegionId): Step => (_, i) => {
  const at = zoneId && ZONE_LAYOUTS[zoneId].pois.find((p) => p.kind === 'mechanic');
  return { id: `s${i}`, text: t(...text), spec: { kind: 'signal', key, count }, ...(at ? { marker: { zoneId, x: at.x, z: at.z } } : {}) };
};

export interface Chapter {
  title: Line;
  summary: Line;
  steps: Step[];
  bonus?: Partial<QuestReward>;
}

export const ELDER = 'elder_thanh_van';
export const head = (zone: number, village: number): string => villagerId(zone, village, 0);
