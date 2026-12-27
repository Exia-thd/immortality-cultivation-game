import type { OpenWorldRegionId } from '../openWorldGenerator';
import type { Deed } from './deeds';
import type { EnemyKind, HeroClassId, RealmIndex } from '../types';

/** Inline bilingual text. Quest & dialogue data never holds HTML: the UI renders it with textContent. */
export interface L10n {
  vi: string;
  en: string;
}

export type QuestType = 'main' | 'side' | 'bounty' | 'encounter' | 'companion';
export type QuestStatus = 'not_started' | 'active' | 'completed' | 'failed';

export type ItemId = 'linh_thao' | 'thiet_khoang' | 'yeu_dan_ha' | 'huyet_tinh' | 'bia_da_manh' | 'tien_thao';

export interface InventoryState {
  items: Partial<Record<ItemId, number>>;
}

export type ObjectiveSpec =
  | { kind: 'kill'; count: number; enemyKind?: EnemyKind; zoneId?: OpenWorldRegionId; tag?: string; /** Name of the single foe a `nemesis:` tag places at the marker. */ foe?: L10n }
  | { kind: 'talk'; npcId: string }
  | { kind: 'collect'; itemId: ItemId; count: number }
  | { kind: 'reach'; zoneId: OpenWorldRegionId; x: number; z: number; radius: number }
  | { kind: 'interact'; targetId: string; /** What stands at the marker for `clue:` targets. */ prop?: 'clue' | 'incense' }
  | { kind: 'realm'; minRealm: RealmIndex }
  | { kind: 'flag'; key: string }
  /** Generic counter for gameplay signals such as `skill:hit` or `mechanic:<id>`. */
  | { kind: 'signal'; key: string; count: number };

export interface QuestObjective {
  id: string;
  text: L10n;
  spec: ObjectiveSpec;
  /** Where the tracker should point the player when the spec itself has no position. */
  marker?: { zoneId: OpenWorldRegionId; x: number; z: number };
  /** Said by the person of a `talk` objective at the moment it is fulfilled. */
  speech?: readonly L10n[];
  /** More of it, depending on what the player did before. */
  speechIf?: ReadonlyArray<{ when: readonly ConditionRule[]; lines: readonly L10n[] }>;
  /** What has to be done in the world; the spec then counts it under `deedKey`. */
  deed?: Deed;
  /** A question somebody asks. The answer is kept as the flag `<key of the spec>=<id of the option>`. */
  choice?: QuestChoice;
  /** Key groups opened as soon as this objective is finished. */
  unlocksOnDone?: InputGroup[];
}

export interface QuestChoice {
  npcId: string;
  ask: L10n;
  options: ReadonlyArray<{ id: string; text: L10n; reply: L10n; /** Counted in `journal.numbers.nhan_tam`. */ kind?: boolean }>;
}

export interface QuestReward {
  xp?: number;
  spiritStones?: number;
  pills?: number;
  items?: Array<{ itemId: ItemId; count: number }>;
  unlockHero?: HeroClassId;
  unlockInputs?: InputGroup[];
  setFlags?: string[];
  startQuest?: string;
  /** Counters in `journal.numbers`, e.g. how far a villager's stories have come. */
  addNumbers?: ReadonlyArray<{ key: string; by: number }>;
}

export interface QuestDef {
  id: string;
  type: QuestType;
  title: L10n;
  summary: L10n;
  giverNpcId?: string;
  zoneId?: OpenWorldRegionId;
  prerequisites: ConditionRule[];
  /** Completed strictly in order. */
  objectives: QuestObjective[];
  rewards: QuestReward;
  timeLimitSeconds?: number;
  repeatable?: { cooldownSeconds: number };
  /** Leaves the journal once completed; a counter remembers it instead. Keeps saves small. */
  transient?: boolean;
}

export interface QuestRuntime {
  questId: string;
  status: QuestStatus;
  objectiveIndex: number;
  progress: Record<string, number>;
  startedAt: number;
  completedAt?: number;
  pinned: boolean;
}

export interface QuestJournal {
  quests: Record<string, QuestRuntime>;
  flags: string[];
  numbers: Record<string, number>;
}

export type ConditionOperator =
  | 'Equals'
  | 'NotEquals'
  | 'GreaterOrEqual'
  | 'LessOrEqual'
  | 'HasFlag'
  | 'NotFlag'
  /** key = quest id, expectedValue = QuestStatus | 'available' */
  | 'QuestIs'
  /** key = quest id, expectedValue = id of the objective the player is currently on */
  | 'QuestStep';

export interface ConditionRule {
  key: string;
  operator: ConditionOperator;
  expectedValue?: string;
}

/** Key groups that open up as the tutorial quest progresses. Movement, LMB, dodge and E are always on. */
export type InputGroup = 'skills' | 'ultimate' | 'mastery' | 'party';
export const ALL_INPUT_GROUPS: readonly InputGroup[] = ['skills', 'ultimate', 'mastery', 'party'];

export type GameEvent =
  | { type: 'enemy:defeated'; enemyKind: EnemyKind; name: string; isBoss: boolean; zoneId?: OpenWorldRegionId; mapId: number; tag?: string }
  | { type: 'npc:talked'; npcId: string }
  | { type: 'item:collected'; itemId: ItemId; count: number }
  | { type: 'interact'; targetId: string }
  | { type: 'player:moved'; zoneId: OpenWorldRegionId; x: number; z: number }
  | { type: 'realm:reached'; realmIndex: RealmIndex }
  | { type: 'flag:set'; key: string }
  | { type: 'signal'; key: string; count: number }
  | { type: 'dungeon:key_collected' }
  | { type: 'dungeon:gate_unlocked' };

export interface QuestContext {
  /** Play time in seconds; drives time limits and cooldowns. */
  now: number;
  realmIndex: RealmIndex;
  level: number;
  pills: number;
  /** Mutated when a `collect` objective hands its items over. */
  inventory: InventoryState;
}

export type QuestUpdate =
  | { kind: 'started'; questId: string }
  | { kind: 'progress'; questId: string; objectiveId: string; current: number; target: number }
  | { kind: 'objective_done'; questId: string; objectiveId: string }
  | { kind: 'completed'; questId: string; rewards: QuestReward }
  | { kind: 'failed'; questId: string };
