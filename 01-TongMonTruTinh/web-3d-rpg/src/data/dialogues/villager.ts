import type { DialogueGraph, DialogueNode } from '../../core/quest/dialogue';
import type { L10n, QuestChoice, QuestJournal } from '../../core/quest/questTypes';
import { CHAPTERS_PER_STORY } from '../quests/village/stories';
import { nextVillageQuest, progressKey } from '../quests/village/generator';
import type { VillagerSpec } from '../quests/village/villagers';

const t = (vi: string, en: string): L10n => ({ vi, en });
const END: DialogueNode = { id: 'end', type: 'End' };

/** What a villager says right now, worked out from how far their stories have come. */
export function createVillagerDialogue(npc: VillagerSpec, journal: QuestJournal): DialogueGraph {
  const speaker: L10n = t(`${npc.name.vi} · ${npc.title.vi}`, `${npc.name.en} · ${npc.title.en}`);
  const say = (id: string, text: L10n, nextNodeId: string): DialogueNode => ({ id, type: 'Speech', speaker, text, nextNodeId });
  const graph = (entryNodeId: string, ...nodes: DialogueNode[]): DialogueGraph => ({ graphId: npc.dialogueId, entryNodeId, nodes: [...nodes, END] });

  const done = journal.numbers[progressKey(npc)] ?? 0;
  const quest = nextVillageQuest(npc, journal.numbers);
  if (!quest) {
    return graph('rest', say('rest', t('Chuyện của ta kể hết cho ngươi rồi. Giờ tới lượt ta đi kể chuyện về ngươi.', 'You have heard all my stories. Now it is my turn to tell stories about you.'), 'end'));
  }
  if (journal.quests[quest.id]?.status === 'active') {
    const step = quest.objectives[journal.quests[quest.id].objectiveIndex];
    return graph('wait', say('wait', t(`Việc ta nhờ thế nào rồi? ${step.text.vi}.`, `How is the matter I asked of you? ${step.text.en}.`), 'end'));
  }
  const newStory = done % CHAPTERS_PER_STORY === 0;
  const storiesTold = Math.floor(done / CHAPTERS_PER_STORY);
  const opening = storiesTold === 0 ? npc.greeting : t('Lại là ngươi, may quá. Ta còn một chuyện nữa chưa kể với ai.', 'You again, thank goodness. There is another matter I have told nobody.');
  return graph(
    newStory ? 'hello' : 'offer',
    ...(newStory ? [say('hello', opening, 'offer')] : []),
    {
      id: 'offer',
      type: 'Choice',
      speaker,
      text: quest.summary,
      choices: [
        { id: 'accept', text: t('Được, để ta lo.', 'Leave it to me.'), targetNodeId: 'start_quest' },
        { id: 'later', text: t('Để sau.', 'Maybe later.'), targetNodeId: 'end' },
      ],
    },
    { id: 'start_quest', type: 'EventAction', actions: [{ actionType: 'StartQuest', key: quest.id }], nextNodeId: 'end' }
  );
}

/** Asks a question of the story first; the answer stays in the journal as a flag. */
export function withChoice(graph: DialogueGraph, speaker: L10n, key: string, choice: QuestChoice): DialogueGraph {
  return {
    ...graph,
    entryNodeId: 'ask',
    nodes: [
      { id: 'ask', type: 'Choice', speaker, text: choice.ask, choices: choice.options.map((o) => ({ id: o.id, text: o.text, targetNodeId: `do_${o.id}` })) },
      ...choice.options.flatMap((o): DialogueNode[] => [
        {
          id: `do_${o.id}`,
          type: 'EventAction',
          actions: [
            { actionType: 'SetFlag', key },
            { actionType: 'SetFlag', key: `${key}=${o.id}` },
            ...(o.kind ? [{ actionType: 'AddNumber' as const, key: 'nhan_tam', value: '1' }] : []),
          ],
          nextNodeId: `re_${o.id}`,
        },
        { id: `re_${o.id}`, type: 'Speech', speaker, text: o.reply, nextNodeId: 'end_choice' },
      ]),
      { id: 'end_choice', type: 'End' },
      ...graph.nodes,
    ],
  };
}

/** Puts what the person says about finished business in front of whatever they would say anyway. */
export function withPrelude(graph: DialogueGraph, speaker: L10n, lines: readonly L10n[]): DialogueGraph {
  if (lines.length === 0) return graph;
  return {
    ...graph,
    entryNodeId: 'pre0',
    nodes: [
      ...lines.map((text, i): DialogueNode => ({
        id: `pre${i}`,
        type: 'Speech',
        speaker,
        text,
        nextNodeId: i + 1 < lines.length ? `pre${i + 1}` : graph.entryNodeId,
      })),
      ...graph.nodes,
    ],
  };
}

