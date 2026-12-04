export type ElementType = 'Kim' | 'Moc' | 'Thuy' | 'Hoa' | 'Tho' | 'Loi' | 'Ma';

export type HeroClassId = 'KiemTu' | 'PhapTu' | 'AnhTu';

export type RealmIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DifficultyId = 'pham_nhan' | 'tu_la' | 'dia_nguc';

export type EliteAffix = 'cuong_bao' | 'thiet_giap' | 'toc_hanh' | 'huyet_thuc';

export type LayoutArchetypeId =
  | 'serpentine'
  | 'cross_sanctum'
  | 'twin_paths'
  | 'colosseum'
  | 'spiral_labyrinth'
  | 'grand_expedition';

export type HazardKind = 'flame_vent' | 'lightning_obelisk' | 'frost_mire';

export type AltarBuffKind = 'atk' | 'crit' | 'speed';

export type EnvironmentKind = 'outdoor' | 'dungeon';

export type HeroModelKey =
  | 'VrmJkLong'
  | 'VrmJkBob'
  | 'VrmJkSavi'
  | 'VrmChina'
  | 'VrmXianYi'
  | 'VrmBattle'
  | 'VRoid'
  | 'Brunette'
  | 'Akai';

export type MonsterModelKey =
  | 'SkeletonZombie'
  | 'Vampire'
  | 'Warrok'
  | 'Demon'
  | 'Goblin'
  | 'Ninja'
  | 'Archer'
  | 'Paladin'
  | 'Wizard'
  | 'Parasite'
  | 'Mutant'
  | 'Maw'
  | 'Pumpkinhulk'
  | 'Brute';

/** 0 = Tĩnh Đao (Base Hengdao), 1 = Nhị Giải (Hỏa Lôi Trảm Yêu), 2 = Chung Giải (Huyết Nguyệt Cự Đao) */
export type BladeForm = 0 | 1 | 2;

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  description: string;
  hpMult: number;
  atkMult: number;
  speedMult: number;
  cooldownMult: number;
  eliteChanceBonus: number;
  rewardMult: number;
  colorCss: string;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  pham_nhan: {
    id: 'pham_nhan',
    label: 'Phàm Nhân',
    description: 'Tiêu chuẩn — phù hợp làm quen combo Hoành Đao & cơ chế né đòn.',
    hpMult: 1.0,
    atkMult: 1.0,
    speedMult: 1.0,
    cooldownMult: 1.0,
    eliteChanceBonus: 0,
    rewardMult: 1.0,
    colorCss: '#34d399',
  },
  tu_la: {
    id: 'tu_la',
    label: 'Tu La (Khó)',
    description: 'Quái trâu & đánh đau hơn 45%, AI hung hãn, nhiều quái Tinh Anh (+35% thưởng).',
    hpMult: 1.45,
    atkMult: 1.4,
    speedMult: 1.15,
    cooldownMult: 0.82,
    eliteChanceBonus: 0.22,
    rewardMult: 1.35,
    colorCss: '#f97316',
  },
  dia_nguc: {
    id: 'dia_nguc',
    label: 'Địa Ngục · Trảm Yêu',
    description: 'Cực khó — Quái 2.15x HP/Công, Boss xả đạn xoắn ốc + đa vòng sét (+80% thưởng)!',
    hpMult: 2.15,
    atkMult: 1.95,
    speedMult: 1.28,
    cooldownMult: 0.68,
    eliteChanceBonus: 0.42,
    rewardMult: 1.8,
    colorCss: '#f43f5e',
  },
};

export interface EliteAffixConfig {
  id: EliteAffix;
  label: string;
  colorHex: number;
  hpMult: number;
  atkMult: number;
  speedMult: number;
  lifesteal: number;
}

export const ELITE_AFFIXES: Record<EliteAffix, EliteAffixConfig> = {
  cuong_bao: { id: 'cuong_bao', label: 'Cuồng Bạo', colorHex: 0xef4444, hpMult: 1.25, atkMult: 1.48, speedMult: 1.08, lifesteal: 0 },
  thiet_giap: { id: 'thiet_giap', label: 'Thiết Giáp', colorHex: 0xfbbf24, hpMult: 1.65, atkMult: 1.15, speedMult: 0.96, lifesteal: 0 },
  toc_hanh: { id: 'toc_hanh', label: 'Tốc Hành', colorHex: 0x22d3ee, hpMult: 1.2, atkMult: 1.2, speedMult: 1.38, lifesteal: 0 },
  huyet_thuc: { id: 'huyet_thuc', label: 'Huyết Thực', colorHex: 0xc084fc, hpMult: 1.35, atkMult: 1.28, speedMult: 1.1, lifesteal: 0.35 },
};

export interface BladeFormConfig {
  form: BladeForm;
  name: string;
  shortTitle: string;
  minSpirit: number;
  drainPerSec: number;
  damageMultiplier: number;
  rangeBonus: number;
  lifeStealRatio: number;
  waveEveryHit: boolean;
  waveOnFinisher: boolean;
  colorHex: number;
  colorCss: string;
}

export const BLADE_FORMS: readonly BladeFormConfig[] = [
  {
    form: 0,
    name: 'Tĩnh Đao · Thanh Phong Hoành Đao',
    shortTitle: 'Tĩnh Đao',
    minSpirit: 0,
    drainPerSec: 0,
    damageMultiplier: 1.0,
    rangeBonus: 0,
    lifeStealRatio: 0,
    waveEveryHit: false,
    waveOnFinisher: false,
    colorHex: 0x38bdf8,
    colorCss: '#38bdf8',
  },
  {
    form: 1,
    name: 'Nhị Giải · Hỏa Lôi Trảm Yêu Đao',
    shortTitle: 'Nhị Giải · Trảm Yêu',
    minSpirit: 35,
    drainPerSec: 5.0,
    damageMultiplier: 1.32,
    rangeBonus: 1.15,
    lifeStealRatio: 0.05,
    waveEveryHit: false,
    waveOnFinisher: true,
    colorHex: 0xf97316,
    colorCss: '#f97316',
  },
  {
    form: 2,
    name: 'Chung Giải · Huyết Nguyệt Trảm Ma Cự Đao',
    shortTitle: 'Chung Giải · Cự Đao',
    minSpirit: 80,
    drainPerSec: 11.0,
    damageMultiplier: 1.75,
    rangeBonus: 2.0,
    lifeStealRatio: 0.12,
    waveEveryHit: true,
    waveOnFinisher: true,
    colorHex: 0xf43f5e,
    colorCss: '#f43f5e',
  },
] as const;

export interface SkillDefinition {
  slot: 1 | 2 | 3;
  id: string;
  name: string;
  description: string;
  element: ElementType;
  mpCost: number;
  cooldown: number;
  damageMultiplier: number;
  range: number;
  radius: number;
  kind:
    | 'aoe_self'
    | 'projectile_aoe'
    | 'lightning_strike'
    | 'dash_slash'
    | 'heal_buff'
    | 'shield_buff'
    | 'fan_projectiles'
    | 'sword_rain';
  colorHex: number;
  icon: string;
}

export interface HeroClassDefinition {
  id: HeroClassId;
  title: string;
  heroName: string;
  element: ElementType;
  modelKey: HeroModelKey;
  roleSummary: string;
  baseHp: number;
  baseMp: number;
  baseAttack: number;
  baseDefense: number;
  moveSpeed: number;
  critChance: number;
  basicAttackRange: number;
  basicAttackIsRanged: boolean;
  basicAttackCooldown: number;
  accentColor: string;
  skills: [SkillDefinition, SkillDefinition, SkillDefinition];
}

export interface RealmDefinition {
  index: RealmIndex;
  name: string;
  minLevel: number;
  stoneCost: number;
  powerMultiplier: number;
  bonusHp: number;
  bonusMp: number;
  auraColor: number;
}

export interface PlayerState {
  classId: HeroClassId;
  difficulty: DifficultyId;
  currentMapId: number;
  currentZoneId?: string;
  highestMapCleared: number;
  level: number;
  xp: number;
  xpToNext: number;
  realmIndex: RealmIndex;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  bladeSpirit: number;
  bladeForm: BladeForm;
  spiritStones: number;
  pills: number;
  hasBossKey: boolean;
  shieldTimer: number;
  hasteTimer: number;
  defeatedEnemies: number;
  openedChests: string[];
  bossDefeated: boolean;
}

export type EnemyKind =
  | 'minion'
  | 'goblin'
  | 'rogue'
  | 'ninja'
  | 'archer'
  | 'warrior'
  | 'paladin'
  | 'mage'
  | 'parasite'
  | 'mutant'
  | 'miniboss'
  | 'boss';

export interface EnemyArchetype {
  kind: EnemyKind;
  name: string;
  modelKey: MonsterModelKey;
  element: ElementType;
  targetHeight: number;
  maxHp: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  windupTime: number;
  isRanged: boolean;
  xpReward: number;
  stoneReward: number;
  isMiniBoss?: boolean;
  isBoss?: boolean;
}

export type QuestStepId =
  | 'talk_elder'
  | 'clear_corridor'
  | 'find_key'
  | 'enter_boss_arena'
  | 'defeat_boss'
  | 'victory';

export interface QuestState {
  step: QuestStepId;
  corridorKills: number;
  corridorTarget: number;
  hasKey: boolean;
  gateUnlocked: boolean;
  bossDefeated: boolean;
}

export interface BoxCollider2D {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  active: boolean;
  isGate?: boolean;
}

export interface SaveDataV1 {
  version: 1;
  savedAt: string;
  player: PlayerState;
  quest: QuestState;
}

export const REALMS: readonly RealmDefinition[] = [
  { index: 0, name: 'Luyện Khí', minLevel: 1, stoneCost: 0, powerMultiplier: 1.0, bonusHp: 0, bonusMp: 0, auraColor: 0x38bdf8 },
  { index: 1, name: 'Trúc Cơ', minLevel: 2, stoneCost: 35, powerMultiplier: 1.35, bonusHp: 55, bonusMp: 28, auraColor: 0x34d399 },
  { index: 2, name: 'Kim Đan', minLevel: 4, stoneCost: 85, powerMultiplier: 1.8, bonusHp: 125, bonusMp: 60, auraColor: 0xfbbf24 },
  { index: 3, name: 'Nguyên Anh', minLevel: 6, stoneCost: 150, powerMultiplier: 2.35, bonusHp: 220, bonusMp: 100, auraColor: 0xc084fc },
  { index: 4, name: 'Hóa Thần', minLevel: 9, stoneCost: 260, powerMultiplier: 3.1, bonusHp: 360, bonusMp: 155, auraColor: 0xf43f5e },
  { index: 5, name: 'Hợp Thể', minLevel: 13, stoneCost: 420, powerMultiplier: 4.2, bonusHp: 560, bonusMp: 230, auraColor: 0xf97316 },
  { index: 6, name: 'Đại Thừa', minLevel: 18, stoneCost: 680, powerMultiplier: 5.8, bonusHp: 850, bonusMp: 330, auraColor: 0x22d3ee },
  { index: 7, name: 'Tiên Đế', minLevel: 25, stoneCost: 1100, powerMultiplier: 8.2, bonusHp: 1350, bonusMp: 480, auraColor: 0xfef08a },
] as const;

export const HERO_CLASSES: Record<HeroClassId, HeroClassDefinition> = {
  KiemTu: {
    id: 'KiemTu',
    title: 'Nữ Sinh Tóc Đen · Váy Học Sinh',
    heroName: 'Bạch Tuyết Nhi',
    element: 'Kim',
    modelKey: 'VrmJkLong',
    roleSummary: 'Nữ sinh tóc đen dài mái bằng mặc váy học sinh xinh đẹp, cầm Trảm Yêu Hoành Đao xoay 360° & Vạn Đao Trảm Yêu.',
    baseHp: 185,
    baseMp: 95,
    baseAttack: 29,
    baseDefense: 10,
    moveSpeed: 7.2,
    critChance: 0.22,
    basicAttackRange: 3.35,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.36,
    accentColor: '#38bdf8',
    skills: [
      {
        slot: 1,
        id: 'thai-bach-dao-khi',
        name: 'Hoành Đao Đoạn Không',
        description: 'Xoay Trảm Yêu Hoành Đao 360° quét sạch yêu ma xung quanh và tích +24 Đao Ý.',
        element: 'Kim',
        mpCost: 20,
        cooldown: 4.2,
        damageMultiplier: 2.2,
        range: 5.0,
        radius: 5.0,
        kind: 'aoe_self',
        colorHex: 0x38bdf8,
        icon: '⚔️',
      },
      {
        slot: 2,
        id: 'ho-the-kim-chung',
        name: 'Hộ Thể Kim Chung',
        description: 'Tạo kim chung hộ thể giảm 55% sát thương trong 6 giây, hồi 18% HP và +18 Đao Ý.',
        element: 'Tho',
        mpCost: 22,
        cooldown: 8.5,
        damageMultiplier: 0,
        range: 0,
        radius: 2.5,
        kind: 'shield_buff',
        colorHex: 0xfbbf24,
        icon: '🛡️',
      },
      {
        slot: 3,
        id: 'van-dao-quy-tong',
        name: 'Vạn Đao Trảm Yêu',
        description: 'Triệu hồi mưa Đao Ảnh rơi xuống vùng phía trước gây sát thương cực đại.',
        element: 'Kim',
        mpCost: 34,
        cooldown: 7.5,
        damageMultiplier: 3.05,
        range: 7.5,
        radius: 4.6,
        kind: 'sword_rain',
        colorHex: 0x60a5fa,
        icon: '✨',
      },
    ],
  },
  PhapTu: {
    id: 'PhapTu',
    title: 'Nữ Sinh Tóc Bob · Váy Học Sinh',
    heroName: 'Lâm Thanh Nguyệt',
    element: 'Hoa',
    modelKey: 'VrmJkBob',
    roleSummary: 'Nữ sinh tóc đen ngắn bob mặc váy học sinh cá tính, dẫn Hỏa Đao Khí & Cửu Tiêu Thần Lôi đốt sạch ma đạo.',
    baseHp: 165,
    baseMp: 125,
    baseAttack: 32,
    baseDefense: 8,
    moveSpeed: 7.0,
    critChance: 0.24,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.38,
    accentColor: '#f97316',
    skills: [
      {
        slot: 1,
        id: 'phan-thien-hoa-dao',
        name: 'Phần Thiên Đao Viêm',
        description: 'Chém phóng đại Hỏa Đao Khí nổ tung diện rộng thiêu đốt yêu ma.',
        element: 'Hoa',
        mpCost: 22,
        cooldown: 3.8,
        damageMultiplier: 2.45,
        range: 14.0,
        radius: 4.4,
        kind: 'projectile_aoe',
        colorHex: 0xf97316,
        icon: '🔥',
      },
      {
        slot: 2,
        id: 'cuu-tieu-than-loi',
        name: 'Cửu Tiêu Thần Lôi',
        description: 'Dẫn Thiên Lôi qua lưỡi Hoành Đao đánh thẳng xuống 3 mục tiêu gần nhất.',
        element: 'Loi',
        mpCost: 28,
        cooldown: 6.0,
        damageMultiplier: 2.6,
        range: 13.5,
        radius: 3.2,
        kind: 'lightning_strike',
        colorHex: 0xa855f7,
        icon: '⚡',
      },
      {
        slot: 3,
        id: 'hoa-vuc-phan-thien',
        name: 'Hỏa Vực Trảm Ma',
        description: 'Kích nổ vòng lửa rực cháy quanh thân đẩy lùi và gây sát thương lớn.',
        element: 'Hoa',
        mpCost: 30,
        cooldown: 7.5,
        damageMultiplier: 2.8,
        range: 5.8,
        radius: 5.8,
        kind: 'aoe_self',
        colorHex: 0xef4444,
        icon: '☄️',
      },
    ],
  },
  AnhTu: {
    id: 'AnhTu',
    title: 'Hoa Khôi Học Viện · Váy Học Sinh',
    heroName: 'Tô Mộc Tuyết',
    element: 'Moc',
    modelKey: 'VrmJkSavi',
    roleSummary: 'Nữ sinh mặc váy học sinh thanh thoát, tốc độ chém bạo kích cực cao & Thanh Đế Hồi Xuân.',
    baseHp: 168,
    baseMp: 108,
    baseAttack: 27,
    baseDefense: 9,
    moveSpeed: 7.8,
    critChance: 0.36,
    basicAttackRange: 3.25,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.29,
    accentColor: '#10b981',
    skills: [
      {
        slot: 1,
        id: 'ao-anh-tram',
        name: 'Ảo Ảnh Trảm Yêu',
        description: 'Lướt xuyên 6.8m chém tất cả yêu ma trên đường đi với tỷ lệ chí mạng cực cao.',
        element: 'Moc',
        mpCost: 20,
        cooldown: 3.8,
        damageMultiplier: 2.3,
        range: 6.8,
        radius: 2.7,
        kind: 'dash_slash',
        colorHex: 0x10b981,
        icon: '💨',
      },
      {
        slot: 2,
        id: 'thanh-de-hoi-xuan',
        name: 'Thanh Đế Hồi Xuân',
        description: 'Hồi ngay 38% HP, tăng tốc đánh & chạy trong 6 giây và tích +20 Đao Ý.',
        element: 'Moc',
        mpCost: 24,
        cooldown: 8.0,
        damageMultiplier: 0,
        range: 0,
        radius: 3.0,
        kind: 'heal_buff',
        colorHex: 0x34d399,
        icon: '🌿',
      },
      {
        slot: 3,
        id: 'bao-vu-dao-khi',
        name: 'Ngũ Đạo Đao Khí',
        description: 'Vung Hoành Đao phóng quạt 5 lưỡi đao khí xuyên phá kẻ địch tầm trung.',
        element: 'Thuy',
        mpCost: 24,
        cooldown: 4.8,
        damageMultiplier: 1.65,
        range: 13.0,
        radius: 1.5,
        kind: 'fan_projectiles',
        colorHex: 0x22d3ee,
        icon: '🗡️',
      },
    ],
  },
};

export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  minion: {
    kind: 'minion',
    name: 'Khô Lâu Yêu Binh',
    modelKey: 'SkeletonZombie',
    element: 'Ma',
    targetHeight: 1.8,
    maxHp: 115,
    attack: 17,
    defense: 4,
    moveSpeed: 3.7,
    aggroRange: 12.0,
    attackRange: 2.4,
    attackCooldown: 1.25,
    windupTime: 0.38,
    isRanged: false,
    xpReward: 42,
    stoneReward: 15,
  },
  goblin: {
    kind: 'goblin',
    name: 'Sơn Lâm Lục Quỷ',
    modelKey: 'Goblin',
    element: 'Moc',
    targetHeight: 1.55,
    maxHp: 110,
    attack: 19,
    defense: 4,
    moveSpeed: 4.7,
    aggroRange: 13.5,
    attackRange: 2.3,
    attackCooldown: 1.05,
    windupTime: 0.32,
    isRanged: false,
    xpReward: 48,
    stoneReward: 18,
  },
  rogue: {
    kind: 'rogue',
    name: 'Huyết Ma Thích Khách',
    modelKey: 'Vampire',
    element: 'Ma',
    targetHeight: 1.82,
    maxHp: 140,
    attack: 22,
    defense: 5,
    moveSpeed: 4.6,
    aggroRange: 13.0,
    attackRange: 2.5,
    attackCooldown: 1.0,
    windupTime: 0.32,
    isRanged: false,
    xpReward: 55,
    stoneReward: 20,
  },
  ninja: {
    kind: 'ninja',
    name: 'Ảnh Sát Yêu Nhẫn',
    modelKey: 'Ninja',
    element: 'Loi',
    targetHeight: 1.8,
    maxHp: 145,
    attack: 24,
    defense: 6,
    moveSpeed: 5.0,
    aggroRange: 14.0,
    attackRange: 2.5,
    attackCooldown: 0.95,
    windupTime: 0.3,
    isRanged: false,
    xpReward: 64,
    stoneReward: 24,
  },
  archer: {
    kind: 'archer',
    name: 'Hàn Băng Yêu Cung',
    modelKey: 'Archer',
    element: 'Thuy',
    targetHeight: 1.76,
    maxHp: 135,
    attack: 23,
    defense: 5,
    moveSpeed: 3.8,
    aggroRange: 16.0,
    attackRange: 12.0,
    attackCooldown: 1.55,
    windupTime: 0.45,
    isRanged: true,
    xpReward: 66,
    stoneReward: 25,
  },
  warrior: {
    kind: 'warrior',
    name: 'Hắc Giáp Ma Tướng',
    modelKey: 'Warrok',
    element: 'Tho',
    targetHeight: 2.08,
    maxHp: 235,
    attack: 29,
    defense: 11,
    moveSpeed: 3.3,
    aggroRange: 13.5,
    attackRange: 2.9,
    attackCooldown: 1.45,
    windupTime: 0.48,
    isRanged: false,
    xpReward: 88,
    stoneReward: 32,
  },
  paladin: {
    kind: 'paladin',
    name: 'Kim Giáp Cổ Tướng',
    modelKey: 'Paladin',
    element: 'Kim',
    targetHeight: 1.98,
    maxHp: 255,
    attack: 30,
    defense: 14,
    moveSpeed: 3.45,
    aggroRange: 14.0,
    attackRange: 3.0,
    attackCooldown: 1.4,
    windupTime: 0.46,
    isRanged: false,
    xpReward: 95,
    stoneReward: 36,
  },
  mage: {
    kind: 'mage',
    name: 'Huyền Ma Pháp Sư',
    modelKey: 'Wizard',
    element: 'Ma',
    targetHeight: 1.88,
    maxHp: 165,
    attack: 26,
    defense: 6,
    moveSpeed: 3.2,
    aggroRange: 15.0,
    attackRange: 11.0,
    attackCooldown: 1.75,
    windupTime: 0.56,
    isRanged: true,
    xpReward: 78,
    stoneReward: 28,
  },
  parasite: {
    kind: 'parasite',
    name: 'Cổ Độc Ma Nhân',
    modelKey: 'Parasite',
    element: 'Moc',
    targetHeight: 1.92,
    maxHp: 175,
    attack: 25,
    defense: 7,
    moveSpeed: 3.6,
    aggroRange: 13.5,
    attackRange: 2.8,
    attackCooldown: 1.35,
    windupTime: 0.42,
    isRanged: false,
    xpReward: 76,
    stoneReward: 29,
  },
  mutant: {
    kind: 'mutant',
    name: 'Cự Ma Biến Dị',
    modelKey: 'Mutant',
    element: 'Hoa',
    targetHeight: 2.25,
    maxHp: 310,
    attack: 33,
    defense: 12,
    moveSpeed: 3.55,
    aggroRange: 14.5,
    attackRange: 3.1,
    attackCooldown: 1.5,
    windupTime: 0.5,
    isRanged: false,
    xpReward: 115,
    stoneReward: 42,
  },
  miniboss: {
    kind: 'miniboss',
    name: 'Huyết Ngục Thủ Lĩnh',
    modelKey: 'Brute',
    element: 'Hoa',
    targetHeight: 2.38,
    maxHp: 560,
    attack: 34,
    defense: 12,
    moveSpeed: 3.65,
    aggroRange: 16.0,
    attackRange: 3.4,
    attackCooldown: 1.3,
    windupTime: 0.48,
    isRanged: false,
    xpReward: 195,
    stoneReward: 92,
    isMiniBoss: true,
  },
  boss: {
    kind: 'boss',
    name: 'Huyết Sát Yêu Tôn',
    modelKey: 'Demon',
    element: 'Ma',
    targetHeight: 2.75,
    maxHp: 1080,
    attack: 40,
    defense: 13,
    moveSpeed: 3.85,
    aggroRange: 20.0,
    attackRange: 12.0,
    attackCooldown: 1.5,
    windupTime: 0.65,
    isRanged: true,
    xpReward: 380,
    stoneReward: 185,
    isBoss: true,
  },
};
