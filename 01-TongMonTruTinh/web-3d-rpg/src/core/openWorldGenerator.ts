import { getMapScaling, mulberry32 } from './dungeonGenerator';
import {
  AltarBlueprint,
  ChestBlueprint,
  DestructibleBlueprint,
  DungeonBlueprint,
  EnemySpawnBlueprint,
  HazardBlueprint,
  ShrineBlueprint,
} from './worldTypes';
import { BiomeTheme } from '../data/dungeon/biomes';
import {
  BoxCollider2D,
  DifficultyId,
  EliteAffix,
  EnemyKind,
  HazardKind,
  HeroGender,
  HeroModelKey,
  MonsterModelKey,
} from './types';

export const OPEN_ZONE_HALF_SIZE = 1000; // Vast 2,000m x 2,000m Open Zone (~4x area, progressive 4x4 chunk streaming!)
export const OPEN_ZONE_PLAYABLE_RADIUS = 900;
export const WATER_LEVEL = -1.2;

export type OpenWorldRegionId =
  | 'sanctuary'
  | 'bamboo_forest'
  | 'peach_valley'
  | 'snow_peaks'
  | 'volcanic_basin'
  | 'thunder_ruins';

export type PortalCompassDir = 'N' | 'S' | 'E' | 'W';

export interface ElderPlacementSpec {
  id: string;
  name: string;
  title: string;
  gender: HeroGender;
  modelKey: HeroModelKey;
  greeting: string;
  x: number;
  z: number;
  rotY: number;
}

export interface ZonePortalBlueprint {
  id: string;
  fromZone: OpenWorldRegionId;
  toZone: OpenWorldRegionId;
  direction: PortalCompassDir;
  label: string;
  x: number;
  z: number;
  rotY: number;
  arrivalX: number;
  arrivalZ: number;
  colorHex: number;
}

export interface BridgeSpec {
  id: string;
  x: number;
  z: number;
  rotY: number;
  length: number;
  width: number;
}

export interface WaypointBlueprint {
  id: string;
  regionId: OpenWorldRegionId;
  name: string;
  x: number;
  z: number;
  unlockedByDefault: boolean;
}

export interface PlateauSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  monument: 'BellStructure' | 'MainAltar' | 'Dragon' | 'ArchBanner' | 'Shrine';
}

export interface FloatingIslandSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  radius: number;
}

export interface OpenWorldRegion {
  id: OpenWorldRegionId;
  name: string;
  subtitle: string;
  recommendedLevel: string;
  recommendedRealm: string;
  gridCol: 0 | 1 | 2;
  gridRow: 0 | 1;
  tierLevel: number;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  groundHex: number;
  accentHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  weatherColorHex: number;
  weatherMode: 'fall' | 'rise' | 'float';
  liquidStyle: 'water' | 'ice' | 'lava' | 'none';
  minimapColor: string;
  hazardKind: HazardKind;
  mobPool: readonly EnemyKind[];
  miniBossName: string;
  miniBossModel: MonsterModelKey;
  bossName?: string;
  bossModel?: MonsterModelKey;
  bossPos?: { x: number; z: number };
}

export interface OpenZoneBlueprint extends DungeonBlueprint {
  isOpenWorld: true;
  seed: number;
  zoneId: OpenWorldRegionId;
  zone: OpenWorldRegion;
  portals: ZonePortalBlueprint[];
  bridges: BridgeSpec[];
  plateaus: PlateauSpec[];
  floatingIslands: FloatingIslandSpec[];
  waypoints: WaypointBlueprint[];
  elders: ElderPlacementSpec[];
  dungeonPortalPos: { x: number; z: number } | null;
  campChests: Array<{ chestId: string; guardIds: string[] }>;
}

/**
 * 3x2 Planar Continent Topology (every compass edge is 100% symmetric E<->W, N<->S):
 * Row 0 (North): [Đào Hoa Tiên Cốc T3] <-> [Tuyết Lĩnh Băng Phong T4] <-> [Thái Cổ Lôi Đỉnh T6]
 *                     ^                            ^                             ^
 * Row 1 (South): [Thanh Vân Sơn Môn T1] <-> [Thúy Trúc Tiên Lâm T2]  <-> [Xích Diễm Hỏa Cốc T5]
 */
export const OPEN_WORLD_REGIONS: readonly OpenWorldRegion[] = [
  {
    id: 'sanctuary',
    name: 'Thanh Vân Sơn Môn',
    subtitle: 'Thánh Địa Trung Tâm · Cấp 1–3 · Song Trưởng Lão Nam & Nữ · Cổng 9,999 Bí Cảnh',
    recommendedLevel: 'Cấp 1–3',
    recommendedRealm: 'Luyện Khí',
    gridCol: 0,
    gridRow: 1,
    tierLevel: 1,
    skyHex: 0x62b4e6,
    fogHex: 0x9ad7f5,
    fogDensity: 0.00095,
    groundHex: 0x4c8549,
    accentHex: 0xb0a68b,
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0x365314,
    weatherColorHex: 0xfbcfe8,
    weatherMode: 'float',
    liquidStyle: 'water',
    minimapColor: '#2d6a4f',
    hazardKind: 'frost_mire',
    mobPool: ['goblin', 'archer'],
    miniBossName: 'Sơn Môn Hộ Pháp Thử Luyện',
    miniBossModel: 'Paladin',
  },
  {
    id: 'bamboo_forest',
    name: 'Thúy Trúc Tiên Lâm',
    subtitle: 'Trung Nam Trúc Hải · Cấp 2–5 · Kiếm Sư Kimono · Trúc Lâm Ma Tướng',
    recommendedLevel: 'Cấp 2–5',
    recommendedRealm: 'Luyện Khí → Trúc Cơ',
    gridCol: 1,
    gridRow: 1,
    tierLevel: 2,
    skyHex: 0x3b8c7c,
    fogHex: 0x65b8a6,
    fogDensity: 0.00115,
    groundHex: 0x2f6845,
    accentHex: 0x668265,
    hemiSkyHex: 0xa7f3d0,
    hemiGroundHex: 0x163826,
    weatherColorHex: 0x86efac,
    weatherMode: 'float',
    liquidStyle: 'water',
    minimapColor: '#1b5e43',
    hazardKind: 'frost_mire',
    mobPool: ['goblin', 'ninja', 'parasite'],
    miniBossName: 'Ảnh Trúc Thủ Lĩnh',
    miniBossModel: 'Ninja',
    bossName: 'Trúc Lâm Ma Tướng',
    bossModel: 'Brute',
    bossPos: { x: 340, z: -340 },
  },
  {
    id: 'peach_valley',
    name: 'Đào Hoa Tiên Cốc',
    subtitle: 'Tây Bắc Hoàng Hôn · Cấp 4–8 · Hồ Tiên Cổ Trang · Huyết Hầu Sơn Vương',
    recommendedLevel: 'Cấp 4–8',
    recommendedRealm: 'Trúc Cơ',
    gridCol: 0,
    gridRow: 0,
    tierLevel: 3,
    skyHex: 0xe39582,
    fogHex: 0xebb1a0,
    fogDensity: 0.00105,
    groundHex: 0x6a833d,
    accentHex: 0xc29f7d,
    hemiSkyHex: 0xfde68a,
    hemiGroundHex: 0x4f3528,
    weatherColorHex: 0xf9a8d4,
    weatherMode: 'fall',
    liquidStyle: 'water',
    minimapColor: '#8c4c42',
    hazardKind: 'flame_vent',
    mobPool: ['archer', 'paladin', 'mage'],
    miniBossName: 'Đào Nguyên Cổ Tướng',
    miniBossModel: 'Paladin',
    bossName: 'Huyết Hầu Sơn Vương',
    bossModel: 'Maw',
    bossPos: { x: -350, z: -360 },
  },
  {
    id: 'snow_peaks',
    name: 'Tuyết Lĩnh Băng Phong',
    subtitle: 'Trung Bắc Tuyết Sơn · Cấp 8–12 · Băng Tiên Sư · Tuyết Sơn Ma Hoàng',
    recommendedLevel: 'Cấp 8–12',
    recommendedRealm: 'Kim Đan',
    gridCol: 1,
    gridRow: 0,
    tierLevel: 4,
    skyHex: 0x99c4e6,
    fogHex: 0xc4e2f7,
    fogDensity: 0.0011,
    groundHex: 0xe2efff,
    accentHex: 0x94a3b8,
    hemiSkyHex: 0xf0f9ff,
    hemiGroundHex: 0x64748b,
    weatherColorHex: 0xffffff,
    weatherMode: 'fall',
    liquidStyle: 'ice',
    minimapColor: '#4c7ea3',
    hazardKind: 'frost_mire',
    mobPool: ['archer', 'paladin', 'warrior'],
    miniBossName: 'Băng Sương Chiến Tướng',
    miniBossModel: 'Warrok',
    bossName: 'Tuyết Sơn Ma Hoàng',
    bossModel: 'Brute',
    bossPos: { x: 0, z: -410 },
  },
  {
    id: 'volcanic_basin',
    name: 'Xích Diễm Hỏa Cốc',
    subtitle: 'Đông Nam Hỏa Ngục · Cấp 12–16 · Hỏa Tông Trưởng Lão · Xích Viêm Ma Đế',
    recommendedLevel: 'Cấp 12–16',
    recommendedRealm: 'Nguyên Anh',
    gridCol: 2,
    gridRow: 1,
    tierLevel: 5,
    skyHex: 0x7a2b1d,
    fogHex: 0xa34332,
    fogDensity: 0.0012,
    groundHex: 0x47261c,
    accentHex: 0x733a27,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x3b1207,
    weatherColorHex: 0xfb923c,
    weatherMode: 'rise',
    liquidStyle: 'lava',
    minimapColor: '#7c2d12',
    hazardKind: 'flame_vent',
    mobPool: ['mutant', 'warrior', 'rogue'],
    miniBossName: 'Dung Nham Cự Thú',
    miniBossModel: 'Mutant',
    bossName: 'Xích Viêm Ma Đế',
    bossModel: 'Demon',
    bossPos: { x: 360, z: 345 },
  },
  {
    id: 'thunder_ruins',
    name: 'Thái Cổ Lôi Đỉnh',
    subtitle: 'Đông Bắc Thánh Đỉnh · Cấp 16+ · Lôi Tiên Trưởng Lão · Khô Mộc Yêu Vương',
    recommendedLevel: 'Cấp 16+',
    recommendedRealm: 'Hóa Thần → Tiên Đế',
    gridCol: 2,
    gridRow: 0,
    tierLevel: 6,
    skyHex: 0x3f2a66,
    fogHex: 0x5c4291,
    fogDensity: 0.00115,
    groundHex: 0x3c3454,
    accentHex: 0x605480,
    hemiSkyHex: 0xd8b4fe,
    hemiGroundHex: 0x1e1036,
    weatherColorHex: 0xe9d5ff,
    weatherMode: 'float',
    liquidStyle: 'none',
    minimapColor: '#5b21b6',
    hazardKind: 'lightning_obelisk',
    mobPool: ['minion', 'ninja', 'mage'],
    miniBossName: 'Lôi Đình Ma Pháp Sư',
    miniBossModel: 'Wizard',
    bossName: 'Khô Mộc Yêu Vương',
    bossModel: 'Pumpkinhulk',
    bossPos: { x: 335, z: -350 },
  },
] as const;

export function getOpenWorldRegion(zoneId: OpenWorldRegionId): OpenWorldRegion {
  return OPEN_WORLD_REGIONS.find((r) => r.id === zoneId) ?? OPEN_WORLD_REGIONS[0];
}

export function isValidZoneId(id: string | undefined): id is OpenWorldRegionId {
  return OPEN_WORLD_REGIONS.some((r) => r.id === id);
}

const PORTAL_DIST = 820;
const ARRIVAL_DIST = 770;

function makePortal(
  fromZone: OpenWorldRegionId,
  toZone: OpenWorldRegionId,
  direction: PortalCompassDir,
  colorHex: number
): ZonePortalBlueprint {
  const dest = getOpenWorldRegion(toZone);
  const coords: Record<PortalCompassDir, { x: number; z: number; rotY: number; ax: number; az: number; dirName: string }> = {
    E: { x: PORTAL_DIST, z: 0, rotY: -Math.PI / 2, ax: -ARRIVAL_DIST, az: 0, dirName: 'Cổng Đông' },
    W: { x: -PORTAL_DIST, z: 0, rotY: Math.PI / 2, ax: ARRIVAL_DIST, az: 0, dirName: 'Cổng Tây' },
    N: { x: 0, z: -PORTAL_DIST, rotY: 0, ax: 0, az: ARRIVAL_DIST, dirName: 'Cổng Bắc' },
    S: { x: 0, z: PORTAL_DIST, rotY: Math.PI, ax: 0, az: -ARRIVAL_DIST, dirName: 'Cổng Nam' },
  };
  const c = coords[direction];
  return {
    id: `portal-${fromZone}-to-${toZone}`,
    fromZone,
    toZone,
    direction,
    label: `${c.dirName} → ${dest.name} (${dest.recommendedLevel})`,
    x: c.x,
    z: c.z,
    rotY: c.rotY,
    arrivalX: c.ax,
    arrivalZ: c.az,
    colorHex,
  };
}

/** 100% Compass-Symmetric 3x2 Continent Portal Graph with Natural Tier 1 -> Tier 6 Progression! */
export const ZONE_PORTALS: Record<OpenWorldRegionId, readonly ZonePortalBlueprint[]> = {
  sanctuary: [
    makePortal('sanctuary', 'bamboo_forest', 'E', 0x34d399),
    makePortal('sanctuary', 'peach_valley', 'N', 0xf472b6),
  ],
  bamboo_forest: [
    makePortal('bamboo_forest', 'sanctuary', 'W', 0x38bdf8),
    makePortal('bamboo_forest', 'snow_peaks', 'N', 0x7dd3fc),
    makePortal('bamboo_forest', 'volcanic_basin', 'E', 0xf97316),
  ],
  peach_valley: [
    makePortal('peach_valley', 'sanctuary', 'S', 0x38bdf8),
    makePortal('peach_valley', 'snow_peaks', 'E', 0x7dd3fc),
  ],
  snow_peaks: [
    makePortal('snow_peaks', 'peach_valley', 'W', 0xf472b6),
    makePortal('snow_peaks', 'bamboo_forest', 'S', 0x34d399),
    makePortal('snow_peaks', 'thunder_ruins', 'E', 0xc084fc),
  ],
  volcanic_basin: [
    makePortal('volcanic_basin', 'bamboo_forest', 'W', 0x34d399),
    makePortal('volcanic_basin', 'thunder_ruins', 'N', 0xc084fc),
  ],
  thunder_ruins: [
    makePortal('thunder_ruins', 'snow_peaks', 'W', 0x7dd3fc),
    makePortal('thunder_ruins', 'volcanic_basin', 'S', 0xf97316),
  ],
};

/** Unique Regional Mountain Plateaus & Landmarks for each of the 6 Open Zones (ZERO copy-paste!) */
export function getZonePlateaus(zoneId: OpenWorldRegionId): PlateauSpec[] {
  switch (zoneId) {
    case 'sanctuary':
      return [
        { id: 'sanctuary-p1', name: 'Đỉnh Vọng Vân (Đông Bắc)', x: 360, z: -345, radius: 64, height: 26, monument: 'BellStructure' },
        { id: 'sanctuary-p2', name: 'Kiếm Đài Thanh Phong (Tây Bắc)', x: -380, z: -315, radius: 62, height: 24, monument: 'Dragon' },
        { id: 'sanctuary-p3', name: 'Linh Dược Viên (Đông Nam)', x: 345, z: 375, radius: 58, height: 20, monument: 'MainAltar' },
        { id: 'sanctuary-p4', name: 'Tàng Kinh Cổ Các (Tây Nam)', x: -375, z: 345, radius: 58, height: 22, monument: 'ArchBanner' },
      ];
    case 'bamboo_forest':
      return [
        { id: 'bamboo-p1', name: 'Trúc Lâm Ma Điện (Đông Bắc)', x: 340, z: -340, radius: 68, height: 28, monument: 'MainAltar' },
        { id: 'bamboo-p2', name: 'Thanh Trúc Cổ Đình (Tây Bắc)', x: -370, z: -375, radius: 58, height: 24, monument: 'ArchBanner' },
        { id: 'bamboo-p3', name: 'U Tuyền Trúc Khê (Đông Nam)', x: 405, z: 325, radius: 56, height: 21, monument: 'Shrine' },
        { id: 'bamboo-p4', name: 'Kiếm Sư Tĩnh Thất (Tây Nam)', x: -345, z: 350, radius: 58, height: 23, monument: 'BellStructure' },
      ];
    case 'peach_valley':
      return [
        { id: 'peach-p1', name: 'Huyết Hầu Sơn Đỉnh (Tây Bắc)', x: -350, z: -360, radius: 68, height: 27, monument: 'MainAltar' },
        { id: 'peach-p2', name: 'Anh Đào Nguyệt Các (Đông Bắc)', x: 365, z: -335, radius: 60, height: 23, monument: 'ArchBanner' },
        { id: 'peach-p3', name: 'Hồ Tiên Hoa Viên (Đông Nam)', x: 345, z: 370, radius: 58, height: 20, monument: 'Shrine' },
        { id: 'peach-p4', name: 'Hoàng Hôn Cổ Tự (Tây Nam)', x: -385, z: 315, radius: 58, height: 24, monument: 'Dragon' },
      ];
    case 'snow_peaks':
      return [
        { id: 'snow-p1', name: 'Băng Hoàng Tuyết Điện (Chính Bắc)', x: 0, z: -410, radius: 70, height: 34, monument: 'MainAltar' },
        { id: 'snow-p2', name: 'Hàn Băng Tháp Chuông (Đông Bắc)', x: 385, z: -295, radius: 58, height: 30, monument: 'BellStructure' },
        { id: 'snow-p3', name: 'Băng Tinh Tuyết Lĩnh (Tây Nam)', x: -385, z: 335, radius: 58, height: 28, monument: 'Shrine' },
        { id: 'snow-p4', name: 'Sương Phong Cổ Đạo (Đông Nam)', x: 355, z: 355, radius: 56, height: 27, monument: 'ArchBanner' },
      ];
    case 'volcanic_basin':
      return [
        { id: 'volcano-p1', name: 'Xích Viêm Ma Đàn (Đông Nam)', x: 360, z: 345, radius: 70, height: 30, monument: 'Dragon' },
        { id: 'volcano-p2', name: 'Hỏa Long Luyện Đỉnh (Đông Bắc)', x: 380, z: -355, radius: 60, height: 27, monument: 'MainAltar' },
        { id: 'volcano-p3', name: 'Dung Nham Đoạn Nhai (Tây Bắc)', x: -370, z: -325, radius: 58, height: 26, monument: 'ArchBanner' },
        { id: 'volcano-p4', name: 'Hắc Diệu Phế Tích (Tây Nam)', x: -355, z: 370, radius: 56, height: 23, monument: 'Shrine' },
      ];
    case 'thunder_ruins':
      return [
        { id: 'thunder-p1', name: 'Cửu Thiên Lôi Đàn (Đông Bắc)', x: 335, z: -350, radius: 70, height: 34, monument: 'MainAltar' },
        { id: 'thunder-p2', name: 'Tử Tiêu Long Điện (Tây Bắc)', x: -380, z: -345, radius: 60, height: 31, monument: 'Dragon' },
        { id: 'thunder-p3', name: 'Thái Cổ Lôi Chung (Đông Nam)', x: 370, z: 355, radius: 58, height: 29, monument: 'BellStructure' },
        { id: 'thunder-p4', name: 'Lôi Trận Cổ Môn (Tây Nam)', x: -355, z: 360, radius: 56, height: 27, monument: 'ArchBanner' },
      ];
  }
}

/** Unique Walkable Floating Sky Islands (Tiên Đảo Lơ Lửng!) per 2,000m Zone */
export function getZoneFloatingIslands(zoneId: OpenWorldRegionId): FloatingIslandSpec[] {
  switch (zoneId) {
    case 'sanctuary':
      return [
        { id: 'sanctuary-sky-1', name: 'Tiên Đảo Bồng Lai', x: 165, z: -155, y: 34, radius: 22 },
        { id: 'sanctuary-sky-2', name: 'Tiên Đảo Vân Hải', x: -185, z: 150, y: 40, radius: 21 },
        { id: 'sanctuary-sky-3', name: 'Tiên Đảo Thanh Tiêu', x: -30, z: -430, y: 48, radius: 24 },
        { id: 'sanctuary-sky-4', name: 'Tiên Đảo Linh Hạc', x: 245, z: 440, y: 42, radius: 20 },
        { id: 'sanctuary-sky-5', name: 'Tiên Đảo Cửu Vân', x: 520, z: -140, y: 52, radius: 22 },
        { id: 'sanctuary-sky-6', name: 'Tiên Đảo Tịch Nguyệt', x: -510, z: -110, y: 46, radius: 21 },
      ];
    case 'bamboo_forest':
      return [
        { id: 'bamboo-sky-1', name: 'Trúc Ảnh Phù Đảo', x: 155, z: -170, y: 36, radius: 21 },
        { id: 'bamboo-sky-2', name: 'Thanh Phong Đảo', x: -210, z: -145, y: 42, radius: 22 },
        { id: 'bamboo-sky-3', name: 'Bích Ngọc Không Đảo', x: 240, z: 220, y: 38, radius: 20 },
        { id: 'bamboo-sky-4', name: 'Ẩn Sĩ Kiếm Đảo', x: -180, z: 430, y: 46, radius: 22 },
        { id: 'bamboo-sky-5', name: 'Trúc Hải Thiên Đảo', x: 520, z: 120, y: 50, radius: 22 },
        { id: 'bamboo-sky-6', name: 'Vân Trúc Đỉnh Đảo', x: -500, z: 150, y: 48, radius: 20 },
      ];
    case 'peach_valley':
      return [
        { id: 'peach-sky-1', name: 'Đào Hoa Không Các', x: 185, z: -140, y: 35, radius: 22 },
        { id: 'peach-sky-2', name: 'Hồng Nhan Tiên Đảo', x: -175, z: 180, y: 41, radius: 21 },
        { id: 'peach-sky-3', name: 'Nguyệt Hoa Đảo', x: -20, z: -435, y: 47, radius: 23 },
        { id: 'peach-sky-4', name: 'Hồ Điệp Vân Đảo', x: 230, z: 410, y: 39, radius: 20 },
        { id: 'peach-sky-5', name: 'Lạc Anh Phù Đảo', x: 515, z: -120, y: 51, radius: 22 },
        { id: 'peach-sky-6', name: 'Tiên Hồ Không Đảo', x: -505, z: -140, y: 46, radius: 20 },
      ];
    case 'snow_peaks':
      return [
        { id: 'snow-sky-1', name: 'Băng Tinh Phù Đảo', x: 180, z: -160, y: 44, radius: 22 },
        { id: 'snow-sky-2', name: 'Tuyết Liên Đảo', x: -195, z: -175, y: 48, radius: 22 },
        { id: 'snow-sky-3', name: 'Hàn Nguyệt Đảo', x: 210, z: 245, y: 42, radius: 21 },
        { id: 'snow-sky-4', name: 'Cực Quang Không Đảo', x: -225, z: 250, y: 50, radius: 21 },
        { id: 'snow-sky-5', name: 'Huyền Băng Thiên Đảo', x: 525, z: 80, y: 54, radius: 22 },
        { id: 'snow-sky-6', name: 'Tuyết Vực Cổ Đảo', x: -520, z: -90, y: 52, radius: 21 },
      ];
    case 'volcanic_basin':
      return [
        { id: 'volcano-sky-1', name: 'Xích Diễm Phù Thạch', x: 170, z: -170, y: 38, radius: 21 },
        { id: 'volcano-sky-2', name: 'Hỏa Phượng Không Đảo', x: -200, z: 160, y: 44, radius: 22 },
        { id: 'volcano-sky-3', name: 'Viêm Long Đỉnh Đảo', x: -25, z: -425, y: 49, radius: 23 },
        { id: 'volcano-sky-4', name: 'Luyện Đan Phù Đảo', x: 225, z: 440, y: 42, radius: 20 },
        { id: 'volcano-sky-5', name: 'Hỏa Ngục Phù Đảo', x: 520, z: -115, y: 52, radius: 22 },
        { id: 'volcano-sky-6', name: 'Xích Long Không Đảo', x: -510, z: 135, y: 48, radius: 20 },
      ];
    case 'thunder_ruins':
      return [
        { id: 'thunder-sky-1', name: 'Cửu Lôi Phù Đảo', x: 185, z: -155, y: 46, radius: 22 },
        { id: 'thunder-sky-2', name: 'Tử Điện Không Đảo', x: -200, z: -155, y: 50, radius: 22 },
        { id: 'thunder-sky-3', name: 'Thiên Kiếp Đảo', x: 215, z: 235, y: 44, radius: 21 },
        { id: 'thunder-sky-4', name: 'Thái Cổ Tinh Đảo', x: -215, z: 245, y: 52, radius: 23 },
        { id: 'thunder-sky-5', name: 'Lôi Đế Không Đảo', x: 525, z: 110, y: 56, radius: 22 },
        { id: 'thunder-sky-6', name: 'Tử Lôi Thiên Đảo', x: -515, z: -120, y: 54, radius: 21 },
      ];
  }
}

/** Male & Female Regional Elders (Thanh Vân Sơn Môn hosts BOTH a Female & Male Elder!) */
export function getZoneElders(zoneId: OpenWorldRegionId): ElderPlacementSpec[] {
  switch (zoneId) {
    case 'sanctuary':
      return [
        {
          id: 'elder-sanctuary-female',
          name: 'Bạch Liên Tiên Sư (Trưởng Lão Nữ)',
          title: 'Tiên Sư Bạch Y · Đột Phá & Đan Dược',
          gender: 'female',
          modelKey: 'VrmElderFemale',
          greeting: 'Chào mừng đệ tử về Thanh Vân Sơn Môn! Ta chuyên hộ pháp Đột Phá Cảnh Giới & luyện Trúc Cơ Đan.',
          x: -9.5,
          z: -5.5,
          rotY: 0.35,
        },
        {
          id: 'elder-sanctuary-male',
          name: 'Thanh Vân Chưởng Môn (Trưởng Lão Nam)',
          title: 'Chưởng Môn Cổ Phục · La Bàn & Đội Hình',
          gender: 'male',
          modelKey: 'VrmChina',
          greeting: 'Đệ tử hãy đi cổng Đông sang Thúy Trúc Lâm (Cấp 2–5) hoặc cổng Bắc sang Đào Hoa Cốc (Cấp 4–8) để rèn luyện trước!',
          x: 9.5,
          z: -5.5,
          rotY: -0.35,
        },
      ];
    case 'bamboo_forest':
      return [
        {
          id: 'elder-bamboo-male',
          name: 'Tùng Phong Kiếm Sư (Trưởng Lão Nam · Kimono)',
          title: 'Trưởng Lão Kimono Trúc Lâm',
          gender: 'male',
          modelKey: 'VrmXianYi',
          greeting: 'Rừng trúc này ẩn chứa Trúc Lâm Ma Tướng ở đỉnh Đông Bắc. Hãy rèn Bạt Đao thuật cho thuần thục!',
          x: 12,
          z: 18,
          rotY: -0.4,
        },
      ];
    case 'peach_valley':
      return [
        {
          id: 'elder-peach-female',
          name: 'Hồ Nguyệt Tiên Tử (Trưởng Lão Nữ · Hồ Tiên)',
          title: 'Hồ Tiên Cổ Trang Đào Hoa Cốc',
          gender: 'female',
          modelKey: 'VrmFoxFairy',
          greeting: 'Đào Hoa Tiên Cốc đẹp như mộng nhưng Huyết Hầu Sơn Vương đang chiếm cứ đỉnh Tây Bắc!',
          x: -12,
          z: 18,
          rotY: 0.4,
        },
      ];
    case 'snow_peaks':
      return [
        {
          id: 'elder-snow-female',
          name: 'Hàn Tuyết Tiên Sư (Trưởng Lão Nữ)',
          title: 'Trưởng Lão Tuyết Lĩnh Băng Phong',
          gender: 'female',
          modelKey: 'VrmElderFemale',
          greeting: 'Tuyết Sơn Ma Hoàng ngự tại Băng Hoàng Tuyết Điện phương Bắc — hãy mang nhân vật hệ Hỏa để kích Tan Chảy!',
          x: 12,
          z: 16,
          rotY: -0.35,
        },
      ];
    case 'volcanic_basin':
      return [
        {
          id: 'elder-volcano-male',
          name: 'Viêm Long Tông Sư (Trưởng Lão Nam · Cổ Phục)',
          title: 'Trưởng Lão Xích Diễm Hỏa Cốc',
          gender: 'male',
          modelKey: 'VrmChina',
          greeting: 'Xích Viêm Ma Đế ẩn mình tại đỉnh Đông Nam! Dùng hệ Thủy kích Bốc Hơi ×2.0 sẽ dễ dàng hạ gục hắn!',
          x: -12,
          z: 16,
          rotY: 0.35,
        },
      ];
    case 'thunder_ruins':
      return [
        {
          id: 'elder-thunder-female',
          name: 'Tử Tiêu Tiên Sư (Trưởng Lão Nữ)',
          title: 'Trưởng Lão Thái Cổ Lôi Đỉnh',
          gender: 'female',
          modelKey: 'VrmElderFemale',
          greeting: 'Ngươi đã đặt chân tới Thánh Đỉnh cuối cùng! Khô Mộc Yêu Vương đang chờ ở Cửu Thiên Lôi Đàn Đông Bắc!',
          x: 12,
          z: 16,
          rotY: -0.35,
        },
      ];
  }
}

/** Unique River / Gorge geometry per zone (distinct shapes, zero copy-paste!) */
export function getZoneRiverDistance(zoneId: OpenWorldRegionId, x: number, z: number): number {
  if (zoneId === 'thunder_ruins') return 999;
  if (Math.hypot(x, z) > 405) return 999;

  switch (zoneId) {
    case 'sanctuary': {
      // Gentle jade stream flowing West-East on the North & South flanks, crossing the East/North roads cleanly
      const eastStreamX = 118 + Math.sin(z * 0.011) * 18;
      return Math.abs(x - eastStreamX);
    }
    case 'bamboo_forest': {
      // Twin emerald bamboo rivers framing the central sanctuary valley
      const eastX = 128 + Math.sin(z * 0.012) * 20;
      const westX = -128 + Math.cos(z * 0.012) * 20;
      return Math.min(Math.abs(x - eastX), Math.abs(x - westX));
    }
    case 'peach_valley': {
      // Winding peach-blossom brook running horizontally across the southern valley (crossed by the South road!)
      const brookZ = 118 + Math.sin(x * 0.012) * 18;
      const eastX = 135 + Math.cos(z * 0.011) * 16;
      return Math.min(Math.abs(z - brookZ), Math.abs(x - eastX));
    }
    case 'snow_peaks': {
      // Frozen glacial river cutting North-South to the East and West
      const eastX = 122 + Math.sin(z * 0.01) * 18;
      const westX = -122 - Math.sin(z * 0.01) * 18;
      return Math.min(Math.abs(x - eastX), Math.abs(x - westX));
    }
    case 'volcanic_basin': {
      // Glowing magma trench running North-South on the West & East-West on the North
      const westX = -124 + Math.sin(z * 0.011) * 16;
      const northZ = -124 + Math.cos(x * 0.011) * 16;
      return Math.min(Math.abs(x - westX), Math.abs(z - northZ));
    }
  }
}

/** Bridges placed ONLY at true compass-road <-> river intersections (NO orphan bridges!) */
export function getZoneBridges(zoneId: OpenWorldRegionId): BridgeSpec[] {
  switch (zoneId) {
    case 'sanctuary':
      return [{ id: 'br-sanctuary-e', x: 118, z: 0, rotY: 0, length: 30, width: 8.0 }];
    case 'bamboo_forest':
      return [
        { id: 'br-bamboo-e', x: 128, z: 0, rotY: 0, length: 30, width: 8.0 },
        { id: 'br-bamboo-w', x: -108, z: 0, rotY: 0, length: 30, width: 8.0 },
      ];
    case 'peach_valley':
      return [
        { id: 'br-peach-s', x: 0, z: 118, rotY: Math.PI / 2, length: 30, width: 8.0 },
        { id: 'br-peach-e', x: 151, z: 0, rotY: 0, length: 30, width: 8.0 },
      ];
    case 'snow_peaks':
      return [
        { id: 'br-snow-e', x: 122, z: 0, rotY: 0, length: 30, width: 8.0 },
        { id: 'br-snow-w', x: -122, z: 0, rotY: 0, length: 30, width: 8.0 },
      ];
    case 'volcanic_basin':
      return [
        { id: 'br-volcano-w', x: -124, z: 0, rotY: 0, length: 30, width: 8.0 },
        { id: 'br-volcano-n', x: 0, z: -108, rotY: Math.PI / 2, length: 30, width: 8.0 },
      ];
    case 'thunder_ruins':
      return [];
  }
}

function getBridgeFactor(bridges: readonly BridgeSpec[], x: number, z: number): number {
  let maxF = 0;
  for (const b of bridges) {
    const dx = x - b.x;
    const dz = z - b.z;
    const cos = Math.cos(-b.rotY);
    const sin = Math.sin(-b.rotY);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    const halfLen = b.length * 0.56;
    const halfWid = b.width * 0.72;
    if (Math.abs(lx) < halfLen && Math.abs(lz) < halfWid) {
      const fx = 1 - Math.max(0, (Math.abs(lx) - halfLen * 0.65) / (halfLen * 0.35));
      const fz = 1 - Math.max(0, (Math.abs(lz) - halfWid * 0.6) / (halfWid * 0.4));
      maxF = Math.max(maxF, fx * fz);
    }
  }
  return maxF;
}

/** Ridged multifractal peak helper for dramatic Wuxia mountain spines */
function ridgedMountain(x: number, z: number, freq: number): number {
  const n1 = 1 - Math.abs(Math.sin(x * freq + Math.cos(z * freq * 0.85)));
  const n2 = 1 - Math.abs(Math.cos(z * freq * 1.15 - Math.sin(x * freq * 0.75)));
  return n1 * n1 * 0.6 + n2 * n2 * 0.4;
}

/**
 * Rich, scenic 3D terrain elevation for each 1,040m x 1,040m Open Zone!
 * Distinct heightfield profiles, clean Safe Camp Plaza, smoothly graded Compass Roads,
 * 4 unique Elevated Temple/Boss Plateaus, winding Rivers with level Bridges & outer mountain rim.
 */
export function getZoneTerrainHeight(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const distCenter = Math.hypot(x, z);
  const ridgeBig = ridgedMountain(x, z, 0.0085);
  const ridgeMed = ridgedMountain(x + 120, z - 85, 0.017);

  let h = 0;
  switch (zoneId) {
    case 'sanctuary':
      h = Math.sin(x * 0.01) * Math.cos(z * 0.0095) * 5.5 + ridgeBig * 18.0 + ridgeMed * 4.5 - 4.5;
      break;
    case 'bamboo_forest':
      h = Math.sin(x * 0.011 + 0.8) * Math.cos(z * 0.01) * 7.2 + ridgeBig * 24.0 + ridgeMed * 5.8 - 5.2;
      break;
    case 'peach_valley':
      h = Math.sin(x * 0.009 - 0.5) * Math.sin(z * 0.009) * 6.8 + ridgeBig * 20.0 + ridgeMed * 4.8 - 4.6;
      break;
    case 'snow_peaks':
      h = 3.5 + ridgeBig * 36.0 + ridgeMed * 9.0 + Math.sin(x * 0.011) * Math.cos(z * 0.011) * 6.0;
      break;
    case 'volcanic_basin': {
      const caldera = Math.sin(Math.min(1, distCenter / 380) * Math.PI) * 15.0;
      h = caldera + ridgeBig * 22.0 + ridgeMed * 5.8 - 6.8;
      break;
    }
    case 'thunder_ruins': {
      const centerRise = Math.max(0, 1 - distCenter / 300);
      h = centerRise * centerRise * 13.0 + ridgeBig * 28.0 + ridgeMed * 7.0 - 3.2;
      break;
    }
  }

  // Keep broad compass highway corridors smoothly traversable
  const portals = ZONE_PORTALS[zoneId];
  let roadCorridor = 0;
  for (const p of portals) {
    const lenSq = p.x * p.x + p.z * p.z;
    if (lenSq < 1) continue;
    const t = Math.max(0, Math.min(1, (x * p.x + z * p.z) / lenSq));
    const dRoad = Math.hypot(x - p.x * t, z - p.z * t);
    if (dRoad < 28) {
      const f = 1 - dRoad / 28;
      roadCorridor = Math.max(roadCorridor, f * f * (3 - 2 * f));
    }
  }
  if (roadCorridor > 0.01) {
    const gentleRoadH = Math.sin(x * 0.008) * 1.8 + Math.cos(z * 0.008) * 1.8 + 1.0;
    h = h * (1 - roadCorridor * 0.85) + gentleRoadH * (roadCorridor * 0.85);
  }

  // 1. Blend 4 Elevated Plateaus cleanly into the terrain
  const plateaus = getZonePlateaus(zoneId);
  for (const pl of plateaus) {
    const dp = Math.hypot(x - pl.x, z - pl.z);
    if (dp < pl.radius * 1.6) {
      const inner = pl.radius * 0.62;
      const t = Math.max(0, Math.min(1, (dp - inner) / (pl.radius * 0.98)));
      const smooth = 1 - t * t * (3 - 2 * t);
      h = h * (1 - smooth) + pl.height * smooth;
    }
  }

  // 2. Flatten Central Safe Camp / Sanctuary Plaza cleanly (radius 44m)
  const centerFlatR = zoneId === 'sanctuary' ? 46 : 36;
  if (distCenter < centerFlatR) {
    const targetH = zoneId === 'thunder_ruins' ? 5.2 : zoneId === 'snow_peaks' ? 3.0 : 0.6;
    const t = Math.max(0, Math.min(1, (distCenter - centerFlatR * 0.58) / (centerFlatR * 0.42)));
    const smooth = t * t * (3 - 2 * t);
    h = targetH * (1 - smooth) + h * smooth;
  }

  // 3. Flatten pads around EVERY Zone Portal & arrival point
  for (const p of portals) {
    const dp = Math.hypot(x - p.x, z - p.z);
    if (dp < 36) {
      const t = Math.max(0, Math.min(1, (dp - 18) / 18));
      const smooth = t * t * (3 - 2 * t);
      h = 0.8 * (1 - smooth) + h * smooth;
    }
  }

  // 4. Carve winding River Canyon / Magma Gorge + keep Bridges level & dry
  const bridges = getZoneBridges(zoneId);
  const riverDist = getZoneRiverDistance(zoneId, x, z);
  const bridgeF = getBridgeFactor(bridges, x, z);
  if (riverDist < 20 && distCenter > 42) {
    const rt = 1 - riverDist / 20;
    const smoothR = rt * rt * (3 - 2 * rt);
    const riverBedY = WATER_LEVEL - 2.3;
    h = h * (1 - smoothR * (1 - bridgeF)) + riverBedY * (smoothR * (1 - bridgeF));
  }
  if (bridgeF > 0.05) {
    h = h * (1 - bridgeF) + 0.9 * bridgeF;
  }

  // 5. Monumental natural outer mountain ring beyond playable border
  if (distCenter > OPEN_ZONE_PLAYABLE_RADIUS - 22) {
    const rimT = Math.max(0, (distCenter - (OPEN_ZONE_PLAYABLE_RADIUS - 22)) / 56);
    h += rimT * rimT * 56;
  }

  return h;
}

/** Supports walking on high Floating Sky Islands while flying freely underneath them */
export function getWalkableSurfaceHeight(
  zoneId: OpenWorldRegionId,
  x: number,
  z: number,
  currentY: number,
  islands: readonly FloatingIslandSpec[] = getZoneFloatingIslands(zoneId)
): number {
  let surfaceY = getZoneTerrainHeight(zoneId, x, z);
  for (const isl of islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d <= isl.radius * 0.96 && currentY >= isl.y - 1.35) {
      surfaceY = Math.max(surfaceY, isl.y);
    }
  }
  return surfaceY;
}

/**
 * Generates one lush 1,040m x 1,040m Open Zone blueprint with 3 clear sub-zones:
 * 1) Safe Central Camp / Sanctuary (Spawn + Waypoint + Male/Female Elders + Healing Shrine)
 * 2) Valley & 3 Side Plateau Monster Camps + Sealed Chests + 2 Mini-Bosses
 * 3) Dedicated Elevated Boss Sanctum Plateau (World Boss clearly separated from Spawn!)
 */
export function generateOpenZoneBlueprint(
  zoneId: OpenWorldRegionId,
  difficulty: DifficultyId = 'tu_la'
): OpenZoneBlueprint {
  const zone = getOpenWorldRegion(zoneId);
  const portals = [...ZONE_PORTALS[zoneId]];
  const bridges = getZoneBridges(zoneId);
  const plateaus = getZonePlateaus(zoneId);
  const floatingIslands = getZoneFloatingIslands(zoneId);
  const elders = getZoneElders(zoneId);
  const seed = 77001 + zone.tierLevel * 9137;
  const rng = mulberry32(seed);
  const scaling = getMapScaling(zone.tierLevel * 2, difficulty);

  const biome: BiomeTheme = {
    id: `zone_${zone.id}`,
    name: zone.name,
    environment: 'outdoor',
    skyHex: zone.skyHex,
    fogHex: zone.fogHex,
    fogDensity: zone.fogDensity,
    groundHex: zone.groundHex,
    pathHex: zone.accentHex,
    mountainHex: zone.accentHex,
    hemiSkyHex: zone.hemiSkyHex,
    hemiGroundHex: zone.hemiGroundHex,
    sunColorHex: 0xfffbeb,
    sunIntensity: 1.55,
    torchColorHex: 0xffb347,
    bossTorchHex: 0xf43f5e,
    weatherColorHex: zone.weatherColorHex,
    weatherMode: zone.weatherMode,
    hazardKind: zone.hazardKind,
    bannerKey: 'banner_blue',
    floorMode: 'stone',
    mobPool: zone.mobPool,
    miniBossModelKey: zone.miniBossModel,
    bossModelKey: zone.bossModel ?? zone.miniBossModel,
    minimapRoomColor: zone.minimapColor,
    minimapBossColor: '#7f1d1d',
    bossTitles: [zone.bossName ?? zone.miniBossName],
  };

  const enemySpawns: EnemySpawnBlueprint[] = [];
  const chests: ChestBlueprint[] = [];
  const campChests: Array<{ chestId: string; guardIds: string[] }> = [];
  const shrines: ShrineBlueprint[] = [];
  const altars: AltarBlueprint[] = [];
  const hazards: HazardBlueprint[] = [];
  const destructibles: DestructibleBlueprint[] = [];
  const colliders: BoxCollider2D[] = [];
  const affixes: EliteAffix[] = ['cuong_bao', 'thiet_giap', 'toc_hanh', 'huyet_thuc'];

  // 1. 15 Monster Camps across inner valleys, scenic plateaus & vast 2km outer frontier!
  const bossPt = zone.bossPos;
  const rawCampSpots: Array<{ x: number; z: number; count: number; gold: boolean }> = [
    { x: 74, z: -64, count: 3, gold: false },
    { x: -78, z: -68, count: 3, gold: false },
    { x: 78, z: 72, count: 3, gold: false },
    { x: -82, z: 76, count: 3, gold: false },
    { x: plateaus[1].x, z: plateaus[1].z + 12, count: 4, gold: true },
    { x: plateaus[2].x - 10, z: plateaus[2].z, count: 4, gold: true },
    { x: plateaus[3].x + 10, z: plateaus[3].z - 10, count: 4, gold: true },
    { x: 275, z: -48, count: 4, gold: false },
    { x: -275, z: 54, count: 4, gold: true },
    // Outer 2km Frontier Camps (streamed progressively only when player explores outward!)
    { x: 520, z: -240, count: 4, gold: true },
    { x: -530, z: -210, count: 4, gold: false },
    { x: 540, z: 230, count: 4, gold: false },
    { x: -510, z: 260, count: 4, gold: true },
    { x: 120, z: -590, count: 4, gold: true },
    { x: -130, z: 595, count: 4, gold: true },
  ];

  // Strict dry-land validation so ZERO chests, destructibles, shrines, altars, waypoints, hazards, or monsters
  // EVER spawn underwater (neither inside rivers nor inside low natural valley ponds/lakes)!
  const hasLiquid = zone.liquidStyle !== 'none';
  const isStrictlyDry = (x: number, z: number, minClearance = 0.8): boolean => {
    if (!hasLiquid) return true;
    if (getZoneRiverDistance(zoneId, x, z) < 24) return false;
    return getZoneTerrainHeight(zoneId, x, z) >= WATER_LEVEL + minClearance;
  };
  const nudgeToDryLand = (x: number, z: number, minClearance = 0.85): { x: number; z: number } | null => {
    if (isStrictlyDry(x, z, minClearance)) return { x, z };
    for (let ring = 1; ring <= 14; ring++) {
      const r = ring * 6.5;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const nx = x + Math.cos(a) * r;
        const nz = z + Math.sin(a) * r;
        if (Math.hypot(nx, nz) > OPEN_ZONE_PLAYABLE_RADIUS - 32) continue;
        if (isStrictlyDry(nx, nz, minClearance)) return { x: nx, z: nz };
      }
    }
    return null;
  };

  // Keep camp spots strictly on dry land & clear of rivers/ponds/boss plateau
  const campSpots: Array<{ x: number; z: number; count: number; gold: boolean }> = [];
  for (const c of rawCampSpots) {
    if (bossPt && Math.hypot(c.x - bossPt.x, c.z - bossPt.z) < 55) continue;
    const dry = nudgeToDryLand(c.x, c.z, 0.9);
    if (!dry) continue;
    if (bossPt && Math.hypot(dry.x - bossPt.x, dry.z - bossPt.z) < 52) continue;
    campSpots.push({ ...c, x: dry.x, z: dry.z });
  }

  campSpots.forEach((camp, idx) => {
    const guardIds: string[] = [];
    for (let m = 0; m < camp.count; m++) {
      const ang = (m / camp.count) * Math.PI * 2 + idx * 0.5;
      const dist = 5.0 + (m % 2) * 2.2;
      const rawGx = camp.x + Math.cos(ang) * dist;
      const rawGz = camp.z + Math.sin(ang) * dist;
      const dryGuard = nudgeToDryLand(rawGx, rawGz, 0.7) ?? { x: camp.x, z: camp.z };
      const kind = zone.mobPool[(idx + m) % zone.mobPool.length];
      const isElite = m === 0 && (camp.gold || rng() < 0.45 + scaling.eliteChance);
      const id = `z-${zoneId}-c${idx}-m${m}`;
      guardIds.push(id);
      enemySpawns.push({
        id,
        kind,
        zone: 'hall',
        x: dryGuard.x,
        z: dryGuard.z,
        hpScale: scaling.hpScale * (0.9 + zone.tierLevel * 0.1),
        atkScale: scaling.atkScale * (0.9 + zone.tierLevel * 0.08),
        speedScale: scaling.speedScale,
        cooldownScale: scaling.cooldownScale,
        rewardScale: scaling.rewardScale,
        eliteAffix: isElite ? affixes[(idx + m) % affixes.length] : undefined,
      });
    }
    const chestId = `z-${zoneId}-chest-${idx}`;
    chests.push({
      id: chestId,
      label: camp.gold ? `Rương Bảo Vật Cao Nguyên · ${zone.name}` : `Rương Trại Yêu Ma #${idx + 1}`,
      x: camp.x,
      z: camp.z,
      rotY: idx * 0.7,
      isGold: camp.gold,
      grantsKey: false,
      stoneReward: Math.round((camp.gold ? 115 : 65) * scaling.rewardScale),
      pillReward: camp.gold ? 2 : 1,
    });
    campChests.push({ chestId, guardIds });
  });

  // 2. 4 Floating Sky Island Treasure Chests
  floatingIslands.forEach((isl, idx) => {
    chests.push({
      id: `z-${zoneId}-skychest-${idx}`,
      label: `✨ Rương Tiên Đảo · ${isl.name}`,
      x: isl.x,
      z: isl.z,
      rotY: idx * 1.1,
      isGold: true,
      grantsKey: false,
      stoneReward: Math.round(165 * scaling.rewardScale),
      pillReward: 3,
    });
  });

  // 3. 2 Scenic Mini-Bosses guarding secondary mountain plateaus
  const miniPositions: Array<{ x: number; z: number; suffix: string }> = [
    { x: plateaus[1].x + 12, z: plateaus[1].z - 12, suffix: plateaus[1].name },
    { x: plateaus[3].x - 10, z: plateaus[3].z + 10, suffix: plateaus[3].name },
  ];
  miniPositions.forEach((mp, idx) => {
    enemySpawns.push({
      id: `z-${zoneId}-miniboss-${idx}`,
      kind: 'miniboss',
      zone: 'hall',
      x: mp.x,
      z: mp.z,
      hpScale: scaling.hpScale * 1.18,
      atkScale: scaling.atkScale * 1.08,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * 1.5,
      customName: `${zone.miniBossName} (${mp.suffix})`,
      modelKeyOverride: zone.miniBossModel,
    });
  });

  // 4. Dedicated Zone World Boss placed on its own Elevated Boss Sanctum Plateau (far from Spawn!)
  if (zone.bossName && zone.bossModel && zone.bossPos) {
    enemySpawns.push({
      id: `z-${zoneId}-worldboss`,
      kind: 'boss',
      zone: 'boss',
      x: zone.bossPos.x,
      z: zone.bossPos.z,
      hpScale: scaling.hpScale * 1.4,
      atkScale: scaling.atkScale * 1.18,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * 2.0,
      customName: zone.bossName,
      modelKeyOverride: zone.bossModel,
    });
  }

  // 5. 5 Teleport Waypoints (1 Safe Central Camp + 4 Unique Regional Plateaus, strictly dry land!)
  const waypoints: WaypointBlueprint[] = [
    {
      id: `wp-${zoneId}`,
      regionId: zoneId,
      name: `${zone.name} · Trạm Trung Tâm`,
      x: zoneId === 'sanctuary' ? 14 : -14,
      z: zoneId === 'sanctuary' ? 10 : 12,
      unlockedByDefault: true,
    },
    ...plateaus.map((pl, idx) => {
      const dryWp = nudgeToDryLand(pl.x - 18, pl.z + 18, 0.9) ?? { x: pl.x, z: pl.z };
      return {
        id: `wp-${zoneId}-p${idx + 1}`,
        regionId: zoneId,
        name: pl.name,
        x: dryWp.x,
        z: dryWp.z,
        unlockedByDefault: false,
      };
    }),
  ];

  // 6. 5 Healing Shrines & 4 Buff Altars (strictly on dry land!)
  const shrineCoords: Array<[number, number]> = [
    [22, 24],
    [-38, -36],
    [plateaus[1].x - 22, plateaus[1].z - 12],
    [plateaus[2].x + 18, plateaus[2].z - 16],
    [plateaus[3].x - 18, plateaus[3].z - 16],
  ];
  shrineCoords.forEach(([x, z], i) => {
    const dry = nudgeToDryLand(x, z, 0.85);
    if (dry) shrines.push({ id: `z-${zoneId}-shrine-${i}`, x: dry.x, z: dry.z });
  });

  const rawAltars: Array<{ id: string; buffKind: 'atk' | 'speed' | 'crit'; label: string; x: number; z: number }> = [
    { id: `z-${zoneId}-altar-atk`, buffKind: 'atk', label: 'Tế Đàn Kiếm Khí (+25% Công)', x: -34, z: 38 },
    { id: `z-${zoneId}-altar-spd`, buffKind: 'speed', label: 'Tế Đàn Khinh Công (+20% Tốc Độ)', x: 38, z: -34 },
    { id: `z-${zoneId}-altar-crit`, buffKind: 'crit', label: 'Tế Đàn Thiên Cơ (+25% Bạo Kích)', x: 245, z: 32 },
    { id: `z-${zoneId}-altar-atk2`, buffKind: 'atk', label: 'Tế Đàn Chiến Thần (+25% Công)', x: -245, z: -32 },
  ];
  for (const al of rawAltars) {
    const dry = nudgeToDryLand(al.x, al.z, 0.85);
    if (dry) altars.push({ ...al, x: dry.x, z: dry.z });
  }

  // 7. Biome Environmental Hazards (strictly dry land, away from Safe Plaza & water!)
  const hazardCoords: Array<[number, number]> = [
    [68, -96],
    [-76, 98],
    [225, 82],
    [-228, -82],
  ];
  hazardCoords.forEach(([x, z], i) => {
    if (!isStrictlyDry(x, z, 0.85)) return;
    hazards.push({
      id: `z-${zoneId}-hz-${i}`,
      kind: zone.hazardKind,
      x,
      z,
      radius: 3.4,
      period: 4.5,
      phase: i * 1.3,
      damage: Math.round(18 * scaling.atkScale),
    });
  });

  // 8. Destructible Spirit Crates & Barrels (strictly on dry land — NEVER underwater!)
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2 + 0.25;
    const rad = 46 + (i % 5) * 72;
    const dx = Math.cos(ang) * rad;
    const dz = Math.sin(ang) * rad;
    if (!isStrictlyDry(dx, dz, 0.9)) continue;
    destructibles.push({
      id: `z-${zoneId}-ds-${i}`,
      x: dx,
      z: dz,
      rotY: rng() * Math.PI * 2,
      propKey: i % 2 === 0 ? 'barrel_large_decorated' : 'crates_stacked',
      stoneReward: Math.round(16 * scaling.rewardScale),
    });
  }

  const dungeonPortalPos = zoneId === 'sanctuary' ? { x: 0, z: -20 } : null;
  const primaryElder = elders[0];
  const playerSpawn = zoneId === 'sanctuary' ? { x: 0, z: 12 } : { x: 0, z: 22 };

  return {
    isOpenWorld: true,
    seed,
    zoneId,
    zone,
    portals,
    bridges,
    plateaus,
    floatingIslands,
    waypoints,
    elders,
    dungeonPortalPos,
    campChests,
    mapId: 0,
    difficulty,
    biome,
    layout: 'grand_expedition',
    layoutName: `${zone.name} · ${zone.recommendedLevel}`,
    rooms: [],
    wallSegments: [],
    colliders,
    enemySpawns,
    chests,
    shrines,
    altars,
    hazards,
    destructibles,
    playerSpawn,
    elderPos: { x: primaryElder.x, z: primaryElder.z },
    bossGatePos: { x: 0, z: -999 },
    bossGateRotY: 0,
    portalPos: dungeonPortalPos ?? { x: 0, z: -999 },
    bossBounds: {
      minX: -OPEN_ZONE_PLAYABLE_RADIUS,
      maxX: OPEN_ZONE_PLAYABLE_RADIUS,
      minZ: -OPEN_ZONE_PLAYABLE_RADIUS,
      maxZ: OPEN_ZONE_PLAYABLE_RADIUS,
    },
    bossArenaMinZ: -OPEN_ZONE_PLAYABLE_RADIUS,
    bossArenaMaxZ: OPEN_ZONE_PLAYABLE_RADIUS,
    bounds: {
      minX: -OPEN_ZONE_HALF_SIZE,
      maxX: OPEN_ZONE_HALF_SIZE,
      minZ: -OPEN_ZONE_HALF_SIZE,
      maxZ: OPEN_ZONE_HALF_SIZE,
    },
    corridorKillTarget: 6,
  };
}
