import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { grassAt } from '../src/core/grassClumps';
import { DETAIL_SEGMENTS, detailMask, getZoneSurfaceHeight } from '../src/core/groundDetail';
import { getWildSites, getZoneTerrainHeight, OPEN_WORLD_REGIONS, WATER_LEVEL, ZONE_PORTALS } from '../src/core/openWorldGenerator';
import { mulberry32 } from '../src/core/prng';
import { getZoneVillages, wildRoadDistance } from '../src/core/wilds';
import { getGroundLayerKeys } from '../src/data/assetManifest';
import { createInstancedGrassField } from '../src/engine/instancedGrass';
import { packGroundTexels } from '../src/engine/world/groundLayers';
import { createTerrainChunks } from '../src/engine/world/terrainChunks';
import { WorkQueue } from '../src/engine/world/workQueue';
import { MID_RANGE, NEAR_RANGE, strideAt, tileVertexCount } from '../src/engine/world/fineTerrain';

const ZONES = OPEN_WORLD_REGIONS.map((z) => z.id);

describe.each(ZONES)("ground of '%s'", (zone) => {
  const gap = (x: number, z: number): number => Math.abs(getZoneSurfaceHeight(zone, x, z) - getZoneTerrainHeight(zone, x, z));

  it('keeps the plain landform under everything that has a fixed place', () => {
    // On a 2 m grid the creases of the 11 m grid are cut a little; a hand's breadth at most.
    const spots = [...getZoneVillages(zone), ...getWildSites(zone), ...ZONE_PORTALS[zone]];
    for (const s of spots) {
      expect(detailMask(zone, s.x, s.z)).toBe(0);
      expect(gap(s.x, s.z)).toBeLessThan(0.8);
    }
    for (const [x, z] of [[0, 0], [300, 300], [-500, 420], [0, 820]]) expect(gap(x, z)).toBeLessThan(1e-3);
  });

  it('adds real shape in the wilds and never moves the shoreline', () => {
    const rng = mulberry32(7);
    let shaped = 0;
    let total = 0;
    for (let i = 0; i < 500; i++) {
      const a = rng() * Math.PI * 2;
      const r = 1250 + rng() * 3300;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const base = getZoneTerrainHeight(zone, x, z);
      const top = getZoneSurfaceHeight(zone, x, z);
      expect(Math.abs(top - base)).toBeLessThan(6);
      if (base > WATER_LEVEL + 1.6) expect(top).toBeGreaterThan(WATER_LEVEL);
      if (wildRoadDistance(zone, x, z) < 10) expect(Math.abs(top - base)).toBeLessThan(0.8);
      total++;
      if (Math.abs(top - base) > 0.12) shaped++;
    }
    expect(shaped / total).toBeGreaterThan(0.3);
  });
});

describe('fine ground tiles', () => {
  it('spends vertices near the player', () => {
    expect(strideAt(0)).toBe(1);
    expect(strideAt(NEAR_RANGE + 1)).toBe(2);
    expect(strideAt(MID_RANGE + 1)).toBe(0);
    expect(tileVertexCount(1)).toBe((DETAIL_SEGMENTS + 1) ** 2 + DETAIL_SEGMENTS * 4);
    expect(tileVertexCount(2)).toBeLessThan(tileVertexCount(1) / 3);
  });
});

describe('coarse ground under fine tiles', () => {
  it('leaves out only what the fine tiles cover, and brings it back', () => {
    const queue = new WorkQueue();
    let on = false;
    const covered = (x: number, z: number): boolean => on && x >= 1000 && x < 1125 && z >= 1000 && z < 1125;
    const chunks = createTerrainChunks({ halfSize: 5000, material: new THREE.MeshBasicMaterial(), height: () => 0, color: () => undefined, queue, covered });
    chunks.update(1060, 1060);
    queue.drain();
    chunks.settle();
    const area = (): number => {
      let sum = 0;
      for (const mesh of chunks.group.children as THREE.Mesh[]) {
        const { index, attributes, drawRange } = mesh.geometry;
        const p = attributes.position;
        const end = Math.min(index!.count, drawRange.count);
        for (let i = 0; i < end; i += 3) {
          const [a, b, c] = [index!.getX(i), index!.getX(i + 1), index!.getX(i + 2)];
          sum += Math.abs((p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a)) - (p.getX(c) - p.getX(a)) * (p.getZ(b) - p.getZ(a))) / 2;
        }
      }
      return sum;
    };
    const whole = area();
    on = true;
    chunks.recut(1060, 1060, 80);
    chunks.settle();
    const hole = whole - area();
    // Quads on the border stay, so the hole is a little smaller than the tile and never larger.
    expect(hole).toBeLessThanOrEqual(125 * 125 + 1);
    expect(hole).toBeGreaterThan(90 * 90);
    on = false;
    chunks.recut(1060, 1060, 80);
    chunks.settle();
    expect(area()).toBeCloseTo(whole, 0);
    chunks.dispose();
  });
});

describe('ground pictures', () => {
  it('stores brightness relative to the layer, roughness and the normal', () => {
    const out = new Uint8Array(8);
    packGroundTexels([50, 50, 50, 255, 150, 150, 150, 255], [10, 20, 255, 255, 30, 40, 255, 255], [7, 0, 0, 255, 9, 0, 0, 255], out);
    expect([...out]).toEqual([64, 7, 10, 20, 192, 9, 30, 40]);
  });

  it('gives every zone four different ground pictures', () => {
    for (const zone of ZONES) expect(new Set(getGroundLayerKeys(zone)).size).toBe(4);
  });
});

describe('grass', () => {
  it('grows in clumps of several heights with flowers in patches', () => {
    const rng = mulberry32(3);
    const kinds = { short: 0, tall: 0, flower: 0 };
    let bare = 0;
    for (let i = 0; i < 6000; i++) {
      const blade = grassAt(rng() * 400, rng() * 400, rng(), 5);
      if (!blade) bare++;
      else {
        kinds[blade.kind]++;
        expect(blade.scale).toBeGreaterThan(0.25);
        expect(blade.scale).toBeLessThan(3);
      }
    }
    expect(bare / 6000).toBeGreaterThan(0.15);
    expect(bare / 6000).toBeLessThan(0.6);
    expect(kinds.tall / 6000).toBeGreaterThan(0.08);
    expect(kinds.flower / 6000).toBeGreaterThan(0.01);
    expect(kinds.flower / 6000).toBeLessThan(0.12);
  });

  it('keeps off roads, cliffs and water', () => {
    // A road along x, a cliff beyond z = 20, water below x = -20.
    const height = (x: number, z: number): number => (x < -20 ? WATER_LEVEL - 1 : 5) + Math.max(0, z - 20) * 1.5;
    const field = createInstancedGrassField({ zoneId: 'sanctuary', hasWater: true, getGroundHeight: height, isBlockedForGrass: (_x, z) => Math.abs(z) < 3 });
    const m = new THREE.Matrix4();
    let planted = 0;
    for (let i = 0; i < field.mesh.count; i++) {
      field.mesh.getMatrixAt(i, m);
      if (m.elements[5] === 0) continue;
      planted++;
      const x = m.elements[12];
      const z = m.elements[14];
      expect(Math.abs(z)).toBeGreaterThanOrEqual(3);
      expect(z).toBeLessThan(20.8);
      expect(x).toBeGreaterThanOrEqual(-20);
    }
    expect(planted).toBeGreaterThan(2000);
    field.dispose();
  });
});
