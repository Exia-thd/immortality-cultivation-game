import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CharacterAnimator } from '../src/engine/animator';
import {
  extractMixamoRestPose,
  getZoneSceneryKeys,
  getZoneTerrainPbrKey,
  normalizeBoneName,
  retargetClipForModel,
} from '../src/engine/assetLoader';
import { computeOrbitCameraTransform, filterPointerDelta } from '../src/engine/cameraRig';
import {
  buildJaggedLightningPoints,
  createChainLightning,
  createSkyThunderStrike,
  createThunderDomain,
} from '../src/engine/thunderVfx';
import { createAnimatedLiquidMaterial } from '../src/engine/waterShader';
import {
  BIOMES,
  findNextMapByEnvironment,
  generateDungeonBlueprint,
  getMapScaling,
  LAYOUT_ARCHETYPES,
  MAX_MAP_ID,
} from '../src/core/dungeonGenerator';
import {
  generateOpenZoneBlueprint,
  getWalkableSurfaceHeight,
  getZoneBridges,
  getZoneFloatingIslands,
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
  switchHeroClass,
  tickBladeSpirit,
  useHealingPill,
} from '../src/core/combatMath';
import { isPointBlocked, raycastColliders2D, resolveCircleCollisions } from '../src/core/collision';
import {
  createInitialQuestState,
  getQuestObjective,
  onEnemyDefeated,
  onGateUnlocked,
  onKeyCollected,
  onTalkToElder,
} from '../src/core/questSystem';
import { deserializeSave, serializeSave } from '../src/core/saveSystem';
import { BoxCollider2D } from '../src/core/types';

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

  it('generates 6 massive 1,600m x 1,600m Genshin-scale Open Zones with ridged mountains, 5 waypoints, 4 walkable floating sky islands, and bidirectional portals', () => {
    expect(OPEN_WORLD_REGIONS.length).toBe(6);
    expect(OPEN_ZONE_HALF_SIZE).toBeGreaterThanOrEqual(800);

    const allEnemyKindsAcrossWorld = new Set<string>();
    let totalBosses = 0;

    for (const region of OPEN_WORLD_REGIONS) {
      const bp = generateOpenZoneBlueprint(region.id, 'tu_la');
      expect(bp.isOpenWorld).toBe(true);
      expect(bp.mapId).toBe(0);
      expect(bp.zoneId).toBe(region.id);
      expect(bp.portals.length).toBeGreaterThanOrEqual(2);
      expect(bp.waypoints.length).toBe(5);
      expect(bp.plateaus.length).toBe(4);
      expect(bp.floatingIslands.length).toBe(4);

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

      totalBosses += bp.enemySpawns.filter((e) => e.kind === 'boss').length;

      // Every Zone Portal must be bidirectional & have flat arrival terrain
      for (const p of bp.portals) {
        const destPortals = ZONE_PORTALS[p.toZone];
        expect(destPortals.some((rp) => rp.toZone === region.id)).toBe(true);
        const arrivalY = getZoneTerrainHeight(p.toZone, p.arrivalX, p.arrivalZ);
        expect(Number.isFinite(arrivalY)).toBe(true);
        expect(Math.hypot(p.arrivalX, p.arrivalZ)).toBeLessThan(OPEN_ZONE_PLAYABLE_RADIUS);
      }

      // Bridges remain dry above liquid level
      for (const br of getZoneBridges(region.id)) {
        expect(getZoneTerrainHeight(region.id, br.x, br.z)).toBeGreaterThan(WATER_LEVEL + 0.5);
      }

      // 10 Sealed camp chests + 4 Sky Island chests!
      expect(bp.campChests.length).toBe(10);
      expect(bp.chests.length).toBe(14);
      for (const cc of bp.campChests) {
        expect(cc.guardIds.length).toBeGreaterThanOrEqual(3);
        expect(bp.chests.some((c) => c.id === cc.chestId)).toBe(true);
      }
      for (const sp of bp.enemySpawns) {
        expect(Math.hypot(sp.x, sp.z)).toBeLessThan(OPEN_ZONE_PLAYABLE_RADIUS);
      }
    }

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
      expect(scenery).toContain('Mountain01');
      expect(scenery).toContain('OutterLamp');
    }
    expect(pbrUsed.size).toBeGreaterThanOrEqual(4);
    expect(getZoneSceneryKeys('sanctuary')).toContain('BellStructure');
    expect(getZoneSceneryKeys('sanctuary')).toContain('Dragon');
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
});
