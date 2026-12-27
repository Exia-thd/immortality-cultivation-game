import * as THREE from 'three';
import { computePlayerAttack } from '../../core/combatMath';
import type { GameApp } from '../../game/gameApp';

/** Per-frame upkeep of enemies, hazards, loot and animated scenery. */
export class WorldTickSystem {
  private occluderCount = -1;

  constructor(private readonly app: GameApp) {}

  updateHazardsAndPools(dt: number): void {
    if (!this.app.world) return;
    this.app.frostSlowTimer = Math.max(0, this.app.frostSlowTimer - dt);

    // 1. Biome Environmental Hazards (damages BOTH player AND enemies lured into traps!)
    for (const hz of this.app.world.hazards) {
      if (hz.kind === 'frost_mire') {
        hz.ring.rotation.z += dt * 0.75;
        hz.tickCooldown -= dt;
        const pDist = Math.hypot(this.app.playerPos.x - hz.position.x, this.app.playerPos.z - hz.position.z);
        if (pDist <= hz.radius) {
          this.app.frostSlowTimer = 0.35;
          if (hz.tickCooldown <= 0 && this.app.player.hp > 0) {
            this.app.damage.damagePlayer(Math.round(hz.damage * 0.55), 'Thuy');
          }
        }
        if (hz.tickCooldown <= 0) {
          hz.tickCooldown = 0.85;
          for (const e of this.app.enemies.enemies) {
            if (e.state === 'dead') continue;
            if (Math.hypot(e.position.x - hz.position.x, e.position.z - hz.position.z) <= hz.radius) {
              const { killed } = this.app.enemies.damageEnemy(e, Math.round(hz.damage * 0.8));
              if (killed) this.app.damage.onEnemyKilled(e);
            }
          }
        }
        continue;
      }

      // Cyclic Flame Vents & Lightning Obelisks (with clear rising telegraph glow before erupting!)
      hz.timer += dt;
      if (hz.timer >= hz.period) {
        hz.timer -= hz.period;
        hz.eruptedThisCycle = false;
      }
      const ratio = hz.timer / hz.period;
      const ringMat = hz.ring.material as THREE.MeshBasicMaterial;
      if (ratio > 0.72 && !hz.eruptedThisCycle) {
        // Intense warning pulse right before eruption!
        const warn = (ratio - 0.72) / 0.28;
        ringMat.opacity = 0.55 + warn * 0.45;
        hz.ring.scale.setScalar(0.95 + warn * 0.14);
        if (ratio >= 0.96) {
          hz.eruptedThisCycle = true;
          const col = hz.kind === 'flame_vent' ? 0xf97316 : 0xc084fc;
          if (hz.kind === 'lightning_obelisk') {
            this.app.vfx.spawnLightningBolt(hz.position, col);
          } else {
            this.app.vfx.spawnShockwave(hz.position, hz.radius * 1.15, col, 0.5);
            this.app.vfx.spawnBurst(hz.position.clone().add(new THREE.Vector3(0, 0.6, 0)), col, 14);
          }
          if (Math.hypot(this.app.playerPos.x - hz.position.x, this.app.playerPos.z - hz.position.z) <= hz.radius) {
            this.app.damage.damagePlayer(hz.damage, hz.kind === 'flame_vent' ? 'Hoa' : 'Loi');
          }
          for (const e of this.app.enemies.enemies) {
            if (e.state === 'dead') continue;
            if (Math.hypot(e.position.x - hz.position.x, e.position.z - hz.position.z) <= hz.radius + 0.4) {
              const { killed } = this.app.enemies.damageEnemy(e, Math.round(hz.damage * 1.5));
              if (killed) this.app.damage.onEnemyKilled(e);
            }
          }
        }
      } else {
        ringMat.opacity = 0.32;
        hz.ring.scale.setScalar(1.0);
      }
      if (hz.kind === 'lightning_obelisk') {
        hz.core.rotation.y += dt * 2.2;
      }
    }

    // 2. Enemy / Boss Persistent Ground Hazard Pools
    for (const pool of this.app.vfx.hazardPools) {
      if (pool.tickTimer <= 0 && this.app.player.hp > 0) {
        pool.tickTimer = 0.55;
        if (Math.hypot(this.app.playerPos.x - pool.position.x, this.app.playerPos.z - pool.position.z) <= pool.radius) {
          this.app.damage.damagePlayer(pool.tickDamage, pool.element);
        }
      }
    }
  }

  updateLootPickups(dt: number): void {
    for (let i = this.app.vfx.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.app.vfx.lootDrops[i];
      const dist = Math.hypot(this.app.playerPos.x - drop.position.x, this.app.playerPos.z - drop.position.z);
      if (dist < 4.5 && drop.age > 0.3) {
        const pull = new THREE.Vector3().subVectors(this.app.playerPos, drop.position).setY(0).normalize();
        drop.position.addScaledVector(pull, 9.5 * dt);
      }
      if (dist < 1.15 && drop.age > 0.25) {
        if (drop.kind === 'stone') {
          this.app.player.spiritStones += drop.amount;
          this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${drop.amount} Linh Thạch`, '#38bdf8', 15);
        } else if (drop.kind === 'pill') {
          this.app.player.pills += drop.amount;
          this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${drop.amount} Đan Dược`, '#34d399', 15);
        } else if (drop.kind === 'key') {
          this.app.player.hasBossKey = true;
          this.app.bus.emit({ type: 'dungeon:key_collected' });
          this.app.hud.spawnFloatingNumber(this.app.playerPos.clone().add(new THREE.Vector3(0, 2.5, 0)), '🗝️ CHÌA KHÓA BÍ CẢNH!', '#fbbf24', 18);
        }
        if (drop.kind === 'key') {
          this.app.audio.playBreakthrough();
        } else {
          this.app.audio.playCoinPickup();
        }
        this.app.vfx.removeLoot(i);
        this.app.session.persistProgress();
      }
    }
  }

  updateWorldAnimations(dt: number): void {
    if (!this.app.world) return;
    if (this.app.world.elders && this.app.world.elders.length > 0) {
      for (const el of this.app.world.elders) {
        el.animator.update(dt);
        el.auraRing.rotation.z += dt * 0.9;
      }
    } else {
      this.app.world.elder.animator.update(dt);
      this.app.world.elder.auraRing.rotation.z += dt * 0.9;
    }

    for (const c of this.app.world.chests) {
      if (c.opened && c.openProgress < 1) {
        c.openProgress = Math.min(1, c.openProgress + dt * 2.6);
        if (c.lid) c.lid.rotation.x = -1.18 * c.openProgress;
      } else if (!c.opened) {
        c.glowMesh.rotation.z += dt * 1.2;
        if (c.sealedByIds && c.sealedByIds.length > 0 && c.position.distanceToSquared(this.app.playerPos) < 120 * 120) {
          const sealed = this.app.interaction.countAliveGuards(c.sealedByIds) > 0;
          (c.glowMesh.material as THREE.MeshBasicMaterial).color.setHex(
            sealed ? 0xf43f5e : c.isGold ? 0xfbbf24 : 0x38bdf8
          );
        }
      }
    }

    for (const wp of this.app.world.waypoints) {
      wp.crystal.rotation.y += dt * (wp.unlocked ? 1.8 : 0.7);
      wp.crystal.position.y = 3.9 + Math.sin(this.app.elapsed * 2.5 + wp.position.x * 0.1) * 0.16;
      wp.ring.rotation.z += dt * (wp.unlocked ? 1.4 : 0.45);
    }

    for (const zp of this.app.world.zonePortals) {
      zp.ring.rotation.z += dt * 1.45;
      zp.core.rotation.z -= dt * 2.1;
      zp.core.scale.setScalar(1 + Math.sin(this.app.elapsed * 3.8 + zp.position.x * 0.05) * 0.07);
    }

    const shrineHoverY = this.app.world.isOpenWorld ? 2.95 : 1.45;
    for (const sh of this.app.world.shrines) {
      sh.crystal.rotation.y += dt * 1.6;
      sh.crystal.position.y = shrineHoverY + Math.sin(this.app.elapsed * 3.0) * 0.14;
      if (!sh.used) sh.ring.rotation.z += dt * 1.1;
    }

    const altarHoverY = this.app.world.isOpenWorld ? 3.15 : 1.7;
    for (const al of this.app.world.altars) {
      al.crystal.rotation.y -= dt * 1.4;
      al.crystal.position.y = altarHoverY + Math.sin(this.app.elapsed * 2.6) * 0.12;
      if (!al.activated) al.ring.rotation.z -= dt * 1.2;
    }

    this.app.world.weather.update(dt, this.app.playerPos);
    this.app.world.updateVisuals?.(this.app.elapsed, this.app.playerPos);
    // Streamed landmarks can stand between the camera and the hero as well.
    if (this.app.world.occluderObjects.length !== this.occluderCount) {
      this.occluderCount = this.app.world.occluderObjects.length;
      this.app.cameraRig.setOccluders(this.app.world.occluderObjects);
    }

    if (this.app.world.bossGate.unlocked && this.app.world.bossGate.openProgress < 1) {
      this.app.world.bossGate.openProgress = Math.min(1, this.app.world.bossGate.openProgress + dt * 0.9);
      this.app.world.bossGate.root.position.y = -4.2 * this.app.world.bossGate.openProgress;
    }

    if (this.app.world.nextMapPortal.active) {
      this.app.world.nextMapPortal.outerRing.rotation.z += dt * 1.6;
      this.app.world.nextMapPortal.innerCore.rotation.z -= dt * 2.4;
      const pulse = 1 + Math.sin(this.app.elapsed * 4.5) * 0.08;
      this.app.world.nextMapPortal.innerCore.scale.setScalar(pulse);
    }

    // Keep exactly 2 pooled PointLights attached to the 2 nearest lanterns within 28m (never toggling .visible!)
    let best1Idx = -1;
    let best2Idx = -1;
    let best1DistSq = 28 * 28;
    let best2DistSq = 28 * 28;
    const torches = this.app.world.torches;
    for (let i = 0; i < torches.length; i++) {
      const t = torches[i];
      const dx = t.position.x - this.app.playerPos.x;
      const dz = t.position.z - this.app.playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < best1DistSq) {
        best2DistSq = best1DistSq;
        best2Idx = best1Idx;
        best1DistSq = dSq;
        best1Idx = i;
      } else if (dSq < best2DistSq) {
        best2DistSq = dSq;
        best2Idx = i;
      }
      if (dSq < 32 * 32) {
        const flicker = Math.sin(this.app.elapsed * 9 + t.phase) * 0.14 + Math.cos(this.app.elapsed * 15 + t.phase) * 0.08;
        t.flame.scale.setScalar(0.95 + flicker);
      }
    }
    const winners = [best1Idx, best2Idx];
    for (let p = 0; p < 2; p++) {
      const pl = this.app.pooledTorchLights[p];
      const idx = winners[p];
      if (idx >= 0) {
        const t = torches[idx];
        const flicker = Math.sin(this.app.elapsed * 9 + t.phase) * 0.14 + Math.cos(this.app.elapsed * 15 + t.phase) * 0.08;
        pl.position.copy(t.position);
        if (t.color !== undefined) pl.color.setHex(t.color);
        pl.intensity = t.baseIntensity * (1 + flicker);
      } else {
        pl.intensity = 0;
      }
    }
  }

  updateEnemies(dt: number, bossGateLocked: boolean): void {
    if (!this.app.world) return;
    const bp = this.app.world.blueprint;
    this.app.enemies.setPlayerLevel(this.app.player.level);
    this.app.enemies.update(
      dt,
      this.app.playerPos,
      this.app.player.hp > 0,
      this.app.world.colliders,
      bp.bossBounds,
      bossGateLocked,
      this.app.player.difficulty,
      {
        onMeleeHitPlayer: (enemy, dmg, signal) => this.app.damage.damagePlayer(dmg, enemy.archetype.element, signal, enemy),
        onSkillHitPlayer: (dmg, elem, signal, attacker) => this.app.damage.damagePlayer(dmg, elem, signal, attacker),
        onAttackSignal: (signal) => this.app.audio.playAttackWarning(signal),
        onBossSummonMinions: (origin) => {
          const count = this.app.player.difficulty === 'dia_nguc' ? 3 : 2;
          const bossSpawn = bp.enemySpawns.find((s) => s.kind === 'boss');
          const hs = bossSpawn?.hpScale ?? 1;
          const as = bossSpawn?.atkScale ?? 1;
          for (let i = 0; i < count; i++) {
            const ox = (i - (count - 1) * 0.5) * 3.5;
            this.app.enemies.spawnQuickSummon(`summon-${i}-${Date.now()}`, i % 2 === 0 ? 'rogue' : 'minion', origin.x + ox, origin.z + 2.5, hs, as, bossSpawn?.band);
          }
        },
        onBossRoarToast: (text) => {
          this.app.hud.showToast(text);
          this.app.cameraRig.addShake(0.32);
        },
        onSkillCallout: (pos, text, colorCss) => {
          this.app.hud.spawnFloatingNumber(pos.clone().add(new THREE.Vector3(0, 2.55, 0)), text, colorCss, 15);
        },
      },
      this.app.world.isOpenWorld
    );
  }

  tickEnemyStatus(simDt: number): void {
    // Tick Genshin Elemental Auras, Superconduct DEF Shred & Burning DoT on alive enemies!
    for (const e of this.app.enemies.enemies) {
      if (e.state === 'dead') continue;
      if (e.auraTimer > 0) {
        e.auraTimer = Math.max(0, e.auraTimer - simDt);
        if (e.auraTimer <= 0) e.auraElement = null;
      }
      if (e.defShredTimer > 0) {
        e.defShredTimer = Math.max(0, e.defShredTimer - simDt);
      }
      if (e.burningTimer > 0) {
        e.burningTimer = Math.max(0, e.burningTimer - simDt);
        e.burningTickTimer -= simDt;
        if (e.burningTickTimer <= 0) {
          e.burningTickTimer = 0.65;
          const burnDmg = Math.max(6, Math.round(computePlayerAttack(this.app.player) * 0.42));
          const { killed } = this.app.enemies.damageEnemy(e, burnDmg);
          this.app.vfx.spawnBurst(e.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xf97316, 4);
          this.app.hud.spawnFloatingNumber(
            e.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, e.archetype.targetHeight + 0.25, 0)),
            `🔥 ${burnDmg}`,
            '#fb923c',
            15
          );
          if (killed) this.app.damage.onEnemyKilled(e);
        }
      }
    }
  }
}
