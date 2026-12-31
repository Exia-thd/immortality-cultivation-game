import type { LandmarkPrefabId, LandmarkSpec } from '../data/zones/types';
import { perFarZone } from '../data/zones/far';
import type { L10n } from './quest/questTypes';
import type { OpenWorldRegionId } from './openWorldGenerator';
import { getZoneVillages, hash2, WILD_FULL, wildRoadDistance } from './wilds';

export type WildSiteKind = 'camp' | 'gold_camp' | 'miniboss' | 'rare_herb' | 'hidden_chest' | 'trial_lamps' | 'trial_rings' | 'landmark';

export interface WildSite {
  id: string;
  kind: WildSiteKind;
  x: number;
  z: number;
  /** 0..1, stable per site; drives small variations. */
  roll: number;
}

const CELL = 215;
const VILLAGE_CLEARANCE = 135;
const NEAR_LANDMARKS = 12;
const FAR_LANDMARKS = 18;
/** Where the frontier used to end. Sites inside keep the names saved games know them by. */
const FRONTIER = 3000;
const FRONTIER_CELLS = Math.ceil(FRONTIER / CELL);

const SITE_TABLE: ReadonlyArray<readonly [until: number, kind: WildSiteKind]> = [
  [0.5, 'camp'],
  [0.58, 'gold_camp'],
  [0.62, 'miniboss'],
  [0.67, 'rare_herb'],
  [0.73, 'hidden_chest'],
  [0.755, 'trial_lamps'],
  [0.78, 'trial_rings'],
];

/** Dry, fairly level spot for something to stand on. */
export function isBuildable(height: (x: number, z: number) => number, x: number, z: number, reach = 7, maxDrop = 4.5): boolean {
  const h = height(x, z);
  if (h < 0.2) return false;
  for (const [dx, dz] of [[reach, 0], [-reach, 0], [0, reach], [0, -reach]] as const) {
    const near = height(x + dx, z + dz);
    if (near < -0.4 || Math.abs(near - h) > maxDrop) return false;
  }
  return true;
}

/** Everything worth walking to in the wilds. Same zone, same answer, every time. */
export function generateWildSites(zoneId: OpenWorldRegionId, radius: number, height: (x: number, z: number) => number): WildSite[] {
  const villages = getZoneVillages(zoneId);
  const seed = 9100 + zoneId.length * 131 + zoneId.charCodeAt(0) * 17;
  const sites: WildSite[] = [];
  const reach = Math.ceil(radius / CELL);
  const open: WildSite[] = [];
  for (let ix = -reach; ix <= reach; ix++) {
    for (let iz = -reach; iz <= reach; iz++) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const x = Math.round((ix + 0.15 + hash2(ix, iz, seed + attempt * 7) * 0.7) * CELL);
        const z = Math.round((iz + 0.15 + hash2(ix, iz, seed + attempt * 7 + 1) * 0.7) * CELL);
        const dist = Math.hypot(x, z);
        if (dist < WILD_FULL || dist > radius - 70 || Math.abs(dist - FRONTIER) < 70) continue;
        if (villages.some((v) => Math.hypot(v.x - x, v.z - z) < VILLAGE_CLEARANCE)) continue;
        if (wildRoadDistance(zoneId, x, z) < 24 || !isBuildable(height, x, z)) continue;
        const roll = hash2(ix, iz, seed + 40);
        const kind = SITE_TABLE.find(([until]) => roll < until)?.[1];
        const site: WildSite = { id: `w${ix + FRONTIER_CELLS}x${iz + FRONTIER_CELLS}`, kind: kind ?? 'landmark', x, z, roll: hash2(ix, iz, seed + 41) };
        (kind ? sites : open).push(site);
        break;
      }
    }
  }
  // Spread the great landmarks out: take the unused spots that lie farthest from each other.
  const picked: WildSite[] = [];
  while (picked.length < NEAR_LANDMARKS + FAR_LANDMARKS && open.length > 0) {
    let best = -1;
    let bestScore = -1;
    const far = picked.length >= NEAR_LANDMARKS;
    open.forEach((s, i) => {
      if (Math.hypot(s.x, s.z) > FRONTIER !== far) return;
      const near = Math.min(1600, ...picked.map((p) => Math.hypot(p.x - s.x, p.z - s.z)));
      if (near + s.roll > bestScore) {
        bestScore = near + s.roll;
        best = i;
      }
    });
    if (best < 0) break;
    picked.push(...open.splice(best, 1));
  }
  // What is left still gets a small camp often enough that no stretch of land is empty.
  for (const s of open) if (s.roll < 0.45) sites.push({ ...s, kind: 'camp' });
  return [...sites, ...picked];
}

const ZONE_PREFABS: Record<OpenWorldRegionId, readonly LandmarkPrefabId[]> = {
  sanctuary: ['sword_pagoda', 'elder_pine', 'giant_sword'],
  bamboo_forest: ['jade_pagoda', 'bamboo_gate', 'sunken_bell'],
  peach_valley: ['moon_pavilion', 'great_sakura', 'fox_shrine'],
  snow_peaks: ['ice_spire', 'frost_pagoda', 'frozen_dragon'],
  volcanic_basin: ['magma_forge', 'obsidian_spire', 'broken_gate'],
  thunder_ruins: ['thunder_pillar', 'storm_pagoda', 'fallen_sword'],
  ...perFarZone((z) => z.prefabs),
};

const PREFAB_NOUN: Record<LandmarkPrefabId, L10n> = {
  sword_pagoda: { vi: 'Kiếm Tháp', en: 'Sword Pagoda' },
  elder_pine: { vi: 'Cổ Tùng', en: 'Elder Pine' },
  giant_sword: { vi: 'Cự Kiếm', en: 'Great Sword' },
  jade_pagoda: { vi: 'Ngọc Tháp', en: 'Jade Pagoda' },
  bamboo_gate: { vi: 'Trúc Môn', en: 'Bamboo Gate' },
  sunken_bell: { vi: 'Chuông Chìm', en: 'Sunken Bell' },
  moon_pavilion: { vi: 'Nguyệt Đình', en: 'Moon Pavilion' },
  great_sakura: { vi: 'Đại Anh Đào', en: 'Great Cherry' },
  fox_shrine: { vi: 'Miếu Hồ Ly', en: 'Fox Shrine' },
  ice_spire: { vi: 'Băng Trụ', en: 'Ice Spire' },
  frost_pagoda: { vi: 'Hàn Tháp', en: 'Frost Pagoda' },
  frozen_dragon: { vi: 'Băng Long', en: 'Frozen Dragon' },
  magma_forge: { vi: 'Lò Nham', en: 'Magma Forge' },
  obsidian_spire: { vi: 'Hắc Diệu Trụ', en: 'Obsidian Spire' },
  broken_gate: { vi: 'Tàn Môn', en: 'Broken Gate' },
  thunder_pillar: { vi: 'Lôi Trụ Cổ', en: 'Thunder Pillar' },
  storm_pagoda: { vi: 'Bão Tháp', en: 'Storm Pagoda' },
  fallen_sword: { vi: 'Kiếm Gãy', en: 'Fallen Sword' },
  giant_lotus: { vi: 'Cự Liên', en: 'Great Lotus' },
  great_maple: { vi: 'Đại Phong', en: 'Great Maple' },
  autumn_pagoda: { vi: 'Thu Tháp', en: 'Autumn Pagoda' },
  giant_mushroom: { vi: 'Cự Khuẩn', en: 'Great Mushroom' },
  jungle_temple: { vi: 'Cổ Miếu Rêu', en: 'Mossy Temple' },
  sand_ziggurat: { vi: 'Sa Đài', en: 'Sand Ziggurat' },
  stone_colossus: { vi: 'Thạch Nhân', en: 'Stone Colossus' },
  ship_wreck: { vi: 'Tàn Thuyền', en: 'Wrecked Ship' },
  sea_pagoda: { vi: 'Hải Tháp', en: 'Sea Pagoda' },
  beacon_tower: { vi: 'Hải Đăng', en: 'Beacon' },
  coral_tower: { vi: 'San Hô Trụ', en: 'Coral Tower' },
  giant_shell: { vi: 'Cự Bối', en: 'Great Shell' },
  blood_moon: { vi: 'Huyết Nguyệt Đàn', en: 'Blood Moon Altar' },
  bone_gate: { vi: 'Cốt Môn', en: 'Bone Gate' },
  soul_lantern: { vi: 'Hồn Đăng', en: 'Soul Lantern' },
  nether_pagoda: { vi: 'Minh Tháp', en: 'Nether Pagoda' },
  crystal_crown: { vi: 'Tinh Quan', en: 'Crystal Crown' },
  prism_gate: { vi: 'Lăng Kính Môn', en: 'Prism Gate' },
  golden_stairway: { vi: 'Kim Thê', en: 'Golden Stairway' },
  cloud_stairs: { vi: 'Vân Thê', en: 'Cloud Stairway' },
  star_orrery: { vi: 'Thiên Nghi', en: 'Star Orrery' },
  fallen_star: { vi: 'Vẫn Tinh', en: 'Fallen Star' },
  heaven_gate: { vi: 'Thiên Môn', en: 'Heaven Gate' },
  heaven_pagoda: { vi: 'Thiên Tháp', en: 'Heaven Pagoda' },
};

const EPITHETS: readonly L10n[] = [
  { vi: 'Lạc Nhật', en: 'of the Setting Sun' },
  { vi: 'Cô Vân', en: 'of the Lone Cloud' },
  { vi: 'Vọng Quy', en: 'of the Awaited Return' },
  { vi: 'Thất Tinh', en: 'of Seven Stars' },
  { vi: 'Vong Ngôn', en: 'of Forgotten Words' },
  { vi: 'Đoạn Trần', en: 'of Severed Dust' },
  { vi: 'Tịch Dương', en: 'of the Last Light' },
  { vi: 'Hồi Âm', en: 'of the Echo' },
  { vi: 'Thiên Nhai', en: 'of the World’s Edge' },
  { vi: 'Bất Hối', en: 'of No Regret' },
  { vi: 'Ngàn Dặm', en: 'of a Thousand Miles' },
  { vi: 'Vô Danh', en: 'Without a Name' },
];

export function wildLandmark(zoneId: OpenWorldRegionId, site: WildSite, index: number): LandmarkSpec {
  const prefab = ZONE_PREFABS[zoneId][index % 3];
  // Shifted by one each round, so thirty landmarks of a zone get thirty different names.
  const epithet = EPITHETS[(index + Math.floor(index / EPITHETS.length)) % EPITHETS.length];
  return {
    id: `lm-${zoneId}-${site.id}`,
    name: { vi: `${PREFAB_NOUN[prefab].vi} ${epithet.vi}`, en: `${PREFAB_NOUN[prefab].en} ${epithet.en}` },
    prefab,
    x: site.x,
    z: site.z,
    rotY: site.roll * Math.PI * 2,
  };
}
