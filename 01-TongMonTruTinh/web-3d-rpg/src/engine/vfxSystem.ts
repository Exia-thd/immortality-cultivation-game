import * as THREE from 'three';
import { ElementType } from '../core/types';
import { AssetLibrary } from './assetLoader';
import { drawInOnePass, releaseMaterial } from './shaderStability';
import { BladeVfx } from './vfx/BladeVfx';
import { MovementVfx } from './vfx/MovementVfx';
import { ArcaneVfx } from './vfx/ArcaneVfx';
import { TelegraphVfx } from './vfx/TelegraphVfx';
import { HitVfx } from './vfx/HitVfx';
import { LightningVfx } from './vfx/LightningVfx';
import { SkillVfx } from './vfx/SkillVfx';
import { strokeRandom } from './vfx/stroke/palette';
import { ParticlePool, type HeldParticle } from './vfx/stroke/ParticlePool';
import { StrokePool } from './vfx/stroke/StrokePool';

/** An orb is collected after this time wherever it is. */
const ORB_SECONDS = 3.6;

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
  /** Sheds pieces of its element while it flies. */
  trail?: { element: ElementType; scale: number; timer: number };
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
  parts: readonly HeldParticle[];
  color: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  /** Seconds until the next piece of its tail. */
  tail: number;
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
  // Pooled meshes go back to their pool instead of being disposed.
  (root.userData.release as (() => void) | undefined)?.();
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
  readonly particles = new ParticlePool();
  readonly strokes = new StrokePool((x, z) => this.groundHeightFn(x, z));
  readonly hits = new HitVfx(this.particles, this.strokes, (x, z) => this.groundHeightFn(x, z));
  readonly skills = new SkillVfx(this);
  readonly lightning = new LightningVfx(this);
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

  /** Swords falling on an area, for scrolls, ultimates and enemies. */
  spawnSwordRain(center: THREE.Vector3, radius: number, color = 0x60a5fa): void {
    this.spawnShockwave(center, radius, color, 0.6);
    this.skills.rain(center, radius * 0.9, 14, 'Kim', color);
  }

  spawnLightningBolt(target: THREE.Vector3, color = 0xa855f7, scale = 1): void {
    this.lightning.strike(target, color, scale);
  }

  spawnChainLightning(points: readonly THREE.Vector3[], color = 0x38bdf8): void {
    this.lightning.chain(points, color);
  }

  spawnThunderDomain(center: THREE.Vector3, radius = 8.5, duration = 2.6, color = 0xa855f7): void {
    this.lightning.domain(center, radius, duration, color);
  }

  spawnThunderAuraBurst(origin: THREE.Vector3, color = 0x38bdf8): void {
    this.lightning.aura(origin, color);
  }

  spawnChargedThunderBeam(...args: Parameters<LightningVfx['beam']>): void {
    this.lightning.beam(...args);
  }

  /** Motes pulled into the hero while a charge builds up. */
  spawnChargeInwardBurst(center: THREE.Vector3, color: number, tier: number): void {
    const to = center.clone().setY(center.y + 1.25);
    this.skills.gather(to, { cell: 'needle', color, size: [0.14 + tier * 0.03, 0.24 + tier * 0.04], glow: 1 }, 6 + tier * 4, 2.2 + tier * 0.8, 0.3);
  }

  spawnElementalReactionVfx(position: THREE.Vector3, reactionId: string, color: number): void {
    this.skills.reaction(position, reactionId, color);
  }

  /** Beads of energy that leap out of an enemy and fly to the hero. */
  spawnElementalOrbs(origin: THREE.Vector3, count: number, color: number, energyEach = 7, mpEach = 4): void {
    for (let i = 0; i < count && this.energyOrbs.length < 24; i++) {
      const position = origin.clone().setY(origin.y + 1.15);
      const life: [number, number] = [ORB_SECONDS + 1, ORB_SECONDS + 1];
      const angle = strokeRandom() * Math.PI * 2;
      const speed = 3.2 + strokeRandom() * 2.8;
      this.energyOrbs.push({
        parts: [
          this.particles.hold({ cell: 'brushRing', at: position, color, life, size: [0.21, 0.21], spin: 9, glow: 0.6, hold: 0.95 }),
          this.particles.hold({ cell: 'ember', at: position, color, life, size: [0.17, 0.17], glow: 1, hold: 0.95 }),
        ],
        color,
        position,
        velocity: new THREE.Vector3(Math.cos(angle) * speed, 3.8 + strokeRandom() * 2.4, Math.sin(angle) * speed),
        age: 0,
        tail: 0,
        energyValue: energyEach,
        mpValue: mpEach,
      });
    }
  }

  private endOrb(orb: ElementalEnergyOrb): void {
    for (const part of orb.parts) this.particles.end(part);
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

  constructor(readonly scene: THREE.Scene, readonly assets: AssetLibrary) {
    scene.add(this.strokes.root, this.particles.mesh);
  }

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
    for (const orb of this.energyOrbs) this.endOrb(orb);
    this.energyOrbs.length = 0;
    this.particles.clear();
    this.strokes.clear();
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
    this.strokes.ring({ center, radius: maxRadius, color, duration });
  }

  spawnBurst(origin: THREE.Vector3, color: number, count = 10): void {
    this.hits.burst(origin, color, count);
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
    this.hits.nextFrame();
    this.skills.nextFrame();
    for (const p of this.projectiles) {
      if (!p.trail || (p.trail.timer -= dt) > 0) continue;
      p.trail.timer = 0.028;
      this.skills.trailPuff(p.position, p.velocity, p.trail.element, p.trail.scale);
    }
    this.particles.update(dt);
    this.strokes.update(dt);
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
        if (dist < 0.85 || orb.age > ORB_SECONDS) {
          this.endOrb(orb);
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
      for (const part of orb.parts) this.particles.moveTo(part, orb.position);
      orb.tail -= dt;
      if (orb.tail <= 0) {
        orb.tail = 0.035;
        this.particles.emit({ cell: 'ember', count: 1, at: orb.position, color: orb.color, life: [0.2, 0.28], size: [0.1, 0.13], growth: 0.3, hold: 0.3 });
      }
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
