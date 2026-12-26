import * as THREE from 'three';
import { strokeRandom } from './palette';
import { STROKE_CELLS, type StrokeCell } from './strokeAtlas';
import { createParticleMaterial } from './strokeMaterials';

type Range = readonly [number, number];

export interface EmitSpec {
  cell: StrokeCell;
  count: number;
  at: THREE.Vector3;
  color: number;
  /** Main direction; without it particles leave in every direction. */
  dir?: THREE.Vector3;
  /** 0: all along `dir`, 1: half a sphere around it, 2: every direction. */
  spread?: number;
  speed?: Range;
  life: Range;
  size: Range;
  /** Downward pull; negative rises. */
  gravity?: number;
  drag?: number;
  /** Lengthens along the motion, per m/s. */
  stretch?: number;
  angle?: number;
  spin?: number;
  /** Size at the end of its life relative to the start. */
  growth?: number;
  sway?: number;
  /** Bright core: 1 for light, 0 for solid matter such as rock or ink. */
  glow?: number;
  /** Share of its life after which it starts to dissolve. */
  hold?: number;
  delay?: number;
  /** Start offset around `at`. */
  jitter?: number;
  /** Leaves along the ground only. */
  flat?: boolean;
  floor?: number;
  /** Lies still on the plane with this normal, e.g. a mark on the ground. */
  plane?: THREE.Vector3;
}

/** One particle that is steered or ended by the game, such as the head of a missile. */
export interface HeldParticle {
  slot: number;
  birth: number;
}

const STRIDE = 24;
const NO_FLOOR = -1e5;
const CELL_INDEX = Object.fromEntries(STROKE_CELLS.map((c, i) => [c, i])) as Record<StrokeCell, number>;

const pick = (r: Range): number => r[0] + (r[1] - r[0]) * strokeRandom();

/**
 * Fixed set of particles drawn with one call. Emitting writes a few numbers into a ring buffer;
 * the GPU works out the motion, so particles cost no CPU time and create no objects.
 */
export class ParticlePool {
  readonly mesh: THREE.Mesh;
  readonly data: Float32Array;
  /** Scales every count; lowered on the fast graphics preset. */
  density = 1;
  /** Scales the bright cores; lowered when the player asks for fewer flashes. */
  glow = 1;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private readonly material = createParticleMaterial();
  private readonly dir = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private next = 0;
  private lastEnd = 0;
  time = 0;

  constructor(readonly capacity = 2048) {
    this.data = new Float32Array(capacity * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    ['iPosBirth', 'iVelLife', 'iShape', 'iPose', 'iColor', 'iExtra'].forEach((name, i) => {
      geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4));
    });
    geo.instanceCount = capacity;
    this.clearData();
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'StrokeParticles';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  /** Particles still alive or waiting for their delay. */
  get active(): number {
    let n = 0;
    for (let i = 0; i < this.data.length; i += STRIDE) if (this.data[i + 7] > 0 && this.data[i + 3] + this.data[i + 7] > this.time) n++;
    return n;
  }

  emit(s: EmitSpec): void {
    const count = s.count <= 2 ? s.count : Math.max(2, Math.round(s.count * this.density));
    this.color.setHex(s.color);
    for (let n = 0; n < count; n++) this.write(s);
    this.mesh.visible = true;
  }

  /** Emits one particle and returns a handle for it. */
  hold(s: Omit<EmitSpec, 'count'>): HeldParticle {
    const slot = this.next;
    this.color.setHex(s.color);
    this.write({ ...s, count: 1 });
    this.mesh.visible = true;
    return { slot, birth: this.data[slot * STRIDE + 3] };
  }

  /** Places a held particle; does nothing if its slot was taken over. */
  moveTo(p: HeldParticle, at: THREE.Vector3): void {
    const o = p.slot * STRIDE;
    if (this.data[o + 3] !== p.birth) return;
    this.data[o] = at.x;
    this.data[o + 1] = at.y;
    this.data[o + 2] = at.z;
    this.touch(o);
  }

  /** Places a held particle that points along its motion; for things whose course can change. */
  steer(p: HeldParticle, at: THREE.Vector3, velocity: THREE.Vector3): void {
    const o = p.slot * STRIDE;
    const d = this.data;
    if (d[o + 3] !== p.birth) return;
    // The shader adds velocity times age, so the start moves back by as much.
    const t = this.time - p.birth;
    d[o] = at.x - velocity.x * t;
    d[o + 1] = at.y - velocity.y * t;
    d[o + 2] = at.z - velocity.z * t;
    d[o + 4] = velocity.x;
    d[o + 5] = velocity.y;
    d[o + 6] = velocity.z;
    this.touch(o);
  }

  end(p: HeldParticle): void {
    const o = p.slot * STRIDE;
    if (this.data[o + 3] !== p.birth) return;
    this.data[o + 7] = 0;
    this.touch(o);
  }

  private touch(offset: number): void {
    this.buffer.addUpdateRange(offset, STRIDE);
    this.buffer.needsUpdate = true;
  }

  private write(s: EmitSpec): void {
    const o = this.next * STRIDE;
    const d = this.data;
    const jitter = s.jitter ?? 0;
    d[o] = s.at.x + (strokeRandom() - 0.5) * 2 * jitter;
    d[o + 1] = s.at.y + (strokeRandom() - 0.5) * 2 * jitter;
    d[o + 2] = s.at.z + (strokeRandom() - 0.5) * 2 * jitter;
    d[o + 3] = this.time + (s.delay ?? 0);
    const life = pick(s.life);
    if (s.plane) {
      d[o + 4] = s.plane.x;
      d[o + 5] = s.plane.y;
      d[o + 6] = s.plane.z;
    } else {
      const v = this.randomDirection(s.dir, s.spread ?? 2, s.flat).multiplyScalar(s.speed ? pick(s.speed) : 0);
      d[o + 4] = v.x;
      d[o + 5] = v.y;
      d[o + 6] = v.z;
    }
    d[o + 7] = life;
    d[o + 8] = pick(s.size);
    d[o + 9] = s.gravity ?? 0;
    d[o + 10] = s.drag ?? 0;
    d[o + 11] = CELL_INDEX[s.cell];
    d[o + 12] = s.angle ?? strokeRandom() * Math.PI * 2;
    d[o + 13] = (s.spin ?? 0) * (strokeRandom() < 0.5 ? -1 : 1);
    d[o + 14] = s.plane ? -1 : (s.stretch ?? 0);
    d[o + 15] = s.growth ?? 1;
    d[o + 16] = this.color.r;
    d[o + 17] = this.color.g;
    d[o + 18] = this.color.b;
    d[o + 19] = (s.glow ?? 1) * this.glow;
    d[o + 20] = s.sway ?? 0;
    d[o + 21] = s.hold ?? 0.45;
    d[o + 22] = s.floor ?? NO_FLOOR;
    d[o + 23] = s.cell === 'puff' ? 1 : 0;
    this.lastEnd = Math.max(this.lastEnd, d[o + 3] + life);
    this.touch(o);
    this.next = (this.next + 1) % this.capacity;
  }

  private randomDirection(dir: THREE.Vector3 | undefined, spread: number, flat = false): THREE.Vector3 {
    const z = flat ? 0 : strokeRandom() * 2 - 1;
    const a = strokeRandom() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    this.side.set(r * Math.cos(a), z, r * Math.sin(a));
    if (!dir || spread >= 2) return this.side;
    return this.dir.copy(dir).normalize().addScaledVector(this.side, spread).normalize();
  }

  update(dt: number): void {
    this.time += dt;
    this.material.uniforms.uTime.value = this.time;
    if (!this.mesh.visible || this.time < this.lastEnd) return;
    this.mesh.visible = false;
    // Nothing is alive: restart the clock so that the shader keeps its precision in long sessions.
    if (this.time > 600) {
      this.time = 0;
      this.lastEnd = 0;
      this.clearData();
    }
  }

  clear(): void {
    this.clearData();
    this.lastEnd = 0;
    this.mesh.visible = false;
  }

  private clearData(): void {
    this.data.fill(0);
    this.buffer.clearUpdateRanges();
    // Named explicitly: a particle emitted before the next frame would otherwise upload only itself.
    this.buffer.addUpdateRange(0, this.data.length);
    this.buffer.needsUpdate = true;
  }
}
