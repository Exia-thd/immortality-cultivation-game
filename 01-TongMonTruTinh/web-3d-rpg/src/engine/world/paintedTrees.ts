import * as THREE from 'three';
import { mulberry32 } from '../../core/prng';
import { applyFoliageWindShader } from '../stylizedShaders';

/**
 * Trees made in code: a bent trunk and branches carrying round masses of leaves. Every leaf takes its
 * normal from the middle of its mass, so a crown shades in broad soft forms like the painted characters.
 */

type Shape = 'broad' | 'pine' | 'weeping' | 'palm' | 'bare';

interface Species {
  shape: Shape;
  bark: readonly [number, number];
  /** Leaf colours from the shaded inside to the sunlit top. */
  leaf: readonly [number, number, number];
}

const SPECIES = {
  Camphor: { shape: 'broad', bark: [0x5a4634, 0x8a7458], leaf: [0x2f5a2c, 0x5f9440, 0xa9c860] },
  Pine: { shape: 'pine', bark: [0x5c4030, 0x94694c], leaf: [0x24503c, 0x3f7a4c, 0x86ac62] },
  Maple: { shape: 'broad', bark: [0x4a3428, 0x80604a], leaf: [0x9c2c18, 0xd8562a, 0xf6a84a] },
  Golden: { shape: 'broad', bark: [0x6a5234, 0xa88a5c], leaf: [0xb07c1c, 0xe2b440, 0xfbe89a] },
  Banyan: { shape: 'weeping', bark: [0x3c3a2c, 0x6a6248], leaf: [0x1f4a2c, 0x3c7a38, 0x8ab848] },
  Willow: { shape: 'weeping', bark: [0x54483a, 0x8c7c60], leaf: [0x4a7a34, 0x84ac4c, 0xc8dc84] },
  Frost: { shape: 'pine', bark: [0x4c4a50, 0x7c7c86], leaf: [0x3c6470, 0x84aeb8, 0xe8f4f8] },
  Star: { shape: 'pine', bark: [0x3a3850, 0x68648c], leaf: [0x343c84, 0x6c70c4, 0xc0b4f4] },
  Coral: { shape: 'broad', bark: [0x7c4a58, 0xb47c84], leaf: [0xc04870, 0xf08098, 0xffc8bc] },
  Palm: { shape: 'palm', bark: [0x6c5438, 0xa48a60], leaf: [0x3c6a2c, 0x74a03c, 0xbccc68] },
  Ember: { shape: 'bare', bark: [0x2c2220, 0x5a4238], leaf: [0x5c1c14, 0xa83c1c, 0xf08c3c] },
  Ghost: { shape: 'bare', bark: [0x2c3438, 0x5c6c70], leaf: [0x1c4c50, 0x3c8c88, 0x9ce4cc] },
  Thunder: { shape: 'bare', bark: [0x2c2a3c, 0x5a5678], leaf: [0x443478, 0x7c64c0, 0xc8b0fc] },
  Blossom: { shape: 'broad', bark: [0x4c3a3a, 0x7c6058], leaf: [0xc87c9c, 0xf0aec4, 0xffe2ea] },
} as const satisfies Record<string, Species>;

export type PaintedSpecies = keyof typeof SPECIES;
const VARIANTS = 2;

export const paintedTreeKey = (species: PaintedSpecies, roll: number): string =>
  `nature:Painted${species}Tree_${1 + Math.min(VARIANTS - 1, Math.floor(roll * VARIANTS))}`;
export const PAINTED_TREE_KEYS: readonly string[] = (Object.keys(SPECIES) as PaintedSpecies[]).flatMap((s) =>
  Array.from({ length: VARIANTS }, (_, i) => `nature:Painted${s}Tree_${i + 1}`)
);
export const isPaintedTreeKey = (key: string): boolean => key.startsWith('nature:Painted');

class PlantMesh {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly col: number[] = [];

  vertex(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color): void {
    this.pos.push(p.x, p.y, p.z);
    this.nor.push(n.x, n.y, n.z);
    this.col.push(c.r, c.g, c.b);
  }

  /** A tapering limb through `points`. */
  limb(points: readonly THREE.Vector3[], from: number, to: number, sides: number, low: THREE.Color, high: THREE.Color): void {
    const rings = points.map((p, i) => {
      const dir = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
      const a = new THREE.Vector3(0, 0, 1).cross(dir);
      if (a.lengthSq() < 0.01) a.set(1, 0, 0);
      a.normalize();
      const b = dir.clone().cross(a);
      const r = THREE.MathUtils.lerp(from, to, i / (points.length - 1));
      return Array.from({ length: sides }, (_, s) => {
        const t = (s / sides) * Math.PI * 2;
        const n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
        return { p: p.clone().addScaledVector(n, r), n };
      });
    });
    for (let i = 0; i + 1 < rings.length; i++) {
      const c0 = low.clone().lerp(high, i / rings.length);
      const c1 = low.clone().lerp(high, (i + 1) / rings.length);
      for (let s = 0; s < sides; s++) {
        const t = (s + 1) % sides;
        const [a, b, c, d] = [rings[i][s], rings[i + 1][s], rings[i + 1][t], rings[i][t]];
        for (const [v, k] of [[a, c0], [b, c1], [c, c1], [a, c0], [c, c1], [d, c0]] as const) this.vertex(v.p, v.n, k);
      }
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

function buildTree(species: Species, seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const mesh = new PlantMesh();
  const [barkLow, barkHigh] = species.bark.map((h) => new THREE.Color(h));
  const [shade, mid, light] = species.leaf.map((h) => new THREE.Color(h));
  const c = new THREE.Color();
  const crownLow = species.shape === 'pine' ? 2.6 : 3.4;
  const top = species.shape === 'pine' ? 12 + rng() * 2 : 9 + rng() * 1.6;

  /** A flattened ball of small folded leaves. */
  const puff = (at: THREE.Vector3, wide: number, tall: number, leaves: number, size: number): void => {
    for (let i = 0; i < leaves; i++) {
      // Fibonacci sphere: an even shell without bald spots.
      const y = 1 - ((i + 0.5) / leaves) * 1.7;
      const a = i * 2.39996 + rng() * 0.5;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const out = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const shell = 0.72 + rng() * 0.36;
      const p = new THREE.Vector3(out.x * wide, out.y * tall, out.z * wide).multiplyScalar(shell).add(at);
      const n = out.clone().multiplyScalar(0.85).add(new THREE.Vector3(0, 0.45, 0)).normalize();
      // Brightness follows height in the puff and in the crown.
      const lit = THREE.MathUtils.clamp((y + 0.75) / 1.6, 0, 1) * 0.72 + ((p.y - crownLow) / (top - crownLow)) * 0.3 + (rng() - 0.5) * 0.18;
      if (lit < 0.5) c.copy(shade).lerp(mid, Math.max(0, lit) * 2);
      else c.copy(mid).lerp(light, Math.min(1, lit - 0.5) * 1.5);
      const yaw = rng() * Math.PI * 2;
      const along = new THREE.Vector3(Math.cos(yaw), -0.35 - rng() * 0.3, Math.sin(yaw)).normalize();
      const across = out.clone().cross(along);
      if (across.lengthSq() < 0.02) across.set(-Math.sin(yaw), 0, Math.cos(yaw));
      across.normalize();
      const s = size * (0.75 + rng() * 0.5);
      const tip = p.clone().addScaledVector(along, s);
      const root = p.clone().addScaledVector(along, -s);
      const l = p.clone().addScaledVector(across, s * 0.62).addScaledVector(out, -s * 0.18);
      const q = p.clone().addScaledVector(across, -s * 0.62).addScaledVector(out, -s * 0.18);
      for (const v of [root, l, tip, root, tip, q]) mesh.vertex(v, n, c);
    }
  };

  const bendYaw = rng() * Math.PI * 2;
  const bend = species.shape === 'pine' ? 0.7 : 1.1;
  const spine = (t: number): THREE.Vector3 =>
    new THREE.Vector3(Math.cos(bendYaw), 0, Math.sin(bendYaw))
      .multiplyScalar(Math.sin(t * 3.6) * bend * t)
      .setY(-0.4 + t * (top * 0.92));

  if (species.shape === 'palm') {
    const trunk = Array.from({ length: 9 }, (_, i) => spine((i / 8) * 0.86));
    mesh.limb(trunk, 0.34, 0.17, 7, barkLow, barkHigh);
    const head = trunk[8];
    const fronds = 13;
    for (let k = 0; k < fronds; k++) {
      const yaw = (k / fronds) * Math.PI * 2 + rng() * 0.3;
      const lift = k % 2 ? 0.9 : 0.25;
      const side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));
      const len = 3 + rng() * 0.7;
      const rib = Array.from({ length: 8 }, (_, i) => {
        const t = i / 7;
        return head.clone().add(new THREE.Vector3(Math.cos(yaw) * t * len, lift * Math.sin(t * 2.4) * 1.6 - t * t * 1.9, Math.sin(yaw) * t * len));
      });
      for (let i = 0; i < 7; i++) {
        for (const s of [-1, 1]) {
          const w = 0.75 * Math.sin(((i + 0.8) / 8) * Math.PI);
          const out = side.clone().multiplyScalar(s);
          const n = out.clone().multiplyScalar(0.4).add(new THREE.Vector3(0, 1, 0)).normalize();
          const tip = rib[i + 1].clone().addScaledVector(out, w).add(new THREE.Vector3(0, -w * 0.45, 0));
          c.copy(k % 2 ? mid : shade).lerp(k % 2 ? light : mid, i / 7);
          for (const v of [rib[i], tip, rib[i + 1]]) mesh.vertex(v, n, c);
        }
      }
    }
  } else if (species.shape === 'bare') {
    mesh.limb(Array.from({ length: 8 }, (_, i) => spine((i / 7) * 0.92)), 0.44, 0.07, 7, barkLow, barkHigh);
    for (let k = 0; k < 8; k++) {
      const from = spine(0.3 + (k / 8) * 0.55);
      const yaw = k * 2.4 + rng() * 0.8;
      const reach = (2.6 + rng() * 1.2) * (1 - k * 0.07);
      const elbow = from.clone().add(new THREE.Vector3(Math.cos(yaw) * reach * 0.55, 0.3 + rng() * 0.4, Math.sin(yaw) * reach * 0.55));
      const end = elbow.clone().add(new THREE.Vector3(Math.cos(yaw + 0.6) * reach * 0.5, 1.2 + rng() * 0.8, Math.sin(yaw + 0.6) * reach * 0.5));
      mesh.limb([from, elbow, end], 0.17, 0.03, 5, barkLow, barkHigh);
      for (const s of [-1, 1]) mesh.limb([elbow, elbow.clone().add(new THREE.Vector3(Math.cos(yaw + s) * 0.9, 0.9 + rng() * 0.4, Math.sin(yaw + s) * 0.9))], 0.07, 0.02, 4, barkLow, barkHigh);
      // The last leaves cling to the ends.
      puff(end, 0.75 + rng() * 0.35, 0.42, 30, 0.24);
    }
  } else if (species.shape === 'pine') {
    mesh.limb(Array.from({ length: 8 }, (_, i) => spine(i / 7)), 0.42, 0.07, 7, barkLow, barkHigh);
    // Flat pads of needles on level branches, as in ink paintings.
    const tiers = 7;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const at = spine(0.3 + f * 0.68);
      const arms = f > 0.9 ? 1 : 3;
      for (let k = 0; k < arms; k++) {
        const yaw = t * 1.9 + (k / arms) * Math.PI * 2 + (rng() - 0.5) * 0.7;
        const reach = arms === 1 ? 0.1 : (1 - f * 0.68) * (2.3 + rng() * 1.1);
        const end = at.clone().add(new THREE.Vector3(Math.cos(yaw) * reach, 0.25 + rng() * 0.35, Math.sin(yaw) * reach));
        const elbow = at.clone().lerp(end, 0.55).add(new THREE.Vector3(0, 0.22, 0));
        if (arms > 1) mesh.limb([at, elbow, end], 0.13 * (1.2 - f), 0.045, 4, barkLow, barkHigh);
        puff(end.add(new THREE.Vector3(0, 0.12, 0)), 1.75 - f * 0.75, 0.52, Math.round(66 - f * 26), 0.3);
      }
    }
  } else {
    mesh.limb(Array.from({ length: 7 }, (_, i) => spine((i / 6) * 0.72)), 0.46, 0.17, 7, barkLow, barkHigh);
    const arms = 6;
    for (let k = 0; k < arms; k++) {
      const from = spine(0.34 + (k / arms) * 0.34);
      const yaw = k * 2.4 + rng() * 0.6;
      const reach = 2.1 + rng() * 1.2;
      const rise = 1.3 + rng() * 1.5;
      const end = from.clone().add(new THREE.Vector3(Math.cos(yaw) * reach, rise, Math.sin(yaw) * reach));
      const elbow = from.clone().lerp(end, 0.5).add(new THREE.Vector3(0, -0.2, 0));
      mesh.limb([from, elbow, end], 0.17, 0.06, 5, barkLow, barkHigh);
      puff(end, 1.65 + rng() * 0.55, 1.1 + rng() * 0.3, 105, 0.34);
      // A smaller mass beside it breaks the round outline.
      const by = yaw + (rng() < 0.5 ? 0.8 : -0.8);
      puff(end.clone().add(new THREE.Vector3(Math.cos(by) * 1.2, -0.45 + rng() * 0.5, Math.sin(by) * 1.2)), 1.05, 0.72, 48, 0.3);
    }
    puff(spine(0.78).add(new THREE.Vector3(0, 0.9, 0)), 2.1, 1.35, 130, 0.36);
    if (species.shape === 'weeping') {
      const middle = spine(0.7);
      for (let k = 0; k < 34; k++) {
        const yaw = (k / 34) * Math.PI * 2 + rng() * 0.2;
        const reach = 2.4 + rng() * 1.9;
        const start = middle.clone().add(new THREE.Vector3(Math.cos(yaw) * reach, 1.2 - reach * 0.3, Math.sin(yaw) * reach));
        const fall = 1.5 + rng() * 1.3;
        const n = new THREE.Vector3(Math.cos(yaw), 0.5, Math.sin(yaw)).normalize();
        const side = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw));
        const links = 9;
        for (let i = 0; i < links; i++) {
          const p = start.clone().add(new THREE.Vector3(Math.cos(yaw) * 0.25 * Math.sin(i * 0.5), -(i / links) * fall, Math.sin(yaw) * 0.25 * Math.sin(i * 0.5)));
          const s = 0.17 * (1 - (i / links) * 0.4) * (i % 2 ? 1 : -1);
          c.copy(light).lerp(shade, Math.min(1, 0.25 + (i / links) * 0.6 + rng() * 0.15));
          for (const v of [p, p.clone().addScaledVector(side, s).add(new THREE.Vector3(0, -0.28, 0)), p.clone().add(new THREE.Vector3(0, -0.52, 0))]) mesh.vertex(v, n, c);
        }
      }
    }
  }
  return mesh.geometry();
}

const prototypes = new Map<string, THREE.Mesh>();
let material: THREE.MeshStandardMaterial | null = null;

/** Shared prototype of a painted tree, about 10 m tall; never disposed with a zone. */
export function getPaintedTree(key: string): THREE.Mesh | null {
  const cached = prototypes.get(key);
  if (cached) return cached;
  const index = PAINTED_TREE_KEYS.indexOf(key);
  if (index < 0) return null;
  if (!material) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
    material.name = 'PaintedTree';
    // Leaves are single-layer cards: without this their backs would turn the shading normal around.
    material.forceSinglePass = true;
    applyFoliageWindShader(material, 0.12);
  }
  const mesh = new THREE.Mesh(buildTree(Object.values(SPECIES)[Math.floor(index / VARIANTS)], 41 + index * 77), material);
  mesh.name = key;
  prototypes.set(key, mesh);
  return mesh;
}
