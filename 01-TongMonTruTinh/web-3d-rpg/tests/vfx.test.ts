import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ElementType } from '../src/core/types';
import { ATTACK_SWINGS, COMBO_SWINGS, swingTiming } from '../src/data/attackSwings';
import { HERO_CLASSES } from '../src/data/heroes/index';
import { ELEMENT_KITS, REACTION_ELEMENTS, SKILL_RECIPES, type SkillKind } from '../src/data/vfx/skillVfx';
import type { AssetLibrary } from '../src/engine/assetLoader';
import { ELEMENT_COLORS, setStrokeSeed } from '../src/engine/vfx/stroke/palette';
import { ParticlePool } from '../src/engine/vfx/stroke/ParticlePool';
import { ATLAS_GRID, buildStrokeAtlas, STROKE_CELLS } from '../src/engine/vfx/stroke/strokeAtlas';
import { StrokePool } from '../src/engine/vfx/stroke/StrokePool';
import { VfxSystem } from '../src/engine/vfxSystem';

const at = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const ELEMENTS = Object.keys(ELEMENT_COLORS) as ElementType[];

function countObjects(scene: THREE.Scene): number {
  let n = 0;
  scene.traverse(() => n++);
  return n;
}

describe('stroke atlas', () => {
  const cell = 48;
  const side = cell * ATLAS_GRID;
  const data = buildStrokeAtlas(cell);
  it.each(STROKE_CELLS.map((name, i) => [name, i] as const))('%s fills its cell and stays inside it', (_, index) => {
    const ox = (index % ATLAS_GRID) * cell;
    const oy = Math.floor(index / ATLAS_GRID) * cell;
    let inside = 0;
    let border = 0;
    let peak = 0;
    for (let y = 0; y < cell; y++) {
      for (let x = 0; x < cell; x++) {
        const v = data[(oy + y) * side + ox + x];
        peak = Math.max(peak, v);
        if (v <= 64) continue;
        inside++;
        if (x === 0 || y === 0 || x === cell - 1 || y === cell - 1) border++;
      }
    }
    expect(peak).toBe(255);
    expect(inside / (cell * cell)).toBeGreaterThan(0.02);
    expect(border).toBe(0);
  });
});

describe('pools', () => {
  it('reuses particles beyond the capacity and hides the draw when all are gone', () => {
    const pool = new ParticlePool(16);
    pool.emit({ cell: 'ember', count: 50, at: at(), color: 0xff0000, life: [0.2, 0.3], size: [0.1, 0.1], speed: [1, 2] });
    expect(pool.active).toBe(16);
    expect(pool.mesh.visible).toBe(true);
    pool.update(0.5);
    expect(pool.active).toBe(0);
    expect(pool.mesh.visible).toBe(false);
  });

  it('uploads everything after a clear, even when new particles follow at once', () => {
    const pool = new ParticlePool(16);
    const buffer = (pool.mesh.geometry.getAttribute('iShape') as THREE.InterleavedBufferAttribute).data;
    pool.clear();
    pool.emit({ cell: 'ember', count: 1, at: at(), color: 0xff0000, life: [1, 1], size: [0.1, 0.1] });
    expect(buffer.updateRanges[0]).toEqual({ start: 0, count: pool.data.length });
  });

  it('gives the same particles for the same seed', () => {
    const run = (): number[] => {
      setStrokeSeed(3);
      const pool = new ParticlePool(8);
      pool.emit({ cell: 'leaf', count: 8, at: at(), color: 0x00ff00, life: [0.2, 0.9], size: [0.1, 0.4], speed: [1, 5] });
      return [...pool.data];
    };
    const first = run();
    const second = run();
    setStrokeSeed(null);
    expect(second).toEqual(first);
  });

  it('never creates more meshes, and a flying wave keeps its arc while others are taken over', () => {
    const pool = new StrokePool(() => 0);
    const meshes = pool.root.children.length;
    const wave = pool.heldArc({ color: 0xffffff, radius: 1, from: -1, to: 1 });
    for (let i = 0; i < 60; i++) pool.arc({ origin: at(), yaw: 0, color: 0xffffff, radius: 2, from: -1, to: 1 });
    pool.update(5);
    expect(pool.root.children.length).toBe(meshes);
    expect(pool.active).toBe(1);
    expect(wave.visible).toBe(true);
    pool.release(wave);
    expect(pool.active).toBe(0);
  });

  it('lays rings on the terrain', () => {
    const pool = new StrokePool((x) => x * 0.5);
    pool.ring({ center: at(2, 1, 0), radius: 4, color: 0xffffff });
    const mesh = pool.root.children.find((m) => m.visible) as THREE.Mesh;
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeCloseTo((pos.getX(i) + 2) * 0.5 + 0.09, 4);
  });
});

describe('basic attacks and impacts', () => {
  const vfx = (): { scene: THREE.Scene; vfx: VfxSystem } => {
    const scene = new THREE.Scene();
    return { scene, vfx: new VfxSystem(scene, {} as AssetLibrary) };
  };

  it('adds no scene objects for cuts, impacts and defence', () => {
    const { scene, vfx: v } = vfx();
    const before = countObjects(scene);
    COMBO_SWINGS.forEach((s) => v.spawnSlashArc(at(), 0, 0x38bdf8, 3, s));
    v.spawnHeavyWideSlashArc(at(), 0, 0x38bdf8);
    v.spawnVerticalLongCleave(at(), 0, 0x38bdf8);
    for (const element of ELEMENTS) for (const strength of ['normal', 'heavy', 'crit'] as const) v.hits.hit({ at: at(0, 1, 2), dir: at(0, 0, 1), element, strength });
    v.spawnParryBarrier(at(), 0);
    v.spawnParryClashBurst(at());
    v.spawnGuardBreakShatter(at());
    v.hits.dodge(at(), 0);
    v.hits.postureBreak(at(), 1.8);
    v.hits.execution(at(0, 0, 2), at(), 1.8);
    v.spawnShockwave(at(), 4, 0xffffff);
    v.spawnBurst(at(), 0xffffff, 20);
    expect(countObjects(scene)).toBe(before);
    expect(v.effects.length).toBe(0);
    for (let i = 0; i < 150; i++) v.update(1 / 60);
    expect(v.particles.active).toBe(0);
    expect(v.strokes.active).toBe(0);
  });

  it('gives a flying wave back to the pool', () => {
    const { scene, vfx: v } = vfx();
    const before = countObjects(scene);
    v.spawnBladeWave({ origin: at(), direction: at(0, 0, 1), speed: 9, damage: 1, element: 'Kim', color: 0xffffff });
    expect(v.strokes.active).toBe(2);
    v.removeProjectile(0);
    expect(v.strokes.active).toBe(0);
    expect(countObjects(scene)).toBe(before);
  });

  it('gives every element its own shape', () => {
    const shapes = ELEMENTS.map((element) => {
      const { vfx: v } = vfx();
      v.hits.debris(element, at(0, 1, 0), at(0, 0, 1));
      const cells = new Set<number>();
      for (let i = 0; i < v.particles.data.length; i += 24) if (v.particles.data[i + 7] > 0) cells.add(v.particles.data[i + 11]);
      return [...cells].sort().join();
    });
    expect(new Set(shapes).size).toBe(ELEMENTS.length);
  });

  it('starts every cut within 0.12 s of the button press', () => {
    for (const s of Object.values(ATTACK_SWINGS)) {
      const { delay, sweep } = swingTiming(s);
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThan(0.12);
      // The pose is held until the blade has passed.
      expect(delay + sweep).toBeLessThan(s.lock);
    }
  });
});

describe('skills by element', () => {
  const cells = (v: VfxSystem): Set<string> => {
    const out = new Set<string>();
    for (let i = 0; i < v.particles.data.length; i += 24) if (v.particles.data[i + 7] > 0) out.add(STROKE_CELLS[v.particles.data[i + 11]]);
    return out;
  };
  /** Lines with sharp corners, i.e. lightning. */
  const jagged = (v: VfxSystem): number =>
    v.strokes.root.children.filter((m) => {
      const mat = (m as THREE.Mesh).material as THREE.ShaderMaterial;
      return mat.name === 'StrokeLink' && mat.uniforms.uJag.value > 0.2;
    }).length;
  const make = (): { scene: THREE.Scene; v: VfxSystem } => {
    const scene = new THREE.Scene();
    return { scene, v: new VfxSystem(scene, {} as AssetLibrary) };
  };
  const castOn = (v: VfxSystem, kind: SkillKind, element: ElementType, radius = 5): void => {
    v.skills.cast({ kind, element, accent: 0xffffff, origin: at(), yaw: 0, radius, target: at(0, 0, 5), victims: [at(0, 0, 5), at(2, 0, 4)], end: kind === 'dash_slash' ? at(0, 0, 6) : undefined });
    if (kind === 'fan_projectiles') for (let i = 0; i < 5; i++) v.skills.missile({ origin: at(0, 1, 0), direction: at(i - 2, 0, 5), speed: 16, damage: 1, element });
    if (kind === 'projectile_aoe' || kind === 'water_surge') v.spawnBladeWave({ origin: at(0, 1, 0), direction: at(0, 0, 1), speed: 15, damage: 1, element, color: 1 });
  };
  const skills = Object.values(HERO_CLASSES).flatMap((h) => h.skills);

  it('draws every hero skill with shapes of its element, and lightning only for Loi', () => {
    expect(skills.length).toBe(159);
    for (const s of skills) {
      const { v } = make();
      castOn(v, s.kind, s.element, s.radius);
      // Missiles and waves shed their pieces in flight.
      for (let i = 0; i < 6; i++) v.update(1 / 60);
      const kit = ELEMENT_KITS[s.element];
      const own = [kit.rise, kit.fall, kit.missile, kit.mote, kit.mark, kit.dust].map((x) => x.cell);
      const drawn = cells(v);
      expect(own.some((c) => drawn.has(c)), `${s.id}: ${[...drawn].join()}`).toBe(true);
      if (s.element !== 'Loi') {
        expect(drawn.has('bolt'), s.id).toBe(false);
        expect(jagged(v), s.id).toBe(0);
      }
    }
  });

  it('looks different for every element, whatever the kind', () => {
    for (const kind of Object.keys(SKILL_RECIPES) as SkillKind[]) {
      const looks = ELEMENTS.map((element) => {
        const { v } = make();
        castOn(v, kind, element);
        return [...cells(v)].sort().join();
      });
      expect(new Set(looks).size, kind).toBe(ELEMENTS.length);
    }
  });

  it('creates no objects, ends within 2.5 s and leaves room in the pools', () => {
    for (const kind of Object.keys(SKILL_RECIPES) as SkillKind[]) {
      for (const element of ELEMENTS) {
        const { scene, v } = make();
        const before = countObjects(scene);
        castOn(v, kind, element);
        expect(v.particles.active, `${kind} ${element}`).toBeLessThan(400);
        while (v.projectiles.length) v.removeProjectile(0);
        expect(countObjects(scene)).toBe(before);
        for (let i = 0; i < 150; i++) v.update(1 / 60);
        expect(v.particles.active + v.strokes.active, `${kind} ${element}`).toBe(0);
      }
    }
  });

  it('shows both elements of a reaction and no new objects', () => {
    for (const [id, pair] of Object.entries(REACTION_ELEMENTS)) {
      const { scene, v } = make();
      const before = countObjects(scene);
      v.spawnElementalReactionVfx(at(), id, 0xffffff);
      expect(countObjects(scene)).toBe(before);
      expect(cells(v).has('bolt'), id).toBe(pair.includes('Loi'));
    }
  });

  it('flies energy orbs to the hero without meshes', () => {
    const { scene, v } = make();
    const before = countObjects(scene);
    v.spawnElementalOrbs(at(4, 0, 0), 5, 0xffffff, 7, 4);
    expect(countObjects(scene)).toBe(before);
    let energy = 0;
    for (let i = 0; i < 240; i++) v.update(1 / 60, at(), (e) => (energy += e));
    expect(energy).toBe(35);
    expect(v.particles.active).toBe(0);
  });

  it('ends a missile head when it hits', () => {
    const { v } = make();
    v.skills.missile({ origin: at(0, 1, 0), direction: at(0, 0, 1), speed: 16, damage: 1, element: 'Kim' });
    expect(v.particles.active).toBe(2);
    v.removeProjectile(0);
    expect(v.particles.active).toBe(0);
  });
});
