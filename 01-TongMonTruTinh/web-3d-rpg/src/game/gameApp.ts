import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  buyPillFromElder,
  calculateDamage,
  computePlayerAttack,
  computePlayerDefense,
  createInitialPlayerState,
  cycleBladeForm,
  gainBladeSpirit,
  grantXp,
  performBreakthrough,
  switchHeroClass,
  tickBladeSpirit,
  useHealingPill,
} from '../core/combatMath';
import { isPointBlocked, resolveCircleCollisions } from '../core/collision';
import { clampMapId, generateDungeonBlueprint, MAX_MAP_ID } from '../core/dungeonGenerator';
import {
  generateOpenZoneBlueprint,
  getOpenWorldRegion,
  isValidZoneId,
  OPEN_ZONE_PLAYABLE_RADIUS,
  OpenWorldRegionId,
} from '../core/openWorldGenerator';
import {
  createInitialQinggongState,
  QinggongState,
  stepQinggongPhysics,
  toggleQinggongSoar,
  triggerAerialPlunge,
  triggerJumpOrSoar,
} from '../core/qinggongPhysics';
import {
  createInitialQuestState,
  onEnemyDefeated,
  onGateUnlocked,
  onKeyCollected,
  onTalkToElder,
} from '../core/questSystem';
import { loadFromLocalStorage, saveToLocalStorage } from '../core/saveSystem';
import {
  BLADE_FORMS,
  DIFFICULTIES,
  DifficultyId,
  ElementType,
  ENEMY_ARCHETYPES,
  HERO_CLASSES,
  HeroClassId,
  PlayerState,
  QuestState,
  REALMS,
} from '../core/types';
import { CharacterAnimator } from '../engine/animator';
import {
  AssetLibrary,
  CharacterModelKey,
  getZoneSceneryKeys,
  getZoneTerrainPbrKey,
} from '../engine/assetLoader';
import { SynthAudio } from '../engine/audioSystem';
import { CameraSensitivityPreset, ThirdPersonCameraRig } from '../engine/cameraRig';
import { HengdaoWeapon } from '../engine/hengdaoWeapon';
import { VfxSystem } from '../engine/vfxSystem';
import { buildOpenZone } from '../engine/openWorldBuilder';
import {
  buildDungeonWorld,
  TimeOfDayMode,
  WaypointInstance,
  WorldBuildResult,
  ZonePortalInstance,
} from '../engine/worldBuilder';
import { EnemyEntity, EnemyManager } from './enemyController';
import { HudManager } from '../ui/hudManager';

export class GameApp {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly scene: THREE.Scene;
  private readonly fallbackEnvMap: THREE.Texture;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraRig: ThirdPersonCameraRig;
  private readonly assets = new AssetLibrary();
  private readonly audio = new SynthAudio();
  private readonly vfx: VfxSystem;
  private readonly enemies: EnemyManager;
  private readonly hud: HudManager;

  private world: WorldBuildResult | null = null;
  private player: PlayerState = createInitialPlayerState('KiemTu', 'tu_la');
  private quest: QuestState = createInitialQuestState();

  private playerRoot: THREE.Group | null = null;
  private playerVisualTilt: THREE.Group | null = null;
  private playerAnimator: CharacterAnimator | null = null;
  private hengdao: HengdaoWeapon | null = null;
  private handGripSocket: THREE.Group | null = null;
  private backMountSocket: THREE.Group | null = null;
  private weaponMount: 'back' | 'hand' = 'back';
  private weaponDrawTimer = 0;
  private playerAuraRing: THREE.Mesh | null = null;
  private playerShieldMesh: THREE.Mesh | null = null;

  // Fluid Locomotion & Where Winds Meet Qinggong Aerial Flight State
  private readonly playerPos = new THREE.Vector3(0, 0, 5);
  private readonly playerVel = new THREE.Vector3();
  private readonly lungeVel = new THREE.Vector3();
  private playerYaw = Math.PI;
  private currentBankAngle = 0;
  private currentFlightPitch = 0;
  private qinggong: QinggongState = createInitialQinggongState();
  private windStreakTimer = 0;
  private bufferedAction: { kind: 'basic' | 's1' | 's2' | 's3'; ttl: number } | null = null;

  private mode: 'loading' | 'title' | 'playing' = 'loading';
  private readonly keys = new Set<string>();

  private basicCd = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private skillCds: [number, number, number] = [0, 0, 0];
  private ultCd = 0;
  private readonly activeThunderStorms: Array<{
    center: THREE.Vector3;
    radius: number;
    strikesLeft: number;
    timer: number;
  }> = [];
  private dashCd = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3(0, 0, -1);
  private invulnTimer = 0;
  private lastTime = 0;
  private elapsed = 0;
  private frostSlowTimer = 0;
  private mapBuffAtk = false;
  private mapBuffCrit = false;
  private mapBuffSpeed = false;

  // Portal-Connected Vast Open Zones & Naraka AAA Lock-On state
  private readonly unlockedWaypoints = new Set<string>(['wp-sanctuary']);
  private currentZoneId: OpenWorldRegionId = 'sanctuary';
  private timeOfDay: TimeOfDayMode = 'day';
  private currentRegionName = 'Thanh Vân Sơn Môn';
  private lockedEnemy: EnemyEntity | null = null;
  private isZoneLoading = false;
  private graphicsQuality: 'high' | 'medium' = 'high';
  private deathModalTimer: number | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.fallbackEnvMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.fallbackEnvMap;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 1450);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.36, // Subtle dreamy AAA Bloom on lanterns, portals, magma, and sword aura!
      0.45,
      0.88 // High threshold so bright daylight skies & snow stay crisp and natural
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.cameraRig = new ThirdPersonCameraRig(this.camera, canvas);
    this.vfx = new VfxSystem(this.scene, this.assets);
    this.enemies = new EnemyManager(this.scene, this.assets, this.vfx);

    this.hud = new HudManager(uiLayer, {
      onSelectPreviewClass: (id) => {
        void this.spawnPlayerAvatar(id);
      },
      onStartNewGame: (id, diff) => {
        void this.startNewGame(id, diff);
      },
      onContinueGame: () => {
        void this.continueSavedGame();
      },
      onTriggerSkill: (slot) => this.queueOrCastSkill(slot),
      onTriggerUltimate: () => this.castThunderAncestorUlt(),
      onTransformBlade: () => this.tryTransformBlade(),
      onTriggerPill: () => this.tryUsePill(),
      onToggleMute: () => this.audio.toggleMute(),
      onOpenElderModal: () => this.openElderDialog(),
      onOpenMapCompass: () => this.openMapCompass(),
      onWarpToMap: (mapId, diff) => {
        void this.warpToMap(mapId, diff);
      },
      onEnterOpenWorld: (diff) => {
        void this.enterOpenZone('sanctuary', diff);
      },
      onFastTravelWaypoint: (wpId, diff) => {
        const localWp = this.world?.isOpenWorld
          ? this.world.waypoints.find((w) => w.id === wpId)
          : undefined;
        if (localWp && this.player.difficulty === diff) {
          this.teleportToLocalWaypoint(localWp);
          return;
        }
        const zoneRaw = wpId.replace(/^wp-/, '').replace(/-p\d+$/, '');
        const zoneId: OpenWorldRegionId = isValidZoneId(zoneRaw) ? zoneRaw : 'sanctuary';
        void this.enterOpenZone(zoneId, diff);
      },
      onCycleTimeOfDay: () => this.cycleTimeOfDay(),
      onCycleSensitivity: () => this.cycleCameraSensitivity(),
      onToggleGraphicsQuality: () => this.toggleGraphicsQuality(),
      onElderBreakthrough: () => this.handleBreakthrough(),
      onElderBuyPill: () => this.handleBuyPill(),
      onElderSwitchClass: (id) => {
        void this.handleSwitchClass(id);
      },
      onCloseModal: () => this.hud.closeModal(),
      onRespawn: () => {
        void this.respawnAtHub();
      },
      onReturnTitle: () => {
        void this.returnToTitle();
      },
    });

    // Restore saved Naraka camera sensitivity & graphics quality preference
    try {
      const savedSens = localStorage.getItem('thanh-van-cam-sens-v1');
      if (savedSens === 'low' || savedSens === 'medium' || savedSens === 'high') {
        this.cameraRig.setSensitivity(savedSens);
      }
      const savedGfx = localStorage.getItem('thanh-van-gfx-v1');
      if (savedGfx === 'high' || savedGfx === 'medium') {
        this.graphicsQuality = savedGfx;
      }
    } catch {
      // Ignore storage errors
    }
    this.hud.setSensitivityLabel(this.cameraRig.sensitivity);
    this.hud.setGraphicsQualityLabel(this.graphicsQuality);
    this.cameraRig.onPointerLockChange((locked) => {
      this.hud.setPointerLocked(locked);
    });

    window.addEventListener('resize', () => this.handleResize());
    this.bindInput();
  }

  private renderScene(): void {
    if (this.graphicsQuality === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private toggleGraphicsQuality(): 'high' | 'medium' {
    this.graphicsQuality = this.graphicsQuality === 'high' ? 'medium' : 'high';
    this.renderer.setPixelRatio(
      this.graphicsQuality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1
    );
    this.handleResize();
    this.hud.setGraphicsQualityLabel(this.graphicsQuality);
    try {
      localStorage.setItem('thanh-van-gfx-v1', this.graphicsQuality);
    } catch {
      // Ignore
    }
    this.hud.showToast(
      this.graphicsQuality === 'high'
        ? '✨ Đồ họa: Cao (HDRI 360° + PBR + Bloom điện ảnh)'
        : '⚡ Đồ họa: Mượt (Tắt Bloom — Tối đa FPS)'
    );
    return this.graphicsQuality;
  }

  private async applyHdriSky(timeOfDay: TimeOfDayMode): Promise<void> {
    const hdri = await this.assets.loadHdriEnvironment(timeOfDay, this.renderer);
    if (!hdri) return;
    if (this.world?.isOpenWorld) {
      this.scene.background = hdri.skyTexture;
      this.scene.backgroundBlurriness = 0.04;
      this.scene.backgroundIntensity = timeOfDay === 'night' ? 0.68 : timeOfDay === 'sunset' ? 0.92 : 1.05;
    }
    this.scene.environment = hdri.envMap;
    this.scene.environmentIntensity = timeOfDay === 'night' ? 0.45 : timeOfDay === 'sunset' ? 0.78 : 0.92;
  }

  async init(): Promise<void> {
    await this.assets.preloadAll((loaded, total, key) => {
      this.hud.setLoadingProgress(loaded, total, key);
    });

    // Lightweight boot: ONLY load Central Sanctuary zone (320x320m) & its 3 native mobs!
    await this.loadOpenZone('sanctuary', 'tu_la');
    await this.spawnPlayerAvatar('KiemTu');

    const hasSave = loadFromLocalStorage() !== null;
    this.mode = 'title';
    this.cameraRig.setAllowPointerLock(false);
    this.hud.showTitleScreen(hasSave);
    this.assets.prefetchSecondaryHeroes();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (this.mode !== 'playing') return;

      // Allow typing map numbers cleanly inside input fields!
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        if (code === 'Escape') this.hud.closeModal();
        return;
      }

      if (code === 'Escape') {
        if (this.hud.isModalOpen()) this.hud.closeModal();
        else this.cameraRig.exitLock();
        return;
      }

      // Naraka / Genshin cursor release: pressing Alt frees the mouse pointer immediately!
      if (code === 'AltLeft' || code === 'AltRight') {
        e.preventDefault();
        if (this.cameraRig.isLocked()) this.cameraRig.exitLock();
        return;
      }

      if (code === 'KeyB' || code === 'Tab') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.hud.closeModal();
        else this.openElderDialog();
        return;
      }

      if (code === 'KeyN') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.hud.closeModal();
        else this.openMapCompass();
        return;
      }

      if (this.hud.isModalOpen() || this.isZoneLoading) return;

      this.keys.add(code);

      if (code === 'Space') {
        e.preventDefault();
        if (!e.repeat) this.handleJumpOrSoarKey();
      } else if (code === 'KeyG') {
        if (!e.repeat) this.handleToggleSoarKey();
      } else if ((code === 'ShiftLeft' || code === 'ShiftRight') && !e.repeat) {
        if (this.qinggong.mode === 'ground') {
          this.tryDash();
        }
      } else if (code === 'KeyR') {
        this.tryTransformBlade();
      } else if (code === 'Digit1') {
        this.queueOrCastSkill(1);
      } else if (code === 'Digit2') {
        this.queueOrCastSkill(2);
      } else if (code === 'Digit3') {
        this.queueOrCastSkill(3);
      } else if (code === 'Digit4') {
        this.castThunderAncestorUlt();
      } else if (code === 'KeyQ') {
        this.tryUsePill();
      } else if (code === 'KeyE') {
        this.tryInteract();
      } else if (code === 'KeyJ') {
        this.queueOrBasicAttack();
      } else if (code === 'KeyF') {
        this.toggleWeaponMount();
      } else if (code === 'KeyV') {
        this.toggleTargetLock();
      } else if (code === 'KeyC') {
        this.cameraRig.recenterBehind(this.playerYaw);
      } else if (code === 'KeyT') {
        this.cycleTimeOfDay();
      } else if (code === 'KeyM') {
        this.audio.toggleMute();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode !== 'playing' || this.hud.isModalOpen() || this.isZoneLoading) return;
      if (e.button === 1) {
        e.preventDefault();
        this.toggleTargetLock();
        return;
      }
      if (e.button === 2 && this.cameraRig.isLocked()) {
        // Naraka / Genshin right-click instant Dodge-Cancel while Pointer Lock is active!
        e.preventDefault();
        if (this.qinggong.mode === 'ground') this.tryDash();
        return;
      }
      if (e.button === 0) {
        if (!this.cameraRig.isLocked()) {
          // Naraka-style: first click on canvas cleanly locks cursor for 360° free orbit!
          this.cameraRig.requestLock();
          return;
        }
        this.queueOrBasicAttack();
      }
    });
  }

  private handleJumpOrSoarKey(): void {
    if (this.player.hp <= 0 || !this.world) return;
    this.playerAnimator?.cancelOneShot();
    this.dashTimer = 0;

    const res = triggerJumpOrSoar(this.qinggong);
    if (res.action === 'jump1') {
      this.playerAnimator?.playOnce('jump', 0.42, 1.35, 0.06);
      this.audio.playDash();
      this.vfx.spawnAirStepRing(this.playerPos, 0x99f6e4, 1.6);
    } else if (res.action === 'air_step') {
      this.playerAnimator?.playOnce('airFlip', 0.48, 1.55, 0.06);
      this.audio.playDash();
      this.vfx.spawnAirStepRing(this.playerPos, 0x5eead4, 2.5);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0x67e8f9, 8);
    } else if (res.action === 'start_soar') {
      this.audio.playGateOpen();
      this.vfx.spawnAirStepRing(this.playerPos, 0x38bdf8, 3.2);
      this.hud.showToast('☁️ Ngự Phong Khinh Công! Hướng chuột lên/xuống để bay · [Shift] Xung Phong · [LMB] Không Trung Trảm!');
    }
  }

  private handleToggleSoarKey(): void {
    if (this.player.hp <= 0 || !this.world) return;
    this.playerAnimator?.cancelOneShot();
    this.dashTimer = 0;

    const res = toggleQinggongSoar(this.qinggong);
    if (res.started) {
      this.audio.playGateOpen();
      this.vfx.spawnAirStepRing(this.playerPos, 0x38bdf8, 3.4);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0x67e8f9, 14);
      this.hud.showToast('☁️ Đại Khinh Công Ngự Phong! [Space] Bay cao · [Ctrl] Hạ thấp · [Shift] Xung Phong · [G] Hạ cánh');
    } else if (res.stopped) {
      this.audio.playDash();
      this.hud.showToast('Thu Khinh Công — Đang đáp xuống mặt đất');
    } else if (this.qinggong.stamina < 12) {
      this.hud.showToast('Khí Lực Khinh Công chưa đủ! Chạm đất để hồi nhanh.');
    }
  }

  private cycleCameraSensitivity(): CameraSensitivityPreset {
    const preset = this.cameraRig.cycleSensitivity();
    this.hud.setSensitivityLabel(preset);
    try {
      localStorage.setItem('thanh-van-cam-sens-v1', preset);
    } catch {
      // Ignore storage errors
    }
    const vn: Record<CameraSensitivityPreset, string> = { low: 'Thấp', medium: 'Vừa', high: 'Cao' };
    this.hud.showToast(`🎯 Độ nhạy chuột Camera: ${vn[preset]}`);
    return preset;
  }

  private toggleTargetLock(): void {
    if (this.lockedEnemy) {
      this.lockedEnemy = null;
      this.cameraRig.setLockTarget(null);
      this.hud.showToast('🔓 Đã hủy khóa mục tiêu');
      return;
    }

    const camFwd = this.cameraRig.getForwardFlat();
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;

    for (const e of this.enemies.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.position.x - this.playerPos.x;
      const dz = e.position.z - this.playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 26 || dist < 0.2) continue;
      const dot = (dx * camFwd.x + dz * camFwd.z) / dist;
      if (dot < 0.2) continue; // Only lock enemies roughly in front of camera
      const bossBonus = e.archetype.isBoss ? 0.65 : e.archetype.isMiniBoss ? 0.8 : 1.0;
      const score = (dist * (1.35 - dot)) * bossBonus;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }

    if (best) {
      this.lockedEnemy = best;
      this.cameraRig.setLockTarget(best.position);
      this.hud.showToast(`🎯 Đã khóa mục tiêu: ${best.displayName}`);
    } else {
      this.hud.showToast('Không có yêu ma nào phía trước tầm ngắm để khóa!');
    }
  }

  private async loadOpenZone(
    zoneId: OpenWorldRegionId,
    difficulty: DifficultyId,
    arrivalPos?: { x: number; z: number }
  ): Promise<void> {
    this.isZoneLoading = true;
    const zoneInfo = getOpenWorldRegion(zoneId);
    const showOverlay = this.mode === 'playing';
    if (showOverlay) {
      this.cameraRig.exitLock();
      this.hud.showZoneTransition(zoneInfo.name, zoneInfo.subtitle);
    }

    try {
      const blueprint = generateOpenZoneBlueprint(zoneId, difficulty);

      // Lightweight zone streaming: load ONLY this zone's 3–5 monsters, Asian GLB landmarks, PBR terrain & HDRI!
      const neededChars: CharacterModelKey[] = ['VrmChina'];
      for (const sp of blueprint.enemySpawns) {
        neededChars.push(sp.modelKeyOverride ?? ENEMY_ARCHETYPES[sp.kind].modelKey);
      }
      const pbrKey = getZoneTerrainPbrKey(zoneId);
      const sceneryKeys = getZoneSceneryKeys(zoneId);
      await Promise.all([
        this.assets.ensureCharactersLoaded(neededChars),
        this.assets.ensureSceneryLoaded(sceneryKeys),
        this.assets.loadTerrainPbrSet(pbrKey, 28),
        this.assets.loadTerrainPbrSet('cobblestone_pavement', 6),
        this.assets.loadHdriEnvironment(this.timeOfDay, this.renderer),
      ]);

      this.lockedEnemy = null;
      this.activeThunderStorms.length = 0;
      this.cameraRig.setLockTarget(null);
      this.cameraRig.clearOccluders();
      if (this.world) {
        this.world.dispose();
        this.world = null;
      }
      this.vfx.clearTransientForMapChange();

      this.unlockedWaypoints.add(`wp-${zoneId}`);
      this.world = buildOpenZone(this.scene, this.assets, blueprint, this.unlockedWaypoints);
      await this.applyHdriSky(this.timeOfDay);
      this.vfx.setGroundHeightFn(this.world.getGroundHeight);
      this.enemies.setGroundHeightFn(this.world.getGroundHeight);
      this.cameraRig.setGroundHeightFn(this.world.getGroundHeight);
      this.cameraRig.setOccluders(this.world.occluderObjects);
      this.enemies.spawnAll(blueprint.enemySpawns);
      this.world.updateVisuals?.(this.elapsed, new THREE.Vector3(arrivalPos?.x ?? blueprint.playerSpawn.x, 0, arrivalPos?.z ?? blueprint.playerSpawn.z));

      this.currentZoneId = zoneId;
      this.currentRegionName = zoneInfo.name;
      this.player.currentMapId = 0;
      this.player.currentZoneId = zoneId;
      this.player.difficulty = difficulty;
      this.player.hasBossKey = false;
      this.player.bossDefeated = false;
      this.mapBuffAtk = false;
      this.mapBuffCrit = false;
      this.mapBuffSpeed = false;
      this.frostSlowTimer = 0;
      this.quest = createInitialQuestState(blueprint.corridorKillTarget, true);

      const spawnX = arrivalPos ? arrivalPos.x : blueprint.playerSpawn.x;
      const spawnZ = arrivalPos ? arrivalPos.z : blueprint.playerSpawn.z;
      const spawnY = this.world.getGroundHeight(spawnX, spawnZ);

      this.playerPos.set(spawnX, spawnY, spawnZ);
      this.playerVel.set(0, 0, 0);
      this.lungeVel.set(0, 0, 0);
      this.qinggong = createInitialQinggongState();
      // Face cleanly inward toward the center of the new 320m zone!
      const inwardYaw = Math.hypot(spawnX, spawnZ) > 5 ? Math.atan2(-spawnX, -spawnZ) : Math.PI;
      this.playerYaw = inwardYaw;
      this.cameraRig.recenterBehind(inwardYaw);
      this.cameraRig.snapTo(this.playerPos);
    } finally {
      this.isZoneLoading = false;
      if (showOverlay) {
        setTimeout(() => this.hud.hideZoneTransition(), 260);
      }
    }
  }

  private async enterOpenZone(
    zoneId: OpenWorldRegionId,
    difficulty: DifficultyId,
    arrivalPos?: { x: number; z: number }
  ): Promise<void> {
    if (this.isZoneLoading) return;
    this.hud.closeModal();
    await this.loadOpenZone(zoneId, difficulty, arrivalPos);
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.playerAnimator?.revive();
    this.vfx.spawnShockwave(this.playerPos, 4.5, 0x34d399, 0.6);
    this.audio.playGateOpen();
    const zInfo = getOpenWorldRegion(zoneId);
    this.hud.showToast(`🌍 Đã tiến vào ${zInfo.name} (1,600×1,600m · ${DIFFICULTIES[difficulty].label})!`);
    saveToLocalStorage(this.player, this.quest);
  }

  private teleportToLocalWaypoint(wp: WaypointInstance): void {
    if (!this.world) return;
    this.hud.closeModal();
    const tx = wp.position.x;
    const tz = wp.position.z + 3.2;
    const ty = this.world.getGroundHeight(tx, tz);
    this.playerPos.set(tx, ty, tz);
    this.playerVel.set(0, 0, 0);
    this.lungeVel.set(0, 0, 0);
    this.qinggong = createInitialQinggongState();
    this.lockedEnemy = null;
    this.cameraRig.setLockTarget(null);
    this.playerYaw = Math.PI;
    if (this.playerRoot) {
      this.playerRoot.position.copy(this.playerPos);
      this.playerRoot.rotation.y = this.playerYaw;
    }
    this.cameraRig.recenterBehind(this.playerYaw);
    this.cameraRig.snapTo(this.playerPos);
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.playerAnimator?.revive();
    this.vfx.spawnShockwave(this.playerPos, 4.4, 0x22d3ee, 0.6);
    this.audio.playGateOpen();
    this.hud.showToast(`✨ Đã dịch chuyển nhanh tới ${wp.name}!`);
  }

  private async travelThroughZonePortal(portal: ZonePortalInstance): Promise<void> {
    if (this.isZoneLoading) return;
    await this.enterOpenZone(portal.toZone, this.player.difficulty, {
      x: portal.arrivalPos.x,
      z: portal.arrivalPos.z,
    });
  }

  private cycleTimeOfDay(): TimeOfDayMode {
    const order: TimeOfDayMode[] = ['day', 'sunset', 'night'];
    this.timeOfDay = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    const labels: Record<TimeOfDayMode, string> = {
      day: '☀️ Ban Ngày — Bầu Trời HDRI Nắng Sáng',
      sunset: '🌅 Hoàng Hôn — Ráng Chiều HDRI Đỏ Thẫm',
      night: '🌙 Ban Đêm — Bầu Trời Sao & Ánh Trăng',
    };
    this.hud.showToast(labels[this.timeOfDay]);
    void this.applyHdriSky(this.timeOfDay);
    return this.timeOfDay;
  }

  private async loadMapWorld(mapId: number, difficulty: DifficultyId, skipElder: boolean): Promise<void> {
    const safeMap = clampMapId(mapId);
    const blueprint = generateDungeonBlueprint(safeMap, difficulty);

    // Ensure all biome-specific monsters, Boss, Mini-Boss & Fairy NPC models are loaded before building!
    const neededChars: CharacterModelKey[] = ['VrmChina'];
    for (const sp of blueprint.enemySpawns) {
      neededChars.push(sp.modelKeyOverride ?? ENEMY_ARCHETYPES[sp.kind].modelKey);
    }
    await this.assets.ensureCharactersLoaded(neededChars);

    // Cleanly dispose previous map, camera occluders, projectiles, telegraphs, pools, loot & enemies
    this.lockedEnemy = null;
    this.activeThunderStorms.length = 0;
    this.cameraRig.setLockTarget(null);
    this.cameraRig.clearOccluders();
    if (this.world) {
      this.world.dispose();
      this.world = null;
    }
    this.vfx.clearTransientForMapChange();

    this.world = buildDungeonWorld(this.scene, this.assets, blueprint);
    this.scene.environment = this.fallbackEnvMap;
    this.scene.environmentIntensity = 0.65;
    this.scene.backgroundBlurriness = 0;
    this.scene.backgroundIntensity = 1;
    this.vfx.setGroundHeightFn(this.world.getGroundHeight);
    this.enemies.setGroundHeightFn(this.world.getGroundHeight);
    this.cameraRig.setGroundHeightFn(this.world.getGroundHeight);
    this.cameraRig.setOccluders(this.world.occluderObjects);
    this.enemies.spawnAll(blueprint.enemySpawns);

    this.player.currentMapId = safeMap;
    this.player.difficulty = difficulty;
    this.player.hasBossKey = false;
    this.player.bossDefeated = false;
    this.mapBuffAtk = false;
    this.mapBuffCrit = false;
    this.mapBuffSpeed = false;
    this.frostSlowTimer = 0;
    this.quest = createInitialQuestState(blueprint.corridorKillTarget, skipElder);

    this.playerPos.set(blueprint.playerSpawn.x, 0, blueprint.playerSpawn.z);
    this.playerVel.set(0, 0, 0);
    this.lungeVel.set(0, 0, 0);
    this.qinggong = createInitialQinggongState();
    this.playerYaw = Math.PI;
    this.cameraRig.yaw = 0;
    this.cameraRig.snapTo(this.playerPos);
  }

  private async warpToMap(mapId: number, difficulty: DifficultyId): Promise<void> {
    const safeMap = clampMapId(mapId);
    this.hud.closeModal();
    this.hud.showToast(`⏳ Đang mở truyền tống tới Tầng #${safeMap}...`);
    await this.loadMapWorld(safeMap, difficulty, safeMap > 1);
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.playerAnimator?.revive();
    this.vfx.spawnShockwave(this.playerPos, 4.0, 0x38bdf8, 0.55);
    this.audio.playGateOpen();

    const bp = this.world!.blueprint;
    const envTag = bp.biome.environment === 'outdoor' ? '🏔️ Núi Rừng' : '🏛️ Cổ Điện';
    this.hud.showToast(
      `Tầng #${safeMap} · ${envTag} · ${bp.biome.name} [${bp.layoutName}] (${bp.rooms.length} khu, ${bp.enemySpawns.length} yêu ma)!`
    );
    saveToLocalStorage(this.player, this.quest);
  }

  private openMapCompass(): void {
    if (!this.world) return;
    this.cameraRig.exitLock();
    this.hud.openMapCompassModal(
      this.player,
      this.world.blueprint,
      this.unlockedWaypoints,
      this.currentZoneId,
      this.world.waypoints
    );
  }

  private async spawnPlayerAvatar(classId: HeroClassId): Promise<void> {
    const cls = HERO_CLASSES[classId];
    await this.assets.ensureCharactersLoaded([cls.modelKey]);

    if (this.hengdao) {
      this.hengdao.dispose();
      this.hengdao = null;
    }
    if (this.playerRoot) {
      this.scene.remove(this.playerRoot);
    }

    const cloned = this.assets.cloneCharacter(cls.modelKey, 1.74);

    // Wrap character inside a visual tilt group so turning smoothly banks the body without altering world physics
    const outerRoot = new THREE.Group();
    outerRoot.name = 'PlayerRoot';
    const tiltGroup = new THREE.Group();
    tiltGroup.name = 'PlayerVisualTilt';
    tiltGroup.add(cloned.root);
    outerRoot.add(tiltGroup);

    this.playerRoot = outerRoot;
    this.playerVisualTilt = tiltGroup;
    this.playerRoot.position.copy(this.playerPos);
    this.playerRoot.rotation.y = this.playerYaw;
    this.scene.add(this.playerRoot);

    this.playerAnimator = new CharacterAnimator(cloned.model, cloned.animations, 'upright_female');

    this.hengdao = new HengdaoWeapon(this.scene);
    this.hengdao.setForm(this.player.bladeForm);
    tiltGroup.add(this.hengdao.backHalo);

    this.playerRoot.updateMatrixWorld(true);
    this.handGripSocket = null;
    this.backMountSocket = null;

    if (cloned.rightHandBone) {
      const handWorldScale = new THREE.Vector3();
      cloned.rightHandBone.getWorldScale(handWorldScale);
      const invScale = handWorldScale.y > 1e-4 ? 1 / handWorldScale.y : 1;

      const grip = new THREE.Group();
      grip.name = 'HengdaoGripSocket';
      if (cloned.isVrm0) {
        // VRM 0.x J_Bip_R_Hand extends along +X (right in -Z-forward frame); seat hilt in palm pointing forward!
        grip.position.set(0.075 * invScale, -0.018 * invScale, 0);
        grip.rotation.set(-Math.PI * 0.5, 0, -Math.PI * 0.05);
      } else {
        grip.position.set(0.015 * invScale, 0.085 * invScale, 0.025 * invScale);
        grip.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.04);
      }
      grip.scale.setScalar(invScale);
      cloned.rightHandBone.add(grip);
      this.handGripSocket = grip;
    }

    // Diagonal Wuxia/Xianxia back sling socket: hilt & crimson tassel rising above right shoulder, blade down-left!
    if (cloned.backBone) {
      const backWorldScale = new THREE.Vector3();
      cloned.backBone.getWorldScale(backWorldScale);
      const backInvScale = backWorldScale.y > 1e-4 ? 1 / backWorldScale.y : 1;

      const backMount = new THREE.Group();
      backMount.name = 'HengdaoBackSocket';
      if (cloned.isVrm0) {
        // VRM 0.x local space: +Z = behind back, +X = right shoulder, +Y = up; +140° Z puts hilt up-right & blade down-left!
        backMount.position.set(0.08 * backInvScale, 0.08 * backInvScale, 0.18 * backInvScale);
        backMount.rotation.set(0.06, 0.12, Math.PI * 0.78);
      } else {
        backMount.position.set(-0.08 * backInvScale, 0.08 * backInvScale, -0.18 * backInvScale);
        backMount.rotation.set(-0.06, -0.12, -Math.PI * 0.78);
      }
      backMount.scale.setScalar(backInvScale);
      cloned.backBone.add(backMount);
      this.backMountSocket = backMount;
    } else {
      const backFallback = new THREE.Group();
      backFallback.name = 'HengdaoBackSocketFallback';
      backFallback.position.set(-0.08, 1.32, -0.2);
      backFallback.rotation.set(0, 0, -Math.PI * 0.78);
      tiltGroup.add(backFallback);
      this.backMountSocket = backFallback;
    }

    // Default stance: gracefully slung diagonally across her back!
    this.weaponMount = 'back';
    this.weaponDrawTimer = 0;
    this.attachHengdaoTo('back', false);

    const realm = REALMS[this.player.realmIndex];
    this.playerAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.96, 28),
      new THREE.MeshBasicMaterial({
        color: realm.auraColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      })
    );
    this.playerAuraRing.rotation.x = -Math.PI / 2;
    this.playerAuraRing.position.y = 0.06;
    outerRoot.add(this.playerAuraRing);

    this.playerShieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      })
    );
    this.playerShieldMesh.position.y = 1.05;
    this.playerShieldMesh.visible = false;
    outerRoot.add(this.playerShieldMesh);
  }

  private async startNewGame(classId: HeroClassId, difficulty: DifficultyId): Promise<void> {
    this.player = createInitialPlayerState(classId, difficulty);
    this.player.currentMapId = 0;
    this.player.currentZoneId = 'sanctuary';
    await this.loadOpenZone('sanctuary', difficulty);
    await this.spawnPlayerAvatar(classId);

    this.mode = 'playing';
    this.cameraRig.setAllowPointerLock(true);
    this.hud.showInGameHud(classId);
    this.hud.showToast(
      `🌍 Thanh Vân Sơn Môn (320×320m) · Nhấp màn hình xoay Camera kiểu Naraka · [MMB]/[V] Khóa mục tiêu · 4 Cổng Đông/Tây/Nam/Bắc!`
    );
    saveToLocalStorage(this.player, this.quest);
  }

  private async continueSavedGame(): Promise<void> {
    const saved = loadFromLocalStorage();
    if (!saved) {
      await this.startNewGame('KiemTu', 'tu_la');
      return;
    }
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

    this.player = {
      ...createInitialPlayerState(saved.player.classId, diff),
      ...saved.player,
      difficulty: diff,
      currentMapId: mapId,
      currentZoneId: savedZone,
      highestMapCleared: saved.player.highestMapCleared ?? 0,
      bladeSpirit: typeof saved.player.bladeSpirit === 'number' ? saved.player.bladeSpirit : 40,
      bladeForm: saved.player.bladeForm === 1 || saved.player.bladeForm === 2 ? saved.player.bladeForm : 0,
    };

    if (isSavedOpenWorld) {
      await this.loadOpenZone(savedZone, diff);
    } else {
      await this.loadMapWorld(mapId, diff, mapId > 1);
    }
    await this.spawnPlayerAvatar(this.player.classId);

    this.mode = 'playing';
    this.cameraRig.setAllowPointerLock(true);
    this.hud.showInGameHud(this.player.classId);
    this.hud.showToast(
      isSavedOpenWorld
        ? `🌍 Tiếp tục du ngoạn ${getOpenWorldRegion(savedZone).name} · ${HERO_CLASSES[this.player.classId].heroName}!`
        : `Tiếp tục Tầng #${mapId} · ${HERO_CLASSES[this.player.classId].heroName} (${REALMS[this.player.realmIndex].name})!`
    );
  }

  private async returnToTitle(): Promise<void> {
    saveToLocalStorage(this.player, this.quest);
    this.cameraRig.setAllowPointerLock(false);
    this.hud.closeModal();
    this.mode = 'title';
    const y = this.world ? this.world.getGroundHeight(0, 5.0) : 0;
    this.playerPos.set(0, y, 5.0);
    await this.spawnPlayerAvatar(this.player.classId);
    this.hud.showTitleScreen(true);
  }

  private async respawnAtHub(): Promise<void> {
    if (!this.world || this.isZoneLoading) return;
    if (this.deathModalTimer !== null) {
      window.clearTimeout(this.deathModalTimer);
      this.deathModalTimer = null;
    }

    this.hud.closeModal();
    this.keys.clear();
    this.bufferedAction = null;
    this.dashTimer = 0;
    this.dashCd = 0;
    this.invulnTimer = 2.2;
    this.lockedEnemy = null;
    this.activeThunderStorms.length = 0;
    this.cameraRig.setLockTarget(null);
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.player.bladeForm = 0;
    this.hengdao?.setForm(0);
    this.qinggong = createInitialQinggongState();

    // If defeated in any outer Open Zone, cleanly return to Thanh Vân Sơn Môn ('sanctuary')!
    if (this.world.isOpenWorld && this.currentZoneId !== 'sanctuary') {
      await this.loadOpenZone('sanctuary', this.player.difficulty);
    } else {
      // Clear lingering enemy projectiles / poison pools & reset aggro so spawn is 100% safe
      this.vfx.clearTransientForMapChange();
      for (const e of this.enemies.enemies) {
        if (e.state !== 'dead') {
          e.state = 'patrol';
          e.position.copy(e.homePos);
          e.root.position.copy(e.homePos);
          e.hp = e.maxHp;
        }
      }
      const sx = this.world.blueprint.playerSpawn.x;
      const sz = this.world.blueprint.playerSpawn.z;
      const sy = this.world.getGroundHeight(sx, sz);
      this.playerPos.set(sx, sy, sz);
      this.playerVel.set(0, 0, 0);
      this.lungeVel.set(0, 0, 0);
      this.playerYaw = Math.PI;
      if (this.playerRoot) {
        this.playerRoot.position.copy(this.playerPos);
        this.playerRoot.rotation.y = this.playerYaw;
      }
      this.cameraRig.recenterBehind(this.playerYaw);
      this.cameraRig.snapTo(this.playerPos);
    }

    this.playerAnimator?.revive();
    this.vfx.spawnShockwave(this.playerPos, 3.8, 0x34d399, 0.6);
    this.audio.playHeal();
    this.hud.showToast(
      this.world.isOpenWorld
        ? '✨ Đã hồi sinh tại Quảng Trường Thanh Vân Sơn Môn với đầy Sinh Lực & Linh Lực!'
        : `✨ Đã hồi sinh tại đầu Tầng #${this.player.currentMapId} với đầy Sinh Lực & Linh Lực!`
    );
    saveToLocalStorage(this.player, this.quest);
  }

  private attachHengdaoTo(mount: 'back' | 'hand', withBurst: boolean): void {
    if (!this.hengdao) return;
    const targetSocket =
      mount === 'hand' ? (this.handGripSocket ?? this.backMountSocket) : (this.backMountSocket ?? this.handGripSocket);
    if (!targetSocket) return;

    this.hengdao.root.removeFromParent();
    targetSocket.add(this.hengdao.root);
    this.hengdao.setSheathed(mount === 'back');
    this.weaponMount = mount;

    if (withBurst) {
      const col = BLADE_FORMS[this.player.bladeForm].colorHex;
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.32, 0)), col, 6);
    }
  }

  private drawWeaponToHand(keepDrawnSec = 2.6): void {
    this.weaponDrawTimer = Math.max(this.weaponDrawTimer, keepDrawnSec);
    if (this.weaponMount !== 'hand') {
      this.attachHengdaoTo('hand', true);
    }
  }

  private toggleWeaponMount(): void {
    if (this.player.hp <= 0) return;
    if (this.weaponMount === 'back') {
      this.weaponDrawTimer = 999; // Keep drawn until player presses F again or attacks reset timer
      this.attachHengdaoTo('hand', true);
      this.audio.playSlash();
      this.hud.showToast('⚔️ Đã rút Trảm Yêu Hoành Đao ra tay!');
    } else {
      this.weaponDrawTimer = 0;
      this.attachHengdaoTo('back', true);
      this.audio.playDash();
      this.hud.showToast('✨ Đã vắt Trảm Yêu Hoành Đao sau lưng!');
    }
  }

  private tryTransformBlade(): void {
    if (this.player.hp <= 0) return;
    const outcome = cycleBladeForm(this.player);
    this.hud.showToast(outcome.message);
    if (!outcome.changed) return;

    if (outcome.newForm > 0) {
      this.drawWeaponToHand(3.2);
    }
    this.hengdao?.setForm(outcome.newForm);
    this.hengdao?.triggerSlashTrail(0.95);
    const cfg = BLADE_FORMS[outcome.newForm];

    if (outcome.newForm > 0) {
      this.playerAnimator?.playOnce('castRaise', 0.45, 1.45);
      this.audio.playBreakthrough();
      this.audio.playLightning(outcome.newForm === 2);
      this.vfx.spawnLightningBolt(
        this.playerPos,
        outcome.newForm === 2 ? 0xa855f7 : 0x38bdf8,
        outcome.newForm === 2 ? 1.35 : 1.0,
        true
      );
      this.vfx.spawnThunderAuraBurst(this.playerPos, cfg.colorHex);
      this.vfx.spawnShockwave(this.playerPos, outcome.newForm === 2 ? 6.2 : 4.2, cfg.colorHex, 0.65);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), cfg.colorHex, outcome.newForm === 2 ? 28 : 16);
      this.cameraRig.addShake(outcome.newForm === 2 ? 0.34 : 0.2);
      this.hud.spawnFloatingNumber(
        this.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
        outcome.newForm === 2 ? 'CHUNG GIẢI · CỰ ĐAO!' : 'NHỊ GIẢI · TRẢM YÊU!',
        cfg.colorCss,
        20
      );
      this.applyRadiusDamage(this.playerPos, outcome.newForm === 2 ? 5.2 : 3.8, 0.9, 'Hoa');
    } else {
      this.audio.playDash();
    }
  }

  private openElderDialog(): void {
    this.cameraRig.exitLock();
    const res = onTalkToElder(this.quest);
    if (res.toast) {
      this.hud.showToast(res.toast);
      this.world?.elder.animator.playOnce('cheer', 0.8, 1.15);
      saveToLocalStorage(this.player, this.quest);
    }
    this.hud.openElderModal(this.player, this.quest);
  }

  private handleBreakthrough(): void {
    const outcome = performBreakthrough(this.player);
    this.hud.showToast(outcome.message);
    if (outcome.success) {
      this.audio.playBreakthrough();
      const realm = REALMS[this.player.realmIndex];
      if (this.playerAuraRing) {
        (this.playerAuraRing.material as THREE.MeshBasicMaterial).color.setHex(realm.auraColor);
      }
      this.vfx.spawnShockwave(this.playerPos, 5.5, realm.auraColor, 0.75);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), realm.auraColor, 24);
      this.playerAnimator?.playOnce('cheer', 0.75, 1.2);
      this.cameraRig.addShake(0.28);
      saveToLocalStorage(this.player, this.quest);
    }
    this.hud.openElderModal(this.player, this.quest);
  }

  private handleBuyPill(): void {
    if (buyPillFromElder(this.player, 25)) {
      this.audio.playChestOpen();
      this.hud.showToast('Đã mua 1 Trúc Cơ Đan (-25 Linh Thạch). Nhấn Q trong trận để hồi phục!');
      saveToLocalStorage(this.player, this.quest);
    } else {
      this.hud.showToast('Không đủ 25 Linh Thạch để mua Đan Dược!');
    }
    this.hud.openElderModal(this.player, this.quest);
  }

  private async handleSwitchClass(next: HeroClassId): Promise<void> {
    if (this.player.classId === next) return;
    switchHeroClass(this.player, next);
    await this.spawnPlayerAvatar(next);
    this.hud.rebuildHotbar(next);
    this.vfx.spawnShockwave(this.playerPos, 3.0, 0x38bdf8, 0.45);
    this.audio.playCast();
    this.hud.showToast(`Đã chuyển tu luyện sang ${HERO_CLASSES[next].heroName} — ${HERO_CLASSES[next].title}!`);
    saveToLocalStorage(this.player, this.quest);
    this.hud.openElderModal(this.player, this.quest);
  }

  private tryUsePill(): void {
    if (this.player.hp <= 0) return;
    const res = useHealingPill(this.player);
    if (!res.used) {
      this.hud.showToast(this.player.pills <= 0 ? 'Hết Đan Dược! Hãy mua thêm từ Trưởng Lão (B).' : 'Sinh lực & Linh lực đã đầy!');
      return;
    }
    this.audio.playHeal();
    this.vfx.spawnShockwave(this.playerPos, 2.8, 0x34d399, 0.5);
    this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x34d399, 12);
    this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.2, 0)), `+${res.hpHealed} HP`, '#34d399', 18);
  }

  private tryDash(): void {
    if (this.dashCd > 0 || this.player.hp <= 0) return;
    // Instant Dodge-Cancel: breaks out of ANY attack/recovery animation cleanly!
    this.playerAnimator?.cancelOneShot();
    this.bufferedAction = null;
    this.lungeVel.set(0, 0, 0);

    this.dashCd = 1.15;
    this.dashTimer = 0.28;
    this.invulnTimer = 0.46;

    const move = this.getInputDirection();
    if (move.lengthSq() > 0.01) {
      this.dashDir.copy(move);
      this.playerYaw = Math.atan2(move.x, move.z);
    } else {
      this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    }

    this.playerAnimator?.playOnce('dodge', 0.34, 1.55, 0.05);
    this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0x38bdf8, 8);
    this.audio.playDash();
  }

  private queueOrBasicAttack(): void {
    // Aerial Plunge Slam (Không Trung Trảm) when clicking Attack high in the sky!
    if (this.world && this.qinggong.mode !== 'ground') {
      const groundY = this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);
      if (triggerAerialPlunge(this.qinggong, this.playerPos.y, groundY)) {
        this.drawWeaponToHand(3.0);
        this.hengdao?.triggerSlashTrail(0.9);
        this.playerAnimator?.cancelOneShot();
        this.audio.playSlash();
        this.vfx.spawnAirStepRing(this.playerPos, 0xfbbf24, 2.4);
        this.hud.spawnFloatingNumber(
          this.playerPos.clone().add(new THREE.Vector3(0, 2.1, 0)),
          '⚔️ KHÔNG TRUNG TRẢM!',
          '#fbbf24',
          18
        );
        return;
      }
    }
    if (this.basicCd > 0 || this.dashTimer > 0) {
      this.bufferedAction = { kind: 'basic', ttl: 0.22 };
      return;
    }
    this.tryBasicAttack();
  }

  private queueOrCastSkill(slot: 1 | 2 | 3): void {
    if (this.dashTimer > 0) {
      this.bufferedAction = { kind: `s${slot}` as 's1' | 's2' | 's3', ttl: 0.22 };
      return;
    }
    this.castSkill(slot);
  }

  private tryBasicAttack(): void {
    if (this.basicCd > 0 || this.player.hp <= 0) return;
    const cls = HERO_CLASSES[this.player.classId];
    const bladeCfg = BLADE_FORMS[this.player.bladeForm];
    const hasteMult = this.player.hasteTimer > 0 ? 0.72 : 1.0;
    this.basicCd = cls.basicAttackCooldown * hasteMult;

    this.comboStep = (this.comboStep + 1) % 3;
    this.comboResetTimer = 1.25;

    const effectiveRange = cls.basicAttackRange + bladeCfg.rangeBonus;
    const nearest = this.findCombatTarget(effectiveRange + 3.8);
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    } else {
      const fwd = this.cameraRig.getForwardFlat();
      this.playerYaw = Math.atan2(fwd.x, fwd.z);
    }

    const attackDir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    // Smooth forward combat lunge step so swings feel kinetic and responsive!
    this.lungeVel.copy(attackDir).multiplyScalar(this.comboStep === 2 ? 7.2 : 4.8);

    const comboMult = this.comboStep === 2 ? 1.42 : 1.0;
    const anim = this.comboStep === 0 ? 'attack1' : this.comboStep === 1 ? 'attack2' : 'attack3';
    this.drawWeaponToHand(2.6);
    this.playerAnimator?.playOnce(anim, 0.34, 1.65, 0.06);
    this.hengdao?.triggerSlashTrail(0.48);
    this.audio.playSlash();

    const slashColor = this.player.bladeForm > 0 ? bladeCfg.colorHex : parseInt(cls.accentColor.slice(1), 16);
    this.vfx.spawnSlashArc(this.playerPos, this.playerYaw, slashColor, effectiveRange);
    if (this.comboStep === 2) {
      this.vfx.spawnThunderAuraBurst(this.playerPos, this.player.bladeForm === 2 ? 0xa855f7 : 0x38bdf8);
      this.audio.playElectricCrack();
    }
    this.applyConeMeleeDamage(effectiveRange, Math.PI * 0.84, comboMult, cls.element);

    const fireWave = bladeCfg.waveEveryHit || (bladeCfg.waveOnFinisher && this.comboStep === 2);
    if (fireWave) {
      this.vfx.spawnBladeWave({
        origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(attackDir, 0.9),
        direction: attackDir,
        speed: this.player.bladeForm === 2 ? 18.0 : 15.5,
        damage: Math.round(computePlayerAttack(this.player) * (this.player.bladeForm === 2 ? 1.15 : 0.95)),
        element: this.player.bladeForm === 2 ? 'Hoa' : cls.element,
        color: bladeCfg.colorHex,
        scale: this.player.bladeForm === 2 ? 1.45 : 1.0,
      });
    }
  }

  private castSkill(slot: 1 | 2 | 3): void {
    if (this.player.hp <= 0 || !this.world) return;
    const idx = slot - 1;
    const cls = HERO_CLASSES[this.player.classId];
    const skill = cls.skills[idx];

    if (this.skillCds[idx] > 0) return;
    if (this.player.mp < skill.mpCost) {
      this.hud.showToast(`Không đủ Linh Lực cho ${skill.name} (cần ${skill.mpCost} MP)!`);
      return;
    }

    this.player.mp -= skill.mpCost;
    this.skillCds[idx] = skill.cooldown;
    this.drawWeaponToHand(3.0);
    this.hengdao?.triggerSlashTrail(0.78);

    const nearest = this.findCombatTarget(Math.max(skill.range, 8));
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    } else {
      const fwd = this.cameraRig.getForwardFlat();
      this.playerYaw = Math.atan2(fwd.x, fwd.z);
    }
    const dir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const atk = computePlayerAttack(this.player);

    switch (skill.kind) {
      case 'aoe_self': {
        this.playerAnimator?.playOnce('spin', 0.56, 1.6);
        this.audio.playSlash();
        this.audio.playElectricCrack();
        this.vfx.spawnShockwave(this.playerPos, skill.radius, skill.colorHex, 0.55);
        this.vfx.spawnThunderDomain(this.playerPos, skill.radius * 0.95, 0.95, skill.colorHex);
        this.vfx.spawnThunderAuraBurst(this.playerPos, skill.colorHex);
        this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), skill.colorHex, 18);
        const hitPts: THREE.Vector3[] = [this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0))];
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(this.playerPos) <= skill.radius + 1.2 && hitPts.length < 5) {
            hitPts.push(e.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
          }
        }
        if (hitPts.length >= 2) this.vfx.spawnChainLightning(hitPts, skill.colorHex);
        this.cameraRig.addShake(0.24);
        gainBladeSpirit(this.player, 22);
        this.applyRadiusDamage(this.playerPos, skill.radius, skill.damageMultiplier, skill.element);
        break;
      }
      case 'shield_buff': {
        this.player.shieldTimer = 6.0;
        const healAmt = Math.round(this.player.maxHp * 0.18);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        gainBladeSpirit(this.player, 18);
        this.playerAnimator?.playOnce('castRaise', 0.4, 1.4);
        this.audio.playHeal();
        this.audio.playElectricCrack(0.06);
        this.vfx.spawnShockwave(this.playerPos, 3.0, skill.colorHex, 0.55);
        this.vfx.spawnThunderAuraBurst(this.playerPos, 0xfbbf24);
        this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `KIM CHUNG LÔI HỘ +${healAmt}`, '#fbbf24', 17);
        break;
      }
      case 'sword_rain': {
        const targetPos = nearest ? nearest.position.clone() : this.playerPos.clone().addScaledVector(dir, 5.5);
        this.playerAnimator?.playOnce('cast', 0.5, 1.5);
        this.audio.playLightning(true);
        this.vfx.spawnSwordRain(targetPos, skill.radius, skill.colorHex);
        this.cameraRig.addShake(0.32);
        gainBladeSpirit(this.player, 20);
        this.applyRadiusDamage(targetPos, skill.radius, skill.damageMultiplier, skill.element);
        break;
      }
      case 'projectile_aoe': {
        this.playerAnimator?.playOnce('attack3', 0.4, 1.55);
        this.lungeVel.copy(dir).multiplyScalar(5.0);
        this.audio.playCast();
        this.audio.playElectricCrack();
        this.vfx.spawnThunderAuraBurst(this.playerPos, skill.colorHex);
        gainBladeSpirit(this.player, 16);
        this.vfx.spawnBladeWave({
          origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(dir, 0.8),
          direction: dir,
          speed: 15.5,
          damage: Math.round(atk * skill.damageMultiplier),
          element: skill.element,
          color: skill.colorHex,
          scale: 1.55,
        });
        break;
      }
      case 'lightning_strike': {
        this.playerAnimator?.playOnce('cast', 0.46, 1.45);
        this.audio.playLightning(true);
        this.cameraRig.addShake(0.32);
        gainBladeSpirit(this.player, 22);
        const targets = this.enemies.enemies
          .filter((e) => e.state !== 'dead' && e.position.distanceTo(this.playerPos) <= skill.range)
          .sort((a, b) => a.position.distanceTo(this.playerPos) - b.position.distanceTo(this.playerPos))
          .slice(0, 4);
        if (targets.length === 0) {
          const strikePos = this.playerPos.clone().addScaledVector(dir, 5.5);
          this.vfx.spawnLightningBolt(strikePos, skill.colorHex, 1.25, true);
          this.vfx.spawnThunderDomain(strikePos, 4.2, 1.1, skill.colorHex);
        } else {
          const chainPts: THREE.Vector3[] = [this.playerPos.clone().add(new THREE.Vector3(0, 1.35, 0))];
          targets.forEach((t, ti) => {
            this.vfx.spawnLightningBolt(t.position, ti % 2 === 0 ? skill.colorHex : 0x38bdf8, 1.18, ti === 0);
            chainPts.push(t.position.clone().add(new THREE.Vector3(0, 1.25, 0)));
            this.dealDamageToEnemy(t, skill.damageMultiplier, skill.element);
          });
          this.vfx.spawnChainLightning(chainPts, 0x38bdf8);
          this.vfx.spawnThunderDomain(targets[0].position, 4.8, 1.2, skill.colorHex);
        }
        break;
      }
      case 'dash_slash': {
        this.playerAnimator?.playOnce('dodge', 0.38, 1.6);
        this.audio.playDash();
        this.audio.playElectricCrack();
        this.invulnTimer = 0.48;
        gainBladeSpirit(this.player, 18);
        const start = this.playerPos.clone();
        const steps = 6;
        const hitSet = new Set<string>();
        const hitChain: THREE.Vector3[] = [start.clone().add(new THREE.Vector3(0, 1.1, 0))];
        for (let s = 1; s <= steps; s++) {
          const nextX = this.playerPos.x + dir.x * (skill.range / steps);
          const nextZ = this.playerPos.z + dir.z * (skill.range / steps);
          const resolved = resolveCircleCollisions(nextX, nextZ, 0.55, this.world.colliders);
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;
          this.playerPos.y = this.world.getGroundHeight(resolved.x, resolved.z);
          for (const e of this.enemies.enemies) {
            if (e.state === 'dead' || hitSet.has(e.id)) continue;
            if (e.position.distanceTo(this.playerPos) <= skill.radius) {
              hitSet.add(e.id);
              hitChain.push(e.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
              this.dealDamageToEnemy(e, skill.damageMultiplier, skill.element, 0.35);
            }
          }
        }
        this.vfx.spawnLightningTrail(start, this.playerPos, 0x38bdf8);
        if (hitChain.length >= 2) this.vfx.spawnChainLightning(hitChain, 0xa855f7);
        this.vfx.spawnBurst(start.add(new THREE.Vector3(0, 1, 0)), skill.colorHex, 10);
        this.vfx.spawnSlashArc(this.playerPos, this.playerYaw, skill.colorHex, 3.4);
        break;
      }
      case 'heal_buff': {
        const healAmt = Math.round(this.player.maxHp * 0.38);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + healAmt);
        this.player.hasteTimer = 6.0;
        gainBladeSpirit(this.player, 20);
        this.playerAnimator?.playOnce('castRaise', 0.42, 1.35);
        this.audio.playHeal();
        this.audio.playElectricCrack(0.05);
        this.vfx.spawnShockwave(this.playerPos, 3.2, skill.colorHex, 0.55);
        this.vfx.spawnThunderAuraBurst(this.playerPos, 0x34d399);
        this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${healAmt} HP · LÔI TỐC`, '#34d399', 17);
        break;
      }
      case 'fan_projectiles': {
        this.playerAnimator?.playOnce('attack2', 0.36, 1.6);
        this.audio.playSlash();
        this.audio.playElectricCrack();
        this.vfx.spawnThunderAuraBurst(this.playerPos, 0x38bdf8);
        gainBladeSpirit(this.player, 15);
        const spread = [-0.36, -0.18, 0, 0.18, 0.36];
        for (const offsetAngle of spread) {
          const a = this.playerYaw + offsetAngle;
          this.vfx.spawnBladeWave({
            origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 17.5,
            damage: Math.round(atk * skill.damageMultiplier),
            element: skill.element,
            color: skill.colorHex,
            scale: 0.72,
          });
        }
        break;
      }
    }
  }

  /**
   * [4] ⚡ LÔI TỔ GIÁNG LÂM — Thunder Ancestor Ultimate Storm (available to all 3 heroines!):
   * Opens a colossal 9m Bagua Thunder Domain and rains 7 waves of multi-branching sky lightning
   * + Chain Lightning over 2.4s with rolling thunderclap audio & dynamic PointLight sky flashes!
   */
  private castThunderAncestorUlt(): void {
    if (this.player.hp <= 0 || !this.world) return;
    if (this.ultCd > 0) return;
    const mpCost = 40;
    if (this.player.mp < mpCost) {
      this.hud.showToast(`Không đủ Linh Lực cho ⚡ Lôi Tổ Giáng Lâm (cần ${mpCost} MP)!`);
      return;
    }

    this.player.mp -= mpCost;
    this.ultCd = 14.0;
    this.drawWeaponToHand(3.4);
    this.hengdao?.triggerSlashTrail(1.0);
    this.playerAnimator?.playOnce('castRaise', 0.55, 1.35);
    gainBladeSpirit(this.player, 30);

    const nearest = this.findCombatTarget(14);
    const fwd = this.cameraRig.getForwardFlat();
    const stormCenter = nearest
      ? nearest.position.clone()
      : this.playerPos.clone().addScaledVector(fwd, 5.0);
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    }

    this.audio.playThunderAncestorUlt();
    this.cameraRig.addShake(0.45);
    this.vfx.spawnThunderDomain(stormCenter, 9.2, 2.75, 0xa855f7);
    this.vfx.spawnThunderAuraBurst(this.playerPos, 0xa855f7);
    this.hud.spawnFloatingNumber(
      this.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
      '⚡ LÔI TỔ GIÁNG LÂM!',
      '#e879f9',
      22
    );

    this.activeThunderStorms.push({
      center: stormCenter,
      radius: 9.2,
      strikesLeft: 7,
      timer: 0,
    });
  }

  private updateThunderStorms(dt: number): void {
    for (let i = this.activeThunderStorms.length - 1; i >= 0; i--) {
      const storm = this.activeThunderStorms[i];
      storm.timer -= dt;
      if (storm.timer > 0) continue;

      storm.strikesLeft -= 1;
      storm.timer = 0.32;

      const aliveInZone = this.enemies.enemies
        .filter((e) => e.state !== 'dead' && Math.hypot(e.position.x - storm.center.x, e.position.z - storm.center.z) <= storm.radius + 1.5)
        .sort((a, b) => a.position.distanceTo(storm.center) - b.position.distanceTo(storm.center));

      const strikePos =
        aliveInZone.length > 0 && storm.strikesLeft % 2 === 0
          ? aliveInZone[storm.strikesLeft % aliveInZone.length].position.clone()
          : new THREE.Vector3(
              storm.center.x + (Math.random() - 0.5) * storm.radius * 1.45,
              storm.center.y,
              storm.center.z + (Math.random() - 0.5) * storm.radius * 1.45
            );

      const isFinal = storm.strikesLeft === 0;
      const col = storm.strikesLeft % 2 === 0 ? 0xa855f7 : 0x38bdf8;
      this.vfx.spawnLightningBolt(strikePos, col, isFinal ? 1.55 : 1.15, true);
      if (isFinal) {
        this.audio.playLightning(true);
        this.cameraRig.addShake(0.38);
      } else {
        this.audio.playElectricCrack();
        this.cameraRig.addShake(0.16);
      }

      if (aliveInZone.length >= 2) {
        const pts = aliveInZone.slice(0, 4).map((e) => e.position.clone().add(new THREE.Vector3(0, 1.25, 0)));
        this.vfx.spawnChainLightning(pts, 0x38bdf8);
      }

      this.applyRadiusDamage(strikePos, isFinal ? 5.8 : 4.2, isFinal ? 1.55 : 0.85, 'Loi');

      if (storm.strikesLeft <= 0) {
        this.activeThunderStorms.splice(i, 1);
      }
    }
  }

  private applyConeMeleeDamage(range: number, coneAngle: number, mult: number, element: ElementType): void {
    const forward = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    for (const enemy of this.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const toEnemy = new THREE.Vector3().subVectors(enemy.position, this.playerPos);
      toEnemy.y = 0;
      const dist = toEnemy.length();
      const pad = enemy.archetype.isBoss ? 1.15 : 0.72;
      if (dist > range + pad) continue;
      const angle = Math.acos(THREE.MathUtils.clamp(forward.dot(toEnemy.normalize()), -1, 1));
      if (angle <= coneAngle * 0.5 || dist < 1.45) {
        this.dealDamageToEnemy(enemy, mult, element);
      }
    }
    this.smashDestructiblesNear(this.playerPos, range + 0.8);
  }

  private applyRadiusDamage(center: THREE.Vector3, radius: number, mult: number, element: ElementType): void {
    for (const enemy of this.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const pad = enemy.archetype.isBoss ? 1.05 : 0.65;
      if (enemy.position.distanceTo(center) <= radius + pad) {
        this.dealDamageToEnemy(enemy, mult, element);
      }
    }
    this.smashDestructiblesNear(center, radius + 0.6);
  }

  private smashDestructiblesNear(center: THREE.Vector3, radius: number): void {
    if (!this.world) return;
    for (const ds of this.world.destructibles) {
      if (ds.broken) continue;
      if (ds.position.distanceTo(center) <= radius) {
        ds.broken = true;
        ds.root.visible = false;
        this.audio.playHit(false);
        this.vfx.spawnBurst(ds.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xd97706, 12);
        gainBladeSpirit(this.player, 10);
        this.vfx.spawnLootDrop('stone', ds.stoneReward, ds.position.clone());
        if (Math.random() < 0.25) {
          this.vfx.spawnLootDrop('pill', 1, ds.position.clone().add(new THREE.Vector3(0.4, 0, 0.3)));
        }
      }
    }
  }

  private dealDamageToEnemy(enemy: EnemyEntity, skillMult: number, element: ElementType, bonusCrit = 0): void {
    const cls = HERO_CLASSES[this.player.classId];
    const bladeCfg = BLADE_FORMS[this.player.bladeForm];
    const atkBuff = this.mapBuffAtk ? 1.25 : 1.0;
    const critBuff = this.mapBuffCrit ? 0.25 : 0;
    const res = calculateDamage({
      rawAttack: Math.round(computePlayerAttack(this.player) * atkBuff),
      skillMultiplier: skillMult,
      targetDefense: enemy.defense,
      attackerElement: element,
      defenderElement: enemy.archetype.element,
      critChance: Math.min(0.95, cls.critChance + bonusCrit + critBuff),
    });

    const knock = new THREE.Vector3().subVectors(enemy.position, this.playerPos).setY(0).normalize();
    const { killed } = this.enemies.damageEnemy(enemy, res.amount, knock);
    this.audio.playHit(res.isCrit);
    this.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 1.25, 0)), res.isCrit ? 0xfbbf24 : bladeCfg.colorHex, res.isCrit ? 12 : 6);

    if (this.player.bladeForm === 0) {
      gainBladeSpirit(this.player, 12);
    } else if (bladeCfg.lifeStealRatio > 0) {
      const steal = Math.max(1, Math.round(res.amount * bladeCfg.lifeStealRatio));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + steal);
    }

    const dmgText = res.isCrit ? `CRIT ${res.amount}!` : `${res.amount}`;
    const yTop = enemy.archetype.targetHeight + 0.3;
    this.hud.spawnFloatingNumber(
      enemy.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, yTop, 0)),
      dmgText,
      res.isCrit ? '#fbbf24' : '#f8fafc',
      res.isCrit ? 22 : 17
    );
    if (res.elementLabel) {
      this.hud.spawnFloatingNumber(
        enemy.position.clone().add(new THREE.Vector3(0, yTop + 0.45, 0)),
        res.elementLabel,
        '#c084fc',
        13
      );
    }

    if (killed) {
      this.onEnemyKilled(enemy);
    }
  }

  private onEnemyKilled(enemy: EnemyEntity): void {
    this.player.defeatedEnemies += 1;
    gainBladeSpirit(this.player, enemy.eliteAffix ? 28 : 18);

    // Venom Parasite (Cổ Độc Ma Nhân) triggers a telegraphed toxic death explosion!
    if (enemy.archetype.kind === 'parasite') {
      const boomPos = enemy.position.clone();
      this.hud.spawnFloatingNumber(boomPos.clone().add(new THREE.Vector3(0, 2.3, 0)), '☠️ TỰ BẠO ĐỘC VỰC!', '#4ade80', 16);
      this.vfx.spawnTelegraph(
        boomPos,
        3.2,
        0.85,
        Math.round(enemy.attack * 1.45),
        (pos, rad, dmg) => {
          this.vfx.spawnHazardPool(pos, rad, 4.0, Math.round(enemy.attack * 0.35), 0x22c55e, 'Moc');
          if (Math.hypot(this.playerPos.x - pos.x, this.playerPos.z - pos.z) <= rad + 0.3) {
            this.damagePlayer(dmg, 'Moc');
          }
        },
        0x22c55e
      );
    }

    const xp = grantXp(this.player, enemy.xpReward);
    if (xp.leveledUp) {
      this.audio.playBreakthrough();
      this.vfx.spawnShockwave(this.playerPos, 4.2, 0xfbbf24, 0.65);
      this.hud.showToast(`THĂNG CẤP! Đạt Cấp ${this.player.level} — Toàn bộ Sinh Lực & Linh Lực đã hồi đầy!`);
    }

    this.vfx.spawnLootDrop('stone', enemy.stoneReward, enemy.position.clone().add(new THREE.Vector3(0.4, 0, 0.3)));
    if (Math.random() < 0.42 || enemy.archetype.isBoss || enemy.eliteAffix) {
      this.vfx.spawnLootDrop('pill', 1, enemy.position.clone().add(new THREE.Vector3(-0.5, 0, -0.3)));
    }

    const qRes = onEnemyDefeated(this.quest, Boolean(enemy.archetype.isBoss));
    if (qRes.toast) {
      this.hud.showToast(qRes.toast);
    }

    if (enemy.archetype.isBoss && this.world) {
      if (this.world.isOpenWorld) {
        this.vfx.spawnShockwave(enemy.position, 6.2, 0xfbbf24, 0.85);
        this.audio.playBreakthrough();
        this.cameraRig.addShake(0.45);
        this.hud.showToast(
          `🏆 ĐẠI THẮNG WORLD BOSS · ${enemy.displayName}! (+${enemy.xpReward} XP · +${enemy.stoneReward} Linh Thạch — Tái sinh sau 45 giây!)`
        );
      } else {
        this.player.bossDefeated = true;
        this.player.highestMapCleared = Math.max(this.player.highestMapCleared, this.player.currentMapId);
        this.world.nextMapPortal.active = true;
        this.world.nextMapPortal.group.visible = true;
        this.vfx.spawnShockwave(this.world.nextMapPortal.position, 5.5, 0x22d3ee, 0.8);
        this.audio.playBreakthrough();
        this.cameraRig.addShake(0.45);
        setTimeout(() => {
          this.cameraRig.exitLock();
          this.hud.openEndModal(true, this.player);
        }, 1100);
      }
    }

    saveToLocalStorage(this.player, this.quest);
  }

  private damagePlayer(rawDamage: number, attackerElement: ElementType): void {
    if (this.invulnTimer > 0 || this.player.hp <= 0) return;
    const cls = HERO_CLASSES[this.player.classId];
    const res = calculateDamage({
      rawAttack: rawDamage,
      targetDefense: computePlayerDefense(this.player),
      attackerElement,
      defenderElement: cls.element,
      critChance: 0.1,
      shieldActive: this.player.shieldTimer > 0,
    });

    this.player.hp = Math.max(0, this.player.hp - res.amount);
    this.invulnTimer = 0.35;
    this.cameraRig.addShake(0.24);
    this.audio.playHit(false);
    this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `-${res.amount}`, '#f43f5e', 19);

    if (this.player.hp <= 0) {
      this.playerAnimator?.playDeath();
      if (this.deathModalTimer !== null) window.clearTimeout(this.deathModalTimer);
      this.deathModalTimer = window.setTimeout(() => {
        this.deathModalTimer = null;
        if (this.player.hp <= 0) {
          this.cameraRig.exitLock();
          this.hud.openEndModal(false, this.player);
        }
      }, 1000);
    } else if (!this.playerAnimator?.isLocked()) {
      this.playerAnimator?.playOnce('hit', 0.2, 1.5);
    }
  }

  private findNearestInteractable(): { label: string; action: () => void } | null {
    if (!this.world) return null;

    // Towering Sơn Môn Zone Portals (lightweight zone streaming on cross!)
    for (const zp of this.world.zonePortals) {
      if (Math.hypot(this.playerPos.x - zp.position.x, this.playerPos.z - zp.position.z) < 6.2) {
        return {
          label: `[E] Bước qua ${zp.label} (Tải Đại Vùng 1,600×1,600m)`,
          action: () => void this.travelThroughZonePortal(zp),
        };
      }
    }

    if (this.world.nextMapPortal.active && this.playerPos.distanceTo(this.world.nextMapPortal.position) < 3.6) {
      if (this.world.isOpenWorld) {
        return {
          label: '[E] Cổng Bí Cảnh 9,999 Tầng (Mở La Bàn Truyền Tống)',
          action: () => this.openMapCompass(),
        };
      }
      const nextMap = Math.min(MAX_MAP_ID, this.player.currentMapId + 1);
      return {
        label: `[E] Bước vào Truyền Tống Trận → Tầng #${nextMap} / ${MAX_MAP_ID}`,
        action: () => this.warpToMap(nextMap, this.player.difficulty),
      };
    }

    for (const wp of this.world.waypoints) {
      if (Math.hypot(this.playerPos.x - wp.position.x, this.playerPos.z - wp.position.z) < 3.8) {
        if (!wp.unlocked) {
          return {
            label: `[E] Kích hoạt Điểm Truyền Tống · ${wp.name}`,
            action: () => this.unlockWaypoint(wp),
          };
        }
        return {
          label: `[E] Điểm Truyền Tống · ${wp.name} (Mở Bản Đồ Nhanh)`,
          action: () => this.openMapCompass(),
        };
      }
    }

    if (this.playerPos.distanceTo(this.world.elder.position) < 3.4) {
      return {
        label: '[E] Nói chuyện Trưởng Lão (Nhiệm vụ · Đột Phá · Đan Dược)',
        action: () => this.openElderDialog(),
      };
    }

    for (const c of this.world.chests) {
      if (!c.opened && this.playerPos.distanceTo(c.position) < 3.2) {
        const aliveGuards = this.countAliveGuards(c.sealedByIds);
        if (aliveGuards > 0) {
          return {
            label: `🔒 Rương Phong Ấn — Tiêu diệt ${aliveGuards} yêu ma canh trại quanh đây để giải phong ấn!`,
            action: () =>
              this.hud.showToast(`🔒 Còn ${aliveGuards} yêu ma canh trại đang phong ấn rương báu này!`),
          };
        }
        return {
          label: `[E] Mở ${c.label}`,
          action: () => this.openChest(c),
        };
      }
    }

    for (const sh of this.world.shrines) {
      if (!sh.used && this.playerPos.distanceTo(sh.position) < 3.0) {
        return {
          label: '[E] Hấp thu Linh Tuyền (Hồi 65% HP/MP + 40 Đao Ý)',
          action: () => this.useHealingShrine(sh),
        };
      }
    }

    for (const al of this.world.altars) {
      if (!al.activated && this.playerPos.distanceTo(al.position) < 3.0) {
        return {
          label: `[E] Kích hoạt ${al.label}`,
          action: () => this.activateAltar(al),
        };
      }
    }

    if (!this.world.bossGate.unlocked && this.playerPos.distanceTo(this.world.bossGate.position) < 3.8) {
      return {
        label: this.player.hasBossKey
          ? `[E] Dùng Chìa Khóa mở Cổng Boss Tầng #${this.player.currentMapId}!`
          : '🔒 Cổng Boss đang khóa — Tìm nhánh phòng Kho Báu (màu nâu trên Minimap) mở Rương Vàng lấy Chìa!',
        action: () => this.tryUnlockBossGate(),
      };
    }

    return null;
  }

  private countAliveGuards(guardIds?: string[]): number {
    if (!guardIds || guardIds.length === 0) return 0;
    let alive = 0;
    for (const id of guardIds) {
      const e = this.enemies.enemies.find((en) => en.id === id);
      if (e && e.state !== 'dead') alive += 1;
    }
    return alive;
  }

  private unlockWaypoint(wp: WaypointInstance): void {
    wp.unlocked = true;
    this.unlockedWaypoints.add(wp.id);
    const cMat = wp.crystal.material as THREE.MeshStandardMaterial;
    cMat.color.setHex(0x22d3ee);
    cMat.emissive.setHex(0x0ea5e9);
    cMat.emissiveIntensity = 1.25;
    (wp.ring.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);

    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    gainBladeSpirit(this.player, 35);
    this.audio.playBreakthrough();
    this.vfx.spawnShockwave(wp.position, 5.2, 0x22d3ee, 0.72);
    this.vfx.spawnBurst(wp.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 0x22d3ee, 22);
    this.hud.showToast(
      `✨ Đã kích hoạt Điểm Truyền Tống · ${wp.name}! Hồi đầy HP/MP & mở Dịch Chuyển Nhanh trong [N]!`
    );
  }

  private tryInteract(): void {
    const target = this.findNearestInteractable();
    target?.action();
  }

  private openChest(chest: WorldBuildResult['chests'][number]): void {
    chest.opened = true;
    chest.glowMesh.visible = false;
    this.player.openedChests.push(chest.id);
    this.playerAnimator?.playOnce('interact', 0.35, 1.4);
    this.audio.playChestOpen();
    this.vfx.spawnShockwave(chest.position, 2.8, chest.isGold ? 0xfbbf24 : 0x38bdf8, 0.55);
    this.vfx.spawnBurst(chest.position.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xfbbf24, 18);

    this.vfx.spawnLootDrop('stone', chest.stoneReward, chest.position.clone().add(new THREE.Vector3(-0.7, 0, 0.9)));
    if (chest.pillReward > 0) {
      this.vfx.spawnLootDrop('pill', chest.pillReward, chest.position.clone().add(new THREE.Vector3(0.7, 0, 0.9)));
    }
    if (chest.grantsKey) {
      this.vfx.spawnLootDrop('key', 1, chest.position.clone().add(new THREE.Vector3(0, 0, 1.2)));
    }
    this.hud.showToast(`Mở ${chest.label}: +${chest.stoneReward} Linh Thạch, +${chest.pillReward} Đan Dược!`);
    saveToLocalStorage(this.player, this.quest);
  }

  private useHealingShrine(shrine: WorldBuildResult['shrines'][number]): void {
    shrine.used = true;
    shrine.ring.visible = false;
    (shrine.crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.08;
    const hpAdd = Math.round(this.player.maxHp * 0.65);
    const mpAdd = Math.round(this.player.maxMp * 0.65);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + hpAdd);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpAdd);
    gainBladeSpirit(this.player, 40);
    this.audio.playHeal();
    this.vfx.spawnShockwave(shrine.position, 4.2, 0x34d399, 0.65);
    this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x34d399, 18);
    this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)), `LINH TUYỀN +${hpAdd} HP`, '#34d399', 19);
    this.hud.showToast('Hấp thu Linh Tuyền thành công! Hồi 65% Sinh Lực, Linh Lực & +40 Đao Ý!');
  }

  private activateAltar(altar: WorldBuildResult['altars'][number]): void {
    altar.activated = true;
    altar.ring.visible = false;
    (altar.crystal.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.12;
    if (altar.buffKind === 'atk') this.mapBuffAtk = true;
    else if (altar.buffKind === 'crit') this.mapBuffCrit = true;
    else this.mapBuffSpeed = true;
    gainBladeSpirit(this.player, 25);
    this.audio.playBreakthrough();
    const color = altar.buffKind === 'atk' ? 0xf97316 : altar.buffKind === 'crit' ? 0xc084fc : 0x22d3ee;
    this.vfx.spawnShockwave(altar.position, 5.0, color, 0.7);
    this.vfx.spawnBurst(altar.position.clone().add(new THREE.Vector3(0, 1.5, 0)), color, 20);
    this.hud.showToast(`✨ Đã nhận chúc phúc từ ${altar.label}!`);
  }

  private tryUnlockBossGate(): void {
    if (!this.world) return;
    if (!this.player.hasBossKey) {
      this.hud.showToast('Cần Chìa Khóa Bí Cảnh (nằm trong Rương Vàng ở nhánh Phòng Kho Báu)!');
      return;
    }
    this.world.bossGate.unlocked = true;
    this.world.bossGate.collider.active = false;
    this.world.bossGate.sealMesh.visible = false;
    this.audio.playGateOpen();
    this.cameraRig.addShake(0.32);
    this.vfx.spawnShockwave(this.world.bossGate.position, 4.5, 0xfbbf24, 0.7);

    const res = onGateUnlocked(this.quest);
    if (res.toast) this.hud.showToast(res.toast);
    saveToLocalStorage(this.player, this.quest);
  }

  /** Naraka / AAA combat targeting: Lock-On target first, then enemy closest to camera crosshair! */
  private findCombatTarget(maxRange: number): EnemyEntity | null {
    if (this.lockedEnemy && this.lockedEnemy.state !== 'dead') {
      const d = Math.hypot(
        this.lockedEnemy.position.x - this.playerPos.x,
        this.lockedEnemy.position.z - this.playerPos.z
      );
      if (d <= maxRange + 4) return this.lockedEnemy;
    }

    const camFwd = this.cameraRig.getForwardFlat();
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.position.x - this.playerPos.x;
      const dz = e.position.z - this.playerPos.z;
      const d = Math.hypot(dx, dz);
      if (d > maxRange) continue;
      const dot = d > 0.05 ? (dx * camFwd.x + dz * camFwd.z) / d : 1;
      // Ignore enemies behind the camera unless they are directly touching the player (<2.4m)
      if (dot < -0.1 && d > 2.4) continue;
      const score = d * (1.45 - Math.max(-0.2, dot));
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private getInputDirection(): THREE.Vector3 {
    const fwd = this.cameraRig.getForwardFlat();
    const right = this.cameraRig.getRightFlat();
    const move = new THREE.Vector3();
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(fwd);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(fwd);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);
    if (move.lengthSq() > 0.001) move.normalize();
    return move;
  }

  private updateProjectiles(dt: number): void {
    if (!this.world) return;
    for (let i = this.vfx.projectiles.length - 1; i >= 0; i--) {
      const p = this.vfx.projectiles[i];
      p.life -= dt;

      // Gentle steering for homing enemy/boss dark orbs (dodgeable or blockable behind pillars!)
      if (!p.fromPlayer && p.homingStrength > 0 && this.player.hp > 0) {
        const toP = new THREE.Vector3(this.playerPos.x - p.position.x, 0, this.playerPos.z - p.position.z);
        if (toP.lengthSq() > 0.1) {
          toP.normalize().multiplyScalar(p.speed);
          p.velocity.lerp(toP, Math.min(1, p.homingStrength * dt));
          p.velocity.setY(0).normalize().multiplyScalar(p.speed);
        }
      }

      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);

      if (p.life <= 0 || isPointBlocked(p.position.x, p.position.z, this.world.colliders, 0.15)) {
        if (p.splashRadius > 0 && p.fromPlayer) {
          this.vfx.spawnShockwave(p.position, p.splashRadius, p.color, 0.45);
          this.applyRadiusDamage(p.position, p.splashRadius, 0.9, p.element);
        }
        this.vfx.spawnBurst(p.position, p.color, 6);
        this.vfx.removeProjectile(i);
        continue;
      }

      if (p.fromPlayer) {
        let hit = false;
        this.smashDestructiblesNear(p.position, p.radius + 0.6);
        for (const e of this.enemies.enemies) {
          if (e.state === 'dead') continue;
          const hitPad = e.archetype.isBoss ? 1.15 : 0.72;
          const dist = Math.hypot(e.position.x - p.position.x, e.position.z - p.position.z);
          if (dist <= p.radius + hitPad) {
            if (p.splashRadius > 0) {
              this.vfx.spawnShockwave(p.position, p.splashRadius, p.color, 0.45);
              this.vfx.spawnLightningBolt(p.position, p.color, 0.95, false);
              this.audio.playElectricCrack();
              this.vfx.spawnBurst(p.position, p.color, 14);
              this.cameraRig.addShake(0.2);
              const atk = Math.max(1, computePlayerAttack(this.player));
              this.applyRadiusDamage(p.position, p.splashRadius, p.damage / atk, p.element);
            } else {
              const atk = Math.max(1, computePlayerAttack(this.player));
              this.dealDamageToEnemy(e, p.damage / atk, p.element);
            }
            hit = true;
            break;
          }
        }
        if (hit) this.vfx.removeProjectile(i);
      } else {
        const dist = Math.hypot(this.playerPos.x - p.position.x, this.playerPos.z - p.position.z);
        if (dist <= p.radius + 0.55) {
          this.damagePlayer(p.damage, p.element);
          this.vfx.spawnBurst(p.position, p.color, 8);
          this.vfx.removeProjectile(i);
        }
      }
    }
  }

  private updateHazardsAndPools(dt: number): void {
    if (!this.world) return;
    this.frostSlowTimer = Math.max(0, this.frostSlowTimer - dt);

    // 1. Biome Environmental Hazards (damages BOTH player AND enemies lured into traps!)
    for (const hz of this.world.hazards) {
      if (hz.kind === 'frost_mire') {
        hz.ring.rotation.z += dt * 0.75;
        hz.tickCooldown -= dt;
        const pDist = Math.hypot(this.playerPos.x - hz.position.x, this.playerPos.z - hz.position.z);
        if (pDist <= hz.radius) {
          this.frostSlowTimer = 0.35;
          if (hz.tickCooldown <= 0 && this.player.hp > 0) {
            this.damagePlayer(Math.round(hz.damage * 0.55), 'Thuy');
          }
        }
        if (hz.tickCooldown <= 0) {
          hz.tickCooldown = 0.85;
          for (const e of this.enemies.enemies) {
            if (e.state === 'dead') continue;
            if (Math.hypot(e.position.x - hz.position.x, e.position.z - hz.position.z) <= hz.radius) {
              const { killed } = this.enemies.damageEnemy(e, Math.round(hz.damage * 0.8));
              if (killed) this.onEnemyKilled(e);
            }
          }
        }
        continue;
      }

      // Cyclic Flame Vents & Lightning Obelisks (with clear rising telegraph glow before erupting!)
      hz.timer += dt;
      if (hz.timer >= hz.period) {
        hz.timer -= hz.period;
        hz.eruptedThisCycle = false;
      }
      const ratio = hz.timer / hz.period;
      const ringMat = hz.ring.material as THREE.MeshBasicMaterial;
      if (ratio > 0.72 && !hz.eruptedThisCycle) {
        // Intense warning pulse right before eruption!
        const warn = (ratio - 0.72) / 0.28;
        ringMat.opacity = 0.55 + warn * 0.45;
        hz.ring.scale.setScalar(0.95 + warn * 0.14);
        if (ratio >= 0.96) {
          hz.eruptedThisCycle = true;
          const col = hz.kind === 'flame_vent' ? 0xf97316 : 0xc084fc;
          if (hz.kind === 'lightning_obelisk') {
            this.vfx.spawnLightningBolt(hz.position, col);
          } else {
            this.vfx.spawnShockwave(hz.position, hz.radius * 1.15, col, 0.5);
            this.vfx.spawnBurst(hz.position.clone().add(new THREE.Vector3(0, 0.6, 0)), col, 14);
          }
          if (Math.hypot(this.playerPos.x - hz.position.x, this.playerPos.z - hz.position.z) <= hz.radius) {
            this.damagePlayer(hz.damage, hz.kind === 'flame_vent' ? 'Hoa' : 'Loi');
          }
          for (const e of this.enemies.enemies) {
            if (e.state === 'dead') continue;
            if (Math.hypot(e.position.x - hz.position.x, e.position.z - hz.position.z) <= hz.radius + 0.4) {
              const { killed } = this.enemies.damageEnemy(e, Math.round(hz.damage * 1.5));
              if (killed) this.onEnemyKilled(e);
            }
          }
        }
      } else {
        ringMat.opacity = 0.32;
        hz.ring.scale.setScalar(1.0);
      }
      if (hz.kind === 'lightning_obelisk') {
        hz.core.rotation.y += dt * 2.2;
      }
    }

    // 2. Enemy / Boss Persistent Ground Hazard Pools
    for (const pool of this.vfx.hazardPools) {
      if (pool.tickTimer <= 0 && this.player.hp > 0) {
        pool.tickTimer = 0.55;
        if (Math.hypot(this.playerPos.x - pool.position.x, this.playerPos.z - pool.position.z) <= pool.radius) {
          this.damagePlayer(pool.tickDamage, pool.element);
        }
      }
    }
  }

  private updateLootPickups(dt: number): void {
    for (let i = this.vfx.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.vfx.lootDrops[i];
      const dist = Math.hypot(this.playerPos.x - drop.position.x, this.playerPos.z - drop.position.z);
      if (dist < 4.5 && drop.age > 0.3) {
        const pull = new THREE.Vector3().subVectors(this.playerPos, drop.position).setY(0).normalize();
        drop.position.addScaledVector(pull, 9.5 * dt);
      }
      if (dist < 1.15 && drop.age > 0.25) {
        if (drop.kind === 'stone') {
          this.player.spiritStones += drop.amount;
          this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${drop.amount} Linh Thạch`, '#38bdf8', 15);
        } else if (drop.kind === 'pill') {
          this.player.pills += drop.amount;
          this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${drop.amount} Đan Dược`, '#34d399', 15);
        } else if (drop.kind === 'key') {
          this.player.hasBossKey = true;
          const res = onKeyCollected(this.quest);
          if (res.toast) this.hud.showToast(res.toast);
          this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.5, 0)), '🗝️ CHÌA KHÓA BÍ CẢNH!', '#fbbf24', 18);
        }
        this.audio.playChestOpen();
        this.vfx.removeLoot(i);
        saveToLocalStorage(this.player, this.quest);
      }
    }
  }

  private updateWorldAnimations(dt: number): void {
    if (!this.world) return;
    this.world.elder.animator.update(dt);
    this.world.elder.auraRing.rotation.z += dt * 0.9;

    for (const c of this.world.chests) {
      if (c.opened && c.openProgress < 1) {
        c.openProgress = Math.min(1, c.openProgress + dt * 2.6);
        if (c.lid) c.lid.rotation.x = -1.18 * c.openProgress;
      } else if (!c.opened) {
        c.glowMesh.rotation.z += dt * 1.2;
        if (c.sealedByIds && c.sealedByIds.length > 0) {
          const sealed = this.countAliveGuards(c.sealedByIds) > 0;
          (c.glowMesh.material as THREE.MeshBasicMaterial).color.setHex(
            sealed ? 0xf43f5e : c.isGold ? 0xfbbf24 : 0x38bdf8
          );
        }
      }
    }

    for (const wp of this.world.waypoints) {
      wp.crystal.rotation.y += dt * (wp.unlocked ? 1.8 : 0.7);
      wp.crystal.position.y = 3.9 + Math.sin(this.elapsed * 2.5 + wp.position.x * 0.1) * 0.16;
      wp.ring.rotation.z += dt * (wp.unlocked ? 1.4 : 0.45);
    }

    for (const zp of this.world.zonePortals) {
      zp.ring.rotation.z += dt * 1.45;
      zp.core.rotation.z -= dt * 2.1;
      zp.core.scale.setScalar(1 + Math.sin(this.elapsed * 3.8 + zp.position.x * 0.05) * 0.07);
    }

    const shrineHoverY = this.world.isOpenWorld ? 2.95 : 1.45;
    for (const sh of this.world.shrines) {
      sh.crystal.rotation.y += dt * 1.6;
      sh.crystal.position.y = shrineHoverY + Math.sin(this.elapsed * 3.0) * 0.14;
      if (!sh.used) sh.ring.rotation.z += dt * 1.1;
    }

    const altarHoverY = this.world.isOpenWorld ? 3.15 : 1.7;
    for (const al of this.world.altars) {
      al.crystal.rotation.y -= dt * 1.4;
      al.crystal.position.y = altarHoverY + Math.sin(this.elapsed * 2.6) * 0.12;
      if (!al.activated) al.ring.rotation.z -= dt * 1.2;
    }

    this.world.weather.update(dt, this.playerPos);
    this.world.updateVisuals?.(this.elapsed, this.playerPos);

    if (this.world.bossGate.unlocked && this.world.bossGate.openProgress < 1) {
      this.world.bossGate.openProgress = Math.min(1, this.world.bossGate.openProgress + dt * 0.9);
      this.world.bossGate.root.position.y = -4.2 * this.world.bossGate.openProgress;
    }

    if (this.world.nextMapPortal.active) {
      this.world.nextMapPortal.outerRing.rotation.z += dt * 1.6;
      this.world.nextMapPortal.innerCore.rotation.z -= dt * 2.4;
      const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.08;
      this.world.nextMapPortal.innerCore.scale.setScalar(pulse);
    }

    for (const t of this.world.torches) {
      const dist = t.position.distanceTo(this.playerPos);
      if (dist < 28) {
        t.light.visible = true;
        const flicker = Math.sin(this.elapsed * 9 + t.phase) * 0.14 + Math.cos(this.elapsed * 15 + t.phase) * 0.08;
        t.light.intensity = t.baseIntensity * (1 + flicker);
        t.flame.scale.setScalar(0.95 + flicker);
      } else {
        t.light.visible = false;
      }
    }
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.mode === 'title') {
      this.updateWorldAnimations(dt);
      this.playerAnimator?.update(dt);
      const previewStage = Math.floor((this.elapsed / 3.2) % 3) as 0 | 1 | 2;
      this.hengdao?.setForm(previewStage);
      this.hengdao?.update(dt);
      if (this.playerRoot) {
        const titleY = this.world ? this.world.getGroundHeight(0, 5.0) : 0;
        this.playerRoot.position.set(0, titleY, 5.0);
        this.playerRoot.rotation.y = Math.sin(this.elapsed * 0.55) * 0.65;
        this.camera.position.set(0.35, titleY + 1.42, 7.55);
        this.camera.lookAt(0, titleY + 1.05, 5.0);
      } else {
        this.camera.position.set(0.35, 1.42, 7.55);
        this.camera.lookAt(0, 1.05, 5.0);
      }
      this.renderScene();
      return;
    }

    if (this.mode === 'playing' && this.world) {
      this.basicCd = Math.max(0, this.basicCd - dt);
      this.dashCd = Math.max(0, this.dashCd - dt);
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.player.shieldTimer = Math.max(0, this.player.shieldTimer - dt);
      this.player.hasteTimer = Math.max(0, this.player.hasteTimer - dt);
      for (let i = 0; i < 3; i++) this.skillCds[i] = Math.max(0, this.skillCds[i] - dt);
      this.ultCd = Math.max(0, this.ultCd - dt);

      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= dt;
        if (this.comboResetTimer <= 0) this.comboStep = 0;
      }

      // Flush buffered combat input the exact millisecond cooldown/dash finishes!
      if (this.bufferedAction) {
        this.bufferedAction.ttl -= dt;
        if (this.bufferedAction.ttl <= 0) {
          this.bufferedAction = null;
        } else if (this.dashTimer <= 0) {
          const act = this.bufferedAction.kind;
          if (act === 'basic' && this.basicCd <= 0) {
            this.bufferedAction = null;
            this.tryBasicAttack();
          } else if (act === 's1' || act === 's2' || act === 's3') {
            this.bufferedAction = null;
            this.castSkill(Number(act[1]) as 1 | 2 | 3);
          }
        }
      }

      if (this.player.hp > 0) {
        const mpRate = this.mapBuffSpeed ? 11.5 : 8.5;
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpRate * dt);
        const bladeTick = tickBladeSpirit(this.player, dt);
        if (bladeTick.reverted) {
          this.hengdao?.setForm(0);
          this.hud.showToast('Đao Ý đã cạn — Trảm Yêu Hoành Đao thu về hình thái Tĩnh Đao.');
        }
      }

      // =====================================================================
      // FLUID AAA LOCOMOTION + WHERE WINDS MEET QINGGONG JUMP / FLIGHT / PLUNGE
      // =====================================================================
      let turnDelta = 0;
      const cls = HERO_CLASSES[this.player.classId];
      const hasteFactor = this.player.hasteTimer > 0 ? 1.25 : 1.0;
      const altarSpdFactor = this.mapBuffSpeed ? 1.2 : 1.0;
      const slowFactor = this.frostSlowTimer > 0 ? 0.68 : 1.0;
      const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const isSprinting =
        shiftHeld &&
        this.qinggong.mode === 'ground' &&
        !this.playerAnimator?.isLocked() &&
        this.dashTimer <= 0;
      const sprintFactor = isSprinting ? 1.48 : 1.0;
      const groundMaxSpd = cls.moveSpeed * hasteFactor * altarSpdFactor * slowFactor * sprintFactor;

      if (this.player.hp > 0 && !this.hud.isModalOpen()) {
        const move = this.getInputDirection();
        const groundY =
          this.world.getWalkableHeight?.(this.playerPos.x, this.playerPos.z, this.playerPos.y) ??
          this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);

        // Step vertical Qinggong physics (Jump 3-stage, 360° Soar Flight, Plunge Slam & Stamina)
        const qRes = stepQinggongPhysics(this.qinggong, {
          dt,
          currentY: this.playerPos.y,
          groundY,
          isOpenWorld: this.world.isOpenWorld,
          moveLen: move.length(),
          cameraPitch: this.cameraRig.pitch,
          ascendHeld: this.keys.has('Space'),
          descendHeld: this.keys.has('ControlLeft') || this.keys.has('ControlRight'),
          boostHeld: shiftHeld,
        });

        if (qRes.staminaDepleted) {
          this.hud.showToast('Khí Lực Khinh Công đã cạn — Đang hạ cánh hồi phục!');
        }

        const activeMaxSpd =
          this.qinggong.mode === 'soar'
            ? Math.max(groundMaxSpd, qRes.soarSpeed)
            : this.qinggong.mode === 'plunge'
              ? 3.0
              : groundMaxSpd;

        if (this.dashTimer > 0) {
          this.dashTimer -= dt;
          this.playerVel.copy(this.dashDir).multiplyScalar(17.8);
        } else {
          const swingFactor = this.playerAnimator?.isLocked() && this.qinggong.mode === 'ground' ? 0.65 : 1.0;
          const desiredVx = move.x * activeMaxSpd * swingFactor;
          const desiredVz = move.z * activeMaxSpd * swingFactor;

          const accelRate =
            this.qinggong.mode === 'soar'
              ? 8.5
              : this.qinggong.mode === 'air'
                ? 14
                : move.lengthSq() > 0.001
                  ? 36
                  : 26;
          const lerpT = 1 - Math.exp(-accelRate * dt);
          this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, desiredVx, lerpT);
          this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, desiredVz, lerpT);

          if (move.lengthSq() > 0.001 && (!this.playerAnimator?.isLocked() || this.qinggong.mode !== 'ground')) {
            const targetYaw = Math.atan2(move.x, move.z);
            let diff = targetYaw - this.playerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turnRate = this.qinggong.mode === 'soar' ? 8.5 : 13.5;
            const stepYaw = diff * Math.min(1, dt * turnRate);
            this.playerYaw += stepYaw;
            turnDelta = diff;
          }
        }

        // Decay combat lunge velocity smoothly
        this.lungeVel.multiplyScalar(Math.exp(-13 * dt));

        this.playerPos.x += (this.playerVel.x + this.lungeVel.x) * dt;
        this.playerPos.z += (this.playerVel.z + this.lungeVel.z) * dt;

        // Apply wall collisions when close to ground/walls; allow flying cleanly over low fences/rocks!
        const nextGroundY = this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);
        if (qRes.nextY - nextGroundY < 3.5 || !this.world.isOpenWorld) {
          const resolved = resolveCircleCollisions(this.playerPos.x, this.playerPos.z, 0.55, this.world.colliders);
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;
        }

        // Keep player smoothly inside the vast 320m x 320m Open Zone playable boundary even while flying!
        if (this.world.isOpenWorld) {
          const rMax = OPEN_ZONE_PLAYABLE_RADIUS - 3;
          const distFromOrigin = Math.hypot(this.playerPos.x, this.playerPos.z);
          if (distFromOrigin > rMax) {
            const s = rMax / distFromOrigin;
            this.playerPos.x *= s;
            this.playerPos.z *= s;
          }
        }

        const finalGroundY =
          this.world.getWalkableHeight?.(this.playerPos.x, this.playerPos.z, qRes.nextY) ??
          this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);
        this.playerPos.y = Math.max(finalGroundY, qRes.nextY);

        // Handle Landing & Aerial Plunge Slam AoE Impact!
        if (qRes.landed) {
          if (qRes.plungeImpactMultiplier > 0) {
            const bladeCfg = BLADE_FORMS[this.player.bladeForm];
            const plungeCol = this.player.bladeForm > 0 ? bladeCfg.colorHex : 0xa855f7;
            this.audio.playLightning(true);
            this.cameraRig.addShake(0.42);
            this.vfx.spawnLightningBolt(this.playerPos, plungeCol, 1.4, true);
            this.vfx.spawnThunderDomain(this.playerPos, 6.2, 1.25, plungeCol);
            this.vfx.spawnShockwave(this.playerPos, 6.2, plungeCol, 0.65);
            this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.6, 0)), plungeCol, 24);
            this.playerAnimator?.playOnce('attack3', 0.34, 1.5, 0.05);
            this.applyRadiusDamage(this.playerPos, 5.6, qRes.plungeImpactMultiplier, 'Loi');
            gainBladeSpirit(this.player, 24);
          } else {
            this.vfx.spawnAirStepRing(this.playerPos, 0xcbd5e1, 1.35);
          }
        }

        // Emit trailing wind streaks while soaring in Qinggong flight!
        const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
        if (this.qinggong.mode === 'soar' && horizSpd > 4.0) {
          this.windStreakTimer -= dt;
          if (this.windStreakTimer <= 0) {
            this.windStreakTimer = this.qinggong.soarBoostActive ? 0.045 : 0.085;
            const fwd = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
            this.vfx.spawnWindStreak(
              this.playerPos,
              fwd,
              this.qinggong.soarBoostActive ? 0x38bdf8 : 0x99f6e4
            );
          }
        }

        // Smooth animation controller: Ground Walk/Jog/Sprint vs Aerial Jump/Flip/Hover/Soar/Plunge!
        const speedRatio = horizSpd / Math.max(0.1, cls.moveSpeed);
        if (this.qinggong.mode === 'ground') {
          this.playerAnimator?.updateLocomotion(speedRatio);
        } else {
          this.playerAnimator?.updateAerialState(
            this.qinggong.mode,
            horizSpd,
            this.qinggong.soarBoostActive
          );
        }

        // Dynamic FOV boost when dashing, sprinting, soaring fast, or in Chung Giải Cự Đao!
        this.cameraRig.setBoostFov(
          this.dashTimer > 0 ||
            (isSprinting && speedRatio > 0.7) ||
            this.qinggong.soarBoostActive ||
            (this.qinggong.mode === 'soar' && horizSpd > 12) ||
            this.player.bladeForm === 2
        );

        // Graceful banking & subtle aerodynamic glide pitch ONLY when soaring (0° upright on ground!)
        const bankScale = this.qinggong.mode === 'soar' ? 0.22 : 0.09;
        const maxBank = this.qinggong.mode === 'soar' ? 0.34 : 0.08;
        const targetBank = THREE.MathUtils.clamp(-turnDelta * bankScale * Math.min(1.5, speedRatio), -maxBank, maxBank);
        const targetFlightPitch =
          this.qinggong.mode === 'soar' && horizSpd > 3.5
            ? this.qinggong.soarBoostActive
              ? 0.34
              : 0.22
            : 0;
        this.currentBankAngle = THREE.MathUtils.lerp(this.currentBankAngle, targetBank, 1 - Math.exp(-10 * dt));
        this.currentFlightPitch = THREE.MathUtils.lerp(this.currentFlightPitch, targetFlightPitch, 1 - Math.exp(-8 * dt));
        if (this.playerVisualTilt) {
          this.playerVisualTilt.rotation.z = this.currentBankAngle;
          this.playerVisualTilt.rotation.x = this.currentFlightPitch;
        }
      } else {
        this.playerVel.multiplyScalar(Math.exp(-18 * dt));
        this.playerAnimator?.updateLocomotion(0);
      }

      if (this.playerRoot) {
        this.playerRoot.position.copy(this.playerPos);
        this.playerRoot.rotation.y = this.playerYaw;
      }
      if (this.playerShieldMesh) {
        this.playerShieldMesh.visible = this.player.shieldTimer > 0;
        this.playerShieldMesh.rotation.y += dt * 1.6;
      }
      if (this.playerAuraRing) {
        this.playerAuraRing.rotation.z -= dt * 1.1;
      }
      this.playerAnimator?.update(dt);
      if (this.weaponMount === 'hand' && this.weaponDrawTimer < 500) {
        this.weaponDrawTimer = Math.max(0, this.weaponDrawTimer - dt);
        if (this.weaponDrawTimer <= 0 && !this.playerAnimator?.isLocked()) {
          this.attachHengdaoTo('back', true);
        }
      }
      this.hengdao?.update(dt);

      if (this.world.isOpenWorld && this.world.updateAtmosphere) {
        const nextRegion = this.world.updateAtmosphere(this.playerPos, dt, this.timeOfDay);
        if (nextRegion !== this.currentRegionName) {
          this.currentRegionName = nextRegion;
          this.hud.showToast(`🌍 Đã tiến vào ${nextRegion}!`);
        }
      }

      const bp = this.world.blueprint;
      const bossGateLocked = !this.world.bossGate.unlocked;
      const boss = this.world.isOpenWorld
        ? this.enemies.getNearestActiveBoss(this.playerPos, 28)
        : this.enemies.getBoss();
      const playerInBossZone = this.world.isOpenWorld
        ? Boolean(boss)
        : !bossGateLocked &&
          this.playerPos.x >= bp.bossBounds.minX &&
          this.playerPos.x <= bp.bossBounds.maxX &&
          this.playerPos.z >= bp.bossBounds.minZ &&
          this.playerPos.z <= bp.bossBounds.maxZ;

      this.enemies.update(
        dt,
        this.playerPos,
        this.player.hp > 0,
        this.world.colliders,
        bp.bossBounds,
        bossGateLocked,
        this.player.difficulty,
        {
          onMeleeHitPlayer: (enemy, dmg) => this.damagePlayer(dmg, enemy.archetype.element),
          onSkillHitPlayer: (dmg, elem) => this.damagePlayer(dmg, elem),
          onBossSummonMinions: (origin) => {
            const count = this.player.difficulty === 'dia_nguc' ? 3 : 2;
            const bossSpawn = bp.enemySpawns.find((s) => s.kind === 'boss');
            const hs = bossSpawn?.hpScale ?? 1.5;
            const as = bossSpawn?.atkScale ?? 1.3;
            for (let i = 0; i < count; i++) {
              const ox = (i - (count - 1) * 0.5) * 3.5;
              this.enemies.spawnQuickSummon(`summon-${i}-${Date.now()}`, i % 2 === 0 ? 'rogue' : 'minion', origin.x + ox, origin.z + 2.5, hs, as);
            }
          },
          onBossRoarToast: (text) => {
            this.hud.showToast(text);
            this.cameraRig.addShake(0.32);
          },
          onSkillCallout: (pos, text, colorCss) => {
            this.hud.spawnFloatingNumber(pos.clone().add(new THREE.Vector3(0, 2.55, 0)), text, colorCss, 15);
          },
        },
        this.world.isOpenWorld
      );

      // Validate Target Lock-On (auto-clear if target died or fled > 34m)
      if (this.lockedEnemy) {
        const lockDist = Math.hypot(
          this.lockedEnemy.position.x - this.playerPos.x,
          this.lockedEnemy.position.z - this.playerPos.z
        );
        if (this.lockedEnemy.state === 'dead' || lockDist > 34) {
          this.lockedEnemy = null;
          this.cameraRig.setLockTarget(null);
        }
      }

      this.updateThunderStorms(dt);
      this.updateProjectiles(dt);
      this.updateHazardsAndPools(dt);
      this.updateLootPickups(dt);
      this.vfx.update(dt);
      this.updateWorldAnimations(dt);
      this.cameraRig.update(this.playerPos, dt, this.playerVel, this.world.colliders);

      const interact = this.hud.isModalOpen() ? null : this.findNearestInteractable();
      this.hud.updateHud(
        this.player,
        this.quest,
        bp,
        { s1: this.skillCds[0], s2: this.skillCds[1], s3: this.skillCds[2], ult: this.ultCd, dash: this.dashCd },
        interact?.label ?? null,
        boss,
        playerInBossZone,
        this.world.isOpenWorld ? this.currentRegionName : undefined,
        this.timeOfDay,
        {
          stamina: this.qinggong.stamina,
          maxStamina: this.qinggong.maxStamina,
          mode: this.qinggong.mode,
          altitude: Math.max(0, this.playerPos.y - this.world.getGroundHeight(this.playerPos.x, this.playerPos.z)),
        }
      );
      this.hud.updateWorldOverlays(dt, this.camera, this.enemies.enemies, this.lockedEnemy);
      this.hud.renderMinimap(
        bp,
        this.world.minimapRooms,
        this.playerPos,
        this.playerYaw,
        this.world.elder.position,
        this.world.chests,
        this.enemies.enemies,
        this.world.nextMapPortal.active,
        this.world.shrines,
        this.world.altars,
        this.world.waypoints,
        this.world.zonePortals
      );

      this.renderScene();
    }
  }
}
