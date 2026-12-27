import { describe, expect, it } from 'vitest';
import { GameEventBus } from '../src/core/quest/eventBus';
import { DialogueRunner, validateDialogueGraph } from '../src/core/quest/dialogue';
import { deedCount } from '../src/core/quest/deeds';
import { createQuestJournal, createInventory, handleQuestEvent, startQuest } from '../src/core/quest/questEngine';
import type { GameEvent, QuestContext, QuestDef, QuestObjective } from '../src/core/quest/questTypes';
import { getWildPaths, getZoneVillages } from '../src/core/wilds';
import { getZoneResidents } from '../src/data/quests/village/residents';
import { getZoneTerrainHeight, OPEN_WORLD_REGIONS, OPEN_ZONE_PLAYABLE_RADIUS, WATER_LEVEL } from '../src/core/openWorldGenerator';
import { createNewGameProgress, sanitizeQuestProgress } from '../src/core/saveSystem';
import { createInitialPlayerState } from '../src/core/combatMath';
import { createVillagerDialogue, withChoice } from '../src/data/dialogues/villager';
import { MAIN_STORY } from '../src/data/quests/mainStory';
import { NPCS } from '../src/data/quests/npcs';
import { QUEST_DEFS } from '../src/data/quests/quests';
import { STORY_THEMES } from '../src/data/quests/village/stories';
import { beatChoice, getVillageQuest, progressKey, QUESTS_PER_VILLAGER, themeIndexOf, VILLAGE_QUEST_COUNT, villageQuestId } from '../src/data/quests/village/generator';
import { CAMP_INDEX, findVillager, getZoneVillagers } from '../src/data/quests/village/villagers';
import { firstPortalTo, objectivePlace, QuestOrchestrator } from '../src/game/questOrchestrator';

const villagers = OPEN_WORLD_REGIONS.flatMap((r) => getZoneVillagers(r.id));
const ctx = (over: Partial<QuestContext> = {}): QuestContext => ({ now: 0, realmIndex: 7, level: 99, pills: 0, inventory: createInventory(), ...over });

/** The event that fulfils an objective. */
function eventFor(o: QuestObjective, c: QuestContext): GameEvent {
  const s = o.spec;
  if (s.kind === 'collect') c.inventory.items[s.itemId] = (c.inventory.items[s.itemId] ?? 0) + s.count;
  if (s.kind === 'talk') return { type: 'npc:talked', npcId: s.npcId };
  if (s.kind === 'interact') return { type: 'interact', targetId: s.targetId };
  if (s.kind === 'flag') return { type: 'flag:set', key: s.key };
  if (s.kind === 'signal') return { type: 'signal', key: s.key, count: s.count };
  if (s.kind === 'kill') return { type: 'enemy:defeated', enemyKind: 'goblin', name: '', isBoss: false, mapId: 0, zoneId: s.zoneId, tag: s.tag };
  return { type: 'flag:set', key: '' };
}

function expectReachable(def: QuestDef): void {
  for (const o of def.objectives) {
    const at = objectivePlace(o);
    if (!at) {
      expect(['realm', 'signal'], `${def.id}/${o.id}`).toContain(o.spec.kind);
      continue;
    }
    if (o.spec.kind === 'talk') continue;
    expect(Math.hypot(at.x, at.z), def.id).toBeLessThan(OPEN_ZONE_PLAYABLE_RADIUS - 50);
    expect(getZoneTerrainHeight(at.zoneId, at.x, at.z), `${def.id}/${o.id} is under water`).toBeGreaterThan(-0.5);
  }
}

describe('village quests', () => {
  it('offers more than ten thousand of them, every one valid, dry and fully told', () => {
    expect(VILLAGE_QUEST_COUNT).toBeGreaterThanOrEqual(10_000);
    const ids = new Set<string>();
    const problems: string[] = [];
    for (const npc of villagers) {
      for (let n = 0; n < QUESTS_PER_VILLAGER; n++) {
        const id = villageQuestId(npc, n);
        const def = QUEST_DEFS[id];
        ids.add(def.id);
        if (def.type !== 'side' || def.giverNpcId !== npc.id) problems.push(id);
        const texts = [def.title, def.summary, ...def.objectives.flatMap((o) => [o.text, ...(o.speech ?? [])])];
        for (const text of texts) if (!text.vi || !text.en || /[{}]|undefined/.test(text.vi + text.en)) problems.push(`${id}: ${text.vi} | ${text.en}`);
        const at = objectivePlace(def.objectives[0])!;
        if (at.zoneId !== npc.zoneId || getZoneTerrainHeight(at.zoneId, at.x, at.z) < -0.5) problems.push(`${id}: bad place`);
        const first = def.objectives[0].spec;
        if (first.kind === 'talk' && (first.npcId === npc.id || !findVillager(first.npcId))) problems.push(`${id}: visits nobody`);
      }
    }
    expect(problems.slice(0, 5)).toEqual([]);
    expect(ids.size).toBe(VILLAGE_QUEST_COUNT);
  }, 60_000);

  it('never tells the same chain of chapters twice in a zone, nor more than six times in the world', () => {
    const chains = new Set<string>();
    const tellers = new Map<string, number>();
    for (const npc of villagers) {
      const themes = new Set<number>();
      for (let s = 0; s < STORY_THEMES.length; s++) {
        const theme = themeIndexOf(npc, s);
        themes.add(theme);
        const chain = `${theme}:${beatChoice(npc, theme).join('')}`;
        chains.add(`${npc.zoneId}:${chain}`);
        tellers.set(chain, (tellers.get(chain) ?? 0) + 1);
      }
      expect(themes.size).toBe(STORY_THEMES.length);
    }
    expect(chains.size).toBe(villagers.length * STORY_THEMES.length);
    expect(Math.max(...tellers.values())).toBeLessThanOrEqual(6);
    expect(new Set(villagers.map((v) => v.name.vi)).size).toBe(villagers.length);
  });

  it('knows only the ids the game writes itself', () => {
    for (const id of ['vq:0.0.0:70', 'vq:0.0.0:07', 'vq:18.0.0:1', 'vq:0.0.3:1', 'vq:x', 'constructor', '__proto__']) expect(QUEST_DEFS[id], id).toBeUndefined();
    expect(getVillageQuest('vq:0.0.0:7')?.id).toBe('vq:0.0.0:7');
  });

  it('plays all stories of one villager in order and leaves only a counter behind', () => {
    const npc = villagers[40];
    const j = createQuestJournal();
    const c = ctx();
    for (let n = 0; n < QUESTS_PER_VILLAGER; n++) {
      const graph = createVillagerDialogue(npc, j);
      expect(validateDialogueGraph(graph, QUEST_DEFS)).toEqual([]);
      const run = new DialogueRunner(graph, { journal: j, defs: QUEST_DEFS, getContext: () => c, onQuestUpdates: () => {}, onAction: () => {} });
      run.start();
      if (run.currentNode?.type === 'Speech') run.advance();
      expect(run.selectChoice('accept')).toBe(true);
      const def = QUEST_DEFS[villageQuestId(npc, n)];
      expect(startQuest(j, def.id, c, QUEST_DEFS), 'cannot be taken twice').toEqual([]);
      for (const o of def.objectives) {
        const times = o.spec.kind === 'kill' ? o.spec.count : 1;
        const event = eventFor(o, c);
        for (let i = 0; i < times; i++) handleQuestEvent(j, event, c, QUEST_DEFS);
      }
      expect(j.numbers[progressKey(npc)]).toBe(n + 1);
    }
    expect(j.quests).toEqual({});
    expect(createVillagerDialogue(npc, j).entryNodeId).toBe('rest');
  });

  it('keeps running village quests in the save and drops ones that cannot be', () => {
    const p = createNewGameProgress();
    for (const npc of villagers) {
      p.journal.numbers[progressKey(npc)] = 12;
      startQuest(p.journal, villageQuestId(npc, 12), ctx(), QUEST_DEFS);
    }
    const raw = JSON.stringify(p);
    expect(raw.length).toBeLessThan(140_000);
    expect(sanitizeQuestProgress(JSON.parse(raw))).toEqual(p);
    p.journal.numbers[progressKey(villagers[0])] = 20;
    expect(sanitizeQuestProgress(JSON.parse(JSON.stringify(p))).journal.quests[villageQuestId(villagers[0], 12)]).toBeUndefined();
  });
});

describe('settlements', () => {
  it('of the first six zones keep their places, people and ids, which saved games refer to', async () => {
    // Fingerprints taken before the far zones were added (commit 8ef9a14).
    const digest = async (x: unknown): Promise<string> => {
      const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(JSON.stringify(x)));
      return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 12);
    };
    const now = await Promise.all(
      OPEN_WORLD_REGIONS.slice(0, 6).map(async (r) => [r.id, await digest(getZoneVillages(r.id)), await digest(getZoneVillagers(r.id))]),
    );
    expect(now).toEqual([
      ['sanctuary', 'f90839a53376', '1cf9326f3efb'],
      ['bamboo_forest', 'bbc4d0b67710', 'afc8759a0bd5'],
      ['peach_valley', '2b6badda7fa4', 'c97e4628bb99'],
      ['snow_peaks', 'caebafa0e646', 'dea23be2bcc5'],
      ['volcanic_basin', '3b19de7005d3', '1989c3af522f'],
      ['thunder_ruins', '1b81cfa84042', '12e6e1cdab9c'],
    ]);
  });

  it('put people with work in front of every arriving player, and residents around them', () => {
    for (const r of OPEN_WORLD_REGIONS) {
      const camp = getZoneVillagers(r.id).filter((v) => v.villageIndex === CAMP_INDEX);
      expect(camp).toHaveLength(3);
      for (const v of camp) expect(Math.hypot(v.x, v.z)).toBeLessThan(30);
      const residents = getZoneResidents(r.id);
      expect(residents.length).toBeGreaterThan(60);
      expect(new Set(residents.map((p) => p.id)).size).toBe(residents.length);
      expect(new Set(residents.map((p) => p.modelKey)).size).toBeLessThanOrEqual(3);
    }
  });

  it('are joined by roads that never dip under water', () => {
    for (const r of OPEN_WORLD_REGIONS) {
      const wet: string[] = [];
      for (const path of getWildPaths(r.id)) {
        for (let i = 1; i < path.length; i++) {
          const [ax, az] = path[i - 1];
          const [bx, bz] = path[i];
          for (let t = 0; t <= 1; t += 0.05) {
            const x = ax + (bx - ax) * t;
            const z = az + (bz - az) * t;
            if (getZoneTerrainHeight(r.id, x, z) < WATER_LEVEL + 0.8) wet.push(`${r.id} ${x.toFixed()},${z.toFixed()}`);
          }
        }
      }
      expect(wet.slice(0, 3)).toEqual([]);
    }
  });
});

describe('main story', () => {
  it('is one unbroken yellow chain of 72 chapters with people and places that exist', () => {
    expect(MAIN_STORY).toHaveLength(72);
    MAIN_STORY.forEach((def, i) => {
      expect(def.type).toBe('main');
      expect(def.rewards.startQuest).toBe(MAIN_STORY[i + 1]?.id);
      expectReachable(def);
      for (const o of def.objectives) {
        if (o.spec.kind === 'talk') expect(o.spec.npcId === 'elder_thanh_van' || NPCS.some((n) => n.id === (o.spec as { npcId: string }).npcId) || findVillager(o.spec.npcId), def.id).toBeTruthy();
      }
    });
  });

  it('can be played from the first chapter to the last', () => {
    const j = createQuestJournal();
    const c = ctx();
    startQuest(j, MAIN_STORY[0].id, c, QUEST_DEFS);
    for (const def of MAIN_STORY) {
      expect(j.quests[def.id]?.status, def.id).toBe('active');
      for (const o of def.objectives) {
        if (o.spec.kind === 'realm') continue;
        const times = o.spec.kind === 'kill' ? o.spec.count : 1;
        if (o.spec.kind === 'flag') j.flags.push(o.spec.key);
        for (let i = 0; i < times; i++) handleQuestEvent(j, eventFor(o, c), c, QUEST_DEFS);
      }
      expect(j.quests[def.id].status, def.id).toBe('completed');
    }
    expect(j.flags).toContain('kiem_da_xong');
    expect(j.flags).toContain('muoi_hai_mui_khau');
  });

  it('points through the portals when the next step is in another zone', () => {
    for (const a of OPEN_WORLD_REGIONS) for (const b of OPEN_WORLD_REGIONS) if (a !== b) expect(firstPortalTo(a.id, b.id), `${a.id}->${b.id}`).not.toBeNull();
  });
});

describe('deeds', () => {
  const steps = MAIN_STORY.flatMap((d) => d.objectives);

  it('leave less than 45% of the main story to talking and looking', () => {
    const still = steps.filter((o) => o.choice || o.spec.kind === 'talk' || o.spec.kind === 'interact').length;
    expect(still / steps.length).toBeLessThan(0.45);
  });

  it('count under a key of their own and stay on dry ground', () => {
    const problems: string[] = [];
    const keys = new Set<string>();
    const side = villagers.flatMap((v) => Array.from({ length: 20 }, (_, n) => QUEST_DEFS[villageQuestId(v, n * 3)]));
    const kinds = new Set<string>();
    for (const def of [...MAIN_STORY, ...side]) {
      for (const o of def.objectives) {
        if (!o.deed) continue;
        kinds.add(`${def.type}:${o.deed.kind}`);
        const where = `${def.id}/${o.id}`;
        if (o.spec.kind !== 'signal' || o.spec.count !== deedCount(o.deed) || keys.has(o.spec.key)) problems.push(`${where}: key`);
        else keys.add(o.spec.key);
        const { zoneId, x, z } = o.marker!;
        const way = o.deed.kind === 'trail' ? o.deed.spots : o.deed.kind === 'walk' ? [{ x, z }, o.deed.to] : [{ x, z }];
        for (let i = 0; i < way.length; i++) {
          const next = way[Math.min(i + 1, way.length - 1)];
          for (const t of [0, 0.5]) if (getZoneTerrainHeight(zoneId, way[i].x + (next.x - way[i].x) * t, way[i].z + (next.z - way[i].z) * t) < WATER_LEVEL) problems.push(`${where}: wet`);
          if (Math.hypot(way[i].x, way[i].z) > OPEN_ZONE_PLAYABLE_RADIUS - 50) problems.push(`${where}: far out`);
        }
      }
    }
    expect(problems.slice(0, 8)).toEqual([]);
    expect([...kinds].sort()).toEqual(['main:guard', 'main:trail', 'main:walk', 'side:guard', 'side:trail', 'side:walk']);
  }, 60_000);

  it('ask questions whose answers are all heard again later', () => {
    const asked = MAIN_STORY.flatMap((d) => d.objectives.flatMap((o) => (o.choice && o.spec.kind === 'flag' ? o.choice.options.map((c) => `${(o.spec as { key: string }).key}=${c.id}`) : [])));
    const heard = steps.flatMap((o) => (o.speechIf ?? []).flatMap((s) => s.when.map((r) => r.key)));
    expect(asked.length).toBeGreaterThanOrEqual(16);
    expect(asked.filter((k) => !heard.includes(k))).toEqual([]);
    for (const o of steps) if (o.choice) expect(validateDialogueGraph(withChoice({ graphId: 'x', entryNodeId: 'end', nodes: [{ id: 'end', type: 'End' }] }, o.text, 'k', o.choice), QUEST_DEFS)).toEqual([]);
  });
});

describe('quest orchestrator', () => {
  const setup = () => {
    const bus = new GameEventBus();
    const player = createInitialPlayerState('KiemTu', 'tu_la');
    player.level = 30;
    player.realmIndex = 7;
    const quests = new QuestOrchestrator(bus, { getPlayer: () => player, getNow: () => 0, toast: () => {}, grantBasics: () => {}, onProgressChanged: () => {}, onAction: () => {} });
    return { bus, quests };
  };

  it('starts the new story for players who had finished the old one', () => {
    const { quests } = setup();
    const p = createNewGameProgress();
    for (const id of ['main_nhap_mon', 'main_thu_luyen']) p.journal.quests[id] = { questId: id, status: 'completed', objectiveIndex: QUEST_DEFS[id].objectives.length, progress: {}, startedAt: 0, pinned: false };
    quests.load(p);
    expect(quests.isActive('ms_1_1')).toBe(true);
  });

  it('opens Book Two for players who had finished Book One', () => {
    const { quests } = setup();
    const p = createNewGameProgress();
    for (const id of ['main_nhap_mon', 'main_thu_luyen', ...MAIN_STORY.slice(0, 36).map((d) => d.id)]) {
      p.journal.quests[id] = { questId: id, status: 'completed', objectiveIndex: QUEST_DEFS[id].objectives.length, progress: {}, startedAt: 0, pinned: false };
    }
    quests.load(p);
    expect(quests.isActive('ms_7_1')).toBe(true);
  });

  it('marks main quests yellow and village quests blue, and says goodbye before the next request', () => {
    const { bus, quests } = setup();
    quests.load(createNewGameProgress());
    const npc = getZoneVillagers('sanctuary')[4];
    expect(quests.npcBadge(npc.id)).toEqual({ kind: '!', type: 'side' });
    expect(quests.npcBadge('elder_thanh_van')).toEqual({ kind: '?', type: 'main' });
    const id = villageQuestId(npc, 0);
    quests.start(id);
    const colors = Object.fromEntries(quests.pinnedMarkers('sanctuary').map((m) => [m.questId, m.color]));
    expect(colors[id]).toBe('#38bdf8');
    expect(colors.main_nhap_mon).toBe('#facc15');
    const def = QUEST_DEFS[id];
    for (const o of def.objectives) for (let i = 0; i < (o.spec.kind === 'kill' ? o.spec.count : 1); i++) bus.emit(eventFor(o, quests.context()));
    expect(quests.hasSpeech(npc.id)).toBe(true);
    const run = quests.createDialogue(npc.dialogueId)!;
    run.start();
    expect(run.currentNode?.text).toEqual(def.objectives[1].speech![0]);
    run.advance();
    expect(run.currentNode?.type).toBe('Choice');
    expect(quests.villageQuestsDone()).toBe(1);
  });

  it('keeps a question open until it is answered, then lets the answer change what is said', () => {
    const { bus, quests } = setup();
    const p = createNewGameProgress();
    const def = QUEST_DEFS.ms_1_5;
    const at = def.objectives.findIndex((o) => o.choice);
    p.journal.quests[def.id] = { questId: def.id, status: 'active', objectiveIndex: at, progress: {}, startedAt: 0, pinned: true };
    quests.load(p);
    const elder = 'elder_thanh_van';
    expect(quests.npcBadge(elder)).toEqual({ kind: '?', type: 'main' });
    bus.emit({ type: 'npc:talked', npcId: elder });
    expect(quests.hasSpeech(elder)).toBe(true);
    const run = quests.createDialogue(elder)!;
    run.start();
    expect(run.currentNode?.text).toEqual(def.objectives[at].choice!.ask);
    expect(run.selectChoice('keep')).toBe(true);
    expect(run.currentNode?.type).toBe('Speech');
    expect(quests.progress.journal.numbers.nhan_tam).toBe(1);
    bus.emit({ type: 'player:moved', zoneId: 'sanctuary', x: 0, z: 0 });
    expect(quests.isActive(def.id)).toBe(false);
    const next = QUEST_DEFS.ms_1_6;
    const talk = next.objectives.findIndex((o) => o.speechIf);
    quests.progress.journal.quests[next.id].objectiveIndex = talk;
    bus.emit({ type: 'npc:talked', npcId: elder });
    const later = quests.createDialogue(elder)!;
    later.start();
    const said: unknown[] = [];
    for (let i = 0; i < 8 && later.currentNode?.type === 'Speech'; i++) {
      said.push(later.currentNode.text);
      later.advance();
    }
    const [tell, keep] = next.objectives[talk].speechIf!;
    expect(said).toContainEqual(keep.lines[0]);
    expect(said).not.toContainEqual(tell.lines[0]);
  });

  it('shows a newly accepted quest even when three are already followed', () => {
    const { quests } = setup();
    quests.load(createNewGameProgress());
    const ids = getZoneVillagers('sanctuary').slice(0, 5).map((n) => villageQuestId(n, 0));
    for (const id of ids) quests.start(id);
    const pinned = quests.activeQuests().filter((d) => quests.progress.journal.quests[d.id].pinned).map((d) => d.id);
    expect(pinned).toHaveLength(3);
    expect(pinned).toContain('main_nhap_mon');
    expect(pinned).toContain(ids[4]);
  });
});
