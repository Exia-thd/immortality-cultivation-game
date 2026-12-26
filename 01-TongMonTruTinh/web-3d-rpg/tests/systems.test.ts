import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error The project has no @types/node; vitest runs in Node.
import { existsSync } from 'node:fs';
import { CooldownTracker } from '../src/systems/combat/CooldownTracker';
import { DamageResolver } from '../src/systems/combat/DamageResolver';
import { UltimateSystem } from '../src/systems/combat/UltimateSystem';
import { PartySystem } from '../src/systems/party/PartySystem';
import { ACTION_GATES, ACTION_KEYS, MENU_KEYS, resolveKey } from '../src/systems/input/keymap';
import { ULTIMATE_SPECS } from '../src/data/ultimates';
import { HERO_CLASSES } from '../src/data/heroes';
import { CHARACTER_PATHS } from '../src/data/assetManifest';
import { ALL_INPUT_GROUPS } from '../src/core/quest/questTypes';
import { createInitialPlayerState } from '../src/core/combatMath';
import { createPartyRoster } from '../src/core/genshinMechanics';
import type { GameApp } from '../src/game/gameApp';

const enemy = (x: number, z: number, over: Record<string, unknown> = {}) => ({
  id: `${x},${z}`, state: 'chase', position: new THREE.Vector3(x, 0, z), stunTimer: 0, burningTimer: 0, burningTickTimer: 0, defShredTimer: 0,
  archetype: { isBoss: false, targetHeight: 1.7 }, ...over,
});

/** A GameApp stand-in with just what a single system touches. */
function fakeApp(over: Record<string, unknown>): GameApp {
  return {
    hud: { showToast: vi.fn(), pulseSkillError: vi.fn() },
    world: { destructibles: [], isOpenWorld: true },
    playerPos: new THREE.Vector3(),
    playerYaw: 0,
    ...over,
  } as unknown as GameApp;
}

describe('CooldownTracker', () => {
  it('counts down and never goes below zero', () => {
    const c = new CooldownTracker();
    c.ult = 1;
    c.skills = [0.5, 2, 0];
    c.tick(0.6, 0.6);
    expect(c.ult).toBeCloseTo(0.4);
    expect(c.skills[0]).toBe(0);
    expect(c.skills[1]).toBeCloseTo(1.4);
  });

  it('keeps reaction windows on real time during slow motion', () => {
    const c = new CooldownTracker();
    c.parryWindow = 0.5;
    c.ult = 0.5;
    c.tick(0.1, 0.01);
    expect(c.parryWindow).toBeCloseTo(0.4);
    expect(c.ult).toBeCloseTo(0.49);
  });

  it('resets abilities without touching the dash cooldown', () => {
    const c = new CooldownTracker();
    c.dash = 1;
    c.charge = 5;
    c.skills = [1, 1, 1];
    c.resetAbilities();
    expect(c).toMatchObject({ dash: 1, charge: 0, skills: [0, 0, 0] });
  });
});

describe('keymap', () => {
  it('resolves menus and actions', () => {
    expect(resolveKey('KeyJ', false)).toEqual({ kind: 'menu', action: 'questLog' });
    expect(resolveKey('Digit4', false)).toEqual({ kind: 'action', action: 'ultimate' });
    expect(resolveKey('F9', false)).toEqual({ kind: 'none' });
  });

  it('blocks combat while a window is open but still lets menus toggle', () => {
    expect(resolveKey('Digit1', true)).toEqual({ kind: 'none' });
    expect(resolveKey('KeyK', true)).toEqual({ kind: 'menu', action: 'forge' });
  });

  it('has no key bound to both a menu and an action, and gates only real groups', () => {
    expect(Object.keys(MENU_KEYS).filter((k) => k in ACTION_KEYS)).toEqual([]);
    const actions = new Set(Object.values(ACTION_KEYS));
    for (const [action, group] of Object.entries(ACTION_GATES)) {
      expect(actions.has(action as never)).toBe(true);
      expect(ALL_INPUT_GROUPS).toContain(group);
    }
  });
});

describe('hero data', () => {
  const heroes = Object.entries(HERO_CLASSES);

  it('has 53 heroes whose id matches their key', () => {
    expect(heroes).toHaveLength(53);
    for (const [key, h] of heroes) expect(h.id).toBe(key);
  });

  it('points every hero at a model file that exists', () => {
    for (const [, h] of heroes) {
      const url = CHARACTER_PATHS[h.modelKey];
      expect(url, h.modelKey).toBeTruthy();
      expect(existsSync(`public${url}`), url).toBe(true);
    }
  });

  it('gives every hero an ultimate that does something', () => {
    for (const [key, h] of heroes) {
      const spec = ULTIMATE_SPECS[h.ultimate.kind];
      expect(Boolean(spec.hit || spec.area || spec.stormStrikes), `${key}: ${h.ultimate.kind}`).toBe(true);
      expect(spec.sounds.length).toBeGreaterThan(0);
    }
  });
});

describe('DamageResolver target selection', () => {
  const setup = (enemies: unknown[]) => {
    const sys = new DamageResolver(fakeApp({ enemies: { enemies } }));
    const hit = vi.spyOn(sys, 'dealDamageToEnemy').mockImplementation(() => {});
    return { sys, ids: () => hit.mock.calls.map((c) => c[0].id) };
  };

  it('radius: hits inside, skips outside and dead', () => {
    const { sys, ids } = setup([enemy(2, 0), enemy(20, 0), enemy(1, 0, { state: 'dead' })]);
    sys.applyRadiusDamage(new THREE.Vector3(), 5, 1, 'Kim');
    expect(ids()).toEqual(['2,0']);
  });

  it('line: hits ahead of the player only', () => {
    const { sys, ids } = setup([enemy(0, 6), enemy(0, -6), enemy(6, 6)]);
    sys.applyLineMeleeDamage(10, 1, 1, 'Kim');
    expect(ids()).toEqual(['0,6']);
  });
});

describe('UltimateSystem.applyUltimateSpec', () => {
  const run = (kind: keyof typeof ULTIMATE_SPECS, enemies: ReturnType<typeof enemy>[], hp = 10) => {
    const player = { hp, maxHp: 100, shieldTimer: 0, hasteTimer: 0 };
    const deal = vi.fn();
    const audio = new Proxy({}, { get: () => () => {} });
    const app = fakeApp({ player, audio, vfx: audio, enemies: { enemies }, damage: { dealDamageToEnemy: deal, applyRadiusDamage: vi.fn() } });
    new UltimateSystem(app).applyUltimateSpec(ULTIMATE_SPECS[kind], { damageMultiplier: 5, radius: 9, colorHex: 0 }, new THREE.Vector3());
    return { player, deal };
  };

  it('stuns normal enemies but not bosses', () => {
    const mob = enemy(1, 0);
    const boss = enemy(2, 0, { archetype: { isBoss: true, targetHeight: 3 } });
    const { deal } = run('frost_domain', [mob, boss]);
    expect(mob.stunTimer).toBe(2.8);
    expect(boss.stunTimer).toBe(0);
    expect(deal).toHaveBeenCalledTimes(2);
  });

  it('caps lifesteal and heals nothing on a miss', () => {
    expect(run('vampire_crimson_domain', [1, 2, 3, 4, 5, 6].map((x) => enemy(x, 0))).player.hp).toBe(58);
    expect(run('vampire_crimson_domain', [enemy(50, 0)]).player.hp).toBe(10);
  });
});

describe('PartySystem', () => {
  it('refuses to swap while on cooldown or while the party keys are locked', async () => {
    const player = createInitialPlayerState('KiemTu', 'tu_la');
    const cds = new CooldownTracker();
    cds.partySwap = 1;
    const requireInput = vi.fn(() => false);
    const app = fakeApp({ mode: 'playing', player, cds, partyRoster: createPartyRoster(player), dungeon: { has: () => false }, quests: { requireInput, requireHero: () => true } });
    const party = new PartySystem(app);
    await party.quickSwapParty('PhapTu');
    expect(requireInput).not.toHaveBeenCalled();
    cds.partySwap = 0;
    await party.quickSwapParty('PhapTu');
    expect(requireInput).toHaveBeenCalledWith('party');
    expect(player.classId).toBe('KiemTu');
  });
});
