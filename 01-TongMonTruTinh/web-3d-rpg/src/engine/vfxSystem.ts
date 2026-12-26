import * as THREE from 'three';
import { ElementType } from '../core/types';
import { AssetLibrary } from './assetLoader';
import { drawInOnePass, releaseMaterial } from './shaderStability';
import { createShaderShockwave } from './vfx/shaderPrimitives';
import { BladeVfx } from './vfx/BladeVfx';
import { MovementVfx } from './vfx/MovementVfx';
import { ArcaneVfx } from './vfx/ArcaneVfx';
import { TelegraphVfx } from './vfx/TelegraphVfx';

export interface Projectile {
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  speed: number;
  homingStrength: number;
  fromPlayer: boolean;
  damage: number;
  element: ElementType;
  radius: number;
  splashRadius: number;
  life: number;
  color: number;
}

export interface TelegraphZone {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  kind: 'circle' | 'line' | 'cone';
  position: THREE.Vector3;
  radius: number;
  elapsed: number;
  duration: number;
  damage: number;
  color: number;
  onTrigger?: (pos: THREE.Vector3, radius: number, damage: number) => void;
}

export interface HazardPool {
  group: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  elapsed: number;
  duration: number;
  tickTimer: number;
  tickDamage: number;
  element: ElementType;
  color: number;
}

export interface LootDrop {
  id: string;
  kind: 'stone' | 'pill' | 'key';
  amount: number;
  mesh: THREE.Object3D;
  position: THREE.Vector3;
  age: number;
}

export interface ElementalEnergyOrb {
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  energyValue: number;
  mpValue: number;
}

interface TransientEffect {
  obj: THREE.Object3D;
  elapsed: number;
  duration: number;
  update: (t: number, dt: number) => void;
}

export function disposeVfxObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const anyObj = obj as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (anyObj.geometry) {
      anyObj.geometry.dispose();
    }
    if (anyObj.material) {
      if (Array.isArray(anyObj.material)) {
        for (const m of anyObj.material) if (m) releaseMaterial(m);
      } else {
        releaseMaterial(anyObj.material);
      }
    }
  });
}

export class VfxSystem {
  readonly projectiles: Projectile[] = [];
  readonly telegraphs: TelegraphZone[] = [];
  readonly hazardPools: HazardPool[] = [];
  readonly lootDrops: LootDrop[] = [];
  readonly energyOrbs: ElementalEnergyOrb[] = [];
  readonly effects: TransientEffect[] = [];
  private readonly prepared = new WeakSet<THREE.Object3D>();
  groundHeightFn: (x: number, z: number) => number = () => 0;
  readonly blade = new BladeVfx(this);
  readonly motion = new MovementVfx(this);
  readonly arcane = new ArcaneVfx(this);
  readonly warnings = new TelegraphVfx(this);

  spawnBladeWave(...args: Parameters<BladeVfx['spawnBladeWave']>): ReturnType<BladeVfx['spawnBladeWave']> {
    return this.blade.spawnBladeWave(...args);
  }

  spawnSlashArc(...args: Parameters<BladeVfx['spawnSlashArc']>): ReturnType<BladeVfx['spawnSlashArc']> {
    return this.blade.spawnSlashArc(...args);
  }

  spawnVerticalLongCleave(...args: Parameters<BladeVfx['spawnVerticalLongCleave']>): ReturnType<BladeVfx['spawnVerticalLongCleave']> {
    return this.blade.spawnVerticalLongCleave(...args);
  }

  spawnHeavyWideSlashArc(...args: Parameters<BladeVfx['spawnHeavyWideSlashArc']>): ReturnType<BladeVfx['spawnHeavyWideSlashArc']> {
    return this.blade.spawnHeavyWideSlashArc(...args);
  }

  spawnVerticalSlashArc(...args: Parameters<BladeVfx['spawnVerticalSlashArc']>): ReturnType<BladeVfx['spawnVerticalSlashArc']> {
    return this.blade.spawnVerticalSlashArc(...args);
  }

  spawnAttackSignalFlash(...args: Parameters<BladeVfx['spawnAttackSignalFlash']>): ReturnType<BladeVfx['spawnAttackSignalFlash']> {
    return this.blade.spawnAttackSignalFlash(...args);
  }

  spawnParryBarrier(...args: Parameters<BladeVfx['spawnParryBarrier']>): ReturnType<BladeVfx['spawnParryBarrier']> {
    return this.blade.spawnParryBarrier(...args);
  }

  spawnParryClashBurst(...args: Parameters<BladeVfx['spawnParryClashBurst']>): ReturnType<BladeVfx['spawnParryClashBurst']> {
    return this.blade.spawnParryClashBurst(...args);
  }

  spawnGuardBreakShatter(...args: Parameters<BladeVfx['spawnGuardBreakShatter']>): ReturnType<BladeVfx['spawnGuardBreakShatter']> {
    return this.blade.spawnGuardBreakShatter(...args);
  }

  spawnSwordRain(...args: Parameters<BladeVfx['spawnSwordRain']>): ReturnType<BladeVfx['spawnSwordRain']> {
    return this.blade.spawnSwordRain(...args);
  }

  spawnAirStepRing(...args: Parameters<MovementVfx['spawnAirStepRing']>): ReturnType<MovementVfx['spawnAirStepRing']> {
    return this.motion.spawnAirStepRing(...args);
  }

  spawnWindStreak(...args: Parameters<MovementVfx['spawnWindStreak']>): ReturnType<MovementVfx['spawnWindStreak']> {
    return this.motion.spawnWindStreak(...args);
  }

  spawnWaterRipple(...args: Parameters<MovementVfx['spawnWaterRipple']>): ReturnType<MovementVfx['spawnWaterRipple']> {
    return this.motion.spawnWaterRipple(...args);
  }

  spawnWaterSplash(...args: Parameters<MovementVfx['spawnWaterSplash']>): ReturnType<MovementVfx['spawnWaterSplash']> {
    return this.motion.spawnWaterSplash(...args);
  }

  spawnWaterStepLotus(...args: Parameters<MovementVfx['spawnWaterStepLotus']>): ReturnType<MovementVfx['spawnWaterStepLotus']> {
    return this.motion.spawnWaterStepLotus(...args);
  }

  spawnUniqueUltimateVfx(...args: Parameters<ArcaneVfx['spawnUniqueUltimateVfx']>): ReturnType<ArcaneVfx['spawnUniqueUltimateVfx']> {
    return this.arcane.spawnUniqueUltimateVfx(...args);
  }

  spawnLightningBolt(...args: Parameters<ArcaneVfx['spawnLightningBolt']>): ReturnType<ArcaneVfx['spawnLightningBolt']> {
    return this.arcane.spawnLightningBolt(...args);
  }

  spawnChainLightning(...args: Parameters<ArcaneVfx['spawnChainLightning']>): ReturnType<ArcaneVfx['spawnChainLightning']> {
    return this.arcane.spawnChainLightning(...args);
  }

  spawnThunderDomain(...args: Parameters<ArcaneVfx['spawnThunderDomain']>): ReturnType<ArcaneVfx['spawnThunderDomain']> {
    return this.arcane.spawnThunderDomain(...args);
  }

  spawnThunderAuraBurst(...args: Parameters<ArcaneVfx['spawnThunderAuraBurst']>): ReturnType<ArcaneVfx['spawnThunderAuraBurst']> {
    return this.arcane.spawnThunderAuraBurst(...args);
  }

  spawnLightningTrail(...args: Parameters<ArcaneVfx['spawnLightningTrail']>): ReturnType<ArcaneVfx['spawnLightningTrail']> {
    return this.arcane.spawnLightningTrail(...args);
  }

  spawnElementalOrbs(...args: Parameters<ArcaneVfx['spawnElementalOrbs']>): ReturnType<ArcaneVfx['spawnElementalOrbs']> {
    return this.arcane.spawnElementalOrbs(...args);
  }

  spawnChargeInwardBurst(...args: Parameters<ArcaneVfx['spawnChargeInwardBurst']>): ReturnType<ArcaneVfx['spawnChargeInwardBurst']> {
    return this.arcane.spawnChargeInwardBurst(...args);
  }

  spawnChargedThunderBeam(...args: Parameters<ArcaneVfx['spawnChargedThunderBeam']>): ReturnType<ArcaneVfx['spawnChargedThunderBeam']> {
    return this.arcane.spawnChargedThunderBeam(...args);
  }

  spawnElementalReactionVfx(...args: Parameters<ArcaneVfx['spawnElementalReactionVfx']>): ReturnType<ArcaneVfx['spawnElementalReactionVfx']> {
    return this.arcane.spawnElementalReactionVfx(...args);
  }

  spawnTelegraph(...args: Parameters<TelegraphVfx['spawnTelegraph']>): ReturnType<TelegraphVfx['spawnTelegraph']> {
    return this.warnings.spawnTelegraph(...args);
  }

  spawnLineTelegraph(...args: Parameters<TelegraphVfx['spawnLineTelegraph']>): ReturnType<TelegraphVfx['spawnLineTelegraph']> {
    return this.warnings.spawnLineTelegraph(...args);
  }

  spawnConeTelegraph(...args: Parameters<TelegraphVfx['spawnConeTelegraph']>): ReturnType<TelegraphVfx['spawnConeTelegraph']> {
    return this.warnings.spawnConeTelegraph(...args);
  }

  spawnHazardPool(...args: Parameters<TelegraphVfx['spawnHazardPool']>): ReturnType<TelegraphVfx['spawnHazardPool']> {
    return this.warnings.spawnHazardPool(...args);
  }

  spawnLootDrop(...args: Parameters<TelegraphVfx['spawnLootDrop']>): ReturnType<TelegraphVfx['spawnLootDrop']> {
    return this.warnings.spawnLootDrop(...args);
  }

  constructor(readonly scene: THREE.Scene, readonly assets: AssetLibrary) {}

  setGroundHeightFn(fn: (x: number, z: number) => number): void {
    this.groundHeightFn = fn;
  }

  groundY(x: number, z: number): number {
    return this.groundHeightFn(x, z);
  }

  clearTransientForMapChange(): void {
    while (this.projectiles.length > 0) this.removeProjectile(0);
    while (this.lootDrops.length > 0) this.removeLoot(0);
    for (const z of this.telegraphs) {
      this.scene.remove(z.group);
      disposeVfxObject(z.group);
    }
    this.telegraphs.length = 0;
    for (const hp of this.hazardPools) {
      this.scene.remove(hp.group);
      disposeVfxObject(hp.group);
    }
    this.hazardPools.length = 0;
    for (const fx of this.effects) {
      this.scene.remove(fx.obj);
      disposeVfxObject(fx.obj);
    }
    this.effects.length = 0;
    for (const orb of this.energyOrbs) {
      this.scene.remove(orb.mesh);
      disposeVfxObject(orb.mesh);
    }
    this.energyOrbs.length = 0;
  }

  spawnProjectile(opts: {
    origin: THREE.Vector3;
    direction: THREE.Vector3;
    speed: number;
    fromPlayer: boolean;
    damage: number;
    element: ElementType;
    color: number;
    radius?: number;
    splashRadius?: number;
    life?: number;
    homingStrength?: number;
  }): void {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(opts.radius ?? 0.28, 10, 10),
      new THREE.MeshBasicMaterial({ color: opts.color })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry((opts.radius ?? 0.28) * 1.65, 10, 10),
      new THREE.MeshBasicMaterial({ color: opts.color, transparent: true, opacity: 0.34 })
    );
    group.add(core, halo);
    group.position.copy(opts.origin);
    this.scene.add(group);

    this.projectiles.push({
      mesh: group,
      position: opts.origin.clone(),
      velocity: opts.direction.clone().normalize().multiplyScalar(opts.speed),
      speed: opts.speed,
      homingStrength: opts.homingStrength ?? 0,
      fromPlayer: opts.fromPlayer,
      damage: opts.damage,
      element: opts.element,
      radius: opts.radius ?? 0.35,
      splashRadius: opts.splashRadius ?? 0,
      life: opts.life ?? 2.4,
      color: opts.color,
    });
  }

  spawnShockwave(center: THREE.Vector3, maxRadius: number, color: number, duration = 0.48): void {
    const fx = createShaderShockwave(center, this.groundY(center.x, center.z), maxRadius, color, duration);
    this.scene.add(fx.group);
    this.effects.push({
      obj: fx.group,
      elapsed: 0,
      duration: fx.duration,
      update: fx.update,
    });
  }

  spawnBurst(origin: THREE.Vector3, color: number, count = 10): void {
    const group = new THREE.Group();
    const particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3 }> = [];
    const geo = new THREE.OctahedronGeometry(0.14, 0);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 3.8, Math.sin(a) * spd),
      });
      group.add(m);
    }
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.55,
      update: (t, dt) => {
        for (const p of particles) {
          p.vel.y -= 11 * dt;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.scale.setScalar(1 - t * 0.85);
        }
        mat.opacity = 0.95 * (1 - t);
      },
    });
  }

  private prepare(root: THREE.Object3D): void {
    if (this.prepared.has(root)) return;
    this.prepared.add(root);
    drawInOnePass(root);
  }

  removeProjectile(index: number): void {
    const p = this.projectiles[index];
    if (!p) return;
    this.scene.remove(p.mesh);
    disposeVfxObject(p.mesh);
    this.projectiles.splice(index, 1);
  }

  removeLoot(index: number): void {
    const l = this.lootDrops[index];
    if (!l) return;
    this.scene.remove(l.mesh);
    // Dispose only the glow ring (child[1]); child[0] is a cached AssetLibrary prop clone!
    const ring = l.mesh.children[1];
    if (ring) disposeVfxObject(ring);
    this.lootDrops.splice(index, 1);
  }

  update(
    dt: number,
    playerTargetPos?: THREE.Vector3,
    onOrbCollected?: (energyGain: number, mpGain: number) => void
  ): void {
    for (const fx of this.effects) this.prepare(fx.obj);
    for (const p of this.projectiles) this.prepare(p.mesh);
    for (const z of this.telegraphs) this.prepare(z.group);
    for (const p of this.hazardPools) this.prepare(p.group);
    // Update Genshin Homing Elemental Energy Orbs
    for (let i = this.energyOrbs.length - 1; i >= 0; i--) {
      const orb = this.energyOrbs[i];
      orb.age += dt;
      if (playerTargetPos && orb.age > 0.24) {
        const destX = playerTargetPos.x;
        const destY = playerTargetPos.y + 1.15;
        const destZ = playerTargetPos.z;
        const dx = destX - orb.position.x;
        const dy = destY - orb.position.y;
        const dz = destZ - orb.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.85 || orb.age > 3.6) {
          this.scene.remove(orb.mesh);
          disposeVfxObject(orb.mesh);
          this.energyOrbs.splice(i, 1);
          onOrbCollected?.(orb.energyValue, orb.mpValue);
          continue;
        }
        const pullSpeed = Math.min(26, 11 + orb.age * 16);
        orb.velocity.lerp(new THREE.Vector3(dx / dist, dy / dist, dz / dist).multiplyScalar(pullSpeed), Math.min(1, dt * 8.5));
      } else {
        orb.velocity.y -= 9.5 * dt;
      }
      orb.position.addScaledVector(orb.velocity, dt);
      orb.mesh.position.copy(orb.position);
      orb.mesh.rotation.y += dt * 6;
      orb.mesh.rotation.x += dt * 4;
    }
    // Update transient effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.elapsed += dt;
      const t = Math.min(1, fx.elapsed / fx.duration);
      fx.update(t, dt);
      if (fx.elapsed >= fx.duration) {
        this.scene.remove(fx.obj);
        disposeVfxObject(fx.obj);
        this.effects.splice(i, 1);
      }
    }

    // Update Boss/Enemy telegraphs (circle, line, cone)
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const z = this.telegraphs[i];
      z.elapsed += dt;
      const ratio = Math.min(1, z.elapsed / z.duration);
      if (z.kind === 'line') {
        z.fillMesh.scale.set(1, Math.max(0.05, ratio), 1);
      } else {
        z.fillMesh.scale.setScalar(Math.max(0.05, ratio));
      }
      if (z.elapsed >= z.duration) {
        this.scene.remove(z.group);
        disposeVfxObject(z.group);
        this.telegraphs.splice(i, 1);
        if (z.kind === 'circle') {
          this.spawnShockwave(z.position, z.radius * 1.15, z.color, 0.45);
          this.spawnBurst(z.position.clone().add(new THREE.Vector3(0, 0.5, 0)), z.color, 12);
        }
        z.onTrigger?.(z.position, z.radius, z.damage);
      }
    }

    // Update persistent ground Hazard Pools
    for (let i = this.hazardPools.length - 1; i >= 0; i--) {
      const pool = this.hazardPools[i];
      pool.elapsed += dt;
      pool.tickTimer -= dt;
      const fade = pool.elapsed > pool.duration - 0.6 ? Math.max(0, (pool.duration - pool.elapsed) / 0.6) : 1;
      pool.group.scale.setScalar(0.96 + Math.sin(pool.elapsed * 6) * 0.04);
      pool.group.children.forEach((child, idx) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = (idx === 0 ? 0.34 : 0.85) * fade;
      });
      if (pool.elapsed >= pool.duration) {
        this.scene.remove(pool.group);
        disposeVfxObject(pool.group);
        this.hazardPools.splice(i, 1);
      }
    }

    // Animate ground loot drops conforming cleanly to 3D hill elevation!
    for (const drop of this.lootDrops) {
      drop.age += dt;
      drop.mesh.position.x = drop.position.x;
      drop.mesh.position.z = drop.position.z;
      const gy = this.groundY(drop.position.x, drop.position.z);
      drop.mesh.position.y = gy + 0.24 + Math.sin(drop.age * 3.5) * 0.14;
      drop.mesh.children[0].rotation.y = drop.age * 2.2;
    }
  }
}
