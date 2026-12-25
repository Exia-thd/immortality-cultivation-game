import * as THREE from 'three';
import { computePlayerAttack, gainBladeSpirit } from '../../core/combatMath';
import { isPointBlocked } from '../../core/collision';
import { ElementType } from '../../core/types';
import { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

/** Flying projectiles, blade waves and parry swords. */
export class Projectiles {
  constructor(private readonly app: GameApp) {}

  /** Roguelite Dao Fruit trigger: Vạn Kiếm Quy Tông launches 3 homing Spirit Swords on Parry / Assist! */
  fireParryFlyingSwords(target: EnemyEntity, element: ElementType, colorHex: number): void {
    const dir = new THREE.Vector3().subVectors(target.position, this.app.playerPos).setY(0).normalize();
    const atk = computePlayerAttack(this.app.player);
    for (const angleOff of [-0.22, 0, 0.22]) {
      const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOff);
      this.app.vfx.spawnBladeWave({
        origin: this.app.playerPos.clone().add(new THREE.Vector3(0, 1.35, 0)),
        direction: d,
        speed: 22,
        damage: Math.round(atk * 0.95),
        element,
        color: colorHex,
        scale: 0.72,
      });
    }
  }

  updateProjectiles(dt: number): void {
    if (!this.app.world) return;
    for (let i = this.app.vfx.projectiles.length - 1; i >= 0; i--) {
      const p = this.app.vfx.projectiles[i];
      p.life -= dt;

      // Gentle steering for homing enemy/boss dark orbs (dodgeable or blockable behind pillars!)
      if (!p.fromPlayer && p.homingStrength > 0 && this.app.player.hp > 0) {
        const toP = new THREE.Vector3(this.app.playerPos.x - p.position.x, 0, this.app.playerPos.z - p.position.z);
        if (toP.lengthSq() > 0.1) {
          toP.normalize().multiplyScalar(p.speed);
          p.velocity.lerp(toP, Math.min(1, p.homingStrength * dt));
          p.velocity.setY(0).normalize().multiplyScalar(p.speed);
        }
      }

      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      if (p.life <= 0 || isPointBlocked(p.position.x, p.position.z, this.app.world.colliders, 0.15, p.position.y)) {
        if (p.splashRadius > 0 && p.fromPlayer) {
          this.app.vfx.spawnShockwave(p.position, p.splashRadius, p.color, 0.45);
          this.app.damage.applyRadiusDamage(p.position, p.splashRadius, 0.9, p.element);
        }
        this.app.vfx.spawnBurst(p.position, p.color, 6);
        this.app.vfx.removeProjectile(i);
        continue;
      }

      if (p.fromPlayer) {
        let hit = false;
        this.app.damage.smashDestructiblesNear(p.position, p.radius + 0.6);
        for (const e of this.app.enemies.enemies) {
          if (e.state === 'dead') continue;
          const hitPad = e.archetype.isBoss ? 1.15 : 0.72;
          const dist = Math.hypot(e.position.x - p.position.x, e.position.z - p.position.z);
          if (dist <= p.radius + hitPad) {
            if (p.splashRadius > 0) {
              this.app.vfx.spawnShockwave(p.position, p.splashRadius, p.color, 0.45);
              this.app.vfx.spawnLightningBolt(p.position, p.color, 0.95, false);
              this.app.audio.playElectricCrack();
              this.app.vfx.spawnBurst(p.position, p.color, 14);
              this.app.cameraRig.addShake(0.2);
              const atk = Math.max(1, computePlayerAttack(this.app.player));
              this.app.damage.applyRadiusDamage(p.position, p.splashRadius, p.damage / atk, p.element);
            } else {
              const atk = Math.max(1, computePlayerAttack(this.app.player));
              this.app.damage.dealDamageToEnemy(e, p.damage / atk, p.element);
            }
            hit = true;
            break;
          }
        }
        if (hit) this.app.vfx.removeProjectile(i);
      } else {
        const dist = Math.hypot(this.app.playerPos.x - p.position.x, this.app.playerPos.z - p.position.z);
        if (dist <= p.radius + 0.55) {
          if (this.app.cds.parryWindow > 0) {
            // Deflect enemy projectile right back at the enemy for 2.2x damage!
            p.fromPlayer = true;
            p.velocity.negate().multiplyScalar(1.65);
            p.damage = Math.round(Math.max(p.damage * 2.2, computePlayerAttack(this.app.player) * 1.4));
            p.color = 0x38bdf8;
            p.life = Math.max(p.life, 2.0);
            this.app.cds.parryWindow = 0;
            this.app.cds.parry = 0;
            this.app.cds.invuln = Math.max(this.app.cds.invuln, 0.35);
            this.app.hitStopTimer = Math.max(this.app.hitStopTimer, 0.06);
            gainBladeSpirit(this.app.player, 18);
            this.app.player.mp = Math.min(this.app.player.maxMp, this.app.player.mp + 15);
            this.app.audio.playParryClash();
            this.app.vfx.spawnParryClashBurst(this.app.playerPos);
            this.app.hud.spawnFloatingNumber(
              this.app.playerPos.clone().add(new THREE.Vector3(0, 2.45, 0)),
              '🛡️ PHẢN TIỄN!',
              '#38bdf8',
              20
            );
          } else {
            this.app.damage.damagePlayer(p.damage, p.element, 'blue');
            this.app.vfx.spawnBurst(p.position, p.color, 8);
            this.app.vfx.removeProjectile(i);
          }
        }
      }
    }
  }
}
