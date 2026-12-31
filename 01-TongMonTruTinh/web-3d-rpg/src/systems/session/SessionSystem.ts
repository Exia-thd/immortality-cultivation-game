import { nearestFreeSpot } from '../../core/collision';
import { isPureStyle, PURE_SQUAD } from '../../data/heroes/styles';
import {
  buildDefaultSquadFor,
  createPartyRoster,
  syncPartyStatsToProgression,
} from '../../core/genshinMechanics';
import { createInitialPlayerState, switchHeroClass } from '../../core/combatMath';
import { totalBonuses } from '../../core/cultivation/attributes';
import { computeGearBonuses } from '../../core/equipment';
import { clampMapId } from '../../core/dungeonGenerator';
import { isValidZoneId, OPEN_ZONE_PLAYABLE_RADIUS, OpenWorldRegionId } from '../../core/openWorldGenerator';
import { createInitialQinggongState } from '../../core/qinggongPhysics';
import {
  createNewGameProgress,
  deleteSaveSlot,
  exportSaveSlotJson,
  getLastUsedSaveSlot,
  importSaveSlotJson,
  listSaveSlots,
  loadFromLocalStorage,
  loadProgressFromSlot,
  saveProgressToSlot,
} from '../../core/saveSystem';
import { cloneWardrobeState, createInitialWardrobeState } from '../../core/outfitCatalog';
import { cloneSkillForgeState, createInitialSkillForgeState } from '../../core/skillForge';
import { DifficultyId, HeroClassId, SaveDataV3, SaveSlotId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { REALMS } from '../../data/realms';
import { COMPANION_REWARD_HERO } from '../../data/quests/quests';
import type { GameApp } from '../../game/gameApp';

/** New game, continue, title screen, respawn and save slots. */
export class SessionSystem {
  currentSaveSlot: SaveSlotId = getLastUsedSaveSlot();

  constructor(private readonly app: GameApp) {}

  persistProgress(slot: SaveSlotId = this.currentSaveSlot, showToast = false): void {
    const activeM = this.app.partyRoster[this.app.player.classId];
    if (activeM) {
      activeM.hp = this.app.player.hp;
      activeM.maxHp = this.app.player.maxHp;
      activeM.mp = this.app.player.mp;
      activeM.maxMp = this.app.player.maxMp;
      activeM.skillCds = [...this.app.cds.skills] as [number, number, number];
      activeM.ultCd = this.app.cds.ult;
      activeM.chargeCd = this.app.cds.charge;
    }
    this.currentSaveSlot = slot;
    this.app.quests.progress.daoFruits = [...this.app.ownedDaoFruits];
    saveProgressToSlot(slot, {
      player: this.app.player,
      quest: this.app.quest,
      position: {
        x: Number(this.app.playerPos.x.toFixed(2)),
        y: Number(this.app.playerPos.y.toFixed(2)),
        z: Number(this.app.playerPos.z.toFixed(2)),
        yaw: Number(this.app.playerYaw.toFixed(3)),
      },
      unlockedWaypoints: this.app.unlockedWaypoints,
      activeSquad: this.app.activeSquad,
      partyRoster: this.app.partyRoster,
      skillForge: this.app.skillForge,
      wardrobe: this.app.wardrobe,
      timeOfDay: this.app.timeOfDay,
      playTimeSeconds: this.app.playTimeSeconds,
      progress: this.app.quests.progress,
    });
    if (showToast) {
      this.app.audio.playCoinPickup();
      this.app.hud.showToast(`💾 Đã lưu tiến trình vào Ô Lưu #${slot}!`);
    }
  }

  openSaveModal(): void {
    this.app.cameraRig.exitLock();
    this.app.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, this.app.mode === 'playing');
  }

  handleSaveToSlot(slot: SaveSlotId): void {
    if (this.app.mode !== 'playing') return;
    this.persistProgress(slot, true);
    this.app.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, true);
  }

  async handleLoadFromSlot(slot: SaveSlotId): Promise<void> {
    const saved = loadProgressFromSlot(slot);
    if (!saved) {
      this.app.hud.showToast(`Ô Lưu #${slot} đang trống!`);
      return;
    }
    this.app.hud.closeModal();
    await this.applySavedData(saved);
  }

  handleDeleteSaveSlot(slot: SaveSlotId): void {
    deleteSaveSlot(slot);
    this.app.hud.showToast(`🗑️ Đã xóa dữ liệu Ô Lưu #${slot}.`);
    this.app.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, this.app.mode === 'playing');
  }

  handleExportSaveSlot(slot: SaveSlotId): void {
    const json = exportSaveSlotJson(slot);
    if (!json) {
      this.app.hud.showToast(`Ô Lưu #${slot} không có dữ liệu để xuất!`);
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thanh-van-save-slot-${slot}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.app.hud.showToast(`⬇️ Đã xuất file thanh-van-save-slot-${slot}.json!`);
  }

  handleImportSaveSlot(slot: SaveSlotId, raw: string): void {
    const imported = importSaveSlotJson(raw, slot);
    if (!imported) {
      this.app.hud.showToast('❌ File JSON không hợp lệ — không thể nhập tiến trình!');
      return;
    }
    this.app.audio.playBreakthrough();
    this.app.hud.showToast(`⬆️ Đã nhập vào ô lưu #${slot}`);
    this.app.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, this.app.mode === 'playing');
  }

  async applySavedData(saved: SaveDataV3): Promise<void> {
    const diff: DifficultyId =
      saved.player.difficulty === 'pham_nhan' || saved.player.difficulty === 'dia_nguc'
        ? saved.player.difficulty
        : 'tu_la';
    const rawMap = saved.player.currentMapId;
    const isSavedOpenWorld = rawMap === 0 || rawMap === undefined;
    const mapId = isSavedOpenWorld ? 0 : clampMapId(rawMap);
    const savedZone: OpenWorldRegionId = isValidZoneId(saved.player.currentZoneId)
      ? saved.player.currentZoneId
      : 'sanctuary';

    this.currentSaveSlot = saved.slot;
    this.app.playTimeSeconds = saved.playTimeSeconds ?? 0;
    this.app.timeOfDay = saved.timeOfDay ?? 'day';
    this.app.player = {
      ...createInitialPlayerState(saved.player.classId, diff),
      ...saved.player,
      difficulty: diff,
      currentMapId: mapId,
      currentZoneId: savedZone,
      highestMapCleared: saved.player.highestMapCleared ?? 0,
      bladeSpirit: typeof saved.player.bladeSpirit === 'number' ? saved.player.bladeSpirit : 40,
      bladeForm: saved.player.bladeForm === 1 || saved.player.bladeForm === 2 ? saved.player.bladeForm : 0,
    };
    this.resetRunState();
    this.app.quests.load(saved.progress);
    this.app.ownedDaoFruits = [...saved.progress.daoFruits];
    this.app.progression.forgetOwedFruits();
    this.app.hud.updateDaoFruitStrip(this.app.ownedDaoFruits);
    this.app.player.gear = totalBonuses(computeGearBonuses(saved.progress.equipment), saved.progress.cultivation);
    this.app.quest = { ...saved.quest };
    this.app.unlockedWaypoints.clear();
    for (const w of saved.unlockedWaypoints) this.app.unlockedWaypoints.add(w);
    this.app.unlockedWaypoints.add('wp-sanctuary');

    this.app.activeSquad = saved.activeSquad.length > 0 ? [...saved.activeSquad] : buildDefaultSquadFor(this.app.player.classId);
    this.app.partyRoster = createPartyRoster(this.app.player);
    if (saved.partyRoster) {
      for (const [k, v] of Object.entries(saved.partyRoster)) {
        const cid = k as HeroClassId;
        if (this.app.partyRoster[cid] && v) {
          this.app.partyRoster[cid] = {
            ...this.app.partyRoster[cid],
            ...v,
            skillCds: [0, 0, 0],
            ultCd: 0,
            chargeCd: 0,
          };
        }
      }
    }
    this.app.cultivation.onLoad();
    this.app.gear.refresh();
    this.app.cds.resetAbilities();
    this.app.skillForge = cloneSkillForgeState(saved.skillForge);
    this.app.wardrobe = cloneWardrobeState(saved.wardrobe);

    // Clamp legacy save coordinates cleanly inside the redesigned 1,040m Open World playable radius
    let safePos = saved.position ? { ...saved.position } : undefined;
    if (isSavedOpenWorld && safePos) {
      const dist = Math.hypot(safePos.x, safePos.z);
      if (dist > OPEN_ZONE_PLAYABLE_RADIUS - 24) {
        safePos = undefined;
      }
    }

    if (isSavedOpenWorld) {
      await this.app.zones.loadOpenZone(
        savedZone,
        diff,
        safePos ? { x: safePos.x, z: safePos.z } : undefined
      );
    } else {
      await this.app.zones.loadMapWorld(mapId, diff, mapId > 1);
    }
    if (safePos && this.app.world) {
      const { world } = this.app;
      // A building may have risen where the player once stood.
      const y = Math.max(world.getGroundHeight(safePos.x, safePos.z), safePos.y);
      const at = nearestFreeSpot(safePos.x, safePos.z, world.colliders, world.getGroundHeight, y);
      const moved = at.x !== safePos.x || at.z !== safePos.z;
      this.app.playerPos.set(at.x, moved ? world.getGroundHeight(at.x, at.z) : y, at.z);
      this.app.playerYaw = safePos.yaw;
      this.app.cameraRig.recenterBehind(this.app.playerYaw);
      this.app.cameraRig.snapTo(this.app.playerPos);
    }
    await this.app.avatar.spawnPlayerAvatar(this.app.player.classId);
    await this.app.warmup.prepareSquad();
    this.app.sanctuaryPristine = false;
    this.app.hudAccumTime = 1;
    this.app.minimapAccumTime = 1;

    this.enterPlay();
    this.app.audio.unlockAndStartBgm();
    this.app.hud.showInGameHud(this.app.player.classId, this.app.skillForge);
    this.app.hud.showToast(
      `📂 Đã tải Ô Lưu #${saved.slot} · ${HERO_CLASSES[this.app.player.classId].heroName} (${REALMS[this.app.player.realmIndex].name} · Cấp ${this.app.player.level})!`
    );
  }

  async startNewGame(classId: HeroClassId, difficulty: DifficultyId): Promise<void> {
    this.app.heroSelectReturnState = null;
    this.app.player = createInitialPlayerState(classId, difficulty);
    this.app.player.currentMapId = 0;
    this.app.player.currentZoneId = 'sanctuary';
    this.app.playTimeSeconds = 0;
    this.app.autoSaveTimer = 0;
    this.resetRunState();
    const lockedHeroes = classId === COMPANION_REWARD_HERO ? [] : [COMPANION_REWARD_HERO];
    this.app.quests.progress = createNewGameProgress(lockedHeroes);
    this.app.activeSquad = buildDefaultSquadFor(classId, isPureStyle(classId) ? PURE_SQUAD : undefined);
    this.app.partyRoster = createPartyRoster(this.app.player);
    this.app.cds.resetAbilities();
    this.app.skillForge = createInitialSkillForgeState();
    this.app.wardrobe = createInitialWardrobeState();
    if (!(this.app.sanctuaryPristine && this.app.world?.isOpenWorld && this.app.currentZoneId === 'sanctuary' && difficulty === this.app.pristineDifficulty)) {
      await this.app.zones.loadOpenZone('sanctuary', difficulty);
    }
    this.app.sanctuaryPristine = false;
    this.app.hudAccumTime = 1;
    this.app.minimapAccumTime = 1;
    const startModelKey = HERO_CLASSES[classId].modelKey;
    if ([startModelKey, ...this.app.warmup.squadModelKeys()].some((k) => !this.app.assets.isCharacterLoaded(k))) {
      this.app.hud.showPreviewLoading(classId);
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
    await this.app.avatar.spawnPlayerAvatar(classId);
    await this.app.warmup.prepareSquad();
    this.app.hud.hidePreviewLoading();

    this.enterPlay();
    this.app.audio.unlockAndStartBgm();
    this.app.hud.showInGameHud(classId, this.app.skillForge);
    this.app.quests.load(this.app.quests.progress);
    this.app.cultivation.onLoad();
    this.persistProgress();
  }

  /** The title screen keeps cycling the blade's forms while the squad loads, so the real one is put back here. */
  private enterPlay(): void {
    this.app.hengdao?.setForm(this.app.player.bladeForm, true);
    this.app.mode = 'playing';
    this.app.cameraRig.setAllowPointerLock(true);
  }

  /** Clears state that lives only for one playthrough, so it cannot leak into another save (B7). */
  resetRunState(): void {
    this.app.ownedDaoFruits = [];
    this.app.progression.forgetOwedFruits();
    this.app.tribulation = null;
    this.app.hud.updateDaoFruitStrip(this.app.ownedDaoFruits);
    this.app.hud.updateTribulationBanner(null);
  }

  async continueSavedGame(): Promise<void> {
    const saved = loadFromLocalStorage();
    if (!saved) {
      await this.startNewGame('KiemTu', 'tu_la');
      return;
    }
    await this.applySavedData(saved);
  }

  async returnToTitle(): Promise<void> {
    if (this.app.isZoneLoading) return;
    this.persistProgress();
    this.app.keys.clear();
    this.app.cameraRig.setAllowPointerLock(false);
    this.app.hud.closeModal();
    // Remember exact live in-game position, yaw, hero & qinggong state so selecting a hero swaps IN-PLACE!
    this.app.heroSelectReturnState = {
      pos: this.app.playerPos.clone(),
      yaw: this.app.playerYaw,
      originalClassId: this.app.player.classId,
      qinggong: { ...this.app.qinggong },
    };
    this.app.mode = 'title';
    this.app.playerVel.set(0, 0, 0);
    this.app.lungeVel.set(0, 0, 0);
    this.app.currentBankAngle = 0;
    this.app.currentFlightPitch = 0;
    if (this.app.playerVisualTilt) {
      this.app.playerVisualTilt.rotation.set(0, 0, 0);
    }
    this.app.hud.showTitleScreen(true, true, this.app.player.classId);
  }

  async confirmInPlaceHeroSwitch(nextClassId: HeroClassId): Promise<void> {
    const saved = this.app.heroSelectReturnState;
    if (saved && !this.app.quests.requireHero(nextClassId)) return;
    this.app.heroSelectReturnState = null;
    if (!saved) {
      await this.startNewGame(nextClassId, this.app.player.difficulty);
      return;
    }

    const changed = this.app.player.classId !== nextClassId;
    if (changed) {
      switchHeroClass(this.app.player, nextClassId);
      if (!this.app.activeSquad.includes(nextClassId)) {
        this.app.activeSquad[0] = nextClassId;
      }
      syncPartyStatsToProgression(this.app.partyRoster, this.app.player, false);
    }

    this.app.playerPos.copy(saved.pos);
    this.app.playerYaw = saved.yaw;
    this.app.qinggong = { ...saved.qinggong };
    this.app.playerVel.set(0, 0, 0);
    this.app.lungeVel.set(0, 0, 0);

    const targetModelKey = HERO_CLASSES[nextClassId].modelKey;
    if (!this.app.assets.isCharacterLoaded(targetModelKey)) {
      this.app.hud.showPreviewLoading(nextClassId);
      await this.app.zones.waitForOverlayPaint();
    }
    await this.app.avatar.spawnPlayerAvatar(nextClassId);
    this.app.hud.hidePreviewLoading();

    if (this.app.playerRoot) {
      this.app.playerRoot.position.copy(this.app.playerPos);
      this.app.playerRoot.rotation.y = this.app.playerYaw;
    }
    this.app.cameraRig.snapTo(this.app.playerPos);

    this.enterPlay();
    this.app.hud.showInGameHud(nextClassId, this.app.skillForge);
    this.app.hudAccumTime = 1;
    this.app.minimapAccumTime = 1;

    if (changed) {
      this.app.vfx.spawnShockwave(this.app.playerPos, 3.2, 0x38bdf8, 0.45);
      this.app.audio.playPartySwap();
      this.app.hud.showToast(`✨ Đã đổi sang ${HERO_CLASSES[nextClassId].heroName} ngay tại chỗ!`);
      this.persistProgress();
    }
  }

  async cancelInPlaceHeroSwitch(): Promise<void> {
    const saved = this.app.heroSelectReturnState;
    if (!saved) return;
    await this.confirmInPlaceHeroSwitch(saved.originalClassId);
  }

  async respawnAtHub(): Promise<void> {
    if (!this.app.world || this.app.isZoneLoading) return;
    if (this.app.deathModalTimer !== null) {
      window.clearTimeout(this.app.deathModalTimer);
      this.app.deathModalTimer = null;
    }

    this.app.hud.closeModal();
    this.app.keys.clear();
    this.app.bufferedAction = null;
    this.app.dashTimer = 0;
    this.app.cds.dash = 0;
    this.app.cds.invuln = 2.2;
    this.app.lockedEnemy = null;
    this.app.ultimates.cancel();
    this.app.cameraRig.setLockTarget(null);
    this.app.player.hp = this.app.player.maxHp;
    this.app.player.mp = this.app.player.maxMp;
    this.app.player.bladeForm = 0;
    this.app.cds.charge = 0;
    this.app.charge.cancelChargeSkill(true);
    syncPartyStatsToProgression(this.app.partyRoster, this.app.player, true);
    this.app.hengdao?.setForm(0);
    this.app.qinggong = createInitialQinggongState();

    // If defeated in any outer Open Zone, cleanly return to Thanh Vân Sơn Môn ('sanctuary')!
    if (this.app.world.isOpenWorld && this.app.currentZoneId !== 'sanctuary') {
      await this.app.zones.loadOpenZone('sanctuary', this.app.player.difficulty);
    } else {
      // Clear lingering enemy projectiles / poison pools & reset aggro so spawn is 100% safe
      this.app.vfx.clearTransientForMapChange();
      for (const e of this.app.enemies.enemies) {
        if (e.state !== 'dead') {
          e.state = 'patrol';
          e.position.copy(e.homePos);
          e.root.position.copy(e.homePos);
          e.hp = e.maxHp;
        }
      }
      const sx = this.app.world.blueprint.playerSpawn.x;
      const sz = this.app.world.blueprint.playerSpawn.z;
      const sy = this.app.world.getGroundHeight(sx, sz);
      this.app.playerPos.set(sx, sy, sz);
      this.app.playerVel.set(0, 0, 0);
      this.app.lungeVel.set(0, 0, 0);
      this.app.playerYaw = Math.PI;
      if (this.app.playerRoot) {
        this.app.playerRoot.position.copy(this.app.playerPos);
        this.app.playerRoot.rotation.y = this.app.playerYaw;
      }
      // Keep warm anime face fill light gently positioned in front/above the heroine
      this.app.playerFillLight.position.set(
        this.app.playerPos.x + Math.sin(this.app.playerYaw) * 1.45,
        this.app.playerPos.y + 1.95,
        this.app.playerPos.z + Math.cos(this.app.playerYaw) * 1.45
      );
      this.app.playerFillLight.intensity = this.app.timeOfDay === 'night' ? 1.45 : this.app.timeOfDay === 'sunset' ? 1.2 : 0.95;
      this.app.cameraRig.recenterBehind(this.app.playerYaw);
      this.app.cameraRig.snapTo(this.app.playerPos);
    }

    this.app.playerAnimator?.revive();
    this.app.vfx.spawnShockwave(this.app.playerPos, 3.8, 0x34d399, 0.6);
    this.app.audio.playHeal();
    this.app.hud.showToast(
      this.app.world.isOpenWorld
        ? '✨ Hồi sinh tại sơn môn'
        : `✨ Hồi sinh tại đầu tầng #${this.app.player.currentMapId}`
    );
    this.persistProgress();
  }
}
