import * as THREE from 'three';
import { DESTINATIONS, type Destination, type Piece, type PieceColors, type PieceKind } from '../../data/zones/destinations';
import { farZone } from '../../data/zones/far';
import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { AssetLibrary } from '../assetLoader';
import { ancientTree, createCurvedRoof, crystals, type LandmarkBuild, PartKit, sword } from './landmarkParts';

type Vec3 = readonly [number, number, number];

export function pieceColors(zoneId: OpenWorldRegionId): PieceColors {
  const own = DESTINATIONS[zoneId].colors;
  if (own) return own;
  const { village: v, palette } = farZone(zoneId)!;
  return { wall: v.wall, wood: v.timber, roof: v.roof, stone: v.stone, cloth: v.cloth, glow: v.window, leaf: palette.foliage.tint };
}

/** Foundations reach this far down, so nothing hangs over a slope. */
const DEEP = 3;

function roofed(k: PartKit, w: number, d: number, y: number, h: number, color: number): void {
  // The square roof is stretched to the plan of the house.
  k.add(createCurvedRoof(1, h, 0.35).scale(w, 1, d), color, [0, y, 0]);
}

function star(k: PartKit, r: number, tube: number, color: number, pos: Vec3, rot: Vec3, glow = false): void {
  k.add(new THREE.TorusGeometry(r, tube, 8, 36), color, pos, rot, glow);
}

const PARTS: Record<PieceKind, (k: PartKit, c: PieceColors) => void> = {
  hall: (k, c) => {
    k.box(13, 1 + DEEP, 9, c.stone, [0, 0.5 - DEEP / 2, 0]).box(5, 0.5, 1.2, c.stone, [0, 0.25, 5]);
    k.box(9.4, 3.6, 5.8, c.wall, [0, 2.8, 0]);
    for (const x of [-5.4, -1.9, 1.9, 5.4]) k.cyl(0.24, 0.28, 3.8, 8, c.wood, [x, 2.9, 3.7]).cyl(0.24, 0.28, 3.8, 8, c.wood, [x, 2.9, -3.7]);
    k.box(2, 2.8, 0.16, c.wood, [0, 2.4, 2.95]);
    for (const x of [-3.2, 3.2]) k.box(1.5, 1.4, 0.16, c.glow, [x, 3, 2.95], undefined, true);
    roofed(k, 7.6, 5.4, 4.7, 2.2, c.roof);
    k.box(6, 1.3, 3.2, c.wall, [0, 6.6, 0]);
    roofed(k, 5.2, 3.6, 7.1, 2.4, c.roof);
    k.block(0, 0, 6.5, 4.5, -DEEP, 1).block(0, 0, 4.7, 2.9, 1, 7);
  },
  pavilion: (k, c) => {
    k.cyl(3.1, 3.3, 0.7 + DEEP, 8, c.stone, [0, 0.35 - DEEP / 2, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.cyl(0.15, 0.18, 3.4, 8, c.wood, [Math.cos(a) * 2.4, 2.4, Math.sin(a) * 2.4]);
    }
    k.add(new THREE.ConeGeometry(3.9, 1.7, 6), c.roof, [0, 4.9, 0]).add(new THREE.ConeGeometry(2.1, 1.7, 6), c.roof, [0, 6.2, 0]);
    k.add(new THREE.SphereGeometry(0.3, 10, 8), c.glow, [0, 7.2, 0], undefined, true);
    k.cyl(0.7, 0.5, 0.8, 8, c.stone, [0, 1.1, 0]);
    k.block(0, 0, 3, 3, -DEEP, 0.7);
  },
  yurt: (k, c) => {
    k.cyl(3, 3.1, 2.2 + DEEP, 16, c.wall, [0, 1.1 - DEEP / 2, 0]);
    k.add(new THREE.ConeGeometry(3.5, 2, 16), c.roof, [0, 3.2, 0]).cyl(0.5, 0.6, 0.5, 8, c.wood, [0, 4.2, 0]);
    star(k, 3.08, 0.1, c.cloth, [0, 1.9, 0], [Math.PI / 2, 0, 0]);
    k.box(1.3, 1.8, 0.3, c.cloth, [0, 0.9, 3.05]).box(0.5, 0.5, 0.2, c.glow, [1.7, 1.4, 2.6], [0, 0.6, 0], true);
    k.block(0, 0, 2.7, 2.7, -DEEP, 3);
  },
  stilthouse: (k, c) => {
    for (const x of [-4, 0, 4]) for (const z of [-2.2, 2.2]) k.cyl(0.17, 0.2, 2.4 + DEEP, 6, c.wood, [x, 1.2 - DEEP / 2, z]);
    k.box(10, 0.25, 6.4, c.wood, [0, 2.4, 0]).box(7, 2.4, 4.2, c.wall, [-0.8, 3.7, 0]);
    for (const x of [-2.6, 0.6]) k.box(1.1, 1.1, 0.14, c.glow, [x, 3.8, 2.15], undefined, true);
    for (const s of [-1, 1]) k.box(9.4, 0.22, 3.6, c.roof, [-0.4, 5.9, s * 1.55], [s * 0.62, 0, 0]);
    k.box(0.9, 0.16, 3.4, c.wood, [4.4, 1.2, 4.4], [0.62, 0, 0]);
    k.block(-0.8, 0, 3.6, 2.2, 2.3, 6.4).block(0, 0, 4.2, 2.3, -DEEP, 0.4);
  },
  watch: (k, c) => {
    k.box(3, 0.8 + DEEP, 3, c.stone, [0, 0.4 - DEEP / 2, 0]);
    k.cyl(1.05, 1.4, 9.4, 4, c.wall, [0, 5.4, 0], [0, Math.PI / 4, 0]).box(3.1, 0.3, 3.1, c.wood, [0, 10.1, 0]);
    for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) k.cyl(0.09, 0.09, 1.9, 6, c.wood, [x, 11.1, z]);
    roofed(k, 2.4, 2.4, 12, 1.6, c.roof);
    k.add(new THREE.SphereGeometry(0.5, 10, 8), c.glow, [0, 11, 0], undefined, true);
    k.block(0, 0, 1.5, 1.5, -DEEP, 10.2);
  },
  obelisk: (k, c) => {
    k.box(2.4, 0.7 + DEEP, 2.4, c.stone, [0, 0.35 - DEEP / 2, 0]);
    k.cyl(0.62, 1.05, 6.6, 4, c.wall, [0, 4, 0], [0, Math.PI / 4, 0]).add(new THREE.ConeGeometry(0.62, 1.1, 4), c.roof, [0, 7.8, 0], [0, Math.PI / 4, 0]);
    k.cyl(0.8, 0.86, 0.4, 4, c.glow, [0, 5.2, 0], [0, Math.PI / 4, 0], true);
    k.block(0, 0, 1.1, 1.1, -DEEP, 7.6);
  },
  columns: (k, c) => {
    k.box(11, 0.5 + DEEP, 2.4, c.stone, [0, 0.25 - DEEP / 2, 0]);
    [5.4, 5.4, 3.1, 5.4, 1.9].forEach((h, i) => {
      const x = -4.4 + i * 2.2;
      k.cyl(0.42, 0.5, h, 10, c.wall, [x, 0.5 + h / 2, 0]);
      if (h > 5) k.box(1.2, 0.35, 1.2, c.stone, [x, 0.6 + h, 0]);
      k.block(x, 0, 0.45, 0.45, 0, h);
    });
    k.box(3.6, 0.6, 1.2, c.wall, [-3.3, 6.5, 0]).cyl(0.42, 0.42, 2.2, 10, c.wall, [3.2, 0.9, 1.4], [Math.PI / 2, 0, 0.9]);
  },
  arch: (k, c) => {
    for (const s of [-1, 1]) {
      k.cyl(0.4, 0.5, 7 + DEEP, 10, c.wood, [s * 4.2, 3.5 - DEEP / 2, 0], [0, 0, s * 0.03]).box(1.3, 0.6, 1.3, c.stone, [s * 4.2, 0.3, 0]);
      k.block(s * 4.2, 0, 0.5, 0.5, -DEEP, 7);
    }
    k.box(10.6, 0.6, 0.8, c.wood, [0, 7.1, 0]).box(8.6, 0.45, 0.5, c.wood, [0, 5.7, 0]).box(1.4, 1.1, 0.2, c.glow, [0, 6.4, 0.1], undefined, true);
    roofed(k, 6.2, 1.2, 7.4, 1.2, c.roof);
  },
  wall: (k, c) => {
    k.box(12, 3 + DEEP, 1.3, c.wall, [0, 1.5 - DEEP / 2, 0]).box(12.2, 0.4, 1.8, c.stone, [0, 0.2, 0]);
    for (let i = 0; i < 6; i++) k.box(1.1, 0.8, 1.3, c.wall, [-5.2 + i * 2.08, 3.4, 0]);
    k.block(0, 0, 6, 0.7, -DEEP, 3);
  },
  ziggurat: (k, c) => {
    [5, 3.9, 2.8].forEach((half, i) => k.box(half * 2, 1.3 + (i ? 0 : DEEP), half * 2, i % 2 ? c.wall : c.stone, [0, 0.65 + i * 1.3 - (i ? 0 : DEEP / 2), 0]).block(0, 0, half, half, -DEEP, 1.3 * (i + 1)));
    for (let i = 0; i < 6; i++) k.box(1.8, 0.65 * (i + 1), 0.6, c.wall, [0, 0.33 * (i + 1), 5.8 - i * 0.55]);
    k.cyl(1, 1.3, 1.2, 8, c.stone, [0, 4.4, 0]).add(new THREE.ConeGeometry(0.7, 1.5, 8), c.glow, [0, 5.6, 0], undefined, true);
  },
  pond: (k, c) => {
    star(k, 4.3, 0.42, c.stone, [0, 0.28, 0], [Math.PI / 2, 0, 0]);
    k.cyl(4.4, 4.6, DEEP, 28, c.stone, [0, -DEEP / 2 + 0.1, 0]).cyl(4.1, 4.1, 0.1, 28, 0x3f9aa8, [0, 0.22, 0]);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const r = 1.1 + (i % 3) * 1.1;
      k.cyl(0.55, 0.55, 0.05, 9, 0x4d8a4a, [Math.cos(a) * r, 0.3, Math.sin(a) * r]);
      if (i % 2) k.add(new THREE.ConeGeometry(0.3, 0.5, 6), c.cloth, [Math.cos(a) * r, 0.55, Math.sin(a) * r]);
    }
  },
  boat: (k, c) => {
    const hull = new THREE.CylinderGeometry(1.9, 1.1, 1.8, 14, 1).scale(2.5, 1, 0.85);
    k.add(hull, c.wood, [0, 1.4, 0]).cyl(4.4, 4.4, 0.1, 14, c.wall, [0, 2.32, 0], undefined).box(3, 1.2, 1.9, c.wall, [-1.6, 2.9, 0]);
    k.box(3.5, 0.2, 2.4, c.roof, [-1.6, 3.6, 0]).cyl(0.12, 0.17, 7, 6, c.wood, [1.4, 5.6, 0]);
    k.box(0.08, 3.6, 2.9, c.cloth, [1.55, 6.4, 0]);
    for (const x of [-2.6, 2.6]) k.box(0.5, 1 + DEEP, 2.6, c.stone, [x, 0.4 - DEEP / 2, 0]);
    k.block(0, 0, 4.6, 1.7, -DEEP, 2.4);
  },
  spikes: (k, c) => crystals(k, 9, 6.4, 2.6, c.stone, c.glow, 1.3),
  guardian: (k, c) => {
    k.box(3.4, 1.2 + DEEP, 3.4, c.stone, [0, 0.6 - DEEP / 2, 0]).cyl(0.9, 1.3, 3, 8, c.wall, [0, 2.7, 0]);
    k.box(2.8, 0.9, 1.3, c.wall, [0, 4.2, 0]).add(new THREE.DodecahedronGeometry(0.62), c.wall, [0, 5.2, 0]).add(new THREE.ConeGeometry(0.8, 0.8, 8), c.roof, [0, 5.9, 0]);
    k.cyl(0.09, 0.09, 6.6, 6, c.wood, [1.4, 4.2, 0.7]).add(new THREE.ConeGeometry(0.24, 1, 4), c.glow, [1.4, 7.9, 0.7], undefined, true);
    k.box(0.8, 0.12, 0.1, c.glow, [0, 5.25, 0.58], undefined, true);
    k.block(0, 0, 1.6, 1.6, -DEEP, 5);
  },
  tree: (k, c) => {
    const leaf = new THREE.Color(c.leaf);
    ancientTree(k, 11, 0x5a4334, [leaf.getHex(), leaf.clone().multiplyScalar(1.2).getHex(), leaf.clone().multiplyScalar(0.8).getHex()], 4.6);
    k.block(0, 0, 0.7, 0.7, -DEEP, 7);
  },
  tent: (k, c) => {
    for (const s of [-1, 1]) k.box(0.12, 4.1, 5.6, c.cloth, [s * 1.3, 1.6, 0], [0, 0, s * 0.72]);
    for (const z of [-2.8, 2.8]) k.cyl(0.08, 0.08, 4.4, 6, c.wood, [0, 1.8, z]);
    k.box(2.2, 0.3, 1, c.wall, [0, 0.2, 0.4]).box(0.35, 0.5, 0.35, c.glow, [0, 2.4, 2.5], undefined, true);
    k.block(0, 0, 1.9, 2.6, -DEEP, 2.4);
  },
  span: (k, c) => {
    for (let i = 0; i < 9; i++) {
      const t = (i - 4) / 4;
      const y = 2.1 * (1 - t * t);
      k.box(1.75, 0.3, 3, c.wall, [t * 6, y + 0.4, 0], [0, 0, -t * 0.66]);
      for (const s of [-1, 1]) k.box(0.18, 1.1, 0.18, c.wood, [t * 6, y + 1.1, s * 1.45]).box(1.8, 0.14, 0.14, c.wood, [t * 6, y + 1.65, s * 1.45], [0, 0, -t * 0.66]);
      k.block(t * 6, 0, 0.8, 1.5, -DEEP, y + 0.5);
    }
    for (const s of [-1, 1]) k.box(1, 1.8 + DEEP, 2.6, c.stone, [s * 3, 0.6 - DEEP / 2, 0]);
  },
  cauldron: (k, c) => {
    const bowl = [[0, 0], [1.4, 0.2], [2.2, 1.2], [2.3, 2.2], [2.5, 2.5], [2.1, 2.5]].map(([r, y]) => new THREE.Vector2(r, y));
    k.add(new THREE.LatheGeometry(bowl, 20), c.stone, [0, 1, 0]).cyl(2.05, 2.05, 0.14, 20, c.glow, [0, 3.3, 0], undefined, true);
    for (let i = 0; i < 3; i++) k.cyl(0.3, 0.22, 2.2 + DEEP, 6, c.wood, [Math.cos(i * 2.1) * 1.6, 0.7 - DEEP / 2, Math.sin(i * 2.1) * 1.6]);
    for (const s of [-1, 1]) star(k, 0.6, 0.15, c.wood, [s * 2.4, 3.9, 0], [0, 0, 0]);
    k.add(new THREE.ConeGeometry(0.8, 0.8, 8), c.glow, [0, 0.4, 0], undefined, true).block(0, 0, 1.9, 1.9, -DEEP, 3.4);
  },
  ribs: (k, c) => {
    for (let i = 0; i < 5; i++) {
      const r = 2.4 - Math.abs(i - 2) * 0.28;
      k.add(new THREE.TorusGeometry(r, 0.2, 7, 18, Math.PI * 0.86), c.wall, [-4 + i * 2, 0.4, 0], [0, Math.PI / 2, 0]);
      k.add(new THREE.DodecahedronGeometry(0.42), c.wall, [-4 + i * 2, r + 0.5, 0]);
      for (const s of [-1, 1]) k.block(-4 + i * 2, s * r, 0.25, 0.25, -DEEP, r);
    }
    k.cyl(0.18, 0.18, 8.4, 6, c.stone, [0, 2.8, 0], [0, 0, Math.PI / 2]);
  },
  orrery: (k, c) => {
    k.cyl(2.5, 2.8, 0.9 + DEEP, 12, c.stone, [0, 0.45 - DEEP / 2, 0]).cyl(0.2, 0.7, 2.2, 8, c.wood, [0, 1.9, 0]);
    star(k, 2.3, 0.12, c.roof, [0, 4.3, 0], [Math.PI / 2, 0, 0]);
    star(k, 1.9, 0.12, c.wall, [0, 4.3, 0], [0.6, 0.4, 0]);
    star(k, 1.5, 0.1, c.glow, [0, 4.3, 0], [0.2, 1.1, 0], true);
    k.add(new THREE.SphereGeometry(0.62, 14, 10), c.glow, [0, 4.3, 0], undefined, true).block(0, 0, 2.4, 2.4, -DEEP, 0.9).block(0, 0, 0.6, 0.6, 0, 5);
  },
  banners: (k, c) => {
    for (let i = 0; i < 4; i++) {
      const x = -3.9 + i * 2.6;
      k.cyl(0.08, 0.11, 6 + DEEP, 6, c.wood, [x, 3 - DEEP / 2, 0]).box(1.1, 3.4, 0.06, i % 2 ? c.cloth : c.roof, [x + 0.62, 4, 0]).box(1.3, 0.1, 0.1, c.wood, [x + 0.6, 5.75, 0]);
      k.block(x, 0, 0.12, 0.12, -DEEP, 6);
    }
  },
  swords: (k, c) => {
    [[-3.8, 0.8, 5], [-1.9, -0.9, 6.4], [0, 0.4, 7.8], [1.9, -0.9, 6.4], [3.8, 0.8, 5]].forEach(([x, z, len], i) => {
      sword(k, len, 0x9fb7c4, c.glow, 0xc9972f, [x, -0.8, z], [0.04 * (i - 2), 0.3 * i, 0.05 * (2 - i)]);
      k.add(new THREE.DodecahedronGeometry(0.7), c.stone, [x + 0.3, 0, z + 0.2]).block(x, z, 0.4, 0.4, -DEEP, len * 0.7);
    });
  },
  mushrooms: (k, c) => {
    [[0, 0, 5.4], [1.9, 1.1, 3], [-1.6, 1.4, 2.4], [-1.2, -1.7, 3.6]].forEach(([x, z, h]) => {
      k.cyl(h * 0.07, h * 0.11, h + DEEP, 8, c.wall, [x, h / 2 - DEEP / 2, z]);
      k.add(new THREE.SphereGeometry(h * 0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1), c.cloth, [x, h * 0.92, z]);
      star(k, h * 0.3, h * 0.022, c.glow, [x, h * 0.92, z], [Math.PI / 2, 0, 0], true);
    });
    k.block(0, 0, 0.6, 0.6, -DEEP, 5.4);
  },
  clouds: (k, c) => {
    [[0, 0, 1.9], [-2.3, 0.5, 1.5], [2.2, -0.4, 1.6], [-0.9, -1.4, 1.3], [1, 1.5, 1.4], [-3.6, -0.5, 0.9], [3.6, 0.6, 1]].forEach(([x, z, r]) =>
      k.add(new THREE.IcosahedronGeometry(r, 2).scale(1.15, 0.6, 1), 0xf6f8f4, [x, 0.55, z]));
    k.cyl(2.2, 2.4, 0.4, 12, c.stone, [0, 1.6, 0]).cyl(0.1, 0.13, 3.4, 6, c.wood, [0, 3.4, 0]).add(new THREE.ConeGeometry(1.7, 1, 6), c.roof, [0, 5.4, 0]);
    k.add(new THREE.SphereGeometry(0.34, 10, 8), c.glow, [0, 4.4, 0], undefined, true).block(0, 0, 3.4, 1.9, -DEEP, 1.7);
  },
  shell: (k, c) => {
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.27;
      k.add(new THREE.SphereGeometry(1, 8, 6).scale(0.42, 2.6 - Math.abs(i - 4) * 0.16, 0.3), i % 2 ? c.wall : c.cloth, [Math.sin(a) * 2.1, 0.6 + Math.cos(a) * 2, -0.9], [0.32, 0, -a]);
    }
    k.cyl(2.4, 2.7, 0.6 + DEEP, 16, c.stone, [0, 0.3 - DEEP / 2, 0]).add(new THREE.SphereGeometry(0.62, 14, 10), c.glow, [0, 1.3, 0.5], undefined, true);
    k.block(0, -0.8, 2.2, 0.6, -DEEP, 4).block(0, 0, 2.2, 2.2, -DEEP, 0.6);
  },
  stupa: (k, c) => {
    k.box(5, 0.9 + DEEP, 5, c.stone, [0, 0.45 - DEEP / 2, 0]).add(new THREE.SphereGeometry(2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1), c.wall, [0, 0.9, 0]);
    k.box(1.1, 0.8, 1.1, c.wall, [0, 3.4, 0]);
    for (let i = 0; i < 5; i++) k.cyl(0.7 - i * 0.12, 0.76 - i * 0.12, 0.26, 12, c.roof, [0, 4 + i * 0.36, 0]);
    k.add(new THREE.SphereGeometry(0.22, 8, 6), c.glow, [0, 6, 0], undefined, true).block(0, 0, 2.4, 2.4, -DEEP, 0.9).block(0, 0, 1.7, 1.7, 0, 3);
  },
  well: (k, c) => {
    k.cyl(1.25, 1.35, 1.1 + DEEP, 12, c.stone, [0, 0.55 - DEEP / 2, 0]).cyl(1, 1, 0.06, 12, 0x2f6f80, [0, 1.12, 0]);
    for (const s of [-1, 1]) k.cyl(0.1, 0.12, 3.2, 6, c.wood, [s * 1.25, 1.6, 0]);
    k.cyl(0.1, 0.1, 2.6, 6, c.wood, [0, 2.7, 0], [0, 0, Math.PI / 2]);
    roofed(k, 1.9, 1.3, 3.1, 1, c.roof);
    k.block(0, 0, 1.2, 1.2, -DEEP, 1.1);
  },
  rods: (k, c) => {
    [[-3, 8.5], [0, 11], [3, 8.5]].forEach(([x, h]) => {
      k.cyl(0.8, 1, 0.8 + DEEP, 6, c.stone, [x, 0.4 - DEEP / 2, 0]).cyl(0.07, 0.2, h, 6, c.wood, [x, h / 2, 0]);
      for (let i = 0; i < 3; i++) star(k, 0.62 - i * 0.14, 0.07, c.glow, [x, h * (0.55 + i * 0.15), 0], [Math.PI / 2, 0, 0], true);
      k.block(x, 0, 0.7, 0.7, -DEEP, 1);
    });
  },
  stall: (k, c) => {
    for (const x of [-2, 2]) for (const z of [-1.4, 1.4]) k.cyl(0.08, 0.1, 2.8 + DEEP, 6, c.wood, [x, 1.4 - DEEP / 2, z]);
    for (let i = 0; i < 5; i++) k.box(0.96, 0.08, 3.6, i % 2 ? c.wall : c.cloth, [-1.92 + i * 0.96, 2.95, 0], [0.12, 0, 0]);
    k.box(3.8, 1, 1, c.wood, [0, 0.5, 0.6]).box(0.7, 0.4, 0.6, c.roof, [-1, 1.2, 0.6]).box(0.5, 0.3, 0.5, c.glow, [0.9, 1.2, 0.6], undefined, true);
    k.block(0, 0.6, 1.9, 0.5, -DEEP, 1);
  },
  graves: (k, c) => {
    for (let i = 0; i < 8; i++) {
      const x = -3.6 + (i % 4) * 2.4;
      const z = i < 4 ? -1.2 : 1.2;
      const h = 1.5 + ((i * 7) % 4) * 0.25;
      k.box(0.95, h + DEEP, 0.3, i % 3 ? c.stone : c.wall, [x, h / 2 - DEEP / 2, z], [0.05 * ((i % 3) - 1), 0.1 * ((i % 5) - 2), 0.06 * ((i % 4) - 1.5)]);
      if (i % 3 === 0) k.add(new THREE.SphereGeometry(0.14, 8, 6), c.glow, [x + 0.5, 0.25, z + 0.5], undefined, true);
      k.block(x, z, 0.5, 0.25, -DEEP, h);
    }
  },
};

export interface PlacedSolid {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  minY: number;
  maxY: number;
}

/** Builds pieces around a middle point into one mesh. Every piece rests on the ground under it. */
export function buildPieces(
  assets: AssetLibrary,
  zoneId: OpenWorldRegionId,
  pieces: readonly Piece[],
  at: { x: number; z: number },
  ground: (x: number, z: number) => number
): { built: LandmarkBuild; solids: PlacedSolid[] } {
  const colors = pieceColors(zoneId);
  const all = new PartKit();
  const solids: PlacedSolid[] = [];
  for (const [kind, x, z, turn = 0, scale = 1] of pieces) {
    const kit = new PartKit();
    PARTS[kind](kit, colors);
    const wx = at.x + x;
    const wz = at.z + z;
    const y = ground(wx, wz);
    all.absorb(kit, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (turn * Math.PI) / 2), new THREE.Vector3(scale, scale, scale)));
    const c = [1, 0, -1, 0][turn];
    const s = [0, 1, 0, -1][turn];
    for (const b of kit.solids) {
      solids.push({
        x: wx + (b.x * c + b.z * s) * scale,
        z: wz + (-b.x * s + b.z * c) * scale,
        halfX: (turn % 2 ? b.halfZ : b.halfX) * scale,
        halfZ: (turn % 2 ? b.halfX : b.halfZ) * scale,
        minY: y + b.minY * scale,
        maxY: y + b.maxY * scale,
      });
    }
  }
  const built = all.build(assets);
  built.root.position.set(at.x, 0, at.z);
  return { built, solids };
}

const SHAPES: Record<Destination['paving']['shape'], (a: number) => number> = {
  round: () => 1,
  square: (a) => 0.8 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
  octagon: (a) => 0.95 / Math.cos((((a % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4)) - Math.PI / 8),
  petals: (a) => 0.8 + 0.2 * Math.abs(Math.cos(a * 4)),
  star: (a) => 0.66 + 0.34 * Math.abs(((((a / (Math.PI * 2)) * 6) % 1) + 1) % 1 - 0.5) * 2,
  cross: (a) => Math.min(1, 0.42 / Math.max(0.42, Math.min(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))))),
};

/** Paving with the zone's own outline; it follows the ground. A larger `inner` leaves only a rim. */
export function createPaving(paving: Destination['paving'], centre: { x: number; z: number }, ground: (x: number, z: number) => number, inner = 0.01): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(inner, 1, 96, inner > 0.5 ? 1 : 16).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const r = Math.hypot(p.getX(i), p.getZ(i)) * paving.size * SHAPES[paving.shape](a);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    p.setXYZ(i, x, ground(centre.x + x, centre.z + z) + 0.05, z);
    uv.setXY(i, 0.5 + x / 36, 0.5 + z / 36);
  }
  geo.computeVertexNormals();
  return geo;
}
