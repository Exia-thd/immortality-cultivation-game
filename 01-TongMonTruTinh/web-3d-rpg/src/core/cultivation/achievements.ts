import type { GearBonuses } from '../equipment';
import type { ItemId, L10n } from '../quest/questTypes';
import { text, type CounterId, type CultivationState } from './state';

export interface Prize {
  /** Share of the XP the next level needs, so a prize keeps its worth. */
  xpShare?: number;
  stones?: number;
  pills?: number;
  skillPoints?: number;
  items?: ReadonlyArray<{ itemId: ItemId; count: number }>;
}

/** Values read from the character rather than counted. */
export interface Gauges {
  level: number;
  realm: number;
  highestFloor: number;
}

export interface Achievement {
  id: string;
  icon: string;
  name: L10n;
  goal: L10n;
  source: CounterId | keyof Gauges;
  tiers: readonly number[];
  /** Earned with the last tier. */
  title: { name: L10n; bonus: Partial<GearBonuses> };
}

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'kill', icon: '⚔️', name: text('Trảm Yêu', 'Demon Slayer'), goal: text('Hạ yêu ma', 'Defeat demons'), source: 'kill', tiers: [25, 150, 600, 2000], title: { name: text('Trảm Yêu Tôn Giả', 'Demon Slayer'), bonus: { atkPct: 0.04 } } },
  { id: 'miniboss', icon: '👹', name: text('Phá Trại', 'Camp Breaker'), goal: text('Hạ tiểu boss', 'Defeat lieutenants'), source: 'miniboss', tiers: [3, 15, 50, 150], title: { name: text('Phá Trận Tướng Quân', 'Camp Breaker'), bonus: { defPct: 0.05 } } },
  { id: 'boss', icon: '☠️', name: text('Đồ Ma', 'Boss Hunter'), goal: text('Hạ Boss', 'Defeat bosses'), source: 'boss', tiers: [1, 10, 40, 120], title: { name: text('Đồ Ma Chiến Thần', 'Boss Hunter'), bonus: { critDmg: 0.08 } } },
  { id: 'execute', icon: '🗡️', name: text('Nhất Kích Tất Sát', 'One Strike'), goal: text('Trảm sát kẻ vỡ hộ thể [E]', 'Execute broken foes [E]'), source: 'execute', tiers: [5, 40, 150, 500], title: { name: text('Vô Ảnh Sát Thủ', 'Shadow Executioner'), bonus: { crit: 0.03 } } },
  { id: 'parry', icon: '🛡️', name: text('Dĩ Nhu Chế Cương', 'Perfect Guard'), goal: text('Đỡ đòn xanh hoàn mỹ [F]', 'Parry blue attacks [F]'), source: 'parry', tiers: [5, 40, 150, 500], title: { name: text('Kim Cang Bất Hoại', 'Unbreakable'), bonus: { hpPct: 0.05 } } },
  { id: 'floor', icon: '🏛️', name: text('Vượt Bí Cảnh', 'Realm Runner'), goal: text('Vượt tầng Bí Cảnh', 'Clear Secret Realm floors'), source: 'floor', tiers: [1, 10, 50, 200], title: { name: text('Bí Cảnh Hành Giả', 'Realm Runner'), bonus: { atkPct: 0.03, hpPct: 0.02 } } },
  { id: 'highest', icon: '🗼', name: text('Đăng Tháp', 'Tower Climber'), goal: text('Tầng cao nhất đã vượt', 'Highest floor cleared'), source: 'highestFloor', tiers: [5, 30, 300, 1500], title: { name: text('Đăng Tiên Giả', 'Ascendant'), bonus: { elemPct: 0.05 } } },
  { id: 'level', icon: '📈', name: text('Khổ Tu', 'Devoted Training'), goal: text('Đạt cấp', 'Reach level'), source: 'level', tiers: [5, 10, 18, 25], title: { name: text('Khổ Tu Chân Nhân', 'Devoted One'), bonus: { hpPct: 0.04 } } },
  { id: 'realm', icon: '⚡', name: text('Nghịch Thiên', 'Defy the Heavens'), goal: text('Độ kiếp thành công (số cảnh giới)', 'Tribulations survived'), source: 'realm', tiers: [1, 3, 5, 7], title: { name: text('Nghịch Thiên Tiên Đế', 'Heaven Defier'), bonus: { atkPct: 0.05 } } },
  { id: 'main_quest', icon: '🟡', name: text('Thiên Mệnh', 'Destiny'), goal: text('Xong nhiệm vụ chính', 'Finish main quests'), source: 'main_quest', tiers: [2, 10, 20, 36], title: { name: text('Thiên Mệnh Chi Tử', 'Child of Destiny'), bonus: { crit: 0.02, critDmg: 0.04 } } },
  { id: 'side_quest', icon: '🔵', name: text('Hành Hiệp', 'Wandering Hero'), goal: text('Giúp dân làng (nhiệm vụ phụ)', 'Help villagers (side quests)'), source: 'side_quest', tiers: [5, 30, 120, 500], title: { name: text('Vạn Dân Kính Ngưỡng', 'Beloved Hero'), bonus: { hpPct: 0.03, defPct: 0.03 } } },
  { id: 'waypoint', icon: '🌀', name: text('Chu Du', 'Traveller'), goal: text('Kích hoạt điểm truyền tống', 'Wake waypoints'), source: 'waypoint', tiers: [3, 15, 50, 110], title: { name: text('Chu Du Thiên Hạ', 'World Traveller'), bonus: { defPct: 0.04 } } },
  { id: 'chest', icon: '📦', name: text('Tầm Bảo', 'Treasure Seeker'), goal: text('Mở rương', 'Open chests'), source: 'chest', tiers: [5, 30, 120, 400], title: { name: text('Tầm Bảo Đại Sư', 'Treasure Master'), bonus: { crit: 0.02 } } },
  { id: 'craft', icon: '⚗️', name: text('Đan Đạo', 'Way of Alchemy'), goal: text('Luyện đan', 'Brew elixirs'), source: 'craft', tiers: [3, 20, 80, 250], title: { name: text('Đan Đạo Tông Sư', 'Grand Alchemist'), bonus: { elemPct: 0.04 } } },
];

const PRIZES: readonly Prize[] = [
  { stones: 60, pills: 1 },
  { stones: 180, skillPoints: 1 },
  { stones: 450, skillPoints: 2, items: [{ itemId: 'huyet_tinh', count: 2 }] },
  { stones: 1000, skillPoints: 3, items: [{ itemId: 'tien_thao', count: 2 }] },
];

export const achievementPrize = (tier: number): Prize => PRIZES[Math.min(tier, PRIZES.length - 1)];

export function achievementValue(a: Achievement, c: CultivationState, g: Gauges): number {
  if (a.source === 'level' || a.source === 'realm' || a.source === 'highestFloor') return g[a.source];
  return c.counters[a.source] ?? 0;
}

/** The tier being worked on (or waiting to be collected); the number of tiers once all are done. */
export function currentTier(a: Achievement, c: CultivationState): number {
  const i = a.tiers.findIndex((_, t) => !c.claimed.includes(`${a.id}:${t}`));
  return i < 0 ? a.tiers.length : i;
}

export function canClaimAchievement(a: Achievement, c: CultivationState, g: Gauges): boolean {
  const t = currentTier(a, c);
  return t < a.tiers.length && achievementValue(a, c, g) >= a.tiers[t];
}

export function claimAchievement(id: string, c: CultivationState, g: Gauges): Prize | null {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || !canClaimAchievement(a, c, g)) return null;
  const tier = currentTier(a, c);
  c.claimed.push(`${id}:${tier}`);
  return achievementPrize(tier);
}

export const hasTitle = (a: Achievement, c: CultivationState): boolean => c.claimed.includes(`${a.id}:${a.tiers.length - 1}`);

export function wornTitle(c: CultivationState): Achievement['title'] | null {
  const a = ACHIEVEMENTS.find((x) => x.id === c.title);
  return a && hasTitle(a, c) ? a.title : null;
}

export function titleBonus(c: CultivationState): Partial<GearBonuses> | undefined {
  return wornTitle(c)?.bonus;
}
