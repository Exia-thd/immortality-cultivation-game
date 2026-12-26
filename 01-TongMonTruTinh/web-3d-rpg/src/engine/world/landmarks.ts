import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneryModelKey } from '../../data/assetManifest';
import type { LandmarkPrefabId } from '../../data/zones/types';
import type { AssetLibrary } from '../assetLoader';

/** Axis-aligned solid volume of a prefab, in prefab space (before the landmark's own rotation). */
export interface PrefabSolid {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  minY: number;
  maxY: number;
}

export interface LandmarkBuild {
  root: THREE.Group;
  solids: PrefabSolid[];
  /** Emissive parts; brightened at night. */
  glow: THREE.MeshBasicMaterial | null;
  dispose: () => void;
}

type Vec3 = readonly [number, number, number];

/** Collects coloured primitives and bakes them into one opaque mesh plus one glowing mesh. */
export class PartKit {
  private readonly solid: THREE.BufferGeometry[] = [];
  private readonly lit: THREE.BufferGeometry[] = [];
  readonly solids: PrefabSolid[] = [];
  readonly glbs: Array<{ key: SceneryModelKey; height: number; pos: Vec3; rot: Vec3 }> = [];

  add(geo: THREE.BufferGeometry, color: number, pos: Vec3, rot: Vec3 = [0, 0, 0], glow = false): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    g.deleteAttribute('uv');
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        new THREE.Vector3(...pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
        new THREE.Vector3(1, 1, 1)
      )
    );
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (glow ? this.lit : this.solid).push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: number, pos: Vec3, rot?: Vec3, glow = false): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, pos, rot, glow);
  }

  cyl(top: number, bottom: number, h: number, seg: number, color: number, pos: Vec3, rot?: Vec3, glow = false): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, seg), color, pos, rot, glow);
  }

  glb(key: SceneryModelKey, height: number, pos: Vec3 = [0, 0, 0], rot: Vec3 = [0, 0, 0]): this {
    this.glbs.push({ key, height, pos, rot });
    return this;
  }

  block(x: number, z: number, halfX: number, halfZ: number, minY: number, maxY: number): this {
    this.solids.push({ x, z, halfX, halfZ, minY, maxY });
    return this;
  }

  build(assets: AssetLibrary): LandmarkBuild {
    const root = new THREE.Group();
    const disposables: Array<{ dispose: () => void }> = [];
    if (this.solid.length > 0) {
      const geo = mergeGeometries(this.solid)!;
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      disposables.push(geo, mat);
    }
    let glow: THREE.MeshBasicMaterial | null = null;
    if (this.lit.length > 0) {
      const geo = mergeGeometries(this.lit)!;
      glow = new THREE.MeshBasicMaterial({ vertexColors: true });
      root.add(new THREE.Mesh(geo, glow));
      disposables.push(geo, glow);
    }
    for (const g of [...this.solid, ...this.lit]) g.dispose();
    for (const part of this.glbs) {
      const m = assets.cloneScenery(part.key, part.height, true);
      if (!m) continue;
      m.position.set(...part.pos);
      m.rotation.set(...part.rot);
      root.add(m);
    }
    return { root, solids: this.solids, glow, dispose: () => disposables.forEach((d) => d.dispose()) };
  }
}

/** Square East-Asian hip roof: concave slopes and upturned corners. */
export function createCurvedRoof(halfWidth: number, height: number, ridgeHalf = 0): THREE.BufferGeometry {
  const rings = 6;
  const seg = 24;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const half = ridgeHalf + (halfWidth - ridgeHalf) * t;
    const y = height * Math.pow(1 - t, 1.7);
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const corner = (k - 1) / (Math.SQRT2 - 1);
      const lift = height * 0.34 * Math.pow(corner, 3) * Math.pow(t, 3);
      pos.push(Math.cos(a) * k * half, y + lift, Math.sin(a) * k * half);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < seg; s++) {
      const a = r * seg + s;
      const b = r * seg + ((s + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface PagodaStyle {
  tiers: number;
  baseHalf: number;
  tierHeight: number;
  taper: number;
  wall: number;
  pillar: number;
  roof: number;
  trim: number;
  window: number;
}

function pagoda(k: PartKit, s: PagodaStyle, origin: Vec3 = [0, 0, 0]): number {
  const [ox, oy, oz] = origin;
  k.box(s.baseHalf * 3, 7, s.baseHalf * 3, s.trim, [ox, oy - 2.5, oz]);
  k.block(ox, oz, s.baseHalf * 1.5, s.baseHalf * 1.5, oy - 6, oy + 1);
  k.block(ox, oz, s.baseHalf, s.baseHalf, oy, oy + s.tiers * s.tierHeight);
  let y = oy + 1;
  let half = s.baseHalf;
  for (let i = 0; i < s.tiers; i++) {
    const h = s.tierHeight * (1 - i * 0.02);
    const wallH = h * 0.66;
    k.box(half * 1.7, wallH, half * 1.7, s.wall, [ox, y + wallH / 2, oz]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        k.cyl(0.16 * half, 0.18 * half, wallH, 8, s.pillar, [ox + sx * half * 0.92, y + wallH / 2, oz + sz * half * 0.92]);
      }
    }
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2;
      const d = half * 0.87;
      k.box(half * 0.5, wallH * 0.52, 0.12, s.window, [ox + Math.sin(a) * d, y + wallH * 0.5, oz + Math.cos(a) * d], [0, a, 0], true);
      k.box(half * 2, 0.22, 0.22, s.pillar, [ox + Math.sin(a) * half, y + 0.9, oz + Math.cos(a) * half], [0, a, 0]);
    }
    k.add(createCurvedRoof(half * 1.62, h * 0.52, half * 0.5), s.roof, [ox, y + wallH, oz]);
    y += h * 0.98;
    half *= s.taper;
  }
  k.add(createCurvedRoof(half * 1.9, s.tierHeight * 0.8), s.roof, [ox, y - s.tierHeight * 0.34, oz]);
  k.cyl(0.12, 0.42, s.tierHeight * 0.9, 8, s.trim, [ox, y + s.tierHeight * 0.75, oz]);
  k.add(new THREE.SphereGeometry(0.62, 12, 8), s.window, [ox, y + s.tierHeight * 1.2, oz], undefined, true);
  return y;
}

function sword(k: PartKit, length: number, blade: number, edge: number, gold: number, pos: Vec3, tilt: Vec3): void {
  // Built point-down around its own origin, then tilted as one piece.
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt)),
    new THREE.Vector3(1, 1, 1)
  );
  const w = length * 0.075;
  const put = (g: THREE.BufferGeometry, c: number, y: number, glow = false) => {
    g.translate(0, y, 0);
    g.applyMatrix4(m);
    k.add(g, c, [0, 0, 0], undefined, glow);
  };
  const bladeGeo = new THREE.CylinderGeometry(w, w * 0.86, length * 0.78, 4);
  bladeGeo.scale(1, 1, 0.26);
  put(bladeGeo, blade, length * 0.36);
  const rune = new THREE.BoxGeometry(w * 0.16, length * 0.6, w * 0.56);
  put(rune, edge, length * 0.38, true);
  put(new THREE.BoxGeometry(w * 5.2, w * 0.8, w * 1.1), gold, length * 0.76);
  put(new THREE.CylinderGeometry(w * 0.36, w * 0.42, length * 0.17, 10), 0x3b2418, length * 0.855);
  put(new THREE.SphereGeometry(w * 0.72, 12, 10), gold, length * 0.955);
}

function crystals(k: PartKit, count: number, maxH: number, spread: number, color: number, glowColor: number, seed: number): void {
  for (let i = 0; i < count; i++) {
    const a = i * 2.399 + seed;
    const r = i === 0 ? 0 : spread * Math.sqrt(i / count);
    const h = i === 0 ? maxH : maxH * (0.22 + 0.5 * Math.abs(Math.sin(i * 1.7 + seed)));
    const rad = Math.max(0.7, h * 0.095);
    const lean: Vec3 = [Math.sin(a) * 0.2 * Math.min(1, i), a, -Math.cos(a) * 0.2 * Math.min(1, i)];
    k.cyl(rad * 0.74, rad, h * 0.8, 6, color, [Math.cos(a) * r, h * 0.36, Math.sin(a) * r], lean);
    k.add(new THREE.ConeGeometry(rad * 0.74, h * 0.24, 6), glowColor, [Math.cos(a) * r + Math.sin(-lean[2]) * h * 0.52, h * 0.86, Math.sin(a) * r + Math.sin(lean[0]) * h * 0.52], lean, i % 3 === 0);
  }
  k.block(0, 0, maxH * 0.09, maxH * 0.09, -4, maxH * 0.9);
}

/** Ancient tree with a bent trunk and layered cloud-shaped canopies. */
function ancientTree(k: PartKit, height: number, bark: number, leaves: readonly number[], spread: number): void {
  const trunk = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -2, 0),
    new THREE.Vector3(height * 0.05, height * 0.22, height * 0.02),
    new THREE.Vector3(-height * 0.05, height * 0.48, -height * 0.03),
    new THREE.Vector3(height * 0.08, height * 0.78, 0),
  ]);
  const tube = new THREE.TubeGeometry(trunk, 22, 1, 10);
  const p = tube.attributes.position as THREE.BufferAttribute;
  const uv = tube.attributes.uv as THREE.BufferAttribute;
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i);
    trunk.getPointAt(Math.min(1, t), c);
    const r = height * (0.062 * (1 - t) ** 1.3 + 0.014) * (1 + 0.16 * Math.sin(uv.getY(i) * Math.PI * 10));
    v.fromBufferAttribute(p, i).sub(c).setLength(r + (t < 0.04 ? height * 0.03 : 0)).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  k.add(tube, bark, [0, 0, 0]);
  const pads = 13;
  for (let i = 0; i < pads; i++) {
    const t = 0.42 + (i / (pads - 1)) * 0.58;
    const a = i * 2.399;
    const reach = i === pads - 1 ? 0 : spread * (1.15 - t) * 1.3;
    const from = trunk.getPoint(Math.min(1, t * 0.98));
    const at = new THREE.Vector3(from.x + Math.cos(a) * reach, height * (0.36 + t * 0.62), from.z + Math.sin(a) * reach);
    if (reach > 0) {
      const branch = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, from.clone().lerp(at, 0.5).setY(from.y), at), 6, height * 0.011, 6);
      k.add(branch, bark, [0, 0, 0]);
    }
    const r = height * (0.2 - 0.07 * t);
    const pad = new THREE.IcosahedronGeometry(r, 3);
    const q = pad.attributes.position as THREE.BufferAttribute;
    for (let j = 0; j < q.count; j++) {
      v.fromBufferAttribute(q, j);
      const n = 1 + 0.16 * Math.sin(v.x * 1.1 + i) * Math.cos(v.z * 1.3 - i) + 0.08 * Math.sin(v.x * 2.9 + v.z * 3.3);
      q.setXYZ(j, v.x * n * 1.15, Math.max(v.y, -r * 0.35) * n * 0.46, v.z * n * 1.15);
    }
    k.add(pad, leaves[i % leaves.length], [at.x, at.y, at.z], [0.06 * Math.sin(a), a, 0.06 * Math.cos(a)]);
  }
}

function gate(k: PartKit, span: number, height: number, stone: number, roof: number, broken: boolean): void {
  for (const s of [-1, 1]) {
    const h = broken && s > 0 ? height * 0.62 : height;
    k.box(3.4, h + 5, 3.4, stone, [s * span, h / 2 - 2.5, 0]);
    k.box(5, 1.2, 5, stone, [s * span, 0.6, 0]);
    k.box(4.2, 0.8, 4.2, roof, [s * span, h * 0.7, 0]);
    k.block(s * span, 0, 1.8, 1.8, -4, h);
  }
  if (broken) {
    k.box(span * 1.1, 2.4, 2.8, stone, [-span * 0.42, height - 1, 0], [0, 0, -0.06]);
    k.box(span * 0.95, 2.4, 2.8, stone, [span * 0.55, 1.4, 5], [0.12, 0.5, 0.18]);
    k.block(span * 0.55, 5, span * 0.42, 2.2, -2, 2.6);
  } else {
    k.box(span * 2.5, 2, 2.6, stone, [0, height - 3, 0]);
    k.box(span * 2.8, 1.4, 3, roof, [0, height, 0]);
    k.add(createCurvedRoof(span * 1.5, 5, span * 0.6).scale(1, 1, 0.34), roof, [0, height + 0.6, 0]);
  }
}

const PREFABS: Record<LandmarkPrefabId, (k: PartKit) => void> = {
  sword_pagoda: (k) => {
    const top = pagoda(k, { tiers: 9, baseHalf: 6.2, tierHeight: 5.4, taper: 0.9, wall: 0xd9cdb4, pillar: 0x8c2f24, roof: 0x2f6f73, trim: 0x8f8877, window: 0xffd58a });
    sword(k, 13, 0xcfe4ec, 0x7dd3fc, 0xd9a93b, [0, top + 4, 0], [0, 0, 0]);
  },
  elder_pine: (k) => {
    ancientTree(k, 46, 0x5a4334, [0x2f5d3a, 0x3b7046, 0x275033], 19);
    k.glb('PhBoulder01', 6, [7, -0.8, 4]).glb('PhRockMoss01', 4, [-7, -0.5, -4]);
    k.cyl(13, 14.5, 3, 20, 0x7d776a, [0, -1.2, 0]).block(0, 0, 2.6, 2.6, 0, 30);
  },
  giant_sword: (k) => {
    sword(k, 54, 0x9fb7c4, 0x7dd3fc, 0xc9972f, [0, -6, 0], [0.05, 0.4, -0.09]);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      k.add(new THREE.DodecahedronGeometry(2.2 + (i % 3)), 0x77756c, [Math.cos(a) * 6.4, 0.2, Math.sin(a) * 6.4], [a, i, 0]);
    }
    k.block(0, 0, 4.4, 4.4, -4, 38);
  },
  jade_pagoda: (k) => {
    pagoda(k, { tiers: 7, baseHalf: 6, tierHeight: 5.8, taper: 0.88, wall: 0xb9cdb0, pillar: 0x35543c, roof: 0x1f6b4f, trim: 0x64725e, window: 0xc9ffd8 });
  },
  bamboo_gate: (k) => {
    gate(k, 11, 25, 0x6d7a5e, 0x23533c, false);
    k.box(13, 3, 0.4, 0xa7f3d0, [0, 18.6, 0], undefined, true);
    for (const s of [-1, 1]) k.glb('OutterLamp', 7, [s * 17, 0, 4]);
  },
  sunken_bell: (k) => {
    const prof = [[5.4, 0], [5, 0.7], [4.4, 2], [4, 6], [3.7, 9], [2.8, 11], [1.2, 12], [0, 12.2]].map(([r, y]) => new THREE.Vector2(r * 1.5, y * 1.5));
    k.add(new THREE.LatheGeometry(prof, 28), 0x4c6b58, [0, -4.4, 0], [0.32, 0, 0.42]);
    k.add(new THREE.TorusGeometry(7, 0.5, 8, 28), 0xb08d3a, [-0.7, -0.6, 0.6], [Math.PI / 2 + 0.32, 0, 0.42]);
    gate(k, 13, 30, 0x5d6558, 0x3f5a48, true);
    k.cyl(17, 18, 3, 28, 0x6d7466, [0, -1.4, 0]).block(-2, 1, 5, 5, -3, 11);
  },
  moon_pavilion: (k) => {
    const top = pagoda(k, { tiers: 4, baseHalf: 8, tierHeight: 7.2, taper: 0.82, wall: 0xf0dcd4, pillar: 0x9b2f3f, roof: 0x7a3b57, trim: 0xa99a8c, window: 0xffd3e2 });
    k.add(new THREE.TorusGeometry(8.5, 0.6, 10, 48), 0xfff0c2, [0, top + 9, 0], undefined, true);
  },
  great_sakura: (k) => {
    ancientTree(k, 38, 0x4d3530, [0xf3b3c6, 0xe895b0, 0xf9cbd6], 17);
    k.cyl(12, 14, 3, 24, 0x8d8172, [0, -1.1, 0]);
    for (let i = 0; i < 8; i++) k.box(1.2, 2.6, 1.2, 0xd9cbb8, [Math.cos(i * 0.785) * 12, 1.4, Math.sin(i * 0.785) * 12]);
    k.block(0, 0, 2.2, 2.2, 0, 25);
  },
  fox_shrine: (k) => {
    for (let i = 0; i < 4; i++) k.box(22 - i * 4, 2, 22 - i * 4, i % 2 ? 0xcdbfae : 0xb4a594, [0, i * 1.7 - 0.6, 0]);
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.24;
      const h = 27 - Math.abs(i - 4) * 1.5;
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 5, -3), new THREE.Vector3(Math.sin(a) * h * 0.25, 5 + h * 0.6, -9), new THREE.Vector3(Math.sin(a) * h, 5 + Math.cos(a) * h, -1));
      const g = new THREE.TubeGeometry(curve, 14, 1.25, 8);
      k.add(g, 0xf6ece2, [0, 0, 0]);
      const tip = curve.getPoint(1);
      k.add(new THREE.SphereGeometry(1.7, 10, 8), 0xffb4d0, [tip.x, tip.y, tip.z], undefined, true);
    }
    k.add(createCurvedRoof(6, 4, 1.4), 0x9b2f3f, [0, 10.6, 2]);
    k.box(6, 5, 5, 0xeadfce, [0, 8, 2]);
    for (const s of [-1, 1]) k.box(0.9, 5.4, 0.9, 0xb23a3a, [s * 3.8, 8, 5.4]);
    k.block(0, 0, 11, 11, -4, 1.4).block(0, 0, 7, 7, 1, 5.6).block(0, 2, 3.2, 3, 5, 14);
  },
  ice_spire: (k) => crystals(k, 13, 58, 17, 0xa9cfe6, 0xe0f6ff, 0.6),
  frost_pagoda: (k) => {
    pagoda(k, { tiers: 7, baseHalf: 6.2, tierHeight: 5.6, taper: 0.88, wall: 0xe4ecf2, pillar: 0x4a6b8a, roof: 0x7fa3c0, trim: 0x9db0bf, window: 0xbfe9ff });
  },
  frozen_dragon: (k) => {
    k.glb('Dragon', 24, [0, -3.5, 0]);
    crystals(k, 9, 20, 13, 0xb8dcef, 0xe8faff, 2.1);
    k.cyl(12, 13.5, 4, 18, 0x8fa9bb, [0, -1, 0]).block(0, 0, 6, 6, -3, 20);
  },
  magma_forge: (k) => {
    const prof = [[0, 0], [6, 0.6], [9.6, 4], [10.6, 9], [9.6, 13], [10.4, 14.4], [9.4, 14.4], [8.8, 13]].map(([r, y]) => new THREE.Vector2(r, y));
    k.add(new THREE.LatheGeometry(prof, 28), 0x4a3630, [0, 7, 0]);
    k.cyl(8.9, 8.9, 0.6, 28, 0xff7a1f, [0, 19.6, 0], undefined, true);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      k.cyl(1.7, 1, 13, 8, 0x3a2a26, [Math.cos(a) * 8, 3.4, Math.sin(a) * 8], [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16]);
      k.box(2.6, 4.6, 0.5, 0xff9a3c, [Math.cos(a + 0.5) * 10.4, 15, Math.sin(a + 0.5) * 10.4], [0, -a - 0.5 + Math.PI / 2, 0], true);
    }
    for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(3, 0.8, 8, 18), 0x6b4a35, [s * 11.6, 21, 0], [0, 0, 0]);
    k.cyl(0.2, 3.4, 26, 10, 0xffb45e, [0, 32, 0], undefined, true);
    k.block(0, 0, 8.4, 8.4, 0, 21);
  },
  obsidian_spire: (k) => crystals(k, 11, 54, 15, 0x2a2226, 0xff6a2a, 3.3),
  broken_gate: (k) => {
    gate(k, 14, 36, 0x4b3a36, 0x2e2523, true);
    for (const s of [-1, 1]) k.box(0.7, 15, 3.6, 0xff7a2a, [s * 14, 12, 0], undefined, true);
  },
  thunder_pillar: (k) => {
    let y = 0;
    for (let i = 0; i < 6; i++) {
      const r = 4.6 - i * 0.5;
      k.cyl(r * 0.86, r, 7, 8, i % 2 ? 0x4c4a6e : 0x5c5984, [0, y + 3.5, 0], [0, i * 0.3, 0]);
      k.cyl(r * 0.62, r * 0.62, 1.4, 8, 0xc4a5ff, [0, y + 7.6, 0], undefined, true);
      k.add(new THREE.TorusGeometry(r * 1.7, 0.24, 6, 28), 0xb79bff, [0, y + 7.6, 0], [Math.PI / 2 + 0.12 * (i % 2 ? 1 : -1), 0, 0], true);
      y += 8.4;
    }
    k.add(new THREE.OctahedronGeometry(3), 0xe4d6ff, [0, y + 4, 0], undefined, true);
    k.cyl(9, 10.5, 4, 8, 0x45435f, [0, -1.2, 0]).block(0, 0, 4, 4, -3, 48);
  },
  storm_pagoda: (k) => {
    pagoda(k, { tiers: 6, baseHalf: 6.4, tierHeight: 6, taper: 0.88, wall: 0x8683a3, pillar: 0x3a3658, roof: 0x3d3a66, trim: 0x5f5c78, window: 0xc4a5ff });
    k.box(5, 4, 5, 0x6c698c, [11, 0.6, 5], [0.4, 0.5, 0.3]);
  },
  fallen_sword: (k) => {
    sword(k, 62, 0x7c7a94, 0xb79bff, 0x8f7a4a, [-6, -8, 0], [0.1, 0.3, -0.62]);
    k.add(new THREE.TorusGeometry(11, 2.6, 7, 20), 0x55536a, [0, -0.6, 0], [Math.PI / 2, 0, 0]);
    k.block(3, 0, 4, 4, -3, 16);
  },
};

export function buildLandmark(assets: AssetLibrary, prefab: LandmarkPrefabId): LandmarkBuild {
  const kit = new PartKit();
  PREFABS[prefab](kit);
  return kit.build(assets);
}
