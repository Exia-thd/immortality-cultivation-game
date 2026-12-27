// @ts-expect-error the game itself has no Node types
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { toEnglish, VIETNAMESE } from '../src/core/english';
import { HERO_CLASSES } from '../src/data/heroes';

/** Files whose texts come with their English beside them. */
const BILINGUAL = /src[\\/](dev|data[\\/](english|quests|dialogues))[\\/]/;
const PAIR_CALL = /^(tr|t|L|text|put|theme|also|talk|look|duel|guard|trail|walk|hunt|boss|choose|dungeon|realm|practise|l|line)$/;
/** Names of people stay Vietnamese. */
const NAMES = Object.values(HERO_CLASSES).map((h) => h.heroName).sort((a, b) => b.length - a.length);

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e: { name: string; isDirectory(): boolean }) => {
    const path = `${dir}/${e.name}`;
    return e.isDirectory() ? sources(path) : path.endsWith('.ts') && !BILINGUAL.test(path) ? [path] : [];
  });
}

/** True for a text written next to its own English, such as tr(vi, en) or { vi, en }. */
function hasEnglish(node: ts.Node): boolean {
  let child = node;
  for (let p = node.parent; p && !ts.isBlock(p) && !ts.isTemplateSpan(p); child = p, p = p.parent) {
    if (ts.isCallExpression(p) && PAIR_CALL.test(p.expression.getText())) return true;
    if (ts.isPropertyAssignment(p)) {
      const name = p.name.getText();
      if (/^(vi|\w*Vi)$/.test(name) || (ts.isObjectLiteralExpression(p.parent) && p.parent.properties.some((q) => q.name?.getText() === `${name}En`))) return true;
    }
    if (ts.isConditionalExpression(p) && /getLanguage|isEn|\ben\b/.test(p.condition.getText())) return true;
    const list = ts.isArrayLiteralExpression(p) ? p.elements : ts.isCallExpression(p) ? p.arguments : null;
    if (list) {
      const next = list[list.indexOf(child as ts.Expression) + 1];
      if (next && ts.isStringLiteralLike(next) && !VIETNAMESE.test(next.text) && /[a-z]{3}/i.test(next.text)) return true;
    }
  }
  return false;
}

/** The pieces of text a page would show from the Vietnamese strings of one file; `{}` marks a value. */
function shownTexts(path: string): string[] {
  const found: string[] = [];
  const add = (html: string): void => {
    // Hints shown under the mouse.
    for (const [, hint] of html.matchAll(/(?:title|placeholder|aria-label)="([^"]*)"/g)) if (VIETNAMESE.test(hint)) found.push(hint.replace(/&amp;/g, '&'));
    for (const bit of html.split(/<[^>]*>|\n/)) {
      const s = bit.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      // Far zones list their villages as "vi|en" lines.
      if (VIETNAMESE.test(s) && !/^[^|]+\|[A-Z][^|]+$/.test(s)) found.push(s);
    }
  };
  const walk = (n: ts.Node): void => {
    if (ts.isStringLiteralLike(n)) {
      if (VIETNAMESE.test(n.text) && !hasEnglish(n)) add(n.text);
      return;
    }
    if (ts.isTemplateExpression(n) && !hasEnglish(n)) {
      add(n.head.text + n.templateSpans.map((x) => `{}${x.literal.text}`).join(''));
    }
    ts.forEachChild(n, walk);
  };
  walk(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true));
  return found;
}

describe('English texts', () => {
  it('leaves no Vietnamese but the names of people', { timeout: 60_000 }, () => {
    const missing = sources('src').flatMap((f) =>
      shownTexts(f)
        .map((s) => [s, toEnglish(s)])
        .filter(([, en]) => VIETNAMESE.test(NAMES.reduce((rest, name) => rest.split(name).join(''), en)))
        .map(([vi, en]) => `${f}: ${vi} => ${en}`),
    );
    expect(missing).toEqual(['src/ui/hudManager.ts: 🇻🇳 Tiếng Việt => 🇻🇳 Tiếng Việt']);
  });

  it('keeps values, capitals and signs', () => {
    expect(toEnglish('🎁 Mở Rương Tiên Đảo: +120 Linh Thạch, +2 Đan Dược!')).toBe('🎁 Sky Island Chest opened: +120 spirit stones, +2 pills!');
    expect(toEnglish('THANH VÂN SƠN MÔN')).toBe('AZURE CLOUD SANCTUARY');
    expect(toEnglish('Khô Lâu Yêu Binh (Đông Bắc)')).toBe('Skeleton Soldier (Northeast)');
  });

  it('knows the villages and far regions', () => {
    expect(toEnglish('🧭 Thôn Vọng Vân')).toBe('🧭 Cloudwatch Village');
    expect(toEnglish('T6 · Bích Hải Quần Đảo')).toBe('T6 · Azure Sea Isles');
  });

  it('finds names that stand in a longer list', () => {
    expect(toEnglish('Trung Quốc · Hán Phục · Thổ')).toBe('China · Hanfu · Earth');
    const { skills } = HERO_CLASSES.KiemTu;
    expect(toEnglish(`${skills[1].name}: ${skills[1].description}`)).toMatch(/^Golden Bell Guard: A shield/);
  });

  it('does not touch its own English again', () => {
    for (const s of ['Hạ Tinh Hà · Golden-Haired Star Maiden', 'Loaded a.vrm for Bạch Linh Miêu!', 'Talk to Bà Năm']) expect(toEnglish(s)).toBe(s);
  });
});
