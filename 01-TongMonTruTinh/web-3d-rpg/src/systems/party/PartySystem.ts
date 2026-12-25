import * as THREE from 'three';
import { evaluateParryAssist, getHeroCombatArchetype } from '../../core/combatDepth';
import { computeDaoFruitBonuses } from '../../core/xianxiaBreakthrough';
import { ELEMENT_BADGES, healActiveSquad, swapActivePartyMember } from '../../core/genshinMechanics';
import { computePlayerAttack, gainBladeSpirit } from '../../core/combatMath';
import { tr } from '../../core/i18n';
import { HeroClassId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import type { GameApp } from '../../game/gameApp';

/** Hot-swapping between the four squad members. */
export class PartySystem {
  isSwappingParty = false;

  constructor(private readonly app: GameApp) {}

  /**
   * Genshin-style Instant 3-Heroine Quick-Swap (F1 / F2 / F3 / Z / Click Party Card):
   * Preserves position, momentum, and independent HP/MP/Cooldowns so you can chain Elemental Reactions!
   */
  async quickSwapParty(targetClass: HeroClassId): Promise<void> {
    if (this.app.mode !== 'playing' || this.app.isZoneLoading || this.isSwappingParty) return;
    if (this.app.player.classId === targetClass) return;
    if (this.app.cds.partySwap > 0) return;
    if (this.app.dungeon.has('don_dao')) {
      this.app.hud.showToast(tr('🗡️ Đơn Đao: không đổi được đồng đội ở tầng này.', '🗡️ Lone Blade: no swapping on this floor.'));
      return;
    }
    if (!this.app.quests.requireInput('party') || !this.app.quests.requireHero(targetClass)) return;

    const activeCds = { skillCds: this.app.cds.skills, ultCd: this.app.cds.ult, chargeCd: this.app.cds.charge };
    const res = swapActivePartyMember(this.app.partyRoster, this.app.player, activeCds, targetClass);
    if (!res.swapped) {
      if (res.reason === 'fainted') {
        this.app.hud.showToast(`${HERO_CLASSES[targetClass].heroName} đã gục — hãy hồi sinh hoặc dùng đan dược!`);
      }
      return;
    }

    this.isSwappingParty = true;
    try {
      this.app.charge.cancelChargeSkill(true);
      this.app.cds.skills = activeCds.skillCds;
      this.app.cds.ult = activeCds.ultCd;
      this.app.cds.charge = activeCds.chargeCd;
      this.app.cds.partySwap = 0.85;
      this.app.cds.invuln = Math.max(this.app.cds.invuln, 0.35);

      const hero = HERO_CLASSES[targetClass];
      const badge = ELEMENT_BADGES[hero.element];
      const incomingArch = getHeroCombatArchetype(targetClass, hero.element);
      const dao = computeDaoFruitBonuses(this.app.ownedDaoFruits);
      if (dao.swapGrantsFury) {
        this.app.swapFuryTimer = 6.0;
        gainBladeSpirit(this.app.player, 25);
      }

      // Phase 2: ZZZ / Wuthering Waves Defensive Parry Assist on timely party swap!
      const attackingEnemy = this.app.enemies.getAttackingEnemyNear(this.app.playerPos, 6.8);
      const assist = evaluateParryAssist({
        incomingEnemyAttacking: Boolean(attackingEnemy),
        enemyDist: attackingEnemy ? attackingEnemy.position.distanceTo(this.app.playerPos) : 99,
        playerAttack: computePlayerAttack(this.app.player),
        incomingArchetype: incomingArch,
        postureMult: dao.postureMult,
      });

      this.app.audio.playPartySwap();
      this.app.vfx.spawnShockwave(this.app.playerPos, assist.triggered ? 4.8 : 3.2, assist.triggered ? 0xfbbf24 : badge.colorHex, 0.45);
      this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0)), badge.colorHex, assist.triggered ? 24 : 14);
      await this.app.avatar.spawnPlayerAvatar(targetClass);
      this.app.hud.rebuildHotbar(targetClass, this.app.skillForge);

      if (assist.triggered && attackingEnemy && attackingEnemy.state !== 'dead') {
        this.app.combatFocusTimer = Math.max(this.app.combatFocusTimer, 8.0);
        this.app.cds.invuln = Math.max(this.app.cds.invuln, 0.85);
        this.app.hitStopTimer = Math.max(this.app.hitStopTimer, 0.11);
        this.app.combatSlowMoTimer = Math.max(this.app.combatSlowMoTimer, assist.slowMoDuration);
        this.app.cameraRig.triggerCinematicZoom(0.45, -8, -1.2);
        this.app.cameraRig.addShake(0.36);
        sharedStyleUniforms.uImpactPulse.value = 0.92;
        this.app.audio.playParryClash();
        this.app.vfx.spawnParryClashBurst(this.app.playerPos);
        this.app.avatar.drawWeaponToHand(3.0);
        this.app.playerYaw = Math.atan2(
          attackingEnemy.position.x - this.app.playerPos.x,
          attackingEnemy.position.z - this.app.playerPos.z
        );
        this.app.playerAnimator?.playOnce('attack3', 0.42, 1.65, 0.03);
        const { justBroken } = this.app.enemies.applyPostureHit(attackingEnemy, assist.postureDamage);
        this.app.damage.dealDamageToEnemy(attackingEnemy, 2.35, hero.element, 0.5);
        if (assist.grantShieldSeconds > 0) {
          this.app.player.shieldTimer = Math.max(this.app.player.shieldTimer, assist.grantShieldSeconds);
        }
        if (assist.healSquadPct > 0) {
          healActiveSquad(this.app.partyRoster, this.app.activeSquad, this.app.player, assist.healSquadPct);
        }
        if (dao.parrySummonsSwords) {
          this.app.projectiles.fireParryFlyingSwords(attackingEnemy, hero.element, badge.colorHex);
        }
        this.app.hud.spawnFloatingNumber(
          this.app.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
          justBroken ? `⚡ TIẾP ỨNG PHÁ THẾ! [E] TRẢM SÁT!` : `⚡ TIẾP ỨNG PHẢN KÍCH · ${hero.heroName.toUpperCase()}!`,
          '#fbbf24',
          21
        );
      } else {
        this.app.hud.spawnFloatingNumber(
          this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)),
          `${badge.icon} ${hero.heroName.toUpperCase()} XUẤT TRẬN!`,
          badge.colorCss,
          17
        );
      }
      this.app.session.persistProgress();
    } finally {
      this.isSwappingParty = false;
    }
  }

  cycleQuickSwapParty(): void {
    const idx = this.app.activeSquad.indexOf(this.app.player.classId);
    for (let step = 1; step <= this.app.activeSquad.length; step++) {
      const next = this.app.activeSquad[(idx + step) % this.app.activeSquad.length];
      if (this.app.partyRoster[next]?.hp > 0) {
        void this.quickSwapParty(next);
        return;
      }
    }
  }
}
