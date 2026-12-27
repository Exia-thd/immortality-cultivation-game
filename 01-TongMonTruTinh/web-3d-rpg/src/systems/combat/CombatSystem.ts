import * as THREE from 'three';
import { getHeroCombatArchetype } from '../../core/combatDepth';
import { computeDaoFruitBonuses } from '../../core/xianxiaBreakthrough';
import {
  ELEMENT_BADGES,
  healActiveSquad,
  LMB_FINISHER_WIDE_CONFIG,
  RMB_HEAVY_CLEAVE_CONFIG,
  tickPartyOffField,
} from '../../core/genshinMechanics';
import {
  computePlayerAttack,
  cycleBladeForm,
  gainBladeSpirit,
  PARRY_WHIFF_COOLDOWN,
  PARRY_WINDOW_ASSISTED,
  PARRY_WINDOW_SECONDS,
  tickBladeSpirit,
} from '../../core/combatMath';
import { resolveCircleCollisions } from '../../core/collision';
import { triggerAerialPlunge } from '../../core/qinggongPhysics';
import { getHeroSkillLevel, getScaledSkillStats, SkillSlotKey } from '../../core/skillForge';
import { HERO_CLASSES } from '../../data/heroes/index';
import { COMBO_SWINGS } from '../../data/attackSwings';
import { BLADE_FORMS } from '../../data/bladeForms';
import { EnemyEntity } from '../../game/enemyController';
import { ELEMENT_COLORS } from '../../engine/vfx/stroke/palette';
import type { SkillCast } from '../../engine/vfx/SkillVfx';
import type { GameApp } from '../../game/gameApp';

/** Basic attacks, parry, blade forms, input buffering and hero skills. */
export class CombatSystem {
  comboStep = 0;
  comboResetTimer = 0;

  constructor(private readonly app: GameApp) {}

  tryTransformBlade(): void {
    if (this.app.player.hp <= 0 || !this.app.quests.requireInput('ultimate')) return;
    const outcome = cycleBladeForm(this.app.player);
    this.app.hud.showToast(outcome.message);
    if (!outcome.changed) return;

    if (outcome.newForm > 0) {
      this.app.avatar.drawWeaponToHand(3.2);
    }
    this.app.hengdao?.setForm(outcome.newForm);
    this.app.hengdao?.triggerSlashTrail(0.95);
    const cfg = BLADE_FORMS[outcome.newForm];

    if (outcome.newForm > 0) {
      this.app.playerAnimator?.playOnce('castRaise', 0.45, 1.45);
      this.app.audio.playBreakthrough();
      this.app.audio.playLightning(outcome.newForm === 2);
      this.app.vfx.spawnLightningBolt(
        this.app.playerPos,
        outcome.newForm === 2 ? 0xa855f7 : 0x38bdf8,
        outcome.newForm === 2 ? 1.35 : 1.0);
      this.app.vfx.spawnThunderAuraBurst(this.app.playerPos, cfg.colorHex);
      this.app.vfx.spawnShockwave(this.app.playerPos, outcome.newForm === 2 ? 6.2 : 4.2, cfg.colorHex, 0.65);
      this.app.vfx.spawnBurst(this.app.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), cfg.colorHex, outcome.newForm === 2 ? 28 : 16);
      this.app.cameraRig.addShake(outcome.newForm === 2 ? 0.34 : 0.2);
      this.app.hud.spawnFloatingNumber(
        this.app.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
        outcome.newForm === 2 ? 'CHUNG GIẢI · CỰ ĐAO!' : 'NHỊ GIẢI · TRẢM YÊU!',
        cfg.colorCss,
        20
      );
      this.app.damage.applyRadiusDamage(this.app.playerPos, outcome.newForm === 2 ? 5.2 : 3.8, 0.9, 'Hoa');
    } else {
      this.app.audio.playDash();
    }
  }

  /**
   * Sekiro / Naraka Parry [F]:
   * - Parries BLUE attacks & enemy projectiles -> 0 dmg, stuns attacker 1.85s, counter-slash, resets CD!
   * - Trying to parry a RED Unblockable attack -> Guard Break (1.25x dmg); must Dodge [Shift / RMB]!
   */
  tryParry(): void {
    if (this.app.cds.parry > 0 || this.app.cds.parryWindow > 0 || this.app.player.hp <= 0) return;
    if (this.app.qinggong.mode !== 'ground') return;
    if (!this.app.quests.requireInput('mastery')) return;

    if (this.app.chargeActive) {
      this.app.charge.cancelChargeSkill(true);
    }
    this.app.playerAnimator?.cancelOneShot();
    this.app.bufferedAction = null;
    this.app.lungeVel.set(0, 0, 0);
    this.app.dashTimer = 0;

    this.app.avatar.drawWeaponToHand(2.6);
    const window = this.app.settings.parryAssist ? PARRY_WINDOW_ASSISTED : PARRY_WINDOW_SECONDS;
    this.app.cds.parryWindow = window;
    this.app.cds.parry = Math.max(PARRY_WHIFF_COOLDOWN, window + 0.2);

    this.app.playerAnimator?.playOnce('castRaise', 0.36, 1.85, 0.04);
    this.app.audio.playParryRaise();
    this.app.vfx.spawnParryBarrier(this.app.playerPos, this.app.playerYaw, window);
  }

  queueOrBasicAttack(): void {
    // Aerial Plunge Slam (Không Trung Trảm) when clicking Attack high in the sky!
    if (this.app.world && this.app.qinggong.mode !== 'ground') {
      const groundY = this.app.world.getGroundHeight(this.app.playerPos.x, this.app.playerPos.z);
      if (triggerAerialPlunge(this.app.qinggong, this.app.playerPos.y, groundY)) {
        this.app.avatar.drawWeaponToHand(3.0);
        this.app.hengdao?.triggerSlashTrail(0.9);
        this.app.playerAnimator?.cancelOneShot();
        this.app.audio.playSlash();
        if (this.app.cds.plungeLightning <= 0) {
          this.app.vfx.spawnAirStepRing(this.app.playerPos, 0xfbbf24, 2.4);
          this.app.hud.spawnFloatingNumber(
            this.app.playerPos.clone().add(new THREE.Vector3(0, 2.1, 0)),
            '⚔️ KHÔNG TRUNG TRẢM!',
            '#fbbf24',
            18
          );
        } else {
          this.app.vfx.spawnAirStepRing(this.app.playerPos, 0x94a3b8, 1.5);
          this.app.hud.spawnFloatingNumber(
            this.app.playerPos.clone().add(new THREE.Vector3(0, 2.1, 0)),
            `⬇️ Đáp Nhanh (Sét hồi ${this.app.cds.plungeLightning.toFixed(1)}s)`,
            '#94a3b8',
            15
          );
        }
        return;
      }
    }
    if (this.app.qinggong.mode === 'swim') {
      if (this.app.waterToastCd <= 0) {
        this.app.waterToastCd = 3.5;
        this.app.hud.showToast('🌊 Đang bơi: [Space] nhảy lên để chiến đấu');
      }
      return;
    }
    if (this.app.cds.basic > 0 || this.app.dashTimer > 0) {
      this.app.bufferedAction = { kind: 'basic', ttl: 0.22 };
      return;
    }
    this.tryBasicAttack();
  }

  queueOrVerticalAttack(): void {
    if (this.app.qinggong.mode === 'swim') return;
    if (this.app.world && this.app.qinggong.mode !== 'ground' && this.app.qinggong.mode !== 'water_run') {
      this.queueOrBasicAttack();
      return;
    }
    if (this.app.cds.vertical > 0) {
      this.app.hud.pulseSkillError('rmb');
      return;
    }
    if (this.app.cds.basic > 0 || this.app.dashTimer > 0) {
      this.app.bufferedAction = { kind: 'vertical', ttl: 0.24 };
      return;
    }
    this.tryVerticalAttack();
  }

  /** Right-Click Slow Heavy Vertical Long-Line Cleave (Phá Không Trường Trảm — 1 thick ~13m vertical line straight ahead + 3.5s CD!) */
  tryVerticalAttack(): void {
    if (this.app.cds.basic > 0 || this.app.cds.vertical > 0 || this.app.player.hp <= 0) return;
    const cls = HERO_CLASSES[this.app.player.classId];
    const bladeCfg = BLADE_FORMS[this.app.player.bladeForm];
    const hasteMult = this.app.player.hasteTimer > 0 ? 0.72 : 1.0;
    const cfg = RMB_HEAVY_CLEAVE_CONFIG;
    this.app.cds.basic = Math.max(cfg.recoveryLockSec, cls.basicAttackCooldown * 2.15) * hasteMult;
    this.app.cds.vertical = cfg.cooldownSec * hasteMult;
    this.comboStep = 0;
    this.comboResetTimer = 1.4;

    const effectiveLength = cls.basicAttackRange + bladeCfg.rangeBonus + cfg.lineLengthBonus;
    const nearest = this.findCombatTarget(effectiveLength + 2.5);
    if (nearest) {
      this.app.playerYaw = Math.atan2(nearest.position.x - this.app.playerPos.x, nearest.position.z - this.app.playerPos.z);
    } else {
      const fwd = this.app.cameraRig.getForwardFlat();
      this.app.playerYaw = Math.atan2(fwd.x, fwd.z);
    }

    const attackDir = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
    this.app.lungeVel.copy(attackDir).multiplyScalar(cfg.lungeSpeed);

    this.app.avatar.drawWeaponToHand(3.2);
    this.app.avatar.playSwing('cleave');
    this.app.hengdao?.setTrailColor(this.app.player.bladeForm > 0 ? null : parseInt(cls.accentColor.slice(1), 16));
    this.app.hengdao?.triggerSlashTrail(0.95);
    this.app.audio.playSlash();
    this.app.audio.playElectricCrack();
    this.app.cameraRig.addShake(0.24);

    const slashColor = this.app.player.bladeForm > 0 ? bladeCfg.colorHex : parseInt(cls.accentColor.slice(1), 16);
    this.app.vfx.spawnVerticalLongCleave(
      this.app.playerPos,
      this.app.playerYaw,
      slashColor,
      effectiveLength,
      cfg.lineHalfWidth,
      cfg.vfxDurationSec
    );
    this.app.damage.applyLineMeleeDamage(effectiveLength, cfg.lineHalfWidth, cfg.damageMultiplier, cls.element);
    gainBladeSpirit(this.app.player, cfg.bladeSpiritGain);

    if (this.app.player.bladeForm > 0) {
      this.app.vfx.spawnBladeWave({
        origin: this.app.playerPos.clone().add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(attackDir, 1.0),
        direction: attackDir,
        speed: this.app.player.bladeForm === 2 ? 20.0 : 16.5,
        damage: Math.round(computePlayerAttack(this.app.player) * (this.app.player.bladeForm === 2 ? 1.45 : 1.18)),
        element: this.app.player.bladeForm === 2 ? 'Hoa' : cls.element,
        color: bladeCfg.colorHex,
        scale: this.app.player.bladeForm === 2 ? 1.75 : 1.35,
      });
    }
  }

  queueOrCastSkill(slot: 1 | 2 | 3): void {
    if (!this.app.quests.requireInput('skills')) return;
    if (this.app.dashTimer > 0) {
      this.app.bufferedAction = { kind: `s${slot}` as 's1' | 's2' | 's3', ttl: 0.22 };
      return;
    }
    this.castSkill(slot);
  }

  tryBasicAttack(): void {
    if (this.app.cds.basic > 0 || this.app.player.hp <= 0) return;
    this.app.skillHitWindow = 0;
    const cls = HERO_CLASSES[this.app.player.classId];
    const arch = getHeroCombatArchetype(this.app.player.classId, cls.element);
    const dao = computeDaoFruitBonuses(this.app.ownedDaoFruits);
    const bladeCfg = BLADE_FORMS[this.app.player.bladeForm];
    const hasteMult = (this.app.player.hasteTimer > 0 ? 0.72 : 1.0) / arch.attackSpeedMult;
    this.app.cds.basic = cls.basicAttackCooldown * hasteMult;
    this.app.combatFocusTimer = Math.max(this.app.combatFocusTimer, 6.0);

    const finCfg = LMB_FINISHER_WIDE_CONFIG;
    const hitIdx = this.comboStep;
    this.comboStep = (this.comboStep + 1) % finCfg.comboHitCount;
    this.comboResetTimer = 1.45;

    const isFinisher = hitIdx === finCfg.finisherHitIndex;
    if (isFinisher) {
      this.app.cds.basic = Math.max(0.52, cls.basicAttackCooldown * 1.55) * hasteMult;
    }

    const effectiveRange = cls.basicAttackRange + bladeCfg.rangeBonus + (isFinisher ? finCfg.rangeBonus : 0);
    const nearest = this.findCombatTarget(effectiveRange + 3.8);
    if (nearest) {
      this.app.playerYaw = Math.atan2(nearest.position.x - this.app.playerPos.x, nearest.position.z - this.app.playerPos.z);
    } else {
      const fwd = this.app.cameraRig.getForwardFlat();
      this.app.playerYaw = Math.atan2(fwd.x, fwd.z);
    }

    const attackDir = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
    // Smooth forward combat lunge step so swings feel kinetic and responsive!
    this.app.lungeVel.copy(attackDir).multiplyScalar(isFinisher ? finCfg.lungeSpeed : 4.8);

    const comboMult = finCfg.hitMultipliers[hitIdx] ?? 1.0;
    const swing = COMBO_SWINGS[hitIdx] ?? 'crossLeft';
    this.app.avatar.drawWeaponToHand(2.8);
    this.app.avatar.playSwing(swing);
    this.app.hengdao?.setTrailColor(this.app.player.bladeForm > 0 ? null : parseInt(cls.accentColor.slice(1), 16));
    this.app.hengdao?.triggerSlashTrail(isFinisher ? 0.85 : 0.48);
    this.app.audio.playSlash();

    const slashColor = this.app.player.bladeForm > 0 ? bladeCfg.colorHex : parseInt(cls.accentColor.slice(1), 16);
    if (isFinisher) {
      // 5th-hit LMB Combo Finisher: Wide Sweeping Horizontal Crescent Cleave!
      this.app.vfx.spawnHeavyWideSlashArc(
        this.app.playerPos,
        this.app.playerYaw,
        slashColor,
        effectiveRange,
        finCfg.vfxArcSpanRad,
        finCfg.vfxDurationSec,
        swing
      );
      this.app.vfx.blade.spawnFinisherDebris(this.app.playerPos, attackDir, effectiveRange, cls.element);
      if (cls.element === 'Loi') this.app.audio.playElectricCrack();
      this.app.cameraRig.addShake(0.18);
      this.app.damage.applyConeMeleeDamage(effectiveRange, finCfg.coneAngleRad, comboMult, cls.element);
    } else {
      this.app.vfx.spawnSlashArc(this.app.playerPos, this.app.playerYaw, slashColor, effectiveRange, swing);
      this.app.damage.applyConeMeleeDamage(effectiveRange, Math.PI * 0.84, comboMult, cls.element);
    }

    const fireWave =
      bladeCfg.waveEveryHit ||
      (bladeCfg.waveOnFinisher && isFinisher) ||
      (arch.firesFlyingSwordOnCombo && (hitIdx === 2 || isFinisher));
    if (fireWave) {
      this.app.vfx.spawnBladeWave({
        origin: this.app.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(attackDir, 0.9),
        direction: attackDir,
        speed: this.app.player.bladeForm === 2 ? 18.0 : 16.5,
        damage: Math.round(computePlayerAttack(this.app.player) * (this.app.player.bladeForm === 2 ? 1.15 : 0.88)),
        element: this.app.player.bladeForm === 2 ? 'Hoa' : cls.element,
        color: bladeCfg.colorHex,
        scale: this.app.player.bladeForm === 2 ? 1.45 : 0.92,
      });
    }
    // Roguelite Dao Fruit: Cửu Tiêu Thần Lôi strikes target with lightning on LMB 5th finisher!
    if (isFinisher && dao.finisherCallsLightning && nearest && nearest.state !== 'dead') {
      this.app.vfx.spawnLightningBolt(nearest.position, 0xa855f7);
      this.app.audio.playElectricCrack();
      this.app.damage.dealDamageToEnemy(nearest, 1.35, 'Loi', 0.25);
    }
  }

  castSkill(slot: 1 | 2 | 3): void {
    if (this.app.player.hp <= 0 || !this.app.world) return;
    const idx = slot - 1;
    const cls = HERO_CLASSES[this.app.player.classId];
    const baseSkill = cls.skills[idx];
    const slotKey: SkillSlotKey = slot === 1 ? 's1' : slot === 2 ? 's2' : 's3';
    const skillLv = getHeroSkillLevel(this.app.skillForge, this.app.player.classId, slotKey);
    const scaled = getScaledSkillStats(baseSkill.damageMultiplier, baseSkill.cooldown, baseSkill.radius, skillLv);
    const skill = {
      ...baseSkill,
      damageMultiplier: scaled.damageMultiplier,
      cooldown: scaled.cooldown,
      radius: scaled.radius,
    };

    if (this.app.cds.skills[idx] > 0) {
      this.app.hud.pulseSkillError(String(slot));
      return;
    }
    if (this.app.player.mp < skill.mpCost) {
      this.app.hud.pulseSkillError(String(slot));
      return;
    }

    this.app.player.mp -= skill.mpCost;
    this.app.cds.skills[idx] = skill.cooldown;
    this.app.skillHitWindow = 2;
    this.app.avatar.drawWeaponToHand(3.0);
    this.app.hengdao?.triggerSlashTrail(0.78);

    // Lv.3 & Lv.5 Skill Breakthrough bonus pulse!
    if (scaled.extraHits > 0) {
      this.app.vfx.skills.surge(this.app.playerPos, skill.element, scaled.extraHits >= 2);
    }

    const nearest = this.findCombatTarget(Math.max(skill.range, 8));
    if (nearest) {
      this.app.playerYaw = Math.atan2(nearest.position.x - this.app.playerPos.x, nearest.position.z - this.app.playerPos.z);
    } else {
      const fwd = this.app.cameraRig.getForwardFlat();
      this.app.playerYaw = Math.atan2(fwd.x, fwd.z);
    }
    const dir = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
    const atk = computePlayerAttack(this.app.player);
    // Drawn by the table in data/vfx/skillVfx.ts; the cases below only decide what the skill does.
    const show = (extra: Partial<SkillCast> = {}): void =>
      this.app.vfx.skills.cast({
        kind: skill.kind,
        element: skill.element,
        accent: skill.colorHex,
        origin: this.app.playerPos.clone(),
        yaw: this.app.playerYaw,
        radius: skill.radius,
        ...extra,
      });
    const inReach = (pad: number): EnemyEntity[] =>
      this.app.enemies.enemies.filter((e) => e.state !== 'dead' && e.position.distanceTo(this.app.playerPos) <= skill.radius + pad);
    const feet = (list: readonly EnemyEntity[]): THREE.Vector3[] => list.map((e) => e.position.clone());
    if (skill.element === 'Loi') this.app.audio.playElectricCrack();

    switch (skill.kind) {
      case 'aoe_self': {
        this.app.playerAnimator?.playOnce('spin', 0.56, 1.6);
        this.app.audio.playSlash();
        show({ victims: feet(inReach(1.2)) });
        this.app.cameraRig.addShake(0.24);
        gainBladeSpirit(this.app.player, 22);
        this.app.damage.applyRadiusDamage(this.app.playerPos, skill.radius, skill.damageMultiplier, skill.element);
        break;
      }
      case 'shield_buff': {
        this.app.player.shieldTimer = 6.0;
        const healAmt = Math.round(this.app.player.maxHp * 0.18);
        this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + healAmt);
        gainBladeSpirit(this.app.player, 18);
        this.app.playerAnimator?.playOnce('castRaise', 0.4, 1.4);
        this.app.audio.playHeal();
        show({ radius: 3 });
        this.app.avatar.setShieldColor(ELEMENT_COLORS[skill.element]);
        this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `${skill.icon} HỘ THỂ +${healAmt}`, ELEMENT_BADGES[skill.element].colorCss, 17);
        break;
      }
      case 'sword_rain': {
        const targetPos = nearest ? nearest.position.clone() : this.app.playerPos.clone().addScaledVector(dir, 5.5);
        this.app.playerAnimator?.playOnce('cast', 0.5, 1.5);
        this.app.audio.playCast();
        this.app.audio.playSlash();
        show({ target: targetPos });
        this.app.cameraRig.addShake(0.32);
        gainBladeSpirit(this.app.player, 20);
        this.app.damage.applyRadiusDamage(targetPos, skill.radius, skill.damageMultiplier, skill.element);
        break;
      }
      case 'projectile_aoe': {
        this.app.playerAnimator?.playOnce('attack3', 0.4, 1.3, 0.05, 0.7);
        this.app.lungeVel.copy(dir).multiplyScalar(5.0);
        this.app.audio.playCast();
        show();
        gainBladeSpirit(this.app.player, 16);
        this.app.vfx.spawnBladeWave({
          origin: this.app.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(dir, 0.8),
          direction: dir,
          speed: 15.5,
          damage: Math.round(atk * skill.damageMultiplier),
          element: skill.element,
          color: ELEMENT_COLORS[skill.element],
          accent: skill.colorHex,
          scale: 1.55,
        });
        break;
      }
      case 'lightning_strike': {
        this.app.playerAnimator?.playOnce('cast', 0.46, 1.45);
        if (skill.element === 'Loi') this.app.audio.playLightning(true);
        else this.app.audio.playBreakthrough();
        this.app.cameraRig.addShake(0.32);
        gainBladeSpirit(this.app.player, 22);
        const targets = this.app.enemies.enemies
          .filter((e) => e.state !== 'dead' && e.position.distanceTo(this.app.playerPos) <= skill.range)
          .sort((a, b) => a.position.distanceTo(this.app.playerPos) - b.position.distanceTo(this.app.playerPos))
          .slice(0, 4);
        const target = targets[0]?.position.clone() ?? this.app.playerPos.clone().addScaledVector(dir, 5.5);
        show({ target, victims: feet(targets), radius: 4 });
        for (const t of targets) this.app.damage.dealDamageToEnemy(t, skill.damageMultiplier, skill.element);
        break;
      }
      case 'dash_slash': {
        this.app.playerAnimator?.playOnce('dodge', 0.38, 1.6);
        this.app.audio.playDash();
        this.app.cds.invuln = 0.48;
        gainBladeSpirit(this.app.player, 18);
        const start = this.app.playerPos.clone();
        const steps = 6;
        const hitSet = new Set<string>();
        const victims: THREE.Vector3[] = [];
        for (let s = 1; s <= steps; s++) {
          const nextX = this.app.playerPos.x + dir.x * (skill.range / steps);
          const nextZ = this.app.playerPos.z + dir.z * (skill.range / steps);
          const resolved = resolveCircleCollisions(nextX, nextZ, 0.55, this.app.world.colliders, this.app.playerPos.y);
          this.app.playerPos.x = resolved.x;
          this.app.playerPos.z = resolved.z;
          this.app.playerPos.y =
            this.app.world.getWalkableHeight?.(resolved.x, resolved.z, this.app.playerPos.y) ??
            this.app.world.getGroundHeight(resolved.x, resolved.z);
          for (const e of this.app.enemies.enemies) {
            if (e.state === 'dead' || hitSet.has(e.id)) continue;
            if (e.position.distanceTo(this.app.playerPos) <= skill.radius) {
              hitSet.add(e.id);
              victims.push(e.position.clone());
              this.app.damage.dealDamageToEnemy(e, skill.damageMultiplier, skill.element, 0.35);
            }
          }
        }
        show({ origin: start, end: this.app.playerPos.clone(), victims });
        break;
      }
      case 'heal_buff': {
        const ratio = skill.element === 'Thuy' ? 0.42 : 0.36;
        healActiveSquad(this.app.partyRoster, this.app.activeSquad, this.app.player, ratio);
        const healAmt = Math.round(this.app.player.maxHp * ratio);
        this.app.player.hasteTimer = 6.0;
        gainBladeSpirit(this.app.player, 20);
        this.app.playerAnimator?.playOnce('castRaise', 0.42, 1.35);
        this.app.audio.playHeal();
        show({ radius: 5 });
        this.app.hud.spawnFloatingNumber(
          this.app.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
          `${skill.icon} HỒI TOÀN ĐỘI +${healAmt} HP!`,
          '#34d399',
          17
        );
        break;
      }
      case 'water_surge': {
        this.app.playerAnimator?.playOnce('attack3', 0.42, 1.3, 0.05, 0.7);
        this.app.lungeVel.copy(dir).multiplyScalar(4.8);
        this.app.audio.playCast();
        show();
        gainBladeSpirit(this.app.player, 18);
        this.app.vfx.spawnBladeWave({
          origin: this.app.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)).addScaledVector(dir, 0.9),
          direction: dir,
          speed: 16.5,
          damage: Math.round(atk * skill.damageMultiplier),
          element: skill.element,
          color: ELEMENT_COLORS[skill.element],
          accent: skill.colorHex,
          scale: 1.7,
        });
        this.app.damage.applyConeMeleeDamage(5.8, Math.PI * 0.9, skill.damageMultiplier * 0.65, skill.element);
        break;
      }
      case 'earth_slam': {
        this.app.playerAnimator?.playOnce('attack3', 0.5, 1.25, 0.05, 0.68);
        this.app.audio.playBreakthrough();
        this.app.cameraRig.addShake(0.36);
        show();
        gainBladeSpirit(this.app.player, 24);
        for (const e of this.app.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(this.app.playerPos) <= skill.radius + 0.8) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.2);
            e.defShredTimer = Math.max(e.defShredTimer, 6.0);
            this.app.damage.dealDamageToEnemy(e, skill.damageMultiplier, skill.element);
          }
        }
        break;
      }
      case 'blood_vortex': {
        this.app.playerAnimator?.playOnce('spin', 0.55, 1.65);
        this.app.audio.playSlash();
        this.app.audio.playHit(true);
        this.app.cameraRig.addShake(0.28);
        show({ victims: feet(inReach(0.8)) });
        gainBladeSpirit(this.app.player, 24);
        let hits = 0;
        for (const e of this.app.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(this.app.playerPos) <= skill.radius + 0.8) {
            hits++;
            this.app.damage.dealDamageToEnemy(e, skill.damageMultiplier, skill.element, 0.3);
          }
        }
        if (hits > 0) {
          const leech = Math.round(this.app.player.maxHp * Math.min(0.32, hits * 0.08));
          this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + leech);
          this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `🩸 HÚT MÁU +${leech}`, '#fb7185', 16);
        }
        break;
      }
      case 'fan_projectiles': {
        this.app.playerAnimator?.playOnce('attack2', 0.36, 1.6);
        this.app.audio.playSlash();
        show();
        gainBladeSpirit(this.app.player, 15);
        const spread = [-0.36, -0.18, 0, 0.18, 0.36];
        for (const offsetAngle of spread) {
          const a = this.app.playerYaw + offsetAngle;
          this.app.vfx.skills.missile({
            origin: this.app.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 17.5,
            damage: Math.round(atk * skill.damageMultiplier),
            element: skill.element,
            scale: 0.72,
          });
        }
        break;
      }
    }
  }

  /** Naraka / AAA combat targeting: Lock-On target first, then enemy closest to camera crosshair! */
  findCombatTarget(maxRange: number): EnemyEntity | null {
    if (this.app.lockedEnemy && this.app.lockedEnemy.state !== 'dead') {
      const d = Math.hypot(
        this.app.lockedEnemy.position.x - this.app.playerPos.x,
        this.app.lockedEnemy.position.z - this.app.playerPos.z
      );
      if (d <= maxRange + 4) return this.app.lockedEnemy;
    }

    const camFwd = this.app.cameraRig.getForwardFlat();
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    for (const e of this.app.enemies.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.position.x - this.app.playerPos.x;
      const dz = e.position.z - this.app.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxRange) continue;
      const dot = d > 0.05 ? (dx * camFwd.x + dz * camFwd.z) / d : 1;
      // Ignore enemies behind the camera unless they are directly touching the player (<2.4m)
      if (dot < -0.1 && d > 2.4) continue;
      const score = d * (1.45 - Math.max(-0.2, dot));
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  tickCombat(dt: number, simDt: number): void {
    // Hold-LMB (>0.28s) seamlessly enters 3-Tier Charged Skill on ground (guarded 1-shot per hold -> ZERO spam!)
    if (
      this.app.lmbHolding &&
      !this.app.lmbChargeAttempted &&
      !this.app.chargeActive &&
      this.app.qinggong.mode === 'ground' &&
      !this.app.hud.isModalOpen() &&
      performance.now() - this.app.lmbDownTime >= 280
    ) {
      this.app.lmbChargeAttempted = true;
      this.app.charge.startChargeSkill();
    }

    this.app.cds.tick(dt, simDt);
    this.app.player.shieldTimer = Math.max(0, this.app.player.shieldTimer - simDt);
    this.app.player.hasteTimer = Math.max(0, this.app.player.hasteTimer - simDt);

    // Tick off-field party cooldowns & sync active heroine snapshot
    tickPartyOffField(this.app.partyRoster, this.app.player.classId, simDt);
    const activeMember = this.app.partyRoster[this.app.player.classId];
    if (activeMember) {
      activeMember.hp = this.app.player.hp;
      activeMember.maxHp = this.app.player.maxHp;
      activeMember.mp = this.app.player.mp;
      activeMember.maxMp = this.app.player.maxMp;
      activeMember.skillCds = [...this.app.cds.skills] as [number, number, number];
      activeMember.ultCd = this.app.cds.ult;
      activeMember.chargeCd = this.app.cds.charge;
    }

    this.app.charge.updateChargeSkill(simDt);

    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    // Flush buffered combat input the exact millisecond cooldown/dash finishes!
    if (this.app.bufferedAction) {
      this.app.bufferedAction.ttl -= dt;
      if (this.app.bufferedAction.ttl <= 0) {
        this.app.bufferedAction = null;
      } else if (this.app.dashTimer <= 0) {
        const act = this.app.bufferedAction.kind;
        if (act === 'basic' && this.app.cds.basic <= 0) {
          this.app.bufferedAction = null;
          this.tryBasicAttack();
        } else if (act === 'vertical' && this.app.cds.basic <= 0 && this.app.cds.vertical <= 0) {
          this.app.bufferedAction = null;
          this.tryVerticalAttack();
        } else if (act === 's1' || act === 's2' || act === 's3') {
          this.app.bufferedAction = null;
          this.castSkill(Number(act[1]) as 1 | 2 | 3);
        }
      }
    }

    if (this.app.player.hp > 0) {
      const mpRate = this.app.dungeon.has('linh_mach_kho') ? 0 : this.app.mapBuffSpeed ? 11.5 : 8.5;
      this.app.player.mp = Math.min(this.app.player.maxMp, this.app.player.mp + mpRate * dt);
      const bladeTick = tickBladeSpirit(this.app.player, dt);
      if (bladeTick.reverted) {
        this.app.hengdao?.setForm(0);
        this.app.hud.showToast('Đao Ý đã cạn — Trảm Yêu Hoành Đao thu về hình thái Tĩnh Đao.');
      }
    }
  }
}
