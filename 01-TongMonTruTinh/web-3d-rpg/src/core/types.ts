import type { SkillForgeState } from './skillForge';
import type { OutfitWardrobeState } from './outfitCatalog';

export type ElementType = 'Kim' | 'Moc' | 'Thuy' | 'Hoa' | 'Tho' | 'Loi' | 'Ma';

export type HeroClassId =
  | 'KiemTu'
  | 'PhapTu'
  | 'AnhTu'
  | 'LoiCo'
  | 'ThuyTien'
  | 'HuyetAnh'
  | 'NhamSu'
  | 'TinhHa'
  | 'MieuTien'
  | 'HaNhatDao'
  | 'LinhSanNhi'
  | 'CuuViHo'
  | 'MongDiep'
  | 'DaoNguyetLy'
  | 'MacDiepYen'
  | 'MieuHaSan'
  | 'DaMieuLinh'
  | 'LamDaoTien'
  | 'TuViNhi'
  | 'PhuongKimHoang'
  | 'BachNgungBang'
  | 'KimonoKiem'
  | 'HanPhucDao'
  | 'ChienGiapMa';

export type HeroGender = 'female' | 'male';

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
  | 'VrmFlameGirl'
  | 'VrmThunderGirl'
  | 'VrmWaterGirl'
  | 'VrmBloodGirl'
  | 'VrmHanfuRed'
  | 'VrmStarlight'
  | 'VrmCatQipao'
  | 'VrmFoxFairy'
  | 'VrmSummerMini'
  | 'VrmSummerShort'
  | 'VrmOdango'
  | 'VrmFlowerGirl'
  | 'VrmMidriffShorts'
  | 'VrmBeachBikini'
  | 'VrmGothCatMini'
  | 'VrmPinkStrapless'
  | 'VrmVioletFantasy'
  | 'VrmPhoenixGoddess'
  | 'VrmAbyssEmpress'
  | 'VrmElderFemale'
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
    | 'sword_rain'
    | 'water_surge'
    | 'earth_slam'
    | 'blood_vortex';
  colorHex: number;
  icon: string;
}

export type UltimateKind =
  | 'frost_domain'
  | 'phoenix_flame'
  | 'lotus_bloom'
  | 'thunder_ancestor'
  | 'water_dragon'
  | 'blood_moon'
  | 'golden_meteor'
  | 'starlight_rain'
  | 'cat_flash_dance'
  | 'tropical_wave'
  | 'ocean_breeze_vortex'
  | 'nine_tail_fox_fire'
  | 'dream_butterfly_storm'
  | 'sunflower_radiance'
  | 'shadow_velvet_storm'
  | 'bikini_tidal_bloom'
  | 'midnight_cat_inferno'
  | 'sakura_charm_tempest'
  | 'amethyst_blade_sanctum'
  | 'phoenix_empress_ascension'
  | 'abyssal_empress_domain'
  | 'kimono_iaido'
  | 'dragon_emperor_seal'
  | 'abyss_armor_breaker';

export interface UltimateDefinition {
  id: string;
  name: string;
  shortName: string;
  description: string;
  element: ElementType;
  mpCost: number;
  cooldown: number;
  damageMultiplier: number;
  radius: number;
  kind: UltimateKind;
  colorHex: number;
  colorCss: string;
  icon: string;
}

export interface HeroClassDefinition {
  id: HeroClassId;
  gender: HeroGender;
  styleTag: string;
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
  ultimate: UltimateDefinition;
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
    gender: 'female',
    styleTag: 'Nhật Bản · Học Đường',
    title: 'Nữ Kiếm Tu Tóc Đen Hime-Cut',
    heroName: 'Bạch Tuyết Nhi',
    element: 'Kim',
    modelKey: 'VrmJkLong',
    roleSummary: 'Nữ hiệp tóc đen dài mái bằng Nhật Bản, cầm Trảm Yêu Hoành Đao xoay 360° & Tuyệt Đối Băng Phong Kiếm Vực.',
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
    ultimate: {
      id: 'tuyet-doi-bang-phong',
      name: 'Tuyệt Đối Băng Phong Kiếm Vực',
      shortName: 'Băng Vực',
      description: 'Mở kiếm vực băng giá 9m triệu hồi 8 trụ tinh thể băng nổ tung đóng băng mọi yêu ma trong 2.8s!',
      element: 'Kim',
      mpCost: 38,
      cooldown: 13.0,
      damageMultiplier: 4.4,
      radius: 9.0,
      kind: 'frost_domain',
      colorHex: 0x38bdf8,
      colorCss: '#38bdf8',
      icon: '❄️',
    },
  },
  PhapTu: {
    id: 'PhapTu',
    gender: 'female',
    styleTag: 'Tiên Hiệp · Hỏa Viêm',
    title: 'Hỏa Pháp Sư Tóc Đỏ Cam',
    heroName: 'Lâm Thanh Nguyệt',
    element: 'Hoa',
    modelKey: 'VrmFlameGirl',
    roleSummary: 'Nữ pháp sư tóc đỏ cam rực rỡ mắt ngọc lục bảo, dẫn Hỏa Đao Khí & Phượng Hoàng Phần Thiên Viêm đốt sạch ma đạo.',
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
    ultimate: {
      id: 'phuong-hoang-phan-thien',
      name: 'Phượng Hoàng Phần Thiên Viêm',
      shortName: 'Hỏa Phượng',
      description: 'Triệu hồi xoáy lửa Phượng Hoàng + 5 cột trụ dung nham thiêu rụi toàn vùng gây sát thương Hỏa cực đại!',
      element: 'Hoa',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 4.8,
      radius: 9.2,
      kind: 'phoenix_flame',
      colorHex: 0xf97316,
      colorCss: '#fb923c',
      icon: '🔥',
    },
  },
  AnhTu: {
    id: 'AnhTu',
    gender: 'female',
    styleTag: 'Nhật Bản · Học Đường',
    title: 'Nữ Ảnh Tu Tóc Bob Highlight Lục',
    heroName: 'Tô Mộc Tuyết',
    element: 'Moc',
    modelKey: 'VrmJkBob',
    roleSummary: 'Nữ hiệp tóc bob đen highlight xanh lục thanh thoát, tốc độ chém bạo kích cực cao & Thanh Đế Vạn Hoa hồi cả đội.',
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
    ultimate: {
      id: 'thanh-de-van-hoa',
      name: 'Thanh Đế Vạn Hoa Kiếm Trận',
      shortName: 'Vạn Hoa',
      description: 'Khai mở liên hoa lục bảo 9m hồi 45% HP cho cả đội hình & quét bão cánh hoa sắc bén trảm yêu ma!',
      element: 'Moc',
      mpCost: 38,
      cooldown: 13.0,
      damageMultiplier: 3.9,
      radius: 9.0,
      kind: 'lotus_bloom',
      colorHex: 0x34d399,
      colorCss: '#34d399',
      icon: '🌿',
    },
  },
  LoiCo: {
    id: 'LoiCo',
    gender: 'female',
    styleTag: 'Nhật Bản · Lôi Cơ',
    title: 'Lôi Điện Thánh Nữ Tóc Tím Cài Hoa',
    heroName: 'Lôi Thanh Dao',
    element: 'Loi',
    modelKey: 'VrmThunderGirl',
    roleSummary: 'Thiếu nữ tóc tím dài cài hoa anh đào điều khiển Cửu Tiêu Thần Lôi, Lôi Ảnh Thuấn Bộ & đại chiêu Lôi Tổ 7 đợt sét!',
    baseHp: 172,
    baseMp: 120,
    baseAttack: 33,
    baseDefense: 9,
    moveSpeed: 7.6,
    critChance: 0.28,
    basicAttackRange: 3.4,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.33,
    accentColor: '#c084fc',
    skills: [
      {
        slot: 1,
        id: 'loi-anh-thuan-bo',
        name: 'Lôi Ảnh Thuấn Bộ',
        description: 'Hóa tia chớp lướt xuyên 7.5m để lại vệt sét & liên hoàn điện giật mục tiêu.',
        element: 'Loi',
        mpCost: 18,
        cooldown: 3.6,
        damageMultiplier: 2.35,
        range: 7.5,
        radius: 3.0,
        kind: 'dash_slash',
        colorHex: 0xc084fc,
        icon: '⚡',
      },
      {
        slot: 2,
        id: 'cuu-tieu-loi-kich',
        name: 'Cửu Tiêu Lôi Kích',
        description: 'Gọi Thiên Lôi đánh thẳng xuống 4 yêu ma kèm Liên Hoàn Lôi Xích.',
        element: 'Loi',
        mpCost: 24,
        cooldown: 5.2,
        damageMultiplier: 2.75,
        range: 14.5,
        radius: 3.6,
        kind: 'lightning_strike',
        colorHex: 0xa855f7,
        icon: '🌩️',
      },
      {
        slot: 3,
        id: 'loi-vuc-phong-ba',
        name: 'Lôi Vực Phong Ba',
        description: 'Giải phóng trường điện từ 360° giật choáng toàn bộ yêu ma xung quanh.',
        element: 'Loi',
        mpCost: 26,
        cooldown: 6.4,
        damageMultiplier: 2.6,
        range: 5.6,
        radius: 5.6,
        kind: 'aoe_self',
        colorHex: 0x38bdf8,
        icon: '🌀',
      },
    ],
    ultimate: {
      id: 'loi-to-giang-lam',
      name: 'Lôi Tổ Cửu Tiêu Giáng Lâm',
      shortName: 'Lôi Tổ',
      description: 'Mở Lôi Trận Bát Quái 9.2m triệu hồi 7 đợt Thiên Lôi phân nhánh + Liên Hoàn Lôi Xích hủy diệt!',
      element: 'Loi',
      mpCost: 40,
      cooldown: 14.0,
      damageMultiplier: 4.9,
      radius: 9.2,
      kind: 'thunder_ancestor',
      colorHex: 0xa855f7,
      colorCss: '#e879f9',
      icon: '⚡',
    },
  },
  ThuyTien: {
    id: 'ThuyTien',
    gender: 'female',
    styleTag: 'Nhật Bản · Cổ Phục Thủy',
    title: 'Bích Thủy Tiên Tử Cổ Áo Truyền Thống',
    heroName: 'Thẩm Thủy Liên',
    element: 'Thuy',
    modelKey: 'VrmWaterGirl',
    roleSummary: 'Thiếu nữ tóc xanh lam cổ phục truyền thống chuyên gắn ấn Thủy kích Bốc Hơi ×2.0, Đóng Băng & hồi sinh lực toàn đội!',
    baseHp: 178,
    baseMp: 132,
    baseAttack: 28,
    baseDefense: 10,
    moveSpeed: 7.3,
    critChance: 0.22,
    basicAttackRange: 3.5,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.35,
    accentColor: '#22d3ee',
    skills: [
      {
        slot: 1,
        id: 'bich-ba-kiem-trieu',
        name: 'Bích Ba Kiếm Triều',
        description: 'Phóng sóng nước ngọc bích rộng 14m gắn ấn Thủy để kích Bốc Hơi / Đóng Băng!',
        element: 'Thuy',
        mpCost: 20,
        cooldown: 3.6,
        damageMultiplier: 2.35,
        range: 14.5,
        radius: 4.5,
        kind: 'water_surge',
        colorHex: 0x22d3ee,
        icon: '🌊',
      },
      {
        slot: 2,
        id: 'cam-lo-tinh-tam',
        name: 'Cam Lộ Tịnh Tâm',
        description: 'Ban suối linh tuyền hồi 42% HP cho cả 4 Nữ Tu trong đội & tăng tốc độ di chuyển.',
        element: 'Thuy',
        mpCost: 26,
        cooldown: 8.5,
        damageMultiplier: 0,
        range: 0,
        radius: 4.0,
        kind: 'heal_buff',
        colorHex: 0x38bdf8,
        icon: '💧',
      },
      {
        slot: 3,
        id: 'thuy-long-pha-tran',
        name: 'Thủy Long Phá Trận',
        description: 'Phóng 5 luồng Thủy Long Kiếm Khí hình quạt xuyên phá đội hình yêu ma.',
        element: 'Thuy',
        mpCost: 24,
        cooldown: 5.0,
        damageMultiplier: 1.8,
        range: 14.0,
        radius: 2.2,
        kind: 'fan_projectiles',
        colorHex: 0x06b6d4,
        icon: '🐉',
      },
    ],
    ultimate: {
      id: 'bich-ba-thanh-long',
      name: 'Bích Ba Thanh Long Cuồng Triều',
      shortName: 'Thủy Long',
      description: 'Triệu hồi xoáy thủy triều ngọc bích 9.5m cuốn dập yêu ma, gắn ấn Thủy & hồi 30% HP toàn đội!',
      element: 'Thuy',
      mpCost: 38,
      cooldown: 13.0,
      damageMultiplier: 4.3,
      radius: 9.5,
      kind: 'water_dragon',
      colorHex: 0x22d3ee,
      colorCss: '#22d3ee',
      icon: '🌊',
    },
  },
  HuyetAnh: {
    id: 'HuyetAnh',
    gender: 'female',
    styleTag: 'Gothic · Huyết Ảnh',
    title: 'Nữ Sát Thủ Hai Chùm Twintails',
    heroName: 'Sở Hồng Loan',
    element: 'Hoa',
    modelKey: 'VrmBloodGirl',
    roleSummary: 'Nữ sát thủ tóc đen buộc hai chùm mắt đỏ ruby, tốc độ chém cuồng bạo, hút máu liên tục & đại chiêu Trăng Máu 100% CRIT!',
    baseHp: 176,
    baseMp: 102,
    baseAttack: 34,
    baseDefense: 9,
    moveSpeed: 7.9,
    critChance: 0.38,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.28,
    accentColor: '#f43f5e',
    skills: [
      {
        slot: 1,
        id: 'huyet-nguyet-tram',
        name: 'Huyết Nguyệt Đoạt Mệnh',
        description: 'Lướt xoáy huyết đao 7.2m chém chí mạng và hút 18% sát thương thành Sinh Lực.',
        element: 'Hoa',
        mpCost: 18,
        cooldown: 3.5,
        damageMultiplier: 2.55,
        range: 7.2,
        radius: 3.2,
        kind: 'dash_slash',
        colorHex: 0xf43f5e,
        icon: '🩸',
      },
      {
        slot: 2,
        id: 'hap-huyet-xoay',
        name: 'Huyết Vũ Toàn Phong',
        description: 'Bùng nổ xoáy đao huyết sắc quanh thân, gây sát thương lớn & tự hồi HP theo số địch trúng đòn.',
        element: 'Hoa',
        mpCost: 24,
        cooldown: 5.4,
        damageMultiplier: 2.75,
        range: 5.5,
        radius: 5.5,
        kind: 'blood_vortex',
        colorHex: 0xe11d48,
        icon: '🌪️',
      },
      {
        slot: 3,
        id: 'thap-phuong-doan-hon',
        name: 'Thập Phương Đoạn Hồn',
        description: 'Phóng đại Huyết Đao Ba xuyên thấu nổ tung diện rộng.',
        element: 'Hoa',
        mpCost: 24,
        cooldown: 4.6,
        damageMultiplier: 2.65,
        range: 14.5,
        radius: 4.2,
        kind: 'projectile_aoe',
        colorHex: 0xfb7185,
        icon: '⚔️',
      },
    ],
    ultimate: {
      id: 'huyet-nguyet-vo-anh',
      name: 'Huyết Nguyệt Vô Ảnh Trảm',
      shortName: 'Trăng Máu',
      description: 'Treo Vầng Trăng Máu giữa không trung, chém liên hoàn vô ảnh 9m gây chí mạng 100% & hút máu cực mạnh!',
      element: 'Hoa',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 5.1,
      radius: 9.0,
      kind: 'blood_moon',
      colorHex: 0xf43f5e,
      colorCss: '#fb7185',
      icon: '🌑',
    },
  },
  NhamSu: {
    id: 'NhamSu',
    gender: 'female',
    styleTag: 'Trung Quốc · Hán Phục',
    title: 'Hán Phục Đỏ Vàng · Thiên Tinh Tiên Nữ',
    heroName: 'Mộ Dung Cẩm',
    element: 'Tho',
    modelKey: 'VrmHanfuRed',
    roleSummary: 'Nữ tu mặc Hán Phục Trung Hoa đỏ thêu vàng lộng lẫy chuyên hộ thuẫn bất hoại, địa chấn & triệu hồi Thiên Thạch Hoàng Kim!',
    baseHp: 225,
    baseMp: 105,
    baseAttack: 30,
    baseDefense: 15,
    moveSpeed: 7.0,
    critChance: 0.24,
    basicAttackRange: 3.5,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.37,
    accentColor: '#fbbf24',
    skills: [
      {
        slot: 1,
        id: 'toai-son-chan-dia',
        name: 'Toái Sơn Chấn Địa',
        description: 'Giáng đao xuống đất tạo sóng chấn địa hoàng kim 6m đánh choáng & phá giáp yêu ma.',
        element: 'Tho',
        mpCost: 20,
        cooldown: 4.4,
        damageMultiplier: 2.65,
        range: 6.2,
        radius: 6.2,
        kind: 'earth_slam',
        colorHex: 0xfbbf24,
        icon: '🪨',
      },
      {
        slot: 2,
        id: 'bat-hoai-ngoc-giap',
        name: 'Bất Hoại Ngọc Giáp',
        description: 'Tạo hộ thuẫn Nham Vương giảm 55% sát thương trong 8 giây, hồi 24% HP & +25 Đao Ý.',
        element: 'Tho',
        mpCost: 22,
        cooldown: 8.0,
        damageMultiplier: 0,
        range: 0,
        radius: 3.0,
        kind: 'shield_buff',
        colorHex: 0xf59e0b,
        icon: '🛡️',
      },
      {
        slot: 3,
        id: 'nham-thuong-dot-kich',
        name: 'Nham Thương Đột Kích',
        description: 'Triệu hồi mưa thương đá hoàng kim giáng xuống nghiền nát khu vực phía trước.',
        element: 'Tho',
        mpCost: 30,
        cooldown: 6.8,
        damageMultiplier: 3.1,
        range: 8.5,
        radius: 5.0,
        kind: 'sword_rain',
        colorHex: 0xfde047,
        icon: '☄️',
      },
    ],
    ultimate: {
      id: 'thien-tinh-tran-nhac',
      name: 'Thiên Tinh Trấn Nhạc Đao',
      shortName: 'Thiên Tinh',
      description: 'Kéo đại Thiên Thạch Hoàng Kim khổng lồ giáng xuống từ chín tầng trời làm hóa đá/choáng toàn bộ yêu ma 2.5s!',
      element: 'Tho',
      mpCost: 40,
      cooldown: 14.0,
      damageMultiplier: 5.0,
      radius: 9.8,
      kind: 'golden_meteor',
      colorHex: 0xfbbf24,
      colorCss: '#fde047',
      icon: '☄️',
    },
  },
  TinhHa: {
    id: 'TinhHa',
    gender: 'female',
    styleTag: 'Tiên Hiệp · Ngân Hà',
    title: 'Tinh Nữ Tóc Vàng Váy Ngân Hà',
    heroName: 'Hạ Tinh Hà',
    element: 'Loi',
    modelKey: 'VrmStarlight',
    roleSummary: 'Nữ kiếm cơ tóc vàng mặc lễ phục ngân hà xanh tím, sở hữu kiếm quang sao băng xuyên thấu & Mưa Kiếm Ngân Hà đa sắc!',
    baseHp: 174,
    baseMp: 118,
    baseAttack: 32,
    baseDefense: 9,
    moveSpeed: 7.7,
    critChance: 0.34,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.31,
    accentColor: '#e879f9',
    skills: [
      {
        slot: 1,
        id: 'tinh-quang-xuyen-pha',
        name: 'Tinh Quang Xuyên Phá',
        description: 'Phóng 5 tia kiếm quang sao băng tốc độ siêu cao xuyên phá kẻ địch.',
        element: 'Loi',
        mpCost: 18,
        cooldown: 3.8,
        damageMultiplier: 1.85,
        range: 14.5,
        radius: 1.8,
        kind: 'fan_projectiles',
        colorHex: 0xe879f9,
        icon: '🌟',
      },
      {
        slot: 2,
        id: 'luu-tinh-bo',
        name: 'Lưu Tinh Thuấn Bộ',
        description: 'Lướt sao băng 7.5m xuyên qua kẻ địch với +35% tỷ lệ chí mạng & tia sét truy kích.',
        element: 'Kim',
        mpCost: 20,
        cooldown: 4.0,
        damageMultiplier: 2.5,
        range: 7.5,
        radius: 3.0,
        kind: 'dash_slash',
        colorHex: 0x38bdf8,
        icon: '🌠',
      },
      {
        slot: 3,
        id: 'ngan-ha-kiem-ba',
        name: 'Ngân Hà Lôi Kiếm',
        description: 'Dẫn tinh tú giáng 4 tia thần lôi kết hợp sóng kiếm quang rực sáng.',
        element: 'Loi',
        mpCost: 26,
        cooldown: 5.8,
        damageMultiplier: 2.85,
        range: 14.0,
        radius: 3.8,
        kind: 'lightning_strike',
        colorHex: 0x818cf8,
        icon: '✨',
      },
    ],
    ultimate: {
      id: 'tinh-ha-van-kiem',
      name: 'Tinh Hà Vạn Kiếm Tề Phát',
      shortName: 'Tinh Hà',
      description: 'Mở chòm sao Ngân Hà 9.5m phóng mưa sao băng kiếm quang đa sắc liên hoàn quét sạch chiến trường!',
      element: 'Kim',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 4.85,
      radius: 9.5,
      kind: 'starlight_rain',
      colorHex: 0xe879f9,
      colorCss: '#f0abfc',
      icon: '🌌',
    },
  },
  MieuTien: {
    id: 'MieuTien',
    gender: 'female',
    styleTag: 'Trung Quốc · Sườn Xám',
    title: 'Miêu Tiên Tai Mèo · Sườn Xám Đỏ Trắng',
    heroName: 'Bạch Linh Miêu',
    element: 'Thuy',
    modelKey: 'VrmCatQipao',
    roleSummary: 'Miêu Tiên tai mèo tóc trắng hồng mặc sườn xám Trung Quốc, tốc độ ra đòn nhanh nhất Tông Môn & Vô Ảnh Liên Trảm!',
    baseHp: 170,
    baseMp: 112,
    baseAttack: 31,
    baseDefense: 9,
    moveSpeed: 8.1,
    critChance: 0.42,
    basicAttackRange: 3.3,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.25,
    accentColor: '#fb7185',
    skills: [
      {
        slot: 1,
        id: 'linh-mieu-thuan-anh',
        name: 'Linh Miêu Thuấn Ảnh',
        description: 'Lướt xoáy 7.6m xuyên đội hình yêu ma, gây sát thương Băng-Thủy chí mạng cực cao.',
        element: 'Thuy',
        mpCost: 18,
        cooldown: 3.2,
        damageMultiplier: 2.4,
        range: 7.6,
        radius: 3.0,
        kind: 'dash_slash',
        colorHex: 0xfb7185,
        icon: '🐱',
      },
      {
        slot: 2,
        id: 'cuu-menh-linh-bo',
        name: 'Cửu Mệnh Linh Bộ',
        description: 'Hồi ngay 32% HP, tăng tốc chạy + tốc đánh trong 6 giây và +24 Đao Ý.',
        element: 'Moc',
        mpCost: 22,
        cooldown: 7.5,
        damageMultiplier: 0,
        range: 0,
        radius: 3.0,
        kind: 'heal_buff',
        colorHex: 0xf472b6,
        icon: '🌸',
      },
      {
        slot: 3,
        id: 'thuy-ngoc-lien-trao',
        name: 'Thủy Ngọc Liên Trảo',
        description: 'Phóng 5 luồng trảo ảnh thủy ngọc gắn ấn Thủy kích Bốc Hơi / Đóng Băng.',
        element: 'Thuy',
        mpCost: 22,
        cooldown: 4.5,
        damageMultiplier: 1.8,
        range: 13.5,
        radius: 2.0,
        kind: 'fan_projectiles',
        colorHex: 0x38bdf8,
        icon: '🐾',
      },
    ],
    ultimate: {
      id: 'linh-mieu-vo-anh',
      name: 'Linh Miêu Vô Ảnh Liên Trảm',
      shortName: 'Miêu Trảm',
      description: 'Hóa tàn ảnh hồng bạch chém chớp nhoáng 9m gây 100% bạo kích, đóng băng kẻ địch & hồi 28% HP!',
      element: 'Kim',
      mpCost: 38,
      cooldown: 12.5,
      damageMultiplier: 4.95,
      radius: 9.0,
      kind: 'cat_flash_dance',
      colorHex: 0xf472b6,
      colorCss: '#f472b6',
      icon: '🐱',
    },
  },
  HaNhatDao: {
    id: 'HaNhatDao',
    gender: 'female',
    styleTag: 'Mùa Hè · Váy Mini',
    title: 'Tiên Nữ Mùa Hè · Áo Ngắn Váy Xếp Ly',
    heroName: 'Hạ Nhật Dao',
    element: 'Thuy',
    modelKey: 'VrmSummerMini',
    roleSummary: 'Thiếu nữ tóc vàng bạch kim mặc đồ mùa hè mát mẻ, tạo Sóng Biển Nhiệt Đới cực rộng & kích Bốc Hơi ×2.0!',
    baseHp: 176,
    baseMp: 122,
    baseAttack: 32,
    baseDefense: 9,
    moveSpeed: 7.9,
    critChance: 0.34,
    basicAttackRange: 3.4,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.29,
    accentColor: '#38bdf8',
    skills: [
      {
        slot: 1,
        id: 'song-bien-nhiet-doi',
        name: 'Lãng Hoa Xung Kích',
        description: 'Phóng sóng biển nhiệt đới 14m gắn ấn Thủy diện rộng để kích Bốc Hơi & Đóng Băng.',
        element: 'Thuy',
        mpCost: 18,
        cooldown: 3.5,
        damageMultiplier: 2.45,
        range: 14.5,
        radius: 4.6,
        kind: 'water_surge',
        colorHex: 0x38bdf8,
        icon: '🌺',
      },
      {
        slot: 2,
        id: 'nang-he-bung-no',
        name: 'Nắng Hè Bùng Nổ',
        description: 'Vung đao hỏa dương nổ tung quanh thân kích Bốc Hơi cực mạnh & +22 Đao Ý.',
        element: 'Hoa',
        mpCost: 22,
        cooldown: 5.2,
        damageMultiplier: 2.7,
        range: 5.8,
        radius: 5.8,
        kind: 'aoe_self',
        colorHex: 0xfb923c,
        icon: '☀️',
      },
      {
        slot: 3,
        id: 'thuy-quang-luot-song',
        name: 'Thủy Quang Lướt Sóng',
        description: 'Lướt sóng 7.8m chém xuyên kẻ địch kèm hiệu ứng làm chậm.',
        element: 'Thuy',
        mpCost: 18,
        cooldown: 3.8,
        damageMultiplier: 2.4,
        range: 7.8,
        radius: 3.0,
        kind: 'dash_slash',
        colorHex: 0x22d3ee,
        icon: '🌊',
      },
    ],
    ultimate: {
      id: 'dai-hai-nhiet-doi',
      name: 'Sóng Biển Nhiệt Đới · Bích Hải Triều',
      shortName: 'Sóng Biển',
      description: 'Triệu hồi đại thủy triều xanh ngọc 9.5m cuốn phăng yêu ma, gắn ấn Thủy & hồi 30% HP toàn đội!',
      element: 'Thuy',
      mpCost: 38,
      cooldown: 12.8,
      damageMultiplier: 4.7,
      radius: 9.5,
      kind: 'tropical_wave',
      colorHex: 0x06b6d4,
      colorCss: '#22d3ee',
      icon: '🌺',
    },
  },
  LinhSanNhi: {
    id: 'LinhSanNhi',
    gender: 'female',
    styleTag: 'Mùa Hè · Quần Short',
    title: 'Thiếu Nữ Dạo Biển · Quần Short Trắng',
    heroName: 'Linh San Nhi',
    element: 'Moc',
    modelKey: 'VrmSummerShort',
    roleSummary: 'Thiếu nữ tóc nâu băng đô hồng mặc quần short trắng mát mẻ, tốc độ lướt gió cực nhanh & Gió Biển Bích Lam!',
    baseHp: 172,
    baseMp: 118,
    baseAttack: 30,
    baseDefense: 9,
    moveSpeed: 8.2,
    critChance: 0.36,
    basicAttackRange: 3.35,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.27,
    accentColor: '#34d399',
    skills: [
      {
        slot: 1,
        id: 'gio-bien-thuan-bo',
        name: 'Gió Biển Thuấn Bộ',
        description: 'Lướt gió biển 8.0m chém liên hoàn chí mạng và +20 Đao Ý.',
        element: 'Moc',
        mpCost: 18,
        cooldown: 3.3,
        damageMultiplier: 2.4,
        range: 8.0,
        radius: 3.0,
        kind: 'dash_slash',
        colorHex: 0x34d399,
        icon: '🌴',
      },
      {
        slot: 2,
        id: 'thanh-phong-ho-tam',
        name: 'Thanh Phong Dưỡng Tâm',
        description: 'Hồi ngay 36% HP cho cả đội & tăng tốc độ di chuyển/đánh trong 6 giây.',
        element: 'Moc',
        mpCost: 24,
        cooldown: 7.8,
        damageMultiplier: 0,
        range: 0,
        radius: 3.5,
        kind: 'heal_buff',
        colorHex: 0x4ade80,
        icon: '🍃',
      },
      {
        slot: 3,
        id: 'bich-lam-phong-nhan',
        name: 'Bích Lam Phong Nhẫn',
        description: 'Phóng 5 lưỡi gió bích lam hình quạt xuyên phá kẻ địch tầm xa.',
        element: 'Moc',
        mpCost: 22,
        cooldown: 4.5,
        damageMultiplier: 1.85,
        range: 14.0,
        radius: 2.0,
        kind: 'fan_projectiles',
        colorHex: 0x10b981,
        icon: '💨',
      },
    ],
    ultimate: {
      id: 'gio-bien-bich-lam',
      name: 'Gió Biển Bích Lam · Vạn Phong Vũ',
      shortName: 'Gió Biển',
      description: 'Tạo lốc xoáy lục bảo 9.4m hút và trảm yêu ma, tăng tốc 7s & hồi 35% HP toàn đội!',
      element: 'Moc',
      mpCost: 38,
      cooldown: 12.8,
      damageMultiplier: 4.55,
      radius: 9.4,
      kind: 'ocean_breeze_vortex',
      colorHex: 0x34d399,
      colorCss: '#6ee7b7',
      icon: '🌴',
    },
  },
  CuuViHo: {
    id: 'CuuViHo',
    gender: 'female',
    styleTag: 'Trung Quốc · Hồ Tiên',
    title: 'Cửu Vĩ Hồ Tiên · Tai Cáo Cổ Trang',
    heroName: 'Tô Cửu Vĩ',
    element: 'Hoa',
    modelKey: 'VrmFoxFairy',
    roleSummary: 'Hồ Tiên tai cáo tóc hồng đào mặc cổ trang trắng, triệu hồi Cửu Vĩ Hồ Hỏa thiêu đốt & hút sinh lực!',
    baseHp: 178,
    baseMp: 126,
    baseAttack: 34,
    baseDefense: 9,
    moveSpeed: 7.8,
    critChance: 0.35,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.3,
    accentColor: '#f472b6',
    skills: [
      {
        slot: 1,
        id: 'ho-hoa-pha-khong',
        name: 'Hồ Hỏa Phá Không',
        description: 'Phóng cầu Hồ Hỏa hồng-cam bay xa 14.5m nổ tung diện rộng thiêu đốt yêu ma.',
        element: 'Hoa',
        mpCost: 20,
        cooldown: 3.6,
        damageMultiplier: 2.55,
        range: 14.5,
        radius: 4.5,
        kind: 'projectile_aoe',
        colorHex: 0xf472b6,
        icon: '🦊',
      },
      {
        slot: 2,
        id: 'me-hon-ho-vu',
        name: 'Mê Hồn Hồ Vũ',
        description: 'Xoáy lửa hồ ly quanh thân gây sát thương lớn & tự hồi HP theo số yêu ma trúng đòn.',
        element: 'Hoa',
        mpCost: 24,
        cooldown: 5.4,
        damageMultiplier: 2.75,
        range: 5.6,
        radius: 5.6,
        kind: 'blood_vortex',
        colorHex: 0xfb7185,
        icon: '🔥',
      },
      {
        slot: 3,
        id: 'thien-ho-thuan-anh',
        name: 'Thiên Hồ Thuấn Ảnh',
        description: 'Hóa tàn ảnh hồng lướt xuyên 7.5m chém chí mạng yêu ma trên đường đi.',
        element: 'Hoa',
        mpCost: 18,
        cooldown: 3.6,
        damageMultiplier: 2.45,
        range: 7.5,
        radius: 3.1,
        kind: 'dash_slash',
        colorHex: 0xf97316,
        icon: '✨',
      },
    ],
    ultimate: {
      id: 'cuu-vi-ho-hoa-tran',
      name: 'Cửu Vĩ Hồ Hỏa · Mê Tâm Đại Trận',
      shortName: 'Hồ Hỏa',
      description: 'Khai mở 9 cột Hồ Hỏa hồng-vàng 9.5m thiêu đốt cực đại 6s, gây chí mạng 100% & hút máu hồi thân!',
      element: 'Hoa',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 5.05,
      radius: 9.5,
      kind: 'nine_tail_fox_fire',
      colorHex: 0xf472b6,
      colorCss: '#f9a8d4',
      icon: '🦊',
    },
  },
  MongDiep: {
    id: 'MongDiep',
    gender: 'female',
    styleTag: 'Trung Quốc · Búi Đôi',
    title: 'Mộng Điệp Tiên Tử · Búi Củ Tỏi Đôi',
    heroName: 'Hoa Mộng Điệp',
    element: 'Loi',
    modelKey: 'VrmOdango',
    roleSummary: 'Thiếu nữ tóc hồng búi củ tỏi đôi Trung Hoa mặc sườn xám hoa văn, triệu hồi Mộng Điệp Vạn Hoa chí mạng!',
    baseHp: 174,
    baseMp: 124,
    baseAttack: 33,
    baseDefense: 9,
    moveSpeed: 7.7,
    critChance: 0.36,
    basicAttackRange: 3.4,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.3,
    accentColor: '#f472b6',
    skills: [
      {
        slot: 1,
        id: 'huyen-diep-lien-kich',
        name: 'Huyễn Điệp Liên Kích',
        description: 'Phóng 5 luồng huyễn điệp tử điện hình quạt xuyên phá kẻ địch tầm xa.',
        element: 'Loi',
        mpCost: 18,
        cooldown: 3.8,
        damageMultiplier: 1.9,
        range: 14.0,
        radius: 2.0,
        kind: 'fan_projectiles',
        colorHex: 0xf472b6,
        icon: '🎀',
      },
      {
        slot: 2,
        id: 'tu-diep-thien-loi',
        name: 'Tử Điệp Thiên Lôi',
        description: 'Gọi 4 luồng sét hồng-tím giáng xuống kèm Liên Hoàn Lôi Xích.',
        element: 'Loi',
        mpCost: 24,
        cooldown: 5.2,
        damageMultiplier: 2.75,
        range: 14.0,
        radius: 3.6,
        kind: 'lightning_strike',
        colorHex: 0xe879f9,
        icon: '🦋',
      },
      {
        slot: 3,
        id: 'van-diep-kiem-vu',
        name: 'Vạn Điệp Kiếm Vũ',
        description: 'Triệu hồi mưa kiếm ánh hồng giáng xuống nghiền nát vùng phía trước.',
        element: 'Kim',
        mpCost: 28,
        cooldown: 6.5,
        damageMultiplier: 3.05,
        range: 8.2,
        radius: 4.8,
        kind: 'sword_rain',
        colorHex: 0xfda4af,
        icon: '🌸',
      },
    ],
    ultimate: {
      id: 'mong-diep-van-hoa',
      name: 'Mộng Điệp Vạn Hoa · Tử Quang Trận',
      shortName: 'Mộng Điệp',
      description: 'Bùng nổ bão cánh bướm ánh hồng-tím 9.4m chém chí mạng 100% & đánh choáng toàn bộ yêu ma 2.2s!',
      element: 'Loi',
      mpCost: 40,
      cooldown: 13.2,
      damageMultiplier: 4.95,
      radius: 9.4,
      kind: 'dream_butterfly_storm',
      colorHex: 0xe879f9,
      colorCss: '#f472b6',
      icon: '🦋',
    },
  },
  DaoNguyetLy: {
    id: 'DaoNguyetLy',
    gender: 'female',
    styleTag: 'Mùa Hè · Tiên Hoa',
    title: 'Nhật Hoa Tiên Tử · Tóc Vàng Cài Hoa',
    heroName: 'Đào Nguyệt Ly',
    element: 'Tho',
    modelKey: 'VrmFlowerGirl',
    roleSummary: 'Thiếu nữ tóc vàng dài cài hoa đỏ tươi sáng, chuyên hộ thuẫn hoa giáp, địa chấn & Nhật Hoa Thiên Vũ!',
    baseHp: 205,
    baseMp: 118,
    baseAttack: 31,
    baseDefense: 13,
    moveSpeed: 7.4,
    critChance: 0.28,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.34,
    accentColor: '#facc15',
    skills: [
      {
        slot: 1,
        id: 'nhat-hoa-chan-dia',
        name: 'Nhật Hoa Chấn Địa',
        description: 'Giáng đao tạo sóng chấn địa hoa vàng 6.2m đánh choáng & phá giáp yêu ma.',
        element: 'Tho',
        mpCost: 20,
        cooldown: 4.2,
        damageMultiplier: 2.65,
        range: 6.2,
        radius: 6.2,
        kind: 'earth_slam',
        colorHex: 0xfacc15,
        icon: '🌻',
      },
      {
        slot: 2,
        id: 'hoa-giap-ho-tam',
        name: 'Hoa Giáp Hộ Tâm',
        description: 'Tạo hộ thuẫn hoa kim giảm 55% sát thương trong 7.5s, hồi 24% HP & +24 Đao Ý.',
        element: 'Tho',
        mpCost: 22,
        cooldown: 8.0,
        damageMultiplier: 0,
        range: 0,
        radius: 3.0,
        kind: 'shield_buff',
        colorHex: 0xfbbf24,
        icon: '🛡️',
      },
      {
        slot: 3,
        id: 'kim-hoa-kiem-vu',
        name: 'Kim Hoa Kiếm Vũ',
        description: 'Triệu hồi mưa kiếm hoa kim giáng xuống nghiền nát đội hình yêu ma.',
        element: 'Kim',
        mpCost: 28,
        cooldown: 6.5,
        damageMultiplier: 3.1,
        range: 8.5,
        radius: 5.0,
        kind: 'sword_rain',
        colorHex: 0xfde047,
        icon: '✨',
      },
    ],
    ultimate: {
      id: 'nhat-hoa-thien-vu',
      name: 'Nhật Hoa Thiên Vũ · Kim Quang Đại Trận',
      shortName: 'Nhật Hoa',
      description: 'Mở đại trận hoa mặt trời 9.6m giáng cột ánh sáng hoàng kim làm choáng 2.4s, phá giáp & hồi 25% HP đội!',
      element: 'Tho',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 4.9,
      radius: 9.6,
      kind: 'sunflower_radiance',
      colorHex: 0xfacc15,
      colorCss: '#fde047',
      icon: '🌻',
    },
  },
  KimonoKiem: {
    id: 'KimonoKiem',
    gender: 'male',
    styleTag: 'Nhật Bản · Kimono',
    title: 'Kimono Kiếm Sư · Cư Hợp Lôi Đao',
    heroName: 'Lý Thanh Phong',
    element: 'Loi',
    modelKey: 'VrmXianYi',
    roleSummary: 'Nam kiếm khách mặc Kimono Nhật Bản truyền thống, tinh thông Bạt Đao Thuật (Iaido) & Cửu Thiên Lôi Thiểm!',
    baseHp: 192,
    baseMp: 108,
    baseAttack: 34,
    baseDefense: 11,
    moveSpeed: 7.6,
    critChance: 0.34,
    basicAttackRange: 3.55,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.32,
    accentColor: '#818cf8',
    skills: [
      {
        slot: 1,
        id: 'bat-dao-loi-thiem',
        name: 'Bạt Đao · Lôi Thiểm',
        description: 'Thu đao vào vỏ rồi bạt đao lướt chớp 8.2m chém xuyên toàn bộ kẻ địch kèm tia sét!',
        element: 'Loi',
        mpCost: 20,
        cooldown: 3.6,
        damageMultiplier: 2.65,
        range: 8.2,
        radius: 3.2,
        kind: 'dash_slash',
        colorHex: 0x818cf8,
        icon: '⛩️',
      },
      {
        slot: 2,
        id: 'phong-lam-hoa-son',
        name: 'Phong Lâm Hỏa Sơn',
        description: 'Tạo kiếm khí hộ thể giảm 55% sát thương trong 6.5s, hồi 20% HP & +24 Đao Ý.',
        element: 'Kim',
        mpCost: 22,
        cooldown: 8.2,
        damageMultiplier: 0,
        range: 0,
        radius: 3.0,
        kind: 'shield_buff',
        colorHex: 0x38bdf8,
        icon: '🏯',
      },
      {
        slot: 3,
        id: 'tam-thien-loi-van',
        name: 'Tam Thiên Lôi Vẫn',
        description: 'Vung kiếm gọi 4 đạo lôi đình giáng xuống tiêu diệt yêu ma tầm xa.',
        element: 'Loi',
        mpCost: 26,
        cooldown: 5.4,
        damageMultiplier: 2.8,
        range: 14.5,
        radius: 3.6,
        kind: 'lightning_strike',
        colorHex: 0xa855f7,
        icon: '⚡',
      },
    ],
    ultimate: {
      id: 'cu-hop-cuu-thien-tram',
      name: 'Cư Hợp · Cửu Thiên Lôi Thiểm',
      shortName: 'Bạt Đao',
      description: 'Khai mở kiếm vực Kimono 9.6m phóng 6 nhát Bạt Đao Lôi Quang chém tan mọi yêu ma & làm choáng 2.4s!',
      element: 'Loi',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 5.15,
      radius: 9.6,
      kind: 'kimono_iaido',
      colorHex: 0x818cf8,
      colorCss: '#a5b4fc',
      icon: '⛩️',
    },
  },
  HanPhucDao: {
    id: 'HanPhucDao',
    gender: 'male',
    styleTag: 'Trung Quốc · Cổ Phục',
    title: 'Cổ Phục Đao Tôn · Xích Long Tông Sư',
    heroName: 'Triệu Vô Cực',
    element: 'Hoa',
    modelKey: 'VrmChina',
    roleSummary: 'Nam tông sư mặc cổ phục Trung Quốc đỏ rực, uy lực bá đạo với Xích Long Chấn Địa & Chân Long Trấn Thiên Ấn!',
    baseHp: 218,
    baseMp: 105,
    baseAttack: 33,
    baseDefense: 14,
    moveSpeed: 7.2,
    critChance: 0.26,
    basicAttackRange: 3.6,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.36,
    accentColor: '#ef4444',
    skills: [
      {
        slot: 1,
        id: 'xich-long-chan-dia',
        name: 'Xích Long Chấn Địa',
        description: 'Giáng trọng đao tạo sóng chấn địa hỏa long 6.4m làm choáng & thiêu đốt kẻ địch.',
        element: 'Hoa',
        mpCost: 20,
        cooldown: 4.2,
        damageMultiplier: 2.7,
        range: 6.4,
        radius: 6.4,
        kind: 'earth_slam',
        colorHex: 0xef4444,
        icon: '🐉',
      },
      {
        slot: 2,
        id: 'long-viem-pha-khong',
        name: 'Long Viêm Phá Không',
        description: 'Chém phóng hỏa long đao ba bay xa 14.5m nổ tung diện rộng.',
        element: 'Hoa',
        mpCost: 22,
        cooldown: 4.0,
        damageMultiplier: 2.6,
        range: 14.5,
        radius: 4.4,
        kind: 'projectile_aoe',
        colorHex: 0xf97316,
        icon: '🔥',
      },
      {
        slot: 3,
        id: 'kim-long-ho-the',
        name: 'Kim Long Hộ Thể',
        description: 'Hộ thuẫn Chân Long giảm 55% sát thương trong 7.5s, hồi 24% HP & +22 Đao Ý.',
        element: 'Tho',
        mpCost: 24,
        cooldown: 8.5,
        damageMultiplier: 0,
        range: 0,
        radius: 3.0,
        kind: 'shield_buff',
        colorHex: 0xfbbf24,
        icon: '🏮',
      },
    ],
    ultimate: {
      id: 'chan-long-tran-thien',
      name: 'Chân Long Cổ Phục · Trấn Thiên Ấn',
      shortName: 'Long Ấn',
      description: 'Giáng đại ấn Chân Long Hỏa Kim 9.8m nghiền nát yêu ma, thiêu đốt cực mạnh & tạo hộ thuẫn cho bản thân!',
      element: 'Hoa',
      mpCost: 40,
      cooldown: 14.0,
      damageMultiplier: 5.2,
      radius: 9.8,
      kind: 'dragon_emperor_seal',
      colorHex: 0xef4444,
      colorCss: '#f87171',
      icon: '🐉',
    },
  },
  MacDiepYen: {
    id: 'MacDiepYen',
    gender: 'female',
    styleTag: 'Gợi Cảm · Hở Eo · Quần Ngắn',
    title: 'Mị Ảnh Lôi Cơ · Croptop Hở Eo Quần Short',
    heroName: 'Mặc Điệp Yến',
    element: 'Loi',
    modelKey: 'VrmMidriffShorts',
    roleSummary: 'Nữ sát thủ gợi cảm áo croptop ren hở eo, quần short đen & tất đùi ren trắng, tốc đánh sét cực nhanh!',
    baseHp: 174,
    baseMp: 120,
    baseAttack: 36,
    baseDefense: 8,
    moveSpeed: 8.3,
    critChance: 0.4,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.27,
    accentColor: '#c084fc',
    skills: [
      {
        slot: 1,
        id: 'mi-anh-thuan-sat',
        name: 'Mị Ảnh Thuấn Sát',
        description: 'Lướt chém tia chớp tím 6.4m xuyên qua đội hình yêu ma & để lại ấn Lôi Điện.',
        element: 'Loi',
        mpCost: 18,
        cooldown: 3.6,
        damageMultiplier: 2.55,
        range: 6.4,
        radius: 3.2,
        kind: 'dash_slash',
        colorHex: 0xc084fc,
        icon: '🖤',
      },
      {
        slot: 2,
        id: 'hac-diep-thien-loi',
        name: 'Hắc Điệp Thiên Lôi',
        description: 'Gọi 4 cột Thiên Lôi tím đen đánh thẳng từ trời xuống gây choáng & sát thương cực đại!',
        element: 'Loi',
        mpCost: 24,
        cooldown: 5.5,
        damageMultiplier: 3.05,
        range: 10.5,
        radius: 4.5,
        kind: 'lightning_strike',
        colorHex: 0xa855f7,
        icon: '⚡',
      },
      {
        slot: 3,
        id: 'loi-vu-lien-hoan',
        name: 'Lôi Vũ Liên Hoàn',
        description: 'Xoay vòng phát tán 5 tia kiếm khí Lôi Điện hình quạt 11m xuyên phá yêu ma.',
        element: 'Loi',
        mpCost: 20,
        cooldown: 4.8,
        damageMultiplier: 2.4,
        range: 11.0,
        radius: 2.4,
        kind: 'fan_projectiles',
        colorHex: 0xe879f9,
        icon: '🦋',
      },
    ],
    ultimate: {
      id: 'mi-anh-hac-loi-vu',
      name: 'Mị Ảnh Hắc Lôi Vũ',
      shortName: 'Hắc Lôi',
      description: 'Mở lĩnh vực Hắc Điệp Lôi Vũ 9.4m, triệu hồi bão sét tím đen & lưỡi đao điện xé nát yêu ma!',
      element: 'Loi',
      mpCost: 38,
      cooldown: 13.0,
      damageMultiplier: 5.3,
      radius: 9.4,
      kind: 'shadow_velvet_storm',
      colorHex: 0xc084fc,
      colorCss: '#d8b4fe',
      icon: '🖤',
    },
  },
  MieuHaSan: {
    id: 'MieuHaSan',
    gender: 'female',
    styleTag: 'Bikini Hè · Tai Mèo',
    title: 'Hải Miêu Tiên Tử · Bikini Bãi Biển',
    heroName: 'Miêu Hạ San',
    element: 'Thuy',
    modelKey: 'VrmBeachBikini',
    roleSummary: 'Nữ miêu tiên mặc bikini 2 mảnh bãi biển mát mẻ & tất đùi trắng, tạo Sóng Biển Thủy Triều & kích Bốc Hơi ×2.0!',
    baseHp: 178,
    baseMp: 124,
    baseAttack: 34,
    baseDefense: 8,
    moveSpeed: 8.2,
    critChance: 0.36,
    basicAttackRange: 3.5,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.28,
    accentColor: '#22d3ee',
    skills: [
      {
        slot: 1,
        id: 'mieu-trieu-xung-kich',
        name: 'Miêu Triều Xung Kích',
        description: 'Dâng sóng biển bích lam 6.0m quanh thân, gắn Thủy Ấn diện rộng cho cả đội kích phản ứng.',
        element: 'Thuy',
        mpCost: 18,
        cooldown: 4.0,
        damageMultiplier: 2.5,
        range: 6.0,
        radius: 6.0,
        kind: 'water_surge',
        colorHex: 0x22d3ee,
        icon: '👙',
      },
      {
        slot: 2,
        id: 'hai-diep-thuy-kiem',
        name: 'Hải Điệp Thủy Kiếm',
        description: 'Bắn 5 luồng thủy kiếm biển xanh tầm xa 12m xuyên thấu mọi yêu ma phía trước.',
        element: 'Thuy',
        mpCost: 22,
        cooldown: 4.8,
        damageMultiplier: 2.45,
        range: 12.0,
        radius: 2.6,
        kind: 'fan_projectiles',
        colorHex: 0x38bdf8,
        icon: '🌊',
      },
      {
        slot: 3,
        id: 'bien-xanh-ho-tam',
        name: 'Biển Xanh Dưỡng Tâm',
        description: 'Suối nước biển mát lành hồi 30% HP & tăng 35% tốc độ đánh trong 6s.',
        element: 'Thuy',
        mpCost: 20,
        cooldown: 7.5,
        damageMultiplier: 0,
        range: 0,
        radius: 3.6,
        kind: 'heal_buff',
        colorHex: 0x67e8f9,
        icon: '🐚',
      },
    ],
    ultimate: {
      id: 'hai-trieu-mi-anh-boc',
      name: 'Hải Triều Mị Ảnh Bộc',
      shortName: 'Hải Triều',
      description: 'Triệu hồi lốc xoáy biển xanh 9.6m cuốn bay yêu ma, kích Bốc Hơi / Đóng Băng liên hoàn!',
      element: 'Thuy',
      mpCost: 38,
      cooldown: 13.0,
      damageMultiplier: 5.15,
      radius: 9.6,
      kind: 'bikini_tidal_bloom',
      colorHex: 0x06b6d4,
      colorCss: '#22d3ee',
      icon: '🌊',
    },
  },
  DaMieuLinh: {
    id: 'DaMieuLinh',
    gender: 'female',
    styleTag: 'Gothic · Váy Ngắn · Tai Mèo',
    title: 'Dạ Miêu Yêu Cơ · Váy Yếm Ngắn Hở Vai',
    heroName: 'Dạ Miêu Linh',
    element: 'Hoa',
    modelKey: 'VrmGothCatMini',
    roleSummary: 'Nữ miêu gothic tóc đen tím váy ngắn hở vai quyến rũ, chuyên xoáy Hỏa Vũ hút máu & thiêu đốt cực mạnh!',
    baseHp: 176,
    baseMp: 118,
    baseAttack: 36,
    baseDefense: 8,
    moveSpeed: 8.15,
    critChance: 0.39,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.28,
    accentColor: '#fb7185',
    skills: [
      {
        slot: 1,
        id: 'da-mieu-huyet-toan',
        name: 'Dạ Miêu Hỏa Toàn',
        description: 'Xoáy lửa hồng đen 5.8m hút 22% sát thương thành HP & gắn Hỏa Ấn thiêu đốt.',
        element: 'Hoa',
        mpCost: 19,
        cooldown: 4.2,
        damageMultiplier: 2.65,
        range: 5.8,
        radius: 5.8,
        kind: 'blood_vortex',
        colorHex: 0xf43f5e,
        icon: '🐱',
      },
      {
        slot: 2,
        id: 'ma-diem-thuan-tram',
        name: 'Ma Diễm Thuấn Trảm',
        description: 'Lao xẹt lửa đen 6.6m chém chí mạng xuyên qua mục tiêu.',
        element: 'Hoa',
        mpCost: 18,
        cooldown: 3.8,
        damageMultiplier: 2.55,
        range: 6.6,
        radius: 3.2,
        kind: 'dash_slash',
        colorHex: 0xf97316,
        icon: '🔥',
      },
      {
        slot: 3,
        id: 'doan-hon-hoa-vu',
        name: 'Đoạn Hồn Hỏa Vũ',
        description: 'Phóng 5 tia lửa ma mị 11m đốt cháy mọi kẻ địch trên đường bay.',
        element: 'Hoa',
        mpCost: 22,
        cooldown: 5.0,
        damageMultiplier: 2.45,
        range: 11.0,
        radius: 2.5,
        kind: 'fan_projectiles',
        colorHex: 0xfb7185,
        icon: '🥀',
      },
    ],
    ultimate: {
      id: 'da-mieu-phuong-hoa-tram',
      name: 'Dạ Miêu Phượng Hỏa Trảm',
      shortName: 'Ma Hỏa',
      description: 'Bùng nổ lốc lửa hồng đen 9.4m thiêu rụi chiến trường, hồi sinh lực & kích nổ Quá Tải!',
      element: 'Hoa',
      mpCost: 38,
      cooldown: 13.5,
      damageMultiplier: 5.35,
      radius: 9.4,
      kind: 'midnight_cat_inferno',
      colorHex: 0xf43f5e,
      colorCss: '#fb7185',
      icon: '🔥',
    },
  },
  LamDaoTien: {
    id: 'LamDaoTien',
    gender: 'female',
    styleTag: 'Hở Vai · Cúp Ngực · Váy Ngắn',
    title: 'Đào Hoa Mị Tiên · Váy Hồng Cúp Ngực',
    heroName: 'Lâm Đào Tiên',
    element: 'Moc',
    modelKey: 'VrmPinkStrapless',
    roleSummary: 'Tiên tử tóc vàng cài hoa mặc váy hồng cúp ngực hở vai, vừa hồi máu toàn đội vừa triệu bão cánh hoa!',
    baseHp: 182,
    baseMp: 126,
    baseAttack: 33,
    baseDefense: 9,
    moveSpeed: 8.0,
    critChance: 0.34,
    basicAttackRange: 3.45,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.29,
    accentColor: '#f472b6',
    skills: [
      {
        slot: 1,
        id: 'dao-hoa-kiem-vu',
        name: 'Đào Hoa Kiếm Vũ',
        description: 'Gọi mưa linh kiếm cánh đào 5.6m xuyên phá yêu ma & kích Thảo Ấn.',
        element: 'Moc',
        mpCost: 19,
        cooldown: 4.5,
        damageMultiplier: 2.55,
        range: 8.5,
        radius: 5.6,
        kind: 'sword_rain',
        colorHex: 0xf472b6,
        icon: '🌸',
      },
      {
        slot: 2,
        id: 'xuan-hoa-phuc-nguyen',
        name: 'Xuân Hoa Phục Nguyên',
        description: 'Gió xuân hoa đào hồi 32% HP & tăng mạnh Đao Ý cho bản thân.',
        element: 'Moc',
        mpCost: 20,
        cooldown: 7.2,
        damageMultiplier: 0,
        range: 0,
        radius: 4.0,
        kind: 'heal_buff',
        colorHex: 0x34d399,
        icon: '🌺',
      },
      {
        slot: 3,
        id: 'hong-diep-lien-kich',
        name: 'Hồng Điệp Liên Kích',
        description: 'Lướt cánh hoa 6.2m chém liên hoàn diện rộng.',
        element: 'Moc',
        mpCost: 18,
        cooldown: 3.9,
        damageMultiplier: 2.45,
        range: 6.2,
        radius: 3.2,
        kind: 'dash_slash',
        colorHex: 0xfda4af,
        icon: '🎀',
      },
    ],
    ultimate: {
      id: 'dao-hoa-mi-vu-bao',
      name: 'Đào Hoa Mị Vũ Bão',
      shortName: 'Đào Vũ',
      description: 'Triệu hồi cơn bão hoa đào hồng rực 9.5m vừa sát thương cực đại vừa hồi 30% HP cả đội!',
      element: 'Moc',
      mpCost: 38,
      cooldown: 13.5,
      damageMultiplier: 5.05,
      radius: 9.5,
      kind: 'sakura_charm_tempest',
      colorHex: 0xf472b6,
      colorCss: '#f9a8d4',
      icon: '🌸',
    },
  },
  TuViNhi: {
    id: 'TuViNhi',
    gender: 'female',
    styleTag: 'Hở Vai · Váy Xẻ Tiên Hiệp',
    title: 'Tử Tinh Thánh Nữ · Váy Xẻ Hở Vai',
    heroName: 'Tử Vi Nhi',
    element: 'Kim',
    modelKey: 'VrmVioletFantasy',
    roleSummary: 'Thánh nữ tóc tím huyền mặc váy xẻ hở vai tiên hiệp, tinh thông Tử Tinh Kiếm Trận & Hộ Thuẫn Pha Lê!',
    baseHp: 188,
    baseMp: 122,
    baseAttack: 35,
    baseDefense: 10,
    moveSpeed: 7.95,
    critChance: 0.37,
    basicAttackRange: 3.55,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.29,
    accentColor: '#a78bfa',
    skills: [
      {
        slot: 1,
        id: 'tu-tinh-van-kiem',
        name: 'Tử Tinh Vạn Kiếm',
        description: 'Giáng mưa kiếm pha lê tím 5.8m cắt xuyên giáp phòng thủ yêu ma.',
        element: 'Kim',
        mpCost: 20,
        cooldown: 4.5,
        damageMultiplier: 2.65,
        range: 9.0,
        radius: 5.8,
        kind: 'sword_rain',
        colorHex: 0xa78bfa,
        icon: '💎',
      },
      {
        slot: 2,
        id: 'tu-vi-pha-le-thuan',
        name: 'Tử Vi Pha Lê Thuẫn',
        description: 'Dựng kết giới pha lê giảm 50% sát thương 6.5s & hồi 20% HP.',
        element: 'Kim',
        mpCost: 22,
        cooldown: 8.0,
        damageMultiplier: 0,
        range: 0,
        radius: 3.2,
        kind: 'shield_buff',
        colorHex: 0xc4b5fd,
        icon: '🛡️',
      },
      {
        slot: 3,
        id: 'tinh-ha-kiem-khi',
        name: 'Tinh Hà Kiếm Khí',
        description: 'Bắn 5 luồng kiếm khí tím bạc 12m xuyên phá toàn bộ yêu ma.',
        element: 'Kim',
        mpCost: 20,
        cooldown: 4.6,
        damageMultiplier: 2.5,
        range: 12.0,
        radius: 2.5,
        kind: 'fan_projectiles',
        colorHex: 0x818cf8,
        icon: '✨',
      },
    ],
    ultimate: {
      id: 'tu-tinh-van-kiem-vuc',
      name: 'Tử Tinh Vạn Kiếm Vực',
      shortName: 'Tử Kiếm',
      description: 'Mở kiếm vực Tử Tinh 9.6m giáng hàng chục cự kiếm pha lê nghiền nát & đóng băng yêu ma!',
      element: 'Kim',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 5.3,
      radius: 9.6,
      kind: 'amethyst_blade_sanctum',
      colorHex: 0xa78bfa,
      colorCss: '#c4b5fd',
      icon: '💎',
    },
  },
  PhuongKimHoang: {
    id: 'PhuongKimHoang',
    gender: 'female',
    styleTag: 'Tiên Hiệp Trung Hoa · Váy Xẻ Phượng Hoàng',
    title: 'Phượng Hoàng Thần Nữ · Đế Hậu Lửa Vàng',
    heroName: 'Phượng Kim Hoàng',
    element: 'Hoa',
    modelKey: 'VrmPhoenixGoddess',
    roleSummary: 'Thần nữ 3D phong cách Pháp Sư Trung Hoa đội vương miện Phượng Hoàng, váy lụa xẻ đùi cao & dải lửa vàng bay phấp phới!',
    baseHp: 196,
    baseMp: 132,
    baseAttack: 38,
    baseDefense: 10,
    moveSpeed: 8.15,
    critChance: 0.42,
    basicAttackRange: 3.6,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.28,
    accentColor: '#f59e0b',
    skills: [
      {
        slot: 1,
        id: 'phuong-hoang-liet-diem',
        name: 'Phượng Hoàng Liệt Diễm',
        description: 'Vung dải lửa phượng hoàng 6.5m thiêu đốt toàn bộ yêu ma & gắn Hỏa Ấn cực mạnh.',
        element: 'Hoa',
        mpCost: 20,
        cooldown: 4.2,
        damageMultiplier: 2.8,
        range: 6.5,
        radius: 6.2,
        kind: 'aoe_self',
        colorHex: 0xf59e0b,
        icon: '👑',
      },
      {
        slot: 2,
        id: 'kim-phuong-thien-vu',
        name: 'Kim Phượng Thiên Vũ',
        description: 'Triệu hồi mưa lông vũ lửa vàng 9.5m xuyên giáp & kích nổ Quá Tải / Bốc Hơi!',
        element: 'Hoa',
        mpCost: 24,
        cooldown: 5.2,
        damageMultiplier: 3.05,
        range: 9.5,
        radius: 5.8,
        kind: 'sword_rain',
        colorHex: 0xfb923c,
        icon: '🔥',
      },
      {
        slot: 3,
        id: 'than-phuong-ho-the',
        name: 'Thần Phượng Niết Bàn',
        description: 'Ánh lửa Niết Bàn tạo hộ thuẫn bất hoại 6.5s & hồi ngay 25% Sinh Lực.',
        element: 'Hoa',
        mpCost: 22,
        cooldown: 8.0,
        damageMultiplier: 0,
        range: 0,
        radius: 3.5,
        kind: 'shield_buff',
        colorHex: 0xfbbf24,
        icon: '✨',
      },
    ],
    ultimate: {
      id: 'phuong-hoang-niet-ban-chan-thien',
      name: 'Phượng Hoàng Niết Bàn · Phần Thiên',
      shortName: 'Phượng Hoàng',
      description: 'Đế Hậu Phượng Hoàng giáng lâm 10m, cuốn bão lửa vàng thiêu rụi yêu ma & hồi 35% HP cả đội!',
      element: 'Hoa',
      mpCost: 42,
      cooldown: 13.5,
      damageMultiplier: 5.6,
      radius: 10.0,
      kind: 'phoenix_empress_ascension',
      colorHex: 0xf59e0b,
      colorCss: '#fbbf24',
      icon: '👑',
    },
  },
  BachNgungBang: {
    id: 'BachNgungBang',
    gender: 'female',
    styleTag: 'Tiên Hiệp Trung Hoa · Yêu Hậu Tóc Trắng',
    title: 'Bạch Ngưng Băng · Hắc Hải Thần Cơ',
    heroName: 'Bạch Ngưng Băng',
    element: 'Kim',
    modelKey: 'VrmAbyssEmpress',
    roleSummary: 'Nữ cường nhân 3D Trung Quốc dáng cao chân dài, tóc trắng chấm đất, váy xẻ đen-đỏ & bốt chiến giáp!',
    baseHp: 192,
    baseMp: 126,
    baseAttack: 37,
    baseDefense: 11,
    moveSpeed: 8.2,
    critChance: 0.4,
    basicAttackRange: 3.6,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.28,
    accentColor: '#e2e8f0',
    skills: [
      {
        slot: 1,
        id: 'ngung-bang-thuan-sat',
        name: 'Ngưng Băng Thuấn Sát',
        description: 'Lướt hàn băng 6.8m chém chí mạng xuyên qua kẻ địch & giảm giáp phòng thủ.',
        element: 'Kim',
        mpCost: 19,
        cooldown: 3.8,
        damageMultiplier: 2.75,
        range: 6.8,
        radius: 3.4,
        kind: 'dash_slash',
        colorHex: 0x38bdf8,
        icon: '❄️',
      },
      {
        slot: 2,
        id: 'hac-hai-huyet-toan',
        name: 'Hắc Hải Băng Toàn',
        description: 'Xoáy hàn khí đỏ trắng 6.0m hút sinh lực & đóng băng yêu ma xung quanh.',
        element: 'Kim',
        mpCost: 22,
        cooldown: 4.8,
        damageMultiplier: 2.8,
        range: 6.0,
        radius: 6.0,
        kind: 'blood_vortex',
        colorHex: 0xf43f5e,
        icon: '🩸',
      },
      {
        slot: 3,
        id: 'han-bang-van-kiem',
        name: 'Hàn Băng Vạn Kiếm',
        description: 'Bắn 5 luồng băng kiếm đỏ bạc tầm xa 12.5m xuyên thủng giáp Boss.',
        element: 'Kim',
        mpCost: 21,
        cooldown: 4.8,
        damageMultiplier: 2.6,
        range: 12.5,
        radius: 2.6,
        kind: 'fan_projectiles',
        colorHex: 0x7dd3fc,
        icon: '🗡️',
      },
    ],
    ultimate: {
      id: 'bach-ngung-bang-tuyet-vuc',
      name: 'Bạch Ngưng Băng · Tuyệt Đối Băng Vực',
      shortName: 'Băng Đế',
      description: 'Mở lĩnh vực Băng Đế 9.8m đóng băng yêu ma 3.0s, phá giáp & bùng nổ pha lê hàn băng!',
      element: 'Kim',
      mpCost: 40,
      cooldown: 13.5,
      damageMultiplier: 5.5,
      radius: 9.8,
      kind: 'abyssal_empress_domain',
      colorHex: 0x38bdf8,
      colorCss: '#bae6fd',
      icon: '❄️',
    },
  },
  ChienGiapMa: {
    id: 'ChienGiapMa',
    gender: 'male',
    styleTag: 'Chiến Giáp · Ma Đao',
    title: 'Hắc Giáp Chiến Thần · Phá Quân Ma Đao',
    heroName: 'Lục Hắc Uyên',
    element: 'Ma',
    modelKey: 'VrmBattle',
    roleSummary: 'Nam chiến binh khoác chiến giáp đen tối, chuyên áp sát càn quét, hút máu cuồng chiến & Phá Quân Trảm!',
    baseHp: 210,
    baseMp: 98,
    baseAttack: 35,
    baseDefense: 13,
    moveSpeed: 7.4,
    critChance: 0.3,
    basicAttackRange: 3.55,
    basicAttackIsRanged: false,
    basicAttackCooldown: 0.34,
    accentColor: '#a855f7',
    skills: [
      {
        slot: 1,
        id: 'hac-uyen-xoay-dao',
        name: 'Hắc Uyên Huyết Toàn',
        description: 'Xoáy ma đao hút máu 5.8m gây sát thương bùng nổ & hồi phục sinh lực theo số địch trúng đòn.',
        element: 'Ma',
        mpCost: 20,
        cooldown: 4.4,
        damageMultiplier: 2.75,
        range: 5.8,
        radius: 5.8,
        kind: 'blood_vortex',
        colorHex: 0xa855f7,
        icon: '🛡️',
      },
      {
        slot: 2,
        id: 'pha-quan-xung-phong',
        name: 'Phá Quân Xung Phong',
        description: 'Xông pha 7.5m chém vỡ đội hình yêu ma kèm sát thương Hỏa-Ma bạo kích.',
        element: 'Hoa',
        mpCost: 18,
        cooldown: 3.8,
        damageMultiplier: 2.55,
        range: 7.5,
        radius: 3.2,
        kind: 'dash_slash',
        colorHex: 0xf43f5e,
        icon: '⚔️',
      },
      {
        slot: 3,
        id: 'ma-diem-van-kiem',
        name: 'Ma Diễm Vẫn Kiếm',
        description: 'Triệu hồi mưa hắc đao giáng xuống nghiền nát khu vực phía trước.',
        element: 'Ma',
        mpCost: 28,
        cooldown: 6.6,
        damageMultiplier: 3.1,
        range: 8.0,
        radius: 5.0,
        kind: 'sword_rain',
        colorHex: 0xc084fc,
        icon: '☄️',
      },
    ],
    ultimate: {
      id: 'hac-uyen-pha-quan',
      name: 'Hắc Uyên Chiến Thần · Phá Quân Trảm',
      shortName: 'Phá Quân',
      description: 'Bùng nổ ma diễm tím-đỏ 9.5m chém liên hoàn gây 100% bạo kích, phá giáp & hút máu cực mạnh!',
      element: 'Ma',
      mpCost: 40,
      cooldown: 14.0,
      damageMultiplier: 5.25,
      radius: 9.5,
      kind: 'abyss_armor_breaker',
      colorHex: 0x9333ea,
      colorCss: '#c084fc',
      icon: '⚔️',
    },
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

export type ElementalReactionId =
  | 'overload'
  | 'aggravate'
  | 'burning'
  | 'superconduct'
  | 'melt'
  | 'vaporize'
  | 'electro_charged'
  | 'freeze'
  | 'bloom';

export interface ElementalAuraState {
  element: ElementType;
  remaining: number;
}

export type ChargeTier = 0 | 1 | 2 | 3;

export interface ChargedSkillReleaseResult {
  tier: ChargeTier;
  isPerfect: boolean;
  damageMultiplier: number;
  mpCost: number;
  cooldown: number;
  range: number;
  width: number;
  lightningCount: number;
  stunDuration: number;
  guaranteedCrit: boolean;
  label: string;
  colorHex: number;
  colorCss: string;
}

export interface PartyMemberState {
  classId: HeroClassId;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  skillCds: [number, number, number];
  ultCd: number;
  chargeCd: number;
  burstEnergy: number; // 0..100 Genshin Elemental Burst gauge
}

export type SaveSlotId = 1 | 2 | 3;

export interface SavePositionSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SaveDataV2 {
  version: 2;
  slot: SaveSlotId;
  savedAt: string;
  playTimeSeconds: number;
  timeOfDay: 'day' | 'sunset' | 'night';
  player: PlayerState;
  quest: QuestState;
  position?: SavePositionSnapshot;
  unlockedWaypoints: string[];
  activeSquad: HeroClassId[];
  partyRoster?: Partial<Record<HeroClassId, PartyMemberState>>;
  skillForge?: SkillForgeState;
  wardrobe?: OutfitWardrobeState;
}

export interface SaveSlotSummary {
  slot: SaveSlotId;
  empty: boolean;
  savedAt?: string;
  heroName?: string;
  classId?: HeroClassId;
  level?: number;
  realmName?: string;
  zoneLabel?: string;
  playTimeSeconds?: number;
  squadCount?: number;
}
