import type { GearBonuses } from '../equipment';
import type { L10n } from '../quest/questTypes';
import { ATTR_IDS, text, type AttrId, type CultivationState, type ElixirId } from './state';
import { titleBonus } from './achievements';

export const POINTS_PER_LEVEL = 3;
export const MAX_ATTR = 60;

export const ATTR_INFO: Readonly<Record<AttrId, { name: L10n; icon: string; per: Partial<GearBonuses>; advice: L10n }>> = {
  luc_dao: { name: text('Lực Đạo', 'Might'), icon: '⚔️', per: { atkPct: 0.008 }, advice: text('Đánh đau hơn. Hợp với mọi lối chơi.', 'Hit harder. Good for everyone.') },
  can_cot: { name: text('Căn Cốt', 'Vitality'), icon: '❤️', per: { hpPct: 0.012 }, advice: text('Nhiều sinh lực. Nên cộng nếu hay gục.', 'More health. Take it if you fall often.') },
  ho_the: { name: text('Hộ Thể', 'Guard'), icon: '🛡️', per: { defPct: 0.014 }, advice: text('Đỡ mất máu mỗi đòn trúng.', 'Lose less health per hit.') },
  ngo_tinh: { name: text('Ngộ Tính', 'Insight'), icon: '🎯', per: { crit: 0.003, critDmg: 0.004 }, advice: text('Bạo kích nhiều và mạnh hơn. Hợp đánh nhanh.', 'More and stronger criticals. Suits fast blades.') },
  linh_can: { name: text('Linh Căn', 'Spirit Root'), icon: '✨', per: { elemPct: 0.008 }, advice: text('Sát thương nguyên tố. Hợp dùng nhiều kỹ năng.', 'Elemental damage. Suits skill users.') },
};

/** What each elixir gives while it works. */
export const ELIXIR_BONUS: Readonly<Partial<Record<ElixirId, Partial<GearBonuses>>>> = {
  cuong_huyet: { atkPct: 0.2 },
  kim_cang: { defPct: 0.25, hpPct: 0.1 },
  linh_tam: { elemPct: 0.2, crit: 0.06 },
};

export function pointsEarned(level: number): number {
  return Math.max(0, level - 1) * POINTS_PER_LEVEL;
}

export function pointsSpent(c: CultivationState): number {
  return ATTR_IDS.reduce((sum, id) => sum + c.attrs[id], 0);
}

export function pointsLeft(c: CultivationState, level: number): number {
  return Math.max(0, pointsEarned(level) - pointsSpent(c));
}

/** Returns how many points were really spent. */
export function raiseAttr(c: CultivationState, id: AttrId, level: number, amount = 1): number {
  const n = Math.min(amount, pointsLeft(c, level), MAX_ATTR - c.attrs[id]);
  if (n <= 0) return 0;
  c.attrs[id] += n;
  return n;
}

export function resetAttrs(c: CultivationState): void {
  for (const id of ATTR_IDS) c.attrs[id] = 0;
}

function add(into: GearBonuses, more: Partial<GearBonuses> | undefined, times = 1): void {
  if (!more) return;
  for (const [key, value] of Object.entries(more)) {
    if (typeof value === 'number') (into as unknown as Record<string, number>)[key] += value * times;
  }
}

/** Everything that raises the party's stats: gear, attributes, elixirs at work and the worn title. */
export function totalBonuses(gear: GearBonuses, c: CultivationState): GearBonuses {
  const out = { ...gear };
  for (const id of ATTR_IDS) add(out, ATTR_INFO[id].per, c.attrs[id]);
  for (const id of Object.keys(c.buffs) as ElixirId[]) add(out, ELIXIR_BONUS[id]);
  add(out, titleBonus(c));
  return out;
}
