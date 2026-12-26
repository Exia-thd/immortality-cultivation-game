import * as THREE from 'three';
import type { UltimateKind } from '../../core/types';
import { ELEMENT_KITS } from '../../data/vfx/skillVfx';
import { ULTIMATE_LOOKS, type UltimateLook, type UltimateStep } from '../../data/vfx/ultimateVfx';
import type { VfxSystem } from '../vfxSystem';
import { INK, strokeRandom } from './stroke/palette';

const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;

/** Ultimates. The look of each kind is a list of steps in the data table; this class draws the steps. */
export class UltimateVfx {
  constructor(private readonly vfx: VfxSystem) {}

  /** `yaw` is the direction from the hero to the area. */
  cast(kind: UltimateKind, center: THREE.Vector3, radius: number, accent: number, yaw = 0): void {
    const look = ULTIMATE_LOOKS[kind];
    const foot = new THREE.Vector3(center.x, this.vfx.groundY(center.x, center.z), center.z);
    if (this.vfx.dimming > 0) this.vfx.spirits.dim(look.dim * this.vfx.dimming, 1.7);
    for (const step of look.steps) this.draw(step, look, foot, radius, accent, yaw);
  }

  private at(center: THREE.Vector3, r: number, angle: number, h = 0): THREE.Vector3 {
    const x = center.x + Math.sin(angle) * r;
    const z = center.z + Math.cos(angle) * r;
    return new THREE.Vector3(x, this.vfx.groundY(x, z) + h, z);
  }

  private draw(s: UltimateStep, look: UltimateLook, center: THREE.Vector3, radius: number, accent: number, yaw: number): void {
    const { strokes, particles, spirits, skills, lightning } = this.vfx;
    const kit = ELEMENT_KITS[look.element];
    const color = s.color === 'accent' ? accent : (s.color ?? kit.color);
    const delay = s.t ?? 0;
    const r = 'r' in s && typeof s.r === 'number' ? s.r * radius : radius;
    switch (s.use) {
      case 'sign':
        spirits.sign({ cell: s.cell, center, radius: r, color, seconds: s.seconds ?? 2, angle: yaw + Math.PI, spin: s.spin, glow: s.glow, delay });
        break;
      case 'ring':
        for (let i = 0; i < (s.count ?? 1); i++) strokes.ring({ center, radius: r, color: i % 2 ? accent : color, duration: 0.6, delay: delay + i * (s.gap ?? 0), glow: Math.max(0.4, kit.rise.glow) });
        break;
      case 'figure': {
        const n = s.count ?? 1;
        for (let i = 0; i < n; i++) {
          const angle = yaw + ((i + 0.5) / n) * TAU;
          const out = n > 1 ? r : 0;
          // Rising groups wind around the middle a little.
          const from = this.at(center, out, angle, s.h[0]);
          const to = this.at(center, out, angle + (n > 1 && !s.drop && Math.abs(s.h[1] - s.h[0]) > 1.6 && s.travel && s.travel > 0.8 ? 0.8 : 0), s.h[1]);
          spirits.figure({ ...s, from, to, color, delay: delay + i * (s.gap ?? 0), angle: s.angle, reveal: s.drop ? 0 : 0.16, order: n > 1 ? 4.6 : 4.5 });
        }
        break;
      }
      case 'dragon':
        for (let i = 0; i < s.count; i++) {
          spirits.serpent({ center, radius: [s.r[0] * radius, s.r[1] * radius], height: s.h, turns: s.turns, phase: yaw + (i / s.count) * TAU + 2.2, width: s.width, length: 0.62, color, seconds: s.seconds, travel: s.travel, dragon: true, wave: s.width * 0.45, delay });
        }
        break;
      case 'tails':
        for (let i = 0; i < s.count; i++) {
          const side = (i / s.count) * TAU;
          spirits.serpent({ center, radius: [0.3, r], height: [0, s.h * (0.82 + 0.18 * Math.cos(side * 2))], turns: (i % 2 ? 1 : -1) * (s.turns ?? 0.2), phase: yaw + side, width: s.width, length: 1, color, seconds: s.seconds, travel: 0.42, wave: s.wave, tip: (s.turns ?? 0) > 0.2 ? 0.08 : 0.3, glow: 0.8, delay: delay + (i % 3) * 0.03 });
        }
        break;
      case 'rain':
        skills.rain(center, r, s.count, s.element ?? look.element, typeof s.color === 'number' ? s.color : undefined, delay);
        break;
      case 'rise':
        skills.eruption(center, r, s.count, ELEMENT_KITS[s.element ?? look.element], delay, s.scale);
        break;
      case 'burst':
        particles.emit({ cell: s.cell, count: s.count, at: center.clone().setY(center.y + (s.h ?? 0.8)), color, size: s.size, speed: s.speed, life: s.life, dir: s.flat ? undefined : UP, spread: s.flat ? 2 : 1.25, flat: s.flat, gravity: s.gravity ?? 0, drag: 1.4, stretch: s.stretch, spin: s.stretch ? 0 : 5, sway: s.gravity !== undefined && s.gravity < 2 ? 0.35 : 0, glow: s.glow ?? 0.8, hold: 0.6, jitter: 0.5, growth: s.cell === 'puff' ? 1.6 : 1, floor: center.y, delay });
        break;
      case 'float':
        for (let i = 0; i < s.count; i++) {
          const from = this.at(center, r * Math.sqrt((i + 0.4) / s.count), i * 2.4, (s.h ?? 0.2) + strokeRandom() * 1.2);
          const v = Math.abs(s.rise);
          particles.emit({ cell: s.cell, count: 1, at: from, color, size: s.size, dir: s.rise < 0 ? UP.clone().negate() : UP, spread: 0.35, speed: [v * 0.7, v * 1.3], life: [s.seconds * 0.6, s.seconds], sway: 0.35, spin: s.cell === 'puff' || s.cell === 'ember' ? 0 : 1.6, glow: s.glow ?? 0.8, hold: 0.6, growth: s.cell === 'puff' ? 1.5 : 1, floor: from.y - (s.h ?? 0.2) - 1, delay: delay + 0.12 + strokeRandom() * 0.25 });
        }
        break;
      case 'slashes':
        for (let i = 0; i < s.count; i++) {
          const turn = yaw + i * 2.2;
          const roll = (i % 2 ? 1 : -1) * (0.25 + 0.4 * strokeRandom());
          const t = delay + 0.06 + i * s.gap;
          strokes.arc({ origin: center, yaw: turn, color: INK, glow: 0, radius: r * 1.06, from: 2, to: -2, roll, height: 1.1, inner: (s.inner ?? 0.6) + 0.05, sweep: 0.11, fade: 0.32, delay: t, order: 4 });
          strokes.arc({ origin: center, yaw: turn, color: i % 2 ? accent : color, radius: r, from: 2, to: -2, roll, height: 1.15, inner: s.inner ?? 0.6, sweep: 0.11, fade: 0.26, delay: t });
        }
        break;
      case 'cuts':
        for (let i = 0; i < s.count; i++) {
          // One cut goes straight across the view, a group crosses from all sides.
          const a = yaw + Math.PI / 2 + (s.count > 1 ? i * 2.4 + 0.5 : 0);
          const off = s.count > 1 ? (strokeRandom() - 0.5) * r * 0.7 : 0;
          const side = new THREE.Vector3(Math.cos(a) * off, 0, -Math.sin(a) * off);
          const lift = s.count > 1 ? 0.7 + strokeRandom() * 1.4 : 1.3;
          const from = this.at(center, r, a, lift).add(side);
          const to = this.at(center, r, a + Math.PI, lift + (strokeRandom() - 0.5) * 1.4).add(side);
          const line = { from, to, sweep: 0.07, delay: delay + i * s.gap, bow: 0.05 };
          strokes.link({ ...line, color: INK, glow: 0, width: s.width * 1.9, taper: 0.15, hold: 0.16, fade: 0.3, order: 4 });
          strokes.link({ ...line, color, width: s.width, taper: 0.15, hold: 0.12, fade: 0.26 });
        }
        break;
      case 'pillars':
        for (let i = 0; i < s.count; i++) {
          const foot = this.at(center, r, yaw + ((i + 0.5) / s.count) * TAU);
          const top = foot.clone().setY(foot.y + s.h * (0.85 + strokeRandom() * 0.3));
          // A single pillar falls, a group shoots up.
          const [from, to] = s.count === 1 ? [top, foot] : [foot, top];
          strokes.link({ from, to, color, width: s.width, taper: s.count === 1 ? 1.4 : 0.25, wave: s.wave, turns: 1.5, glow: s.glow ?? 0.6, sweep: 0.2, hold: 0.22, fade: 0.4, delay: delay + (i % 3) * 0.04, follow: s.count === 1 });
          if (s.count > 1) particles.emit({ cell: kit.dust.cell, count: 3, at: foot, color: kit.dust.color, dir: UP, spread: 0.8, speed: [2.5, 5], life: [0.35, 0.6], size: kit.dust.size, gravity: 8, glow: kit.dust.glow, floor: foot.y, delay });
        }
        break;
      case 'vortex':
        for (let i = 0; i < s.levels; i++) {
          const f = (i + 0.5) / s.levels;
          // A funnel: narrow at the ground, wide on top.
          const wide = r * (0.4 + 0.6 * f);
          for (let lap = 0; lap < Math.min(s.laps, Math.floor(17 / s.levels)); lap++) {
            strokes.arc({ origin: center, yaw: yaw + i * 1.9 + lap * 2.6, color: (i + lap) % 2 ? (s.other ?? accent) : color, radius: wide, from: 2.9, to: -2.9, roll: 0.1 * (i % 2 ? 1 : -1), height: 0.3 + f * s.h, inner: 0.76, sweep: 0.34, fade: 0.36, dry: 0.35, glow: 0.5, delay: delay + 0.04 + i * 0.04 + lap * 0.42 });
          }
        }
        break;
      case 'strikes':
        for (let i = 0; i < s.count; i++) lightning.strike(this.at(center, s.count > 1 ? r * (0.45 + 0.55 * strokeRandom()) : 0, yaw + i * 2.4), color, s.scale, delay + i * s.gap);
        break;
      case 'cracks':
        for (let i = 0; i < s.count; i++) {
          const turn = yaw + (i / s.count) * TAU + (strokeRandom() - 0.5) * 0.3;
          const length = r * (0.75 + strokeRandom() * 0.25);
          strokes.strip({ origin: center, yaw: turn, length, width: 1.1, color: INK, glow: 0, sweep: 0.14, hold: 0.6, fade: 0.7, delay });
          if (i % 2 === 0) strokes.strip({ origin: center, yaw: turn, length: length * 0.92, width: 0.6, color, glow: 0.8, sweep: 0.14, hold: 0.5, fade: 0.6, delay });
        }
        break;
      case 'waves':
        for (let row = 0; row < s.rows; row++) {
          for (let i = 0; i < s.count; i++) {
            const a = yaw + ((i + row * 0.5) / s.count) * TAU;
            const speed = radius * 1.9;
            const size = s.size * (0.85 + strokeRandom() * 0.3) * (1 - row * 0.12);
            const from = this.at(center, radius * 0.18, a, size * 0.75);
            particles.emit({ cell: 'wave', count: 1, at: from, color: row % 2 ? 0x8fd8ff : color, dir: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), spread: 0, speed: [speed, speed], drag: 2.1, life: [0.62, 0.78], size: [size, size], angle: (strokeRandom() - 0.5) * 0.3, growth: 1.25, glow: 0.6, hold: 0.5, floor: from.y - size, delay: delay + row * 0.16 });
          }
        }
        break;
    }
  }
}
