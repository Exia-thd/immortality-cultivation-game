import { DialogueRunner, StateAction } from '../core/quest/dialogue';
import { questColor } from '../core/quest/questColors';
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
  QuestChoice,
  QuestContext,
  QuestDef,
  QuestObjective,
  QuestReward,
  QuestType,
  QuestUpdate,
} from '../core/quest/questTypes';
import { createNewGameProgress } from '../core/saveSystem';
import { HeroClassId, PlayerState, QuestProgressState } from '../core/types';
import { HERO_CLASSES } from '../data/heroes/index';
import { tr } from '../core/i18n';
import { isValidZoneId, OPEN_WORLD_REGIONS, type OpenWorldRegionId, ZONE_PORTALS } from '../core/openWorldGenerator';
import { DIALOGUES, ELDER_SPEAKER } from '../data/dialogues';
import { createVillagerDialogue, withChoice, withPrelude } from '../data/dialogues/villager';
import { ITEMS } from '../data/quests/items';
import { NPCS, type NpcPlacementSpec } from '../data/quests/npcs';
import { nextVillageQuest, progressKey } from '../data/quests/village/generator';
import { findVillager, getZoneVillagers } from '../data/quests/village/villagers';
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
  type: QuestType;
  color: string;
  /** The objective itself is in another zone; this is the portal that leads there. */
  via?: OpenWorldRegionId;
}

export interface QuestBadge {
  kind: '!' | '?';
  type: QuestType;
}

const ELDER_NPC_ID = 'elder_thanh_van';

export function findNpcSpec(id: string): NpcPlacementSpec | undefined {
  return NPCS.find((n) => n.id === id) ?? findVillager(id);
}

/** The portal to take first when walking from one zone to another. */
export function firstPortalTo(from: OpenWorldRegionId, to: OpenWorldRegionId): { x: number; z: number } | null {
  const seen = new Set([from]);
  let front = ZONE_PORTALS[from].map((p) => ({ first: p, zone: p.toZone }));
  while (front.length > 0) {
    const hit = front.find((f) => f.zone === to);
    if (hit) return { x: hit.first.x, z: hit.first.z };
    for (const f of front) seen.add(f.zone);
    front = front.flatMap((f) => ZONE_PORTALS[f.zone].filter((p) => !seen.has(p.toZone)).map((p) => ({ first: f.first, zone: p.toZone })));
  }
  return null;
}

/** Where an objective wants the player to go, if it is a place at all. */
export function objectivePlace(obj: QuestObjective): { zoneId: OpenWorldRegionId; x: number; z: number } | null {
  if (obj.marker) return obj.marker;
  if (obj.spec.kind === 'reach') return obj.spec;
  const npcId = obj.choice?.npcId ?? (obj.spec.kind === 'talk' ? obj.spec.npcId : '');
  if (npcId === ELDER_NPC_ID) return { zoneId: 'sanctuary', x: 9.5, z: -5.5 };
  return findNpcSpec(npcId) ?? null;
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

  /** What the person just spoken to has to say about finished business; used up by their next dialogue. */
  private speech: { npcId: string; lines: L10n[] } | null = null;
  /** Who the player spoke to last; the next dialogue is theirs. */
  private talkedTo = '';
  /** A quest giver the player asked to be led to from the quest log. */
  guideNpcId: string | null = null;

  constructor(private readonly bus: GameEventBus, private readonly host: QuestHost) {
    bus.on((event) => {
      const updates = handleQuestEvent(this.progress.journal, event, this.context(), QUEST_DEFS);
      if (event.type === 'npc:talked') {
        if (this.guideNpcId === event.npcId) this.guideNpcId = null;
        this.talkedTo = event.npcId;
        const lines = updates.flatMap((u) => {
          const obj = u.kind === 'objective_done' ? QUEST_DEFS[u.questId].objectives.find((o) => o.id === u.objectiveId) : undefined;
          return obj ? [...(obj.speech ?? []), ...(obj.speechIf ?? []).flatMap((s) => (this.meets(s.when) ? s.lines : []))] : [];
        });
        this.speech = lines.length > 0 ? { npcId: event.npcId, lines } : null;
      }
      this.apply(updates);
    });
  }

  hasSpeech(npcId: string): boolean {
    return this.speech?.npcId === npcId || this.pendingChoice(npcId) !== null;
  }

  /** A question of the story this person is waiting to have answered. */
  private pendingChoice(npcId: string): { questId: string; key: string; choice: QuestChoice } | null {
    for (const def of this.activeQuests()) {
      const obj = this.currentObjective(def.id);
      if (obj?.choice?.npcId === npcId && obj.spec.kind === 'flag' && !this.hasFlag(obj.spec.key)) return { questId: def.id, key: obj.spec.key, choice: obj.choice };
    }
    return null;
  }

  load(progress: QuestProgressState): void {
    this.progress = progress;
    this.speech = null;
    this.guideNpcId = null;
    if (this.canStart(TUTORIAL_QUEST_ID)) this.start(TUTORIAL_QUEST_ID);
    // Saves from before a chapter existed: pick the story up where they had finished it.
    for (const def of QUEST_LIST) {
      const next = def.rewards.startQuest;
      if (next && getQuestStatus(progress.journal, def.id) === 'completed' && getQuestStatus(progress.journal, next) === 'not_started') this.start(next);
    }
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

  /** Sets what was done for the current objective back to nothing. */
  restartObjective(questId: string): void {
    const obj = this.currentObjective(questId);
    if (!obj) return;
    this.progress.journal.quests[questId].progress[obj.id] = 0;
    this.host.onProgressChanged();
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
    const villager = dialogueId.startsWith('vd:') ? findVillager(dialogueId.slice(3)) : undefined;
    const base = villager ? createVillagerDialogue(villager, this.progress.journal) : DIALOGUES[dialogueId];
    if (!base) return null;
    const speech = this.speech;
    this.speech = null;
    const speaker = findNpcSpec(this.talkedTo)?.name ?? ELDER_SPEAKER;
    const asked = this.pendingChoice(this.talkedTo);
    const answered = asked ? withChoice(base, speaker, asked.key, asked.choice) : base;
    const graph = speech ? withPrelude(answered, speaker, speech.lines) : answered;
    return new DialogueRunner(graph, {
      journal: this.progress.journal,
      defs: QUEST_DEFS,
      getContext: () => this.context(),
      onQuestUpdates: (u) => this.apply(u),
      onAction: (a) => this.host.onAction(a),
    });
  }

  /** `!` = has a quest to give, `?` = waiting for the player to talk to them. */
  npcBadge(npcId: string): QuestBadge | null {
    for (const def of this.activeQuests()) {
      const obj = this.currentObjective(def.id);
      if (obj?.choice?.npcId === npcId || (obj?.spec.kind === 'talk' && obj.spec.npcId === npcId)) return { kind: '?', type: def.type };
    }
    const offer = this.offerOf(npcId);
    return offer ? { kind: '!', type: offer.type } : null;
  }

  /** The quest this person would hand out right now. */
  offerOf(npcId: string): QuestDef | null {
    const villager = findVillager(npcId);
    if (villager) {
      const next = nextVillageQuest(villager, this.progress.journal.numbers);
      return next && !this.isActive(next.id) ? next : null;
    }
    return QUEST_LIST.find((d) => d.giverNpcId === npcId && this.canStart(d.id)) ?? null;
  }

  /** Blue side quests waiting in a zone's villages, nearest teller first. */
  villageOffers(zoneId: OpenWorldRegionId, x: number, z: number): Array<{ npc: NpcPlacementSpec; def: QuestDef; distance: number }> {
    return getZoneVillagers(zoneId)
      .flatMap((npc) => {
        const def = this.offerOf(npc.id);
        return def ? [{ npc, def, distance: Math.hypot(npc.x - x, npc.z - z) }] : [];
      })
      .sort((a, b) => a.distance - b.distance);
  }

  villageQuestsDone(): number {
    let sum = 0;
    for (const region of OPEN_WORLD_REGIONS) for (const npc of getZoneVillagers(region.id)) sum += this.progress.journal.numbers[progressKey(npc)] ?? 0;
    return sum;
  }

  mainQuestsDone(): number {
    return QUEST_LIST.filter((d) => d.type === 'main' && getQuestStatus(this.progress.journal, d.id) === 'completed').length;
  }

  /** The main story first, then in the order they were taken. */
  activeQuests(): QuestDef[] {
    const running = Object.values(this.progress.journal.quests)
      .filter((r) => r.status === 'active')
      .sort((a, b) => a.startedAt - b.startedAt)
      .flatMap((r) => QUEST_DEFS[r.questId] ?? []);
    return [...running.filter((d) => d.type === 'main'), ...running.filter((d) => d.type !== 'main')];
  }

  pinnedMarkers(zoneId: string): ObjectiveMarker[] {
    const out: ObjectiveMarker[] = [];
    for (const def of this.activeQuests()) {
      if (!this.progress.journal.quests[def.id].pinned) continue;
      const obj = this.currentObjective(def.id);
      const at = obj && objectivePlace(obj);
      if (!at || !isValidZoneId(zoneId)) continue;
      const look = { questId: def.id, zoneId, type: def.type, color: questColor(def.type) };
      if (at.zoneId === zoneId) out.push({ ...look, x: at.x, z: at.z });
      else {
        const portal = firstPortalTo(zoneId, at.zoneId);
        if (portal) out.push({ ...look, ...portal, via: at.zoneId });
      }
    }
    return out;
  }

  /** The giver chosen in the quest log, while the player is on the way there. */
  guideMarker(zoneId: string): ObjectiveMarker | null {
    const npc = this.guideNpcId ? findNpcSpec(this.guideNpcId) : undefined;
    if (!npc || npc.zoneId !== zoneId) return null;
    return { questId: '', zoneId, x: npc.x, z: npc.z, type: 'side', color: questColor('side') };
  }

  private pinNew(def: QuestDef): void {
    const { quests } = this.progress.journal;
    if (quests[def.id]?.status !== 'active' || quests[def.id].pinned) return;
    // Freshly accepted work is what the player wants to see: it takes the place of the oldest side quest.
    const oldest = this.activeQuests().find((d) => d.id !== def.id && d.type !== 'main' && quests[d.id].pinned);
    if (!oldest) return;
    quests[oldest.id].pinned = false;
    quests[def.id].pinned = true;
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
        this.pinNew(def);
        this.host.toast(def.type === 'main' ? tr(`🟡 Nhiệm vụ chính: ${title}`, `🟡 Main quest: ${title}`) : tr(`🔵 Nhiệm vụ phụ: ${title}`, `🔵 Side quest: ${title}`));
      } else if (u.kind === 'failed') {
        this.host.toast(tr(`✖ Nhiệm vụ thất bại: ${title}`, `✖ Quest failed: ${title}`));
      } else if (u.kind === 'objective_done') {
        const obj = def.objectives.find((o) => o.id === u.objectiveId);
        if (obj?.unlocksOnDone) this.unlockInputs(obj.unlocksOnDone);
      } else if (u.kind === 'completed') {
        this.host.toast(tr(`✔ Hoàn thành: ${title}`, `✔ Completed: ${title}`));
        this.payReward(u.rewards);
        this.bus.emit({ type: 'signal', key: def.type === 'main' ? 'quest:main' : 'quest:side', count: 1 });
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
