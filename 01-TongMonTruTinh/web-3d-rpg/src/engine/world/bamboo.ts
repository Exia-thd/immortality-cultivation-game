import * as THREE from 'three';
import { applyFoliageWindShader } from '../stylizedShaders';

/** Flora keys of the generated bamboo clumps (heights in metres at scale 1). */
export const BAMBOO_CLUMP_KEYS = ['nature:BambooClump_1', 'nature:BambooClump_2', 'nature:BambooClump_3'] as const;

export const isBambooClumpKey = (key: string): boolean => key.startsWith('nature:BambooClump');

const prototypes = new Map<string, THREE.Mesh>();
let material: THREE.MeshStandardMaterial | null = null;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * A clump of tall culms with drooping leaf sprays. The first culm stands on the
 * origin so the clump's collider can sit exactly on a visible stalk.
 */
function buildClump(variant: number): THREE.BufferGeometry {
  const rng = seeded(97 + variant * 131);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const culmLow = new THREE.Color(0x566f30);
  const culmHigh = new THREE.Color(0x7d9a45);
  const node = new THREE.Color(0xb4bf85);
  const leafDark = new THREE.Color(0x2c5a24);
  const leafLight = new THREE.Color(0x6c9440);
  const c = new THREE.Color();

  const vert = (p: THREE.Vector3, n: THREE.Vector3, color: THREE.Color): void => {
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
    col.push(color.r, color.g, color.b);
  };

  const culms = 6 + variant;
  for (let i = 0; i < culms; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = i === 0 ? 0 : 0.5 + rng() * 2.1;
    const base = new THREE.Vector3(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    const height = 9 + rng() * 5;
    const lean = i === 0 ? 0.5 : 0.8 + rng() * 1.6;
    const leanDir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const radius = 0.075 + rng() * 0.045;
    // The culm bends outward towards its tip under the weight of its leaves.
    const axis = (t: number): THREE.Vector3 =>
      base.clone().addScaledVector(leanDir, lean * t * t * 1.4).setY(height * (t - 0.06 * t * t));

    const sides = 5;
    const segments = 9;
    const ring = (t: number, r: number): { p: THREE.Vector3; n: THREE.Vector3 }[] => {
      const o = axis(t);
      return Array.from({ length: sides }, (_, s) => {
        const a = (s / sides) * Math.PI * 2;
        const n = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        return { p: o.clone().addScaledVector(n, r), n };
      });
    };
    for (let s = 0; s < segments; s++) {
      const t0 = s / segments;
      const t1 = (s + 1) / segments;
      const a = ring(t0, radius * (1.12 - t0 * 0.75));
      const b = ring(t1, radius * (1 - t1 * 0.75));
      // Each joint starts pale and darkens upward, which draws the bamboo rings.
      const top = culmLow.clone().lerp(culmHigh, t1);
      for (let k = 0; k < sides; k++) {
        const k2 = (k + 1) % sides;
        vert(a[k].p, a[k].n, node);
        vert(b[k].p, b[k].n, top);
        vert(b[k2].p, b[k2].n, top);
        vert(a[k].p, a[k].n, node);
        vert(b[k2].p, b[k2].n, top);
        vert(a[k2].p, a[k2].n, node);
      }
    }

    const sprays = 15;
    for (let s = 0; s < sprays; s++) {
      const t = 0.4 + 0.6 * ((s + rng() * 0.7) / sprays);
      const origin = axis(Math.min(1, t));
      const yaw = s * 2.4 + rng();
      const reach = (0.5 + rng() * 0.9) * (1.25 - t * 0.5);
      const out = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
      const hub = origin.clone().addScaledVector(out, reach).add(new THREE.Vector3(0, 0.25, 0));
      for (let l = 0; l < 7; l++) {
        const la = yaw + (rng() - 0.5) * 2.6;
        const dir = new THREE.Vector3(Math.cos(la), -0.25 - rng() * 0.75, Math.sin(la)).normalize();
        const side = new THREE.Vector3(-Math.sin(la), 0, Math.cos(la));
        const root = hub.clone().addScaledVector(dir, -0.35).add(new THREE.Vector3(0, (rng() - 0.5) * 0.5, 0));
        const length = 0.75 + rng() * 0.6;
        const mid = root.clone().addScaledVector(dir, length * 0.4);
        const width = 0.095 + rng() * 0.05;
        const tip = root.clone().addScaledVector(dir, length);
        // Normals lean up and outward so a spray shades as one soft mass.
        const n = new THREE.Vector3(out.x * 0.5, 0.85, out.z * 0.5).normalize();
        c.copy(leafDark).lerp(leafLight, 0.25 + 0.6 * t * rng() + 0.15 * rng());
        const l0 = mid.clone().addScaledVector(side, width);
        const l1 = mid.clone().addScaledVector(side, -width);
        vert(root, n, c);
        vert(l0, n, c);
        vert(l1, n, c);
        vert(l0, n, c);
        vert(tip, n, c);
        vert(l1, n, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geometry;
}

/** Shared prototype mesh of a clump; instanced by the flora batcher, never disposed with a zone. */
export function getBambooClump(key: string): THREE.Mesh | null {
  const cached = prototypes.get(key);
  if (cached) return cached;
  const variant = (BAMBOO_CLUMP_KEYS as readonly string[]).indexOf(key);
  if (variant < 0) return null;
  if (!material) {
    material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    material.name = 'BambooClump';
    applyFoliageWindShader(material, 0.16);
  }
  const mesh = new THREE.Mesh(buildClump(variant), material);
  mesh.name = key;
  prototypes.set(key, mesh);
  return mesh;
}
