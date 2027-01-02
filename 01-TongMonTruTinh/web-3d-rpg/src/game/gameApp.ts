import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TribulationTrialState } from '../core/xianxiaBreakthrough';
import { buildDefaultSquadFor, createPartyRoster, grantPartyElementalEnergy } from '../core/genshinMechanics';
import { createInitialPlayerState } from '../core/combatMath';
import { isValidZoneId, OpenWorldRegionId } from '../core/openWorldGenerator';
import { createInitialQinggongState, QinggongState } from '../core/qinggongPhysics';
import { createInitialQuestState } from '../core/questSystem';
import { applyDungeonRunEvent } from '../core/quest/dungeonRun';
import { GameEventBus } from '../core/quest/eventBus';
import { PURE_STARTER } from '../data/heroes/styles';
import { hasAnySavedProgress } from '../core/saveSystem';
import { initLanguage, tr } from '../core/i18n';
import { createInitialWardrobeState, OutfitWardrobeState } from '../core/outfitCatalog';
import { createInitialSkillForgeState, SkillForgeState } from '../core/skillForge';
import { DifficultyId, HeroClassId, PartyMemberState, PlayerState, QuestState } from '../core/types';
import { CharacterAnimator } from '../engine/animator';
import { AssetLibrary } from '../engine/assetLoader';
import { CharacterModelKey } from '../data/assetManifest';
import { SynthAudio } from '../engine/audioSystem';
import { ThirdPersonCameraRig } from '../engine/cameraRig';
import { HengdaoWeapon } from '../engine/hengdaoWeapon';
import { sharedStyleUniforms } from '../engine/stylizedShaders';
import { VfxSystem } from '../engine/vfxSystem';
import { GraphicsQualityPreset, TimeOfDayMode, WorldBuildResult } from '../engine/worldTypes';
import { EnemyEntity, EnemyManager } from './enemyController';
import { HudManager } from '../ui/hudManager';
import { QuestUi } from '../ui/questUi';
import { CooldownTracker } from '../systems/combat/CooldownTracker';
import { ESCORT_QUEST_ID } from '../data/quests/quests';
import { QuestOrchestrator } from './questOrchestrator';
import { QuestWorld } from './questWorld';
import { RenderSystem } from '../systems/render/RenderSystem';
import { GamepadSystem } from '../systems/input/GamepadSystem';
import { InputSystem } from '../systems/input/InputSystem';
import { SettingsSystem } from '../systems/meta/SettingsSystem';
import { loadSettings } from '../core/settings';
import { LocomotionSystem } from '../systems/locomotion/LocomotionSystem';
import { CameraSystem } from '../systems/camera/CameraSystem';
import { WorldSystem } from '../systems/world/WorldSystem';
import { GearSystem } from '../systems/progression/GearSystem';
import { CultivationSystem } from '../systems/progression/CultivationSystem';
import { GuideSystem } from '../systems/progression/GuideSystem';
import { DungeonRunSystem } from '../systems/world/DungeonRunSystem';
import { PoiSystem } from '../systems/world/PoiSystem';
import { CampSystem } from '../systems/world/CampSystem';
import { TrialSystem } from '../systems/world/TrialSystem';
import { VistaSystem } from '../systems/world/VistaSystem';
import { ZoneMechanicSystem } from '../systems/world/ZoneMechanicSystem';
import { WorldTickSystem } from '../systems/world/WorldTickSystem';
import { AvatarSystem } from '../systems/avatar/AvatarSystem';
import { SessionSystem } from '../systems/session/SessionSystem';
import { MetaSystem } from '../systems/meta/MetaSystem';
import { ProgressionSystem } from '../systems/progression/ProgressionSystem';
import { StorySystem } from '../systems/story/StorySystem';
import { CombatSystem } from '../systems/combat/CombatSystem';
import { UltimateSystem } from '../systems/combat/UltimateSystem';
import { ChargeSkill } from '../systems/combat/ChargeSkill';
import { DamageResolver } from '../systems/combat/DamageResolver';
import { Projectiles } from '../systems/combat/Projectiles';
import { PartySystem } from '../systems/party/PartySystem';
import { InteractionSystem } from '../systems/interaction/InteractionSystem';
import { WarmupSystem } from '../systems/render/WarmupSystem';
import { ProgramKeeper } from '../engine/shaderStability';
import { HudSync } from '../systems/hud/HudSync';

export class GameApp {
  readonly renderer: THREE.WebGLRenderer;
  combatSlowMoTimer = 0;
  swapFuryTimer = 0;
  combatFocusTimer = 0;
  ownedDaoFruits: string[] = [];
  tribulation: TribulationTrialState | null = null;
  readonly playerFillLight: THREE.PointLight;
  readonly pooledTorchLights: [THREE.PointLight, THREE.PointLight];
  readonly scene: THREE.Scene;
  readonly fallbackEnvMap: THREE.Texture;
  readonly camera: THREE.PerspectiveCamera;
  readonly cameraRig: ThirdPersonCameraRig;
  readonly assets = new AssetLibrary();
  readonly audio = new SynthAudio();
  readonly vfx: VfxSystem;
  readonly enemies: EnemyManager;
  readonly hud: HudManager;

  readonly bus = new GameEventBus();
  readonly quests: QuestOrchestrator;
  readonly questWorld: QuestWorld;
  readonly questUi: QuestUi;
  skillHitWindow = 0;

  world: WorldBuildResult | null = null;
  player: PlayerState = createInitialPlayerState('KiemTu', 'tu_la');
  quest: QuestState = createInitialQuestState();

  playerRoot: THREE.Group | null = null;
  playerVisualTilt: THREE.Group | null = null;
  playerOutfitAccessory: THREE.Group | null = null;
  playerAnimator: CharacterAnimator | null = null;
  hengdao: HengdaoWeapon | null = null;
  weaponMount: 'back' | 'hand' = 'back';
  weaponDrawTimer = 0;
  playerAuraRing: THREE.Mesh | null = null;
  playerShieldMesh: THREE.Mesh | null = null;

  // Fluid Locomotion & Where Winds Meet Qinggong Aerial Flight State
  readonly playerPos = new THREE.Vector3(0, 0, 5);
  readonly playerVel = new THREE.Vector3();
  readonly lungeVel = new THREE.Vector3();
  playerYaw = Math.PI;
  currentBankAngle = 0;
  currentFlightPitch = 0;
  qinggong: QinggongState = createInitialQinggongState();
  waterToastCd = 0;
  bufferedAction: { kind: 'basic' | 'vertical' | 's1' | 's2' | 's3'; ttl: number } | null = null;

  mode: 'loading' | 'title' | 'playing' = 'loading';
  readonly keys = new Set<string>();

  readonly cds = new CooldownTracker();
  skillForge: SkillForgeState = createInitialSkillForgeState();
  wardrobe: OutfitWardrobeState = createInitialWardrobeState();
  chargeActive = false;
  chargeElapsed = 0;
  chargeAuraRing: THREE.Mesh | null = null;
  lmbHolding = false;
  lmbChargeAttempted = false;
  lmbDownTime = 0;
  hitStopTimer = 0;
  /** Seconds until another light hit-stop is allowed. */
  private hitStopRest = 0;
  partyRoster: Record<HeroClassId, PartyMemberState> = createPartyRoster(this.player);
  activeSquad: HeroClassId[] = buildDefaultSquadFor('KiemTu');
  playTimeSeconds = 0;
  autoSaveTimer = 0;
  readonly activeThunderStorms: Array<{
    center: THREE.Vector3;
    radius: number;
    strikesLeft: number;
    timer: number;
  }> = [];
  dashTimer = 0;
  lastTime = 0;
  elapsed = 0;
  frostSlowTimer = 0;
  mapBuffAtk = false;
  mapBuffCrit = false;
  mapBuffSpeed = false;

  // Portal-Connected Vast Open Zones & Naraka AAA Lock-On state
  readonly unlockedWaypoints = new Set<string>(['wp-sanctuary']);
  currentZoneId: OpenWorldRegionId = 'sanctuary';
  timeOfDay: TimeOfDayMode = 'day';
  currentRegionName = 'Thanh Vân Sơn Môn';
  lockedEnemy: EnemyEntity | null = null;
  isZoneLoading = false;
  heroSelectReturnState: {
    pos: THREE.Vector3;
    yaw: number;
    originalClassId: HeroClassId;
    qinggong: QinggongState;
  } | null = null;
  graphicsQuality: GraphicsQualityPreset = 'balanced';
  deathModalTimer: number | null = null;
  fpsAccumTime = 0;
  fpsAccumFrames = 0;
  hudAccumTime = 1;
  minimapAccumTime = 1;
  sanctuaryPristine = false;
  /** Difficulty of the zone built at start-up. */
  pristineDifficulty: DifficultyId = 'pham_nhan';
  activeZoneCharKeys = new Set<CharacterModelKey>();
  readonly render = new RenderSystem(this);
  readonly settings = loadSettings();
  readonly settingsMenu = new SettingsSystem(this);
  readonly input = new InputSystem(this);
  readonly gamepad = new GamepadSystem(this);
  readonly locomotion = new LocomotionSystem(this);
  readonly cameraControl = new CameraSystem(this);
  readonly zones = new WorldSystem(this);
  readonly worldTick = new WorldTickSystem(this);
  readonly mechanics = new ZoneMechanicSystem(this);
  readonly pois: PoiSystem;
  readonly camps = new CampSystem(this);
  readonly trials: TrialSystem;
  readonly vistas: VistaSystem;
  readonly dungeon = new DungeonRunSystem(this);
  readonly gear = new GearSystem(this);
  readonly cultivation: CultivationSystem;
  readonly guide: GuideSystem;
  readonly avatar = new AvatarSystem(this);
  readonly session = new SessionSystem(this);
  readonly meta = new MetaSystem(this);
  readonly progression = new ProgressionSystem(this);
  readonly story = new StorySystem(this);
  readonly combat = new CombatSystem(this);
  readonly ultimates = new UltimateSystem(this);
  readonly charge = new ChargeSkill(this);
  readonly damage = new DamageResolver(this);
  readonly projectiles = new Projectiles(this);
  readonly party = new PartySystem(this);
  readonly interaction = new InteractionSystem(this);
  readonly hudSync = new HudSync(this);
  readonly warmup = new WarmupSystem(this);
  private readonly programKeeper: ProgramKeeper;

  constructor(readonly canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.debug.checkShaderErrors = false;
    this.programKeeper = new ProgramKeeper(this.renderer);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.info.autoReset = false; // Post-processing runs many passes; loop() resets once per frame.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.fallbackEnvMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.fallbackEnvMap;
    this.scene.environmentIntensity = 0.56;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 2700);

    // Subtle warm front key-fill so realistic faces keep crisp shadow sculpting (never bleached flat!)
    this.playerFillLight = new THREE.PointLight(0xffe9c7, 0.34, 5.4, 2.0);
    this.scene.add(this.playerFillLight);

    // Fixed pool of 2 world lantern/torch PointLights (ALWAYS visible=true so NUM_POINT_LIGHTS never changes
    // and Three.js NEVER recompiles D3D11 HLSL shaders while walking around the map!)
    const torchPoolA = new THREE.PointLight(0xffa94d, 0, 18, 1.6);
    const torchPoolB = new THREE.PointLight(0xffa94d, 0, 18, 1.6);
    this.scene.add(torchPoolA, torchPoolB);
    this.pooledTorchLights = [torchPoolA, torchPoolB];

    this.cameraRig = new ThirdPersonCameraRig(this.camera, canvas);
    this.vfx = new VfxSystem(this.scene, this.assets);
    this.enemies = new EnemyManager(this.scene, this.assets, this.vfx);

    initLanguage();
    this.hud = new HudManager(uiLayer, {
      onSelectPreviewClass: (id) => {
        this.avatar.requestPreviewClass(id);
      },
      onStartNewGame: (id, diff) => {
        void this.session.startNewGame(id, diff);
      },
      onContinueGame: () => {
        void this.session.continueSavedGame();
      },
      onTriggerRmbSlash: () => this.combat.queueOrVerticalAttack(),
      onTriggerSkill: (slot) => this.combat.queueOrCastSkill(slot),
      onTriggerUltimate: () => this.ultimates.castHeroUltimate(),
      onTriggerExtraSkill: () => this.ultimates.castExtraSkill(),
      onStartChargeSkill: () => this.charge.startChargeSkill(),
      onReleaseChargeSkill: () => this.charge.releaseChargeSkill(),
      onSwapPartyMember: (id) => {
        void this.party.quickSwapParty(id);
      },
      onTransformBlade: () => this.combat.tryTransformBlade(),
      onTriggerParry: () => this.combat.tryParry(),
      onTriggerPill: () => this.progression.tryUsePill(),
      onOpenSettings: () => this.settingsMenu.open(),
      onOpenElderModal: () => this.progression.openElderDialog(),
      onOpenMapCompass: () => this.zones.openMapCompass(),
      onOpenSquadModal: () => this.meta.openSquadModal(),
      onOpenQuestLog: () => this.story.openQuestLog(),
      onOpenGear: () => this.gear.openModal(),
      onOpenSkillForgeModal: () => this.meta.openSkillForgeModal(),
      onOpenWardrobeModal: () => this.meta.openWardrobeModal(),
      onEquipOutfit: (outfitId) => {
        void this.meta.handleEquipOutfit(outfitId);
      },
      onUnlockAllOutfits: () => this.meta.handleUnlockAllOutfits(),
      onSetLanguage: (lang) => this.meta.handleSetLanguage(lang),
      onOpenSaveModal: () => this.session.openSaveModal(),
      onUpgradeHeroSkill: (heroId, slot) => this.meta.handleUpgradeHeroSkill(heroId, slot),
      onUnlockScroll: (scrollId) => this.meta.handleUnlockScroll(scrollId),
      onEquipScroll: (scrollId) => this.meta.handleEquipScroll(scrollId),
      onFuseSkills: (sourceA, sourceB) => this.meta.handleFuseSkills(sourceA, sourceB),
      onEquipFusedSkill: (fusedId) => this.meta.handleEquipFusedSkill(fusedId),
      onDeleteFusedSkill: (fusedId) => this.meta.handleDeleteFusedSkill(fusedId),
      onSetSquadSlot: (slotIdx, heroId) => {
        void this.meta.setSquadSlot(slotIdx, heroId);
      },
      onLoadCustomVrm: (heroId, buffer, fileName) => {
        void this.avatar.handleLoadCustomVrm(heroId, buffer, fileName);
      },
      onRestoreDefaultVrm: (heroId) => {
        void this.avatar.handleRestoreDefaultVrm(heroId);
      },
      onSaveToSlot: (slot) => this.session.handleSaveToSlot(slot),
      onLoadFromSlot: (slot) => {
        void this.session.handleLoadFromSlot(slot);
      },
      onDeleteSaveSlot: (slot) => this.session.handleDeleteSaveSlot(slot),
      onExportSaveSlot: (slot) => this.session.handleExportSaveSlot(slot),
      onImportSaveSlot: (slot, jsonText) => this.session.handleImportSaveSlot(slot, jsonText),
      onWarpToMap: (mapId, diff) => {
        void this.zones.warpToMap(mapId, diff);
      },
      onEnterOpenWorld: (diff) => {
        void this.zones.enterOpenZone('sanctuary', diff);
      },
      onFastTravelWaypoint: (wpId, diff) => {
        const localWp = this.world?.isOpenWorld
          ? this.world.waypoints.find((w) => w.id === wpId)
          : undefined;
        if (localWp && this.player.difficulty === diff) {
          void this.zones.teleportToLocalWaypoint(localWp);
          return;
        }
        const zoneRaw = wpId.replace(/^wp-/, '').replace(/-p\d+$/, '');
        const zoneId: OpenWorldRegionId = isValidZoneId(zoneRaw) ? zoneRaw : 'sanctuary';
        void this.zones.enterOpenZone(zoneId, diff);
      },
      onCycleTimeOfDay: () => this.zones.cycleTimeOfDay(),
      onElderBreakthrough: () => this.progression.handleBreakthrough(),
      onElderBuyPill: () => this.progression.handleBuyPill(),
      onElderSwitchClass: (id) => {
        void this.progression.handleSwitchClass(id);
      },
      onOpenBook: () => this.cultivation.open(),
      onCloseModal: () => this.cameraControl.closeModalAndResume(true),
      onRespawn: () => {
        void this.session.respawnAtHub();
      },
      onReturnTitle: () => {
        void this.session.returnToTitle();
      },
      onConfirmInPlaceHeroSwitch: (classId) => {
        void this.session.confirmInPlaceHeroSwitch(classId);
      },
      onCancelInPlaceHeroSwitch: () => {
        void this.session.cancelInPlaceHeroSwitch();
      },
    });

    this.bus.on((event) => {
      const toast = applyDungeonRunEvent(this.quest, event);
      if (toast) this.hud.showToast(toast);
    });
    this.quests = new QuestOrchestrator(this.bus, {
      getPlayer: () => this.player,
      getNow: () => this.playTimeSeconds,
      toast: (m) => this.hud.showToast(m),
      grantBasics: (r) => this.story.grantQuestBasics(r),
      onProgressChanged: () => this.hud.setLockedInputs(this.quests.lockedInputs()),
      onAction: (a) => this.story.handleDialogueAction(a),
    });
    this.questWorld = new QuestWorld(this.scene, this.assets, this.quests, {
      onTalk: (npc) => {
        this.bus.emit({ type: 'npc:talked', npcId: npc.id });
        this.story.openDialogue(npc.dialogueId);
      },
      onGatherHerb: (pos) => {
        this.playerAnimator?.playOnce('interact', 0.35, 1.4);
        this.audio.playCoinPickup();
        this.vfx.spawnBurst(pos.clone().setY(pos.y + 0.5), 0x4ade80, 10);
        this.quests.collectItem('linh_thao', 1, this.bus);
      },
      onExamine: (targetId, kind, pos) => {
        this.playerAnimator?.playOnce('interact', 0.5, 1.2);
        this.audio.playCoinPickup();
        this.vfx.spawnBurst(pos.clone().setY(pos.y + 0.7), kind === 'incense' ? 0xfde68a : 0x7dd3fc, 14);
        this.bus.emit({ type: 'interact', targetId });
        this.session.persistProgress();
      },
      pendingSpawns: () => this.enemies.pendingSpawns,
      onReinforcements: () => this.hud.showToast(tr('⚔️ Yêu binh kéo tới tiếp viện!', '⚔️ More demons are coming!')),
      onDeed: (key, at) => {
        this.audio.playCoinPickup();
        this.vfx.spawnBurst(at, 0xfde68a, 16);
        this.bus.emit({ type: 'signal', key, count: 1 });
        this.session.persistProgress();
      },
      onNews: (m) => this.hud.showToast(m),
      onEscortArrived: () => {
        this.bus.emit({ type: 'signal', key: 'escort:arrived', count: 1 });
        this.session.persistProgress();
      },
      onEscortLost: () => {
        this.quests.fail(ESCORT_QUEST_ID);
        this.hud.showToast(tr('Tiểu Minh bị thương, đã chạy về sơn môn.', 'Xiao Ming was hurt and ran back to the gate.'));
      },
    });
    this.pois = new PoiSystem(this);
    this.trials = new TrialSystem(this);
    this.vistas = new VistaSystem(this);
    this.cultivation = new CultivationSystem(this);
    this.guide = new GuideSystem(this);
    this.questUi = new QuestUi(
      uiLayer,
      this.hud,
      this.quests,
      () => {
        this.cameraControl.closeModalAndResume(true);
        if (this.mode === 'playing') this.session.persistProgress();
      },
      () => (this.world?.isOpenWorld ? { zoneId: this.currentZoneId, x: this.playerPos.x, z: this.playerPos.z } : null)
    );

    // Restore saved Naraka camera sensitivity & graphics quality preference
    try {
      const savedSens = localStorage.getItem('thanh-van-cam-sens-v1');
      if (savedSens === 'low' || savedSens === 'medium' || savedSens === 'high') {
        this.cameraRig.setSensitivity(savedSens);
      }
      const savedGfx = localStorage.getItem('thanh-van-gfx-v2');
      if (savedGfx === 'fast' || savedGfx === 'balanced' || savedGfx === 'ultra') {
        this.graphicsQuality = savedGfx;
      }
      const savedCamMode = localStorage.getItem('thanh-van-cam-mode-v1');
      if (savedCamMode === 'auto_lock' || savedCamMode === 'rmb_orbit') {
        this.cameraRig.setControlMode(savedCamMode);
      }
    } catch {
      // Ignore storage errors
    }
    this.render.applyGraphicsQuality();
    this.settingsMenu.apply();
    this.hud.refreshLanguage();
    this.cameraRig.onPointerLockChange((locked) => {
      this.hud.setPointerLocked(locked, this.cameraRig.controlMode);
    });

    window.addEventListener('resize', () => this.render.handleResize());
    window.addEventListener('beforeunload', () => {
      if (this.mode === 'playing') this.session.persistProgress();
    });
    this.input.bindInput();
  }

  async init(): Promise<void> {
    await this.assets.preloadAll((loaded, total, key) => {
      this.hud.setLoadingProgress(loaded, total, key);
    });

    // Lightweight boot: ONLY load Central Sanctuary zone & its native mobs!
    this.pristineDifficulty = this.hud.selectedDifficulty;
    await this.zones.loadOpenZone('sanctuary', this.pristineDifficulty);
    this.sanctuaryPristine = true;
    const hasSave = hasAnySavedProgress();
    const starter = this.hud.rosterMode === 'pure' && !hasSave ? PURE_STARTER : 'KiemTu';
    await this.avatar.spawnPlayerAvatar(starter);
    this.warmup.primeEffects();
    await this.hud.overlays.prime();

    this.mode = 'title';
    this.cameraRig.setAllowPointerLock(false);
    this.hud.showTitleScreen(hasSave, false, starter);

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  /**
   * Freezes the action briefly to sell an impact. `light` ones (elemental reactions, projectile hits)
   * are limited: several enemies hit in a row would otherwise hold the game frozen, which looks like lag.
   */
  hitStop(seconds: number, light = false): void {
    if (light && this.hitStopRest > 0) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
    this.hitStopRest = 0.6;
  }

  loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;
    this.renderer.info.reset();
    this.programKeeper.update();
    this.gamepad.update(dt);

    if (this.mode === 'title') {
      this.cameraControl.updateTitleScene(dt);
      return;
    }

    if (this.mode === 'playing' && this.world) {
      this.playTimeSeconds += dt;
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 30) {
        this.autoSaveTimer = 0;
        this.session.persistProgress();
      }
      // Hit-Stop & Cinematic Slow-Mo (Parry Assist / Execution Finisher)
      let simDt = dt;
      this.hitStopRest = Math.max(0, this.hitStopRest - dt);
      if (this.hitStopTimer > 0) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
        simDt = dt * 0.08;
      } else if (this.combatSlowMoTimer > 0) {
        this.combatSlowMoTimer = Math.max(0, this.combatSlowMoTimer - dt);
        simDt = dt * 0.34;
      }
      if (this.swapFuryTimer > 0) this.swapFuryTimer = Math.max(0, this.swapFuryTimer - dt);
      if (this.combatFocusTimer > 0) this.combatFocusTimer = Math.max(0, this.combatFocusTimer - dt);
      if (sharedStyleUniforms.uImpactPulse.value > 0.001) {
        sharedStyleUniforms.uImpactPulse.value = Math.max(0, sharedStyleUniforms.uImpactPulse.value - dt * 3.8);
      }

      this.progression.tickTribulation(dt, simDt);
      this.progression.payOwedFruits();
      this.combat.tickCombat(dt, simDt);
      this.locomotion.updateLocomotion(dt);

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

      this.worldTick.updateEnemies(dt, bossGateLocked);

      this.cameraControl.validateLockTarget();
      this.ultimates.update(simDt);
      this.projectiles.updateProjectiles(simDt);
      this.worldTick.updateHazardsAndPools(simDt);
      this.worldTick.updateLootPickups(simDt);

      this.worldTick.tickEnemyStatus(simDt);

      this.vfx.update(simDt, this.playerPos, (energyGain, mpGain) => {
        grantPartyElementalEnergy(this.partyRoster, this.player.classId, energyGain, mpGain);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpGain);
        this.audio.playOrbCollect();
      });
      this.worldTick.updateWorldAnimations(simDt);
      this.story.updateQuests(simDt);
      if (this.playerOutfitAccessory && typeof this.playerOutfitAccessory.userData.updateAccessory === 'function') {
        (this.playerOutfitAccessory.userData.updateAccessory as (t: number) => void)(this.elapsed);
      }
      this.cameraRig.update(this.playerPos, dt, this.playerVel, this.world.colliders);
      this.questWorld.placeBubbles(this.elapsed, this.camera);

      this.hudSync.refreshHud(dt, boss, playerInBossZone);
      this.guide.update(dt);

      this.audio.updateBgm(dt, playerInBossZone, this.world.isOpenWorld);
      this.render.renderScene();

      // Update lightweight FPS & Draw-Call telemetry every 0.4s (zero per-frame DOM cost)
      this.fpsAccumTime += dt;
      this.fpsAccumFrames += 1;
      if (this.fpsAccumTime >= 0.4) {
        const fps = Math.round(this.fpsAccumFrames / this.fpsAccumTime);
        this.hud.updatePerfBadge(fps, this.renderer.info.render.calls);
        this.fpsAccumTime = 0;
        this.fpsAccumFrames = 0;
      }
    }
  }
}
