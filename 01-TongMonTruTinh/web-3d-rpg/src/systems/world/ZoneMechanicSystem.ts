import * as THREE from 'three';
import type { OpenWorldRegionId, OpenZoneBlueprint } from '../../core/openWorldGenerator';
import type { ElementType } from '../../core/types';
import type { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';
import type { QuestInteraction } from '../../game/questWorld';
import type { WorldBuildResult } from '../../engine/worldTypes';
import { BambooStealthMechanic } from './zoneMechanics/bambooStealth';
import { ColdAirMechanic } from './zoneMechanics/coldAir';
import { FoxNightMechanic } from './zoneMechanics/foxNight';
import { HeavenThunderMechanic } from './zoneMechanics/heavenThunder';
import { LavaTideMechanic } from './zoneMechanics/lavaTide';
import { SpiritVeinMechanic } from './zoneMechanics/spiritVein';
import { FAR_MECHANICS } from './zoneMechanics/farZones';
import type { MechanicContext, ZoneMechanic } from './zoneMechanics/types';

const MECHANICS: Record<OpenWorldRegionId, new (ctx: MechanicContext) => ZoneMechanic> = {
  sanctuary: SpiritVeinMechanic,
  bamboo_forest: BambooStealthMechanic,
  peach_valley: FoxNightMechanic,
  snow_peaks: ColdAirMechanic,
  volcanic_basin: LavaTideMechanic,
  thunder_ruins: HeavenThunderMechanic,
  ...FAR_MECHANICS,
};

/** Runs the signature mechanic of whichever open zone the player is in. */
export class ZoneMechanicSystem {
  private active: ZoneMechanic | null = null;
  private group: THREE.Group | null = null;

  constructor(private readonly app: GameApp) {}

  build(world: WorldBuildResult, zoneId: OpenWorldRegionId): void {
    this.clear();
    this.group = new THREE.Group();
    this.app.scene.add(this.group);
    const nodes = (world.blueprint as OpenZoneBlueprint).pois.filter((p) => p.kind === 'mechanic');
    this.active = new MECHANICS[zoneId]({ app: this.app, world, group: this.group, nodes });
    this.app.enemies.detect = this.active.detect ? (e, d) => this.active!.detect!(e, d) : null;
  }

  clear(): void {
    this.active?.dispose();
    this.active = null;
    if (this.group) this.app.scene.remove(this.group);
    this.group = null;
    this.app.enemies.detect = null;
    this.app.enemies.playerHidden = false;
    this.app.hud.setMechanicWidget(null);
  }

  update(dt: number): void {
    if (!this.active) return;
    this.active.update(dt);
    this.app.enemies.playerHidden = this.active.isHidden?.() ?? false;
    this.app.hud.setMechanicWidget(this.active.widget());
  }

  findInteraction(pos: THREE.Vector3): QuestInteraction | null {
    return this.active?.findInteraction?.(pos) ?? null;
  }

  outgoingMult(enemy: EnemyEntity, element: ElementType): number {
    return this.active?.outgoingMult?.(enemy, element) ?? 1;
  }

  incomingMult(attacker?: EnemyEntity): number {
    return this.active?.incomingMult?.(attacker) ?? 1;
  }

  onEnemyKilled(enemy: EnemyEntity): void {
    this.active?.onEnemyKilled?.(enemy);
  }

  attuned(): boolean {
    return this.active?.attuned?.() ?? false;
  }

  gravityScale(): number {
    return this.active?.gravityScale ?? 1;
  }

  rewardMult(): number {
    return this.active?.rewardMult?.() ?? 1;
  }
}
