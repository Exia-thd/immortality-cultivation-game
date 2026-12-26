import { ElementType, HeroClassId, SkillDefinition } from './types';
import { HERO_CLASSES } from '../data/heroes/index';

export const MAX_SKILL_LEVEL = 5;

export type SkillSlotKey = 's1' | 's2' | 's3' | 'ult';

export interface SkillLevelTier {
  level: number;
  dmgMult: number;
  cdMult: number;
  radiusMult: number;
  extraHits: number;
  pointCost: number;
  stoneCost: number;
  perkLabel: string;
}

export const SKILL_UPGRADE_TIERS: readonly SkillLevelTier[] = [
  { level: 1, dmgMult: 1.0, cdMult: 1.0, radiusMult: 1.0, extraHits: 0, pointCost: 0, stoneCost: 0, perkLabel: 'Cơ bản' },
  { level: 2, dmgMult: 1.2, cdMult: 0.94, radiusMult: 1.08, extraHits: 0, pointCost: 1, stoneCost: 35, perkLabel: '+20% ST · -6% CD' },
  { level: 3, dmgMult: 1.42, cdMult: 0.88, radiusMult: 1.16, extraHits: 1, pointCost: 1, stoneCost: 75, perkLabel: 'Đột Biến I: +1 Đợt Nổ Phụ' },
  { level: 4, dmgMult: 1.68, cdMult: 0.82, radiusMult: 1.24, extraHits: 1, pointCost: 2, stoneCost: 130, perkLabel: '+68% ST · -18% CD' },
  { level: 5, dmgMult: 2.0, cdMult: 0.75, radiusMult: 1.35, extraHits: 2, pointCost: 2, stoneCost: 210, perkLabel: 'Đột Biến MAX: ×2 ST · +2 Đợt Bộc Phát' },
];

export type ImmortalScrollId =
  | 'van_kiem_quy_tong'
  | 'cuu_thien_loi_an'
  | 'phuong_vu_cuu_thien'
  | 'bang_phach_phong_an'
  | 'thuong_long_pha_hai'
  | 'thanh_moc_phuc_sinh'
  | 'thai_cuc_nham_thuan'
  | 'huyet_nguyet_ma_tram';

export interface ImmortalScrollDef {
  id: ImmortalScrollId;
  name: string;
  shortName: string;
  icon: string;
  element: ElementType;
  mpCost: number;
  cooldown: number;
  damageMultiplier: number;
  radius: number;
  unlockStoneCost: number;
  colorHex: number;
  colorCss: string;
  vfxStyle: 'sword_rain' | 'thunder_storm' | 'phoenix_fire' | 'frost_nova' | 'water_surge' | 'nature_heal' | 'earth_shield' | 'blood_slash';
  healRatio?: number;
  shieldSec?: number;
  freezeSec?: number;
  stunSec?: number;
  lifestealRatio?: number;
  description: string;
}

export const IMMORTAL_SCROLLS: readonly ImmortalScrollDef[] = [
  {
    id: 'van_kiem_quy_tong',
    name: 'Vạn Kiếm Quy Tông',
    shortName: 'Vạn Kiếm',
    icon: '⚔️',
    element: 'Kim',
    mpCost: 26,
    cooldown: 7.5,
    damageMultiplier: 2.45,
    radius: 6.2,
    unlockStoneCost: 0,
    colorHex: 0x38bdf8,
    colorCss: '#38bdf8',
    vfxStyle: 'sword_rain',
    description: 'Triệu hồi 12 thanh linh kiếm xoay tròn giáng xuống xuyên giáp diện rộng.',
  },
  {
    id: 'cuu_thien_loi_an',
    name: 'Cửu Thiên Lôi Ấn',
    shortName: 'Lôi Ấn',
    icon: '⚡',
    element: 'Loi',
    mpCost: 30,
    cooldown: 8.5,
    damageMultiplier: 2.7,
    radius: 6.8,
    unlockStoneCost: 60,
    colorHex: 0xc084fc,
    colorCss: '#c084fc',
    vfxStyle: 'thunder_storm',
    stunSec: 1.6,
    description: 'Giáng 5 cột Thiên Lôi 5 lớp tạo điện trường làm tê liệt & choáng yêu ma 1.6s.',
  },
  {
    id: 'phuong_vu_cuu_thien',
    name: 'Phượng Vũ Cửu Thiên',
    shortName: 'Phượng Vũ',
    icon: '🔥',
    element: 'Hoa',
    mpCost: 28,
    cooldown: 8.0,
    damageMultiplier: 2.65,
    radius: 6.6,
    unlockStoneCost: 65,
    colorHex: 0xf97316,
    colorCss: '#f97316',
    vfxStyle: 'phoenix_fire',
    description: 'Bão lửa Phượng Hoàng quét sạch xung quanh, gắn Hỏa Ấn kích hoạt Quá Tải / Bốc Hơi.',
  },
  {
    id: 'bang_phach_phong_an',
    name: 'Băng Phách Phong Ấn',
    shortName: 'Băng Ấn',
    icon: '❄️',
    element: 'Kim',
    mpCost: 28,
    cooldown: 8.5,
    damageMultiplier: 2.4,
    radius: 6.4,
    unlockStoneCost: 70,
    colorHex: 0x67e8f9,
    colorCss: '#67e8f9',
    vfxStyle: 'frost_nova',
    freezeSec: 2.6,
    description: 'Đóng băng cứng toàn bộ yêu ma trong phạm vi 6.4m suốt 2.6s rồi nổ tinh thể băng.',
  },
  {
    id: 'thuong_long_pha_hai',
    name: 'Thương Long Phá Hải',
    shortName: 'Thương Long',
    icon: '🌊',
    element: 'Thuy',
    mpCost: 26,
    cooldown: 7.8,
    damageMultiplier: 2.55,
    radius: 7.0,
    unlockStoneCost: 70,
    colorHex: 0x0ea5e9,
    colorCss: '#38bdf8',
    vfxStyle: 'water_surge',
    description: 'Sóng rồng nước xanh cuồn cuộn đẩy lùi yêu ma & gắn Thủy Ấn diện rộng.',
  },
  {
    id: 'thanh_moc_phuc_sinh',
    name: 'Thanh Mộc Phục Sinh',
    shortName: 'Phục Sinh',
    icon: '🌿',
    element: 'Moc',
    mpCost: 24,
    cooldown: 9.5,
    damageMultiplier: 1.85,
    radius: 6.5,
    unlockStoneCost: 60,
    colorHex: 0x34d399,
    colorCss: '#34d399',
    vfxStyle: 'nature_heal',
    healRatio: 0.32,
    description: 'Hồi ngay 32% HP cho nhân vật + lan tỏa linh khí Thảo Mộc sát thương xung quanh.',
  },
  {
    id: 'thai_cuc_nham_thuan',
    name: 'Thái Cực Nham Thuẫn',
    shortName: 'Nham Thuẫn',
    icon: '🪨',
    element: 'Tho',
    mpCost: 25,
    cooldown: 9.5,
    damageMultiplier: 2.1,
    radius: 6.0,
    unlockStoneCost: 65,
    colorHex: 0xfbbf24,
    colorCss: '#fbbf24',
    vfxStyle: 'earth_shield',
    shieldSec: 7.0,
    stunSec: 1.2,
    description: 'Dựng hộ thuẫn Bát Quái bất hoại 7s & chấn động mặt đất làm choáng yêu ma.',
  },
  {
    id: 'huyet_nguyet_ma_tram',
    name: 'Huyết Nguyệt Ma Trảm',
    shortName: 'Huyết Trảm',
    icon: '🌙',
    element: 'Hoa',
    mpCost: 30,
    cooldown: 8.5,
    damageMultiplier: 2.85,
    radius: 6.4,
    unlockStoneCost: 85,
    colorHex: 0xf43f5e,
    colorCss: '#fb7185',
    vfxStyle: 'blood_slash',
    lifestealRatio: 0.28,
    description: 'Chém 3 luồng huyết nguyệt tầm rộng cực bạo kích, hút 28% sát thương thành HP!',
  },
];

export function getScrollById(id: ImmortalScrollId): ImmortalScrollDef {
  return IMMORTAL_SCROLLS.find((s) => s.id === id) ?? IMMORTAL_SCROLLS[0];
}

export type FusionIngredientRef =
  | { kind: 'hero_skill'; heroId: HeroClassId; slot: 1 | 2 | 3 }
  | { kind: 'scroll'; scrollId: ImmortalScrollId };

export interface FusedSkillDef {
  id: string;
  name: string;
  shortName: string;
  icon: string;
  primaryElement: ElementType;
  secondaryElement: ElementType;
  sourceA: FusionIngredientRef;
  sourceB: FusionIngredientRef;
  damageMultiplier: number;
  mpCost: number;
  cooldown: number;
  radius: number;
  colorHex: number;
  secondaryColorHex: number;
  colorCss: string;
  recipeTag: string;
  healRatio?: number;
  shieldSec?: number;
  freezeSec?: number;
  stunSec?: number;
  lifestealRatio?: number;
  vfxPrimary: ImmortalScrollDef['vfxStyle'];
  vfxSecondary: ImmortalScrollDef['vfxStyle'];
  description: string;
}

export type EquippedExtraSkill =
  | { kind: 'scroll'; scrollId: ImmortalScrollId }
  | { kind: 'fused'; fusedId: string };

export interface SkillForgeState {
  skillPoints: number;
  heroSkillLevels: Partial<Record<HeroClassId, Partial<Record<SkillSlotKey, number>>>>;
  unlockedScrolls: ImmortalScrollId[];
  fusedSkills: FusedSkillDef[];
  equippedExtra: EquippedExtraSkill;
}

export function createInitialSkillForgeState(): SkillForgeState {
  return {
    skillPoints: 3,
    heroSkillLevels: {},
    unlockedScrolls: ['van_kiem_quy_tong'],
    fusedSkills: [],
    equippedExtra: { kind: 'scroll', scrollId: 'van_kiem_quy_tong' },
  };
}

const VALID_ELEMENTS = new Set<ElementType>(['Kim', 'Moc', 'Thuy', 'Hoa', 'Tho', 'Loi', 'Ma']);
const VALID_SCROLL_IDS = new Set<ImmortalScrollId>(IMMORTAL_SCROLLS.map((s) => s.id));
const VALID_SLOT_KEYS = new Set<SkillSlotKey>(['s1', 's2', 's3', 'ult']);
const VALID_VFX_STYLES = new Set<ImmortalScrollDef['vfxStyle']>([
  'sword_rain',
  'thunder_storm',
  'phoenix_fire',
  'frost_nova',
  'water_surge',
  'nature_heal',
  'earth_shield',
  'blood_slash',
]);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function cleanText(v: unknown, maxLen: number, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const cleaned = v.replace(/[<>"']/g, '').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampFinite(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function clampOptionalFinite(v: unknown, min: number, max: number): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return Math.min(max, Math.max(min, v));
}

function sanitizeFusionIngredient(raw: unknown): FusionIngredientRef | null {
  if (!isPlainObj(raw)) return null;
  if (raw.kind === 'scroll') {
    if (typeof raw.scrollId === 'string' && VALID_SCROLL_IDS.has(raw.scrollId as ImmortalScrollId)) {
      return { kind: 'scroll', scrollId: raw.scrollId as ImmortalScrollId };
    }
    return null;
  }
  if (raw.kind === 'hero_skill') {
    if (
      typeof raw.heroId === 'string' &&
      Object.prototype.hasOwnProperty.call(HERO_CLASSES, raw.heroId) &&
      (raw.slot === 1 || raw.slot === 2 || raw.slot === 3)
    ) {
      return { kind: 'hero_skill', heroId: raw.heroId as HeroClassId, slot: raw.slot };
    }
    return null;
  }
  return null;
}

function sanitizeFusedSkill(raw: unknown): FusedSkillDef | null {
  if (!isPlainObj(raw)) return null;
  if (typeof raw.id !== 'string' || !SAFE_ID_RE.test(raw.id)) return null;
  if (typeof raw.primaryElement !== 'string' || !VALID_ELEMENTS.has(raw.primaryElement as ElementType)) return null;
  if (typeof raw.secondaryElement !== 'string' || !VALID_ELEMENTS.has(raw.secondaryElement as ElementType)) return null;
  if (typeof raw.vfxPrimary !== 'string' || !VALID_VFX_STYLES.has(raw.vfxPrimary as ImmortalScrollDef['vfxStyle'])) return null;
  if (typeof raw.vfxSecondary !== 'string' || !VALID_VFX_STYLES.has(raw.vfxSecondary as ImmortalScrollDef['vfxStyle'])) return null;
  const sourceA = sanitizeFusionIngredient(raw.sourceA);
  const sourceB = sanitizeFusionIngredient(raw.sourceB);
  if (!sourceA || !sourceB) return null;

  const colorCss = typeof raw.colorCss === 'string' && HEX_COLOR_RE.test(raw.colorCss) ? raw.colorCss : '#f472b6';
  const healRatio = clampOptionalFinite(raw.healRatio, 0, 1);
  const shieldSec = clampOptionalFinite(raw.shieldSec, 0, 60);
  const freezeSec = clampOptionalFinite(raw.freezeSec, 0, 30);
  const stunSec = clampOptionalFinite(raw.stunSec, 0, 30);
  const lifestealRatio = clampOptionalFinite(raw.lifestealRatio, 0, 1);

  return {
    id: raw.id,
    name: cleanText(raw.name, 80, 'Hợp Kích'),
    shortName: cleanText(raw.shortName, 24, 'Hợp Kích'),
    icon: cleanText(raw.icon, 8, '✨'),
    primaryElement: raw.primaryElement as ElementType,
    secondaryElement: raw.secondaryElement as ElementType,
    sourceA,
    sourceB,
    damageMultiplier: clampFinite(raw.damageMultiplier, 0.1, 20, 1.5),
    mpCost: Math.round(clampFinite(raw.mpCost, 0, 500, 30)),
    cooldown: clampFinite(raw.cooldown, 1, 120, 8),
    radius: clampFinite(raw.radius, 0.5, 30, 6),
    colorHex: Math.round(clampFinite(raw.colorHex, 0, 0xffffff, 0xf472b6)),
    secondaryColorHex: Math.round(clampFinite(raw.secondaryColorHex, 0, 0xffffff, 0x38bdf8)),
    colorCss,
    recipeTag: cleanText(raw.recipeTag, 48, 'Hợp Kích'),
    ...(healRatio !== undefined ? { healRatio } : {}),
    ...(shieldSec !== undefined ? { shieldSec } : {}),
    ...(freezeSec !== undefined ? { freezeSec } : {}),
    ...(stunSec !== undefined ? { stunSec } : {}),
    ...(lifestealRatio !== undefined ? { lifestealRatio } : {}),
    vfxPrimary: raw.vfxPrimary as ImmortalScrollDef['vfxStyle'],
    vfxSecondary: raw.vfxSecondary as ImmortalScrollDef['vfxStyle'],
    description: cleanText(raw.description, 240, ''),
  };
}

export function cloneSkillForgeState(src?: Partial<SkillForgeState> | null): SkillForgeState {
  const base = createInitialSkillForgeState();
  if (!src || !isPlainObj(src)) return base;
  const unlockedSet = new Set<ImmortalScrollId>(['van_kiem_quy_tong']);
  if (Array.isArray(src.unlockedScrolls)) {
    for (const sid of src.unlockedScrolls) {
      if (typeof sid === 'string' && VALID_SCROLL_IDS.has(sid as ImmortalScrollId)) {
        unlockedSet.add(sid as ImmortalScrollId);
      }
    }
  }
  const unlocked = Array.from(unlockedSet);

  const levels: SkillForgeState['heroSkillLevels'] = {};
  if (isPlainObj(src.heroSkillLevels)) {
    for (const [hid, map] of Object.entries(src.heroSkillLevels)) {
      if (!Object.prototype.hasOwnProperty.call(HERO_CLASSES, hid) || !isPlainObj(map)) continue;
      const sanitizedSlots: Partial<Record<SkillSlotKey, number>> = {};
      for (const [slotKey, lv] of Object.entries(map)) {
        if (!VALID_SLOT_KEYS.has(slotKey as SkillSlotKey)) continue;
        if (typeof lv === 'number' && Number.isFinite(lv)) {
          sanitizedSlots[slotKey as SkillSlotKey] = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(lv)));
        }
      }
      if (Object.keys(sanitizedSlots).length > 0) {
        levels[hid as HeroClassId] = sanitizedSlots;
      }
    }
  }

  const fused: FusedSkillDef[] = [];
  if (Array.isArray(src.fusedSkills)) {
    for (const rawFused of src.fusedSkills) {
      if (fused.length >= 4) break;
      const sanitized = sanitizeFusedSkill(rawFused);
      if (sanitized && !fused.some((x) => x.id === sanitized.id)) {
        fused.push(sanitized);
      }
    }
  }

  let equipped: EquippedExtraSkill = base.equippedExtra;
  const srcEq = src.equippedExtra;
  if (isPlainObj(srcEq)) {
    if (
      srcEq.kind === 'scroll' &&
      typeof srcEq.scrollId === 'string' &&
      unlocked.includes(srcEq.scrollId as ImmortalScrollId)
    ) {
      equipped = { kind: 'scroll', scrollId: srcEq.scrollId as ImmortalScrollId };
    } else if (
      srcEq.kind === 'fused' &&
      typeof srcEq.fusedId === 'string' &&
      fused.some((f) => f.id === srcEq.fusedId)
    ) {
      equipped = { kind: 'fused', fusedId: srcEq.fusedId };
    }
  }

  return {
    skillPoints:
      typeof src.skillPoints === 'number' && Number.isFinite(src.skillPoints)
        ? Math.min(9999, Math.max(0, Math.floor(src.skillPoints)))
        : base.skillPoints,
    heroSkillLevels: levels,
    unlockedScrolls: unlocked,
    fusedSkills: fused,
    equippedExtra: equipped,
  };
}

export function getHeroSkillLevel(state: SkillForgeState, heroId: HeroClassId, slot: SkillSlotKey): number {
  const raw = state.heroSkillLevels[heroId]?.[slot] ?? 1;
  return Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(raw)));
}

export function getSkillTier(level: number): SkillLevelTier {
  const clamped = Math.max(1, Math.min(MAX_SKILL_LEVEL, Math.floor(level)));
  return SKILL_UPGRADE_TIERS[clamped - 1];
}

export function getScaledSkillStats(
  baseDamageMult: number,
  baseCooldown: number,
  baseRadius: number,
  level: number
): { damageMultiplier: number; cooldown: number; radius: number; extraHits: number; level: number } {
  const tier = getSkillTier(level);
  return {
    damageMultiplier: Number((baseDamageMult * tier.dmgMult).toFixed(2)),
    cooldown: Number(Math.max(1.4, baseCooldown * tier.cdMult).toFixed(2)),
    radius: Number((baseRadius * tier.radiusMult).toFixed(2)),
    extraHits: tier.extraHits,
    level: tier.level,
  };
}

export function canUpgradeHeroSkill(
  state: SkillForgeState,
  spiritStones: number,
  heroId: HeroClassId,
  slot: SkillSlotKey
): { ok: boolean; nextLevel: number; pointCost: number; stoneCost: number; reason: string } {
  const cur = getHeroSkillLevel(state, heroId, slot);
  if (cur >= MAX_SKILL_LEVEL) {
    return { ok: false, nextLevel: MAX_SKILL_LEVEL, pointCost: 0, stoneCost: 0, reason: 'Đã đạt Tối Đa Lv.5' };
  }
  const nextTier = SKILL_UPGRADE_TIERS[cur];
  if (state.skillPoints < nextTier.pointCost) {
    return {
      ok: false,
      nextLevel: nextTier.level,
      pointCost: nextTier.pointCost,
      stoneCost: nextTier.stoneCost,
      reason: `Cần ${nextTier.pointCost} Điểm Tu Luyện`,
    };
  }
  if (spiritStones < nextTier.stoneCost) {
    return {
      ok: false,
      nextLevel: nextTier.level,
      pointCost: nextTier.pointCost,
      stoneCost: nextTier.stoneCost,
      reason: `Cần ${nextTier.stoneCost} Linh Thạch`,
    };
  }
  return {
    ok: true,
    nextLevel: nextTier.level,
    pointCost: nextTier.pointCost,
    stoneCost: nextTier.stoneCost,
    reason: `Nâng Lv.${nextTier.level} (${nextTier.perkLabel})`,
  };
}

export function upgradeHeroSkill(
  state: SkillForgeState,
  spiritStones: number,
  heroId: HeroClassId,
  slot: SkillSlotKey
): { ok: boolean; newLevel: number; remainingStones: number; reason: string } {
  const check = canUpgradeHeroSkill(state, spiritStones, heroId, slot);
  if (!check.ok) {
    return { ok: false, newLevel: getHeroSkillLevel(state, heroId, slot), remainingStones: spiritStones, reason: check.reason };
  }
  state.skillPoints -= check.pointCost;
  if (!state.heroSkillLevels[heroId]) state.heroSkillLevels[heroId] = {};
  state.heroSkillLevels[heroId]![slot] = check.nextLevel;
  return {
    ok: true,
    newLevel: check.nextLevel,
    remainingStones: spiritStones - check.stoneCost,
    reason: check.reason,
  };
}

export function unlockImmortalScroll(
  state: SkillForgeState,
  spiritStones: number,
  scrollId: ImmortalScrollId
): { ok: boolean; remainingStones: number; reason: string } {
  const def = getScrollById(scrollId);
  if (state.unlockedScrolls.includes(scrollId)) {
    return { ok: false, remainingStones: spiritStones, reason: 'Đã lĩnh ngộ Bí Kíp này' };
  }
  if (spiritStones < def.unlockStoneCost) {
    return { ok: false, remainingStones: spiritStones, reason: `Cần ${def.unlockStoneCost} Linh Thạch` };
  }
  state.unlockedScrolls.push(scrollId);
  return { ok: true, remainingStones: spiritStones - def.unlockStoneCost, reason: `Đã lĩnh ngộ ${def.name}!` };
}

function mapSkillKindToVfx(skill: SkillDefinition): ImmortalScrollDef['vfxStyle'] {
  if (skill.element === 'Loi' || skill.kind === 'lightning_strike') return 'thunder_storm';
  if (skill.element === 'Hoa') return 'phoenix_fire';
  if (skill.element === 'Thuy') return 'water_surge';
  if (skill.element === 'Moc' || skill.kind === 'heal_buff') return 'nature_heal';
  if (skill.element === 'Tho' || skill.kind === 'shield_buff') return 'earth_shield';
  if (skill.kind === 'sword_rain') return 'sword_rain';
  return 'frost_nova';
}

interface ResolvedIngredient {
  name: string;
  shortName: string;
  icon: string;
  element: ElementType;
  dmgMult: number;
  mpCost: number;
  cooldown: number;
  radius: number;
  colorHex: number;
  vfxStyle: ImmortalScrollDef['vfxStyle'];
  healRatio: number;
  shieldSec: number;
  freezeSec: number;
  stunSec: number;
  lifestealRatio: number;
}

export function resolveFusionIngredient(ref: FusionIngredientRef, state?: SkillForgeState): ResolvedIngredient {
  if (ref.kind === 'scroll') {
    const s = getScrollById(ref.scrollId);
    return {
      name: s.name,
      shortName: s.shortName,
      icon: s.icon,
      element: s.element,
      dmgMult: s.damageMultiplier,
      mpCost: s.mpCost,
      cooldown: s.cooldown,
      radius: s.radius,
      colorHex: s.colorHex,
      vfxStyle: s.vfxStyle,
      healRatio: s.healRatio ?? 0,
      shieldSec: s.shieldSec ?? 0,
      freezeSec: s.freezeSec ?? 0,
      stunSec: s.stunSec ?? 0,
      lifestealRatio: s.lifestealRatio ?? 0,
    };
  }
  const hero = HERO_CLASSES[ref.heroId] ?? HERO_CLASSES.KiemTu;
  const sk = hero.skills[Math.max(0, Math.min(2, ref.slot - 1))];
  const slotKey: SkillSlotKey = ref.slot === 1 ? 's1' : ref.slot === 2 ? 's2' : 's3';
  const lv = state ? getHeroSkillLevel(state, ref.heroId, slotKey) : 1;
  const scaled = getScaledSkillStats(sk.damageMultiplier, sk.cooldown, Math.max(4.8, sk.radius || 5.2), lv);
  return {
    name: sk.name,
    shortName: sk.name.split(' ').slice(0, 2).join(' '),
    icon: sk.icon,
    element: sk.element,
    dmgMult: scaled.damageMultiplier,
    mpCost: sk.mpCost,
    cooldown: scaled.cooldown,
    radius: scaled.radius,
    colorHex: sk.colorHex,
    vfxStyle: mapSkillKindToVfx(sk),
    healRatio: sk.kind === 'heal_buff' ? 0.22 : sk.kind === 'shield_buff' ? 0.14 : 0,
    shieldSec: sk.kind === 'shield_buff' ? 5.0 : 0,
    freezeSec: 0,
    stunSec: sk.kind === 'lightning_strike' ? 1.2 : 0,
    lifestealRatio: 0,
  };
}

interface BespokeFusionRecipe {
  pair: [ElementType, ElementType];
  name: string;
  shortName: string;
  icon: string;
  colorCss: string;
  bonusMult: number;
  healRatio?: number;
  shieldSec?: number;
  freezeSec?: number;
  stunSec?: number;
  lifestealRatio?: number;
  tag: string;
  desc: string;
}

const BESPOKE_RECIPES: readonly BespokeFusionRecipe[] = [
  {
    pair: ['Hoa', 'Loi'],
    name: 'Lôi Hỏa Diệt Thế Bộc Phá',
    shortName: 'Lôi Hỏa',
    icon: '💥',
    colorCss: '#fb923c',
    bonusMult: 1.24,
    stunSec: 2.2,
    tag: 'Hợp Kích · Quá Tải',
    desc: 'Hòa quyện Lôi Điện & Phượng Hỏa, kích nổ Quá Tải diện rộng làm choáng 2.2s!',
  },
  {
    pair: ['Thuy', 'Kim'],
    name: 'Tuyệt Đối Băng Hà Chôn Vùi',
    shortName: 'Băng Hà',
    icon: '🧊',
    colorCss: '#67e8f9',
    bonusMult: 1.18,
    freezeSec: 3.2,
    tag: 'Hợp Kích · Đóng Băng',
    desc: 'Kết hợp Thủy Triều & Hàn Kiếm đóng băng toàn bộ kẻ địch 3.2s rồi vỡ tan tinh thể!',
  },
  {
    pair: ['Moc', 'Loi'],
    name: 'Vạn Lôi Mộc Linh Trận',
    shortName: 'Lôi Mộc',
    icon: '🌿',
    colorCss: '#4ade80',
    bonusMult: 1.2,
    healRatio: 0.24,
    tag: 'Hợp Kích · Kích Hóa',
    desc: 'Gọi giông sét xuyên dây leo Kích Hóa tăng sát thương cực đại & hồi 24% HP!',
  },
  {
    pair: ['Hoa', 'Thuy'],
    name: 'Chưng Lưu Phá Không Trảm',
    shortName: 'Bốc Hơi',
    icon: '♨️',
    colorCss: '#38bdf8',
    bonusMult: 1.28,
    tag: 'Hợp Kích · Bốc Hơi ×2',
    desc: 'Bộc phát hơi nước nóng rực kích Bốc Hơi chí mạng diện rộng!',
  },
  {
    pair: ['Tho', 'Hoa'],
    name: 'Dung Nham Thiên Thạch Ấn',
    shortName: 'Dung Nham',
    icon: '🌋',
    colorCss: '#f59e0b',
    bonusMult: 1.2,
    shieldSec: 6.0,
    stunSec: 1.5,
    tag: 'Hợp Kích · Nham Hỏa',
    desc: 'Mưa thiên thạch dung nham kèm hộ thuẫn bất hoại 6s & làm choáng!',
  },
  {
    pair: ['Loi', 'Thuy'],
    name: 'Cuồng Phong Cảm Điện Triều',
    shortName: 'Cảm Điện',
    icon: '🌩️',
    colorCss: '#818cf8',
    bonusMult: 1.22,
    stunSec: 1.8,
    tag: 'Hợp Kích · Cảm Điện',
    desc: 'Sóng nước dẫn truyền chuỗi sét lan tỏa sang toàn bộ yêu ma lân cận!',
  },
  {
    pair: ['Moc', 'Thuy'],
    name: 'Vạn Hoa Nở Rộ Tiên Triều',
    shortName: 'Sum Suê',
    icon: '🌸',
    colorCss: '#f472b6',
    bonusMult: 1.18,
    healRatio: 0.28,
    tag: 'Hợp Kích · Sum Suê',
    desc: 'Hạt giống linh hoa nở rộ phát nổ gây sát thương kép & hồi 28% HP!',
  },
  {
    pair: ['Kim', 'Loi'],
    name: 'Kiếm Lôi Siêu Dẫn Trảm',
    shortName: 'Kiếm Lôi',
    icon: '⚡',
    colorCss: '#a78bfa',
    bonusMult: 1.22,
    stunSec: 1.4,
    tag: 'Hợp Kích · Siêu Dẫn',
    desc: 'Vạn kiếm mang dòng điện Siêu Dẫn xuyên thủng giáp phòng thủ yêu ma!',
  },
  {
    pair: ['Moc', 'Hoa'],
    name: 'Phần Lâm Phượng Vũ Trận',
    shortName: 'Phần Lâm',
    icon: '🔥',
    colorCss: '#fb7185',
    bonusMult: 1.22,
    lifestealRatio: 0.22,
    tag: 'Hợp Kích · Thiêu Đốt',
    desc: 'Rừng lửa thiêu đốt liên hoàn & hút 22% sát thương hồi phục sinh lực!',
  },
  {
    pair: ['Tho', 'Kim'],
    name: 'Tinh Thể Kim Nham Chấn',
    shortName: 'Kim Nham',
    icon: '💎',
    colorCss: '#fcd34d',
    bonusMult: 1.18,
    shieldSec: 6.5,
    tag: 'Hợp Kích · Tinh Giáp',
    desc: 'Kết tinh kim thạch bảo hộ 6.5s đồng thời nổ mảnh pha lê cắt xuyên giáp!',
  },
];

export function fuseSkills(
  sourceA: FusionIngredientRef,
  sourceB: FusionIngredientRef,
  state?: SkillForgeState
): FusedSkillDef {
  const a = resolveFusionIngredient(sourceA, state);
  const b = resolveFusionIngredient(sourceB, state);

  const matched = BESPOKE_RECIPES.find(
    (r) =>
      (r.pair[0] === a.element && r.pair[1] === b.element) ||
      (r.pair[0] === b.element && r.pair[1] === a.element)
  );

  const combinedBaseDmg = (a.dmgMult + b.dmgMult) * 0.72;
  const dmgMult = Number(Math.min(5.8, combinedBaseDmg * (matched ? matched.bonusMult : 1.08)).toFixed(2));
  const radius = Number(Math.min(10.5, Math.max(a.radius, b.radius) * 1.18).toFixed(2));
  const cooldown = Number(Math.max(7.0, Math.min(11.5, (a.cooldown + b.cooldown) * 0.62)).toFixed(1));
  const mpCost = Math.round(Math.max(26, Math.min(44, (a.mpCost + b.mpCost) * 0.68)));
  const id = `fused_${a.element}_${b.element}_${Date.now().toString(36)}`;

  return {
    id,
    name: matched ? matched.name : `${a.shortName} × ${b.shortName}`,
    shortName: matched ? matched.shortName : 'Hợp Kích',
    icon: matched ? matched.icon : '✨',
    primaryElement: a.element,
    secondaryElement: b.element,
    sourceA,
    sourceB,
    damageMultiplier: dmgMult,
    mpCost,
    cooldown,
    radius,
    colorHex: a.colorHex,
    secondaryColorHex: b.colorHex,
    colorCss: matched ? matched.colorCss : '#f472b6',
    recipeTag: matched ? matched.tag : `Hợp Kích · ${a.element} × ${b.element}`,
    healRatio: Math.max(a.healRatio, b.healRatio, matched?.healRatio ?? 0) || undefined,
    shieldSec: Math.max(a.shieldSec, b.shieldSec, matched?.shieldSec ?? 0) || undefined,
    freezeSec: Math.max(a.freezeSec, b.freezeSec, matched?.freezeSec ?? 0) || undefined,
    stunSec: Math.max(a.stunSec, b.stunSec, matched?.stunSec ?? 0) || undefined,
    lifestealRatio: Math.max(a.lifestealRatio, b.lifestealRatio, matched?.lifestealRatio ?? 0) || undefined,
    vfxPrimary: a.vfxStyle,
    vfxSecondary: b.vfxStyle,
    description: matched
      ? matched.desc
      : `Kết hợp [${a.name}] & [${b.name}], tung liên hoàn 2 tầng hiệu ứng ${a.element} + ${b.element}!`,
  };
}

export function getActiveExtraSkillInfo(state: SkillForgeState): {
  name: string;
  shortName: string;
  icon: string;
  mpCost: number;
  cooldown: number;
  colorCss: string;
  description: string;
  isFused: boolean;
  scroll?: ImmortalScrollDef;
  fused?: FusedSkillDef;
} {
  const eq = state.equippedExtra;
  if (eq.kind === 'fused') {
    const f = state.fusedSkills.find((x) => x.id === eq.fusedId);
    if (f) {
      return {
        name: f.name,
        shortName: f.shortName,
        icon: f.icon,
        mpCost: f.mpCost,
        cooldown: f.cooldown,
        colorCss: f.colorCss,
        description: `${f.recipeTag}: ${f.description}`,
        isFused: true,
        fused: f,
      };
    }
  }
  const sid = state.equippedExtra.kind === 'scroll' ? state.equippedExtra.scrollId : 'van_kiem_quy_tong';
  const s = getScrollById(sid);
  return {
    name: s.name,
    shortName: s.shortName,
    icon: s.icon,
    mpCost: s.mpCost,
    cooldown: s.cooldown,
    colorCss: s.colorCss,
    description: s.description,
    isFused: false,
    scroll: s,
  };
}
