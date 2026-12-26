import * as THREE from 'three';
import { easeOut, grid, MeshPool, type PoolItem } from './MeshPool';
import { createBackdropMaterial, createFigureMaterial, createSerpentMaterial, createSignMaterial, createWarningMaterial, serpentGeometry } from './spiritMaterials';
import { STROKE_CELLS, type StrokeCell } from './strokeAtlas';
import { setStrokeColor } from './strokeMaterials';

export interface FigureOptions {
  cell: StrokeCell;
  from: THREE.Vector3;
  /** Where it ends; without it the figure stays. */
  to?: THREE.Vector3;
  /** Half its height in metres. */
  size: number;
  /** Size at the end relative to the start. */
  growth?: number;
  color: number;
  seconds: number;
  /** Seconds until it reaches `to`. */
  travel?: number;
  /** Falls faster and faster instead of slowing down. */
  drop?: boolean;
  /** Wing beats per second. */
  beat?: number;
  angle?: number;
  spin?: number;
  glow?: number;
  delay?: number;
  /** Seconds to grow out of the ink; 0 shows it at once. */
  reveal?: number;
  /** Share of its life after which it dissolves. */
  hold?: number;
  order?: number;
}

export interface SerpentOptions {
  center: THREE.Vector3;
  /** Radius and height at the start and the end of the way. */
  radius: readonly [number, number];
  height: readonly [number, number];
  turns: number;
  phase?: number;
  width: number;
  /** Length of the body as a share of the way. */
  length: number;
  color: number;
  seconds: number;
  /** Seconds until the front is at the end of the way. */
  travel: number;
  /** Fins, scales and a head; otherwise a tail. */
  dragon?: boolean;
  wave?: number;
  /** Share of a tail that is pale at its tip. */
  tip?: number;
  glow?: number;
  delay?: number;
}

export interface SignOptions {
  cell: StrokeCell;
  center: THREE.Vector3;
  radius: number;
  color: number;
  seconds: number;
  angle?: number;
  spin?: number;
  glow?: number;
  delay?: number;
  reveal?: number;
  opacity?: number;
}

export type WarningShape = { kind: 'circle' | 'pool'; radius: number } | { kind: 'cone'; radius: number; angle: number } | { kind: 'line'; length: number; width: number };

export interface WarningOptions {
  shape: WarningShape;
  center: THREE.Vector3;
  yaw?: number;
  color: number;
  /** Stripes: dodge. Dots: can be blocked. */
  stripes?: boolean;
}

/** An area that the game holds until it ends. */
export interface WarningMark {
  mesh: THREE.Mesh;
  /** 0 when it appears, 1 when the blow lands. */
  fill(ratio: number, flash: number): void;
  fade(amount: number): void;
}

type GroundFn = (x: number, z: number) => number;
const CELL_INDEX = Object.fromEntries(STROKE_CELLS.map((c, i) => [c, i])) as Record<StrokeCell, number>;
const LIFT = 0.07;
/** Drawings made of thin lines; the others would cover the ground, so their solid parts clear after the blow. */
const LINE_SIGNS: ReadonlySet<StrokeCell> = new Set(['seal', 'hexgrid', 'snowflake', 'starmap', 'crack', 'star']);
const SIGN_STEPS = 18;
const WARN_ACROSS = 32;
const WARN_ALONG = 7;
const KINDS = { circle: 0, cone: 1, line: 2, pool: 3 } as const;

/** Large drawings: figures, serpents, signs on the ground, warnings, and the dark behind an ultimate. */
export class SpiritPool extends MeshPool {
  private readonly figures: PoolItem[] = [];
  private readonly serpents: PoolItem[] = [];
  private readonly signs: PoolItem[] = [];
  private readonly warnings: PoolItem[] = [];
  private readonly backdrop: PoolItem;
  private clock = 0;

  constructor(private readonly groundY: GroundFn) {
    super('SpiritPool');
    const figureGeo = grid(12, 1);
    for (let i = 0; i < 14; i++) this.figures.push(this.add(figureGeo, createFigureMaterial()));
    const serpentGeo = serpentGeometry();
    for (let i = 0; i < 12; i++) this.serpents.push(this.add(serpentGeo, createSerpentMaterial()));
    for (let i = 0; i < 6; i++) this.signs.push(this.add(grid(SIGN_STEPS, SIGN_STEPS), createSignMaterial()));
    for (let i = 0; i < 28; i++) this.warnings.push(this.add(grid(WARN_ACROSS, WARN_ALONG), createWarningMaterial()));
    this.backdrop = this.add(grid(1, 1), createBackdropMaterial());
    this.backdrop.mesh.renderOrder = 1.2;
  }

  figure(o: FigureOptions): void {
    const travel = o.travel ?? 0.3;
    const reveal = o.reveal ?? 0.16;
    const hold = o.hold ?? 0.6;
    const to = o.to ?? o.from;
    const start = o.angle ?? 0;
    const item = this.take(this.figures, o.delay ?? 0, o.seconds, (t) => {
      const u = item.mat.uniforms;
      const k = t / o.seconds;
      const way = Math.min(1, t / travel);
      u.uAt.value.lerpVectors(o.from, to, o.drop ? way * way : easeOut(way));
      const size = o.size * (1 + ((o.growth ?? 1) - 1) * easeOut(k));
      u.uSize.value.set(size, size);
      u.uAngle.value = start + (o.spin ?? 0) * t;
      u.uBeat.value = o.beat ? Math.sin(t * o.beat * Math.PI * 2 + 1.2) : 0;
      u.uReveal.value = reveal > 0 ? Math.min(1, t / reveal) : 1;
      u.uErode.value = Math.pow(Math.max(0, (k - hold) / (1 - hold)), 1.3) * 1.3;
    });
    setStrokeColor(item.mat, o.color, o.glow ?? 0.7);
    item.mat.uniforms.uCell.value = CELL_INDEX[o.cell];
    item.mesh.renderOrder = o.order ?? 4.5;
    item.step(0, 0);
  }

  serpent(o: SerpentOptions): void {
    const fade = Math.min(0.45, o.seconds * 0.35);
    const item = this.take(this.serpents, o.delay ?? 0, o.seconds, (t) => {
      const u = item.mat.uniforms;
      u.uTime.value = t;
      u.uFront.value = o.dragon ? t / o.travel : easeOut(t / o.travel);
      u.uErode.value = Math.pow(Math.max(0, (t - o.seconds + fade) / fade), 1.2) * 1.3;
    });
    const u = item.mat.uniforms;
    setStrokeColor(item.mat, o.color, o.glow ?? 0.7);
    u.uCell.value = CELL_INDEX.dragonHead;
    u.uAt.value.copy(o.center);
    u.uR.value.set(...o.radius);
    u.uH.value.set(...o.height);
    u.uTurns.value = o.turns;
    u.uPhase.value = o.phase ?? 0;
    u.uLength.value = o.length;
    u.uWidth.value = o.width;
    u.uWave.value = o.wave ?? 0.15;
    u.uDragon.value = o.dragon ? 1 : 0;
    u.uTip.value = o.tip ?? 0.3;
    item.mesh.renderOrder = o.dragon ? 4.7 : 4.4;
    item.step(0, 0);
  }

  sign(o: SignOptions): void {
    const reveal = o.reveal ?? 0.18;
    const clear = LINE_SIGNS.has(o.cell) ? 0 : 0.72;
    const item = this.take(this.signs, o.delay ?? 0, o.seconds, (t) => {
      const u = item.mat.uniforms;
      u.uAngle.value = (o.angle ?? 0) + (o.spin ?? 0) * t;
      u.uReveal.value = reveal > 0 ? easeOut(t / reveal) : 1;
      u.uClear.value = clear * THREE.MathUtils.smoothstep(t, 0.12, 0.45);
      u.uErode.value = Math.pow(Math.max(0, (t / o.seconds - 0.55) / 0.45), 1.3) * 1.3;
    });
    setStrokeColor(item.mat, o.color, o.glow ?? 0.6);
    item.mat.uniforms.uCell.value = CELL_INDEX[o.cell];
    item.mat.uniforms.uOpacity.value = o.opacity ?? 0.85;
    item.mesh.position.set(o.center.x, 0, o.center.z);
    item.mesh.renderOrder = 1.7;
    const pos = item.mesh.geometry.attributes.position as THREE.BufferAttribute;
    let v = 0;
    for (let i = 0; i <= SIGN_STEPS; i++) {
      for (let j = 0; j <= SIGN_STEPS; j++) {
        const x = (0.5 - i / SIGN_STEPS) * 2 * o.radius;
        const z = (j / SIGN_STEPS - 0.5) * 2 * o.radius;
        pos.setXYZ(v++, x, this.groundY(o.center.x + x, o.center.z + z) + LIFT, z);
      }
    }
    pos.needsUpdate = true;
    item.step(0, 0);
  }

  /** Shows an area until `release(mark.mesh)`. */
  warning(o: WarningOptions): WarningMark {
    const s = o.shape;
    const item = this.take(this.warnings, 0, 1e6, () => {
      item.mat.uniforms.uTime.value = this.clock;
    });
    item.held = true;
    const u = item.mat.uniforms;
    u.uColor.value.setHex(o.color);
    u.uKind.value = KINDS[s.kind];
    u.uSize.value.set(s.kind === 'line' ? s.length : s.radius, s.kind === 'line' ? s.width : s.kind === 'cone' ? s.angle : 0);
    u.uStripes.value = o.stripes === false ? 0 : 1;
    u.uFade.value = 1;
    u.uFill.value = 0;
    u.uFlash.value = 0;
    const yaw = o.yaw ?? 0;
    const pos = item.mesh.geometry.attributes.position as THREE.BufferAttribute;
    let v = 0;
    for (let i = 0; i <= WARN_ACROSS; i++) {
      for (let j = 0; j <= WARN_ALONG; j++) {
        const a = i / WARN_ACROSS;
        const f = j / WARN_ALONG;
        let x: number;
        let z: number;
        if (s.kind === 'line') {
          const side = (0.5 - a) * s.width;
          x = Math.sin(yaw) * f * s.length + Math.cos(yaw) * side;
          z = Math.cos(yaw) * f * s.length - Math.sin(yaw) * side;
        } else {
          const angle = yaw + (0.5 - a) * (s.kind === 'cone' ? s.angle : Math.PI * 2);
          x = Math.sin(angle) * f * s.radius;
          z = Math.cos(angle) * f * s.radius;
        }
        pos.setXYZ(v++, x, this.groundY(o.center.x + x, o.center.z + z) + LIFT, z);
      }
    }
    pos.needsUpdate = true;
    item.mesh.position.set(o.center.x, 0, o.center.z);
    item.mesh.renderOrder = s.kind === 'pool' ? 1.55 : 1.6;
    return {
      mesh: item.mesh,
      fill: (ratio, flash) => {
        u.uFill.value = ratio;
        u.uFlash.value = flash;
      },
      fade: (amount) => {
        u.uFade.value = amount;
      },
    };
  }

  /** Darkens everything but the effects for a moment. */
  dim(amount: number, seconds: number): void {
    const item = this.backdrop;
    const from = item.busy ? (item.mat.uniforms.uAmount.value as number) : 0;
    if (item.busy) this.release(item.mesh);
    this.take([item], 0, seconds, (t) => {
      const out = THREE.MathUtils.smoothstep(t, seconds * 0.5, seconds);
      item.mat.uniforms.uAmount.value = THREE.MathUtils.lerp(from, amount, Math.min(1, t / 0.1)) * (1 - out);
    });
    item.step(0, 0);
  }

  override update(dt: number): void {
    this.clock += dt;
    super.update(dt);
  }
}

