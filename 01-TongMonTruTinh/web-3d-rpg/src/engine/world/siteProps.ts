import type { AssetLibrary } from '../assetLoader';
import type { CampStyle } from '../../core/siteActivity';
import { createCurvedRoof, type LandmarkBuild, PartKit } from './landmarkParts';

const WOOD = 0x6b4a35;
const CHAR = 0x2b2624;

function firePit(k: PartKit, roll: number): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + roll;
    k.box(0.5, 0.34, 0.4, 0x77736a, [Math.cos(a) * 1.15, 0.1, Math.sin(a) * 1.15], [0, -a, 0.1]);
  }
  for (let i = 0; i < 3; i++) k.cyl(0.09, 0.12, 1.5, 5, CHAR, [0, 0.16 + i * 0.07, 0], [Math.PI / 2, 0, i * 1.1 + roll]);
}

/** Cold ashes: someone camped here once. */
export function buildAshes(assets: AssetLibrary, roll: number): LandmarkBuild {
  const k = new PartKit();
  k.cyl(1, 1.1, 0.08, 10, 0x3a3634, [0, 0.03, 0]);
  firePit(k, roll * 6);
  if (roll > 0.5) k.box(2.2, 0.1, 1.2, WOOD, [2.6, 0.12, 0.8], [0.12, roll * 5, 0.06]);
  if (roll < 0.6) k.cyl(0.07, 0.09, 1.7, 5, WOOD, [-2.2, 0.7, 1.4], [0.3, 0, 0.35]);
  return k.build(assets);
}

function flag(k: PartKit, x: number, z: number, color: number): void {
  k.cyl(0.09, 0.12, 5, 6, WOOD, [x, 2.4, z]);
  k.box(1.5, 2.1, 0.06, color, [x + 0.8, 3.7, z]);
  k.box(1.7, 0.12, 0.12, WOOD, [x + 0.75, 4.8, z]);
}

/** What tells one kind of camp from another at a distance. */
export function buildCampProps(assets: AssetLibrary, style: CampStyle): LandmarkBuild | null {
  const k = new PartKit();
  if (style === 'patrol') {
    // A lookout on stilts.
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.cyl(0.11, 0.15, 4.4, 6, WOOD, [x + 6, 2.1, z - 5]);
    k.box(2.8, 0.18, 2.8, 0x7d5a40, [6, 4.3, -5]);
    k.add(createCurvedRoof(1.9, 1.1), 0x7f2f2a, [6, 5.9, -5]);
    for (const s of [-1, 1]) k.cyl(0.07, 0.07, 1.7, 5, WOOD, [6 + s * 1.1, 5.1, -5]);
    k.block(6, -5, 1.2, 1.2, 0, 4.4);
  } else if (style === 'hoard') {
    flag(k, -4.5, -4.5, 0xb8862b);
    flag(k, 3.2, -5, 0xb8862b);
  } else if (style === 'nest') {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = 2.4 + (i % 3) * 0.9;
      k.cyl(0.14, 0.5, 2.6 + (i % 3), 6, 0x4b3f36, [Math.cos(a) * r, 0.9, Math.sin(a) * r], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]);
    }
    for (let i = 0; i < 5; i++) k.cyl(0.18, 0.36, 0.8, 8, 0xb7e36a, [Math.cos(i * 1.26) * 1.7, 0.35, Math.sin(i * 1.26) * 1.7], undefined, true);
  } else if (style === 'feud') {
    flag(k, -7.5, 0, 0x2f5fa8);
    flag(k, 6.8, 0, 0xa83232);
  } else return null;
  return k.build(assets);
}

export const VISTA_TOP = 15.4;

/** An open watchtower of four stages; the gem on top is lit by whoever opens it. */
export function buildVistaTower(assets: AssetLibrary, central: boolean): LandmarkBuild {
  const k = new PartKit();
  const roof = central ? 0x2f6f73 : 0x4a5d6e;
  k.cyl(4, 4.6, 1.1, 8, 0x8b867a, [0, 0.2, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    k.cyl(0.2, 0.3, 12.2, 8, 0x8f3b32, [x * 1.75, 6.4, z * 1.75], [z * 0.035, 0, -x * 0.035]);
    k.cyl(0.1, 0.1, 5, 5, WOOD, [x * 1.8, 3, 0], [x ? 0.62 : 0, 0, 0]);
  }
  for (let i = 0; i < 3; i++) {
    const half = 3.1 - i * 0.35;
    const y = 4 + i * 3.8;
    k.box(half * 1.5, 0.2, half * 1.5, 0x7d5a40, [0, y, 0]);
    k.add(createCurvedRoof(half, 1.25, 1), roof, [0, y + 2.6, 0]);
  }
  k.box(0.8, 11, 0.16, 0xc9b48a, [0, 6, 1.95]);
  k.cyl(0.1, 0.5, 1.6, 8, 0xc9a24a, [0, 14.4, 0]);
  k.block(0, 0, 1.9, 1.9, 0, 12);
  return k.build(assets);
}
