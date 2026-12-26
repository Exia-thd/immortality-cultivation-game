import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ElementType, UltimateKind } from '../src/core/types';
import { createInitialPlayerState } from '../src/core/combatMath';
import { createInitialSkillForgeState } from '../src/core/skillForge';
import { ULTIMATE_SPECS } from '../src/data/ultimates';
import { HERO_CLASSES } from '../src/data/heroes/index';
import { ULTIMATE_LOOKS } from '../src/data/vfx/ultimateVfx';
import type { AssetLibrary } from '../src/engine/assetLoader';
import { EFFECT_LEVELS, LEVEL_DENSITY, parseEffectSettings } from '../src/engine/vfx/effectSettings';
import { ELEMENT_COLORS } from '../src/engine/vfx/stroke/palette';
import { STROKE_CELLS } from '../src/engine/vfx/stroke/strokeAtlas';
import { SIGNAL_COLORS } from '../src/engine/vfx/TelegraphVfx';
import { VfxSystem } from '../src/engine/vfxSystem';
import type { GameApp } from '../src/game/gameApp';
import { CooldownTracker } from '../src/systems/combat/CooldownTracker';
import { styleBeat, UltimateSystem } from '../src/systems/combat/UltimateSystem';

const at = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const KINDS = Object.keys(ULTIMATE_LOOKS) as UltimateKind[];
const ELEMENTS = Object.keys(ELEMENT_COLORS) as ElementType[];

function make(): { scene: THREE.Scene; v: VfxSystem; objects: () => number } {
  const scene = new THREE.Scene();
  const objects = (): number => {
    let n = 0;
    scene.traverse(() => n++);
    return n;
  };
  return { scene, v: new VfxSystem(scene, {} as AssetLibrary), objects };
}
const run = (v: VfxSystem, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) v.update(1 / 60);
};
const active = (v: VfxSystem): number => v.particles.active + v.strokes.active + v.spirits.active;
const drawsBolt = (v: VfxSystem): boolean => {
  for (let i = 0; i < v.particles.data.length; i += 24) if (v.particles.data[i + 7] > 0 && STROKE_CELLS[v.particles.data[i + 11]] === 'bolt') return true;
  return v.strokes.root.children.some((m) => ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uJag?.value > 0.2);
};

describe('ultimates', () => {
  it('has a look for every kind that a hero uses', () => {
    expect(KINDS.sort()).toEqual((Object.keys(ULTIMATE_SPECS) as UltimateKind[]).sort());
    for (const h of Object.values(HERO_CLASSES)) expect(ULTIMATE_LOOKS[h.ultimate.kind], h.ultimate.kind).toBeDefined();
  });

  it('can be told apart by the drawings alone', () => {
    const drawings = KINDS.map((kind) =>
      ULTIMATE_LOOKS[kind].steps
        .map((s) => ('cell' in s && (s.use === 'sign' || s.use === 'figure') ? `${s.use}:${s.cell}` : s.use))
        .sort()
        .join()
    );
    expect(new Set(drawings).size).toBe(KINDS.length);
  });

  it.each(KINDS)('%s creates no objects, ends in time and leaves room in the pools', (kind) => {
    const { v, objects } = make();
    const before = objects();
    v.spawnUltimate(kind, at(), 9.5, 0xffffff, 0.4);
    expect(v.particles.active).toBeLessThan(500);
    expect(v.spirits.active).toBeGreaterThan(1);
    expect(drawsBolt(v)).toBe(ULTIMATE_LOOKS[kind].element === 'Loi');
    expect(objects()).toBe(before);
    run(v, 3.6);
    expect(active(v)).toBe(0);
    expect(objects()).toBe(before);
  });

  it('thunders only for lightning, and every other element has its own sound', () => {
    for (const kind of KINDS) {
      const { element } = ULTIMATE_LOOKS[kind];
      const cues = ULTIMATE_SPECS[kind].sounds;
      const names = cues.map(([cue]) => cue as string);
      if (element === 'Loi') continue;
      expect(names, kind).not.toContain('playLightning');
      expect(names, kind).not.toContain('playThunderAncestorUlt');
      expect(cues[0], kind).toEqual(['playUltimateBurst', element]);
    }
  });

  it('strikes soon after the button', () => {
    for (const kind of KINDS) {
      expect(ULTIMATE_LOOKS[kind].beat, kind).toBeGreaterThanOrEqual(0.1);
      expect(ULTIMATE_LOOKS[kind].beat, kind).toBeLessThanOrEqual(0.3);
    }
  });

  it('gets darker behind the effect and bright again, and less so when calm', () => {
    const amount = (calm: boolean): number => {
      const { v } = make();
      v.configure({ level: 'full', calm }, 1);
      v.spawnUltimate('starlight_rain', at(), 9, 0xffffff);
      run(v, 0.4);
      const mat = (v.spirits.root.children.at(-1) as THREE.Mesh).material as THREE.ShaderMaterial;
      return mat.uniforms.uAmount.value as number;
    };
    expect(amount(false)).toBeGreaterThan(0.4);
    expect(amount(true)).toBeCloseTo(amount(false) / 2, 2);
  });
});

describe('ultimate blows', () => {
  const setup = (): { system: UltimateSystem; deal: ReturnType<typeof vi.fn>; app: GameApp } => {
    const player = { ...createInitialPlayerState('KiemTu', 'tu_la'), mp: 999 };
    const anything = new Proxy({}, { get: () => () => undefined });
    const deal = vi.fn();
    const target = { id: 'e', state: 'chase', hp: 1e6, position: at(0, 0, 4), stunTimer: 0, burningTimer: 0, burningTickTimer: 0, defShredTimer: 0, archetype: { isBoss: false } };
    const app = {
      player, world: {}, cds: new CooldownTracker(), skillForge: createInitialSkillForgeState(), partyRoster: {}, activeSquad: [], activeThunderStorms: [],
      quests: { requireInput: () => true }, combat: { findCombatTarget: () => target }, cameraRig: { getForwardFlat: () => at(0, 0, 1), addShake: vi.fn() },
      hud: anything, avatar: anything, audio: anything, vfx: anything, hitStop: vi.fn(), playerPos: at(), playerYaw: 0, enemies: { enemies: [target] },
      damage: { dealDamageToEnemy: deal, applyRadiusDamage: deal },
    } as unknown as GameApp;
    return { system: new UltimateSystem(app), deal, app };
  };

  it('land with the effect, once', () => {
    const { system, deal } = setup();
    const { beat } = ULTIMATE_LOOKS[HERO_CLASSES.KiemTu.ultimate.kind];
    system.castHeroUltimate();
    system.update(beat - 0.02);
    expect(deal).not.toHaveBeenCalled();
    system.update(0.03);
    const hits = deal.mock.calls.length;
    expect(hits).toBeGreaterThan(0);
    system.cancel();
    system.update(1);
    expect(deal).toHaveBeenCalledTimes(hits);
  });

  it('are forgotten when the map changes', () => {
    const { system, deal } = setup();
    system.castHeroUltimate();
    system.cancel();
    system.update(1);
    expect(deal).not.toHaveBeenCalled();
  });

  it('of a scroll wait for its effect too', () => {
    const { system, deal, app } = setup();
    system.castExtraSkill();
    expect(app.cds.extraSkill).toBeGreaterThan(0);
    expect(deal).not.toHaveBeenCalled();
    system.update(0.3);
    expect(deal).toHaveBeenCalled();
    expect(styleBeat('thunder_storm')).toBe(0);
    expect(styleBeat('earth_shield')).toBe(ULTIMATE_LOOKS.golden_meteor.beat);
  });
});

describe('warnings', () => {
  it('fill until the blow lands and then go back to the pool', () => {
    const { v, objects } = make();
    const before = objects();
    const blow = vi.fn();
    v.spawnTelegraph(at(), 3, 1, 5, blow, { signal: 'red', element: 'Tho' });
    v.spawnLineTelegraph(at(), 0, 8, 2, 1, 5, blow, { signal: 'blue' });
    v.spawnConeTelegraph(at(), 0, 6, 1.6, 1, 5, blow, { signal: 'red', element: 'Hoa' });
    expect(v.spirits.active).toBe(3);
    run(v, 0.5);
    const shown = v.spirits.root.children.filter((m) => m.visible).map((m) => ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms);
    for (const u of shown) expect(u.uFill.value).toBeCloseTo(0.5, 1);
    expect(blow).not.toHaveBeenCalled();
    run(v, 0.6);
    expect(blow).toHaveBeenCalledTimes(3);
    expect(v.telegraphs.length).toBe(0);
    expect(objects()).toBe(before);
    run(v, 2.5);
    expect(active(v)).toBe(0);
  });

  it('differ in colour and pattern between dodge and block', () => {
    const { v } = make();
    v.spawnTelegraph(at(), 3, 1, 0, () => undefined, { signal: 'red' });
    v.spawnTelegraph(at(), 3, 1, 0, () => undefined, { signal: 'blue' });
    const [red, blue] = v.telegraphs.map((t) => ((t.mark.mesh.material as THREE.ShaderMaterial).uniforms));
    expect(red.uColor.value.getHex()).toBe(SIGNAL_COLORS.red);
    expect(blue.uColor.value.getHex()).toBe(SIGNAL_COLORS.blue);
    expect([red.uStripes.value, blue.uStripes.value]).toEqual([1, 0]);
  });

  it('follow the terrain', () => {
    const { v } = make();
    v.setGroundHeightFn((x, z) => x * 0.4 - z * 0.2);
    v.spawnConeTelegraph(at(3, 0, 2), 0.7, 6, 1.6, 1, 0, () => undefined, { signal: 'red' });
    const { mesh } = v.telegraphs[0].mark;
    const pos = (mesh as THREE.Mesh).geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeCloseTo((pos.getX(i) + 3) * 0.4 - (pos.getZ(i) + 2) * 0.2 + 0.07, 4);
  });

  it('keep at most 12 pools, and each ends', () => {
    const { v, objects } = make();
    const before = objects();
    for (let i = 0; i < 20; i++) v.spawnHazardPool(at(i), 2, 1, 1, ELEMENTS[i % ELEMENTS.length]);
    expect(v.hazardPools.length).toBe(12);
    expect(v.spirits.active).toBe(12);
    run(v, 3);
    expect(active(v)).toBe(0);
    expect(objects()).toBe(before);
  });

  it('are gone after a map change', () => {
    const { v } = make();
    v.spawnTelegraph(at(), 3, 1, 0, () => undefined);
    v.spawnHazardPool(at(), 2, 5, 1, 'Moc');
    v.spawnProjectile({ origin: at(0, 1, 0), direction: at(0, 0, 1), speed: 5, damage: 1, element: 'Moc' });
    v.spawnUltimate('water_dragon', at(), 9, 0);
    v.clearTransientForMapChange();
    expect(active(v)).toBe(0);
  });
});

describe('enemy shots', () => {
  it.each(ELEMENTS)('%s steers with its shot and ends with it', (element) => {
    const { v, objects } = make();
    const before = objects();
    v.spawnProjectile({ origin: at(0, 1, 0), direction: at(0, 0, 1), speed: 6, damage: 1, element });
    const [shot] = v.projectiles;
    // Sent back by a parry.
    shot.position.set(1, 1, 2);
    shot.velocity.set(-6, 0, 0);
    v.update(1 / 60);
    expect(v.particles.active).toBeGreaterThanOrEqual(2);
    v.removeProjectile(0);
    run(v, 1.5);
    expect(v.particles.active).toBe(0);
    expect(objects()).toBe(before);
  });
});

describe('effect settings', () => {
  it('reads only known values', () => {
    expect(parseEffectSettings(null)).toEqual({ level: 'full', calm: false });
    expect(parseEffectSettings('{broken')).toEqual({ level: 'full', calm: false });
    expect(parseEffectSettings('null')).toEqual({ level: 'full', calm: false });
    expect(parseEffectSettings('{"level":"huge","calm":1}')).toEqual({ level: 'full', calm: false });
    expect(parseEffectSettings('{"level":"low","calm":true}')).toEqual({ level: 'low', calm: true });
  });

  it('draws fewer particles on lower levels but keeps the warnings', () => {
    const counts = EFFECT_LEVELS.map((level) => {
      const { v } = make();
      v.configure({ level, calm: false }, 1);
      v.spawnUltimate('water_dragon', at(), 9, 0);
      const n = v.particles.active;
      v.spawnTelegraph(at(), 3, 1, 0, () => undefined);
      expect(v.telegraphs.length).toBe(1);
      return n;
    });
    expect(counts[0]).toBeGreaterThan(counts[1]);
    expect(counts[1]).toBeGreaterThan(counts[2]);
    expect(counts[2]).toBeGreaterThan(0);
    expect(LEVEL_DENSITY.full).toBe(1);
  });
});
