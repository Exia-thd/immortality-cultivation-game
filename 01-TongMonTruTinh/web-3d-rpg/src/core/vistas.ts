import { ZONE_LAYOUTS } from '../data/zones';
import { getZoneNpcs } from '../data/quests/npcs';
import { getOpenWorldRegion, getWildLandmarks, getZonePlateaus, getZoneRiverDistance, getZoneTerrainHeight, OPEN_ZONE_PLAYABLE_RADIUS, type OpenWorldRegionId } from './openWorldGenerator';
import type { L10n } from './quest/questTypes';
import { getZoneVillages, wildRoadDistance } from './wilds';
import { isBuildable } from './wildSites';

/** A tower to climb to: it opens the map of the land nearest to it. */
export interface VistaTower {
  id: string;
  name: L10n;
  x: number;
  z: number;
  /** The one by the middle camp, reached on foot; it also teaches the winds of the zone. */
  central: boolean;
}

/** Beside the road from the elder to the first camp of the tutorial. */
const CENTRAL_NEAR: Partial<Record<OpenWorldRegionId, { x: number; z: number }>> = { sanctuary: { x: 42, z: -48 } };
const WILD_TOWERS = 10;
const cache = new Map<OpenWorldRegionId, readonly VistaTower[]>();

type Point = { x: number; z: number };
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/** First level, dry and empty place around a point, going outwards. */
function freeSpot(zoneId: OpenWorldRegionId, from: Point, near: number, far: number, busy: readonly Point[], room: number): Point | null {
  const height = (x: number, z: number): number => getZoneTerrainHeight(zoneId, x, z);
  const liquid = getOpenWorldRegion(zoneId).liquidStyle !== 'none';
  const tries = [2.4, 4.5, 8];
  for (const drop of tries) {
    for (let r = near; r <= far; r += 4) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + 0.6;
        const p = { x: Math.round(from.x + Math.cos(a) * r), z: Math.round(from.z + Math.sin(a) * r) };
        if (Math.hypot(p.x, p.z) > OPEN_ZONE_PLAYABLE_RADIUS - 60) continue;
        if (liquid && Math.hypot(p.x, p.z) < 900 && getZoneRiverDistance(zoneId, p.x, p.z) < 26) continue;
        // Clear of the compass roads and the roads of the wilds.
        if ((Math.hypot(p.x, p.z) < 900 && (Math.abs(p.x) < 9 || Math.abs(p.z) < 9)) || wildRoadDistance(zoneId, p.x, p.z) < 12) continue;
        if (busy.some((b) => dist(b, p) < room) || !isBuildable(height, p.x, p.z, 4, drop)) continue;
        return p;
      }
    }
  }
  return null;
}

export function getVistaTowers(zoneId: OpenWorldRegionId): readonly VistaTower[] {
  const hit = cache.get(zoneId);
  if (hit) return hit;
  const layout = ZONE_LAYOUTS[zoneId];
  const zone = getOpenWorldRegion(zoneId);
  const altars = layout.altars.map((a) => ({ x: a.x, z: a.z }));
  const pairs = [...layout.shrines, ...layout.hazards].map(([x, z]) => ({ x, z }));
  const busy: Point[] = [...layout.camps, ...layout.landmarks, ...layout.pois, ...altars, ...pairs, ...getZoneNpcs(zoneId)];
  const towers: VistaTower[] = [];
  const beside = CENTRAL_NEAR[zoneId];
  const centre = (beside ? freeSpot(zoneId, beside, 0, 60, busy, 12) : null) ?? freeSpot(zoneId, { x: 0, z: 10 }, 34, 90, busy, 14) ?? { x: 34, z: 34 };
  towers.push({ id: `vista-${zoneId}-0`, name: { vi: 'Vọng Cảnh Đài Trung Tâm', en: 'Central Vista Tower' }, ...centre, central: true });
  getZonePlateaus(zoneId).forEach((p, i) => {
    // Nobody reads a map in the arena of a world boss.
    if (zone.bossPos && dist(p, zone.bossPos) < 40) return;
    const at = freeSpot(zoneId, p, 26, p.radius + 60, [...busy, { x: p.x + 18, z: p.z - 14 }, { x: p.x - 22, z: p.z - 14 }, { x: p.x - 18, z: p.z + 18 }], 13);
    const name = p.name.replace(/\s*\(.*\)$/, '');
    if (at) towers.push({ id: `vista-${zoneId}-p${i + 1}`, name: { vi: `Vọng Cảnh Đài ${name}`, en: `Vista Tower of ${name}` }, ...at, central: false });
  });
  // The wilds: by the great landmarks that lie farthest from each other.
  const heart = towers.length;
  const open = [...getWildLandmarks(zoneId)];
  const villages = getZoneVillages(zoneId);
  while (open.length > 0 && towers.length < heart + WILD_TOWERS) {
    const score = (p: Point): number => Math.min(...towers.map((t) => dist(t, p)));
    const lm = open.reduce((best, p) => (score(p) > score(best) ? p : best));
    open.splice(open.indexOf(lm), 1);
    const at = freeSpot(zoneId, lm, 24, 56, villages, 60);
    if (at) towers.push({ id: `vista-${zoneId}-${lm.id.replace(`lm-${zoneId}-`, '')}`, name: { vi: `Vọng Cảnh Đài ${lm.name.vi}`, en: `Vista Tower by ${lm.name.en}` }, ...at, central: false });
  }
  cache.set(zoneId, towers);
  return towers;
}

/** The tower whose opening shows this place on the map. */
export function towerOver(zoneId: OpenWorldRegionId, x: number, z: number): VistaTower {
  const at = { x, z };
  return getVistaTowers(zoneId).reduce((best, t) => (dist(t, at) < dist(best, at) ? t : best));
}
