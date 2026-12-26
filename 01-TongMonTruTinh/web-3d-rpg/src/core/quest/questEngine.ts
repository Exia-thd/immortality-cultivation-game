import {
  ConditionRule,
  GameEvent,
  InventoryState,
  ItemId,
  ObjectiveSpec,
  QuestContext,
  QuestDef,
  QuestJournal,
  QuestObjective,
  QuestStatus,
  QuestUpdate,
} from './questTypes';

export const MAX_PINNED_QUESTS = 3;

export type QuestDefMap = Readonly<Record<string, QuestDef>>;

export function createQuestJournal(): QuestJournal {
  return { quests: {}, flags: [], numbers: {} };
}

export function createInventory(): InventoryState {
  return { items: {} };
}

export function getItemCount(inv: InventoryState, itemId: ItemId): number {
  return inv.items[itemId] ?? 0;
}

export function addItem(inv: InventoryState, itemId: ItemId, count: number): void {
  inv.items[itemId] = Math.max(0, getItemCount(inv, itemId) + count);
}

export function getQuestStatus(journal: QuestJournal, questId: string): QuestStatus {
  return journal.quests[questId]?.status ?? 'not_started';
}

export function setFlag(journal: QuestJournal, key: string): void {
  if (!journal.flags.includes(key)) journal.flags.push(key);
}

function readNumber(journal: QuestJournal, ctx: QuestContext, key: string): number {
  if (key === 'level') return ctx.level;
  if (key === 'realm') return ctx.realmIndex;
  if (key === 'pills') return ctx.pills;
  if (key.startsWith('item:')) return getItemCount(ctx.inventory, key.slice(5) as ItemId);
  return journal.numbers[key] ?? 0;
}

export function evaluateCondition(
  rule: ConditionRule,
  journal: QuestJournal,
  ctx: QuestContext,
  defs: QuestDefMap
): boolean {
  const expected = rule.expectedValue ?? '';
  const flagOrNumberEquals = (): boolean => {
    if (expected === 'true' || expected === 'false') return journal.flags.includes(rule.key) === (expected === 'true');
    return readNumber(journal, ctx, rule.key) === Number(expected);
  };
  switch (rule.operator) {
    case 'HasFlag':
      return journal.flags.includes(rule.key);
    case 'NotFlag':
      return !journal.flags.includes(rule.key);
    case 'Equals':
      return flagOrNumberEquals();
    case 'NotEquals':
      return !flagOrNumberEquals();
    case 'GreaterOrEqual':
      return readNumber(journal, ctx, rule.key) >= Number(expected);
    case 'LessOrEqual':
      return readNumber(journal, ctx, rule.key) <= Number(expected);
    case 'QuestIs': {
      if (expected !== 'available') return getQuestStatus(journal, rule.key) === expected;
      const def = defs[rule.key];
      return Boolean(def) && isQuestAvailable(def, journal, ctx, defs);
    }
    case 'QuestStep':
      return getCurrentObjective(defs[rule.key], journal)?.id === expected;
  }
}

/** True when the quest can be started right now (prerequisites met, not running, cooldown elapsed). */
export function isQuestAvailable(
  def: QuestDef,
  journal: QuestJournal,
  ctx: QuestContext,
  defs: QuestDefMap
): boolean {
  const run = journal.quests[def.id];
  if (run?.status === 'active') return false;
  if (run?.status === 'completed') {
    if (!def.repeatable) return false;
    if (ctx.now - (run.completedAt ?? 0) < def.repeatable.cooldownSeconds) return false;
  }
  return def.prerequisites.every((rule) => evaluateCondition(rule, journal, ctx, defs));
}

export function getCurrentObjective(def: QuestDef | undefined, journal: QuestJournal): QuestObjective | null {
  if (!def) return null;
  const run = journal.quests[def.id];
  if (run?.status !== 'active') return null;
  return def.objectives[run.objectiveIndex] ?? null;
}

export function getObjectiveTarget(spec: ObjectiveSpec): number {
  return spec.kind === 'kill' || spec.kind === 'collect' || spec.kind === 'signal' ? spec.count : 1;
}

export function startQuest(
  journal: QuestJournal,
  questId: string,
  ctx: QuestContext,
  defs: QuestDefMap
): QuestUpdate[] {
  const def = defs[questId];
  if (!def || !isQuestAvailable(def, journal, ctx, defs)) return [];
  const pinnedCount = Object.values(journal.quests).filter((q) => q.status === 'active' && q.pinned).length;
  journal.quests[questId] = {
    questId,
    status: 'active',
    objectiveIndex: 0,
    progress: {},
    startedAt: ctx.now,
    pinned: pinnedCount < MAX_PINNED_QUESTS,
  };
  const updates: QuestUpdate[] = [{ kind: 'started', questId }];
  settleQuest(def, journal, ctx, defs, updates);
  return updates;
}

export function failQuest(journal: QuestJournal, questId: string, ctx: QuestContext): QuestUpdate[] {
  const run = journal.quests[questId];
  if (run?.status !== 'active') return [];
  run.status = 'failed';
  run.completedAt = ctx.now;
  return [{ kind: 'failed', questId }];
}

/** Finishes a quest immediately (dialogue action), still paying its reward exactly once. */
export function completeQuest(
  journal: QuestJournal,
  questId: string,
  ctx: QuestContext,
  defs: QuestDefMap
): QuestUpdate[] {
  const run = journal.quests[questId];
  const def = defs[questId];
  if (!def || run?.status !== 'active') return [];
  run.objectiveIndex = def.objectives.length;
  const updates: QuestUpdate[] = [];
  settleQuest(def, journal, ctx, defs, updates);
  return updates;
}

export function togglePin(journal: QuestJournal, questId: string): boolean {
  const run = journal.quests[questId];
  if (run?.status !== 'active') return false;
  if (run.pinned) {
    run.pinned = false;
    return true;
  }
  const pinned = Object.values(journal.quests).filter((q) => q.status === 'active' && q.pinned).length;
  if (pinned >= MAX_PINNED_QUESTS) return false;
  run.pinned = true;
  return true;
}

function matchEvent(spec: ObjectiveSpec, event: GameEvent): number {
  switch (spec.kind) {
    case 'kill':
      if (event.type !== 'enemy:defeated') return 0;
      if (spec.enemyKind && spec.enemyKind !== event.enemyKind) return 0;
      if (spec.zoneId && spec.zoneId !== event.zoneId) return 0;
      if (spec.tag && spec.tag !== event.tag) return 0;
      return 1;
    case 'talk':
      return event.type === 'npc:talked' && event.npcId === spec.npcId ? 1 : 0;
    case 'interact':
      return event.type === 'interact' && event.targetId === spec.targetId ? 1 : 0;
    case 'reach':
      return event.type === 'player:moved' &&
        event.zoneId === spec.zoneId &&
        Math.hypot(event.x - spec.x, event.z - spec.z) <= spec.radius
        ? 1
        : 0;
    case 'signal':
      return event.type === 'signal' && event.key === spec.key ? event.count : 0;
    // State-based kinds are re-read from ctx/journal in settleQuest instead of counted.
    case 'collect':
    case 'realm':
    case 'flag':
      return 0;
  }
}

/** Current value of state-based objectives, or null when the objective counts events. */
function readStateProgress(spec: ObjectiveSpec, journal: QuestJournal, ctx: QuestContext): number | null {
  if (spec.kind === 'collect') return Math.min(spec.count, getItemCount(ctx.inventory, spec.itemId));
  if (spec.kind === 'realm') return ctx.realmIndex >= spec.minRealm ? 1 : 0;
  if (spec.kind === 'flag') return journal.flags.includes(spec.key) ? 1 : 0;
  return null;
}

/** Advances through every objective that is already satisfied, then completes the quest if none remain. */
function settleQuest(
  def: QuestDef,
  journal: QuestJournal,
  ctx: QuestContext,
  defs: QuestDefMap,
  updates: QuestUpdate[]
): void {
  const run = journal.quests[def.id];
  while (run.status === 'active' && run.objectiveIndex < def.objectives.length) {
    const obj = def.objectives[run.objectiveIndex];
    const target = getObjectiveTarget(obj.spec);
    const state = readStateProgress(obj.spec, journal, ctx);
    if (state !== null && state !== (run.progress[obj.id] ?? 0)) {
      run.progress[obj.id] = state;
      updates.push({ kind: 'progress', questId: def.id, objectiveId: obj.id, current: state, target });
    }
    if ((run.progress[obj.id] ?? 0) < target) return;
    if (obj.spec.kind === 'collect') addItem(ctx.inventory, obj.spec.itemId, -obj.spec.count);
    run.objectiveIndex += 1;
    updates.push({ kind: 'objective_done', questId: def.id, objectiveId: obj.id });
  }
  if (run.status !== 'active') return;

  run.status = 'completed';
  run.completedAt = ctx.now;
  updates.push({ kind: 'completed', questId: def.id, rewards: def.rewards });
  for (const f of def.rewards.setFlags ?? []) setFlag(journal, f);
  for (const n of def.rewards.addNumbers ?? []) journal.numbers[n.key] = (journal.numbers[n.key] ?? 0) + n.by;
  if (def.transient) delete journal.quests[def.id];
  if (def.rewards.startQuest) updates.push(...startQuest(journal, def.rewards.startQuest, ctx, defs));
}

/** Feeds one gameplay event to every active quest. Mutates the journal and returns what changed. */
export function handleQuestEvent(
  journal: QuestJournal,
  event: GameEvent,
  ctx: QuestContext,
  defs: QuestDefMap
): QuestUpdate[] {
  const updates: QuestUpdate[] = [];
  // Snapshot first: a quest chained from a reward must not consume the event that unlocked it.
  const activeIds = Object.values(journal.quests)
    .filter((q) => q.status === 'active')
    .map((q) => q.questId);
  for (const id of activeIds) {
    const def = defs[id];
    const run = journal.quests[id];
    if (!def || run.status !== 'active') continue;
    const obj = def.objectives[run.objectiveIndex];
    if (obj) {
      const hit = matchEvent(obj.spec, event);
      if (hit > 0) {
        const target = getObjectiveTarget(obj.spec);
        const current = Math.min(target, (run.progress[obj.id] ?? 0) + hit);
        run.progress[obj.id] = current;
        updates.push({ kind: 'progress', questId: id, objectiveId: obj.id, current, target });
      }
    }
    settleQuest(def, journal, ctx, defs, updates);
  }
  return updates;
}

export function getRemainingTime(def: QuestDef, journal: QuestJournal, now: number): number | null {
  const run = journal.quests[def.id];
  if (!def.timeLimitSeconds || run?.status !== 'active') return null;
  return Math.max(0, def.timeLimitSeconds - (now - run.startedAt));
}

export function tickQuestTimers(journal: QuestJournal, ctx: QuestContext, defs: QuestDefMap): QuestUpdate[] {
  const updates: QuestUpdate[] = [];
  for (const run of Object.values(journal.quests)) {
    const def = defs[run.questId];
    if (def && getRemainingTime(def, journal, ctx.now) === 0) updates.push(...failQuest(journal, def.id, ctx));
  }
  return updates;
}
