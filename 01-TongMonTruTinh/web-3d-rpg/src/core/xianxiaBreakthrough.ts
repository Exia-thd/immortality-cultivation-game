import { canAttemptBreakthrough } from './combatMath';
import { PlayerState, RealmIndex } from './types';
import { REALMS } from '../data/realms';

// ============================================================================
// 1. PLAYABLE HEAVENLY TRIBULATION BREAKTHROUGH (ĐỘ KIẾP THIÊN LÔI THỰC CHIẾN!)
// ============================================================================
export interface TribulationTrialState {
  active: boolean;
  targetRealmIndex: RealmIndex;
  targetRealmName: string;
  totalWaves: number;
  wavesCleared: number;
  waveTimer: number;
  waveInterval: number;
  warningTimer: number;
  pendingStrikePos: { x: number; z: number } | null;
  strikeRadius: number;
  lightningDamage: number;
  heartDemonSpawned: boolean;
  heartDemonDefeated: boolean;
  elapsed: number;
  originX: number;
  originZ: number;
  arenaRadius: number;
}

export function createTribulationTrial(
  player: PlayerState,
  originX: number,
  originZ: number
): { ok: boolean; reason: string; trial?: TribulationTrialState } {
  const check = canAttemptBreakthrough(player);
  if (!check.ok) {
    return { ok: false, reason: check.reason };
  }
  const nextIndex = (player.realmIndex + 1) as RealmIndex;
  const nextRealm = REALMS[nextIndex];
  const totalWaves = Math.min(6, 3 + Math.floor(nextIndex / 2));
  return {
    ok: true,
    reason: `⚡ THIÊN KIẾP GIÁNG LÂM! Vượt ${totalWaves} đợt Thiên Lôi & trảm Tâm Ma để đột phá ${nextRealm.name}!`,
    trial: {
      active: true,
      targetRealmIndex: nextIndex,
      targetRealmName: nextRealm.name,
      totalWaves,
      wavesCleared: 0,
      waveTimer: 2.0,
      waveInterval: Math.max(2.6, 3.8 - nextIndex * 0.16),
      warningTimer: 0,
      pendingStrikePos: null,
      strikeRadius: 3.4,
      lightningDamage: Math.round(player.maxHp * (0.20 + nextIndex * 0.02)),
      heartDemonSpawned: false,
      heartDemonDefeated: false,
      elapsed: 0,
      originX,
      originZ,
      arenaRadius: 22,
    },
  };
}

export interface TribulationTickResult {
  spawnWarningAt?: { x: number; z: number; radius: number };
  strikeNowAt?: { x: number; z: number; radius: number; damage: number; waveNumber: number };
  spawnHeartDemon?: boolean;
  completed?: boolean;
}

export function tickTribulationTrial(
  trial: TribulationTrialState,
  dt: number,
  playerPos: { x: number; z: number }
): TribulationTickResult {
  if (!trial.active) return {};
  trial.elapsed += dt;
  const out: TribulationTickResult = {};

  if (!trial.heartDemonSpawned && trial.elapsed >= 1.2) {
    trial.heartDemonSpawned = true;
    out.spawnHeartDemon = true;
  }

  if (trial.wavesCleared < trial.totalWaves) {
    if (trial.pendingStrikePos) {
      trial.warningTimer -= dt;
      if (trial.warningTimer <= 0) {
        trial.wavesCleared += 1;
        out.strikeNowAt = {
          x: trial.pendingStrikePos.x,
          z: trial.pendingStrikePos.z,
          radius: trial.strikeRadius,
          damage: trial.lightningDamage,
          waveNumber: trial.wavesCleared,
        };
        trial.pendingStrikePos = null;
        trial.waveTimer = trial.waveInterval;
      }
    } else {
      trial.waveTimer -= dt;
      if (trial.waveTimer <= 0) {
        trial.pendingStrikePos = { x: playerPos.x, z: playerPos.z };
        trial.warningTimer = 1.15; // Clear 1.15s telegraph window to dodge (Shift) or parry (F)!
        out.spawnWarningAt = {
          x: playerPos.x,
          z: playerPos.z,
          radius: trial.strikeRadius,
        };
      }
    }
  }

  if (trial.wavesCleared >= trial.totalWaves && trial.heartDemonDefeated) {
    trial.active = false;
    out.completed = true;
  }
  return out;
}

// ============================================================================
// 2. ROGUELITE DAO FRUITS (18 ĐẠO QUẢ BIẾN CHIÊU — HADES II XIANXIA BUILD!)
// ============================================================================
export type DaoPath = 'kiem_dao' | 'loi_dao' | 'huyet_dao' | 'hu_khong';
export type DaoRarity = 'pham' | 'linh' | 'tien';

export interface DaoFruitDef {
  id: string;
  name: string;
  path: DaoPath;
  rarity: DaoRarity;
  icon: string;
  colorCss: string;
  description: string;
  attackBonusPct?: number;
  critBonus?: number;
  postureBonusPct?: number;
  lifesteal?: number;
  moveSpeedBonusPct?: number;
  dashCdReductionPct?: number;
  executionBonusPct?: number;
  parrySummonsSwords?: boolean;
  finisherCallsLightning?: boolean;
  executionExplodesAoe?: boolean;
  swapGrantsFury?: boolean;
  lowHpBerserkPct?: number;
}

export const DAO_FRUITS: readonly DaoFruitDef[] = [
  // KIẾM ĐẠO
  {
    id: 'van_kiem_quy_tong',
    name: 'Vạn Kiếm Quy Tông',
    path: 'kiem_dao',
    rarity: 'tien',
    icon: '⚔️',
    colorCss: '#38bdf8',
    description: 'Đỡ đòn chuẩn [F] hoặc Tiếp Ứng Đổi Người lập tức phóng 3 Phi Kiếm truy kích địch (+22% Phá Thế).',
    postureBonusPct: 0.22,
    parrySummonsSwords: true,
  },
  {
    id: 'thanh_lien_kiem_tam',
    name: 'Thanh Liên Kiếm Tâm',
    path: 'kiem_dao',
    rarity: 'linh',
    icon: '💠',
    colorCss: '#60a5fa',
    description: '+18% Công Lực và +12% Tỉ Lệ Chí Mạng cho mọi đòn kiếm & chiêu thức.',
    attackBonusPct: 0.18,
    critBonus: 0.12,
  },
  {
    id: 'ba_vuong_pha_giap',
    name: 'Bá Vương Phá Thế',
    path: 'kiem_dao',
    rarity: 'tien',
    icon: '💥',
    colorCss: '#fb923c',
    description: '+50% sát thương Phá Thế (Hộ Thể); Trảm Sát [E] kích nổ sóng kiếm chấn lan 7m!',
    postureBonusPct: 0.5,
    executionBonusPct: 0.25,
    executionExplodesAoe: true,
  },
  {
    id: 'kiem_y_thong_thien',
    name: 'Kiếm Ý Thông Thiên',
    path: 'kiem_dao',
    rarity: 'pham',
    icon: '🗡️',
    colorCss: '#7dd3fc',
    description: '+14% Công Lực và +20% sát thương đòn Trảm Sát [E].',
    attackBonusPct: 0.14,
    executionBonusPct: 0.2,
  },
  // LÔI ĐẠO
  {
    id: 'cuu_tieu_than_loi',
    name: 'Cửu Tiêu Thần Lôi',
    path: 'loi_dao',
    rarity: 'tien',
    icon: '⚡',
    colorCss: '#a78bfa',
    description: 'Đòn LMB thứ 5 & RMB Chém Dọc giáng Thiên Lôi xuống mục tiêu (+25% Phá Thế).',
    postureBonusPct: 0.25,
    finisherCallsLightning: true,
  },
  {
    id: 'loi_dinh_van_quan',
    name: 'Lôi Đình Vạn Quân',
    path: 'loi_dao',
    rarity: 'linh',
    icon: '🌩️',
    colorCss: '#c084fc',
    description: '+24% sát thương Công Lực khi chiến đấu trong trạng thái Hóa Hình Đao hoặc sau khi đổi đội.',
    attackBonusPct: 0.22,
    swapGrantsFury: true,
  },
  {
    id: 'dien_quang_hoa_thach',
    name: 'Điện Quang Hỏa Thạch',
    path: 'loi_dao',
    rarity: 'pham',
    icon: '✨',
    colorCss: '#818cf8',
    description: '+14% Tốc Chạy & +10% Tỉ Lệ Chí Mạng.',
    moveSpeedBonusPct: 0.14,
    critBonus: 0.1,
  },
  {
    id: 'thien_loi_chan_ma',
    name: 'Thiên Lôi Trấn Ma',
    path: 'loi_dao',
    rarity: 'linh',
    icon: '🔮',
    colorCss: '#9333ea',
    description: '+32% Phá Thế (Hộ Thể) và +12% Công Lực.',
    postureBonusPct: 0.32,
    attackBonusPct: 0.12,
  },
  // HUYẾT ĐẠO
  {
    id: 'huyet_ma_chuyen_hoa',
    name: 'Huyết Ma Chuyển Hóa',
    path: 'huyet_dao',
    rarity: 'tien',
    icon: '🩸',
    colorCss: '#f43f5e',
    description: 'Hút 10% Sinh Lực trên mọi đòn đánh; khi HP dưới 60% tăng thêm +35% Công Lực!',
    lifesteal: 0.1,
    lowHpBerserkPct: 0.35,
  },
  {
    id: 'tu_la_chien_hon',
    name: 'Tu La Chiến Hồn',
    path: 'huyet_dao',
    rarity: 'linh',
    icon: '🔥',
    colorCss: '#fb7185',
    description: '+24% Công Lực & hút 6% Sinh Lực trên đòn đánh.',
    attackBonusPct: 0.24,
    lifesteal: 0.06,
  },
  {
    id: 'cuong_sat_dao_tam',
    name: 'Cuồng Sát Đao Tâm',
    path: 'huyet_dao',
    rarity: 'pham',
    icon: '💀',
    colorCss: '#e11d48',
    description: '+16% Chí Mạng & +25% sát thương Trảm Sát [E].',
    critBonus: 0.16,
    executionBonusPct: 0.25,
  },
  {
    id: 'bat_diet_kim_than',
    name: 'Bất Diệt Kim Thân',
    path: 'huyet_dao',
    rarity: 'linh',
    icon: '🛡️',
    colorCss: '#f59e0b',
    description: 'Hút 8% Sinh Lực và +28% Phá Thế khi đánh cận chiến.',
    lifesteal: 0.08,
    postureBonusPct: 0.28,
  },
  // HƯ KHÔNG ĐẠO
  {
    id: 'suc_dia_thanh_thon',
    name: 'Súc Địa Thành Thốn',
    path: 'hu_khong',
    rarity: 'tien',
    icon: '🌀',
    colorCss: '#2dd4bf',
    description: 'Giảm 38% hồi chiêu Né [Shift], +16% Tốc Chạy & +15% Chí Mạng.',
    dashCdReductionPct: 0.38,
    moveSpeedBonusPct: 0.16,
    critBonus: 0.15,
  },
  {
    id: 'song_kiem_hop_bich',
    name: 'Song Kiếm Hợp Bích',
    path: 'hu_khong',
    rarity: 'tien',
    icon: '☯️',
    colorCss: '#34d399',
    description: 'Đổi đồng đội [F1-F4/Z] bùng nổ +35% Công trong 6s & +25% Phá Thế.',
    postureBonusPct: 0.25,
    swapGrantsFury: true,
  },
  {
    id: 'vo_cuc_than_hanh',
    name: 'Vô Cực Thần Hành',
    path: 'hu_khong',
    rarity: 'pham',
    icon: '💨',
    colorCss: '#5eead4',
    description: 'Giảm 25% hồi chiêu Né [Shift] và +12% Công Lực.',
    dashCdReductionPct: 0.25,
    attackBonusPct: 0.12,
  },
  {
    id: 'thai_hu_kiem_vuc',
    name: 'Thái Hư Kiếm Vực',
    path: 'hu_khong',
    rarity: 'linh',
    icon: '🌌',
    colorCss: '#67e8f9',
    description: '+18% Công Lực, +18% Phá Thế và Trảm Sát [E] nổ lan diện rộng.',
    attackBonusPct: 0.18,
    postureBonusPct: 0.18,
    executionExplodesAoe: true,
  },
  {
    id: 'truong_sinh_dao_qua',
    name: 'Trường Sinh Đạo Quả',
    path: 'huyet_dao',
    rarity: 'pham',
    icon: '🍑',
    colorCss: '#fda4af',
    description: 'Hút 7% Sinh Lực và +10% Tốc Chạy.',
    lifesteal: 0.07,
    moveSpeedBonusPct: 0.1,
  },
  {
    id: 'pha_thien_tram_long',
    name: 'Phá Thiên Trảm Long',
    path: 'kiem_dao',
    rarity: 'tien',
    icon: '🐉',
    colorCss: '#fbbf24',
    description: '+28% Công Lực & +35% sát thương Trảm Sát [E] lên Boss!',
    attackBonusPct: 0.28,
    executionBonusPct: 0.35,
  },
];

export interface AggregatedDaoBonuses {
  attackMult: number;
  critBonus: number;
  postureMult: number;
  lifesteal: number;
  moveSpeedMult: number;
  dashCdMult: number;
  executionMult: number;
  lowHpBerserkPct: number;
  parrySummonsSwords: boolean;
  finisherCallsLightning: boolean;
  executionExplodesAoe: boolean;
  swapGrantsFury: boolean;
}

export function computeDaoFruitBonuses(ownedIds: readonly string[]): AggregatedDaoBonuses {
  const byId = new Map(DAO_FRUITS.map((d) => [d.id, d]));
  let attackPct = 0;
  let critBonus = 0;
  let posturePct = 0;
  let lifesteal = 0;
  let speedPct = 0;
  let dashRed = 0;
  let execPct = 0;
  let lowHpBerserkPct = 0;
  let parrySummonsSwords = false;
  let finisherCallsLightning = false;
  let executionExplodesAoe = false;
  let swapGrantsFury = false;

  for (const id of ownedIds) {
    const def = byId.get(id);
    if (!def) continue;
    attackPct += def.attackBonusPct ?? 0;
    critBonus += def.critBonus ?? 0;
    posturePct += def.postureBonusPct ?? 0;
    lifesteal += def.lifesteal ?? 0;
    speedPct += def.moveSpeedBonusPct ?? 0;
    dashRed += def.dashCdReductionPct ?? 0;
    execPct += def.executionBonusPct ?? 0;
    lowHpBerserkPct += def.lowHpBerserkPct ?? 0;
    if (def.parrySummonsSwords) parrySummonsSwords = true;
    if (def.finisherCallsLightning) finisherCallsLightning = true;
    if (def.executionExplodesAoe) executionExplodesAoe = true;
    if (def.swapGrantsFury) swapGrantsFury = true;
  }

  return {
    attackMult: 1 + attackPct,
    critBonus: Math.min(0.45, critBonus),
    postureMult: 1 + posturePct,
    lifesteal: Math.min(0.28, lifesteal),
    moveSpeedMult: 1 + Math.min(0.45, speedPct),
    dashCdMult: Math.max(0.45, 1 - dashRed),
    executionMult: 1 + execPct,
    lowHpBerserkPct,
    parrySummonsSwords,
    finisherCallsLightning,
    executionExplodesAoe,
    swapGrantsFury,
  };
}

export function rollDaoFruitChoices(
  ownedIds: readonly string[],
  count = 3,
  rng: () => number = Math.random
): DaoFruitDef[] {
  const owned = new Set(ownedIds);
  const pool = DAO_FRUITS.filter((d) => !owned.has(d.id));
  const src = pool.length >= count ? [...pool] : [...DAO_FRUITS];
  const picked: DaoFruitDef[] = [];
  while (picked.length < count && src.length > 0) {
    const idx = Math.floor(rng() * src.length);
    picked.push(src.splice(idx, 1)[0]);
  }
  return picked;
}
