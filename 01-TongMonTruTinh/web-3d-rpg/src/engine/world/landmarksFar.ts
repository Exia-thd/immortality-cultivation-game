import * as THREE from 'three';
import type { LandmarkPrefabId } from '../../data/zones/types';
import { ancientTree, createCurvedRoof, crystals, gate, pagoda, PartKit } from './landmarkParts';

type Vec3 = readonly [number, number, number];
type Profile = ReadonlyArray<readonly [radius: number, y: number]>;

const lathe = (profile: Profile, seg = 28): THREE.BufferGeometry =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const ring = (r: number, thick: number, seg = 40): THREE.BufferGeometry => new THREE.TorusGeometry(r, thick, 8, seg);
const ball = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 20, 14);
const curve = (points: ReadonlyArray<Vec3>, r: number, seg = 16): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 7);

/** A branch that thins out towards a rounded tip. */
function limb(k: PartKit, points: ReadonlyArray<Vec3>, r: number, color: number): void {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(path, 18, r, 8);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const s = 1 - uv.getX(i) * 0.6;
    path.getPointAt(Math.min(1, uv.getX(i)), c);
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * s, c.y + (p.getY(i) - c.y) * s, c.z + (p.getZ(i) - c.z) * s);
  }
  k.add(g, color, [0, 0, 0]).add(ball(r * 0.52), color, points[points.length - 1]);
}

/** A cupped petal that stands at the origin and opens outwards along +z. */
function petal(length: number, width: number, open: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 12, 10);
  g.scale(width * 0.5, length * 0.5, width * 0.13);
  g.translate(0, length * 0.46, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = p.getY(i) / length;
    p.setZ(i, p.getZ(i) + Math.sin(k * Math.PI) * length * 0.16 - k * k * length * 0.1);
  }
  g.rotateX(open);
  return g;
}

export function bloom(k: PartKit, y: number, rings: ReadonlyArray<readonly [count: number, length: number, open: number, color: number]>, r0: number): void {
  rings.forEach(([count, length, open, color], n) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + n * 0.5) / count) * Math.PI * 2;
      k.add(petal(length, length * 0.5, open), color, [Math.sin(a) * r0, y, Math.cos(a) * r0], [0, a, 0]);
    }
  });
}

/** Square terraces stepping up; returns the height of the top. */
function terraces(k: PartKit, steps: number, half: number, rise: number, colors: readonly number[], shrink = 0.8): number {
  let h = half;
  for (let i = 0; i < steps; i++) {
    const bottom = i === 0 ? -5 : i * rise;
    k.box(h * 2, (i + 1) * rise - bottom, h * 2, colors[i % colors.length], [0, ((i + 1) * rise + bottom) / 2, 0]);
    k.block(0, 0, h, h, bottom, (i + 1) * rise);
    h *= shrink;
  }
  return steps * rise;
}

export function mushroom(k: PartKit, x: number, z: number, h: number, cap: number, stem: number, colors: { cap: number; spot: number; stem: number }): void {
  k.add(curve([[x, -2, z], [x + h * 0.06, h * 0.4, z], [x, h * 0.92, z]], stem), colors.stem, [0, 0, 0]);
  k.add(lathe([[cap * 0.2, -cap * 0.12], [cap, -cap * 0.06], [cap * 0.98, cap * 0.1], [cap * 0.72, cap * 0.42], [cap * 0.34, cap * 0.6], [0, cap * 0.64]]), colors.cap, [x, h * 0.92, z]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399;
    const r = cap * (0.25 + 0.6 * ((i * 0.37) % 1));
    const up = cap * 0.62 * Math.sqrt(Math.max(0, 1 - (r / cap) ** 2));
    const spot = ball(cap * 0.1);
    spot.scale(1, 0.4, 1);
    k.add(spot, colors.spot, [x + Math.cos(a) * r, h * 0.92 + up, z + Math.sin(a) * r], undefined, true);
  }
  k.block(x, z, stem * 1.3, stem * 1.3, -3, h * 0.9);
}

export const FAR_PREFABS = {
  giant_lotus: (k) => {
    k.add(curve([[0, -4, 0], [1.6, 6, 0.6], [0, 15, 0]], 1.3), 0x4f7f4a, [0, 0, 0]);
    bloom(k, 14, [[9, 19, 1.02, 0xf7a9c8], [8, 17, 0.66, 0xfbc4da], [6, 14, 0.3, 0xffe3ee]], 2.2);
    k.cyl(3.2, 2, 3.4, 18, 0xe9c95a, [0, 17, 0]);
    k.add(ball(1.5), 0xfff0b0, [0, 20.4, 0], undefined, true);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const leaf = new THREE.CylinderGeometry(6 - (i % 3), 5.4 - (i % 3), 0.5, 22, 1, false, 0.25, Math.PI * 1.9);
      k.add(leaf, i % 2 ? 0x3f7a4c : 0x55915a, [Math.cos(a) * 15, 0.7 + (i % 3) * 0.8, Math.sin(a) * 15], [0.06, a, 0.05]);
    }
    k.block(0, 0, 1.6, 1.6, -4, 14);
  },
  great_maple: (k) => {
    ancientTree(k, 44, 0x4a3026, [0xd9481f, 0xe8742a, 0xc4301c, 0xf0a03a], 20);
    k.cyl(13, 15, 3, 24, 0x8a7a68, [0, -1.1, 0]);
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628;
      k.box(0.24, 3.4, 0.24, 0x5a3a28, [Math.cos(a) * 12.6, 2, Math.sin(a) * 12.6]);
      k.box(1, 1.3, 1, 0xffc070, [Math.cos(a) * 12.6, 4, Math.sin(a) * 12.6], [0, a, 0], true);
    }
    k.block(0, 0, 2.6, 2.6, 0, 28);
  },
  autumn_pagoda: (k) => {
    pagoda(k, { tiers: 5, baseHalf: 7.4, tierHeight: 6.8, taper: 0.85, wall: 0xe8d6b4, pillar: 0x6b2d1c, roof: 0xa8481f, trim: 0x8b7a66, window: 0xffc46b });
    for (const s of [-1, 1]) {
      k.box(0.5, 9, 0.5, 0x5a2d1e, [s * 14, 4.5, 6]);
      k.box(2.2, 6, 0.14, 0xc8501f, [s * 14, 5.6, 6.5]);
    }
  },
  giant_mushroom: (k) => {
    const c = { cap: 0x7c3f9e, spot: 0x9dffb0, stem: 0xd8cbb4 };
    mushroom(k, 0, 0, 34, 17, 3.1, c);
    mushroom(k, 13, 8, 15, 8, 1.5, { ...c, cap: 0x9a4a86 });
    mushroom(k, -12, 10, 11, 6.4, 1.2, { ...c, cap: 0x5c4ba8 });
    mushroom(k, -9, -13, 19, 9, 1.7, c);
    mushroom(k, 11, -12, 8, 5, 0.9, { ...c, cap: 0xa85a78 });
  },
  jungle_temple: (k) => {
    const top = terraces(k, 5, 15, 3.6, [0x6f7a5c, 0x5f6b50], 0.8);
    k.box(4.4, top + 3, 2.2, 0x7d876a, [0, (top + 3) / 2 - 3.4, 11.6], [-0.62, 0, 0]);
    k.box(8, 6, 7, 0x68735a, [0, top + 3, 0]);
    k.box(2.6, 4, 0.3, 0xa6ff8a, [0, top + 2.2, 3.55], undefined, true);
    k.box(10, 1.2, 9, 0x4e5a42, [0, top + 6.5, 0]);
    for (const s of [-1, 1]) {
      k.cyl(1.3, 1.6, 9, 8, 0x59654c, [s * 17, 3, 15]);
      k.add(ball(1.4), 0xa6ff8a, [s * 17, 8.6, 15], undefined, true);
      k.add(curve([[s * 4, top + 7, 3], [s * 8, top - 2, 9], [s * 11, 4, 13], [s * 15, 0, 12]], 0.5), 0x3f6a34, [0, 0, 0]);
    }
    k.block(0, 0, 4, 3.5, top, top + 7);
  },
  sand_ziggurat: (k) => {
    const top = terraces(k, 7, 19, 3.4, [0xd9b26a, 0xc99c55], 0.83);
    k.box(5, top + 4, 2.4, 0xe6c588, [0, (top + 4) / 2 - 3.4, 13.4], [-0.6, 0, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.7, 0.8, 7, 8, 0xe9d3a2, [x * 3.2, top + 3.5, z * 3.2]);
    k.add(new THREE.ConeGeometry(6.4, 5, 4), 0xf0c24b, [0, top + 9.4, 0], [0, Math.PI / 4, 0]);
    k.add(new THREE.OctahedronGeometry(1.6), 0x7fe6e0, [0, top + 3.6, 0], undefined, true);
    for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(1.8, 17, 4), 0xcaa562, [s * 23, 7, 18], [0, 0.78, 0]);
  },
  stone_colossus: (k) => {
    const rock = 0xb08d5e;
    const dark = 0x93734a;
    k.box(26, 6, 20, dark, [0, -0.4, 0]);
    for (const s of [-1, 1]) {
      k.box(6, 7, 15, rock, [s * 5, 6, 4]);
      k.box(5.4, 9, 5.4, dark, [s * 5, 3, 10]);
      k.box(4.8, 16, 5.4, rock, [s * 11, 17, 0], [0.1, 0, s * 0.07]);
      k.box(4.6, 4.6, 12, dark, [s * 9.4, 10.4, 5], [0, -s * 0.2, 0]);
    }
    k.box(16, 17, 9, rock, [0, 17, -2]);
    k.box(19, 5, 10, dark, [0, 24.6, -2]);
    k.cyl(3.4, 3.8, 3, 8, rock, [0, 28, -1]);
    k.box(8.4, 9.6, 8.6, rock, [0, 33.6, -0.6]);
    k.box(10.4, 2, 10, dark, [0, 38.8, -0.6]);
    k.box(1.2, 3.4, 1.4, dark, [0, 33.4, 4]);
    for (const s of [-1, 1]) k.box(2, 0.7, 0.4, 0xffd27a, [s * 2.2, 35, 3.85], undefined, true);
    k.block(0, 0, 13, 10, -4, 2.6).block(0, 2, 8.5, 9, 2, 10).block(0, -1, 12, 5, 9, 39);
  },
  ship_wreck: (k) => {
    const wood = 0x5b4433;
    const hull = new THREE.CylinderGeometry(7, 7, 38, 18, 8, true, Math.PI / 2, Math.PI);
    hull.rotateX(-Math.PI / 2);
    const p = hull.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i) / 19;
      const s = Math.sqrt(Math.max(0.03, 1 - Math.abs(z) ** 2.6));
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * (0.6 + 0.4 * s) + z * z * 5, p.getZ(i));
    }
    k.add(hull, wood, [0, 6, 0], [0.08, 0, 0.24]);
    k.box(11, 0.5, 26, 0x755a42, [0, 6.2, 0], [0.08, 0, 0.24]);
    k.box(8.4, 5.4, 7, 0x6a4f39, [-0.6, 10, -12], [0.08, 0, 0.24]);
    k.add(createCurvedRoof(6.4, 3.2, 1.6), 0x3f6a72, [-1.2, 13, -12], [0.08, 0, 0.24]);
    k.cyl(0.4, 0.8, 30, 8, wood, [-3.4, 20, 1], [0.08, 0, 0.24]);
    k.cyl(0.3, 0.3, 15, 6, wood, [-6, 28, 1.4], [0, 0, Math.PI / 2 + 0.24]);
    k.box(11, 9, 0.12, 0xcfc4a4, [-5, 23, 1.6], [0.1, 0.05, 0.24]);
    k.cyl(0.4, 0.6, 9, 8, wood, [0.6, 9.4, 10], [0.5, 0, 0.5]);
    for (let i = 0; i < 6; i++) k.add(new THREE.DodecahedronGeometry(1.8 + (i % 3)), 0x6d7a7c, [Math.cos(i * 1.05) * 11, -0.2, Math.sin(i * 1.05) * 16], [i, i * 2, 0]);
    k.add(ball(0.9), 0x8ff0ff, [0.4, 9, -7.6], undefined, true);
    k.block(0, 0, 6, 16, -3, 6.6).block(-0.8, -12, 4.4, 3.8, 6, 15);
  },
  sea_pagoda: (k) => {
    pagoda(k, { tiers: 6, baseHalf: 6.8, tierHeight: 6, taper: 0.87, wall: 0xdbe8e4, pillar: 0x1f5d78, roof: 0x1f7f92, trim: 0x8fa7a4, window: 0x9ff3ff });
    for (const s of [-1, 1]) k.add(curve([[s * 11, -1, 11], [s * 13, 7, 8], [s * 11, 14, 11], [s * 15, 19, 13]], 0.9), 0xe58a7a, [0, 0, 0]);
  },
  beacon_tower: (k) => {
    k.add(lathe([[9, -4], [8.6, 2], [6.2, 5], [4.6, 30], [6.2, 32], [6.2, 34], [3.6, 34]]), 0xe9e2d0, [0, 0, 0]);
    for (const y of [10, 18, 26]) k.cyl(5.9 - y * 0.05, 6 - y * 0.05, 1.5, 28, 0x2f6f86, [0, y, 0]);
    k.cyl(2.7, 2.7, 5, 14, 0xffe08a, [0, 36.6, 0], undefined, true);
    for (let i = 0; i < 8; i++) k.cyl(0.24, 0.24, 5.6, 6, 0x6a4a30, [Math.cos(i * 0.785) * 4, 36.8, Math.sin(i * 0.785) * 4]);
    k.add(createCurvedRoof(6.4, 5, 0.4), 0x2f6f86, [0, 39.4, 0]);
    k.block(0, 0, 5.4, 5.4, -4, 34);
  },
  coral_tower: (k) => {
    const tones = [0xf2797b, 0xf49a6c, 0xd95f97];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.399;
      const r = i === 0 ? 0 : 4 + (i % 4) * 2.4;
      const h = i === 0 ? 42 : 16 + ((i * 7) % 17);
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      limb(k, [[x * 0.5, -3, z * 0.5], [x * 1.1, h * 0.35, z * 0.9], [x * 0.9, h * 0.7, z * 1.4], [x * 1.7, h, z * 1.5]], i === 0 ? 3 : 1.6, tones[i % 3]);
      for (let b = 0; b < 4; b++) {
        const y = h * (0.4 + b * 0.16);
        const d = a + b * 1.9;
        const len = h * 0.2;
        const bx = x * 1.05;
        const bz = z * 1.15;
        const tip: Vec3 = [bx + Math.cos(d) * len, y + len * 0.95, bz + Math.sin(d) * len];
        limb(k, [[bx, y, bz], [bx + Math.cos(d) * len * 0.7, y + len * 0.3, bz + Math.sin(d) * len * 0.7], tip], 0.9, tones[(i + b) % 3]);
        k.add(ball(0.62), 0xffd9e8, tip, undefined, b % 2 === 0);
      }
    }
    k.cyl(12, 14, 3, 18, 0x9a8f98, [0, -1.2, 0]).block(0, 0, 3, 3, -3, 34);
  },
  giant_shell: (k) => {
    // Two scallop halves hinged at the back, a pearl between them.
    const half = (tilt: number, color: number): void => {
      for (let i = 0; i < 11; i++) {
        const a = (i / 10 - 0.5) * 2.2;
        const rib = new THREE.SphereGeometry(1, 10, 8);
        rib.scale(2.6, 0.9, 11);
        rib.translate(0, 0, 10.4);
        rib.rotateY(a);
        rib.rotateX(tilt);
        k.add(rib, i % 2 ? color : 0xf2dfe0, [0, 3, -9]);
      }
    };
    half(0.06, 0xd8a7bd);
    half(-0.86, 0xc98fb0);
    k.add(ball(4.6), 0xfff6ea, [0, 8, 2.4], undefined, true);
    k.cyl(13, 15, 4, 20, 0xb9b09a, [0, -1.4, 0]).block(0, 1, 10, 10, -3, 4.4).block(0, 2.4, 3.6, 3.6, 4, 12.4);
  },
  blood_moon: (k) => {
    const top = terraces(k, 3, 11, 2, [0x3a2024, 0x4b2a2c], 0.76);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      k.add(curve([[x * 13, -1, z * 13], [x * 14.5, 10, z * 14.5], [x * 10, 21, z * 10], [x * 4, 26, z * 4]], 1), 0x2a1518, [0, 0, 0]);
      k.block(x * 13.6, z * 13.6, 1.2, 1.2, -2, 14);
    }
    k.add(new THREE.SphereGeometry(8.4, 32, 22), 0xe0322c, [0, 35, 0], undefined, true);
    k.add(ring(12, 0.5, 60), 0xff8a6a, [0, 35, 0], [1.2, 0.3, 0], true);
    k.cyl(0.5, 1.6, 20, 8, 0xff5a48, [0, top + 9, 0], undefined, true);
  },
  bone_gate: (k) => {
    const bone = 0xe6dcc6;
    for (const s of [-1, 1]) {
      k.add(curve([[s * 9, -4, 0], [s * 16, 9, 0], [s * 14, 23, 0], [s * 3, 33, 0]], 1.9, 24), bone, [0, 0, 0]);
      for (let i = 0; i < 5; i++) {
        const y = 5 + i * 5;
        const x = s * (14.4 - Math.abs(i - 2) * 1.2);
        k.add(curve([[x, y, 0], [x + s * 3, y + 2.6, 3], [x + s * 2, y + 6, 6.4]], 0.6, 8), bone, [0, 0, 0]);
      }
      k.block(s * 13.4, 0, 2.8, 2.4, -4, 26);
      k.add(ball(0.9), 0xff5a3c, [s * 1.7, 34.4, 3.9], undefined, true);
      k.add(new THREE.ConeGeometry(1.2, 9, 8), bone, [s * 4.6, 40, 0], [0, 0, -s * 0.5]);
    }
    const skull = ball(4.6);
    skull.scale(1, 0.92, 1.05);
    k.add(skull, bone, [0, 34.6, 0]);
    k.box(5, 3.4, 5, bone, [0, 30, 1.6]);
    for (let i = 0; i < 5; i++) k.box(0.6, 1.4, 0.4, 0x4a4038, [(i - 2) * 0.95, 29.4, 4.2]);
  },
  soul_lantern: (k) => {
    k.cyl(9, 11, 4, 8, 0x3c4552, [0, -0.6, 0]).block(0, 0, 9, 9, -4, 1.4);
    k.cyl(1.2, 2.2, 15, 8, 0x4a5563, [0, 8.6, 0]).block(0, 0, 2, 2, 1, 16);
    k.cyl(6.6, 3.4, 2.4, 8, 0x3c4552, [0, 17, 0]);
    k.cyl(4.2, 4.2, 9, 8, 0x7dffd0, [0, 22.6, 0], undefined, true);
    for (let i = 0; i < 8; i++) k.cyl(0.35, 0.35, 9.4, 6, 0x2c333d, [Math.cos(i * 0.785) * 4.7, 22.6, Math.sin(i * 0.785) * 4.7]);
    k.add(createCurvedRoof(9.4, 6.4, 1), 0x2f3a49, [0, 27, 0]);
    k.add(ball(1.4), 0x7dffd0, [0, 34.4, 0], undefined, true);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236;
      k.box(0.9, 1.4, 0.9, 0xa6ffe2, [Math.cos(a) * (15 + (i % 3) * 2), 5 + ((i * 5) % 9), Math.sin(a) * (15 + (i % 3) * 2)], [0, a, 0], true);
    }
  },
  nether_pagoda: (k) => {
    pagoda(k, { tiers: 8, baseHalf: 6.4, tierHeight: 5.6, taper: 0.89, wall: 0x4a4f62, pillar: 0x20222e, roof: 0x272c3e, trim: 0x3b4152, window: 0x7dffd0 });
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + 0.78;
      k.add(curve([[Math.cos(a) * 9, 30, Math.sin(a) * 9], [Math.cos(a) * 13, 17, Math.sin(a) * 13], [Math.cos(a) * 19, 0, Math.sin(a) * 19]], 0.3), 0x20222e, [0, 0, 0]);
    }
  },
  crystal_crown: (k) => {
    crystals(k, 5, 30, 6, 0xb79af0, 0xf1e6ff, 0.4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const h = i % 3 === 0 ? 27 : 16;
      const lean: Vec3 = [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3];
      const at = (r: number, y: number): Vec3 => [Math.cos(a) * r, y, Math.sin(a) * r];
      k.cyl(1.7, 2.2, h, 6, i % 2 ? 0x8fb8f2 : 0xc79af0, at(16 + h * 0.13, h * 0.44), lean);
      k.add(new THREE.ConeGeometry(1.7, h * 0.3, 6), 0xf1e6ff, at(16 + h * 0.31, h * 1.05), lean, i % 3 === 0);
      k.block(Math.cos(a) * 16.6, Math.sin(a) * 16.6, 1.9, 1.9, -3, h * 0.6);
    }
  },
  prism_gate: (k) => {
    for (const s of [-1, 1]) {
      k.cyl(2.2, 3.2, 32, 6, 0xa9c4f5, [s * 12, 13, 0], [0, 0, s * 0.05]);
      k.add(new THREE.ConeGeometry(2.2, 8, 6), 0xe9f1ff, [s * 11, 33, 0], [0, 0, s * 0.05], true);
      k.block(s * 12, 0, 2.9, 2.9, -4, 30);
      for (let i = 0; i < 4; i++) k.cyl(0.3, 1.3, 8 + i, 6, 0xcaa8f4, [s * (12 + (i - 1.5) * 2.4), 2.6, (i % 2 ? 1 : -1) * 3.2], [(i % 2 ? 1 : -1) * 0.3, 0, -s * (i - 1.5) * 0.16]);
    }
    k.add(new THREE.TorusGeometry(11.4, 1.3, 3, 24, Math.PI), 0xb79af0, [0, 24, 0]);
    [0xff8fa8, 0xffd08a, 0xc8ff9a, 0x8fe6ff, 0xb79aff].forEach((c, i) => k.add(new THREE.TorusGeometry(9.6 - i * 0.85, 0.24, 5, 36, Math.PI), c, [0, 24, 0], undefined, true));
  },
  golden_stairway: (k) => {
    // Straight flights between paired columns, ending at an empty throne-high doorway.
    for (let i = 0; i < 24; i++) k.box(7.6 - i * 0.12, 0.5 + i * 0.5 + 3, 0.95, i % 6 === 5 ? 0xd9a83c : 0xf2ead6, [0, (0.5 + i * 0.5 - 3) / 2, 11 - i * 0.92]);
    for (let i = 0; i < 24; i++) k.block(0, 11 - i * 0.92, 3.4, 0.5, -3, 0.5 + i * 0.5);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = 9 - i * 6;
        k.cyl(0.5, 0.62, 13 + i * 2, 12, 0xfaf4e4, [s * 5.4, 5 + i, z]).box(1.7, 0.5, 1.7, 0xd9a83c, [s * 5.4, 11.7 + i * 2, z]);
        k.add(new THREE.SphereGeometry(0.55, 12, 10), 0xfff0b0, [s * 5.4, 12.6 + i * 2, z], undefined, true).block(s * 5.4, z, 0.6, 0.6, -3, 11.5 + i * 2);
      }
      k.box(0.9, 8, 0.9, 0xd9a83c, [s * 2.4, 16, -11]);
    }
    k.box(6.8, 0.9, 1.2, 0xd9a83c, [0, 20.2, -11]).box(3.8, 7.4, 0.12, 0xfff6cf, [0, 16, -11], undefined, true);
  },
  cloud_stairs: (k) => {
    for (let i = 0; i < 26; i++) {
      const a = i * 0.34;
      const y = i * 1.5 - 0.4;
      const [x, z] = [Math.cos(a) * 9.4, Math.sin(a) * 9.4];
      k.box(6.4, 0.7, 3.4, i % 2 ? 0xf3efe2 : 0xe2dccb, [x, y, z], [0, -a, 0]);
      k.block(x, z, 2.2, 2.2, y - 0.5, y + 0.35);
      if (i % 5 === 2) k.box(0.7, 1.4, 0.7, 0xffe7a6, [Math.cos(a) * 12, y + 1, Math.sin(a) * 12], [0, -a, 0], true);
    }
    k.cyl(2.2, 3.4, 42, 12, 0xd8d2c4, [0, 17, 0]).block(0, 0, 2.8, 2.8, -4, 38);
    for (let i = 0; i < 9; i++) {
      const puff = ball(4.4 - (i % 3) * 0.8);
      puff.scale(1.4, 0.5, 1.1);
      k.add(puff, 0xffffff, [Math.cos(i * 0.7) * 9, i * 4.4 - 1.4, Math.sin(i * 0.7) * 9]);
    }
    k.cyl(6.4, 5, 1.2, 24, 0xf3efe2, [0, 38.6, 0]).block(0, 0, 5.4, 5.4, 38, 39.2);
    k.add(createCurvedRoof(5.4, 4, 0.5), 0x6fa8c8, [0, 45, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.3, 0.3, 6, 8, 0xb8483a, [x * 3, 42, z * 3]);
  },
  star_orrery: (k) => {
    k.cyl(11, 13, 4, 12, 0x3b4468, [0, -0.6, 0]).block(0, 0, 10, 10, -4, 1.4);
    k.cyl(1.3, 3.2, 12, 10, 0x8f7a42, [0, 7, 0]).block(0, 0, 2.4, 2.4, 1, 12);
    k.add(ball(3.6), 0xffe6a0, [0, 24, 0], undefined, true);
    const brass = 0xc9a24a;
    ([[14, 0.55, 1.3, 0.2], [11.4, 0.45, 0.5, 1.1], [8.8, 0.4, 2, 0.6]] as const).forEach(([r, w, rx, ry], i) => {
      k.add(ring(r, w, 56), brass, [0, 24, 0], [rx, ry, 0]);
      const planet = new THREE.Vector3(r, 0, 0).applyEuler(new THREE.Euler(rx, ry, 0));
      k.add(ball(1.7 - i * 0.3), [0x8fc4ff, 0xff9d7a, 0xb7ffce][i], [planet.x, 24 + planet.y, planet.z], undefined, true);
    });
    k.add(new THREE.TorusGeometry(15.4, 0.8, 8, 48, Math.PI), 0x59638f, [0, 24, 0], [0, 0, Math.PI]);
  },
  fallen_star: (k) => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 17 + (i % 3);
      k.add(new THREE.DodecahedronGeometry(3 + (i % 4) * 0.7), 0x4a4a60, [Math.cos(a) * r, 0.4, Math.sin(a) * r], [a, i, 0]);
    }
    k.add(new THREE.IcosahedronGeometry(8.4, 1), 0x3a3850, [0, 5, 0], [0.3, 0.5, 0.2]);
    for (let i = 0; i < 12; i++) {
      const y = 1 - (i / 11) * 1.4;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const d = new THREE.Vector3(Math.cos(i * 2.399) * r, y, Math.sin(i * 2.399) * r);
      k.add(new THREE.OctahedronGeometry(1.5 + (i % 3) * 0.5), i % 2 ? 0xffd98a : 0x9fc4ff, [d.x * 8, 5 + d.y * 8, d.z * 8], [i, i * 2, 0], true);
    }
    k.block(0, 0, 6.6, 6.6, -3, 12);
  },
  heaven_gate: (k) => {
    gate(k, 14, 34, 0xf4efe2, 0xd9a93b, false);
    for (const s of [-1, 1]) {
      k.box(3, 27, 3, 0xf4efe2, [s * 25, 10, 0]);
      k.add(createCurvedRoof(6, 3.6, 1.4), 0xd9a93b, [s * 25, 23.6, 0]);
      k.box(9, 1.6, 2, 0xe6dfcd, [s * 20, 19, 0]);
      k.block(s * 25, 0, 1.6, 1.6, -4, 23);
      k.add(curve([[s * 14 + 2.4, 1, 0], [s * 14, 8, 2.6], [s * 14 - 2.4, 15, 0], [s * 14, 22, -2.6], [s * 14 + 2.2, 27, 1]], 0.55, 40), 0xe8b93f, [0, 0, 0]);
    }
    k.box(11, 4, 0.5, 0xffe9a8, [0, 27.4, 1.6], undefined, true);
    k.box(60, 2, 12, 0xe6dfcd, [0, -0.4, 0]);
  },
  heaven_pagoda: (k) => {
    k.cyl(16, 18, 4, 8, 0xefe8d6, [0, -0.4, 0]).block(0, 0, 14, 14, -4, 1.6);
    const top = pagoda(k, { tiers: 9, baseHalf: 6.8, tierHeight: 6, taper: 0.91, wall: 0xfaf4e6, pillar: 0xc8932f, roof: 0xe0ae3c, trim: 0xe2d9c4, window: 0xffe9a8 }, [0, 1.6, 0]);
    k.add(ring(9, 0.4, 60), 0xffe9a8, [0, top + 5, 0], [Math.PI / 2, 0, 0], true);
    k.add(ring(12, 0.3, 60), 0xffe9a8, [0, top + 2, 0], [Math.PI / 2, 0, 0], true);
  },
} satisfies Partial<Record<LandmarkPrefabId, (k: PartKit) => void>>;
