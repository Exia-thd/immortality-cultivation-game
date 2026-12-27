import { ElementType, EnemyArchetype, HeroClassId } from './types';

export type CombatArchetypeId = 'kiem_khach' | 'pha_giap' | 'ngu_kiem' | 'phap_su' | 'ho_the';

export interface CombatArchetypeProfile {
  id: CombatArchetypeId;
  label: string;
  shortTag: string;
  accentHex: number;
  attackSpeedMult: number;
  postureDamageMult: number;
  reactionDamageMult: number;
  mpRegenMult: number;
  dodgeCounterMult: number;
  firesFlyingSwordOnCombo: boolean;
  assistGrantsShield: boolean;
  summary: string;
}

export const COMBAT_ARCHETYPES: Record<CombatArchetypeId, CombatArchetypeProfile> = {
  kiem_khach: {
    id: 'kiem_khach',
    label: 'Kiếm Khách · Tốc Sát',
    shortTag: 'Tốc Sát',
    accentHex: 0x38bdf8,
    attackSpeedMult: 1.16,
    postureDamageMult: 1.05,
    reactionDamageMult: 1.05,
    mpRegenMult: 1.1,
    dodgeCounterMult: 1.32,
    firesFlyingSwordOnCombo: false,
    assistGrantsShield: false,
    summary: '+16% tốc độ xuất chiêu · +32% sát thương Né Cực Hạn · chí mạng tích Đao Ý cực nhanh',
  },
  pha_giap: {
    id: 'pha_giap',
    label: 'Trọng Đao · Phá Giáp',
    shortTag: 'Phá Giáp',
    accentHex: 0xf97316,
    attackSpeedMult: 0.96,
    postureDamageMult: 1.48,
    reactionDamageMult: 1.0,
    mpRegenMult: 1.0,
    dodgeCounterMult: 1.12,
    firesFlyingSwordOnCombo: false,
    assistGrantsShield: false,
    summary: '+48% sát thương Phá Thế (Hộ Thể) · mở khóa Trảm Sát [E] cực nhanh trên Boss & Tinh Anh',
  },
  ngu_kiem: {
    id: 'ngu_kiem',
    label: 'Ngự Kiếm · Phi Hành',
    shortTag: 'Ngự Kiếm',
    accentHex: 0x60a5fa,
    attackSpeedMult: 1.06,
    postureDamageMult: 1.12,
    reactionDamageMult: 1.12,
    mpRegenMult: 1.35,
    dodgeCounterMult: 1.15,
    firesFlyingSwordOnCombo: true,
    assistGrantsShield: false,
    summary: 'Nhát 3 & 5 phóng Phi Kiếm truy kích tầm xa · +35% hồi phục Linh Lực (MP)',
  },
  phap_su: {
    id: 'phap_su',
    label: 'Pháp Tôn · Nguyên Tố',
    shortTag: 'Nguyên Tố',
    accentHex: 0xc084fc,
    attackSpeedMult: 1.02,
    postureDamageMult: 1.0,
    reactionDamageMult: 1.42,
    mpRegenMult: 1.28,
    dodgeCounterMult: 1.08,
    firesFlyingSwordOnCombo: true,
    assistGrantsShield: false,
    summary: '+42% sát thương Phản Ứng Ngũ Hành · mỗi liên kích bắn linh tiễn nguyên tố',
  },
  ho_the: {
    id: 'ho_the',
    label: 'Hộ Đạo · Tiếp Ứng',
    shortTag: 'Hộ Đạo',
    accentHex: 0x34d399,
    attackSpeedMult: 1.04,
    postureDamageMult: 1.22,
    reactionDamageMult: 1.15,
    mpRegenMult: 1.2,
    dodgeCounterMult: 1.18,
    firesFlyingSwordOnCombo: false,
    assistGrantsShield: true,
    summary: 'Tiếp Ứng Đổi Người [F1-F4/Z] tạo Hộ Thân Khiên 4s & hồi 14% HP toàn đội',
  },
};

const EXPLICIT_ARCHETYPES: Partial<Record<HeroClassId, CombatArchetypeId>> = {
  KiemTu: 'ngu_kiem',
  PhapTu: 'phap_su',
  AnhTu: 'kiem_khach',
  LoiCo: 'phap_su',
  ThuyTien: 'ho_the',
  HuyetAnh: 'pha_giap',
  NhamSu: 'ho_the',
  HacNgocDaHoi: 'pha_giap',
  RosalynxNuTuong: 'pha_giap',
  HinataBikini: 'kiem_khach',
  AerithHongY: 'ho_the',
  NgocDaoTienCo: 'ngu_kiem',
  ThanhNhaDuoiNgua: 'kiem_khach',
  NuChienBinhCammy: 'kiem_khach',
  HacSaBiAn: 'kiem_khach',
  AnhKimHaiDao: 'phap_su',
  LuyenTruMitsuri: 'pha_giap',
  HaiYenHaNhat: 'ho_the',
  CyberpunkHongAnh: 'kiem_khach',
  HongDiepDaHoi: 'phap_su',
};

const ELEMENT_FALLBACK_ARCHETYPE: Record<ElementType, CombatArchetypeId> = {
  Kim: 'kiem_khach',
  Moc: 'ho_the',
  Thuy: 'ngu_kiem',
  Hoa: 'pha_giap',
  Tho: 'ho_the',
  Loi: 'phap_su',
  Ma: 'pha_giap',
};

export function getHeroCombatArchetype(heroId: HeroClassId, element: ElementType): CombatArchetypeProfile {
  const explicit = EXPLICIT_ARCHETYPES[heroId];
  const id = explicit ?? ELEMENT_FALLBACK_ARCHETYPE[element] ?? 'kiem_khach';
  return COMBAT_ARCHETYPES[id];
}

// ============================================================================
// POSTURE (HỘ THỂ / STAGGER) & EXECUTION FINISHER (TRẢM SÁT [E])
// ============================================================================
export const POSTURE_BROKEN_DURATION = 4.0;
export const POSTURE_BROKEN_DAMAGE_MULT = 1.55;
export const POSTURE_DECAY_DELAY = 3.2;
export const POSTURE_DECAY_PER_SEC = 7.5;

export interface PostureState {
  posture: number;
  maxPosture: number;
  brokenTimer: number;
  lastPostureHitAge: number;
  executedCount: number;
}

export function computeMaxPosture(archetype: EnemyArchetype, isElite: boolean): number {
  if (archetype.isBoss) return 900;
  if (archetype.isMiniBoss) return 420;
  if (isElite) return 260;
  return 170;
}

export function createInitialPostureState(archetype: EnemyArchetype, isElite: boolean): PostureState {
  return {
    posture: 0,
    maxPosture: computeMaxPosture(archetype, isElite),
    brokenTimer: 0,
    lastPostureHitAge: 99,
    executedCount: 0,
  };
}

export function applyPostureDamage(
  state: PostureState,
  rawPostureDamage: number
): { justBroken: boolean; ratio: number } {
  if (state.maxPosture <= 0 || rawPostureDamage <= 0) {
    return { justBroken: false, ratio: 0 };
  }
  state.lastPostureHitAge = 0;
  if (state.brokenTimer > 0) {
    return { justBroken: false, ratio: 1 };
  }
  state.posture = Math.min(state.maxPosture, state.posture + rawPostureDamage);
  if (state.posture >= state.maxPosture) {
    state.posture = state.maxPosture;
    state.brokenTimer = POSTURE_BROKEN_DURATION;
    return { justBroken: true, ratio: 1 };
  }
  return { justBroken: false, ratio: state.posture / state.maxPosture };
}

export function tickPostureState(state: PostureState, dt: number): { recoveredFromBreak: boolean } {
  state.lastPostureHitAge += dt;
  if (state.brokenTimer > 0) {
    state.brokenTimer = Math.max(0, state.brokenTimer - dt);
    if (state.brokenTimer <= 0) {
      // Reset posture to 25% after break ends so Boss fights stay dynamic
      state.posture = state.maxPosture * 0.25;
      return { recoveredFromBreak: true };
    }
    return { recoveredFromBreak: false };
  }
  if (state.lastPostureHitAge > POSTURE_DECAY_DELAY && state.posture > 0) {
    state.posture = Math.max(0, state.posture - POSTURE_DECAY_PER_SEC * dt);
  }
  return { recoveredFromBreak: false };
}

export interface ExecutionOutcome {
  damage: number;
  healHp: number;
  restoreMp: number;
  gainSpirit: number;
  isLethal: boolean;
}

/**
 * Resolves a Sekiro / Black Myth: Wukong style Execution Finisher ([E] Trảm Sát)
 * against a Posture-broken enemy!
 */
export function resolveExecutionFinisher(params: {
  playerAttack: number;
  playerMaxHp: number;
  targetHp: number;
  targetMaxHp: number;
  isBoss: boolean;
  isMiniBoss: boolean;
  bonusMult?: number;
}): ExecutionOutcome {
  const mult = params.bonusMult ?? 1.0;
  const pctChunk = params.isBoss ? 0.1 : params.isMiniBoss ? 0.22 : 0.85;
  const rawDamage = Math.max(params.playerAttack * 5.2, params.targetMaxHp * pctChunk) * mult;
  const damage = Math.max(1, Math.round(rawDamage));
  const isLethal = damage >= params.targetHp;
  return {
    damage,
    healHp: Math.round(params.playerMaxHp * (params.isBoss ? 0.22 : 0.14)),
    restoreMp: 26,
    gainSpirit: 35,
    isLethal,
  };
}

// ============================================================================
// DEFENSIVE PARRY ASSIST ON PARTY SWAP (ZZZ / Wuthering Waves Tag-In Counter!)
// ============================================================================
export interface ParryAssistResult {
  triggered: boolean;
  counterDamage: number;
  postureDamage: number;
  slowMoDuration: number;
  healSquadPct: number;
  grantShieldSeconds: number;
}

/**
 * Evaluates whether swapping party members right as a nearby enemy is winding up / charging
 * triggers a cinematic Defensive Parry Assist (Tiếp Ứng Phản Kích)!
 */
export function evaluateParryAssist(params: {
  incomingEnemyAttacking: boolean;
  enemyDist: number;
  playerAttack: number;
  incomingArchetype: CombatArchetypeProfile;
  postureMult?: number;
}): ParryAssistResult {
  if (!params.incomingEnemyAttacking || params.enemyDist > 6.8) {
    return {
      triggered: false,
      counterDamage: 0,
      postureDamage: 0,
      slowMoDuration: 0,
      healSquadPct: 0,
      grantShieldSeconds: 0,
    };
  }
  const pMult = (params.postureMult ?? 1.0) * params.incomingArchetype.postureDamageMult;
  return {
    triggered: true,
    counterDamage: Math.round(params.playerAttack * 2.45),
    postureDamage: Math.round(130 * pMult),
    slowMoDuration: 0.42,
    healSquadPct: params.incomingArchetype.assistGrantsShield ? 0.14 : 0.05,
    grantShieldSeconds: params.incomingArchetype.assistGrantsShield ? 4.2 : 0,
  };
}
