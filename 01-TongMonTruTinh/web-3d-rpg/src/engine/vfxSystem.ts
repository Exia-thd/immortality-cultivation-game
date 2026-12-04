import * as THREE from 'three';
import { ElementType } from '../core/types';
import { AssetLibrary } from './assetLoader';
import {
  createChainLightning,
  createLightningTrail,
  createSkyThunderStrike,
  createThunderAuraBurst,
  createThunderDomain,
} from './thunderVfx';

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

interface TransientEffect {
  obj: THREE.Object3D;
  elapsed: number;
  duration: number;
  update: (t: number, dt: number) => void;
}

export class VfxSystem {
  readonly projectiles: Projectile[] = [];
  readonly telegraphs: TelegraphZone[] = [];
  readonly hazardPools: HazardPool[] = [];
  readonly lootDrops: LootDrop[] = [];
  private readonly effects: TransientEffect[] = [];
  private groundHeightFn: (x: number, z: number) => number = () => 0;

  constructor(private readonly scene: THREE.Scene, private readonly assets: AssetLibrary) {}

  setGroundHeightFn(fn: (x: number, z: number) => number): void {
    this.groundHeightFn = fn;
  }

  private groundY(x: number, z: number): number {
    return this.groundHeightFn(x, z);
  }

  clearTransientForMapChange(): void {
    while (this.projectiles.length > 0) this.removeProjectile(0);
    while (this.lootDrops.length > 0) this.removeLoot(0);
    for (const z of this.telegraphs) this.scene.remove(z.group);
    this.telegraphs.length = 0;
    for (const hp of this.hazardPools) this.scene.remove(hp.group);
    this.hazardPools.length = 0;
    for (const fx of this.effects) this.scene.remove(fx.obj);
    this.effects.length = 0;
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

  /**
   * Launches a glowing 3D Crescent Blade Wave (Lưỡi Liềm Đao Khí / Sóng Trảm Yêu)
   * usable by both transformed Hengdao (player) and Boss / Mini-Boss crimson waves.
   */
  spawnBladeWave(opts: {
    origin: THREE.Vector3;
    direction: THREE.Vector3;
    speed: number;
    damage: number;
    element: ElementType;
    color: number;
    scale?: number;
    fromPlayer?: boolean;
  }): void {
    const s = opts.scale ?? 1.0;
    const fromPlayer = opts.fromPlayer ?? true;
    const group = new THREE.Group();
    const arcGeo = new THREE.TorusGeometry(1.15 * s, 0.12 * s, 8, 20, Math.PI * 0.85);
    const arcMat = new THREE.MeshBasicMaterial({
      color: opts.color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.425;

    const innerGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.65 * s, 1.2 * s, 18, 1, -Math.PI * 0.42, Math.PI * 0.84),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      })
    );
    innerGlow.rotation.x = -Math.PI / 2;
    group.add(arc, innerGlow);

    const dir = opts.direction.clone().setY(0).normalize();
    group.position.copy(opts.origin);
    group.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(group);

    this.projectiles.push({
      mesh: group,
      position: opts.origin.clone(),
      velocity: dir.multiplyScalar(opts.speed),
      speed: opts.speed,
      homingStrength: 0,
      fromPlayer,
      damage: opts.damage,
      element: opts.element,
      radius: 1.05 * s,
      splashRadius: fromPlayer ? 1.45 * s : 0,
      life: fromPlayer ? 0.72 : 1.45,
      color: opts.color,
    });
  }

  spawnSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 2.5): void {
    const geo = new THREE.RingGeometry(radius * 0.55, radius, 20, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(origin.x, origin.y + 1.1, origin.z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = yaw - Math.PI / 2;
    this.scene.add(mesh);

    this.effects.push({
      obj: mesh,
      elapsed: 0,
      duration: 0.24,
      update: (t) => {
        mesh.scale.setScalar(0.75 + t * 0.55);
        mat.opacity = 0.85 * (1 - t);
      },
    });
  }

  /** Where Winds Meet Qinggong Jade Wind Ring expanding cleanly right beneath her feet in mid-air! */
  spawnAirStepRing(worldPos: THREE.Vector3, color = 0x5eead4, maxRadius = 2.6): void {
    const group = new THREE.Group();
    group.position.set(worldPos.x, worldPos.y + 0.12, worldPos.z);

    const outerGeo = new THREE.RingGeometry(0.42, 0.92, 28);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;

    const innerGeo = new THREE.RingGeometry(0.18, 0.42, 24);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    group.add(outer, inner);
    this.scene.add(group);

    this.effects.push({
      obj: group,
      elapsed: 0,
      duration: 0.42,
      update: (t) => {
        const ease = 1 - (1 - t) * (1 - t);
        group.scale.setScalar(0.55 + ease * maxRadius);
        group.rotation.y += 0.12;
        outerMat.opacity = 0.88 * (1 - t);
        innerMat.opacity = 0.72 * (1 - t);
      },
    });
  }

  /** Trailing aerial spirit-wind streaks emitted while soaring in Qinggong flight! */
  spawnWindStreak(origin: THREE.Vector3, forwardDir: THREE.Vector3, color = 0x67e8f9): void {
    const geo = new THREE.BoxGeometry(0.06, 0.06, 1.35);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const jitterX = (Math.random() - 0.5) * 1.1;
    const jitterY = 0.35 + Math.random() * 1.05;
    const jitterZ = (Math.random() - 0.5) * 1.1;
    mesh.position.set(origin.x + jitterX, origin.y + jitterY, origin.z + jitterZ);
    mesh.rotation.y = Math.atan2(forwardDir.x, forwardDir.z);
    this.scene.add(mesh);

    const drift = forwardDir.clone().multiplyScalar(-5.5);
    this.effects.push({
      obj: mesh,
      elapsed: 0,
      duration: 0.28,
      update: (t, dt) => {
        mesh.position.addScaledVector(drift, dt);
        mat.opacity = 0.72 * (1 - t);
        mesh.scale.z = 1.0 + t * 0.6;
      },
    });
  }

  spawnShockwave(center: THREE.Vector3, maxRadius: number, color: number, duration = 0.48): void {
    const geo = new THREE.RingGeometry(0.4, 0.95, 32);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center.x, this.groundY(center.x, center.z) + 0.18, center.z);
    this.scene.add(mesh);

    this.effects.push({
      obj: mesh,
      elapsed: 0,
      duration,
      update: (t) => {
        const s = 0.5 + t * maxRadius;
        mesh.scale.setScalar(s);
        mat.opacity = 0.85 * (1 - t);
      },
    });
  }

  spawnLightningBolt(target: THREE.Vector3, color = 0xa855f7, scale = 1.0, withFlashLight = true): void {
    const gy = this.groundY(target.x, target.z);
    const handle = createSkyThunderStrike(target, gy, color, scale, withFlashLight);
    this.scene.add(handle.group);
    this.spawnShockwave(target, 3.4 * scale, color, 0.45);
    this.spawnBurst(new THREE.Vector3(target.x, gy + 0.9, target.z), color, Math.round(14 * scale));

    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Xích Liên Hoàn: Jagged Chain Lightning jumping across multiple 3D points! */
  spawnChainLightning(points: readonly THREE.Vector3[], color = 0x38bdf8): void {
    if (points.length < 2) return;
    const handle = createChainLightning(points, color);
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Tổ Lôi Vực: Rotating octagonal Bagua Thunder Storm Domain with rising electric arcs! */
  spawnThunderDomain(center: THREE.Vector3, radius = 8.5, duration = 2.6, color = 0xa855f7): void {
    const gy = this.groundY(center.x, center.z);
    const handle = createThunderDomain(center, gy, radius, duration, color);
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Quang Hộ Thể: Crackling electric aura bursting around the heroine! */
  spawnThunderAuraBurst(origin: THREE.Vector3, color = 0x38bdf8): void {
    const handle = createThunderAuraBurst(origin, color);
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  /** Lôi Ảnh Thuấn Bộ: Jagged electric trail connecting dash start & end! */
  spawnLightningTrail(from: THREE.Vector3, to: THREE.Vector3, color = 0x38bdf8): void {
    const handle = createLightningTrail(from, to, color);
    this.scene.add(handle.group);
    this.effects.push({
      obj: handle.group,
      elapsed: 0,
      duration: handle.duration,
      update: (t, dt) => handle.update(t, dt),
    });
  }

  spawnSwordRain(center: THREE.Vector3, radius: number, color = 0x60a5fa): void {
    this.spawnShockwave(center, radius, color, 0.65);
    this.spawnThunderDomain(center, radius * 1.05, 1.15, color);
    // Strike 3 dramatic sky lightning bolts into the sword rain zone!
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + Math.random() * 0.6;
      const br = radius * 0.45;
      this.spawnLightningBolt(
        new THREE.Vector3(center.x + Math.cos(ba) * br, center.y, center.z + Math.sin(ba) * br),
        b === 0 ? 0xa855f7 : color,
        0.9,
        b === 0
      );
    }
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2;
      const r = (0.3 + Math.random() * 0.7) * radius;
      const sx = center.x + Math.cos(angle) * r;
      const sz = center.z + Math.sin(angle) * r;
      const gy = this.groundY(sx, sz);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.2, 4), mat);
      blade.rotation.x = Math.PI;
      blade.position.set(sx, gy + 8.5 + Math.random() * 3, sz);
      this.scene.add(blade);

      this.effects.push({
        obj: blade,
        elapsed: 0,
        duration: 0.55,
        update: (t) => {
          blade.position.y = THREE.MathUtils.lerp(gy + 9.5, gy + 0.8, Math.min(1, t * 1.6));
          if (t > 0.65) mat.opacity = Math.max(0, 1 - (t - 0.65) / 0.35);
        },
      });
    }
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

  /** Circular ground warning telegraph (Boss rings, Seismic Slam, Cursed Pools, Shadow Blink) */
  spawnTelegraph(
    position: THREE.Vector3,
    radius: number,
    duration: number,
    damage: number,
    onTrigger: (pos: THREE.Vector3, radius: number, damage: number) => void,
    color = 0xf43f5e
  ): void {
    const group = new THREE.Group();
    group.position.set(position.x, this.groundY(position.x, position.z) + 0.18, position.z);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.1, radius - 0.16), radius, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    ring.rotation.x = -Math.PI / 2;

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 32),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.3 })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = -0.01;
    fill.scale.setScalar(0.05);

    group.add(ring, fill);
    this.scene.add(group);

    this.telegraphs.push({
      group,
      fillMesh: fill,
      kind: 'circle',
      position: position.clone(),
      radius,
      elapsed: 0,
      duration,
      damage,
      color,
      onTrigger,
    });
  }

  /** Rectangular lane warning telegraph (Skeleton Lunge, Warrior/Mini-Boss Juggernaut Charge) */
  spawnLineTelegraph(
    origin: THREE.Vector3,
    yaw: number,
    length: number,
    width: number,
    duration: number,
    damage: number,
    onTrigger: () => void,
    color = 0xf97316
  ): void {
    const group = new THREE.Group();
    group.position.set(origin.x, this.groundY(origin.x, origin.z) + 0.18, origin.z);
    group.rotation.y = yaw;

    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    border.rotation.x = -Math.PI / 2;
    border.position.z = length * 0.5;

    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.92, length),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.52, side: THREE.DoubleSide })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(0, 0.01, length * 0.5);
    fill.scale.set(1, 0.05, 1);

    group.add(border, fill);
    this.scene.add(group);

    this.telegraphs.push({
      group,
      fillMesh: fill,
      kind: 'line',
      position: origin.clone(),
      radius: Math.max(width, length * 0.35),
      elapsed: 0,
      duration,
      damage,
      color,
      onTrigger: () => onTrigger(),
    });
  }

  /** Frontal Fan/Cone warning telegraph (Boss Sweeping Ma Quang Cleave) */
  spawnConeTelegraph(
    origin: THREE.Vector3,
    yaw: number,
    radius: number,
    angleRad: number,
    duration: number,
    damage: number,
    onTrigger: () => void,
    color = 0xf43f5e
  ): void {
    const group = new THREE.Group();
    group.position.set(origin.x, this.groundY(origin.x, origin.z) + 0.18, origin.z);
    group.rotation.y = yaw;

    // Three.js CircleGeometry starts at +X (angle 0) counter-clockwise; after -PI/2 X-rot, +Z is -PI/2 in XY plane
    const startAngle = -Math.PI / 2 - angleRad * 0.5;
    const outline = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.18, radius, 28, 1, startAngle, angleRad),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    outline.rotation.x = -Math.PI / 2;

    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28, startAngle, angleRad),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.y = -0.01;
    fill.scale.setScalar(0.05);

    group.add(outline, fill);
    this.scene.add(group);

    this.telegraphs.push({
      group,
      fillMesh: fill,
      kind: 'cone',
      position: origin.clone(),
      radius,
      elapsed: 0,
      duration,
      damage,
      color,
      onTrigger: () => onTrigger(),
    });
  }

  /** Persistent Ground Hazard Pool (Mage Cursed Venom Pool, Boss Demon Fire Pool) */
  spawnHazardPool(
    position: THREE.Vector3,
    radius: number,
    duration: number,
    tickDamage: number,
    color: number,
    element: ElementType
  ): void {
    // Cap simultaneous pools so framerate stays locked at 60 FPS even in Địa Ngục mode
    if (this.hazardPools.length >= 12) {
      const oldest = this.hazardPools.shift();
      if (oldest) this.scene.remove(oldest.group);
    }

    const group = new THREE.Group();
    group.position.set(position.x, this.groundY(position.x, position.z) + 0.16, position.z);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
    );
    disc.rotation.x = -Math.PI / 2;

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.16, radius, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.02;

    group.add(disc, rim);
    this.scene.add(group);

    this.hazardPools.push({
      group,
      position: position.clone(),
      radius,
      elapsed: 0,
      duration,
      tickTimer: 0.25,
      tickDamage,
      element,
      color,
    });
  }

  spawnLootDrop(kind: 'stone' | 'pill' | 'key', amount: number, pos: THREE.Vector3): void {
    const keyMap = {
      stone: 'coin_stack_large',
      pill: 'bottle_A_green',
      key: 'key',
    } as const;
    const holder = new THREE.Group();
    const prop = this.assets.cloneProp(keyMap[kind]);
    prop.scale.setScalar(kind === 'key' ? 1.5 : 1.15);
    holder.add(prop);

    const glowColor = kind === 'key' ? 0xfbbf24 : kind === 'pill' ? 0x34d399 : 0x38bdf8;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.62, 18),
      new THREE.MeshBasicMaterial({ color: glowColor, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    holder.add(ring);

    holder.position.set(pos.x, 0.1, pos.z);
    this.scene.add(holder);

    this.lootDrops.push({
      id: `loot-${Date.now()}-${Math.random()}`,
      kind,
      amount,
      mesh: holder,
      position: holder.position.clone(),
      age: 0,
    });
  }

  removeProjectile(index: number): void {
    const p = this.projectiles[index];
    if (!p) return;
    this.scene.remove(p.mesh);
    this.projectiles.splice(index, 1);
  }

  removeLoot(index: number): void {
    const l = this.lootDrops[index];
    if (!l) return;
    this.scene.remove(l.mesh);
    this.lootDrops.splice(index, 1);
  }

  update(dt: number): void {
    // Update transient effects
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.elapsed += dt;
      const t = Math.min(1, fx.elapsed / fx.duration);
      fx.update(t, dt);
      if (fx.elapsed >= fx.duration) {
        this.scene.remove(fx.obj);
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
