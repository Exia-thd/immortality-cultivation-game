import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ALL_HERO_IDS, buildDefaultSquadFor } from '../src/core/genshinMechanics';
import { OPEN_WORLD_REGIONS } from '../src/core/openWorldGenerator';
import { filterRoster, HERO_STYLES, isPureStyle, PURE_SQUAD, PURE_STARTER, resolveRosterMode } from '../src/data/heroes/styles';
import { HERO_CLASSES } from '../src/data/heroes/index';
import { ZONE_PALETTES } from '../src/data/zones/palettes';
import { clusterDecimate } from '../src/engine/meshDecimate';
import { OcclusionManager } from '../src/engine/occlusionManager';
import { isToonMaterial, toonifyCharacterMesh } from '../src/engine/toonCharacter';
import { getPaintedTree, PAINTED_TREE_KEYS } from '../src/engine/world/paintedTrees';
import { BAMBOO_CLUMP_KEYS, getBambooClump } from '../src/engine/world/bamboo';
import { StaticBatcher } from '../src/engine/world/staticBatcher';
import { hasSkillGlyph } from '../src/ui/skillIcons';

describe('roster style filter', () => {
  it('tags every hero and filters by style', () => {
    expect(Object.keys(HERO_STYLES).sort()).toEqual(Object.keys(HERO_CLASSES).sort());
    const pure = filterRoster(ALL_HERO_IDS, 'pure');
    expect(pure.length).toBeGreaterThanOrEqual(10);
    expect(pure.every((id) => ['xianxia', 'wuxia'].includes(HERO_STYLES[id]))).toBe(true);
    expect(filterRoster(ALL_HERO_IDS, 'all')).toHaveLength(ALL_HERO_IDS.length);
  });

  it('never hides the selected hero or the squad', () => {
    expect(filterRoster(ALL_HERO_IDS, 'pure', ['HaiYenHaNhat'])).toContain('HaiYenHaNhat');
  });

  it('starts new players pure and leaves returning players alone', () => {
    expect(resolveRosterMode(null, false)).toBe('pure');
    expect(resolveRosterMode(null, true)).toBe('all');
    expect(resolveRosterMode('pure', true)).toBe('pure');
    expect(resolveRosterMode('garbage', false)).toBe('pure');
    const squad = buildDefaultSquadFor(PURE_STARTER, PURE_SQUAD);
    expect(new Set(squad).size).toBe(4);
    expect(squad.every(isPureStyle)).toBe(true);
  });
});

describe('skill icons', () => {
  it('has a glyph for every hero skill and ultimate', () => {
    const missing = ALL_HERO_IDS.flatMap((id) => [...HERO_CLASSES[id].skills.map((s) => s.icon), HERO_CLASSES[id].ultimate.icon]).filter((i) => !hasSkillGlyph(i));
    expect(missing).toEqual([]);
  });
});

describe('zone palettes', () => {
  it('gives every region a complete palette and keeps loose sky colours out of the region table', () => {
    const shape = (o: object): string => Object.keys(o).sort().join();
    const reference = ZONE_PALETTES.sanctuary;
    for (const region of OPEN_WORLD_REGIONS) {
      expect(region.palette).toBe(ZONE_PALETTES[region.id]);
      expect(shape(region.palette)).toBe(shape(reference));
      expect(shape(region.palette.sky)).toBe(shape(reference.sky));
      expect(shape(region.palette.grade)).toBe(shape(reference.grade));
    }
    expect(ZONE_PALETTES.bamboo_forest.godRays).toBeGreaterThan(0);
    expect(ZONE_PALETTES.peach_valley.godRays).toBeGreaterThan(0);
  });
});

describe('toon characters', () => {
  it('patches lit and unlit character materials', () => {
    for (const material of [new THREE.MeshStandardMaterial({ name: 'Body' }), new THREE.MeshBasicMaterial({ name: 'Hair' })]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
      toonifyCharacterMesh(mesh, 1, 1);
      expect(isToonMaterial(mesh.material as THREE.Material)).toBe(true);
    }
  });
});

describe('scenery budget', () => {
  it('decimates dense scans without moving their silhouette', () => {
    const dense = new THREE.SphereGeometry(1, 128, 96);
    const light = clusterDecimate(dense, 20);
    expect(light.index!.count).toBeLessThan(dense.index!.count / 4);
    light.computeBoundingSphere();
    expect(light.boundingSphere!.radius).toBeGreaterThan(0.93);
    expect(light.boundingSphere!.radius).toBeLessThan(1.02);
  });

  it('builds tall bamboo clumps under 2.5k triangles', () => {
    for (const key of BAMBOO_CLUMP_KEYS) {
      const geometry = getBambooClump(key)!.geometry;
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.max.y).toBeGreaterThan(8);
      expect(geometry.attributes.position.count / 3).toBeLessThan(2500);
    }
  });

  it('builds painted trees with a trunk on the origin under 4k triangles', () => {
    for (const key of PAINTED_TREE_KEYS) {
      const { geometry } = getPaintedTree(key)!;
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(max.y).toBeGreaterThan(8);
      expect(min.y).toBeLessThan(0);
      expect(min.y).toBeGreaterThan(-1.2);
      expect(geometry.attributes.position.count / 3).toBeLessThan(4000);
      expect(Array.from(geometry.attributes.normal.array).every(Number.isFinite)).toBe(true);
    }
  });

  it('batches repeated props and still lets the camera hide one of them', () => {
    const world = new THREE.Group();
    const geometry = new THREE.BoxGeometry();
    const material = new THREE.MeshBasicMaterial();
    const batcher = new StaticBatcher();
    const roots = [0, 5, 10].map((x) => {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(geometry, material));
      root.position.set(x, 0, 0);
      world.add(root);
      batcher.add(root);
      return root;
    });
    expect(batcher.build(world).calls).toBe(1);
    const batch = world.children[0] as THREE.InstancedMesh;
    const scaleOf = (i: number): number => {
      const m = new THREE.Matrix4();
      batch.getMatrixAt(i, m);
      return m.elements[0];
    };
    const occlusion = new OcclusionManager();
    occlusion.setOccluders(roots);
    occlusion.update(new THREE.Vector3(2, 2, 0), new THREE.Vector3(8, 0, 0), 0.016);
    expect([scaleOf(0), scaleOf(1), scaleOf(2)]).toEqual([1, 0, 1]);
    occlusion.clear();
    expect(scaleOf(1)).toBe(1);
  });
});
