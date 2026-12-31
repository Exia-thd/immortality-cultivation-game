import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SceneryModelKey } from '../../data/assetManifest';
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

  /** Takes over the shapes of another kit, moved as one piece. Solids and models stay with the caller. */
  absorb(other: PartKit, move: THREE.Matrix4): this {
    for (const g of other.solid) this.solid.push(g.applyMatrix4(move));
    for (const g of other.lit) this.lit.push(g.applyMatrix4(move));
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

export function pagoda(k: PartKit, s: PagodaStyle, origin: Vec3 = [0, 0, 0]): number {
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

export function sword(k: PartKit, length: number, blade: number, edge: number, gold: number, pos: Vec3, tilt: Vec3): void {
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

export function crystals(k: PartKit, count: number, maxH: number, spread: number, color: number, glowColor: number, seed: number): void {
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
export function ancientTree(k: PartKit, height: number, bark: number, leaves: readonly number[], spread: number): void {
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

export function gate(k: PartKit, span: number, height: number, stone: number, roof: number, broken: boolean): void {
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
