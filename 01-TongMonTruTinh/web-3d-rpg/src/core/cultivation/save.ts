import { MAX_ATTR } from './attributes';
import { ACHIEVEMENTS } from './achievements';
import { DAILY_CHEST_ID } from './daily';
import { BASIC_LESSONS, LESSONS } from './lessons';
import { ATTR_IDS, COUNTER_IDS, createCultivation, ELIXIR_IDS, type CultivationState } from './state';

const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0);
const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length < 60))] : []);

function counts(raw: unknown): CultivationState['counters'] {
  const out: CultivationState['counters'] = {};
  if (rec(raw)) for (const id of COUNTER_IDS) if (raw[id] !== undefined) out[id] = Math.floor(num(raw[id], 1e9));
  return out;
}

/** Rebuilds the state from an untrusted save. `veteran`: played before this system existed and knows the keys. */
export function sanitizeCultivation(raw: unknown, veteran: boolean): CultivationState {
  const out = createCultivation();
  if (!rec(raw)) {
    if (veteran) out.lessons = [...BASIC_LESSONS];
    return out;
  }
  const attrs = rec(raw.attrs) ? raw.attrs : {};
  for (const id of ATTR_IDS) out.attrs[id] = Math.floor(num(attrs[id], MAX_ATTR));
  out.counters = counts(raw.counters);
  // A tier only counts when the ones before it were collected too.
  const claimed = strings(raw.claimed);
  for (const a of ACHIEVEMENTS) for (let t = 0; t < a.tiers.length && claimed.includes(`${a.id}:${t}`); t++) out.claimed.push(`${a.id}:${t}`);
  if (rec(raw.daily) && typeof raw.daily.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.daily.day)) {
    out.daily = { day: raw.daily.day, counts: counts(raw.daily.counts), claimed: strings(raw.daily.claimed).filter((id) => id === DAILY_CHEST_ID || /^[a-z]+$/.test(id)).slice(0, 20) };
  }
  const elixirs = rec(raw.elixirs) ? raw.elixirs : {};
  const buffs = rec(raw.buffs) ? raw.buffs : {};
  for (const id of ELIXIR_IDS) {
    const n = Math.floor(num(elixirs[id], 999));
    if (n > 0) out.elixirs[id] = n;
    const left = num(buffs[id], 3600);
    if (left > 0 && id !== 'tay_tuy') out.buffs[id] = left;
  }
  out.alchemyXp = Math.floor(num(raw.alchemyXp, 1e6));
  const lessons = strings(raw.lessons);
  out.lessons = LESSONS.map((l) => l.id).filter((id) => lessons.includes(id));
  out.lessonsOff = raw.lessonsOff === true;
  if (typeof raw.title === 'string' && ACHIEVEMENTS.some((a) => a.id === raw.title)) out.title = raw.title;
  return out;
}

/** Attribute points can never exceed what the level paid for. */
export function trimAttrs(c: CultivationState, allowed: number): void {
  let over = ATTR_IDS.reduce((s, id) => s + c.attrs[id], 0) - allowed;
  for (const id of ATTR_IDS) {
    const cut = Math.min(c.attrs[id], Math.max(0, over));
    c.attrs[id] -= cut;
    over -= cut;
  }
}
