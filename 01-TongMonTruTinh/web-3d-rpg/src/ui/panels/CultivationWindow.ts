import { computePlayerAttack, computePlayerDefense } from '../../core/combatMath';
import { achievementPrize, ACHIEVEMENTS, achievementValue, canClaimAchievement, currentTier, hasTitle, wornTitle, type Gauges, type Prize } from '../../core/cultivation/achievements';
import { alchemyRank, batchesToNextRank, canBrew, doubleChance, elixirSeconds, ITEM_SOURCE, MAX_ALCHEMY_RANK, RECIPES, spiritPillXp, type RecipeId } from '../../core/cultivation/alchemy';
import { ATTR_INFO, MAX_ATTR } from '../../core/cultivation/attributes';
import { DAILY_CHEST, DAILY_CHEST_ID, DAILY_PRIZE, dailyProgress, isDailyDone, type DailyTask } from '../../core/cultivation/daily';
import { ATTR_IDS, ELIXIR_IDS, type AttrId, type CultivationState, type ElixirId } from '../../core/cultivation/state';
import type { GearBonuses } from '../../core/equipment';
import { getRealmLabel, L, tr } from '../../core/i18n';
import type { InventoryState, ItemId, L10n } from '../../core/quest/questTypes';
import { relabelKey } from '../../core/keybinds';
import type { PlayerState } from '../../core/types';
import { HANDBOOK } from '../../data/handbook';
import { HERO_CLASSES } from '../../data/heroes/index';
import { ITEMS } from '../../data/quests/items';
import { REALMS } from '../../data/realms';
import type { Advice } from '../../systems/progression/advice';
import type { HudManager } from '../hudManager';
import { button, el } from './dom';

export type CultivationTab = 'todo' | 'hero' | 'alchemy' | 'deeds' | 'help';

export interface CultivationWindowInput {
  tab: CultivationTab;
  player: PlayerState;
  state: CultivationState;
  inventory: InventoryState;
  gauges: Gauges;
  tasks: readonly DailyTask[];
  pointsLeft: number;
  advice: readonly Advice[];
  onTab(tab: CultivationTab): void;
  onRaise(id: AttrId, amount: number): void;
  onBrew(id: RecipeId): void;
  onDrink(id: ElixirId): void;
  onClaimDaily(id: string): void;
  onClaimAchievement(id: string): void;
  onTitle(id: string | null): void;
  onLessons(off: boolean): void;
  onReplayLessons(): void;
  onClose(): void;
}

const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

const STAT_NAMES: Readonly<Partial<Record<keyof GearBonuses, L10n>>> = {
  atkPct: { vi: 'công', en: 'attack' },
  hpPct: { vi: 'sinh lực', en: 'health' },
  defPct: { vi: 'thủ', en: 'defense' },
  crit: { vi: 'tỉ lệ bạo kích', en: 'crit chance' },
  critDmg: { vi: 'sát thương bạo kích', en: 'crit damage' },
  elemPct: { vi: 'nguyên tố', en: 'elemental' },
  steal: { vi: 'hút máu', en: 'lifesteal' },
};

function bonusText(b: Partial<GearBonuses>, times = 1): string {
  return (Object.keys(STAT_NAMES) as Array<keyof GearBonuses>)
    .flatMap((k) => (typeof b[k] === 'number' ? [`+${pct((b[k] as number) * times)} ${L(STAT_NAMES[k]!)}`] : []))
    .join(', ');
}

function prizeText(p: Prize, player: PlayerState): string {
  return [
    p.xpShare ? `${Math.round(player.xpToNext * p.xpShare)} XP` : '',
    p.stones ? `💎 ${p.stones}` : '',
    p.pills ? `🧪 ${p.pills}` : '',
    p.skillPoints ? tr(`✨ ${p.skillPoints} điểm tu luyện`, `✨ ${p.skillPoints} skill points`) : '',
    ...(p.items ?? []).map((i) => `${ITEMS[i.itemId].icon} ${i.count}`),
  ].filter(Boolean).join(' · ');
}

function bar(value: number, max: number): HTMLElement {
  const track = el('div', 'book-bar');
  const fill = el('div');
  fill.style.width = `${Math.min(100, (value / Math.max(1, max)) * 100)}%`;
  track.append(fill);
  return track;
}

function row(icon: string, title: string, sub: string, ...side: HTMLElement[]): HTMLElement {
  const r = el('div', 'book-row');
  const words = el('div', 'book-words');
  words.append(el('strong', '', title));
  if (sub) words.append(el('span', '', sub));
  const acts = el('div', 'book-acts');
  acts.append(...side);
  r.append(el('div', 'book-icon', icon), words, acts);
  return r;
}

function todoTab(i: CultivationWindowInput): HTMLElement[] {
  const out: HTMLElement[] = [el('p', 'book-lead', tr('Việc đáng làm nhất lúc này, xếp từ trên xuống.', 'What is most worth doing now, from the top.'))];
  i.advice.forEach((a, n) => {
    const r = row(a.icon, a.title, a.why, ...(a.button && a.run ? [button(a.button, a.run, n === 0 ? 'btn-primary' : 'diff-pill')] : []));
    if (n === 0) r.classList.add('book-first');
    out.push(r);
  });
  return out;
}

function heroTab(i: CultivationWindowInput): HTMLElement[] {
  const { player, state } = i;
  const hero = HERO_CLASSES[player.classId];
  const gear = player.gear;
  const title = wornTitle(state);
  const crit = Math.min(1, hero.critChance + (gear?.crit ?? 0));
  const critMult = 1.65 * (1 + (gear?.critDmg ?? 0));
  const atk = computePlayerAttack(player);
  const def = computePlayerDefense(player);
  const elem = 1 + (gear?.elemPct ?? 0);
  const power = Math.round(atk * elem * (1 + crit * (critMult - 1)) * 4 + player.maxHp * 0.6 + def * 5);

  const head = el('div', 'book-hero');
  const who = el('div');
  who.append(
    el('strong', '', `${hero.heroName}${title ? ` · ${L(title.name)}` : ''}`),
    el('span', '', `${getRealmLabel(player.realmIndex, REALMS[player.realmIndex].name)} · ${tr('Cấp', 'Level')} ${player.level} · ${player.xp} / ${player.xpToNext} XP`),
    bar(player.xp, player.xpToNext)
  );
  const force = el('div', 'book-power');
  force.append(el('span', '', tr('Chiến lực', 'Power')), el('strong', '', power.toLocaleString('vi-VN')));
  head.append(who, force);

  const stats = el('div', 'book-stats');
  for (const [name, value] of [
    [tr('Sinh lực', 'Health'), String(player.maxHp)],
    [tr('Linh lực', 'Spirit'), String(player.maxMp)],
    [tr('Công', 'Attack'), String(atk)],
    [tr('Thủ', 'Defense'), String(def)],
    [tr('Tỉ lệ bạo kích', 'Crit chance'), pct(crit)],
    [tr('Bạo kích gây', 'Crit deals'), `×${critMult.toFixed(2)}`],
    [tr('Nguyên tố', 'Elemental'), `+${pct(elem - 1)}`],
    [tr('Hút máu', 'Lifesteal'), pct(gear?.steal ?? 0)],
  ]) {
    const s = el('div');
    s.append(el('span', '', name), el('strong', '', value));
    stats.append(s);
  }

  const out: HTMLElement[] = [head, stats];
  const points = el('h3', i.pointsLeft > 0 ? 'book-ready' : '', tr(`Thuộc tính · còn ${i.pointsLeft} điểm`, `Attributes · ${i.pointsLeft} points left`));
  out.push(points, el('p', 'book-lead', tr('Mỗi cấp cho 3 điểm, cả đội cùng hưởng. Cộng nhầm thì luyện Tẩy Tủy Đan để làm lại.', 'Three per level, shared by the whole party. A Marrow-Cleansing Elixir gives them all back.')));
  for (const id of ATTR_IDS) {
    const a = ATTR_INFO[id];
    const have = state.attrs[id];
    const closed = i.pointsLeft === 0 || have >= MAX_ATTR;
    out.push(
      row(a.icon, `${L(a.name)}  ${have}`, `${L(a.advice)} ${tr('Mỗi điểm', 'Each point')}: ${bonusText(a.per)}.${have > 0 ? ` ${tr('Đang có', 'Now')}: ${bonusText(a.per, have)}.` : ''}`,
        button('+1', () => i.onRaise(id, 1), 'diff-pill', closed), button('+5', () => i.onRaise(id, 5), 'diff-pill', closed))
    );
  }

  out.push(el('h3', '', tr('Con đường cảnh giới', 'The realms')));
  const path = el('div', 'book-realms');
  for (const r of REALMS) {
    const box = el('div', r.index === player.realmIndex ? 'now' : r.index < player.realmIndex ? 'past' : '');
    box.append(el('strong', '', getRealmLabel(r.index, r.name)), el('span', '', `${tr('Cấp', 'Lv')} ${r.minLevel} · 💎 ${r.stoneCost}`), el('span', '', tr(`Sức mạnh ×${r.powerMultiplier}`, `Power ×${r.powerMultiplier}`)));
    path.append(box);
  }
  out.push(path);
  return out;
}

function alchemyTab(i: CultivationWindowInput): HTMLElement[] {
  const { state, inventory } = i;
  const rank = alchemyRank(state.alchemyXp);
  const left = batchesToNextRank(state.alchemyXp);
  const out: HTMLElement[] = [
    el('p', 'book-lead', `${tr(`Đan thuật bậc ${rank}/${MAX_ALCHEMY_RANK}`, `Alchemy rank ${rank}/${MAX_ALCHEMY_RANK}`)} · ${tr(`${Math.round(doubleChance(rank) * 100)}% ra gấp đôi`, `${Math.round(doubleChance(rank) * 100)}% double yield`)}${left === null ? '' : ` · ${tr(`còn ${left} mẻ nữa lên bậc`, `${left} batches to the next rank`)}`}`),
  ];
  const working = ELIXIR_IDS.filter((id) => state.buffs[id]);
  const pouch = ELIXIR_IDS.filter((id) => (state.elixirs[id] ?? 0) > 0);
  if (working.length || pouch.length) {
    out.push(el('h3', '', tr('Túi đan', 'Elixir pouch')));
    for (const id of new Set([...pouch, ...working])) {
      const r = RECIPES.find((x) => x.id === id)!;
      const secs = Math.ceil(state.buffs[id] ?? 0);
      const n = state.elixirs[id] ?? 0;
      out.push(row(r.icon, `${L(r.name)} ×${n}`, `${L(r.effect)}${secs ? ` · ${tr('đang có tác dụng, còn', 'working for')} ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : ''}`, button(tr('Uống', 'Drink'), () => i.onDrink(id), 'diff-pill', n === 0)));
    }
  }
  out.push(el('h3', '', tr('Đan phương', 'Recipes')));
  for (const r of RECIPES) {
    const closed = rank < r.minRank;
    const extra = r.id === 'tu_linh' ? ` (+${spiritPillXp(i.player.level)} XP)` : r.elixir && r.elixir !== 'tay_tuy' ? tr(` trong ${Math.round(elixirSeconds(rank) / 60 * 10) / 10} phút`, ` for ${Math.round(elixirSeconds(rank) / 60 * 10) / 10} min`) : '';
    const line = row(r.icon, L(r.name), `${L(r.effect)}${extra}`, button(closed ? tr(`🔒 Bậc ${r.minRank}`, `🔒 Rank ${r.minRank}`) : tr('Luyện', 'Brew'), () => i.onBrew(r.id), 'diff-pill', !canBrew(r, inventory, state.alchemyXp)));
    const cost = el('div', 'book-cost');
    for (const c of r.cost) {
      const have = inventory.items[c.itemId] ?? 0;
      cost.append(el('span', have >= c.count ? 'enough' : 'short', `${ITEMS[c.itemId].icon} ${L(ITEMS[c.itemId].name)} ${have}/${c.count}`));
    }
    line.querySelector('.book-words')!.append(cost);
    out.push(line);
  }
  out.push(el('h3', '', tr('Nguyên liệu và nơi tìm', 'Materials and where to find them')));
  for (const id of Object.keys(ITEMS) as ItemId[]) out.push(row(ITEMS[id].icon, `${L(ITEMS[id].name)} ×${inventory.items[id] ?? 0}`, L(ITEM_SOURCE[id])));
  return out;
}

function deedsTab(i: CultivationWindowInput): HTMLElement[] {
  const { state, tasks, player } = i;
  const collect = tr('Nhận', 'Collect');
  const out: HTMLElement[] = [el('h3', '', tr('Nhật khóa hôm nay', 'Today’s work'))];
  const side = (id: string, done: boolean): HTMLElement =>
    state.daily.claimed.includes(id) ? el('span', 'book-done', tr('✔ Đã nhận', '✔ Collected')) : button(collect, () => i.onClaimDaily(id), done ? 'btn-primary' : 'diff-pill', !done);
  for (const t of tasks) {
    const r = row(t.icon, `${L(t.name)}  ${dailyProgress(state, t)}/${t.target}`, prizeText(DAILY_PRIZE, player), side(t.id, isDailyDone(state, t)));
    r.querySelector('.book-words')!.append(bar(dailyProgress(state, t), t.target));
    out.push(r);
  }
  const all = tasks.filter((t) => isDailyDone(state, t)).length;
  out.push(row('🎁', `${tr('Xong cả ngày', 'All done')}  ${all}/${tasks.length}`, prizeText(DAILY_CHEST, player), side(DAILY_CHEST_ID, all === tasks.length)));

  out.push(el('h3', '', tr('Thành tựu và danh hiệu', 'Achievements and titles')), el('p', 'book-lead', tr('Xong mốc cuối được danh hiệu. Đeo danh hiệu nào thì hưởng chỉ số của danh hiệu đó.', 'The last step gives a title; you get the bonus of the one you wear.')));
  const ready = (id: string): number => (canClaimAchievement(ACHIEVEMENTS.find((a) => a.id === id)!, state, i.gauges) ? 0 : 1);
  for (const a of [...ACHIEVEMENTS].sort((x, y) => ready(x.id) - ready(y.id))) {
    const tier = currentTier(a, state);
    const last = tier >= a.tiers.length;
    const value = achievementValue(a, state, i.gauges);
    const goal = a.tiers[Math.min(tier, a.tiers.length - 1)];
    const worn = state.title === a.id;
    const act = last && hasTitle(a, state)
      ? button(worn ? tr('Đang đeo', 'Worn') : tr('Đeo', 'Wear'), () => i.onTitle(worn ? null : a.id), worn ? 'diff-pill active' : 'diff-pill')
      : button(collect, () => i.onClaimAchievement(a.id), ready(a.id) === 0 ? 'btn-primary' : 'diff-pill', ready(a.id) !== 0);
    const r = row(a.icon, `${L(a.name)}  ${'★'.repeat(tier)}${'☆'.repeat(a.tiers.length - tier)}`, `${L(a.goal)}: ${Math.min(value, goal)}/${goal}${last ? '' : ` · ${prizeText(achievementPrize(tier), player)}`}`, act);
    const words = r.querySelector('.book-words')!;
    words.append(el('span', 'book-title', `${tr('Danh hiệu', 'Title')} “${L(a.title.name)}”: ${bonusText(a.title.bonus)}`), bar(value, goal));
    out.push(r);
  }
  return out;
}

function helpTab(i: CultivationWindowInput): HTMLElement[] {
  const out: HTMLElement[] = [];
  const tools = el('div', 'book-tools');
  tools.append(
    button(i.state.lessonsOff ? tr('Bật gợi ý khi chơi', 'Turn hints on') : tr('Tắt gợi ý khi chơi', 'Turn hints off'), () => i.onLessons(!i.state.lessonsOff)),
    button(tr('Học lại từ đầu', 'Replay the lessons'), i.onReplayLessons)
  );
  out.push(tools);
  HANDBOOK.forEach((page, n) => {
    const box = el('details', 'book-page');
    box.open = n === 0;
    box.append(el('summary', '', `${page.icon} ${L(page.title)}`));
    for (const line of page.lines) {
      const p = el('div', 'book-line');
      const keys = el('div', 'book-keys');
      for (const k of line.keys ?? []) keys.append(el('span', 'kbd', k === 'Chuột trái' ? tr('Chuột trái', 'Left click') : k === 'Chuột phải' ? tr('Chuột phải', 'Right click') : relabelKey(k)));
      p.append(keys, el('span', '', L(line.text)));
      box.append(p);
    }
    out.push(box);
  });
  return out;
}

const TABS: ReadonlyArray<{ id: CultivationTab; icon: string; name: L10n; build: (i: CultivationWindowInput) => HTMLElement[] }> = [
  { id: 'todo', icon: '🎯', name: { vi: 'Nên làm gì', en: 'What to do' }, build: todoTab },
  { id: 'hero', icon: '💪', name: { vi: 'Nhân vật', en: 'Character' }, build: heroTab },
  { id: 'alchemy', icon: '⚗️', name: { vi: 'Luyện đan', en: 'Alchemy' }, build: alchemyTab },
  { id: 'deeds', icon: '🏆', name: { vi: 'Phần thưởng', en: 'Rewards' }, build: deedsTab },
  { id: 'help', icon: '📘', name: { vi: 'Cách chơi', en: 'How to play' }, build: helpTab },
];

/** The Cultivation Book: one window that says what to do, who you are, and how things work. */
export function openCultivationWindow(hud: HudManager, input: CultivationWindowInput): void {
  const before = hud.modalEl.querySelector<HTMLElement>('.book-body');
  const scroll = before?.dataset.tab === input.tab ? before.scrollTop : 0;
  hud.openCustomModal('book-mode', (host) => {
    const card = el('div', 'modal-card book-card');
    const head = el('div', 'quest-log-head');
    head.append(el('h2', '', tr('Sổ Tu Luyện', 'Cultivation Book')), button(tr('Đóng [Tab]', 'Close [Tab]'), input.onClose, 'btn-secondary'));
    const tabs = el('div', 'book-tabs');
    for (const t of TABS) tabs.append(button(`${t.icon} ${L(t.name)}`, () => input.onTab(t.id), t.id === input.tab ? 'diff-pill active' : 'diff-pill'));
    const body = el('div', 'book-body');
    body.dataset.tab = input.tab;
    body.append(...TABS.find((t) => t.id === input.tab)!.build(input));
    card.append(head, tabs, body);
    host.append(card);
    body.scrollTop = scroll;
  });
}
