import { completeQuest, evaluateCondition, failQuest, QuestDefMap, setFlag, startQuest } from './questEngine';
import { ConditionOperator, ConditionRule, L10n, QuestContext, QuestJournal, QuestUpdate } from './questTypes';

/** TypeScript port of 04-EventGraphDialogueEngine (GraphModels.cs + DialogueRunner.cs). */
export type DialogueNodeType = 'Start' | 'Speech' | 'Choice' | 'ConditionBranch' | 'EventAction' | 'End';

export type StateActionType =
  | 'SetFlag'
  | 'ClearFlag'
  | 'SetNumber'
  | 'AddNumber'
  | 'StartQuest'
  | 'CompleteQuest'
  | 'FailQuest'
  // Game-side actions; the runner hands them to `onAction`.
  | 'OpenShop'
  | 'OpenBreakthrough'
  | 'GiveReward'
  | 'Custom';

export interface StateAction {
  actionType: StateActionType;
  key: string;
  value?: string;
}

export interface DialogueChoice {
  id: string;
  text: L10n;
  targetNodeId: string;
  conditions?: ConditionRule[];
}

export interface DialogueNode {
  id: string;
  type: DialogueNodeType;
  speaker?: L10n;
  text?: L10n;
  nextNodeId?: string;
  trueNodeId?: string;
  falseNodeId?: string;
  choices?: DialogueChoice[];
  conditions?: ConditionRule[];
  actions?: StateAction[];
}

export interface DialogueGraph {
  graphId: string;
  entryNodeId: string;
  nodes: DialogueNode[];
}

const MAX_AUTO_ADVANCE_HOPS = 32;

export interface DialogueHooks {
  journal: QuestJournal;
  getContext: () => QuestContext;
  defs: QuestDefMap;
  onQuestUpdates: (updates: QuestUpdate[]) => void;
  onAction: (action: StateAction) => void;
}

export class DialogueRunner {
  private readonly nodes: Map<string, DialogueNode>;
  private node: DialogueNode | null = null;

  constructor(private readonly graph: DialogueGraph, private readonly hooks: DialogueHooks) {
    this.nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  }

  get currentNode(): DialogueNode | null {
    return this.node;
  }

  get isFinished(): boolean {
    return this.node === null || this.node.type === 'End';
  }

  start(): void {
    this.moveTo(this.graph.entryNodeId);
  }

  getChoices(): DialogueChoice[] {
    return (this.node?.choices ?? []).filter((c) => this.passes(c.conditions));
  }

  advance(): boolean {
    if (!this.node || this.node.type === 'Choice' || this.node.type === 'End') return false;
    this.moveTo(this.node.nextNodeId);
    return this.node !== null;
  }

  selectChoice(choiceId: string): boolean {
    if (this.node?.type !== 'Choice') return false;
    const choice = this.getChoices().find((c) => c.id === choiceId);
    if (!choice) return false;
    this.moveTo(choice.targetNodeId);
    return true;
  }

  private passes(rules: ConditionRule[] | undefined): boolean {
    const { journal, defs, getContext } = this.hooks;
    return (rules ?? []).every((r) => evaluateCondition(r, journal, getContext(), defs));
  }

  private moveTo(id: string | undefined): void {
    let next = id;
    for (let hop = 0; hop < MAX_AUTO_ADVANCE_HOPS; hop++) {
      this.node = (next && this.nodes.get(next)) || null;
      if (!this.node) return;
      if (this.node.type === 'Start') {
        next = this.node.nextNodeId;
      } else if (this.node.type === 'EventAction') {
        for (const a of this.node.actions ?? []) this.apply(a);
        next = this.node.nextNodeId;
      } else if (this.node.type === 'ConditionBranch') {
        next = this.passes(this.node.conditions) ? this.node.trueNodeId : this.node.falseNodeId;
      } else {
        return;
      }
    }
    this.node = null; // Cyclic graph without a visible node: end instead of hanging.
  }

  private apply(action: StateAction): void {
    const { journal, defs, getContext, onQuestUpdates, onAction } = this.hooks;
    switch (action.actionType) {
      case 'SetFlag':
        setFlag(journal, action.key);
        return;
      case 'ClearFlag':
        journal.flags = journal.flags.filter((f) => f !== action.key);
        return;
      case 'SetNumber':
        journal.numbers[action.key] = Number(action.value) || 0;
        return;
      case 'AddNumber':
        journal.numbers[action.key] = (journal.numbers[action.key] ?? 0) + (Number(action.value) || 0);
        return;
      case 'StartQuest':
        onQuestUpdates(startQuest(journal, action.key, getContext(), defs));
        return;
      case 'CompleteQuest':
        onQuestUpdates(completeQuest(journal, action.key, getContext(), defs));
        return;
      case 'FailQuest':
        onQuestUpdates(failQuest(journal, action.key, getContext()));
        return;
      default:
        onAction(action);
    }
  }
}

/** Returns human-readable problems (dangling links, unknown quests, unreachable text). Empty = valid. */
export function validateDialogueGraph(graph: DialogueGraph, defs: QuestDefMap): string[] {
  const ids = new Set(graph.nodes.map((n) => n.id));
  const problems: string[] = [];
  const link = (from: string, to: string | undefined, required: boolean) => {
    if (to === undefined ? required : !ids.has(to)) problems.push(`${graph.graphId}/${from} -> ${to ?? '(missing)'}`);
  };
  if (ids.size !== graph.nodes.length) problems.push(`${graph.graphId}: duplicate node id`);
  link('entry', graph.entryNodeId, true);
  for (const n of graph.nodes) {
    link(n.id, n.nextNodeId, n.type === 'Start' || n.type === 'EventAction' || n.type === 'Speech');
    link(n.id, n.trueNodeId, n.type === 'ConditionBranch');
    link(n.id, n.falseNodeId, n.type === 'ConditionBranch');
    if (n.type === 'Choice' && !n.choices?.some((c) => !c.conditions?.length)) {
      problems.push(`${graph.graphId}/${n.id}: every choice is conditional, player could get stuck`);
    }
    for (const c of n.choices ?? []) link(`${n.id}#${c.id}`, c.targetNodeId, true);
    const rules = [...(n.conditions ?? []), ...(n.choices ?? []).flatMap((c) => c.conditions ?? [])];
    for (const r of rules) {
      if ((r.operator === 'QuestIs' || r.operator === 'QuestStep') && !defs[r.key]) {
        problems.push(`${graph.graphId}/${n.id}: unknown quest ${r.key}`);
      }
    }
    for (const a of n.actions ?? []) {
      if (/Quest$/.test(a.actionType) && !defs[a.key]) problems.push(`${graph.graphId}/${n.id}: unknown quest ${a.key}`);
    }
  }
  return problems;
}

const CS_NODE_TYPES: DialogueNodeType[] = ['Start', 'Speech', 'Choice', 'ConditionBranch', 'EventAction', 'End'];
const CS_OPERATORS: ConditionOperator[] = ['Equals', 'NotEquals', 'GreaterOrEqual', 'LessOrEqual', 'HasFlag'];
const CS_ACTIONS: StateActionType[] = [
  'SetFlag', 'ClearFlag', 'SetNumber', 'AddNumber', 'StartQuest', 'CompleteQuest', 'FailQuest',
];

/** Converts JSON exported by the WPF node editor (PascalCase keys, numeric enums, string tables). */
export function importCSharpDialogueGraph(json: string): DialogueGraph {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const raw = JSON.parse(json) as any;
  const pick = <T extends string>(table: readonly T[], v: unknown): T =>
    (typeof v === 'number' ? table[v] : (v as T)) as T;
  const loc = (key: string): L10n => ({
    vi: raw.Localization?.vi?.[key] ?? key,
    en: raw.Localization?.en?.[key] ?? raw.Localization?.vi?.[key] ?? key,
  });
  const rules = (list: any[] = []): ConditionRule[] =>
    list.map((r) => ({ key: r.Key, operator: pick(CS_OPERATORS, r.Operator), expectedValue: r.ExpectedValue }));
  return {
    graphId: raw.GraphId,
    entryNodeId: raw.EntryNodeId,
    nodes: (raw.Nodes as any[]).map((n) => ({
      id: n.Id,
      type: pick(CS_NODE_TYPES, n.Type),
      speaker: loc(n.SpeakerKey ?? ''),
      text: loc(n.TextKey ?? ''),
      nextNodeId: n.NextNodeId ?? undefined,
      trueNodeId: n.TrueNodeId ?? undefined,
      falseNodeId: n.FalseNodeId ?? undefined,
      conditions: rules(n.Conditions),
      choices: (n.Choices ?? []).map((c: any) => ({
        id: c.Id,
        text: loc(c.TextKey),
        targetNodeId: c.TargetNodeId ?? '',
        conditions: rules(c.Conditions),
      })),
      actions: (n.Actions ?? []).map((a: any) => ({
        actionType: pick(CS_ACTIONS, a.ActionType),
        key: a.Key,
        value: a.Value,
      })),
    })),
  };
}
