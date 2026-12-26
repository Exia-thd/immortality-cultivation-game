import * as THREE from 'three';
import type { ElementType } from '../../core/types';
import { ELEMENT_KITS, REACTION_ELEMENTS, skillRecipe, type ElementKit, type Shape, type SkillKind, type Step } from '../../data/vfx/skillVfx';
import type { VfxSystem } from '../vfxSystem';
import { SIGNAL_COLORS } from './TelegraphVfx';
import { INK, strokeRandom } from './stroke/palette';
import type { EmitSpec } from './stroke/ParticlePool';

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const TAU = Math.PI * 2;

export interface SkillCast {
  kind: SkillKind;
  element: ElementType;
  /** The hero's own colour of this skill; used for accents only, the element leads. */
  accent: number;
  /** Feet of the hero when the skill starts. */
  origin: THREE.Vector3;
  yaw: number;
  /** Real size of the area that takes damage. */
  radius: number;
  /** Middle of the area for skills cast at a distance. */
  target?: THREE.Vector3;
  /** Feet of the enemies that are hit, nearest first. */
  victims?: readonly THREE.Vector3[];
  /** Where a dash ends. */
  end?: THREE.Vector3;
}

export interface MissileOptions {
  origin: THREE.Vector3;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  element: ElementType;
  scale?: number;
}

const ahead = (yaw: number): THREE.Vector3 => new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
const raise = (p: THREE.Vector3, h: number): THREE.Vector3 => p.clone().setY(p.y + h);

/**
 * Skills of the heroes. `cast` reads the recipe of the skill from the data table and draws its pieces
 * with the shapes of the element, so a new skill needs no drawing code.
 */
export class SkillVfx {
  /** Elemental reactions drawn since the last frame; a crowd gets lighter ones after the first two. */
  private reactions = 0;

  constructor(private readonly vfx: VfxSystem) {}

  nextFrame(): void {
    this.reactions = 0;
  }

  cast(c: SkillCast): void {
    for (const step of skillRecipe(c.kind, c.element)) this.draw(step, c, ELEMENT_KITS[c.element]);
  }

  private draw(s: Step, c: SkillCast, kit: ElementKit): void {
    const { strokes, particles, hits } = this.vfx;
    const target = c.target ?? c.origin;
    const spot = 'at' in s && s.at === 'target' ? target : c.origin;
    const dir = ahead(c.yaw);
    switch (s.use) {
      case 'gather':
        this.gather(raise(c.origin, 1.1), kit.mote, s.count, 1.7, 0.16);
        break;
      case 'ring':
        strokes.ring({ center: spot, radius: s.r * c.radius, color: kit.color, duration: 0.5, delay: s.delay, glow: kit.rise.glow });
        break;
      case 'seal': {
        const at = this.ground(c.origin, 0.07);
        const plane = this.groundNormal(c.origin);
        const life: [number, number] = [s.seconds, s.seconds];
        // The disc is the same for everyone; the flower, crack or star in it belongs to the element.
        particles.emit({ cell: 'seal', count: 1, at, plane, color: kit.color, life, size: [s.r, s.r], spin: 0.7, growth: 1.06, glow: 0.7, hold: 0.6 });
        particles.emit({ cell: kit.mark.cell, count: 1, at, plane, color: kit.mark.color, life, size: [s.r * 0.5, s.r * 0.5], growth: 1.5, glow: kit.mark.glow, hold: 0.45, delay: 0.06 });
        break;
      }
      case 'swirl':
        for (let i = 0; i < s.arcs; i++) {
          const turn = (i / s.arcs) * TAU;
          strokes.arc({
            origin: c.origin,
            yaw: c.yaw + turn,
            color: i % 2 ? c.accent : kit.color,
            radius: s.r * c.radius * (1 - i * 0.13),
            from: 2.1,
            to: -2.1,
            roll: (i % 2 ? -1 : 1) * 0.12,
            height: 0.55 + i * 0.4,
            inner: i % 2 ? 0.82 : 0.72,
            delay: i * 0.045,
            sweep: 0.17,
            fade: 0.24,
            dry: 0.3,
            glow: kit.link.glow,
          });
        }
        break;
      case 'eruption':
        this.eruption(c.origin, s.r * c.radius, s.count, kit, s.delay ?? 0);
        break;
      case 'rain':
        this.rain(target, s.r * c.radius, s.count, c.element);
        break;
      case 'strike':
        for (const v of this.struck(c)) this.strike(v, c.element);
        break;
      case 'chain': {
        const pts = [raise(c.end ?? c.origin, 1.3), ...(c.victims ?? []).slice(0, 4).map((v) => raise(v, 1.2))];
        this.chain(pts, c.element);
        break;
      }
      case 'trail':
        this.trail(c.origin, c.end ?? target, kit, c.accent);
        break;
      case 'slash': {
        const at = c.end ?? c.origin;
        strokes.arc({ origin: at, yaw: c.yaw, color: INK, glow: 0, radius: 3.7, from: 1.7, to: -1.7, roll: -0.15, pitch: 0.25, height: 0.92, inner: 0.5, sweep: 0.13, fade: 0.26, dry: 0.6, order: 4 });
        strokes.arc({ origin: at, yaw: c.yaw, color: kit.color, radius: 3.5, from: 1.65, to: -1.65, roll: -0.15, pitch: 0.25, height: 0.95, inner: 0.4, sweep: 0.13, fade: 0.2, glow: Math.max(0.3, kit.link.glow) });
        hits.debris(c.element, raise(at, 1).addScaledVector(dir, 1.8), dir, 0.8, 1.1);
        break;
      }
      case 'front':
        this.front(c.origin, c.yaw, s.count, kit);
        break;
      case 'motes': {
        const r = s.r * c.radius;
        for (let i = 0; i < s.count; i++) {
          const at = this.around(c.origin, r * (0.3 + 0.7 * strokeRandom()), (i / s.count) * TAU);
          this.emit(kit.mote, { at: raise(at, 0.15), dir: UP, spread: 0.15, speed: [1.4, 2.6], life: [s.seconds * 0.55, s.seconds], gravity: -0.4, drag: 0.8, sway: 0.3, spin: 3, hold: 0.55, delay: 0.1 + strokeRandom() * 0.35 }, 1.25);
        }
        break;
      }
      case 'cracks':
        for (let i = 0; i < s.count; i++) {
          const yaw = c.yaw + ((i - (s.count - 1) / 2) / s.count) * TAU + (strokeRandom() - 0.5) * 0.35;
          const length = s.r * c.radius * (0.8 + strokeRandom() * 0.2);
          strokes.strip({ origin: c.origin, yaw, length, width: 0.85, color: INK, glow: 0, sweep: 0.13, hold: 0.3, fade: 0.6 });
          strokes.strip({ origin: c.origin, yaw, length: length * 0.92, width: 0.5, color: kit.color, glow: Math.max(0.05, kit.rise.glow), sweep: 0.13, hold: 0.25, fade: 0.5 });
        }
        break;
      case 'mark':
        this.mark(spot, s.r * c.radius, s.seconds, kit);
        break;
      case 'orbit':
        for (let i = 0; i < s.count; i++) {
          // Half a step off, so that nothing stands between the camera and the hero.
          const at = this.around(c.origin, 1.4, c.yaw + ((i + 0.5) / s.count) * TAU);
          const size = kit.rise.size[0] * 0.9;
          this.emit(kit.rise, { at: raise(at, size + 0.1), dir: UP, spread: 0, speed: [0.5, 0.5], life: [s.seconds, s.seconds], angle: Math.PI / 2, growth: 1.08, hold: 0.55, delay: i * 0.03, size: [size, size] });
          this.emit(kit.dust, { count: 2, at, dir: UP, spread: 0.8, speed: [1.5, 3], life: [0.35, 0.6], gravity: 8, delay: i * 0.03 });
        }
        break;
      case 'pull':
        this.gather(raise(c.origin, 1), kit.mote, s.count, s.r * c.radius, 0.34, 1.5);
        this.emit(kit.dust, { count: 6, at: raise(c.origin, 0.4), spread: 1.4, speed: [2, 4], life: [0.4, 0.7], drag: 3, gravity: 2, hold: 0.3 });
        break;
      case 'siphon':
        for (const v of (c.victims ?? []).slice(0, 5)) {
          strokes.link({ from: raise(v, 1.1), to: raise(c.origin, 1.2), color: 0xd01f3c, width: 0.17, taper: 0.5, wave: 0.18, turns: 1.5, bow: 0.7, glow: 0.5, sweep: 0.2, hold: 0.04, fade: 0.28, delay: 0.08, follow: true });
        }
        break;
      case 'muzzle': {
        const at = raise(c.origin, 1.2).addScaledVector(dir, 0.8);
        particles.emit({ cell: 'star', count: 1, at, color: kit.color, life: [0.13, 0.13], size: [0.8, 0.8], growth: 1.35, hold: 0.35 });
        particles.emit({ cell: 'brushRing', count: 1, at, color: c.accent, plane: dir, life: [0.26, 0.26], size: [0.55, 0.55], growth: 2, spin: 6, hold: 0.2, glow: 0.7 });
        this.emit(kit.dust, { count: 6, at, dir, spread: 0.7, speed: [3, 7], life: [0.25, 0.45], gravity: 5, drag: 2, hold: 0.55 });
        break;
      }
    }
  }

  private struck(c: SkillCast): readonly THREE.Vector3[] {
    if (c.victims?.length) return c.victims.slice(0, 4);
    if (c.target) return [c.target];
    // Nobody in reach: three strikes around the hero show the area.
    return [0, 1, 2].map((i) => this.around(c.origin, c.radius * 0.6, c.yaw + (i / 3) * TAU));
  }

  private emit(shape: Shape, spec: Omit<EmitSpec, 'cell' | 'color' | 'count' | 'size' | 'glow'> & { count?: number; size?: readonly [number, number] }, scale = 1): void {
    const size = spec.size ?? ([shape.size[0] * scale, shape.size[1] * scale] as const);
    this.vfx.particles.emit({ ...spec, cell: shape.cell, color: shape.color, glow: shape.glow, count: spec.count ?? 1, size });
  }

  private around(center: THREE.Vector3, r: number, angle: number): THREE.Vector3 {
    const x = center.x + Math.sin(angle) * r;
    const z = center.z + Math.cos(angle) * r;
    return new THREE.Vector3(x, this.vfx.groundY(x, z), z);
  }

  private ground(p: THREE.Vector3, lift: number): THREE.Vector3 {
    return new THREE.Vector3(p.x, this.vfx.groundY(p.x, p.z) + lift, p.z);
  }

  private groundNormal(p: THREE.Vector3): THREE.Vector3 {
    const h = (x: number, z: number): number => this.vfx.groundY(p.x + x, p.z + z);
    const n = new THREE.Vector3(h(-0.8, 0) - h(0.8, 0), 1.6, h(0, -0.8) - h(0, 0.8)).normalize();
    // A ledge or a stair would tip the mark over.
    return n.y > 0.75 ? n : UP;
  }

  /** Pieces that fly to one point and arrive together. */
  gather(to: THREE.Vector3, shape: Shape, count: number, radius: number, seconds: number, scale = 1): void {
    for (let i = 0; i < count; i++) {
      const a = strokeRandom() * TAU;
      const r = radius * (0.7 + strokeRandom() * 0.45);
      const at = new THREE.Vector3(to.x + Math.sin(a) * r, to.y + (strokeRandom() - 0.45) * 1.8, to.z + Math.cos(a) * r);
      const dir = to.clone().sub(at);
      const speed = dir.length() / seconds;
      this.emit(shape, { at, dir, spread: 0, speed: [speed, speed], life: [seconds, seconds], stretch: 0.05, growth: 0.5, hold: 0.8 }, scale);
    }
  }

  /** Shapes of the element break out of the ground, the inner ones first. */
  eruption(center: THREE.Vector3, radius: number, count: number, kit: ElementKit, delay: number, scale = 1): void {
    const inner = Math.round(count * 0.35);
    for (let i = 0; i < count; i++) {
      const near = i < inner;
      const a = near ? (i / inner) * TAU + 0.4 : ((i - inner) / (count - inner)) * TAU;
      const r = radius * (near ? 0.48 : 0.88 + strokeRandom() * 0.16);
      const at = this.around(center, r, a + (strokeRandom() - 0.5) * 0.25);
      const when = delay + (near ? 0.02 : 0.09) + strokeRandom() * 0.04;
      this.riseAt(at, kit, when, (near ? 0.85 : 1.05) * scale);
    }
  }

  private riseAt(at: THREE.Vector3, kit: ElementKit, delay: number, scale: number): void {
    const [lo, hi] = kit.rise.size;
    const size = (lo + (hi - lo) * strokeRandom()) * scale;
    const burns = kit.rise.cell === 'flame';
    this.emit(kit.rise, {
      at: raise(at, size * 0.8),
      dir: UP,
      spread: 0,
      speed: burns ? [1.2, 2] : [1.1, 1.1],
      drag: burns ? 1 : 6,
      life: burns ? [0.4, 0.6] : kit.rise.cell === 'bolt' ? [0.14, 0.24] : [0.55, 0.75],
      size: [size, size],
      angle: Math.PI / 2 + (strokeRandom() - 0.5) * 0.4,
      growth: burns ? 0.75 : 1.05,
      hold: burns ? 0.35 : 0.6,
      delay,
    });
    this.emit(kit.dust, { count: 2, at: raise(at, 0.15), dir: UP, spread: 0.7, speed: [2, 4.5], life: [0.35, 0.6], gravity: kit.dust.cell === 'puff' ? 1 : 9, drag: 1.5, growth: kit.dust.cell === 'puff' ? 1.6 : 1, floor: at.y, delay });
  }

  /** Blades, leaves, ice, fire or rocks fall on an area; what is hard stays in the ground for a moment. */
  rain(center: THREE.Vector3, radius: number, count: number, element: ElementType, color?: number, start = 0): void {
    const kit = ELEMENT_KITS[element];
    const fall = color === undefined ? kit.fall : { ...kit.fall, color };
    const sticks = fall.cell === 'sword' || fall.cell === 'crystal' || fall.cell === 'leaf';
    for (let i = 0; i < count; i++) {
      // Golden angle: spreads evenly for any number.
      const at = this.around(center, radius * Math.sqrt((i + 0.3) / count), i * 2.4 + strokeRandom() * 0.3);
      const delay = start + (i / count) * 0.42;
      if (element === 'Loi') {
        this.vfx.lightning.strike(at, fall.color, 0.55, delay);
        continue;
      }
      const height = 6.5 + strokeRandom() * 1.5;
      const seconds = 0.17;
      const size = fall.size[0] + (fall.size[1] - fall.size[0]) * strokeRandom();
      const burns = fall.cell === 'flame';
      // A flame is drawn root first, so a falling one shows its tail by pointing up.
      this.emit(fall, { at: raise(at, height), dir: DOWN, spread: 0, speed: [height / seconds, height / seconds], life: [seconds, seconds], size: [size, size], angle: burns ? Math.PI / 2 : -Math.PI / 2, hold: 0.95, delay });
      this.vfx.strokes.link({ from: raise(at, height * 0.95), to: raise(at, 0.4), color: fall.color, width: 0.025, taper: 3.5, glow: fall.glow, sweep: seconds, hold: 0, fade: 0.12, delay, follow: true });
      const land = delay + seconds;
      if (sticks) {
        this.emit(fall, { at: raise(at, size * 0.62), size: [size, size], life: [0.55, 0.75], angle: -Math.PI / 2 + (strokeRandom() - 0.5) * 0.5, hold: 0.6, delay: land });
      } else {
        this.riseAt(at, burns ? kit : { ...kit, rise: { ...kit.rise, size: [0.4, 0.55] } }, land, 0.8);
      }
      this.emit(kit.dust, { count: 3, at: raise(at, 0.12), dir: UP, spread: 0.8, speed: [2.5, 5], life: [0.3, 0.55], gravity: 11, drag: 1, floor: at.y, delay: land });
      if (i % 3 === 0) this.vfx.particles.emit({ cell: 'star', count: 1, at: raise(at, 0.25), color: fall.color, life: [0.12, 0.12], size: [0.7, 0.7], growth: 1.3, hold: 0.3, delay: land, glow: Math.max(0.3, fall.glow) });
    }
  }

  /** One heavy blow from above. */
  private strike(at: THREE.Vector3, element: ElementType): void {
    if (element === 'Loi') {
      this.vfx.lightning.strike(at, ELEMENT_KITS.Loi.color, 1);
      return;
    }
    const kit = ELEMENT_KITS[element];
    const { strokes, particles } = this.vfx;
    const foot = this.ground(at, 0);
    const seed = strokeRandom();
    strokes.link({ seed, from: raise(foot, 8), to: raise(foot, 0.1), color: INK, width: 0.62, taper: 0.5, wave: kit.link.wave * 0.5, glow: 0, sweep: 0.09, hold: 0.08, fade: 0.26, order: 4 });
    strokes.link({ seed, from: raise(foot, 8), to: raise(foot, 0.1), color: kit.color, width: 0.42, taper: 0.4, wave: kit.link.wave * 0.5, glow: Math.max(0.3, kit.link.glow), sweep: 0.09, hold: 0.06, fade: 0.2 });
    particles.emit({ cell: 'star', count: 1, at: raise(foot, 0.5), color: kit.color, life: [0.14, 0.14], size: [1.2, 1.2], growth: 1.3, hold: 0.35, delay: 0.07 });
    for (let i = 0; i < 4; i++) this.riseAt(this.around(foot, 0.8, (i / 4) * TAU + 0.5), kit, 0.08, 0.9);
    this.mark(foot, 1.5, 1.1, kit);
  }

  chain(points: readonly THREE.Vector3[], element: ElementType): void {
    const kit = ELEMENT_KITS[element];
    for (let i = 0; i + 1 < points.length; i++) {
      this.vfx.strokes.link({ from: points[i], to: points[i + 1], color: kit.color, width: kit.link.width * 0.8, taper: 0.8, jag: kit.link.jag, wave: kit.link.wave, glow: kit.link.glow, sweep: 0.06, hold: 0.12, fade: 0.2, delay: i * 0.03 });
    }
  }

  /** The way of a dash: ribbons at body height, a cut in the ground and pieces of the element left behind. */
  private trail(from: THREE.Vector3, to: THREE.Vector3, kit: ElementKit, accent: number): void {
    const { strokes } = this.vfx;
    const way = to.clone().sub(from);
    const length = Math.hypot(way.x, way.z);
    if (length < 0.4) return;
    const side = new THREE.Vector3(way.z, 0, -way.x).normalize();
    const look = kit.link;
    [[0.55, -0.3, kit.color], [1.0, 0, kit.color], [1.45, 0.28, accent]].forEach(([h, s, color], i) => {
      const offset = side.clone().multiplyScalar(s);
      strokes.link({ from: raise(from, h).add(offset), to: raise(to, h).add(offset), color, width: look.width * (i === 1 ? 1.5 : 0.9), taper: 1.3, jag: look.jag * 0.8, wave: look.wave * 0.6, turns: 1.5, glow: look.glow, sweep: 0.09, hold: 0.05, fade: 0.3, follow: true });
    });
    const yaw = Math.atan2(way.x, way.z);
    strokes.strip({ origin: from, yaw, length, width: 0.75, color: kit.color, glow: kit.rise.glow, jagged: look.jag > 0 ? 1 : 0.25, sweep: 0.1, hold: 0.15, fade: 0.5 });
    const steps = Math.max(3, Math.round(length / 1.3));
    for (let i = 1; i <= steps; i++) {
      const at = from.clone().lerp(to, (i - 0.5) / steps);
      const floor = this.vfx.groundY(at.x, at.z);
      const delay = (0.1 * i) / steps;
      this.emit(kit.mote, { count: 3, at: raise(at, 0.9), dir: UP, spread: 1.4, speed: [0.8, 2.6], life: [0.45, 0.9], gravity: kit.mote.cell === 'ember' ? -1.5 : 3, drag: 1.6, sway: 0.2, spin: 5, jitter: 0.5, hold: 0.55, floor, delay }, 1.2);
      this.emit(kit.dust, { count: 1, at: raise(at.setY(floor), 0.15), dir: UP, spread: 0.8, speed: [1.5, 3], life: [0.35, 0.6], gravity: 6, floor, delay });
    }
  }

  /** A line of crests that rolls ahead and falls over. */
  private front(origin: THREE.Vector3, yaw: number, count: number, kit: ElementKit): void {
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < count; i++) {
        const a = yaw + ((i - (count - 1) / 2) / count) * 2.3;
        const dir = ahead(a);
        const at = this.around(origin, 1.2, a);
        const size = 0.75 + strokeRandom() * 0.35 - row * 0.15;
        const water = kit === ELEMENT_KITS.Thuy;
        const cell = water ? 'wave' : kit.rise.cell;
        this.vfx.particles.emit({ cell, count: 1, at: raise(at, size * 0.7), color: water && row ? 0x8fd8ff : kit.color, dir, spread: 0, speed: [10, 11.5], drag: 2, life: [0.42, 0.55], size: [size, size], angle: cell === 'wave' ? (strokeRandom() - 0.5) * 0.3 : Math.PI / 2, growth: 1.35, glow: kit.missile.glow, hold: 0.4, delay: row * 0.07 });
        if (row === 0) this.emit(kit.dust, { count: 2, at: raise(at, 0.4), dir: dir.setY(0.5), spread: 0.4, speed: [6, 10], life: [0.35, 0.6], gravity: 12, drag: 1, stretch: 0.06, floor: at.y, delay: 0.04 });
      }
    }
  }

  private mark(center: THREE.Vector3, radius: number, seconds: number, kit: ElementKit): void {
    const at = this.ground(center, 0.06);
    const plane = this.groundNormal(center);
    const size = Math.min(2.6, radius) * ((kit.mark.size[0] + kit.mark.size[1]) / 2);
    if (kit.mark.glow > 0) this.vfx.particles.emit({ cell: 'scorch', count: 1, at, plane, color: INK, glow: 0, life: [seconds * 0.8, seconds * 0.8], size: [size * 0.85, size * 0.85], growth: 1.05, hold: 0.3 });
    this.emit(kit.mark, { at, plane, life: [seconds, seconds], size: [size, size], growth: 1.08, hold: 0.4, delay: 0.04 });
  }

  /** The bonus of a skill forged to level 3 or 5. */
  surge(origin: THREE.Vector3, element: ElementType, strong: boolean): void {
    const kit = ELEMENT_KITS[element];
    this.vfx.strokes.ring({ center: origin, radius: strong ? 3 : 2.2, color: kit.color, duration: 0.4, glow: kit.rise.glow });
    const n = strong ? 14 : 8;
    this.emit(kit.mote, { count: n, at: raise(origin, 0.4), dir: UP, spread: 0.5, speed: [3, 6], life: [0.4, 0.75], gravity: 1, drag: 2, spin: 6, jitter: 0.6, stretch: 0.05, hold: 0.55 }, 1.3);
  }

  /** Shape of the element that flies ahead of the hero and hits what it touches. */
  missile(o: MissileOptions): void {
    const kit = ELEMENT_KITS[o.element];
    const scale = o.scale ?? 1;
    const dir = o.direction.clone().setY(0).normalize();
    const life = 0.72;
    const speed: [number, number] = [o.speed, o.speed];
    // Drawn larger than it hits: a small shape is lost at this speed.
    const size = kit.missile.size[0] * scale * 1.35;
    const { particles } = this.vfx;
    const head = particles.hold({
      cell: kit.missile.cell,
      color: kit.missile.color,
      glow: kit.missile.glow,
      at: o.origin,
      // Flames are drawn root first: they lean back while they fly.
      dir,
      spread: 0,
      speed,
      life: [life + 0.05, life + 0.05],
      size: [size, size],
      stretch: 0.012,
      spin: kit.missile.cell === 'rock' ? 8 : 0,
      hold: 0.97,
    });
    const glint = particles.hold({ cell: kit.missile.cell === 'flame' ? 'ember' : 'star', color: kit.color, glow: Math.max(0.4, kit.missile.glow), at: o.origin, dir, spread: 0, speed, life: [life, life], size: [size * 0.34, size * 0.34], spin: 9, hold: 0.95 });
    const body = new THREE.Group();
    body.userData.release = () => {
      particles.end(head);
      particles.end(glint);
    };
    this.vfx.scene.add(body);
    this.vfx.projectiles.push({
      mesh: body,
      position: o.origin.clone(),
      velocity: dir.multiplyScalar(o.speed),
      speed: o.speed,
      homingStrength: 0,
      fromPlayer: true,
      damage: o.damage,
      element: o.element,
      radius: 1.05 * scale,
      splashRadius: 1.45 * scale,
      life,
      color: kit.color,
      trail: { element: o.element, scale, timer: 0 },
    });
  }

  /** Shot of an enemy: the shape of its element in a ring with the colour of a blow that can be blocked. */
  hostileShot(o: { origin: THREE.Vector3; direction: THREE.Vector3; speed: number; damage: number; element: ElementType; radius: number; life: number; homingStrength: number }): void {
    const { particles } = this.vfx;
    const { missile } = ELEMENT_KITS[o.element];
    const velocity = o.direction.clone().normalize().multiplyScalar(o.speed);
    const size = Math.max(0.46, o.radius * 1.75);
    // A shot that is sent back flies longer than planned.
    const life: [number, number] = [o.life + 2.5, o.life + 2.5];
    const parts = [
      particles.hold({ cell: 'brushRing', color: SIGNAL_COLORS.blue, at: o.origin, life, size: [size * 1.05, size * 1.05], spin: 7, glow: 0.8, hold: 0.98 }),
      particles.hold({ cell: missile.cell, color: missile.color, glow: Math.max(0.35, missile.glow), at: o.origin, dir: velocity, spread: 0, speed: [o.speed, o.speed], life, size: [size, size], stretch: 0.012, spin: missile.cell === 'rock' ? 8 : 0, hold: 0.98 }),
    ];
    const body = new THREE.Group();
    body.userData.release = () => parts.forEach((p) => particles.end(p));
    this.vfx.scene.add(body);
    this.vfx.projectiles.push({ mesh: body, parts, position: o.origin.clone(), velocity, speed: o.speed, homingStrength: o.homingStrength, fromPlayer: false, damage: o.damage, element: o.element, radius: o.radius, splashRadius: 0, life: o.life, color: ELEMENT_KITS[o.element].color, trail: { element: o.element, scale: 0.6, timer: 0 } });
  }

  poolColor(element: ElementType): number {
    return element === 'Ma' ? 0x9a35c9 : ELEMENT_KITS[element].color;
  }

  /** Pieces that rise from a hurting pool. */
  poolPuff(center: THREE.Vector3, radius: number, element: ElementType): void {
    const kit = ELEMENT_KITS[element];
    const at = this.around(center, radius * 0.85 * Math.sqrt(strokeRandom()), strokeRandom() * TAU);
    if (kit.rise.cell === 'flame') this.emit(kit.rise, { at: raise(at, 0.3), dir: UP, spread: 0.1, speed: [0.7, 1.4], life: [0.45, 0.7], size: [0.3, 0.55], angle: Math.PI / 2, growth: 0.7, hold: 0.35 });
    else this.vfx.particles.emit({ cell: 'ember', count: 1, at: raise(at, 0.1), color: this.poolColor(element), dir: UP, spread: 0.1, speed: [0.5, 1.1], life: [0.5, 0.9], size: [0.1, 0.2], growth: 1.4, glow: 0.5, hold: 0.7 });
  }

  /** The blow that a warning announced. */
  slam(center: THREE.Vector3, radius: number, element: ElementType): void {
    const kit = ELEMENT_KITS[element];
    this.vfx.strokes.ring({ center, radius: radius * 1.1, color: kit.color, duration: 0.45, glow: kit.rise.glow });
    this.vfx.hits.debris(element, raise(this.ground(center, 0), 0.4), UP, 1, 1.2);
    // Bolts, ice and blades are drawn by the skill itself.
    if (element === 'Loi' || element === 'Thuy' || element === 'Kim') return;
    this.eruption(center, radius * 0.8, Math.round(4 + radius * 1.6), kit, 0, 0.8);
    if (element === 'Tho') this.mark(center, radius * 0.6, 1.3, kit);
  }

  /** Breath or sweep that fills a fan in front of an enemy. */
  spray(origin: THREE.Vector3, yaw: number, radius: number, angle: number, element: ElementType): void {
    const kit = ELEMENT_KITS[element];
    for (let i = 0; i < 16; i++) {
      const dir = ahead(yaw + (i / 15 - 0.5) * angle * 0.9);
      const at = origin.clone().addScaledVector(dir, 0.8);
      this.emit(i % 2 ? kit.missile : kit.dust, { at: raise(at, 0.9), dir, spread: 0.08, speed: [radius * 2, radius * 2.8], drag: 2.4, life: [0.4, 0.6], growth: 1.7, stretch: 0.02, hold: 0.35, delay: (i % 4) * 0.025 }, i % 2 ? 0.9 : 2.2);
    }
  }

  /** Called while a projectile with a trail flies. */
  trailPuff(at: THREE.Vector3, velocity: THREE.Vector3, element: ElementType, scale: number): void {
    const kit = ELEMENT_KITS[element];
    const back = velocity.clone().negate();
    this.emit(kit.mote, { count: 1, at, dir: back, spread: 0.5, speed: [1, 3], life: [0.28, 0.5], drag: 2, sway: 0.15, spin: 5, jitter: 0.25 * scale, hold: 0.4 }, 1.3 * scale);
    if (strokeRandom() < 0.5) this.emit(kit.dust, { count: 1, at, dir: back, spread: 0.7, speed: [1, 2.5], life: [0.25, 0.45], gravity: 4, jitter: 0.2 * scale, hold: 0.4 }, 0.8);
  }

  /** A missile or wave bursts. */
  impact(at: THREE.Vector3, element: ElementType, radius: number): void {
    const kit = ELEMENT_KITS[element];
    const { particles, strokes, hits } = this.vfx;
    strokes.ring({ center: at, radius: Math.max(1.6, radius * 1.15), color: kit.color, duration: 0.38, glow: kit.rise.glow });
    particles.emit({ cell: 'splat', count: 1, at, color: INK, glow: 0, life: [0.26, 0.26], size: [0.95, 0.95], growth: 1.3, hold: 0.25 });
    particles.emit({ cell: 'star', count: 1, at, color: kit.color, glow: Math.max(0.4, kit.rise.glow), life: [0.13, 0.13], size: [1.05, 1.05], growth: 1.3, hold: 0.35 });
    hits.debris(element, at, UP, 1, 1.1);
    if (element === 'Loi') this.vfx.lightning.aura(at.clone().setY(at.y - 1), kit.color, 0.7);
  }

  reaction(position: THREE.Vector3, id: string, color: number): void {
    const [a, b] = REACTION_ELEMENTS[id] ?? ['Kim', 'Kim'];
    const at = raise(position, 1.1);
    const full = this.reactions++ < 2;
    const { particles, strokes, hits } = this.vfx;
    const big = id === 'overload' || id === 'bloom';
    if (full) {
      particles.emit({ cell: 'splat', count: 1, at, color: INK, glow: 0, life: [0.34, 0.34], size: [1.5, 1.5], growth: 1.3, hold: 0.25 });
      strokes.ring({ center: position, radius: big ? 5 : 3.8, color, duration: 0.5 });
    }
    particles.emit({ cell: 'star', count: 1, at, color, life: [0.15, 0.15], size: [1.4, 1.4], growth: 1.25, hold: 0.35 });
    particles.emit({ cell: 'brushRing', count: 1, at, color, life: [0.3, 0.3], size: [0.9, 0.9], growth: 2, spin: 5, hold: 0.2 });
    for (const element of a === b ? [a] : [a, b]) hits.debris(element, at, UP, full ? 1.1 : 0.4, 1.15);
    if (!full) return;
    if (id === 'freeze') for (let i = 0; i < 5; i++) this.riseAt(this.around(position, 0.75, (i / 5) * TAU), ELEMENT_KITS.Thuy, i * 0.02, 1.15);
    if (id === 'bloom') this.mark(position, 2.2, 1.2, ELEMENT_KITS.Moc);
    if (id === 'overload') this.mark(position, 2.2, 1.2, ELEMENT_KITS.Hoa);
    if (id === 'vaporize' || id === 'melt') particles.emit({ cell: 'puff', count: 6, at, color: 0xdfeaf0, dir: UP, spread: 0.8, speed: [1.2, 2.8], life: [0.6, 1], size: [0.3, 0.55], drag: 2, growth: 1.7, glow: 0, hold: 0.15, jitter: 0.4 });
    if (a === 'Loi' || b === 'Loi') this.vfx.lightning.aura(position, ELEMENT_KITS.Loi.color, 1);
  }
}
