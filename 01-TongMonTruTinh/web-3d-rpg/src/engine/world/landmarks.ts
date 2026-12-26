import * as THREE from 'three';
import type { LandmarkPrefabId } from '../../data/zones/types';
import type { AssetLibrary } from '../assetLoader';
import { ancientTree, createCurvedRoof, crystals, gate, type LandmarkBuild, pagoda, PartKit, sword } from './landmarkParts';
import { FAR_PREFABS } from './landmarksFar';

export { createCurvedRoof, type LandmarkBuild, PartKit, type PrefabSolid } from './landmarkParts';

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
  ...FAR_PREFABS,
};

export function buildLandmark(assets: AssetLibrary, prefab: LandmarkPrefabId): LandmarkBuild {
  const kit = new PartKit();
  PREFABS[prefab](kit);
  return kit.build(assets);
}
