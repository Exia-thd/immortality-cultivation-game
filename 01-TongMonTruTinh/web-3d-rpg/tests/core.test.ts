import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  applyPostureDamage,
  COMBAT_ARCHETYPES,
  createInitialPostureState,
  evaluateParryAssist,
  getHeroCombatArchetype,
  resolveExecutionFinisher,
  tickPostureState,
} from '../src/core/combatDepth';
import {
  computeDaoFruitBonuses,
  createTribulationTrial,
  DAO_FRUITS,
  rollDaoFruitChoices,
  tickTribulationTrial,
} from '../src/core/xianxiaBreakthrough';
import { ENEMY_ARCHETYPES } from '../src/data/enemies';
import { CharacterAnimator } from '../src/engine/animator';
import { computeFastCharacterBounds } from '../src/engine/assetLoader';
import { extractBindPoseOffsets, extractMixamoRestPose, normalizeBoneName, retargetClipForModel } from '../src/engine/retarget';
import { getZoneSceneryKeys, getZoneTerrainPbrKey } from '../src/data/assetManifest';
import { computeOrbitCameraTransform, filterPointerDelta } from '../src/engine/cameraRig';
import {
  buildJaggedLightningPoints,
  createChainLightning,
  createSkyThunderStrike,
  createThunderDomain,
} from '../src/engine/thunderVfx';
import { createAnimatedLiquidMaterial } from '../src/engine/waterShader';
import { createAquaticFishSchools } from '../src/engine/aquaticLife';
import { BGM_PATHS, SFX_PATHS, SynthAudio } from '../src/engine/audioSystem';
import { buildInstancedFlora } from '../src/engine/instancedFlora';
import { getZoneGrassPalette } from '../src/engine/instancedGrass';
import { createAbyssArmorBreakerUltimate, createAbyssalEmpressDomainUltimate, createAmethystBladeSanctumUltimate, createBikiniTidalBloomUltimate, createBloodMoonUltimate, createCatFlashDanceUltimate, createDragonEmperorSealUltimate, createDreamButterflyStormUltimate, createFrostDomainUltimate, createGoldenMeteorUltimate, createKimonoIaidoUltimate, createLotusBloomUltimate, createMidnightCatInfernoUltimate, createNineTailFoxFireUltimate, createOceanBreezeVortexUltimate, createPhoenixEmpressAscensionUltimate, createPhoenixFlameUltimate, createSakuraCharmTempestUltimate, createShadowVelvetStormUltimate, createStarlightRainUltimate, createSunflowerRadianceUltimate, createTropicalWaveUltimate, createWaterDragonUltimate } from '../src/engine/shaderVfx';
import { createShaderShockwave, createShaderSlashArc } from '../src/engine/vfx/shaderPrimitives';
import { getLanguage, getRealmLabel, setLanguage, toggleLanguage, tr } from '../src/core/i18n';
import {
  createInitialWardrobeState,
  isOutfitUnlocked,
  OUTFIT_CATALOG,
  unlockOutfit,
} from '../src/core/outfitCatalog';
import { isProtectedSkinOrFaceMaterial } from '../src/engine/outfitApplier';
import {
  createInitialSkillForgeState,
  fuseSkills,
  getHeroSkillLevel,
  getScaledSkillStats,
  IMMORTAL_SCROLLS,
  unlockImmortalScroll,
  upgradeHeroSkill,
} from '../src/core/skillForge';
import {
  ALL_HERO_IDS,
  buildDefaultSquadFor,
  computeChargedSkillRelease,
  createPartyRoster,
  evaluateChargeTier,
  grantPartyElementalEnergy,
  LMB_FINISHER_WIDE_CONFIG,
  resolveElementalReaction,
  RMB_HEAVY_CLEAVE_CONFIG,
  swapActivePartyMember,
  tickPartyOffField,
} from '../src/core/genshinMechanics';
import { deserializeSaveV2, migrateLegacyHeroClassId, serializeSaveV2 } from '../src/core/saveSystem';
import { HERO_CLASSES } from '../src/data/heroes';
import { BIOMES, LAYOUT_ARCHETYPES } from '../src/data/dungeon/biomes';
import { findNextMapByEnvironment, generateDungeonBlueprint, getMapScaling, MAX_MAP_ID } from '../src/core/dungeonGenerator';
import {
  generateOpenZoneBlueprint,
  getWalkableSurfaceHeight,
  getZoneBridges,
  getZoneFloatingIslands,
  getZoneRiverDistance,
  getZoneTerrainHeight,
  OPEN_WORLD_REGIONS,
  OPEN_ZONE_HALF_SIZE,
  OPEN_ZONE_PLAYABLE_RADIUS,
  WATER_LEVEL,
  ZONE_PORTALS,
} from '../src/core/openWorldGenerator';
import {
  createInitialQinggongState,
  stepQinggongPhysics,
  toggleQinggongSoar,
  triggerAerialPlunge,
  triggerJumpOrSoar,
} from '../src/core/qinggongPhysics';
import {
  buyPillFromElder,
  calculateDamage,
  canAttemptBreakthrough,
  computePlayerAttack,
  createInitialPlayerState,
  cycleBladeForm,
  gainBladeSpirit,
  getElementMultiplier,
  grantXp,
  performBreakthrough,
  resolveDefenseOutcome,
  resolvePlungeImpact,
  switchHeroClass,
  tickBladeSpirit,
  useHealingPill,
} from '../src/core/combatMath';
import {
  getSolidColliderSurfaceHeight,
  isPointBlocked,
  raycastColliders2D,
  resolveCircleCollisions,
} from '../src/core/collision';
import {
  createInitialQuestState,
  getQuestObjective,
  onEnemyDefeated,
  onGateUnlocked,
  onKeyCollected,
  onTalkToElder,
} from '../src/core/questSystem';
import { deserializeSave, getSlotKey, listSaveSlots, serializeSave } from '../src/core/saveSystem';
import { BoxCollider2D } from '../src/core/types';
import { REALMS } from '../src/data/realms';

describe('Thanh Van Bi Canh 3D - Core RPG Engine & Transforming Hengdao', () => {
  it('computes Five-Elements advantage, critical hits, and shield mitigation', () => {
    expect(getElementMultiplier('Loi', 'Ma').mult).toBeGreaterThan(1.2);
    expect(getElementMultiplier('Kim', 'Moc').mult).toBeGreaterThan(1.2);
    expect(getElementMultiplier('Moc', 'Kim').mult).toBeLessThan(1.0);

    const normal = calculateDamage({
      rawAttack: 40,
      targetDefense: 10,
      attackerElement: 'Kim',
      defenderElement: 'Ma',
      critChance: 0,
      rng: () => 0.5,
    });
    const crit = calculateDamage({
      rawAttack: 40,
      targetDefense: 10,
      attackerElement: 'Kim',
      defenderElement: 'Ma',
      critChance: 1,
      rng: () => 0.5,
    });
    const shielded = calculateDamage({
      rawAttack: 40,
      targetDefense: 10,
      attackerElement: 'Kim',
      defenderElement: 'Ma',
      critChance: 0,
      rng: () => 0.5,
      shieldActive: true,
    });

    expect(crit.isCrit).toBe(true);
    expect(crit.amount).toBeGreaterThan(normal.amount);
    expect(shielded.amount).toBeLessThan(normal.amount);
  });

  it('transforms the Asian Hengdao across 3 forms with Blade Spirit and auto-reverts when depleted', () => {
    const player = createInitialPlayerState('KiemTu');
    const baseAtk = computePlayerAttack(player);

    // Low spirit cannot transform
    player.bladeSpirit = 15;
    expect(cycleBladeForm(player).changed).toBe(false);
    expect(player.bladeForm).toBe(0);

    // Reach 45 Blade Spirit -> Form 1 (Nhị Giải · Trảm Yêu Đao)
    gainBladeSpirit(player, 30);
    const f1 = cycleBladeForm(player);
    expect(f1.changed).toBe(true);
    expect(f1.newForm).toBe(1);
    const f1Atk = computePlayerAttack(player);
    expect(f1Atk).toBeGreaterThan(baseAtk);

    // Reach 90 Blade Spirit -> Form 2 (Chung Giải · Huyết Nguyệt Cự Đao)
    gainBladeSpirit(player, 50);
    const f2 = cycleBladeForm(player);
    expect(f2.changed).toBe(true);
    expect(f2.newForm).toBe(2);
    expect(computePlayerAttack(player)).toBeGreaterThan(f1Atk);

    // Draining spirit over time reverts cleanly back to Form 0
    const drain = tickBladeSpirit(player, 15);
    expect(drain.reverted).toBe(true);
    expect(player.bladeForm).toBe(0);
    expect(player.bladeSpirit).toBe(0);
  });

  it('handles leveling up, cultivation breakthrough, pills, and class switching', () => {
    const player = createInitialPlayerState('PhapTu');
    expect(canAttemptBreakthrough(player).ok).toBe(false);

    const xpRes = grantXp(player, 120);
    expect(xpRes.leveledUp).toBe(true);
    expect(player.level).toBe(2);

    player.spiritStones = 60;
    expect(canAttemptBreakthrough(player).ok).toBe(true);
    const bt = performBreakthrough(player);
    expect(bt.success).toBe(true);
    expect(bt.newRealmName).toBe('Trúc Cơ');
    expect(player.realmIndex).toBe(1);
    expect(player.spiritStones).toBe(25);
    expect(player.bladeSpirit).toBe(100);

    player.hp = 40;
    const heal = useHealingPill(player);
    expect(heal.used).toBe(true);
    expect(heal.hpHealed).toBeGreaterThan(0);

    expect(buyPillFromElder(player, 25)).toBe(true);
    expect(player.spiritStones).toBe(0);

    switchHeroClass(player, 'KiemTu');
    expect(player.classId).toBe('KiemTu');
    expect(player.maxHp).toBeGreaterThan(200);
  });

  it('resolves wall collisions and unlocks gates dynamically', () => {
    const colliders: BoxCollider2D[] = [
      { id: 'wall-north', minX: -5, maxX: 5, minZ: -10, maxZ: -9, active: true },
      { id: 'boss-gate', minX: -2, maxX: 2, minZ: -20, maxZ: -19, active: true, isGate: true },
    ];

    const pushed = resolveCircleCollisions(0, -8.7, 0.6, colliders);
    expect(pushed.z).toBeGreaterThanOrEqual(-8.41);
    expect(isPointBlocked(0, -19.5, colliders)).toBe(true);

    colliders[1].active = false;
    expect(isPointBlocked(0, -19.5, colliders)).toBe(false);
  });

  it('progresses the 5-step dungeon quest chain from Elder to Boss victory', () => {
    const quest = createInitialQuestState();
    expect(getQuestObjective(quest).title).toContain('Sơn Môn');

    onTalkToElder(quest);
    expect(quest.step).toBe('clear_corridor');

    for (let i = 0; i < 4; i++) {
      onEnemyDefeated(quest, false);
    }
    expect(quest.step).toBe('find_key');

    onKeyCollected(quest);
    expect(quest.step).toBe('enter_boss_arena');

    onGateUnlocked(quest);
    expect(quest.step).toBe('defeat_boss');

    onEnemyDefeated(quest, true);
    expect(quest.step).toBe('victory');
    expect(getQuestObjective(quest).completed).toBe(true);
  });

  it('serializes and deserializes save data safely', () => {
    const player = createInitialPlayerState('AnhTu');
    player.spiritStones = 99;
    player.bladeSpirit = 77;
    player.bladeForm = 1;
    player.openedChests.push('chest-1');
    const quest = createInitialQuestState();
    onTalkToElder(quest);

    const raw = serializeSave(player, quest);
    const loaded = deserializeSave(raw);
    expect(loaded).not.toBeNull();
    expect(loaded?.player.spiritStones).toBe(99);
    expect(loaded?.player.bladeSpirit).toBe(77);
    expect(loaded?.player.bladeForm).toBe(1);
    expect(loaded?.player.openedChests).toContain('chest-1');
    expect(loaded?.quest.step).toBe('clear_corridor');
    expect(deserializeSave('not-valid-json{')).toBeNull();
  });

  it('retargets Mixamo Hips quaternion with -90deg X offset so Blender-exported GLBs stand upright', () => {
    const srcTrack = new THREE.QuaternionKeyframeTrack('mixamorigHips.quaternion', [0], [0, 0, 0, 1]);
    const srcClip = new THREE.AnimationClip('Idle', 1, [srcTrack]);
    const boneMap = new Map([['hips', 'mixamorig:Hips']]);

    // Mixamo GLB with Armature +90° X needs Hips -90° X compensation
    const armPlus90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const hipsMinus90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    const fixedClip = retargetClipForModel(srcClip, 'Idle', boneMap, hipsMinus90);
    const v = fixedClip.tracks[0].values;
    const hipsFinal = new THREE.Quaternion(v[0], v[1], v[2], v[3]);

    // Armature (+90° X) * HipsFinal must equal Identity (upright!)
    const worldQ = armPlus90.clone().multiply(hipsFinal);
    expect(Math.abs(worldQ.x)).toBeLessThan(1e-5);
    expect(Math.abs(worldQ.y)).toBeLessThan(1e-5);
    expect(Math.abs(worldQ.z)).toBeLessThan(1e-5);
    expect(Math.abs(Math.abs(worldQ.w) - 1)).toBeLessThan(1e-5);

    // Y-up GLB (VRoid / Brunette) has hipsRestOffset = null -> stays Identity
    const yupClip = retargetClipForModel(srcClip, 'Idle', new Map([['hips', 'Hips']]), null);
    expect(yupClip.tracks[0].name).toBe('Hips.quaternion');
    expect(yupClip.tracks[0].values[3]).toBeCloseTo(1, 5);
  });

  it('retargets Mixamo FBX animations onto VRM 0.x Chinese female J_Bip_* skeletons with exact 180deg Y conjugation', () => {
    // Verify VRM J_Bip_* aliases normalize cleanly to Mixamo canonical keys
    expect(normalizeBoneName('J_Bip_C_Hips')).toBe('hips');
    expect(normalizeBoneName('J_Bip_R_UpperArm')).toBe('rightarm');
    expect(normalizeBoneName('J_Bip_R_Hand')).toBe('righthand');
    expect(normalizeBoneName('J_Bip_L_LowerLeg')).toBe('leftleg');

    // A +30° X rotation in Mixamo (+Z forward) must conjugate to -30° X in VRM 0.x (-Z forward)
    const mixQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 6);
    const srcTrack = new THREE.QuaternionKeyframeTrack(
      'mixamorig:RightArm.quaternion',
      [0],
      [mixQ.x, mixQ.y, mixQ.z, mixQ.w]
    );
    const srcClip = new THREE.AnimationClip('Slash', 1, [srcTrack]);
    const vrmBoneMap = new Map([['rightarm', 'J_Bip_R_UpperArm']]);

    const retargeted = retargetClipForModel(srcClip, 'Slash', vrmBoneMap, null, true);
    expect(retargeted.tracks[0].name).toBe('J_Bip_R_UpperArm.quaternion');
    const v = retargeted.tracks[0].values;
    expect(v[0]).toBeCloseTo(-mixQ.x, 5);
    expect(v[1]).toBeCloseTo(mixQ.y, 5);
    expect(v[2]).toBeCloseTo(-mixQ.z, 5);
    expect(v[3]).toBeCloseTo(mixQ.w, 5);
  });

  it('keeps both legs pointing straight down when Mixamo 180deg-Z leg rest pose is retargeted to VRM 0.x', () => {
    // Reconstruct the exact Mixamo Great_Sword_Idle.fbx bone rest pose (legs rotated 180° Z, arms ±90°)
    const mixamoRoot = new THREE.Group();
    const mHips = new THREE.Object3D();
    mHips.name = 'mixamorigHips';
    const mSpine = new THREE.Object3D();
    mSpine.name = 'mixamorigSpine';
    mSpine.quaternion.set(-0.061, 0, 0, 0.998).normalize();
    const mLUpLeg = new THREE.Object3D();
    mLUpLeg.name = 'mixamorigLeftUpLeg';
    mLUpLeg.quaternion.set(0, -0.006, 1, -0.003).normalize();
    const mLLeg = new THREE.Object3D();
    mLLeg.name = 'mixamorigLeftLeg';
    mLLeg.quaternion.set(-0.018, 0, -0.006, 1).normalize();
    const mRUpLeg = new THREE.Object3D();
    mRUpLeg.name = 'mixamorigRightUpLeg';
    mRUpLeg.quaternion.set(0, -0.006, 1, 0.003).normalize();
    const mRLeg = new THREE.Object3D();
    mRLeg.name = 'mixamorigRightLeg';
    mRLeg.quaternion.set(-0.018, 0, 0.006, 1).normalize();

    mixamoRoot.add(mHips);
    mHips.add(mSpine, mLUpLeg, mRUpLeg);
    mLUpLeg.add(mLLeg);
    mRUpLeg.add(mRLeg);

    const restPose = extractMixamoRestPose(mixamoRoot);

    // Exact frame-0 tracks from Great_Sword_Idle.fbx (notice z ≈ -0.955 = 180° Z!)
    const srcClip = new THREE.AnimationClip('Great_Sword_Idle', 1, [
      new THREE.QuaternionKeyframeTrack('mixamorigHips.quaternion', [0], [0, 0, 0, 1]),
      new THREE.QuaternionKeyframeTrack('mixamorigSpine.quaternion', [0], [-0.05, 0, 0, 0.998]),
      new THREE.QuaternionKeyframeTrack('mixamorigLeftUpLeg.quaternion', [0], [-0.051, -0.285, -0.955, 0.071]),
      new THREE.QuaternionKeyframeTrack('mixamorigLeftLeg.quaternion', [0], [-0.08, 0, 0, 0.996]),
      new THREE.QuaternionKeyframeTrack('mixamorigRightUpLeg.quaternion', [0], [0.04, 0.15, 0.985, 0.06]),
      new THREE.QuaternionKeyframeTrack('mixamorigRightLeg.quaternion', [0], [-0.06, 0, 0, 0.998]),
    ]);

    // Build authentic VRM 0.x identity-rest J_Bip_* hierarchy rotated 180° Y to face +Z
    const vrmRoot = new THREE.Group();
    vrmRoot.rotation.y = Math.PI;
    const hips = new THREE.Object3D();
    hips.name = 'J_Bip_C_Hips';
    hips.position.set(0, 0.98, 0);
    const spine = new THREE.Object3D();
    spine.name = 'J_Bip_C_Spine';
    spine.position.set(0, 0.12, 0);
    const head = new THREE.Object3D();
    head.name = 'J_Bip_C_Head';
    head.position.set(0, 0.42, 0);
    const lUpLeg = new THREE.Object3D();
    lUpLeg.name = 'J_Bip_L_UpperLeg';
    lUpLeg.position.set(-0.09, -0.04, 0);
    const lLeg = new THREE.Object3D();
    lLeg.name = 'J_Bip_L_LowerLeg';
    lLeg.position.set(0, -0.37, 0);
    const lFoot = new THREE.Object3D();
    lFoot.name = 'J_Bip_L_Foot';
    lFoot.position.set(0, -0.44, 0);
    const rUpLeg = new THREE.Object3D();
    rUpLeg.name = 'J_Bip_R_UpperLeg';
    rUpLeg.position.set(0.09, -0.04, 0);
    const rLeg = new THREE.Object3D();
    rLeg.name = 'J_Bip_R_LowerLeg';
    rLeg.position.set(0, -0.37, 0);
    const rFoot = new THREE.Object3D();
    rFoot.name = 'J_Bip_R_Foot';
    rFoot.position.set(0, -0.44, 0);

    vrmRoot.add(hips);
    hips.add(spine, lUpLeg, rUpLeg);
    spine.add(head);
    lUpLeg.add(lLeg);
    lLeg.add(lFoot);
    rUpLeg.add(rLeg);
    rLeg.add(rFoot);

    const boneMap = new Map<string, string>();
    vrmRoot.traverse((o) => {
      if (o.name) boneMap.set(normalizeBoneName(o.name), o.name);
    });

    const clip = retargetClipForModel(srcClip, 'Idle', boneMap, null, true, restPose);
    const mixer = new THREE.AnimationMixer(vrmRoot);
    mixer.clipAction(clip).play();
    mixer.update(0.01);
    vrmRoot.updateMatrixWorld(true);

    const hipsPos = new THREE.Vector3();
    const headPos = new THREE.Vector3();
    const lFootPos = new THREE.Vector3();
    const rFootPos = new THREE.Vector3();
    hips.getWorldPosition(hipsPos);
    head.getWorldPosition(headPos);
    lFoot.getWorldPosition(lFootPos);
    rFoot.getWorldPosition(rFootPos);

    // Head cleanly ABOVE hips, BOTH feet cleanly BELOW hips (never flipped 180° up!)
    expect(headPos.y).toBeGreaterThan(hipsPos.y + 0.35);
    expect(lFootPos.y).toBeLessThan(hipsPos.y - 0.5);
    expect(rFootPos.y).toBeLessThan(hipsPos.y - 0.5);
  });

  it('uses upright female locomotion clips for heroes/NPCs while keeping heavy combat locomotion for monsters', () => {
    const dummy = new THREE.Group();
    const makeClip = (name: string) => new THREE.AnimationClip(name, 1, []);
    const allClips = [
      makeClip('Breathing_Idle'),
      makeClip('Female_Walk'),
      makeClip('Jogging'),
      makeClip('Happy_Idle'),
      makeClip('Great_Sword_Idle'),
      makeClip('Great_Sword_Walk'),
      makeClip('Great_Sword_Run'),
      makeClip('Great_Sword_Attack'),
      makeClip('Roar'),
    ];

    const heroAnim = new CharacterAnimator(dummy, allClips, 'upright_female');
    expect(heroAnim.getResolvedClipName('idle')).toBe('Breathing_Idle');
    expect(heroAnim.getResolvedClipName('walk')).toBe('Female_Walk');
    expect(heroAnim.getResolvedClipName('run')).toBe('Jogging');
    expect(heroAnim.getResolvedClipName('cheer')).toBe('Happy_Idle');
    expect(heroAnim.getResolvedClipName('attack1')).toBe('Great_Sword_Attack');

    const monsterAnim = new CharacterAnimator(dummy, allClips, 'heavy_monster');
    expect(monsterAnim.getResolvedClipName('idle')).toBe('Great_Sword_Idle');
    expect(monsterAnim.getResolvedClipName('walk')).toBe('Great_Sword_Walk');
    expect(monsterAnim.getResolvedClipName('run')).toBe('Great_Sword_Run');
    expect(monsterAnim.getResolvedClipName('cheer')).toBe('Roar');
  });

  it('slings the Hengdao diagonally across VRM 0.x back with hilt over right shoulder and tip toward left hip', () => {
    // VRM 0.x model root is rotated 180° Y so front (-Z) faces +Z; upperChest sits at y = 1.25m
    const vrmModel = new THREE.Group();
    vrmModel.rotation.y = Math.PI;
    const upperChest = new THREE.Object3D();
    upperChest.position.set(0, 1.25, 0);
    vrmModel.add(upperChest);

    const backMount = new THREE.Group();
    backMount.position.set(0.08, 0.08, 0.18);
    backMount.rotation.set(0.06, 0.12, Math.PI * 0.78);
    upperChest.add(backMount);

    const hilt = new THREE.Object3D();
    hilt.position.set(0, -0.34, 0); // Pommel
    const tip = new THREE.Object3D();
    tip.position.set(0, 1.15, 0); // Blade tip
    backMount.add(hilt, tip);

    vrmModel.updateMatrixWorld(true);
    const hiltW = new THREE.Vector3();
    const tipW = new THREE.Vector3();
    hilt.getWorldPosition(hiltW);
    tip.getWorldPosition(tipW);

    // Behind character's back (world Z < 0 since front faces +Z)
    expect(hiltW.z).toBeLessThan(-0.1);
    expect(tipW.z).toBeLessThan(-0.1);
    // Hilt rises ABOVE shoulders (~1.55-1.65m), blade tip slopes DOWN above ground (~0.4-0.6m)
    expect(hiltW.y).toBeGreaterThan(1.45);
    expect(tipW.y).toBeGreaterThan(0.25);
    expect(tipW.y).toBeLessThan(0.8);
    // Diagonal across back: hilt on right shoulder (world -X) and tip toward left hip (world +X)
    expect(hiltW.x).toBeLessThan(-0.15);
    expect(tipW.x).toBeGreaterThan(0.3);
  });

  it('raycasts 2D wall colliders accurately for spring-arm camera and enemy charge wall-slams', () => {
    const colliders: BoxCollider2D[] = [
      { id: 'wall-north', minX: -6, maxX: 6, minZ: -10, maxZ: -9, active: true },
      { id: 'boss-gate', minX: -2, maxX: 2, minZ: -4, maxZ: -3, active: true, isGate: true },
    ];

    const hitGate = raycastColliders2D(0, 0, 0, -12, colliders);
    expect(hitGate).not.toBeNull();
    expect(hitGate?.collider.id).toBe('boss-gate');
    expect(hitGate?.t).toBeCloseTo(3 / 12, 3);

    // After unlocking gate, ray passes cleanly through to the north wall
    colliders[1].active = false;
    const hitWall = raycastColliders2D(0, 0, 0, -12, colliders);
    expect(hitWall?.collider.id).toBe('wall-north');
    expect(hitWall?.t).toBeCloseTo(9 / 12, 3);

    // Clear sightline returns null
    expect(raycastColliders2D(0, 0, 0, 5, colliders)).toBeNull();
  });

  it('generates 150+ deterministic valid 3D maps across 1..9,999 with 12 biomes (6 outdoor + 6 dungeon), 6 layouts, 12 monster kinds, and 100% BFS walkability', () => {
    const sampleIds = [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 25, 50, 100, 250, 500, 777, 1337, 2026, 4096, 7777, 9998, MAX_MAP_ID,
    ];
    for (let i = 13; i < 145; i++) sampleIds.push(i * 67);

    // Verify quick environment jumpers work cleanly
    const nextOutdoor = findNextMapByEnvironment(3, 'outdoor');
    expect(BIOMES[(nextOutdoor - 1) % BIOMES.length].environment).toBe('outdoor');
    const nextDungeon = findNextMapByEnvironment(1, 'dungeon');
    expect(BIOMES[(nextDungeon - 1) % BIOMES.length].environment).toBe('dungeon');

    // 2m-grid BFS reachability helper verifying the player can walk cleanly around every collider!
    const isReachable = (
      start: { x: number; z: number },
      goal: { x: number; z: number },
      colliders: readonly BoxCollider2D[],
      bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
    ): boolean => {
      const step = 2.0;
      const sx = Math.round(start.x / step);
      const sz = Math.round(start.z / step);
      const gx = Math.round(goal.x / step);
      const gz = Math.round(goal.z / step);
      const queue: Array<[number, number]> = [[sx, sz]];
      const visited = new Set<string>([`${sx},${sz}`]);

      while (queue.length > 0) {
        const [cx, cz] = queue.shift()!;
        if (Math.abs(cx - gx) <= 1 && Math.abs(cz - gz) <= 1) return true;
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cx + dx;
          const nz = cz + dz;
          const key = `${nx},${nz}`;
          if (visited.has(key)) continue;
          const wx = nx * step;
          const wz = nz * step;
          if (wx < bounds.minX || wx > bounds.maxX || wz < bounds.minZ || wz > bounds.maxZ) continue;
          if (isPointBlocked(wx, wz, colliders, 0.5)) continue;
          visited.add(key);
          queue.push([nx, nz]);
        }
      }
      return false;
    };

    const seenBiomes = new Set<string>();
    const seenLayouts = new Set<string>();
    const seenMonsters = new Set<string>();
    let outdoorCount = 0;
    let dungeonCount = 0;

    for (const id of sampleIds) {
      const bp = generateDungeonBlueprint(id, 'tu_la');
      seenBiomes.add(bp.biome.id);
      seenLayouts.add(bp.layout);
      if (bp.biome.environment === 'outdoor') outdoorCount++;
      else dungeonCount++;
      for (const sp of bp.enemySpawns) seenMonsters.add(sp.kind);

      expect(bp.rooms.length).toBeGreaterThanOrEqual(8);
      const keyChest = bp.chests.find((c) => c.grantsKey && c.isGold);
      expect(keyChest).toBeDefined();
      expect(bp.shrines.length).toBeGreaterThanOrEqual(1);
      expect(bp.hazards.length).toBeGreaterThanOrEqual(1);
      expect(bp.destructibles.length).toBeGreaterThanOrEqual(4);
      expect(bp.enemySpawns.some((e) => e.kind === 'miniboss')).toBe(true);
      expect(bp.enemySpawns.some((e) => e.kind === 'boss')).toBe(true);
      const gate = bp.colliders.find((c) => c.isGate && c.active);
      expect(gate).toBeDefined();

      // Verify player can walk from spawn -> Gold Key Chest BEFORE unlocking gate
      expect(isReachable(bp.playerSpawn, keyChest!, bp.colliders, bp.bounds)).toBe(true);
      // Verify Boss Arena portal is blocked BEFORE unlocking gate
      expect(isReachable(bp.playerSpawn, bp.portalPos, bp.colliders, bp.bounds)).toBe(false);
      // Verify Boss Arena portal becomes 100% reachable AFTER unlocking gate!
      gate!.active = false;
      expect(isReachable(bp.playerSpawn, bp.portalPos, bp.colliders, bp.bounds)).toBe(true);
    }
    expect(seenBiomes.size).toBe(BIOMES.length);
    expect(BIOMES.filter((b) => b.environment === 'outdoor').length).toBe(6);
    expect(BIOMES.filter((b) => b.environment === 'dungeon').length).toBe(6);
    expect(outdoorCount).toBeGreaterThan(50);
    expect(dungeonCount).toBeGreaterThan(50);
    expect(seenLayouts.size).toBe(LAYOUT_ARCHETYPES.length);
    expect(seenMonsters.size).toBe(12);

    // Deterministic check
    const a = generateDungeonBlueprint(2026, 'dia_nguc');
    const b = generateDungeonBlueprint(2026, 'dia_nguc');
    expect(a.biome.id).toBe(b.biome.id);
    expect(a.layout).toBe(b.layout);
    expect(a.rooms.length).toBe(b.rooms.length);
    expect(a.enemySpawns.length).toBe(b.enemySpawns.length);

    // Monotonic difficulty & floor scaling
    const s1Easy = getMapScaling(1, 'pham_nhan');
    const s1Hard = getMapScaling(1, 'tu_la');
    const s1Hell = getMapScaling(1, 'dia_nguc');
    const s9999Hell = getMapScaling(MAX_MAP_ID, 'dia_nguc');
    expect(s1Hard.hpScale).toBeGreaterThan(s1Easy.hpScale);
    expect(s1Hell.hpScale).toBeGreaterThan(s1Hard.hpScale);
    expect(s9999Hell.hpScale).toBeGreaterThan(s1Hell.hpScale * 10);
  });

  it('computes Naraka-style AAA over-the-shoulder camera orbit, terrain anti-clipping, and pointer-lock spike filtering', () => {
    // 1. Pointer-Lock spike filter rejects sudden ±800px browser jumps while preserving crisp 1:1 deltas
    expect(filterPointerDelta(14, -9)).toEqual({ dx: 14, dy: -9 });
    expect(filterPointerDelta(750, 2)).toEqual({ dx: 0, dy: 0 });
    expect(filterPointerDelta(4, -320)).toEqual({ dx: 0, dy: 0 });

    // 2. Looking UP (-0.30 rad) places camera slightly lower than pivot with right-shoulder offset (+X when yaw=0)
    const lookUp = computeOrbitCameraTransform({
      pivot: new THREE.Vector3(0, 1.5, 0),
      yaw: 0,
      pitch: -0.3,
      distance: 5.6,
      shoulderOffset: 0.42,
    });
    expect(lookUp.position.x).toBeCloseTo(0.42, 3);
    expect(lookUp.position.y).toBeLessThan(1.5);
    expect(lookUp.position.z).toBeGreaterThan(4.5);

    // 3. Terrain anti-clipping guarantees camera NEVER sinks below a steep hillside!
    const steepHill = (_x: number, z: number) => (z > 2 ? 6.0 : 0);
    const clamped = computeOrbitCameraTransform({
      pivot: new THREE.Vector3(0, 1.5, 0),
      yaw: 0,
      pitch: -0.25,
      distance: 5.6,
      shoulderOffset: 0.42,
      groundHeightFn: steepHill,
      minGroundClearance: 0.58,
    });
    const groundAtCam = steepHill(clamped.position.x, clamped.position.z);
    expect(clamped.position.y).toBeGreaterThanOrEqual(groundAtCam + 0.57);
  });

  it('generates 6 distinct 2,000m x 2,000m Open Zones with compass-symmetric portals, separated Boss plateaus, dual Male/Female Elders & 6 walkable sky islands', () => {
    expect(OPEN_WORLD_REGIONS.length).toBe(6);
    expect(OPEN_ZONE_HALF_SIZE).toBeGreaterThanOrEqual(1000);

    const allEnemyKindsAcrossWorld = new Set<string>();
    const allPlateauNames = new Set<string>();
    let totalBosses = 0;
    let totalPlateaus = 0;
    const oppositeDir = { E: 'W', W: 'E', N: 'S', S: 'N' } as const;

    for (const region of OPEN_WORLD_REGIONS) {
      const bp = generateOpenZoneBlueprint(region.id, 'tu_la');
      expect(bp.isOpenWorld).toBe(true);
      expect(bp.mapId).toBe(0);
      expect(bp.zoneId).toBe(region.id);
      expect(bp.portals.length).toBeGreaterThanOrEqual(2);
      expect(bp.waypoints.length).toBe(bp.plateaus.length + 1);
      expect(bp.plateaus.length).toBeGreaterThanOrEqual(4);
      expect(bp.floatingIslands.length).toBeGreaterThanOrEqual(2);
      totalPlateaus += bp.plateaus.length;
      expect(bp.elders.length).toBeGreaterThanOrEqual(1);
      for (const pl of bp.plateaus) allPlateauNames.add(pl.name);

      // Verify dramatic multi-tiered terrain relief (plateaus > +18m!)
      expect(getZoneTerrainHeight(region.id, bp.plateaus[0].x, bp.plateaus[0].z)).toBeGreaterThan(18);

      // Verify Walkable Floating Sky Islands: standing on top returns island.y; flying underneath returns terrain ground!
      const sky = getZoneFloatingIslands(region.id)[0];
      expect(getWalkableSurfaceHeight(region.id, sky.x, sky.z, sky.y + 0.5)).toBeCloseTo(sky.y, 2);
      expect(getWalkableSurfaceHeight(region.id, sky.x, sky.z, 5.0)).toBeLessThan(sky.y - 5);

      // Lightweight guarantee: each dedicated zone only loads <= 5 enemy kinds!
      const zoneKinds = new Set(bp.enemySpawns.map((e) => e.kind));
      expect(zoneKinds.size).toBeLessThanOrEqual(5);
      for (const k of zoneKinds) allEnemyKindsAcrossWorld.add(k);

      const zoneBosses = bp.enemySpawns.filter((e) => e.kind === 'boss');
      totalBosses += zoneBosses.length;
      // World Boss is placed on its own distant Boss Sanctum Plateau (> 120m away from safe spawn!)
      for (const b of zoneBosses) {
        expect(Math.hypot(b.x - bp.playerSpawn.x, b.z - bp.playerSpawn.z)).toBeGreaterThan(120);
      }

      // Every Zone Portal must be 100% compass-symmetric (E<->W, N<->S) & have flat arrival terrain
      for (const p of bp.portals) {
        const destPortals = ZONE_PORTALS[p.toZone];
        const ret = destPortals.find((rp) => rp.toZone === region.id);
        expect(ret).toBeDefined();
        expect(ret!.direction).toBe(oppositeDir[p.direction]);
        const arrivalY = getZoneTerrainHeight(p.toZone, p.arrivalX, p.arrivalZ);
        expect(Number.isFinite(arrivalY)).toBe(true);
        expect(Math.hypot(p.arrivalX, p.arrivalZ)).toBeLessThan(OPEN_ZONE_PLAYABLE_RADIUS);
      }

      // Bridges remain dry above liquid level
      for (const br of getZoneBridges(region.id)) {
        expect(getZoneTerrainHeight(region.id, br.x, br.z)).toBeGreaterThan(WATER_LEVEL + 0.5);
      }

      // Sealed camp chests + 6 Sky Island chests!
      expect(bp.campChests.length).toBeGreaterThanOrEqual(7);
      expect(bp.chests.length).toBe(
        bp.campChests.length + bp.floatingIslands.length + bp.pois.filter((p) => p.kind === 'hidden_chest').length
      );
      for (const cc of bp.campChests) {
        expect(cc.guardIds.length).toBeGreaterThanOrEqual(3);
        expect(bp.chests.some((c) => c.id === cc.chestId)).toBe(true);
      }
      for (const sp of bp.enemySpawns) {
        expect(Math.hypot(sp.x, sp.z)).toBeLessThan(OPEN_ZONE_PLAYABLE_RADIUS);
      }
    }

    // Sanctuary hosts BOTH a Female & Male Elder!
    const sancBp = generateOpenZoneBlueprint('sanctuary', 'tu_la');
    expect(sancBp.elders.some((e) => e.gender === 'female')).toBe(true);
    expect(sancBp.elders.some((e) => e.gender === 'male')).toBe(true);
    // Every regional plateau has a unique name
    expect(allPlateauNames.size).toBe(totalPlateaus);
    // All 5 adventure zones have a dedicated World Boss and all 12 monster kinds appear across the 6 zones!
    expect(totalBosses).toBe(5);
    expect(allEnemyKindsAcrossWorld.size).toBe(12);
  });

  it('maps PBR terrain sets, per-zone studio Asian scenery GLBs, and animated GLSL water/ice/lava shaders cleanly', () => {
    const pbrUsed = new Set<string>();
    for (const region of OPEN_WORLD_REGIONS) {
      const pbr = getZoneTerrainPbrKey(region.id);
      pbrUsed.add(pbr);
      const scenery = getZoneSceneryKeys(region.id);
      expect(scenery).toContain('Portal');
      expect(scenery).toContain('PhMountainside');
      expect(scenery).toContain('PhBoulder01');
      expect(scenery).toContain('ArtRock01');
      expect(scenery).not.toContain('PhRockFace01');
      expect(scenery).not.toContain('PhCliff01');
      expect(scenery).toContain('PhRockMoss01');
      expect(scenery).toContain('OutterLamp');
    }
    expect(pbrUsed.size).toBeGreaterThanOrEqual(5);
    expect(getZoneSceneryKeys('sanctuary')).toContain('BellStructure');
    expect(getZoneSceneryKeys('sanctuary')).toContain('Dragon');
    expect(getZoneSceneryKeys('sanctuary')).toContain('PhFirTree');
    expect(getZoneSceneryKeys('sanctuary')).toContain('PhForestTree');
    expect(getZoneSceneryKeys('peach_valley')).toContain('Sakura');

    // Animated GLSL Water / Ice / Lava shaders update uTime & uSunDir cleanly
    for (const style of ['water', 'ice', 'lava'] as const) {
      const liquid = createAnimatedLiquidMaterial(style);
      liquid.update(3.5, new THREE.Vector3(1, 2, 1));
      expect(liquid.material.uniforms.uTime.value).toBeCloseTo(3.5, 4);
      expect(liquid.material.uniforms.uSunDir.value.length()).toBeCloseTo(1, 4);
      expect(liquid.material.transparent).toBe(style !== 'lava');
    }
  });

  it('simulates Where Winds Meet 3-stage Qinggong Jump, 360deg Soar Flight, ceiling caps, Aerial Plunge, and upright aerial animations', () => {
    const q = createInitialQinggongState();
    expect(q.mode).toBe('ground');

    // Jump 1 -> Air-Step 2 -> Air-Step 3 -> Soar!
    expect(triggerJumpOrSoar(q).action).toBe('jump1');
    expect(q.jumpCount).toBe(1);
    expect(triggerJumpOrSoar(q).action).toBe('air_step');
    expect(q.jumpCount).toBe(2);
    expect(triggerJumpOrSoar(q).action).toBe('air_step');
    expect(q.jumpCount).toBe(3);
    expect(triggerJumpOrSoar(q).action).toBe('start_soar');
    expect(q.mode).toBe('soar');

    // Soaring with camera looking UP climbs smoothly and drains stamina
    let y = 5.0;
    const startStamina = q.stamina;
    for (let i = 0; i < 30; i++) {
      const step = stepQinggongPhysics(q, {
        dt: 0.05,
        currentY: y,
        groundY: 0,
        isOpenWorld: true,
        moveLen: 1,
        cameraPitch: -0.3,
        ascendHeld: false,
        descendHeld: false,
        boostHeld: true,
      });
      y = step.nextY;
      expect(step.soarSpeed).toBeGreaterThan(22);
    }
    expect(y).toBeGreaterThan(10);
    expect(q.stamina).toBeLessThan(startStamina);

    // Trigger Aerial Plunge Slam from high altitude -> slams down with >1.8x damage multiplier!
    expect(triggerAerialPlunge(q, y, 0)).toBe(true);
    expect(q.mode).toBe('plunge');
    let impactMult = 0;
    for (let i = 0; i < 60 && q.mode !== 'ground'; i++) {
      const step = stepQinggongPhysics(q, {
        dt: 0.03,
        currentY: y,
        groundY: 0,
        isOpenWorld: true,
        moveLen: 0,
        cameraPitch: 0,
        ascendHeld: false,
        descendHeld: false,
        boostHeld: false,
      });
      y = step.nextY;
      if (step.landed) impactMult = step.plungeImpactMultiplier;
    }
    expect(q.mode).toBe('ground');
    expect(y).toBe(0);
    expect(impactMult).toBeGreaterThan(1.8);

    // Instant [G] takeoff & dungeon ceiling cap (<= 7.5m)
    expect(toggleQinggongSoar(q).started).toBe(true);
    const dungeonStep = stepQinggongPhysics(q, {
      dt: 0.1,
      currentY: 9.0,
      groundY: 0,
      isOpenWorld: false,
      moveLen: 1,
      cameraPitch: -0.3,
      ascendHeld: true,
      descendHeld: false,
      boostHeld: false,
    });
    expect(dungeonStep.nextY).toBeLessThanOrEqual(7.5);

    // Stepping off a 35m Floating Sky Island MUST NOT snap to groundY=0 — smoothly enters gentle feather-glide!
    const qIsland = createInitialQinggongState();
    const offLedge = stepQinggongPhysics(qIsland, {
      dt: 0.05,
      currentY: 35.0,
      groundY: 0.5,
      isOpenWorld: true,
      moveLen: 1,
      cameraPitch: 0,
      ascendHeld: false,
      descendHeld: false,
      boostHeld: false,
    });
    expect(qIsland.mode).toBe('air');
    expect(qIsland.glideActive).toBe(true);
    expect(offLedge.nextY).toBeGreaterThan(34.5);
    // Sustained descent stays capped around gentle -4.8 m/s (taking seconds, never snapping!)
    let glideY = offLedge.nextY;
    for (let i = 0; i < 20; i++) {
      const s = stepQinggongPhysics(qIsland, {
        dt: 0.05,
        currentY: glideY,
        groundY: 0.5,
        isOpenWorld: true,
        moveLen: 1,
        cameraPitch: 0,
        ascendHeld: false,
        descendHeld: false,
        boostHeld: false,
      });
      glideY = s.nextY;
    }
    expect(qIsland.mode).toBe('air');
    expect(glideY).toBeGreaterThan(28.0);
    expect(glideY).toBeLessThan(34.0);

    // Verify Animator maps graceful Floating (not sideways Flying) for aerial flight & upright locomotion
    const dummy = new THREE.Group();
    const makeClip = (name: string) => new THREE.AnimationClip(name, 1, []);
    const anim = new CharacterAnimator(
      dummy,
      [
        makeClip('Breathing_Idle'),
        makeClip('Female_Walk'),
        makeClip('Jogging'),
        makeClip('Jump'),
        makeClip('Front_Twist_Flip'),
        makeClip('Floating'),
        makeClip('Flying'),
        makeClip('Falling_Idle'),
        makeClip('Great_Sword_Jump_Attack'),
      ],
      'upright_female'
    );
    expect(anim.getResolvedClipName('jump')).toBe('Jump');
    expect(anim.getResolvedClipName('airFlip')).toBe('Front_Twist_Flip');
    expect(anim.getResolvedClipName('fly')).toBe('Floating');
    expect(anim.getResolvedClipName('hover')).toBe('Floating');
    expect(anim.getResolvedClipName('fall')).toBe('Falling_Idle');
    expect(anim.getResolvedClipName('plunge')).toBe('Great_Sword_Jump_Attack');
    expect(anim.getResolvedClipName('swimIdle')).toBe('Floating');
    expect(anim.getResolvedClipName('swimMove')).toBe('Floating');
    expect(anim.getResolvedClipName('waterRun')).toBe('Jogging');
  });

  it('handles water buoyancy, shallow wading, deep swimming, Wuxia Lăng Ba Vi Bộ water-running, water-leap, frozen ice & magma', () => {
    const waterY = -1.2;
    const deepBedY = -3.5;

    // 1) Shallow water wading (depth = 0.45m)
    const q = createInitialQinggongState();
    const wadeStep = stepQinggongPhysics(q, {
      dt: 0.05,
      currentY: -1.65,
      groundY: -1.65,
      isOpenWorld: true,
      moveLen: 1,
      cameraPitch: 0,
      ascendHeld: false,
      descendHeld: false,
      boostHeld: false,
      waterLevel: waterY,
      liquidStyle: 'water',
    });
    expect(q.mode).toBe('ground');
    expect(q.isWading).toBe(true);
    expect(wadeStep.enteredWater).toBe(true);

    // 2) Falling from height (y=4.0) into deep river -> splash entry + buoyant swim level!
    q.mode = 'air';
    q.vy = -8.0;
    let y = 2.0;
    let splashed = false;
    let splashStr = 0;
    for (let i = 0; i < 60; i++) {
      const s = stepQinggongPhysics(q, {
        dt: 0.04,
        currentY: y,
        groundY: deepBedY,
        isOpenWorld: true,
        moveLen: 0,
        cameraPitch: 0,
        ascendHeld: false,
        descendHeld: false,
        boostHeld: false,
        waterLevel: waterY,
        liquidStyle: 'water',
      });
      y = s.nextY;
      if (s.enteredWater) {
        splashed = true;
        splashStr = s.splashStrength;
      }
    }
    expect(splashed).toBe(true);
    expect(splashStr).toBeGreaterThan(0.35);
    expect(q.mode).toBe('swim');
    // Buoyancy settles hero chest-deep near waterY - 1.12 (well above riverbed -3.5!)
    expect(y).toBeGreaterThan(waterY - 1.4);
    expect(y).toBeLessThan(waterY - 0.8);

    // 3) Holding Shift + moving while swimming bursts onto surface -> Lăng Ba Vi Bộ (water_run)!
    const startWaterRun = stepQinggongPhysics(q, {
      dt: 0.05,
      currentY: y,
      groundY: deepBedY,
      isOpenWorld: true,
      moveLen: 1,
      cameraPitch: 0,
      ascendHeld: false,
      descendHeld: false,
      boostHeld: true,
      waterLevel: waterY,
      liquidStyle: 'water',
    });
    expect(q.mode).toBe('water_run');
    expect(startWaterRun.waterRunStarted).toBe(true);
    expect(startWaterRun.nextY).toBeGreaterThanOrEqual(waterY);

    // Sustaining water-run skims on surface and drains stamina
    const stamBefore = q.stamina;
    let runY = startWaterRun.nextY;
    for (let i = 0; i < 15; i++) {
      const r = stepQinggongPhysics(q, {
        dt: 0.05,
        currentY: runY,
        groundY: deepBedY,
        isOpenWorld: true,
        moveLen: 1,
        cameraPitch: 0,
        ascendHeld: false,
        descendHeld: false,
        boostHeld: true,
        waterLevel: waterY,
        liquidStyle: 'water',
      });
      runY = r.nextY;
    }
    expect(q.mode).toBe('water_run');
    expect(runY).toBeGreaterThanOrEqual(waterY - 0.02);
    expect(q.stamina).toBeLessThan(stamBefore);

    // 4) Pressing [Space] from water_run launches Water-Surface Qinggong Leap!
    const leap = triggerJumpOrSoar(q);
    expect(leap.action).toBe('water_leap');
    expect(q.mode).toBe('air');
    expect(q.vy).toBeGreaterThan(10);

    // 5) Frozen ice river in Snow Peaks stays solid at waterLevel
    const qIce = createInitialQinggongState();
    const iceStep = stepQinggongPhysics(qIce, {
      dt: 0.05,
      currentY: waterY,
      groundY: deepBedY,
      isOpenWorld: true,
      moveLen: 1,
      cameraPitch: 0,
      ascendHeld: false,
      descendHeld: false,
      boostHeld: false,
      waterLevel: waterY,
      liquidStyle: 'ice',
    });
    expect(qIce.mode).toBe('ground');
    expect(iceStep.nextY).toBeCloseTo(waterY, 3);

    // 6) Volcanic magma burns without Lăng Ba Vi Bộ, but Shift lets you skim safely!
    const qLava = createInitialQinggongState();
    const burnStep = stepQinggongPhysics(qLava, {
      dt: 0.05,
      currentY: -2.0,
      groundY: -2.0,
      isOpenWorld: true,
      moveLen: 0,
      cameraPitch: 0,
      ascendHeld: false,
      descendHeld: false,
      boostHeld: false,
      waterLevel: waterY,
      liquidStyle: 'lava',
    });
    expect(burnStep.lavaBurned).toBe(true);

    const safeLavaRun = stepQinggongPhysics(qLava, {
      dt: 0.05,
      currentY: -2.0,
      groundY: -2.0,
      isOpenWorld: true,
      moveLen: 1,
      cameraPitch: 0,
      ascendHeld: false,
      descendHeld: false,
      boostHeld: true,
      waterLevel: waterY,
      liquidStyle: 'lava',
    });
    expect(qLava.mode).toBe('water_run');
    expect(safeLavaRun.lavaBurned).toBe(false);
    expect(safeLavaRun.nextY).toBeGreaterThanOrEqual(waterY);
  });

  it('builds jagged 3D branching Lôi Tổ lightning paths, sky thunder strikes, chain lightning, and thunder storm domains cleanly', () => {
    const start = new THREE.Vector3(0, 22, 0);
    const end = new THREE.Vector3(0, 0, 0);
    let seed = 42;
    const detRng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const pts = buildJaggedLightningPoints(start, end, 10, 1.2, detRng);
    expect(pts.length).toBe(11);
    expect(pts[0].distanceTo(start)).toBeCloseTo(0, 5);
    expect(pts[pts.length - 1].distanceTo(end)).toBeCloseTo(0, 5);
    // Midpoint vertices must genuinely zig-zag off the straight line in 3D!
    const maxLateral = Math.max(...pts.slice(1, -1).map((p) => Math.hypot(p.x, p.z)));
    expect(maxLateral).toBeGreaterThan(0.2);

    const strike = createSkyThunderStrike(new THREE.Vector3(3, 0, -4), 0, 0xa855f7, 1.2, true);
    expect(strike.group.children.length).toBeGreaterThanOrEqual(5);
    expect(() => strike.update(0.3, 0.016)).not.toThrow();

    const chain = createChainLightning(
      [new THREE.Vector3(0, 1, 0), new THREE.Vector3(4, 1, -2), new THREE.Vector3(7, 1, 3)],
      0x38bdf8
    );
    expect(chain.group.children.length).toBe(2);
    expect(() => chain.update(0.5, 0.016)).not.toThrow();

    const domain = createThunderDomain(new THREE.Vector3(0, 0, 0), 0, 9.0, 2.5, 0xa855f7);
    expect(domain.group.children.length).toBeGreaterThanOrEqual(4);
    expect(() => domain.update(0.4, 0.016)).not.toThrow();
  });

  it('scales 3-Tier Charged Skill (Tích Lực) cleanly across Tier I/II/III and rewards Perfect Release window', () => {
    const t1Eval = evaluateChargeTier(0.45);
    expect(t1Eval.tier).toBe(1);
    expect(t1Eval.inPerfectWindow).toBe(false);

    const t2Eval = evaluateChargeTier(1.35);
    expect(t2Eval.tier).toBe(2);

    const t3Perfect = evaluateChargeTier(1.92);
    expect(t3Perfect.tier).toBe(3);
    expect(t3Perfect.inPerfectWindow).toBe(true);

    const r1 = computeChargedSkillRelease(0.45);
    const r2 = computeChargedSkillRelease(1.35);
    const r3Perf = computeChargedSkillRelease(1.92);
    const r3Late = computeChargedSkillRelease(2.2);

    expect(r2.damageMultiplier).toBeGreaterThan(r1.damageMultiplier);
    expect(r3Perf.damageMultiplier).toBeGreaterThan(r2.damageMultiplier);
    expect(r3Perf.isPerfect).toBe(true);
    expect(r3Perf.guaranteedCrit).toBe(true);
    expect(r3Perf.cooldown).toBeLessThan(r3Late.cooldown);
    expect(r3Perf.damageMultiplier).toBeGreaterThan(r3Late.damageMultiplier);
  });

  it('triggers all 5 Genshin Elemental Reactions (Overload, Melt, Aggravate, Superconduct, Burning)', () => {
    const auraOnly = resolveElementalReaction(null, 'Hoa');
    expect(auraOnly.triggered).toBe(false);
    expect(auraOnly.nextAura).toBe('Hoa');

    const overload = resolveElementalReaction('Hoa', 'Loi');
    expect(overload.triggered).toBe(true);
    expect(overload.reactionId).toBe('overload');
    expect(overload.aoeDamageMult).toBeGreaterThan(1.0);
    expect(overload.applyStunSec).toBeGreaterThan(0);

    const melt = resolveElementalReaction('Kim', 'Hoa');
    expect(melt.triggered).toBe(true);
    expect(melt.reactionId).toBe('melt');
    expect(melt.directDamageMult).toBeCloseTo(1.85, 2);

    const aggravate = resolveElementalReaction('Moc', 'Loi');
    expect(aggravate.triggered).toBe(true);
    expect(aggravate.reactionId).toBe('aggravate');
    expect(aggravate.directDamageMult).toBeGreaterThan(1.4);

    const superconduct = resolveElementalReaction('Kim', 'Loi');
    expect(superconduct.triggered).toBe(true);
    expect(superconduct.reactionId).toBe('superconduct');
    expect(superconduct.applyDefShredSec).toBeGreaterThanOrEqual(8);

    const burning = resolveElementalReaction('Moc', 'Hoa');
    expect(burning.triggered).toBe(true);
    expect(burning.reactionId).toBe('burning');
    expect(burning.applyBurningSec).toBeGreaterThanOrEqual(4);
  });

  it('manages 40-Hero Genshin Quick-Swap Party state, off-field cooldowns, energy orb sharing & zone grass palettes', () => {
    const p = createInitialPlayerState('KiemTu', 'tu_la');
    const roster = createPartyRoster(p);
    expect(Object.keys(roster).length).toBe(53);
    expect(Object.keys(roster).sort()).toEqual([...ALL_HERO_IDS].sort());

    const activeCds: { skillCds: [number, number, number]; ultCd: number; chargeCd: number } = {
      skillCds: [4.0, 0, 2.5],
      ultCd: 10.0,
      chargeCd: 5.0,
    };
    p.hp = 120;

    const swapped = swapActivePartyMember(roster, p, activeCds, 'PhapTu');
    expect(swapped.swapped).toBe(true);
    expect(p.classId).toBe('PhapTu');
    expect(roster.KiemTu.hp).toBe(120);
    expect(roster.KiemTu.skillCds[0]).toBe(4.0);
    expect(activeCds.skillCds[0]).toBe(0);

    // Off-field KiemTu ticks cooldowns down while PhapTu fights!
    tickPartyOffField(roster, 'PhapTu', 3.0);
    expect(roster.KiemTu.skillCds[0]).toBeCloseTo(1.0, 2);
    expect(roster.KiemTu.chargeCd).toBeCloseTo(2.0, 2);

    // Energy Orbs give 100% to active heroine and 60% to off-field party!
    roster.PhapTu.burstEnergy = 20;
    roster.KiemTu.burstEnergy = 20;
    grantPartyElementalEnergy(roster, 'PhapTu', 20, 10);
    expect(roster.PhapTu.burstEnergy).toBe(40);
    expect(roster.KiemTu.burstEnergy).toBe(32);

    // Every open zone has a valid stylized 3D grass palette
    for (const r of OPEN_WORLD_REGIONS) {
      const pal = getZoneGrassPalette(r.id);
      expect(pal.bladeHeight).toBeGreaterThan(0.3);
    }
  });

  it('batches hundreds of flora placements into minimal GPU InstancedMesh draw calls', () => {
    const treeProto = new THREE.Group();
    treeProto.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2, 6), new THREE.MeshStandardMaterial()));
    treeProto.add(new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.5, 6), new THREE.MeshStandardMaterial()));

    const rockProto = new THREE.Group();
    rockProto.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.8), new THREE.MeshStandardMaterial()));

    const placements = [];
    for (let i = 0; i < 300; i++) {
      placements.push({
        key: i % 3 === 0 ? 'rock' : 'tree',
        x: i * 2,
        y: 0,
        z: -i,
        rotY: i * 0.4,
        scale: 1.2,
        castShadow: i % 3 !== 0,
      });
    }

    const batched = buildInstancedFlora(placements, (k) => (k === 'tree' ? treeProto : rockProto));
    // 300 flora instances collapsed into just 3 GPU draw calls (2 submeshes for tree + 1 for rock)!
    expect(batched.instanceCount).toBe(300);
    expect(batched.drawCalls).toBe(3);
    expect(() => batched.setShadowsEnabled(false)).not.toThrow();
    batched.dispose();
  });

  it('exposes complete open-source BGM & SFX manifests and handles mute/BGM toggles safely headless', () => {
    expect(BGM_PATHS.explore).toBe('/audio/bgm/guzheng_explore.mp3');
    expect(BGM_PATHS.boss).toBe('/audio/bgm/boss_battle.ogg');
    expect(BGM_PATHS.ambience).toBe('/audio/bgm/nature_ambience.ogg');
    expect(Object.keys(SFX_PATHS).length).toBe(28);

    const audio = new SynthAudio();
    expect(audio.muted).toBe(false);
    expect(audio.bgmMuted).toBe(false);
    expect(audio.toggleBgm()).toBe(true);
    expect(audio.toggleMute()).toBe(true);
    expect(() => audio.playSlash()).not.toThrow();
    expect(() => audio.playFootstep('grass', true)).not.toThrow();
    expect(() => audio.playLightning(true)).not.toThrow();
    expect(() => audio.updateBgm(0.016, true, true)).not.toThrow();
  });

  it('defines 53 unique Playable Heroes (50 Female + 3 Male with 26 Custom/Sketchfab + 3 VRM Originals sorted first), 36 unique Ultimates & 4 Water Reactions', () => {
    expect(ALL_HERO_IDS.length).toBe(53);
    // First 29 slots are the 26 Custom/Sketchfab heroines + 3 VRM Nguyên Khối Originals paired up front!
    for (let i = 0; i < 29; i++) {
      const mk = HERO_CLASSES[ALL_HERO_IDS[i]].modelKey;
      expect(mk.startsWith('Sf') || mk.startsWith('VrmReview')).toBe(true);
    }
    const modelKeys = new Set<string>();
    const ultKinds = new Set<string>();
    let femaleCount = 0;
    let maleCount = 0;
    for (const id of ALL_HERO_IDS) {
      const hero = HERO_CLASSES[id];
      expect(hero).toBeDefined();
      expect(hero.skills.length).toBe(3);
      expect(hero.ultimate.name.length).toBeGreaterThan(4);
      if (hero.gender === 'female') femaleCount++;
      else maleCount++;
      modelKeys.add(hero.modelKey);
      ultKinds.add(hero.ultimate.kind);
    }
    expect(femaleCount).toBe(50);
    expect(maleCount).toBe(3);
    expect(modelKeys.size).toBe(53);
    expect(ultKinds.size).toBe(36);

    const squad = buildDefaultSquadFor('ThuyTien');
    expect(squad.length).toBe(4);
    expect(squad[0]).toBe('ThuyTien');

    // Verify all 4 new Hydro (Thủy) Elemental Reactions!
    expect(resolveElementalReaction('Hoa', 'Thuy').reactionId).toBe('vaporize');
    expect(resolveElementalReaction('Hoa', 'Thuy').directDamageMult).toBeCloseTo(2.0, 2);
    expect(resolveElementalReaction('Kim', 'Thuy').reactionId).toBe('freeze');
    expect(resolveElementalReaction('Kim', 'Thuy').applyFreezeSec).toBeGreaterThanOrEqual(2.0);
    expect(resolveElementalReaction('Loi', 'Thuy').reactionId).toBe('electro_charged');
    expect(resolveElementalReaction('Moc', 'Thuy').reactionId).toBe('bloom');
  });

  it('persists full Save System v2 snapshots (3D position, 4-heroine squad, waypoints, playtime) and migrates legacy V1 saves', () => {
    const p = createInitialPlayerState('ThuyTien', 'dia_nguc');
    p.level = 9;
    p.realmIndex = 4;
    p.currentZoneId = 'peach_valley';
    const q = createInitialQuestState();
    const roster = createPartyRoster(p);

    const rawV2 = serializeSaveV2(2, {
      player: p,
      quest: q,
      position: { x: 142.5, y: 12.2, z: -88.4, yaw: 1.25 },
      unlockedWaypoints: ['wp-sanctuary', 'wp-peach_valley'],
      activeSquad: ['ThuyTien', 'LoiCo', 'HuyetAnh', 'TinhHa'],
      partyRoster: roster,
      timeOfDay: 'sunset',
      playTimeSeconds: 745,
    });

    const parsed = deserializeSaveV2(rawV2);
    expect(parsed).not.toBeNull();
    expect(parsed!.version).toBe(2);
    expect(parsed!.slot).toBe(2);
    expect(parsed!.position?.x).toBeCloseTo(142.5, 2);
    expect(parsed!.activeSquad).toEqual(['ThuyTien', 'LoiCo', 'HuyetAnh', 'TinhHa']);
    expect(parsed!.unlockedWaypoints).toContain('wp-peach_valley');
    expect(parsed!.timeOfDay).toBe('sunset');
    expect(parsed!.playTimeSeconds).toBe(745);

    // Legacy V1 save migrates smoothly into V2 without losing progress
    const rawV1 = serializeSave(p, q);
    const migrated = deserializeSaveV2(rawV1, 1);
    expect(migrated).not.toBeNull();
    expect(migrated!.version).toBe(2);
    expect(migrated!.player.level).toBe(9);
    expect(migrated!.activeSquad.length).toBe(4);
    expect(migrated!.activeSquad[0]).toBe('ThuyTien');
  });

  it('retargets Mixamo animations cleanly onto VRM 1.0 skeletons with non-identity rest poses (Lam Thanh Nguyet fix)', () => {
    // Reconstruct Mixamo rest pose (legs rotated 180° Z)
    const mixamoRoot = new THREE.Group();
    const mHips = new THREE.Object3D();
    mHips.name = 'mixamorigHips';
    const mSpine = new THREE.Object3D();
    mSpine.name = 'mixamorigSpine';
    mSpine.quaternion.set(-0.06, 0, 0, 0.998).normalize();
    const mLUpLeg = new THREE.Object3D();
    mLUpLeg.name = 'mixamorigLeftUpLeg';
    mLUpLeg.quaternion.set(0, 0, 1, 0);
    const mRUpLeg = new THREE.Object3D();
    mRUpLeg.name = 'mixamorigRightUpLeg';
    mRUpLeg.quaternion.set(0, 0, 1, 0);
    mixamoRoot.add(mHips);
    mHips.add(mSpine, mLUpLeg, mRUpLeg);
    const mixRest = extractMixamoRestPose(mixamoRoot);

    const srcClip = new THREE.AnimationClip('Idle', 1, [
      new THREE.QuaternionKeyframeTrack('mixamorigHips.quaternion', [0], [0, 0, 0, 1]),
      new THREE.QuaternionKeyframeTrack('mixamorigSpine.quaternion', [0], [-0.05, 0, 0, 0.998]),
      new THREE.QuaternionKeyframeTrack('mixamorigLeftUpLeg.quaternion', [0], [0, 0, 1, 0]),
      new THREE.QuaternionKeyframeTrack('mixamorigRightUpLeg.quaternion', [0], [0, 0, 1, 0]),
    ]);

    // VRM 1.0 skeleton (+Z forward, NO 180° Y root flip, non-identity rest bones like vrm_flame_girl.vrm)
    const vrm1Root = new THREE.Group();
    const hips = new THREE.Object3D();
    hips.name = 'J_Bip_C_Hips';
    hips.position.set(0, 0.95, 0);
    hips.quaternion.set(0.06, 0, 0, 0.998).normalize();
    const spine = new THREE.Object3D();
    spine.name = 'J_Bip_C_Spine';
    spine.position.set(0, 0.14, 0);
    spine.quaternion.set(-0.14, 0, 0, 0.99).normalize();
    const head = new THREE.Object3D();
    head.name = 'J_Bip_C_Head';
    head.position.set(0, 0.45, 0);
    const lUpLeg = new THREE.Object3D();
    lUpLeg.name = 'J_Bip_L_UpperLeg';
    lUpLeg.position.set(0.09, -0.04, 0);
    lUpLeg.quaternion.set(0.04, 0, -0.02, 0.999).normalize();
    const lFoot = new THREE.Object3D();
    lFoot.name = 'J_Bip_L_Foot';
    lFoot.position.set(0, -0.82, 0);
    const rUpLeg = new THREE.Object3D();
    rUpLeg.name = 'J_Bip_R_UpperLeg';
    rUpLeg.position.set(-0.09, -0.04, 0);
    rUpLeg.quaternion.set(0.04, 0, 0.02, 0.999).normalize();
    const rFoot = new THREE.Object3D();
    rFoot.name = 'J_Bip_R_Foot';
    rFoot.position.set(0, -0.82, 0);

    vrm1Root.add(hips);
    hips.add(spine, lUpLeg, rUpLeg);
    spine.add(head);
    lUpLeg.add(lFoot);
    rUpLeg.add(rFoot);

    const targetRest = extractMixamoRestPose(vrm1Root);
    const boneMap = new Map<string, string>();
    vrm1Root.traverse((o) => {
      if (o.name) boneMap.set(normalizeBoneName(o.name), o.name);
    });

    const clip = retargetClipForModel(srcClip, 'Idle', boneMap, null, 'vrm1', mixRest, targetRest);
    const mixer = new THREE.AnimationMixer(vrm1Root);
    mixer.clipAction(clip).play();
    mixer.update(0.01);
    vrm1Root.updateMatrixWorld(true);

    const hipsW = new THREE.Vector3();
    const headW = new THREE.Vector3();
    const lFootW = new THREE.Vector3();
    const rFootW = new THREE.Vector3();
    hips.getWorldPosition(hipsW);
    head.getWorldPosition(headW);
    lFoot.getWorldPosition(lFootW);
    rFoot.getWorldPosition(rFootW);

    expect(headW.y).toBeGreaterThan(hipsW.y + 0.45);
    expect(lFootW.y).toBeLessThan(hipsW.y - 0.65);
    expect(rFootW.y).toBeLessThan(hipsW.y - 0.65);
  });

  it('constructs and animates all GLSL Shader VFX & unique Heroine Ultimate effects cleanly', () => {
    const pos = new THREE.Vector3(2, 0, -3);
    const handles = [
      createShaderSlashArc(pos, 0.5, 0x38bdf8, 3.0),
      createShaderShockwave(pos, 0, 5.0, 0xf97316),
      createFrostDomainUltimate(pos, 0, 9.0),
      createPhoenixFlameUltimate(pos, 0, 9.2),
      createLotusBloomUltimate(pos, 0, 9.0),
      createWaterDragonUltimate(pos, 0, 9.5),
      createBloodMoonUltimate(pos, 0, 9.0),
      createGoldenMeteorUltimate(pos, 0, 9.8),
      createStarlightRainUltimate(pos, 0, 9.5),
      createCatFlashDanceUltimate(pos, 0, 9.0),
      createKimonoIaidoUltimate(pos, 0, 9.6),
      createDragonEmperorSealUltimate(pos, 0, 9.8),
      createAbyssArmorBreakerUltimate(pos, 0, 9.5),
      createTropicalWaveUltimate(pos, 0, 9.4),
      createOceanBreezeVortexUltimate(pos, 0, 9.2),
      createNineTailFoxFireUltimate(pos, 0, 9.6),
      createDreamButterflyStormUltimate(pos, 0, 9.4),
      createSunflowerRadianceUltimate(pos, 0, 9.6),
      createShadowVelvetStormUltimate(pos, 0, 9.4),
      createBikiniTidalBloomUltimate(pos, 0, 9.6),
      createMidnightCatInfernoUltimate(pos, 0, 9.4),
      createSakuraCharmTempestUltimate(pos, 0, 9.5),
      createAmethystBladeSanctumUltimate(pos, 0, 9.6),
      createPhoenixEmpressAscensionUltimate(pos, 0, 10.0),
      createAbyssalEmpressDomainUltimate(pos, 0, 9.8),
    ];
    for (const h of handles) {
      expect(h.group.children.length).toBeGreaterThan(0);
      expect(() => h.update(0.35, 0.016)).not.toThrow();
      expect(() => h.update(0.9, 0.016)).not.toThrow();
    }
  });

  it('upgrades hero skills Lv.1->Lv.5, unlocks 8 Immortal Scrolls, fuses skills into bespoke Combos & persists in SaveV2', () => {
    const forge = createInitialSkillForgeState();
    expect(IMMORTAL_SCROLLS.length).toBe(8);
    expect(forge.skillPoints).toBe(3);
    expect(getHeroSkillLevel(forge, 'MacDiepYen', 's1')).toBe(1);

    // Upgrade Lv.1 -> Lv.2 -> Lv.3
    const up2 = upgradeHeroSkill(forge, 200, 'MacDiepYen', 's1');
    expect(up2.ok).toBe(true);
    expect(up2.newLevel).toBe(2);
    const up3 = upgradeHeroSkill(forge, up2.remainingStones, 'MacDiepYen', 's1');
    expect(up3.ok).toBe(true);
    expect(up3.newLevel).toBe(3);

    const lv1Stats = getScaledSkillStats(2.5, 5.0, 5.0, 1);
    const lv3Stats = getScaledSkillStats(2.5, 5.0, 5.0, 3);
    expect(lv3Stats.damageMultiplier).toBeGreaterThan(lv1Stats.damageMultiplier * 1.35);
    expect(lv3Stats.cooldown).toBeLessThan(lv1Stats.cooldown);
    expect(lv3Stats.extraHits).toBe(1);

    // Unlock scroll
    const unl = unlockImmortalScroll(forge, 120, 'cuu_thien_loi_an');
    expect(unl.ok).toBe(true);
    expect(forge.unlockedScrolls).toContain('cuu_thien_loi_an');

    // Bespoke Hoa + Loi Fusion -> Lôi Hỏa Diệt Thế Bộc Phá!
    const fused = fuseSkills(
      { kind: 'hero_skill', heroId: 'PhapTu', slot: 1 },
      { kind: 'scroll', scrollId: 'cuu_thien_loi_an' },
      forge
    );
    expect(fused.name).toContain('Lôi Hỏa');
    expect(fused.primaryElement).toBe('Hoa');
    expect(fused.secondaryElement).toBe('Loi');
    expect(fused.stunSec).toBeGreaterThanOrEqual(2.0);
    forge.fusedSkills.push(fused);
    forge.equippedExtra = { kind: 'fused', fusedId: fused.id };

    // Roundtrip inside SaveDataV2
    const p = createInitialPlayerState('MacDiepYen', 'tu_la');
    const raw = serializeSaveV2(1, {
      player: p,
      quest: createInitialQuestState(),
      skillForge: forge,
    });
    const loaded = deserializeSaveV2(raw);
    expect(loaded?.skillForge?.unlockedScrolls).toContain('cuu_thien_loi_an');
    expect(loaded?.skillForge?.fusedSkills.length).toBe(1);
    expect(getHeroSkillLevel(loaded!.skillForge!, 'MacDiepYen', 's1')).toBe(3);
  });

  it('normalizes 3ds Max Bip001 bones for Tu Vi Nhi, provides 200 Outfits (100 Sexy + 100 Fantasy) & bilingual VI/EN i18n', () => {
    // Bip001 (Tu Vi Nhi / vivian.vrm) bone normalization
    expect(normalizeBoneName('Bip001 Pelvis')).toBe('hips');
    expect(normalizeBoneName('Bip001 L Thigh')).toBe('leftupleg');
    expect(normalizeBoneName('Bip001_R_Calf')).toBe('rightleg');
    expect(normalizeBoneName('Bip001 R Hand')).toBe('righthand');

    // 200-Outfit Wardrobe: 100 Sexy/Beach + 100 Fantasy/Couture
    expect(OUTFIT_CATALOG.length).toBe(200);
    const sexyCount = OUTFIT_CATALOG.filter((o) => o.category === 'sexy_beach').length;
    const fantasyCount = OUTFIT_CATALOG.filter((o) => o.category === 'fantasy_elegant').length;
    expect(sexyCount).toBe(100);
    expect(fantasyCount).toBe(100);
    expect(isProtectedSkinOrFaceMaterial('MAT_Vivian_Body_Skin')).toBe(true);
    expect(isProtectedSkinOrFaceMaterial('MAT_Vivian_Face')).toBe(true);
    expect(isProtectedSkinOrFaceMaterial('MAT_Vivian_Body_1')).toBe(false);

    const wardrobe = createInitialWardrobeState();
    const locked = OUTFIT_CATALOG.find((o) => o.unlockStoneCost > 0)!;
    expect(isOutfitUnlocked(wardrobe, locked.id)).toBe(false);
    const u = unlockOutfit(wardrobe, 200, locked.id);
    expect(u.ok).toBe(true);
    expect(isOutfitUnlocked(wardrobe, locked.id)).toBe(true);
    wardrobe.equippedByHero.TuViNhi = locked.id;

    const raw = serializeSaveV2(1, {
      player: createInitialPlayerState('TuViNhi', 'tu_la'),
      quest: createInitialQuestState(),
      wardrobe,
    });
    const parsed = deserializeSaveV2(raw);
    expect(parsed?.wardrobe?.equippedByHero.TuViNhi).toBe(locked.id);

    // Bilingual i18n (default VI -> EN -> VI)
    setLanguage('vi');
    expect(getLanguage()).toBe('vi');
    expect(tr('Xin chào', 'Hello')).toBe('Xin chào');
    expect(toggleLanguage()).toBe('en');
    expect(tr('Xin chào', 'Hello')).toBe('Hello');
    expect(getRealmLabel(0, 'Luyện Khí')).toBe('Qi Condensation');
    setLanguage('vi');
  });

  it('resolves Blue-Parry vs Red-Unblockable defense outcomes cleanly (Parry, Guard Break, Perfect Dodge)', () => {
    // Blue attack + active Parry -> Parried! 0 dmg, stuns attacker, resets parry CD, grants Spirit & MP
    const parried = resolveDefenseOutcome({ signal: 'blue', parryActive: true, dodgeActive: false });
    expect(parried.kind).toBe('parried');
    expect(parried.damageMultiplier).toBe(0);
    expect(parried.stunAttackerSec).toBeGreaterThan(1.5);
    expect(parried.resetParryCd).toBe(true);
    expect(parried.bladeSpiritGain).toBeGreaterThanOrEqual(20);

    // Red attack + active Parry -> Guard Broken! Unblockable deals 1.25x dmg & does not reset parry CD
    const broken = resolveDefenseOutcome({ signal: 'red', parryActive: true, dodgeActive: false });
    expect(broken.kind).toBe('guard_broken');
    expect(broken.damageMultiplier).toBeGreaterThan(1.0);
    expect(broken.stunAttackerSec).toBe(0);
    expect(broken.resetParryCd).toBe(false);

    // Red attack + active Dodge -> Perfect Dodge! 0 dmg + generous rewards
    const dodgedRed = resolveDefenseOutcome({ signal: 'red', parryActive: false, dodgeActive: true });
    expect(dodgedRed.kind).toBe('perfect_dodge');
    expect(dodgedRed.damageMultiplier).toBe(0);
    expect(dodgedRed.mpGain).toBeGreaterThanOrEqual(18);

    // Unprotected hit
    const rawHit = resolveDefenseOutcome({ signal: 'blue', parryActive: false, dodgeActive: false });
    expect(rawHit.kind).toBe('hit');
    expect(rawHit.damageMultiplier).toBe(1.0);

    // Aerial Plunge Slam Cooldown: deals damage + spawns lightning ONLY when cooldown <= 0
    const plungeReady = resolvePlungeImpact(1.8, 0);
    expect(plungeReady.triggered).toBe(true);
    expect(plungeReady.dealsDamage).toBe(true);
    expect(plungeReady.spawnsLightning).toBe(true);
    expect(plungeReady.nextCooldown).toBeGreaterThanOrEqual(5);

    const plungeOnCd = resolvePlungeImpact(1.8, 3.2);
    expect(plungeOnCd.triggered).toBe(true);
    expect(plungeOnCd.dealsDamage).toBe(false);
    expect(plungeOnCd.spawnsLightning).toBe(false);
    expect(plungeOnCd.nextCooldown).toBeCloseTo(3.2, 2);
  });

  it('ships all 13 rigged, lightweight Sketchfab/Custom GLB heroines with full humanoid skeletons on disk', async () => {
    const fsMod = 'node:fs';
    const urlMod = 'node:url';
    const fs = (await import(/* @vite-ignore */ fsMod)) as {
      existsSync(p: string): boolean;
      readFileSync(p: string): Uint8Array;
    };
    const { fileURLToPath } = (await import(/* @vite-ignore */ urlMod)) as {
      fileURLToPath(u: URL): string;
    };
    const expectedFiles = [
      'sf_woman_01.glb',
      'sf_ling_xiaoyu.glb',
      'sf_ancient_china.glb',
      'sf_mai_qipao.glb',
      'sf_mielsie_snowberry.glb',
      'sf_vampire_girl.glb',
      'sf_asian_hoodie.glb',
      'sf_jett_valorant.glb',
      'sf_school_fighter.glb',
      'sf_punk_girl.glb',
      'sf_sexy_girl.glb',
      'sf_leggings_girl.glb',
      'sf_just_a_girl.glb',
    ];
    const requiredBones = ['hips', 'spine', 'head', 'leftarm', 'rightarm', 'righthand', 'leftupleg', 'leftleg', 'rightupleg', 'rightleg'];
    const decoder = new TextDecoder('utf-8');
    for (const file of expectedFiles) {
      const fullPath = fileURLToPath(new URL(`../public/models/sketchfab/${file}`, import.meta.url));
      expect(fs.existsSync(fullPath)).toBe(true);
      const bytes = fs.readFileSync(fullPath);
      expect(bytes.byteLength).toBeGreaterThan(200_000);
      expect(bytes.byteLength).toBeLessThan(5 * 1024 * 1024);
      const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      expect(dv.getUint32(0, true)).toBe(0x46546c67);
      const jsonLen = dv.getUint32(12, true);
      const json = JSON.parse(decoder.decode(bytes.subarray(20, 20 + jsonLen)));
      expect(Array.isArray(json.skins) && json.skins.length).toBeGreaterThanOrEqual(1);
      expect(json.skins[0].joints.length).toBeGreaterThanOrEqual(20);
      const normNodes = new Set<string>(
        (json.nodes as Array<{ name?: string }>).filter((n) => n.name).map((n) => normalizeBoneName(n.name!))
      );
      for (const bone of requiredBones) {
        expect(normNodes.has(bone)).toBe(true);
      }
    }
  });

  it('retargets Mixamo T-pose arm animations onto -75° A-pose skeletons without backwards arm folding', () => {
    // Build a Mixamo T-pose source skeleton: Spine2 -> LeftArm (+X) -> LeftForeArm (+X) -> LeftHand (+X)
    const mixRoot = new THREE.Group();
    const mixSpine = new THREE.Bone(); mixSpine.name = 'mixamorig:Spine2';
    const mixArm = new THREE.Bone(); mixArm.name = 'mixamorig:LeftArm'; mixArm.position.set(0.15, 0, 0);
    const mixFore = new THREE.Bone(); mixFore.name = 'mixamorig:LeftForeArm'; mixFore.position.set(0.28, 0, 0);
    const mixHand = new THREE.Bone(); mixHand.name = 'mixamorig:LeftHand'; mixHand.position.set(0.26, 0, 0);
    mixRoot.add(mixSpine); mixSpine.add(mixArm); mixArm.add(mixFore); mixFore.add(mixHand);
    const mixRest = extractMixamoRestPose(mixRoot);

    // Build an A-pose target skeleton whose LeftArm hangs -75° down around Z (like Vampire Girl / Punk Girl!)
    const tgtRoot = new THREE.Group();
    const tgtSpine = new THREE.Bone(); tgtSpine.name = 'Spine2';
    const tgtArm = new THREE.Bone(); tgtArm.name = 'LeftArm'; tgtArm.position.set(0.15, 0, 0);
    const down75 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI * (75 / 180));
    tgtArm.quaternion.copy(down75);
    const tgtFore = new THREE.Bone(); tgtFore.name = 'LeftForeArm'; tgtFore.position.set(0.28, 0, 0);
    const tgtHand = new THREE.Bone(); tgtHand.name = 'LeftHand'; tgtHand.position.set(0.26, 0, 0);
    tgtRoot.add(tgtSpine); tgtSpine.add(tgtArm); tgtArm.add(tgtFore); tgtFore.add(tgtHand);
    const tgtRest = extractMixamoRestPose(tgtRoot);
    const bindOffsets = extractBindPoseOffsets(tgtRoot, true);

    // Mixamo Breathing_Idle drops LeftArm -70° from horizontal T-pose (with straight forearm)
    const idleArmQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI * (70 / 180));
    const idleForeQ = new THREE.Quaternion(); // straight elbow
    const srcClip = new THREE.AnimationClip('Breathing_Idle', 1.0, [
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftArm.quaternion', [0], [idleArmQ.x, idleArmQ.y, idleArmQ.z, idleArmQ.w]),
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftForeArm.quaternion', [0], [idleForeQ.x, idleForeQ.y, idleForeQ.z, idleForeQ.w]),
    ]);
    const boneMap = new Map<string, string>([
      ['spine2', 'Spine2'],
      ['leftarm', 'LeftArm'],
      ['leftforearm', 'LeftForeArm'],
      ['lefthand', 'LeftHand'],
    ]);
    const retargeted = retargetClipForModel(srcClip, 'Breathing_Idle', boneMap, null, 'vrm1', mixRest, tgtRest, {
      bindPoseOffsets: bindOffsets,
      armDeltaBlend: 1.0,
      legDeltaBlend: 1.0,
    });

    // Apply retargeted quaternions onto the A-pose target skeleton and check animated arm direction!
    const armTrack = retargeted.tracks.find((t) => t.name === 'LeftArm.quaternion')!;
    const foreTrack = retargeted.tracks.find((t) => t.name === 'LeftForeArm.quaternion')!;
    tgtArm.quaternion.set(armTrack.values[0], armTrack.values[1], armTrack.values[2], armTrack.values[3]);
    tgtFore.quaternion.set(foreTrack.values[0], foreTrack.values[1], foreTrack.values[2], foreTrack.values[3]);
    tgtRoot.updateMatrixWorld(true);

    const pArm = new THREE.Vector3();
    const pFore = new THREE.Vector3();
    const pHand = new THREE.Vector3();
    tgtArm.getWorldPosition(pArm);
    tgtFore.getWorldPosition(pFore);
    tgtHand.getWorldPosition(pHand);

    const upperDir = pFore.clone().sub(pArm).normalize();
    const foreDir = pHand.clone().sub(pFore).normalize();
    const expectedDir = new THREE.Vector3(1, 0, 0).applyQuaternion(idleArmQ).normalize();
    // Both upper arm & forearm point at exact -70° idle angle (NOT -145° backwards through ribs!)
    expect(upperDir.angleTo(expectedDir)).toBeLessThan(0.01);
    expect(foreDir.angleTo(expectedDir)).toBeLessThan(0.01);
  });

  it('preserves neutral wrist orientation on -75° A-pose Sketchfab skeletons without snapping hands', () => {
    const mixRoot = new THREE.Group();
    const mixSpine = new THREE.Bone(); mixSpine.name = 'mixamorig:Spine2';
    const mixArm = new THREE.Bone(); mixArm.name = 'mixamorig:LeftArm'; mixArm.position.set(0.15, 0, 0);
    const mixFore = new THREE.Bone(); mixFore.name = 'mixamorig:LeftForeArm'; mixFore.position.set(0.28, 0, 0);
    const mixHand = new THREE.Bone(); mixHand.name = 'mixamorig:LeftHand'; mixHand.position.set(0.26, 0, 0);
    mixRoot.add(mixSpine); mixSpine.add(mixArm); mixArm.add(mixFore); mixFore.add(mixHand);
    const mixRest = extractMixamoRestPose(mixRoot);

    const tgtRoot = new THREE.Group();
    const tgtSpine = new THREE.Bone(); tgtSpine.name = 'Spine2';
    const tgtArm = new THREE.Bone(); tgtArm.name = 'LeftArm'; tgtArm.position.set(0.15, 0, 0);
    tgtArm.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI * (75 / 180));
    const tgtFore = new THREE.Bone(); tgtFore.name = 'LeftForeArm'; tgtFore.position.set(0.28, 0, 0);
    const tgtHand = new THREE.Bone(); tgtHand.name = 'LeftHand'; tgtHand.position.set(0.26, 0, 0);
    tgtRoot.add(tgtSpine); tgtSpine.add(tgtArm); tgtArm.add(tgtFore); tgtFore.add(tgtHand);
    const tgtRest = extractMixamoRestPose(tgtRoot);
    const bindOffsets = extractBindPoseOffsets(tgtRoot, true);

    const idleArmQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI * (70 / 180));
    const srcClip = new THREE.AnimationClip('Breathing_Idle', 1.0, [
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftArm.quaternion', [0], [idleArmQ.x, idleArmQ.y, idleArmQ.z, idleArmQ.w]),
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftForeArm.quaternion', [0], [0, 0, 0, 1]),
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftHand.quaternion', [0], [0, 0, 0, 1]),
    ]);
    const boneMap = new Map<string, string>([
      ['spine2', 'Spine2'],
      ['leftarm', 'LeftArm'],
      ['leftforearm', 'LeftForeArm'],
      ['lefthand', 'LeftHand'],
    ]);
    const retargeted = retargetClipForModel(srcClip, 'Breathing_Idle', boneMap, null, 'vrm1', mixRest, tgtRest, {
      bindPoseOffsets: bindOffsets,
      armDeltaBlend: 1.0,
      legDeltaBlend: 1.0,
    });

    const handTrack = retargeted.tracks.find((t) => t.name === 'LeftHand.quaternion')!;
    const handQ = new THREE.Quaternion(handTrack.values[0], handTrack.values[1], handTrack.values[2], handTrack.values[3]);
    // Neutral Mixamo wrist MUST stay neutral (~0 rad) rather than snapping by -75°!
    expect(handQ.angleTo(new THREE.Quaternion())).toBeLessThan(0.01);
  });

  it('uses world-space skeleton bounds when Mixamo 0.01-scaled or quantized SkinnedMesh bounds diverge (prevents 400m Brute/Warrok giant titan bug)', () => {
    const buildSkinnedRig = (meshScale: number, meshHeight: number, boneMinY: number, boneMaxY: number) => {
      const root = new THREE.Group();
      const footBone = new THREE.Bone();
      footBone.position.set(0, boneMinY, 0);
      const headBone = new THREE.Bone();
      headBone.position.set(0, boneMaxY - boneMinY, 0);
      footBone.add(headBone);
      root.add(footBone);

      const armParent = new THREE.Group();
      armParent.scale.setScalar(meshScale);
      const geo = new THREE.BoxGeometry(0.6, meshHeight, 0.4);
      geo.translate(0, meshHeight / 2, 0);
      const sm = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
      sm.bind(new THREE.Skeleton([footBone, headBone]));
      armParent.add(sm);
      root.add(armParent);
      return root;
    };

    // Case 1: Mixamo 0.01-scaled Armature (Brute.glb / Warrok.glb: mesh box = 0.015m, skeleton = 2.135m!)
    const brute = buildSkinnedRig(0.01, 1.48, 0.001, 2.136);
    const bruteBounds = computeFastCharacterBounds(brute);
    expect(bruteBounds.rawHeight).toBeCloseTo(2.135 * 1.05, 2);
    expect(bruteBounds.minY).toBeCloseTo(0.001, 3);

    // Case 2: Mixamo 0.01-scaled giant-unit skeleton (Dreyar_By_M.Aure.glb: mesh = 0.04m, skeleton = 17.23m)
    const dreyar = buildSkinnedRig(0.01, 3.98, 0.03, 17.26);
    const dreyarBounds = computeFastCharacterBounds(dreyar);
    expect(dreyarBounds.rawHeight).toBeCloseTo(17.23 * 1.05, 1);

    // Case 3: Quantized uint16 GLB (vroid.glb: mesh = 65534, skeleton = 1.672m)
    const vroid = buildSkinnedRig(1.0, 65534, 0.054, 1.726);
    const vroidBounds = computeFastCharacterBounds(vroid);
    expect(vroidBounds.rawHeight).toBeCloseTo(1.672 * 1.05, 2);

    // Case 4: Standard VRM / Sketchfab character (mesh = 1.74m, skeleton = 1.50m -> keeps exact mesh height!)
    const heroine = buildSkinnedRig(1.0, 1.74, 0.02, 1.52);
    const heroineBounds = computeFastCharacterBounds(heroine);
    expect(heroineBounds.rawHeight).toBeCloseTo(1.74, 3);
    expect(heroineBounds.minY).toBeCloseTo(0, 3);
  });

  it('migrates retired Sketchfab hero IDs in legacy saves cleanly onto their preserved VRM Nguyên Khối heroes', () => {
    expect(migrateLegacyHeroClassId('ChienCoAnhDao')).toBe('ChienCoAnhDaoV2');
    expect(migrateLegacyHeroClassId('BongChuyenHaNhat')).toBe('BongChuyenHaNhatV2');
    expect(migrateLegacyHeroClassId('CuuViBachHo')).toBe('KiemTu');
    expect(migrateLegacyHeroClassId('TuyetMaiMielsie')).toBe('TuyetMaiMielsie');

    const basePlayer = createInitialPlayerState('KiemTu', 'tu_la');
    const legacyJson = JSON.stringify({
      version: 2,
      slot: 1,
      savedAt: '2026-12-08T00:00:00.000Z',
      player: { ...basePlayer, classId: 'ChienCoAnhDao' },
      quest: { currentMapId: 1, killed: 0, required: 5, completed: false, claimedMaps: [] },
      activeSquad: ['ChienCoAnhDao', 'BongChuyenHaNhat', 'CuuViBachHo', 'TuyetMaiMielsie'],
    });
    const migrated = deserializeSaveV2(legacyJson, 1)!;
    expect(migrated).not.toBeNull();
    expect(migrated.player.classId).toBe('ChienCoAnhDaoV2');
    expect(migrated.activeSquad).toEqual(['ChienCoAnhDaoV2', 'BongChuyenHaNhatV2', 'KiemTu', 'TuyetMaiMielsie']);
  });

  it('supports independent leftArmDeltaBlend, rightArmDeltaBlend & headDeltaBlend (keeps SfMielsie beret hand synced while left arm swings freely)', () => {
    const rot90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    const clip = new THREE.AnimationClip('TestSplit', 1, [
      new THREE.QuaternionKeyframeTrack('mixamorig:LeftArm.quaternion', [0], [rot90.x, rot90.y, rot90.z, rot90.w]),
      new THREE.QuaternionKeyframeTrack('mixamorig:RightArm.quaternion', [0], [rot90.x, rot90.y, rot90.z, rot90.w]),
      new THREE.QuaternionKeyframeTrack('mixamorig:Head.quaternion', [0], [rot90.x, rot90.y, rot90.z, rot90.w]),
    ]);
    const boneMap = new Map([
      ['leftarm', 'LeftArm'],
      ['rightarm', 'RightArm'],
      ['head', 'Head'],
    ]);
    const out = retargetClipForModel(clip, 'TestSplit', boneMap, null, 'vrm1', undefined, undefined, {
      leftArmDeltaBlend: 0.85,
      rightArmDeltaBlend: 0.06,
      headDeltaBlend: 0.14,
      legDeltaBlend: 1.0,
    });
    const readQ = (name: string) => {
      const tr = out.tracks.find((t) => t.name === name)!;
      return new THREE.Quaternion(tr.values[0], tr.values[1], tr.values[2], tr.values[3]);
    };
    const id = new THREE.Quaternion();
    expect(readQ('LeftArm.quaternion').angleTo(id)).toBeCloseTo((Math.PI / 2) * 0.85, 2);
    expect(readQ('RightArm.quaternion').angleTo(id)).toBeCloseTo((Math.PI / 2) * 0.06, 2);
    expect(readQ('Head.quaternion').angleTo(id)).toBeCloseTo((Math.PI / 2) * 0.14, 2);
  });

  it('configures RMB as a slow, thick, long forward vertical cleave with cooldown and LMB 3rd-hit finisher as a wide horizontal sweep', () => {
    // RMB Giant Forward Vertical Line Cleave
    expect(RMB_HEAVY_CLEAVE_CONFIG.cooldownSec).toBeGreaterThanOrEqual(3.0);
    expect(RMB_HEAVY_CLEAVE_CONFIG.animSpeed).toBeLessThan(1.0);
    expect(RMB_HEAVY_CLEAVE_CONFIG.animDurationSec).toBeGreaterThanOrEqual(0.75);
    expect(RMB_HEAVY_CLEAVE_CONFIG.lineLengthBonus).toBeGreaterThanOrEqual(9.0);
    expect(RMB_HEAVY_CLEAVE_CONFIG.lineHalfWidth).toBeGreaterThanOrEqual(1.8);
    expect(RMB_HEAVY_CLEAVE_CONFIG.damageMultiplier).toBeGreaterThanOrEqual(1.8);

    // LMB 5th-Hit Wide Horizontal Combo Finisher
    expect(LMB_FINISHER_WIDE_CONFIG.comboHitCount).toBe(5);
    expect(LMB_FINISHER_WIDE_CONFIG.finisherHitIndex).toBe(4);
    expect(LMB_FINISHER_WIDE_CONFIG.hitMultipliers.length).toBe(5);
    expect(LMB_FINISHER_WIDE_CONFIG.rangeBonus).toBeGreaterThanOrEqual(2.5);
    expect(LMB_FINISHER_WIDE_CONFIG.coneAngleRad).toBeGreaterThan(Math.PI);
    expect(LMB_FINISHER_WIDE_CONFIG.damageMultiplier).toBeGreaterThanOrEqual(1.8);

    const fx = createShaderSlashArc(
      new THREE.Vector3(0, 0, 0),
      0,
      0x38bdf8,
      5.5,
      0.06,
      LMB_FINISHER_WIDE_CONFIG.vfxArcSpanRad,
      LMB_FINISHER_WIDE_CONFIG.vfxDurationSec,
      0.34
    );
    expect(fx.duration).toBeCloseTo(LMB_FINISHER_WIDE_CONFIG.vfxDurationSec, 3);
    expect(() => fx.update(0.5, 0.016)).not.toThrow();
  });

  it('registers all 13 active long-legged Sketchfab heroines (8 Batch-4 + 5 Batch-3) at the front of the 53-hero roster and migrates retired IDs safely', () => {
    const expectedIds = [
      'HinataBikini',
      'RosalynxNuTuong',
      'HongDiepDaHoi',
      'AerithHongY',
      'CyberpunkHongAnh',
      'NgocDaoTienCo',
      'ThanhNhaDuoiNgua',
      'HacNgocDaHoi',
      'LuyenTruMitsuri',
      'NuChienBinhCammy',
      'HaiYenHaNhat',
      'AnhKimHaiDao',
      'HacSaBiAn',
    ] as const;
    expect(ALL_HERO_IDS.slice(0, 13)).toEqual(expectedIds);
    for (const id of expectedIds) {
      const def = HERO_CLASSES[id];
      expect(def).toBeDefined();
      expect(def.gender).toBe('female');
      expect(def.modelKey.startsWith('Sf')).toBe(true);
      expect(def.skills.length).toBeGreaterThanOrEqual(3);
    }
    expect(migrateLegacyHeroClassId('NuHoangRavenyth')).toBe('HacNgocDaHoi');
    expect(migrateLegacyHeroClassId('TieuLocBikini')).toBe('HaiYenHaNhat');
    expect(migrateLegacyHeroClassId('MyNhanHaiDao')).toBe('AnhKimHaiDao');
  });

  it('maps all 53 heroes into 5 distinct combat archetypes, tracks Posture breaks, resolves Execution Finishers, and triggers Defensive Parry Assist on swap', () => {
    const seenRoles = new Set<string>();
    for (const id of ALL_HERO_IDS) {
      const role = getHeroCombatArchetype(id, HERO_CLASSES[id].element);
      seenRoles.add(role.id);
      expect(role.attackSpeedMult).toBeGreaterThan(0.8);
    }
    expect(seenRoles.size).toBe(5);

    // Posture build-up, Break, Execution Finisher, and Decay
    const bossArch = ENEMY_ARCHETYPES.boss;
    const pState = createInitialPostureState(bossArch, false);
    expect(pState.maxPosture).toBe(120);
    expect(applyPostureDamage(pState, 60).justBroken).toBe(false);
    expect(applyPostureDamage(pState, 65).justBroken).toBe(true);
    expect(pState.brokenTimer).toBeGreaterThan(3.5);

    const exec = resolveExecutionFinisher({
      playerAttack: 60,
      playerMaxHp: 240,
      targetHp: 1200,
      targetMaxHp: 1500,
      isBoss: true,
      isMiniBoss: false,
      bonusMult: 1.25,
    });
    expect(exec.damage).toBeGreaterThanOrEqual(450);
    expect(exec.healHp).toBeGreaterThan(40);
    expect(exec.gainSpirit).toBeGreaterThanOrEqual(30);

    // Posture recovers cleanly after brokenTimer expires
    const rec = tickPostureState(pState, 4.5);
    expect(rec.recoveredFromBreak).toBe(true);
    expect(pState.brokenTimer).toBe(0);
    expect(pState.posture).toBeLessThan(pState.maxPosture);

    // Defensive Parry Assist triggers when enemy is attacking nearby & grants Shield for Hộ Đạo role
    const assist = evaluateParryAssist({
      incomingEnemyAttacking: true,
      enemyDist: 4.0,
      playerAttack: 50,
      incomingArchetype: COMBAT_ARCHETYPES.ho_the,
    });
    expect(assist.triggered).toBe(true);
    expect(assist.postureDamage).toBeGreaterThan(50);
    expect(assist.grantShieldSeconds).toBeGreaterThan(3.5);
    expect(assist.healSquadPct).toBeGreaterThan(0.1);

    const noAssist = evaluateParryAssist({
      incomingEnemyAttacking: false,
      enemyDist: 3.0,
      playerAttack: 50,
      incomingArchetype: COMBAT_ARCHETYPES.kiem_khach,
    });
    expect(noAssist.triggered).toBe(false);
  });

  it('simulates Playable Heavenly Tribulation (Độ Kiếp Thiên Lôi + Tâm Ma) and 18 Roguelite Dao Fruits cleanly', () => {
    const player = createInitialPlayerState('KiemTu', 'tu_la');
    // Level 1 cannot attempt Trúc Cơ breakthrough yet
    expect(createTribulationTrial(player, 0, 0).ok).toBe(false);

    // Level 3 + enough stones can trigger playable Tribulation
    player.level = 3;
    player.spiritStones = 100;
    const created = createTribulationTrial(player, 10, -5);
    expect(created.ok).toBe(true);
    const trial = created.trial!;
    expect(trial.totalWaves).toBeGreaterThanOrEqual(3);

    let spawnedDemon = false;
    let strikes = 0;
    let completed = false;
    for (let i = 0; i < 400 && !completed; i++) {
      const r = tickTribulationTrial(trial, 0.1, { x: 10, z: -5 });
      if (r.spawnHeartDemon) spawnedDemon = true;
      if (r.strikeNowAt) strikes++;
      if (strikes === 2 && !trial.heartDemonDefeated) {
        trial.heartDemonDefeated = true;
      }
      if (r.completed) completed = true;
    }
    expect(spawnedDemon).toBe(true);
    expect(strikes).toBe(trial.totalWaves);
    expect(completed).toBe(true);
    expect(trial.active).toBe(false);

    // 18 Roguelite Dao Fruits: 3 distinct rolls & cumulative bonuses
    expect(DAO_FRUITS.length).toBe(18);
    const choices = rollDaoFruitChoices([], 3);
    expect(choices.length).toBe(3);
    expect(new Set(choices.map((c) => c.id)).size).toBe(3);

    const bonuses = computeDaoFruitBonuses([
      'van_kiem_quy_tong',
      'cuu_tieu_than_loi',
      'huyet_ma_chuyen_hoa',
      'ba_vuong_pha_giap',
    ]);
    expect(bonuses.parrySummonsSwords).toBe(true);
    expect(bonuses.finisherCallsLightning).toBe(true);
    expect(bonuses.executionExplodesAoe).toBe(true);
    expect(bonuses.lifesteal).toBeCloseTo(0.1, 3);
    expect(bonuses.postureMult).toBeGreaterThan(1.9);
  });

  it('enforces 3D height-aware spatial-hashed collisions for boulders, tall cliffs, walkable tops, and breakable crates', () => {
    const boxes: Array<{
      id: string;
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      minY?: number;
      maxY?: number;
      active: boolean;
      walkableTop?: boolean;
      ignoreCamera?: boolean;
    }> = [];

    // Populate >100 boxes so the 24m spatial hash grid path is actively exercised!
    for (let i = 0; i < 120; i++) {
      const gx = 120 + (i % 12) * 30;
      const gz = 120 + Math.floor(i / 12) * 30;
      boxes.push({ id: `tree-${i}`, minX: gx - 0.8, maxX: gx + 0.8, minZ: gz - 0.8, maxZ: gz + 0.8, minY: -0.5, maxY: 11, active: true, ignoreCamera: true });
    }

    // 2.5m walkable mossy boulder at (10, 0)
    boxes.push({ id: 'boulder-1', minX: 8, maxX: 12, minZ: -2, maxZ: 2, minY: -0.5, maxY: 2.5, active: true, walkableTop: true });
    // 14m tall cliff wall at (-20, 0)
    boxes.push({ id: 'cliff-1', minX: -24, maxX: -16, minZ: -4, maxZ: 4, minY: -1, maxY: 14, active: true, walkableTop: true });
    // Breakable crate at (30, 0)
    const crate = { id: 'crate-1', minX: 29.4, maxX: 30.6, minZ: -0.6, maxZ: 0.6, minY: -0.4, maxY: 1.2, active: true, walkableTop: true, ignoreCamera: true };
    boxes.push(crate);

    // 1. Ground hero cannot walk through boulder
    const hitBoulder = resolveCircleCollisions(8.1, 0, 0.55, boxes, 0);
    expect(hitBoulder.x).toBeLessThanOrEqual(7.46);

    // 2. Flying hero at y=5.0 soars cleanly OVER 2.5m boulder, yet STILL hits 14m tall cliff wall!
    const overBoulder = resolveCircleCollisions(10, 0, 0.55, boxes, 5.0);
    expect(overBoulder.x).toBeCloseTo(10, 3);
    const hitCliffInAir = resolveCircleCollisions(-16.1, 0, 0.55, boxes, 5.0);
    expect(hitCliffInAir.x).toBeGreaterThanOrEqual(-15.46);

    // 3. Walkable boulder top lets hero stand solidly at y=2.5 (never snapping up from y=0!)
    expect(getSolidColliderSurfaceHeight(10, 0, 0, boxes, 0)).toBe(0);
    expect(getSolidColliderSurfaceHeight(10, 0, 2.2, boxes, 0)).toBeCloseTo(2.5, 3);

    // 4. Camera raycast ignores thin crates/trees when forCamera=true, yet hits tall cliffs!
    expect(raycastColliders2D(26, 0, 34, 0, boxes, 0.2, 1.0, true)).toBeNull();
    expect(raycastColliders2D(-12, 0, -20, 0, boxes, 0.2, 2.0, true)).not.toBeNull();

    // 5. Breaking crate immediately clears its collision
    expect(isPointBlocked(30, 0, boxes, 0.1, 0.5)).toBe(true);
    crate.active = false;
    expect(isPointBlocked(30, 0, boxes, 0.1, 0.5)).toBe(false);
  });

  it('guarantees ZERO chests, destructibles, shrines, altars, waypoints, hazards or monsters spawn underwater, while 3D Koi fish swim strictly inside deep water', () => {
    for (const region of OPEN_WORLD_REGIONS) {
      const bp = generateOpenZoneBlueprint(region.id, 'tu_la');
      if (region.liquidStyle !== 'none') {
        const minDryY = WATER_LEVEL + 0.55;
        for (const ch of bp.chests) {
          const isSky = bp.floatingIslands.some((isl) => Math.hypot(ch.x - isl.x, ch.z - isl.z) < 4);
          if (isSky) continue;
          expect(getZoneTerrainHeight(region.id, ch.x, ch.z)).toBeGreaterThanOrEqual(minDryY);
          expect(getZoneRiverDistance(region.id, ch.x, ch.z)).toBeGreaterThanOrEqual(20);
        }
        for (const ds of bp.destructibles) {
          expect(getZoneTerrainHeight(region.id, ds.x, ds.z)).toBeGreaterThanOrEqual(minDryY);
          expect(getZoneRiverDistance(region.id, ds.x, ds.z)).toBeGreaterThanOrEqual(20);
        }
        for (const sh of bp.shrines) {
          expect(getZoneTerrainHeight(region.id, sh.x, sh.z)).toBeGreaterThanOrEqual(minDryY);
          expect(getZoneRiverDistance(region.id, sh.x, sh.z)).toBeGreaterThanOrEqual(20);
        }
        for (const al of bp.altars) {
          expect(getZoneTerrainHeight(region.id, al.x, al.z)).toBeGreaterThanOrEqual(minDryY);
          expect(getZoneRiverDistance(region.id, al.x, al.z)).toBeGreaterThanOrEqual(20);
        }
        for (const wp of bp.waypoints) {
          expect(getZoneTerrainHeight(region.id, wp.x, wp.z)).toBeGreaterThanOrEqual(minDryY);
        }
        for (const hz of bp.hazards) {
          expect(getZoneTerrainHeight(region.id, hz.x, hz.z)).toBeGreaterThanOrEqual(minDryY);
          expect(getZoneRiverDistance(region.id, hz.x, hz.z)).toBeGreaterThanOrEqual(20);
        }
        for (const en of bp.enemySpawns) {
          expect(getZoneTerrainHeight(region.id, en.x, en.z)).toBeGreaterThanOrEqual(minDryY);
        }
      }

      if (region.liquidStyle === 'water') {
        const fishSys = createAquaticFishSchools({
          seed: bp.seed,
          bridges: bp.bridges,
          getGroundHeight: (x, z) => getZoneTerrainHeight(region.id, x, z),
          waterLevel: WATER_LEVEL,
          targetCount: 40,
        });
        expect(fishSys.fishCount).toBeGreaterThan(20);
        expect(() => fishSys.update(0.03, 1.0, new THREE.Vector3(118, WATER_LEVEL, 20))).not.toThrow();
        for (const child of fishSys.group.children) {
          expect(child.position.y).toBeLessThan(WATER_LEVEL);
          expect(getZoneTerrainHeight(region.id, child.position.x, child.position.z)).toBeLessThan(WATER_LEVEL - 0.5);
        }
        fishSys.dispose();
      }
    }
  });

  it('sanitizes malicious/malformed saves by whitelist and blocks XSS in currentMapId, quest, savedAt, and skillForge (B1-B3, T2)', () => {
    const xss = '<img src=x onerror=alert(1)>';
    const maliciousPayload = JSON.stringify({
      version: 2,
      slot: 1,
      savedAt: xss,
      playTimeSeconds: -999,
      player: {
        classId: 'KiemTu',
        difficulty: 'invalid_diff',
        currentMapId: xss,
        currentZoneId: '<script>alert(1)</script>',
        highestMapCleared: -10,
        level: -3,
        xp: -10,
        xpToNext: 0,
        realmIndex: 99,
        hp: 999999,
        maxHp: 0,
        mp: 999999,
        maxMp: -20,
        bladeSpirit: 500,
        bladeForm: 99,
        spiritStones: '9999',
        pills: -5,
        hasBossKey: 'yes',
        shieldTimer: -4,
        hasteTimer: 9999,
        defeatedEnemies: 'bad',
        openedChests: ['chest-ok', 123, ''],
        bossDefeated: 'true',
        injectedProp: 'evil',
      },
      quest: {
        step: 'invalid_step',
        corridorKills: 'bad',
        corridorTarget: -4,
        hasKey: 'nope',
        gateUnlocked: 1,
        bossDefeated: null,
        extra: 'x',
      },
      skillForge: {
        skillPoints: -10,
        unlockedScrolls: ['invalid_scroll'],
        heroSkillLevels: {
          NotAHero: { s1: 5 },
          KiemTu: { s1: 99, badSlot: 3 },
        },
        fusedSkills: [
          {
            id: 'fused_bad_xss',
            name: xss,
            shortName: '<b>Hi</b>',
            icon: '<svg>',
            primaryElement: 'Hoa',
            secondaryElement: 'Loi',
            sourceA: { kind: 'scroll', scrollId: 'van_kiem_quy_tong' },
            sourceB: { kind: 'scroll', scrollId: 'cuu_thien_loi_an' },
            damageMultiplier: -5,
            mpCost: 9999,
            cooldown: 0,
            radius: 999,
            colorHex: 0xffffff,
            secondaryColorHex: 0x000000,
            colorCss: 'red;url(javascript:alert(1))',
            recipeTag: '<script>tag</script>',
            vfxPrimary: 'phoenix_fire',
            vfxSecondary: 'thunder_storm',
            description: xss,
          },
        ],
      },
    });

    const loadedV2 = deserializeSaveV2(maliciousPayload, 1);
    expect(loadedV2).not.toBeNull();
    expect(typeof loadedV2!.player.currentMapId).toBe('number');
    expect(loadedV2!.player.currentMapId).toBe(0);
    expect(String(loadedV2!.player.currentMapId)).not.toContain('<');
    expect(loadedV2!.player.currentZoneId).toBeUndefined();
    expect(loadedV2!.player.difficulty).toBe('tu_la');
    expect(loadedV2!.player.level).toBe(1);
    expect(loadedV2!.player.realmIndex).toBe(REALMS.length - 1);
    expect(loadedV2!.player.maxHp).toBeGreaterThanOrEqual(1);
    expect(loadedV2!.player.maxMp).toBeGreaterThanOrEqual(1);
    expect(loadedV2!.player.xpToNext).toBeGreaterThanOrEqual(1);
    expect(loadedV2!.player.xp).toBe(0);
    expect(loadedV2!.player.hp).toBeLessThanOrEqual(loadedV2!.player.maxHp);
    expect(loadedV2!.player.mp).toBeLessThanOrEqual(loadedV2!.player.maxMp);
    expect(loadedV2!.player.bladeSpirit).toBeLessThanOrEqual(100);
    expect(loadedV2!.player.bladeForm).toBe(0);
    expect(loadedV2!.player.spiritStones).toBe(0);
    expect(loadedV2!.player.pills).toBe(0);
    expect(loadedV2!.player.hasBossKey).toBe(false);
    expect(loadedV2!.player.openedChests).toEqual(['chest-ok']);
    expect('injectedProp' in loadedV2!.player).toBe(false);
    expect(loadedV2!.playTimeSeconds).toBe(0);
    expect(loadedV2!.savedAt).not.toContain('<');
    expect(Number.isNaN(Date.parse(loadedV2!.savedAt))).toBe(false);

    expect(loadedV2!.quest.step).toBe('talk_elder');
    expect(getQuestObjective(loadedV2!.quest)).toBeDefined();
    expect(loadedV2!.quest.corridorTarget).toBeGreaterThanOrEqual(1);
    expect(loadedV2!.quest.corridorKills).toBe(0);
    expect('extra' in loadedV2!.quest).toBe(false);

    const fused = loadedV2!.skillForge?.fusedSkills[0];
    if (fused) {
      expect(fused.name).not.toContain('<');
      expect(fused.shortName).not.toContain('<');
      expect(fused.recipeTag).not.toContain('<');
      expect(fused.description).not.toContain('<');
      expect(fused.colorCss).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    }
    expect(loadedV2!.skillForge?.skillPoints).toBe(0);
    expect(loadedV2!.skillForge?.heroSkillLevels.KiemTu?.s1).toBe(5);
    expect('NotAHero' in (loadedV2!.skillForge?.heroSkillLevels ?? {})).toBe(false);

    const loadedV1 = deserializeSave(maliciousPayload);
    expect(loadedV1).not.toBeNull();
    expect(loadedV1!.player.currentMapId).toBe(0);
    expect(loadedV1!.player.currentZoneId).toBeUndefined();
    expect(loadedV1!.player.spiritStones).toBe(0);
    expect(loadedV1!.player.pills).toBe(0);
    expect('injectedProp' in loadedV1!.player).toBe(false);
    expect(loadedV1!.quest.step).toBe('talk_elder');
    expect(getQuestObjective(loadedV1!.quest)).toBeDefined();

    // Verify listSaveSlots produces a safe zoneLabel when localStorage contains malicious JSON
    const store = new Map<string, string>([[getSlotKey(1), maliciousPayload]]);
    const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
    try {
      const summaries = listSaveSlots();
      expect(summaries[0].empty).toBe(false);
      expect(summaries[0].zoneLabel).toBe('Thanh Vân Sơn Môn');
      expect(summaries[0].zoneLabel).not.toContain('<');
    } finally {
      if (origDesc) {
        Object.defineProperty(globalThis, 'localStorage', origDesc);
      } else {
        delete (globalThis as { localStorage?: unknown }).localStorage;
      }
    }
  });

  it('uses the defeated boss name in quest toast and defaults to Huyết Sát Yêu Tôn (B5)', () => {
    const q1 = createInitialQuestState();
    const res1 = onEnemyDefeated(q1, true, 'Trúc Lâm Ma Tướng');
    expect(res1.updated).toBe(true);
    expect(res1.toast).toContain('Trúc Lâm Ma Tướng');
    expect(res1.toast).not.toContain('Huyết Sát Yêu Tôn');

    const q2 = createInitialQuestState();
    const res2 = onEnemyDefeated(q2, true);
    expect(res2.updated).toBe(true);
    expect(res2.toast).toContain('Huyết Sát Yêu Tôn');
  });

  it('derives hero roster counts accurately from HERO_CLASSES (B6)', () => {
    const heroDefs = Object.values(HERO_CLASSES);
    const femaleCount = heroDefs.filter((h) => h.gender === 'female').length;
    const maleCount = heroDefs.length - femaleCount;
    expect(heroDefs.length).toBe(53);
    expect(femaleCount).toBe(50);
    expect(maleCount).toBe(3);
  });
});
