import { evaluateChargeTier } from '../../core/genshinMechanics';
import { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

/** Pushes game state to the HUD, minimap and trackers at a throttled rate. */
export class HudSync {
  constructor(private readonly app: GameApp) {}

  refreshHud(dt: number, boss: EnemyEntity | undefined, playerInBossZone: boolean): void {
    if (!this.app.world) return;
    const bp = this.app.world.blueprint;
    // Throttle DOM HUD updates (~15 Hz) and 2D Minimap redraws (~12 Hz) to avoid 60 FPS layout/paint overhead!
    this.app.hudAccumTime += dt;
    if (this.app.hudAccumTime >= 0.066 || this.app.chargeActive) {
      this.app.hudAccumTime = 0;
      const interact = this.app.hud.isModalOpen() ? null : this.app.interaction.findNearestInteractable();
      const chargeEval = evaluateChargeTier(this.app.chargeElapsed);
      this.app.hud.updateHud(
        this.app.player,
        bp,
        {
          rmb: this.app.cds.vertical,
          s1: this.app.cds.skills[0],
          s2: this.app.cds.skills[1],
          s3: this.app.cds.skills[2],
          ult: this.app.cds.ult,
          charge: this.app.cds.charge,
          extra: this.app.cds.extraSkill,
          parry: this.app.cds.parry,
          parryActive: this.app.cds.parryWindow > 0,
          dash: this.app.cds.dash,
        },
        interact?.label ?? null,
        boss,
        playerInBossZone,
        this.app.world.isOpenWorld ? this.app.currentRegionName : undefined,
        this.app.timeOfDay,
        {
          stamina: this.app.qinggong.stamina,
          maxStamina: this.app.qinggong.maxStamina,
          mode: this.app.qinggong.mode,
          altitude: Math.max(0, this.app.playerPos.y - this.app.world.getGroundHeight(this.app.playerPos.x, this.app.playerPos.z)),
          isWading: this.app.qinggong.isWading,
          gliding: this.app.qinggong.glideActive,
          liquidStyle: this.app.world.liquidStyle ?? 'none',
        },
        {
          active: this.app.chargeActive,
          progress: chargeEval.progress,
          tier: chargeEval.tier,
          inPerfectWindow: chargeEval.inPerfectWindow,
        },
        this.app.partyRoster,
        this.app.activeSquad
      );
      this.app.hud.setCombatHudFocus(this.app.combatFocusTimer > 0 || playerInBossZone || Boolean(this.app.tribulation?.active));
    }
    this.app.hud.updateWorldOverlays(dt, this.app.camera, this.app.enemies.enemies, this.app.lockedEnemy);
    this.app.minimapAccumTime += dt;
    if (this.app.minimapAccumTime >= 0.083) {
      this.app.minimapAccumTime = 0;
      this.app.hud.renderMinimap(
        bp,
        this.app.world.minimapRooms,
        this.app.playerPos,
        this.app.playerYaw,
        this.app.world.elder.position,
        this.app.world.chests,
        this.app.enemies.enemies,
        this.app.world.nextMapPortal.active,
        this.app.world.shrines,
        this.app.world.altars,
        this.app.world.waypoints,
        this.app.world.zonePortals,
        this.app.enemies.pendingSpawns,
        this.app.world.isOpenWorld ? this.app.questWorld.getMapMarkers() : []
      );
    }
  }
}
