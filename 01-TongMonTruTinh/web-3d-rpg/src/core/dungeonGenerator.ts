import {
  AltarBuffKind,
  BoxCollider2D,
  DIFFICULTIES,
  DifficultyId,
  EliteAffix,
  EnemyKind,
  EnvironmentKind,
  HazardKind,
  LayoutArchetypeId,
  MonsterModelKey,
} from './types';

export const MAX_MAP_ID = 9999;
export const TILE_SIZE = 4;

export interface BiomeTheme {
  id: string;
  name: string;
  environment: EnvironmentKind;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  groundHex: number;
  pathHex: number;
  mountainHex: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  sunColorHex: number;
  sunIntensity: number;
  torchColorHex: number;
  bossTorchHex: number;
  weatherColorHex: number;
  weatherMode: 'fall' | 'rise' | 'float';
  hazardKind: HazardKind;
  bannerKey: 'banner_blue' | 'banner_red' | 'banner_yellow';
  floorMode: 'stone' | 'rocky' | 'grate_mix';
  treeStyle?: 'jade_bamboo' | 'peach_autumn' | 'snow_peaks' | 'mist_bamboo' | 'volcano_dead' | 'thunder_peak';
  mobPool: readonly EnemyKind[];
  miniBossModelKey: MonsterModelKey;
  bossModelKey: MonsterModelKey;
  minimapRoomColor: string;
  minimapBossColor: string;
  bossTitles: string[];
}

export const LAYOUT_ARCHETYPE_NAMES: Record<LayoutArchetypeId, string> = {
  serpentine: 'Mê Cung Chữ Chi',
  cross_sanctum: 'Đại Điện Tứ Phương',
  twin_paths: 'Song Kiều Cổ Lộ',
  colosseum: 'Đấu Trường Bát Quái',
  spiral_labyrinth: 'Vòng Xoáy U Minh',
  grand_expedition: 'Thập Nhị Liên Hoàn',
};

export const LAYOUT_ARCHETYPES: readonly LayoutArchetypeId[] = [
  'cross_sanctum',
  'serpentine',
  'twin_paths',
  'colosseum',
  'spiral_labyrinth',
  'grand_expedition',
] as const;

export const BIOMES: readonly BiomeTheme[] = [
  // 1. OUTDOOR: Thanh Vân Tiên Sơn (Map #1 default — bright Xianxia bamboo & pine peaks!)
  {
    id: 'thanh-van-tien-son',
    name: 'Thanh Vân Tiên Sơn',
    environment: 'outdoor',
    skyHex: 0x5ba8d8,
    fogHex: 0x7bc2e6,
    fogDensity: 0.0085,
    groundHex: 0x3b6e3c,
    pathHex: 0x9b927a,
    mountainHex: 0x3f6578,
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0x365314,
    sunColorHex: 0xfffbeb,
    sunIntensity: 1.45,
    torchColorHex: 0xffb347,
    bossTorchHex: 0xf43f5e,
    weatherColorHex: 0xfbcfe8,
    weatherMode: 'float',
    hazardKind: 'lightning_obelisk',
    bannerKey: 'banner_blue',
    floorMode: 'stone',
    treeStyle: 'jade_bamboo',
    mobPool: ['goblin', 'archer', 'paladin', 'goblin'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Pumpkinhulk',
    minimapRoomColor: '#1f5c3e',
    minimapBossColor: '#7f1d1d',
    bossTitles: ['Khô Mộc Yêu Vương', 'Thanh Vân Sơn Chủ', 'Thái Cổ Thụ Yêu'],
  },
  // 2. OUTDOOR: Đào Hoa Tiên Cốc (Warm Golden-Pink Sunset Peach Valley!)
  {
    id: 'dao-hoa-tien-coc',
    name: 'Đào Hoa Tiên Cốc',
    environment: 'outdoor',
    skyHex: 0xd98a7c,
    fogHex: 0xe29d8d,
    fogDensity: 0.009,
    groundHex: 0x5c7538,
    pathHex: 0xb09476,
    mountainHex: 0x6f4a5c,
    hemiSkyHex: 0xfde68a,
    hemiGroundHex: 0x4a3228,
    sunColorHex: 0xffedd5,
    sunIntensity: 1.38,
    torchColorHex: 0xf97316,
    bossTorchHex: 0xf43f5e,
    weatherColorHex: 0xf9a8d4,
    weatherMode: 'fall',
    hazardKind: 'flame_vent',
    bannerKey: 'banner_yellow',
    floorMode: 'rocky',
    treeStyle: 'peach_autumn',
    mobPool: ['goblin', 'ninja', 'archer', 'mage'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Maw',
    minimapRoomColor: '#6b3f36',
    minimapBossColor: '#881337',
    bossTitles: ['Đào Hoa Yêu Thú', 'Huyết Hầu Sơn Vương', 'Tàn Hoa Ma Tôn'],
  },
  // 3. DUNGEON: Huyết Sát Ma Quật
  {
    id: 'huyet-sat',
    name: 'Huyết Sát Ma Quật',
    environment: 'dungeon',
    skyHex: 0x1a0912,
    fogHex: 0x1a0912,
    fogDensity: 0.015,
    groundHex: 0x260910,
    pathHex: 0x3b121c,
    mountainHex: 0x260910,
    hemiSkyHex: 0xfca5a5,
    hemiGroundHex: 0x260910,
    sunColorHex: 0xfecdd3,
    sunIntensity: 1.0,
    torchColorHex: 0xf43f5e,
    bossTorchHex: 0xff2a55,
    weatherColorHex: 0xfb7185,
    weatherMode: 'rise',
    hazardKind: 'flame_vent',
    bannerKey: 'banner_red',
    floorMode: 'grate_mix',
    mobPool: ['minion', 'rogue', 'warrior', 'mage'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Demon',
    minimapRoomColor: '#451a2b',
    minimapBossColor: '#7f1d1d',
    bossTitles: ['Huyết Hải Ma Đế', 'Sát Lục Yêu Tôn', 'Cửu U Huyết Vương'],
  },
  // 4. OUTDOOR: Tuyết Sơn Băng Cốc (Snowy Mountain Peaks!)
  {
    id: 'tuyet-son-bang-coc',
    name: 'Tuyết Sơn Băng Cốc',
    environment: 'outdoor',
    skyHex: 0x89b4d4,
    fogHex: 0xa6cbe3,
    fogDensity: 0.0095,
    groundHex: 0xdbeafe,
    pathHex: 0x94a3b8,
    mountainHex: 0x64748b,
    hemiSkyHex: 0xf0f9ff,
    hemiGroundHex: 0x475569,
    sunColorHex: 0xe0f2fe,
    sunIntensity: 1.32,
    torchColorHex: 0x38bdf8,
    bossTorchHex: 0x22d3ee,
    weatherColorHex: 0xffffff,
    weatherMode: 'fall',
    hazardKind: 'frost_mire',
    bannerKey: 'banner_blue',
    floorMode: 'stone',
    treeStyle: 'snow_peaks',
    mobPool: ['archer', 'paladin', 'warrior', 'mutant'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Maw',
    minimapRoomColor: '#3b6482',
    minimapBossColor: '#1e3a8a',
    bossTitles: ['Tuyết Sơn Cự Thú', 'Hàn Băng Ma Hoàng', 'Băng Phách Yêu Tôn'],
  },
  // 5. OUTDOOR: U Lâm Trúc Hải (Misty Jade Bamboo Sea!)
  {
    id: 'u-lam-truc-hai',
    name: 'U Lâm Trúc Hải',
    environment: 'outdoor',
    skyHex: 0x265e54,
    fogHex: 0x2d6e62,
    fogDensity: 0.0115,
    groundHex: 0x254d38,
    pathHex: 0x6b7c68,
    mountainHex: 0x1e4038,
    hemiSkyHex: 0xa7f3d0,
    hemiGroundHex: 0x132a1e,
    sunColorHex: 0xd1fae5,
    sunIntensity: 1.22,
    torchColorHex: 0x34d399,
    bossTorchHex: 0x10b981,
    weatherColorHex: 0x6ee7b7,
    weatherMode: 'float',
    hazardKind: 'frost_mire',
    bannerKey: 'banner_blue',
    floorMode: 'rocky',
    treeStyle: 'mist_bamboo',
    mobPool: ['goblin', 'ninja', 'parasite', 'archer'],
    miniBossModelKey: 'Maw',
    bossModelKey: 'Pumpkinhulk',
    minimapRoomColor: '#14533d',
    minimapBossColor: '#064e3b',
    bossTitles: ['Trúc Hải Yêu Đế', 'Cổ Độc Thụ Vương', 'U Lâm Ma Chủ'],
  },
  // 6. DUNGEON: U Minh Băng Cung
  {
    id: 'bang-cung',
    name: 'U Minh Băng Cung',
    environment: 'dungeon',
    skyHex: 0x071826,
    fogHex: 0x071826,
    fogDensity: 0.014,
    groundHex: 0x0f293a,
    pathHex: 0x1e3a5f,
    mountainHex: 0x0f293a,
    hemiSkyHex: 0x67e8f9,
    hemiGroundHex: 0x0f293a,
    sunColorHex: 0xbae6fd,
    sunIntensity: 1.0,
    torchColorHex: 0x38bdf8,
    bossTorchHex: 0x22d3ee,
    weatherColorHex: 0xe0f2fe,
    weatherMode: 'fall',
    hazardKind: 'frost_mire',
    bannerKey: 'banner_blue',
    floorMode: 'stone',
    mobPool: ['minion', 'archer', 'paladin', 'mage'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Demon',
    minimapRoomColor: '#164e63',
    minimapBossColor: '#1e3a8a',
    bossTitles: ['Hàn Băng Yêu Thần', 'Tuyệt Đống Ma Tôn', 'Băng Phách Cốt Hoàng'],
  },
  // 7. OUTDOOR: Xích Diễm Hỏa Sơn (Volcanic Red Mountain Ridge!)
  {
    id: 'xich-diem-hoa-son',
    name: 'Xích Diễm Hỏa Sơn',
    environment: 'outdoor',
    skyHex: 0x5c1d14,
    fogHex: 0x6e2418,
    fogDensity: 0.011,
    groundHex: 0x3d2219,
    pathHex: 0x5c3a2b,
    mountainHex: 0x2c120d,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x331206,
    sunColorHex: 0xfed7aa,
    sunIntensity: 1.25,
    torchColorHex: 0xf97316,
    bossTorchHex: 0xef4444,
    weatherColorHex: 0xfb923c,
    weatherMode: 'rise',
    hazardKind: 'flame_vent',
    bannerKey: 'banner_red',
    floorMode: 'grate_mix',
    treeStyle: 'volcano_dead',
    mobPool: ['mutant', 'warrior', 'rogue', 'mage'],
    miniBossModelKey: 'Maw',
    bossModelKey: 'Demon',
    minimapRoomColor: '#6e2814',
    minimapBossColor: '#991b1b',
    bossTitles: ['Xích Viêm Ma Tôn', 'Hỏa Sơn Yêu Hoàng', 'Phần Thiên Cự Ma'],
  },
  // 8. OUTDOOR: Thiên Lôi Đỉnh Sơn (Stormy Violet Thunder Peak!)
  {
    id: 'thien-loi-dinh-son',
    name: 'Thiên Lôi Đỉnh Sơn',
    environment: 'outdoor',
    skyHex: 0x2c1b47,
    fogHex: 0x39225c,
    fogDensity: 0.011,
    groundHex: 0x2c253d,
    pathHex: 0x4c4263,
    mountainHex: 0x1e1333,
    hemiSkyHex: 0xd8b4fe,
    hemiGroundHex: 0x1e1036,
    sunColorHex: 0xe9d5ff,
    sunIntensity: 1.15,
    torchColorHex: 0xc084fc,
    bossTorchHex: 0xe879f9,
    weatherColorHex: 0xd8b4fe,
    weatherMode: 'float',
    hazardKind: 'lightning_obelisk',
    bannerKey: 'banner_yellow',
    floorMode: 'rocky',
    treeStyle: 'thunder_peak',
    mobPool: ['ninja', 'paladin', 'mutant', 'mage'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Maw',
    minimapRoomColor: '#4c1d95',
    minimapBossColor: '#701a75',
    bossTitles: ['Lôi Đỉnh Yêu Hoàng', 'Tử Tiêu Sơn Ma', 'Cửu Lôi Thú Vương'],
  },
  // 9. DUNGEON: Thiên Lôi Cấm Địa
  {
    id: 'thien-loi',
    name: 'Thiên Lôi Cấm Địa',
    environment: 'dungeon',
    skyHex: 0x130b26,
    fogHex: 0x130b26,
    fogDensity: 0.014,
    groundHex: 0x1e1036,
    pathHex: 0x3b0764,
    mountainHex: 0x1e1036,
    hemiSkyHex: 0xd8b4fe,
    hemiGroundHex: 0x1e1036,
    sunColorHex: 0xe9d5ff,
    sunIntensity: 1.0,
    torchColorHex: 0xc084fc,
    bossTorchHex: 0xe879f9,
    weatherColorHex: 0xd8b4fe,
    weatherMode: 'float',
    hazardKind: 'lightning_obelisk',
    bannerKey: 'banner_yellow',
    floorMode: 'rocky',
    mobPool: ['ninja', 'paladin', 'warrior', 'mage'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Demon',
    minimapRoomColor: '#3b0764',
    minimapBossColor: '#701a75',
    bossTitles: ['Lôi Kiếp Ma Đế', 'Tử Tiêu Yêu Tôn', 'Cửu Lôi Ma Vương'],
  },
  // 10. DUNGEON: Phần Thiên Hỏa Ngục
  {
    id: 'hoa-nguc',
    name: 'Phần Thiên Hỏa Ngục',
    environment: 'dungeon',
    skyHex: 0x1f0d06,
    fogHex: 0x1f0d06,
    fogDensity: 0.015,
    groundHex: 0x331206,
    pathHex: 0x5c210b,
    mountainHex: 0x331206,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x331206,
    sunColorHex: 0xffedd5,
    sunIntensity: 1.0,
    torchColorHex: 0xf97316,
    bossTorchHex: 0xef4444,
    weatherColorHex: 0xfb923c,
    weatherMode: 'rise',
    hazardKind: 'flame_vent',
    bannerKey: 'banner_red',
    floorMode: 'grate_mix',
    mobPool: ['mutant', 'warrior', 'rogue', 'mage'],
    miniBossModelKey: 'Maw',
    bossModelKey: 'Demon',
    minimapRoomColor: '#5c210b',
    minimapBossColor: '#991b1b',
    bossTitles: ['Viêm Ngục Ma Hoàng', 'Xích Viêm Yêu Tôn', 'Phần Thiên Quỷ Đế'],
  },
  // 11. DUNGEON: Hoàng Tuyền Mộ Địa
  {
    id: 'hoang-tuyen',
    name: 'Hoàng Tuyền Mộ Địa',
    environment: 'dungeon',
    skyHex: 0x071a14,
    fogHex: 0x071a14,
    fogDensity: 0.016,
    groundHex: 0x0d261c,
    pathHex: 0x14532d,
    mountainHex: 0x0d261c,
    hemiSkyHex: 0x6ee7b7,
    hemiGroundHex: 0x0d261c,
    sunColorHex: 0xd1fae5,
    sunIntensity: 1.0,
    torchColorHex: 0x10b981,
    bossTorchHex: 0x34d399,
    weatherColorHex: 0x6ee7b7,
    weatherMode: 'float',
    hazardKind: 'frost_mire',
    bannerKey: 'banner_blue',
    floorMode: 'rocky',
    mobPool: ['minion', 'parasite', 'rogue', 'mage'],
    miniBossModelKey: 'Brute',
    bossModelKey: 'Pumpkinhulk',
    minimapRoomColor: '#064e3b',
    minimapBossColor: '#14532d',
    bossTitles: ['Hoàng Tuyền Minh Vương', 'U Hồn Yêu Đế', 'Vạn Cốt Ma Tôn'],
  },
  // 12. DUNGEON: Hư Không Vô Tận
  {
    id: 'hu-khong',
    name: 'Hư Không Vô Tận',
    environment: 'dungeon',
    skyHex: 0x090617,
    fogHex: 0x090617,
    fogDensity: 0.014,
    groundHex: 0x1e1b4b,
    pathHex: 0x312e81,
    mountainHex: 0x1e1b4b,
    hemiSkyHex: 0x818cf8,
    hemiGroundHex: 0x1e1b4b,
    sunColorHex: 0xe0e7ff,
    sunIntensity: 1.0,
    torchColorHex: 0xec4899,
    bossTorchHex: 0x38bdf8,
    weatherColorHex: 0xa5b4fc,
    weatherMode: 'float',
    hazardKind: 'lightning_obelisk',
    bannerKey: 'banner_red',
    floorMode: 'grate_mix',
    mobPool: ['ninja', 'parasite', 'mutant', 'paladin', 'mage'],
    miniBossModelKey: 'Maw',
    bossModelKey: 'Demon',
    minimapRoomColor: '#312e81',
    minimapBossColor: '#831843',
    bossTitles: ['Hư Không Ma Đế', 'Vô Tận Yêu Thần', 'Hỗn Độn Tôn Giả'],
  },
] as const;

export function findNextMapByEnvironment(currentMapId: number, env: EnvironmentKind): number {
  const start = clampMapId(currentMapId);
  for (let offset = 1; offset <= BIOMES.length; offset++) {
    const candidate = ((start - 1 + offset) % MAX_MAP_ID) + 1;
    if (BIOMES[(candidate - 1) % BIOMES.length].environment === env) {
      return candidate;
    }
  }
  return start;
}

export type RoomRole =
  | 'hub'
  | 'combat'
  | 'bridge'
  | 'sanctum'
  | 'side_treasure'
  | 'miniboss'
  | 'boss';

export interface RoomDef {
  id: string;
  role: RoomRole;
  txMin: number;
  txMax: number;
  tzMin: number;
  tzMax: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  hasCenterPit?: boolean;
  pillars: Array<{ x: number; z: number }>;
}

export interface WallSegment {
  x: number;
  z: number;
  rotY: number;
  kind: 'wall' | 'wall_arched' | 'wall_cracked' | 'wall_doorway' | 'wall_gated';
  isOuter: boolean;
}

export interface ChestBlueprint {
  id: string;
  label: string;
  x: number;
  z: number;
  rotY: number;
  isGold: boolean;
  grantsKey: boolean;
  stoneReward: number;
  pillReward: number;
}

export interface HazardBlueprint {
  id: string;
  kind: HazardKind;
  x: number;
  z: number;
  radius: number;
  period: number;
  phase: number;
  damage: number;
}

export interface ShrineBlueprint {
  id: string;
  x: number;
  z: number;
}

export interface AltarBlueprint {
  id: string;
  buffKind: AltarBuffKind;
  label: string;
  x: number;
  z: number;
}

export interface DestructibleBlueprint {
  id: string;
  propKey: 'crates_stacked' | 'barrel_large_decorated';
  x: number;
  z: number;
  rotY: number;
  stoneReward: number;
}

export interface EnemySpawnBlueprint {
  id: string;
  kind: EnemyKind;
  zone: 'corridor' | 'hall' | 'boss';
  x: number;
  z: number;
  eliteAffix?: EliteAffix;
  customName?: string;
  modelKeyOverride?: MonsterModelKey;
  hpScale: number;
  atkScale: number;
  speedScale: number;
  cooldownScale: number;
  rewardScale: number;
}

export interface DungeonBlueprint {
  mapId: number;
  difficulty: DifficultyId;
  layout: LayoutArchetypeId;
  layoutName: string;
  biome: BiomeTheme;
  rooms: RoomDef[];
  wallSegments: WallSegment[];
  colliders: BoxCollider2D[];
  chests: ChestBlueprint[];
  hazards: HazardBlueprint[];
  shrines: ShrineBlueprint[];
  altars: AltarBlueprint[];
  destructibles: DestructibleBlueprint[];
  enemySpawns: EnemySpawnBlueprint[];
  playerSpawn: { x: number; z: number };
  elderPos: { x: number; z: number };
  bossGatePos: { x: number; z: number };
  bossGateRotY: number;
  bossBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  bossArenaMinZ: number;
  bossArenaMaxZ: number;
  portalPos: { x: number; z: number };
  corridorKillTarget: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/** Deterministic fast PRNG for reproducible 1..9999 procedural maps */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clampMapId(id: number): number {
  if (!Number.isFinite(id)) return 1;
  return Math.max(1, Math.min(MAX_MAP_ID, Math.floor(id)));
}

export function getMapScaling(mapId: number, difficulty: DifficultyId): {
  hpScale: number;
  atkScale: number;
  speedScale: number;
  cooldownScale: number;
  rewardScale: number;
  eliteChance: number;
} {
  const diff = DIFFICULTIES[difficulty];
  const floor = Math.max(0, mapId - 1);
  const floorHp = 1 + floor * 0.18 + Math.pow(floor, 1.25) * 0.045;
  const floorAtk = 1 + floor * 0.12 + Math.pow(floor, 1.15) * 0.03;
  const floorReward = 1 + floor * 0.22;
  const floorSpeed = Math.min(1.42, 1 + floor * 0.008);
  const floorCd = Math.max(0.55, 1 - floor * 0.006);

  return {
    hpScale: floorHp * diff.hpMult,
    atkScale: floorAtk * diff.atkMult,
    speedScale: Math.min(1.55, floorSpeed * diff.speedMult),
    cooldownScale: Math.max(0.45, floorCd * diff.cooldownMult),
    rewardScale: floorReward * diff.rewardMult,
    eliteChance: Math.min(0.85, 0.16 + floor * 0.025 + diff.eliteChanceBonus),
  };
}

const ALL_AFFIXES: readonly EliteAffix[] = ['cuong_bao', 'thiet_giap', 'toc_hanh', 'huyet_thuc'];

interface DoorSpec {
  tx1: number;
  tz1: number;
  tx2: number;
  tz2: number;
  isBossGate?: boolean;
}

interface RawRoomSpec {
  id: string;
  role: RoomRole;
  txMin: number;
  txMax: number;
  tzMin: number;
  tzMax: number;
  hasCenterPit?: boolean;
  isKeyVault?: boolean;
  hasShrine?: boolean;
  hasAltar?: boolean;
  hasHazards?: boolean;
}

function edgeKey(tx1: number, tz1: number, tx2: number, tz2: number): string {
  if (tx1 < tx2 || (tx1 === tx2 && tz1 < tz2)) {
    return `${tx1},${tz1}|${tx2},${tz2}`;
  }
  return `${tx2},${tz2}|${tx1},${tz1}`;
}

function tileKey(tx: number, tz: number): string {
  return `${tx},${tz}`;
}

function buildLayoutSpecs(
  layout: LayoutArchetypeId,
  mapId: number,
  rng: () => number
): { rawRooms: RawRoomSpec[]; doors: DoorSpec[] } {
  const mirrorX = rng() > 0.5 && layout !== 'cross_sanctum' && layout !== 'twin_paths';
  const swapWings = rng() > 0.5;
  const deepBonus = mapId >= 3;

  let rawRooms: RawRoomSpec[] = [];
  let doors: DoorSpec[] = [];

  if (layout === 'cross_sanctum') {
    rawRooms = [
      { id: 'room-hub', role: 'hub', txMin: -2, txMax: 2, tzMin: -1, tzMax: 2 },
      { id: 'room-entry', role: 'bridge', txMin: -1, txMax: 1, tzMin: -5, tzMax: -2, hasHazards: true },
      { id: 'room-sanctum', role: 'sanctum', txMin: -3, txMax: 3, tzMin: -11, tzMax: -6, hasCenterPit: true, hasHazards: true },
      { id: 'room-west-pass', role: 'bridge', txMin: -7, txMax: -4, tzMin: -10, tzMax: -8, hasHazards: true },
      {
        id: 'room-west-wing',
        role: swapWings ? 'side_treasure' : 'miniboss',
        txMin: -11,
        txMax: -8,
        tzMin: -11,
        tzMax: -7,
        isKeyVault: !swapWings,
        hasAltar: swapWings,
      },
      { id: 'room-east-pass', role: 'bridge', txMin: 4, txMax: 7, tzMin: -10, tzMax: -8, hasHazards: true },
      {
        id: 'room-east-wing',
        role: swapWings ? 'miniboss' : 'side_treasure',
        txMin: 8,
        txMax: 11,
        tzMin: -11,
        tzMax: -7,
        isKeyVault: swapWings,
        hasShrine: true,
        hasAltar: !swapWings,
      },
      { id: 'room-ante', role: 'combat', txMin: -2, txMax: 2, tzMin: -16, tzMax: -12, hasShrine: true },
      { id: 'room-boss', role: 'boss', txMin: -3, txMax: 3, tzMin: -22, tzMax: -17, hasCenterPit: true },
    ];
    doors = [
      { tx1: 0, tz1: -1, tx2: 0, tz2: -2 },
      { tx1: 0, tz1: -5, tx2: 0, tz2: -6 },
      { tx1: -3, tz1: -9, tx2: -4, tz2: -9 },
      { tx1: -7, tz1: -9, tx2: -8, tz2: -9 },
      { tx1: 3, tz1: -9, tx2: 4, tz2: -9 },
      { tx1: 7, tz1: -9, tx2: 8, tz2: -9 },
      { tx1: 0, tz1: -11, tx2: 0, tz2: -12 },
      { tx1: 0, tz1: -16, tx2: 0, tz2: -17, isBossGate: true },
    ];
  } else if (layout === 'serpentine') {
    rawRooms = [
      { id: 'room-hub', role: 'hub', txMin: -2, txMax: 2, tzMin: -1, tzMax: 2 },
      { id: 'room-c1', role: 'bridge', txMin: -1, txMax: 1, tzMin: -6, tzMax: -2, hasHazards: true },
      { id: 'room-c2', role: 'combat', txMin: 2, txMax: 6, tzMin: -7, tzMax: -3, hasAltar: true },
      { id: 'room-c3', role: 'sanctum', txMin: 3, txMax: 7, tzMin: -12, tzMax: -8, hasCenterPit: true, hasHazards: true },
      { id: 'room-mid', role: 'miniboss', txMin: -2, txMax: 2, tzMin: -13, tzMax: -9, hasShrine: true },
      { id: 'room-vault', role: 'side_treasure', txMin: -6, txMax: -3, tzMin: -12, tzMax: -10, isKeyVault: true },
      { id: 'room-preboss', role: 'combat', txMin: -2, txMax: 2, tzMin: -18, tzMax: -14, hasHazards: true },
      { id: 'room-boss', role: 'boss', txMin: -3, txMax: 3, tzMin: -24, tzMax: -19, hasCenterPit: true },
    ];
    doors = [
      { tx1: 0, tz1: -1, tx2: 0, tz2: -2 },
      { tx1: 1, tz1: -5, tx2: 2, tz2: -5 },
      { tx1: 5, tz1: -7, tx2: 5, tz2: -8 },
      { tx1: 3, tz1: -10, tx2: 2, tz2: -10 },
      { tx1: -2, tz1: -11, tx2: -3, tz2: -11 },
      { tx1: 0, tz1: -13, tx2: 0, tz2: -14 },
      { tx1: 0, tz1: -18, tx2: 0, tz2: -19, isBossGate: true },
    ];
    if (deepBonus) {
      rawRooms.push({ id: 'room-east-crypt', role: 'side_treasure', txMin: 8, txMax: 10, tzMin: -11, tzMax: -9, hasShrine: true });
      doors.push({ tx1: 7, tz1: -10, tx2: 8, tz2: -10 });
    }
  } else if (layout === 'twin_paths') {
    rawRooms = [
      { id: 'room-hub', role: 'hub', txMin: -2, txMax: 2, tzMin: -1, tzMax: 2 },
      { id: 'room-foyer', role: 'sanctum', txMin: -3, txMax: 3, tzMin: -5, tzMax: -2, hasAltar: true },
      { id: 'room-w1', role: 'combat', txMin: -7, txMax: -4, tzMin: -6, tzMax: -3 },
      { id: 'room-w2', role: 'bridge', txMin: -7, txMax: -4, tzMin: -12, tzMax: -7, hasHazards: true },
      {
        id: 'room-w3',
        role: swapWings ? 'side_treasure' : 'miniboss',
        txMin: -7,
        txMax: -4,
        tzMin: -17,
        tzMax: -13,
        isKeyVault: !swapWings,
      },
      { id: 'room-e1', role: 'combat', txMin: 4, txMax: 7, tzMin: -6, tzMax: -3 },
      { id: 'room-e2', role: 'bridge', txMin: 4, txMax: 7, tzMin: -12, tzMax: -7, hasHazards: true, hasShrine: true },
      {
        id: 'room-e3',
        role: swapWings ? 'miniboss' : 'side_treasure',
        txMin: 4,
        txMax: 7,
        tzMin: -17,
        tzMax: -13,
        isKeyVault: swapWings,
      },
      { id: 'room-merge', role: 'sanctum', txMin: -3, txMax: 3, tzMin: -18, tzMax: -14, hasShrine: true },
      { id: 'room-boss', role: 'boss', txMin: -3, txMax: 3, tzMin: -24, tzMax: -19, hasCenterPit: true },
    ];
    doors = [
      { tx1: 0, tz1: -1, tx2: 0, tz2: -2 },
      { tx1: -3, tz1: -4, tx2: -4, tz2: -4 },
      { tx1: -5, tz1: -6, tx2: -5, tz2: -7 },
      { tx1: -5, tz1: -12, tx2: -5, tz2: -13 },
      { tx1: -4, tz1: -15, tx2: -3, tz2: -15 },
      { tx1: 3, tz1: -4, tx2: 4, tz2: -4 },
      { tx1: 5, tz1: -6, tx2: 5, tz2: -7 },
      { tx1: 5, tz1: -12, tx2: 5, tz2: -13 },
      { tx1: 4, tz1: -15, tx2: 3, tz2: -15 },
      { tx1: 0, tz1: -18, tx2: 0, tz2: -19, isBossGate: true },
    ];
  } else if (layout === 'colosseum') {
    const keyEast = swapWings;
    rawRooms = [
      { id: 'room-hub', role: 'hub', txMin: -2, txMax: 2, tzMin: -1, tzMax: 2 },
      { id: 'room-tunnel', role: 'bridge', txMin: -1, txMax: 1, tzMin: -5, tzMax: -2 },
      { id: 'room-arena-1', role: 'sanctum', txMin: -4, txMax: 4, tzMin: -12, tzMax: -6, hasCenterPit: true, hasHazards: true },
      { id: 'room-wcrypt', role: 'side_treasure', txMin: -8, txMax: -5, tzMin: -10, tzMax: -8, hasShrine: true },
      { id: 'room-ecrypt', role: 'combat', txMin: 5, txMax: 8, tzMin: -10, tzMax: -8, hasAltar: true },
      { id: 'room-trial-bridge', role: 'bridge', txMin: -1, txMax: 1, tzMin: -16, tzMax: -13, hasHazards: true },
      { id: 'room-arena-2', role: 'miniboss', txMin: -4, txMax: 4, tzMin: -23, tzMax: -17, hasCenterPit: true, hasShrine: true },
      {
        id: 'room-key-vault',
        role: 'side_treasure',
        txMin: keyEast ? 5 : -8,
        txMax: keyEast ? 8 : -5,
        tzMin: -21,
        tzMax: -19,
        isKeyVault: true,
      },
      { id: 'room-boss', role: 'boss', txMin: -4, txMax: 4, tzMin: -30, tzMax: -24, hasCenterPit: true },
    ];
    doors = [
      { tx1: 0, tz1: -1, tx2: 0, tz2: -2 },
      { tx1: 0, tz1: -5, tx2: 0, tz2: -6 },
      { tx1: -4, tz1: -9, tx2: -5, tz2: -9 },
      { tx1: 4, tz1: -9, tx2: 5, tz2: -9 },
      { tx1: 0, tz1: -12, tx2: 0, tz2: -13 },
      { tx1: 0, tz1: -16, tx2: 0, tz2: -17 },
      keyEast ? { tx1: 4, tz1: -20, tx2: 5, tz2: -20 } : { tx1: -4, tz1: -20, tx2: -5, tz2: -20 },
      { tx1: 0, tz1: -23, tx2: 0, tz2: -24, isBossGate: true },
    ];
  } else if (layout === 'spiral_labyrinth') {
    rawRooms = [
      { id: 'room-hub', role: 'hub', txMin: -2, txMax: 2, tzMin: -1, tzMax: 2 },
      { id: 'room-s1', role: 'combat', txMin: -2, txMax: 2, tzMin: -6, tzMax: -2 },
      { id: 'room-s2', role: 'combat', txMin: 3, txMax: 7, tzMin: -6, tzMax: -2, hasHazards: true },
      { id: 'room-s3', role: 'bridge', txMin: 4, txMax: 7, tzMin: -12, tzMax: -7, hasAltar: true },
      { id: 'room-s4', role: 'sanctum', txMin: 3, txMax: 7, tzMin: -17, tzMax: -13, hasCenterPit: true, hasShrine: true },
      { id: 'room-s5', role: 'miniboss', txMin: -3, txMax: 2, tzMin: -17, tzMax: -14 },
      { id: 'room-s6', role: 'combat', txMin: -8, txMax: -4, tzMin: -17, tzMax: -12, hasHazards: true },
      { id: 'room-s7', role: 'side_treasure', txMin: -8, txMax: -4, tzMin: -11, tzMax: -7, isKeyVault: true },
      { id: 'room-inner', role: 'sanctum', txMin: -3, txMax: 2, tzMin: -13, tzMax: -8, hasShrine: true },
      { id: 'room-boss', role: 'boss', txMin: -3, txMax: 3, tzMin: -24, tzMax: -18, hasCenterPit: true },
    ];
    doors = [
      { tx1: 0, tz1: -1, tx2: 0, tz2: -2 },
      { tx1: 2, tz1: -4, tx2: 3, tz2: -4 },
      { tx1: 5, tz1: -6, tx2: 5, tz2: -7 },
      { tx1: 5, tz1: -12, tx2: 5, tz2: -13 },
      { tx1: 3, tz1: -15, tx2: 2, tz2: -15 },
      { tx1: -3, tz1: -15, tx2: -4, tz2: -15 },
      { tx1: -6, tz1: -12, tx2: -6, tz2: -11 },
      { tx1: -4, tz1: -9, tx2: -3, tz2: -9 },
      { tx1: 0, tz1: -13, tx2: 0, tz2: -14 }, // Direct shortcut from inner sanctum to miniboss & boss approach!
      { tx1: 0, tz1: -17, tx2: 0, tz2: -18, isBossGate: true },
    ];
  } else {
    // grand_expedition (11-12 chambers!)
    rawRooms = [
      { id: 'room-hub', role: 'hub', txMin: -2, txMax: 2, tzMin: -1, tzMax: 2 },
      { id: 'room-h1', role: 'combat', txMin: -2, txMax: 2, tzMin: -6, tzMax: -2 },
      { id: 'room-warm1', role: 'side_treasure', txMin: -6, txMax: -3, tzMin: -5, tzMax: -3, hasAltar: true },
      { id: 'room-b1', role: 'bridge', txMin: -1, txMax: 1, tzMin: -10, tzMax: -7, hasHazards: true },
      { id: 'room-plaza', role: 'sanctum', txMin: -3, txMax: 3, tzMin: -15, tzMax: -11, hasCenterPit: true, hasShrine: true },
      { id: 'room-earm2', role: 'miniboss', txMin: 4, txMax: 8, tzMin: -15, tzMax: -11 },
      { id: 'room-warm2', role: 'side_treasure', txMin: -8, txMax: -4, tzMin: -15, tzMax: -11, isKeyVault: true },
      { id: 'room-gauntlet', role: 'combat', txMin: -2, txMax: 2, tzMin: -21, tzMax: -16, hasHazards: true },
      { id: 'room-ealcove', role: 'side_treasure', txMin: 3, txMax: 6, tzMin: -20, tzMax: -18, hasShrine: true },
      { id: 'room-ante', role: 'combat', txMin: -2, txMax: 2, tzMin: -25, tzMax: -22, hasAltar: true },
      { id: 'room-boss', role: 'boss', txMin: -4, txMax: 4, tzMin: -32, tzMax: -26, hasCenterPit: true },
    ];
    doors = [
      { tx1: 0, tz1: -1, tx2: 0, tz2: -2 },
      { tx1: -2, tz1: -4, tx2: -3, tz2: -4 },
      { tx1: 0, tz1: -6, tx2: 0, tz2: -7 },
      { tx1: 0, tz1: -10, tx2: 0, tz2: -11 },
      { tx1: 3, tz1: -13, tx2: 4, tz2: -13 },
      { tx1: -3, tz1: -13, tx2: -4, tz2: -13 },
      { tx1: 0, tz1: -15, tx2: 0, tz2: -16 },
      { tx1: 2, tz1: -19, tx2: 3, tz2: -19 },
      { tx1: 0, tz1: -21, tx2: 0, tz2: -22 },
      { tx1: 0, tz1: -25, tx2: 0, tz2: -26, isBossGate: true },
    ];
  }

  if (mirrorX) {
    rawRooms = rawRooms.map((r) => ({
      ...r,
      txMin: -r.txMax,
      txMax: -r.txMin,
    }));
    doors = doors.map((d) => ({
      ...d,
      tx1: -d.tx1,
      tx2: -d.tx2,
    }));
  }

  return { rawRooms, doors };
}

export function generateDungeonBlueprint(rawMapId: number, difficulty: DifficultyId): DungeonBlueprint {
  const mapId = clampMapId(rawMapId);
  const rng = mulberry32(mapId * 2654435761 + 1013904223);
  const biome = BIOMES[(mapId - 1) % BIOMES.length];
  const layout = LAYOUT_ARCHETYPES[(mapId - 1) % LAYOUT_ARCHETYPES.length];
  const scale = getMapScaling(mapId, difficulty);

  const { rawRooms, doors } = buildLayoutSpecs(layout, mapId, rng);

  const rooms: RoomDef[] = [];
  const tileOwner = new Map<string, RoomDef>();
  const roomDoorWorldCenters = new Map<string, Array<{ x: number; z: number }>>();

  for (const spec of rawRooms) {
    const room: RoomDef = {
      id: spec.id,
      role: spec.role,
      txMin: spec.txMin,
      txMax: spec.txMax,
      tzMin: spec.tzMin,
      tzMax: spec.tzMax,
      minX: spec.txMin * TILE_SIZE - 2,
      maxX: spec.txMax * TILE_SIZE + 2,
      minZ: spec.tzMin * TILE_SIZE - 2,
      maxZ: spec.tzMax * TILE_SIZE + 2,
      hasCenterPit: spec.hasCenterPit,
      pillars: [],
    };
    rooms.push(room);
    roomDoorWorldCenters.set(room.id, []);
    for (let tx = room.txMin; tx <= room.txMax; tx++) {
      for (let tz = room.tzMin; tz <= room.tzMax; tz++) {
        tileOwner.set(tileKey(tx, tz), room);
      }
    }
  }

  // Register explicit doorways & locate Boss Gate
  const doorMap = new Map<string, DoorSpec>();
  let bossGatePos = { x: 0, z: -18 };
  let bossGateRotY = 0;

  for (const d of doors) {
    const ek = edgeKey(d.tx1, d.tz1, d.tx2, d.tz2);
    doorMap.set(ek, d);
    const wx = ((d.tx1 + d.tx2) * 0.5) * TILE_SIZE;
    const wz = ((d.tz1 + d.tz2) * 0.5) * TILE_SIZE;
    const r1 = tileOwner.get(tileKey(d.tx1, d.tz1));
    const r2 = tileOwner.get(tileKey(d.tx2, d.tz2));
    if (r1) roomDoorWorldCenters.get(r1.id)!.push({ x: wx, z: wz });
    if (r2) roomDoorWorldCenters.get(r2.id)!.push({ x: wx, z: wz });
    if (d.isBossGate) {
      bossGatePos = { x: wx, z: wz };
      bossGateRotY = d.tz1 === d.tz2 ? Math.PI / 2 : 0;
    } else if (r1 && r2) {
      // Automatically widen non-boss passages to 2 tiles (8m) whenever both rooms share an adjacent parallel edge!
      const isHorizEdge = d.tz1 !== d.tz2;
      const ox = isHorizEdge ? 1 : 0;
      const oz = isHorizEdge ? 0 : 1;
      for (const sign of [1, -1]) {
        const n1 = tileOwner.get(tileKey(d.tx1 + ox * sign, d.tz1 + oz * sign));
        const n2 = tileOwner.get(tileKey(d.tx2 + ox * sign, d.tz2 + oz * sign));
        if (n1 === r1 && n2 === r2) {
          const wideDoor: DoorSpec = {
            tx1: d.tx1 + ox * sign,
            tz1: d.tz1 + oz * sign,
            tx2: d.tx2 + ox * sign,
            tz2: d.tz2 + oz * sign,
          };
          doorMap.set(edgeKey(wideDoor.tx1, wideDoor.tz1, wideDoor.tx2, wideDoor.tz2), wideDoor);
          break;
        }
      }
    }
  }

  // Generate 1-to-1 WallSegments & Colliders strictly from Tile-Occupancy Boundaries!
  const wallSegments: WallSegment[] = [];
  const colliders: BoxCollider2D[] = [];
  const visitedEdges = new Set<string>();

  // Horizontal solid wall segments grouped by z*2 -> sorted list of tx
  const horizSolidByZ = new Map<number, number[]>();
  // Vertical solid wall segments grouped by x*2 -> sorted list of tz
  const vertSolidByX = new Map<number, number[]>();

  const pushHorizSolid = (z: number, tx: number) => {
    const k = Math.round(z * 2);
    let arr = horizSolidByZ.get(k);
    if (!arr) {
      arr = [];
      horizSolidByZ.set(k, arr);
    }
    arr.push(tx);
  };
  const pushVertSolid = (x: number, tz: number) => {
    const k = Math.round(x * 2);
    let arr = vertSolidByX.get(k);
    if (!arr) {
      arr = [];
      vertSolidByX.set(k, arr);
    }
    arr.push(tz);
  };

  const dirs: Array<{ dx: number; dz: number; rotY: number }> = [
    { dx: 0, dz: -1, rotY: 0 }, // North
    { dx: 0, dz: 1, rotY: 0 },  // South
    { dx: -1, dz: 0, rotY: Math.PI / 2 }, // West
    { dx: 1, dz: 0, rotY: Math.PI / 2 },  // East
  ];

  for (const r of rooms) {
    for (let tx = r.txMin; tx <= r.txMax; tx++) {
      for (let tz = r.tzMin; tz <= r.tzMax; tz++) {
        for (const dir of dirs) {
          const ntx = tx + dir.dx;
          const ntz = tz + dir.dz;
          const neighbor = tileOwner.get(tileKey(ntx, ntz));
          if (neighbor === r) continue; // Interior of same room

          const ek = edgeKey(tx, tz, ntx, ntz);
          if (visitedEdges.has(ek)) continue;
          visitedEdges.add(ek);

          const wx = (tx + dir.dx * 0.5) * TILE_SIZE;
          const wz = (tz + dir.dz * 0.5) * TILE_SIZE;
          const isOuter = !neighbor;
          const door = doorMap.get(ek);

          if (door) {
            if (door.isBossGate) {
              wallSegments.push({ x: wx, z: wz, rotY: dir.rotY, kind: 'wall_gated', isOuter: false });
              if (dir.rotY === 0) {
                colliders.push({
                  id: 'boss-gate',
                  minX: wx - 2.0,
                  maxX: wx + 2.0,
                  minZ: wz - 0.55,
                  maxZ: wz + 0.55,
                  active: true,
                  isGate: true,
                });
              } else {
                colliders.push({
                  id: 'boss-gate',
                  minX: wx - 0.55,
                  maxX: wx + 0.55,
                  minZ: wz - 2.0,
                  maxZ: wz + 2.0,
                  active: true,
                  isGate: true,
                });
              }
            } else {
              wallSegments.push({ x: wx, z: wz, rotY: dir.rotY, kind: 'wall_doorway', isOuter: false });
            }
          } else {
            const isCenterBossOrHub =
              (r.role === 'boss' || r.role === 'hub' || r.role === 'sanctum') &&
              Math.abs(tx - Math.round((r.txMin + r.txMax) * 0.5)) === 0 &&
              dir.rotY === 0;
            const kind: WallSegment['kind'] = isCenterBossOrHub
              ? 'wall_arched'
              : Math.abs(tx * 3 + tz * 5) % 3 === 0
                ? 'wall_cracked'
                : 'wall';
            wallSegments.push({ x: wx, z: wz, rotY: dir.rotY, kind, isOuter });
            if (dir.rotY === 0) {
              pushHorizSolid(wz, tx);
            } else {
              pushVertSolid(wx, tz);
            }
          }
        }
      }
    }
  }

  // Merge contiguous solid wall runs into crisp AABB colliders (zero corner snagging, zero doorway bleed!)
  let wallColIdx = 0;
  for (const [zHalf, txList] of horizSolidByZ.entries()) {
    const z = zHalf / 2;
    txList.sort((a, b) => a - b);
    let runStart = txList[0];
    let runEnd = txList[0];
    const flush = () => {
      wallColIdx++;
      colliders.push({
        id: `wall-h-${wallColIdx}`,
        minX: runStart * TILE_SIZE - 2.0,
        maxX: runEnd * TILE_SIZE + 2.0,
        minZ: z - 0.45,
        maxZ: z + 0.45,
        active: true,
      });
    };
    for (let i = 1; i < txList.length; i++) {
      if (txList[i] === runEnd + 1) {
        runEnd = txList[i];
      } else {
        flush();
        runStart = txList[i];
        runEnd = txList[i];
      }
    }
    flush();
  }

  for (const [xHalf, tzList] of vertSolidByX.entries()) {
    const x = xHalf / 2;
    tzList.sort((a, b) => a - b);
    let runStart = tzList[0];
    let runEnd = tzList[0];
    const flush = () => {
      wallColIdx++;
      colliders.push({
        id: `wall-v-${wallColIdx}`,
        minX: x - 0.45,
        maxX: x + 0.45,
        minZ: runStart * TILE_SIZE - 2.0,
        maxZ: runEnd * TILE_SIZE + 2.0,
        active: true,
      });
    };
    for (let i = 1; i < tzList.length; i++) {
      if (tzList[i] === runEnd + 1) {
        runEnd = tzList[i];
      } else {
        flush();
        runStart = tzList[i];
        runEnd = tzList[i];
      }
    }
    flush();
  }

  // Helper to verify safe placement away from doorways and existing obstacles
  const placedPoints: Array<{ x: number; z: number; r: number }> = [];
  const isSafeInRoom = (room: RoomDef, x: number, z: number, minDoorDist = 3.6, minPropDist = 2.4): boolean => {
    if (x < room.minX + 1.8 || x > room.maxX - 1.8 || z < room.minZ + 1.8 || z > room.maxZ - 1.8) {
      return false;
    }
    const rDoors = roomDoorWorldCenters.get(room.id) ?? [];
    for (const d of rDoors) {
      if (Math.hypot(x - d.x, z - d.z) < minDoorDist) return false;
    }
    for (const pt of placedPoints) {
      if (Math.hypot(x - pt.x, z - pt.z) < minPropDist + pt.r) return false;
    }
    return true;
  };

  // Reserve Hub Spawn & Elder area
  const playerSpawn = { x: 0, z: 5.0 };
  const elderPos = { x: 3.0, z: 1.5 };
  placedPoints.push({ x: playerSpawn.x, z: playerSpawn.z, r: 2.0 }, { x: elderPos.x, z: elderPos.z, r: 1.6 });

  // Place Room Pillars (varied architectural patterns, strictly clear of doors!)
  for (const r of rooms) {
    const wTiles = r.txMax - r.txMin + 1;
    const dTiles = r.tzMax - r.tzMin + 1;
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;

    const tryAddPillar = (px: number, pz: number) => {
      if (isSafeInRoom(r, px, pz, 3.8, 2.0)) {
        r.pillars.push({ x: px, z: pz });
        placedPoints.push({ x: px, z: pz, r: 1.1 });
        colliders.push({
          id: `${r.id}-pil-${r.pillars.length}`,
          minX: px - 0.78,
          maxX: px + 0.78,
          minZ: pz - 0.78,
          maxZ: pz + 0.78,
          active: true,
        });
      }
    };

    if (r.role === 'hub') {
      tryAddPillar(-5.5, -3.5);
      tryAddPillar(5.5, -3.5);
    } else if (r.role === 'boss' || r.role === 'sanctum') {
      const ox = Math.min(9.0, (r.maxX - r.minX) * 0.28);
      const oz = Math.min(6.0, (r.maxZ - r.minZ) * 0.26);
      tryAddPillar(cx - ox, cz - oz);
      tryAddPillar(cx + ox, cz - oz);
      tryAddPillar(cx - ox, cz + oz);
      tryAddPillar(cx + ox, cz + oz);
    } else if (wTiles >= 4 && dTiles >= 4) {
      const ox = (r.maxX - r.minX) * 0.25;
      const oz = (r.maxZ - r.minZ) * 0.25;
      if (rng() > 0.5) {
        tryAddPillar(cx - ox, cz - oz);
        tryAddPillar(cx + ox, cz + oz);
      } else {
        tryAddPillar(cx - ox, cz);
        tryAddPillar(cx + ox, cz);
      }
    }
  }

  // Alchemy table & crates colliders in Hub
  colliders.push({ id: 'hub-table', minX: 4.1, maxX: 6.3, minZ: -0.3, maxZ: 3.3, active: true });
  colliders.push({ id: 'hub-crates', minX: -8.8, maxX: -6.2, minZ: 1.2, maxZ: 7.2, active: true });

  // Place Chests, Shrines, Buff Altars, Environmental Hazards & Destructibles!
  const chests: ChestBlueprint[] = [];
  const shrines: ShrineBlueprint[] = [];
  const altars: AltarBlueprint[] = [];
  const hazards: HazardBlueprint[] = [];
  const destructibles: DestructibleBlueprint[] = [];
  const stoneBase = Math.round(26 * scale.rewardScale);

  // Starter Supply Chest in Hub
  chests.push({
    id: `m${mapId}-chest-hub`,
    label: `Rương Tiếp Tế Tầng ${mapId}`,
    x: -6.5,
    z: -1.5,
    rotY: Math.PI / 4,
    isGold: false,
    grantsKey: false,
    stoneReward: stoneBase,
    pillReward: 2,
  });
  placedPoints.push({ x: -6.5, z: -1.5, r: 1.4 });

  const ALTAR_CONFIGS: Array<{ kind: AltarBuffKind; label: string }> = [
    { kind: 'atk', label: 'Tế Đàn Kiếm Ý (+25% Công toàn tầng)' },
    { kind: 'crit', label: 'Tế Đàn Thiên Nhãn (+25% Chí Mạng toàn tầng)' },
    { kind: 'speed', label: 'Tế Đàn Phong Hành (+20% Tốc Độ & Hồi MP)' },
  ];

  let chestIdx = 0;
  let shrineIdx = 0;
  let altarIdx = 0;
  let hazardIdx = 0;
  let destrIdx = 0;

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    const spec = rawRooms[i];
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;

    if (spec.isKeyVault) {
      chests.push({
        id: `m${mapId}-chest-key`,
        label: `Rương Vàng Phong Ấn (Chìa Khóa Tầng ${mapId})`,
        x: cx,
        z: cz,
        rotY: 0,
        isGold: true,
        grantsKey: true,
        stoneReward: Math.round(stoneBase * 2.5),
        pillReward: 3,
      });
      placedPoints.push({ x: cx, z: cz, r: 1.8 });
    } else if (r.role === 'side_treasure' || r.role === 'miniboss' || (r.role === 'combat' && i % 2 === 1)) {
      const candidates = [
        { x: r.maxX - 2.3, z: cz, rotY: -Math.PI / 2 },
        { x: r.minX + 2.3, z: cz, rotY: Math.PI / 2 },
        { x: cx, z: r.minZ + 2.3, rotY: 0 },
      ];
      for (const c of candidates) {
        if (isSafeInRoom(r, c.x, c.z, 3.2, 1.8)) {
          chestIdx++;
          const isBonusGold = r.role === 'miniboss';
          chests.push({
            id: `m${mapId}-chest-${chestIdx}`,
            label: isBonusGold ? `Rương Chiến Lợi Tiểu Boss` : `Rương Bí Cảnh ${chestIdx}`,
            x: c.x,
            z: c.z,
            rotY: c.rotY,
            isGold: isBonusGold,
            grantsKey: false,
            stoneReward: Math.round(stoneBase * (isBonusGold ? 2.0 : 1.35)),
            pillReward: isBonusGold ? 3 : 2,
          });
          placedPoints.push({ x: c.x, z: c.z, r: 1.5 });
          break;
        }
      }
    }

    // Healing Spirit Shrines (Linh Tuyền)
    if (spec.hasShrine) {
      const shrineCandidates = [
        { x: cx, z: cz },
        { x: r.minX + 2.5, z: r.minZ + 2.5 },
        { x: r.maxX - 2.5, z: r.maxZ - 2.5 },
      ];
      for (const sc of shrineCandidates) {
        if (isSafeInRoom(r, sc.x, sc.z, 3.3, 1.8)) {
          shrineIdx++;
          shrines.push({ id: `m${mapId}-shrine-${shrineIdx}`, x: sc.x, z: sc.z });
          placedPoints.push({ x: sc.x, z: sc.z, r: 1.6 });
          break;
        }
      }
    }

    // Ancient Buff Altars (Tế Đàn Phong Ấn)
    if (spec.hasAltar) {
      const altarCandidates = [
        { x: cx, z: cz },
        { x: r.maxX - 2.6, z: r.minZ + 2.6 },
        { x: r.minX + 2.6, z: r.maxZ - 2.6 },
      ];
      for (const ac of altarCandidates) {
        if (isSafeInRoom(r, ac.x, ac.z, 3.3, 1.8)) {
          altarIdx++;
          const cfg = ALTAR_CONFIGS[(mapId + altarIdx) % ALTAR_CONFIGS.length];
          altars.push({
            id: `m${mapId}-altar-${altarIdx}`,
            buffKind: cfg.kind,
            label: cfg.label,
            x: ac.x,
            z: ac.z,
          });
          placedPoints.push({ x: ac.x, z: ac.z, r: 1.6 });
          break;
        }
      }
    }

    // Biome Environmental Hazards (Bẫy Ngũ Hành — damages BOTH player & enemies!)
    if (spec.hasHazards) {
      const hCount = r.role === 'sanctum' ? 2 : 1;
      for (let h = 0; h < hCount; h++) {
        const hx = hCount === 2 ? cx + (h === 0 ? -3.0 : 3.0) : cx;
        const hz = cz + (rng() - 0.5) * 2.0;
        if (isSafeInRoom(r, hx, hz, 3.2, 2.0)) {
          hazardIdx++;
          hazards.push({
            id: `m${mapId}-haz-${hazardIdx}`,
            kind: biome.hazardKind,
            x: hx,
            z: hz,
            radius: biome.hazardKind === 'frost_mire' ? 2.8 : 2.35,
            period: biome.hazardKind === 'flame_vent' ? 3.8 : 4.2,
            phase: rng() * Math.PI * 2,
            damage: Math.round(18 * scale.atkScale),
          });
          placedPoints.push({ x: hx, z: hz, r: 1.5 });
        }
      }
    }

    // Destructible Crates & Barrels in non-hub rooms
    if (r.role !== 'hub' && r.role !== 'boss') {
      const corners = [
        { x: r.minX + 2.0, z: r.maxZ - 2.0, prop: 'crates_stacked' as const },
        { x: r.maxX - 2.0, z: r.minZ + 2.0, prop: 'barrel_large_decorated' as const },
      ];
      for (const cn of corners) {
        if (isSafeInRoom(r, cn.x, cn.z, 3.0, 1.4)) {
          destrIdx++;
          destructibles.push({
            id: `m${mapId}-destr-${destrIdx}`,
            propKey: cn.prop,
            x: cn.x,
            z: cn.z,
            rotY: rng() * Math.PI,
            stoneReward: Math.max(8, Math.round(10 * scale.rewardScale)),
          });
          placedPoints.push({ x: cn.x, z: cn.z, r: 1.0 });
        }
      }
    }
  }

  // Spawn Enemies from Biome-Specific Monster Ecosystem (12 diverse monster archetypes!)
  const enemySpawns: EnemySpawnBlueprint[] = [];
  const pickMobKind = (_roomIdx: number): EnemyKind => {
    const pool = biome.mobPool;
    return pool[Math.floor(rng() * pool.length)];
  };

  let mobCounter = 0;
  const spawnPackInRoom = (room: RoomDef, count: number, roomIdx: number, forceElite = false) => {
    const padX = Math.max(2.2, (room.maxX - room.minX) * 0.2);
    const padZ = Math.max(2.2, (room.maxZ - room.minZ) * 0.2);
    for (let k = 0; k < count; k++) {
      mobCounter++;
      let ex = (room.minX + room.maxX) * 0.5;
      let ez = (room.minZ + room.maxZ) * 0.5;
      for (let attempt = 0; attempt < 8; attempt++) {
        const tx = room.minX + padX + rng() * Math.max(1, room.maxX - room.minX - padX * 2);
        const tz = room.minZ + padZ + rng() * Math.max(1, room.maxZ - room.minZ - padZ * 2);
        const hitsPillar = room.pillars.some((p) => Math.hypot(tx - p.x, tz - p.z) < 1.8);
        if (!hitsPillar) {
          ex = tx;
          ez = tz;
          break;
        }
      }
      const kind = pickMobKind(roomIdx);
      const isElite = forceElite || rng() < scale.eliteChance;
      const affix = isElite ? ALL_AFFIXES[Math.floor(rng() * ALL_AFFIXES.length)] : undefined;

      enemySpawns.push({
        id: `m${mapId}-e-${mobCounter}`,
        kind,
        zone: roomIdx <= 2 ? 'corridor' : 'hall',
        x: ex,
        z: ez,
        eliteAffix: affix,
        hpScale: scale.hpScale,
        atkScale: scale.atkScale,
        speedScale: scale.speedScale,
        cooldownScale: scale.cooldownScale,
        rewardScale: scale.rewardScale,
      });
    }
  };

  const bossRoom = rooms.find((r) => r.role === 'boss')!;
  const bossMidX = (bossRoom.minX + bossRoom.maxX) * 0.5;
  const bossMidZ = (bossRoom.minZ + bossRoom.maxZ) * 0.5;

  rooms.forEach((r, idx) => {
    if (r.role === 'hub' || r.role === 'boss') return;
    if (r.role === 'miniboss') {
      mobCounter++;
      enemySpawns.push({
        id: `m${mapId}-miniboss-${mobCounter}`,
        kind: 'miniboss',
        zone: 'hall',
        x: (r.minX + r.maxX) * 0.5,
        z: (r.minZ + r.maxZ) * 0.5,
        customName: `Thủ Lĩnh · ${biome.bossTitles[idx % biome.bossTitles.length]} (Ảnh)`,
        modelKeyOverride: biome.miniBossModelKey,
        hpScale: scale.hpScale,
        atkScale: scale.atkScale,
        speedScale: scale.speedScale,
        cooldownScale: scale.cooldownScale,
        rewardScale: scale.rewardScale,
      });
      spawnPackInRoom(r, 2, idx, false);
    } else if (r.role === 'side_treasure') {
      spawnPackInRoom(r, 2, idx, true);
    } else if (r.role === 'bridge') {
      spawnPackInRoom(r, 2 + (difficulty === 'dia_nguc' ? 1 : 0), idx, false);
    } else if (r.role === 'sanctum') {
      spawnPackInRoom(r, 4 + (difficulty === 'dia_nguc' ? 1 : 0), idx, false);
    } else {
      const basePack = 3 + Math.min(2, Math.floor((mapId - 1) / 5)) + (difficulty === 'dia_nguc' ? 1 : 0);
      spawnPackInRoom(r, basePack, idx, false);
    }
  });

  // Final Map Boss in Boss Arena (with biome-specific Boss 3D model!)
  const bossTitle = biome.bossTitles[Math.floor(rng() * biome.bossTitles.length)];
  enemySpawns.push({
    id: `m${mapId}-boss`,
    kind: 'boss',
    zone: 'boss',
    x: bossMidX,
    z: bossMidZ - 1.5,
    customName: `Tầng ${mapId} · ${bossTitle}`,
    modelKeyOverride: biome.bossModelKey,
    hpScale: scale.hpScale,
    atkScale: scale.atkScale,
    speedScale: scale.speedScale,
    cooldownScale: scale.cooldownScale,
    rewardScale: scale.rewardScale,
  });

  // Compute overall world bounding box for auto-scaling Minimap
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const r of rooms) {
    if (r.minX < minX) minX = r.minX;
    if (r.maxX > maxX) maxX = r.maxX;
    if (r.minZ < minZ) minZ = r.minZ;
    if (r.maxZ > maxZ) maxZ = r.maxZ;
  }

  return {
    mapId,
    difficulty,
    layout,
    layoutName: LAYOUT_ARCHETYPE_NAMES[layout],
    biome,
    rooms,
    wallSegments,
    colliders,
    chests,
    hazards,
    shrines,
    altars,
    destructibles,
    enemySpawns,
    playerSpawn,
    elderPos,
    bossGatePos,
    bossGateRotY,
    bossBounds: {
      minX: bossRoom.minX,
      maxX: bossRoom.maxX,
      minZ: bossRoom.minZ,
      maxZ: bossRoom.maxZ,
    },
    bossArenaMinZ: bossRoom.minZ,
    bossArenaMaxZ: bossRoom.maxZ,
    portalPos: { x: bossMidX, z: bossRoom.minZ + 3.2 },
    corridorKillTarget: Math.min(12, Math.max(5, Math.floor(mobCounter * 0.35))),
    bounds: { minX: minX - 2, maxX: maxX + 2, minZ: minZ - 2, maxZ: maxZ + 2 },
  };
}
