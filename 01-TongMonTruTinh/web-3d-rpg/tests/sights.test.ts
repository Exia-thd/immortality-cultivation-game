import { describe, expect, it } from 'vitest';
import { getZoneSurfaceHeight } from '../src/core/groundDetail';
import { generateOpenZoneBlueprint } from '../src/core/openWorldGenerator';
import { DESTINATIONS } from '../src/data/zones/destinations';

const ID = 'sanctuary';
const CORE = 900;
const bp = generateOpenZoneBlueprint(ID, 'pham_nhan');
const h = (x: number, z: number): number => getZoneSurfaceHeight(ID, x, z);

/** Points every 25 m: the hand-made trails and the four roads out of the square. */
const roads = [[[0, 30], [0, 300]], [[0, -30], [0, -330]], [[30, 0], [300, 0]], [[-30, 0], [-300, 0]]] as const;
const trails = [...bp.paths.filter((p) => p.every(([x, z]) => Math.hypot(x, z) < CORE)), ...roads].map((path) => {
  const out: Array<[number, number]> = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 25);
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
});

function sees(x: number, z: number, at: { x: number; z: number; y: number }): boolean {
  const from = h(x, z) + 3;
  const far = Math.hypot(at.x - x, at.z - z);
  for (let d = 12; d < far - 12; d += 8) {
    const t = d / far;
    if (h(x + (at.x - x) * t, z + (at.z - z) * t) > from + (at.y - from) * t) return false;
  }
  return true;
}

const top = (x: number, z: number, up: number, reach: number) => ({ x, z, y: h(x, z) + up, reach });
const sights = [
  ...bp.landmarks.map((l) => top(l.x, l.z, 18, 900)),
  ...bp.vistas.map((v) => top(v.x, v.z, 12, 600)),
  ...bp.camps.map((c) => top(c.x, c.z, 3, 180)),
  ...bp.pois.map((p) => top(p.x, p.z, 3, 180)),
  ...bp.villages.map((v) => top(v.x, v.z, 6, 400)),
];

describe('what the traveller sees in Thanh Vân', () => {
  it('has two places to go to in view every 25 m of the main trails', () => {
    const poor = trails.flat().filter(([x, z]) => sights.filter((s) => {
      const d = Math.hypot(s.x - x, s.z - z);
      return d > 25 && d < s.reach && sees(x, z, s);
    }).length < 2);
    expect(trails.flat().length).toBeGreaterThan(80);
    expect(poor).toEqual([]);
  });

  it('hides and shows the great landmark at least four times along the trails', () => {
    const great = bp.landmarks.find((l) => l.prefab === DESTINATIONS[ID].great)!;
    const at = top(great.x, great.z, 18, 0);
    const screens = DESTINATIONS[ID].screens!;
    /** The pines of a screen stand 10 m tall and close enough together to see nothing through them. */
    const screened = (x: number, z: number): boolean => screens.some(([sx, sz, radius]) => {
      const far = Math.hypot(at.x - x, at.z - z);
      const [ux, uz] = [(at.x - x) / far, (at.z - z) / far];
      const along = (sx - x) * ux + (sz - z) * uz;
      if (along < 0 || along > far || Math.abs((sx - x) * uz - (sz - z) * ux) > radius * 0.8) return false;
      return h(sx, sz) + 10 > h(x, z) + 3 + ((at.y - h(x, z) - 3) * along) / far;
    });
    const reveals = trails.map((t) => t.map(([x, z]) => (sees(x, z, at) && !screened(x, z) ? '#' : '.')).join('')).join(' ').match(/\.#/g);
    expect(reveals?.length).toBeGreaterThanOrEqual(4);
    for (const [x, z, r] of screens) for (const p of [...bp.pois, ...bp.vistas, ...bp.camps, ...bp.chests]) expect(Math.hypot(p.x - x, p.z - z), p.id).toBeGreaterThan(r + 4);
  });
});
