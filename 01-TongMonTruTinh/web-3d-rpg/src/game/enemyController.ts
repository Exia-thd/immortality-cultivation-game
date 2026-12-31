import * as THREE from 'three';
import { disposeSkeletons } from '../engine/disposal';
import { raycastColliders2D, resolveCircleCollisions } from '../core/collision';
import { AttackSignalKind } from '../core/combatMath';
import { EnemySpawnBlueprint } from '../core/worldTypes';
import {
  BoxCollider2D,
  DifficultyId,
  ElementType,
  ELITE_AFFIXES,
  EliteAffix,
  EnemyArchetype,
  EnemyKind,
} from '../core/types';
import { ENEMY_ARCHETYPES } from '../data/enemies';
import { enemyStats, levelInBand, type LevelBand } from '../core/enemyScaling';
import {
  applyPostureDamage,
  createInitialPostureState,
  POSTURE_BROKEN_DAMAGE_MULT,
  PostureState,
  tickPostureState,
} from '../core/combatDepth';
import { createContactShadowMesh } from '../engine/stylizedShaders';
import { AssetLibrary } from '../engine/assetLoader';
import { CharacterModelKey } from '../data/assetManifest';
import { CharacterAnimator } from '../engine/animator';
import { VfxSystem } from '../engine/vfxSystem';
import { EnemySkills } from './enemySkills';

export type EnemyAiState = 'patrol' | 'chase' | 'windup' | 'skill_cast' | 'charging' | 'leaping' | 'stunned' | 'dead';

export interface EnemyEntity {
  id: string;
  /** Set on open-world enemies that go back to the pending list when the player leaves. */
  streamedFrom?: EnemySpawnBlueprint;
  blueprint: EnemySpawnBlueprint;
  level: number;
  zone: 'corridor' | 'hall' | 'boss';
  archetype: EnemyArchetype;
  displayName: string;
  eliteAffix?: EliteAffix;
  root: THREE.Object3D;
  animator: CharacterAnimator;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  attackCooldown: number;
  windupTime: number;
  xpReward: number;
  stoneReward: number;
  lifesteal: number;
  flankSign: number;
  state: EnemyAiState;
  attackTimer: number;
  windupTimer: number;
  windupSignal: AttackSignalKind;
  chargeSignal: AttackSignalKind;
  skillTimer: number;
  eliteSkillTimer: number;
  skillLockTimer: number;
  stunTimer: number;
  chargeDir: THREE.Vector3;
  chargeSpeed: number;
  chargeTimer: number;
  chargeHitPlayer: boolean;
  leapStart: THREE.Vector3;
  leapTarget: THREE.Vector3;
  leapElapsed: number;
  leapDuration: number;
  patrolAngle: number;
  bossSkillIndex: number;
  bossSpiralAngle: number;
  bossSummonedAdds: boolean;
  bossEnraged: boolean;
  hitFlashTimer: number;
  deadTimer: number;
  auraMesh?: THREE.Mesh;
  // Genshin Elemental Aura & Status Effects
  auraElement: ElementType | null;
  auraTimer: number;
  burningTimer: number;
  burningTickTimer: number;
  defShredTimer: number;
  // Phase 2: Sekiro / Wukong Posture (Hộ Thể) & Phase 3: Playable Độ Kiếp Tâm Ma flag
  posture: PostureState;
  isHeartDemon?: boolean;
  /** Someone of the other side of a feud; fought only while nobody minds the player. */
  rival?: EnemyEntity | null;
}

export interface EnemyUpdateCallbacks {
  onMeleeHitPlayer: (enemy: EnemyEntity, damage: number, signal: AttackSignalKind) => void;
  onSkillHitPlayer: (damage: number, element: ElementType, signal: AttackSignalKind, attacker?: EnemyEntity) => void;
  onAttackSignal?: (signal: AttackSignalKind) => void;
  onBossSummonMinions: (origin: THREE.Vector3) => void;
  onBossRoarToast: (text: string) => void;
  onSkillCallout: (pos: THREE.Vector3, text: string, colorCss: string) => void;
}

/** Placed for one quest step only: gone for good once beaten or left behind. */
const isPassing = (id: string): boolean => id.startsWith('wave:') || id.startsWith('nemesis:');

/** Metres from its camp at which a streamed enemy is taken out of the scene again. */
const RELEASE_RADIUS = 260;

export class EnemyManager {
  readonly enemies: EnemyEntity[] = [];
  readonly pendingSpawns: EnemySpawnBlueprint[] = [];
  groundHeightFn: (x: number, z: number) => number = () => 0;
  streamGeneration = 0;
  streamingModelChain: Promise<void> = Promise.resolve();
  readonly queuedModelKeys = new Set<CharacterModelKey>();
  readonly skills = new EnemySkills(this);
  /** Zone rule deciding whether a patrolling enemy notices the player; null = plain aggro radius. */
  detect: ((enemy: EnemyEntity, dist: number) => boolean) | null = null;
  /** While true, chasing enemies that are not right next to the player lose track of them. */
  playerHidden = false;
  playerLevel = 1;

  constructor(
    readonly scene: THREE.Scene,
    readonly assets: AssetLibrary,
    readonly vfx: VfxSystem
  ) {}

  setGroundHeightFn(fn: (x: number, z: number) => number): void {
    this.groundHeightFn = fn;
  }

  clear(): void {
    this.streamGeneration++;
    this.pendingSpawns.length = 0;
    this.queuedModelKeys.clear();
    for (const e of this.enemies) this.discard(e);
    this.enemies.length = 0;
  }

  spawnAll(spawns: readonly EnemySpawnBlueprint[]): void {
    this.clear();
    for (const sp of spawns) {
      this.spawnFromBlueprint(sp);
    }
  }

  /**
   * Progressive Open World Enemy Streaming ("Load Map Từ Từ"):
   * Stores all 40+ enemy camps as lightweight blueprints (0ms, 0 VRAM on map switch) and streams
   * nearby enemies lazily (1 enemy/frame, serialized model loads) as the player explores!
   */
  queueOpenWorldSpawns(spawns: readonly EnemySpawnBlueprint[]): void {
    this.clear();
    for (const sp of spawns) {
      if (!sp.held) this.pendingSpawns.push(sp);
    }
  }

  streamNearbySpawns(playerPos: THREE.Vector3, streamRadius = 120): void {
    if (this.pendingSpawns.length === 0) return;
    const radSq = streamRadius * streamRadius;

    // Pick closest pending enemy within streamRadius that has its model ready (spawn at most 1 per frame!)
    let readyIdx = -1;
    let readyDistSq = radSq;
    let neededKey: CharacterModelKey | null = null;
    let neededDistSq = radSq;

    for (let i = 0; i < this.pendingSpawns.length; i++) {
      const sp = this.pendingSpawns[i];
      const dx = sp.x - playerPos.x;
      const dz = sp.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > radSq) continue;

      const modelKey = sp.modelKeyOverride ?? ENEMY_ARCHETYPES[sp.kind].modelKey;
      if (this.assets.isCharacterLoaded(modelKey)) {
        if (dSq < readyDistSq) {
          readyDistSq = dSq;
          readyIdx = i;
        }
      } else if (!this.queuedModelKeys.has(modelKey) && dSq < neededDistSq) {
        neededDistSq = dSq;
        neededKey = modelKey;
      }
    }

    if (readyIdx >= 0) {
      const [sp] = this.pendingSpawns.splice(readyIdx, 1);
      const before = this.enemies.length;
      this.spawnFromBlueprint(sp);
      if (this.enemies.length > before) this.enemies[this.enemies.length - 1].streamedFrom = sp;
    }

    if (neededKey) {
      const keyToLoad = neededKey;
      const gen = this.streamGeneration;
      this.queuedModelKeys.add(keyToLoad);
      this.streamingModelChain = this.streamingModelChain
        .catch(() => {})
        .then(async () => {
          if (gen !== this.streamGeneration) return;
          await this.assets.ensureCharactersLoaded([keyToLoad]);
        });
    }
  }

  private strengthOf(sp: EnemySpawnBlueprint): Pick<EnemyEntity, 'level' | 'maxHp' | 'attack' | 'defense' | 'xpReward'> {
    const affix = sp.eliteAffix ? ELITE_AFFIXES[sp.eliteAffix] : undefined;
    const level = levelInBand(sp.band, this.playerLevel);
    const s = enemyStats(ENEMY_ARCHETYPES[sp.kind], level);
    return {
      level,
      maxHp: Math.round(s.hp * sp.hpScale * (affix?.hpMult ?? 1)),
      attack: Math.round(s.attack * sp.atkScale * (affix?.atkMult ?? 1)),
      defense: Math.round(s.defense),
      xpReward: Math.round(s.xp * (sp.xpScale ?? 1) * (affix ? 1.45 : 1)),
    };
  }

  /** Foes still untouched grow along with the player; a fight already begun stays as it is. */
  setPlayerLevel(level: number): void {
    if (level === this.playerLevel) return;
    this.playerLevel = level;
    for (const e of this.enemies) {
      if (e.isHeartDemon || (e.state !== 'dead' && e.hp < e.maxHp)) continue;
      const alive = e.state !== 'dead';
      Object.assign(e, this.strengthOf(e.blueprint));
      if (alive) e.hp = e.maxHp;
    }
  }

  spawnFromBlueprint(sp: EnemySpawnBlueprint): EnemyEntity {
    const archetype = ENEMY_ARCHETYPES[sp.kind];
    const affixCfg = sp.eliteAffix ? ELITE_AFFIXES[sp.eliteAffix] : undefined;
    const height = archetype.targetHeight * (affixCfg ? 1.1 : 1.0) * (sp.bulk ?? 1);
    const modelKey = sp.modelKeyOverride ?? archetype.modelKey;
    const cloned = this.assets.cloneCharacter(modelKey, height);
    const spawnY = this.groundHeightFn(sp.x, sp.z);
    cloned.root.position.set(sp.x, spawnY, sp.z);
    this.scene.add(cloned.root);

    // Grounded realistic Contact Shadow decal under every enemy (replaces flat neon rings!)
    const shadowRadius = archetype.isBoss ? 1.65 : archetype.isMiniBoss ? 1.25 : 0.88;
    const auraMesh = createContactShadowMesh(shadowRadius, archetype.isBoss ? 0.68 : 0.56);
    cloned.root.add(auraMesh);

    const strength = this.strengthOf(sp);
    const moveSpeed = archetype.moveSpeed * sp.speedScale * (affixCfg?.speedMult ?? 1);
    const attackCooldown = Math.max(0.55, archetype.attackCooldown * sp.cooldownScale);
    const windupTime = Math.max(0.24, archetype.windupTime * Math.max(0.7, sp.cooldownScale));
    const displayName = sp.customName
      ? sp.customName
      : affixCfg
        ? `[${affixCfg.label}] ${archetype.name}`
        : archetype.name;

    const entity: EnemyEntity = {
      id: sp.id,
      zone: sp.zone,
      archetype,
      displayName,
      eliteAffix: sp.eliteAffix,
      root: cloned.root,
      animator: new CharacterAnimator(cloned.model, cloned.animations),
      position: new THREE.Vector3(sp.x, spawnY, sp.z),
      homePos: new THREE.Vector3(sp.x, spawnY, sp.z),
      yaw: 0,
      blueprint: sp,
      hp: strength.maxHp,
      ...strength,
      moveSpeed,
      attackCooldown,
      windupTime,
      stoneReward: Math.round(archetype.stoneReward * sp.rewardScale * (affixCfg ? 1.5 : 1)),
      lifesteal: affixCfg?.lifesteal ?? 0,
      flankSign: Math.random() > 0.5 ? 1 : -1,
      state: 'patrol',
      attackTimer: 0.4 + Math.random() * 0.5,
      windupTimer: 0,
      windupSignal: 'blue',
      chargeSignal: 'red',
      skillTimer: 2.2 + Math.random() * 2.4,
      eliteSkillTimer: 4.0 + Math.random() * 2.5,
      skillLockTimer: 0,
      stunTimer: 0,
      chargeDir: new THREE.Vector3(0, 0, 1),
      chargeSpeed: 12,
      chargeTimer: 0,
      chargeHitPlayer: false,
      leapStart: new THREE.Vector3(),
      leapTarget: new THREE.Vector3(),
      leapElapsed: 0,
      leapDuration: 1.0,
      patrolAngle: Math.random() * Math.PI * 2,
      bossSkillIndex: 0,
      bossSpiralAngle: 0,
      bossSummonedAdds: false,
      bossEnraged: false,
      hitFlashTimer: 0,
      deadTimer: 0,
      auraMesh,
      auraElement: null,
      auraTimer: 0,
      burningTimer: 0,
      burningTickTimer: 0,
      defShredTimer: 0,
      posture: createInitialPostureState(archetype, Boolean(affixCfg)),
    };

    this.enemies.push(entity);
    return entity;
  }

  spawnQuickSummon(
    id: string,
    kind: EnemyKind,
    x: number,
    z: number,
    hpScale: number,
    atkScale: number,
    band: LevelBand = [1, 99]
  ): EnemyEntity {
    return this.spawnFromBlueprint({
      id,
      kind,
      zone: 'boss',
      x,
      z,
      band,
      hpScale: hpScale * 0.72,
      atkScale: atkScale * 0.85,
      speedScale: 1.12,
      cooldownScale: 0.9,
      rewardScale: 0.6,
      xpScale: 0.5,
    });
  }

  /** Spawns a playable Độ Kiếp Tâm Ma (Heart Demon mirror clone of the player's own hero!) */
  spawnHeartDemon(
    x: number,
    z: number,
    playerModelKey: CharacterModelKey,
    playerMaxHp: number,
    playerAttack: number,
    playerDefense: number,
    targetRealmName: string
  ): EnemyEntity {
    const entity = this.spawnFromBlueprint({
      id: `heart-demon-${Date.now()}`,
      kind: 'ninja',
      zone: 'boss',
      x,
      z,
      band: [this.playerLevel, this.playerLevel],
      hpScale: 1,
      atkScale: 1,
      speedScale: 1.15,
      cooldownScale: 0.85,
      rewardScale: 1.8,
      modelKeyOverride: playerModelKey as unknown as EnemySpawnBlueprint['modelKeyOverride'],
      customName: `⚡ Tâm Ma · Kiếp ${targetRealmName}`,
      eliteAffix: 'toc_hanh',
    });
    entity.isHeartDemon = true;
    entity.posture = createInitialPostureState(entity.archetype, true);
    entity.posture.maxPosture = 420;
    // The mirror is measured against this very hero, not an average one.
    entity.maxHp = entity.hp = Math.round(playerAttack * 45);
    entity.attack = Math.round(playerMaxHp * 0.11 + playerDefense * 0.55);
    entity.state = 'chase';
    this.vfx.spawnShockwave(entity.position, 4.8, 0xa855f7, 0.7);
    return entity;
  }

  /** Applies Posture (Hộ Thể) damage; triggers 4s stagger + Execution prompt ([E] Trảm Sát) on break! */
  applyPostureHit(enemy: EnemyEntity, postureDamage: number): { justBroken: boolean } {
    if (enemy.state === 'dead') return { justBroken: false };
    const { justBroken } = applyPostureDamage(enemy.posture, postureDamage);
    if (justBroken) {
      enemy.state = 'stunned';
      enemy.stunTimer = Math.max(enemy.stunTimer, enemy.posture.brokenTimer);
      enemy.windupTimer = 0;
      enemy.chargeTimer = 0;
      enemy.animator.playOnce('hit', 0.45, 0.8);
      this.vfx.spawnShockwave(enemy.position, enemy.archetype.isBoss ? 5.0 : 3.2, 0xfbbf24, 0.65);
    }
    return { justBroken };
  }

  /** Finds nearest Posture-broken enemy ready for [E] Trảm Sát (Execution Finisher). */
  getExecutableEnemy(playerPos: THREE.Vector3, maxDist = 5.4): EnemyEntity | undefined {
    let best: EnemyEntity | undefined;
    let bestDist = maxDist;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.posture.brokenTimer <= 0) continue;
      const d = Math.hypot(e.position.x - playerPos.x, e.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  /** Finds nearest enemy currently winding up or charging (triggers Defensive Parry Assist on party swap!). */
  getAttackingEnemyNear(playerPos: THREE.Vector3, maxDist = 6.8): EnemyEntity | undefined {
    let best: EnemyEntity | undefined;
    let bestDist = maxDist;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const attacking = e.state === 'windup' || e.state === 'charging' || e.state === 'skill_cast';
      if (!attacking) continue;
      const d = Math.hypot(e.position.x - playerPos.x, e.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  getBoss(): EnemyEntity | undefined {
    return this.enemies.find((e) => e.archetype.isBoss);
  }

  /** Finds the nearest living World Boss within range (for Open World multi-boss HUD bar!) */
  getNearestActiveBoss(playerPos: THREE.Vector3, maxDist = 28): EnemyEntity | undefined {
    let best: EnemyEntity | undefined;
    let bestDist = maxDist;
    for (const e of this.enemies) {
      if (!e.archetype.isBoss || e.state === 'dead') continue;
      const d = Math.hypot(e.position.x - playerPos.x, e.position.z - playerPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    knockbackDir?: THREE.Vector3
  ): { killed: boolean } {
    if (enemy.state === 'dead') return { killed: false };
    const finalAmt =
      enemy.posture.brokenTimer > 0 ? Math.round(amount * POSTURE_BROKEN_DAMAGE_MULT) : amount;
    enemy.hp = Math.max(0, enemy.hp - finalAmt);
    enemy.hitFlashTimer = 0.16;

    const superArmor =
      enemy.archetype.isBoss ||
      enemy.archetype.isMiniBoss ||
      enemy.eliteAffix === 'thiet_giap' ||
      enemy.state === 'charging' ||
      enemy.state === 'leaping';

    if (knockbackDir && !superArmor) {
      enemy.position.addScaledVector(knockbackDir, 0.48);
    }

    if (enemy.hp <= 0) {
      enemy.state = 'dead';
      enemy.auraElement = null;
      enemy.auraTimer = 0;
      enemy.burningTimer = 0;
      enemy.defShredTimer = 0;
      enemy.root.visible = true;
      enemy.position.y = this.groundHeightFn(enemy.position.x, enemy.position.z);
      enemy.root.position.y = enemy.position.y;
      enemy.animator.playDeath();
      this.vfx.spawnBurst(
        enemy.position.clone().add(new THREE.Vector3(0, 1.1, 0)),
        0xf43f5e,
        enemy.archetype.isBoss ? 32 : enemy.archetype.isMiniBoss ? 22 : 12
      );
      return { killed: true };
    }

    if (enemy.state === 'patrol') {
      enemy.state = 'chase';
    }
    if (!superArmor && enemy.state !== 'skill_cast' && Math.random() < 0.42) {
      enemy.animator.playOnce('hit', 0.22, 1.5);
    }
    return { killed: false };
  }

  private releaseTimer = 0;

  /** Camps left far behind go back to being blueprints; a fallen one first waits out its respawn time. */
  private releaseDistant(dt: number, playerPos: THREE.Vector3): void {
    this.releaseTimer -= dt;
    if (this.releaseTimer > 0) return;
    this.releaseTimer = 0.25;
    const i = this.enemies.findIndex(
      (e) =>
        e.streamedFrom !== undefined &&
        (isPassing(e.id) && e.state === 'dead'
          ? e.deadTimer > 4
          : (e.state !== 'dead' || e.deadTimer > 45) && Math.hypot(e.homePos.x - playerPos.x, e.homePos.z - playerPos.z) > RELEASE_RADIUS)
    );
    if (i < 0) return;
    const [enemy] = this.enemies.splice(i, 1);
    this.discard(enemy);
    // An ambush is laid again by its camp, not by walking up to it.
    if (!isPassing(enemy.id) && !enemy.streamedFrom!.held) this.pendingSpawns.push(enemy.streamedFrom!);
  }

  private discard(e: EnemyEntity): void {
    this.scene.remove(e.root);
    disposeSkeletons(e.root);
    if (e.auraMesh) {
      e.auraMesh.geometry.dispose();
      (e.auraMesh.material as THREE.Material).dispose();
    }
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerAlive: boolean,
    colliders: readonly BoxCollider2D[],
    bossBounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    bossGateLocked: boolean,
    difficulty: DifficultyId,
    callbacks: EnemyUpdateCallbacks,
    isOpenWorld = false
  ): void {
    if (isOpenWorld) {
      if (this.pendingSpawns.length > 0) this.streamNearbySpawns(playerPos, 120);
      this.releaseDistant(dt, playerPos);
    }

    const playerInBossRoom =
      isOpenWorld ||
      (!bossGateLocked &&
        playerPos.x >= bossBounds.minX &&
        playerPos.x <= bossBounds.maxX &&
        playerPos.z >= bossBounds.minZ &&
        playerPos.z <= bossBounds.maxZ);

    for (const enemy of this.enemies) {
      const horizDistSq =
        (playerPos.x - enemy.position.x) ** 2 + (playerPos.z - enemy.position.z) ** 2;

      if (enemy.state === 'dead') {
        enemy.deadTimer += dt;
        if (enemy.deadTimer > 3.5) {
          enemy.root.visible = false;
        }
        if (isPassing(enemy.id)) continue;
        // In Open World, World Bosses & wilderness camps respawn cleanly after 45s (never respawn Tribulation Heart Demons!)
        if (isOpenWorld && !enemy.isHeartDemon && enemy.deadTimer > 45 && horizDistSq > 26 * 26) {
          enemy.hp = enemy.maxHp;
          enemy.posture.posture = 0;
          enemy.posture.brokenTimer = 0;
          enemy.state = 'patrol';
          enemy.deadTimer = 0;
          enemy.auraElement = null;
          enemy.auraTimer = 0;
          enemy.burningTimer = 0;
          enemy.defShredTimer = 0;
          enemy.bossSummonedAdds = false;
          enemy.bossEnraged = false;
          enemy.position.copy(enemy.homePos);
          enemy.position.y = this.groundHeightFn(enemy.position.x, enemy.position.z);
          enemy.root.position.copy(enemy.position);
          enemy.root.visible = true;
          enemy.animator.revive();
        }
        continue;
      }

      // Open-World Distance Culling: hide & sleep distant camps so 35+ SkinnedMeshes don't burn GPU/shadow pass from 200m away!
      if (isOpenWorld && horizDistSq > 72 * 72) {
        if (enemy.root.visible) enemy.root.visible = false;
        if (enemy.state !== 'patrol') enemy.state = 'patrol';
        continue;
      }
      if (!enemy.root.visible) enemy.root.visible = true;
      if (isOpenWorld && horizDistSq > 54 * 54) {
        if (enemy.state !== 'patrol') enemy.state = 'patrol';
        continue;
      }

      tickPostureState(enemy.posture, dt);

      enemy.animator.update(dt);

      if (enemy.auraMesh) {
        enemy.auraMesh.rotation.z += dt * (enemy.archetype.isBoss ? 1.6 : 1.15);
      }
      if (enemy.hitFlashTimer > 0) enemy.hitFlashTimer -= dt;

      if (enemy.attackTimer > 0) enemy.attackTimer -= dt;
      if (enemy.skillTimer > 0) enemy.skillTimer -= dt;
      if (enemy.eliteSkillTimer > 0) enemy.eliteSkillTimer -= dt;

      const toPlayer = new THREE.Vector3().subVectors(playerPos, enemy.position);
      toPlayer.y = 0;
      const dist = toPlayer.length();

      // In Open World, World Bosses tether to their home arena (aggro 22m, leash 34m) instead of chasing across the continent!
      const homeDist = Math.hypot(enemy.position.x - enemy.homePos.x, enemy.position.z - enemy.homePos.z);
      const outOfLeash = isOpenWorld && homeDist > (enemy.archetype.isBoss ? 34 : 26);

      const bossLockedOut = Boolean(enemy.archetype.isBoss && !playerInBossRoom);
      if (!playerAlive || bossLockedOut || outOfLeash) {
        if (enemy.state !== 'patrol') {
          enemy.state = 'patrol';
          enemy.position.y = this.groundHeightFn(enemy.position.x, enemy.position.z);
          enemy.root.visible = true;
          if (outOfLeash && enemy.archetype.isBoss) {
            enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.round(enemy.maxHp * 0.25));
          }
        }
      }

      // 1. STUNNED STATE (e.g., Warrior / Mini-Boss crashed into a pillar or wall!)
      if (enemy.state === 'stunned') {
        enemy.stunTimer -= dt;
        enemy.animator.updateLocomotion(0);
        if (enemy.stunTimer <= 0) {
          enemy.state = 'chase';
        }
        this.finalizeEnemyTransform(enemy, colliders);
        continue;
      }

      // 2. SKILL CAST LOCK STATE (waiting while telegraph charges)
      if (enemy.state === 'skill_cast') {
        enemy.skillLockTimer -= dt;
        enemy.animator.updateLocomotion(0);
        if (enemy.skillLockTimer <= 0) {
          enemy.root.visible = true;
          enemy.state = 'chase';
        }
        this.finalizeEnemyTransform(enemy, colliders);
        continue;
      }

      // 3. CHARGING STATE (Skeleton Lunge / Warrior Juggernaut Charge / Mini-Boss Charge)
      if (enemy.state === 'charging') {
        enemy.chargeTimer -= dt;
        const step = enemy.chargeSpeed * dt;
        const nextX = enemy.position.x + enemy.chargeDir.x * step;
        const nextZ = enemy.position.z + enemy.chargeDir.z * step;
        const hitWall = raycastColliders2D(
          enemy.position.x,
          enemy.position.z,
          nextX,
          nextZ,
          colliders,
          0.55,
          enemy.position.y + 0.9
        );

        if (hitWall) {
          // Crashed into a wall/pillar -> Stunned for 1.35s! Rewards clever positioning!
          enemy.position.x = hitWall.x - enemy.chargeDir.x * 0.45;
          enemy.position.z = hitWall.z - enemy.chargeDir.z * 0.45;
          this.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfbbf24, 14);
          this.vfx.spawnShockwave(enemy.position, 2.5, 0xfbbf24, 0.4);
          if (enemy.archetype.kind === 'warrior' || enemy.archetype.isMiniBoss) {
            enemy.state = 'stunned';
            enemy.stunTimer = 1.35;
            enemy.animator.playOnce('hit', 0.45, 1.0);
            callbacks.onSkillCallout(enemy.position, '💫 ĐỤNG TƯỜNG · CHOÁNG!', '#fbbf24');
          } else {
            enemy.state = 'chase';
          }
        } else {
          enemy.position.x = nextX;
          enemy.position.z = nextZ;
          enemy.animator.updateLocomotion(1.0);
          if (!enemy.chargeHitPlayer && dist <= (enemy.archetype.isMiniBoss ? 2.1 : 1.65)) {
            enemy.chargeHitPlayer = true;
            callbacks.onSkillHitPlayer(Math.round(enemy.attack * 1.4), enemy.archetype.element, enemy.chargeSignal, enemy);
            this.vfx.spawnBurst(playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)), enemy.chargeSignal === 'blue' ? 0x38bdf8 : 0xf97316, 10);
          }
          if (enemy.chargeTimer <= 0) {
            enemy.state = 'chase';
          }
        }
        this.finalizeEnemyTransform(enemy, colliders);
        continue;
      }

      // 4. LEAPING STATE (Boss Thiên Ma Giáng Thế & Mutant Cuồng Nộ Nhảy Giậm!)
      if (enemy.state === 'leaping') {
        enemy.leapElapsed += dt;
        const t = Math.min(1, enemy.leapElapsed / Math.max(0.1, enemy.leapDuration));
        enemy.position.x = THREE.MathUtils.lerp(enemy.leapStart.x, enemy.leapTarget.x, t);
        enemy.position.z = THREE.MathUtils.lerp(enemy.leapStart.z, enemy.leapTarget.z, t);
        const groundY = this.groundHeightFn(enemy.position.x, enemy.position.z);
        const maxJumpH = enemy.archetype.isBoss ? 5.2 : 3.6;
        enemy.position.y = groundY + Math.sin(t * Math.PI) * maxJumpH;

        if (t >= 1) {
          enemy.position.y = groundY;
          enemy.state = 'chase';
          enemy.animator.playOnce('attack3', 0.45, 1.3);
          const impactRad = enemy.archetype.isBoss ? 5.2 : 3.7;
          this.vfx.spawnShockwave(enemy.position, impactRad, 0xf43f5e, 0.55);
          if (enemy.archetype.isBoss) {
            this.vfx.spawnShockwave(enemy.position, 8.2, 0xf97316, 0.78);
          }
          this.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xf43f5e, enemy.archetype.isBoss ? 24 : 14);
          const impactDist = Math.hypot(playerPos.x - enemy.position.x, playerPos.z - enemy.position.z);
          if (impactDist <= impactRad) {
            callbacks.onSkillHitPlayer(
              Math.round(enemy.attack * (enemy.archetype.isBoss ? 1.85 : 1.5)),
              enemy.archetype.element,
              'red',
              enemy
            );
          }
        }
        enemy.root.position.copy(enemy.position);
        enemy.root.rotation.y = enemy.yaw;
        continue;
      }

      // 5. PATROL STATE
      if (enemy.state === 'patrol') {
        const noticed = this.detect && !enemy.archetype.isBoss ? this.detect(enemy, dist) : dist <= enemy.archetype.aggroRange;
        if (playerAlive && !bossLockedOut && noticed) {
          enemy.state = 'chase';
          if (enemy.archetype.isBoss) {
            callbacks.onBossRoarToast(`${enemy.displayName.toUpperCase()} THỨC TỈNH! Né vòng đỏ, quạt đỏ & Thiên Ma Giáng Thế bằng [Space]!`);
          } else if (enemy.archetype.isMiniBoss) {
            callbacks.onBossRoarToast(`⚔️ TIỂU BOSS ${enemy.displayName.toUpperCase()} XUẤT TRẬN!`);
          }
        } else if (enemy.rival && enemy.rival.state === 'patrol') {
          this.brawl(enemy, enemy.rival, dt);
        } else {
          const round = enemy.blueprint.patrolRadius ?? 1.9;
          enemy.patrolAngle += (dt * 0.65 * 1.9) / round;
          const targetX = enemy.homePos.x + Math.cos(enemy.patrolAngle) * round;
          const targetZ = enemy.homePos.z + Math.sin(enemy.patrolAngle) * round;
          const dx = targetX - enemy.position.x;
          const dz = targetZ - enemy.position.z;
          const stepDist = Math.hypot(dx, dz);
          if (stepDist > 0.2) {
            const speed = enemy.moveSpeed * 0.36;
            enemy.position.x += (dx / stepDist) * speed * dt;
            enemy.position.z += (dz / stepDist) * speed * dt;
            enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), dt * 8);
            enemy.animator.updateLocomotion(0.35);
          } else {
            enemy.animator.updateLocomotion(0);
          }
        }
      } else if (enemy.state === 'chase') {
        const lostTrack = dist > enemy.archetype.aggroRange * 1.8 || (this.playerHidden && dist > 3);
        if (lostTrack && !enemy.archetype.isBoss) {
          enemy.state = 'patrol';
        } else {
          const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
          enemy.yaw = lerpAngle(enemy.yaw, targetYaw, dt * 11);

          // Try Archetype / Boss / Mini-Boss Signature Skills first!
          if (enemy.skillTimer <= 0 && dist <= enemy.archetype.aggroRange * 1.15) {
            const used = this.skills.tryTriggerArchetypeSkill(enemy, playerPos, dist, difficulty, callbacks);
            if (used) {
              this.finalizeEnemyTransform(enemy, colliders);
              continue;
            }
          }

          // Try Elite Affix Active Skills!
          if (enemy.eliteAffix && enemy.eliteSkillTimer <= 0 && dist <= 9.5) {
            this.skills.triggerEliteSkill(enemy, playerPos, difficulty, callbacks);
          }

          // Standard Attack Windup (🔵 Blue = Parryable [F] · 🔴 Red = Heavy Unblockable -> Dodge [Shift]!)
          if (dist <= enemy.archetype.attackRange && enemy.attackTimer <= 0) {
            const redChance = enemy.archetype.isBoss
              ? 0.34
              : enemy.archetype.isMiniBoss
                ? 0.3
                : enemy.eliteAffix || enemy.archetype.kind === 'warrior' || enemy.archetype.kind === 'mutant'
                  ? 0.22
                  : 0.1;
            const signal: AttackSignalKind = !enemy.archetype.isRanged && Math.random() < redChance ? 'red' : 'blue';
            enemy.windupSignal = signal;
            enemy.state = 'windup';
            enemy.windupTimer = signal === 'red' ? Math.max(0.62, enemy.windupTime * 1.32) : Math.max(0.42, enemy.windupTime);
            enemy.animator.playOnce(
              enemy.archetype.isRanged ? 'cast' : signal === 'red' ? 'attack3' : 'attack1',
              enemy.windupTimer + 0.25,
              signal === 'red' ? 1.05 : 1.3
            );
            if (!enemy.archetype.isRanged) {
              this.vfx.spawnAttackSignalFlash(enemy.position, signal, enemy.windupTimer);
              this.vfx.spawnShockwave(
                enemy.position,
                enemy.archetype.attackRange * (signal === 'red' ? 0.96 : 0.82),
                signal === 'red' ? 0xef4444 : 0x38bdf8,
                enemy.windupTimer
              );
              callbacks.onAttackSignal?.(signal);
              if (signal === 'red') {
                callbacks.onSkillCallout(enemy.position, '🔴 ĐÒN ĐỎ · NÉ! [SHIFT]', '#f87171');
              }
            } else {
              this.vfx.spawnAttackSignalFlash(enemy.position, 'blue', 0.35);
            }
          } else if (dist > enemy.archetype.attackRange * 0.82) {
            const dir = toPlayer.clone().normalize();
            if (!enemy.archetype.isBoss && dist > 3.2 && dist < 8.5) {
              const perpX = -dir.z * 0.28 * enemy.flankSign;
              const perpZ = dir.x * 0.28 * enemy.flankSign;
              dir.x += perpX;
              dir.z += perpZ;
              dir.normalize();
            }
            enemy.position.addScaledVector(dir, enemy.moveSpeed * dt);
            enemy.animator.updateLocomotion(1.0);
          } else {
            enemy.animator.updateLocomotion(0);
          }
        }
      } else if (enemy.state === 'windup') {
        enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(toPlayer.x, toPlayer.z), dt * 10);
        enemy.windupTimer -= dt;
        if (enemy.windupTimer <= 0) {
          if (enemy.archetype.isRanged) {
            const dir = toPlayer.lengthSq() > 0.01 ? toPlayer.clone().normalize() : new THREE.Vector3(0, 0, 1);
            const burst = enemy.archetype.isBoss && difficulty === 'dia_nguc' ? [-0.22, 0, 0.22] : [0];
            for (const spread of burst) {
              const a = Math.atan2(dir.x, dir.z) + spread;
              this.vfx.spawnProjectile({
                origin: enemy.position.clone().add(new THREE.Vector3(0, enemy.archetype.isBoss ? 2.0 : 1.35, 0)),
                direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
                speed: enemy.archetype.isBoss ? 13.5 : 11.0,
                damage: enemy.attack,
                element: enemy.archetype.element,
                radius: enemy.archetype.isBoss ? 0.42 : 0.29,
              });
            }
          } else if (dist <= enemy.archetype.attackRange + 0.95) {
            const hitDmg = enemy.windupSignal === 'red' ? Math.round(enemy.attack * 1.38) : enemy.attack;
            callbacks.onMeleeHitPlayer(enemy, hitDmg, enemy.windupSignal);
            if (enemy.lifesteal > 0) {
              enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.round(hitDmg * enemy.lifesteal));
            }
          }
          enemy.attackTimer = enemy.attackCooldown;
          enemy.state = 'chase';
        }
      }

      this.finalizeEnemyTransform(enemy, colliders);
    }
  }

  /** Demons at each other's throats. They wear each other down, but the kill is left to the player. */
  private brawl(enemy: EnemyEntity, rival: EnemyEntity, dt: number): void {
    const dx = rival.position.x - enemy.position.x;
    const dz = rival.position.z - enemy.position.z;
    const d = Math.hypot(dx, dz) || 1;
    enemy.yaw = lerpAngle(enemy.yaw, Math.atan2(dx, dz), dt * 9);
    if (d > 2) {
      const step = enemy.moveSpeed * 0.6 * dt;
      enemy.position.x += (dx / d) * step;
      enemy.position.z += (dz / d) * step;
      enemy.animator.updateLocomotion(0.7);
      return;
    }
    enemy.animator.updateLocomotion(0);
    if (enemy.attackTimer > 0) return;
    enemy.attackTimer = 1.1 + Math.random() * 0.9;
    enemy.animator.playOnce('attack1', 0.5, 1.1);
    this.vfx.spawnBurst(rival.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xf97316, 5);
    rival.hp = Math.max(Math.round(rival.maxHp * 0.45), rival.hp - Math.round(rival.maxHp * 0.05));
  }

  finalizeEnemyTransform(enemy: EnemyEntity, colliders: readonly BoxCollider2D[]): void {
    const colliderRadius = enemy.archetype.isBoss ? 1.05 : enemy.archetype.isMiniBoss ? 0.85 : 0.62;
    const resolved = resolveCircleCollisions(enemy.position.x, enemy.position.z, colliderRadius, colliders, enemy.position.y);
    enemy.position.x = resolved.x;
    enemy.position.z = resolved.z;
    enemy.position.y = this.groundHeightFn(resolved.x, resolved.z);
    enemy.root.position.copy(enemy.position);
    enemy.root.rotation.y = enemy.yaw;
  }
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, t);
}
