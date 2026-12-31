import * as THREE from 'three';
import { type StateAction } from '../../core/quest/dialogue';
import { tr } from '../../core/i18n';
import { DIFFICULTIES } from '../../data/difficulties';
import { ElderInstance } from '../../engine/worldTypes';
import { EnemyEntity } from '../../game/enemyController';
import { ITEMS, rollEnemyDrops } from '../../data/quests/items';
import { ESCORT_QUEST_ID } from '../../data/quests/quests';
import type { GameApp } from '../../game/gameApp';

/** Connects quests, dialogue and NPCs to the running game. */
export class StorySystem {
  questTickTimer = 0;

  constructor(private readonly app: GameApp) {}

  openQuestLog(): void {
    this.app.keys.clear();
    this.app.cameraRig.exitLock(true);
    this.app.questUi.openLog();
  }

  openDialogue(dialogueId: string): void {
    const runner = this.app.quests.createDialogue(dialogueId);
    if (!runner) return;
    this.app.keys.clear();
    this.app.cameraRig.exitLock();
    this.app.questUi.openDialogue(runner);
    this.app.session.persistProgress();
  }

  handleDialogueAction(action: StateAction): void {
    if (action.actionType === 'OpenShop') this.app.progression.openElderDialog();
    else if (action.actionType === 'OpenBreakthrough') this.app.progression.handleBreakthrough();
    else if (action.actionType === 'GiveReward' && action.key === 'spiritStones') {
      this.grantQuestBasics({ xp: 0, spiritStones: Number(action.value) || 0, pills: 0 });
    } else if (action.key === 'open_forge') this.app.gear.openModal(true);
    else if (action.key === 'take_pill') this.app.player.pills = Math.max(0, this.app.player.pills - 1);
    else if (action.key === 'spawn_ambush') {
      const diff = DIFFICULTIES[this.app.player.difficulty];
      for (let i = 0; i < 3; i++) {
        const a = this.app.playerYaw + ((i - 1) * Math.PI) / 3;
        this.app.enemies.spawnQuickSummon(
          `ambush-${Math.round(this.app.elapsed * 1000)}-${i}`,
          'goblin',
          this.app.playerPos.x + Math.sin(a) * 9,
          this.app.playerPos.z + Math.cos(a) * 9,
          diff.hpMult,
          diff.atkMult
        );
      }
    }
  }

  grantQuestBasics(r: { xp: number; spiritStones: number; pills: number }): void {
    this.app.player.spiritStones += r.spiritStones;
    this.app.player.pills += r.pills;
    if (r.xp > 0) this.app.progression.grantPlayerXp(r.xp);
    const parts = [r.xp ? `+${r.xp} XP` : '', r.spiritStones ? `+${r.spiritStones} 💎` : '', r.pills ? `+${r.pills} 🧪` : ''];
    this.app.hud.showToast(parts.filter(Boolean).join(' · '));
  }

  /** Face-to-face talk. Outside the home zone elders only offer their services window. */
  talkToElder(elder?: ElderInstance): void {
    this.app.bus.emit({ type: 'npc:talked', npcId: 'elder_thanh_van' });
    const hasNews = this.app.quests.hasSpeech('elder_thanh_van');
    if (hasNews || (this.app.world?.isOpenWorld && this.app.currentZoneId === 'sanctuary')) {
      elder?.animator.playOnce('cheer', 0.8, 1.15);
      this.openDialogue('elder_thanh_van');
    } else {
      this.app.progression.openElderDialog(elder);
    }
  }

  reportKill(enemy: EnemyEntity): void {
    const { kind, isBoss, isMiniBoss } = enemy.archetype;
    const inOpenWorld = Boolean(this.app.world?.isOpenWorld);
    this.app.bus.emit({
      type: 'enemy:defeated',
      enemyKind: kind,
      name: enemy.displayName,
      isBoss: Boolean(isBoss),
      zoneId: inOpenWorld ? this.app.currentZoneId : undefined,
      mapId: inOpenWorld ? 0 : this.app.player.currentMapId,
      // A named foe answers only to its own quest.
      tag: enemy.id.startsWith('nemesis:') ? enemy.id : isBoss ? (inOpenWorld ? 'world_boss' : 'dungeon_boss') : isMiniBoss ? 'miniboss' : undefined,
    });
    rollEnemyDrops(kind).forEach((itemId, i) => {
      const item = ITEMS[itemId];
      this.app.quests.collectItem(itemId, 1, this.app.bus);
      this.app.hud.spawnFloatingNumber(
        enemy.position.clone().add(new THREE.Vector3(0, 1.6 + i * 0.45, 0)),
        `${item.icon} ${tr(item.name.vi, item.name.en)}`,
        '#fde68a',
        15
      );
    });
  }

  updateQuests(dt: number): void {
    this.app.skillHitWindow = Math.max(0, this.app.skillHitWindow - dt);
    const inOpenWorld = Boolean(this.app.world?.isOpenWorld);
    this.app.gear.tick(dt);
    this.app.cultivation.tick(dt);
    if (!inOpenWorld && !this.app.isZoneLoading) this.app.dungeon.update(dt);
    if (inOpenWorld && !this.app.isZoneLoading) {
      this.app.mechanics.update(dt);
      this.app.pois.update();
      this.app.trials.update(dt);
      this.app.camps.update(dt);
      this.app.vistas.update(dt);
      this.app.questWorld.setTimeOfDay(this.app.timeOfDay);
    }
    if (inOpenWorld && !this.app.isZoneLoading) this.app.questWorld.update(dt, this.app.elapsed, this.app.playerPos, this.app.enemies.enemies, this.app.camera);
    this.questTickTimer += dt;
    if (this.questTickTimer < 0.25) return;
    this.questTickTimer = 0;
    this.app.quests.tick();
    if (inOpenWorld) {
      this.app.bus.emit({ type: 'player:moved', zoneId: this.app.currentZoneId, x: this.app.playerPos.x, z: this.app.playerPos.z });
    }
    this.app.questUi.updateTracker({
      isOpenWorld: inOpenWorld,
      dungeonQuest: this.app.quest,
      regionLabel: this.app.currentRegionName,
      markers: this.app.questWorld.getMarkers(),
      giver: this.app.questWorld.getNearestGiver(),
      deedStatus: (id) => this.app.questWorld.deedStatus(id),
      playerX: this.app.playerPos.x,
      playerZ: this.app.playerPos.z,
      escortHp: this.app.quests.isActive(ESCORT_QUEST_ID) ? this.app.questWorld.escortHp : null,
    });
  }
}
