import { describe, expect, it } from 'vitest';
import { createInitialPlayerState } from '../src/core/combatMath';
import { ALL_HERO_IDS } from '../src/core/genshinMechanics';
import { cloneWardrobeState, getOutfitById, OUTFIT_CATALOG } from '../src/core/outfitCatalog';
import { deserializeSaveV2, migrateLegacyHeroClassId, serializeSaveV2 } from '../src/core/saveSystem';
import type { HeroClassId } from '../src/core/types';
import { HERO_CLASSES } from '../src/data/heroes';
import { SHELVED_HEROES } from '../src/data/heroes/shelved';
import { PURE_SQUAD, PURE_STARTER } from '../src/data/heroes/styles';

const shelved = Object.keys(SHELVED_HEROES) as HeroClassId[];

describe('shelved heroes', () => {
  it('cannot be chosen, worn or met', () => {
    expect(shelved).toHaveLength(14);
    expect(ALL_HERO_IDS.filter((id) => shelved.includes(id))).toEqual([]);
    expect([PURE_STARTER, ...PURE_SQUAD].filter((id) => shelved.includes(id))).toEqual([]);
    const models = shelved.map((id) => HERO_CLASSES[id].modelKey);
    expect(OUTFIT_CATALOG.filter((o) => models.includes(o.baseModelKey))).toEqual([]);
    const stillUsed = ALL_HERO_IDS.filter((id) => models.includes(HERO_CLASSES[id].modelKey));
    expect(stillUsed).toEqual([]);
  });

  it('hand over to a playable hero in old saves', () => {
    for (const id of shelved) expect(ALL_HERO_IDS).toContain(migrateLegacyHeroClassId(id));
    const raw = JSON.parse(serializeSaveV2(1, { player: createInitialPlayerState('ThuyTien', 'pham_nhan'), quest: {} as never }));
    raw.player.classId = 'PhuongKimHoang';
    raw.player.level = 12;
    raw.activeSquad = ['PhuongKimHoang', 'TuViNhi', 'CuuViHo', 'NhamSu'];
    const save = deserializeSaveV2(JSON.stringify(raw))!;
    expect(save.player.classId).toBe('CuuViHo');
    expect(save.player.level).toBe(12);
    expect(save.activeSquad).toEqual(['CuuViHo', 'ThuyTien', 'NhamSu']);
  });

  it('leaves what was bought in the save, without showing it', () => {
    const kept = cloneWardrobeState({ unlockedIds: ['fan_tuvinhi_30'], equippedByHero: { ThuyTien: 'fan_tuvinhi_30' } });
    expect(kept.unlockedIds).toContain('fan_tuvinhi_30');
    expect(getOutfitById(kept.equippedByHero.ThuyTien)).toBeUndefined();
  });
});
