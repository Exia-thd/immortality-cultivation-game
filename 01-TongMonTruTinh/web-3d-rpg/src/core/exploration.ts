import { REALMS } from '../data/realms';
import { ZONE_IDS } from '../data/zones/far';
import type { OpenWorldRegionId } from './openWorldGenerator';

/** What the player has opened up: flight, maps and towers. Saved with the quest progress. */
export interface ExploreState {
  /** Zones where the player may fly for good. */
  flightZones: OpenWorldRegionId[];
  /** Zones known in full from before the map had to be opened. */
  mapZones: OpenWorldRegionId[];
  vistas: string[];
  /** Begun before the arrow became optional: it stays on until the player turns it off. */
  veteran: boolean;
}

export const createExplore = (): ExploreState => ({ flightZones: [], mapZones: [], vistas: [], veteran: false });

const isZone = (id: unknown): id is OpenWorldRegionId => (ZONE_IDS as readonly unknown[]).includes(id);

/** Zones an old save has been to: every waypoint carries the name of its zone. */
export function zonesOfWaypoints(waypoints: readonly string[]): OpenWorldRegionId[] {
  return ZONE_IDS.filter((z) => waypoints.some((w) => w === `wp-${z}` || w.startsWith(`wp-${z}-`) || w.startsWith(`wp-v-${z}-`)));
}

/** A save from before: nothing the player could do there is taken away. */
export function exploreOfOldSave(waypoints: readonly string[], currentZone?: string): ExploreState {
  const been = zonesOfWaypoints(waypoints);
  if (isZone(currentZone) && !been.includes(currentZone)) been.push(currentZone);
  return { flightZones: [...been], mapZones: [...been], vistas: [], veteran: true };
}

export function sanitizeExplore(raw: unknown): ExploreState | null {
  if (typeof raw !== 'object' || !raw) return null;
  const r = raw as Record<string, unknown>;
  const zones = (v: unknown): OpenWorldRegionId[] => (Array.isArray(v) ? [...new Set(v.filter(isZone))] : []);
  return {
    flightZones: zones(r.flightZones),
    mapZones: zones(r.mapZones),
    vistas: Array.isArray(r.vistas) ? [...new Set(r.vistas.filter((v): v is string => typeof v === 'string' && /^vista-[\w-]{1,50}$/.test(v)))].slice(0, 1000) : [],
    veteran: r.veteran === true,
  };
}

/** Realm index at which a zone lets anyone fly. The lowest realm never does: there the tower is the way. */
export function flightRealm(recommended: string): number | null {
  const first = recommended.split('→')[0].trim();
  // Void Refining is a step of the story between Spirit Severing and Unity.
  const index = first === 'Luyện Hư' ? 5 : REALMS.findIndex((r) => r.name === first);
  return index > 0 ? index : null;
}

export function mayFly(state: ExploreState, zoneId: OpenWorldRegionId, recommended: string, realmIndex: number): boolean {
  const need = flightRealm(recommended);
  return state.flightZones.includes(zoneId) || (need !== null && realmIndex >= need);
}

/** Whether the arrow to the objective shows. */
export function showsArrow(setting: 'auto' | 'on' | 'off', at: { openWorld: boolean; beginner: boolean; veteran: boolean; led: boolean }): boolean {
  // Someone the player asked to be led to is always pointed at.
  if (at.led || setting !== 'auto') return at.led || setting === 'on';
  return !at.openWorld || at.beginner || at.veteran;
}

/** Opens a tower; true when it was closed. */
export function openVista(state: ExploreState, zoneId: OpenWorldRegionId, tower: { id: string; central: boolean }): boolean {
  if (state.vistas.includes(tower.id)) return false;
  state.vistas.push(tower.id);
  if (tower.central && !state.flightZones.includes(zoneId)) state.flightZones.push(zoneId);
  return true;
}
