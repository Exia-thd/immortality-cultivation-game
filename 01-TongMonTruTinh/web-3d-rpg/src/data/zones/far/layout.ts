import { mulberry32 } from '../../../core/prng';
import type { CampSpec, PathSpec, PoiKind, PoiSpec, ZoneLayout } from '../types';
import type { FarZoneSpec } from './types';

type Point = { x: number; z: number };
const PORTAL = 820;

/** What fills the gaps between the hand-placed heights and landmarks, in order of placing. */
const FILLING: ReadonlyArray<PoiKind | 'camp'> = [
  'camp', 'mechanic', 'rare_herb', 'camp', 'stele', 'mechanic', 'camp', 'hidden_chest', 'trial_rings', 'mechanic', 'camp', 'rare_herb',
  'stele', 'camp', 'mechanic', 'trial_lamps', 'camp', 'hidden_chest', 'mechanic', 'camp', 'stele', 'rare_herb', 'mechanic', 'camp',
  'hidden_chest', 'mechanic', 'trial_rings', 'camp', 'mechanic', 'hidden_chest', 'trial_lamps', 'mechanic', 'rare_herb', 'camp', 'mechanic', 'hidden_chest',
];

/**
 * The heart of a far zone. Heights and landmarks are placed by hand; everything else goes where the emptiest ground is,
 * so that no place is far from something to do.
 */
export function layoutOf(zone: FarZoneSpec, seed: number): ZoneLayout {
  const rng = mulberry32(seed);
  const around = (p: Point, r: number): Point => {
    const a = rng() * Math.PI * 2;
    return { x: Math.round(p.x + Math.cos(a) * r), z: Math.round(p.z + Math.sin(a) * r) };
  };
  const plateaus = zone.heights.map(([name, x, z, radius, height, monument], i) => ({ id: `${zone.id}-p${i + 1}`, name, x, z, radius, height, monument }));
  const landmarks = zone.landmarks.map((l) => ({ ...l }));
  const taken: Point[] = [
    { x: 0, z: 0 },
    ...plateaus,
    ...landmarks,
    // Gates stand only on the sides where the 6 x 3 grid goes on.
    ...(zone.gridRow < 2 ? [{ x: 0, z: PORTAL }] : []),
    ...(zone.gridRow > 0 ? [{ x: 0, z: -PORTAL }] : []),
    ...(zone.gridCol < 5 ? [{ x: PORTAL, z: 0 }] : []),
    ...(zone.gridCol > 0 ? [{ x: -PORTAL, z: 0 }] : []),
  ];
  const distance = (p: Point): number => Math.min(...taken.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));

  const side = rng() < 0.5 ? 1 : -1;
  const near = [{ x: side * 86, z: -78 }, { x: -side * 92, z: 84 }];
  const camps: CampSpec[] = [
    { ...near[0], count: 3 },
    { ...near[1], count: 3 },
    ...plateaus.slice(1).map((p) => ({ ...around(p, 12), count: 4, gold: true })),
  ];
  const pois: PoiSpec[] = [
    { kind: 'mechanic', x: -side * 74, z: -70 },
    { kind: 'mechanic', x: side * 150, z: 128 },
  ];
  taken.push(...near, ...pois);

  const free: Point[] = [];
  for (let x = -780; x <= 780; x += 30) {
    for (let z = -780; z <= 780; z += 30) {
      const p = { x: x + Math.round((rng() - 0.5) * 22), z: z + Math.round((rng() - 0.5) * 22) };
      // Clear of the compass roads, which carry travellers from gate to gate.
      if (Math.hypot(p.x, p.z) < 775 && Math.abs(p.x) > 34 && Math.abs(p.z) > 34) free.push(p);
    }
  }
  for (const kind of FILLING) {
    const at = free.reduce((best, p) => (distance(p) > distance(best) ? p : best));
    taken.push(at);
    if (kind === 'camp') camps.push({ ...at, count: 4, gold: camps.length % 4 === 0 });
    else pois.push({ kind, ...at });
  }

  const floatingIslands = zone.skyIslands.map((name, i) => {
    let at: Point = { x: 0, z: 0 };
    let best = -1;
    for (let n = 0; n < 40; n++) {
      const a = ((i + rng() * 0.8) / zone.skyIslands.length) * Math.PI * 2 + 0.4;
      const r = 230 + rng() * 420;
      const p = { x: Math.round(Math.cos(a) * r), z: Math.round(Math.sin(a) * r) };
      const room = Math.min(...[...plateaus, ...landmarks].map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
      if (room > best) {
        best = room;
        at = p;
      }
    }
    return { id: `${zone.id}-sky-${i + 1}`, name, ...at, y: 66 + i * 7, radius: 18 + (i % 3) * 2 };
  });

  const paths = plateaus.map((p): PathSpec => {
    const d = Math.hypot(p.x, p.z);
    const bend = (rng() - 0.5) * d * 0.34;
    return [0.09, 0.36, 0.66, 1 - (p.radius * 0.9) / d].map((k) => {
      const off = Math.sin(k * Math.PI) * bend;
      return [Math.round(p.x * k - (p.z / d) * off), Math.round(p.z * k + (p.x / d) * off)] as const;
    });
  });
  const beside = (i: number, k: number): readonly [number, number] => {
    const [x, z] = paths[i][k];
    return [x + 16, z - 14];
  };
  return {
    zoneId: zone.id,
    plateaus,
    floatingIslands,
    bossPos: { x: plateaus[0].x, z: plateaus[0].z },
    camps,
    miniBosses: [1, 3].map((i) => ({ x: plateaus[i].x + 14, z: plateaus[i].z - 14, place: plateaus[i].name })),
    landmarks,
    pois,
    paths,
    shrines: [[24, 28], [-38, -36], ...[1, 2, 3].map((i) => [plateaus[i].x - 20, plateaus[i].z - 16] as const)],
    altars: (['atk', 'speed', 'crit', 'atk'] as const).map((buffKind, i) => {
      const [x, z] = beside(i, 1);
      return { buffKind, x, z };
    }),
    hazards: [0, 1, 2, 3, 4, 1].map((i, n) => {
      const [x, z] = paths[i][n < 3 ? 2 : 1];
      return [x - 24 - n * 2, z + 22] as const;
    }),
  };
}
