import * as THREE from 'three';
import type { VfxSystem } from '../vfxSystem';
import { INK, strokeRandom } from './stroke/palette';

const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

/** Lightning drawn as ink strokes. Only for heroes, enemies and places whose theme is thunder. */
export class LightningVfx {
  constructor(private readonly vfx: VfxSystem) {}

  /** Bolt from the sky: ink under the colour, two side branches and a scar on the ground. */
  strike(target: THREE.Vector3, color: number, scale = 1, delay = 0): void {
    const { strokes, particles } = this.vfx;
    const foot = new THREE.Vector3(target.x, this.vfx.groundY(target.x, target.z), target.z);
    const lean = strokeRandom() * TAU;
    const top = foot.clone().add(new THREE.Vector3(Math.sin(lean) * 1.6 * scale, 10, Math.cos(lean) * 1.6 * scale));
    const jag = 0.55 * Math.min(1.2, scale);
    const base = { from: top, to: foot, delay, sweep: 0.05, seed: strokeRandom() };
    if (scale >= 0.8) strokes.link({ ...base, color: INK, glow: 0, width: 0.42 * scale, taper: 0.5, jag, hold: 0.08, fade: 0.26, order: 4 });
    strokes.link({ ...base, color, width: 0.27 * scale, taper: 0.5, jag, hold: 0.12, fade: 0.16 });
    if (scale >= 0.8) {
      for (const k of [0.38, 0.66]) {
        const from = top.clone().lerp(foot, k);
        const a = strokeRandom() * TAU;
        const to = from.clone().add(new THREE.Vector3(Math.sin(a) * 1.7, -1.5, Math.cos(a) * 1.7));
        strokes.link({ from, to, color, width: 0.11 * scale, taper: 0.1, jag: 0.3, delay: delay + 0.03, sweep: 0.04, hold: 0.07, fade: 0.14 });
      }
    }
    const land = delay + 0.04;
    const at = foot.clone().setY(foot.y + 0.3);
    particles.emit({ cell: 'star', count: 1, at, color, life: [0.13, 0.13], size: [1.15 * scale, 1.15 * scale], growth: 1.3, hold: 0.35, delay: land });
    particles.emit({ cell: 'crack', count: 1, at: foot.clone().setY(foot.y + 0.06), plane: UP, color, life: [0.8, 0.8], size: [1.3 * scale, 1.3 * scale], growth: 1.06, hold: 0.3, delay: land });
    particles.emit({ cell: 'needle', count: Math.round(9 * scale), at, color, dir: UP, spread: 1, speed: [5, 11], life: [0.2, 0.38], size: [0.12, 0.2], gravity: 12, drag: 1.5, stretch: 0.2, floor: foot.y, delay: land });
    if (scale >= 0.8) strokes.ring({ center: foot, radius: 2.9 * scale, color, duration: 0.42, delay: land });
  }

  /** Lightning that jumps from one point to the next. */
  chain(points: readonly THREE.Vector3[], color: number): void {
    for (let i = 0; i + 1 < points.length; i++) {
      this.vfx.strokes.link({ from: points[i], to: points[i + 1], color, width: 0.15, taper: 0.8, jag: 0.42, sweep: 0.05, hold: 0.15, fade: 0.16, delay: i * 0.03 });
      this.vfx.particles.emit({ cell: 'star', count: 1, at: points[i + 1], color, life: [0.12, 0.12], size: [0.6, 0.6], growth: 1.3, hold: 0.35, delay: i * 0.03 + 0.04 });
    }
  }

  /** Storm over an area: a seal on the ground and thin bolts that come down all over it. */
  domain(center: THREE.Vector3, radius: number, seconds: number, color: number): void {
    const { strokes, particles } = this.vfx;
    const at = new THREE.Vector3(center.x, this.vfx.groundY(center.x, center.z) + 0.08, center.z);
    particles.emit({ cell: 'seal', count: 1, at, plane: UP, color, life: [seconds, seconds], size: [radius * 0.6, radius * 0.6], spin: 0.6, growth: 1.06, glow: 0.8, hold: 0.6 });
    strokes.ring({ center, radius, color, duration: 0.6 });
    const n = Math.min(9, Math.round(seconds * 4));
    for (let i = 0; i < n; i++) {
      const r = radius * (0.35 + 0.6 * strokeRandom());
      const a = i * 2.4;
      this.strike(new THREE.Vector3(center.x + Math.sin(a) * r, 0, center.z + Math.cos(a) * r), color, 0.6, (i / n) * seconds * 0.75);
    }
  }

  /** Short arcs crawling over a body. */
  aura(origin: THREE.Vector3, color: number, scale = 1): void {
    const at = origin.clone().setY(origin.y + 1.1 * scale);
    this.vfx.particles.emit({ cell: 'bolt', count: 8, at, color, spread: 2, speed: [0.4, 1.4], life: [0.1, 0.24], size: [0.45 * scale, 0.85 * scale], hold: 0.6, jitter: 0.6 * scale });
    this.vfx.particles.emit({ cell: 'bolt', count: 4, at, color, spread: 2, speed: [0.4, 1.4], life: [0.1, 0.2], size: [0.4 * scale, 0.7 * scale], hold: 0.6, jitter: 0.7 * scale, delay: 0.12 });
    this.vfx.particles.emit({ cell: 'needle', count: 8, at, color, dir: UP, spread: 1.5, speed: [5, 10], life: [0.18, 0.32], size: [0.1, 0.17], drag: 4, stretch: 0.2 });
  }

  /** Released charge: a lance of lightning along the lane and bolts coming down on it. */
  beam(origin: THREE.Vector3, yaw: number, length: number, width: number, color: number, tier: number): void {
    const { strokes, particles } = this.vfx;
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const from = origin.clone().addScaledVector(dir, 0.7).setY(origin.y + 1.15);
    const to = origin.clone().addScaledVector(dir, length).setY(this.vfx.groundY(origin.x + dir.x * length, origin.z + dir.z * length) + 1);
    const thick = width * 0.2;
    strokes.link({ from, to, color: INK, glow: 0, width: thick * 1.5, taper: 0.9, jag: 0.12, sweep: 0.09, hold: 0.1, fade: 0.3, order: 4 });
    strokes.link({ from, to, color, width: thick, taper: 0.9, sweep: 0.09, hold: 0.08, fade: 0.22 });
    for (let i = 0; i < tier; i++) strokes.link({ from, to, color, width: 0.12, taper: 0.9, jag: 0.5 + width * 0.14, sweep: 0.09, hold: 0.16, fade: 0.2, delay: i * 0.03 });
    strokes.strip({ origin, yaw, length, width: width * 0.9, color: INK, glow: 0, sweep: 0.14, hold: 0.35, fade: 0.6 });
    strokes.strip({ origin, yaw, length, width: width * 0.6, color, sweep: 0.14, hold: 0.2, fade: 0.45 });
    strokes.arc({ origin, yaw, color, radius: 2.6 + tier * 0.7, from: 1.9, to: -1.9, roll: -0.2, pitch: 0.25, height: 1, inner: 0.4, sweep: 0.12, fade: 0.22 });
    particles.emit({ cell: 'star', count: 1, at: from, color, life: [0.14, 0.14], size: [1 + tier * 0.25, 1 + tier * 0.25], growth: 1.3, hold: 0.35 });
    const bolts = tier === 3 ? 4 : tier;
    for (let i = 0; i < bolts; i++) this.strike(origin.clone().addScaledVector(dir, (length * (i + 0.85)) / (bolts + 0.5)), color, 0.75 + tier * 0.1, 0.05 + i * 0.05);
  }
}
