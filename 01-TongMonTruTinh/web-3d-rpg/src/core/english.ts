import { UI_ENGLISH } from '../data/english/ui';
import { WORLD_ENGLISH } from '../data/english/world';
import { heroEnglish } from '../data/english/heroes';
import { FAR_ZONES } from '../data/zones/far';
import { VILLAGE_NAMES } from '../data/zones/villages';
import { getLanguage } from './i18n';
import { relabelKeys } from './keybinds';

/** Letters only Vietnamese has here: a text without any is already English, a name or a number. */
export const VIETNAMESE = /[À-ÖØ-öø-ỹ]/;

interface Template {
  pattern: RegExp;
  english: string;
  literal: number;
}

const KEPT = 4000;
/** `{#}` in the dictionary; `{}` itself passes too, for texts whose values are not filled in yet. */
const NUMBER = '([\\d.,]+|\\{\\})';
const SIGN_FIRST = /^[^\p{L}\p{N}([«“{]+\s/u;
const ALL_KEYS = '[A] [B] [C] [D] [E] [F] [G] [H] [K] [M] [N] [P] [Q] [R] [T] [U] [V] [X] [Z] [Shift] [Space] [Tab]';

let exact = new Map<string, string>();
let templates: Template[] = [];
let builtFor = '';
const known = new Map<string, string>();

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function addPair(vi: string, en: string): void {
  if (!/\{#?\}/.test(vi)) {
    exact.set(vi.toLowerCase(), en);
    return;
  }
  const parts = vi.split(/\{#?\}/);
  const values = [...vi.matchAll(/\{(#?)\}/g)].map(([, number]) => (number ? NUMBER : '(.+?)'));
  templates.push({
    pattern: new RegExp(`^${parts.map((p) => escapeRegExp(p)).map((p, i) => p + (values[i] ?? '')).join('')}$`, 'iu'),
    english: en,
    literal: parts.join('').length,
  });
}

/** Texts name the keys the player chose, so the dictionary has to follow them. */
function build(keys: string): void {
  builtFor = keys;
  exact = new Map();
  templates = [];
  known.clear();
  const lines = `${WORLD_ENGLISH}\n${UI_ENGLISH}`.split('\n').filter(Boolean);
  const places = [...FAR_ZONES.map((z) => z.name), ...Object.values(VILLAGE_NAMES).flat()].map((n): [string, string] => [n.vi, n.en]);
  const pairs = [...heroEnglish(), ...places, ...lines.map((l) => l.split('|') as [string, string])];
  for (const [vi, en] of pairs) {
    addPair(vi, en);
    if (relabelKeys(vi) !== vi) addPair(relabelKeys(vi), relabelKeys(en));
  }
  templates.sort((a, b) => b.literal - a.literal);
}

function withCaseOf(source: string, english: string): string {
  return source.length > 1 && source === source.toUpperCase() && source !== source.toLowerCase() ? english.toUpperCase() : english;
}

function whole(s: string, depth: number): string | null {
  const found = exact.get(s.toLowerCase());
  if (found !== undefined) return withCaseOf(s, found);
  if (!VIETNAMESE.test(s)) return null;
  for (const t of templates) {
    const m = t.pattern.exec(s);
    // A sign in front belongs to the text around, not to the value.
    if (!m || (t.english.startsWith('{') && SIGN_FIRST.test(s))) continue;
    let i = 1;
    return withCaseOf(m.slice(1).reduce((rest, part) => rest.replace(part, ''), s), t.english).replace(/\{#?\}/g, () => part(m[i++] ?? '', depth + 1));
  }
  return null;
}

/** Between texts that have nothing to do with each other. */
const BETWEEN = /(\s+·\s+|\s+—\s+|\s*→\s*|\s+\|\s+)/;
/** Where a text may be cut in pieces that still make sense, the clearest cuts first. */
const CUTS = [/([()[\]«»“”"]+)/, /(:\s+)/, /((?<=[.!?])\s+)/, /(\s+[&+/]\s+|·)/, /(,\s+)/];

/** A list whose neighbours may belong together, as in "Mùa Hè · Váy Mini · Thủy": the longest known run wins. */
function runs(bits: string[], depth: number): string {
  let out = '';
  for (let from = 0; from < bits.length; ) {
    let to = bits.length;
    let english: string | null = null;
    for (; to > from + 1 && english === null; to -= 2) if (from > 0 || to < bits.length) english = whole(bits.slice(from, to).join(''), depth);
    if (english === null) {
      english = part(bits[from], depth + 1);
      to = from + 1;
    } else to += 2;
    out += english + (bits[to] ?? '');
    from = to + 1;
  }
  return out;
}

function part(s: string, depth: number): string {
  const whole_ = whole(s, depth);
  if (whole_ !== null || depth > 6 || !VIETNAMESE.test(s)) return whole_ ?? s;
  const [, lead, core, tail] = /^([^\p{L}\p{N}([«“{]*)(.*?)([^\p{L}\p{N})\]»”}]*)$/su.exec(s) ?? ['', '', s, ''];
  if (lead && core) {
    const inner = whole(core + tail, depth);
    if (inner !== null) return lead + inner;
  }
  if (tail && core) {
    const inner = whole(core, depth);
    if (inner !== null) return lead + inner + tail;
  }
  const separate = s.split(BETWEEN);
  if (separate.length > 1) return runs(separate, depth);
  for (const cut of CUTS) {
    const bits = s.split(cut);
    if (bits.length < 2) continue;
    const done = bits.map((b, i) => (i % 2 ? b : part(b, depth + 1)));
    if (done.some((b, i) => b !== bits[i])) return done.join('');
  }
  return s;
}

/** The English of a text the game wrote in Vietnamese; names and unknown texts come back as they are. */
export function toEnglish(text: string): string {
  const before = known.get(text);
  if (before !== undefined) return before;
  const keys = relabelKeys(ALL_KEYS);
  if (keys !== builtFor) build(keys);
  const [, lead, core, tail] = /^(\s*)(.*?)(\s*)$/s.exec(text)!;
  const english = core ? lead + part(core.replace(/\s+/g, ' '), 0) + tail : text;
  if (known.size >= KEPT) known.clear();
  known.set(text, english);
  return english;
}

/** For texts painted on a canvas; the page itself is translated by the English layer. */
export function loc(text: string): string {
  return getLanguage() === 'en' ? toEnglish(text) : text;
}
