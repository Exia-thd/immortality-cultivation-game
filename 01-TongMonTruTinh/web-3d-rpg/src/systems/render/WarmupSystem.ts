import * as THREE from 'three';
import { getOutfitById } from '../../core/outfitCatalog';
import type { ElementType } from '../../core/types';
import type { CharacterModelKey } from '../../data/assetManifest';
import { ENEMY_ARCHETYPES } from '../../data/enemies';
import { HERO_CLASSES } from '../../data/heroes/index';
import { disposeSkeletons } from '../../engine/disposal';
import type { EnemySpawnBlueprint } from '../../core/worldTypes';
import type { GameApp } from '../../game/gameApp';

/** Model keys of every enemy a map can spawn. */
export function enemyModelKeys(spawns: readonly EnemySpawnBlueprint[]): CharacterModelKey[] {
  return [...new Set(spawns.map((s) => s.modelKeyOverride ?? ENEMY_ARCHETYPES[s.kind].modelKey))];
}

/**
 * Draws things once behind a loading screen, so shader compilation, texture upload and outline
 * baking do not freeze the game the first time the player meets them.
 */
export class WarmupSystem {
  constructor(private readonly app: GameApp) {}

  /** Models of the four squad members, with their outfits. */
  squadModelKeys(): CharacterModelKey[] {
    return this.app.activeSquad.map(
      (id) => getOutfitById(this.app.wardrobe.equippedByHero[id])?.baseModelKey ?? HERO_CLASSES[id].modelKey
    );
  }

  /** Loads the squad so that swapping never waits for a model. */
  async prepareSquad(): Promise<void> {
    const keys = [...new Set(this.squadModelKeys())];
    await this.app.assets.ensureCharactersLoaded(keys);
    await this.prime(keys);
  }

  /** Clones the given (already loaded) models and draws them with the whole scene for one frame. */
  async prime(keys: readonly CharacterModelKey[]): Promise<void> {
    const holder = new THREE.Group();
    holder.position.copy(this.app.playerPos);
    for (const key of new Set(keys)) if (this.app.assets.isCharacterLoaded(key)) holder.add(this.app.assets.cloneCharacter(key).root);
    this.app.scene.add(holder);
    await this.app.render.compileScene();
    this.drawEverything();
    this.app.scene.remove(holder);
    disposeSkeletons(holder);
  }

  /** Casts every effect once and throws the result away. */
  primeEffects(): void {
    const { vfx, playerPos: p } = this.app;
    const at = p.clone();
    const near = p.clone().add(new THREE.Vector3(2, 1, 2));
    const element: ElementType = 'Kim';
    const none = (): void => undefined;
    vfx.spawnSlashArc(at, 0, 0xffffff);
    vfx.spawnVerticalLongCleave(at, 0, 0xffffff);
    vfx.spawnHeavyWideSlashArc(at, 0, 0xffffff);
    vfx.spawnVerticalSlashArc(at, 0, 0xffffff);
    vfx.spawnBladeWave({ origin: at, direction: new THREE.Vector3(0, 0, 1), speed: 1, damage: 0, element, color: 0xffffff });
    vfx.spawnProjectile({ origin: at, direction: new THREE.Vector3(0, 0, 1), speed: 1, damage: 0, element });
    vfx.spawnAttackSignalFlash(at, 'blue');
    vfx.spawnParryBarrier(at, 0);
    vfx.spawnParryClashBurst(at);
    vfx.spawnSwordRain(at, 4);
    vfx.spawnAirStepRing(at);
    vfx.spawnWindStreak(at, new THREE.Vector3(0, 0, 1));
    vfx.spawnWaterRipple(at.x, at.y, at.z);
    vfx.spawnWaterSplash(at.x, at.y, at.z);
    vfx.spawnWaterStepLotus(at.x, at.y, at.z);
    vfx.spawnLightningBolt(at);
    vfx.spawnChainLightning([at, near]);
    vfx.spawnThunderDomain(at);
    vfx.spawnThunderAuraBurst(at);
    vfx.strokes.link({ from: at, to: near, color: 0xffffff, width: 0.1 });
    vfx.spawnElementalOrbs(at, 1, 0xffffff);
    vfx.spawnChargeInwardBurst(at, 0xffffff, 3);
    vfx.spawnChargedThunderBeam(at, 0, 8, 1, 0xffffff, 3);
    for (const id of ['overload', 'aggravate', 'melt', 'freeze', 'bloom']) vfx.spawnElementalReactionVfx(at, id, 0xffffff);
    vfx.spawnTelegraph(at, 2, 1, 0, none);
    vfx.spawnLineTelegraph(at, 0, 4, 1, 1, 0, none);
    vfx.spawnConeTelegraph(at, 0, 3, 1, 1, 0, none);
    vfx.spawnHazardPool(at, 2, 1, 0, element);
    for (const kind of ['stone', 'pill', 'key'] as const) vfx.spawnLootDrop(kind, 1, at);
    // Together these use every kind of large drawing; the others share their shaders.
    for (const kind of ['water_dragon', 'phoenix_flame', 'nine_tail_fox_fire'] as const) vfx.spawnUltimate(kind, at, 4, 0xffffff);
    vfx.update(0.001);
    this.drawEverything([vfx.spirits.root, vfx.strokes.root]);
    vfx.clearTransientForMapChange();
  }

  private drawEverything(reveal: readonly THREE.Object3D[] = []): void {
    const culled: THREE.Object3D[] = [];
    for (const o of reveal) o.traverse((c) => (c.visible = true));
    const shown = [this.app.playerShieldMesh, this.app.chargeAuraRing, this.app.playerAuraRing].filter((m): m is NonNullable<typeof m> => m !== null && !m.visible);
    for (const m of shown) m.visible = true;
    this.app.scene.traverse((o) => {
      if (!o.frustumCulled) return;
      o.frustumCulled = false;
      culled.push(o);
    });
    this.app.render.renderScene();
    for (const o of culled) o.frustumCulled = true;
    for (const m of shown) m.visible = false;
  }
}
