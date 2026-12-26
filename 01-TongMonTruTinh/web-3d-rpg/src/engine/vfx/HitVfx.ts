import * as THREE from 'three';
import type { ElementType } from '../../core/types';
import type { ParticlePool } from './stroke/ParticlePool';
import { ELEMENT_COLORS, INK, strokeRandom } from './stroke/palette';
import type { StrokePool } from './stroke/StrokePool';

export type HitStrength = 'normal' | 'heavy' | 'crit';

export interface HitOptions {
  /** Middle of the body that was hit. */
  at: THREE.Vector3;
  /** Direction of the blow. */
  dir: THREE.Vector3;
  element: ElementType;
  strength?: HitStrength;
  /** Body size: 1 for a person, more for bosses. */
  scale?: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Impacts, blocks, dodges and breaks. */
export class HitVfx {
  /** Full impacts drawn since the last frame; a swing through a crowd gets lighter ones after that. */
  private spent = 0;
  private broken = 0;

  constructor(
    private readonly particles: ParticlePool,
    private readonly strokes: StrokePool,
    private readonly groundY: (x: number, z: number) => number
  ) {}

  nextFrame(): void {
    this.spent = 0;
    this.broken = 0;
  }

  hit(o: HitOptions): void {
    const strength = o.strength ?? 'normal';
    const scale = o.scale ?? 1;
    const color = ELEMENT_COLORS[o.element];
    const p = this.particles;
    const power = strength === 'crit' ? 1.5 : strength === 'heavy' ? 1.2 : 1;
    const crowded = this.spent >= 4;
    this.spent += strength === 'crit' ? 2 : 1;

    if (strength !== 'normal' && !crowded) {
      p.emit({ cell: 'splat', count: 1, at: o.at, color: INK, glow: 0, life: [0.26, 0.3], size: [0.95 * power * scale, 1.05 * power * scale], growth: 1.25, hold: 0.25 });
    }
    // Burst: a sharp star that is gone after a few frames.
    p.emit({ cell: 'star', count: 1, at: o.at, color, life: [0.12, 0.14], size: [0.85 * power * scale, 1.0 * power * scale], growth: 1.35, hold: 0.35 });
    // The cut itself, a line through the body.
    const cut = (strokeRandom() - 0.5) * 1.5;
    p.emit({ cell: 'needle', count: 1, at: o.at, color, life: [0.17, 0.2], size: [1.5 * power * scale, 1.7 * power * scale], angle: cut, growth: 1.3, hold: 0.3 });
    if (strength === 'crit') {
      p.emit({ cell: 'needle', count: 1, at: o.at, color: 0xffc94a, life: [0.2, 0.24], size: [2.0 * scale, 2.2 * scale], angle: cut + 1.35, growth: 1.3, hold: 0.3, delay: 0.03 });
      p.emit({ cell: 'brushRing', count: 1, at: o.at, color: 0xffc94a, life: [0.24, 0.26], size: [0.75 * scale, 0.75 * scale], growth: 2.1, hold: 0.2 });
    }
    this.debris(o.element, o.at, o.dir, (crowded ? 0.4 : 1) * power, scale);
  }

  /** Pieces that tell the element apart by shape and motion, not only by colour. */
  debris(element: ElementType, at: THREE.Vector3, dir: THREE.Vector3, power = 1, scale = 1): void {
    const p = this.particles;
    const color = ELEMENT_COLORS[element];
    const floor = this.groundY(at.x, at.z);
    const n = (k: number): number => Math.max(1, Math.round(k * power));
    const away = dir.clone().setY(0.45);
    const base = { at, floor, jitter: 0.15 * scale };
    switch (element) {
      case 'Kim':
        p.emit({ ...base, cell: 'needle', count: n(9), color, dir: away, spread: 0.6, speed: [7, 14], life: [0.2, 0.34], size: [0.19, 0.32], drag: 4, stretch: 0.22 });
        p.emit({ ...base, cell: 'shard', count: n(5), color, dir: away, spread: 0.9, speed: [3, 7], life: [0.35, 0.55], size: [0.12, 0.22], gravity: 13, spin: 14, glow: 0.6, hold: 0.7 });
        break;
      case 'Moc':
        p.emit({ ...base, cell: 'leaf', count: n(9), color, dir: away, spread: 1.1, speed: [2.5, 5.5], life: [0.6, 1.0], size: [0.19, 0.3], gravity: 1.6, drag: 2.6, spin: 6, sway: 0.3, glow: 0.25, hold: 0.7 });
        p.emit({ ...base, cell: 'petal', count: n(4), color: 0xff9ec4, dir: away, spread: 1.2, speed: [2, 4], life: [0.7, 1.1], size: [0.13, 0.2], gravity: 1.2, drag: 2.4, spin: 5, sway: 0.4, glow: 0.3, hold: 0.7 });
        break;
      case 'Thuy':
        p.emit({ ...base, cell: 'droplet', count: n(12), color, dir: away, spread: 0.9, speed: [3.5, 7.5], life: [0.35, 0.6], size: [0.13, 0.25], gravity: 15, stretch: 0.1, glow: 0.7, hold: 0.65 });
        p.emit({ ...base, cell: 'crystal', count: n(4), color: 0x6cc8ff, dir: away, spread: 1, speed: [2, 5], life: [0.4, 0.6], size: [0.17, 0.29], gravity: 9, spin: 8, glow: 0.3, hold: 0.7 });
        break;
      case 'Hoa':
        p.emit({ ...base, cell: 'flame', count: n(7), color, dir: UP, spread: 0.5, speed: [1.2, 2.6], life: [0.28, 0.46], size: [0.32, 0.55], gravity: -4, angle: Math.PI / 2, stretch: 0.06, growth: 0.5, hold: 0.3 });
        p.emit({ ...base, cell: 'ember', count: n(10), color: 0xff8a2a, dir: away, spread: 1, speed: [3, 7], life: [0.45, 0.85], size: [0.05, 0.1], gravity: -2.2, drag: 3, sway: 0.15, hold: 0.6 });
        break;
      case 'Tho':
        p.emit({ ...base, cell: 'rock', count: n(9), color, dir: away, spread: 0.8, speed: [3, 6.5], life: [0.55, 0.8], size: [0.13, 0.28], gravity: 19, spin: 7, glow: 0, hold: 0.8 });
        p.emit({ ...base, cell: 'puff', count: n(4), color: 0xc9a77c, dir: away, spread: 0.9, speed: [1, 2.4], life: [0.45, 0.7], size: [0.32, 0.55], drag: 3, growth: 1.6, glow: 0, hold: 0.15 });
        break;
      case 'Loi':
        p.emit({ ...base, cell: 'bolt', count: n(5), color, spread: 2, speed: [0.5, 1.5], life: [0.08, 0.2], size: [0.58, 1.09], hold: 0.6, jitter: 0.3 * scale });
        p.emit({ ...base, cell: 'needle', count: n(7), color, dir: away, spread: 1.3, speed: [8, 15], life: [0.14, 0.24], size: [0.12, 0.2], drag: 5, stretch: 0.25 });
        break;
      case 'Ma':
        p.emit({ ...base, cell: 'flame', count: n(7), color, dir: away, spread: 0.8, speed: [1.5, 3.5], life: [0.4, 0.65], size: [0.29, 0.49], gravity: -2, drag: 2, stretch: 0.12, glow: 0.4, growth: 0.5, hold: 0.25 });
        p.emit({ ...base, cell: 'puff', count: n(4), color: 0x2a1030, dir: away, spread: 0.9, speed: [0.8, 2], life: [0.4, 0.65], size: [0.29, 0.49], growth: 1.5, glow: 0, hold: 0.15 });
        break;
    }
  }

  /** Plain sparks for pickups, bursts of energy and other small events. */
  burst(at: THREE.Vector3, color: number, count: number): void {
    const floor = this.groundY(at.x, at.z);
    this.particles.emit({ cell: 'needle', count: Math.ceil(count * 0.6), at, color, floor, dir: UP, spread: 1.4, speed: [3.5, 8], life: [0.3, 0.5], size: [0.09, 0.16], gravity: 11, drag: 1.2, stretch: 0.16 });
    this.particles.emit({ cell: 'ember', count: Math.ceil(count * 0.5), at, color, floor, dir: UP, spread: 1.3, speed: [1.5, 4], life: [0.45, 0.75], size: [0.04, 0.075], gravity: 3, drag: 1.5, hold: 0.55 });
  }

  /** Raised guard: a bagua disc in front of the hero that opens within the parry window. */
  guard(position: THREE.Vector3, yaw: number, duration: number): void {
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const at = position.clone().addScaledVector(dir, 0.85).setY(position.y + 1.15);
    const life: [number, number] = [duration, duration];
    this.particles.emit({ cell: 'seal', count: 1, at, color: 0x3fd9c4, life, size: [0.95, 0.95], plane: dir, angle: 0, spin: 1.6, growth: 1.08, hold: 0.62 });
    this.particles.emit({ cell: 'brushRing', count: 1, at, color: 0x3fd9c4, life, size: [1.22, 1.22], plane: dir, spin: 5, growth: 0.94, hold: 0.55 });
  }

  /** Perfect parry: the blades meet in a gold cross, the guard flashes and sparks fan out. */
  parry(position: THREE.Vector3, yaw: number): void {
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const at = position.clone().addScaledVector(dir, 0.95).setY(position.y + 1.25);
    const p = this.particles;
    p.emit({ cell: 'splat', count: 1, at, color: INK, glow: 0, life: [0.3, 0.3], size: [1.2, 1.2], growth: 1.3, hold: 0.2 });
    p.emit({ cell: 'star', count: 1, at, color: 0xffd257, life: [0.16, 0.16], size: [1.5, 1.5], angle: 0.4, growth: 1.25, hold: 0.4 });
    p.emit({ cell: 'needle', count: 1, at, color: 0xffd257, life: [0.24, 0.24], size: [2.3, 2.3], angle: 0.75, growth: 1.25, hold: 0.3 });
    p.emit({ cell: 'needle', count: 1, at, color: 0x3fd9c4, life: [0.24, 0.24], size: [2.3, 2.3], angle: -0.75, growth: 1.25, hold: 0.3 });
    p.emit({ cell: 'seal', count: 1, at, color: 0x3fd9c4, life: [0.42, 0.42], size: [1.0, 1.0], plane: dir, angle: 0, spin: 3, growth: 1.7, hold: 0.15 });
    p.emit({ cell: 'needle', count: 16, at, color: 0xffd257, dir, spread: 1.2, speed: [7, 15], life: [0.25, 0.45], size: [0.1, 0.17], gravity: 9, drag: 2.5, stretch: 0.22, floor: position.y });
    this.strokes.ring({ center: position, radius: 3.4, color: 0x3fd9c4, duration: 0.42 });
  }

  /** Perfect dodge: the wind closes over the spot the hero left; no impact shapes. */
  dodge(position: THREE.Vector3, yaw: number): void {
    const at = position.clone().setY(position.y + 1.0);
    const p = this.particles;
    p.emit({ cell: 'brushRing', count: 1, at, color: 0x7fe9ff, life: [0.4, 0.4], size: [0.9, 0.9], growth: 1.7, spin: 4, hold: 0.15 });
    p.emit({ cell: 'petal', count: 10, at, color: 0x9ff0ff, spread: 2, speed: [2, 4.5], life: [0.6, 0.9], size: [0.08, 0.13], gravity: 0.8, drag: 2.5, sway: 0.4, spin: 5, hold: 0.55, jitter: 0.4 });
    for (const [h, from, to] of [[0.5, -2.6, 0.4], [1.15, 0.6, 3.6], [1.75, -1.2, 1.8]]) {
      this.strokes.arc({ origin: position, yaw, height: h, radius: 1.35, from, to, inner: 0.82, color: 0x7fe9ff, sweep: 0.16, fade: 0.26, dry: 0.35, glow: 0.8 });
    }
  }

  /** The hero's guard is broken by a red attack: the disc cracks and falls apart. */
  guardBreak(position: THREE.Vector3, yaw: number): void {
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const at = position.clone().addScaledVector(dir, 0.7).setY(position.y + 1.2);
    this.shatter(at, dir.clone().negate(), 0xf0374a, 1);
    this.particles.emit({ cell: 'seal', count: 1, at, color: 0xf0374a, life: [0.3, 0.3], size: [1.1, 1.1], plane: dir, angle: 0.3, growth: 1.25, glow: 0.4, hold: 0.05 });
    this.strokes.ring({ center: position, radius: 3, color: 0xf0374a, duration: 0.45, glow: 0.5 });
  }

  /** An enemy's stance breaks and it is open to an execution. */
  postureBreak(position: THREE.Vector3, height: number): void {
    const at = position.clone().setY(position.y + height * 0.55);
    const scale = THREE.MathUtils.clamp(height / 1.8, 0.8, 2.2);
    // A whole group can break at once: the first two get the ink, the rest stay readable.
    this.broken++;
    this.shatter(at, UP, 0xffc531, scale, this.broken <= 2);
    this.particles.emit({ cell: 'crack', count: 1, at: position.clone().setY(this.groundY(position.x, position.z) + 0.06), color: 0xffc531, plane: UP, life: [1.1, 1.1], size: [1.7 * scale, 1.7 * scale], growth: 1.08, hold: 0.45 });
    this.strokes.ring({ center: position, radius: 3.6 * scale, color: 0xffc531, duration: 0.5 });
  }

  private shatter(at: THREE.Vector3, dir: THREE.Vector3, color: number, scale: number, ink = true): void {
    const p = this.particles;
    const floor = this.groundY(at.x, at.z);
    if (ink) p.emit({ cell: 'splat', count: 1, at, color: INK, glow: 0, life: [0.34, 0.34], size: [1.35 * scale, 1.35 * scale], growth: 1.25, hold: 0.25 });
    p.emit({ cell: 'crack', count: 1, at, color, life: [0.3, 0.3], size: [1.5 * scale, 1.5 * scale], growth: 1.15, hold: 0.45 });
    p.emit({ cell: 'star', count: 1, at, color, life: [0.14, 0.14], size: [1.5 * scale, 1.5 * scale], growth: 1.2, hold: 0.4 });
    p.emit({ cell: 'shard', count: 16, at, color, dir, spread: 1.4, speed: [3, 8.5], life: [0.6, 0.95], size: [0.12 * scale, 0.27 * scale], gravity: 14, spin: 10, glow: 0.55, hold: 0.7, jitter: 0.35 * scale, floor });
  }

  /** Execution: one long cut through the target, held for a moment, then the ink bursts. */
  execution(target: THREE.Vector3, from: THREE.Vector3, height: number): void {
    const at = target.clone().setY(target.y + height * 0.55);
    const dir = target.clone().sub(from).setY(0).normalize();
    const p = this.particles;
    p.emit({ cell: 'needle', count: 1, at, color: 0xffd257, life: [0.5, 0.5], size: [3.6, 3.6], angle: 0.5, growth: 1.12, hold: 0.55 });
    p.emit({ cell: 'splat', count: 1, at, color: INK, glow: 0, life: [0.55, 0.55], size: [1.9, 1.9], growth: 1.25, hold: 0.35, delay: 0.1 });
    p.emit({ cell: 'star', count: 1, at, color: 0xffd257, life: [0.18, 0.18], size: [2.0, 2.0], growth: 1.2, hold: 0.4, delay: 0.1 });
    p.emit({ cell: 'needle', count: 22, at, color: 0xffd257, dir: dir.setY(0.4), spread: 1, speed: [7, 16], life: [0.3, 0.55], size: [0.11, 0.2], gravity: 8, drag: 2.5, stretch: 0.22, delay: 0.1, floor: target.y });
    this.strokes.ring({ center: target, radius: 4.6, color: 0xffd257, duration: 0.6, delay: 0.1 });
  }
}
