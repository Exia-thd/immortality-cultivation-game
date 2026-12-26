import { describe, expect, it } from 'vitest';
import { DialogueRunner, importCSharpDialogueGraph, validateDialogueGraph } from '../src/core/quest/dialogue';
import { applyDungeonRunEvent } from '../src/core/quest/dungeonRun';
import {
  addItem,
  createInventory,
  createQuestJournal,
  getItemCount,
  getQuestStatus,
  handleQuestEvent,
  isQuestAvailable,
  startQuest,
  tickQuestTimers,
  togglePin,
} from '../src/core/quest/questEngine';
import type { GameEvent, QuestContext, QuestDef } from '../src/core/quest/questTypes';
import { createInitialQuestState, onTalkToElder } from '../src/core/questSystem';
import {
  createNewGameProgress,
  deserializeSaveV3,
  serializeSaveV2,
  serializeSaveV3,
} from '../src/core/saveSystem';
import { createInitialPlayerState } from '../src/core/combatMath';
import { DIALOGUES } from '../src/data/dialogues';
import { NPCS } from '../src/data/quests/npcs';
import { QUEST_DEFS, QUEST_LIST } from '../src/data/quests/quests';

const L = { vi: 'x', en: 'x' };
const makeCtx = (over: Partial<QuestContext> = {}): QuestContext => ({
  now: 0,
  realmIndex: 0,
  level: 5,
  pills: 1,
  inventory: createInventory(),
  ...over,
});
const kill = (over: Partial<Extract<GameEvent, { type: 'enemy:defeated' }>> = {}): GameEvent => ({
  type: 'enemy:defeated', enemyKind: 'goblin', name: 'G', isBoss: false, zoneId: 'sanctuary', mapId: 0, ...over,
});
const q = (id: string, over: Partial<QuestDef> = {}): QuestDef => ({
  id, type: 'side', title: L, summary: L, prerequisites: [], rewards: {},
  objectives: [{ id: 'k', text: L, spec: { kind: 'kill', count: 2, enemyKind: 'goblin', zoneId: 'sanctuary' } }],
  ...over,
});
const defsOf = (...list: QuestDef[]) => Object.fromEntries(list.map((d) => [d.id, d]));

describe('quest engine', () => {
  it('refuses to start while prerequisites are unmet', () => {
    const defs = defsOf(q('a', { prerequisites: [{ key: 'f', operator: 'HasFlag' }] }));
    const j = createQuestJournal();
    expect(startQuest(j, 'a', makeCtx(), defs)).toEqual([]);
    j.flags.push('f');
    expect(startQuest(j, 'a', makeCtx(), defs)[0]).toEqual({ kind: 'started', questId: 'a' });
  });

  it('counts a kill only for the right enemy kind and zone, and feeds every active quest', () => {
    const defs = defsOf(q('a'), q('b'));
    const j = createQuestJournal();
    startQuest(j, 'a', makeCtx(), defs);
    startQuest(j, 'b', makeCtx(), defs);
    handleQuestEvent(j, kill({ enemyKind: 'mage' }), makeCtx(), defs);
    handleQuestEvent(j, kill({ zoneId: 'snow_peaks' }), makeCtx(), defs);
    expect(j.quests.a.progress.k ?? 0).toBe(0);
    handleQuestEvent(j, kill(), makeCtx(), defs);
    expect([j.quests.a.progress.k, j.quests.b.progress.k]).toEqual([1, 1]);
  });

  it('runs objectives in order and ignores events meant for later ones', () => {
    const defs = defsOf(q('a', {
      objectives: [
        { id: 'talk', text: L, spec: { kind: 'talk', npcId: 'n' } },
        { id: 'k', text: L, spec: { kind: 'kill', count: 1 } },
      ],
    }));
    const j = createQuestJournal();
    startQuest(j, 'a', makeCtx(), defs);
    handleQuestEvent(j, kill(), makeCtx(), defs);
    expect(j.quests.a.objectiveIndex).toBe(0);
    handleQuestEvent(j, { type: 'npc:talked', npcId: 'n' }, makeCtx(), defs);
    expect(j.quests.a.objectiveIndex).toBe(1);
    expect(j.quests.a.progress.k).toBeUndefined();
  });

  it('pays the reward exactly once and chains the next quest without reusing the same event', () => {
    const one = [{ id: 'k', text: L, spec: { kind: 'kill' as const, count: 1 } }];
    const defs = defsOf(q('a', { objectives: one, rewards: { xp: 5, startQuest: 'b' } }), q('b', { objectives: one }));
    const j = createQuestJournal();
    startQuest(j, 'a', makeCtx(), defs);
    const all = [kill(), kill(), kill()].flatMap((e) => handleQuestEvent(j, e, makeCtx(), defs));
    expect(all.filter((u) => u.kind === 'completed' && u.questId === 'a')).toHaveLength(1);
    const first = createQuestJournal();
    startQuest(first, 'a', makeCtx(), defs);
    handleQuestEvent(first, kill(), makeCtx(), defs);
    expect(getQuestStatus(first, 'b')).toBe('active');
  });

  it('fails when the time limit runs out and honours bounty cooldowns', () => {
    const defs = defsOf(
      q('t', { timeLimitSeconds: 60 }),
      q('b', { objectives: [{ id: 'k', text: L, spec: { kind: 'kill', count: 1 } }], repeatable: { cooldownSeconds: 100 } })
    );
    const j = createQuestJournal();
    startQuest(j, 't', makeCtx({ now: 10 }), defs);
    expect(tickQuestTimers(j, makeCtx({ now: 69 }), defs)).toEqual([]);
    expect(tickQuestTimers(j, makeCtx({ now: 70 }), defs)).toEqual([{ kind: 'failed', questId: 't' }]);
    startQuest(j, 'b', makeCtx({ now: 0 }), defs);
    handleQuestEvent(j, kill(), makeCtx({ now: 5 }), defs);
    expect(isQuestAvailable(defs.b, j, makeCtx({ now: 104 }), defs)).toBe(false);
    expect(isQuestAvailable(defs.b, j, makeCtx({ now: 105 }), defs)).toBe(true);
  });

  it('reads collect objectives from the inventory and hands the items over', () => {
    const ctx = makeCtx();
    const j = createQuestJournal();
    startQuest(j, 'side_linh_thao', ctx, QUEST_DEFS);
    addItem(ctx.inventory, 'linh_thao', 12);
    handleQuestEvent(j, { type: 'item:collected', itemId: 'linh_thao', count: 12 }, ctx, QUEST_DEFS);
    expect(getItemCount(ctx.inventory, 'linh_thao')).toBe(2);
    handleQuestEvent(j, { type: 'npc:talked', npcId: 'herbalist_tieu_lan' }, ctx, QUEST_DEFS);
    expect(getQuestStatus(j, 'side_linh_thao')).toBe('completed');
    expect(j.flags).toContain('herbalist_discount');
  });

  it('pins at most three quests', () => {
    const defs = defsOf(q('a'), q('b'), q('c'), q('d'), q('e'));
    const j = createQuestJournal();
    for (const id of Object.keys(defs)) startQuest(j, id, makeCtx(), defs);
    expect(Object.values(j.quests).filter((r) => r.pinned)).toHaveLength(3);
    expect(togglePin(j, 'd')).toBe(false);
    togglePin(j, 'a');
    expect(togglePin(j, 'd')).toBe(true);
  });
});

describe('quest content', () => {
  it('has valid references everywhere', () => {
    for (const d of QUEST_LIST) {
      if (d.rewards.startQuest) expect(QUEST_DEFS[d.rewards.startQuest]).toBeDefined();
      expect(new Set(d.objectives.map((o) => o.id)).size).toBe(d.objectives.length);
    }
    for (const n of NPCS) expect(DIALOGUES[n.dialogueId], n.id).toBeDefined();
    for (const g of Object.values(DIALOGUES)) expect(validateDialogueGraph(g, QUEST_DEFS)).toEqual([]);
  });

  it('plays the tutorial from start to finish and chains the dungeon quest', () => {
    const ctx = makeCtx({ level: 1 });
    const j = createQuestJournal();
    startQuest(j, 'main_nhap_mon', ctx, QUEST_DEFS);
    const send = (e: GameEvent) => handleQuestEvent(j, e, ctx, QUEST_DEFS);
    send({ type: 'npc:talked', npcId: 'elder_thanh_van' });
    for (let i = 0; i < 5; i++) send(kill({ enemyKind: 'archer' }));
    send({ type: 'signal', key: 'skill:hit', count: 3 });
    addItem(ctx.inventory, 'yeu_dan_ha', 3);
    send({ type: 'item:collected', itemId: 'yeu_dan_ha', count: 3 });
    expect(j.quests.main_nhap_mon.objectiveIndex).toBe(4);
    ctx.realmIndex = 1;
    send({ type: 'realm:reached', realmIndex: 1 });
    expect(getQuestStatus(j, 'main_nhap_mon')).toBe('completed');
    send(kill({ isBoss: true, enemyKind: 'boss', tag: 'dungeon_boss', mapId: 1, zoneId: undefined }));
    expect(getQuestStatus(j, 'main_thu_luyen')).toBe('completed');
  });

  it('can finish every quest in the registry with matching events', () => {
    for (const def of QUEST_LIST) {
      const ctx = makeCtx({ level: 99, realmIndex: 7 });
      const j = createQuestJournal();
      for (const p of def.prerequisites) if (p.operator === 'HasFlag') j.flags.push(p.key);
      expect(startQuest(j, def.id, ctx, QUEST_DEFS)[0]?.kind, def.id).toBe('started');
      for (const o of def.objectives) {
        const s = o.spec;
        if (s.kind === 'flag') j.flags.push(s.key);
        if (s.kind === 'collect') addItem(ctx.inventory, s.itemId, s.count);
        const n = s.kind === 'kill' ? s.count : 1;
        for (let i = 0; i < n; i++) {
          handleQuestEvent(j,
            s.kind === 'kill' ? kill({ enemyKind: s.enemyKind ?? 'goblin', zoneId: s.zoneId, tag: s.tag })
              : s.kind === 'talk' ? { type: 'npc:talked', npcId: s.npcId }
                : s.kind === 'reach' ? { type: 'player:moved', zoneId: s.zoneId, x: s.x, z: s.z }
                  : s.kind === 'interact' ? { type: 'interact', targetId: s.targetId }
                    : s.kind === 'signal' ? { type: 'signal', key: s.key, count: s.count }
                      : { type: 'flag:set', key: '' },
            ctx, QUEST_DEFS);
        }
      }
      expect(getQuestStatus(j, def.id), def.id).toBe('completed');
    }
  });
});

describe('dialogue', () => {
  const run = (graphId: string, ctx = makeCtx(), j = createQuestJournal()) => {
    const actions: string[] = [];
    const r = new DialogueRunner(DIALOGUES[graphId], {
      journal: j, defs: QUEST_DEFS, getContext: () => ctx, onQuestUpdates: () => {}, onAction: (a) => actions.push(a.actionType + ':' + a.key),
    });
    r.start();
    return { r, j, actions };
  };

  it('branches on flags: the elder introduces himself only once', () => {
    const { r, j } = run('elder_thanh_van');
    expect(r.currentNode?.id).toBe('intro1');
    r.advance();
    r.selectChoice('proud');
    expect(j.flags).toEqual(expect.arrayContaining(['elder_met', 'tinh_cach_ngao']));
    expect(run('elder_thanh_van', makeCtx(), j).r.currentNode?.id).toBe('hub');
  });

  it('hides choices whose condition fails', () => {
    expect(run('wounded_cultivator', makeCtx({ pills: 0 })).r.getChoices().map((c) => c.id)).toEqual(['rob', 'leave']);
    expect(run('wounded_cultivator').r.selectChoice('nope')).toBe(false);
  });

  it('starts quests, records karma and hands game actions to the host', () => {
    const { r, j, actions } = run('wounded_cultivator');
    r.selectChoice('save');
    expect(j.flags).toContain('karma_good');
    expect(getQuestStatus(j, 'enc_ban_do')).toBe('active');
    expect(actions).toEqual(['Custom:take_pill']);
  });

  it('imports graphs exported by the C# editor', () => {
    const g = importCSharpDialogueGraph(JSON.stringify({
      GraphId: 'g', EntryNodeId: 's',
      Nodes: [
        { Id: 's', Type: 0, NextNodeId: 'c' },
        { Id: 'c', Type: 2, SpeakerKey: 'npc', TextKey: 'hi', Choices: [{ Id: 'x', TextKey: 'hi', TargetNodeId: 'e', Conditions: [] }] },
        { Id: 'e', Type: 5 },
      ],
      Localization: { vi: { npc: 'Trưởng Lão', hi: 'Chào' }, en: { hi: 'Hello' } },
    }));
    expect(validateDialogueGraph(g, {})).toEqual([]);
    expect(g.nodes[1].text).toEqual({ vi: 'Chào', en: 'Hello' });
  });
});

describe('save V3 and the dungeon run', () => {
  it('migrates V2: veterans keep all keys and heroes, the dungeon step survives', () => {
    const p = createInitialPlayerState('KiemTu', 'tu_la');
    p.level = 6;
    const quest = createInitialQuestState();
    onTalkToElder(quest);
    const v3 = deserializeSaveV3(serializeSaveV2(1, { player: p, quest }))!;
    expect(v3.version).toBe(3);
    expect(v3.quest.step).toBe('clear_corridor');
    expect(v3.progress.unlockedInputs).toHaveLength(4);
    expect(v3.progress.lockedHeroes).toEqual([]);
    expect(getQuestStatus(v3.progress.journal, 'main_nhap_mon')).toBe('completed');
  });

  it('round-trips progress and drops hostile or unknown data', () => {
    const player = createInitialPlayerState('KiemTu', 'tu_la');
    const progress = createNewGameProgress(['AnhTu']);
    startQuest(progress.journal, 'side_linh_thao', makeCtx(), QUEST_DEFS);
    addItem(progress.inventory, 'linh_thao', 4);
    const raw = serializeSaveV3(2, { player, quest: createInitialQuestState(), progress });
    expect(deserializeSaveV3(raw)!.progress).toEqual(progress);

    const evil = JSON.parse(raw);
    evil.progress.journal.quests.hacked = { status: 'active' };
    evil.progress.journal.quests.side_linh_thao.objectiveIndex = 99;
    evil.progress.journal.flags = ['<img src=x onerror=alert(1)>', 'ok', 7];
    evil.progress.inventory.items = { linh_thao: 'NaN', evil: 5 };
    evil.progress.lockedHeroes = ['<b>', 'AnhTu'];
    const clean = deserializeSaveV3(JSON.stringify(evil))!.progress;
    expect(Object.keys(clean.journal.quests)).toEqual(['side_linh_thao']);
    expect(clean.journal.quests.side_linh_thao.objectiveIndex).toBe(1);
    expect(clean.journal.flags).toEqual(['ok']);
    expect(clean.inventory.items).toEqual({});
    expect(clean.lockedHeroes).toEqual(['AnhTu']);
  });

  it('runs the old six steps from bus events and ignores open-world kills (B4)', () => {
    const s = createInitialQuestState(2, true);
    expect(applyDungeonRunEvent(s, kill({ isBoss: true }))).toBeNull();
    expect(s.step).toBe('clear_corridor');
    applyDungeonRunEvent(s, kill({ mapId: 3 }));
    applyDungeonRunEvent(s, kill({ mapId: 3 }));
    expect(s.step).toBe('find_key');
    applyDungeonRunEvent(s, { type: 'dungeon:key_collected' });
    expect(s.step).toBe('enter_boss_arena');
    applyDungeonRunEvent(s, { type: 'dungeon:gate_unlocked' });
    expect(s.step).toBe('defeat_boss');
    expect(applyDungeonRunEvent(s, kill({ mapId: 3, isBoss: true, name: 'Ma Đế' }))).toContain('Ma Đế');
    expect(s.step).toBe('victory');
  });
});
