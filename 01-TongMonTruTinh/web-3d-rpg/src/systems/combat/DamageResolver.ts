import * as THREE from 'three';
import { getHeroCombatArchetype, resolveExecutionFinisher } from '../../core/combatDepth';
import { computeDaoFruitBonuses } from '../../core/xianxiaBreakthrough';
import {
  ELEMENT_BADGES,
  grantPartyElementalEnergy,
  resolveElementalReaction,
} from '../../core/genshinMechanics';
import {
  AttackSignalKind,
  calculateDamage,
  computePlayerAttack,
  computePlayerDefense,
  gainBladeSpirit,
  PARRY_GUARD_BREAK_COOLDOWN,
  resolveDefenseOutcome,
} from '../../core/combatMath';
import { ElementType } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { BLADE_FORMS } from '../../data/bladeForms';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

/** From this damage multiplier on, a hit is drawn as a heavy one. */
const HEAVY_HIT_MULT = 1.5;

/** Who gets hit, for how much, and what happens when something dies. */
export class DamageResolver {
  constructor(private readonly app: GameApp) {}

  /** Forward rectangular corridor melee damage for RMB Giant Long Vertical Cleave */
  applyLineMeleeDamage(length: number, halfWidth: number, mult: number, element: ElementType): void {
    const forward = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
    const right = new THREE.Vector3(Math.cos(this.app.playerYaw), 0, -Math.sin(this.app.playerYaw));
    for (const enemy of this.app.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const toEnemy = new THREE.Vector3().subVectors(enemy.position, this.app.playerPos);
      toEnemy.y = 0;
      const pad = enemy.archetype.isBoss ? 1.25 : 0.78;
      const forwardProj = toEnemy.dot(forward);
      const lateralDist = Math.abs(toEnemy.dot(right));
      if (forwardProj >= -0.8 && forwardProj <= length + pad && lateralDist <= halfWidth + pad) {
        this.dealDamageToEnemy(enemy, mult, element);
      }
    }
    // Smash destructibles along the entire forward vertical cleave line!
    for (let d = 2.0; d <= length; d += 3.0) {
      const sample = this.app.playerPos.clone().addScaledVector(forward, d);
      this.smashDestructiblesNear(sample, halfWidth + 0.8);
    }
  }

  applyConeMeleeDamage(range: number, coneAngle: number, mult: number, element: ElementType): void {
    const forward = new THREE.Vector3(Math.sin(this.app.playerYaw), 0, Math.cos(this.app.playerYaw));
    for (const enemy of this.app.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const toEnemy = new THREE.Vector3().subVectors(enemy.position, this.app.playerPos);
      toEnemy.y = 0;
      const dist = toEnemy.length();
      const pad = enemy.archetype.isBoss ? 1.15 : 0.72;
      if (dist > range + pad) continue;
      const angle = Math.acos(THREE.MathUtils.clamp(forward.dot(toEnemy.normalize()), -1, 1));
      if (angle <= coneAngle * 0.5 || dist < 1.45) {
        this.dealDamageToEnemy(enemy, mult, element);
      }
    }
    this.smashDestructiblesNear(this.app.playerPos, range + 0.8);
  }

  applyRadiusDamage(center: THREE.Vector3, radius: number, mult: number, element: ElementType): void {
    for (const enemy of this.app.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const pad = enemy.archetype.isBoss ? 1.05 : 0.65;
      if (enemy.position.distanceTo(center) <= radius + pad) {
        this.dealDamageToEnemy(enemy, mult, element);
      }
    }
    this.smashDestructiblesNear(center, radius + 0.6);
  }

  smashDestructiblesNear(center: THREE.Vector3, radius: number): void {
    if (!this.app.world) return;
    for (const ds of this.app.world.destructibles) {
      if (ds.broken) continue;
      if (ds.position.distanceTo(center) <= radius) {
        ds.broken = true;
        ds.root.visible = false;
        if (ds.collider) ds.collider.active = false;
        this.app.audio.playBreakProp();
        this.app.vfx.spawnBurst(ds.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xd97706, 12);
        gainBladeSpirit(this.app.player, 10);
        this.app.vfx.spawnLootDrop('stone', ds.stoneReward, ds.position.clone());
        if (Math.random() < 0.25) {
          this.app.vfx.spawnLootDrop('pill', 1, ds.position.clone().add(new THREE.Vector3(0.4, 0, 0.3)));
        }
      }
    }
  }

  dealDamageToEnemy(
    enemy: EnemyEntity,
    skillMult: number,
    element: ElementType,
    bonusCrit = 0,
    isReactionSplash = false,
    applyAura = true
  ): void {
    if (this.app.skillHitWindow > 0 && !isReactionSplash) {
      this.app.skillHitWindow = 0; // One credit per cast, however many enemies it hits.
      this.app.bus.emit({ type: 'signal', key: 'skill:hit', count: 1 });
    }
    const cls = HERO_CLASSES[this.app.player.classId];
    const arch = getHeroCombatArchetype(this.app.player.classId, cls.element);
    const dao = computeDaoFruitBonuses(this.app.ownedDaoFruits);
    const bladeCfg = BLADE_FORMS[this.app.player.bladeForm];
    const lowHpMult =
      dao.lowHpBerserkPct > 0 && this.app.player.hp < this.app.player.maxHp * 0.6
        ? 1 + dao.lowHpBerserkPct
        : 1.0;
    const swapMult = this.app.swapFuryTimer > 0 ? 1.35 : 1.0;
    const atkBuff = (this.app.mapBuffAtk ? 1.25 : 1.0) * dao.attackMult * lowHpMult * swapMult;
    const critBuff = (this.app.mapBuffCrit ? 0.25 : 0) + dao.critBonus;
    const effectiveDefense = enemy.defShredTimer > 0 ? Math.round(enemy.defense * 0.6) : enemy.defense;
    this.app.combatFocusTimer = Math.max(this.app.combatFocusTimer, 8.0);

    // Evaluate Genshin Elemental Aura & Reactions!
    const rx =
      applyAura && !isReactionSplash
        ? resolveElementalReaction(enemy.auraElement, element)
        : null;
    const rxMult = rx?.triggered ? (rx.directDamageMult ?? 1.0) * arch.reactionDamageMult : (rx?.directDamageMult ?? 1.0);

    const { gear } = this.app.player;
    const chaosMult = rx?.triggered && this.app.dungeon.has('ngu_hanh') ? 1.5 : 1;
    const zoneMult = isReactionSplash ? 1 : this.app.mechanics.outgoingMult(enemy, element);
    const res = calculateDamage({
      rawAttack: Math.round(computePlayerAttack(this.app.player) * atkBuff),
      skillMultiplier: skillMult * rxMult * zoneMult * chaosMult * (1 + (gear?.elemPct ?? 0)),
      targetDefense: effectiveDefense,
      attackerElement: element,
      defenderElement: enemy.archetype.element,
      critChance: Math.min(1.0, cls.critChance + bonusCrit + critBuff + (gear?.crit ?? 0)),
    });
    if (res.isCrit && gear?.critDmg) res.amount = Math.round(res.amount * (1 + gear.critDmg));
    if (!isReactionSplash) this.app.dungeon.onDamageDealt(res.amount);

    const knock = new THREE.Vector3().subVectors(enemy.position, this.app.playerPos).setY(0).normalize();
    const { killed } = this.app.enemies.damageEnemy(enemy, res.amount, knock);

    // Phase 2: Posture (Hộ Thể) damage on every hit -> triggers 4s Break & [E] Trảm Sát!
    if (!killed && !isReactionSplash) {
      const basePosture = Math.min(36, 9 + skillMult * 7.5);
      const pDmg = basePosture * arch.postureDamageMult * dao.postureMult;
      const { justBroken } = this.app.enemies.applyPostureHit(enemy, pDmg);
      if (justBroken) {
        this.app.vfx.hits.postureBreak(enemy.position, enemy.archetype.targetHeight);
        this.app.hitStop(0.09);
        sharedStyleUniforms.uImpactPulse.value = Math.max(sharedStyleUniforms.uImpactPulse.value, 0.82);
        this.app.cameraRig.addShake(0.32);
        this.app.audio.playParryClash();
        this.app.hud.spawnFloatingNumber(
          enemy.position.clone().add(new THREE.Vector3(0, enemy.archetype.targetHeight + 0.85, 0)),
          '⚡ PHÁ THẾ! [E] TRẢM SÁT!',
          '#fde047',
          22
        );
        this.app.hud.showToast(`⚡ ${enemy.displayName} vỡ hộ thể: nhấn [E] trảm sát!`);
      }
    }

    this.app.audio.playHit(res.isCrit);
    const height = enemy.archetype.targetHeight;
    this.app.vfx.hits.hit({
      at: enemy.position.clone().setY(enemy.position.y + height * 0.58),
      dir: knock,
      element,
      strength: res.isCrit ? 'crit' : skillMult >= HEAVY_HIT_MULT ? 'heavy' : 'normal',
      scale: THREE.MathUtils.clamp(height / 1.8, 0.8, 1.9),
    });

    if (this.app.player.bladeForm === 0) {
      gainBladeSpirit(this.app.player, 12);
    }
    const totalStealRatio = (bladeCfg.lifeStealRatio ?? 0) + dao.lifesteal + (gear?.steal ?? 0);
    if (totalStealRatio > 0) {
      // Tied to the hero's own health, or late attack values would make anyone immortal.
      const steal = Math.max(1, Math.round(Math.min(res.amount, this.app.player.maxHp * 0.12) * totalStealRatio));
      this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + steal);
    }

    const dmgText = res.isCrit ? `CRIT ${res.amount}!` : `${res.amount}`;
    const yTop = enemy.archetype.targetHeight + 0.3;
    this.app.hud.spawnFloatingNumber(
      enemy.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, yTop, 0)),
      dmgText,
      res.isCrit ? '#fbbf24' : '#f8fafc',
      res.isCrit ? 22 : 17
    );

    if (rx) {
      enemy.auraElement = rx.nextAura;
      enemy.auraTimer = rx.nextAuraDuration;
      if (rx.triggered && rx.reactionId && rx.label && rx.colorHex && rx.colorCss) {
        this.app.audio.playElementalReaction(rx.reactionId);
        this.app.vfx.spawnElementalReactionVfx(enemy.position, rx.reactionId, rx.colorHex);
        this.app.cameraRig.addShake(rx.reactionId === 'overload' ? 0.36 : 0.22);
        this.app.hitStop(0.042, true);
        sharedStyleUniforms.uImpactPulse.value = Math.max(sharedStyleUniforms.uImpactPulse.value, 0.72);
        this.app.hud.spawnFloatingNumber(
          enemy.position.clone().add(new THREE.Vector3(0, yTop + 0.58, 0)),
          rx.label,
          rx.colorCss,
          19
        );
        if (rx.applyBurningSec > 0) {
          enemy.burningTimer = Math.max(enemy.burningTimer, rx.applyBurningSec);
          enemy.burningTickTimer = 0.55;
        }
        if (rx.applyDefShredSec > 0) {
          enemy.defShredTimer = Math.max(enemy.defShredTimer, rx.applyDefShredSec);
        }
        if (rx.applyStunSec > 0 && !enemy.archetype.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, rx.applyStunSec);
        }
        if (rx.applyFreezeSec > 0 && !enemy.archetype.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, rx.applyFreezeSec);
        }
        if (rx.reactionId === 'electro_charged') {
          const arcPts = [enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0))];
          for (const other of this.app.enemies.enemies) {
            if (other.state !== 'dead' && other.id !== enemy.id && other.position.distanceTo(enemy.position) <= 6.2 && arcPts.length < 4) {
              arcPts.push(other.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
            }
          }
          if (arcPts.length >= 2) this.app.vfx.spawnChainLightning(arcPts, 0x818cf8);
        }
        if (rx.bonusEnergyOrbs > 0) {
          this.app.vfx.spawnElementalOrbs(enemy.position, rx.bonusEnergyOrbs, rx.colorHex, 8, 5);
        }
        if (rx.aoeDamageMult > 0 && rx.aoeRadius > 0) {
          for (const other of this.app.enemies.enemies) {
            if (other.state === 'dead' || other.id === enemy.id) continue;
            if (other.position.distanceTo(enemy.position) <= rx.aoeRadius) {
              this.dealDamageToEnemy(other, rx.aoeDamageMult, element, 0.1, true, false);
            }
          }
        }
      } else if (skillMult >= 1.5) {
        // Skill hits also release 1-2 Genshin Elemental Orbs!
        this.app.vfx.spawnElementalOrbs(enemy.position, 1, ELEMENT_BADGES[element].colorHex, 6, 3);
      }
    } else if (res.elementLabel) {
      this.app.hud.spawnFloatingNumber(
        enemy.position.clone().add(new THREE.Vector3(0, yTop + 0.45, 0)),
        res.elementLabel,
        '#c084fc',
        13
      );
    }

    if (killed) {
      this.onEnemyKilled(enemy);
    }
  }

  onEnemyKilled(enemy: EnemyEntity): void {
    this.app.player.defeatedEnemies += 1;
    this.app.mechanics.onEnemyKilled(enemy);
    gainBladeSpirit(this.app.player, enemy.eliteAffix ? 28 : 18);

    // Venom Parasite (Cổ Độc Ma Nhân) triggers a telegraphed toxic death explosion!
    if (enemy.archetype.kind === 'parasite') {
      const boomPos = enemy.position.clone();
      this.app.hud.spawnFloatingNumber(boomPos.clone().add(new THREE.Vector3(0, 2.3, 0)), '☠️ TỰ BẠO ĐỘC VỰC!', '#4ade80', 16);
      this.app.vfx.spawnTelegraph(
        boomPos,
        3.2,
        0.85,
        Math.round(enemy.attack * 1.45),
        (pos, rad, dmg) => {
          this.app.vfx.spawnHazardPool(pos, rad, 4.0, Math.round(enemy.attack * 0.35), 'Moc');
          if (Math.hypot(this.app.playerPos.x - pos.x, this.app.playerPos.z - pos.z) <= rad + 0.3) {
            this.damagePlayer(dmg, 'Moc');
          }
        },
        { signal: 'red', element: 'Moc' }
      );
    }

    this.app.progression.grantPlayerXp(enemy.xpReward);
    if (enemy.archetype.isBoss || enemy.archetype.isMiniBoss) {
      this.app.skillForge.skillPoints += enemy.archetype.isBoss ? 2 : 1;
    }
    this.app.vfx.spawnElementalOrbs(enemy.position, enemy.archetype.isBoss ? 5 : 2, 0xc084fc, 10, 6);

    this.app.vfx.spawnLootDrop('stone', Math.round(enemy.stoneReward * this.app.mechanics.rewardMult()), enemy.position.clone().add(new THREE.Vector3(0.4, 0, 0.3)));
    if (Math.random() < 0.42 || enemy.archetype.isBoss || enemy.eliteAffix) {
      this.app.vfx.spawnLootDrop('pill', 1, enemy.position.clone().add(new THREE.Vector3(-0.5, 0, -0.3)));
    }

    if (!enemy.isHeartDemon) {
      this.app.story.reportKill(enemy);
      if (this.app.world && !this.app.world.isOpenWorld) this.app.dungeon.onKill(enemy);
    }

    if (enemy.isHeartDemon && this.app.tribulation?.active) {
      this.app.tribulation.heartDemonDefeated = true;
      this.app.hud.showToast('⚔️ Đã trảm Tâm Ma! Còn Thiên Lôi.');
      this.app.hud.updateTribulationBanner(this.app.tribulation);
    }

    if (enemy.archetype.isBoss && this.app.world) {
      if (this.app.world.isOpenWorld) {
        this.app.vfx.spawnShockwave(enemy.position, 6.2, 0xfbbf24, 0.85);
        this.app.audio.playBreakthrough();
        this.app.cameraRig.addShake(0.45);
        this.app.hud.showToast(
          `🏆 Hạ ${enemy.displayName}! +${enemy.xpReward} XP · +${enemy.stoneReward} Linh Thạch`
        );
        setTimeout(() => this.app.progression.promptDaoFruitChoice(`Chiến Lợi Phẩm Boss · ${enemy.displayName}`), 900);
      } else {
        this.app.player.bossDefeated = true;
        this.app.player.highestMapCleared = Math.max(this.app.player.highestMapCleared, this.app.player.currentMapId);
        const loot = this.app.dungeon.finish(enemy);
        this.app.world.nextMapPortal.active = true;
        this.app.world.nextMapPortal.group.visible = true;
        this.app.vfx.spawnShockwave(this.app.world.nextMapPortal.position, 5.5, 0x22d3ee, 0.8);
        this.app.audio.playBreakthrough();
        this.app.cameraRig.addShake(0.45);
        setTimeout(() => {
          this.app.cameraRig.exitLock();
          this.app.hud.openEndModal(true, this.app.player, loot);
        }, 1100);
      }
    } else if (enemy.archetype.isMiniBoss) {
      setTimeout(() => this.app.progression.promptDaoFruitChoice(`Đạo Quả Tinh Anh · ${enemy.displayName}`), 650);
    }

    this.app.session.persistProgress();
  }

  damagePlayer(
    rawDamage: number,
    attackerElement: ElementType,
    signal: AttackSignalKind = 'red',
    attacker?: EnemyEntity
  ): void {
    if (this.app.player.hp <= 0) return;

    const outcome = resolveDefenseOutcome({
      signal,
      parryActive: this.app.cds.parryWindow > 0,
      dodgeActive: this.app.cds.dodgeWindow > 0,
    });

    if (outcome.kind === 'perfect_dodge') {
      if (this.app.cds.perfectDodge <= 0) {
        this.app.cds.perfectDodge = 0.45;
        this.app.cds.dash = Math.max(0, this.app.cds.dash - 0.5);
        this.app.hitStop(0.055);
        gainBladeSpirit(this.app.player, outcome.bladeSpiritGain);
        this.app.player.mp = Math.min(this.app.player.maxMp, this.app.player.mp + outcome.mpGain);
        grantPartyElementalEnergy(this.app.partyRoster, this.app.player.classId, outcome.burstEnergyGain, 0);
        this.app.audio.playPerfectDodge();
        this.app.vfx.hits.dodge(this.app.playerPos, this.app.playerYaw);
        this.app.hud.spawnFloatingNumber(
          this.app.playerPos.clone().add(new THREE.Vector3(0, 2.4, 0)),
          signal === 'red' ? '✨ NÉ ĐÒN ĐỎ HOÀN MỸ!' : '✨ NÉ HOÀN MỸ!',
          '#38bdf8',
          19
        );
      }
      return;
    }

    if (outcome.kind === 'parried') {
      this.app.cds.parryWindow = 0;
      if (outcome.resetParryCd) this.app.cds.parry = 0;
      this.app.cds.invuln = Math.max(this.app.cds.invuln, 0.55);
      this.app.hitStop(0.09);
      this.app.cameraRig.addShake(0.32);
      sharedStyleUniforms.uImpactPulse.value = Math.max(sharedStyleUniforms.uImpactPulse.value, 0.78);
      gainBladeSpirit(this.app.player, outcome.bladeSpiritGain);
      this.app.player.mp = Math.min(this.app.player.maxMp, this.app.player.mp + outcome.mpGain);
      grantPartyElementalEnergy(this.app.partyRoster, this.app.player.classId, outcome.burstEnergyGain, 0);
      this.app.audio.playParryClash();
      this.app.vfx.spawnParryClashBurst(this.app.playerPos, this.app.playerYaw);
      this.app.hengdao?.triggerSlashTrail(0.65);
      this.app.playerAnimator?.playOnce('attack2', 0.34, 1.5, 0.03, 0.27);
      this.app.hud.spawnFloatingNumber(
        this.app.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
        '🛡️ PHẢN ĐÒN HOÀN MỸ!',
        '#38bdf8',
        21
      );
      this.app.bus.emit({ type: 'signal', key: 'parry', count: 1 });

      if (attacker && attacker.state !== 'dead') {
        attacker.state = 'stunned';
        attacker.stunTimer = Math.max(attacker.stunTimer, outcome.stunAttackerSec);
        attacker.animator.playOnce('hit', 0.48, 1.0);
        this.app.playerYaw = Math.atan2(attacker.position.x - this.app.playerPos.x, attacker.position.z - this.app.playerPos.z);
        const clsNow = HERO_CLASSES[this.app.player.classId];
        const dao = computeDaoFruitBonuses(this.app.ownedDaoFruits);
        this.app.enemies.applyPostureHit(attacker, attacker.posture.maxPosture * 0.12 * dao.postureMult + 40);
        this.dealDamageToEnemy(attacker, 1.65, clsNow.element, 1.0);
        if (dao.parrySummonsSwords) {
          this.app.projectiles.fireParryFlyingSwords(attacker, clsNow.element, ELEMENT_BADGES[clsNow.element].colorHex);
        }
        this.app.hud.spawnFloatingNumber(
          attacker.position.clone().add(new THREE.Vector3(0, attacker.archetype.targetHeight + 0.55, 0)),
          '💫 CHOÁNG · PHẢN TRẢM!',
          '#fbbf24',
          17
        );
      }
      return;
    }

    if (outcome.kind === 'guard_broken') {
      this.app.cds.parryWindow = 0;
      this.app.cds.parry = PARRY_GUARD_BREAK_COOLDOWN;
      this.app.cds.invuln = 0;
      this.app.audio.playGuardBreak();
      this.app.vfx.spawnGuardBreakShatter(this.app.playerPos, this.app.playerYaw);
      this.app.cameraRig.addShake(0.38);
      this.app.hud.spawnFloatingNumber(
        this.app.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
        '💥 PHÁ THỦ! ĐÒN ĐỎ PHẢI NÉ!',
        '#ef4444',
        20
      );
    } else if (this.app.cds.invuln > 0) {
      return;
    }

    const cls = HERO_CLASSES[this.app.player.classId];
    const scaledRaw = Math.round(rawDamage * outcome.damageMultiplier * this.app.mechanics.incomingMult(attacker) * (attacker && this.app.dungeon.has('ngu_hanh') ? 1.25 : 1));
    const res = calculateDamage({
      rawAttack: scaledRaw,
      targetDefense: computePlayerDefense(this.app.player),
      attackerElement,
      defenderElement: cls.element,
      critChance: 0.1,
      shieldActive: this.app.player.shieldTimer > 0 && outcome.kind !== 'guard_broken',
    });

    this.app.player.hp = Math.max(0, this.app.player.hp - res.amount);
    this.app.cds.invuln = 0.35;
    this.app.dungeon.onPlayerHurt(attacker);
    if (this.app.player.hp <= 0) this.app.gear.tryLastStand();
    this.app.cameraRig.addShake(0.24);
    this.app.audio.playHit(false);
    this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `-${res.amount}`, '#f43f5e', 19);

    if (this.app.player.hp <= 0) {
      this.app.playerAnimator?.playDeath();
      if (this.app.deathModalTimer !== null) window.clearTimeout(this.app.deathModalTimer);
      this.app.deathModalTimer = window.setTimeout(() => {
        this.app.deathModalTimer = null;
        if (this.app.player.hp <= 0) {
          this.app.cameraRig.exitLock();
          this.app.hud.openEndModal(false, this.app.player);
        }
      }, 1000);
    } else if (!this.app.playerAnimator?.isLocked()) {
      this.app.playerAnimator?.playOnce('hit', 0.2, 1.5);
    }
  }

  /** Phase 2: Cinematic Execution Finisher ([E] Trảm Sát) on a Posture-broken enemy! */
  executeBrokenEnemy(enemy: EnemyEntity): void {
    if (!this.app.world || enemy.state === 'dead' || enemy.posture.brokenTimer <= 0) return;
    this.app.bus.emit({ type: 'signal', key: 'execute', count: 1 });
    const cls = HERO_CLASSES[this.app.player.classId];
    const dao = computeDaoFruitBonuses(this.app.ownedDaoFruits);
    const toEnemy = new THREE.Vector3().subVectors(enemy.position, this.app.playerPos).setY(0);
    const dist = toEnemy.length();
    if (dist > 0.1) {
      toEnemy.normalize();
      this.app.playerYaw = Math.atan2(toEnemy.x, toEnemy.z);
      const snapDist = Math.max(0, dist - 1.55);
      if (snapDist > 0.2) {
        this.app.playerPos.addScaledVector(toEnemy, snapDist);
        this.app.playerPos.y = this.app.world.getGroundHeight(this.app.playerPos.x, this.app.playerPos.z);
      }
    }

    this.app.avatar.drawWeaponToHand(3.6);
    this.app.cds.invuln = Math.max(this.app.cds.invuln, 0.9);
    this.app.hitStop(0.14);
    this.app.combatSlowMoTimer = 0.36;
    this.app.combatFocusTimer = Math.max(this.app.combatFocusTimer, 8.0);
    sharedStyleUniforms.uImpactPulse.value = 1.0;
    this.app.cameraRig.triggerCinematicZoom(0.58, -11, -1.7);
    this.app.cameraRig.addShake(0.48);
    this.app.hengdao?.triggerSlashTrail(1.0);
    this.app.playerAnimator?.playOnce('attack3', 0.56, 1.1, 0.03, 0.66);
    this.app.audio.playParryClash();
    this.app.audio.playElectricCrack();

    const exec = resolveExecutionFinisher({
      playerAttack: Math.round(computePlayerAttack(this.app.player) * dao.attackMult),
      playerMaxHp: this.app.player.maxHp,
      targetHp: enemy.hp,
      targetMaxHp: enemy.maxHp,
      isBoss: Boolean(enemy.archetype.isBoss),
      isMiniBoss: Boolean(enemy.archetype.isMiniBoss || enemy.isHeartDemon),
      bonusMult: dao.executionMult,
    });

    enemy.posture.brokenTimer = 0;
    enemy.posture.posture = 0;
    enemy.posture.executedCount += 1;

    this.app.vfx.spawnHeavyWideSlashArc(this.app.playerPos, this.app.playerYaw, 0xfbbf24, 4.6, Math.PI * 1.15, 0.45);
    this.app.vfx.hits.execution(enemy.position, this.app.playerPos, enemy.archetype.targetHeight);

    const { killed } = this.app.enemies.damageEnemy(enemy, exec.damage, toEnemy);
    this.app.player.hp = Math.min(this.app.player.maxHp, this.app.player.hp + exec.healHp);
    this.app.player.mp = Math.min(this.app.player.maxMp, this.app.player.mp + exec.restoreMp);
    gainBladeSpirit(this.app.player, exec.gainSpirit);

    this.app.hud.spawnFloatingNumber(
      enemy.position.clone().add(new THREE.Vector3(0, enemy.archetype.targetHeight + 0.75, 0)),
      `⚔️ TRẢM SÁT · ${exec.damage}!`,
      '#fef08a',
      26
    );

    if (dao.executionExplodesAoe) {
      this.app.vfx.spawnShockwave(enemy.position, 7.2, 0xf97316, 0.75);
      for (const other of this.app.enemies.enemies) {
        if (other.state !== 'dead' && other.id !== enemy.id && other.position.distanceTo(enemy.position) <= 7.2) {
          this.dealDamageToEnemy(other, 2.0, cls.element, 0.35, true, false);
        }
      }
    }
    if (killed) {
      this.onEnemyKilled(enemy);
    }
  }
}
