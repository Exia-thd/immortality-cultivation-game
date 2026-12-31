import * as THREE from 'three';
import type { ElementType } from '../../../core/types';
import type { PoiBlueprint } from '../../../core/openWorldGenerator';
import type { WorldBuildResult } from '../../../engine/worldTypes';
import type { EnemyEntity } from '../../../game/enemyController';
import type { GameApp } from '../../../game/gameApp';
import type { QuestInteraction } from '../../../game/questWorld';

export interface MechanicWidget {
  icon: string;
  label: string;
  /** 0..1 fill of the gauge. */
  value: number;
  color: string;
  hint: string;
  alert?: boolean;
}

export interface ZoneMechanic {
  update(dt: number): void;
  widget(): MechanicWidget | null;
  findInteraction?(pos: THREE.Vector3): QuestInteraction | null;
  /** Multiplier on damage the player deals; called once per hit. */
  outgoingMult?(enemy: EnemyEntity, element: ElementType): number;
  incomingMult?(attacker?: EnemyEntity): number;
  rewardMult?(): number;
  onEnemyKilled?(enemy: EnemyEntity): void;
  /** Share of normal gravity while airborne. */
  gravityScale?: number;
  /** Replaces the plain aggro-radius check while a sentry is on patrol. */
  detect?(enemy: EnemyEntity, dist: number): boolean;
  isHidden?(): boolean;
  /** Whether the zone's own art is at work right now, where no signal tells it. */
  attuned?(): boolean;
  dispose(): void;
}

export interface MechanicContext {
  app: GameApp;
  world: WorldBuildResult;
  group: THREE.Group;
  nodes: PoiBlueprint[];
}

export function nodePosition(ctx: MechanicContext, n: PoiBlueprint): THREE.Vector3 {
  return new THREE.Vector3(n.x, ctx.world.getGroundHeight(n.x, n.z), n.z);
}

/** Distance on the ground plane. */
export function flatDist(a: THREE.Vector3, b: { x: number; z: number }): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** Frees every geometry and material created for a mechanic. Shared GLB assets are left alone. */
export function disposeOwned(objects: THREE.Object3D[]): void {
  for (const root of objects) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) mat.dispose();
    });
  }
}
