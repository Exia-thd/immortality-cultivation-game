import * as THREE from 'three';
import {
  CHARGE_MAX_SECONDS,
  computeChargedSkillRelease,
  evaluateChargeTier,
} from '../../core/genshinMechanics';
import { gainBladeSpirit } from '../../core/combatMath';
import { ChargeTier } from '../../core/types';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import type { GameApp } from '../../game/gameApp';

/** Three-tier charged attack. */
export class ChargeSkill {
  chargeLastTier: ChargeTier = 0;
  chargeVfxTick = 0;

  constructor(private readonly app: GameApp) {}

  /**
   * [5] or Hold-LMB (>0.28s): 3-Tier Charged Skill ("Thái Cổ Lôi Hoàng Trảm · Tụ Lực")
   * Move slowly & aim freely while charging -> release at Tier I / II / III (Perfect Window = x5.6 CRIT!)
   */
  startChargeSkill(): void {
    if (this.app.mode !== 'playing' || this.app.player.hp <= 0 || !this.app.world || this.app.chargeActive) return;
    if (!this.app.quests.requireInput('skills')) return;
    if (this.app.qinggong.mode !== 'ground') {
      this.app.hud.pulseSkillError('5');
      return;
    }
    if (this.app.cds.charge > 0) {
      this.app.hud.pulseSkillError('5');
      return;
    }
    if (this.app.player.mp < 18) {
      this.app.hud.pulseSkillError('5');
      return;
    }

    this.app.chargeActive = true;
    this.app.chargeElapsed = 0;
    this.chargeLastTier = 0;
    this.chargeVfxTick = 0;
    this.app.avatar.drawWeaponToHand(4.0);
    this.app.hengdao?.triggerSlashTrail(0.9);
    this.app.playerAnimator?.playOnce('castRaise', 2.6, 0.38, 0.12);
    this.app.audio.playChargeTier(1);
    this.app.vfx.spawnChargeInwardBurst(this.app.playerPos, 0x38bdf8, 1);
  }

  cancelChargeSkill(silent = false): void {
    if (!this.app.chargeActive) return;
    this.app.chargeActive = false;
    this.app.chargeElapsed = 0;
    this.chargeLastTier = 0;
    this.app.lmbHolding = false;
    if (this.app.chargeAuraRing) this.app.chargeAuraRing.visible = false;
    this.app.playerAnimator?.cancelOneShot();
    if (!silent) {
      this.app.audio.playDash();
    }
  }

  updateChargeSkill(dt: number): void {
    if (!this.app.chargeActive) return;
    if (this.app.player.hp <= 0 || this.app.qinggong.mode !== 'ground') {
      this.cancelChargeSkill(true);
      return;
    }

    this.app.chargeElapsed += dt;
    const { tier, progress, inPerfectWindow } = evaluateChargeTier(this.app.chargeElapsed);

    // Smoothly orient heroine toward camera forward or locked target while aiming the charged cleave!
    if (this.app.lockedEnemy && this.app.lockedEnemy.state !== 'dead') {
      const targetYaw = Math.atan2(
        this.app.lockedEnemy.position.x - this.app.playerPos.x,
        this.app.lockedEnemy.position.z - this.app.playerPos.z
      );
      let diff = targetYaw - this.app.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.app.playerYaw += diff * Math.min(1, dt * 10);
    } else {
      const fwd = this.app.cameraRig.getForwardFlat();
      const camYaw = Math.atan2(fwd.x, fwd.z);
      let diff = camYaw - this.app.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.app.playerYaw += diff * Math.min(1, dt * 8);
    }

    const tierCol = tier >= 3 ? 0xfacc15 : tier === 2 ? 0xc084fc : 0x38bdf8;
    if (this.app.chargeAuraRing) {
      this.app.chargeAuraRing.visible = true;
      this.app.chargeAuraRing.rotation.z += dt * (2.5 + tier * 2.2);
      const pulse = 1.0 + progress * 0.95 + Math.sin(this.app.elapsed * 18) * 0.08;
      this.app.chargeAuraRing.scale.setScalar(pulse);
      (this.app.chargeAuraRing.material as THREE.MeshBasicMaterial).color.setHex(tierCol);
    }

    if (tier > this.chargeLastTier) {
      this.chargeLastTier = tier;
      this.app.audio.playChargeTier(tier);
      this.app.vfx.spawnChargeInwardBurst(this.app.playerPos, tierCol, tier);
      this.app.vfx.spawnThunderAuraBurst(this.app.playerPos, tierCol);
      this.app.cameraRig.addShake(tier === 3 ? 0.22 : 0.11);
      if (tier === 2 || tier === 3) {
        this.app.hud.spawnFloatingNumber(
          this.app.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
          tier === 3 ? '🔱 TẦNG III MAX · THẢ NGAY!' : '⚡ TỤ LỰC TẦNG II!',
          tier === 3 ? '#fde047' : '#c084fc',
          tier === 3 ? 20 : 16
        );
      }
    }

    this.chargeVfxTick -= dt;
    if (this.chargeVfxTick <= 0) {
      this.chargeVfxTick = inPerfectWindow ? 0.14 : 0.24;
      this.app.vfx.spawnChargeInwardBurst(this.app.playerPos, tierCol, Math.max(1, tier));
    }

    // Auto-release smoothly after peak hold so player never gets stuck holding
    if (this.app.chargeElapsed >= CHARGE_MAX_SECONDS + 0.55) {
      this.releaseChargeSkill();
    }
  }

  releaseChargeSkill(): void {
    if (!this.app.chargeActive || !this.app.world) return;
    const elapsed = this.app.chargeElapsed;
    this.app.chargeActive = false;
    this.app.chargeElapsed = 0;
    this.chargeLastTier = 0;
    this.app.lmbHolding = false;
    if (this.app.chargeAuraRing) this.app.chargeAuraRing.visible = false;

    const res = computeChargedSkillRelease(elapsed);
    const actualMp = Math.min(this.app.player.mp, res.mpCost);
    this.app.player.mp = Math.max(0, this.app.player.mp - actualMp);
    this.app.cds.charge = res.cooldown;

    const nearest = this.app.combat.findCombatTarget(res.range);
    if (nearest && this.app.lockedEnemy === nearest) {
      this.app.playerYaw = Math.atan2(nearest.position.x - this.app.playerPos.x, nearest.position.z - this.app.playerPos.z);
    }
    const dir = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));

    this.app.avatar.drawWeaponToHand(3.4);
    this.app.hengdao?.triggerSlashTrail(1.0);
    this.app.playerAnimator?.cancelOneShot();
    this.app.playerAnimator?.playOnce('attack3', 0.48, 1.55, 0.04);
    this.app.lungeVel.copy(dir).multiplyScalar(res.tier === 3 ? 8.5 : 5.5);
    gainBladeSpirit(this.app.player, 18 + res.tier * 10);

    this.app.audio.playChargeRelease(res.tier);
    this.app.vfx.spawnChargedThunderBeam(this.app.playerPos, this.app.playerYaw, res.range, res.width, res.colorHex, res.tier);
    this.app.cameraRig.addShake(res.tier === 3 ? 0.52 : res.tier === 2 ? 0.34 : 0.2);

    if (res.tier >= 2) {
      this.app.hitStopTimer = res.tier === 3 ? 0.068 : 0.04;
      sharedStyleUniforms.uImpactPulse.value = res.tier === 3 ? 1.0 : 0.6;
    }

    this.app.hud.spawnFloatingNumber(
      this.app.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
      res.label,
      res.colorCss,
      res.tier === 3 ? 22 : 18
    );

    // Piercing rectangular cleave lane hitting every monster along the Thunder Emperor Beam!
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    let hitCount = 0;
    for (const enemy of this.app.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const rel = new THREE.Vector3().subVectors(enemy.position, this.app.playerPos);
      const along = rel.x * dir.x + rel.z * dir.z;
      const across = Math.abs(rel.x * right.x + rel.z * right.z);
      const pad = enemy.archetype.isBoss ? 1.45 : 0.85;
      if (along >= -1.2 && along <= res.range + pad && across <= res.width * 0.55 + pad) {
        hitCount++;
        if (res.stunDuration > 0 && !enemy.archetype.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, res.stunDuration);
        }
        this.app.damage.dealDamageToEnemy(
          enemy,
          res.damageMultiplier,
          'Loi',
          res.guaranteedCrit ? 1.0 : 0.18,
          false,
          true
        );
      }
    }
    this.app.damage.smashDestructiblesNear(this.app.playerPos.clone().addScaledVector(dir, res.range * 0.4), res.range * 0.55);

    if (hitCount > 0) {
      this.app.vfx.spawnElementalOrbs(
        this.app.playerPos.clone().addScaledVector(dir, Math.min(8, res.range * 0.35)),
        Math.min(5, 2 + res.tier),
        res.colorHex,
        9,
        5
      );
    }
  }
}
