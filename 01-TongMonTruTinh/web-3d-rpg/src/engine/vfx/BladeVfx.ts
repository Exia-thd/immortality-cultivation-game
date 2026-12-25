import * as THREE from 'three';
import { ElementType } from '../../core/types';
import { createShaderShockwave, createShaderSlashArc } from './shaderPrimitives';
import type { VfxSystem } from '../vfxSystem';

/** Slashes, cleaves, blade waves, parry and guard effects. */
export class BladeVfx {
  constructor(private readonly vfx: VfxSystem) {}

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
    this.vfx.scene.add(group);

    this.vfx.projectiles.push({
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
    const fx = createShaderSlashArc(origin, yaw, color, radius, (Math.random() - 0.5) * 0.32);
    this.vfx.scene.add(fx.group);
    this.vfx.effects.push({
      obj: fx.group,
      elapsed: 0,
      duration: fx.duration,
      update: fx.update,
    });
  }

  /** Giant Slow Vertical Long-Line Cleave (Phá Không Trường Trảm — 1 thick, tall, ~13m long vertical beam splitting the ground forward!) */
  spawnVerticalLongCleave(
    origin: THREE.Vector3,
    yaw: number,
    color: number,
    length = 13.0,
    halfWidth = 2.1,
    duration = 0.82
  ): void {
    // 1. Giant standing overhead vertical crescent slicing straight down from sky to earth
    const overhead = createShaderSlashArc(origin, yaw, color, Math.min(5.2, length * 0.42), Math.PI * 0.49, Math.PI * 1.05, 0.54, 0.32);
    this.vfx.scene.add(overhead.group);
    this.vfx.effects.push({
      obj: overhead.group,
      elapsed: 0,
      duration: overhead.duration,
      update: overhead.update,
    });

    const gy = this.vfx.groundY(origin.x, origin.z);
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);

    // Master container aligned cleanly to forward direction (+Z local = forward along yaw)
    const root = new THREE.Group();
    root.position.set(origin.x, gy, origin.z);
    root.rotation.y = yaw;

    // 2. Wide glowing outer ground fissure corridor (thick lane along ground!)
    const outerWidth = halfWidth * 1.45;
    const outerGeo = new THREE.PlaneGeometry(outerWidth, length);
    outerGeo.rotateX(-Math.PI / 2);
    outerGeo.translate(0, 0.14, length * 0.52);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    root.add(outerMesh);

    // 3. Blazing white-hot inner razor fissure core right down the center
    const coreGeo = new THREE.PlaneGeometry(halfWidth * 0.48, length * 1.02);
    coreGeo.rotateX(-Math.PI / 2);
    coreGeo.translate(0, 0.18, length * 0.52);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // 4. Tall standing vertical sword-ki energy wall slicing vertically through the air along the entire ~13m forward line!
    const wallHeight = 3.2;
    const wallGeo = new THREE.PlaneGeometry(length, wallHeight);
    wallGeo.rotateY(Math.PI / 2);
    wallGeo.translate(0, wallHeight * 0.48, length * 0.52);
    const wallMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    root.add(wallMesh);

    // 5. Inner bright white vertical spine curtain for crisp readability from 3rd-person camera
    const spineGeo = new THREE.PlaneGeometry(length * 0.98, wallHeight * 0.62);
    spineGeo.rotateY(Math.PI / 2);
    spineGeo.translate(0, wallHeight * 0.34, length * 0.52);
    const spineMat = new THREE.MeshBasicMaterial({
      color: 0xfff7d6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spineMesh = new THREE.Mesh(spineGeo, spineMat);
    root.add(spineMesh);

    this.vfx.scene.add(root);
    this.vfx.effects.push({
      obj: root,
      elapsed: 0,
      duration,
      update: (t) => {
        // Fast forward tear (0 -> 0.24) then hold & fade out cleanly!
        const tear = Math.min(1, t / 0.24);
        const fade = t < 0.35 ? 1 : 1 - (t - 0.35) / 0.65;
        const widthPulse = 1.0 + Math.sin(t * Math.PI) * 0.28;
        outerMesh.scale.set(widthPulse, 1, 0.15 + tear * 0.85);
        coreMesh.scale.set(1.0 - t * 0.42, 1, 0.15 + tear * 0.85);
        wallMesh.scale.set(1, 0.45 + Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.75) * 0.75, 0.15 + tear * 0.85);
        spineMesh.scale.set(1, 0.35 + (1 - t * 0.5) * 0.85, 0.15 + tear * 0.85);
        outerMat.opacity = 0.88 * Math.max(0, fade);
        coreMat.opacity = 0.96 * Math.max(0, fade);
        wallMat.opacity = 0.72 * Math.max(0, fade);
        spineMat.opacity = 0.85 * Math.max(0, fade);
      },
    });

    // 6. Staggered ground shockwave eruptions tearing straight forward along the 13m line!
    const eruptCount = 5;
    for (let i = 1; i <= eruptCount; i++) {
      const dist = (length * i) / eruptCount;
      const pt = new THREE.Vector3(origin.x + dirX * dist, gy, origin.z + dirZ * dist);
      const localGy = this.vfx.groundY(pt.x, pt.z);
      const ring = createShaderShockwave(pt, localGy, halfWidth * 1.25, color, 0.48 + i * 0.05);
      ring.group.visible = false;
      this.vfx.scene.add(ring.group);
      this.vfx.effects.push({
        obj: ring.group,
        elapsed: -i * 0.035,
        duration: ring.duration,
        update: (t) => {
          if (t < 0) {
            ring.group.visible = false;
            return;
          }
          ring.group.visible = true;
          ring.update(t, 0.016);
        },
      });
    }
  }

  /** Slow, wide, long-reach Horizontal Heavy Cleave (LMB 3rd-hit Combo Finisher!) */
  spawnHeavyWideSlashArc(
    origin: THREE.Vector3,
    yaw: number,
    color: number,
    radius = 6.2,
    arcSpan = Math.PI * 1.32,
    duration = 0.58
  ): void {
    // 1. Primary wide sweeping crescent blade arc
    const primary = createShaderSlashArc(origin, yaw, color, radius * 1.04, 0.06, arcSpan, duration, 0.34);
    this.vfx.scene.add(primary.group);
    this.vfx.effects.push({
      obj: primary.group,
      elapsed: 0,
      duration: primary.duration,
      update: primary.update,
    });

    // 2. Outer luminous shock crescent extending the long reach visually
    const outerOrigin = origin.clone().add(new THREE.Vector3(0, 0.16, 0));
    const outer = createShaderSlashArc(
      outerOrigin,
      yaw,
      0xfff3c4,
      radius * 1.14,
      -0.05,
      arcSpan * 0.94,
      duration * 1.08,
      0.66
    );
    this.vfx.scene.add(outer.group);
    this.vfx.effects.push({
      obj: outer.group,
      elapsed: 0,
      duration: outer.duration,
      update: outer.update,
    });

    // 3. Expanding ground sweep shockwave matching the long cleave reach
    const gy = this.vfx.groundY(origin.x, origin.z);
    const wave = createShaderShockwave(origin, gy, radius * 0.96, color, duration * 0.92);
    this.vfx.scene.add(wave.group);
    this.vfx.effects.push({
      obj: wave.group,
      elapsed: 0,
      duration: wave.duration,
      update: wave.update,
    });
  }

  /** Naraka-style Vertical Overhead Cleave (Chém Dọc / Phá Không Trảm!) slicing straight down into the ground */
  spawnVerticalSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 3.2): void {
    const fx = createShaderSlashArc(origin, yaw, color, radius * 1.05, Math.PI * 0.48);
    this.vfx.scene.add(fx.group);
    this.vfx.effects.push({
      obj: fx.group,
      elapsed: 0,
      duration: fx.duration,
      update: fx.update,
    });

    // Crisp ground fissure streak extending forward along the vertical blade cut!
    const len = radius * 1.15;
    const gy = this.vfx.groundY(origin.x, origin.z);
    const dirX = Math.sin(yaw);
    const dirZ = Math.cos(yaw);
    const streakGeo = new THREE.PlaneGeometry(0.42, len);
    const streakMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const streak = new THREE.Mesh(streakGeo, streakMat);
    streak.rotation.x = -Math.PI / 2;
    streak.rotation.z = -yaw;
    streak.position.set(origin.x + dirX * (len * 0.52), gy + 0.12, origin.z + dirZ * (len * 0.52));
    this.vfx.scene.add(streak);
    this.vfx.effects.push({
      obj: streak,
      elapsed: 0,
      duration: 0.34,
      update: (t) => {
        streak.scale.set(1 - t * 0.65, 0.4 + Math.min(1, t * 3.5) * 0.6, 1);
        streakMat.opacity = 0.9 * (1 - t);
      },
    });
  }

  /**
   * 3D Sekiro/Naraka Attack Signal Glint:
   * - 'blue' (Đòn Xanh): Crisp Electric-Cyan 4-point star glint + ring -> Parryable with [F]!
   * - 'red'  (Đòn Đỏ):   Ominous Crimson-Red danger X-glint + pulsing ring -> Unblockable, MUST Dodge [Shift]!
   */
  spawnAttackSignalFlash(position: THREE.Vector3, signal: 'blue' | 'red', duration = 0.45): void {
    const color = signal === 'blue' ? 0x38bdf8 : 0xef4444;
    const coreColor = signal === 'blue' ? 0xe0f2fe : 0xfecaca;
    const group = new THREE.Group();
    group.position.set(position.x, position.y + 1.55, position.z);

    const beamGeoA = new THREE.PlaneGeometry(signal === 'red' ? 2.1 : 1.75, 0.18);
    const beamMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamA = new THREE.Mesh(beamGeoA, beamMat);
    const beamB = new THREE.Mesh(beamGeoA.clone(), beamMat.clone());
    beamB.rotation.z = Math.PI * 0.5;
    if (signal === 'red') {
      beamA.rotation.z = Math.PI * 0.25;
      beamB.rotation.z = -Math.PI * 0.25;
    }

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(signal === 'red' ? 0.3 : 0.24, 0),
      new THREE.MeshBasicMaterial({
        color: coreColor,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, signal === 'red' ? 0.68 : 0.58, 20),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    group.add(beamA, beamB, core, ring);
    this.vfx.scene.add(group);

    this.vfx.effects.push({
      obj: group,
      elapsed: 0,
      duration: Math.max(0.22, duration),
      update: (t, dt) => {
        const pulse = t < 0.25 ? 0.45 + (t / 0.25) * 0.85 : 1.3 - (t - 0.25) * 0.55;
        group.scale.setScalar(Math.max(0.15, pulse));
        group.rotation.y += dt * (signal === 'red' ? 6.5 : 4.5);
        ring.scale.setScalar(0.85 + t * 1.15);
        const alpha = Math.max(0, 1 - Math.pow(t, 1.8));
        (beamA.material as THREE.MeshBasicMaterial).opacity = 0.96 * alpha;
        (beamB.material as THREE.MeshBasicMaterial).opacity = 0.96 * alpha;
        (core.material as THREE.MeshBasicMaterial).opacity = 0.98 * alpha;
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * alpha;
      },
    });
  }

  /** Shimmering Cyan Jade defensive parry arc raised in front of the heroine when pressing [F] */
  spawnParryBarrier(position: THREE.Vector3, yaw: number, duration = 0.45): void {
    const group = new THREE.Group();
    group.position.set(position.x, position.y + 1.1, position.z);
    group.rotation.y = yaw;

    const arcGeo = new THREE.CylinderGeometry(1.15, 1.15, 1.45, 18, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    group.add(arcMesh);

    const rimGeo = new THREE.TorusGeometry(1.16, 0.045, 6, 20, Math.PI * 0.76);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.rotation.z = Math.PI * 0.12;
    group.add(rim);

    this.vfx.scene.add(group);
    this.vfx.effects.push({
      obj: group,
      elapsed: 0,
      duration,
      update: (t) => {
        const s = 0.85 + Math.min(1, t * 5) * 0.2;
        group.scale.setScalar(s);
        const fade = t < 0.7 ? 1 : Math.max(0, (1 - t) / 0.3);
        arcMat.opacity = 0.52 * fade;
        rimMat.opacity = 0.92 * fade;
      },
    });
  }

  /** Explosive Gold + Cyan spark burst & concentric ring on Perfect Parry! */
  spawnParryClashBurst(position: THREE.Vector3): void {
    const center = position.clone().add(new THREE.Vector3(0, 1.18, 0));
    this.vfx.spawnShockwave(position, 4.4, 0x38bdf8, 0.38);
    this.vfx.spawnShockwave(position, 3.0, 0xfbbf24, 0.3);
    this.vfx.spawnBurst(center, 0xfef08a, 18);
    this.vfx.spawnBurst(center, 0x38bdf8, 14);
  }

  /** Crimson guard-shatter burst when an Unblockable Red Attack breaks through a Parry attempt! */
  spawnGuardBreakShatter(position: THREE.Vector3): void {
    const center = position.clone().add(new THREE.Vector3(0, 1.15, 0));
    this.vfx.spawnShockwave(position, 3.8, 0xef4444, 0.42);
    this.vfx.spawnBurst(center, 0xef4444, 20);
    this.vfx.spawnBurst(center, 0xf97316, 10);
  }

  spawnSwordRain(center: THREE.Vector3, radius: number, color = 0x60a5fa): void {
    this.vfx.spawnShockwave(center, radius, color, 0.65);
    this.vfx.arcane.spawnThunderDomain(center, radius * 1.05, 1.15, color);
    // Strike 3 dramatic sky lightning bolts into the sword rain zone!
    for (let b = 0; b < 3; b++) {
      const ba = (b / 3) * Math.PI * 2 + Math.random() * 0.6;
      const br = radius * 0.45;
      this.vfx.arcane.spawnLightningBolt(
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
      const gy = this.vfx.groundY(sx, sz);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.2, 4), mat);
      blade.rotation.x = Math.PI;
      blade.position.set(sx, gy + 8.5 + Math.random() * 3, sz);
      this.vfx.scene.add(blade);

      this.vfx.effects.push({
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
}
