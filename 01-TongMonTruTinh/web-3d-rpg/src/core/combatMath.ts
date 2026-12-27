import { BladeForm, ElementType, HeroClassId, PlayerState, RealmIndex } from './types';
import { HERO_CLASSES } from '../data/heroes/index';
import { BLADE_FORMS } from '../data/bladeForms';
import { REALMS } from '../data/realms';

export interface DamageResult {
  amount: number;
  isCrit: boolean;
  elementMultiplier: number;
  elementLabel: string | null;
}

export interface BreakthroughOutcome {
  success: boolean;
  newRealmName: string;
  message: string;
}

export interface BladeTransformOutcome {
  changed: boolean;
  newForm: BladeForm;
  message: string;
}

export function getElementMultiplier(attacker: ElementType, defender: ElementType): { mult: number; label: string | null } {
  const counters: Partial<Record<ElementType, ElementType>> = {
    Kim: 'Moc',
    Moc: 'Tho',
    Tho: 'Thuy',
    Thuy: 'Hoa',
    Hoa: 'Kim',
  };
  if (attacker === 'Loi' && defender === 'Ma') {
    return { mult: 1.3, label: 'Thiên Lôi Trảm Ma!' };
  }
  if (attacker === 'Hoa' && defender === 'Ma') {
    return { mult: 1.15, label: 'Chính Hỏa Khắc Ma' };
  }
  if (counters[attacker] === defender) {
    return { mult: 1.25, label: 'Ngũ Hành Tương Khắc!' };
  }
  if (counters[defender] === attacker) {
    return { mult: 0.85, label: 'Bị Khắc Chế' };
  }
  return { mult: 1.0, label: null };
}

export function computeMaxHp(classId: HeroClassId, level: number, realmIndex: RealmIndex, gearHpPct = 0): number {
  const cls = HERO_CLASSES[classId];
  const realm = REALMS[realmIndex];
  return Math.round((cls.baseHp + (level - 1) * 18 + realm.bonusHp) * (1 + gearHpPct));
}

export function computeMaxMp(classId: HeroClassId, level: number, realmIndex: RealmIndex): number {
  const cls = HERO_CLASSES[classId];
  const realm = REALMS[realmIndex];
  return cls.baseMp + (level - 1) * 10 + realm.bonusMp;
}

export function computePlayerAttack(player: PlayerState): number {
  const cls = HERO_CLASSES[player.classId];
  const realm = REALMS[player.realmIndex];
  const bladeMult = BLADE_FORMS[player.bladeForm].damageMultiplier;
  return Math.round((cls.baseAttack + (player.level - 1) * 4.5) * realm.powerMultiplier * bladeMult * (1 + (player.gear?.atkPct ?? 0)));
}

export function computePlayerDefense(player: PlayerState): number {
  const cls = HERO_CLASSES[player.classId];
  return Math.round((cls.baseDefense + (player.level - 1) * 1.6 + player.realmIndex * 3) * (1 + (player.gear?.defPct ?? 0)));
}

export function createInitialPlayerState(classId: HeroClassId, difficulty: PlayerState['difficulty'] = 'tu_la'): PlayerState {
  const maxHp = computeMaxHp(classId, 1, 0);
  const maxMp = computeMaxMp(classId, 1, 0);
  return {
    classId,
    difficulty,
    currentMapId: 1,
    highestMapCleared: 0,
    level: 1,
    xp: 0,
    xpToNext: 100,
    realmIndex: 0,
    hp: maxHp,
    maxHp,
    mp: maxMp,
    maxMp,
    bladeSpirit: 40, // Start with enough Blade Spirit so player can try Nhị Giải right away!
    bladeForm: 0,
    spiritStones: 30,
    pills: 3,
    hasBossKey: false,
    shieldTimer: 0,
    hasteTimer: 0,
    defeatedEnemies: 0,
    openedChests: [],
    bossDefeated: false,
  };
}

export function gainBladeSpirit(player: PlayerState, amount: number): void {
  player.bladeSpirit = Math.min(100, Math.max(0, player.bladeSpirit + amount));
}

export function cycleBladeForm(player: PlayerState): BladeTransformOutcome {
  if (player.bladeForm === 0) {
    if (player.bladeSpirit >= BLADE_FORMS[2].minSpirit) {
      player.bladeForm = 2;
      return {
        changed: true,
        newForm: 2,
        message: `HÓA HÌNH TỐI THƯỢNG! ${BLADE_FORMS[2].name} (+75% Sát Thương, Hút Máu & Sóng Trảm Yêu)!`,
      };
    }
    if (player.bladeSpirit >= BLADE_FORMS[1].minSpirit) {
      player.bladeForm = 1;
      return {
        changed: true,
        newForm: 1,
        message: `TRẢM YÊU ĐAO HÓA HÌNH! ${BLADE_FORMS[1].name} (+32% Sát Thương & Đao Khí Xuyên Phá)!`,
      };
    }
    return {
      changed: false,
      newForm: 0,
      message: `Cần ít nhất ${BLADE_FORMS[1].minSpirit} Đao Ý để Hóa Hình Trảm Yêu Đao (hiện có ${Math.floor(player.bladeSpirit)}).`,
    };
  }

  if (player.bladeForm === 1) {
    if (player.bladeSpirit >= BLADE_FORMS[2].minSpirit) {
      player.bladeForm = 2;
      return {
        changed: true,
        newForm: 2,
        message: `CHUNG GIẢI HÓA HÌNH! ${BLADE_FORMS[2].name} — Đao ảnh dài 2.5m quét sạch yêu ma!`,
      };
    }
    player.bladeForm = 0;
    return {
      changed: true,
      newForm: 0,
      message: 'Thu hồi đao khí — Trở về Tĩnh Đao · Thanh Phong Hoành Đao.',
    };
  }

  player.bladeForm = 0;
  return {
    changed: true,
    newForm: 0,
    message: 'Thu hồi Huyết Nguyệt Cự Đao — Trở về Tĩnh Đao.',
  };
}

export function tickBladeSpirit(player: PlayerState, dt: number): { reverted: boolean } {
  const cfg = BLADE_FORMS[player.bladeForm];
  if (cfg.drainPerSec <= 0) {
    return { reverted: false };
  }
  player.bladeSpirit = Math.max(0, player.bladeSpirit - cfg.drainPerSec * dt);
  if (player.bladeSpirit <= 0.1) {
    player.bladeSpirit = 0;
    player.bladeForm = 0;
    return { reverted: true };
  }
  return { reverted: false };
}

export function calculateDamage(params: {
  rawAttack: number;
  skillMultiplier?: number;
  targetDefense: number;
  attackerElement: ElementType;
  defenderElement: ElementType;
  critChance: number;
  rng?: () => number;
  shieldActive?: boolean;
}): DamageResult {
  const rng = params.rng ?? Math.random;
  const skillMult = params.skillMultiplier ?? 1.0;
  const { mult: elementMultiplier, label: elementLabel } = getElementMultiplier(
    params.attackerElement,
    params.defenderElement
  );

  const isCrit = rng() < params.critChance;
  const critMult = isCrit ? 1.65 : 1.0;
  const variance = 0.92 + rng() * 0.16;

  let base = Math.max(4, params.rawAttack * skillMult - params.targetDefense * 0.55);
  base *= elementMultiplier * critMult * variance;
  if (params.shieldActive) {
    base *= 0.45;
  }

  return {
    amount: Math.max(1, Math.round(base)),
    isCrit,
    elementMultiplier,
    elementLabel,
  };
}

export function grantXp(player: PlayerState, xpGain: number): { leveledUp: boolean; levelsGained: number } {
  player.xp += Math.max(0, Math.round(xpGain));
  let levelsGained = 0;

  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level += 1;
    levelsGained += 1;
    player.xpToNext = Math.round(100 * Math.pow(1.32, player.level - 1));
    player.maxHp = computeMaxHp(player.classId, player.level, player.realmIndex, player.gear?.hpPct);
    player.maxMp = computeMaxMp(player.classId, player.level, player.realmIndex);
    player.hp = player.maxHp;
    player.mp = player.maxMp;
  }

  return { leveledUp: levelsGained > 0, levelsGained };
}

export function canAttemptBreakthrough(player: PlayerState): { ok: boolean; reason: string; nextRealmName?: string } {
  if (player.realmIndex >= REALMS.length - 1) {
    return { ok: false, reason: 'Ngươi đã đạt cảnh giới chí tôn Tiên Đế!' };
  }
  const next = REALMS[(player.realmIndex + 1) as RealmIndex];
  if (player.level < next.minLevel) {
    return {
      ok: false,
      reason: `Cần đạt Cấp ${next.minLevel} để đột phá ${next.name} (hiện Cấp ${player.level}).`,
      nextRealmName: next.name,
    };
  }
  if (player.spiritStones < next.stoneCost) {
    return {
      ok: false,
      reason: `Cần ${next.stoneCost} Linh Thạch để đột phá ${next.name} (hiện có ${player.spiritStones}).`,
      nextRealmName: next.name,
    };
  }
  return { ok: true, reason: `Sẵn sàng đột phá lên ${next.name}!`, nextRealmName: next.name };
}

export function performBreakthrough(player: PlayerState): BreakthroughOutcome {
  const check = canAttemptBreakthrough(player);
  if (!check.ok) {
    return {
      success: false,
      newRealmName: REALMS[player.realmIndex].name,
      message: check.reason,
    };
  }
  const nextIndex = (player.realmIndex + 1) as RealmIndex;
  const next = REALMS[nextIndex];
  player.spiritStones -= next.stoneCost;
  player.realmIndex = nextIndex;
  player.maxHp = computeMaxHp(player.classId, player.level, player.realmIndex, player.gear?.hpPct);
  player.maxMp = computeMaxMp(player.classId, player.level, player.realmIndex);
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  player.bladeSpirit = 100;

  return {
    success: true,
    newRealmName: next.name,
    message: `ĐỘT PHÁ THÀNH CÔNG! Cảnh giới thăng lên ${next.name} — Chiến lực x${next.powerMultiplier.toFixed(2)}, đầy 100 Đao Ý!`,
  };
}

export function useHealingPill(player: PlayerState): { used: boolean; hpHealed: number; mpRestored: number } {
  if (player.pills <= 0) {
    return { used: false, hpHealed: 0, mpRestored: 0 };
  }
  if (player.hp >= player.maxHp && player.mp >= player.maxMp) {
    return { used: false, hpHealed: 0, mpRestored: 0 };
  }
  player.pills -= 1;
  const hpTarget = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.48));
  const mpTarget = Math.min(player.maxMp, player.mp + Math.round(player.maxMp * 0.35));
  const hpHealed = hpTarget - player.hp;
  const mpRestored = mpTarget - player.mp;
  player.hp = hpTarget;
  player.mp = mpTarget;
  return { used: true, hpHealed, mpRestored };
}

export function buyPillFromElder(player: PlayerState, price = 25): boolean {
  if (player.spiritStones < price) return false;
  player.spiritStones -= price;
  player.pills += 1;
  return true;
}

export function switchHeroClass(player: PlayerState, nextClass: HeroClassId): void {
  player.classId = nextClass;
  player.maxHp = computeMaxHp(nextClass, player.level, player.realmIndex, player.gear?.hpPct);
  player.maxMp = computeMaxMp(nextClass, player.level, player.realmIndex);
  player.hp = Math.min(player.hp, player.maxHp);
  player.mp = Math.min(player.mp, player.maxMp);
}

/**
 * Sekiro / Naraka-style Blue-Parry vs Red-Unblockable Defense System:
 * - 'blue' (Đòn Xanh): Parryable via [F] -> 0 dmg, stuns attacker, counter-slash, resets parry CD!
 * - 'red'  (Đòn Đỏ):   Unblockable -> trying to parry triggers Guard Break (1.25x dmg); must Dodge [Shift/RMB]!
 */
export type AttackSignalKind = 'blue' | 'red';
export type DefenseResolutionKind = 'parried' | 'guard_broken' | 'perfect_dodge' | 'hit';

export const PARRY_WINDOW_SECONDS = 0.45;
/** With parry assist switched on in the settings. */
export const PARRY_WINDOW_ASSISTED = 0.8;
export const PARRY_WHIFF_COOLDOWN = 0.72;
export const PARRY_GUARD_BREAK_COOLDOWN = 0.95;
export const PARRY_STUN_DURATION = 1.85;

export interface DefenseOutcome {
  kind: DefenseResolutionKind;
  damageMultiplier: number;
  stunAttackerSec: number;
  bladeSpiritGain: number;
  mpGain: number;
  burstEnergyGain: number;
  resetParryCd: boolean;
}

export function resolveDefenseOutcome(params: {
  signal: AttackSignalKind;
  parryActive: boolean;
  dodgeActive: boolean;
}): DefenseOutcome {
  if (params.dodgeActive) {
    return {
      kind: 'perfect_dodge',
      damageMultiplier: 0,
      stunAttackerSec: 0,
      bladeSpiritGain: params.signal === 'red' ? 18 : 10,
      mpGain: params.signal === 'red' ? 20 : 12,
      burstEnergyGain: params.signal === 'red' ? 12 : 6,
      resetParryCd: false,
    };
  }

  if (params.parryActive) {
    if (params.signal === 'blue') {
      return {
        kind: 'parried',
        damageMultiplier: 0,
        stunAttackerSec: PARRY_STUN_DURATION,
        bladeSpiritGain: 25,
        mpGain: 22,
        burstEnergyGain: 15,
        resetParryCd: true,
      };
    }
    return {
      kind: 'guard_broken',
      damageMultiplier: 1.25,
      stunAttackerSec: 0,
      bladeSpiritGain: 0,
      mpGain: 0,
      burstEnergyGain: 0,
      resetParryCd: false,
    };
  }

  return {
    kind: 'hit',
    damageMultiplier: 1.0,
    stunAttackerSec: 0,
    bladeSpiritGain: 0,
    mpGain: 0,
    burstEnergyGain: 0,
    resetParryCd: false,
  };
}

export const PLUNGE_LIGHTNING_COOLDOWN = 6.0;

export interface PlungeImpactOutcome {
  triggered: boolean;
  dealsDamage: boolean;
  spawnsLightning: boolean;
  nextCooldown: number;
}

/**
 * Resolves Aerial Plunge Slam impact against its cooldown:
 * - Ready (cooldownRemaining <= 0): unleashes lightning strike + AoE damage and starts 6.0s cooldown.
 * - On cooldown (cooldownRemaining > 0): performs a clean drop landing with ZERO lightning VFX and ZERO damage!
 */
export function resolvePlungeImpact(
  plungeImpactMultiplier: number,
  cooldownRemaining: number
): PlungeImpactOutcome {
  if (plungeImpactMultiplier <= 0) {
    return {
      triggered: false,
      dealsDamage: false,
      spawnsLightning: false,
      nextCooldown: Math.max(0, cooldownRemaining),
    };
  }
  if (cooldownRemaining > 0) {
    return {
      triggered: true,
      dealsDamage: false,
      spawnsLightning: false,
      nextCooldown: cooldownRemaining,
    };
  }
  return {
    triggered: true,
    dealsDamage: true,
    spawnsLightning: true,
    nextCooldown: PLUNGE_LIGHTNING_COOLDOWN,
  };
}
