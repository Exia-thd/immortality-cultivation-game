import * as THREE from 'three';
import { DungeonBlueprint } from '../core/worldTypes';
import { OpenWorldRegionId, PortalCompassDir } from '../core/openWorldGenerator';
import { AltarBuffKind, BoxCollider2D, HazardKind, HeroGender } from '../core/types';
import { CharacterAnimator } from './animator';

export interface ElderInstance {
  id: string;
  name: string;
  title: string;
  gender: HeroGender;
  greeting: string;
  position: THREE.Vector3;
  root: THREE.Object3D;
  animator: CharacterAnimator;
  auraRing: THREE.Mesh;
}

export interface ChestInstance {
  id: string;
  label: string;
  position: THREE.Vector3;
  root: THREE.Object3D;
  lid: THREE.Object3D | null;
  glowMesh: THREE.Mesh;
  isGold: boolean;
  grantsKey: boolean;
  stoneReward: number;
  pillReward: number;
  opened: boolean;
  openProgress: number;
  sealedByIds?: string[];
  hidden?: boolean;
}

export interface WaypointInstance {
  id: string;
  regionId: string;
  name: string;
  position: THREE.Vector3;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  unlocked: boolean;
}

export interface ZonePortalInstance {
  id: string;
  toZone: OpenWorldRegionId;
  direction: PortalCompassDir;
  label: string;
  position: THREE.Vector3;
  arrivalPos: THREE.Vector3;
  colorHex: number;
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
}

export type TimeOfDayMode = 'day' | 'sunset' | 'night';

export type GraphicsQualityPreset = 'fast' | 'balanced' | 'ultra';

export interface ShrineInstance {
  id: string;
  position: THREE.Vector3;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  used: boolean;
}

export interface AltarInstance {
  id: string;
  buffKind: AltarBuffKind;
  label: string;
  position: THREE.Vector3;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  activated: boolean;
}

export interface HazardInstance {
  id: string;
  kind: HazardKind;
  position: THREE.Vector3;
  radius: number;
  period: number;
  phase: number;
  damage: number;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  timer: number;
  eruptedThisCycle: boolean;
  tickCooldown: number;
}

export interface DestructibleInstance {
  id: string;
  position: THREE.Vector3;
  root: THREE.Object3D;
  stoneReward: number;
  broken: boolean;
  collider?: BoxCollider2D;
}

export interface TorchLightInstance {
  light?: THREE.PointLight;
  flame: THREE.Mesh;
  position: THREE.Vector3;
  baseIntensity: number;
  phase: number;
  color?: number;
}

export interface WeatherParticleSystem {
  points: THREE.Points;
  velocities: Float32Array;
  mode: 'fall' | 'rise' | 'float';
  update: (dt: number, anchor: THREE.Vector3) => void;
}

export interface WorldBuildResult {
  blueprint: DungeonBlueprint;
  isOpenWorld: boolean;
  zoneId?: OpenWorldRegionId;
  liquidStyle?: 'water' | 'ice' | 'lava' | 'none';
  waterLevel?: number;
  /** Moves the water/lava plane (visual and physics) at runtime. */
  setLiquidLevel?: (y: number) => void;
  getGroundHeight: (x: number, z: number) => number;
  getWalkableHeight?: (x: number, z: number, currentY: number) => number;
  colliders: BoxCollider2D[];
  occluderObjects: THREE.Object3D[];
  chests: ChestInstance[];
  waypoints: WaypointInstance[];
  zonePortals: ZonePortalInstance[];
  shrines: ShrineInstance[];
  altars: AltarInstance[];
  hazards: HazardInstance[];
  destructibles: DestructibleInstance[];
  torches: TorchLightInstance[];
  weather: WeatherParticleSystem;
  updateAtmosphere?: (playerPos: THREE.Vector3, dt: number, timeOfDay: TimeOfDayMode) => string;
  /** Light-shaft strength for the current zone and time of day (0 = off). */
  godRays?: number;
  /** Share of sky light that the zone lets into shadows, 1 when absent. */
  ambient?: number;
  updateVisuals?: (elapsed: number, playerPos?: THREE.Vector3) => void;
  setGraphicsQuality?: (quality: GraphicsQualityPreset) => void;
  elder: {
    position: THREE.Vector3;
    root: THREE.Object3D;
    animator: CharacterAnimator;
    auraRing: THREE.Mesh;
  };
  elders?: ElderInstance[];
  bossGate: {
    position: THREE.Vector3;
    root: THREE.Object3D;
    sealMesh: THREE.Mesh;
    collider: BoxCollider2D;
    openProgress: number;
    unlocked: boolean;
  };
  nextMapPortal: {
    position: THREE.Vector3;
    group: THREE.Group;
    outerRing: THREE.Mesh;
    innerCore: THREE.Mesh;
    active: boolean;
  };
  minimapRooms: Array<{ x: number; z: number; w: number; h: number; label: string; color: string }>;
  dispose: () => void;
}
