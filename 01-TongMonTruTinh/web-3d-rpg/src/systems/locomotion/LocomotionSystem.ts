import * as THREE from 'three';
import { farZone } from '../../data/zones/far';
import { CHARGE_MAX_SECONDS } from '../../core/genshinMechanics';
import { gainBladeSpirit, resolvePlungeImpact } from '../../core/combatMath';
import { resolveCircleCollisions } from '../../core/collision';
import { OPEN_ZONE_PLAYABLE_RADIUS } from '../../core/openWorldGenerator';
import { stepQinggongPhysics, toggleQinggongSoar, triggerJumpOrSoar } from '../../core/qinggongPhysics';
import { HERO_CLASSES } from '../../data/heroes/index';
import { BLADE_FORMS } from '../../data/bladeForms';
import type { GameApp } from '../../game/gameApp';

/** Ground movement, qinggong flight, swimming, dash, landing and their animation. */
export class LocomotionSystem {
  windStreakTimer = 0;
  waterVfxTimer = 0;
  dashDir = new THREE.Vector3(0, 0, -1);
  footstepTimer = 0;

  constructor(private readonly app: GameApp) {}

  handleJumpOrSoarKey(): void {
    if (this.app.player.hp <= 0 || !this.app.world) return;
    this.app.playerAnimator?.cancelOneShot();
    this.app.dashTimer = 0;

    const res = triggerJumpOrSoar(this.app.qinggong, this.app.vistas.mayFly());
    if (res.action === 'no_flight') this.app.vistas.explainFlight();
    if (res.action === 'water_leap') {
      this.app.playerAnimator?.playOnce('jump', 0.44, 1.38, 0.05);
      const wY = this.app.world.waterLevel ?? this.app.playerPos.y;
      const isLava = this.app.world.liquidStyle === 'lava';
      this.app.audio.playWaterSplash(0.68);
      this.app.vfx.spawnWaterSplash(this.app.playerPos.x, wY, this.app.playerPos.z, 0.72, isLava);
      this.app.vfx.spawnWaterStepLotus(this.app.playerPos.x, wY, this.app.playerPos.z, isLava);
    } else if (res.action === 'jump1') {
      this.app.playerAnimator?.playOnce('jump', 0.42, 1.35, 0.06);
      this.app.audio.playDash();
      this.app.vfx.spawnAirStepRing(this.app.playerPos, 0x99f6e4, 1.6);
    } else if (res.action === 'air_step') {
      this.app.playerAnimator?.playOnce('airFlip', 0.48, 1.55, 0.06);
      this.app.audio.playDash();
      this.app.vfx.spawnAirStepRing(this.app.playerPos, 0x5eead4, 2.5);
      this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0x67e8f9, 8);
    } else if (res.action === 'start_soar') {
      this.app.audio.playGateOpen();
      this.app.vfx.spawnAirStepRing(this.app.playerPos, 0x38bdf8, 3.2);
      this.app.hud.showToast('☁️ Ngự Phong: nhìn lên/xuống để bay · [Shift] lao');
    }
  }

  handleToggleSoarKey(): void {
    if (this.app.player.hp <= 0 || !this.app.world || !this.app.quests.requireInput('mastery')) return;
    if (this.app.qinggong.mode !== 'soar' && !this.app.vistas.mayFly()) {
      this.app.vistas.explainFlight();
      return;
    }
    this.app.playerAnimator?.cancelOneShot();
    this.app.dashTimer = 0;

    const wasOnWater = this.app.qinggong.mode === 'swim' || this.app.qinggong.mode === 'water_run';
    const res = toggleQinggongSoar(this.app.qinggong);
    if (res.started) {
      this.app.audio.playGateOpen();
      if (wasOnWater && this.app.world.waterLevel !== undefined) {
        const isLava = this.app.world.liquidStyle === 'lava';
        this.app.audio.playWaterSplash(0.85);
        this.app.vfx.spawnWaterSplash(this.app.playerPos.x, this.app.world.waterLevel, this.app.playerPos.z, 0.92, isLava);
        this.app.vfx.spawnWaterStepLotus(this.app.playerPos.x, this.app.world.waterLevel, this.app.playerPos.z, isLava);
      }
      this.app.vfx.spawnAirStepRing(this.app.playerPos, 0x38bdf8, 3.4);
      this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x67e8f9, 14);
      this.app.hud.showToast('☁️ Ngự Phong: [Space] lên · [Ctrl] xuống · [G] hạ cánh');
    } else if (res.stopped) {
      this.app.audio.playDash();
      this.app.hud.showToast('Thu Khinh Công — Đang đáp xuống mặt đất');
    } else if (this.app.qinggong.stamina < 12) {
      this.app.hud.showToast('Khí Lực Khinh Công chưa đủ! Chạm đất để hồi nhanh.');
    }
  }

  tryDash(): void {
    if (this.app.cds.dash > 0 || this.app.player.hp <= 0) return;
    // When swimming, Shift smoothly triggers Lăng Ba Vi Bộ water-running instead of rolling underwater!
    if (this.app.qinggong.mode === 'swim') return;
    // Instant Dodge-Cancel: breaks out of ANY attack, charge-up, or recovery animation cleanly!
    if (this.app.chargeActive) {
      this.app.charge.cancelChargeSkill(true);
      this.app.hud.showToast('💨 Né đòn hủy Tụ Lực (hoàn 100% MP & hồi chiêu)!');
    }
    this.app.playerAnimator?.cancelOneShot();
    this.app.bufferedAction = null;
    this.app.lungeVel.set(0, 0, 0);

    this.app.cds.dash = 1.15;
    this.app.dashTimer = 0.28;
    this.app.cds.invuln = 0.46;
    this.app.cds.dodgeWindow = 0.36;
    this.app.cds.parryWindow = 0;

    const move = this.app.input.getInputDirection();
    if (move.lengthSq() > 0.01) {
      this.dashDir.copy(move);
      this.app.playerYaw = Math.atan2(move.x, move.z);
    } else {
      this.dashDir.set(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
    }

    this.app.playerAnimator?.playOnce('dodge', 0.34, 1.55, 0.05);
    this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x38bdf8, 8);
    this.app.audio.playDash();
  }

  animateLocomotion(dt: number, baseSpeed: number, turnDelta: number, isSprinting: boolean): void {
    if (!this.app.world) return;
    const waterLevel = this.app.world.waterLevel;
    const isLavaZone = this.app.world.liquidStyle === 'lava';
    // Emit trailing wind streaks while soaring, feather-gliding, or Lăng Ba Vi Bộ water-running!
    const horizSpd = Math.hypot(this.app.playerVel.x, this.app.playerVel.z);
    if (
      (this.app.qinggong.mode === 'soar' && horizSpd > 4.0) ||
      (this.app.qinggong.mode === 'air' && this.app.qinggong.glideActive) ||
      (this.app.qinggong.mode === 'water_run' && horizSpd > 5.5)
    ) {
      this.windStreakTimer -= dt;
      if (this.windStreakTimer <= 0) {
        this.windStreakTimer =
          this.app.qinggong.mode === 'water_run'
            ? 0.075
            : this.app.qinggong.mode === 'air'
              ? 0.14
              : this.app.qinggong.soarBoostActive
                ? 0.045
                : 0.085;
        const fwd = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
        this.app.vfx.spawnWindStreak(
          this.app.playerPos,
          fwd,
          this.app.qinggong.mode === 'water_run'
            ? isLavaZone
              ? 0xfbbf24
              : 0x5eead4
            : this.app.qinggong.soarBoostActive
              ? 0x38bdf8
              : 0x99f6e4
        );
      }
    }

    // Smooth animation controller: Ground / Wading / Swimming / Lăng Ba Vi Bộ / Aerial!
    const speedRatio = horizSpd / Math.max(0.1, baseSpeed);
    if (this.app.qinggong.mode === 'swim' || this.app.qinggong.mode === 'water_run') {
      this.app.playerAnimator?.updateWaterState(this.app.qinggong.mode, horizSpd, this.app.qinggong.swimBobPhase);
      this.waterVfxTimer -= dt;
      if (this.waterVfxTimer <= 0) {
        const wY = waterLevel ?? this.app.playerPos.y;
        if (this.app.qinggong.mode === 'water_run') {
          this.waterVfxTimer = 0.16;
          this.app.vfx.spawnWaterStepLotus(this.app.playerPos.x, wY, this.app.playerPos.z, isLavaZone);
          this.app.audio.playWaterStep(true);
        } else if (horizSpd > 0.45) {
          this.waterVfxTimer = 0.34;
          this.app.vfx.spawnWaterRipple(this.app.playerPos.x, wY, this.app.playerPos.z, 2.45);
          this.app.audio.playSwimStroke();
        } else {
          this.waterVfxTimer = 0.82;
          this.app.vfx.spawnWaterRipple(this.app.playerPos.x, wY, this.app.playerPos.z, 1.85);
        }
      }
    } else if (this.app.qinggong.mode === 'ground') {
      this.app.playerAnimator?.updateLocomotion(speedRatio);
      // Rhythmic surface-aware footstep SFX + shallow water wading ripples!
      if (horizSpd > 1.8 && this.app.dashTimer <= 0) {
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = isSprinting ? 0.27 : 0.39;
          if (this.app.qinggong.isWading && waterLevel !== undefined) {
            this.app.vfx.spawnWaterRipple(this.app.playerPos.x, waterLevel, this.app.playerPos.z, 1.65);
            this.app.audio.playWaterStep(false);
          } else {
            const surface = !this.app.world.isOpenWorld
              ? 'stone'
              : this.app.currentZoneId === 'snow_peaks' || farZone(this.app.currentZoneId)?.softStep
                ? 'snow'
                : Math.hypot(this.app.playerPos.x, this.app.playerPos.z) < 25
                  ? 'stone'
                  : 'grass';
            this.app.audio.playFootstep(surface, isSprinting);
          }
        }
      } else {
        this.footstepTimer = 0.08;
      }
    } else {
      this.app.playerAnimator?.updateAerialState(
        this.app.qinggong.mode,
        horizSpd,
        this.app.qinggong.soarBoostActive,
        this.app.qinggong.glideActive
      );
    }

    // Dynamic FOV: tight dramatic zoom-in during Charged Skill, or boost when dashing/soaring/Lăng Ba Vi Bộ!
    if (this.app.chargeActive) {
      this.app.cameraRig.setChargeZoom(this.app.chargeElapsed / CHARGE_MAX_SECONDS);
    } else {
      this.app.cameraRig.setBoostFov(
        this.app.dashTimer > 0 ||
        this.app.qinggong.mode === 'water_run' ||
        (isSprinting && speedRatio > 0.7) ||
        this.app.qinggong.soarBoostActive ||
        (this.app.qinggong.mode === 'soar' && horizSpd > 12) ||
        this.app.player.bladeForm === 2
      );
    }

    // Graceful banking & pitch for Soaring, Lăng Ba Vi Bộ water-skimming, and Horizontal Swimming!
    const bankScale =
      this.app.qinggong.mode === 'soar' ? 0.22 : this.app.qinggong.mode === 'water_run' ? 0.16 : 0.09;
    const maxBank =
      this.app.qinggong.mode === 'soar' ? 0.34 : this.app.qinggong.mode === 'water_run' ? 0.22 : 0.08;
    const swimRoll =
      this.app.qinggong.mode === 'swim' && horizSpd > 0.45
        ? Math.sin(this.app.qinggong.swimBobPhase) * 0.14
        : 0;
    const targetBank =
      THREE.MathUtils.clamp(-turnDelta * bankScale * Math.min(1.5, speedRatio), -maxBank, maxBank) + swimRoll;
    const targetFlightPitch =
      this.app.qinggong.mode === 'swim'
        ? horizSpd > 0.45
          ? 0.92 // Sleek horizontal breaststroke/freestyle swim posture!
          : 0.14 // Gentle upright treading water posture
        : this.app.qinggong.mode === 'water_run'
          ? 0.24 // Agile forward Wuxia Lăng Ba Vi Bộ sprint lean!
          : this.app.qinggong.mode === 'air' && this.app.qinggong.glideActive
            ? horizSpd > 1.5
              ? 0.15
              : 0.05
            : this.app.qinggong.mode === 'soar' && horizSpd > 3.5
              ? this.app.qinggong.soarBoostActive
                ? 0.34
                : 0.22
              : 0;
    this.app.currentBankAngle = THREE.MathUtils.lerp(this.app.currentBankAngle, targetBank, 1 - Math.exp(-10 * dt));
    this.app.currentFlightPitch = THREE.MathUtils.lerp(this.app.currentFlightPitch, targetFlightPitch, 1 - Math.exp(-8.5 * dt));
    if (this.app.playerAuraRing) {
      this.app.playerAuraRing.visible =
        this.app.qinggong.mode === 'ground' &&
        !this.app.qinggong.isWading &&
        this.app.graphicsQuality !== 'ultra';
    }
    if (this.app.playerVisualTilt) {
      this.app.playerVisualTilt.rotation.z = this.app.currentBankAngle;
      this.app.playerVisualTilt.rotation.x = this.app.currentFlightPitch;
    }
  }

  updateLocomotion(dt: number): void {
    if (!this.app.world) return;
    // =====================================================================
    // FLUID AAA LOCOMOTION + WHERE WINDS MEET QINGGONG JUMP / FLIGHT / PLUNGE
    // =====================================================================
    let turnDelta = 0;
    const cls = HERO_CLASSES[this.app.player.classId];
    const hasteFactor = this.app.player.hasteTimer > 0 ? 1.25 : 1.0;
    const altarSpdFactor = this.app.mapBuffSpeed ? 1.2 : 1.0;
    const slowFactor = this.app.frostSlowTimer > 0 ? 0.68 : 1.0;
    const shiftHeld = this.app.keys.has('ShiftLeft') || this.app.keys.has('ShiftRight');
    const isSprinting =
      shiftHeld &&
      this.app.qinggong.mode === 'ground' &&
      !this.app.playerAnimator?.isLocked() &&
      this.app.dashTimer <= 0;
    const sprintFactor = isSprinting ? 1.48 : 1.0;
    const groundMaxSpd = cls.moveSpeed * hasteFactor * altarSpdFactor * slowFactor * sprintFactor;

    if (this.app.player.hp > 0 && !this.app.hud.isModalOpen()) {
      this.app.waterToastCd = Math.max(0, this.app.waterToastCd - dt);
      const move = this.app.input.getInputDirection();
      const groundY =
        this.app.world.getWalkableHeight?.(this.app.playerPos.x, this.app.playerPos.z, this.app.playerPos.y) ??
        this.app.world.getGroundHeight(this.app.playerPos.x, this.app.playerPos.z);
      const liquidStyle = this.app.world.liquidStyle ?? 'none';
      const waterLevel = this.app.world.waterLevel;
      const isLavaZone = liquidStyle === 'lava';

      // Step vertical Qinggong, Water Buoyancy, Swimming & Lăng Ba Vi Bộ (Thủy Thượng Phiêu) physics!
      const qRes = stepQinggongPhysics(this.app.qinggong, {
        dt,
        currentY: this.app.playerPos.y,
        groundY,
        isOpenWorld: this.app.world.isOpenWorld,
        moveLen: move.length(),
        cameraPitch: this.app.cameraRig.pitch,
        ascendHeld: this.app.keys.has('Space'),
        descendHeld: this.app.keys.has('ControlLeft') || this.app.keys.has('ControlRight'),
        boostHeld: shiftHeld,
        waterLevel,
        liquidStyle,
        gravityScale: this.app.mechanics.gravityScale(),
      });

      if (qRes.enteredWater) {
        this.app.vfx.spawnWaterSplash(
          this.app.playerPos.x,
          qRes.waterSurfaceY,
          this.app.playerPos.z,
          qRes.splashStrength,
          isLavaZone
        );
        this.app.audio.playWaterSplash(qRes.splashStrength);
        if (qRes.splashStrength > 0.65) {
          this.app.cameraRig.addShake(0.18 * qRes.splashStrength);
        }
        if (this.app.qinggong.mode === 'swim' && this.app.waterToastCd <= 0) {
          this.app.waterToastCd = 6.0;
          this.app.hud.showToast('🌊 Đang bơi: [Shift] lướt · [Space] nhảy khỏi nước');
        }
      }

      if (qRes.waterRunStarted) {
        this.app.vfx.spawnWaterStepLotus(this.app.playerPos.x, qRes.waterSurfaceY, this.app.playerPos.z, isLavaZone);
        this.app.vfx.spawnWaterSplash(this.app.playerPos.x, qRes.waterSurfaceY, this.app.playerPos.z, 0.56, isLavaZone);
        this.app.audio.playWaterStep(true);
        if (this.app.waterToastCd <= 0) {
          this.app.waterToastCd = 4.5;
          this.app.hud.spawnFloatingNumber(
            this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)),
            isLavaZone ? '🔥 Đạp Hỏa Lăng Ba!' : '🪷 Lăng Ba Vi Bộ!',
            isLavaZone ? '#fbbf24' : '#5eead4',
            18
          );
        }
      }

      if (qRes.lavaBurned) {
        this.app.vfx.spawnWaterSplash(this.app.playerPos.x, qRes.waterSurfaceY, this.app.playerPos.z, 0.65, true);
        this.app.audio.playLavaSizzle();
        this.app.damage.damagePlayer(Math.max(8, Math.round(this.app.player.maxHp * 0.06)), 'Hoa');
        if (this.app.waterToastCd <= 0) {
          this.app.waterToastCd = 3.0;
          this.app.hud.showToast('🔥 Nham thạch! [Shift] lướt hoặc [Space] nhảy ra');
        }
      }

      if (qRes.staminaDepleted) {
        this.app.hud.showToast(
          this.app.qinggong.mode === 'swim'
            ? 'Khí Lực Lăng Ba đã cạn — Hạ xuống bơi lội hồi phục!'
            : 'Khí Lực Khinh Công đã cạn — Đang hạ cánh hồi phục!'
        );
      }

      const waterSpeedFactor =
        this.app.qinggong.mode === 'water_run'
          ? 1.62
          : this.app.qinggong.mode === 'swim'
            ? 0.54
            : this.app.qinggong.isWading
              ? 0.82
              : 1.0;
      const baseMoveSpd = cls.moveSpeed * hasteFactor * altarSpdFactor * slowFactor;
      const activeMaxSpd =
        this.app.qinggong.mode === 'soar'
          ? Math.max(groundMaxSpd, qRes.soarSpeed)
          : this.app.qinggong.mode === 'plunge'
            ? 3.0
            : this.app.qinggong.mode === 'water_run' || this.app.qinggong.mode === 'swim'
              ? baseMoveSpd * waterSpeedFactor
              : groundMaxSpd * waterSpeedFactor;

      if (this.app.dashTimer > 0) {
        this.app.dashTimer -= dt;
        this.app.playerVel.copy(this.dashDir).multiplyScalar(17.8);
      } else {
        const swingFactor = this.app.chargeActive
          ? 0.36
          : this.app.playerAnimator?.isLocked() && this.app.qinggong.mode === 'ground'
            ? 0.65
            : 1.0;
        const desiredVx = move.x * activeMaxSpd * swingFactor;
        const desiredVz = move.z * activeMaxSpd * swingFactor;

        const isOnIce =
          liquidStyle === 'ice' &&
          waterLevel !== undefined &&
          this.app.qinggong.mode === 'ground' &&
          groundY <= waterLevel + 0.08;
        const accelRate =
          this.app.qinggong.mode === 'soar'
            ? 8.5
            : this.app.qinggong.mode === 'swim'
              ? 7.5
              : this.app.qinggong.mode === 'water_run'
                ? 16
                : isOnIce
                  ? 10.5
                  : this.app.qinggong.mode === 'air'
                    ? 14
                    : move.lengthSq() > 0.001
                      ? 36
                      : 26;
        const lerpT = 1 - Math.exp(-accelRate * dt);
        this.app.playerVel.x = THREE.MathUtils.lerp(this.app.playerVel.x, desiredVx, lerpT);
        this.app.playerVel.z = THREE.MathUtils.lerp(this.app.playerVel.z, desiredVz, lerpT);

        if (move.lengthSq() > 0.001 && (!this.app.playerAnimator?.isLocked() || this.app.qinggong.mode !== 'ground')) {
          const targetYaw = Math.atan2(move.x, move.z);
          let diff = targetYaw - this.app.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate =
            this.app.qinggong.mode === 'soar' ? 8.5 : this.app.qinggong.mode === 'swim' ? 7.2 : 13.5;
          const stepYaw = diff * Math.min(1, dt * turnRate);
          this.app.playerYaw += stepYaw;
          turnDelta = diff;
        }
      }

      // Decay combat lunge velocity smoothly
      this.app.lungeVel.multiplyScalar(Math.exp(-13 * dt));

      this.app.playerPos.x += (this.app.playerVel.x + this.app.lungeVel.x) * dt;
      this.app.playerPos.z += (this.app.playerVel.z + this.app.lungeVel.z) * dt;

      // Always resolve 3D height-aware collisions: blocks walls, cliffs, boulders, trees & pavilions at their true height,
      // while allowing flight cleanly ABOVE low rocks/trees and standing cleanly ON TOP of walkable boulders/cliffs!
      const resolved = resolveCircleCollisions(
        this.app.playerPos.x,
        this.app.playerPos.z,
        0.55,
        this.app.world.colliders,
        qRes.nextY
      );
      this.app.playerPos.x = resolved.x;
      this.app.playerPos.z = resolved.z;

      // Keep player smoothly inside the vast Open Zone playable boundary even while flying or swimming!
      if (this.app.world.isOpenWorld) {
        const rMax = OPEN_ZONE_PLAYABLE_RADIUS - 3;
        const distFromOrigin = Math.hypot(this.app.playerPos.x, this.app.playerPos.z);
        if (distFromOrigin > rMax) {
          const s = rMax / distFromOrigin;
          this.app.playerPos.x *= s;
          this.app.playerPos.z *= s;
        }
      }

      const rawFinalGroundY =
        this.app.world.getWalkableHeight?.(this.app.playerPos.x, this.app.playerPos.z, qRes.nextY) ??
        this.app.world.getGroundHeight(this.app.playerPos.x, this.app.playerPos.z);
      const finalGroundY =
        liquidStyle === 'ice' && waterLevel !== undefined
          ? Math.max(rawFinalGroundY, waterLevel)
          : rawFinalGroundY;
      this.app.playerPos.y = Math.max(finalGroundY, qRes.nextY);

      // Handle Landing & Aerial Plunge Slam AoE Impact (with 6s Lightning/Damage Cooldown!)
      if (qRes.landed) {
        if (qRes.plungeImpactMultiplier > 0) {
          const plungeRes = resolvePlungeImpact(qRes.plungeImpactMultiplier, this.app.cds.plungeLightning);
          if (plungeRes.spawnsLightning && plungeRes.dealsDamage) {
            this.app.cds.plungeLightning = plungeRes.nextCooldown;
            const bladeCfg = BLADE_FORMS[this.app.player.bladeForm];
            const plungeCol = this.app.player.bladeForm > 0 ? bladeCfg.colorHex : 0xa855f7;
            this.app.audio.playLightning(true);
            this.app.cameraRig.addShake(0.42);
            this.app.vfx.spawnLightningBolt(this.app.playerPos, plungeCol, 1.4);
            this.app.vfx.spawnThunderDomain(this.app.playerPos, 6.2, 1.25, plungeCol);
            this.app.vfx.spawnShockwave(this.app.playerPos, 6.2, plungeCol, 0.65);
            this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 0.6, 0)), plungeCol, 24);
            this.app.playerAnimator?.playOnce('attack3', 0.34, 1.3, 0.05, 0.75);
            this.app.damage.applyRadiusDamage(this.app.playerPos, 5.6, qRes.plungeImpactMultiplier, 'Loi');
            gainBladeSpirit(this.app.player, 24);
          } else {
            // On cooldown: clean drop landing only — ZERO lightning VFX and ZERO AoE damage!
            this.app.vfx.spawnAirStepRing(this.app.playerPos, 0xcbd5e1, 1.45);
            this.app.playerAnimator?.playOnce('attack3', 0.26, 1.4, 0.05, 0.78);
            this.app.hud.spawnFloatingNumber(
              this.app.playerPos.clone().add(new THREE.Vector3(0, 2.2, 0)),
              `⏳ Không Trung Trảm hồi chiêu (${this.app.cds.plungeLightning.toFixed(1)}s)`,
              '#94a3b8',
              15
            );
          }
        } else {
          this.app.vfx.spawnAirStepRing(this.app.playerPos, 0xcbd5e1, 1.35);
        }
      }

      this.animateLocomotion(dt, cls.moveSpeed, turnDelta, isSprinting);
    } else {
      this.app.playerVel.multiplyScalar(Math.exp(-18 * dt));
      this.app.playerAnimator?.updateLocomotion(0);
    }

    if (this.app.playerRoot) {
      this.app.playerRoot.position.copy(this.app.playerPos);
      this.app.playerRoot.rotation.y = this.app.playerYaw;
    }
    // Restrained realistic front face key-fill (preserves deep PBR shadow contrast!)
    this.app.playerFillLight.position.set(
      this.app.playerPos.x + Math.sin(this.app.playerYaw) * 1.45,
      this.app.playerPos.y + 1.95,
      this.app.playerPos.z + Math.cos(this.app.playerYaw) * 1.45
    );
    this.app.playerFillLight.intensity = this.app.timeOfDay === 'night' ? 0.58 : this.app.timeOfDay === 'sunset' ? 0.44 : 0.34;
    if (this.app.playerShieldMesh) {
      this.app.playerShieldMesh.visible = this.app.player.shieldTimer > 0;
      this.app.playerShieldMesh.rotation.y += dt * 1.6;
    }
    this.app.playerAnimator?.update(dt);
    if (this.app.weaponMount === 'hand' && this.app.weaponDrawTimer < 500) {
      this.app.weaponDrawTimer = Math.max(0, this.app.weaponDrawTimer - dt);
      if (this.app.weaponDrawTimer <= 0 && !this.app.playerAnimator?.isLocked()) {
        this.app.avatar.attachHengdaoTo('back', true);
      }
    }
    this.app.hengdao?.setForm(this.app.player.bladeForm);
    this.app.hengdao?.update(dt);
  }
}
