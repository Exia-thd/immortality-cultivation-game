import { clampMapId } from './dungeonGenerator';

/** Dungeon gear: three slots shared by the whole party, five tiers. All rules are pure. */
export type GearSlot = 'phap_bao' | 'ho_phu' | 'ngoc_boi';
export type GearTier = 1 | 2 | 3 | 4 | 5;
export type SubStat = 'crit' | 'elem' | 'hp' | 'def' | 'steal';
export type CoreKind = 'hoa' | 'loi' | 'bang' | 'moc';

export interface DemonCore {
  id: string;
  name: string;
  kind: CoreKind;
}

export interface GearItem {
  id: string;
  slot: GearSlot;
  tier: GearTier;
  /** 0–5, raised by the smith. */
  level: number;
  subs: Array<{ stat: SubStat; value: number }>;
  /** Only jade pendants hold a demon core. */
  core?: DemonCore;
}

export interface EquipmentState {
  equipped: Partial<Record<GearSlot, GearItem>>;
  bag: GearItem[];
  cores: DemonCore[];
  /** Salvage material used for upgrades. */
  shards: number;
  nextId: number;
}

export interface GearBonuses {
  atkPct: number;
  hpPct: number;
  defPct: number;
  crit: number;
  elemPct: number;
  steal: number;
  /** Extra damage on critical hits (tier-5 weapon). */
  critDmg: number;
  /** Survive one lethal hit per minute (tier-5 talisman). */
  lastStand: boolean;
}

export const GEAR_SLOTS: readonly GearSlot[] = ['phap_bao', 'ho_phu', 'ngoc_boi'];
export const MAX_GEAR_LEVEL = 5;
export const BAG_LIMIT = 40;
export const CORE_LIMIT = 12;
export const MAX_ATK_BONUS = 0.6;

export const TIER_MIN_FLOOR: Readonly<Record<GearTier, number>> = { 1: 1, 2: 30, 3: 300, 4: 1500, 5: 5000 };
export const TIER_SUBS: Readonly<Record<GearTier, number>> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 3 };

export const TIER_INFO: Readonly<Record<GearTier, { vi: string; en: string; color: string }>> = {
  1: { vi: 'Phàm Phẩm', en: 'Mortal', color: '#cbd5e1' },
  2: { vi: 'Linh Phẩm', en: 'Spirit', color: '#60a5fa' },
  3: { vi: 'Bảo Phẩm', en: 'Treasure', color: '#c084fc' },
  4: { vi: 'Tiên Phẩm', en: 'Immortal', color: '#fbbf24' },
  5: { vi: 'Hồng Mông', en: 'Primordial', color: '#f87171' },
};

export const SLOT_INFO: Readonly<Record<GearSlot, { vi: string; en: string; icon: string }>> = {
  phap_bao: { vi: 'Pháp Bảo', en: 'Artifact', icon: '🗡️' },
  ho_phu: { vi: 'Hộ Phù', en: 'Talisman', icon: '🛡️' },
  ngoc_boi: { vi: 'Ngọc Bội', en: 'Jade Pendant', icon: '💠' },
};

export const SUB_INFO: Readonly<Record<SubStat, { vi: string; en: string; min: number; max: number }>> = {
  crit: { vi: 'Bạo kích', en: 'Crit chance', min: 0.02, max: 0.05 },
  elem: { vi: 'Sát thương nguyên tố', en: 'Elemental damage', min: 0.03, max: 0.08 },
  hp: { vi: 'Sinh lực', en: 'Max HP', min: 0.03, max: 0.08 },
  def: { vi: 'Phòng thủ', en: 'Defense', min: 0.04, max: 0.1 },
  steal: { vi: 'Hút máu', en: 'Lifesteal', min: 0.005, max: 0.015 },
};

export const CORE_INFO: Readonly<Record<CoreKind, { vi: string; en: string; icon: string; effect: { vi: string; en: string } }>> = {
  hoa: { vi: 'Hỏa', en: 'Fire', icon: '🔥', effect: { vi: 'Nổ lửa 8 m, ×3 sát thương', en: '8 m fire burst, ×3 damage' } },
  loi: { vi: 'Lôi', en: 'Thunder', icon: '⚡', effect: { vi: 'Giáng sét 4 kẻ địch gần nhất, ×2,2', en: 'Lightning on the 4 nearest foes, ×2.2' } },
  bang: { vi: 'Băng', en: 'Ice', icon: '❄️', effect: { vi: 'Đóng băng 9 m trong 3 giây', en: 'Freeze within 9 m for 3 s' } },
  moc: { vi: 'Mộc', en: 'Wood', icon: '🌿', effect: { vi: 'Hồi 30% HP và 40 MP', en: 'Restore 30% HP and 40 MP' } },
};
export const CORE_COOLDOWN = 45;

const MAIN: Readonly<Record<GearTier, number>> = { 1: 0.08, 2: 0.16, 3: 0.27, 4: 0.38, 5: 0.5 };
const levelMult = (level: number): number => 1 + level * 0.04;

export function createEquipment(): EquipmentState {
  return { equipped: {}, bag: [], cores: [], shards: 0, nextId: 1 };
}

/** Main stats of one item, upgrade level included. */
export function gearMainStats(item: GearItem): Partial<GearBonuses> {
  const k = MAIN[item.tier] * levelMult(item.level);
  if (item.slot === 'phap_bao') return { atkPct: k };
  if (item.slot === 'ho_phu') return { hpPct: k * 0.7, defPct: k };
  return { crit: k * 0.24, elemPct: k * 0.4 };
}

export function computeGearBonuses(eq: EquipmentState): GearBonuses {
  const b: GearBonuses = { atkPct: 0, hpPct: 0, defPct: 0, crit: 0, elemPct: 0, steal: 0, critDmg: 0, lastStand: false };
  for (const slot of GEAR_SLOTS) {
    const item = eq.equipped[slot];
    if (!item) continue;
    const main = gearMainStats(item);
    b.atkPct += main.atkPct ?? 0;
    b.hpPct += main.hpPct ?? 0;
    b.defPct += main.defPct ?? 0;
    b.crit += main.crit ?? 0;
    b.elemPct += main.elemPct ?? 0;
    for (const s of item.subs) {
      if (s.stat === 'crit') b.crit += s.value;
      else if (s.stat === 'elem') b.elemPct += s.value;
      else if (s.stat === 'hp') b.hpPct += s.value;
      else if (s.stat === 'def') b.defPct += s.value;
      else b.steal += s.value;
    }
    if (item.tier === 5) {
      if (slot === 'phap_bao') b.critDmg += 0.2;
      else if (slot === 'ho_phu') b.lastStand = true;
      else b.steal += 0.03;
    }
  }
  b.atkPct = Math.min(MAX_ATK_BONUS, b.atkPct);
  return b;
}

export function maxTierForFloor(floor: number): GearTier {
  const f = clampMapId(floor);
  return ([5, 4, 3, 2, 1] as const).find((t) => f >= TIER_MIN_FLOOR[t])!;
}

/** Best tier 30% of the time (more with a loot bonus), one lower 45%, otherwise two lower. */
export function rollTier(floor: number, bonus: number, rng: () => number): GearTier {
  const top = maxTierForFloor(floor);
  const r = rng();
  const best = Math.min(0.85, 0.3 * (1 + bonus));
  const drop = r < best ? 0 : r < best + (1 - best) * 0.65 ? 1 : 2;
  return Math.max(1, top - drop) as GearTier;
}

export function rollGear(eq: EquipmentState, floor: number, bonus: number, rng: () => number): GearItem {
  const slot = GEAR_SLOTS[Math.floor(rng() * GEAR_SLOTS.length)];
  const tier = rollTier(floor, bonus, rng);
  const pool = Object.keys(SUB_INFO) as SubStat[];
  const subs: GearItem['subs'] = [];
  for (let i = 0; i < TIER_SUBS[tier]; i++) {
    const stat = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const { min, max } = SUB_INFO[stat];
    subs.push({ stat, value: Math.round((min + (max - min) * rng()) * 1000) / 1000 });
  }
  return { id: `g${eq.nextId++}`, slot, tier, level: 0, subs };
}

const shardsOf = (item: GearItem): number => item.tier * 2 + item.level * item.tier;

/** Adds loot. When the bag is full the weakest bag item is broken down instead of losing the drop. */
export function addGear(eq: EquipmentState, item: GearItem): { salvaged: GearItem | null } {
  eq.bag.push(item);
  if (eq.bag.length <= BAG_LIMIT) return { salvaged: null };
  const weakest = eq.bag.reduce((a, b) => (b.tier * 10 + b.level < a.tier * 10 + a.level ? b : a));
  salvageGear(eq, weakest.id);
  return { salvaged: weakest };
}

export function equipGear(eq: EquipmentState, id: string): boolean {
  const i = eq.bag.findIndex((g) => g.id === id);
  if (i < 0) return false;
  const [item] = eq.bag.splice(i, 1);
  const old = eq.equipped[item.slot];
  if (old) eq.bag.push(old);
  eq.equipped[item.slot] = item;
  return true;
}

/** Breaks a bag item into shards; a socketed core goes back to the pouch. */
export function salvageGear(eq: EquipmentState, id: string): number {
  const i = eq.bag.findIndex((g) => g.id === id);
  if (i < 0) return 0;
  const [item] = eq.bag.splice(i, 1);
  if (item.core) addCore(eq, item.core);
  const n = shardsOf(item);
  eq.shards += n;
  return n;
}

export function findGear(eq: EquipmentState, id: string): GearItem | undefined {
  return eq.bag.find((g) => g.id === id) ?? GEAR_SLOTS.map((s) => eq.equipped[s]).find((g) => g?.id === id);
}

export function upgradeCost(item: GearItem): { stones: number; shards: number } {
  return { stones: 60 * item.tier * item.tier * (item.level + 1), shards: item.tier * (item.level + 1) };
}

export function upgradeGear(eq: EquipmentState, id: string, stones: number): { ok: boolean; stonesSpent: number; reason?: 'max' | 'poor' } {
  const item = findGear(eq, id);
  if (!item || item.level >= MAX_GEAR_LEVEL) return { ok: false, stonesSpent: 0, reason: 'max' };
  const cost = upgradeCost(item);
  if (stones < cost.stones || eq.shards < cost.shards) return { ok: false, stonesSpent: 0, reason: 'poor' };
  eq.shards -= cost.shards;
  item.level += 1;
  return { ok: true, stonesSpent: cost.stones };
}

export function addCore(eq: EquipmentState, core: DemonCore): boolean {
  if (eq.cores.length >= CORE_LIMIT) return false;
  eq.cores.push(core);
  return true;
}

export function socketCore(eq: EquipmentState, coreId: string): boolean {
  const jade = eq.equipped.ngoc_boi;
  const i = eq.cores.findIndex((c) => c.id === coreId);
  if (!jade || i < 0) return false;
  const [core] = eq.cores.splice(i, 1);
  if (jade.core) eq.cores.push(jade.core);
  jade.core = core;
  return true;
}

/** Fire, thunder, ice or wood, after the realm the boss comes from. */
export function coreKindForBiome(biomeId: string, treeStyle?: string): CoreKind {
  const key = `${biomeId} ${treeStyle ?? ''}`;
  if (/hoa-nguc|huyet|volcano/.test(key)) return 'hoa';
  if (/loi|thunder/.test(key)) return 'loi';
  if (/bang|tuyet|snow/.test(key)) return 'bang';
  return 'moc';
}

// --- Saves --------------------------------------------------------------------------------------

const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const int = (v: unknown, min: number, max: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : d;

function cleanCore(v: unknown, id: string): DemonCore | null {
  if (!rec(v) || typeof v.kind !== 'string' || !Object.hasOwn(CORE_INFO, v.kind)) return null;
  return { id, kind: v.kind as CoreKind, name: typeof v.name === 'string' ? v.name.slice(0, 60) : 'Yêu Đan' };
}

function cleanGear(v: unknown, nextId: () => string): GearItem | null {
  if (!rec(v) || !GEAR_SLOTS.includes(v.slot as GearSlot)) return null;
  const tier = int(v.tier, 1, 5, 1) as GearTier;
  const subs: GearItem['subs'] = [];
  for (const s of Array.isArray(v.subs) ? v.subs : []) {
    if (!rec(s) || typeof s.stat !== 'string' || !Object.hasOwn(SUB_INFO, s.stat)) continue;
    const stat = s.stat as SubStat;
    if (subs.length >= TIER_SUBS[tier] || subs.some((x) => x.stat === stat) || typeof s.value !== 'number' || !Number.isFinite(s.value)) continue;
    subs.push({ stat, value: Math.min(SUB_INFO[stat].max, Math.max(SUB_INFO[stat].min, s.value)) });
  }
  const item: GearItem = { id: nextId(), slot: v.slot as GearSlot, tier, level: int(v.level, 0, MAX_GEAR_LEVEL, 0), subs };
  const core = item.slot === 'ngoc_boi' ? cleanCore(v.core, nextId()) : null;
  if (core) item.core = core;
  return item;
}

/** Rebuilds equipment from untrusted save data: ranges are clamped, ids reissued, unknown fields dropped. */
export function sanitizeEquipment(raw: unknown): EquipmentState {
  const eq = createEquipment();
  if (!rec(raw)) return eq;
  const nextId = () => `g${eq.nextId++}`;
  const equipped = rec(raw.equipped) ? raw.equipped : {};
  for (const slot of GEAR_SLOTS) {
    const g = cleanGear(equipped[slot], nextId);
    if (g && g.slot === slot) eq.equipped[slot] = g;
  }
  for (const g of (Array.isArray(raw.bag) ? raw.bag : []).slice(0, BAG_LIMIT)) {
    const item = cleanGear(g, nextId);
    if (item) eq.bag.push(item);
  }
  for (const c of (Array.isArray(raw.cores) ? raw.cores : []).slice(0, CORE_LIMIT)) {
    const core = cleanCore(c, nextId());
    if (core) eq.cores.push(core);
  }
  eq.shards = int(raw.shards, 0, 1_000_000, 0);
  return eq;
}
