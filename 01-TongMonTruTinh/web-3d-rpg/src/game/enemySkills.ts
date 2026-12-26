import * as THREE from 'three';
import { DifficultyId } from '../core/types';
import type { EnemyManager } from './enemyController';
import { EnemyEntity, EnemyUpdateCallbacks } from './enemyController';

/** Signature skills of the monster archetypes and elite affixes. */
export class EnemySkills {
  constructor(private readonly manager: EnemyManager) {}

  /**
   * Dispatches distinctive, clearly telegraphed signature skills for every monster archetype + Boss!
   */
  tryTriggerArchetypeSkill(
    enemy: EnemyEntity,
    playerPos: THREE.Vector3,
    dist: number,
    difficulty: DifficultyId,
    callbacks: EnemyUpdateCallbacks
  ): boolean {
    const diffCdMult = difficulty === 'dia_nguc' ? 0.72 : difficulty === 'tu_la' ? 0.86 : 1.0;
    const kind = enemy.archetype.kind;
    const aimYaw = Math.atan2(playerPos.x - enemy.position.x, playerPos.z - enemy.position.z);

    // 1. SKELETON MINION: Cốt Trảo Đột Kích (Blue Parryable Bone Lunge!)
    if (kind === 'minion' && dist >= 3.2 && dist <= 8.0) {
      enemy.skillTimer = 5.2 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.56;
      enemy.chargeSignal = 'blue';
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack2', 0.6, 1.1);
      this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'blue', 0.55);
      callbacks.onAttackSignal?.('blue');
      callbacks.onSkillCallout(enemy.position, '🔵 Cốt Trảo Đột Kích! [F Đỡ]', '#38bdf8');

      const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
      this.manager.vfx.spawnLineTelegraph(
        enemy.position,
        aimYaw,
        5.0,
        1.5,
        0.55,
        enemy.attack,
        () => {
          if (enemy.state === 'dead') return;
          enemy.state = 'charging';
          enemy.chargeDir.copy(dir);
          enemy.chargeSpeed = 14.5;
          enemy.chargeTimer = 0.34;
          enemy.chargeHitPlayer = false;
          this.manager.vfx.spawnSlashArc(enemy.position, aimYaw, 0x38bdf8, 2.4);
        },
        { signal: 'blue' }
      );
      return true;
    }

    // 1B. FOREST GOBLIN (Sơn Lâm Lục Quỷ): Độc Tiêu Liên Hoàn (3-way jade venom darts!)
    if (kind === 'goblin' && dist <= 11.0) {
      enemy.skillTimer = 4.5 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.45;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack1', 0.45, 1.55);
      callbacks.onSkillCallout(enemy.position, '🌿 Độc Tiêu Liên Hoàn!', '#34d399');
      for (const off of [-0.26, 0, 0.26]) {
        const a = aimYaw + off;
        this.manager.vfx.spawnProjectile({
          origin: enemy.position.clone().add(new THREE.Vector3(0, 1.15, 0)),
          direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
          speed: 13.0,
          damage: Math.round(enemy.attack * 0.8),
          element: 'Moc',
          radius: 0.24,
        });
      }
      return true;
    }

    // 1C. SHADOW NINJA (Ảnh Sát Yêu Nhẫn): Thuấn Bộ Lôi Trảm (Blue Parryable Lightning Dash + Red Thunder Mines!)
    if (kind === 'ninja' && dist >= 2.6 && dist <= 10.5) {
      enemy.skillTimer = 4.6 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.54;
      enemy.chargeSignal = 'blue';
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack2', 0.5, 1.5);
      this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'blue', 0.52);
      callbacks.onAttackSignal?.('blue');
      callbacks.onSkillCallout(enemy.position, '🔵 Thuấn Bộ Lôi Trảm! [F Đỡ]', '#38bdf8');
      const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
      const startPos = enemy.position.clone();
      this.manager.vfx.spawnLineTelegraph(
        startPos,
        aimYaw,
        6.5,
        1.6,
        0.52,
        enemy.attack,
        () => {
          if (enemy.state === 'dead') return;
          enemy.state = 'charging';
          enemy.chargeDir.copy(dir);
          enemy.chargeSpeed = 18.0;
          enemy.chargeTimer = 0.36;
          enemy.chargeHitPlayer = false;
          // Drop 2 delayed lightning mines along the dash path!
          for (const dStep of [1.8, 4.2]) {
            const minePos = startPos.clone().addScaledVector(dir, dStep);
            this.manager.vfx.spawnTelegraph(
              minePos,
              2.15,
              0.85,
              Math.round(enemy.attack * 1.15),
              (p, rad, dmg) => {
                this.manager.vfx.spawnLightningBolt(p, 0x38bdf8);
                if (Math.hypot(playerPos.x - p.x, playerPos.z - p.z) <= rad + 0.3) {
                  callbacks.onSkillHitPlayer(dmg, 'Loi', 'red', enemy);
                }
              },
              { signal: 'red', element: 'Loi' }
            );
          }
        },
        { signal: 'blue' }
      );
      return true;
    }

    // 1D. FROST ARCHER (Hàn Băng Yêu Cung): Mưa Tiễn Băng Giá (3-arrow fan + AoE ice volley!)
    if (kind === 'archer' && dist <= 15.0) {
      enemy.skillTimer = 4.8 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.65;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('cast', 0.65, 1.35);
      callbacks.onSkillCallout(enemy.position, '❄️ Mưa Tiễn Băng Giá!', '#67e8f9');
      for (const off of [-0.24, 0, 0.24]) {
        const a = aimYaw + off;
        this.manager.vfx.spawnProjectile({
          origin: enemy.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
          direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
          speed: 14.5,
          damage: Math.round(enemy.attack * 0.85),
          element: 'Thuy',
          radius: 0.25,
        });
      }
      const target = playerPos.clone();
      this.manager.vfx.spawnTelegraph(
        target,
        2.7,
        0.9,
        Math.round(enemy.attack * 1.25),
        (pos, rad, dmg) => {
          this.manager.vfx.spawnSwordRain(pos, rad, 0x38bdf8);
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Thuy', 'red', enemy);
          }
        },
        { signal: 'red', element: 'Thuy' }
      );
      return true;
    }

    // 1E. GOLDEN PALADIN (Kim Giáp Cổ Tướng): Kim Quang Kiếm Khí (Golden Blade Wave + Shield Pulse!)
    if (kind === 'paladin' && dist <= 11.5) {
      enemy.skillTimer = 5.0 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.65;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack3', 0.65, 1.3);
      callbacks.onSkillCallout(enemy.position, '✨ Kim Quang Kiếm Khí!', '#fbbf24');
      this.manager.vfx.spawnBladeWave({
        origin: enemy.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        direction: new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw)),
        speed: 13.5,
        damage: Math.round(enemy.attack * 1.2),
        element: 'Kim',
        color: 0xfbbf24,
        scale: 1.15,
        fromPlayer: false,
      });
      this.manager.vfx.spawnShockwave(enemy.position, 3.2, 0xfbbf24, 0.45);
      return true;
    }

    // 1F. VENOM PARASITE (Cổ Độc Ma Nhân): Phun Độc Hình Quạt (95° Toxic Cone + Venom Pool!)
    if (kind === 'parasite' && dist <= 7.8) {
      enemy.skillTimer = 5.2 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.85;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('cast', 0.85, 1.15);
      callbacks.onSkillCallout(enemy.position, '☠️ Phun Độc Hình Quạt!', '#4ade80');
      const coneAngle = (95 * Math.PI) / 180;
      const coneRad = 6.2;
      const origin = enemy.position.clone();
      this.manager.vfx.spawnConeTelegraph(
        origin,
        aimYaw,
        coneRad,
        coneAngle,
        0.82,
        Math.round(enemy.attack * 1.3),
        () => {
          if (enemy.state === 'dead') return;
          const poolCenter = origin.clone().add(new THREE.Vector3(Math.sin(aimYaw) * 3.4, 0, Math.cos(aimYaw) * 3.4));
          this.manager.vfx.spawnHazardPool(poolCenter, 2.5, 4.0, Math.round(enemy.attack * 0.36), 'Moc');
          const toP = new THREE.Vector3(playerPos.x - origin.x, 0, playerPos.z - origin.z);
          if (toP.length() <= coneRad) {
            const fwd = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
            const ang = Math.acos(THREE.MathUtils.clamp(fwd.dot(toP.normalize()), -1, 1));
            if (ang <= coneAngle * 0.52) {
              callbacks.onSkillHitPlayer(Math.round(enemy.attack * 1.3), 'Moc', 'red', enemy);
            }
          }
        },
        { signal: 'red', element: 'Moc' }
      );
      return true;
    }

    // 1G. GIANT MUTANT (Cự Ma Biến Dị): Cuồng Nộ Nhảy Giậm (Leaping Seismic Slam!)
    if (kind === 'mutant' && dist >= 3.2 && dist <= 11.5) {
      enemy.skillTimer = 5.6 * diffCdMult;
      enemy.state = 'leaping';
      enemy.leapStart.copy(enemy.position);
      enemy.leapTarget.copy(playerPos);
      enemy.leapTarget.y = 0;
      enemy.leapElapsed = 0;
      enemy.leapDuration = 0.88;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('spin', 0.85, 1.25);
      callbacks.onSkillCallout(enemy.position, '🔴 Cuồng Nộ Nhảy Giậm! [NÉ]', '#ef4444');
      this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.72);
      callbacks.onAttackSignal?.('red');
      this.manager.vfx.spawnTelegraph(
        enemy.leapTarget.clone(),
        3.7,
        0.86,
        Math.round(enemy.attack * 1.5),
        () => {
          // Resolved on landing in 'leaping' state!
        },
        { signal: 'red', element: 'Tho' }
      );
      return true;
    }

    // 2. BLOOD ROGUE: Ảnh Bộ Tập Kích (Shadow Blink Backstab) OR Huyết Nhận Phi Tiêu (3-way Fan Knives)
    if (kind === 'rogue' && dist <= 10.5) {
      enemy.skillTimer = 4.6 * diffCdMult;
      if (Math.random() < 0.52 && dist >= 3.0) {
        // Shadow Blink Strike!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.72;
        enemy.root.visible = false;
        this.manager.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xf43f5e, 12);
        callbacks.onSkillCallout(enemy.position, '⚠️ Ảnh Bộ Tập Kích!', '#f43f5e');

        const behind = playerPos
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 2.2, 0, (Math.random() - 0.5) * 2.2));
        this.manager.vfx.spawnTelegraph(
          behind,
          2.25,
          0.65,
          Math.round(enemy.attack * 1.38),
          (pos, rad, dmg) => {
            if (enemy.state === 'dead') return;
            enemy.root.visible = true;
            enemy.position.set(pos.x, 0, pos.z);
            enemy.yaw = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
            enemy.animator.playOnce('attack3', 0.38, 1.6);
            this.manager.vfx.spawnSlashArc(enemy.position, enemy.yaw, 0xf43f5e, 2.7);
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
              callbacks.onSkillHitPlayer(dmg, 'Ma', 'red', enemy);
            }
          },
          { signal: 'red', element: 'Ma' }
        );
        return true;
      } else {
        // 3-Way Crimson Fan Knives!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.45;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('attack1', 0.45, 1.5);
        callbacks.onSkillCallout(enemy.position, '🗡️ Huyết Nhận Phi Tiêu!', '#fb7185');
        const spread = [-0.28, 0, 0.28];
        for (const off of spread) {
          const a = aimYaw + off;
          this.manager.vfx.spawnProjectile({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 12.2,
            damage: Math.round(enemy.attack * 0.82),
            element: 'Ma',
            radius: 0.26,
          });
        }
        return true;
      }
    }

    // 3. WARRIOR: Địa Liệt Chấn Thiên (Seismic Slam) OR Cuồng Bạo Xung Phong (Juggernaut Charge — Stunnable on Wall!)
    if (kind === 'warrior' && dist <= 10.0) {
      enemy.skillTimer = 5.4 * diffCdMult;
      if (dist <= 4.6) {
        // Seismic Slam
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.98;
        enemy.animator.playOnce('castRaise', 0.95, 1.0);
        callbacks.onSkillCallout(enemy.position, '🔴 Địa Liệt Chấn Thiên! [NÉ]', '#ef4444');
        this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.85);
        callbacks.onAttackSignal?.('red');
        const slamOrigin = enemy.position.clone();
        this.manager.vfx.spawnTelegraph(
          slamOrigin,
          3.6,
          0.92,
          Math.round(enemy.attack * 1.55),
          (pos, rad, dmg) => {
            if (enemy.state === 'dead') return;
            enemy.animator.playOnce('attack3', 0.4, 1.5);
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.35) {
              callbacks.onSkillHitPlayer(dmg, 'Tho', 'red', enemy);
            }
          },
          { signal: 'red', element: 'Tho' }
        );
        return true;
      } else {
        // Juggernaut Charge! (RED UNBLOCKABLE!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.88;
        enemy.chargeSignal = 'red';
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('castRaise', 0.8, 1.1);
        this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.8);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 Cuồng Bạo Xung Phong! [NÉ]', '#ef4444');
        const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
        this.manager.vfx.spawnLineTelegraph(
          enemy.position,
          aimYaw,
          8.5,
          2.1,
          0.85,
          Math.round(enemy.attack * 1.5),
          () => {
            if (enemy.state === 'dead') return;
            enemy.state = 'charging';
            enemy.chargeDir.copy(dir);
            enemy.chargeSpeed = 15.5;
            enemy.chargeTimer = 0.56;
            enemy.chargeHitPlayer = false;
          },
          { signal: 'red' }
        );
        return true;
      }
    }

    // 4. BLOOD MAGE: U Minh Độc Vực (Cursed Pool) / Ma Cầu Truy Tung (Homing Orbs) / Hồi Sinh Khí (Heal Allies)
    if (kind === 'mage' && dist <= 14.0) {
      enemy.skillTimer = 4.8 * diffCdMult;

      // Priority: heal injured allies nearby!
      const injuredAlly = this.manager.enemies.find(
        (other) =>
          other !== enemy &&
          other.state !== 'dead' &&
          !other.archetype.isBoss &&
          other.hp < other.maxHp * 0.72 &&
          other.position.distanceTo(enemy.position) < 8.0
      );
      if (injuredAlly && Math.random() < 0.45) {
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.6;
        enemy.animator.playOnce('castRaise', 0.65, 1.2);
        callbacks.onSkillCallout(enemy.position, '💚 Hắc Ám Hồi Sinh Khí!', '#34d399');
        this.manager.vfx.spawnShockwave(enemy.position, 7.5, 0x34d399, 0.6);
        for (const other of this.manager.enemies) {
          if (other.state !== 'dead' && other.position.distanceTo(enemy.position) < 8.0) {
            other.hp = Math.min(other.maxHp, other.hp + Math.round(other.maxHp * 0.14));
          }
        }
        return true;
      }

      if (Math.random() < 0.55) {
        // Cursed Venom/Blood Hazard Pool under player!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.65;
        enemy.animator.playOnce('cast', 0.65, 1.25);
        callbacks.onSkillCallout(enemy.position, '☠️ U Minh Độc Vực!', '#c084fc');
        const target = playerPos.clone();
        this.manager.vfx.spawnTelegraph(
          target,
          2.6,
          0.95,
          Math.round(enemy.attack * 1.15),
          (pos, rad, dmg) => {
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
              callbacks.onSkillHitPlayer(dmg, 'Ma', 'red', enemy);
            }
            this.manager.vfx.spawnHazardPool(pos, rad, 4.2, Math.round(enemy.attack * 0.35), 'Ma');
          },
          { signal: 'red', element: 'Ma' }
        );
        return true;
      } else {
        // Homing Dark Orbs!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.55;
        enemy.animator.playOnce('cast', 0.55, 1.3);
        callbacks.onSkillCallout(enemy.position, '🔮 Ma Cầu Truy Tung!', '#a855f7');
        const count = difficulty === 'dia_nguc' ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) * 0.5) * 0.55;
          const a = aimYaw + off;
          this.manager.vfx.spawnProjectile({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.45, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 8.2,
            homingStrength: 2.1,
            damage: Math.round(enemy.attack * 0.9),
            element: 'Ma',
            radius: 0.32,
            life: 3.1,
          });
        }
        return true;
      }
    }

    // 5. MID-DUNGEON MINI-BOSS: Rotates Charge, Seismic Slam & 3-Way Crimson Blade Waves!
    if (kind === 'miniboss' && dist <= 14.0) {
      enemy.skillTimer = 4.0 * diffCdMult;
      const pattern = enemy.bossSkillIndex % 3;
      enemy.bossSkillIndex++;

      if (pattern === 0) {
        // 3-Way Crimson Demon Blade Waves!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.65;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('attack3', 0.65, 1.3);
        callbacks.onSkillCallout(enemy.position, '⚔️ Huyết Đao Tam Tuyệt!', '#f43f5e');
        for (const off of [-0.32, 0, 0.32]) {
          const a = aimYaw + off;
          this.manager.vfx.spawnBladeWave({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.35, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 12.5,
            damage: Math.round(enemy.attack * 1.1),
            element: 'Hoa',
            color: 0xf43f5e,
            scale: 1.15,
            fromPlayer: false,
          });
        }
        return true;
      } else if (pattern === 1) {
        // Juggernaut Charge (RED UNBLOCKABLE!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.85;
        enemy.chargeSignal = 'red';
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('castRaise', 0.8, 1.15);
        this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.8);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 Thủ Lĩnh Xung Phong! [NÉ]', '#ef4444');
        const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
        this.manager.vfx.spawnLineTelegraph(
          enemy.position,
          aimYaw,
          10.0,
          2.4,
          0.82,
          Math.round(enemy.attack * 1.55),
          () => {
            if (enemy.state === 'dead') return;
            enemy.state = 'charging';
            enemy.chargeDir.copy(dir);
            enemy.chargeSpeed = 16.5;
            enemy.chargeTimer = 0.6;
            enemy.chargeHitPlayer = false;
          },
          { signal: 'red' }
        );
        return true;
      } else {
        // Triple Seismic Slam Ring (RED UNBLOCKABLE!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.95;
        enemy.animator.playOnce('spin', 0.9, 1.15);
        this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.85);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 Chấn Thiên Đại Địa! [NÉ]', '#ef4444');
        this.manager.vfx.spawnTelegraph(
          enemy.position.clone(),
          4.4,
          0.9,
          Math.round(enemy.attack * 1.5),
          (pos, rad, dmg) => {
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.35) {
              callbacks.onSkillHitPlayer(dmg, 'Tho', 'red', enemy);
            }
          },
          { signal: 'red', element: 'Tho' }
        );
        return true;
      }
    }

    // 6. MAP BOSS — 3-PHASE 5-SKILL SIGNATURE ARSENAL!
    if (kind === 'boss') {
      const phase2 = enemy.hp < enemy.maxHp * 0.65;
      const phase3 = enemy.hp < enemy.maxHp * 0.3;

      if (!enemy.bossSummonedAdds && phase2) {
        enemy.bossSummonedAdds = true;
        enemy.skillTimer = 2.8;
        enemy.animator.playOnce('castRaise', 0.72, 1.15);
        this.manager.vfx.spawnShockwave(enemy.position, 7.5, 0xf43f5e, 0.72);
        callbacks.onBossSummonMinions(enemy.position);
        callbacks.onBossRoarToast(`🔥 PHA 2! ${enemy.displayName} triệu hồi Vệ Binh Ma Đạo & mở Ma Hỏa Địa Trận!`);
        return true;
      }
      if (!enemy.bossEnraged && phase3) {
        enemy.bossEnraged = true;
        enemy.moveSpeed *= 1.16;
        this.manager.vfx.spawnShockwave(enemy.position, 9.0, 0xef4444, 0.8);
        callbacks.onBossRoarToast(`☠️ PHA 3 · CUỒNG NỘ! ${enemy.displayName} giải phóng toàn bộ Ma Lực!`);
      }

      const baseCd = difficulty === 'dia_nguc' ? 2.9 : difficulty === 'tu_la' ? 3.5 : 4.2;
      enemy.skillTimer = phase3 ? baseCd * 0.72 : phase2 ? baseCd * 0.85 : baseCd;

      const moveIdx = enemy.bossSkillIndex % 5;
      enemy.bossSkillIndex++;

      if (moveIdx === 0) {
        // SKILL 1: Ma Quang Hoành Trảm (110° Frontal Cone Telegraph -> Crimson Wave Sweep!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 1.05;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('castRaise', 0.95, 1.1);
        this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.9);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 MA QUANG HOÀNH TRẢM! [NÉ]', '#ef4444');
        const coneAngle = (110 * Math.PI) / 180;
        const coneRad = 8.8;
        const origin = enemy.position.clone();
        this.manager.vfx.spawnConeTelegraph(
          origin,
          aimYaw,
          coneRad,
          coneAngle,
          0.98,
          Math.round(enemy.attack * 1.65),
          () => {
            if (enemy.state === 'dead') return;
            enemy.animator.playOnce('attack3', 0.45, 1.5);
            for (const off of [-0.6, -0.3, 0, 0.3, 0.6]) {
              const a = aimYaw + off;
              this.manager.vfx.spawnBladeWave({
                origin: origin.clone().add(new THREE.Vector3(0, 1.5, 0)),
                direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
                speed: 14.5,
                damage: Math.round(enemy.attack * 1.05),
                element: 'Ma',
                color: 0xf43f5e,
                scale: 1.35,
                fromPlayer: false,
              });
            }
            const toP = new THREE.Vector3(playerPos.x - origin.x, 0, playerPos.z - origin.z);
            const pDist = toP.length();
            if (pDist <= coneRad) {
              const fwd = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
              const ang = Math.acos(THREE.MathUtils.clamp(fwd.dot(toP.normalize()), -1, 1));
              if (ang <= coneAngle * 0.52) {
                callbacks.onSkillHitPlayer(Math.round(enemy.attack * 1.65), 'Ma', 'red', enemy);
              }
            }
          },
          { signal: 'red', element: 'Ma' }
        );
        return true;
      } else if (moveIdx === 1) {
        // SKILL 2: Thiên Ma Giáng Thế (Meteor Leap Slam onto Player!)
        enemy.state = 'leaping';
        enemy.leapStart.copy(enemy.position);
        enemy.leapTarget.copy(playerPos);
        enemy.leapTarget.y = 0;
        enemy.leapElapsed = 0;
        enemy.leapDuration = 1.02;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('spin', 1.0, 1.2);
        this.manager.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.9);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 THIÊN MA GIÁNG THẾ! [NÉ]', '#ef4444');
        this.manager.vfx.spawnTelegraph(
          enemy.leapTarget.clone(),
          4.9,
          1.0,
          Math.round(enemy.attack * 1.85),
          () => {
            // Damage & shockwaves resolved cleanly on boss landing!
          },
          { signal: 'red', element: 'Tho' }
        );
        return true;
      } else if (moveIdx === 2) {
        // SKILL 3: Huyết Ngục Lôi Trận (Multi-Ring Sky Strikes)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.72;
        enemy.animator.playOnce('castRaise', 0.7, 1.25);
        callbacks.onSkillCallout(enemy.position, '⚡ HUYẾT NGỤC LÔI TRẬN!', '#e879f9');
        const zoneCount = difficulty === 'dia_nguc' ? 6 : phase2 ? 5 : 3;
        for (let i = 0; i < zoneCount; i++) {
          const ang = (i / Math.max(1, zoneCount - 1)) * Math.PI * 2 + enemy.bossSpiralAngle;
          const rOff = i === 0 ? 0 : 3.6;
          const target = new THREE.Vector3(
            playerPos.x + Math.cos(ang) * rOff,
            0,
            playerPos.z + Math.sin(ang) * rOff
          );
          this.manager.vfx.spawnTelegraph(
            target,
            difficulty === 'dia_nguc' ? 3.1 : 2.75,
            difficulty === 'dia_nguc' ? 0.92 : 1.08,
            Math.round(enemy.attack * 1.48),
            (pos, rad, dmg) => {
              this.manager.vfx.spawnLightningBolt(pos, 0xe879f9);
              if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.35) {
                callbacks.onSkillHitPlayer(dmg, 'Loi', 'red', enemy);
              }
            },
            { signal: 'red', element: 'Loi' }
          );
        }
        return true;
      } else if (moveIdx === 3) {
        // SKILL 4: Cửu U Xoắn Ốc + Homing Demon Orbs!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.75;
        enemy.animator.playOnce('spin', 0.75, 1.35);
        callbacks.onSkillCallout(enemy.position, '🌀 CỬU U MA ĐẠN!', '#f43f5e');
        const orbCount = difficulty === 'dia_nguc' ? 14 : phase3 ? 12 : 9;
        enemy.bossSpiralAngle += 0.45;
        for (let i = 0; i < orbCount; i++) {
          const a = (i / orbCount) * Math.PI * 2 + enemy.bossSpiralAngle;
          this.manager.vfx.spawnProjectile({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.85, 0)),
            direction: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)),
            speed: difficulty === 'dia_nguc' ? 11.4 : 9.8,
            damage: Math.round(enemy.attack * 0.92),
            element: 'Ma',
            radius: 0.36,
          });
        }
        if (phase2 || difficulty !== 'pham_nhan') {
          for (const off of [-0.65, 0.65]) {
            const a = aimYaw + off;
            this.manager.vfx.spawnProjectile({
              origin: enemy.position.clone().add(new THREE.Vector3(0, 2.0, 0)),
              direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
              speed: 8.0,
              homingStrength: 2.2,
              damage: Math.round(enemy.attack * 1.05),
              element: 'Ma',
              radius: 0.4,
              life: 3.4,
            });
          }
        }
        return true;
      } else {
        // SKILL 5: Ma Hỏa Phần Thiên (Persistent Arena Demon Fire Pools!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.7;
        enemy.animator.playOnce('cast', 0.7, 1.25);
        callbacks.onSkillCallout(enemy.position, '🔥 MA HỎA PHẦN THIÊN!', '#f97316');
        const poolCount = phase3 ? 3 : 2;
        for (let i = 0; i < poolCount; i++) {
          const offset = i === 0 ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3((i === 1 ? -1 : 1) * 4.0, 0, (Math.random() - 0.5) * 3.0);
          const pos = playerPos.clone().add(offset);
          this.manager.vfx.spawnTelegraph(
            pos,
            2.9,
            0.92,
            Math.round(enemy.attack * 1.2),
            (p, rad, dmg) => {
              if (Math.hypot(playerPos.x - p.x, playerPos.z - p.z) <= rad + 0.3) {
                callbacks.onSkillHitPlayer(dmg, 'Hoa', 'red', enemy);
              }
              this.manager.vfx.spawnHazardPool(p, rad, 5.2, Math.round(enemy.attack * 0.42), 'Hoa');
            },
            { signal: 'red', element: 'Hoa' }
          );
        }
        return true;
      }
    }

    return false;
  }

  /** Active signature skill per Elite Affix so Elites feel genuinely tactical! */
  triggerEliteSkill(
    enemy: EnemyEntity,
    playerPos: THREE.Vector3,
    difficulty: DifficultyId,
    callbacks: EnemyUpdateCallbacks
  ): void {
    const cd = difficulty === 'dia_nguc' ? 5.2 : 6.8;
    enemy.eliteSkillTimer = cd;

    if (enemy.eliteAffix === 'cuong_bao') {
      enemy.animator.playOnce('spin', 0.6, 1.5);
      callbacks.onSkillCallout(enemy.position, '🔥 Huyết Nộ Xoáy!', '#ef4444');
      this.manager.vfx.spawnTelegraph(
        enemy.position.clone(),
        3.5,
        0.72,
        Math.round(enemy.attack * 1.4),
        (pos, rad, dmg) => {
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Hoa', 'red', enemy);
          }
        },
        { signal: 'red', element: 'Hoa' }
      );
    } else if (enemy.eliteAffix === 'thiet_giap') {
      callbacks.onSkillCallout(enemy.position, '🛡️ Thiết Bích Phản Chấn!', '#fbbf24');
      this.manager.vfx.spawnTelegraph(
        enemy.position.clone(),
        3.8,
        0.78,
        Math.round(enemy.attack * 1.25),
        (pos, rad, dmg) => {
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Tho', 'red', enemy);
          }
        },
        { signal: 'red', element: 'Tho' }
      );
    } else if (enemy.eliteAffix === 'toc_hanh') {
      callbacks.onSkillCallout(enemy.position, '⚡ Hư Ảnh Lôi Địa!', '#22d3ee');
      for (let i = 0; i < 2; i++) {
        const mine = enemy.position.clone().add(new THREE.Vector3((i === 0 ? -1.8 : 1.8), 0, (Math.random() - 0.5) * 2));
        this.manager.vfx.spawnTelegraph(
          mine,
          2.2,
          0.95,
          Math.round(enemy.attack * 1.15),
          (pos, rad, dmg) => {
            this.manager.vfx.spawnLightningBolt(pos, 0x22d3ee);
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
              callbacks.onSkillHitPlayer(dmg, 'Loi', 'red', enemy);
            }
          },
          { signal: 'red', element: 'Loi' }
        );
      }
    } else if (enemy.eliteAffix === 'huyet_thuc') {
      callbacks.onSkillCallout(enemy.position, '🩸 Huyết Tế Hút Máu!', '#c084fc');
      this.manager.vfx.spawnTelegraph(
        playerPos.clone(),
        2.8,
        0.85,
        Math.round(enemy.attack * 1.3),
        (pos, rad, dmg) => {
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Ma', 'red', enemy);
            if (enemy.state !== 'dead') {
              enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.round(enemy.maxHp * 0.16));
            }
          }
        },
        { signal: 'red', element: 'Ma' }
      );
    }
  }
}
