import { REGION_NAMES_EN, tr } from '../core/i18n';
import type { DialogueRunner } from '../core/quest/dialogue';
import { boundName } from '../core/keybinds';
import { getItemCount, getObjectiveTarget, getRemainingTime } from '../core/quest/questEngine';
import { ALL_INPUT_GROUPS, ItemId, L10n, QuestDef, QuestType } from '../core/quest/questTypes';
import { getQuestObjective } from '../core/questSystem';
import type { QuestState } from '../core/types';
import { VILLAGE_QUEST_COUNT } from '../data/quests/village/generator';
import { getOpenWorldRegion, type OpenWorldRegionId } from '../core/openWorldGenerator';
import { ITEMS } from '../data/quests/items';
import { QUEST_LIST } from '../data/quests/quests';
import { formatReward, ObjectiveMarker, QuestOrchestrator } from '../game/questOrchestrator';
import type { HudManager } from './hudManager';

const TYPE_ICON: Record<QuestType, string> = { main: '🟡', side: '🔵', bounty: '🎯', encounter: '❗', companion: '👥' };
const TYPE_LABEL: Record<QuestType, L10n> = {
  main: { vi: 'Chính tuyến', en: 'Main' },
  side: { vi: 'Phụ tuyến', en: 'Side' },
  bounty: { vi: 'Truy nã', en: 'Bounty' },
  encounter: { vi: 'Kỳ ngộ', en: 'Encounter' },
  companion: { vi: 'Đồng hành', en: 'Companion' },
};

const L = (t: L10n) => tr(t.vi, t.en);
const regionName = (id: OpenWorldRegionId): string => tr(getOpenWorldRegion(id).name, REGION_NAMES_EN[id] ?? id);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export interface TrackerInput {
  isOpenWorld: boolean;
  dungeonQuest: QuestState;
  regionLabel: string;
  markers: readonly ObjectiveMarker[];
  /** Somebody nearby with a side quest to give. */
  giver: { name: string; x: number; z: number } | null;
  deedStatus: (questId: string) => string;
  playerX: number;
  playerZ: number;
  escortHp: number | null;
}

/** Dialogue panel, quest tracker and quest log. Builds DOM with textContent only: no quest text reaches innerHTML. */
export class QuestUi {
  private runner: DialogueRunner | null = null;
  private lastTracker = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly hud: HudManager,
    private readonly quests: QuestOrchestrator,
    private readonly onClose: () => void,
    private readonly where: () => { zoneId: OpenWorldRegionId; x: number; z: number } | null = () => null
  ) {}

  // --- Dialogue -------------------------------------------------------------------------------

  openDialogue(runner: DialogueRunner): void {
    this.runner = runner;
    runner.start();
    this.renderDialogue();
  }

  isDialogueOpen(): boolean {
    return this.runner !== null && this.hud.isModalOpen();
  }

  /** Space/E/Enter advance speech, 1-9 pick a choice. Returns true when the key was consumed. */
  handleDialogueKey(code: string): boolean {
    if (!this.isDialogueOpen()) return false;
    const runner = this.runner!;
    if (runner.currentNode?.type === 'Speech') {
      if (code !== 'Space' && code !== 'KeyE' && code !== 'Enter') return false;
      this.advance();
      return true;
    }
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    const choice = digit ? runner.getChoices()[Number(digit[1]) - 1] : undefined;
    if (!choice) return false;
    this.choose(choice.id);
    return true;
  }

  private advance(): void {
    this.runner?.advance();
    this.renderDialogue();
  }

  private choose(id: string): void {
    const runner = this.runner;
    runner?.selectChoice(id);
    this.renderDialogue();
  }

  private renderDialogue(): void {
    const runner = this.runner;
    if (!runner) return;
    if (runner.isFinished) {
      this.runner = null;
      // An action may already have replaced the dialogue with a shop or forge window: leave that one open.
      if (this.hud.isCustomModalOpen('dialogue-mode')) this.onClose();
      return;
    }
    const node = runner.currentNode!;
    this.hud.openCustomModal('dialogue-mode', (host) => {
      const panel = el('div', 'dialogue-panel');
      if (node.speaker) panel.append(el('div', 'dialogue-speaker', L(node.speaker)));
      if (node.text) panel.append(el('div', 'dialogue-text', L(node.text)));
      const list = el('div', 'dialogue-choices');
      if (node.type === 'Choice') {
        runner.getChoices().forEach((c, i) => {
          const b = el('button', 'dialogue-choice');
          b.append(el('span', 'kbd', String(i + 1)), el('span', '', L(c.text)));
          b.addEventListener('click', () => this.choose(c.id));
          list.append(b);
        });
      } else {
        const b = el('button', 'dialogue-choice dialogue-next');
        b.append(el('span', 'kbd', boundName('KeyE')), el('span', '', tr('Tiếp tục', 'Continue')));
        b.addEventListener('click', () => this.advance());
        list.append(b);
      }
      panel.append(list);
      host.append(panel);
    });
  }

  // --- Tracker --------------------------------------------------------------------------------

  updateTracker(input: TrackerInput): void {
    const box = this.root.querySelector<HTMLElement>('#quest-box');
    if (!box) return;
    const rows: Array<{ title: string; desc: string; progress: string; urgent?: boolean; kind?: 'main' | 'side' }> = [];
    if (!input.isOpenWorld) {
      const o = getQuestObjective(input.dungeonQuest);
      rows.push({ title: o.title, desc: o.description, progress: o.progressText });
    }
    const ctx = this.quests.context();
    for (const def of this.quests.activeQuests()) {
      const run = this.quests.progress.journal.quests[def.id];
      const obj = this.quests.currentObjective(def.id);
      if (!run.pinned || !obj) continue;
      const parts: string[] = [];
      const target = getObjectiveTarget(obj.spec);
      if (target > 1) parts.push(`${run.progress[obj.id] ?? 0} / ${target}`);
      const m = input.markers.find((k) => k.questId === def.id);
      if (m?.via) parts.push(`➜ ${regionName(m.via)}`);
      if (m && input.isOpenWorld) parts.push(`◆ ${Math.round(Math.hypot(m.x - input.playerX, m.z - input.playerZ))}m`);
      const deed = input.isOpenWorld ? input.deedStatus(def.id) : '';
      if (deed) parts.push(deed);
      const left = getRemainingTime(def, this.quests.progress.journal, ctx.now);
      if (left !== null) parts.push(`⏳ ${Math.ceil(left)}s`);
      if (def.type === 'companion' && input.escortHp !== null) parts.push(`❤ ${Math.ceil(input.escortHp)}%`);
      rows.push({ title: `${TYPE_ICON[def.type]} ${L(def.title)}`, desc: L(obj.text), progress: parts.join('  ·  '), urgent: left !== null, kind: def.type === 'main' ? 'main' : 'side' });
    }
    if (input.isOpenWorld && input.giver) {
      const away = Math.round(Math.hypot(input.giver.x - input.playerX, input.giver.z - input.playerZ));
      rows.push({ title: tr('🔵 Có người cần giúp', '🔵 Someone needs help'), desc: tr(`Gặp ${input.giver.name} để nhận nhiệm vụ phụ [E]`, `Meet ${input.giver.name} for a side quest [E]`), progress: `◆ ${away}m`, kind: 'side' });
    }
    if (rows.length === 0) {
      rows.push({ title: input.regionLabel, desc: tr('[J] Sổ nhiệm vụ · [N] Bản đồ', '[J] Quest log · [N] Map'), progress: '' });
    }
    const key = JSON.stringify(rows);
    if (key === this.lastTracker) return;
    this.lastTracker = key;
    box.replaceChildren(
      ...rows.map((r) => {
        const row = el('div', `quest-row${r.urgent ? ' quest-row-urgent' : ''}${r.kind ? ` quest-row-${r.kind}` : ''}`);
        row.append(el('div', 'quest-title', r.title), el('div', 'quest-desc', r.desc), el('div', 'quest-progress', r.progress));
        return row;
      })
    );
  }

  // --- Quest log ------------------------------------------------------------------------------

  openLog(tab: 'active' | 'available' | 'completed' = 'active'): void {
    const q = this.quests;
    const statusOf = (d: QuestDef) => q.progress.journal.quests[d.id]?.status ?? 'not_started';
    const here = this.where();
    const offers = here ? q.villageOffers(here.zoneId, here.x, here.z) : [];
    const lists = {
      active: q.activeQuests(),
      // The main story starts by itself; what waits to be taken is side work.
      available: [...QUEST_LIST.filter((d) => d.type !== 'encounter' && d.type !== 'main' && q.canStart(d.id)), ...offers.map((o) => o.def)],
      completed: QUEST_LIST.filter((d) => statusOf(d) === 'completed'),
    };
    const labels: Record<keyof typeof lists, string> = {
      active: tr('Đang làm', 'Active'),
      available: tr('Có thể nhận', 'Available'),
      completed: tr('Hoàn thành', 'Completed'),
    };
    this.hud.openCustomModal('quest-log-mode', (host) => {
      const card = el('div', 'modal-card quest-log');
      const head = el('div', 'quest-log-head');
      const close = el('button', 'btn-secondary', tr('Đóng [Esc]', 'Close [Esc]'));
      close.addEventListener('click', this.onClose);
      head.append(el('h2', '', tr('📖 Sổ Nhiệm Vụ', '📖 Quest Log')), close);

      const tabs = el('div', 'quest-log-tabs');
      for (const k of Object.keys(lists) as Array<keyof typeof lists>) {
        const b = el('button', k === tab ? 'diff-pill active' : 'diff-pill', `${labels[k]} (${lists[k].length})`);
        b.addEventListener('click', () => this.openLog(k));
        tabs.append(b);
      }

      const body = el('div', 'quest-log-body');
      if (lists[tab].length === 0) body.append(el('p', 'quest-log-empty', tr('Chưa có gì ở đây.', 'Nothing here yet.')));
      if (tab === 'completed') {
        const done = q.villageQuestsDone().toLocaleString('vi-VN');
        body.append(el('p', 'quest-log-tally', tr(`🔵 Chuyện các thôn: ${done} / ${VILLAGE_QUEST_COUNT.toLocaleString('vi-VN')}`, `🔵 Village stories: ${done} / ${VILLAGE_QUEST_COUNT}`)));
      }
      for (const def of lists[tab]) body.append(this.renderLogEntry(def, tab, offers.find((o) => o.def.id === def.id)));

      const bag = el('div', 'quest-log-bag');
      const owned = (Object.keys(ITEMS) as ItemId[]).filter((id) => getItemCount(q.progress.inventory, id) > 0);
      bag.append(el('span', 'quest-log-bag-label', tr('Túi vật phẩm:', 'Items:')));
      bag.append(
        el('span', '', owned.length
          ? owned.map((id) => `${ITEMS[id].icon} ${L(ITEMS[id].name)} ×${getItemCount(q.progress.inventory, id)}`).join('   ')
          : tr('trống', 'empty'))
      );
      card.append(head, tabs, body, bag);

      if (ALL_INPUT_GROUPS.some((g) => !q.isUnlocked(g))) {
        const skip = el('button', 'btn-secondary quest-log-skip', tr('🔓 Tôi đã biết chơi — mở toàn bộ phím', '🔓 I know how to play: unlock every key'));
        skip.addEventListener('click', () => {
          q.skipTutorialGating();
          this.openLog(tab);
        });
        card.append(skip);
      }
      host.append(card);
    });
  }

  private renderLogEntry(def: QuestDef, tab: 'active' | 'available' | 'completed', offer?: { npc: { id: string; name: L10n; title: L10n }; distance: number }): HTMLElement {
    const run = this.quests.progress.journal.quests[def.id];
    const item = el('div', `quest-entry quest-entry-${def.type === 'main' ? 'main' : 'side'}`);
    const top = el('div', 'quest-entry-top');
    top.append(el('strong', '', `${TYPE_ICON[def.type]} ${L(def.title)}`), el('span', 'quest-entry-type', L(TYPE_LABEL[def.type])));
    item.append(top, el('p', '', L(def.summary)));
    if (tab === 'active') {
      def.objectives.slice(0, run.objectiveIndex + 1).forEach((o, i) => {
        const done = i < run.objectiveIndex;
        const target = getObjectiveTarget(o.spec);
        const count = !done && target > 1 ? ` (${run.progress[o.id] ?? 0}/${target})` : '';
        item.append(el('div', done ? 'quest-step quest-step-done' : 'quest-step', `${done ? '✔' : '◆'} ${L(o.text)}${count}`));
      });
      const pin = el('button', run.pinned ? 'diff-pill active' : 'diff-pill', run.pinned ? tr('📌 Đang ghim', '📌 Pinned') : tr('Ghim', 'Pin'));
      pin.addEventListener('click', () => {
        this.quests.togglePin(def.id);
        this.openLog(tab);
      });
      item.append(pin);
    }
    if (offer) {
      const go = el('button', 'diff-pill', tr(`🧭 Dẫn đường tới ${offer.npc.name.vi} · ${Math.round(offer.distance)} m`, `🧭 Guide me to ${offer.npc.name.en} · ${Math.round(offer.distance)} m`));
      go.addEventListener('click', () => {
        this.quests.guideNpcId = offer.npc.id;
        this.onClose();
      });
      item.append(go);
    }
    const reward = formatReward(def.rewards);
    if (reward) item.append(el('div', 'quest-entry-reward', `${tr('Thưởng', 'Rewards')}: ${reward}`));
    return item;
  }
}
