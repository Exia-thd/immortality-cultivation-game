import {
  AltarBlueprint,
  BiomeTheme,
  ChestBlueprint,
  DestructibleBlueprint,
  DungeonBlueprint,
  EnemySpawnBlueprint,
  getMapScaling,
  HazardBlueprint,
  mulberry32,
  ShrineBlueprint,
} from './dungeonGenerator';
import {
  BoxCollider2D,
  DifficultyId,
  EliteAffix,
  EnemyKind,
  HazardKind,
  MonsterModelKey,
} from './types';

export const OPEN_ZONE_HALF_SIZE = 800; // MASSIVE Genshin-scale 1,600m x 1,600m (2.56 km²!) per Open Zone!
export const OPEN_ZONE_PLAYABLE_RADIUS = 720;
export const WATER_LEVEL = -1.2;

export type OpenWorldRegionId =
  | 'sanctuary'
  | 'bamboo_forest'
  | 'peach_valley'
  | 'snow_peaks'
  | 'volcanic_basin'
  | 'thunder_ruins';

export type PortalCompassDir = 'N' | 'S' | 'E' | 'W';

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
  dungeonPortalPos: { x: number; z: number } | null;
  campChests: Array<{ chestId: string; guardIds: string[] }>;
}

export const OPEN_WORLD_REGIONS: readonly OpenWorldRegion[] = [
  {
    id: 'sanctuary',
    name: 'Thanh Vân Sơn Môn',
    subtitle: 'Thánh Địa Trung Tâm · 1,600×1,600m · 4 Cao Nguyên & 4 Tiên Đảo',
    tierLevel: 1,
    skyHex: 0x62b4e6,
    fogHex: 0x9ad7f5,
    fogDensity: 0.00145,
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
    subtitle: 'Đông Hải Trúc Lâm · 1,600×1,600m · Trúc Lâm Ma Tướng',
    tierLevel: 2,
    skyHex: 0x3b8c7c,
    fogHex: 0x65b8a6,
    fogDensity: 0.00175,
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
  },
  {
    id: 'peach_valley',
    name: 'Đào Hoa Tiên Cốc',
    subtitle: 'Tây Cốc Hoàng Hôn · 1,600×1,600m · Huyết Hầu Sơn Vương',
    tierLevel: 3,
    skyHex: 0xe39582,
    fogHex: 0xebb1a0,
    fogDensity: 0.00155,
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
  },
  {
    id: 'snow_peaks',
    name: 'Tuyết Lĩnh Băng Phong',
    subtitle: 'Bắc Cực Tuyết Sơn · 1,600×1,600m · Tuyết Sơn Ma Hoàng',
    tierLevel: 4,
    skyHex: 0x99c4e6,
    fogHex: 0xc4e2f7,
    fogDensity: 0.00165,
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
  },
  {
    id: 'volcanic_basin',
    name: 'Xích Diễm Hỏa Cốc',
    subtitle: 'Nam Cực Hỏa Ngục · 1,600×1,600m · Xích Viêm Ma Đế',
    tierLevel: 5,
    skyHex: 0x7a2b1d,
    fogHex: 0xa34332,
    fogDensity: 0.00185,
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
  },
  {
    id: 'thunder_ruins',
    name: 'Thái Cổ Lôi Đỉnh',
    subtitle: 'Đông Bắc Cổ Tích · 1,600×1,600m · Khô Mộc Yêu Vương',
    tierLevel: 6,
    skyHex: 0x3f2a66,
    fogHex: 0x5c4291,
    fogDensity: 0.00175,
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
  },
] as const;

export function getOpenWorldRegion(zoneId: OpenWorldRegionId): OpenWorldRegion {
  return OPEN_WORLD_REGIONS.find((r) => r.id === zoneId) ?? OPEN_WORLD_REGIONS[0];
}

export function isValidZoneId(id: string | undefined): id is OpenWorldRegionId {
  return OPEN_WORLD_REGIONS.some((r) => r.id === id);
}

const PORTAL_DIST = 640;
const ARRIVAL_DIST = 614;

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
    label: `${c.dirName} → ${dest.name}`,
    x: c.x,
    z: c.z,
    rotY: c.rotY,
    arrivalX: c.ax,
    arrivalZ: c.az,
    colorHex,
  };
}

/** Complete bidirectional portal graph connecting all 6 MASSIVE 1,600m x 1,600m Open Zones! */
export const ZONE_PORTALS: Record<OpenWorldRegionId, readonly ZonePortalBlueprint[]> = {
  sanctuary: [
    makePortal('sanctuary', 'bamboo_forest', 'E', 0x34d399),
    makePortal('sanctuary', 'peach_valley', 'W', 0xf472b6),
    makePortal('sanctuary', 'snow_peaks', 'N', 0x7dd3fc),
    makePortal('sanctuary', 'volcanic_basin', 'S', 0xf97316),
  ],
  bamboo_forest: [
    makePortal('bamboo_forest', 'sanctuary', 'W', 0x38bdf8),
    makePortal('bamboo_forest', 'thunder_ruins', 'N', 0xc084fc),
  ],
  peach_valley: [
    makePortal('peach_valley', 'sanctuary', 'E', 0x38bdf8),
    makePortal('peach_valley', 'volcanic_basin', 'S', 0xf97316),
  ],
  snow_peaks: [
    makePortal('snow_peaks', 'sanctuary', 'S', 0x38bdf8),
    makePortal('snow_peaks', 'thunder_ruins', 'E', 0xc084fc),
  ],
  volcanic_basin: [
    makePortal('volcanic_basin', 'sanctuary', 'N', 0x38bdf8),
    makePortal('volcanic_basin', 'peach_valley', 'W', 0xf472b6),
  ],
  thunder_ruins: [
    makePortal('thunder_ruins', 'bamboo_forest', 'S', 0x34d399),
    makePortal('thunder_ruins', 'snow_peaks', 'W', 0x7dd3fc),
  ],
};

/** 4 Elevated Scenic Mountain Plateaus / Temple Ridges inside each 1,600m x 1,600m Open Zone */
export function getZonePlateaus(zoneId: OpenWorldRegionId): PlateauSpec[] {
  const baseH = zoneId === 'snow_peaks' ? 28 : zoneId === 'thunder_ruins' ? 30 : 22;
  return [
    { id: `${zoneId}-plat-ne`, name: 'Đỉnh Vọng Vân (Đông Bắc)', x: 320, z: -310, radius: 68, height: baseH + 8 },
    { id: `${zoneId}-plat-nw`, name: 'Cổ Tự Bích Lĩnh (Tây Bắc)', x: -330, z: -290, radius: 66, height: baseH + 4 },
    { id: `${zoneId}-plat-se`, name: 'Linh Đài Thanh Phong (Đông Nam)', x: 310, z: 320, radius: 64, height: baseH },
    { id: `${zoneId}-plat-sw`, name: 'Tàn Tích Cổ Đạo (Tây Nam)', x: -320, z: 310, radius: 64, height: baseH + 6 },
  ];
}

/** 4 Walkable Xianxia Floating Sky Islands (Tiên Đảo Lơ Lửng!) reachable by Qinggong Flight! */
export function getZoneFloatingIslands(zoneId: OpenWorldRegionId): FloatingIslandSpec[] {
  const yOff = zoneId === 'snow_peaks' || zoneId === 'thunder_ruins' ? 10 : 0;
  return [
    { id: `${zoneId}-sky-1`, name: 'Tiên Đảo Bồng Lai · Đông', x: 195, z: -150, y: 38 + yOff, radius: 22 },
    { id: `${zoneId}-sky-2`, name: 'Tiên Đảo Huyền Hư · Tây', x: -210, z: 165, y: 46 + yOff, radius: 21 },
    { id: `${zoneId}-sky-3`, name: 'Tiên Đảo Cửu Tiêu · Bắc', x: -40, z: -385, y: 58 + yOff, radius: 24 },
    { id: `${zoneId}-sky-4`, name: 'Tiên Đảo Nam Hải · Nam', x: 140, z: 370, y: 48 + yOff, radius: 20 },
  ];
}

export function getZoneBridges(zoneId: OpenWorldRegionId): BridgeSpec[] {
  if (zoneId === 'thunder_ruins') return [];
  const off = zoneId === 'snow_peaks' ? 155 : 175;
  return [
    { id: `br-${zoneId}-e`, x: off, z: 0, rotY: 0, length: 30, width: 7.5 },
    { id: `br-${zoneId}-w`, x: -off, z: 0, rotY: 0, length: 30, width: 7.5 },
    { id: `br-${zoneId}-ne`, x: off + Math.sin(-300 * 0.0085) * 32, z: -300, rotY: 0, length: 30, width: 7.5 },
    { id: `br-${zoneId}-sw`, x: -off + Math.cos(300 * 0.0085) * 32, z: 300, rotY: 0, length: 30, width: 7.5 },
  ];
}

/** Distance from the sweeping Grand River Canyon / Magma Gorge running through a 1,600m zone */
export function getZoneRiverDistance(zoneId: OpenWorldRegionId, x: number, z: number): number {
  if (zoneId === 'thunder_ruins') return 999;
  if (Math.abs(z) > 610) return 999;
  const off = zoneId === 'snow_peaks' ? 155 : 175;
  const eastCurveX = off + Math.sin(z * 0.0085) * 32;
  const westCurveX = -off + Math.cos(z * 0.0085) * 32;
  return Math.min(Math.abs(x - eastCurveX), Math.abs(x - westCurveX));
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

/** Ridged multifractal peak helper for dramatic Liyue / Wuxia mountain spines */
function ridgedMountain(x: number, z: number, freq: number): number {
  const n1 = 1 - Math.abs(Math.sin(x * freq + Math.cos(z * freq * 0.85)));
  const n2 = 1 - Math.abs(Math.cos(z * freq * 1.15 - Math.sin(x * freq * 0.75)));
  return n1 * n1 * 0.6 + n2 * n2 * 0.4;
}

/**
 * Rich, dramatic Genshin-scale 3D terrain elevation for each 1,600m x 1,600m Open Zone!
 * Combines rolling valleys, sharp ridged mountain ranges (+18m..+56m), 4 elevated temple plateaus,
 * deep winding river canyons & scenic bridges, plus flat pads for Center Plaza & 4 Compass Portals.
 */
export function getZoneTerrainHeight(zoneId: OpenWorldRegionId, x: number, z: number): number {
  const distCenter = Math.hypot(x, z);
  const ridgeBig = ridgedMountain(x, z, 0.0068);
  const ridgeMed = ridgedMountain(x + 140, z - 95, 0.0145);

  let h = 0;
  switch (zoneId) {
    case 'sanctuary':
      h =
        Math.sin(x * 0.008) * Math.cos(z * 0.0075) * 6.5 +
        ridgeBig * 22.0 +
        ridgeMed * 5.2 -
        5.5;
      break;
    case 'bamboo_forest':
      h =
        Math.sin(x * 0.009 + 0.8) * Math.cos(z * 0.0085) * 8.5 +
        ridgeBig * 28.0 +
        ridgeMed * 6.8 -
        6.0;
      break;
    case 'peach_valley':
      h =
        Math.sin(x * 0.0072 - 0.5) * Math.sin(z * 0.0075) * 8.0 +
        ridgeBig * 24.0 +
        ridgeMed * 5.6 -
        5.2;
      break;
    case 'snow_peaks':
      h =
        4.0 +
        ridgeBig * 42.0 +
        ridgeMed * 10.5 +
        Math.sin(x * 0.009) * Math.cos(z * 0.009) * 7.0;
      break;
    case 'volcanic_basin': {
      // Colossal caldera ring + jagged volcanic spires!
      const caldera = Math.sin(Math.min(1, distCenter / 540) * Math.PI) * 18.0;
      h = caldera + ridgeBig * 26.0 + ridgeMed * 6.5 - 8.0;
      break;
    }
    case 'thunder_ruins': {
      // Towering stepped mountain sanctum + jagged thunder ridges
      const centerRise = Math.max(0, 1 - distCenter / 420);
      h = centerRise * centerRise * 16.0 + ridgeBig * 32.0 + ridgeMed * 8.0 - 4.0;
      break;
    }
  }

  // Keep broad compass highway corridors (N/S/E/W) smoothly traversable without steep cliffs blocking roads!
  const portals = ZONE_PORTALS[zoneId];
  let roadCorridor = 0;
  for (const p of portals) {
    const lenSq = p.x * p.x + p.z * p.z;
    if (lenSq < 1) continue;
    const t = Math.max(0, Math.min(1, (x * p.x + z * p.z) / lenSq));
    const dRoad = Math.hypot(x - p.x * t, z - p.z * t);
    if (dRoad < 36) {
      const f = 1 - dRoad / 36;
      roadCorridor = Math.max(roadCorridor, f * f * (3 - 2 * f));
    }
  }
  if (roadCorridor > 0.01) {
    const gentleRoadH = Math.sin(x * 0.006) * 2.2 + Math.cos(z * 0.006) * 2.2 + 1.2;
    h = h * (1 - roadCorridor * 0.85) + gentleRoadH * (roadCorridor * 0.85);
  }

  // 1. Blend 4 dramatic Elevated Temple Plateaus (+20m..+38m!) cleanly into the landscape
  const plateaus = getZonePlateaus(zoneId);
  for (const pl of plateaus) {
    const dp = Math.hypot(x - pl.x, z - pl.z);
    if (dp < pl.radius * 1.65) {
      const inner = pl.radius * 0.62;
      const t = Math.max(0, Math.min(1, (dp - inner) / (pl.radius * 1.03)));
      const smooth = 1 - t * t * (3 - 2 * t);
      h = h * (1 - smooth) + pl.height * smooth;
    }
  }

  // 2. Flatten Central Sanctuary / Boss Plaza cleanly (radius 48m)
  const centerFlatR = zoneId === 'sanctuary' ? 48 : 38;
  if (distCenter < centerFlatR) {
    const targetH = zoneId === 'thunder_ruins' ? 6.0 : zoneId === 'snow_peaks' ? 3.5 : 0.6;
    const t = Math.max(0, Math.min(1, (distCenter - centerFlatR * 0.58) / (centerFlatR * 0.42)));
    const smooth = t * t * (3 - 2 * t);
    h = targetH * (1 - smooth) + h * smooth;
  }

  // 3. Flatten pads around EVERY Zone Portal & arrival point
  for (const p of portals) {
    const dp = Math.hypot(x - p.x, z - p.z);
    if (dp < 42) {
      const t = Math.max(0, Math.min(1, (dp - 22) / 20));
      const smooth = t * t * (3 - 2 * t);
      h = 0.8 * (1 - smooth) + h * smooth;
    }
  }

  // 4. Carve deep winding River Canyon / Magma Gorge + keep 4 bridges level & dry
  const bridges = getZoneBridges(zoneId);
  const riverDist = getZoneRiverDistance(zoneId, x, z);
  const bridgeF = getBridgeFactor(bridges, x, z);
  if (riverDist < 22 && distCenter > 42) {
    const rt = 1 - riverDist / 22;
    const smoothR = rt * rt * (3 - 2 * rt);
    const riverBedY = WATER_LEVEL - 2.4;
    h = h * (1 - smoothR * (1 - bridgeF)) + riverBedY * (smoothR * (1 - bridgeF));
  }
  if (bridgeF > 0.05) {
    h = h * (1 - bridgeF) + 0.9 * bridgeF;
  }

  // 5. Monumental natural outer mountain ring rising beyond 720m playable border!
  if (distCenter > OPEN_ZONE_PLAYABLE_RADIUS - 26) {
    const rimT = Math.max(0, (distCenter - (OPEN_ZONE_PLAYABLE_RADIUS - 26)) / 68);
    h += rimT * rimT * 62;
  }

  return h;
}

/**
 * Computes the true walkable elevation at (x, z) given the player's current altitude:
 * Supports landing & walking directly on top of high Floating Sky Islands while
 * letting you fly freely UNDERNEATH them without snapping upward!
 */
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
 * Generates one massive Genshin-scale 1,600m x 1,600m dedicated Open Zone blueprint:
 * - 5 Unlockable Teleport Waypoints (Central Plaza + 4 Scenic Mountain Plateaus!)
 * - 4 Walkable Floating Sky Islands (each crowned with a Sky Treasure Chest!)
 * - 10 Monster Camps with Sealed Chests, 2 Plateau Mini-Bosses, 1 World Boss
 * - 6 Healing Shrines, 4 Buff Altars, 4 Bridges, and <= 5 native monster kinds for fast loading!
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

  // 1. 10 Monster Camps spread across valleys, roads, and mountain plateaus!
  const campSpots: Array<{ x: number; z: number; count: number; gold: boolean }> = [
    { x: 105, z: -85, count: 3, gold: false },
    { x: -110, z: -90, count: 3, gold: false },
    { x: 115, z: 95, count: 3, gold: false },
    { x: -115, z: 105, count: 3, gold: false },
    { x: 315, z: -295, count: 4, gold: true },  // NE Plateau Camp
    { x: -325, z: -275, count: 4, gold: true }, // NW Plateau Camp
    { x: 305, z: 305, count: 4, gold: true },   // SE Plateau Camp
    { x: -315, z: 295, count: 4, gold: true },  // SW Plateau Camp
    { x: 430, z: -60, count: 4, gold: false },  // East Foothills
    { x: -430, z: 65, count: 4, gold: true },   // West Foothills
  ];

  campSpots.forEach((camp, idx) => {
    const guardIds: string[] = [];
    for (let m = 0; m < camp.count; m++) {
      const ang = (m / camp.count) * Math.PI * 2 + idx * 0.5;
      const dist = 5.2 + (m % 2) * 2.4;
      const kind = zone.mobPool[(idx + m) % zone.mobPool.length];
      const isElite = m === 0 && (camp.gold || rng() < 0.45 + scaling.eliteChance);
      const id = `z-${zoneId}-c${idx}-m${m}`;
      guardIds.push(id);
      enemySpawns.push({
        id,
        kind,
        zone: 'hall',
        x: camp.x + Math.cos(ang) * dist,
        z: camp.z + Math.sin(ang) * dist,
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
      stoneReward: Math.round((camp.gold ? 110 : 60) * scaling.rewardScale),
      pillReward: camp.gold ? 2 : 1,
    });
    campChests.push({ chestId, guardIds });
  });

  // 2. 4 Floating Sky Island Treasure Chests (unsealed reward for Qinggong aerial exploration!)
  floatingIslands.forEach((isl, idx) => {
    chests.push({
      id: `z-${zoneId}-skychest-${idx}`,
      label: `✨ Rương Tiên Đảo · ${isl.name}`,
      x: isl.x,
      z: isl.z,
      rotY: idx * 1.1,
      isGold: true,
      grantsKey: false,
      stoneReward: Math.round(160 * scaling.rewardScale),
      pillReward: 3,
    });
  });

  // 3. 2 Scenic Mini-Bosses guarding elevated mountain plateaus!
  const miniPositions: Array<{ x: number; z: number; suffix: string }> = [
    { x: plateaus[0].x + 12, z: plateaus[0].z - 14, suffix: 'Đỉnh Đông Bắc' },
    { x: plateaus[3].x - 10, z: plateaus[3].z + 12, suffix: 'Cổ Đạo Tây Nam' },
  ];
  miniPositions.forEach((mp, idx) => {
    enemySpawns.push({
      id: `z-${zoneId}-miniboss-${idx}`,
      kind: 'miniboss',
      zone: 'hall',
      x: mp.x,
      z: mp.z,
      hpScale: scaling.hpScale * 1.2,
      atkScale: scaling.atkScale * 1.1,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * 1.5,
      customName: `${zone.miniBossName} (${mp.suffix})`,
      modelKeyOverride: zone.miniBossModel,
    });
  });

  // 4. Dedicated Zone World Boss (in all 5 adventure zones!)
  if (zone.bossName && zone.bossModel) {
    enemySpawns.push({
      id: `z-${zoneId}-worldboss`,
      kind: 'boss',
      zone: 'boss',
      x: 0,
      z: -12,
      hpScale: scaling.hpScale * 1.4,
      atkScale: scaling.atkScale * 1.18,
      speedScale: scaling.speedScale,
      cooldownScale: scaling.cooldownScale,
      rewardScale: scaling.rewardScale * 2.0,
      customName: zone.bossName,
      modelKeyOverride: zone.bossModel,
    });
  }

  // 5. 5 Teleport Waypoints across the 1,600m x 1,600m zone (1 Central + 4 Mountain Plateaus!)
  const waypoints: WaypointBlueprint[] = [
    {
      id: `wp-${zoneId}`,
      regionId: zoneId,
      name: `${zone.name} · Trung Tâm`,
      x: zoneId === 'sanctuary' ? 14 : 0,
      z: zoneId === 'sanctuary' ? 10 : 42,
      unlockedByDefault: true,
    },
    ...plateaus.map((pl, idx) => ({
      id: `wp-${zoneId}-p${idx + 1}`,
      regionId: zoneId,
      name: pl.name,
      x: pl.x - 16,
      z: pl.z + 16,
      unlockedByDefault: false,
    })),
  ];

  // 6. 6 Healing Shrines & 4 Buff Altars across valleys & ridges
  const shrineCoords: Array<[number, number]> = [
    [44, 48],
    [-48, -46],
    [255, -240],
    [-265, -220],
    [260, 245],
    [-255, 240],
  ];
  shrineCoords.forEach(([x, z], i) => shrines.push({ id: `z-${zoneId}-shrine-${i}`, x, z }));

  altars.push(
    { id: `z-${zoneId}-altar-atk`, buffKind: 'atk', label: 'Tế Đàn Kiếm Khí (+25% Công)', x: -42, z: 54 },
    { id: `z-${zoneId}-altar-spd`, buffKind: 'speed', label: 'Tế Đàn Khinh Công (+20% Tốc Độ)', x: 52, z: -50 },
    { id: `z-${zoneId}-altar-crit`, buffKind: 'crit', label: 'Tế Đàn Thiên Cơ (+25% Bạo Kích)', x: 350, z: 45 },
    { id: `z-${zoneId}-altar-atk2`, buffKind: 'atk', label: 'Tế Đàn Chiến Thần (+25% Công)', x: -350, z: -45 }
  );

  // 7. Biome Environmental Hazards
  const hazardCoords: Array<[number, number]> = [
    [76, -110],
    [-85, 115],
    [260, 95],
    [-270, -90],
  ];
  hazardCoords.forEach(([x, z], i) => {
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

  // 8. 28 Destructible Spirit Crates & Barrels
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2 + 0.25;
    const rad = 52 + (i % 5) * 105;
    const dx = Math.cos(ang) * rad;
    const dz = Math.sin(ang) * rad;
    if (getZoneRiverDistance(zoneId, dx, dz) < 26) continue;
    destructibles.push({
      id: `z-${zoneId}-ds-${i}`,
      x: dx,
      z: dz,
      rotY: rng() * Math.PI * 2,
      propKey: i % 2 === 0 ? 'barrel_large_decorated' : 'crates_stacked',
      stoneReward: Math.round(16 * scaling.rewardScale),
    });
  }

  const dungeonPortalPos = zoneId === 'sanctuary' ? { x: 0, z: -18 } : null;
  const elderPos = zoneId === 'sanctuary' ? { x: -8, z: -5 } : { x: 14, z: 42 };
  const playerSpawn = zoneId === 'sanctuary' ? { x: 0, z: 12 } : { x: 0, z: 50 };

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
    dungeonPortalPos,
    campChests,
    mapId: 0,
    difficulty,
    biome,
    layout: 'grand_expedition',
    layoutName: `${zone.name} · 1,600×1,600m`,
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
    elderPos,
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
