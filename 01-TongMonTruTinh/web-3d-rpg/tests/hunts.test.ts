import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { generateOpenZoneBlueprint, getSiteActivities, getWildSites, OPEN_WORLD_REGIONS } from '../src/core/openWorldGenerator';
import type { QuestDef } from '../src/core/quest/questTypes';
import type { EnemySpawnBlueprint } from '../src/core/worldTypes';
import { getVillageQuest, QUESTS_PER_VILLAGER, villageQuestId } from '../src/data/quests/village/generator';
import { getZoneVillagers } from '../src/data/quests/village/villagers';
import { foesWanted, QuestWorld } from '../src/game/questWorld';

/** Runs only the part of the quest world that keeps a hunt supplied, killing whatever walks in. */
function hunt(def: QuestDef, zoneId: string, blueprint: ReturnType<typeof generateOpenZoneBlueprint>): number {
  const obj = def.objectives.find((o) => foesWanted(o.spec, 0) > 0)!;
  const pending: EnemySpawnBlueprint[] = [];
  const progress: Record<string, number> = { [obj.id]: 0 };
  const need = foesWanted(obj.spec, 0);
  const qw = Object.assign(Object.create(QuestWorld.prototype), {
    zoneId,
    world: { blueprint },
    waveRest: 0,
    waveCount: 0,
    cb: { pendingSpawns: () => pending, onReinforcements: () => {} },
    quests: { activeQuests: () => [def], currentObjective: () => obj, progress: { journal: { quests: { [def.id]: { progress } } } } },
  });
  const player = new THREE.Vector3(obj.marker!.x, 0, obj.marker!.z);
  let met = 0;
  for (let tick = 0; tick < 200 && met < need; tick++) {
    qw.reinforceHunts(player, []);
    for (const foe of pending.splice(0)) {
      expect(foe.held ?? foe.bulk ?? foe.patrolRadius).toBeUndefined();
      expect(foe.kind).not.toBe('boss');
      expect(Math.hypot(foe.x - player.x, foe.z - player.z)).toBeLessThan(30);
      met++;
    }
    progress[obj.id] = met;
  }
  return met - need;
}

describe.each(OPEN_WORLD_REGIONS.map((r) => r.id))('hunts in %s', (id) => {
  it('find enough demons, also where the camp sleeps', () => {
    const blueprint = generateOpenZoneBlueprint(id, 'tu_la');
    const sleeping = getWildSites(id).filter((s) => getSiteActivities(id).get(s.id) === 'dormant');
    let hunts = 0;
    let atSleepers = 0;
    for (const npc of getZoneVillagers(id).filter((_, i) => i % 3 === 0)) {
      for (let n = 1; n <= QUESTS_PER_VILLAGER; n += 4) {
        const def = getVillageQuest(villageQuestId(npc, n));
        const obj = def?.objectives.find((o) => foesWanted(o.spec, 0) > 0);
        if (!def || !obj?.marker) continue;
        hunts++;
        if (sleeping.some((s) => Math.hypot(s.x - obj.marker!.x, s.z - obj.marker!.z) < 5)) atSleepers++;
        expect(hunt(def, id, blueprint), def.id).toBeGreaterThanOrEqual(0);
      }
    }
    expect(hunts).toBeGreaterThan(10);
    expect(atSleepers).toBeGreaterThan(0);
  });
});
