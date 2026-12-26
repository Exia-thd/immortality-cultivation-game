import { DialogueRunner, StateAction } from '../core/quest/dialogue';
import { GameEventBus } from '../core/quest/eventBus';
import {
  addItem,
  evaluateCondition,
  failQuest,
  getCurrentObjective,
  getQuestStatus,
  handleQuestEvent,
  isQuestAvailable,
  startQuest,
  tickQuestTimers,
  togglePin,
} from '../core/quest/questEngine';
import {
  ALL_INPUT_GROUPS,
  ConditionRule,
  InputGroup,
  ItemId,
  L10n,
  QuestContext,
  QuestDef,
  QuestObjective,
  QuestReward,
  QuestUpdate,
} from '../core/quest/questTypes';
import { createNewGameProgress } from '../core/saveSystem';
import { HeroClassId, PlayerState, QuestProgressState } from '../core/types';
import { HERO_CLASSES } from '../data/heroes/index';
import { tr } from '../core/i18n';
import { DIALOGUES } from '../data/dialogues';
import { ITEMS } from '../data/quests/items';
import { QUEST_DEFS, QUEST_LIST, TUTORIAL_QUEST_ID } from '../data/quests/quests';

export interface QuestHost {
  getPlayer: () => PlayerState;
  getNow: () => number;
  toast: (message: string) => void;
  /** XP, stones and pills; the orchestrator already handled flags, items, heroes and key unlocks. */
  grantBasics: (reward: { xp: number; spiritStones: number; pills: number }) => void;
  onProgressChanged: () => void;
  onAction: (action: StateAction) => void;
}

export interface ObjectiveMarker {
  questId: string;
  zoneId: string;
  x: number;
  z: number;
}

const INPUT_GROUP_LABELS: Record<InputGroup, L10n> = {
  skills: { vi: 'Kỹ năng [1] [2] [3] và Tụ Lực (giữ chuột trái)', en: 'Skills [1] [2] [3] and Charge (hold left click)' },
  ultimate: { vi: 'Tuyệt kỹ [4], Bí kíp [X], Biến đao [R]', en: 'Ultimate [4], Scroll [X], Blade form [R]' },
  mastery: { vi: 'Đỡ đòn [F], Khóa mục tiêu [V], Ngự phong [G]', en: 'Parry [F], Lock-on [V], Soar [G]' },
  party: { vi: 'Đổi nhân vật [F1]–[F4], [Z]', en: 'Party swap [F1]–[F4], [Z]' },
};

const INPUT_GROUP_HINTS: Record<InputGroup, L10n> = {
  skills: { vi: '🔒 Hạ đủ yêu binh trong quest Nhập Môn để mở kỹ năng.', en: '🔒 Finish the first hunt to unlock skills.' },
  ultimate: { vi: '🔒 Thu đủ Yêu Đan trong quest Nhập Môn để mở tuyệt kỹ.', en: '🔒 Collect the Demon Cores to unlock this.' },
  mastery: { vi: '🔒 Hoàn thành quest Nhập Môn Thanh Vân để mở.', en: '🔒 Finish Joining the Sect to unlock this.' },
  party: { vi: '🔒 Hoàn thành quest Tiểu Sư Muội Lạc Đường để mở đội hình.', en: '🔒 Finish The Lost Junior Disciple to unlock the party.' },
};

/** Glues the pure quest engine to the running game. Holds no Three.js or DOM references. */
export class QuestOrchestrator {
  progress: QuestProgressState = createNewGameProgress();

  constructor(bus: GameEventBus, private readonly host: QuestHost) {
    bus.on((event) => this.apply(handleQuestEvent(this.progress.journal, event, this.context(), QUEST_DEFS)));
  }

  load(progress: QuestProgressState): void {
    this.progress = progress;
    if (this.canStart(TUTORIAL_QUEST_ID)) this.start(TUTORIAL_QUEST_ID);
    this.host.onProgressChanged();
  }

  context(): QuestContext {
    const p = this.host.getPlayer();
    return {
      now: this.host.getNow(),
      realmIndex: p.realmIndex,
      level: p.level,
      pills: p.pills,
      inventory: this.progress.inventory,
    };
  }

  tick(): void {
    this.apply(tickQuestTimers(this.progress.journal, this.context(), QUEST_DEFS));
  }

  start(questId: string): boolean {
    const updates = startQuest(this.progress.journal, questId, this.context(), QUEST_DEFS);
    this.apply(updates);
    return updates.length > 0;
  }

  fail(questId: string): void {
    this.apply(failQuest(this.progress.journal, questId, this.context()));
  }

  canStart(questId: string): boolean {
    return isQuestAvailable(QUEST_DEFS[questId], this.progress.journal, this.context(), QUEST_DEFS);
  }

  isActive(questId: string): boolean {
    return getQuestStatus(this.progress.journal, questId) === 'active';
  }

  /** True when every rule holds (an empty list always does). */
  meets(rules: readonly ConditionRule[] = []): boolean {
    const ctx = this.context();
    return rules.every((r) => evaluateCondition(r, this.progress.journal, ctx, QUEST_DEFS));
  }

  hasFlag(key: string): boolean {
    return this.progress.journal.flags.includes(key);
  }

  currentObjective(questId: string): QuestObjective | null {
    return getCurrentObjective(QUEST_DEFS[questId], this.progress.journal);
  }

  togglePin(questId: string): void {
    if (!togglePin(this.progress.journal, questId)) {
      this.host.toast(tr('Chỉ ghim được tối đa 3 nhiệm vụ.', 'You can pin at most 3 quests.'));
    }
    this.host.onProgressChanged();
  }

  collectItem(itemId: ItemId, count: number, bus: GameEventBus): void {
    addItem(this.progress.inventory, itemId, count);
    bus.emit({ type: 'item:collected', itemId, count });
    this.host.onProgressChanged();
  }

  createDialogue(dialogueId: string): DialogueRunner | null {
    const graph = DIALOGUES[dialogueId];
    if (!graph) return null;
    return new DialogueRunner(graph, {
      journal: this.progress.journal,
      defs: QUEST_DEFS,
      getContext: () => this.context(),
      onQuestUpdates: (u) => this.apply(u),
      onAction: (a) => this.host.onAction(a),
    });
  }

  /** `!` = has a quest to give, `?` = waiting for the player to talk to them. */
  npcBadge(npcId: string): '!' | '?' | null {
    let badge: '!' | null = null;
    for (const def of QUEST_LIST) {
      const spec = this.currentObjective(def.id)?.spec;
      if (spec?.kind === 'talk' && spec.npcId === npcId) return '?';
      if (def.giverNpcId === npcId && this.canStart(def.id)) badge = '!';
    }
    return badge;
  }

  activeQuests(): QuestDef[] {
    return QUEST_LIST.filter((d) => this.isActive(d.id));
  }

  pinnedMarkers(zoneId: string): ObjectiveMarker[] {
    const out: ObjectiveMarker[] = [];
    for (const def of this.activeQuests()) {
      if (!this.progress.journal.quests[def.id].pinned) continue;
      const obj = this.currentObjective(def.id);
      const at = obj?.marker ?? (obj?.spec.kind === 'reach' ? obj.spec : null);
      if (at && at.zoneId === zoneId) out.push({ questId: def.id, zoneId, x: at.x, z: at.z });
    }
    return out;
  }

  // --- Key gating -----------------------------------------------------------------------------

  isUnlocked(group: InputGroup): boolean {
    return this.progress.unlockedInputs.includes(group);
  }

  lockedInputs(): InputGroup[] {
    return ALL_INPUT_GROUPS.filter((g) => !this.isUnlocked(g));
  }

  /** Returns true when the key group may be used; otherwise explains how to open it. */
  requireInput(group: InputGroup): boolean {
    if (this.isUnlocked(group)) return true;
    const hint = INPUT_GROUP_HINTS[group];
    this.host.toast(tr(hint.vi, hint.en));
    return false;
  }

  unlockInputs(groups: readonly InputGroup[]): void {
    for (const g of groups) {
      if (this.isUnlocked(g)) continue;
      this.progress.unlockedInputs.push(g);
      this.host.toast(tr(`🔓 Đã mở: ${INPUT_GROUP_LABELS[g].vi}`, `🔓 Unlocked: ${INPUT_GROUP_LABELS[g].en}`));
    }
    this.host.onProgressChanged();
  }

  skipTutorialGating(): void {
    this.progress.unlockedInputs = [...ALL_INPUT_GROUPS];
    this.host.toast(tr('🔓 Đã mở toàn bộ phím chiến đấu.', '🔓 All combat keys unlocked.'));
    this.host.onProgressChanged();
  }

  // --- Heroes ---------------------------------------------------------------------------------

  isHeroLocked(id: HeroClassId): boolean {
    return this.progress.lockedHeroes.includes(id);
  }

  requireHero(id: HeroClassId): boolean {
    if (!this.isHeroLocked(id)) return true;
    this.host.toast(
      tr(
        `🔒 ${HERO_CLASSES[id].heroName} mở qua quest Tiểu Sư Muội Lạc Đường.`,
        `🔒 ${HERO_CLASSES[id].heroName} is earned from The Lost Junior Disciple.`
      )
    );
    return false;
  }

  // --------------------------------------------------------------------------------------------

  private apply(updates: QuestUpdate[]): void {
    if (updates.length === 0) return;
    for (const u of updates) {
      const def = QUEST_DEFS[u.questId];
      const title = tr(def.title.vi, def.title.en);
      if (u.kind === 'started') {
        this.host.toast(tr(`📜 Nhiệm vụ mới: ${title}`, `📜 New quest: ${title}`));
      } else if (u.kind === 'failed') {
        this.host.toast(tr(`✖ Nhiệm vụ thất bại: ${title}`, `✖ Quest failed: ${title}`));
      } else if (u.kind === 'objective_done') {
        const obj = def.objectives.find((o) => o.id === u.objectiveId);
        if (obj?.unlocksOnDone) this.unlockInputs(obj.unlocksOnDone);
      } else if (u.kind === 'completed') {
        this.host.toast(tr(`✔ Hoàn thành: ${title}`, `✔ Completed: ${title}`));
        this.payReward(u.rewards);
      }
    }
    this.host.onProgressChanged();
  }

  private payReward(r: QuestReward): void {
    for (const it of r.items ?? []) addItem(this.progress.inventory, it.itemId, it.count);
    if (r.unlockInputs) this.unlockInputs(r.unlockInputs);
    let bonusStones = 0;
    if (r.unlockHero) {
      if (this.isHeroLocked(r.unlockHero)) {
        this.progress.lockedHeroes = this.progress.lockedHeroes.filter((h) => h !== r.unlockHero);
        const name = HERO_CLASSES[r.unlockHero].heroName;
        this.host.toast(tr(`🎉 ${name} đã gia nhập đội hình!`, `🎉 ${name} joined your roster!`));
      } else {
        bonusStones = 200; // Already owns the hero (older save, or started the game as them).
      }
    }
    if (r.xp || r.spiritStones || r.pills || bonusStones) {
      this.host.grantBasics({ xp: r.xp ?? 0, spiritStones: (r.spiritStones ?? 0) + bonusStones, pills: r.pills ?? 0 });
    }
  }
}

export function formatReward(r: QuestReward): string {
  const parts: string[] = [];
  if (r.xp) parts.push(`${r.xp} XP`);
  if (r.spiritStones) parts.push(`💎 ${r.spiritStones}`);
  if (r.pills) parts.push(`🧪 ${r.pills}`);
  for (const it of r.items ?? []) parts.push(`${ITEMS[it.itemId].icon} ${tr(ITEMS[it.itemId].name.vi, ITEMS[it.itemId].name.en)} ×${it.count}`);
  if (r.unlockHero) parts.push(`👤 ${HERO_CLASSES[r.unlockHero].heroName}`);
  for (const g of r.unlockInputs ?? []) parts.push(`🔓 ${tr(INPUT_GROUP_LABELS[g].vi, INPUT_GROUP_LABELS[g].en)}`);
  return parts.join(' · ');
}
