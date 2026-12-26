import * as THREE from 'three';
import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import { mulberry32 } from '../../core/prng';
import { perFarZone } from '../../data/zones/far';
import { wildRoadDistance, type VillageSpec } from '../../core/wilds';
import type { AssetLibrary } from '../assetLoader';
import { createCurvedRoof, PartKit, type LandmarkBuild } from './landmarks';

interface VillageStyle {
  wall: number;
  timber: number;
  roof: number;
  roofAlt: number;
  stone: number;
  cloth: number;
  window: number;
}

const STYLES: Record<OpenWorldRegionId, VillageStyle> = {
  sanctuary: { wall: 0xe6dcc4, timber: 0x6b3f26, roof: 0x3f6a63, roofAlt: 0x4d5f73, stone: 0x8d8a80, cloth: 0x2f6f8f, window: 0xffcf87 },
  bamboo_forest: { wall: 0xc9c49a, timber: 0x5c6b34, roof: 0x5a6b3f, roofAlt: 0x7a7444, stone: 0x7b8272, cloth: 0x3f7d53, window: 0xffe19a },
  peach_valley: { wall: 0xf0e2d6, timber: 0x7a3b34, roof: 0x8c4a52, roofAlt: 0x6d5570, stone: 0x9a9088, cloth: 0xc56a86, window: 0xffc7a0 },
  snow_peaks: { wall: 0xb9a58c, timber: 0x4a3426, roof: 0xdfe8ef, roofAlt: 0xc7d5e0, stone: 0x83909c, cloth: 0x8c2f2f, window: 0xffb25e },
  volcanic_basin: { wall: 0x8f7a6c, timber: 0x33241f, roof: 0x4a3a3a, roofAlt: 0x6b3a2c, stone: 0x5a4e4a, cloth: 0xb4532a, window: 0xff8a3d },
  thunder_ruins: { wall: 0xb7b3c4, timber: 0x3d3752, roof: 0x4b4a72, roofAlt: 0x5c5570, stone: 0x77758c, cloth: 0x6a4fa8, window: 0xc9b6ff },
  ...perFarZone((z) => z.village),
};

/** A quarter turn keeps the walls on the axes, so the solid boxes match them exactly. */
function house(k: PartKit, s: VillageStyle, x: number, y: number, z: number, quarter: number, width: number, depth: number, storeys: number, roof: number): void {
  const rot = quarter * (Math.PI / 2);
  const cos = Math.round(Math.cos(rot));
  const sin = Math.round(Math.sin(rot));
  const at = (lx: number, ly: number, lz: number): readonly [number, number, number] => [x + lx * cos + lz * sin, y + ly, z - lx * sin + lz * cos];
  const box = (w: number, h: number, d: number, color: number, lx: number, ly: number, lz: number, glow = false): void => {
    k.box(w, h, d, color, at(lx, ly, lz), [0, rot, 0], glow);
  };
  box(width + 1.4, 2.4, depth + 1.4, s.stone, 0, -0.7, 0);
  let base = 0.5;
  let w = width;
  let d = depth;
  for (let f = 0; f < storeys; f++) {
    const h = f === 0 ? 3.1 : 2.6;
    box(w, h, d, s.wall, 0, base + h / 2, 0);
    for (const px of [-1, -0.34, 0.34, 1]) for (const pz of [-1, 1]) box(0.24, h, 0.24, s.timber, (px * w) / 2, base + h / 2, (pz * d) / 2);
    for (const pz of [-1, 1]) box(w + 0.3, 0.24, 0.3, s.timber, 0, base + h - 0.12, (pz * d) / 2);
    for (const px of [-1, 1]) {
      box(1.25, 1.1, 0.12, s.window, px * w * 0.33, base + h * 0.54, d / 2 + 0.02, true);
      box(0.08, 1.1, 0.2, s.timber, px * w * 0.33, base + h * 0.54, d / 2 + 0.04);
      box(1.1, 1, 0.12, s.window, px * w * 0.26, base + h * 0.54, -d / 2 - 0.02, true);
    }
    if (f === 0) {
      box(1.7, 2.3, 0.16, s.timber, 0, base + 1.15, d / 2 + 0.05);
      box(1.5, 0.25, 0.8, s.stone, 0, 0.2, d / 2 + 0.95);
    }
    base += h;
    const eave = createCurvedRoof(1, f === storeys - 1 ? 2.3 : 0.8, f === storeys - 1 ? 0.06 : 0.55);
    eave.scale(w / 2 + 1.15, 1, d / 2 + 1.15);
    k.add(eave, roof, at(0, base - 0.15, 0), [0, rot, 0]);
    base += f === storeys - 1 ? 0 : 0.35;
    w *= 0.76;
    d *= 0.76;
  }
  const halfX = (cos !== 0 ? width : depth) / 2 + 0.15;
  const halfZ = (cos !== 0 ? depth : width) / 2 + 0.15;
  k.block(x, z, halfX, halfZ, y - 3, y + base + 1.4);
}

function lamp(k: PartKit, s: VillageStyle, x: number, y: number, z: number): void {
  k.cyl(0.1, 0.14, 3.2, 6, s.timber, [x, y + 1.4, z]);
  k.box(1.1, 0.1, 0.1, s.timber, [x + 0.4, y + 2.95, z]);
  k.cyl(0.24, 0.24, 0.6, 8, s.window, [x + 0.8, y + 2.5, z], undefined, true);
}

function stall(k: PartKit, s: VillageStyle, x: number, y: number, z: number, turn: number): void {
  const c = Math.cos(turn);
  const n = Math.sin(turn);
  const at = (lx: number, ly: number, lz: number): readonly [number, number, number] => [x + lx * c + lz * n, y + ly, z - lx * n + lz * c];
  for (const px of [-1.5, 1.5]) for (const pz of [-0.9, 0.9]) k.cyl(0.07, 0.07, 2.5, 5, s.timber, at(px, 1.2, pz));
  k.box(3.6, 0.1, 2.5, s.cloth, at(0, 2.5, 0), [0.14, turn, 0]);
  k.box(3, 0.9, 1, s.timber, at(0, 0.45, 0.3), [0, turn, 0]);
  for (let i = 0; i < 4; i++) k.add(new THREE.SphereGeometry(0.22, 7, 5), [0xd98c3f, 0x9db35a, 0xc25b4a, 0xe5d6a4][i], at(-1.05 + i * 0.7, 1.05, 0.3));
  k.block(x, z, 1.5, 1.5, y - 1, y + 1);
}

/** One settlement, baked into a wall mesh and a glowing window mesh. Positions are relative to the village centre. */
export function buildVillage(assets: AssetLibrary, zoneId: OpenWorldRegionId, v: VillageSpec, height: (x: number, z: number) => number): LandmarkBuild {
  const s = STYLES[zoneId];
  const k = new PartKit();
  const rng = mulberry32(4200 + v.index * 97 + v.x);
  // The well everyone meets at.
  k.cyl(1.25, 1.35, 1, 12, s.stone, [0, 0.35, 0]);
  k.cyl(1, 1, 0.1, 12, 0x1c3440, [0, 0.82, 0]);
  for (const side of [-1, 1]) k.cyl(0.09, 0.11, 2.6, 6, s.timber, [side * 1.15, 1.5, 0]);
  k.add(createCurvedRoof(1.9, 0.9, 0.2), s.roof, [0, 2.7, 0]);
  k.block(0, 0, 1.3, 1.3, -1, 1);

  const placed: Array<readonly [number, number]> = [];
  let built = 0;
  const wanted = 8 + (v.index % 3);
  for (let i = 0; i < 34 && built < wanted; i++) {
    const outer = i >= 14;
    const a = outer ? ((i - 14) / 20) * Math.PI * 2 + 0.24 : (i / 14) * Math.PI * 2;
    const r = (outer ? 38 : 22) + rng() * 4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (wildRoadDistance(zoneId, v.x + x, v.z + z) < 10) continue;
    if (Math.hypot(x - 9, z - 9) < 8 || Math.hypot(x + 10, z + 9) < 9) continue; // Waypoint and shrine.
    if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 13.5)) continue;
    placed.push([x, z]);
    const width = 6.4 + rng() * 2.4;
    const depth = 5 + rng() * 1.6;
    // Front door toward the well.
    const quarter = Math.abs(x) > Math.abs(z) ? (x > 0 ? 3 : 1) : z > 0 ? 2 : 0;
    house(k, s, x, height(v.x + x, v.z + z) - v.y, z, quarter, width, depth, built === 0 ? 2 : rng() < 0.28 ? 2 : 1, rng() < 0.3 ? s.roofAlt : s.roof);
    built += 1;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    lamp(k, s, Math.cos(a) * 13, height(v.x + Math.cos(a) * 13, v.z + Math.sin(a) * 13) - v.y, Math.sin(a) * 13);
  }
  stall(k, s, 11, 0, -10, 0.6);
  stall(k, s, -12, 0, 8, 2.2);
  const out = k.build(assets);
  out.root.position.set(v.x, v.y, v.z);
  out.root.name = `Village_${v.id}`;
  return out;
}
