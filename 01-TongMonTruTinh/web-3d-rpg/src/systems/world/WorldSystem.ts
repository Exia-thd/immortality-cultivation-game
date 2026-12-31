import * as THREE from 'three';
import { clampMapId, generateDungeonBlueprint } from '../../core/dungeonGenerator';
import { modifierPicks } from '../../core/dungeonModifiers';
import {
  generateOpenZoneBlueprint,
  getOpenWorldRegion,
  levelLabel,
  OpenWorldRegionId,
} from '../../core/openWorldGenerator';
import { createInitialQinggongState } from '../../core/qinggongPhysics';
import { createInitialQuestState } from '../../core/questSystem';
import { DifficultyId } from '../../core/types';
import { HERO_CLASSES } from '../../data/heroes/index';
import { ENEMY_ARCHETYPES } from '../../data/enemies';
import { DIFFICULTIES } from '../../data/difficulties';
import {
  CharacterModelKey,
  getZoneSceneryKeys,
  getZoneTerrainPbrKey,
  SceneryModelKey,
} from '../../data/assetManifest';
import { buildOpenZone } from '../../engine/openWorldBuilder';
import { buildDungeonWorld } from '../../engine/worldBuilder';
import { TimeOfDayMode, WaypointInstance, ZonePortalInstance } from '../../engine/worldTypes';
import { getZoneNpcModelKeys } from '../../game/questWorld';
import { enemyModelKeys } from '../render/WarmupSystem';
import type { WorldMapViewLevel } from '../../ui/worldMapRenderer';
import type { GameApp } from '../../game/gameApp';
import { requestRegionTerrain } from '../../ui/regionTerrain';
import { loadGlobe } from '../../ui/worldGlobe';

/** Loads open zones and dungeon floors, travel between them, time of day. */
export class WorldSystem {
  constructor(private readonly app: GameApp) {}

  /**
   * Ensures WebView2/Chromium commits & paints the freshly updated Loading Screen DOM
   * onto the swapchain BEFORE any heavy synchronous Three.js world creation runs.
   */
  waitForOverlayPaint(): Promise<void> {
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.setTimeout(resolve, 18);
        });
      });
    });
  }

  async loadOpenZone(
    zoneId: OpenWorldRegionId,
    difficulty: DifficultyId,
    arrivalPos?: { x: number; z: number }
  ): Promise<void> {
    this.app.isZoneLoading = true;
    const zoneInfo = getOpenWorldRegion(zoneId);
    const showOverlay = this.app.mode !== 'loading';
    if (showOverlay) {
      this.app.keys.clear();
      this.app.cameraRig.exitLock();
      this.app.hud.showZoneTransition(
        zoneInfo.name,
        zoneInfo.subtitle,
        `TRUYỀN TỐNG ĐẠI THẾ GIỚI · ${DIFFICULTIES[difficulty].label}`
      );
      this.app.hud.setZoneTransitionProgress(8, 'Đang mở truyền tống trận...');
      await this.waitForOverlayPaint();
    }

    // The map window opens at once if its pictures arrive while the zone is loading.
    void loadGlobe();
    requestRegionTerrain(zoneId);

    try {
      const blueprint = generateOpenZoneBlueprint(zoneId, difficulty);

      // Progressive Zone Streaming ("Load Map Từ Từ"):
      // Load ONLY Elders + Terrain PBR + staggered Scenery upfront! Distant 2km monsters & Bosses
      // stream in silently 1-per-frame as the player explores within 120m -> instant smooth map switches!
      const elderChars: CharacterModelKey[] = [
        ...blueprint.elders.map((el) => el.modelKey),
        ...getZoneNpcModelKeys(zoneId),
      ];
      // Enemies stream in while the player explores; parsing their models then would freeze the game.
      const enemyChars = enemyModelKeys(blueprint.enemySpawns);
      const pbrKey = getZoneTerrainPbrKey(zoneId);
      const sceneryKeys = getZoneSceneryKeys(zoneId);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(18, 'Đang nạp địa hình & bầu trời HDRI...');
        await this.waitForOverlayPaint();
      }
      await Promise.all([
        this.app.assets.ensureCharactersLoaded([...elderChars, ...enemyChars]),
        this.app.assets.loadTerrainPbrSet(pbrKey, 28),
        this.app.assets.loadGroundLayers(zoneId),
        this.app.assets.loadTerrainPbrSet('stone_tiles_02', 12),
        this.app.assets.loadTerrainPbrSet('mossy_rock', 6),
        this.app.assets.loadTerrainPbrSet('cobblestone_pavement', 6),
        this.app.assets.loadHdriEnvironment(this.app.timeOfDay, this.app.renderer),
      ]);
      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(34, 'Đang chuẩn bị kiến trúc & rừng cây...');
        await this.waitForOverlayPaint();
      }

      await this.app.assets.ensureSceneryLoaded(sceneryKeys, (done, total) => {
        if (!showOverlay) return;
        const pct = 35 + Math.round((done / Math.max(1, total)) * 42);
        this.app.hud.setZoneTransitionProgress(pct, `Đang nạp kiến trúc & rừng cây (${done}/${total})...`);
      });

      this.app.activeZoneCharKeys = new Set<CharacterModelKey>([...elderChars, ...enemyChars]);
      const keepChars = new Set<CharacterModelKey>([...this.app.activeZoneCharKeys, ...this.app.warmup.squadModelKeys()]);
      keepChars.add(HERO_CLASSES[this.app.player.classId].modelKey);
      this.app.assets.trimCharacterCache(keepChars, 8);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(82, 'Đang khởi tạo địa hình & hệ va chạm 3D...');
        await this.waitForOverlayPaint();
      }

      this.app.lockedEnemy = null;
      this.app.ultimates.cancel();
      this.app.charge.cancelChargeSkill(true);
      this.app.cameraRig.setLockTarget(null);
      this.app.cameraRig.clearOccluders();
      if (this.app.world) {
        this.app.world.dispose();
        this.app.world = null;
      }
      this.app.vfx.clearTransientForMapChange();

      this.app.unlockedWaypoints.add(`wp-${zoneId}`);
      this.app.world = buildOpenZone(this.app.scene, this.app.assets, blueprint, this.app.unlockedWaypoints, this.app.renderer);
      this.app.dungeon.leave();
      this.app.questWorld.build(this.app.world, zoneId);
      this.app.mechanics.build(this.app.world, zoneId);
      this.app.pois.build(this.app.world, zoneId);
      this.app.trials.build(this.app.world, zoneId);
      this.app.vistas.build(this.app.world, zoneId);
      this.app.camps.build(blueprint);
      this.app.world.setGraphicsQuality?.(this.app.graphicsQuality);
      await this.app.render.applyHdriSky(this.app.timeOfDay);
      this.app.vfx.setGroundHeightFn(this.app.world.getGroundHeight);
      this.app.enemies.setGroundHeightFn(this.app.world.getGroundHeight);
      // Keep camera smoothly ABOVE the water/lava surface when looking low while swimming!
      const camWaterFloor =
        this.app.world.liquidStyle && this.app.world.liquidStyle !== 'none' && this.app.world.waterLevel !== undefined
          ? this.app.world.waterLevel + 0.18
          : -Infinity;
      const worldGroundFn = this.app.world.getGroundHeight;
      this.app.cameraRig.setGroundHeightFn((cx, cz) => Math.max(worldGroundFn(cx, cz), camWaterFloor));
      this.app.cameraRig.setOccluders(this.app.world.occluderObjects);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(92, 'Đang đồng bộ cảnh quan & điểm đặt chân...');
        await this.waitForOverlayPaint();
      }

      // Queue all 15+ camps & bosses for smooth proximity streaming (0ms transition cost!)
      this.app.enemies.queueOpenWorldSpawns(blueprint.enemySpawns);

      const spawnX = arrivalPos ? arrivalPos.x : blueprint.playerSpawn.x;
      const spawnZ = arrivalPos ? arrivalPos.z : blueprint.playerSpawn.z;
      const spawnY = this.app.world.getGroundHeight(spawnX, spawnZ);

      // Build ONLY the immediate chunk around arrival point right now; outer chunks stream 1/frame!
      this.app.world.updateVisuals?.(this.app.elapsed, new THREE.Vector3(spawnX, spawnY, spawnZ));

      this.app.currentZoneId = zoneId;
      this.app.currentRegionName = zoneInfo.name;
      this.app.player.currentMapId = 0;
      this.app.player.currentZoneId = zoneId;
      this.app.player.difficulty = difficulty;
      this.app.player.hasBossKey = false;
      this.app.player.bossDefeated = false;
      this.app.mapBuffAtk = false;
      this.app.mapBuffCrit = false;
      this.app.mapBuffSpeed = false;
      this.app.frostSlowTimer = 0;
      this.app.quest = createInitialQuestState(blueprint.corridorKillTarget, true);

      this.app.playerPos.set(spawnX, spawnY, spawnZ);
      this.app.playerVel.set(0, 0, 0);
      this.app.lungeVel.set(0, 0, 0);
      this.app.qinggong = createInitialQinggongState();
      // Face cleanly inward toward the center of the new zone!
      const inwardYaw = Math.hypot(spawnX, spawnZ) > 5 ? Math.atan2(-spawnX, -spawnZ) : Math.PI;
      this.app.playerYaw = inwardYaw;
      if (this.app.playerRoot) {
        this.app.playerRoot.position.copy(this.app.playerPos);
        this.app.playerRoot.rotation.y = this.app.playerYaw;
      }
      this.app.cameraRig.recenterBehind(inwardYaw);
      this.app.cameraRig.snapTo(this.app.playerPos);
      await this.app.warmup.prime(enemyChars);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(100, 'Hoàn tất truyền tống!');
        this.app.render.renderScene();
        await this.waitForOverlayPaint();
      }
    } finally {
      this.app.assets.flushEvictedCharacters(this.app.scene);
      this.app.isZoneLoading = false;
      if (showOverlay) {
        this.app.hud.hideZoneTransition();
      }
    }
  }

  async enterOpenZone(
    zoneId: OpenWorldRegionId,
    difficulty: DifficultyId,
    arrivalPos?: { x: number; z: number }
  ): Promise<void> {
    if (this.app.isZoneLoading) return;
    this.app.hud.closeModal();
    await this.loadOpenZone(zoneId, difficulty, arrivalPos);
    this.app.player.hp = this.app.player.maxHp;
    this.app.player.mp = this.app.player.maxMp;
    this.app.playerAnimator?.revive();
    this.app.vfx.spawnShockwave(this.app.playerPos, 4.5, 0x34d399, 0.6);
    this.app.audio.playGateOpen();
    const zInfo = getOpenWorldRegion(zoneId);
    this.app.hud.showToast(`🌍 ${zInfo.name} · ${levelLabel(zInfo)}`);
    this.app.session.persistProgress();
  }

  async teleportToLocalWaypoint(wp: WaypointInstance): Promise<void> {
    if (!this.app.world || this.app.isZoneLoading) return;
    this.app.isZoneLoading = true;
    this.app.hud.closeModal();
    this.app.keys.clear();
    this.app.cameraRig.exitLock();
    const zInfo = getOpenWorldRegion(this.app.currentZoneId);
    this.app.hud.showZoneTransition(wp.name, `${zInfo.name} · Điểm Truyền Tống`, 'DỊCH CHUYỂN TRUYỀN TỐNG TRẬN');
    this.app.hud.setZoneTransitionProgress(24, 'Đang mở linh trận dịch chuyển...');
    await this.waitForOverlayPaint();

    try {
      const tx = wp.position.x;
      const tz = wp.position.z + 3.2;
      const ty = this.app.world.getGroundHeight(tx, tz);
      this.app.playerPos.set(tx, ty, tz);
      this.app.playerVel.set(0, 0, 0);
      this.app.lungeVel.set(0, 0, 0);
      this.app.qinggong = createInitialQinggongState();
      this.app.lockedEnemy = null;
      this.app.cameraRig.setLockTarget(null);
      this.app.playerYaw = Math.PI;
      if (this.app.playerRoot) {
        this.app.playerRoot.position.copy(this.app.playerPos);
        this.app.playerRoot.rotation.y = this.app.playerYaw;
      }
      this.app.cameraRig.recenterBehind(this.app.playerYaw);
      this.app.cameraRig.snapTo(this.app.playerPos);
      this.app.hud.setZoneTransitionProgress(74, 'Đang đồng bộ cảnh quan khu vực...');
      this.app.world.updateVisuals?.(this.app.elapsed, this.app.playerPos);
      await this.waitForOverlayPaint();

      this.app.player.hp = this.app.player.maxHp;
      this.app.player.mp = this.app.player.maxMp;
      this.app.playerAnimator?.revive();
      this.app.vfx.spawnShockwave(this.app.playerPos, 4.4, 0x22d3ee, 0.6);
      this.app.audio.playGateOpen();
      this.app.hud.setZoneTransitionProgress(100, 'Hoàn tất dịch chuyển!');
      this.app.render.renderScene();
      await this.waitForOverlayPaint();
      this.app.hud.showToast(`✨ Đã dịch chuyển nhanh tới ${wp.name}!`);
    } finally {
      this.app.assets.flushEvictedCharacters(this.app.scene);
      this.app.isZoneLoading = false;
      this.app.hud.hideZoneTransition();
    }
  }

  async travelThroughZonePortal(portal: ZonePortalInstance): Promise<void> {
    if (this.app.isZoneLoading) return;
    await this.enterOpenZone(portal.toZone, this.app.player.difficulty, {
      x: portal.arrivalPos.x,
      z: portal.arrivalPos.z,
    });
  }

  cycleTimeOfDay(): TimeOfDayMode {
    const order: TimeOfDayMode[] = ['day', 'sunset', 'night'];
    this.app.timeOfDay = order[(order.indexOf(this.app.timeOfDay) + 1) % order.length];
    const labels: Record<TimeOfDayMode, string> = {
      day: '☀️ Ban Ngày — Bầu Trời HDRI Nắng Sáng',
      sunset: '🌅 Hoàng Hôn — Ráng Chiều HDRI Đỏ Thẫm',
      night: '🌙 Ban Đêm — Bầu Trời Sao & Ánh Trăng',
    };
    this.app.hud.showToast(labels[this.app.timeOfDay]);
    void this.app.render.applyHdriSky(this.app.timeOfDay);
    return this.app.timeOfDay;
  }

  async loadMapWorld(mapId: number, difficulty: DifficultyId, skipElder: boolean): Promise<void> {
    this.app.isZoneLoading = true;
    const safeMap = clampMapId(mapId);
    if (modifierPicks(safeMap) === 0) this.app.quests.progress.dungeon.modifiers = [];
    const blueprint = generateDungeonBlueprint(safeMap, difficulty, this.app.quests.progress.dungeon.modifiers);
    const showOverlay = this.app.mode !== 'loading';
    const envTag = blueprint.biome.environment === 'outdoor' ? '🏔️ Núi Rừng' : '🏛️ Cổ Điện';

    if (showOverlay) {
      this.app.keys.clear();
      this.app.cameraRig.exitLock();
      this.app.hud.showZoneTransition(
        `Bí Cảnh Tầng #${safeMap} · ${blueprint.biome.name}`,
        `${envTag} · ${blueprint.layoutName} (${blueprint.rooms.length} khu vực · ${blueprint.enemySpawns.length} yêu ma)`,
        `TRUYỀN TỐNG BÍ CẢNH · ${DIFFICULTIES[difficulty].label}`
      );
      this.app.hud.setZoneTransitionProgress(8, `Đang mở Truyền Tống Trận tới Tầng #${safeMap}...`);
      await this.waitForOverlayPaint();
    }

    try {
      // Ensure all biome-specific monsters, Boss, alternating Male/Female Elder, PBR terrain & CC0 Scenery are loaded!
      const isFemaleElder = safeMap % 2 === 1;
      const elderKey: CharacterModelKey = isFemaleElder
        ? safeMap % 4 === 1
          ? 'VrmElderFemale'
          : 'VrmFoxFairy'
        : safeMap % 4 === 2
          ? 'VrmXianYi'
          : 'VrmChina';
      const neededChars: CharacterModelKey[] = [elderKey];
      for (const sp of blueprint.enemySpawns) {
        neededChars.push(sp.modelKeyOverride ?? ENEMY_ARCHETYPES[sp.kind].modelKey);
      }
      this.app.activeZoneCharKeys = new Set<CharacterModelKey>(neededChars);
      const styleToZone: Record<string, OpenWorldRegionId> = {
        jade_bamboo: 'sanctuary',
        peach_autumn: 'peach_valley',
        snow_peaks: 'snow_peaks',
        mist_bamboo: 'bamboo_forest',
        volcano_dead: 'volcanic_basin',
        thunder_peak: 'thunder_ruins',
      };
      const mappedZone: OpenWorldRegionId = styleToZone[blueprint.biome.treeStyle ?? ''] ?? 'thunder_ruins';
      const realmScenery = getZoneSceneryKeys(mappedZone);
      const sceneryBatch: SceneryModelKey[] = [
        ...realmScenery,
        'Shrine',
        'MainAltar',
        'Portal',
        'ArchBanner',
        'BellStructure',
        'Dragon',
        'OutterLamp',
        'CrystalCluster',
        'HoloTree01',
        'ArtMushroom01',
      ];

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(14, 'Đang triệu hồi yêu ma & trưởng lão...');
        await this.waitForOverlayPaint();
      }
      await this.app.assets.ensureCharactersLoaded(neededChars, (done, total) => {
        if (!showOverlay) return;
        const pct = 14 + Math.round((done / Math.max(1, total)) * 32);
        this.app.hud.setZoneTransitionProgress(pct, `Đang triệu hồi yêu ma & trưởng lão (${done}/${total})...`);
      });

      await this.app.assets.ensureSceneryLoaded(sceneryBatch, (done, total) => {
        if (!showOverlay) return;
        const pct = 46 + Math.round((done / Math.max(1, total)) * 28);
        this.app.hud.setZoneTransitionProgress(pct, `Đang nạp cổ điện & cảnh quan (${done}/${total})...`);
      });

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(78, 'Đang nạp địa hình PBR & ánh sáng...');
        await this.waitForOverlayPaint();
      }
      await Promise.all([
        this.app.assets.loadTerrainPbrSet(getZoneTerrainPbrKey(mappedZone), 28),
        this.app.assets.loadTerrainPbrSet('cobblestone_pavement', 6),
      ]);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(85, `Đang kiến tạo không gian Bí Cảnh Tầng #${safeMap}...`);
        await this.waitForOverlayPaint();
      }

      // Cleanly dispose previous map, camera occluders, projectiles, telegraphs, pools, loot & enemies
      this.app.lockedEnemy = null;
      this.app.ultimates.cancel();
      this.app.charge.cancelChargeSkill(true);
      this.app.cameraRig.setLockTarget(null);
      this.app.cameraRig.clearOccluders();
      if (this.app.world) {
        this.app.world.dispose();
        this.app.world = null;
      }
      this.app.vfx.clearTransientForMapChange();

      this.app.questWorld.clear();
      this.app.mechanics.clear();
      this.app.pois.clear();
      this.app.trials.clear();
      this.app.vistas.clear();
      this.app.camps.clear();
      this.app.world = buildDungeonWorld(this.app.scene, this.app.assets, blueprint);
      this.app.world.setGraphicsQuality?.(this.app.graphicsQuality);
      this.app.scene.environment = this.app.fallbackEnvMap;
      this.app.scene.environmentIntensity = 0.65;
      this.app.scene.backgroundBlurriness = 0;
      this.app.scene.backgroundIntensity = 1;
      this.app.vfx.setGroundHeightFn(this.app.world.getGroundHeight);
      this.app.enemies.setGroundHeightFn(this.app.world.getGroundHeight);
      // Keep camera smoothly ABOVE the water/lava surface when looking low while swimming!
      const camWaterFloor =
        this.app.world.liquidStyle && this.app.world.liquidStyle !== 'none' && this.app.world.waterLevel !== undefined
          ? this.app.world.waterLevel + 0.18
          : -Infinity;
      const worldGroundFn = this.app.world.getGroundHeight;
      this.app.cameraRig.setGroundHeightFn((cx, cz) => Math.max(worldGroundFn(cx, cz), camWaterFloor));
      this.app.cameraRig.setOccluders(this.app.world.occluderObjects);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(93, 'Đang bố trí yêu ma & ấn phong Ấn Trận...');
        await this.waitForOverlayPaint();
      }
      this.app.dungeon.begin();
      this.app.enemies.spawnAll(blueprint.enemySpawns);
      this.app.world.updateVisuals?.(this.app.elapsed, new THREE.Vector3(blueprint.playerSpawn.x, 0, blueprint.playerSpawn.z));

      this.app.player.currentMapId = safeMap;
      this.app.player.difficulty = difficulty;
      this.app.player.hasBossKey = false;
      this.app.player.bossDefeated = false;
      this.app.mapBuffAtk = false;
      this.app.mapBuffCrit = false;
      this.app.mapBuffSpeed = false;
      this.app.frostSlowTimer = 0;
      this.app.quest = createInitialQuestState(blueprint.corridorKillTarget, skipElder);

      this.app.playerPos.set(blueprint.playerSpawn.x, 0, blueprint.playerSpawn.z);
      this.app.playerVel.set(0, 0, 0);
      this.app.lungeVel.set(0, 0, 0);
      this.app.qinggong = createInitialQinggongState();
      this.app.playerYaw = Math.PI;
      if (this.app.playerRoot) {
        this.app.playerRoot.position.copy(this.app.playerPos);
        this.app.playerRoot.rotation.y = this.app.playerYaw;
      }
      this.app.cameraRig.yaw = 0;
      this.app.cameraRig.snapTo(this.app.playerPos);
      await this.app.warmup.prime([]);

      if (showOverlay) {
        this.app.hud.setZoneTransitionProgress(100, `Hoàn tất truyền tống tới Tầng #${safeMap}!`);
        this.app.render.renderScene();
        await this.waitForOverlayPaint();
      }
    } finally {
      this.app.assets.flushEvictedCharacters(this.app.scene);
      this.app.isZoneLoading = false;
      if (showOverlay) {
        this.app.hud.hideZoneTransition();
      }
    }
  }

  async warpToMap(mapId: number, difficulty: DifficultyId): Promise<void> {
    if (this.app.isZoneLoading) return;
    const safeMap = clampMapId(mapId);
    this.app.hud.closeModal();
    await new Promise<void>((resolve) => this.app.dungeon.chooseModifiers(safeMap, resolve));
    this.app.hud.closeModal();
    await this.loadMapWorld(safeMap, difficulty, safeMap > 1);
    this.app.player.hp = this.app.player.maxHp;
    this.app.player.mp = this.app.player.maxMp;
    this.app.playerAnimator?.revive();
    this.app.vfx.spawnShockwave(this.app.playerPos, 4.0, 0x38bdf8, 0.55);
    this.app.audio.playGateOpen();

    const bp = this.app.world!.blueprint;
    this.app.hud.showToast(
      `Tầng #${safeMap} · ${bp.biome.name} · ${bp.layoutName}`
    );
    this.app.session.persistProgress();
  }

  openMapCompass(tab: WorldMapViewLevel = 'world'): void {
    if (!this.app.world || this.app.isZoneLoading) return;
    this.app.cameraRig.exitLock();
    this.app.hud.openMapCompassModal(
      this.app.player,
      this.app.world.blueprint,
      this.app.unlockedWaypoints,
      this.app.currentZoneId,
      this.app.world.waypoints,
      {
        playerPos: this.app.playerPos,
        playerYaw: this.app.playerYaw,
        chests: this.app.world.chests,
        shrines: this.app.world.shrines,
        elders: this.app.world.elders,
        questMarkers: this.app.world.isOpenWorld ? this.app.questWorld.getMapMarkers() : [],
        doneFlags: this.app.quests.progress.journal.flags,
      },
      this.app.quests.progress.dungeon,
      tab,
      this.app.quests.progress.explore
    );
  }
}
