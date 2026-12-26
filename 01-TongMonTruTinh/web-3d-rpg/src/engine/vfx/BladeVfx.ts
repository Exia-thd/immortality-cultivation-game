import * as THREE from 'three';
import { ElementType } from '../../core/types';
import { ATTACK_SWINGS, swingTiming, type SwingId } from '../../data/attackSwings';
import { INK, strokeRandom } from './stroke/palette';
import type { VfxSystem } from '../vfxSystem';

const UP = new THREE.Vector3(0, 1, 0);

/** Slashes, cleaves, blade waves, parry and guard effects. */
export class BladeVfx {
  constructor(private readonly vfx: VfxSystem) {}

  /** Flying crescent of blade energy, used by the hero and by bosses. */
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
    const { strokes } = this.vfx;
    const group = new THREE.Group();
    // Two crescents crossed at an angle, so the wave has a shape from behind as well as from above.
    const arcs = [
      strokes.heldArc({ color: opts.color, radius: 1.45 * s, from: -1.25, to: 1.25, inner: 0.3, roll: 0.22, pitch: 0.45 }),
      strokes.heldArc({ color: opts.color, radius: 1.3 * s, from: -1.0, to: 1.0, inner: 0.5, roll: 0.9, pitch: 0.3, glow: 0.7 }),
    ];
    for (const arc of arcs) {
      arc.position.z = -0.75 * s;
      group.add(arc);
    }
    group.userData.release = () => arcs.forEach((arc) => strokes.release(arc));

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

  /** One cut. With a `swing` it follows the blade of that animation, otherwise it is a level sweep. */
  spawnSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 2.5, swing?: SwingId): void {
    const s = swing ? ATTACK_SWINGS[swing] : null;
    const { delay, sweep } = s ? swingTiming(s) : { delay: 0, sweep: 0.12 };
    const flip = strokeRandom() < 0.5 ? -1 : 1;
    this.vfx.strokes.arc({
      origin,
      yaw,
      color,
      radius: radius * 1.05,
      from: s?.from ?? -1.45 * flip,
      to: s?.to ?? 1.45 * flip,
      roll: s?.roll ?? (strokeRandom() - 0.5) * 0.5,
      height: 0.95,
      pitch: 0.3,
      inner: 0.32,
      delay,
      sweep,
      fade: 0.17,
    });
  }

  /** RMB: an overhead cut that splits the ground along the lane, with blades of energy bursting out of the crack. */
  spawnVerticalLongCleave(origin: THREE.Vector3, yaw: number, color: number, length = 13.0, halfWidth = 2.1, duration = 0.82): void {
    const s = ATTACK_SWINGS.cleave;
    const { delay, sweep } = swingTiming(s);
    const { strokes, particles } = this.vfx;
    const radius = Math.min(3.6, length * 0.3);
    const cut = { origin, yaw, from: s.from, to: s.to, roll: s.roll, pitch: 0.15, height: 1.2, delay, sweep };
    strokes.arc({ ...cut, color: INK, glow: 0, radius: radius * 1.12, inner: 0.5, fade: 0.34, dry: 0.55, order: 4 });
    strokes.arc({ ...cut, color, radius, inner: 0.4, fade: 0.24 });

    const land = delay + sweep * 0.7;
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const start = origin.clone().addScaledVector(dir, 0.8);
    const lane = length - 0.8;
    const run = 0.24;
    strokes.strip({ origin: start, yaw, length: lane, width: halfWidth * 1.5, color: INK, glow: 0, delay: land, sweep: run, hold: duration * 0.3, fade: 0.6 });
    strokes.strip({ origin: start, yaw, length: lane, width: halfWidth * 1.1, color, delay: land, sweep: run, hold: duration * 0.12, fade: 0.4 });

    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const at = start.clone().addScaledVector(dir, (lane * (i - 0.4)) / steps);
      const floor = this.vfx.groundY(at.x, at.z);
      at.y = floor + 0.15;
      const when = land + (run * i) / steps;
      for (const side of [-1, 1]) {
        const foot = at.clone().add(new THREE.Vector3(dir.z, 0, -dir.x).multiplyScalar(side * halfWidth * (0.2 + strokeRandom() * 0.3)));
        const size = 1.2 + strokeRandom() * 0.7;
        foot.y = floor + size * 0.75;
        particles.emit({ cell: 'needle', count: 1, at: foot, color, life: [0.24, 0.34], size: [size, size], angle: Math.PI / 2 - side * 0.16, growth: 1.2, hold: 0.35, delay: when });
      }
      particles.emit({ cell: 'rock', count: 3, at, color: 0x7d7468, dir: UP, spread: 0.7, speed: [3, 6.5], life: [0.55, 0.8], size: [0.08, 0.2], gravity: 17, spin: 7, glow: 0, hold: 0.8, jitter: 0.35, floor, delay: when });
      particles.emit({ cell: 'puff', count: 2, at, color: 0xb9b0a0, dir: UP, spread: 0.9, speed: [0.8, 2], life: [0.5, 0.8], size: [0.3, 0.55], drag: 2.5, growth: 1.7, glow: 0, hold: 0.1, jitter: 0.4, delay: when });
      particles.emit({ cell: 'needle', count: 2, at, color, dir: UP, spread: 0.45, speed: [5, 10], life: [0.22, 0.4], size: [0.12, 0.2], gravity: 9, drag: 2, stretch: 0.2, jitter: 0.3, delay: when });
    }
  }

  /** Wide heavy cut: brush ink under the colour, a second line inside it and dust on the ground. */
  spawnHeavyWideSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 6.2, arcSpan = Math.PI * 1.32, duration = 0.58, swing?: SwingId): void {
    const s = swing ? ATTACK_SWINGS[swing] : null;
    const { delay, sweep } = s ? swingTiming(s) : { delay: 0, sweep: 0.18 };
    const from = s?.from ?? arcSpan * 0.5;
    const to = s?.to ?? -arcSpan * 0.5;
    const roll = s?.roll ?? -0.1;
    const fade = Math.max(0.2, duration - 0.24);
    const { strokes, particles } = this.vfx;
    strokes.arc({ origin, yaw, color: INK, glow: 0, radius: radius * 1.04, from: from * 1.04, to: to * 1.08, roll, pitch: 0.2, height: 0.9, inner: 0.42, delay, sweep, fade: fade + 0.12, dry: 0.6, order: 4 });
    strokes.arc({ origin, yaw, color, radius, from, to, roll, pitch: 0.2, height: 0.93, inner: 0.44, delay, sweep, fade });
    strokes.arc({ origin, yaw, color: 0xfff0c2, radius: radius * 0.66, from: from * 0.9, to: to * 0.9, roll: roll * 1.6, pitch: 0.26, height: 1.0, inner: 0.74, delay: delay + 0.03, sweep, fade: fade * 0.7 });

    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = yaw + from + ((to - from) * (i + 0.5)) / n;
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const at = origin.clone().addScaledVector(out, radius * 0.72);
      const floor = this.vfx.groundY(at.x, at.z);
      at.y = floor + 0.2;
      particles.emit({ cell: 'puff', count: 1, at, color: 0xb9b0a0, dir: out.setY(0.3), spread: 0.3, speed: [1.5, 3], life: [0.4, 0.6], size: [0.25, 0.42], drag: 3, growth: 1.7, glow: 0, hold: 0.1, delay: delay + (sweep * i) / n });
    }
  }

  /** Pieces of the hero's element thrown off the end of the combo. */
  spawnFinisherDebris(origin: THREE.Vector3, dir: THREE.Vector3, range: number, element: ElementType): void {
    for (const side of [-0.7, 0, 0.7]) {
      const out = dir.clone().applyAxisAngle(UP, side);
      const at = origin.clone().addScaledVector(out, range * 0.6);
      at.y = this.vfx.groundY(at.x, at.z) + 0.8;
      this.vfx.hits.debris(element, at, out, 0.8, 1.2);
    }
  }

  /** Short overhead cut with a crack in front of it. */
  spawnVerticalSlashArc(origin: THREE.Vector3, yaw: number, color: number, radius = 3.2): void {
    const { strokes } = this.vfx;
    strokes.arc({ origin, yaw, color, radius, from: -1.6, to: 1.2, roll: -1.45, height: 1.2, inner: 0.42, sweep: 0.12, fade: 0.2 });
    strokes.strip({ origin, yaw, length: radius * 1.15, width: 1.0, color, delay: 0.08, sweep: 0.08, hold: 0.08, fade: 0.25 });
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

  spawnParryBarrier(position: THREE.Vector3, yaw: number, duration = 0.45): void {
    this.vfx.hits.guard(position, yaw, duration);
  }

  spawnParryClashBurst(position: THREE.Vector3, yaw = 0): void {
    this.vfx.hits.parry(position, yaw);
  }

  spawnGuardBreakShatter(position: THREE.Vector3, yaw = 0): void {
    this.vfx.hits.guardBreak(position, yaw);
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
