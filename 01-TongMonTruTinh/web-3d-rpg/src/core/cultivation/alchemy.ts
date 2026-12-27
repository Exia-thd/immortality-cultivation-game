import { xpForLevel } from '../enemyScaling';
import type { InventoryState, ItemId, L10n } from '../quest/questTypes';
import { text, type CultivationState, type ElixirId } from './state';

export type RecipeId = 'hoi_nguyen' | 'tu_linh' | 'luyen_thiet' | 'ngo_dao' | ElixirId;

export interface Recipe {
  id: RecipeId;
  icon: string;
  name: L10n;
  effect: L10n;
  cost: ReadonlyArray<{ itemId: ItemId; count: number }>;
  /** Elixirs go to the pouch and are drunk later; the rest works at once. */
  elixir?: ElixirId;
  minRank: number;
}

export const ELIXIR_SECONDS = 300;

export const RECIPES: readonly Recipe[] = [
  { id: 'hoi_nguyen', icon: '🧪', name: text('Trúc Cơ Đan', 'Healing Pill'), effect: text('+2 đan hồi phục, uống bằng [Q]', '+2 healing pills, taken with [Q]'), cost: [{ itemId: 'linh_thao', count: 3 }], minRank: 1 },
  { id: 'luyen_thiet', icon: '⚙️', name: text('Tinh Thiết', 'Refined Iron'), effect: text('+3 Tinh Thiết để cường hóa trang bị ở Lão Thiết', '+3 refined iron for upgrades at Old Iron'), cost: [{ itemId: 'thiet_khoang', count: 4 }], minRank: 1 },
  { id: 'tu_linh', icon: '🌟', name: text('Tụ Linh Đan', 'Spirit-Gathering Pill'), effect: text('Nhận tu vi (XP) ngay', 'Gain XP at once'), cost: [{ itemId: 'yeu_dan_ha', count: 5 }], minRank: 1 },
  { id: 'cuong_huyet', elixir: 'cuong_huyet', icon: '🔥', name: text('Cuồng Huyết Đan', 'Frenzy Elixir'), effect: text('+20% công', '+20% attack'), cost: [{ itemId: 'huyet_tinh', count: 1 }, { itemId: 'yeu_dan_ha', count: 3 }], minRank: 1 },
  { id: 'kim_cang', elixir: 'kim_cang', icon: '🛡️', name: text('Kim Cang Đan', 'Diamond Elixir'), effect: text('+25% thủ, +10% sinh lực', '+25% defense, +10% health'), cost: [{ itemId: 'thiet_khoang', count: 3 }, { itemId: 'yeu_dan_ha', count: 3 }], minRank: 2 },
  { id: 'linh_tam', elixir: 'linh_tam', icon: '✨', name: text('Linh Tâm Đan', 'Clear-Heart Elixir'), effect: text('+20% nguyên tố, +6% bạo kích', '+20% elemental, +6% crit'), cost: [{ itemId: 'tien_thao', count: 1 }, { itemId: 'linh_thao', count: 3 }], minRank: 2 },
  { id: 'tay_tuy', elixir: 'tay_tuy', icon: '♻️', name: text('Tẩy Tủy Đan', 'Marrow-Cleansing Elixir'), effect: text('Lấy lại toàn bộ điểm thuộc tính để cộng lại', 'Take back every attribute point'), cost: [{ itemId: 'tien_thao', count: 1 }, { itemId: 'huyet_tinh', count: 1 }], minRank: 1 },
  { id: 'ngo_dao', icon: '📜', name: text('Ngộ Đạo Đan', 'Enlightenment Pill'), effect: text('+1 điểm tu luyện để nâng kỹ năng [K]', '+1 skill point for [K]'), cost: [{ itemId: 'bia_da_manh', count: 2 }, { itemId: 'tien_thao', count: 1 }], minRank: 3 },
];

/** Where each material comes from, so nobody has to guess. */
export const ITEM_SOURCE: Readonly<Record<ItemId, L10n>> = {
  linh_thao: text('Hái ven suối phía Đông sơn môn · thưởng nhiệm vụ phụ', 'By the stream east of the gate · side quests'),
  thiet_khoang: text('Yêu binh, chiến binh rơi · thưởng nhiệm vụ phụ', 'Goblins and warriors · side quests'),
  yeu_dan_ha: text('Hầu hết yêu ma rơi', 'Most demons'),
  huyet_tinh: text('Tiểu boss, Boss, dị thú rơi', 'Lieutenants, bosses, mutants'),
  bia_da_manh: text('Boss rơi · bia đá cổ trong 18 vùng', 'Bosses · old steles in the eighteen zones'),
  tien_thao: text('Vườn tiên thảo · nhiệm vụ phụ · nhật khóa', 'Immortal gardens · side quests · daily work'),
};

/** Batches brewed before each rank. */
const RANK_AT = [0, 8, 25, 60, 120] as const;
export const MAX_ALCHEMY_RANK = RANK_AT.length;

export function alchemyRank(xp: number): number {
  return RANK_AT.filter((n) => xp >= n).length;
}

/** Batches still to brew before the next rank, or null at the top. */
export function batchesToNextRank(xp: number): number | null {
  const next = RANK_AT[alchemyRank(xp)];
  return next === undefined ? null : next - xp;
}

export const doubleChance = (rank: number): number => (rank - 1) * 0.1;
export const elixirSeconds = (rank: number): number => Math.round(ELIXIR_SECONDS * (1 + (rank - 1) * 0.15));
/** A small share of a level: brewing helps but never replaces playing. */
export const spiritPillXp = (level: number): number => Math.round(30 + xpForLevel(level) * 0.03);

export function canBrew(r: Recipe, inv: InventoryState, xp: number): boolean {
  return alchemyRank(xp) >= r.minRank && r.cost.every((c) => (inv.items[c.itemId] ?? 0) >= c.count);
}

/** Pays the materials. Returns how many portions came out of the furnace (0 = could not brew). */
export function brew(id: RecipeId, inv: InventoryState, c: CultivationState, rng: () => number): number {
  const r = RECIPES.find((x) => x.id === id);
  if (!r || !canBrew(r, inv, c.alchemyXp)) return 0;
  for (const { itemId, count } of r.cost) inv.items[itemId] = (inv.items[itemId] ?? 0) - count;
  const portions = rng() < doubleChance(alchemyRank(c.alchemyXp)) ? 2 : 1;
  c.alchemyXp += 1;
  if (r.elixir) c.elixirs[r.elixir] = (c.elixirs[r.elixir] ?? 0) + portions;
  return portions;
}

/** Takes one elixir from the pouch. Timed ones start (or start over); the caller handles the others. */
export function drinkElixir(c: CultivationState, id: ElixirId): boolean {
  const n = c.elixirs[id] ?? 0;
  if (n <= 0) return false;
  c.elixirs[id] = n - 1;
  if (id !== 'tay_tuy') c.buffs[id] = elixirSeconds(alchemyRank(c.alchemyXp));
  return true;
}

/** Returns the elixirs that ran out. */
export function tickElixirs(c: CultivationState, dt: number): ElixirId[] {
  const over: ElixirId[] = [];
  for (const id of Object.keys(c.buffs) as ElixirId[]) {
    c.buffs[id] = c.buffs[id]! - dt;
    if (c.buffs[id]! > 0) continue;
    delete c.buffs[id];
    over.push(id);
  }
  return over;
}
