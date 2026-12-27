import { isShelved } from '../data/heroes/shelved';
import { computeMaxHp, computeMaxMp } from './combatMath';
import {
  ChargedSkillReleaseResult,
  ChargeTier,
  ElementalReactionId,
  ElementType,
  HeroClassId,
  PartyMemberState,
  PlayerState,
} from './types';

const EVERY_HERO_ID: readonly HeroClassId[] = [
  // ✨ 8 Nữ Hiệp Siêu Mẫu Chân Dài Mới Nhất (Batch 4 tinh tuyển) xếp ngay đầu!
  'HinataBikini',
  'RosalynxNuTuong',
  'HongDiepDaHoi',
  'AerithHongY',
  'CyberpunkHongAnh',
  'NgocDaoTienCo',
  'ThanhNhaDuoiNgua',
  'HacNgocDaHoi',
  // ✨ 5 Nữ Hiệp Bikini & Chiến Binh Chân Dài (Mitsuri · Cammy · Hải Yến · Ánh Kim · Hắc Sa)
  'LuyenTruMitsuri',
  'NuChienBinhCammy',
  'HaiYenHaNhat',
  'AnhKimHaiDao',
  'HacSaBiAn',
  // ✨ Nhân Vật Mới Nhất (Hạ Lam Woman_01) + 3 Nữ Hiệp Sketchfab Mới + Tuyết Mai DQS & 3 Bản Nguyên Khối!
  'HaLamDoThi',
  'LangHieuVu',
  'BachYTienNu',
  'HoaVuKyBao',
  'TuyetMaiMielsie',
  'TuyetMaiMielsieV2',
  'ChienCoAnhDaoV2',
  'BongChuyenHaNhatV2',
  // ✨ Các Model Sketchfab đã chuẩn hóa còn lại (13 Custom/Sketchfab + 3 VRM Nguyên Khối = 16)
  'QuyenNuHocDuong',
  'HuyetTocNuVuong',
  'ThieuNuHoodie',
  'PhongNhanJett',
  'ThieuNuPunk',
  'DaMiHoangHon',
  'VuNuLeggings',
  'CoBeKeoNgot',
  // 24 Nhân Vật Gốc Thanh Vân Bí Cảnh
  'KiemTu',
  'PhapTu',
  'AnhTu',
  'LoiCo',
  'ThuyTien',
  'HuyetAnh',
  'NhamSu',
  'TinhHa',
  'MieuTien',
  'HaNhatDao',
  'LinhSanNhi',
  'CuuViHo',
  'MongDiep',
  'DaoNguyetLy',
  'MacDiepYen',
  'MieuHaSan',
  'DaMieuLinh',
  'LamDaoTien',
  'TuViNhi',
  'PhuongKimHoang',
  'BachNgungBang',
  'KimonoKiem',
  'HanPhucDao',
  'ChienGiapMa',
] as const;

/** The heroes that can be played. */
export const ALL_HERO_IDS: readonly HeroClassId[] = EVERY_HERO_ID.filter((id) => !isShelved(id));

export const DEFAULT_SQUAD: readonly HeroClassId[] = ['KiemTu', 'PhapTu', 'NhamSu', 'LoiCo'] as const;

/** Backward-compatible alias for tests & UI */
export const PARTY_ORDER: readonly HeroClassId[] = ALL_HERO_IDS;

export const MAX_ACTIVE_SQUAD = 4;

export const CHARGE_MAX_SECONDS = 2.2;
export const CHARGE_TIER1_TIME = 0.25;
export const CHARGE_TIER2_TIME = 1.0;
export const CHARGE_TIER3_TIME = 1.8;
export const CHARGE_PERFECT_WINDOW_END = 2.15;

/** Left-Click 5-Hit Combo Finisher (Nhát chém thứ 5) — Wide Heavy Horizontal Crescent Sweep */
export const LMB_FINISHER_WIDE_CONFIG = {
  comboHitCount: 5,
  finisherHitIndex: 4,
  hitMultipliers: [1.0, 1.06, 1.14, 1.22, 1.85] as const,
  rangeBonus: 2.8,
  coneAngleRad: Math.PI * 1.18,
  damageMultiplier: 1.85,
  animDurationSec: 0.62,
  animSpeed: 0.96,
  vfxArcSpanRad: Math.PI * 1.32,
  vfxDurationSec: 0.52,
  lungeSpeed: 7.4,
} as const;

/** Right-Click Slow Heavy Vertical Long-Line Cleave (Phá Không Trường Trảm — 1 thick long line straight ahead + 3.5s CD) */
export const RMB_HEAVY_CLEAVE_CONFIG = {
  cooldownSec: 3.5,
  recoveryLockSec: 0.74,
  animDurationSec: 0.82,
  animSpeed: 0.78,
  lineLengthBonus: 9.8,
  lineHalfWidth: 2.1,
  damageMultiplier: 1.95,
  bladeSpiritGain: 12,
  vfxDurationSec: 0.82,
  lungeSpeed: 7.0,
} as const;

export const ELEMENT_BADGES: Record<
  ElementType,
  { icon: string; label: string; colorHex: number; colorCss: string }
> = {
  Kim: { icon: '❄️', label: 'Băng·Kim', colorHex: 0x38bdf8, colorCss: '#38bdf8' },
  Hoa: { icon: '🔥', label: 'Hỏa', colorHex: 0xf97316, colorCss: '#f97316' },
  Loi: { icon: '⚡', label: 'Lôi', colorHex: 0xc084fc, colorCss: '#c084fc' },
  Moc: { icon: '🌿', label: 'Thảo·Mộc', colorHex: 0x34d399, colorCss: '#34d399' },
  Thuy: { icon: '💧', label: 'Thủy', colorHex: 0x22d3ee, colorCss: '#22d3ee' },
  Tho: { icon: '🪨', label: 'Nham·Thổ', colorHex: 0xfbbf24, colorCss: '#fbbf24' },
  Ma: { icon: '☠️', label: 'Ma', colorHex: 0xf43f5e, colorCss: '#f43f5e' },
};

export interface ElementalReactionOutcome {
  triggered: boolean;
  reactionId?: ElementalReactionId;
  label?: string;
  colorHex?: number;
  colorCss?: string;
  directDamageMult: number;
  aoeDamageMult: number;
  aoeRadius: number;
  applyBurningSec: number;
  applyDefShredSec: number;
  applyStunSec: number;
  applyFreezeSec: number;
  nextAura: ElementType | null;
  nextAuraDuration: number;
  bonusEnergyOrbs: number;
}

/**
 * Evaluates all 9 Genshin-style Elemental Reactions:
 * 1. Hoa + Loi  -> Quá Tải (Overload): Fiery lightning AoE blast + stun
 * 2. Hoa + Kim  -> Tan Chảy (Melt): 1.85x direct amplifying burst
 * 3. Moc + Loi  -> Tăng Cường (Aggravate): +48% direct hit + AoE surge
 * 4. Kim + Loi  -> Siêu Dẫn (Superconduct): Cryo-Electro AoE + -40% DEF shred (8s)
 * 5. Hoa + Moc  -> Thiêu Đốt (Burning): 4.5s flame DoT
 * 6. Hoa + Thuy -> Bốc Hơi (Vaporize): 2.0x amplifying burst!
 * 7. Loi + Thuy -> Điện Cảm (Electro-Charged): AoE shock + stun + persistent electro aura
 * 8. Kim + Thuy -> Đóng Băng (Freeze): Freezes target solid for 2.2s!
 * 9. Moc + Thuy -> Sum Suê (Bloom): Explosive emerald dendro seed AoE!
 */
export function resolveElementalReaction(
  existingAura: ElementType | null,
  incoming: ElementType
): ElementalReactionOutcome {
  const noReaction: ElementalReactionOutcome = {
    triggered: false,
    directDamageMult: 1.0,
    aoeDamageMult: 0,
    aoeRadius: 0,
    applyBurningSec: 0,
    applyDefShredSec: 0,
    applyStunSec: 0,
    applyFreezeSec: 0,
    nextAura: incoming === 'Ma' || incoming === 'Tho' ? existingAura : incoming,
    nextAuraDuration: 8.0,
    bonusEnergyOrbs: 0,
  };

  if (!existingAura || existingAura === incoming) {
    return noReaction;
  }

  const pair = new Set<ElementType>([existingAura, incoming]);

  // 1. Vaporize (Hỏa + Thủy) -> x2.0 Amplifying!
  if (pair.has('Hoa') && pair.has('Thuy')) {
    return {
      triggered: true,
      reactionId: 'vaporize',
      label: '💧🔥 BỐC HƠI ×2.0!',
      colorHex: 0x38bdf8,
      colorCss: '#7dd3fc',
      directDamageMult: 2.0,
      aoeDamageMult: 0.55,
      aoeRadius: 3.8,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 0.25,
      applyFreezeSec: 0,
      nextAura: null,
      nextAuraDuration: 0,
      bonusEnergyOrbs: 2,
    };
  }

  // 2. Freeze (Kim/Băng + Thủy) -> Deep Freeze 2.2s!
  if (pair.has('Kim') && pair.has('Thuy')) {
    return {
      triggered: true,
      reactionId: 'freeze',
      label: '❄️💧 ĐÓNG BĂNG (2.2s)!',
      colorHex: 0x67e8f9,
      colorCss: '#a5f3fc',
      directDamageMult: 1.25,
      aoeDamageMult: 0.6,
      aoeRadius: 4.0,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 2.2,
      applyFreezeSec: 2.2,
      nextAura: 'Kim',
      nextAuraDuration: 4.0,
      bonusEnergyOrbs: 2,
    };
  }

  // 3. Electro-Charged (Lôi + Thủy)
  if (pair.has('Loi') && pair.has('Thuy')) {
    return {
      triggered: true,
      reactionId: 'electro_charged',
      label: '⚡💧 ĐIỆN CẢM LIÊN HOÀN!',
      colorHex: 0x818cf8,
      colorCss: '#a5b4fc',
      directDamageMult: 1.32,
      aoeDamageMult: 1.2,
      aoeRadius: 5.6,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 0.85,
      applyFreezeSec: 0,
      nextAura: 'Loi',
      nextAuraDuration: 4.5,
      bonusEnergyOrbs: 2,
    };
  }

  // 4. Bloom (Mộc + Thủy)
  if (pair.has('Moc') && pair.has('Thuy')) {
    return {
      triggered: true,
      reactionId: 'bloom',
      label: '🌿💧 SUM SUÊ · HẠT THẢO NỔ!',
      colorHex: 0x34d399,
      colorCss: '#6ee7b7',
      directDamageMult: 1.25,
      aoeDamageMult: 1.4,
      aoeRadius: 5.4,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 0.35,
      applyFreezeSec: 0,
      nextAura: null,
      nextAuraDuration: 0,
      bonusEnergyOrbs: 2,
    };
  }

  // 5. Overload (Hỏa + Lôi)
  if (pair.has('Hoa') && pair.has('Loi')) {
    return {
      triggered: true,
      reactionId: 'overload',
      label: '💥 QUÁ TẢI · LÔI HỎA BẠO!',
      colorHex: 0xfb7185,
      colorCss: '#fb7185',
      directDamageMult: 1.25,
      aoeDamageMult: 1.55,
      aoeRadius: 5.8,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 0.95,
      applyFreezeSec: 0,
      nextAura: null,
      nextAuraDuration: 0,
      bonusEnergyOrbs: 2,
    };
  }

  // 6. Melt (Hỏa + Kim/Băng)
  if (pair.has('Hoa') && pair.has('Kim')) {
    return {
      triggered: true,
      reactionId: 'melt',
      label: '🔥❄️ TAN CHẢY ×1.85!',
      colorHex: 0xfbbf24,
      colorCss: '#fbbf24',
      directDamageMult: 1.85,
      aoeDamageMult: 0.45,
      aoeRadius: 3.4,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 0.3,
      applyFreezeSec: 0,
      nextAura: null,
      nextAuraDuration: 0,
      bonusEnergyOrbs: 2,
    };
  }

  // 7. Aggravate (Mộc + Lôi)
  if (pair.has('Moc') && pair.has('Loi')) {
    return {
      triggered: true,
      reactionId: 'aggravate',
      label: '🌿⚡ TĂNG CƯỜNG · LÔI MỘC!',
      colorHex: 0x4ade80,
      colorCss: '#4ade80',
      directDamageMult: 1.48,
      aoeDamageMult: 0.9,
      aoeRadius: 4.8,
      applyBurningSec: 0,
      applyDefShredSec: 0,
      applyStunSec: 0.45,
      applyFreezeSec: 0,
      nextAura: 'Loi',
      nextAuraDuration: 5.0,
      bonusEnergyOrbs: 2,
    };
  }

  // 8. Superconduct (Kim/Băng + Lôi)
  if (pair.has('Kim') && pair.has('Loi')) {
    return {
      triggered: true,
      reactionId: 'superconduct',
      label: '❄️⚡ SIÊU DẪN (-40% GIÁP)!',
      colorHex: 0x67e8f9,
      colorCss: '#67e8f9',
      directDamageMult: 1.2,
      aoeDamageMult: 1.05,
      aoeRadius: 5.2,
      applyBurningSec: 0,
      applyDefShredSec: 8.0,
      applyStunSec: 0.55,
      applyFreezeSec: 0,
      nextAura: null,
      nextAuraDuration: 0,
      bonusEnergyOrbs: 2,
    };
  }

  // 9. Burning (Hỏa + Mộc)
  if (pair.has('Hoa') && pair.has('Moc')) {
    return {
      triggered: true,
      reactionId: 'burning',
      label: '🔥🌿 THIÊU ĐỐT LIÊN THIÊU!',
      colorHex: 0xf97316,
      colorCss: '#f97316',
      directDamageMult: 1.2,
      aoeDamageMult: 0.65,
      aoeRadius: 4.0,
      applyBurningSec: 4.5,
      applyDefShredSec: 0,
      applyStunSec: 0,
      applyFreezeSec: 0,
      nextAura: 'Hoa',
      nextAuraDuration: 4.5,
      bonusEnergyOrbs: 1,
    };
  }

  return noReaction;
}

export function evaluateChargeTier(chargeSec: number): {
  tier: ChargeTier;
  progress: number;
  inPerfectWindow: boolean;
} {
  const clamped = Math.max(0, Math.min(CHARGE_MAX_SECONDS, chargeSec));
  const progress = clamped / CHARGE_MAX_SECONDS;
  let tier: ChargeTier = 0;
  if (clamped >= CHARGE_TIER3_TIME) tier = 3;
  else if (clamped >= CHARGE_TIER2_TIME) tier = 2;
  else if (clamped >= CHARGE_TIER1_TIME) tier = 1;

  const inPerfectWindow = clamped >= CHARGE_TIER3_TIME && clamped <= CHARGE_PERFECT_WINDOW_END;
  return { tier, progress, inPerfectWindow };
}

export function computeChargedSkillRelease(chargeSec: number): ChargedSkillReleaseResult {
  const { tier, inPerfectWindow } = evaluateChargeTier(chargeSec);

  if (tier <= 1) {
    return {
      tier: 1,
      isPerfect: false,
      damageMultiplier: 1.9,
      mpCost: 18,
      cooldown: 6.5,
      range: 10.5,
      width: 3.4,
      lightningCount: 1,
      stunDuration: 0.35,
      guaranteedCrit: false,
      label: '⚡ TỤ LÔI KIẾM KHÍ (Tầng I)',
      colorHex: 0x38bdf8,
      colorCss: '#38bdf8',
    };
  }

  if (tier === 2) {
    return {
      tier: 2,
      isPerfect: false,
      damageMultiplier: 3.25,
      mpCost: 26,
      cooldown: 7.5,
      range: 18.0,
      width: 4.6,
      lightningCount: 3,
      stunDuration: 0.9,
      guaranteedCrit: false,
      label: '⚡ CỬU TIÊU CUỒNG LÔI TRẢM (Tầng II)',
      colorHex: 0xc084fc,
      colorCss: '#c084fc',
    };
  }

  return {
    tier: 3,
    isPerfect: inPerfectWindow,
    damageMultiplier: inPerfectWindow ? 5.6 : 5.0,
    mpCost: 34,
    cooldown: inPerfectWindow ? 5.5 : 8.0,
    range: 24.0,
    width: 5.8,
    lightningCount: 5,
    stunDuration: 1.45,
    guaranteedCrit: true,
    label: inPerfectWindow ? '⚡ HOÀN MỸ · LÔI TỔ PHÁ THIÊN TRẢM!' : '⚡ LÔI TỔ PHÁ THIÊN TRẢM (Tầng III MAX)!',
    colorHex: 0xfacc15,
    colorCss: '#fde047',
  };
}

export function isValidHeroClassId(raw: unknown): raw is HeroClassId {
  return typeof raw === 'string' && (ALL_HERO_IDS as readonly string[]).includes(raw);
}

/** Builds a clean 4-slot active squad always containing the lead heroine first */
export function buildDefaultSquadFor(lead: HeroClassId, companions: readonly HeroClassId[] = DEFAULT_SQUAD): HeroClassId[] {
  const squad: HeroClassId[] = [lead];
  for (const id of companions) {
    if (squad.length >= MAX_ACTIVE_SQUAD) break;
    if (!squad.includes(id)) squad.push(id);
  }
  for (const id of ALL_HERO_IDS) {
    if (squad.length >= MAX_ACTIVE_SQUAD) break;
    if (!squad.includes(id)) squad.push(id);
  }
  return squad;
}

/** Creates initial 8-heroine roster synchronized with player level & realm. */
export function createPartyRoster(player: PlayerState): Record<HeroClassId, PartyMemberState> {
  const roster = {} as Record<HeroClassId, PartyMemberState>;
  for (const id of ALL_HERO_IDS) {
    const maxHp = computeMaxHp(id, player.level, player.realmIndex, player.gear?.hpPct);
    const maxMp = computeMaxMp(id, player.level, player.realmIndex);
    roster[id] = {
      classId: id,
      hp: id === player.classId ? Math.min(maxHp, player.hp) : maxHp,
      maxHp,
      mp: id === player.classId ? Math.min(maxMp, player.mp) : maxMp,
      maxMp,
      skillCds: [0, 0, 0],
      ultCd: 0,
      chargeCd: 0,
      burstEnergy: 65,
    };
  }
  return roster;
}

/** Recomputes maxHp/maxMp for all 8 heroines after level-up or realm breakthrough. */
export function syncPartyStatsToProgression(
  roster: Record<HeroClassId, PartyMemberState>,
  player: PlayerState,
  fullHeal = false
): void {
  for (const id of ALL_HERO_IDS) {
    const m = roster[id];
    const nextMaxHp = computeMaxHp(id, player.level, player.realmIndex, player.gear?.hpPct);
    const nextMaxMp = computeMaxMp(id, player.level, player.realmIndex);
    const hpRatio = m.maxHp > 0 ? m.hp / m.maxHp : 1;
    const mpRatio = m.maxMp > 0 ? m.mp / m.maxMp : 1;
    m.maxHp = nextMaxHp;
    m.maxMp = nextMaxMp;
    m.hp = fullHeal ? nextMaxHp : Math.max(1, Math.min(nextMaxHp, Math.round(nextMaxHp * hpRatio)));
    m.mp = fullHeal ? nextMaxMp : Math.min(nextMaxMp, Math.round(nextMaxMp * mpRatio));
  }
}

/** Heals all members in the active squad by a percentage of their max HP (for team healers like Thẩm Thủy Liên & Tô Mộc Tuyết!) */
export function healActiveSquad(
  roster: Record<HeroClassId, PartyMemberState>,
  squad: readonly HeroClassId[],
  player: PlayerState,
  ratio: number
): void {
  for (const id of squad) {
    const m = roster[id];
    if (!m || m.hp <= 0) continue;
    const heal = Math.round(m.maxHp * ratio);
    m.hp = Math.min(m.maxHp, m.hp + heal);
    if (id === player.classId) {
      player.hp = m.hp;
    }
  }
}

export function tickPartyOffField(
  roster: Record<HeroClassId, PartyMemberState>,
  activeClass: HeroClassId,
  dt: number
): void {
  for (const id of ALL_HERO_IDS) {
    if (id === activeClass) continue;
    const m = roster[id];
    for (let i = 0; i < 3; i++) {
      m.skillCds[i] = Math.max(0, m.skillCds[i] - dt);
    }
    m.ultCd = Math.max(0, m.ultCd - dt);
    m.chargeCd = Math.max(0, m.chargeCd - dt);
    m.mp = Math.min(m.maxMp, m.mp + 4.8 * dt);
    if (m.hp > 0 && m.hp < m.maxHp) {
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.014 * dt);
    }
  }
}

export function grantPartyElementalEnergy(
  roster: Record<HeroClassId, PartyMemberState>,
  activeClass: HeroClassId,
  energyGain: number,
  mpGain: number
): void {
  for (const id of ALL_HERO_IDS) {
    const m = roster[id];
    const share = id === activeClass ? 1.0 : 0.6;
    m.burstEnergy = Math.min(100, m.burstEnergy + energyGain * share);
    m.mp = Math.min(m.maxMp, m.mp + mpGain * share);
  }
}

export function swapActivePartyMember(
  roster: Record<HeroClassId, PartyMemberState>,
  player: PlayerState,
  activeCds: { skillCds: [number, number, number]; ultCd: number; chargeCd: number },
  targetClass: HeroClassId
): { swapped: boolean; reason?: string } {
  if (player.classId === targetClass) {
    return { swapped: false, reason: 'already_active' };
  }
  const nextMember = roster[targetClass];
  if (!nextMember || nextMember.hp <= 0) {
    return { swapped: false, reason: 'fainted' };
  }

  const prevMember = roster[player.classId];
  prevMember.hp = player.hp;
  prevMember.maxHp = player.maxHp;
  prevMember.mp = player.mp;
  prevMember.maxMp = player.maxMp;
  prevMember.skillCds = [...activeCds.skillCds] as [number, number, number];
  prevMember.ultCd = activeCds.ultCd;
  prevMember.chargeCd = activeCds.chargeCd;

  player.classId = targetClass;
  player.hp = Math.min(nextMember.maxHp, Math.max(1, nextMember.hp));
  player.maxHp = nextMember.maxHp;
  player.mp = Math.min(nextMember.maxMp, nextMember.mp);
  player.maxMp = nextMember.maxMp;

  activeCds.skillCds = [...nextMember.skillCds] as [number, number, number];
  activeCds.ultCd = nextMember.ultCd;
  activeCds.chargeCd = nextMember.chargeCd;

  return { swapped: true };
}
