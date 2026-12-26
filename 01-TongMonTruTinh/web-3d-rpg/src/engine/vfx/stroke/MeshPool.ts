import * as THREE from 'three';
import { strokeRandom } from './palette';

export interface PoolItem {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  busy: boolean;
  /** Stays until `release`, and is taken over last. */
  held: boolean;
  time: number;
  duration: number;
  step: (t: number, dt: number) => void;
}

/** Flat grid with uv; positions are filled in later. */
export function grid(cols: number, rows: number): THREE.BufferGeometry {
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= rows; j++) uv.push(i / cols, j / rows);
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = a + rows + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((uv.length / 2) * 3), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

export const easeOut = (t: number): number => 1 - Math.pow(1 - THREE.MathUtils.clamp(t, 0, 1), 3);

/** Meshes made once and reused. The oldest one is taken over when all are busy. */
export class MeshPool {
  readonly root = new THREE.Group();
  private readonly all: PoolItem[] = [];

  constructor(name: string) {
    this.root.name = name;
  }

  get active(): number {
    return this.all.filter((i) => i.busy).length;
  }

  protected add(geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial): PoolItem {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.rotation.order = 'YXZ';
    this.root.add(mesh);
    const item: PoolItem = { mesh, mat, busy: false, held: false, time: 0, duration: 0, step: () => undefined };
    this.all.push(item);
    return item;
  }

  protected take(items: PoolItem[], delay: number, duration: number, step: PoolItem['step']): PoolItem {
    let item = items.find((i) => !i.busy);
    if (!item) {
      const free = items.filter((i) => !i.held);
      item = (free.length ? free : items).reduce((a, b) => (b.time / b.duration > a.time / a.duration ? b : a));
      if (item.held) this.release(item.mesh);
    }
    item.busy = true;
    item.held = false;
    item.time = -delay;
    item.duration = duration;
    item.step = step;
    if (item.mat.uniforms.uSeed) item.mat.uniforms.uSeed.value = strokeRandom();
    item.mesh.visible = delay <= 0;
    return item;
  }

  release(mesh: THREE.Object3D): void {
    const item = this.all.find((i) => i.mesh === mesh);
    if (!item) return;
    item.busy = false;
    item.held = false;
    mesh.visible = false;
    if (mesh.parent !== this.root) this.root.add(mesh);
  }

  update(dt: number): void {
    for (const item of this.all) {
      if (!item.busy) continue;
      item.time += dt;
      if (item.time < 0) continue;
      if (item.time >= item.duration) {
        this.release(item.mesh);
        continue;
      }
      item.mesh.visible = true;
      item.step(item.time, dt);
    }
  }

  clear(): void {
    for (const item of this.all) if (item.busy) this.release(item.mesh);
  }
}
