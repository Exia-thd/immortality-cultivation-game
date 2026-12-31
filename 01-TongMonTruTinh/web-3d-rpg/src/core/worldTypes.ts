import type { LevelBand } from './enemyScaling';
import {
  AltarBuffKind,
  BoxCollider2D,
  DifficultyId,
  EliteAffix,
  EnemyKind,
  HazardKind,
  LayoutArchetypeId,
  MonsterModelKey,
} from './types';
import { type BiomeTheme } from '../data/dungeon/biomes';

export type RoomRole =
  | 'hub'
  | 'combat'
  | 'bridge'
  | 'sanctum'
  | 'side_treasure'
  | 'miniboss'
  | 'rest'
  | 'boss';

export interface RoomDef {
  id: string;
  role: RoomRole;
  txMin: number;
  txMax: number;
  tzMin: number;
  tzMax: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  hasCenterPit?: boolean;
  /** Floor tiles; chambers are not always full rectangles. */
  tiles: Array<{ tx: number; tz: number }>;
  pillars: Array<{ x: number; z: number }>;
}

export interface WallSegment {
  x: number;
  z: number;
  rotY: number;
  kind: 'wall' | 'wall_arched' | 'wall_cracked' | 'wall_doorway' | 'wall_gated';
  isOuter: boolean;
}

export interface ChestBlueprint {
  id: string;
  label: string;
  x: number;
  z: number;
  rotY: number;
  isGold: boolean;
  grantsKey: boolean;
  stoneReward: number;
  pillReward: number;
  /** Off the minimap and without the usual campfire. */
  hidden?: boolean;
}

export interface HazardBlueprint {
  id: string;
  kind: HazardKind;
  x: number;
  z: number;
  radius: number;
  period: number;
  phase: number;
  damage: number;
}

export interface ShrineBlueprint {
  id: string;
  x: number;
  z: number;
}

export interface AltarBlueprint {
  id: string;
  buffKind: AltarBuffKind;
  label: string;
  x: number;
  z: number;
}

export interface DestructibleBlueprint {
  id: string;
  propKey: 'crates_stacked' | 'barrel_large_decorated';
  x: number;
  z: number;
  rotY: number;
  stoneReward: number;
}

export interface EnemySpawnBlueprint {
  id: string;
  kind: EnemyKind;
  zone: 'corridor' | 'hall' | 'boss';
  x: number;
  z: number;
  eliteAffix?: EliteAffix;
  customName?: string;
  modelKeyOverride?: MonsterModelKey;
  /** Level range this foe follows the player through; both ends equal for a fixed level. */
  band: LevelBand;
  /** On top of what `enemyStats` gives at that level. */
  hpScale: number;
  atkScale: number;
  speedScale: number;
  cooldownScale: number;
  /** Spirit stones only. */
  rewardScale: number;
  xpScale?: number;
  /** Radius of a sentry's round; everybody else just shifts about. */
  patrolRadius?: number;
  /** Lies in wait: not in the world until its camp calls it. */
  held?: boolean;
  /** Size next to its kin. */
  bulk?: number;
}

export interface DungeonBlueprint {
  mapId: number;
  difficulty: DifficultyId;
  layout: LayoutArchetypeId;
  layoutName: string;
  biome: BiomeTheme;
  rooms: RoomDef[];
  wallSegments: WallSegment[];
  colliders: BoxCollider2D[];
  chests: ChestBlueprint[];
  hazards: HazardBlueprint[];
  shrines: ShrineBlueprint[];
  altars: AltarBlueprint[];
  destructibles: DestructibleBlueprint[];
  enemySpawns: EnemySpawnBlueprint[];
  playerSpawn: { x: number; z: number };
  elderPos: { x: number; z: number };
  bossGatePos: { x: number; z: number };
  bossGateRotY: number;
  bossBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  bossArenaMinZ: number;
  bossArenaMaxZ: number;
  portalPos: { x: number; z: number };
  corridorKillTarget: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
