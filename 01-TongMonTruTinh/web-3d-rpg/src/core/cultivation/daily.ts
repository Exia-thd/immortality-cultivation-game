import { mulberry32 } from '../dungeonGenerator';
import type { L10n } from '../quest/questTypes';
import type { Prize } from './achievements';
import { text, type CounterId, type CultivationState } from './state';

export interface DailyTask {
  id: string;
  counter: CounterId;
  target: number;
  icon: string;
  name: L10n;
  /** Lowest level at which the task can be done at all. */
  minLevel: number;
}

const POOL: readonly DailyTask[] = [
  { id: 'kill', counter: 'kill', target: 20, icon: '⚔️', name: text('Hạ 20 yêu ma', 'Defeat 20 demons'), minLevel: 1 },
  { id: 'side', counter: 'side_quest', target: 2, icon: '🔵', name: text('Giúp dân làng 2 việc (nhiệm vụ phụ)', 'Finish 2 side quests'), minLevel: 1 },
  { id: 'chest', counter: 'chest', target: 2, icon: '📦', name: text('Mở 2 rương', 'Open 2 chests'), minLevel: 1 },
  { id: 'herb', counter: 'herb', target: 5, icon: '🌿', name: text('Hái 5 Linh Thảo ven suối phía Đông sơn môn', 'Gather 5 Spirit Herbs by the stream east of the gate'), minLevel: 1 },
  { id: 'craft', counter: 'craft', target: 1, icon: '⚗️', name: text('Luyện 1 mẻ đan', 'Brew 1 batch'), minLevel: 2 },
  { id: 'floor', counter: 'floor', target: 1, icon: '🏛️', name: text('Vượt 1 tầng Bí Cảnh', 'Clear 1 Secret Realm floor'), minLevel: 3 },
  { id: 'execute', counter: 'execute', target: 5, icon: '🗡️', name: text('Trảm sát 5 kẻ vỡ hộ thể [E]', 'Execute 5 broken foes [E]'), minLevel: 3 },
  { id: 'parry', counter: 'parry', target: 5, icon: '🛡️', name: text('Đỡ 5 đòn xanh [F]', 'Parry 5 blue attacks [F]'), minLevel: 3 },
  { id: 'miniboss', counter: 'miniboss', target: 1, icon: '👹', name: text('Hạ 1 tiểu boss', 'Defeat 1 lieutenant'), minLevel: 4 },
];

export const DAILY_COUNT = 4;
export const DAILY_PRIZE: Prize = { xpShare: 0.06, stones: 40 };
/** For finishing all of a day's tasks. */
export const DAILY_CHEST: Prize = { xpShare: 0.12, stones: 150, pills: 2, skillPoints: 1, items: [{ itemId: 'tien_thao', count: 1 }, { itemId: 'linh_thao', count: 3 }] };
export const DAILY_CHEST_ID = 'all';

export function localDay(now = new Date()): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The same four tasks for everyone on the same day and level band. Beginners only get what they can already do. */
export function dailyTasks(day: string, level: number): DailyTask[] {
  let seed = 7;
  for (const ch of day) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rng = mulberry32(seed);
  // Every task draws its lot even when it is still closed, so a new level changes as little as possible.
  const lots = POOL.map((task) => ({ task, lot: rng() })).filter((x) => x.task.minLevel <= level);
  return lots.sort((a, b) => a.lot - b.lot).slice(0, DAILY_COUNT).map((x) => x.task);
}

/** Starts a new day. Setting the clock back does not bring yesterday's prizes back. Returns true when the day changed. */
export function rollDay(c: CultivationState, day: string): boolean {
  if (day <= c.daily.day) return false;
  c.daily = { day, counts: {}, claimed: [] };
  return true;
}

export function dailyProgress(c: CultivationState, task: DailyTask): number {
  return Math.min(task.target, c.daily.counts[task.counter] ?? 0);
}

export const isDailyDone = (c: CultivationState, task: DailyTask): boolean => dailyProgress(c, task) >= task.target;

export function claimDaily(c: CultivationState, id: string, tasks: readonly DailyTask[]): Prize | null {
  if (c.daily.claimed.includes(id)) return null;
  const chest = id === DAILY_CHEST_ID;
  const task = tasks.find((t) => t.id === id);
  if (chest ? !tasks.every((t) => isDailyDone(c, t)) : !task || !isDailyDone(c, task)) return null;
  c.daily.claimed.push(id);
  return chest ? DAILY_CHEST : DAILY_PRIZE;
}

export function count(c: CultivationState, id: CounterId, by = 1): void {
  c.counters[id] = (c.counters[id] ?? 0) + by;
  c.daily.counts[id] = (c.daily.counts[id] ?? 0) + by;
}
