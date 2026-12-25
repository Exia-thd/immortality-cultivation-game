import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import {
  evaluateParryAssist,
  getHeroCombatArchetype,
  resolveExecutionFinisher,
} from '../core/combatDepth';
import {
  computeDaoFruitBonuses,
  createTribulationTrial,
  DaoFruitDef,
  rollDaoFruitChoices,
  tickTribulationTrial,
  TribulationTrialState,
} from '../core/xianxiaBreakthrough';
import {
  buildDefaultSquadFor,
  CHARGE_MAX_SECONDS,
  computeChargedSkillRelease,
  createPartyRoster,
  ELEMENT_BADGES,
  evaluateChargeTier,
  grantPartyElementalEnergy,
  healActiveSquad,
  LMB_FINISHER_WIDE_CONFIG,
  resolveElementalReaction,
  RMB_HEAVY_CLEAVE_CONFIG,
  swapActivePartyMember,
  syncPartyStatsToProgression,
  tickPartyOffField,
} from '../core/genshinMechanics';
import {
  AttackSignalKind,
  buyPillFromElder,
  calculateDamage,
  computePlayerAttack,
  computePlayerDefense,
  createInitialPlayerState,
  cycleBladeForm,
  gainBladeSpirit,
  grantXp,
  PARRY_GUARD_BREAK_COOLDOWN,
  PARRY_WHIFF_COOLDOWN,
  PARRY_WINDOW_SECONDS,
  performBreakthrough,
  resolveDefenseOutcome,
  resolvePlungeImpact,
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
import { createInitialQuestState, onTalkToElder } from '../core/questSystem';
import { applyDungeonRunEvent } from '../core/quest/dungeonRun';
import { GameEventBus } from '../core/quest/eventBus';
import type { StateAction } from '../core/quest/dialogue';
import {
  createNewGameProgress,
  deleteSaveSlot,
  exportSaveSlotJson,
  getLastUsedSaveSlot,
  hasAnySavedProgress,
  importSaveSlotJson,
  listSaveSlots,
  loadFromLocalStorage,
  loadProgressFromSlot,
  saveProgressToSlot,
} from '../core/saveSystem';
import { getLanguage, initLanguage, setLanguage, toggleLanguage, tr } from '../core/i18n';
import {
  cloneWardrobeState,
  createInitialWardrobeState,
  getOutfitById,
  isOutfitUnlocked,
  OutfitWardrobeState,
  unlockOutfit,
} from '../core/outfitCatalog';
import {
  cloneSkillForgeState,
  createInitialSkillForgeState,
  fuseSkills,
  FusionIngredientRef,
  getActiveExtraSkillInfo,
  getHeroSkillLevel,
  getScaledSkillStats,
  ImmortalScrollDef,
  ImmortalScrollId,
  SkillForgeState,
  SkillSlotKey,
  unlockImmortalScroll,
  upgradeHeroSkill,
} from '../core/skillForge';
import {
  BLADE_FORMS,
  ChargeTier,
  DIFFICULTIES,
  DifficultyId,
  ElementType,
  ENEMY_ARCHETYPES,
  HERO_CLASSES,
  HeroClassId,
  PartyMemberState,
  PlayerState,
  QuestState,
  REALMS,
  SaveDataV3,
  SaveSlotId,
} from '../core/types';
import { CharacterAnimator } from '../engine/animator';
import {
  AssetLibrary,
  CharacterModelKey,
  getZoneSceneryKeys,
  getZoneTerrainPbrKey,
  SceneryModelKey,
} from '../engine/assetLoader';
import { SynthAudio } from '../engine/audioSystem';
import { CameraControlMode, CameraSensitivityPreset, ThirdPersonCameraRig } from '../engine/cameraRig';
import { HengdaoWeapon } from '../engine/hengdaoWeapon';
import { applyOutfitStylingToCharacter } from '../engine/outfitApplier';
import {
  createContactShadowMesh,
  createEnergyShieldMaterial,
  createGenshinColorGradePass,
  sharedStyleUniforms,
} from '../engine/stylizedShaders';
import { VfxSystem } from '../engine/vfxSystem';
import { buildOpenZone } from '../engine/openWorldBuilder';
import {
  buildDungeonWorld,
  ElderInstance,
  GraphicsQualityPreset,
  TimeOfDayMode,
  WaypointInstance,
  WorldBuildResult,
  ZonePortalInstance,
} from '../engine/worldBuilder';
import { EnemyEntity, EnemyManager } from './enemyController';
import { HudManager } from '../ui/hudManager';
import { QuestUi } from '../ui/questUi';
import { ITEMS, rollEnemyDrops } from '../data/quests/items';
import { COMPANION_REWARD_HERO, ESCORT_QUEST_ID } from '../data/quests/quests';
import { QuestOrchestrator } from './questOrchestrator';
import { getZoneNpcModelKeys, QuestWorld } from './questWorld';

export class GameApp {
  private readonly renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private gtaoPass: GTAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private colorGradePass: ShaderPass | null = null;
  private smaaPass: SMAAPass | null = null;
  private combatSlowMoTimer = 0;
  private swapFuryTimer = 0;
  private combatFocusTimer = 0;
  private ownedDaoFruits: string[] = [];
  private tribulation: TribulationTrialState | null = null;
  private readonly playerFillLight: THREE.PointLight;
  private readonly pooledTorchLights: [THREE.PointLight, THREE.PointLight];
  private readonly scene: THREE.Scene;
  private readonly fallbackEnvMap: THREE.Texture;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraRig: ThirdPersonCameraRig;
  private readonly assets = new AssetLibrary();
  private readonly audio = new SynthAudio();
  private readonly vfx: VfxSystem;
  private readonly enemies: EnemyManager;
  private readonly hud: HudManager;

  private readonly bus = new GameEventBus();
  private readonly quests: QuestOrchestrator;
  private readonly questWorld: QuestWorld;
  private readonly questUi: QuestUi;
  private questTickTimer = 0;
  private skillHitWindow = 0;

  private world: WorldBuildResult | null = null;
  private player: PlayerState = createInitialPlayerState('KiemTu', 'tu_la');
  private quest: QuestState = createInitialQuestState();

  private playerRoot: THREE.Group | null = null;
  private playerVisualTilt: THREE.Group | null = null;
  private playerOutfitAccessory: THREE.Group | null = null;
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
  private waterVfxTimer = 0;
  private waterToastCd = 0;
  private bufferedAction: { kind: 'basic' | 'vertical' | 's1' | 's2' | 's3'; ttl: number } | null = null;

  private mode: 'loading' | 'title' | 'playing' = 'loading';
  private readonly keys = new Set<string>();

  private basicCd = 0;
  private verticalCd = 0;
  private plungeLightningCd = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private skillCds: [number, number, number] = [0, 0, 0];
  private ultCd = 0;
  private chargeCd = 0;
  private extraSkillCd = 0;
  private skillForge: SkillForgeState = createInitialSkillForgeState();
  private wardrobe: OutfitWardrobeState = createInitialWardrobeState();
  private chargeActive = false;
  private chargeElapsed = 0;
  private chargeLastTier: ChargeTier = 0;
  private chargeVfxTick = 0;
  private chargeAuraRing: THREE.Mesh | null = null;
  private lmbHolding = false;
  private lmbChargeAttempted = false;
  private lmbDownTime = 0;
  private hitStopTimer = 0;
  private partyRoster: Record<HeroClassId, PartyMemberState> = createPartyRoster(this.player);
  private activeSquad: HeroClassId[] = buildDefaultSquadFor('KiemTu');
  private partySwapCd = 0;
  private isSwappingParty = false;
  private currentSaveSlot: SaveSlotId = getLastUsedSaveSlot();
  private playTimeSeconds = 0;
  private autoSaveTimer = 0;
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
  private dodgeWindowTimer = 0;
  private perfectDodgeCd = 0;
  private parryTimer = 0;
  private parryCd = 0;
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
  private heroSelectReturnState: {
    pos: THREE.Vector3;
    yaw: number;
    originalClassId: HeroClassId;
    qinggong: QinggongState;
  } | null = null;
  private graphicsQuality: GraphicsQualityPreset = 'balanced';
  private deathModalTimer: number | null = null;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private hudAccumTime = 1;
  private minimapAccumTime = 1;
  private sanctuaryPristine = false;
  private previewDebounceTimer: number | null = null;
  private avatarSpawnSeq = 0;
  private previewLoadChain: Promise<void> = Promise.resolve();
  private activeZoneCharKeys = new Set<CharacterModelKey>();
  private footstepTimer = 0;

  constructor(private readonly canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.debug.checkShaderErrors = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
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

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 2200);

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
        this.requestPreviewClass(id);
      },
      onStartNewGame: (id, diff) => {
        void this.startNewGame(id, diff);
      },
      onContinueGame: () => {
        void this.continueSavedGame();
      },
      onTriggerRmbSlash: () => this.queueOrVerticalAttack(),
      onTriggerSkill: (slot) => this.queueOrCastSkill(slot),
      onTriggerUltimate: () => this.castHeroUltimate(),
      onTriggerExtraSkill: () => this.castExtraSkill(),
      onStartChargeSkill: () => this.startChargeSkill(),
      onReleaseChargeSkill: () => this.releaseChargeSkill(),
      onSwapPartyMember: (id) => {
        void this.quickSwapParty(id);
      },
      onTransformBlade: () => this.tryTransformBlade(),
      onTriggerParry: () => this.tryParry(),
      onTriggerPill: () => this.tryUsePill(),
      onToggleMute: () => this.audio.toggleMute(),
      onToggleBgm: () => this.audio.toggleBgm(),
      onOpenElderModal: () => this.openElderDialog(),
      onOpenMapCompass: () => this.openMapCompass(),
      onOpenSquadModal: () => this.openSquadModal(),
      onOpenQuestLog: () => this.openQuestLog(),
      onOpenSkillForgeModal: () => this.openSkillForgeModal(),
      onOpenWardrobeModal: () => this.openWardrobeModal(),
      onEquipOutfit: (outfitId) => {
        void this.handleEquipOutfit(outfitId);
      },
      onUnlockAllOutfits: () => this.handleUnlockAllOutfits(),
      onToggleLanguage: () => this.handleToggleLanguage(),
      onSetLanguage: (lang) => this.handleSetLanguage(lang),
      onOpenSaveModal: () => this.openSaveModal(),
      onUpgradeHeroSkill: (heroId, slot) => this.handleUpgradeHeroSkill(heroId, slot),
      onUnlockScroll: (scrollId) => this.handleUnlockScroll(scrollId),
      onEquipScroll: (scrollId) => this.handleEquipScroll(scrollId),
      onFuseSkills: (sourceA, sourceB) => this.handleFuseSkills(sourceA, sourceB),
      onEquipFusedSkill: (fusedId) => this.handleEquipFusedSkill(fusedId),
      onDeleteFusedSkill: (fusedId) => this.handleDeleteFusedSkill(fusedId),
      onSetSquadSlot: (slotIdx, heroId) => {
        void this.setSquadSlot(slotIdx, heroId);
      },
      onLoadCustomVrm: (heroId, buffer, fileName) => {
        void this.handleLoadCustomVrm(heroId, buffer, fileName);
      },
      onRestoreDefaultVrm: (heroId) => {
        void this.handleRestoreDefaultVrm(heroId);
      },
      onSaveToSlot: (slot) => this.handleSaveToSlot(slot),
      onLoadFromSlot: (slot) => {
        void this.handleLoadFromSlot(slot);
      },
      onDeleteSaveSlot: (slot) => this.handleDeleteSaveSlot(slot),
      onExportSaveSlot: (slot) => this.handleExportSaveSlot(slot),
      onImportSaveSlot: (slot, jsonText) => this.handleImportSaveSlot(slot, jsonText),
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
          void this.teleportToLocalWaypoint(localWp);
          return;
        }
        const zoneRaw = wpId.replace(/^wp-/, '').replace(/-p\d+$/, '');
        const zoneId: OpenWorldRegionId = isValidZoneId(zoneRaw) ? zoneRaw : 'sanctuary';
        void this.enterOpenZone(zoneId, diff);
      },
      onCycleTimeOfDay: () => this.cycleTimeOfDay(),
      onCycleSensitivity: () => this.cycleCameraSensitivity(),
      onToggleCameraControlMode: () => this.toggleCameraControlMode(),
      onToggleGraphicsQuality: () => this.toggleGraphicsQuality(),
      onElderBreakthrough: () => this.handleBreakthrough(),
      onElderBuyPill: () => this.handleBuyPill(),
      onElderSwitchClass: (id) => {
        void this.handleSwitchClass(id);
      },
      onCloseModal: () => this.closeModalAndResume(true),
      onRespawn: () => {
        void this.respawnAtHub();
      },
      onReturnTitle: () => {
        void this.returnToTitle();
      },
      onConfirmInPlaceHeroSwitch: (classId) => {
        void this.confirmInPlaceHeroSwitch(classId);
      },
      onCancelInPlaceHeroSwitch: () => {
        void this.cancelInPlaceHeroSwitch();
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
      grantBasics: (r) => this.grantQuestBasics(r),
      onProgressChanged: () => this.hud.setLockedInputs(this.quests.lockedInputs()),
      onAction: (a) => this.handleDialogueAction(a),
    });
    this.questWorld = new QuestWorld(this.scene, this.assets, this.quests, {
      onTalk: (npc) => {
        this.bus.emit({ type: 'npc:talked', npcId: npc.id });
        this.openDialogue(npc.dialogueId);
      },
      onGatherHerb: (pos) => {
        this.playerAnimator?.playOnce('interact', 0.35, 1.4);
        this.audio.playCoinPickup();
        this.vfx.spawnBurst(pos.clone().setY(pos.y + 0.5), 0x4ade80, 10);
        this.quests.collectItem('linh_thao', 1, this.bus);
      },
      onEscortArrived: () => {
        this.bus.emit({ type: 'signal', key: 'escort:arrived', count: 1 });
        this.persistProgress();
      },
      onEscortLost: () => {
        this.quests.fail(ESCORT_QUEST_ID);
        this.hud.showToast(tr('Tiểu Minh bị thương, đã chạy về sơn môn.', 'Xiao Ming was hurt and ran back to the gate.'));
      },
    });
    this.questUi = new QuestUi(uiLayer, this.hud, this.quests, () => this.closeModalAndResume(true));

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
    this.applyGraphicsQuality(false);
    this.hud.setSensitivityLabel(this.cameraRig.sensitivity);
    this.hud.setCameraControlModeLabel(this.cameraRig.controlMode);
    this.hud.setGraphicsQualityLabel(this.graphicsQuality);
    this.cameraRig.onPointerLockChange((locked) => {
      this.hud.setPointerLocked(locked, this.cameraRig.controlMode);
    });

    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('beforeunload', () => {
      if (this.mode === 'playing') this.persistProgress();
    });
    this.bindInput();
  }

  private ensureUltraComposer(): void {
    if (this.composer) return;
    const dpr = this.renderer.getPixelRatio();
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const physW = Math.max(1, Math.floor(w * dpr));
    const physH = Math.max(1, Math.floor(h * dpr));

    // Standard non-MSAA HalfFloat HDR EffectComposer (avoids Intel UHD / ANGLE D3D11 MSAA-FBO + Bloom black-screen corruption!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    try {
      const gtaoW = Math.max(1, Math.floor(physW * 0.5));
      const gtaoH = Math.max(1, Math.floor(physH * 0.5));
      this.gtaoPass = new GTAOPass(this.scene, this.camera, gtaoW, gtaoH);
      this.gtaoPass.output = GTAOPass.OUTPUT.Default;
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.42,
        distanceExponent: 1.8,
        thickness: 1.0,
        scale: 1.0,
        samples: 6,
        distanceFallOff: 0.9,
        screenSpaceRadius: false,
      });
      this.gtaoPass.blendIntensity = 0.62;
      this.gtaoPass.enabled = this.graphicsQuality === 'ultra';
      this.composer.addPass(this.gtaoPass);
    } catch {
      this.gtaoPass = null;
    }

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(physW * 0.5)), Math.max(1, Math.floor(physH * 0.5))),
      0.22,
      0.48,
      0.94
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.colorGradePass = createGenshinColorGradePass();
    this.composer.addPass(this.colorGradePass);
    this.smaaPass = new SMAAPass(physW, physH);
    this.composer.addPass(this.smaaPass);
  }

  private renderScene(): void {
    if (this.graphicsQuality === 'ultra' || this.graphicsQuality === 'balanced') {
      this.ensureUltraComposer();
      if (this.gtaoPass) this.gtaoPass.enabled = this.graphicsQuality === 'ultra';
      this.composer!.render();
    } else {
      // Fast preset: Direct Native WebGL2 Hardware MSAA (zero post-processing FBO overhead!)
      this.renderer.render(this.scene, this.camera);
    }
  }

  private applyGraphicsQuality(showToast: boolean): void {
    const rawDpr = window.devicePixelRatio || 1;
    const targetDpr =
      this.graphicsQuality === 'ultra'
        ? Math.min(rawDpr, 1.35)
        : this.graphicsQuality === 'balanced'
          ? Math.min(rawDpr, 1.15)
          : 1.0;
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.shadowMap.enabled = this.graphicsQuality !== 'fast';
    if (this.graphicsQuality !== 'fast') {
      this.ensureUltraComposer();
      if (this.gtaoPass) this.gtaoPass.enabled = this.graphicsQuality === 'ultra';
    }
    this.handleResize();
    this.world?.setGraphicsQuality?.(this.graphicsQuality);
    this.hud.setGraphicsQualityLabel(this.graphicsQuality);

    if (showToast) {
      const msg: Record<GraphicsQualityPreset, string> = {
        fast: '⚡ Đồ họa: Mượt (1.4k cỏ · MSAA gốc · Tối đa FPS cho mọi máy)',
        balanced: '✨ Đồ họa: Realistic PBR (Shadow 2K · Filmic Bloom · 4.2k cỏ · 60 FPS)',
        ultra: '💎 Đồ họa: Cinematic Ultra (GTAO + Filmic Bloom + Shadow 2K + 7.5k cỏ · GPU rời)',
      };
      this.hud.showToast(msg[this.graphicsQuality]);
    }
  }

  private toggleGraphicsQuality(): GraphicsQualityPreset {
    const order: GraphicsQualityPreset[] = ['balanced', 'ultra', 'fast'];
    this.graphicsQuality = order[(order.indexOf(this.graphicsQuality) + 1) % order.length];
    this.applyGraphicsQuality(true);
    try {
      localStorage.setItem('thanh-van-gfx-v2', this.graphicsQuality);
    } catch {
      // Ignore
    }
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
    this.scene.environmentIntensity = timeOfDay === 'night' ? 0.28 : timeOfDay === 'sunset' ? 0.50 : 0.62;
  }

  async init(): Promise<void> {
    await this.assets.preloadAll((loaded, total, key) => {
      this.hud.setLoadingProgress(loaded, total, key);
    });

    // Lightweight boot: ONLY load Central Sanctuary zone & its native mobs!
    await this.loadOpenZone('sanctuary', 'tu_la');
    this.sanctuaryPristine = true;
    await this.spawnPlayerAvatar('KiemTu');

    const hasSave = hasAnySavedProgress();
    this.mode = 'title';
    this.cameraRig.setAllowPointerLock(false);
    this.hud.showTitleScreen(hasSave);

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private handleResize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const dpr = this.renderer.getPixelRatio();
    const physW = Math.max(1, Math.floor(w * dpr));
    const physH = Math.max(1, Math.floor(h * dpr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.gtaoPass) {
      // Keep GTAO at crisp half-res (4x faster AO pass with smooth Poisson denoising!)
      this.gtaoPass.setSize(Math.max(1, Math.floor(physW * 0.5)), Math.max(1, Math.floor(physH * 0.5)));
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(1, Math.floor(physW * 0.5)), Math.max(1, Math.floor(physH * 0.5)));
    }
  }

  private bindInput(): void {
    const unlockAudioOnce = () => {
      this.audio.unlockAndStartBgm();
    };
    window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
    window.addEventListener('keydown', (e) => {
      this.audio.unlockAndStartBgm();
      const code = e.code;
      if (this.mode === 'title' && this.heroSelectReturnState && code === 'Escape') {
        e.preventDefault();
        void this.cancelInPlaceHeroSwitch();
        return;
      }
      if (this.mode !== 'playing') return;

      // Allow typing map numbers cleanly inside input fields!
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        if (code === 'Escape') this.hud.closeModal();
        return;
      }

      if (code === 'Escape') {
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.cameraRig.exitLock(true);
        return;
      }

      // Hold Alt to temporarily free cursor for UI buttons; releasing Alt re-arms auto-relock!
      if (code === 'AltLeft' || code === 'AltRight') {
        e.preventDefault();
        if (this.cameraRig.isLocked()) this.cameraRig.exitLock(true);
        return;
      }

      if (code === 'KeyB') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openElderDialog();
        return;
      }

      if (code === 'KeyM' || code === 'KeyN') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openMapCompass();
        return;
      }

      if (code === 'KeyU') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openSquadModal();
        return;
      }

      if (code === 'KeyK') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openSkillForgeModal();
        return;
      }

      if (code === 'KeyO') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openWardrobeModal();
        return;
      }

      if (code === 'KeyP') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openSaveModal();
        return;
      }

      if (code === 'KeyJ') {
        e.preventDefault();
        if (this.hud.isModalOpen()) this.closeModalAndResume(true);
        else this.openQuestLog();
        return;
      }

      if (this.questUi.isDialogueOpen()) {
        if (!e.repeat && this.questUi.handleDialogueKey(code)) e.preventDefault();
        return;
      }

      if (this.hud.isModalOpen() || this.isZoneLoading) return;

      // Native-game feel: pressing ANY movement/combat key after Alt+Tab immediately re-locks 360° camera!
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'Space' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'Digit1' ||
        code === 'Digit2' ||
        code === 'Digit3' ||
        code === 'Digit4' ||
        code === 'Digit5' ||
        code === 'KeyX' ||
        code === 'KeyF' ||
        code === 'KeyG'
      ) {
        this.cameraRig.tryAutoRelock();
      }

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
        if (!e.repeat) this.tryTransformBlade();
      } else if (code === 'Digit1') {
        if (!e.repeat) this.queueOrCastSkill(1);
      } else if (code === 'Digit2') {
        if (!e.repeat) this.queueOrCastSkill(2);
      } else if (code === 'Digit3') {
        if (!e.repeat) this.queueOrCastSkill(3);
      } else if (code === 'Digit4') {
        if (!e.repeat) this.castHeroUltimate();
      } else if (code === 'Digit5') {
        if (!e.repeat) this.startChargeSkill();
      } else if (code === 'KeyX') {
        if (!e.repeat) this.castExtraSkill();
      } else if (code === 'F1') {
        e.preventDefault();
        if (!e.repeat && this.activeSquad[0]) void this.quickSwapParty(this.activeSquad[0]);
      } else if (code === 'F2') {
        e.preventDefault();
        if (!e.repeat && this.activeSquad[1]) void this.quickSwapParty(this.activeSquad[1]);
      } else if (code === 'F3') {
        e.preventDefault();
        if (!e.repeat && this.activeSquad[2]) void this.quickSwapParty(this.activeSquad[2]);
      } else if (code === 'F4') {
        e.preventDefault();
        if (!e.repeat && this.activeSquad[3]) void this.quickSwapParty(this.activeSquad[3]);
      } else if (code === 'KeyZ') {
        if (!e.repeat) this.cycleQuickSwapParty();
      } else if (code === 'KeyQ') {
        if (!e.repeat) this.tryUsePill();
      } else if (code === 'KeyE') {
        if (!e.repeat) this.tryInteract();
      } else if (code === 'KeyF') {
        if (!e.repeat) this.tryParry();
      } else if (code === 'KeyY') {
        if (!e.repeat) this.toggleWeaponMount();
      } else if (code === 'KeyV') {
        if (!e.repeat) this.toggleTargetLock();
      } else if (code === 'KeyC') {
        if (!e.repeat) this.cameraRig.recenterBehind(this.playerYaw);
      } else if (code === 'KeyT') {
        if (!e.repeat) this.cycleTimeOfDay();
      } else if (code === 'KeyH') {
        if (!e.repeat) {
          const hidden = this.hud.toggleHudVisibility();
          this.hud.showToast(hidden ? '👁️ Đã ẩn giao diện — nhấn [H] để hiện lại' : '👁️ Đã hiện giao diện Minimalist');
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Digit5' && this.chargeActive) {
        this.releaseChargeSkill();
      }
      if ((e.code === 'AltLeft' || e.code === 'AltRight') && this.mode === 'playing' && !this.hud.isModalOpen()) {
        this.cameraRig.markPendingRelock();
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.lmbHolding = false;
      this.lmbChargeAttempted = false;
      if (this.chargeActive) this.cancelChargeSkill(true);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.keys.clear();
        this.lmbHolding = false;
        this.lmbChargeAttempted = false;
        if (this.chargeActive) this.cancelChargeSkill(true);
      } else if (this.mode === 'playing' && !this.hud.isModalOpen()) {
        this.cameraRig.markPendingRelock();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2 && this.mode === 'playing' && !this.hud.isModalOpen() && !this.isZoneLoading) {
        if (this.cameraRig.controlMode === 'rmb_orbit' && !this.cameraRig.wasRmbDragged()) {
          this.queueOrVerticalAttack();
        }
      }
      if (e.button === 0) {
        this.lmbChargeAttempted = false;
        if (this.chargeActive && this.lmbHolding) {
          this.lmbHolding = false;
          this.releaseChargeSkill();
        } else if (this.lmbHolding) {
          this.lmbHolding = false;
          if (this.mode === 'playing' && !this.hud.isModalOpen() && !this.isZoneLoading) {
            this.queueOrBasicAttack();
          }
        }
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode !== 'playing' || this.hud.isModalOpen() || this.isZoneLoading) return;
      if (e.button === 1) {
        e.preventDefault();
        this.toggleTargetLock();
        return;
      }
      if (e.button === 2 && this.cameraRig.isLocked()) {
        // Naraka Right-Click = Vertical Heavy Cleave (Chém Dọc)! Shift handles Dodge!
        e.preventDefault();
        this.queueOrVerticalAttack();
        return;
      }
      if (e.button === 0) {
        if (this.cameraRig.controlMode === 'auto_lock' && !this.cameraRig.isLocked()) {
          this.cameraRig.requestLock();
          return;
        }
        // In the air: instant Aerial Plunge Slam! On ground: tap = Combo, hold >0.28s = 3-Tier Charged Skill!
        if (this.qinggong.mode !== 'ground') {
          this.queueOrBasicAttack();
        } else {
          this.lmbHolding = true;
          this.lmbChargeAttempted = false;
          this.lmbDownTime = performance.now();
        }
      }
    });
  }

  private handleJumpOrSoarKey(): void {
    if (this.player.hp <= 0 || !this.world) return;
    this.playerAnimator?.cancelOneShot();
    this.dashTimer = 0;

    const res = triggerJumpOrSoar(this.qinggong);
    if (res.action === 'water_leap') {
      this.playerAnimator?.playOnce('jump', 0.44, 1.38, 0.05);
      const wY = this.world.waterLevel ?? this.playerPos.y;
      const isLava = this.world.liquidStyle === 'lava';
      this.audio.playWaterSplash(0.68);
      this.vfx.spawnWaterSplash(this.playerPos.x, wY, this.playerPos.z, 0.72, isLava);
      this.vfx.spawnWaterStepLotus(this.playerPos.x, wY, this.playerPos.z, isLava);
    } else if (res.action === 'jump1') {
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
    if (this.player.hp <= 0 || !this.world || !this.quests.requireInput('mastery')) return;
    this.playerAnimator?.cancelOneShot();
    this.dashTimer = 0;

    const wasOnWater = this.qinggong.mode === 'swim' || this.qinggong.mode === 'water_run';
    const res = toggleQinggongSoar(this.qinggong);
    if (res.started) {
      this.audio.playGateOpen();
      if (wasOnWater && this.world.waterLevel !== undefined) {
        const isLava = this.world.liquidStyle === 'lava';
        this.audio.playWaterSplash(0.85);
        this.vfx.spawnWaterSplash(this.playerPos.x, this.world.waterLevel, this.playerPos.z, 0.92, isLava);
        this.vfx.spawnWaterStepLotus(this.playerPos.x, this.world.waterLevel, this.playerPos.z, isLava);
      }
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

  private toggleCameraControlMode(): CameraControlMode {
    const mode = this.cameraRig.toggleControlMode();
    this.hud.setCameraControlModeLabel(mode);
    this.hud.setPointerLocked(this.cameraRig.isLocked(), mode);
    try {
      localStorage.setItem('thanh-van-cam-mode-v1', mode);
    } catch {
      // Ignore storage errors
    }
    this.hud.showToast(
      mode === 'rmb_orbit'
        ? '🖱️ Chuột Tự Do (2 Màn Hình): Giữ Chuột Phải xoay 360° · Nhấp Chuột Phải Chém Dọc Đường Dài (CD 3.5s) · Chuột Trái Combo 5 (Nhát 5 Rộng)'
        : '🖱️ Tự Khóa 360°: Chuột Trái Combo 5 (Nhát 5 Rộng) · Chuột Phải Chém Dọc Đường Dài (CD 3.5s) · [Shift] Né · [F] Đỡ Đòn Xanh!'
    );
    return mode;
  }

  private closeModalAndResume(relock = true): void {
    this.hud.closeModal();
    if (relock && this.mode === 'playing' && this.cameraRig.controlMode === 'auto_lock') {
      this.cameraRig.markPendingRelock();
      this.cameraRig.requestLock();
    }
  }

  private toggleTargetLock(): void {
    if (!this.quests.requireInput('mastery')) return;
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

  /**
   * Ensures WebView2/Chromium commits & paints the freshly updated Loading Screen DOM
   * onto the swapchain BEFORE any heavy synchronous Three.js world creation runs.
   */
  private waitForOverlayPaint(): Promise<void> {
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.setTimeout(resolve, 18);
        });
      });
    });
  }

  private async loadOpenZone(
    zoneId: OpenWorldRegionId,
    difficulty: DifficultyId,
    arrivalPos?: { x: number; z: number }
  ): Promise<void> {
    this.isZoneLoading = true;
    const zoneInfo = getOpenWorldRegion(zoneId);
    const showOverlay = this.mode !== 'loading';
    if (showOverlay) {
      this.keys.clear();
      this.cameraRig.exitLock();
      this.hud.showZoneTransition(
        zoneInfo.name,
        zoneInfo.subtitle,
        `TRUYỀN TỐNG ĐẠI THẾ GIỚI · ${DIFFICULTIES[difficulty].label}`
      );
      this.hud.setZoneTransitionProgress(8, 'Đang mở truyền tống trận...');
      await this.waitForOverlayPaint();
    }

    try {
      const blueprint = generateOpenZoneBlueprint(zoneId, difficulty);

      // Progressive Zone Streaming ("Load Map Từ Từ"):
      // Load ONLY Elders + Terrain PBR + staggered Scenery upfront! Distant 2km monsters & Bosses
      // stream in silently 1-per-frame as the player explores within 120m -> instant smooth map switches!
      const elderChars: CharacterModelKey[] = [
        ...blueprint.elders.map((el) => el.modelKey),
        ...getZoneNpcModelKeys(zoneId),
      ];
      const pbrKey = getZoneTerrainPbrKey(zoneId);
      const sceneryKeys = getZoneSceneryKeys(zoneId);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(18, 'Đang nạp địa hình & bầu trời HDRI...');
        await this.waitForOverlayPaint();
      }
      await Promise.all([
        this.assets.ensureCharactersLoaded(elderChars),
        this.assets.loadTerrainPbrSet(pbrKey, 28),
        this.assets.loadTerrainPbrSet('stone_tiles_02', 12),
        this.assets.loadTerrainPbrSet('mossy_rock', 6),
        this.assets.loadTerrainPbrSet('cobblestone_pavement', 6),
        this.assets.loadHdriEnvironment(this.timeOfDay, this.renderer),
      ]);
      if (showOverlay) {
        this.hud.setZoneTransitionProgress(34, 'Đang chuẩn bị kiến trúc & rừng cây...');
        await this.waitForOverlayPaint();
      }

      await this.assets.ensureSceneryLoaded(sceneryKeys, (done, total) => {
        if (!showOverlay) return;
        const pct = 35 + Math.round((done / Math.max(1, total)) * 42);
        this.hud.setZoneTransitionProgress(pct, `Đang nạp kiến trúc & rừng cây (${done}/${total})...`);
      });

      this.activeZoneCharKeys = new Set<CharacterModelKey>(elderChars);
      const keepChars = new Set<CharacterModelKey>(elderChars);
      keepChars.add(HERO_CLASSES[this.player.classId].modelKey);
      this.assets.trimCharacterCache(keepChars, 8);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(82, 'Đang khởi tạo địa hình 2.000m × 2.000m & hệ va chạm 3D...');
        await this.waitForOverlayPaint();
      }

      this.lockedEnemy = null;
      this.activeThunderStorms.length = 0;
      this.cancelChargeSkill(true);
      this.cameraRig.setLockTarget(null);
      this.cameraRig.clearOccluders();
      if (this.world) {
        this.world.dispose();
        this.world = null;
      }
      this.vfx.clearTransientForMapChange();

      this.unlockedWaypoints.add(`wp-${zoneId}`);
      this.world = buildOpenZone(this.scene, this.assets, blueprint, this.unlockedWaypoints);
      this.questWorld.build(this.world, zoneId);
      this.world.setGraphicsQuality?.(this.graphicsQuality);
      await this.applyHdriSky(this.timeOfDay);
      this.vfx.setGroundHeightFn(this.world.getGroundHeight);
      this.enemies.setGroundHeightFn(this.world.getGroundHeight);
      // Keep camera smoothly ABOVE the water/lava surface when looking low while swimming!
      const camWaterFloor =
        this.world.liquidStyle && this.world.liquidStyle !== 'none' && this.world.waterLevel !== undefined
          ? this.world.waterLevel + 0.18
          : -Infinity;
      const worldGroundFn = this.world.getGroundHeight;
      this.cameraRig.setGroundHeightFn((cx, cz) => Math.max(worldGroundFn(cx, cz), camWaterFloor));
      this.cameraRig.setOccluders(this.world.occluderObjects);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(92, 'Đang đồng bộ cảnh quan & điểm đặt chân...');
        await this.waitForOverlayPaint();
      }

      // Queue all 15+ camps & bosses for smooth proximity streaming (0ms transition cost!)
      this.enemies.queueOpenWorldSpawns(blueprint.enemySpawns);

      const spawnX = arrivalPos ? arrivalPos.x : blueprint.playerSpawn.x;
      const spawnZ = arrivalPos ? arrivalPos.z : blueprint.playerSpawn.z;
      const spawnY = this.world.getGroundHeight(spawnX, spawnZ);

      // Build ONLY the immediate chunk around arrival point right now; outer chunks stream 1/frame!
      this.world.updateVisuals?.(this.elapsed, new THREE.Vector3(spawnX, spawnY, spawnZ));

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

      this.playerPos.set(spawnX, spawnY, spawnZ);
      this.playerVel.set(0, 0, 0);
      this.lungeVel.set(0, 0, 0);
      this.qinggong = createInitialQinggongState();
      // Face cleanly inward toward the center of the new 2,000m zone!
      const inwardYaw = Math.hypot(spawnX, spawnZ) > 5 ? Math.atan2(-spawnX, -spawnZ) : Math.PI;
      this.playerYaw = inwardYaw;
      if (this.playerRoot) {
        this.playerRoot.position.copy(this.playerPos);
        this.playerRoot.rotation.y = this.playerYaw;
      }
      this.cameraRig.recenterBehind(inwardYaw);
      this.cameraRig.snapTo(this.playerPos);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(100, 'Hoàn tất truyền tống!');
        this.renderer.render(this.scene, this.camera);
        await this.waitForOverlayPaint();
      }
    } finally {
      this.isZoneLoading = false;
      if (showOverlay) {
        this.hud.hideZoneTransition();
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
    this.hud.showToast(`🌍 Đã tiến vào ${zInfo.name} (${zInfo.recommendedLevel} · ${DIFFICULTIES[difficulty].label})!`);
    this.persistProgress();
  }

  private async teleportToLocalWaypoint(wp: WaypointInstance): Promise<void> {
    if (!this.world || this.isZoneLoading) return;
    this.isZoneLoading = true;
    this.hud.closeModal();
    this.keys.clear();
    this.cameraRig.exitLock();
    const zInfo = getOpenWorldRegion(this.currentZoneId);
    this.hud.showZoneTransition(wp.name, `${zInfo.name} · Điểm Truyền Tống`, 'DỊCH CHUYỂN TRUYỀN TỐNG TRẬN');
    this.hud.setZoneTransitionProgress(24, 'Đang mở linh trận dịch chuyển...');
    await this.waitForOverlayPaint();

    try {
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
      this.hud.setZoneTransitionProgress(74, 'Đang đồng bộ cảnh quan khu vực...');
      this.world.updateVisuals?.(this.elapsed, this.playerPos);
      await this.waitForOverlayPaint();

      this.player.hp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
      this.playerAnimator?.revive();
      this.vfx.spawnShockwave(this.playerPos, 4.4, 0x22d3ee, 0.6);
      this.audio.playGateOpen();
      this.hud.setZoneTransitionProgress(100, 'Hoàn tất dịch chuyển!');
      this.renderer.render(this.scene, this.camera);
      await this.waitForOverlayPaint();
      this.hud.showToast(`✨ Đã dịch chuyển nhanh tới ${wp.name}!`);
    } finally {
      this.isZoneLoading = false;
      this.hud.hideZoneTransition();
    }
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
    this.isZoneLoading = true;
    const safeMap = clampMapId(mapId);
    const blueprint = generateDungeonBlueprint(safeMap, difficulty);
    const showOverlay = this.mode !== 'loading';
    const envTag = blueprint.biome.environment === 'outdoor' ? '🏔️ Núi Rừng' : '🏛️ Cổ Điện';

    if (showOverlay) {
      this.keys.clear();
      this.cameraRig.exitLock();
      this.hud.showZoneTransition(
        `Bí Cảnh Tầng #${safeMap} · ${blueprint.biome.name}`,
        `${envTag} · ${blueprint.layoutName} (${blueprint.rooms.length} khu vực · ${blueprint.enemySpawns.length} yêu ma)`,
        `TRUYỀN TỐNG BÍ CẢNH · ${DIFFICULTIES[difficulty].label}`
      );
      this.hud.setZoneTransitionProgress(8, `Đang mở Truyền Tống Trận tới Tầng #${safeMap}...`);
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
      this.activeZoneCharKeys = new Set<CharacterModelKey>(neededChars);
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
        this.hud.setZoneTransitionProgress(14, 'Đang triệu hồi yêu ma & trưởng lão...');
        await this.waitForOverlayPaint();
      }
      await this.assets.ensureCharactersLoaded(neededChars, (done, total) => {
        if (!showOverlay) return;
        const pct = 14 + Math.round((done / Math.max(1, total)) * 32);
        this.hud.setZoneTransitionProgress(pct, `Đang triệu hồi yêu ma & trưởng lão (${done}/${total})...`);
      });

      await this.assets.ensureSceneryLoaded(sceneryBatch, (done, total) => {
        if (!showOverlay) return;
        const pct = 46 + Math.round((done / Math.max(1, total)) * 28);
        this.hud.setZoneTransitionProgress(pct, `Đang nạp cổ điện & cảnh quan (${done}/${total})...`);
      });

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(78, 'Đang nạp địa hình PBR & ánh sáng...');
        await this.waitForOverlayPaint();
      }
      await Promise.all([
        this.assets.loadTerrainPbrSet(getZoneTerrainPbrKey(mappedZone), 28),
        this.assets.loadTerrainPbrSet('cobblestone_pavement', 6),
      ]);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(85, `Đang kiến tạo không gian Bí Cảnh Tầng #${safeMap}...`);
        await this.waitForOverlayPaint();
      }

      // Cleanly dispose previous map, camera occluders, projectiles, telegraphs, pools, loot & enemies
      this.lockedEnemy = null;
      this.activeThunderStorms.length = 0;
      this.cancelChargeSkill(true);
      this.cameraRig.setLockTarget(null);
      this.cameraRig.clearOccluders();
      if (this.world) {
        this.world.dispose();
        this.world = null;
      }
      this.vfx.clearTransientForMapChange();

      this.world = buildDungeonWorld(this.scene, this.assets, blueprint);
      this.world.setGraphicsQuality?.(this.graphicsQuality);
      this.scene.environment = this.fallbackEnvMap;
      this.scene.environmentIntensity = 0.65;
      this.scene.backgroundBlurriness = 0;
      this.scene.backgroundIntensity = 1;
      this.vfx.setGroundHeightFn(this.world.getGroundHeight);
      this.enemies.setGroundHeightFn(this.world.getGroundHeight);
      // Keep camera smoothly ABOVE the water/lava surface when looking low while swimming!
      const camWaterFloor =
        this.world.liquidStyle && this.world.liquidStyle !== 'none' && this.world.waterLevel !== undefined
          ? this.world.waterLevel + 0.18
          : -Infinity;
      const worldGroundFn = this.world.getGroundHeight;
      this.cameraRig.setGroundHeightFn((cx, cz) => Math.max(worldGroundFn(cx, cz), camWaterFloor));
      this.cameraRig.setOccluders(this.world.occluderObjects);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(93, 'Đang bố trí yêu ma & ấn phong Ấn Trận...');
        await this.waitForOverlayPaint();
      }
      this.enemies.spawnAll(blueprint.enemySpawns);
      this.world.updateVisuals?.(this.elapsed, new THREE.Vector3(blueprint.playerSpawn.x, 0, blueprint.playerSpawn.z));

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
      if (this.playerRoot) {
        this.playerRoot.position.copy(this.playerPos);
        this.playerRoot.rotation.y = this.playerYaw;
      }
      this.cameraRig.yaw = 0;
      this.cameraRig.snapTo(this.playerPos);

      if (showOverlay) {
        this.hud.setZoneTransitionProgress(100, `Hoàn tất truyền tống tới Tầng #${safeMap}!`);
        this.renderer.render(this.scene, this.camera);
        await this.waitForOverlayPaint();
      }
    } finally {
      this.isZoneLoading = false;
      if (showOverlay) {
        this.hud.hideZoneTransition();
      }
    }
  }

  private async warpToMap(mapId: number, difficulty: DifficultyId): Promise<void> {
    if (this.isZoneLoading) return;
    const safeMap = clampMapId(mapId);
    this.hud.closeModal();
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
    this.persistProgress();
  }

  private openMapCompass(): void {
    if (!this.world || this.isZoneLoading) return;
    this.cameraRig.exitLock();
    this.hud.openMapCompassModal(
      this.player,
      this.world.blueprint,
      this.unlockedWaypoints,
      this.currentZoneId,
      this.world.waypoints,
      {
        playerPos: this.playerPos,
        playerYaw: this.playerYaw,
        chests: this.world.chests,
        shrines: this.world.shrines,
        elders: this.world.elders,
        questMarkers: this.world.isOpenWorld ? this.questWorld.getMarkers() : [],
      }
    );
  }

  /**
   * Debounced, serialized, race-free Title Screen hero preview switcher:
   * - Clicking rapidly across 10+ heroes ONLY loads the final hero you land on (zero parallel 30MB VRM pile-ups!)
   * - Automatically evicts previously previewed VRMs so RAM/VRAM never explodes!
   */
  private requestPreviewClass(classId: HeroClassId): void {
    const seq = ++this.avatarSpawnSeq;
    if (this.previewDebounceTimer !== null) {
      window.clearTimeout(this.previewDebounceTimer);
      this.previewDebounceTimer = null;
    }

    const cls = HERO_CLASSES[classId];
    const outfit = getOutfitById(this.wardrobe.equippedByHero[classId]);
    const activeModelKey = outfit ? outfit.baseModelKey : cls.modelKey;

    if (this.assets.isCharacterLoaded(activeModelKey)) {
      this.hud.hidePreviewLoading();
      void this.spawnPlayerAvatar(classId, seq, true);
      return;
    }

    // Show Xianxia 3D Summon Loading Card INSTANTLY and hide previous model so transition feels intentional & silky!
    this.hud.showPreviewLoading(classId);
    if (this.playerRoot) {
      this.playerRoot.visible = false;
    }

    this.previewDebounceTimer = window.setTimeout(() => {
      this.previewDebounceTimer = null;
      if (seq !== this.avatarSpawnSeq || this.mode !== 'title') return;

      this.previewLoadChain = this.previewLoadChain
        .catch(() => { })
        .then(async () => {
          if (seq !== this.avatarSpawnSeq || this.mode !== 'title') return;
          // Give WebView2 1 clean animation frame to paint the loading card before parsing GLB
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          if (seq !== this.avatarSpawnSeq || this.mode !== 'title') return;
          await this.spawnPlayerAvatar(classId, seq, true);
          if (seq === this.avatarSpawnSeq) {
            this.hud.hidePreviewLoading();
            this.vfx.spawnShockwave(this.playerPos, 2.2, 0x38bdf8, 0.35);
          }
        });
    }, 150);
  }

  private async spawnPlayerAvatar(classId: HeroClassId, expectedSeq?: number, previewIdleOnly = false): Promise<void> {
    const mySeq = expectedSeq ?? ++this.avatarSpawnSeq;
    if (expectedSeq === undefined && this.previewDebounceTimer !== null) {
      window.clearTimeout(this.previewDebounceTimer);
      this.previewDebounceTimer = null;
    }

    const cls = HERO_CLASSES[classId];
    const equippedOutfitId = this.wardrobe.equippedByHero[classId];
    const outfit = getOutfitById(equippedOutfitId);
    const activeModelKey = outfit ? outfit.baseModelKey : cls.modelKey;
    await this.assets.ensureCharactersLoaded([activeModelKey]);

    // Stale request guard: if user already clicked another hero or started the game, discard!
    if (mySeq !== this.avatarSpawnSeq) return;

    // Keep RAM/VRAM strictly bounded when previewing across all 24 VRM heroes!
    const keepKeys = new Set<CharacterModelKey>(this.activeZoneCharKeys);
    keepKeys.add(activeModelKey);
    this.assets.trimCharacterCache(keepKeys, this.mode === 'title' ? 7 : 8);

    if (this.hengdao) {
      this.hengdao.dispose();
      this.hengdao = null;
    }
    if (this.playerAuraRing) {
      this.playerAuraRing.geometry.dispose();
      (this.playerAuraRing.material as THREE.Material).dispose();
      this.playerAuraRing = null;
    }
    if (this.playerShieldMesh) {
      this.playerShieldMesh.geometry.dispose();
      (this.playerShieldMesh.material as THREE.Material).dispose();
      this.playerShieldMesh = null;
    }
    if (this.chargeAuraRing) {
      this.chargeAuraRing.geometry.dispose();
      (this.chargeAuraRing.material as THREE.Material).dispose();
      this.chargeAuraRing = null;
    }
    this.playerOutfitAccessory = null;
    if (this.playerRoot) {
      this.scene.remove(this.playerRoot);
    }

    const cloned = this.assets.cloneCharacter(activeModelKey, 1.74, previewIdleOnly);
    if (outfit) {
      this.playerOutfitAccessory = applyOutfitStylingToCharacter(cloned.model, cloned.backBone, outfit);
    }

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
      if (cloned.vrmSpec === 'vrm0') {
        // VRM 0.x J_Bip_R_Hand extends along +X (right in -Z-forward frame); seat hilt in palm pointing forward!
        grip.position.set(0.075 * invScale, -0.018 * invScale, 0);
        grip.rotation.set(-Math.PI * 0.5, 0, -Math.PI * 0.05);
      } else if (cloned.vrmSpec === 'vrm1') {
        // VRM 1.0 faces +Z directly: J_Bip_R_Hand extends along -X; seat hilt in palm pointing forward along +Z!
        grip.position.set(-0.075 * invScale, -0.018 * invScale, 0);
        grip.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.05);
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
      // Measure backBone's local +Z axis in pure character space (immune to world/title-screen yaw!):
      cloned.root.updateMatrixWorld(true);
      const rootWorldQ = new THREE.Quaternion();
      cloned.root.getWorldQuaternion(rootWorldQ);
      const backWorldQ = new THREE.Quaternion();
      cloned.backBone.getWorldQuaternion(backWorldQ);
      const backRelQ = rootWorldQ.invert().multiply(backWorldQ);
      const localZInChar = new THREE.Vector3(0, 0, 1).applyQuaternion(backRelQ);
      const usePositiveBackZ = localZInChar.z < 0;
      if (usePositiveBackZ) {
        // Local +Z = behind back, +X = right shoulder, +Y = up; +140° Z puts hilt up-right & blade down-left!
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

    // Subtle circular contact shadow under heroine's feet (auto-hides in air/water/GTAO Ultra so zero floating decal!)
    this.playerAuraRing = createContactShadowMesh(0.46, 0.34);
    outerRoot.add(this.playerAuraRing);

    this.playerShieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.32, 24, 18),
      createEnergyShieldMaterial(0xfbbf24)
    );
    this.playerShieldMesh.position.y = 1.05;
    this.playerShieldMesh.visible = false;
    outerRoot.add(this.playerShieldMesh);

    this.chargeAuraRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 32),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.chargeAuraRing.rotation.x = -Math.PI / 2;
    this.chargeAuraRing.position.y = 0.12;
    this.chargeAuraRing.visible = false;
    outerRoot.add(this.chargeAuraRing);
  }

  private persistProgress(slot: SaveSlotId = this.currentSaveSlot, showToast = false): void {
    const activeM = this.partyRoster[this.player.classId];
    if (activeM) {
      activeM.hp = this.player.hp;
      activeM.maxHp = this.player.maxHp;
      activeM.mp = this.player.mp;
      activeM.maxMp = this.player.maxMp;
      activeM.skillCds = [...this.skillCds] as [number, number, number];
      activeM.ultCd = this.ultCd;
      activeM.chargeCd = this.chargeCd;
    }
    this.currentSaveSlot = slot;
    saveProgressToSlot(slot, {
      player: this.player,
      quest: this.quest,
      position: {
        x: Number(this.playerPos.x.toFixed(2)),
        y: Number(this.playerPos.y.toFixed(2)),
        z: Number(this.playerPos.z.toFixed(2)),
        yaw: Number(this.playerYaw.toFixed(3)),
      },
      unlockedWaypoints: this.unlockedWaypoints,
      activeSquad: this.activeSquad,
      partyRoster: this.partyRoster,
      skillForge: this.skillForge,
      wardrobe: this.wardrobe,
      timeOfDay: this.timeOfDay,
      playTimeSeconds: this.playTimeSeconds,
      progress: this.quests.progress,
    });
    if (showToast) {
      this.audio.playCoinPickup();
      this.hud.showToast(`💾 Đã lưu tiến trình vào Ô Lưu #${slot}!`);
    }
  }

  private openSquadModal(): void {
    if (this.mode !== 'playing') return;
    this.cameraRig.exitLock(true);
    this.hud.openSquadModal(this.activeSquad, this.partyRoster, this.player.classId);
  }

  private openSkillForgeModal(): void {
    if (this.mode !== 'playing') return;
    this.cameraRig.exitLock(true);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad);
  }

  private openWardrobeModal(): void {
    if (this.mode !== 'playing') return;
    this.cameraRig.exitLock(true);
    this.hud.openWardrobeModal(this.player, this.wardrobe);
  }

  private async handleEquipOutfit(outfitId: string | null): Promise<void> {
    const hid = this.player.classId;
    if (!outfitId) {
      delete this.wardrobe.equippedByHero[hid];
      await this.spawnPlayerAvatar(hid);
      this.audio.playPartySwap();
      this.persistProgress();
      this.hud.refreshWardrobeModal(this.player, this.wardrobe);
      this.hud.showToast(tr(`↺ Đã khôi phục trang phục gốc cho ${HERO_CLASSES[hid].heroName}`, `↺ Restored default look for ${HERO_CLASSES[hid].heroName}`));
      return;
    }
    const def = getOutfitById(outfitId);
    if (!def) return;
    if (!isOutfitUnlocked(this.wardrobe, outfitId)) {
      const res = unlockOutfit(this.wardrobe, this.player.spiritStones, outfitId);
      if (!res.ok) {
        this.hud.showToast(`⚠️ ${getLanguage() === 'en' ? res.reasonEn : res.reasonVi}`);
        return;
      }
      this.player.spiritStones = res.remainingStones;
    }
    this.wardrobe.equippedByHero[hid] = outfitId;
    await this.spawnPlayerAvatar(hid);
    this.audio.playBreakthrough();
    this.vfx.spawnShockwave(this.playerPos, 3.6, def.primaryHex, 0.52);
    this.persistProgress();
    this.hud.refreshWardrobeModal(this.player, this.wardrobe);
    this.hud.showToast(
      tr(`👗 Đã mặc [${def.nameVi}] cho ${HERO_CLASSES[hid].heroName}!`, `👗 Equipped [${def.nameEn}] on ${HERO_CLASSES[hid].heroName}!`)
    );
  }

  private handleUnlockAllOutfits(): void {
    this.wardrobe.allUnlocked = true;
    this.audio.playBreakthrough();
    this.vfx.spawnShockwave(this.playerPos, 4.5, 0xf472b6, 0.6);
    this.persistProgress();
    this.hud.refreshWardrobeModal(this.player, this.wardrobe);
    this.hud.showToast(tr('🎁 Đã mở khóa toàn bộ 200 bộ Outfit miễn phí!', '🎁 Unlocked all 200 Outfits for free!'));
  }

  private handleToggleLanguage(): void {
    const next = toggleLanguage();
    this.hud.refreshLanguage(this.mode === 'playing' ? this.player.classId : undefined, this.skillForge, this.cameraRig.sensitivity, this.cameraRig.controlMode, this.graphicsQuality);
    this.hud.showToast(next === 'en' ? '🌐 Switched language to English' : '🌐 Đã chuyển ngôn ngữ sang Tiếng Việt');
  }

  private handleSetLanguage(lang: 'vi' | 'en'): void {
    setLanguage(lang);
    this.hud.refreshLanguage(this.mode === 'playing' ? this.player.classId : undefined, this.skillForge, this.cameraRig.sensitivity, this.cameraRig.controlMode, this.graphicsQuality);
    this.hud.showToast(lang === 'en' ? '🌐 Switched language to English' : '🌐 Đã chuyển ngôn ngữ sang Tiếng Việt');
  }

  private handleUpgradeHeroSkill(heroId: HeroClassId, slot: SkillSlotKey): void {
    const res = upgradeHeroSkill(this.skillForge, this.player.spiritStones, heroId, slot);
    if (!res.ok) {
      this.hud.showToast(`⚠️ ${res.reason}`);
      return;
    }
    this.player.spiritStones = res.remainingStones;
    this.audio.playBreakthrough();
    this.vfx.spawnShockwave(this.playerPos, 3.8, 0xfbbf24, 0.55);
    this.persistProgress();
    this.hud.rebuildHotbar(this.player.classId, this.skillForge);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad, 'upgrade');
    this.hud.showToast(`⬆️ Đã nâng kỹ năng lên Lv.${res.newLevel}! (${res.reason})`);
  }

  private handleUnlockScroll(scrollId: ImmortalScrollId): void {
    const res = unlockImmortalScroll(this.skillForge, this.player.spiritStones, scrollId);
    if (!res.ok) {
      this.hud.showToast(`⚠️ ${res.reason}`);
      return;
    }
    this.player.spiritStones = res.remainingStones;
    this.skillForge.equippedExtra = { kind: 'scroll', scrollId };
    this.audio.playBreakthrough();
    this.persistProgress();
    this.hud.rebuildHotbar(this.player.classId, this.skillForge);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad, 'scrolls');
    this.hud.showToast(`📜 ${res.reason} — Đã gắn vào phím [X]!`);
  }

  private handleEquipScroll(scrollId: ImmortalScrollId): void {
    if (!this.skillForge.unlockedScrolls.includes(scrollId)) return;
    this.skillForge.equippedExtra = { kind: 'scroll', scrollId };
    this.audio.playPartySwap();
    this.persistProgress();
    this.hud.rebuildHotbar(this.player.classId, this.skillForge);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad, 'scrolls');
    this.hud.showToast(`✨ Đã trang bị Bí Kíp lên phím [X]!`);
  }

  private handleFuseSkills(sourceA: FusionIngredientRef, sourceB: FusionIngredientRef): void {
    const fused = fuseSkills(sourceA, sourceB, this.skillForge);
    this.skillForge.fusedSkills.unshift(fused);
    if (this.skillForge.fusedSkills.length > 3) {
      this.skillForge.fusedSkills.pop();
    }
    this.skillForge.equippedExtra = { kind: 'fused', fusedId: fused.id };
    this.audio.playBreakthrough();
    this.vfx.spawnShockwave(this.playerPos, 4.6, fused.colorHex, 0.65);
    this.persistProgress();
    this.hud.rebuildHotbar(this.player.classId, this.skillForge);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad, 'fusion');
    this.hud.showToast(`🔥 Luyện thành công Hợp Kích [${fused.name}] — Đã gắn lên phím [X]!`);
  }

  private handleEquipFusedSkill(fusedId: string): void {
    const f = this.skillForge.fusedSkills.find((x) => x.id === fusedId);
    if (!f) return;
    this.skillForge.equippedExtra = { kind: 'fused', fusedId };
    this.audio.playPartySwap();
    this.persistProgress();
    this.hud.rebuildHotbar(this.player.classId, this.skillForge);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad, 'fusion');
    this.hud.showToast(`✨ Đã gắn Hợp Kích [${f.name}] lên phím [X]!`);
  }

  private handleDeleteFusedSkill(fusedId: string): void {
    this.skillForge.fusedSkills = this.skillForge.fusedSkills.filter((x) => x.id !== fusedId);
    if (this.skillForge.equippedExtra.kind === 'fused' && this.skillForge.equippedExtra.fusedId === fusedId) {
      this.skillForge.equippedExtra = { kind: 'scroll', scrollId: 'van_kiem_quy_tong' };
    }
    this.persistProgress();
    this.hud.rebuildHotbar(this.player.classId, this.skillForge);
    this.hud.openSkillForgeModal(this.player, this.skillForge, this.activeSquad, 'fusion');
  }

  private async setSquadSlot(slotIdx: number, heroId: HeroClassId): Promise<void> {
    if (slotIdx < 0 || slotIdx > 3 || !this.quests.requireHero(heroId)) return;
    const existingIdx = this.activeSquad.indexOf(heroId);
    if (existingIdx >= 0 && existingIdx !== slotIdx) {
      const tmp = this.activeSquad[slotIdx];
      this.activeSquad[slotIdx] = heroId;
      this.activeSquad[existingIdx] = tmp;
    } else {
      this.activeSquad[slotIdx] = heroId;
    }
    if (!this.activeSquad.includes(this.player.classId)) {
      await this.quickSwapParty(this.activeSquad[0]);
    }
    this.audio.playPartySwap();
    this.persistProgress();
    this.hud.openSquadModal(this.activeSquad, this.partyRoster, this.player.classId);
    this.hud.showToast(`👥 Đã xếp ${HERO_CLASSES[heroId].heroName} vào vị trí [F${slotIdx + 1}]!`);
  }

  private async handleLoadCustomVrm(heroId: HeroClassId, buffer: ArrayBuffer, fileName: string): Promise<void> {
    const hero = HERO_CLASSES[heroId];
    try {
      const spec = await this.assets.loadCustomVrmFromBuffer(hero.modelKey, buffer);
      if (this.player.classId === heroId) {
        await this.spawnPlayerAvatar(heroId);
      }
      this.audio.playBreakthrough();
      this.hud.showToast(`✨ Đã nạp ${fileName} (${spec.toUpperCase()}) cho ${hero.heroName}!`);
    } catch {
      this.hud.showToast('❌ File .vrm không hợp lệ hoặc bị lỗi cấu trúc!');
    }
  }

  private async handleRestoreDefaultVrm(heroId: HeroClassId): Promise<void> {
    const hero = HERO_CLASSES[heroId];
    if (this.assets.restoreDefaultVrm(hero.modelKey)) {
      if (this.player.classId === heroId) {
        await this.spawnPlayerAvatar(heroId);
      }
      this.hud.showToast(`↺ Đã khôi phục ngoại hình mặc định cho ${hero.heroName}.`);
    }
  }

  private openSaveModal(): void {
    this.cameraRig.exitLock();
    this.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, this.mode === 'playing');
  }

  private handleSaveToSlot(slot: SaveSlotId): void {
    if (this.mode !== 'playing') return;
    this.persistProgress(slot, true);
    this.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, true);
  }

  private async handleLoadFromSlot(slot: SaveSlotId): Promise<void> {
    const saved = loadProgressFromSlot(slot);
    if (!saved) {
      this.hud.showToast(`Ô Lưu #${slot} đang trống!`);
      return;
    }
    this.hud.closeModal();
    await this.applySavedData(saved);
  }

  private handleDeleteSaveSlot(slot: SaveSlotId): void {
    deleteSaveSlot(slot);
    this.hud.showToast(`🗑️ Đã xóa dữ liệu Ô Lưu #${slot}.`);
    this.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, this.mode === 'playing');
  }

  private handleExportSaveSlot(slot: SaveSlotId): void {
    const json = exportSaveSlotJson(slot);
    if (!json) {
      this.hud.showToast(`Ô Lưu #${slot} không có dữ liệu để xuất!`);
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thanh-van-save-slot-${slot}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.hud.showToast(`⬇️ Đã xuất file thanh-van-save-slot-${slot}.json!`);
  }

  private handleImportSaveSlot(slot: SaveSlotId, raw: string): void {
    const imported = importSaveSlotJson(raw, slot);
    if (!imported) {
      this.hud.showToast('❌ File JSON không hợp lệ — không thể nhập tiến trình!');
      return;
    }
    this.audio.playBreakthrough();
    this.hud.showToast(`⬆️ Đã nhập tiến trình vào Ô Lưu #${slot}! Bấm "📂 Tải" để vào game.`);
    this.hud.openSaveManagerModal(listSaveSlots(), this.currentSaveSlot, this.mode === 'playing');
  }

  private async applySavedData(saved: SaveDataV3): Promise<void> {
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
    this.playTimeSeconds = saved.playTimeSeconds ?? 0;
    this.timeOfDay = saved.timeOfDay ?? 'day';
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
    this.resetRunState();
    this.quests.load(saved.progress);
    this.quest = { ...saved.quest };
    this.unlockedWaypoints.clear();
    for (const w of saved.unlockedWaypoints) this.unlockedWaypoints.add(w);
    this.unlockedWaypoints.add('wp-sanctuary');

    this.activeSquad = saved.activeSquad.length > 0 ? [...saved.activeSquad] : buildDefaultSquadFor(this.player.classId);
    this.partyRoster = createPartyRoster(this.player);
    if (saved.partyRoster) {
      for (const [k, v] of Object.entries(saved.partyRoster)) {
        const cid = k as HeroClassId;
        if (this.partyRoster[cid] && v) {
          this.partyRoster[cid] = {
            ...this.partyRoster[cid],
            ...v,
            skillCds: [0, 0, 0],
            ultCd: 0,
            chargeCd: 0,
          };
        }
      }
    }
    this.skillCds = [0, 0, 0];
    this.ultCd = 0;
    this.chargeCd = 0;
    this.extraSkillCd = 0;
    this.skillForge = cloneSkillForgeState(saved.skillForge);
    this.wardrobe = cloneWardrobeState(saved.wardrobe);

    // Clamp legacy save coordinates cleanly inside the redesigned 1,040m Open World playable radius
    let safePos = saved.position ? { ...saved.position } : undefined;
    if (isSavedOpenWorld && safePos) {
      const dist = Math.hypot(safePos.x, safePos.z);
      if (dist > OPEN_ZONE_PLAYABLE_RADIUS - 24) {
        safePos = undefined;
      }
    }

    if (isSavedOpenWorld) {
      await this.loadOpenZone(
        savedZone,
        diff,
        safePos ? { x: safePos.x, z: safePos.z } : undefined
      );
    } else {
      await this.loadMapWorld(mapId, diff, mapId > 1);
    }
    if (safePos && this.world) {
      const gy = this.world.getGroundHeight(safePos.x, safePos.z);
      this.playerPos.set(safePos.x, Math.max(gy, safePos.y), safePos.z);
      this.playerYaw = safePos.yaw;
      this.cameraRig.recenterBehind(this.playerYaw);
      this.cameraRig.snapTo(this.playerPos);
    }
    await this.spawnPlayerAvatar(this.player.classId);
    this.sanctuaryPristine = false;
    this.hudAccumTime = 1;
    this.minimapAccumTime = 1;

    this.mode = 'playing';
    this.audio.unlockAndStartBgm();
    this.cameraRig.setAllowPointerLock(true);
    this.hud.showInGameHud(this.player.classId, this.skillForge);
    this.hud.showToast(
      `📂 Đã tải Ô Lưu #${saved.slot} · ${HERO_CLASSES[this.player.classId].heroName} (${REALMS[this.player.realmIndex].name} · Cấp ${this.player.level})!`
    );
  }

  private async startNewGame(classId: HeroClassId, difficulty: DifficultyId): Promise<void> {
    this.heroSelectReturnState = null;
    this.player = createInitialPlayerState(classId, difficulty);
    this.player.currentMapId = 0;
    this.player.currentZoneId = 'sanctuary';
    this.playTimeSeconds = 0;
    this.autoSaveTimer = 0;
    this.resetRunState();
    const lockedHeroes = classId === COMPANION_REWARD_HERO ? [] : [COMPANION_REWARD_HERO];
    this.quests.progress = createNewGameProgress(lockedHeroes);
    this.activeSquad = buildDefaultSquadFor(classId);
    this.partyRoster = createPartyRoster(this.player);
    this.skillCds = [0, 0, 0];
    this.ultCd = 0;
    this.chargeCd = 0;
    this.extraSkillCd = 0;
    this.skillForge = createInitialSkillForgeState();
    this.wardrobe = createInitialWardrobeState();
    if (!(this.sanctuaryPristine && this.world?.isOpenWorld && this.currentZoneId === 'sanctuary' && difficulty === 'tu_la')) {
      await this.loadOpenZone('sanctuary', difficulty);
    }
    this.sanctuaryPristine = false;
    this.hudAccumTime = 1;
    this.minimapAccumTime = 1;
    const startModelKey = HERO_CLASSES[classId].modelKey;
    if (!this.assets.isCharacterLoaded(startModelKey)) {
      this.hud.showPreviewLoading(classId);
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
    await this.spawnPlayerAvatar(classId);
    this.hud.hidePreviewLoading();

    this.mode = 'playing';
    this.audio.unlockAndStartBgm();
    this.cameraRig.setAllowPointerLock(true);
    this.hud.showInGameHud(classId, this.skillForge);
    this.quests.load(this.quests.progress);
    this.persistProgress();
  }

  /** Clears state that lives only for one playthrough, so it cannot leak into another save (B7). */
  private resetRunState(): void {
    this.ownedDaoFruits = [];
    this.tribulation = null;
    this.hud.updateDaoFruitStrip(this.ownedDaoFruits);
    this.hud.updateTribulationBanner(null);
  }

  private async continueSavedGame(): Promise<void> {
    const saved = loadFromLocalStorage();
    if (!saved) {
      await this.startNewGame('KiemTu', 'tu_la');
      return;
    }
    await this.applySavedData(saved);
  }

  private async returnToTitle(): Promise<void> {
    if (this.isZoneLoading) return;
    this.persistProgress();
    this.keys.clear();
    this.cameraRig.setAllowPointerLock(false);
    this.hud.closeModal();
    // Remember exact live in-game position, yaw, hero & qinggong state so selecting a hero swaps IN-PLACE!
    this.heroSelectReturnState = {
      pos: this.playerPos.clone(),
      yaw: this.playerYaw,
      originalClassId: this.player.classId,
      qinggong: { ...this.qinggong },
    };
    this.mode = 'title';
    this.playerVel.set(0, 0, 0);
    this.lungeVel.set(0, 0, 0);
    this.currentBankAngle = 0;
    this.currentFlightPitch = 0;
    if (this.playerVisualTilt) {
      this.playerVisualTilt.rotation.set(0, 0, 0);
    }
    this.hud.showTitleScreen(true, true, this.player.classId);
  }

  private async confirmInPlaceHeroSwitch(nextClassId: HeroClassId): Promise<void> {
    const saved = this.heroSelectReturnState;
    if (saved && !this.quests.requireHero(nextClassId)) return;
    this.heroSelectReturnState = null;
    if (!saved) {
      await this.startNewGame(nextClassId, this.player.difficulty);
      return;
    }

    const changed = this.player.classId !== nextClassId;
    if (changed) {
      switchHeroClass(this.player, nextClassId);
      if (!this.activeSquad.includes(nextClassId)) {
        this.activeSquad[0] = nextClassId;
      }
      syncPartyStatsToProgression(this.partyRoster, this.player, false);
    }

    this.playerPos.copy(saved.pos);
    this.playerYaw = saved.yaw;
    this.qinggong = { ...saved.qinggong };
    this.playerVel.set(0, 0, 0);
    this.lungeVel.set(0, 0, 0);

    const targetModelKey = HERO_CLASSES[nextClassId].modelKey;
    if (!this.assets.isCharacterLoaded(targetModelKey)) {
      this.hud.showPreviewLoading(nextClassId);
      await this.waitForOverlayPaint();
    }
    await this.spawnPlayerAvatar(nextClassId);
    this.hud.hidePreviewLoading();

    if (this.playerRoot) {
      this.playerRoot.position.copy(this.playerPos);
      this.playerRoot.rotation.y = this.playerYaw;
    }
    this.cameraRig.snapTo(this.playerPos);

    this.mode = 'playing';
    this.cameraRig.setAllowPointerLock(true);
    this.hud.showInGameHud(nextClassId, this.skillForge);
    this.hudAccumTime = 1;
    this.minimapAccumTime = 1;

    if (changed) {
      this.vfx.spawnShockwave(this.playerPos, 3.2, 0x38bdf8, 0.45);
      this.audio.playPartySwap();
      this.hud.showToast(`✨ Đã đổi sang ${HERO_CLASSES[nextClassId].heroName} ngay tại chỗ!`);
      this.persistProgress();
    }
  }

  private async cancelInPlaceHeroSwitch(): Promise<void> {
    const saved = this.heroSelectReturnState;
    if (!saved) return;
    await this.confirmInPlaceHeroSwitch(saved.originalClassId);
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
    this.chargeCd = 0;
    this.cancelChargeSkill(true);
    syncPartyStatsToProgression(this.partyRoster, this.player, true);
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
      // Keep warm anime face fill light gently positioned in front/above the heroine
      this.playerFillLight.position.set(
        this.playerPos.x + Math.sin(this.playerYaw) * 1.45,
        this.playerPos.y + 1.95,
        this.playerPos.z + Math.cos(this.playerYaw) * 1.45
      );
      this.playerFillLight.intensity = this.timeOfDay === 'night' ? 1.45 : this.timeOfDay === 'sunset' ? 1.2 : 0.95;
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
    this.persistProgress();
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
      this.audio.playDrawSword();
      this.hud.showToast('⚔️ Đã rút Trảm Yêu Hoành Đao ra tay!');
    } else {
      this.weaponDrawTimer = 0;
      this.attachHengdaoTo('back', true);
      this.audio.playDrawSword();
      this.hud.showToast('✨ Đã vắt Trảm Yêu Hoành Đao sau lưng!');
    }
  }

  private tryTransformBlade(): void {
    if (this.player.hp <= 0 || !this.quests.requireInput('ultimate')) return;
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

  private openQuestLog(): void {
    this.keys.clear();
    this.cameraRig.exitLock(true);
    this.questUi.openLog();
  }

  private openDialogue(dialogueId: string): void {
    const runner = this.quests.createDialogue(dialogueId);
    if (!runner) return;
    this.keys.clear();
    this.cameraRig.exitLock();
    this.questUi.openDialogue(runner);
    this.persistProgress();
  }

  private handleDialogueAction(action: StateAction): void {
    if (action.actionType === 'OpenShop') this.openElderDialog();
    else if (action.actionType === 'OpenBreakthrough') this.handleBreakthrough();
    else if (action.actionType === 'GiveReward' && action.key === 'spiritStones') {
      this.grantQuestBasics({ xp: 0, spiritStones: Number(action.value) || 0, pills: 0 });
    } else if (action.key === 'open_forge') this.openSkillForgeModal();
    else if (action.key === 'take_pill') this.player.pills = Math.max(0, this.player.pills - 1);
    else if (action.key === 'spawn_ambush') {
      const diff = DIFFICULTIES[this.player.difficulty];
      for (let i = 0; i < 3; i++) {
        const a = this.playerYaw + ((i - 1) * Math.PI) / 3;
        this.enemies.spawnQuickSummon(
          `ambush-${Math.round(this.elapsed * 1000)}-${i}`,
          'goblin',
          this.playerPos.x + Math.sin(a) * 9,
          this.playerPos.z + Math.cos(a) * 9,
          diff.hpMult,
          diff.atkMult
        );
      }
    }
  }

  private grantQuestBasics(r: { xp: number; spiritStones: number; pills: number }): void {
    this.player.spiritStones += r.spiritStones;
    this.player.pills += r.pills;
    if (r.xp > 0) this.grantPlayerXp(r.xp);
    const parts = [r.xp ? `+${r.xp} XP` : '', r.spiritStones ? `+${r.spiritStones} 💎` : '', r.pills ? `+${r.pills} 🧪` : ''];
    this.hud.showToast(parts.filter(Boolean).join(' · '));
  }

  private grantPlayerXp(amount: number): void {
    if (!grantXp(this.player, amount).leveledUp) return;
    syncPartyStatsToProgression(this.partyRoster, this.player, true);
    this.skillForge.skillPoints += 2;
    this.audio.playBreakthrough();
    this.vfx.spawnShockwave(this.playerPos, 4.2, 0xfbbf24, 0.65);
    this.hud.showToast(`THĂNG CẤP ${this.player.level}! +2 Điểm Tu Luyện Kỹ Năng [K]!`);
  }

  private get pillPrice(): number {
    return this.quests.hasFlag('herbalist_discount') ? 22 : 25;
  }

  /** Face-to-face talk. Outside the home zone elders only offer their services window. */
  private talkToElder(elder?: ElderInstance): void {
    this.bus.emit({ type: 'npc:talked', npcId: 'elder_thanh_van' });
    if (this.world?.isOpenWorld && this.currentZoneId === 'sanctuary') {
      elder?.animator.playOnce('cheer', 0.8, 1.15);
      this.openDialogue('elder_thanh_van');
    } else {
      this.openElderDialog(elder);
    }
  }

  private openElderDialog(spokenElder?: ElderInstance): void {
    this.cameraRig.exitLock();
    const res: { toast?: string } = this.world?.isOpenWorld ? {} : onTalkToElder(this.quest);
    const activeElder = spokenElder ?? this.world?.elders?.[0];
    if (res.toast) {
      this.hud.showToast(res.toast);
      (activeElder?.animator ?? this.world?.elder.animator)?.playOnce('cheer', 0.8, 1.15);
      this.persistProgress();
    }
    this.hud.openElderModal(
      this.player,
      this.quest,
      activeElder
        ? {
          name: activeElder.name,
          title: activeElder.title,
          gender: activeElder.gender,
          greeting: activeElder.greeting,
        }
        : undefined,
      this.pillPrice
    );
  }

  private handleBreakthrough(): void {
    // Phase 3: Launch playable Heavenly Tribulation (Độ Kiếp Thiên Lôi + Tâm Ma) instead of instant menu click!
    if (this.tribulation?.active) {
      this.hud.showToast('⚡ Đang trong Thiên Kiếp! Hãy né/đỡ Thiên Lôi và trảm Tâm Ma!');
      return;
    }
    const trialRes = createTribulationTrial(this.player, this.playerPos.x, this.playerPos.z);
    if (!trialRes.ok || !trialRes.trial) {
      this.hud.showToast(trialRes.reason);
      this.hud.openElderModal(this.player, this.quest, undefined, this.pillPrice);
      return;
    }
    this.tribulation = trialRes.trial;
    this.combatFocusTimer = Math.max(this.combatFocusTimer, 15);
    this.closeModalAndResume(true);
    this.audio.playBreakthrough();
    this.cameraRig.addShake(0.35);
    this.vfx.spawnShockwave(this.playerPos, 6.0, 0xa855f7, 0.85);
    this.hud.showToast(trialRes.reason);
    this.hud.updateTribulationBanner(this.tribulation);
  }

  private completeBreakthroughNow(): void {
    const outcome = performBreakthrough(this.player);
    this.hud.showToast(outcome.message);
    this.hud.updateTribulationBanner(null);
    if (outcome.success) {
      this.audio.playBreakthrough();
      const realm = REALMS[this.player.realmIndex];
      this.vfx.spawnShockwave(this.playerPos, 7.5, realm.auraColor, 0.9);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.3, 0)), realm.auraColor, 32);
      this.playerAnimator?.playOnce('cheer', 0.85, 1.15);
      this.cameraRig.addShake(0.38);
      sharedStyleUniforms.uImpactPulse.value = 0.9;
      syncPartyStatsToProgression(this.partyRoster, this.player, true);
      this.skillForge.skillPoints += 3;
      this.bus.emit({ type: 'realm:reached', realmIndex: this.player.realmIndex });
      this.persistProgress();
      this.hud.showToast(`🌟 VƯỢT KIẾP THÀNH CÔNG · ${realm.name.toUpperCase()}! (+3 Điểm Kỹ Năng & Ngộ Đạo Quả!)`);
      setTimeout(() => {
        if (this.mode === 'playing' && this.player.hp > 0) {
          this.promptDaoFruitChoice(`Độ Kiếp Thành Công · ${realm.name}`);
        }
      }, 950);
    }
  }

  /** Opens Hades-II style 3-Card Roguelite Dao Fruit Selection Modal & applies chosen build perk! */
  private promptDaoFruitChoice(sourceTitle: string): void {
    if (this.mode !== 'playing' || this.player.hp <= 0 || this.hud.isModalOpen()) return;
    const choices = rollDaoFruitChoices(this.ownedDaoFruits, 3);
    if (choices.length === 0) return;
    this.cameraRig.exitLock();
    this.hud.openDaoFruitModal(choices, sourceTitle, (picked: DaoFruitDef) => {
      this.ownedDaoFruits.push(picked.id);
      this.hud.updateDaoFruitStrip(this.ownedDaoFruits);
      this.audio.playBreakthrough();
      this.vfx.spawnShockwave(this.playerPos, 4.2, 0xfbbf24, 0.6);
      this.hud.showToast(`🍑 Đã lĩnh ngộ Đạo Quả: ${picked.icon} ${picked.name}!`);
      this.closeModalAndResume(true);
    });
  }

  private handleBuyPill(): void {
    const price = this.pillPrice;
    if (buyPillFromElder(this.player, price)) {
      this.audio.playChestOpen();
      this.hud.showToast(`Đã mua 1 Trúc Cơ Đan (-${price} Linh Thạch). Nhấn Q trong trận để hồi phục!`);
      this.persistProgress();
    } else {
      this.hud.showToast(`Không đủ ${price} Linh Thạch để mua Đan Dược!`);
    }
    this.hud.openElderModal(this.player, this.quest, undefined, this.pillPrice);
  }

  private async handleSwitchClass(next: HeroClassId): Promise<void> {
    if (this.player.classId === next || !this.quests.requireHero(next)) return;
    switchHeroClass(this.player, next);
    syncPartyStatsToProgression(this.partyRoster, this.player, false);
    await this.spawnPlayerAvatar(next);
    this.hud.rebuildHotbar(next, this.skillForge);
    this.vfx.spawnShockwave(this.playerPos, 3.0, 0x38bdf8, 0.45);
    this.audio.playCast();
    this.hud.showToast(`Đã chuyển tu luyện sang ${HERO_CLASSES[next].heroName} — ${HERO_CLASSES[next].title}!`);
    this.persistProgress();
    this.hud.openElderModal(this.player, this.quest, undefined, this.pillPrice);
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
    // When swimming, Shift smoothly triggers Lăng Ba Vi Bộ water-running instead of rolling underwater!
    if (this.qinggong.mode === 'swim') return;
    // Instant Dodge-Cancel: breaks out of ANY attack, charge-up, or recovery animation cleanly!
    if (this.chargeActive) {
      this.cancelChargeSkill(true);
      this.hud.showToast('💨 Né đòn hủy Tụ Lực (hoàn 100% MP & hồi chiêu)!');
    }
    this.playerAnimator?.cancelOneShot();
    this.bufferedAction = null;
    this.lungeVel.set(0, 0, 0);

    this.dashCd = 1.15;
    this.dashTimer = 0.28;
    this.invulnTimer = 0.46;
    this.dodgeWindowTimer = 0.36;
    this.parryTimer = 0;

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

  /**
   * Sekiro / Naraka Parry [F]:
   * - Parries BLUE attacks & enemy projectiles -> 0 dmg, stuns attacker 1.85s, counter-slash, resets CD!
   * - Trying to parry a RED Unblockable attack -> Guard Break (1.25x dmg); must Dodge [Shift / RMB]!
   */
  private tryParry(): void {
    if (this.parryCd > 0 || this.parryTimer > 0 || this.player.hp <= 0) return;
    if (this.qinggong.mode !== 'ground') return;
    if (!this.quests.requireInput('mastery')) return;

    if (this.chargeActive) {
      this.cancelChargeSkill(true);
    }
    this.playerAnimator?.cancelOneShot();
    this.bufferedAction = null;
    this.lungeVel.set(0, 0, 0);
    this.dashTimer = 0;

    this.drawWeaponToHand(2.6);
    this.parryTimer = PARRY_WINDOW_SECONDS;
    this.parryCd = PARRY_WHIFF_COOLDOWN;

    this.playerAnimator?.playOnce('castRaise', 0.36, 1.85, 0.04);
    this.audio.playParryRaise();
    this.vfx.spawnParryBarrier(this.playerPos, this.playerYaw, PARRY_WINDOW_SECONDS);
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
        if (this.plungeLightningCd <= 0) {
          this.vfx.spawnAirStepRing(this.playerPos, 0xfbbf24, 2.4);
          this.hud.spawnFloatingNumber(
            this.playerPos.clone().add(new THREE.Vector3(0, 2.1, 0)),
            '⚔️ KHÔNG TRUNG TRẢM!',
            '#fbbf24',
            18
          );
        } else {
          this.vfx.spawnAirStepRing(this.playerPos, 0x94a3b8, 1.5);
          this.hud.spawnFloatingNumber(
            this.playerPos.clone().add(new THREE.Vector3(0, 2.1, 0)),
            `⬇️ Đáp Nhanh (Sét hồi ${this.plungeLightningCd.toFixed(1)}s)`,
            '#94a3b8',
            15
          );
        }
        return;
      }
    }
    if (this.qinggong.mode === 'swim') {
      if (this.waterToastCd <= 0) {
        this.waterToastCd = 3.5;
        this.hud.showToast('🌊 Đang bơi — Nhấn [Space] nhảy lên hoặc giữ [Shift] Lăng Ba Vi Bộ để chiến đấu!');
      }
      return;
    }
    if (this.basicCd > 0 || this.dashTimer > 0) {
      this.bufferedAction = { kind: 'basic', ttl: 0.22 };
      return;
    }
    this.tryBasicAttack();
  }

  private queueOrVerticalAttack(): void {
    if (this.qinggong.mode === 'swim') return;
    if (this.world && this.qinggong.mode !== 'ground' && this.qinggong.mode !== 'water_run') {
      this.queueOrBasicAttack();
      return;
    }
    if (this.verticalCd > 0) {
      this.hud.pulseSkillError('rmb');
      return;
    }
    if (this.basicCd > 0 || this.dashTimer > 0) {
      this.bufferedAction = { kind: 'vertical', ttl: 0.24 };
      return;
    }
    this.tryVerticalAttack();
  }

  /** Right-Click Slow Heavy Vertical Long-Line Cleave (Phá Không Trường Trảm — 1 thick ~13m vertical line straight ahead + 3.5s CD!) */
  private tryVerticalAttack(): void {
    if (this.basicCd > 0 || this.verticalCd > 0 || this.player.hp <= 0) return;
    const cls = HERO_CLASSES[this.player.classId];
    const bladeCfg = BLADE_FORMS[this.player.bladeForm];
    const hasteMult = this.player.hasteTimer > 0 ? 0.72 : 1.0;
    const cfg = RMB_HEAVY_CLEAVE_CONFIG;
    this.basicCd = Math.max(cfg.recoveryLockSec, cls.basicAttackCooldown * 2.15) * hasteMult;
    this.verticalCd = cfg.cooldownSec * hasteMult;
    this.comboStep = 0;
    this.comboResetTimer = 1.4;

    const effectiveLength = cls.basicAttackRange + bladeCfg.rangeBonus + cfg.lineLengthBonus;
    const nearest = this.findCombatTarget(effectiveLength + 2.5);
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    } else {
      const fwd = this.cameraRig.getForwardFlat();
      this.playerYaw = Math.atan2(fwd.x, fwd.z);
    }

    const attackDir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    this.lungeVel.copy(attackDir).multiplyScalar(cfg.lungeSpeed);

    this.drawWeaponToHand(3.2);
    this.playerAnimator?.playOnce('attack3', cfg.animDurationSec, cfg.animSpeed, 0.08);
    this.hengdao?.triggerSlashTrail(0.95);
    this.audio.playSlash();
    this.audio.playElectricCrack();
    this.cameraRig.addShake(0.24);

    const slashColor = this.player.bladeForm > 0 ? bladeCfg.colorHex : parseInt(cls.accentColor.slice(1), 16);
    this.vfx.spawnVerticalLongCleave(
      this.playerPos,
      this.playerYaw,
      slashColor,
      effectiveLength,
      cfg.lineHalfWidth,
      cfg.vfxDurationSec
    );
    this.applyLineMeleeDamage(effectiveLength, cfg.lineHalfWidth, cfg.damageMultiplier, cls.element);
    gainBladeSpirit(this.player, cfg.bladeSpiritGain);

    if (this.player.bladeForm > 0) {
      this.vfx.spawnBladeWave({
        origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(attackDir, 1.0),
        direction: attackDir,
        speed: this.player.bladeForm === 2 ? 20.0 : 16.5,
        damage: Math.round(computePlayerAttack(this.player) * (this.player.bladeForm === 2 ? 1.45 : 1.18)),
        element: this.player.bladeForm === 2 ? 'Hoa' : cls.element,
        color: bladeCfg.colorHex,
        scale: this.player.bladeForm === 2 ? 1.75 : 1.35,
      });
    }
  }

  private queueOrCastSkill(slot: 1 | 2 | 3): void {
    if (!this.quests.requireInput('skills')) return;
    if (this.dashTimer > 0) {
      this.bufferedAction = { kind: `s${slot}` as 's1' | 's2' | 's3', ttl: 0.22 };
      return;
    }
    this.castSkill(slot);
  }

  private tryBasicAttack(): void {
    if (this.basicCd > 0 || this.player.hp <= 0) return;
    this.skillHitWindow = 0;
    const cls = HERO_CLASSES[this.player.classId];
    const arch = getHeroCombatArchetype(this.player.classId, cls.element);
    const dao = computeDaoFruitBonuses(this.ownedDaoFruits);
    const bladeCfg = BLADE_FORMS[this.player.bladeForm];
    const hasteMult = (this.player.hasteTimer > 0 ? 0.72 : 1.0) / arch.attackSpeedMult;
    this.basicCd = cls.basicAttackCooldown * hasteMult;
    this.combatFocusTimer = Math.max(this.combatFocusTimer, 6.0);

    const finCfg = LMB_FINISHER_WIDE_CONFIG;
    const hitIdx = this.comboStep;
    this.comboStep = (this.comboStep + 1) % finCfg.comboHitCount;
    this.comboResetTimer = 1.45;

    const isFinisher = hitIdx === finCfg.finisherHitIndex;
    if (isFinisher) {
      this.basicCd = Math.max(0.52, cls.basicAttackCooldown * 1.55) * hasteMult;
    }

    const effectiveRange = cls.basicAttackRange + bladeCfg.rangeBonus + (isFinisher ? finCfg.rangeBonus : 0);
    const nearest = this.findCombatTarget(effectiveRange + 3.8);
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    } else {
      const fwd = this.cameraRig.getForwardFlat();
      this.playerYaw = Math.atan2(fwd.x, fwd.z);
    }

    const attackDir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    // Smooth forward combat lunge step so swings feel kinetic and responsive!
    this.lungeVel.copy(attackDir).multiplyScalar(isFinisher ? finCfg.lungeSpeed : 4.8);

    const comboMult = finCfg.hitMultipliers[hitIdx] ?? 1.0;
    const anim = isFinisher ? 'attack3' : hitIdx % 2 === 0 ? 'attack1' : 'attack2';
    this.drawWeaponToHand(2.8);
    this.playerAnimator?.playOnce(
      anim,
      isFinisher ? finCfg.animDurationSec : 0.34,
      isFinisher ? finCfg.animSpeed : 1.65,
      0.06
    );
    this.hengdao?.triggerSlashTrail(isFinisher ? 0.85 : 0.48);
    this.audio.playSlash();

    const slashColor = this.player.bladeForm > 0 ? bladeCfg.colorHex : parseInt(cls.accentColor.slice(1), 16);
    if (isFinisher) {
      // 5th-hit LMB Combo Finisher: Wide Sweeping Horizontal Crescent Cleave!
      this.vfx.spawnHeavyWideSlashArc(
        this.playerPos,
        this.playerYaw,
        slashColor,
        effectiveRange,
        finCfg.vfxArcSpanRad,
        finCfg.vfxDurationSec
      );
      this.vfx.spawnThunderAuraBurst(this.playerPos, this.player.bladeForm === 2 ? 0xa855f7 : 0x38bdf8);
      this.audio.playElectricCrack();
      this.cameraRig.addShake(0.18);
      this.applyConeMeleeDamage(effectiveRange, finCfg.coneAngleRad, comboMult, cls.element);
    } else {
      this.vfx.spawnSlashArc(this.playerPos, this.playerYaw, slashColor, effectiveRange);
      this.applyConeMeleeDamage(effectiveRange, Math.PI * 0.84, comboMult, cls.element);
    }

    const fireWave =
      bladeCfg.waveEveryHit ||
      (bladeCfg.waveOnFinisher && isFinisher) ||
      (arch.firesFlyingSwordOnCombo && (hitIdx === 2 || isFinisher));
    if (fireWave) {
      this.vfx.spawnBladeWave({
        origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(attackDir, 0.9),
        direction: attackDir,
        speed: this.player.bladeForm === 2 ? 18.0 : 16.5,
        damage: Math.round(computePlayerAttack(this.player) * (this.player.bladeForm === 2 ? 1.15 : 0.88)),
        element: this.player.bladeForm === 2 ? 'Hoa' : cls.element,
        color: bladeCfg.colorHex,
        scale: this.player.bladeForm === 2 ? 1.45 : 0.92,
      });
    }
    // Roguelite Dao Fruit: Cửu Tiêu Thần Lôi strikes target with lightning on LMB 5th finisher!
    if (isFinisher && dao.finisherCallsLightning && nearest && nearest.state !== 'dead') {
      this.vfx.spawnLightningBolt(nearest.position, 0xa855f7);
      this.audio.playElectricCrack();
      this.dealDamageToEnemy(nearest, 1.35, 'Loi', 0.25);
    }
  }

  private castSkill(slot: 1 | 2 | 3): void {
    if (this.player.hp <= 0 || !this.world) return;
    const idx = slot - 1;
    const cls = HERO_CLASSES[this.player.classId];
    const baseSkill = cls.skills[idx];
    const slotKey: SkillSlotKey = slot === 1 ? 's1' : slot === 2 ? 's2' : 's3';
    const skillLv = getHeroSkillLevel(this.skillForge, this.player.classId, slotKey);
    const scaled = getScaledSkillStats(baseSkill.damageMultiplier, baseSkill.cooldown, baseSkill.radius, skillLv);
    const skill = {
      ...baseSkill,
      damageMultiplier: scaled.damageMultiplier,
      cooldown: scaled.cooldown,
      radius: scaled.radius,
    };

    if (this.skillCds[idx] > 0) {
      this.hud.pulseSkillError(String(slot));
      return;
    }
    if (this.player.mp < skill.mpCost) {
      this.hud.pulseSkillError(String(slot));
      return;
    }

    this.player.mp -= skill.mpCost;
    this.skillCds[idx] = skill.cooldown;
    this.skillHitWindow = 2;
    this.drawWeaponToHand(3.0);
    this.hengdao?.triggerSlashTrail(0.78);

    // Lv.3 & Lv.5 Skill Breakthrough bonus pulse!
    if (scaled.extraHits > 0) {
      this.vfx.spawnThunderAuraBurst(this.playerPos, skill.colorHex);
      if (scaled.extraHits >= 2) {
        this.vfx.spawnLightningBolt(this.playerPos.clone(), skill.colorHex, 0.9, false);
      }
    }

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
          const resolved = resolveCircleCollisions(nextX, nextZ, 0.55, this.world.colliders, this.playerPos.y);
          this.playerPos.x = resolved.x;
          this.playerPos.z = resolved.z;
          this.playerPos.y =
            this.world.getWalkableHeight?.(resolved.x, resolved.z, this.playerPos.y) ??
            this.world.getGroundHeight(resolved.x, resolved.z);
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
        const ratio = skill.element === 'Thuy' ? 0.42 : 0.36;
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, ratio);
        const healAmt = Math.round(this.player.maxHp * ratio);
        this.player.hasteTimer = 6.0;
        gainBladeSpirit(this.player, 20);
        this.playerAnimator?.playOnce('castRaise', 0.42, 1.35);
        this.audio.playHeal();
        this.vfx.spawnShockwave(this.playerPos, 4.2, skill.colorHex, 0.58);
        this.vfx.spawnThunderAuraBurst(this.playerPos, skill.colorHex);
        this.hud.spawnFloatingNumber(
          this.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
          `${skill.icon} HỒI TOÀN ĐỘI +${healAmt} HP!`,
          '#34d399',
          17
        );
        break;
      }
      case 'water_surge': {
        this.playerAnimator?.playOnce('attack3', 0.42, 1.5);
        this.lungeVel.copy(dir).multiplyScalar(4.8);
        this.audio.playCast();
        this.vfx.spawnShockwave(this.playerPos, 4.8, skill.colorHex, 0.52);
        this.vfx.spawnSlashArc(this.playerPos, this.playerYaw, skill.colorHex, 4.4);
        gainBladeSpirit(this.player, 18);
        this.vfx.spawnBladeWave({
          origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)).addScaledVector(dir, 0.9),
          direction: dir,
          speed: 16.5,
          damage: Math.round(atk * skill.damageMultiplier),
          element: 'Thuy',
          color: skill.colorHex,
          scale: 1.7,
        });
        this.applyConeMeleeDamage(5.8, Math.PI * 0.9, skill.damageMultiplier * 0.65, 'Thuy');
        break;
      }
      case 'earth_slam': {
        this.playerAnimator?.playOnce('attack3', 0.5, 1.45);
        this.audio.playBreakthrough();
        this.cameraRig.addShake(0.36);
        this.vfx.spawnShockwave(this.playerPos, skill.radius, skill.colorHex, 0.62);
        this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.6, 0)), skill.colorHex, 24);
        gainBladeSpirit(this.player, 24);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(this.playerPos) <= skill.radius + 0.8) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.2);
            e.defShredTimer = Math.max(e.defShredTimer, 6.0);
            this.dealDamageToEnemy(e, skill.damageMultiplier, 'Tho');
          }
        }
        break;
      }
      case 'blood_vortex': {
        this.playerAnimator?.playOnce('spin', 0.55, 1.65);
        this.audio.playSlash();
        this.audio.playHit(true);
        this.cameraRig.addShake(0.28);
        this.vfx.spawnShockwave(this.playerPos, skill.radius, skill.colorHex, 0.55);
        this.vfx.spawnSlashArc(this.playerPos, this.playerYaw, skill.colorHex, skill.radius * 0.85);
        this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)), skill.colorHex, 22);
        gainBladeSpirit(this.player, 24);
        let hits = 0;
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(this.playerPos) <= skill.radius + 0.8) {
            hits++;
            this.dealDamageToEnemy(e, skill.damageMultiplier, skill.element, 0.3);
          }
        }
        if (hits > 0) {
          const leech = Math.round(this.player.maxHp * Math.min(0.32, hits * 0.08));
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + leech);
          this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `🩸 HÚT MÁU +${leech}`, '#fb7185', 16);
        }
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
   * [4] UNIQUE SIGNATURE ULTIMATE FOR EVERY ONE OF THE 8 FEMALE HEROINES!
   */
  private castHeroUltimate(): void {
    if (this.player.hp <= 0 || !this.world || !this.quests.requireInput('ultimate')) return;
    if (this.ultCd > 0) {
      this.hud.pulseSkillError('4');
      return;
    }
    const cls = HERO_CLASSES[this.player.classId];
    const baseUlt = cls.ultimate;
    const ultLv = getHeroSkillLevel(this.skillForge, this.player.classId, 'ult');
    const ultScaled = getScaledSkillStats(baseUlt.damageMultiplier, baseUlt.cooldown, baseUlt.radius, ultLv);
    const ult = {
      ...baseUlt,
      damageMultiplier: ultScaled.damageMultiplier,
      cooldown: ultScaled.cooldown,
      radius: ultScaled.radius,
    };
    if (this.player.mp < ult.mpCost) {
      this.hud.pulseSkillError('4');
      return;
    }

    this.player.mp -= ult.mpCost;
    this.ultCd = ult.cooldown;
    this.drawWeaponToHand(3.6);
    this.hengdao?.triggerSlashTrail(1.0);
    this.playerAnimator?.playOnce('castRaise', 0.55, 1.35);
    gainBladeSpirit(this.player, 32);

    const nearest = this.findCombatTarget(15);
    const fwd = this.cameraRig.getForwardFlat();
    const center = nearest ? nearest.position.clone() : this.playerPos.clone().addScaledVector(fwd, 5.2);
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    }

    this.hitStopTimer = 0.055;
    sharedStyleUniforms.uImpactPulse.value = 0.95;
    this.cameraRig.addShake(0.46);
    this.vfx.spawnUniqueUltimateVfx(ult.kind, center, ult.radius, ult.colorHex);
    this.hud.spawnFloatingNumber(
      this.playerPos.clone().add(new THREE.Vector3(0, 2.6, 0)),
      `${ult.icon} ${ult.name.toUpperCase()}!`,
      ult.colorCss,
      22
    );

    switch (ult.kind) {
      case 'thunder_ancestor': {
        this.audio.playThunderAncestorUlt();
        this.vfx.spawnThunderAuraBurst(this.playerPos, ult.colorHex);
        this.activeThunderStorms.push({ center, radius: ult.radius, strikesLeft: 7, timer: 0 });
        break;
      }
      case 'frost_domain': {
        this.audio.playBreakthrough();
        this.audio.playElementalReaction('melt');
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.8);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Kim', 0.35);
          }
        }
        break;
      }
      case 'phoenix_flame': {
        this.audio.playLightning(true);
        this.audio.playElementalReaction('overload');
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            e.burningTimer = Math.max(e.burningTimer, 5.5);
            e.burningTickTimer = 0.45;
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Hoa', 0.3);
          }
        }
        break;
      }
      case 'lotus_bloom': {
        this.audio.playBreakthrough();
        this.audio.playHeal();
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.45);
        this.applyRadiusDamage(center, ult.radius, ult.damageMultiplier, 'Moc');
        this.hud.showToast('🌿 Thanh Đế Vạn Hoa Kiếm Trận đã hồi 45% HP cho toàn bộ Đội Hình 4 Nữ Tu!');
        break;
      }
      case 'water_dragon': {
        this.audio.playGateOpen();
        this.audio.playHeal();
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.3);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.4);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Thuy', 0.25);
          }
        }
        break;
      }
      case 'blood_moon': {
        this.audio.playSlash();
        this.audio.playChargeRelease(3);
        let hits = 0;
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            hits++;
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Hoa', 1.0);
          }
        }
        if (hits > 0) {
          const heal = Math.round(this.player.maxHp * Math.min(0.48, hits * 0.12));
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
        }
        break;
      }
      case 'golden_meteor': {
        this.audio.playBreakthrough();
        this.audio.playChargeRelease(3);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.2) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.5);
            e.defShredTimer = Math.max(e.defShredTimer, 9.0);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Tho', 0.45);
          }
        }
        break;
      }
      case 'starlight_rain': {
        this.audio.playThunderAncestorUlt();
        this.vfx.spawnSwordRain(center, ult.radius * 0.85, ult.colorHex);
        this.applyRadiusDamage(center, ult.radius, ult.damageMultiplier, 'Kim');
        break;
      }
      case 'cat_flash_dance': {
        this.audio.playSlash();
        this.audio.playHeal();
        const heal = Math.round(this.player.maxHp * 0.28);
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.8);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Kim', 1.0);
          }
        }
        break;
      }
      case 'kimono_iaido': {
        this.audio.playSlash();
        this.audio.playLightning(true);
        this.vfx.spawnThunderAuraBurst(this.playerPos, ult.colorHex);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.1) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.4);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Loi', 0.65);
          }
        }
        break;
      }
      case 'dragon_emperor_seal': {
        this.audio.playBreakthrough();
        this.audio.playElementalReaction('overload');
        this.player.shieldTimer = Math.max(this.player.shieldTimer, 7.5);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.2) {
            e.burningTimer = Math.max(e.burningTimer, 5.5);
            e.burningTickTimer = 0.45;
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.0);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Hoa', 0.4);
          }
        }
        break;
      }
      case 'abyss_armor_breaker': {
        this.audio.playChargeRelease(3);
        let hits = 0;
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.1) {
            hits++;
            e.defShredTimer = Math.max(e.defShredTimer, 9.0);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Ma', 1.0);
          }
        }
        if (hits > 0) {
          const heal = Math.round(this.player.maxHp * Math.min(0.45, hits * 0.12));
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
        }
        break;
      }
      case 'tropical_wave': {
        this.audio.playGateOpen();
        this.audio.playHeal();
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.3);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.5);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Thuy', 0.35);
          }
        }
        break;
      }
      case 'ocean_breeze_vortex': {
        this.audio.playBreakthrough();
        this.audio.playHeal();
        this.player.hasteTimer = Math.max(this.player.hasteTimer, 7.0);
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.35);
        this.applyRadiusDamage(center, ult.radius, ult.damageMultiplier, 'Moc');
        break;
      }
      case 'nine_tail_fox_fire': {
        this.audio.playLightning(true);
        this.audio.playElementalReaction('overload');
        let hits = 0;
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            hits++;
            e.burningTimer = Math.max(e.burningTimer, 6.0);
            e.burningTickTimer = 0.45;
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Hoa', 1.0);
          }
        }
        if (hits > 0) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.3));
        }
        break;
      }
      case 'dream_butterfly_storm': {
        this.audio.playThunderAncestorUlt();
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.2);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Loi', 1.0);
          }
        }
        break;
      }
      case 'sunflower_radiance': {
        this.audio.playBreakthrough();
        this.audio.playHeal();
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.25);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.1) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.4);
            e.defShredTimer = Math.max(e.defShredTimer, 9.0);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Tho', 0.45);
          }
        }
        break;
      }
      case 'shadow_velvet_storm': {
        this.audio.playThunderAncestorUlt();
        this.vfx.spawnThunderDomain(center, ult.radius * 0.9, 1.8, ult.colorHex);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.2);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Loi', 0.65);
          }
        }
        break;
      }
      case 'bikini_tidal_bloom': {
        this.audio.playGateOpen();
        this.audio.playHeal();
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.32);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 1.8);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Thuy', 0.4);
          }
        }
        break;
      }
      case 'midnight_cat_inferno': {
        this.audio.playLightning(true);
        this.audio.playElementalReaction('overload');
        let hits = 0;
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            hits++;
            e.burningTimer = Math.max(e.burningTimer, 6.0);
            e.burningTickTimer = 0.45;
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Hoa', 0.8);
          }
        }
        if (hits > 0) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(this.player.maxHp * 0.28));
        }
        break;
      }
      case 'sakura_charm_tempest': {
        this.audio.playBreakthrough();
        this.audio.playHeal();
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.35);
        this.applyRadiusDamage(center, ult.radius, ult.damageMultiplier, 'Moc');
        break;
      }
      case 'amethyst_blade_sanctum': {
        this.audio.playThunderAncestorUlt();
        this.vfx.spawnSwordRain(center, ult.radius * 0.9, ult.colorHex);
        this.player.shieldTimer = Math.max(this.player.shieldTimer, 6.0);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.0) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.4);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Kim', 0.5);
          }
        }
        break;
      }
      case 'phoenix_empress_ascension': {
        this.audio.playBreakthrough();
        this.audio.playElementalReaction('overload');
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, 0.35);
        this.player.shieldTimer = Math.max(this.player.shieldTimer, 6.5);
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.2) {
            e.burningTimer = Math.max(e.burningTimer, 6.5);
            e.burningTickTimer = 0.45;
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 2.2);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Hoa', 0.65);
          }
        }
        break;
      }
      case 'abyssal_empress_domain': {
        this.audio.playThunderAncestorUlt();
        this.audio.playElementalReaction('melt');
        for (const e of this.enemies.enemies) {
          if (e.state !== 'dead' && e.position.distanceTo(center) <= ult.radius + 1.2) {
            if (!e.archetype.isBoss) e.stunTimer = Math.max(e.stunTimer, 3.0);
            e.defShredTimer = Math.max(e.defShredTimer, 10.0);
            this.dealDamageToEnemy(e, ult.damageMultiplier, 'Kim', 0.75);
          }
        }
        break;
      }
    }

    this.vfx.spawnElementalOrbs(center, 4, ult.colorHex, 8, 5);
    if (this.partyRoster[this.player.classId]) {
      this.partyRoster[this.player.classId].burstEnergy = 0;
    }
  }

  private spawnExtraVfxStyle(
    style: ImmortalScrollDef['vfxStyle'],
    center: THREE.Vector3,
    radius: number,
    colorHex: number
  ): void {
    switch (style) {
      case 'sword_rain':
        this.vfx.spawnSwordRain(center, radius, colorHex);
        break;
      case 'thunder_storm':
        this.vfx.spawnThunderDomain(center, radius * 0.95, 1.5, colorHex);
        this.vfx.spawnLightningBolt(center, colorHex, 1.35, true);
        break;
      case 'phoenix_fire':
        this.vfx.spawnUniqueUltimateVfx('phoenix_flame', center, radius * 0.92, colorHex);
        break;
      case 'frost_nova':
        this.vfx.spawnUniqueUltimateVfx('frost_domain', center, radius * 0.92, colorHex);
        break;
      case 'water_surge':
        this.vfx.spawnUniqueUltimateVfx('tropical_wave', center, radius * 0.92, colorHex);
        break;
      case 'nature_heal':
        this.vfx.spawnUniqueUltimateVfx('lotus_bloom', center, radius * 0.9, colorHex);
        break;
      case 'earth_shield':
        this.vfx.spawnUniqueUltimateVfx('golden_meteor', center, radius * 0.9, colorHex);
        break;
      case 'blood_slash':
        this.vfx.spawnUniqueUltimateVfx('blood_moon', center, radius * 0.92, colorHex);
        break;
    }
  }

  /** [X] Casts either the equipped Immortal Scroll (Bí Kíp) or a Player-Forged Fused Skill (Hợp Kích)! */
  private castExtraSkill(): void {
    if (this.player.hp <= 0 || !this.world || !this.quests.requireInput('ultimate')) return;
    if (this.extraSkillCd > 0) {
      this.hud.pulseSkillError('x');
      return;
    }
    const info = getActiveExtraSkillInfo(this.skillForge);
    if (this.player.mp < info.mpCost) {
      this.hud.pulseSkillError('x');
      return;
    }

    this.player.mp -= info.mpCost;
    this.extraSkillCd = info.cooldown;
    this.drawWeaponToHand(3.2);
    this.hengdao?.triggerSlashTrail(0.95);
    this.playerAnimator?.playOnce('castRaise', 0.48, 1.45);
    gainBladeSpirit(this.player, 26);

    const nearest = this.findCombatTarget(13);
    const fwd = this.cameraRig.getForwardFlat();
    const center = nearest ? nearest.position.clone() : this.playerPos.clone().addScaledVector(fwd, 5.0);
    if (nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    }

    this.cameraRig.addShake(0.36);
    this.audio.playBreakthrough();
    this.hud.spawnFloatingNumber(
      this.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
      `${info.icon} ${info.name.toUpperCase()}!`,
      info.colorCss,
      20
    );

    if (info.isFused && info.fused) {
      const f = info.fused;
      this.audio.playThunderAncestorUlt();
      this.spawnExtraVfxStyle(f.vfxPrimary, center, f.radius, f.colorHex);
      this.spawnExtraVfxStyle(f.vfxSecondary, center, f.radius * 0.82, f.secondaryColorHex);
      this.vfx.spawnShockwave(center, f.radius, f.colorHex, 0.65);

      if (f.healRatio) {
        healActiveSquad(this.partyRoster, this.activeSquad, this.player, f.healRatio);
      }
      if (f.shieldSec) {
        this.player.shieldTimer = Math.max(this.player.shieldTimer, f.shieldSec);
      }

      let hitCount = 0;
      for (const e of this.enemies.enemies) {
        if (e.state !== 'dead' && e.position.distanceTo(center) <= f.radius + 1.0) {
          hitCount++;
          if (!e.archetype.isBoss && f.freezeSec) e.stunTimer = Math.max(e.stunTimer, f.freezeSec);
          if (!e.archetype.isBoss && f.stunSec) e.stunTimer = Math.max(e.stunTimer, f.stunSec);
          this.dealDamageToEnemy(e, f.damageMultiplier * 0.55, f.primaryElement, 0.35);
          if (e.hp > 0) {
            this.dealDamageToEnemy(e, f.damageMultiplier * 0.58, f.secondaryElement, 0.45);
          }
        }
      }
      if (f.lifestealRatio && hitCount > 0) {
        const heal = Math.round(this.player.maxHp * Math.min(0.4, f.lifestealRatio * Math.min(3, hitCount)));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      }
    } else if (info.scroll) {
      const s = info.scroll;
      this.audio.playLightning(true);
      this.spawnExtraVfxStyle(s.vfxStyle, center, s.radius, s.colorHex);
      this.vfx.spawnShockwave(center, s.radius, s.colorHex, 0.58);
      if (s.healRatio) healActiveSquad(this.partyRoster, this.activeSquad, this.player, s.healRatio);
      if (s.shieldSec) this.player.shieldTimer = Math.max(this.player.shieldTimer, s.shieldSec);
      let hitCount = 0;
      for (const e of this.enemies.enemies) {
        if (e.state !== 'dead' && e.position.distanceTo(center) <= s.radius + 0.9) {
          hitCount++;
          if (!e.archetype.isBoss && s.freezeSec) e.stunTimer = Math.max(e.stunTimer, s.freezeSec);
          if (!e.archetype.isBoss && s.stunSec) e.stunTimer = Math.max(e.stunTimer, s.stunSec);
          this.dealDamageToEnemy(e, s.damageMultiplier, s.element, 0.35);
        }
      }
      if (s.lifestealRatio && hitCount > 0) {
        const heal = Math.round(this.player.maxHp * Math.min(0.35, s.lifestealRatio));
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      }
    }
    this.vfx.spawnElementalOrbs(center, 3, 0xfbbf24, 8, 5);
  }

  /**
   * Genshin-style Instant 3-Heroine Quick-Swap (F1 / F2 / F3 / Z / Click Party Card):
   * Preserves position, momentum, and independent HP/MP/Cooldowns so you can chain Elemental Reactions!
   */
  private async quickSwapParty(targetClass: HeroClassId): Promise<void> {
    if (this.mode !== 'playing' || this.isZoneLoading || this.isSwappingParty) return;
    if (this.player.classId === targetClass) return;
    if (this.partySwapCd > 0) return;
    if (!this.quests.requireInput('party') || !this.quests.requireHero(targetClass)) return;

    const activeCds = { skillCds: this.skillCds, ultCd: this.ultCd, chargeCd: this.chargeCd };
    const res = swapActivePartyMember(this.partyRoster, this.player, activeCds, targetClass);
    if (!res.swapped) {
      if (res.reason === 'fainted') {
        this.hud.showToast(`${HERO_CLASSES[targetClass].heroName} đã gục — hãy hồi sinh hoặc dùng đan dược!`);
      }
      return;
    }

    this.isSwappingParty = true;
    try {
      this.cancelChargeSkill(true);
      this.skillCds = activeCds.skillCds;
      this.ultCd = activeCds.ultCd;
      this.chargeCd = activeCds.chargeCd;
      this.partySwapCd = 0.85;
      this.invulnTimer = Math.max(this.invulnTimer, 0.35);

      const hero = HERO_CLASSES[targetClass];
      const badge = ELEMENT_BADGES[hero.element];
      const incomingArch = getHeroCombatArchetype(targetClass, hero.element);
      const dao = computeDaoFruitBonuses(this.ownedDaoFruits);
      if (dao.swapGrantsFury) {
        this.swapFuryTimer = 6.0;
        gainBladeSpirit(this.player, 25);
      }

      // Phase 2: ZZZ / Wuthering Waves Defensive Parry Assist on timely party swap!
      const attackingEnemy = this.enemies.getAttackingEnemyNear(this.playerPos, 6.8);
      const assist = evaluateParryAssist({
        incomingEnemyAttacking: Boolean(attackingEnemy),
        enemyDist: attackingEnemy ? attackingEnemy.position.distanceTo(this.playerPos) : 99,
        playerAttack: computePlayerAttack(this.player),
        incomingArchetype: incomingArch,
        postureMult: dao.postureMult,
      });

      this.audio.playPartySwap();
      this.vfx.spawnShockwave(this.playerPos, assist.triggered ? 4.8 : 3.2, assist.triggered ? 0xfbbf24 : badge.colorHex, 0.45);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.15, 0)), badge.colorHex, assist.triggered ? 24 : 14);
      await this.spawnPlayerAvatar(targetClass);
      this.hud.rebuildHotbar(targetClass, this.skillForge);

      if (assist.triggered && attackingEnemy && attackingEnemy.state !== 'dead') {
        this.combatFocusTimer = Math.max(this.combatFocusTimer, 8.0);
        this.invulnTimer = Math.max(this.invulnTimer, 0.85);
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.11);
        this.combatSlowMoTimer = Math.max(this.combatSlowMoTimer, assist.slowMoDuration);
        this.cameraRig.triggerCinematicZoom(0.45, -8, -1.2);
        this.cameraRig.addShake(0.36);
        sharedStyleUniforms.uImpactPulse.value = 0.92;
        this.audio.playParryClash();
        this.vfx.spawnParryClashBurst(this.playerPos);
        this.drawWeaponToHand(3.0);
        this.playerYaw = Math.atan2(
          attackingEnemy.position.x - this.playerPos.x,
          attackingEnemy.position.z - this.playerPos.z
        );
        this.playerAnimator?.playOnce('attack3', 0.42, 1.65, 0.03);
        const { justBroken } = this.enemies.applyPostureHit(attackingEnemy, assist.postureDamage);
        this.dealDamageToEnemy(attackingEnemy, 2.35, hero.element, 0.5);
        if (assist.grantShieldSeconds > 0) {
          this.player.shieldTimer = Math.max(this.player.shieldTimer, assist.grantShieldSeconds);
        }
        if (assist.healSquadPct > 0) {
          healActiveSquad(this.partyRoster, this.activeSquad, this.player, assist.healSquadPct);
        }
        if (dao.parrySummonsSwords) {
          this.fireParryFlyingSwords(attackingEnemy, hero.element, badge.colorHex);
        }
        this.hud.spawnFloatingNumber(
          this.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
          justBroken ? `⚡ TIẾP ỨNG PHÁ THẾ! [E] TRẢM SÁT!` : `⚡ TIẾP ỨNG PHẢN KÍCH · ${hero.heroName.toUpperCase()}!`,
          '#fbbf24',
          21
        );
      } else {
        this.hud.spawnFloatingNumber(
          this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)),
          `${badge.icon} ${hero.heroName.toUpperCase()} XUẤT TRẬN!`,
          badge.colorCss,
          17
        );
      }
      this.persistProgress();
    } finally {
      this.isSwappingParty = false;
    }
  }

  private cycleQuickSwapParty(): void {
    const idx = this.activeSquad.indexOf(this.player.classId);
    for (let step = 1; step <= this.activeSquad.length; step++) {
      const next = this.activeSquad[(idx + step) % this.activeSquad.length];
      if (this.partyRoster[next]?.hp > 0) {
        void this.quickSwapParty(next);
        return;
      }
    }
  }

  /**
   * [5] or Hold-LMB (>0.28s): 3-Tier Charged Skill ("Thái Cổ Lôi Hoàng Trảm · Tụ Lực")
   * Move slowly & aim freely while charging -> release at Tier I / II / III (Perfect Window = x5.6 CRIT!)
   */
  private startChargeSkill(): void {
    if (this.mode !== 'playing' || this.player.hp <= 0 || !this.world || this.chargeActive) return;
    if (!this.quests.requireInput('skills')) return;
    if (this.qinggong.mode !== 'ground') {
      this.hud.pulseSkillError('5');
      return;
    }
    if (this.chargeCd > 0) {
      this.hud.pulseSkillError('5');
      return;
    }
    if (this.player.mp < 18) {
      this.hud.pulseSkillError('5');
      return;
    }

    this.chargeActive = true;
    this.chargeElapsed = 0;
    this.chargeLastTier = 0;
    this.chargeVfxTick = 0;
    this.drawWeaponToHand(4.0);
    this.hengdao?.triggerSlashTrail(0.9);
    this.playerAnimator?.playOnce('castRaise', 2.6, 0.38, 0.12);
    this.audio.playChargeTier(1);
    this.vfx.spawnChargeInwardBurst(this.playerPos, 0x38bdf8, 1);
  }

  private cancelChargeSkill(silent = false): void {
    if (!this.chargeActive) return;
    this.chargeActive = false;
    this.chargeElapsed = 0;
    this.chargeLastTier = 0;
    this.lmbHolding = false;
    if (this.chargeAuraRing) this.chargeAuraRing.visible = false;
    this.playerAnimator?.cancelOneShot();
    if (!silent) {
      this.audio.playDash();
    }
  }

  private updateChargeSkill(dt: number): void {
    if (!this.chargeActive) return;
    if (this.player.hp <= 0 || this.qinggong.mode !== 'ground') {
      this.cancelChargeSkill(true);
      return;
    }

    this.chargeElapsed += dt;
    const { tier, progress, inPerfectWindow } = evaluateChargeTier(this.chargeElapsed);

    // Smoothly orient heroine toward camera forward or locked target while aiming the charged cleave!
    if (this.lockedEnemy && this.lockedEnemy.state !== 'dead') {
      const targetYaw = Math.atan2(
        this.lockedEnemy.position.x - this.playerPos.x,
        this.lockedEnemy.position.z - this.playerPos.z
      );
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 10);
    } else {
      const fwd = this.cameraRig.getForwardFlat();
      const camYaw = Math.atan2(fwd.x, fwd.z);
      let diff = camYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 8);
    }

    const tierCol = tier >= 3 ? 0xfacc15 : tier === 2 ? 0xc084fc : 0x38bdf8;
    if (this.chargeAuraRing) {
      this.chargeAuraRing.visible = true;
      this.chargeAuraRing.rotation.z += dt * (2.5 + tier * 2.2);
      const pulse = 1.0 + progress * 0.95 + Math.sin(this.elapsed * 18) * 0.08;
      this.chargeAuraRing.scale.setScalar(pulse);
      (this.chargeAuraRing.material as THREE.MeshBasicMaterial).color.setHex(tierCol);
    }

    if (tier > this.chargeLastTier) {
      this.chargeLastTier = tier;
      this.audio.playChargeTier(tier);
      this.vfx.spawnChargeInwardBurst(this.playerPos, tierCol, tier);
      this.vfx.spawnThunderAuraBurst(this.playerPos, tierCol);
      this.cameraRig.addShake(tier === 3 ? 0.22 : 0.11);
      if (tier === 2 || tier === 3) {
        this.hud.spawnFloatingNumber(
          this.playerPos.clone().add(new THREE.Vector3(0, 2.35, 0)),
          tier === 3 ? '🔱 TẦNG III MAX · THẢ NGAY!' : '⚡ TỤ LỰC TẦNG II!',
          tier === 3 ? '#fde047' : '#c084fc',
          tier === 3 ? 20 : 16
        );
      }
    }

    this.chargeVfxTick -= dt;
    if (this.chargeVfxTick <= 0) {
      this.chargeVfxTick = inPerfectWindow ? 0.14 : 0.24;
      this.vfx.spawnChargeInwardBurst(this.playerPos, tierCol, Math.max(1, tier));
    }

    // Auto-release smoothly after peak hold so player never gets stuck holding
    if (this.chargeElapsed >= CHARGE_MAX_SECONDS + 0.55) {
      this.releaseChargeSkill();
    }
  }

  private releaseChargeSkill(): void {
    if (!this.chargeActive || !this.world) return;
    const elapsed = this.chargeElapsed;
    this.chargeActive = false;
    this.chargeElapsed = 0;
    this.chargeLastTier = 0;
    this.lmbHolding = false;
    if (this.chargeAuraRing) this.chargeAuraRing.visible = false;

    const res = computeChargedSkillRelease(elapsed);
    const actualMp = Math.min(this.player.mp, res.mpCost);
    this.player.mp = Math.max(0, this.player.mp - actualMp);
    this.chargeCd = res.cooldown;

    const nearest = this.findCombatTarget(res.range);
    if (nearest && this.lockedEnemy === nearest) {
      this.playerYaw = Math.atan2(nearest.position.x - this.playerPos.x, nearest.position.z - this.playerPos.z);
    }
    const dir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));

    this.drawWeaponToHand(3.4);
    this.hengdao?.triggerSlashTrail(1.0);
    this.playerAnimator?.cancelOneShot();
    this.playerAnimator?.playOnce('attack3', 0.48, 1.55, 0.04);
    this.lungeVel.copy(dir).multiplyScalar(res.tier === 3 ? 8.5 : 5.5);
    gainBladeSpirit(this.player, 18 + res.tier * 10);

    this.audio.playChargeRelease(res.tier);
    this.vfx.spawnChargedThunderBeam(this.playerPos, this.playerYaw, res.range, res.width, res.colorHex, res.tier);
    this.cameraRig.addShake(res.tier === 3 ? 0.52 : res.tier === 2 ? 0.34 : 0.2);

    if (res.tier >= 2) {
      this.hitStopTimer = res.tier === 3 ? 0.068 : 0.04;
      sharedStyleUniforms.uImpactPulse.value = res.tier === 3 ? 1.0 : 0.6;
    }

    this.hud.spawnFloatingNumber(
      this.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
      res.label,
      res.colorCss,
      res.tier === 3 ? 22 : 18
    );

    // Piercing rectangular cleave lane hitting every monster along the Thunder Emperor Beam!
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    let hitCount = 0;
    for (const enemy of this.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const rel = new THREE.Vector3().subVectors(enemy.position, this.playerPos);
      const along = rel.x * dir.x + rel.z * dir.z;
      const across = Math.abs(rel.x * right.x + rel.z * right.z);
      const pad = enemy.archetype.isBoss ? 1.45 : 0.85;
      if (along >= -1.2 && along <= res.range + pad && across <= res.width * 0.55 + pad) {
        hitCount++;
        if (res.stunDuration > 0 && !enemy.archetype.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, res.stunDuration);
        }
        this.dealDamageToEnemy(
          enemy,
          res.damageMultiplier,
          'Loi',
          res.guaranteedCrit ? 1.0 : 0.18,
          false,
          true
        );
      }
    }
    this.smashDestructiblesNear(this.playerPos.clone().addScaledVector(dir, res.range * 0.4), res.range * 0.55);

    if (hitCount > 0) {
      this.vfx.spawnElementalOrbs(
        this.playerPos.clone().addScaledVector(dir, Math.min(8, res.range * 0.35)),
        Math.min(5, 2 + res.tier),
        res.colorHex,
        9,
        5
      );
    }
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

  /** Forward rectangular corridor melee damage for RMB Giant Long Vertical Cleave */
  private applyLineMeleeDamage(length: number, halfWidth: number, mult: number, element: ElementType): void {
    const forward = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const right = new THREE.Vector3(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    for (const enemy of this.enemies.enemies) {
      if (enemy.state === 'dead') continue;
      const toEnemy = new THREE.Vector3().subVectors(enemy.position, this.playerPos);
      toEnemy.y = 0;
      const pad = enemy.archetype.isBoss ? 1.25 : 0.78;
      const forwardProj = toEnemy.dot(forward);
      const lateralDist = Math.abs(toEnemy.dot(right));
      if (forwardProj >= -0.8 && forwardProj <= length + pad && lateralDist <= halfWidth + pad) {
        this.dealDamageToEnemy(enemy, mult, element);
      }
    }
    // Smash destructibles along the entire forward vertical cleave line!
    for (let d = 2.0; d <= length; d += 3.0) {
      const sample = this.playerPos.clone().addScaledVector(forward, d);
      this.smashDestructiblesNear(sample, halfWidth + 0.8);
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
        if (ds.collider) ds.collider.active = false;
        this.audio.playBreakProp();
        this.vfx.spawnBurst(ds.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xd97706, 12);
        gainBladeSpirit(this.player, 10);
        this.vfx.spawnLootDrop('stone', ds.stoneReward, ds.position.clone());
        if (Math.random() < 0.25) {
          this.vfx.spawnLootDrop('pill', 1, ds.position.clone().add(new THREE.Vector3(0.4, 0, 0.3)));
        }
      }
    }
  }

  private dealDamageToEnemy(
    enemy: EnemyEntity,
    skillMult: number,
    element: ElementType,
    bonusCrit = 0,
    isReactionSplash = false,
    applyAura = true
  ): void {
    if (this.skillHitWindow > 0 && !isReactionSplash) {
      this.skillHitWindow = 0; // One credit per cast, however many enemies it hits.
      this.bus.emit({ type: 'signal', key: 'skill:hit', count: 1 });
    }
    const cls = HERO_CLASSES[this.player.classId];
    const arch = getHeroCombatArchetype(this.player.classId, cls.element);
    const dao = computeDaoFruitBonuses(this.ownedDaoFruits);
    const bladeCfg = BLADE_FORMS[this.player.bladeForm];
    const lowHpMult =
      dao.lowHpBerserkPct > 0 && this.player.hp < this.player.maxHp * 0.6
        ? 1 + dao.lowHpBerserkPct
        : 1.0;
    const swapMult = this.swapFuryTimer > 0 ? 1.35 : 1.0;
    const atkBuff = (this.mapBuffAtk ? 1.25 : 1.0) * dao.attackMult * lowHpMult * swapMult;
    const critBuff = (this.mapBuffCrit ? 0.25 : 0) + dao.critBonus;
    const effectiveDefense = enemy.defShredTimer > 0 ? Math.round(enemy.defense * 0.6) : enemy.defense;
    this.combatFocusTimer = Math.max(this.combatFocusTimer, 8.0);

    // Evaluate Genshin Elemental Aura & Reactions!
    const rx =
      applyAura && !isReactionSplash
        ? resolveElementalReaction(enemy.auraElement, element)
        : null;
    const rxMult = rx?.triggered ? (rx.directDamageMult ?? 1.0) * arch.reactionDamageMult : (rx?.directDamageMult ?? 1.0);

    const res = calculateDamage({
      rawAttack: Math.round(computePlayerAttack(this.player) * atkBuff),
      skillMultiplier: skillMult * rxMult,
      targetDefense: effectiveDefense,
      attackerElement: element,
      defenderElement: enemy.archetype.element,
      critChance: Math.min(1.0, cls.critChance + bonusCrit + critBuff),
    });

    const knock = new THREE.Vector3().subVectors(enemy.position, this.playerPos).setY(0).normalize();
    const { killed } = this.enemies.damageEnemy(enemy, res.amount, knock);

    // Phase 2: Posture (Hộ Thể) damage on every hit -> triggers 4s Break & [E] Trảm Sát!
    if (!killed && !isReactionSplash) {
      const basePosture = Math.min(36, 9 + skillMult * 7.5);
      const pDmg = basePosture * arch.postureDamageMult * dao.postureMult;
      const { justBroken } = this.enemies.applyPostureHit(enemy, pDmg);
      if (justBroken) {
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.09);
        sharedStyleUniforms.uImpactPulse.value = Math.max(sharedStyleUniforms.uImpactPulse.value, 0.82);
        this.cameraRig.addShake(0.32);
        this.audio.playParryClash();
        this.hud.spawnFloatingNumber(
          enemy.position.clone().add(new THREE.Vector3(0, enemy.archetype.targetHeight + 0.85, 0)),
          '⚡ PHÁ THẾ! [E] TRẢM SÁT!',
          '#fde047',
          22
        );
        this.hud.showToast(`⚡ ${enemy.displayName} đã VỠ HỘ THỂ — Lại gần nhấn [E] tung ĐÒN TRẢM SÁT!`);
      }
    }

    this.audio.playHit(res.isCrit);
    this.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 1.25, 0)), res.isCrit ? 0xfbbf24 : bladeCfg.colorHex, res.isCrit ? 12 : 6);

    if (this.player.bladeForm === 0) {
      gainBladeSpirit(this.player, 12);
    }
    const totalStealRatio = (bladeCfg.lifeStealRatio ?? 0) + dao.lifesteal;
    if (totalStealRatio > 0) {
      const steal = Math.max(1, Math.round(res.amount * totalStealRatio));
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

    if (rx) {
      enemy.auraElement = rx.nextAura;
      enemy.auraTimer = rx.nextAuraDuration;
      if (rx.triggered && rx.reactionId && rx.label && rx.colorHex && rx.colorCss) {
        this.audio.playElementalReaction(rx.reactionId);
        this.vfx.spawnElementalReactionVfx(enemy.position, rx.reactionId, rx.colorHex);
        this.cameraRig.addShake(rx.reactionId === 'overload' ? 0.36 : 0.22);
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.042);
        sharedStyleUniforms.uImpactPulse.value = Math.max(sharedStyleUniforms.uImpactPulse.value, 0.72);
        this.hud.spawnFloatingNumber(
          enemy.position.clone().add(new THREE.Vector3(0, yTop + 0.58, 0)),
          rx.label,
          rx.colorCss,
          19
        );
        if (rx.applyBurningSec > 0) {
          enemy.burningTimer = Math.max(enemy.burningTimer, rx.applyBurningSec);
          enemy.burningTickTimer = 0.55;
        }
        if (rx.applyDefShredSec > 0) {
          enemy.defShredTimer = Math.max(enemy.defShredTimer, rx.applyDefShredSec);
        }
        if (rx.applyStunSec > 0 && !enemy.archetype.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, rx.applyStunSec);
        }
        if (rx.applyFreezeSec > 0 && !enemy.archetype.isBoss) {
          enemy.stunTimer = Math.max(enemy.stunTimer, rx.applyFreezeSec);
        }
        if (rx.reactionId === 'electro_charged') {
          const arcPts = [enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0))];
          for (const other of this.enemies.enemies) {
            if (other.state !== 'dead' && other.id !== enemy.id && other.position.distanceTo(enemy.position) <= 6.2 && arcPts.length < 4) {
              arcPts.push(other.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
            }
          }
          if (arcPts.length >= 2) this.vfx.spawnChainLightning(arcPts, 0x818cf8);
        }
        if (rx.bonusEnergyOrbs > 0) {
          this.vfx.spawnElementalOrbs(enemy.position, rx.bonusEnergyOrbs, rx.colorHex, 8, 5);
        }
        if (rx.aoeDamageMult > 0 && rx.aoeRadius > 0) {
          for (const other of this.enemies.enemies) {
            if (other.state === 'dead' || other.id === enemy.id) continue;
            if (other.position.distanceTo(enemy.position) <= rx.aoeRadius) {
              this.dealDamageToEnemy(other, rx.aoeDamageMult, element, 0.1, true, false);
            }
          }
        }
      } else if (skillMult >= 1.5) {
        // Skill hits also release 1-2 Genshin Elemental Orbs!
        this.vfx.spawnElementalOrbs(enemy.position, 1, ELEMENT_BADGES[element].colorHex, 6, 3);
      }
    } else if (res.elementLabel) {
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

  private reportKill(enemy: EnemyEntity): void {
    const { kind, isBoss, isMiniBoss } = enemy.archetype;
    const inOpenWorld = Boolean(this.world?.isOpenWorld);
    this.bus.emit({
      type: 'enemy:defeated',
      enemyKind: kind,
      name: enemy.displayName,
      isBoss: Boolean(isBoss),
      zoneId: inOpenWorld ? this.currentZoneId : undefined,
      mapId: inOpenWorld ? 0 : this.player.currentMapId,
      tag: isBoss ? (inOpenWorld ? 'world_boss' : 'dungeon_boss') : isMiniBoss ? 'miniboss' : undefined,
    });
    rollEnemyDrops(kind).forEach((itemId, i) => {
      const item = ITEMS[itemId];
      this.quests.collectItem(itemId, 1, this.bus);
      this.hud.spawnFloatingNumber(
        enemy.position.clone().add(new THREE.Vector3(0, 1.6 + i * 0.45, 0)),
        `${item.icon} ${tr(item.name.vi, item.name.en)}`,
        '#fde68a',
        15
      );
    });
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

    this.grantPlayerXp(enemy.xpReward);
    if (enemy.archetype.isBoss || enemy.archetype.isMiniBoss) {
      this.skillForge.skillPoints += enemy.archetype.isBoss ? 2 : 1;
    }
    this.vfx.spawnElementalOrbs(enemy.position, enemy.archetype.isBoss ? 5 : 2, 0xc084fc, 10, 6);

    this.vfx.spawnLootDrop('stone', enemy.stoneReward, enemy.position.clone().add(new THREE.Vector3(0.4, 0, 0.3)));
    if (Math.random() < 0.42 || enemy.archetype.isBoss || enemy.eliteAffix) {
      this.vfx.spawnLootDrop('pill', 1, enemy.position.clone().add(new THREE.Vector3(-0.5, 0, -0.3)));
    }

    if (!enemy.isHeartDemon) this.reportKill(enemy);

    if (enemy.isHeartDemon && this.tribulation?.active) {
      this.tribulation.heartDemonDefeated = true;
      this.hud.showToast('⚔️ ĐÃ TRẢM TÂM MA PHÂN THÂN! Hãy vượt nốt Thiên Lôi để phi thăng!');
      this.hud.updateTribulationBanner(this.tribulation);
    }

    if (enemy.archetype.isBoss && this.world) {
      if (this.world.isOpenWorld) {
        this.vfx.spawnShockwave(enemy.position, 6.2, 0xfbbf24, 0.85);
        this.audio.playBreakthrough();
        this.cameraRig.addShake(0.45);
        this.hud.showToast(
          `🏆 ĐẠI THẮNG WORLD BOSS · ${enemy.displayName}! (+${enemy.xpReward} XP · +${enemy.stoneReward} Linh Thạch — Tái sinh sau 45 giây!)`
        );
        setTimeout(() => this.promptDaoFruitChoice(`Chiến Lợi Phẩm Boss · ${enemy.displayName}`), 900);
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
    } else if (enemy.archetype.isMiniBoss) {
      setTimeout(() => this.promptDaoFruitChoice(`Đạo Quả Tinh Anh · ${enemy.displayName}`), 650);
    }

    this.persistProgress();
  }

  private damagePlayer(
    rawDamage: number,
    attackerElement: ElementType,
    signal: AttackSignalKind = 'red',
    attacker?: EnemyEntity
  ): void {
    if (this.player.hp <= 0) return;

    const outcome = resolveDefenseOutcome({
      signal,
      parryActive: this.parryTimer > 0,
      dodgeActive: this.dodgeWindowTimer > 0,
    });

    if (outcome.kind === 'perfect_dodge') {
      if (this.perfectDodgeCd <= 0) {
        this.perfectDodgeCd = 0.45;
        this.dashCd = Math.max(0, this.dashCd - 0.5);
        this.hitStopTimer = Math.max(this.hitStopTimer, 0.055);
        gainBladeSpirit(this.player, outcome.bladeSpiritGain);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + outcome.mpGain);
        grantPartyElementalEnergy(this.partyRoster, this.player.classId, outcome.burstEnergyGain, 0);
        this.audio.playPerfectDodge();
        this.vfx.spawnShockwave(this.playerPos, 3.2, 0x22d3ee, 0.35);
        this.hud.spawnFloatingNumber(
          this.playerPos.clone().add(new THREE.Vector3(0, 2.4, 0)),
          signal === 'red' ? '✨ NÉ ĐÒN ĐỎ HOÀN MỸ!' : '✨ NÉ HOÀN MỸ!',
          '#38bdf8',
          19
        );
      }
      return;
    }

    if (outcome.kind === 'parried') {
      this.parryTimer = 0;
      if (outcome.resetParryCd) this.parryCd = 0;
      this.invulnTimer = Math.max(this.invulnTimer, 0.55);
      this.hitStopTimer = Math.max(this.hitStopTimer, 0.09);
      this.cameraRig.addShake(0.32);
      sharedStyleUniforms.uImpactPulse.value = Math.max(sharedStyleUniforms.uImpactPulse.value, 0.78);
      gainBladeSpirit(this.player, outcome.bladeSpiritGain);
      this.player.mp = Math.min(this.player.maxMp, this.player.mp + outcome.mpGain);
      grantPartyElementalEnergy(this.partyRoster, this.player.classId, outcome.burstEnergyGain, 0);
      this.audio.playParryClash();
      this.vfx.spawnParryClashBurst(this.playerPos);
      this.hengdao?.triggerSlashTrail(0.65);
      this.playerAnimator?.playOnce('attack2', 0.34, 1.8, 0.03);
      this.hud.spawnFloatingNumber(
        this.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
        '🛡️ PHẢN ĐÒN HOÀN MỸ!',
        '#38bdf8',
        21
      );

      if (attacker && attacker.state !== 'dead') {
        attacker.state = 'stunned';
        attacker.stunTimer = Math.max(attacker.stunTimer, outcome.stunAttackerSec);
        attacker.animator.playOnce('hit', 0.48, 1.0);
        this.playerYaw = Math.atan2(attacker.position.x - this.playerPos.x, attacker.position.z - this.playerPos.z);
        const clsNow = HERO_CLASSES[this.player.classId];
        const dao = computeDaoFruitBonuses(this.ownedDaoFruits);
        this.enemies.applyPostureHit(attacker, 42 * dao.postureMult);
        this.dealDamageToEnemy(attacker, 1.65, clsNow.element, 1.0);
        if (dao.parrySummonsSwords) {
          this.fireParryFlyingSwords(attacker, clsNow.element, ELEMENT_BADGES[clsNow.element].colorHex);
        }
        this.hud.spawnFloatingNumber(
          attacker.position.clone().add(new THREE.Vector3(0, attacker.archetype.targetHeight + 0.55, 0)),
          '💫 CHOÁNG · PHẢN TRẢM!',
          '#fbbf24',
          17
        );
      }
      return;
    }

    if (outcome.kind === 'guard_broken') {
      this.parryTimer = 0;
      this.parryCd = PARRY_GUARD_BREAK_COOLDOWN;
      this.invulnTimer = 0;
      this.audio.playGuardBreak();
      this.vfx.spawnGuardBreakShatter(this.playerPos);
      this.cameraRig.addShake(0.38);
      this.hud.spawnFloatingNumber(
        this.playerPos.clone().add(new THREE.Vector3(0, 2.55, 0)),
        '💥 PHÁ THỦ! ĐÒN ĐỎ PHẢI NÉ!',
        '#ef4444',
        20
      );
    } else if (this.invulnTimer > 0) {
      return;
    }

    const cls = HERO_CLASSES[this.player.classId];
    const scaledRaw = Math.round(rawDamage * outcome.damageMultiplier);
    const res = calculateDamage({
      rawAttack: scaledRaw,
      targetDefense: computePlayerDefense(this.player),
      attackerElement,
      defenderElement: cls.element,
      critChance: 0.1,
      shieldActive: this.player.shieldTimer > 0 && outcome.kind !== 'guard_broken',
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

    // HIGHEST PRIORITY (Phase 2): Sekiro / Wukong Cinematic Execution Finisher on Posture-Broken Enemy!
    const executable = this.enemies.getExecutableEnemy(this.playerPos, 5.4);
    if (executable) {
      return {
        label: `⚡ [E] TRẢM SÁT · KẾT LIỄU ${executable.displayName.toUpperCase()}!`,
        action: () => this.executeBrokenEnemy(executable),
      };
    }

    // Towering Sơn Môn Zone Portals (lightweight zone streaming on cross!)
    for (const zp of this.world.zonePortals) {
      if (Math.hypot(this.playerPos.x - zp.position.x, this.playerPos.z - zp.position.z) < 6.2) {
        return {
          label: `[E] Bước qua ${zp.label}`,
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

    const allElders = this.world.elders && this.world.elders.length > 0 ? this.world.elders : null;
    if (allElders) {
      for (const el of allElders) {
        if (this.playerPos.distanceTo(el.position) < 3.5) {
          const gIcon = el.gender === 'female' ? '♀' : '♂';
          return {
            label: `[E] Nói chuyện ${gIcon} ${el.name}`,
            action: () => this.talkToElder(el),
          };
        }
      }
    } else if (this.playerPos.distanceTo(this.world.elder.position) < 3.4) {
      return {
        label: '[E] Nói chuyện Trưởng Lão (Nhiệm vụ · Đột Phá · Đan Dược)',
        action: () => this.talkToElder(),
      };
    }

    if (this.world.isOpenWorld) {
      const talk = this.questWorld.findInteraction(this.playerPos);
      if (talk) return talk;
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
      if (e) {
        if (e.state !== 'dead') alive += 1;
      } else if (this.enemies.pendingSpawns.some((sp) => sp.id === id)) {
        alive += 1;
      }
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

  /** Phase 2: Cinematic Execution Finisher ([E] Trảm Sát) on a Posture-broken enemy! */
  private executeBrokenEnemy(enemy: EnemyEntity): void {
    if (!this.world || enemy.state === 'dead' || enemy.posture.brokenTimer <= 0) return;
    const cls = HERO_CLASSES[this.player.classId];
    const dao = computeDaoFruitBonuses(this.ownedDaoFruits);
    const toEnemy = new THREE.Vector3().subVectors(enemy.position, this.playerPos).setY(0);
    const dist = toEnemy.length();
    if (dist > 0.1) {
      toEnemy.normalize();
      this.playerYaw = Math.atan2(toEnemy.x, toEnemy.z);
      const snapDist = Math.max(0, dist - 1.55);
      if (snapDist > 0.2) {
        this.playerPos.addScaledVector(toEnemy, snapDist);
        this.playerPos.y = this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);
      }
    }

    this.drawWeaponToHand(3.6);
    this.invulnTimer = Math.max(this.invulnTimer, 0.9);
    this.hitStopTimer = 0.14;
    this.combatSlowMoTimer = 0.36;
    this.combatFocusTimer = Math.max(this.combatFocusTimer, 8.0);
    sharedStyleUniforms.uImpactPulse.value = 1.0;
    this.cameraRig.triggerCinematicZoom(0.58, -11, -1.7);
    this.cameraRig.addShake(0.48);
    this.hengdao?.triggerSlashTrail(1.0);
    this.playerAnimator?.playOnce('attack3', 0.56, 1.25, 0.03);
    this.audio.playParryClash();
    this.audio.playElectricCrack();

    const exec = resolveExecutionFinisher({
      playerAttack: Math.round(computePlayerAttack(this.player) * dao.attackMult),
      playerMaxHp: this.player.maxHp,
      targetHp: enemy.hp,
      targetMaxHp: enemy.maxHp,
      isBoss: Boolean(enemy.archetype.isBoss),
      isMiniBoss: Boolean(enemy.archetype.isMiniBoss),
      bonusMult: dao.executionMult,
    });

    enemy.posture.brokenTimer = 0;
    enemy.posture.posture = 0;
    enemy.posture.executedCount += 1;

    this.vfx.spawnShockwave(enemy.position, 5.4, 0xfbbf24, 0.72);
    this.vfx.spawnHeavyWideSlashArc(this.playerPos, this.playerYaw, 0xfbbf24, 4.6, Math.PI * 1.15, 0.45);
    this.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xfef08a, 28);

    const { killed } = this.enemies.damageEnemy(enemy, exec.damage, toEnemy);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + exec.healHp);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + exec.restoreMp);
    gainBladeSpirit(this.player, exec.gainSpirit);

    this.hud.spawnFloatingNumber(
      enemy.position.clone().add(new THREE.Vector3(0, enemy.archetype.targetHeight + 0.75, 0)),
      `⚔️ TRẢM SÁT · ${exec.damage}!`,
      '#fef08a',
      26
    );

    if (dao.executionExplodesAoe) {
      this.vfx.spawnShockwave(enemy.position, 7.2, 0xf97316, 0.75);
      for (const other of this.enemies.enemies) {
        if (other.state !== 'dead' && other.id !== enemy.id && other.position.distanceTo(enemy.position) <= 7.2) {
          this.dealDamageToEnemy(other, 2.0, cls.element, 0.35, true, false);
        }
      }
    }
    if (killed) {
      this.onEnemyKilled(enemy);
    }
  }

  /** Roguelite Dao Fruit trigger: Vạn Kiếm Quy Tông launches 3 homing Spirit Swords on Parry / Assist! */
  private fireParryFlyingSwords(target: EnemyEntity, element: ElementType, colorHex: number): void {
    const dir = new THREE.Vector3().subVectors(target.position, this.playerPos).setY(0).normalize();
    const atk = computePlayerAttack(this.player);
    for (const angleOff of [-0.22, 0, 0.22]) {
      const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOff);
      this.vfx.spawnBladeWave({
        origin: this.playerPos.clone().add(new THREE.Vector3(0, 1.35, 0)),
        direction: d,
        speed: 22,
        damage: Math.round(atk * 0.95),
        element,
        color: colorHex,
        scale: 0.72,
      });
    }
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
    if (chest.isGold) {
      setTimeout(() => this.promptDaoFruitChoice(`Bảo Rương Hoàng Kim · ${chest.label}`), 450);
    }
    this.persistProgress();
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

    this.bus.emit({ type: 'dungeon:gate_unlocked' });
    this.persistProgress();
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

      if (p.life <= 0 || isPointBlocked(p.position.x, p.position.z, this.world.colliders, 0.15, p.position.y)) {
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
          if (this.parryTimer > 0) {
            // Deflect enemy projectile right back at the enemy for 2.2x damage!
            p.fromPlayer = true;
            p.velocity.negate().multiplyScalar(1.65);
            p.damage = Math.round(Math.max(p.damage * 2.2, computePlayerAttack(this.player) * 1.4));
            p.color = 0x38bdf8;
            p.life = Math.max(p.life, 2.0);
            this.parryTimer = 0;
            this.parryCd = 0;
            this.invulnTimer = Math.max(this.invulnTimer, 0.35);
            this.hitStopTimer = Math.max(this.hitStopTimer, 0.06);
            gainBladeSpirit(this.player, 18);
            this.player.mp = Math.min(this.player.maxMp, this.player.mp + 15);
            this.audio.playParryClash();
            this.vfx.spawnParryClashBurst(this.playerPos);
            this.hud.spawnFloatingNumber(
              this.playerPos.clone().add(new THREE.Vector3(0, 2.45, 0)),
              '🛡️ PHẢN TIỄN!',
              '#38bdf8',
              20
            );
          } else {
            this.damagePlayer(p.damage, p.element, 'blue');
            this.vfx.spawnBurst(p.position, p.color, 8);
            this.vfx.removeProjectile(i);
          }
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
          this.bus.emit({ type: 'dungeon:key_collected' });
          this.hud.spawnFloatingNumber(this.playerPos.clone().add(new THREE.Vector3(0, 2.5, 0)), '🗝️ CHÌA KHÓA BÍ CẢNH!', '#fbbf24', 18);
        }
        if (drop.kind === 'key') {
          this.audio.playBreakthrough();
        } else {
          this.audio.playCoinPickup();
        }
        this.vfx.removeLoot(i);
        this.persistProgress();
      }
    }
  }

  private updateWorldAnimations(dt: number): void {
    if (!this.world) return;
    if (this.world.elders && this.world.elders.length > 0) {
      for (const el of this.world.elders) {
        el.animator.update(dt);
        el.auraRing.rotation.z += dt * 0.9;
      }
    } else {
      this.world.elder.animator.update(dt);
      this.world.elder.auraRing.rotation.z += dt * 0.9;
    }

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

    // Keep exactly 2 pooled PointLights attached to the 2 nearest lanterns within 28m (never toggling .visible!)
    let best1Idx = -1;
    let best2Idx = -1;
    let best1DistSq = 28 * 28;
    let best2DistSq = 28 * 28;
    const torches = this.world.torches;
    for (let i = 0; i < torches.length; i++) {
      const t = torches[i];
      const dx = t.position.x - this.playerPos.x;
      const dz = t.position.z - this.playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < best1DistSq) {
        best2DistSq = best1DistSq;
        best2Idx = best1Idx;
        best1DistSq = dSq;
        best1Idx = i;
      } else if (dSq < best2DistSq) {
        best2DistSq = dSq;
        best2Idx = i;
      }
      if (dSq < 32 * 32) {
        const flicker = Math.sin(this.elapsed * 9 + t.phase) * 0.14 + Math.cos(this.elapsed * 15 + t.phase) * 0.08;
        t.flame.scale.setScalar(0.95 + flicker);
      }
    }
    const winners = [best1Idx, best2Idx];
    for (let p = 0; p < 2; p++) {
      const pl = this.pooledTorchLights[p];
      const idx = winners[p];
      if (idx >= 0) {
        const t = torches[idx];
        const flicker = Math.sin(this.elapsed * 9 + t.phase) * 0.14 + Math.cos(this.elapsed * 15 + t.phase) * 0.08;
        pl.position.copy(t.position);
        if (t.color !== undefined) pl.color.setHex(t.color);
        pl.intensity = t.baseIntensity * (1 + flicker);
      } else {
        pl.intensity = 0;
      }
    }
  }

  private updateQuests(dt: number): void {
    this.skillHitWindow = Math.max(0, this.skillHitWindow - dt);
    const inOpenWorld = Boolean(this.world?.isOpenWorld);
    if (inOpenWorld && !this.isZoneLoading) this.questWorld.update(dt, this.elapsed, this.playerPos, this.enemies.enemies);
    this.questTickTimer += dt;
    if (this.questTickTimer < 0.25) return;
    this.questTickTimer = 0;
    this.quests.tick();
    if (inOpenWorld) {
      this.bus.emit({ type: 'player:moved', zoneId: this.currentZoneId, x: this.playerPos.x, z: this.playerPos.z });
    }
    this.questUi.updateTracker({
      isOpenWorld: inOpenWorld,
      dungeonQuest: this.quest,
      regionLabel: this.currentRegionName,
      markers: this.questWorld.getMarkers(),
      playerX: this.playerPos.x,
      playerZ: this.playerPos.z,
      escortHp: this.quests.isActive(ESCORT_QUEST_ID) ? this.questWorld.escortHp : null,
    });
  }

  private loop(now: number): void {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.mode === 'title') {
      sharedStyleUniforms.uTime.value = this.elapsed;
      this.updateWorldAnimations(dt);
      this.playerAnimator?.update(dt);
      const previewStage = Math.floor((this.elapsed / 3.2) % 3) as 0 | 1 | 2;
      this.hengdao?.setForm(previewStage);
      this.hengdao?.update(dt);
      if (this.playerRoot) {
        const ret = this.heroSelectReturnState;
        const anchorX = ret ? ret.pos.x : 0;
        const anchorZ = ret ? ret.pos.z : 5.0;
        const waterFloor =
          this.world?.liquidStyle && this.world.liquidStyle !== 'none' && this.world.waterLevel !== undefined
            ? this.world.waterLevel + 0.08
            : -Infinity;
        const titleY = ret
          ? Math.max(ret.pos.y, waterFloor)
          : this.world
            ? this.world.getGroundHeight(0, 5.0)
            : 0;
        this.playerRoot.position.set(anchorX, titleY, anchorZ);
        this.playerRoot.rotation.y = Math.sin(this.elapsed * 0.55) * 0.65;
        this.playerFillLight.position.set(anchorX + 0.3, titleY + 1.85, anchorZ + 1.4);
        this.camera.position.set(anchorX + 0.35, titleY + 1.42, anchorZ + 2.55);
        this.camera.lookAt(anchorX, titleY + 1.05, anchorZ);
      } else {
        this.camera.position.set(0.35, 1.42, 7.55);
        this.camera.lookAt(0, 1.05, 5.0);
      }
      this.audio.updateBgm(dt, false, true);
      this.renderScene();
      return;
    }

    if (this.mode === 'playing' && this.world) {
      this.playTimeSeconds += dt;
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 30) {
        this.autoSaveTimer = 0;
        this.persistProgress();
      }
      // Hit-Stop & Cinematic Slow-Mo (Parry Assist / Execution Finisher)
      let simDt = dt;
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

      // Phase 3: Tick Playable Heavenly Tribulation (Độ Kiếp Thiên Lôi & Tâm Ma)
      const targetTribDark = this.tribulation?.active ? 1.0 : 0.0;
      sharedStyleUniforms.uTribulationDarkness.value = THREE.MathUtils.lerp(
        sharedStyleUniforms.uTribulationDarkness.value,
        targetTribDark,
        1 - Math.exp(-2.8 * dt)
      );
      if (this.tribulation?.active && this.player.hp > 0) {
        const tribRes = tickTribulationTrial(this.tribulation, simDt, { x: this.playerPos.x, z: this.playerPos.z });
        if (tribRes.spawnHeartDemon) {
          const sx = this.playerPos.x + Math.sin(this.playerYaw) * 6.5;
          const sz = this.playerPos.z + Math.cos(this.playerYaw) * 6.5;
          this.enemies.spawnHeartDemon(
            sx,
            sz,
            HERO_CLASSES[this.player.classId].modelKey,
            this.player.maxHp,
            computePlayerAttack(this.player),
            this.tribulation.targetRealmName
          );
          this.hud.showToast('👁️ TÂM MA PHÂN THÂN XUẤT HIỆN! Hãy chém hạ chính bóng ma của ngươi!');
        }
        if (tribRes.spawnWarningAt) {
          const wPos = new THREE.Vector3(
            tribRes.spawnWarningAt.x,
            this.world.getGroundHeight(tribRes.spawnWarningAt.x, tribRes.spawnWarningAt.z),
            tribRes.spawnWarningAt.z
          );
          this.vfx.spawnTelegraph(wPos, tribRes.spawnWarningAt.radius, 1.15, 0, () => { }, 0xa855f7);
          this.audio.playElectricCrack();
        }
        if (tribRes.strikeNowAt) {
          const sPos = new THREE.Vector3(
            tribRes.strikeNowAt.x,
            this.world.getGroundHeight(tribRes.strikeNowAt.x, tribRes.strikeNowAt.z),
            tribRes.strikeNowAt.z
          );
          this.vfx.spawnLightningBolt(sPos, 0xc084fc);
          this.vfx.spawnShockwave(sPos, tribRes.strikeNowAt.radius * 1.25, 0xa855f7, 0.55);
          this.cameraRig.addShake(0.42);
          this.audio.playBreakthrough();
          const pDist = Math.hypot(this.playerPos.x - sPos.x, this.playerPos.z - sPos.z);
          if (pDist <= tribRes.strikeNowAt.radius + 0.35) {
            this.damagePlayer(tribRes.strikeNowAt.damage, 'Loi', 'blue');
          } else {
            this.hud.spawnFloatingNumber(
              this.playerPos.clone().add(new THREE.Vector3(0, 2.4, 0)),
              `⚡ ĐỘ KIẾP ĐỢT ${tribRes.strikeNowAt.waveNumber}/${this.tribulation.totalWaves}!`,
              '#fde047',
              18
            );
          }
        }
        this.hud.updateTribulationBanner(this.tribulation);
        if (tribRes.completed) {
          this.tribulation = null;
          this.completeBreakthroughNow();
        }
      } else if (this.tribulation?.active && this.player.hp <= 0) {
        this.tribulation = null;
        this.hud.updateTribulationBanner(null);
      }

      // Hold-LMB (>0.28s) seamlessly enters 3-Tier Charged Skill on ground (guarded 1-shot per hold -> ZERO spam!)
      if (
        this.lmbHolding &&
        !this.lmbChargeAttempted &&
        !this.chargeActive &&
        this.qinggong.mode === 'ground' &&
        !this.hud.isModalOpen() &&
        performance.now() - this.lmbDownTime >= 280
      ) {
        this.lmbChargeAttempted = true;
        this.startChargeSkill();
      }

      this.basicCd = Math.max(0, this.basicCd - simDt);
      this.verticalCd = Math.max(0, this.verticalCd - simDt);
      this.plungeLightningCd = Math.max(0, this.plungeLightningCd - simDt);
      this.dashCd = Math.max(0, this.dashCd - simDt);
      this.dodgeWindowTimer = Math.max(0, this.dodgeWindowTimer - dt);
      this.perfectDodgeCd = Math.max(0, this.perfectDodgeCd - dt);
      this.parryTimer = Math.max(0, this.parryTimer - dt);
      this.parryCd = Math.max(0, this.parryCd - simDt);
      this.partySwapCd = Math.max(0, this.partySwapCd - dt);
      this.chargeCd = Math.max(0, this.chargeCd - simDt);
      this.invulnTimer = Math.max(0, this.invulnTimer - simDt);
      this.player.shieldTimer = Math.max(0, this.player.shieldTimer - simDt);
      this.player.hasteTimer = Math.max(0, this.player.hasteTimer - simDt);
      for (let i = 0; i < 3; i++) this.skillCds[i] = Math.max(0, this.skillCds[i] - simDt);
      this.ultCd = Math.max(0, this.ultCd - simDt);
      this.extraSkillCd = Math.max(0, this.extraSkillCd - simDt);

      // Tick off-field party cooldowns & sync active heroine snapshot
      tickPartyOffField(this.partyRoster, this.player.classId, simDt);
      const activeMember = this.partyRoster[this.player.classId];
      if (activeMember) {
        activeMember.hp = this.player.hp;
        activeMember.maxHp = this.player.maxHp;
        activeMember.mp = this.player.mp;
        activeMember.maxMp = this.player.maxMp;
        activeMember.skillCds = [...this.skillCds] as [number, number, number];
        activeMember.ultCd = this.ultCd;
        activeMember.chargeCd = this.chargeCd;
      }

      this.updateChargeSkill(simDt);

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
          } else if (act === 'vertical' && this.basicCd <= 0 && this.verticalCd <= 0) {
            this.bufferedAction = null;
            this.tryVerticalAttack();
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
        this.waterToastCd = Math.max(0, this.waterToastCd - dt);
        const move = this.getInputDirection();
        const groundY =
          this.world.getWalkableHeight?.(this.playerPos.x, this.playerPos.z, this.playerPos.y) ??
          this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);
        const liquidStyle = this.world.liquidStyle ?? 'none';
        const waterLevel = this.world.waterLevel;
        const isLavaZone = liquidStyle === 'lava';

        // Step vertical Qinggong, Water Buoyancy, Swimming & Lăng Ba Vi Bộ (Thủy Thượng Phiêu) physics!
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
          waterLevel,
          liquidStyle,
        });

        if (qRes.enteredWater) {
          this.vfx.spawnWaterSplash(
            this.playerPos.x,
            qRes.waterSurfaceY,
            this.playerPos.z,
            qRes.splashStrength,
            isLavaZone
          );
          this.audio.playWaterSplash(qRes.splashStrength);
          if (qRes.splashStrength > 0.65) {
            this.cameraRig.addShake(0.18 * qRes.splashStrength);
          }
          if (this.qinggong.mode === 'swim' && this.waterToastCd <= 0) {
            this.waterToastCd = 6.0;
            this.hud.showToast('🌊 Đang bơi! Giữ [Shift] + Di chuyển để thi triển Lăng Ba Vi Bộ · [Space] Nhảy khỏi nước!');
          }
        }

        if (qRes.waterRunStarted) {
          this.vfx.spawnWaterStepLotus(this.playerPos.x, qRes.waterSurfaceY, this.playerPos.z, isLavaZone);
          this.vfx.spawnWaterSplash(this.playerPos.x, qRes.waterSurfaceY, this.playerPos.z, 0.56, isLavaZone);
          this.audio.playWaterStep(true);
          if (this.waterToastCd <= 0) {
            this.waterToastCd = 4.5;
            this.hud.spawnFloatingNumber(
              this.playerPos.clone().add(new THREE.Vector3(0, 2.3, 0)),
              isLavaZone ? '🔥 Đạp Hỏa Lăng Ba!' : '🪷 Lăng Ba Vi Bộ!',
              isLavaZone ? '#fbbf24' : '#5eead4',
              18
            );
          }
        }

        if (qRes.lavaBurned) {
          this.vfx.spawnWaterSplash(this.playerPos.x, qRes.waterSurfaceY, this.playerPos.z, 0.65, true);
          this.audio.playLavaSizzle();
          this.damagePlayer(Math.max(8, Math.round(this.player.maxHp * 0.06)), 'Hoa');
          if (this.waterToastCd <= 0) {
            this.waterToastCd = 3.0;
            this.hud.showToast('🔥 Nham thạch bỏng rát! Giữ [Shift] Lăng Ba Vi Bộ hoặc [Space]/[G] Khinh Công!');
          }
        }

        if (qRes.staminaDepleted) {
          this.hud.showToast(
            this.qinggong.mode === 'swim'
              ? 'Khí Lực Lăng Ba đã cạn — Hạ xuống bơi lội hồi phục!'
              : 'Khí Lực Khinh Công đã cạn — Đang hạ cánh hồi phục!'
          );
        }

        const waterSpeedFactor =
          this.qinggong.mode === 'water_run'
            ? 1.62
            : this.qinggong.mode === 'swim'
              ? 0.54
              : this.qinggong.isWading
                ? 0.82
                : 1.0;
        const baseMoveSpd = cls.moveSpeed * hasteFactor * altarSpdFactor * slowFactor;
        const activeMaxSpd =
          this.qinggong.mode === 'soar'
            ? Math.max(groundMaxSpd, qRes.soarSpeed)
            : this.qinggong.mode === 'plunge'
              ? 3.0
              : this.qinggong.mode === 'water_run' || this.qinggong.mode === 'swim'
                ? baseMoveSpd * waterSpeedFactor
                : groundMaxSpd * waterSpeedFactor;

        if (this.dashTimer > 0) {
          this.dashTimer -= dt;
          this.playerVel.copy(this.dashDir).multiplyScalar(17.8);
        } else {
          const swingFactor = this.chargeActive
            ? 0.36
            : this.playerAnimator?.isLocked() && this.qinggong.mode === 'ground'
              ? 0.65
              : 1.0;
          const desiredVx = move.x * activeMaxSpd * swingFactor;
          const desiredVz = move.z * activeMaxSpd * swingFactor;

          const isOnIce =
            liquidStyle === 'ice' &&
            waterLevel !== undefined &&
            this.qinggong.mode === 'ground' &&
            groundY <= waterLevel + 0.08;
          const accelRate =
            this.qinggong.mode === 'soar'
              ? 8.5
              : this.qinggong.mode === 'swim'
                ? 7.5
                : this.qinggong.mode === 'water_run'
                  ? 16
                  : isOnIce
                    ? 10.5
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
            const turnRate =
              this.qinggong.mode === 'soar' ? 8.5 : this.qinggong.mode === 'swim' ? 7.2 : 13.5;
            const stepYaw = diff * Math.min(1, dt * turnRate);
            this.playerYaw += stepYaw;
            turnDelta = diff;
          }
        }

        // Decay combat lunge velocity smoothly
        this.lungeVel.multiplyScalar(Math.exp(-13 * dt));

        this.playerPos.x += (this.playerVel.x + this.lungeVel.x) * dt;
        this.playerPos.z += (this.playerVel.z + this.lungeVel.z) * dt;

        // Always resolve 3D height-aware collisions: blocks walls, cliffs, boulders, trees & pavilions at their true height,
        // while allowing flight cleanly ABOVE low rocks/trees and standing cleanly ON TOP of walkable boulders/cliffs!
        const resolved = resolveCircleCollisions(
          this.playerPos.x,
          this.playerPos.z,
          0.55,
          this.world.colliders,
          qRes.nextY
        );
        this.playerPos.x = resolved.x;
        this.playerPos.z = resolved.z;

        // Keep player smoothly inside the vast Open Zone playable boundary even while flying or swimming!
        if (this.world.isOpenWorld) {
          const rMax = OPEN_ZONE_PLAYABLE_RADIUS - 3;
          const distFromOrigin = Math.hypot(this.playerPos.x, this.playerPos.z);
          if (distFromOrigin > rMax) {
            const s = rMax / distFromOrigin;
            this.playerPos.x *= s;
            this.playerPos.z *= s;
          }
        }

        const rawFinalGroundY =
          this.world.getWalkableHeight?.(this.playerPos.x, this.playerPos.z, qRes.nextY) ??
          this.world.getGroundHeight(this.playerPos.x, this.playerPos.z);
        const finalGroundY =
          liquidStyle === 'ice' && waterLevel !== undefined
            ? Math.max(rawFinalGroundY, waterLevel)
            : rawFinalGroundY;
        this.playerPos.y = Math.max(finalGroundY, qRes.nextY);

        // Handle Landing & Aerial Plunge Slam AoE Impact (with 6s Lightning/Damage Cooldown!)
        if (qRes.landed) {
          if (qRes.plungeImpactMultiplier > 0) {
            const plungeRes = resolvePlungeImpact(qRes.plungeImpactMultiplier, this.plungeLightningCd);
            if (plungeRes.spawnsLightning && plungeRes.dealsDamage) {
              this.plungeLightningCd = plungeRes.nextCooldown;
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
              // On cooldown: clean drop landing only — ZERO lightning VFX and ZERO AoE damage!
              this.vfx.spawnAirStepRing(this.playerPos, 0xcbd5e1, 1.45);
              this.playerAnimator?.playOnce('attack3', 0.26, 1.6, 0.05);
              this.hud.spawnFloatingNumber(
                this.playerPos.clone().add(new THREE.Vector3(0, 2.2, 0)),
                `⏳ Không Trung Trảm hồi chiêu (${this.plungeLightningCd.toFixed(1)}s)`,
                '#94a3b8',
                15
              );
            }
          } else {
            this.vfx.spawnAirStepRing(this.playerPos, 0xcbd5e1, 1.35);
          }
        }

        // Emit trailing wind streaks while soaring, feather-gliding, or Lăng Ba Vi Bộ water-running!
        const horizSpd = Math.hypot(this.playerVel.x, this.playerVel.z);
        if (
          (this.qinggong.mode === 'soar' && horizSpd > 4.0) ||
          (this.qinggong.mode === 'air' && this.qinggong.glideActive) ||
          (this.qinggong.mode === 'water_run' && horizSpd > 5.5)
        ) {
          this.windStreakTimer -= dt;
          if (this.windStreakTimer <= 0) {
            this.windStreakTimer =
              this.qinggong.mode === 'water_run'
                ? 0.075
                : this.qinggong.mode === 'air'
                  ? 0.14
                  : this.qinggong.soarBoostActive
                    ? 0.045
                    : 0.085;
            const fwd = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
            this.vfx.spawnWindStreak(
              this.playerPos,
              fwd,
              this.qinggong.mode === 'water_run'
                ? isLavaZone
                  ? 0xfbbf24
                  : 0x5eead4
                : this.qinggong.soarBoostActive
                  ? 0x38bdf8
                  : 0x99f6e4
            );
          }
        }

        // Smooth animation controller: Ground / Wading / Swimming / Lăng Ba Vi Bộ / Aerial!
        const speedRatio = horizSpd / Math.max(0.1, cls.moveSpeed);
        if (this.qinggong.mode === 'swim' || this.qinggong.mode === 'water_run') {
          this.playerAnimator?.updateWaterState(this.qinggong.mode, horizSpd, this.qinggong.swimBobPhase);
          this.waterVfxTimer -= dt;
          if (this.waterVfxTimer <= 0) {
            const wY = waterLevel ?? this.playerPos.y;
            if (this.qinggong.mode === 'water_run') {
              this.waterVfxTimer = 0.16;
              this.vfx.spawnWaterStepLotus(this.playerPos.x, wY, this.playerPos.z, isLavaZone);
              this.audio.playWaterStep(true);
            } else if (horizSpd > 0.45) {
              this.waterVfxTimer = 0.34;
              this.vfx.spawnWaterRipple(this.playerPos.x, wY, this.playerPos.z, 2.45);
              this.audio.playSwimStroke();
            } else {
              this.waterVfxTimer = 0.82;
              this.vfx.spawnWaterRipple(this.playerPos.x, wY, this.playerPos.z, 1.85);
            }
          }
        } else if (this.qinggong.mode === 'ground') {
          this.playerAnimator?.updateLocomotion(speedRatio);
          // Rhythmic surface-aware footstep SFX + shallow water wading ripples!
          if (horizSpd > 1.8 && this.dashTimer <= 0) {
            this.footstepTimer -= dt;
            if (this.footstepTimer <= 0) {
              this.footstepTimer = isSprinting ? 0.27 : 0.39;
              if (this.qinggong.isWading && waterLevel !== undefined) {
                this.vfx.spawnWaterRipple(this.playerPos.x, waterLevel, this.playerPos.z, 1.65);
                this.audio.playWaterStep(false);
              } else {
                const surface = !this.world.isOpenWorld
                  ? 'stone'
                  : this.currentZoneId === 'snow_peaks'
                    ? 'snow'
                    : Math.hypot(this.playerPos.x, this.playerPos.z) < 25
                      ? 'stone'
                      : 'grass';
                this.audio.playFootstep(surface, isSprinting);
              }
            }
          } else {
            this.footstepTimer = 0.08;
          }
        } else {
          this.playerAnimator?.updateAerialState(
            this.qinggong.mode,
            horizSpd,
            this.qinggong.soarBoostActive,
            this.qinggong.glideActive
          );
        }

        // Dynamic FOV: tight dramatic zoom-in during Charged Skill, or boost when dashing/soaring/Lăng Ba Vi Bộ!
        if (this.chargeActive) {
          this.cameraRig.setChargeZoom(this.chargeElapsed / CHARGE_MAX_SECONDS);
        } else {
          this.cameraRig.setBoostFov(
            this.dashTimer > 0 ||
            this.qinggong.mode === 'water_run' ||
            (isSprinting && speedRatio > 0.7) ||
            this.qinggong.soarBoostActive ||
            (this.qinggong.mode === 'soar' && horizSpd > 12) ||
            this.player.bladeForm === 2
          );
        }

        // Graceful banking & pitch for Soaring, Lăng Ba Vi Bộ water-skimming, and Horizontal Swimming!
        const bankScale =
          this.qinggong.mode === 'soar' ? 0.22 : this.qinggong.mode === 'water_run' ? 0.16 : 0.09;
        const maxBank =
          this.qinggong.mode === 'soar' ? 0.34 : this.qinggong.mode === 'water_run' ? 0.22 : 0.08;
        const swimRoll =
          this.qinggong.mode === 'swim' && horizSpd > 0.45
            ? Math.sin(this.qinggong.swimBobPhase) * 0.14
            : 0;
        const targetBank =
          THREE.MathUtils.clamp(-turnDelta * bankScale * Math.min(1.5, speedRatio), -maxBank, maxBank) + swimRoll;
        const targetFlightPitch =
          this.qinggong.mode === 'swim'
            ? horizSpd > 0.45
              ? 0.92 // Sleek horizontal breaststroke/freestyle swim posture!
              : 0.14 // Gentle upright treading water posture
            : this.qinggong.mode === 'water_run'
              ? 0.24 // Agile forward Wuxia Lăng Ba Vi Bộ sprint lean!
              : this.qinggong.mode === 'air' && this.qinggong.glideActive
                ? horizSpd > 1.5
                  ? 0.15
                  : 0.05
                : this.qinggong.mode === 'soar' && horizSpd > 3.5
                  ? this.qinggong.soarBoostActive
                    ? 0.34
                    : 0.22
                  : 0;
        this.currentBankAngle = THREE.MathUtils.lerp(this.currentBankAngle, targetBank, 1 - Math.exp(-10 * dt));
        this.currentFlightPitch = THREE.MathUtils.lerp(this.currentFlightPitch, targetFlightPitch, 1 - Math.exp(-8.5 * dt));
        if (this.playerAuraRing) {
          this.playerAuraRing.visible =
            this.qinggong.mode === 'ground' &&
            !this.qinggong.isWading &&
            this.graphicsQuality !== 'ultra';
        }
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
      // Restrained realistic front face key-fill (preserves deep PBR shadow contrast!)
      this.playerFillLight.position.set(
        this.playerPos.x + Math.sin(this.playerYaw) * 1.45,
        this.playerPos.y + 1.95,
        this.playerPos.z + Math.cos(this.playerYaw) * 1.45
      );
      this.playerFillLight.intensity = this.timeOfDay === 'night' ? 0.58 : this.timeOfDay === 'sunset' ? 0.44 : 0.34;
      if (this.playerShieldMesh) {
        this.playerShieldMesh.visible = this.player.shieldTimer > 0;
        this.playerShieldMesh.rotation.y += dt * 1.6;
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
          onMeleeHitPlayer: (enemy, dmg, signal) => this.damagePlayer(dmg, enemy.archetype.element, signal, enemy),
          onSkillHitPlayer: (dmg, elem, signal, attacker) => this.damagePlayer(dmg, elem, signal, attacker),
          onAttackSignal: (signal) => this.audio.playAttackWarning(signal),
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

      this.updateThunderStorms(simDt);
      this.updateProjectiles(simDt);
      this.updateHazardsAndPools(simDt);
      this.updateLootPickups(simDt);

      // Tick Genshin Elemental Auras, Superconduct DEF Shred & Burning DoT on alive enemies!
      for (const e of this.enemies.enemies) {
        if (e.state === 'dead') continue;
        if (e.auraTimer > 0) {
          e.auraTimer = Math.max(0, e.auraTimer - simDt);
          if (e.auraTimer <= 0) e.auraElement = null;
        }
        if (e.defShredTimer > 0) {
          e.defShredTimer = Math.max(0, e.defShredTimer - simDt);
        }
        if (e.burningTimer > 0) {
          e.burningTimer = Math.max(0, e.burningTimer - simDt);
          e.burningTickTimer -= simDt;
          if (e.burningTickTimer <= 0) {
            e.burningTickTimer = 0.65;
            const burnDmg = Math.max(6, Math.round(computePlayerAttack(this.player) * 0.42));
            const { killed } = this.enemies.damageEnemy(e, burnDmg);
            this.vfx.spawnBurst(e.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xf97316, 4);
            this.hud.spawnFloatingNumber(
              e.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, e.archetype.targetHeight + 0.25, 0)),
              `🔥 ${burnDmg}`,
              '#fb923c',
              15
            );
            if (killed) this.onEnemyKilled(e);
          }
        }
      }

      this.vfx.update(simDt, this.playerPos, (energyGain, mpGain) => {
        grantPartyElementalEnergy(this.partyRoster, this.player.classId, energyGain, mpGain);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + mpGain);
        this.audio.playOrbCollect();
      });
      this.updateWorldAnimations(simDt);
      this.updateQuests(simDt);
      if (this.playerOutfitAccessory && typeof this.playerOutfitAccessory.userData.updateAccessory === 'function') {
        (this.playerOutfitAccessory.userData.updateAccessory as (t: number) => void)(this.elapsed);
      }
      this.cameraRig.update(this.playerPos, dt, this.playerVel, this.world.colliders);

      // Throttle DOM HUD updates (~15 Hz) and 2D Minimap redraws (~12 Hz) to avoid 60 FPS layout/paint overhead!
      this.hudAccumTime += dt;
      if (this.hudAccumTime >= 0.066 || this.chargeActive) {
        this.hudAccumTime = 0;
        const interact = this.hud.isModalOpen() ? null : this.findNearestInteractable();
        const chargeEval = evaluateChargeTier(this.chargeElapsed);
        this.hud.updateHud(
          this.player,
          bp,
          {
            rmb: this.verticalCd,
            s1: this.skillCds[0],
            s2: this.skillCds[1],
            s3: this.skillCds[2],
            ult: this.ultCd,
            charge: this.chargeCd,
            extra: this.extraSkillCd,
            parry: this.parryCd,
            parryActive: this.parryTimer > 0,
            dash: this.dashCd,
          },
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
            isWading: this.qinggong.isWading,
            gliding: this.qinggong.glideActive,
            liquidStyle: this.world.liquidStyle ?? 'none',
          },
          {
            active: this.chargeActive,
            progress: chargeEval.progress,
            tier: chargeEval.tier,
            inPerfectWindow: chargeEval.inPerfectWindow,
          },
          this.partyRoster,
          this.activeSquad
        );
        this.hud.setCombatHudFocus(this.combatFocusTimer > 0 || playerInBossZone || Boolean(this.tribulation?.active));
      }
      this.hud.updateWorldOverlays(dt, this.camera, this.enemies.enemies, this.lockedEnemy);
      this.minimapAccumTime += dt;
      if (this.minimapAccumTime >= 0.083) {
        this.minimapAccumTime = 0;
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
          this.world.zonePortals,
          this.enemies.pendingSpawns,
          this.world.isOpenWorld ? this.questWorld.getMarkers() : []
        );
      }

      this.audio.updateBgm(dt, playerInBossZone, this.world.isOpenWorld);
      this.renderScene();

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
