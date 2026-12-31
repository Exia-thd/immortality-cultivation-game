import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createInitialPlayerState } from '../src/core/combatMath';
import { OPEN_WORLD_REGIONS } from '../src/core/openWorldGenerator';
import { createInitialQuestState } from '../src/core/questSystem';
import { createNewGameProgress, deserializeSaveV3, serializeSaveV2, serializeSaveV3 } from '../src/core/saveSystem';
import { THICKET_RADIUS } from '../src/core/zoneMechanics';
import { BambooStealthMechanic } from '../src/systems/world/zoneMechanics/bambooStealth';
import type { MechanicContext } from '../src/systems/world/zoneMechanics/types';

describe('saves made before the map had fog and flight rules', () => {
  it.each(OPEN_WORLD_REGIONS.map((r) => r.id))('open in %s with the flight and map of that zone', (id) => {
    const player = { ...createInitialPlayerState('KiemTu', 'tu_la'), currentZoneId: id };
    const input = { player, quest: createInitialQuestState(4, true), unlockedWaypoints: [] };
    const v3 = JSON.parse(serializeSaveV3(1, { ...input, progress: createNewGameProgress() }));
    delete v3.progress.explore;
    for (const raw of [serializeSaveV2(1, input), JSON.stringify(v3)]) {
      const save = deserializeSaveV3(raw)!;
      expect(save.player.currentZoneId).toBe(id);
      expect(save.progress.explore.flightZones).toContain(id);
      expect(save.progress.explore.mapZones).toContain(id);
    }
  });
});

describe('the sealed gates of the Bamboo Forest', () => {
  it('still answer to someone who hid in the thicket and walked back', () => {
    const app = { playerPos: new THREE.Vector3(500, 0, 0), assets: { cloneNature: () => new THREE.Group() }, bus: { emit: vi.fn() } };
    const ctx = { app, world: { getGroundHeight: () => 0 }, group: new THREE.Group(), nodes: [{ id: 'n', kind: 'mechanic', x: 0, z: 0 }] } as unknown as MechanicContext;
    const bamboo = new BambooStealthMechanic(ctx);
    bamboo.update(0.1);
    expect(bamboo.attuned()).toBe(false);
    app.playerPos.set(THICKET_RADIUS / 2, 0, 0);
    bamboo.update(0.1);
    app.playerPos.set(46, 0, 0);
    for (let t = 0; t < 30; t++) bamboo.update(1);
    expect(bamboo.isHidden()).toBe(false);
    expect(bamboo.attuned()).toBe(true);
    for (let t = 0; t < 100; t++) bamboo.update(1);
    expect(bamboo.attuned()).toBe(false);
  });
});
