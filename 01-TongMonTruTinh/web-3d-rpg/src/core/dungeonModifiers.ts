import { mulberry32 } from './prng';
import { getFloorBand } from './dungeonAssembler';

export type DungeonModifierId =
  | 'huyet_nguyet' | 'cuong_phong' | 'phong_linh' | 'thien_loi' | 'hu_khong' | 'tinh_anh'
  | 'ngu_hanh' | 'don_dao' | 'linh_mach_kho' | 'guong_ma' | 'suong_mu' | 'thoi_han';

export interface DungeonModifier {
  id: DungeonModifierId;
  icon: string;
  name: { vi: string; en: string };
  effect: { vi: string; en: string };
  /** Added to the loot roll. */
  loot: number;
}

const m = (id: DungeonModifierId, icon: string, vi: string, en: string, evi: string, een: string, loot: number): DungeonModifier => ({
  id, icon, name: { vi, en }, effect: { vi: evi, en: een }, loot,
});

export const DUNGEON_MODIFIERS: readonly DungeonModifier[] = [
  m('huyet_nguyet', '🩸', 'Huyết Nguyệt', 'Blood Moon', 'Mỗi đòn trúng ngươi hồi 5% HP cho quái (Boss 1%)', 'Each hit on you heals the attacker 5% HP (bosses 1%)', 0.2),
  m('cuong_phong', '🌪️', 'Cuồng Phong', 'Gale', 'Quái nhanh hơn 25%', 'Enemies move 25% faster', 0.15),
  m('phong_linh', '🚫', 'Phong Linh', 'Sealed Spirit', 'Không dùng được đan dược', 'Pills do not work', 0.3),
  m('thien_loi', '⚡', 'Thiên Lôi', 'Heaven’s Bolt', 'Sét đánh ngẫu nhiên, trúng cả quái', 'Random lightning hits everyone, demons included', 0.2),
  m('hu_khong', '🕳️', 'Hư Không', 'The Void', 'Mất 1% HP mỗi giây, hạ quái hồi 5%', 'Lose 1% HP per second, kills restore 5%', 0.25),
  m('tinh_anh', '👹', 'Tinh Anh Tụ Hội', 'Elite Gathering', 'Gấp đôi tỉ lệ quái tinh anh', 'Twice as many elite enemies', 0.35),
  m('ngu_hanh', '☯️', 'Ngũ Hành Hỗn Loạn', 'Elemental Chaos', 'Phản ứng nguyên tố ×1.5, đòn quái đau hơn 25%', 'Reactions ×1.5, enemies hit 25% harder', 0.15),
  m('don_dao', '🗡️', 'Đơn Đao', 'Lone Blade', 'Không đổi được đồng đội', 'You cannot swap heroes', 0.25),
  m('linh_mach_kho', '🏜️', 'Linh Mạch Khô', 'Dry Veins', 'Linh lực không tự hồi', 'MP does not regenerate', 0.2),
  m('guong_ma', '🪞', 'Gương Ma', 'Mirror Demon', 'Phản 10% sát thương, tối đa 1,5% HP mỗi đòn', '10% of damage is reflected, at most 1.5% HP per hit', 0.2),
  m('suong_mu', '🌫️', 'Sương Mù', 'Fog', 'Tầm nhìn 25 m, tắt minimap', 'You see 25 m, no minimap', 0.15),
  m('thoi_han', '⏳', 'Thời Hạn', 'Time Limit', 'Hạ Boss trong 5 phút mới có thưởng thêm', 'Beat the boss within 5 minutes for the bonus', 0.4),
];

export const TIME_LIMIT_SECONDS = 300;

const BY_ID = new Map<string, DungeonModifier>(DUNGEON_MODIFIERS.map((d) => [d.id, d]));

export function getModifier(id: string): DungeonModifier | undefined {
  return BY_ID.get(id);
}

/** Drops unknown ids and duplicates. */
export function modifierSet(ids: readonly string[]): Set<DungeonModifierId> {
  return new Set(ids.filter((id): id is DungeonModifierId => BY_ID.has(id)));
}

/** The three cards for one pick. The same floor always offers the same cards. */
export function rollModifierChoices(mapId: number, pick: number, chosen: readonly string[]): DungeonModifier[] {
  const rng = mulberry32(mapId * 7919 + pick * 104729);
  const pool = DUNGEON_MODIFIERS.filter((d) => !chosen.includes(d.id));
  const out: DungeonModifier[] = [];
  while (out.length < 3 && pool.length > 0) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

export function modifierPicks(mapId: number): number {
  return getFloorBand(mapId).modifierPicks;
}

/** Total loot bonus. The time limit only pays when it was met. */
export function lootBonus(ids: readonly string[], clearSeconds: number): number {
  let sum = 0;
  for (const id of modifierSet(ids)) {
    if (id === 'thoi_han' && clearSeconds > TIME_LIMIT_SECONDS) continue;
    sum += BY_ID.get(id)!.loot;
  }
  return Math.round(sum * 100) / 100;
}
