import { ZONE_PALETTES, type ZonePalette } from '../data/zones/palettes';
import { getMapScaling, mulberry32 } from './dungeonGenerator';
import { DIFFICULTIES } from '../data/difficulties';
import type { LevelBand } from './enemyScaling';
import { tr } from './i18n';
import { ZONE_LAYOUTS } from '../data/zones';
import { FAR_ZONES, farZone, isFarZone } from '../data/zones/far';
import type { FarZoneId, LiquidTint } from '../data/zones/far/types';
import { getWildHeight, getWildPaths, getZoneVillages, setWildGates, WILD_START, wildRoadDistance, zoneIndexOf, type VillageSpec } from './wilds';
import { farRelief } from './farRelief';
import { step } from './landNoise';
import { generateWildSites, isBuildable, wildLandmark, type WildSite } from './wildSites';
import type { CampSpec, LandmarkSpec, PathSpec, PoiKind } from '../data/zones/types';
import { type CampStyle, planActivities, type SiteActivity } from './siteActivity';
import { planTrials, type TrialKind } from './trials';
import { getVistaTowers, type VistaTower } from './vistas';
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

export const OPEN_ZONE_HALF_SIZE = 5250;
/** The hand-made heart fills the first 850 m; the streamed wilds (see wilds.ts) reach out to here. */
export const OPEN_ZONE_PLAYABLE_RADIUS = 5000;
/** The ground is drawn in tiles of this size, each cut into TERRAIN_SEGMENTS squares of two triangles. */
export const TERRAIN_TILE = 500;
export const TERRAIN_SEGMENTS = 46;
export const TERRAIN_STEP = TERRAIN_TILE / TERRAIN_SEGMENTS;
export const WATER_LEVEL = -1.2;

/** The six zones the game began with. */
export type HomeZoneId =
  | 'sanctuary'
  | 'bamboo_forest'
  | 'peach_valley'
  | 'snow_peaks'
  | 'volcanic_basin'
  | 'thunder_ruins';

export type OpenWorldRegionId = HomeZoneId | FarZoneId;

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
  /** Demons here follow the player's level between these two. */
  levelBand: LevelBand;
  recommendedRealm: string;
  /** Place in the world, west to east and north to south. Neighbours are joined by gates. */
  gridCol: number;
  gridRow: number;
  tierLevel: number;
  palette: ZonePalette;
  weatherMode: 'fall' | 'rise' | 'float';
  liquidStyle: 'water' | 'ice' | 'lava' | 'none';
  liquidTint?: LiquidTint;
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
  villages: readonly VillageSpec[];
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
  /** Camps of the wilds that are awake, and how each one plays. */
  camps: CampBlueprint[];
  /** Cold ashes of the camps that sleep. */
  ashes: Array<{ x: number; z: number; roll: number }>;
  vistas: readonly VistaTower[];
  landmarks: LandmarkSpec[];
  pois: PoiBlueprint[];
  paths: readonly PathSpec[];
}

/** A point of interest after it was nudged onto dry land. */
export interface PoiBlueprint {
  id: string;
  kind: PoiKind;
  x: number;
  z: number;
  trial?: { kind: TrialKind; seed: number; sealed: boolean };
}

export interface CampBlueprint {
  id: string;
  style: CampStyle;
  x: number;
  z: number;
  foes: string[];
}

/**
 * The world is a 6x3 grid; every shared edge has a gate on both sides (E<->W, N<->S).
 * Column 0-2, rows 0-1 are the first six zones, the rest is the far country (data/zones/far):
 * Row 0 (North): [Đào Hoa Tiên Cốc T3] <-> [Tuyết Lĩnh Băng Phong T4] <-> [Thái Cổ Lôi Đỉnh T6]
 *                     ^                            ^                             ^
 * Row 1 (South): [Thanh Vân Sơn Môn T1] <-> [Thúy Trúc Tiên Lâm T2]  <-> [Xích Diễm Hỏa Cốc T5]
 */
export const OPEN_WORLD_REGIONS: readonly OpenWorldRegion[] = [
  {
    id: 'sanctuary',
    palette: ZONE_PALETTES.sanctuary,
    name: 'Thanh Vân Sơn Môn',
    subtitle: 'Thánh Địa Trung Tâm · Cấp 1–8 · Song Trưởng Lão Nam & Nữ · Cổng 9,999 Bí Cảnh',
    levelBand: [1, 8],
    recommendedRealm: 'Luyện Khí',
    gridCol: 0,
    gridRow: 1,
    tierLevel: 1,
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
    palette: ZONE_PALETTES.bamboo_forest,
    name: 'Thúy Trúc Tiên Lâm',
    subtitle: 'Trung Nam Trúc Hải · Cấp 2–10 · Kiếm Sư Kimono · Trúc Lâm Ma Tướng',
    levelBand: [2, 10],
    recommendedRealm: 'Luyện Khí → Trúc Cơ',
    gridCol: 1,
    gridRow: 1,
    tierLevel: 2,
    weatherMode: 'float',
    liquidStyle: 'water',
    minimapColor: '#1b5e43',
    hazardKind: 'frost_mire',
    mobPool: ['goblin', 'ninja', 'parasite'],
    miniBossName: 'Ảnh Trúc Thủ Lĩnh',
    miniBossModel: 'Ninja',
    bossName: 'Trúc Lâm Ma Tướng',
    bossModel: 'Brute',
    bossPos: ZONE_LAYOUTS.bamboo_forest.bossPos,
  },
  {
    id: 'peach_valley',
    palette: ZONE_PALETTES.peach_valley,
    name: 'Đào Hoa Tiên Cốc',
    subtitle: 'Tây Bắc Hoàng Hôn · Cấp 4–13 · Hồ Tiên Cổ Trang · Huyết Hầu Sơn Vương',
    levelBand: [4, 13],
    recommendedRealm: 'Trúc Cơ',
    gridCol: 0,
    gridRow: 0,
    tierLevel: 3,
    weatherMode: 'fall',
    liquidStyle: 'water',
    minimapColor: '#8c4c42',
    hazardKind: 'flame_vent',
    mobPool: ['archer', 'paladin', 'mage'],
    miniBossName: 'Đào Nguyên Cổ Tướng',
    miniBossModel: 'Paladin',
    bossName: 'Huyết Hầu Sơn Vương',
    bossModel: 'Maw',
    bossPos: ZONE_LAYOUTS.peach_valley.bossPos,
  },
  {
    id: 'snow_peaks',
    palette: ZONE_PALETTES.snow_peaks,
    name: 'Tuyết Lĩnh Băng Phong',
    subtitle: 'Trung Bắc Tuyết Sơn · Cấp 8–16 · Băng Tiên Sư · Tuyết Sơn Ma Hoàng',
    levelBand: [8, 16],
    recommendedRealm: 'Kim Đan',
    gridCol: 1,
    gridRow: 0,
    tierLevel: 4,
    weatherMode: 'fall',
    liquidStyle: 'ice',
    minimapColor: '#4c7ea3',
    hazardKind: 'frost_mire',
    mobPool: ['archer', 'paladin', 'warrior'],
    miniBossName: 'Băng Sương Chiến Tướng',
    miniBossModel: 'Warrok',
    bossName: 'Tuyết Sơn Ma Hoàng',
    bossModel: 'Brute',
    bossPos: ZONE_LAYOUTS.snow_peaks.bossPos,
  },
  {
    id: 'volcanic_basin',
    palette: ZONE_PALETTES.volcanic_basin,
    name: 'Xích Diễm Hỏa Cốc',
    subtitle: 'Đông Nam Hỏa Ngục · Cấp 12–19 · Hỏa Tông Trưởng Lão · Xích Viêm Ma Đế',
    levelBand: [12, 19],
    recommendedRealm: 'Nguyên Anh',
    gridCol: 2,
    gridRow: 1,
    tierLevel: 5,
    weatherMode: 'rise',
    liquidStyle: 'lava',
    minimapColor: '#7c2d12',
    hazardKind: 'flame_vent',
    mobPool: ['mutant', 'warrior', 'rogue'],
    miniBossName: 'Dung Nham Cự Thú',
    miniBossModel: 'Mutant',
    bossName: 'Xích Viêm Ma Đế',
    bossModel: 'Demon',
    bossPos: ZONE_LAYOUTS.volcanic_basin.bossPos,
  },
  {
    id: 'thunder_ruins',
    palette: ZONE_PALETTES.thunder_ruins,
    name: 'Thái Cổ Lôi Đỉnh',
    subtitle: 'Đông Bắc Thánh Đỉnh · Cấp 16–22 · Lôi Tiên Trưởng Lão · Khô Mộc Yêu Vương',
    levelBand: [16, 22],
    recommendedRealm: 'Hóa Thần → Tiên Đế',
    gridCol: 2,
    gridRow: 0,
    tierLevel: 6,
    weatherMode: 'float',
    liquidStyle: 'none',
    minimapColor: '#5b21b6',
    hazardKind: 'lightning_obelisk',
    mobPool: ['minion', 'ninja', 'mage'],
    miniBossName: 'Lôi Đình Ma Pháp Sư',
    miniBossModel: 'Wizard',
    bossName: 'Khô Mộc Yêu Vương',
    bossModel: 'Pumpkinhulk',
    bossPos: ZONE_LAYOUTS.thunder_ruins.bossPos,
  },
  ...FAR_ZONES.map((z): OpenWorldRegion => ({
    id: z.id,
    palette: z.palette,
    name: z.name.vi,
    subtitle: z.subtitle,
    levelBand: z.levels,
    recommendedRealm: z.realm,
    gridCol: z.gridCol,
    gridRow: z.gridRow,
    tierLevel: z.tier,
    weatherMode: z.weather,
    liquidStyle: z.liquid,
    liquidTint: z.liquidTint,
    minimapColor: z.minimapColor,
    hazardKind: z.hazard,
    mobPool: z.mobs,
    miniBossName: z.miniBoss.name,
    miniBossModel: z.miniBoss.model,
    bossName: z.boss.name,
    bossModel: z.boss.model,
    bossPos: ZONE_LAYOUTS[z.id].bossPos,
  })),
];

export function levelLabel(region: OpenWorldRegion): string {
  return `${tr('Cấp', 'Lv')} ${region.levelBand[0]}–${region.levelBand[1]}`;
}

export function getOpenWorldRegion(zoneId: OpenWorldRegionId): OpenWorldRegion {
  return OPEN_WORLD_REGIONS.find((r) => r.id === zoneId) ?? OPEN_WORLD_REGIONS[0];
}

export function isValidZoneId(id: string | undefined): id is OpenWorldRegionId {
  return OPEN_WORLD_REGIONS.some((r) => r.id === id);
}

/** Gates opened later in the first zones step aside for what already stood in the way. */
const GATE_SHIFT: Partial<Record<string, number>> = {
  'sanctuary:S': 80,
  'bamboo_forest:S': -140,
  'volcanic_basin:E': -160,
  'thunder_ruins:E': -100,
};
const OPPOSITE: Record<PortalCompassDir, PortalCompassDir> = { N: 'S', S: 'N', E: 'W', W: 'E' };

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
  // Off the axis: along x for the north and south gates, along z for the others.
  const shift = (zone: OpenWorldRegionId, dir: PortalCompassDir): { x: number; z: number } => {
    const by = GATE_SHIFT[`${zone}:${dir}`] ?? 0;
    return dir === 'N' || dir === 'S' ? { x: by, z: 0 } : { x: 0, z: by };
  };
  const here = shift(fromZone, direction);
  const there = shift(toZone, OPPOSITE[direction]);
  return {
    id: `portal-${fromZone}-to-${toZone}`,
    fromZone,
    toZone,
    direction,
    label: `${c.dirName} → ${dest.name} (${levelLabel(dest)})`,
    x: c.x + here.x,
    z: c.z + here.z,
    rotY: c.rotY,
    arrivalX: c.ax + there.x,
    arrivalZ: c.az + there.z,
    colorHex,
  };
}

const HOME_PORTALS: Record<HomeZoneId, readonly ZonePortalBlueprint[]> = {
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

/** Every gate that leads into or out of the far country follows from the grid. */
function gridPortals(zone: OpenWorldRegion): ZonePortalBlueprint[] {
  const around: ReadonlyArray<readonly [PortalCompassDir, number, number]> = [['W', -1, 0], ['E', 1, 0], ['N', 0, -1], ['S', 0, 1]];
  return around.flatMap(([dir, dx, dz]) => {
    const next = OPEN_WORLD_REGIONS.find((r) => r.gridCol === zone.gridCol + dx && r.gridRow === zone.gridRow + dz);
    if (!next || !(isFarZone(zone.id) || isFarZone(next.id))) return [];
    const colour = farZone(next.id)?.portalColor ?? new Map<string, number>([['sanctuary', 0x38bdf8], ['bamboo_forest', 0x34d399], ['volcanic_basin', 0xf97316], ['thunder_ruins', 0xc084fc]]).get(next.id)!;
    return [makePortal(zone.id, next.id, dir, colour)];
  });
}

export const ZONE_PORTALS = Object.fromEntries(
  OPEN_WORLD_REGIONS.map((r) => [r.id, [...(isFarZone(r.id) ? [] : HOME_PORTALS[r.id]), ...gridPortals(r)]])
) as unknown as Record<OpenWorldRegionId, readonly ZonePortalBlueprint[]>;

setWildGates((zoneId) => ZONE_PORTALS[zoneId].map((p) => ({ x: p.x, z: p.z, late: !isFarZone(zoneId) && isFarZone(p.toZone) })));

const PAD_HEIGHT = 1.4;
const PAD_REACH = 46;
/** Places in the far zones' hearts that need dry ground, sorted into squares of PAD_REACH so a lookup reads few of them. */
const pads = new Map<FarZoneId, Map<number, Array<{ x: number; z: number; level: number | null }>>>();
const padCell = (x: number, z: number): number => Math.floor(x / PAD_REACH) * 4096 + Math.floor(z / PAD_REACH);

/**
 * Lifts a small island out of the liquid under every camp and point of interest, and gives each landmark level ground
 * so that wide foundations do not hang over a slope.
 */
function settleGround(zoneId: FarZoneId, x: number, z: number, h: number): number {
  if (Math.hypot(x, z) > WILD_START) return h;
  const dry = farZone(zoneId)!.liquid === 'none';
  let zonePads = pads.get(zoneId);
  if (!zonePads) {
    pads.set(zoneId, (zonePads = new Map()));
    const { pois, camps, landmarks } = ZONE_LAYOUTS[zoneId];
    const add = (p: { x: number; z: number }, level: number | null): void => {
      const key = padCell(p.x, p.z);
      zonePads!.set(key, [...(zonePads!.get(key) ?? []), { x: p.x, z: p.z, level }]);
    };
    const seed = 1000 + zoneIndexOf(zoneId) * 97;
    for (const p of landmarks) {
      const level = farRelief(zoneId, p.x, p.z, seed);
      add(p, dry ? level : Math.max(level, PAD_HEIGHT));
    }
    if (!dry) for (const p of [...pois, ...camps]) add(p, null);
  }
  let out = h;
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      for (const p of zonePads.get(padCell(x + i * PAD_REACH, z + j * PAD_REACH)) ?? []) {
        if (p.level === null && out >= PAD_HEIGHT) continue;
        const k = 1 - step(p.level === null ? 15 : 22, PAD_REACH, Math.hypot(x - p.x, z - p.z));
        out += ((p.level ?? PAD_HEIGHT) - out) * k;
      }
    }
  }
  return out;
}

/** Unique Regional Mountain Plateaus & Landmarks per zone (ZERO copy-paste!) */

export function getZonePlateaus(zoneId: OpenWorldRegionId): PlateauSpec[] {
  return ZONE_LAYOUTS[zoneId].plateaus;
}

/** Unique Walkable Floating Sky Islands (Tiên Đảo Lơ Lửng!) per 2,000m Zone */
export function getZoneFloatingIslands(zoneId: OpenWorldRegionId): FloatingIslandSpec[] {
  return ZONE_LAYOUTS[zoneId].floatingIslands;
}

/** Male & Female Regional Elders (Thanh Vân Sơn Môn hosts BOTH a Female & Male Elder!) */
export function getZoneElders(zoneId: OpenWorldRegionId): ElderPlacementSpec[] {
  if (isFarZone(zoneId)) {
    const { elder } = farZone(zoneId)!;
    return [{ id: `elder-${zoneId}`, name: elder.name, title: elder.title, gender: elder.gender, modelKey: elder.model, greeting: elder.greeting, x: 12, z: 16, rotY: -0.35 }];
  }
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
          greeting: 'Đệ tử hãy đi cổng Đông sang Thúy Trúc Lâm (Cấp 2–10) hoặc cổng Bắc sang Đào Hoa Cốc (Cấp 4–8) để rèn luyện trước!',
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
          greeting: 'Rừng trúc này ẩn chứa Trúc Lâm Ma Tướng ở đỉnh Tây Bắc. Hãy rèn Bạt Đao thuật cho thuần thục!',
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
          greeting: 'Đào Hoa Tiên Cốc đẹp như mộng nhưng Huyết Hầu Sơn Vương đang chiếm cứ đỉnh Chính Bắc!',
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
          greeting: 'Xích Viêm Ma Đế ẩn mình tại đỉnh Chính Nam! Dùng hệ Thủy kích Bốc Hơi ×2.0 sẽ dễ dàng hạ gục hắn!',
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
          greeting: 'Ngươi đã đặt chân tới Thánh Đỉnh cuối cùng! Khô Mộc Yêu Vương đang chờ ở Cửu Thiên Lôi Đàn phương Bắc!',
          x: 12,
          z: 16,
          rotY: -0.35,
        },
      ];
  }
}

/** Unique River / Gorge geometry per zone (distinct shapes, zero copy-paste!) */
export function getZoneRiverDistance(zoneId: OpenWorldRegionId, x: number, z: number): number {
  // The waters of the far zones are part of their landform.
  if (zoneId === 'thunder_ruins' || isFarZone(zoneId)) return 999;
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
  if (isFarZone(zoneId)) return [];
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

/** Banks must be wider than a terrain square (11 m), or the drawn ground sags into the water between two corners. */
const PATH_REACH = 22;
const ROAD_FLOOR = 0.5;
const bankFactor = (distance: number): number => {
  const f = Math.max(0, Math.min(1, (PATH_REACH + 6 - distance) / 12));
  return f * f * (3 - 2 * f);
};

/** 1 on a footpath, falling to 0 beside it. */
function getPathFactor(zoneId: OpenWorldRegionId, x: number, z: number): number {
  let best = PATH_REACH * PATH_REACH;
  for (const path of ZONE_LAYOUTS[zoneId].paths) {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1];
      const [bx, bz] = path[i];
      if (x < Math.min(ax, bx) - PATH_REACH || x > Math.max(ax, bx) + PATH_REACH || z < Math.min(az, bz) - PATH_REACH || z > Math.max(az, bz) + PATH_REACH) continue;
      const ex = bx - ax;
      const ez = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
      best = Math.min(best, (x - ax - ex * t) ** 2 + (z - az - ez * t) ** 2);
    }
  }
  if (best >= PATH_REACH * PATH_REACH) return 0;
  const f = Math.min(1, (PATH_REACH - Math.sqrt(best)) / 9);
  return f * f * (3 - 2 * f);
}

/** Ridged multifractal peak helper for dramatic Wuxia mountain spines */
function ridgedMountain(x: number, z: number, freq: number): number {
  const n1 = 1 - Math.abs(Math.sin(x * freq + Math.cos(z * freq * 0.85)));
  const n2 = 1 - Math.abs(Math.cos(z * freq * 1.15 - Math.sin(x * freq * 0.75)));
  return n1 * n1 * 0.6 + n2 * n2 * 0.4;
}

const GRID_SIDE = Math.round((OPEN_ZONE_HALF_SIZE * 2) / TERRAIN_STEP) + 1;
const heightGrids = new Map<OpenWorldRegionId, Float32Array>();

/**
 * Ground height anywhere in the zone, exactly as drawn: it follows the two triangles of each terrain square, so feet,
 * trees and houses rest on the ground the player sees. Corners are worked out once and remembered.
 */
export function getZoneTerrainHeight(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const gx = (x + OPEN_ZONE_HALF_SIZE) / TERRAIN_STEP;
  const gz = (z + OPEN_ZONE_HALF_SIZE) / TERRAIN_STEP;
  const ix = Math.floor(gx);
  const iz = Math.floor(gz);
  if (!(ix >= 0 && iz >= 0 && ix < GRID_SIDE - 1 && iz < GRID_SIDE - 1)) return shapeHeight(zoneId, x, z);
  let grid = heightGrids.get(zoneId);
  if (!grid) heightGrids.set(zoneId, (grid = new Float32Array(GRID_SIDE * GRID_SIDE).fill(NaN)));
  const fx = gx - ix;
  const fz = gz - iz;
  const near = corner(grid, zoneId, ix + 1, iz);
  const far = corner(grid, zoneId, ix, iz + 1);
  if (fx + fz <= 1) {
    const c = corner(grid, zoneId, ix, iz);
    return c + (near - c) * fx + (far - c) * fz;
  }
  const c = corner(grid, zoneId, ix + 1, iz + 1);
  return c + (far - c) * (1 - fx) + (near - c) * (1 - fz);
}

function corner(grid: Float32Array, zoneId: OpenWorldRegionId, ix: number, iz: number): number {
  const at = iz * GRID_SIDE + ix;
  const known = grid[at];
  if (known === known) return known;
  return (grid[at] = shapeHeight(zoneId, ix * TERRAIN_STEP - OPEN_ZONE_HALF_SIZE, iz * TERRAIN_STEP - OPEN_ZONE_HALF_SIZE));
}

/** The smooth landform behind the ground: the hand-made heart, the wilds around it and the outer rim. */
function shapeHeight(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist <= WILD_START) {
    const heart = getHeartHeight(zoneId, x, z);
    // The roads of the wilds begin at the gates, a little inside the heart.
    if (dist < WILD_START - 70 || heart >= ROAD_FLOOR) return heart;
    return heart + (ROAD_FLOOR - heart) * bankFactor(wildRoadDistance(zoneId, x, z));
  }
  let h = getWildHeight(zoneId, x, z, dist, (cx, cz) => getHeartHeight(zoneId, cx, cz));
  if (dist > OPEN_ZONE_PLAYABLE_RADIUS - 22) {
    // Capped: an uncapped quadratic grew into a 5 km wall that hid the sky from everywhere in the zone.
    const rise = Math.min(1, (dist - (OPEN_ZONE_PLAYABLE_RADIUS - 22)) / 70);
    h += rise * rise * (3 - 2 * rise) * (34 + ridgedMountain(x, z, 0.0085) * 46);
  }
  return h;
}

/**
 * Terrain of the hand-made heart of a zone.
 * Distinct heightfield profiles, clean Safe Camp Plaza, smoothly graded Compass Roads,
 * 4 unique Elevated Temple/Boss Plateaus, winding Rivers with level Bridges & outer mountain rim.
 */
function getHeartHeight(zoneId: OpenWorldRegionId, x: number, z: number): number {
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
    default: {
      // The far zones have one landform from the middle to the edge; only the camp lies in a gentle dale.
      const k = step(45, 230, distCenter);
      h = farRelief(zoneId, x, z, 1000 + zoneIndexOf(zoneId) * 97) * k + 2.4 * (1 - k);
      h = settleGround(zoneId, x, z, h);
    }
  }

  // Keep broad compass highway corridors smoothly traversable
  const portals = ZONE_PORTALS[zoneId];
  let roadCorridor = 0;
  let roadDistance = Infinity;
  for (const p of portals) {
    const lenSq = p.x * p.x + p.z * p.z;
    if (lenSq < 1) continue;
    const t = Math.max(0, Math.min(1, (x * p.x + z * p.z) / lenSq));
    const dRoad = Math.hypot(x - p.x * t, z - p.z * t);
    roadDistance = Math.min(roadDistance, dRoad);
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

  // The highways never dip under water; rivers pass below their bridges.
  if (h < ROAD_FLOOR && roadDistance < 28) {
    const beside = Math.max(0, Math.min(1, (riverDist - 20) / 10));
    h += (ROAD_FLOOR - h) * bankFactor(roadDistance) * beside;
  }

  // Footpaths stay walkable: causeways through ponds, shallow fords across rivers. Landmarks get dry footing.
  const pathF = getPathFactor(zoneId, x, z);
  if (pathF > 0) {
    const floor = riverDist < 20 ? WATER_LEVEL - 0.12 : 0.5;
    if (h < floor) h += (floor - h) * pathF;
  }
  for (const lm of ZONE_LAYOUTS[zoneId].landmarks) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < 40 && h < 1.6) {
      const t = Math.min(1, (40 - d) / 18);
      h += (1.6 - h) * t * t * (3 - 2 * t);
    }
  }

  return h;
}

/** Supports walking on high Floating Sky Islands while flying freely underneath them */
export function getWalkableSurfaceHeight(
  zoneId: OpenWorldRegionId,
  x: number,
  z: number,
  currentY: number,
  islands: readonly FloatingIslandSpec[] = getZoneFloatingIslands(zoneId),
  ground = getZoneTerrainHeight(zoneId, x, z)
): number {
  let surfaceY = ground;
  for (const isl of islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d <= isl.radius * 0.96 && currentY >= isl.y - 1.35) {
      surfaceY = Math.max(surfaceY, isl.y);
    }
  }
  return surfaceY;
}

const ALTAR_LABELS = {
  atk: 'Tế Đàn Kiếm Khí (+25% Công)',
  speed: 'Tế Đàn Khinh Công (+20% Tốc Độ)',
  crit: 'Tế Đàn Thiên Cơ (+25% Bạo Kích)',
} as const;

/** -1 near the camp and gates, 0 in the heartland, +1 in the wilds and around the World Boss, +2 on the far frontier. */
const wildSiteCache = new Map<OpenWorldRegionId, readonly WildSite[]>();
const wildLandmarkCache = new Map<OpenWorldRegionId, readonly LandmarkSpec[]>();

const activityCache = new Map<OpenWorldRegionId, ReadonlyMap<string, SiteActivity>>();
export function getSiteActivities(zoneId: OpenWorldRegionId): ReadonlyMap<string, SiteActivity> {
  let plan = activityCache.get(zoneId);
  if (!plan) activityCache.set(zoneId, (plan = planActivities(zoneId, getWildSites(zoneId))));
  return plan;
}

/** Share of the trials that open only to someone who has used the zone's own art. */
const SEALED_EVERY = 3;

/** Gives every trial its kind, seals one in three, and puts what the seal asks for close by. */
function placeTrials(zoneId: OpenWorldRegionId, pois: PoiBlueprint[]): void {
  const trials = pois.filter((p) => p.kind === 'trial');
  const plan = planTrials(trials);
  const keys: PoiBlueprint[] = [];
  let sealed = 0;
  trials.forEach((p, i) => {
    let lock = sealed * SEALED_EVERY < i + 1;
    // The lava itself is the key in the Fire Valley; elsewhere the zone's node stands a short walk away.
    if (lock && zoneId !== 'volcanic_basin') {
      const at = nodeSpot(zoneId, p, pois);
      if (at) keys.push({ id: `${p.id}-key`, kind: 'mechanic', ...at });
      else lock = false;
    }
    if (lock) sealed++;
    p.trial = { ...plan.get(p.id)!, sealed: lock };
  });
  pois.push(...keys);
}

function nodeSpot(zoneId: OpenWorldRegionId, from: { x: number; z: number }, busy: readonly PoiBlueprint[]): { x: number; z: number } | null {
  const height = (x: number, z: number): number => getZoneTerrainHeight(zoneId, x, z);
  for (const [r, drop] of [[46, 4.5], [54, 6], [62, 9], [40, 12]]) {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + from.x;
      const p = { x: Math.round(from.x + Math.cos(a) * r), z: Math.round(from.z + Math.sin(a) * r) };
      if (Math.hypot(p.x, p.z) > OPEN_ZONE_PLAYABLE_RADIUS - 60 || Math.hypot(p.x, p.z) < 60) continue;
      if (Math.hypot(p.x, p.z) < 900 && getZoneRiverDistance(zoneId, p.x, p.z) < 26) continue;
      if (!busy.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 16) && isBuildable(height, p.x, p.z, 4, drop)) return p;
    }
  }
  return null;
}

/** The sites of a zone's wilds, shared by the world, the map and the quests. */
export function getWildSites(zoneId: OpenWorldRegionId): readonly WildSite[] {
  let list = wildSiteCache.get(zoneId);
  if (!list) {
    list = generateWildSites(zoneId, OPEN_ZONE_PLAYABLE_RADIUS, (x, z) => getZoneTerrainHeight(zoneId, x, z));
    wildSiteCache.set(zoneId, list);
  }
  return list;
}

export function getWildLandmarks(zoneId: OpenWorldRegionId): readonly LandmarkSpec[] {
  let list = wildLandmarkCache.get(zoneId);
  if (!list) {
    list = getWildSites(zoneId).filter((s) => s.kind === 'landmark').map((s, i) => wildLandmark(zoneId, s, i));
    wildLandmarkCache.set(zoneId, list);
  }
  return list;
}

/** The nearest dry, level ground to a wanted point, searched in widening rings. */
export function findDrySpot(zoneId: OpenWorldRegionId, x: number, z: number, minRing = 0): { x: number; z: number } {
  const height = (px: number, pz: number): number => getZoneTerrainHeight(zoneId, px, pz);
  for (let ring = minRing; ring < minRing + 30; ring++) {
    const steps = ring === 0 ? 1 : 10;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + ring * 0.7;
      const px = Math.round(x + Math.cos(a) * ring * 7);
      const pz = Math.round(z + Math.sin(a) * ring * 7);
      if (Math.hypot(px, pz) < OPEN_ZONE_PLAYABLE_RADIUS - 60 && isBuildable(height, px, pz, 4, 3)) return { x: px, z: pz };
    }
  }
  return { x: Math.round(x), z: Math.round(z) };
}

export type DangerTier = -1 | 0 | 1 | 2;

const DANGER_SCALE: Record<DangerTier, { hp: number; atk: number; reward: number }> = {
  [-1]: { hp: 0.75, atk: 0.8, reward: 0.85 },
  0: { hp: 1, atk: 1, reward: 1 },
  1: { hp: 1.35, atk: 1.2, reward: 1.5 },
  2: { hp: 1.7, atk: 1.35, reward: 2 },
};

export function getDangerTier(zoneId: OpenWorldRegionId, x: number, z: number): DangerTier {
  const boss = ZONE_LAYOUTS[zoneId].bossPos;
  if (boss && Math.hypot(x - boss.x, z - boss.z) < 150) return 1;
  if (Math.hypot(x, z) < 200) return -1;
  if (ZONE_PORTALS[zoneId].some((p) => Math.hypot(x - p.x, z - p.z) < 200)) return -1;
  const dist = Math.hypot(x, z);
  return dist > 2000 ? 2 : dist > 600 ? 1 : 0;
}

/**
 * Generates one open zone. The hand-made heart has 3 clear sub-zones, the wilds surround it:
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
  const seed = 77001 + (zoneIndexOf(zoneId) + 1) * 9137;
  const rng = mulberry32(seed);
  const scaling = getMapScaling(zone.tierLevel * 2, difficulty);
  const diff = DIFFICULTIES[difficulty];

  const biome: BiomeTheme = {
    id: `zone_${zone.id}`,
    name: zone.name,
    environment: 'outdoor',
    skyHex: zone.palette.sky.zenith,
    fogHex: zone.palette.sky.horizon,
    fogDensity: zone.palette.fogDensity,
    groundHex: zone.palette.terrain.ground,
    pathHex: zone.palette.terrain.accent,
    mountainHex: zone.palette.terrain.accent,
    hemiSkyHex: zone.palette.light.ambientSky,
    hemiGroundHex: zone.palette.light.ambientGround,
    sunColorHex: 0xfffbeb,
    sunIntensity: 1.55,
    torchColorHex: 0xffb347,
    bossTorchHex: 0xf43f5e,
    weatherColorHex: zone.palette.particle,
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

  const bossPt = zone.bossPos;
  const layout = ZONE_LAYOUTS[zoneId];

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
  const campSpots: CampSpec[] = [];
  for (const c of layout.camps) {
    if (bossPt && Math.hypot(c.x - bossPt.x, c.z - bossPt.z) < 55) continue;
    const dry = nudgeToDryLand(c.x, c.z, 0.9);
    if (!dry) continue;
    if (bossPt && Math.hypot(dry.x - bossPt.x, dry.z - bossPt.z) < 52) continue;
    campSpots.push({ ...c, x: dry.x, z: dry.z });
  }

  campSpots.forEach((camp, idx) => {
    const guardIds: string[] = [];
    const danger = DANGER_SCALE[getDangerTier(zoneId, camp.x, camp.z)];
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
        band: zone.levelBand,

        hpScale: diff.hpMult * danger.hp,
        atkScale: diff.atkMult * danger.atk,
        speedScale: scaling.speedScale,
        cooldownScale: scaling.cooldownScale,
        rewardScale: scaling.rewardScale * danger.reward,

        xpScale: diff.rewardMult * danger.reward,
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
      isGold: Boolean(camp.gold),
      grantsKey: false,
      stoneReward: Math.round((camp.gold ? 115 : 65) * scaling.rewardScale * danger.reward),
      pillReward: camp.gold ? 2 : 1,
    });
    campChests.push({ chestId, guardIds });
  });

  // 2. Floating Sky Island Treasure Chests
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

  // 3. Mini-Bosses guarding secondary plateaus
  layout.miniBosses.forEach((mp, idx) => {
    enemySpawns.push({
      id: `z-${zoneId}-miniboss-${idx}`,
      kind: 'miniboss',
      zone: 'hall',
      x: mp.x,
      z: mp.z,
      band: zone.levelBand,

      hpScale: diff.hpMult,
      atkScale: diff.atkMult,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * 1.5,

      xpScale: diff.rewardMult,
      customName: `${zone.miniBossName} (${mp.place})`,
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
      band: zone.levelBand,

      hpScale: diff.hpMult,
      atkScale: diff.atkMult,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * 2.0,

      xpScale: diff.rewardMult,
      customName: zone.bossName,
      modelKeyOverride: zone.bossModel,
    });
  }

  // 5. Teleport Waypoints (Safe Central Camp + every plateau, strictly dry land!)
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

  // 6. Healing Shrines & Buff Altars (strictly on dry land!)
  layout.shrines.forEach(([x, z], i) => {
    const dry = nudgeToDryLand(x, z, 0.85);
    if (dry) shrines.push({ id: `z-${zoneId}-shrine-${i}`, x: dry.x, z: dry.z });
  });

  layout.altars.forEach((al, i) => {
    const dry = nudgeToDryLand(al.x, al.z, 0.85);
    if (dry) altars.push({ id: `z-${zoneId}-altar-${i}`, buffKind: al.buffKind, label: ALTAR_LABELS[al.buffKind], x: dry.x, z: dry.z });
  });

  // 7. Biome Environmental Hazards (strictly dry land, away from Safe Plaza & water!)
  layout.hazards.forEach(([x, z], i) => {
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
  // Supplies stand where people stop: beside camps and along the trails.
  const crateSpots: Array<{ x: number; z: number }> = [];
  campSpots.forEach((c, i) => {
    const a = i * 2.4;
    crateSpots.push({ x: c.x + Math.cos(a) * 11, z: c.z + Math.sin(a) * 11 });
    if (c.gold) crateSpots.push({ x: c.x + Math.cos(a + 0.3) * 12.5, z: c.z + Math.sin(a + 0.3) * 12.5 });
  });
  for (const path of layout.paths) {
    for (let i = 1; i < path.length - 1; i += 2) crateSpots.push({ x: path[i][0] + 5.5, z: path[i][1] + 4 });
  }
  crateSpots.forEach((c, i) => {
    if (!isStrictlyDry(c.x, c.z, 0.9)) return;
    destructibles.push({
      id: `z-${zoneId}-ds-${i}`,
      x: c.x,
      z: c.z,
      rotY: rng() * Math.PI * 2,
      propKey: i % 2 === 0 ? 'barrel_large_decorated' : 'crates_stacked',
      stoneReward: Math.round(16 * scaling.rewardScale),
    });
  });

  const findTrenchFloor = (x: number, z: number): { x: number; z: number } | null => {
    for (let ring = 0; ring <= 16; ring++) {
      for (let k = 0; k < Math.max(1, ring * 6); k++) {
        const a = (k / Math.max(1, ring * 6)) * Math.PI * 2;
        const nx = x + Math.cos(a) * ring * 6;
        const nz = z + Math.sin(a) * ring * 6;
        const h = getZoneTerrainHeight(zoneId, nx, nz);
        if (h > -3.5 && h < WATER_LEVEL - 0.8 && Math.hypot(nx, nz) < OPEN_ZONE_PLAYABLE_RADIUS - 40) return { x: nx, z: nz };
      }
    }
    return null;
  };

  const pois: PoiBlueprint[] = [];
  layout.pois.forEach((p, i) => {
    // Fire Valley caches lie on the trench floor on purpose: low tide uncovers them.
    const at = zoneId === 'volcanic_basin' && p.kind === 'mechanic' ? findTrenchFloor(p.x, p.z) : nudgeToDryLand(p.x, p.z, 0.9);
    if (!at) return;
    const id = `z-${zoneId}-poi-${i}`;
    pois.push({ id, kind: p.kind.startsWith('trial') ? 'trial' : p.kind, x: at.x, z: at.z });
    const danger = DANGER_SCALE[getDangerTier(zoneId, at.x, at.z)];
    if (p.kind === 'hidden_chest') {
      chests.push({
        id: `${id}-chest`,
        label: `Rương Ẩn · ${zone.name}`,
        x: at.x,
        z: at.z,
        rotY: i,
        isGold: true,
        grantsKey: false,
        stoneReward: Math.round(140 * scaling.rewardScale * danger.reward),
        pillReward: 2,
        hidden: true,
      });
    } else if (p.kind === 'rare_herb') {
      for (let g = 0; g < 2; g++) {
        const spot = nudgeToDryLand(at.x + (g ? 6 : -6), at.z + 5, 0.7) ?? at;
        enemySpawns.push({
          id: `${id}-guard-${g}`,
          kind: zone.mobPool[(i + g) % zone.mobPool.length],
          zone: 'hall',
          x: spot.x,
          z: spot.z,
          band: zone.levelBand,

          hpScale: diff.hpMult * danger.hp,
          atkScale: diff.atkMult * danger.atk,
          speedScale: scaling.speedScale,
          cooldownScale: scaling.cooldownScale,
          rewardScale: scaling.rewardScale * danger.reward,

          xpScale: diff.rewardMult * danger.reward,
          eliteAffix: g === 0 ? affixes[i % affixes.length] : undefined,
        });
      }
    }
  });

  // 9. The wilds: villages, camps, caches and landmarks beyond the hand-made heart.
  const villages = getZoneVillages(zoneId);
  for (const v of villages) {
    waypoints.push({ id: `wp-${v.id}`, regionId: zoneId, name: v.name.vi, x: v.x + 9, z: v.z + 9, unlockedByDefault: false });
    shrines.push({ id: `z-${zoneId}-shrine-v${v.index}`, x: v.x - 10, z: v.z - 9 });
  }
  const landmarks: LandmarkSpec[] = [...layout.landmarks];
  const spawn = (id: string, sx: number, sz: number, kindIndex: number, elite: boolean): void => {
    const { x, z } = (isFarZone(zoneId) && nudgeToDryLand(sx, sz, 0.7)) || { x: sx, z: sz };
    const danger = DANGER_SCALE[getDangerTier(zoneId, x, z)];
    enemySpawns.push({
      id,
      kind: zone.mobPool[kindIndex % zone.mobPool.length],
      zone: 'hall',
      x,
      z,
      band: zone.levelBand,

      hpScale: diff.hpMult * danger.hp,
      atkScale: diff.atkMult * danger.atk,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * danger.reward,

      xpScale: diff.rewardMult * danger.reward,
      eliteAffix: elite ? affixes[kindIndex % affixes.length] : undefined,
    });
  };
  const sites = getWildSites(zoneId);
  const activities = getSiteActivities(zoneId);
  const camps: CampBlueprint[] = [];
  const ashes: OpenZoneBlueprint['ashes'] = [];
  sites.forEach((site, i) => {
    const id = `z-${zoneId}-${site.id}`;
    const danger = DANGER_SCALE[getDangerTier(zoneId, site.x, site.z)];
    if (site.kind === 'landmark') {
      landmarks.push(wildLandmark(zoneId, site, landmarks.length - layout.landmarks.length));
      return;
    }
    const activity = activities.get(site.id)!;
    if (activity === 'dormant') {
      ashes.push({ x: site.x, z: site.z, roll: site.roll });
      return;
    }
    if (activity === 'trial') {
      pois.push({ id, kind: 'trial', x: site.x, z: site.z });
      return;
    }
    if (activity !== 'other') {
      const gold = site.kind === 'gold_camp';
      const count = gold ? 6 : Math.max(activity === 'feud' ? 4 : 3, 3 + Math.floor(site.roll * 3));
      const guardIds: string[] = [];
      for (let m = 0; m < count; m++) {
        // Two sides of a feud face each other across the camp.
        const a = activity === 'feud' ? site.roll * 6 + (m % 2) * Math.PI + (Math.floor(m / 2) - 0.5) * 0.5 : (m / count) * Math.PI * 2 + site.roll * 6;
        let d = activity === 'nest' && m === 0 ? 1.5 : 5 + (m % 2) * 2.2;
        // The shore may reach the edge of a camp: step in until the ground is dry.
        while (d > 1 && getZoneTerrainHeight(zoneId, site.x + Math.cos(a) * d, site.z + Math.sin(a) * d) < WATER_LEVEL + 0.7) d -= 1;
        guardIds.push(`${id}-m${m}`);
        spawn(`${id}-m${m}`, site.x + Math.cos(a) * d, site.z + Math.sin(a) * d, activity === 'feud' ? i + (m % 2) : i + m, m === 0 && (gold || activity === 'nest' || site.roll < 0.5));
        const foe = enemySpawns[enemySpawns.length - 1];
        if (activity === 'patrol' && m === 0) foe.patrolRadius = 13;
        if (activity === 'ambush') foe.held = true;
        if (activity === 'nest' && m === 0) Object.assign(foe, { bulk: 1.35, hpScale: foe.hpScale * 1.7, rewardScale: foe.rewardScale * 1.6 });
      }
      camps.push({ id, style: activity, x: site.x, z: site.z, foes: guardIds });
      // A treasure is guarded and a bait needs something in it; of the other camps two in five have a cache.
      if (gold || activity === 'hoard' || activity === 'ambush' || site.roll < 0.4) {
        chests.push({
          id: `${id}-chest`,
          label: gold ? `Rương Bảo Vật Hoang Dã · ${zone.name}` : 'Rương Trại Hoang',
          x: site.x,
          z: site.z,
          rotY: site.roll * 6,
          isGold: gold,
          grantsKey: false,
          stoneReward: Math.round((gold ? 125 : 60) * scaling.rewardScale * danger.reward),
          pillReward: gold ? 2 : 1,
        });
        campChests.push({ chestId: `${id}-chest`, guardIds });
      }
      return;
    }
    if (site.kind === 'miniboss') {
      enemySpawns.push({
        id,
        kind: 'miniboss',
        zone: 'hall',
        x: site.x,
        z: site.z,
        band: zone.levelBand,

        hpScale: diff.hpMult * danger.hp,
        atkScale: diff.atkMult * danger.atk,
        speedScale: scaling.speedScale,
        cooldownScale: scaling.cooldownScale,
        rewardScale: scaling.rewardScale * 1.5 * danger.reward,

        xpScale: diff.rewardMult * danger.reward,
        customName: `${zone.miniBossName} (Hoang Dã)`,
        modelKeyOverride: zone.miniBossModel,
      });
      return;
    }
    pois.push({ id, kind: site.kind as PoiKind, x: site.x, z: site.z });
    if (site.kind === 'hidden_chest') {
      chests.push({
        id: `${id}-chest`,
        label: `Rương Ẩn · ${zone.name}`,
        x: site.x,
        z: site.z,
        rotY: site.roll * 6,
        isGold: true,
        grantsKey: false,
        stoneReward: Math.round(140 * scaling.rewardScale * danger.reward),
        pillReward: 2,
        hidden: true,
      });
    } else if (site.kind === 'rare_herb') {
      for (let g = 0; g < 2; g++) spawn(`${id}-guard-${g}`, site.x + (g ? 6 : -6), site.z + 4, i + g, g === 0);
    }
  });

  placeTrials(zoneId, pois);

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
    camps,
    ashes,
    vistas: getVistaTowers(zoneId),
    landmarks,
    villages,
    pois,
    paths: [...layout.paths, ...getWildPaths(zoneId)],
    mapId: 0,
    difficulty,
    biome,
    layout: 'grand_expedition',
    layoutName: `${zone.name} · ${levelLabel(zone)}`,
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
