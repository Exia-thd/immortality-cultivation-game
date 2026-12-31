import type { ExploreState } from './exploration';
import type { DungeonProgress } from './dungeonRun';
import type { CultivationState } from './cultivation/state';
import type { EquipmentState, GearBonuses } from './equipment';
import { type InputGroup, type InventoryState, type QuestJournal } from './quest/questTypes';
import { type SkillForgeState } from './skillForge';
import { type OutfitWardrobeState } from './outfitCatalog';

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
  | 'ChienGiapMa'
  | 'PhongNhanJett'
  | 'QuyenNuHocDuong'
  | 'ThieuNuPunk'
  | 'DaMiHoangHon'
  | 'VuNuLeggings'
  | 'CoBeKeoNgot'
  | 'TuyetMaiMielsie'
  | 'HuyetTocNuVuong'
  | 'ThieuNuHoodie'
  | 'ChienCoAnhDaoV2'
  | 'BongChuyenHaNhatV2'
  | 'TuyetMaiMielsieV2'
  | 'LangHieuVu'
  | 'BachYTienNu'
  | 'HoaVuKyBao'
  | 'HaLamDoThi'
  | 'LuyenTruMitsuri'
  | 'NuChienBinhCammy'
  | 'HaiYenHaNhat'
  | 'AnhKimHaiDao'
  | 'HacSaBiAn'
  | 'RosalynxNuTuong'
  | 'HacNgocDaHoi'
  | 'HongDiepDaHoi'
  | 'AerithHongY'
  | 'CyberpunkHongAnh'
  | 'HinataBikini'
  | 'NgocDaoTienCo'
  | 'ThanhNhaDuoiNgua';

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
  | 'VrmReviewAnhDao'
  | 'VrmReviewHaVu'
  | 'VrmReviewTuyetMai'
  | 'SfJett'
  | 'SfSchoolFighter'
  | 'SfPunkGirl'
  | 'SfSexyGirl'
  | 'SfLeggingsGirl'
  | 'SfJustAGirl'
  | 'SfMielsie'
  | 'SfVampireGirl'
  | 'SfAsianHoodie'
  | 'SfLingXiaoyu'
  | 'SfAncientChina'
  | 'SfMaiQipao'
  | 'SfWoman01'
  | 'SfMitsuriBikini'
  | 'SfCammyBikini'
  | 'SfBikiniSummer2'
  | 'SfBlondeBikini'
  | 'SfBlackBikini'
  | 'SfRosalynxPink'
  | 'SfRuffleDress'
  | 'SfSexyDressWoman'
  | 'SfAerithDress'
  | 'SfCyberpunkWomen'
  | 'SfHinataBikini'
  | 'SfStylizedTpose'
  | 'SfEleganceSimplicity'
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
  | 'abyss_armor_breaker'
  | 'wind_blade_storm'
  | 'school_sakura_barrage'
  | 'bushido_thunder_fang'
  | 'summer_spike_tsunami'
  | 'neon_punk_shockwave'
  | 'crimson_velvet_burst'
  | 'violet_acrobat_nova'
  | 'candy_dream_vortex'
  | 'ninefold_wraith_eclipse'
  | 'snowberry_frost_bloom'
  | 'vampire_crimson_domain'
  | 'hoodie_azure_pulse';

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
  /** Derived from equipment; recomputed on load, never trusted from a save. */
  gear?: GearBonuses;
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
  /** Optional 3D vertical range so flying/jumping clears low props while tall cliffs & pavilions still block! */
  minY?: number;
  maxY?: number;
  /** Allows the player to land & walk cleanly on top of boulders, cliffs, fire pits & platforms. */
  walkableTop?: boolean;
  /** Skipped by camera spring-arm raycast (thin lamp posts / small barrels) to keep camera silky smooth. */
  ignoreCamera?: boolean;
}

export interface SaveDataV1 {
  version: 1;
  savedAt: string;
  player: PlayerState;
  quest: QuestState;
}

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

/** Quest-era progress. Saves older than V3 are migrated by `migrateProgressFromV2`. */
export interface QuestProgressState {
  journal: QuestJournal;
  inventory: InventoryState;
  unlockedInputs: InputGroup[];
  /** Heroes a new save still has to earn. Always empty for saves made before V3. */
  lockedHeroes: HeroClassId[];
  equipment: EquipmentState;
  dungeon: DungeonProgress;
  /** Dao fruit ids the player owns. */
  daoFruits: string[];
  cultivation: CultivationState;
  explore: ExploreState;
}

export interface SaveDataV3 extends Omit<SaveDataV2, 'version'> {
  version: 3;
  progress: QuestProgressState;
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
