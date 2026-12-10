import * as THREE from 'three';
import { raycastColliders2D, resolveCircleCollisions } from '../core/collision';
import { AttackSignalKind } from '../core/combatMath';
import { EnemySpawnBlueprint } from '../core/dungeonGenerator';
import {
  BoxCollider2D,
  DifficultyId,
  ELITE_AFFIXES,
  EliteAffix,
  ElementType,
  ENEMY_ARCHETYPES,
  EnemyArchetype,
  EnemyKind,
} from '../core/types';
import {
  applyPostureDamage,
  createInitialPostureState,
  POSTURE_BROKEN_DAMAGE_MULT,
  PostureState,
  tickPostureState,
} from '../core/combatDepth';
import { createContactShadowMesh } from '../engine/stylizedShaders';
import { AssetLibrary, CharacterModelKey } from '../engine/assetLoader';
import { CharacterAnimator } from '../engine/animator';
import { VfxSystem } from '../engine/vfxSystem';

export type EnemyAiState = 'patrol' | 'chase' | 'windup' | 'skill_cast' | 'charging' | 'leaping' | 'stunned' | 'dead';

export interface EnemyEntity {
  id: string;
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
}

export interface EnemyUpdateCallbacks {
  onMeleeHitPlayer: (enemy: EnemyEntity, damage: number, signal: AttackSignalKind) => void;
  onSkillHitPlayer: (damage: number, element: ElementType, signal: AttackSignalKind, attacker?: EnemyEntity) => void;
  onAttackSignal?: (signal: AttackSignalKind) => void;
  onBossSummonMinions: (origin: THREE.Vector3) => void;
  onBossRoarToast: (text: string) => void;
  onSkillCallout: (pos: THREE.Vector3, text: string, colorCss: string) => void;
}

export class EnemyManager {
  readonly enemies: EnemyEntity[] = [];
  readonly pendingSpawns: EnemySpawnBlueprint[] = [];
  private groundHeightFn: (x: number, z: number) => number = () => 0;
  private streamGeneration = 0;
  private streamingModelChain: Promise<void> = Promise.resolve();
  private readonly queuedModelKeys = new Set<CharacterModelKey>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly assets: AssetLibrary,
    private readonly vfx: VfxSystem
  ) {}

  setGroundHeightFn(fn: (x: number, z: number) => number): void {
    this.groundHeightFn = fn;
  }

  clear(): void {
    this.streamGeneration++;
    this.pendingSpawns.length = 0;
    this.queuedModelKeys.clear();
    for (const e of this.enemies) {
      this.scene.remove(e.root);
      if (e.auraMesh) {
        e.auraMesh.geometry.dispose();
        (e.auraMesh.material as THREE.Material).dispose();
      }
    }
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
      this.pendingSpawns.push(sp);
    }
  }

  private streamNearbySpawns(playerPos: THREE.Vector3, streamRadius = 120): void {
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
      this.spawnFromBlueprint(sp);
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

  spawnFromBlueprint(sp: EnemySpawnBlueprint): EnemyEntity {
    const archetype = ENEMY_ARCHETYPES[sp.kind];
    const affixCfg = sp.eliteAffix ? ELITE_AFFIXES[sp.eliteAffix] : undefined;
    const height = archetype.targetHeight * (affixCfg ? 1.1 : 1.0);
    const modelKey = sp.modelKeyOverride ?? archetype.modelKey;
    const cloned = this.assets.cloneCharacter(modelKey, height);
    const spawnY = this.groundHeightFn(sp.x, sp.z);
    cloned.root.position.set(sp.x, spawnY, sp.z);
    this.scene.add(cloned.root);

    // Grounded realistic Contact Shadow decal under every enemy (replaces flat neon rings!)
    const shadowRadius = archetype.isBoss ? 1.65 : archetype.isMiniBoss ? 1.25 : 0.88;
    const auraMesh = createContactShadowMesh(shadowRadius, archetype.isBoss ? 0.68 : 0.56);
    cloned.root.add(auraMesh);

    const maxHp = Math.round(archetype.maxHp * sp.hpScale * (affixCfg?.hpMult ?? 1));
    const attack = Math.round(archetype.attack * sp.atkScale * (affixCfg?.atkMult ?? 1));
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
      hp: maxHp,
      maxHp,
      attack,
      defense: Math.round(archetype.defense * (1 + (sp.hpScale - 1) * 0.25)),
      moveSpeed,
      attackCooldown,
      windupTime,
      xpReward: Math.round(archetype.xpReward * sp.rewardScale * (affixCfg ? 1.45 : 1)),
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
    atkScale: number
  ): EnemyEntity {
    return this.spawnFromBlueprint({
      id,
      kind,
      zone: 'boss',
      x,
      z,
      hpScale: hpScale * 0.72,
      atkScale: atkScale * 0.85,
      speedScale: 1.12,
      cooldownScale: 0.9,
      rewardScale: 0.6,
    });
  }

  /** Spawns a playable Độ Kiếp Tâm Ma (Heart Demon mirror clone of the player's own hero!) */
  spawnHeartDemon(
    x: number,
    z: number,
    playerModelKey: CharacterModelKey,
    playerMaxHp: number,
    playerAttack: number,
    targetRealmName: string
  ): EnemyEntity {
    const entity = this.spawnFromBlueprint({
      id: `heart-demon-${Date.now()}`,
      kind: 'ninja',
      zone: 'boss',
      x,
      z,
      hpScale: Math.max(1.4, (playerMaxHp * 4.2) / ENEMY_ARCHETYPES.ninja.maxHp),
      atkScale: Math.max(1.0, (playerAttack * 0.72) / ENEMY_ARCHETYPES.ninja.attack),
      speedScale: 1.15,
      cooldownScale: 0.85,
      rewardScale: 1.8,
      modelKeyOverride: playerModelKey as unknown as EnemySpawnBlueprint['modelKeyOverride'],
      customName: `⚡ Tâm Ma · Kiếp ${targetRealmName}`,
      eliteAffix: 'toc_hanh',
    });
    entity.isHeartDemon = true;
    entity.posture = createInitialPostureState(entity.archetype, true);
    entity.posture.maxPosture = 90;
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
    if (isOpenWorld && this.pendingSpawns.length > 0) {
      this.streamNearbySpawns(playerPos, 120);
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
        if (playerAlive && !bossLockedOut && dist <= enemy.archetype.aggroRange) {
          enemy.state = 'chase';
          if (enemy.archetype.isBoss) {
            callbacks.onBossRoarToast(`${enemy.displayName.toUpperCase()} THỨC TỈNH! Né vòng đỏ, quạt đỏ & Thiên Ma Giáng Thế bằng [Space]!`);
          } else if (enemy.archetype.isMiniBoss) {
            callbacks.onBossRoarToast(`⚔️ TIỂU BOSS ${enemy.displayName.toUpperCase()} XUẤT TRẬN!`);
          }
        } else {
          enemy.patrolAngle += dt * 0.65;
          const targetX = enemy.homePos.x + Math.cos(enemy.patrolAngle) * 1.9;
          const targetZ = enemy.homePos.z + Math.sin(enemy.patrolAngle) * 1.9;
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
        if (dist > enemy.archetype.aggroRange * 1.8 && !enemy.archetype.isBoss) {
          enemy.state = 'patrol';
        } else {
          const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
          enemy.yaw = lerpAngle(enemy.yaw, targetYaw, dt * 11);

          // Try Archetype / Boss / Mini-Boss Signature Skills first!
          if (enemy.skillTimer <= 0 && dist <= enemy.archetype.aggroRange * 1.15) {
            const used = this.tryTriggerArchetypeSkill(enemy, playerPos, dist, difficulty, callbacks);
            if (used) {
              this.finalizeEnemyTransform(enemy, colliders);
              continue;
            }
          }

          // Try Elite Affix Active Skills!
          if (enemy.eliteAffix && enemy.eliteSkillTimer <= 0 && dist <= 9.5) {
            this.triggerEliteSkill(enemy, playerPos, difficulty, callbacks);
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
                fromPlayer: false,
                damage: enemy.attack,
                element: enemy.archetype.element,
                color: enemy.archetype.isBoss ? 0xf43f5e : 0xa855f7,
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

  private finalizeEnemyTransform(enemy: EnemyEntity, colliders: readonly BoxCollider2D[]): void {
    const colliderRadius = enemy.archetype.isBoss ? 1.05 : enemy.archetype.isMiniBoss ? 0.85 : 0.62;
    const resolved = resolveCircleCollisions(enemy.position.x, enemy.position.z, colliderRadius, colliders, enemy.position.y);
    enemy.position.x = resolved.x;
    enemy.position.z = resolved.z;
    enemy.position.y = this.groundHeightFn(resolved.x, resolved.z);
    enemy.root.position.copy(enemy.position);
    enemy.root.rotation.y = enemy.yaw;
  }

  /**
   * Dispatches distinctive, clearly telegraphed signature skills for every monster archetype + Boss!
   */
  private tryTriggerArchetypeSkill(
    enemy: EnemyEntity,
    playerPos: THREE.Vector3,
    dist: number,
    difficulty: DifficultyId,
    callbacks: EnemyUpdateCallbacks
  ): boolean {
    const diffCdMult = difficulty === 'dia_nguc' ? 0.72 : difficulty === 'tu_la' ? 0.86 : 1.0;
    const kind = enemy.archetype.kind;
    const aimYaw = Math.atan2(playerPos.x - enemy.position.x, playerPos.z - enemy.position.z);

    // 1. SKELETON MINION: Cốt Trảo Đột Kích (Blue Parryable Bone Lunge!)
    if (kind === 'minion' && dist >= 3.2 && dist <= 8.0) {
      enemy.skillTimer = 5.2 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.56;
      enemy.chargeSignal = 'blue';
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack2', 0.6, 1.1);
      this.vfx.spawnAttackSignalFlash(enemy.position, 'blue', 0.55);
      callbacks.onAttackSignal?.('blue');
      callbacks.onSkillCallout(enemy.position, '🔵 Cốt Trảo Đột Kích! [F Đỡ]', '#38bdf8');

      const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
      this.vfx.spawnLineTelegraph(
        enemy.position,
        aimYaw,
        5.0,
        1.5,
        0.55,
        enemy.attack,
        () => {
          if (enemy.state === 'dead') return;
          enemy.state = 'charging';
          enemy.chargeDir.copy(dir);
          enemy.chargeSpeed = 14.5;
          enemy.chargeTimer = 0.34;
          enemy.chargeHitPlayer = false;
          this.vfx.spawnSlashArc(enemy.position, aimYaw, 0x38bdf8, 2.4);
        },
        0x38bdf8
      );
      return true;
    }

    // 1B. FOREST GOBLIN (Sơn Lâm Lục Quỷ): Độc Tiêu Liên Hoàn (3-way jade venom darts!)
    if (kind === 'goblin' && dist <= 11.0) {
      enemy.skillTimer = 4.5 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.45;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack1', 0.45, 1.55);
      callbacks.onSkillCallout(enemy.position, '🌿 Độc Tiêu Liên Hoàn!', '#34d399');
      for (const off of [-0.26, 0, 0.26]) {
        const a = aimYaw + off;
        this.vfx.spawnProjectile({
          origin: enemy.position.clone().add(new THREE.Vector3(0, 1.15, 0)),
          direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
          speed: 13.0,
          fromPlayer: false,
          damage: Math.round(enemy.attack * 0.8),
          element: 'Moc',
          color: 0x10b981,
          radius: 0.24,
        });
      }
      return true;
    }

    // 1C. SHADOW NINJA (Ảnh Sát Yêu Nhẫn): Thuấn Bộ Lôi Trảm (Blue Parryable Lightning Dash + Red Thunder Mines!)
    if (kind === 'ninja' && dist >= 2.6 && dist <= 10.5) {
      enemy.skillTimer = 4.6 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.54;
      enemy.chargeSignal = 'blue';
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack2', 0.5, 1.5);
      this.vfx.spawnAttackSignalFlash(enemy.position, 'blue', 0.52);
      callbacks.onAttackSignal?.('blue');
      callbacks.onSkillCallout(enemy.position, '🔵 Thuấn Bộ Lôi Trảm! [F Đỡ]', '#38bdf8');
      const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
      const startPos = enemy.position.clone();
      this.vfx.spawnLineTelegraph(
        startPos,
        aimYaw,
        6.5,
        1.6,
        0.52,
        enemy.attack,
        () => {
          if (enemy.state === 'dead') return;
          enemy.state = 'charging';
          enemy.chargeDir.copy(dir);
          enemy.chargeSpeed = 18.0;
          enemy.chargeTimer = 0.36;
          enemy.chargeHitPlayer = false;
          // Drop 2 delayed lightning mines along the dash path!
          for (const dStep of [1.8, 4.2]) {
            const minePos = startPos.clone().addScaledVector(dir, dStep);
            this.vfx.spawnTelegraph(
              minePos,
              2.15,
              0.85,
              Math.round(enemy.attack * 1.15),
              (p, rad, dmg) => {
                this.vfx.spawnLightningBolt(p, 0x38bdf8);
                if (Math.hypot(playerPos.x - p.x, playerPos.z - p.z) <= rad + 0.3) {
                  callbacks.onSkillHitPlayer(dmg, 'Loi', 'red', enemy);
                }
              },
              0xef4444
            );
          }
        },
        0x38bdf8
      );
      return true;
    }

    // 1D. FROST ARCHER (Hàn Băng Yêu Cung): Mưa Tiễn Băng Giá (3-arrow fan + AoE ice volley!)
    if (kind === 'archer' && dist <= 15.0) {
      enemy.skillTimer = 4.8 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.65;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('cast', 0.65, 1.35);
      callbacks.onSkillCallout(enemy.position, '❄️ Mưa Tiễn Băng Giá!', '#67e8f9');
      for (const off of [-0.24, 0, 0.24]) {
        const a = aimYaw + off;
        this.vfx.spawnProjectile({
          origin: enemy.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
          direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
          speed: 14.5,
          fromPlayer: false,
          damage: Math.round(enemy.attack * 0.85),
          element: 'Thuy',
          color: 0x38bdf8,
          radius: 0.25,
        });
      }
      const target = playerPos.clone();
      this.vfx.spawnTelegraph(
        target,
        2.7,
        0.9,
        Math.round(enemy.attack * 1.25),
        (pos, rad, dmg) => {
          this.vfx.spawnSwordRain(pos, rad, 0x38bdf8);
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Thuy', 'red', enemy);
          }
        },
        0xef4444
      );
      return true;
    }

    // 1E. GOLDEN PALADIN (Kim Giáp Cổ Tướng): Kim Quang Kiếm Khí (Golden Blade Wave + Shield Pulse!)
    if (kind === 'paladin' && dist <= 11.5) {
      enemy.skillTimer = 5.0 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.65;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('attack3', 0.65, 1.3);
      callbacks.onSkillCallout(enemy.position, '✨ Kim Quang Kiếm Khí!', '#fbbf24');
      this.vfx.spawnBladeWave({
        origin: enemy.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
        direction: new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw)),
        speed: 13.5,
        damage: Math.round(enemy.attack * 1.2),
        element: 'Kim',
        color: 0xfbbf24,
        scale: 1.15,
        fromPlayer: false,
      });
      this.vfx.spawnShockwave(enemy.position, 3.2, 0xfbbf24, 0.45);
      return true;
    }

    // 1F. VENOM PARASITE (Cổ Độc Ma Nhân): Phun Độc Hình Quạt (95° Toxic Cone + Venom Pool!)
    if (kind === 'parasite' && dist <= 7.8) {
      enemy.skillTimer = 5.2 * diffCdMult;
      enemy.state = 'skill_cast';
      enemy.skillLockTimer = 0.85;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('cast', 0.85, 1.15);
      callbacks.onSkillCallout(enemy.position, '☠️ Phun Độc Hình Quạt!', '#4ade80');
      const coneAngle = (95 * Math.PI) / 180;
      const coneRad = 6.2;
      const origin = enemy.position.clone();
      this.vfx.spawnConeTelegraph(
        origin,
        aimYaw,
        coneRad,
        coneAngle,
        0.82,
        Math.round(enemy.attack * 1.3),
        () => {
          if (enemy.state === 'dead') return;
          const poolCenter = origin.clone().add(new THREE.Vector3(Math.sin(aimYaw) * 3.4, 0, Math.cos(aimYaw) * 3.4));
          this.vfx.spawnHazardPool(poolCenter, 2.5, 4.0, Math.round(enemy.attack * 0.36), 0x22c55e, 'Moc');
          const toP = new THREE.Vector3(playerPos.x - origin.x, 0, playerPos.z - origin.z);
          if (toP.length() <= coneRad) {
            const fwd = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
            const ang = Math.acos(THREE.MathUtils.clamp(fwd.dot(toP.normalize()), -1, 1));
            if (ang <= coneAngle * 0.52) {
              callbacks.onSkillHitPlayer(Math.round(enemy.attack * 1.3), 'Moc', 'red', enemy);
            }
          }
        },
        0xef4444
      );
      return true;
    }

    // 1G. GIANT MUTANT (Cự Ma Biến Dị): Cuồng Nộ Nhảy Giậm (Leaping Seismic Slam!)
    if (kind === 'mutant' && dist >= 3.2 && dist <= 11.5) {
      enemy.skillTimer = 5.6 * diffCdMult;
      enemy.state = 'leaping';
      enemy.leapStart.copy(enemy.position);
      enemy.leapTarget.copy(playerPos);
      enemy.leapTarget.y = 0;
      enemy.leapElapsed = 0;
      enemy.leapDuration = 0.88;
      enemy.yaw = aimYaw;
      enemy.animator.playOnce('spin', 0.85, 1.25);
      callbacks.onSkillCallout(enemy.position, '🔴 Cuồng Nộ Nhảy Giậm! [NÉ]', '#ef4444');
      this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.72);
      callbacks.onAttackSignal?.('red');
      this.vfx.spawnTelegraph(
        enemy.leapTarget.clone(),
        3.7,
        0.86,
        Math.round(enemy.attack * 1.5),
        () => {
          // Resolved on landing in 'leaping' state!
        },
        0xef4444
      );
      return true;
    }

    // 2. BLOOD ROGUE: Ảnh Bộ Tập Kích (Shadow Blink Backstab) OR Huyết Nhận Phi Tiêu (3-way Fan Knives)
    if (kind === 'rogue' && dist <= 10.5) {
      enemy.skillTimer = 4.6 * diffCdMult;
      if (Math.random() < 0.52 && dist >= 3.0) {
        // Shadow Blink Strike!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.72;
        enemy.root.visible = false;
        this.vfx.spawnBurst(enemy.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xf43f5e, 12);
        callbacks.onSkillCallout(enemy.position, '⚠️ Ảnh Bộ Tập Kích!', '#f43f5e');

        const behind = playerPos
          .clone()
          .add(new THREE.Vector3((Math.random() - 0.5) * 2.2, 0, (Math.random() - 0.5) * 2.2));
        this.vfx.spawnTelegraph(
          behind,
          2.25,
          0.65,
          Math.round(enemy.attack * 1.38),
          (pos, rad, dmg) => {
            if (enemy.state === 'dead') return;
            enemy.root.visible = true;
            enemy.position.set(pos.x, 0, pos.z);
            enemy.yaw = Math.atan2(playerPos.x - pos.x, playerPos.z - pos.z);
            enemy.animator.playOnce('attack3', 0.38, 1.6);
            this.vfx.spawnSlashArc(enemy.position, enemy.yaw, 0xf43f5e, 2.7);
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
              callbacks.onSkillHitPlayer(dmg, 'Ma', 'red', enemy);
            }
          },
          0xf43f5e
        );
        return true;
      } else {
        // 3-Way Crimson Fan Knives!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.45;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('attack1', 0.45, 1.5);
        callbacks.onSkillCallout(enemy.position, '🗡️ Huyết Nhận Phi Tiêu!', '#fb7185');
        const spread = [-0.28, 0, 0.28];
        for (const off of spread) {
          const a = aimYaw + off;
          this.vfx.spawnProjectile({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 12.2,
            fromPlayer: false,
            damage: Math.round(enemy.attack * 0.82),
            element: 'Ma',
            color: 0xf43f5e,
            radius: 0.26,
          });
        }
        return true;
      }
    }

    // 3. WARRIOR: Địa Liệt Chấn Thiên (Seismic Slam) OR Cuồng Bạo Xung Phong (Juggernaut Charge — Stunnable on Wall!)
    if (kind === 'warrior' && dist <= 10.0) {
      enemy.skillTimer = 5.4 * diffCdMult;
      if (dist <= 4.6) {
        // Seismic Slam
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.98;
        enemy.animator.playOnce('castRaise', 0.95, 1.0);
        callbacks.onSkillCallout(enemy.position, '🔴 Địa Liệt Chấn Thiên! [NÉ]', '#ef4444');
        this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.85);
        callbacks.onAttackSignal?.('red');
        const slamOrigin = enemy.position.clone();
        this.vfx.spawnTelegraph(
          slamOrigin,
          3.6,
          0.92,
          Math.round(enemy.attack * 1.55),
          (pos, rad, dmg) => {
            if (enemy.state === 'dead') return;
            enemy.animator.playOnce('attack3', 0.4, 1.5);
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.35) {
              callbacks.onSkillHitPlayer(dmg, 'Tho', 'red', enemy);
            }
          },
          0xef4444
        );
        return true;
      } else {
        // Juggernaut Charge! (RED UNBLOCKABLE!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.88;
        enemy.chargeSignal = 'red';
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('castRaise', 0.8, 1.1);
        this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.8);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 Cuồng Bạo Xung Phong! [NÉ]', '#ef4444');
        const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
        this.vfx.spawnLineTelegraph(
          enemy.position,
          aimYaw,
          8.5,
          2.1,
          0.85,
          Math.round(enemy.attack * 1.5),
          () => {
            if (enemy.state === 'dead') return;
            enemy.state = 'charging';
            enemy.chargeDir.copy(dir);
            enemy.chargeSpeed = 15.5;
            enemy.chargeTimer = 0.56;
            enemy.chargeHitPlayer = false;
          },
          0xef4444
        );
        return true;
      }
    }

    // 4. BLOOD MAGE: U Minh Độc Vực (Cursed Pool) / Ma Cầu Truy Tung (Homing Orbs) / Hồi Sinh Khí (Heal Allies)
    if (kind === 'mage' && dist <= 14.0) {
      enemy.skillTimer = 4.8 * diffCdMult;

      // Priority: heal injured allies nearby!
      const injuredAlly = this.enemies.find(
        (other) =>
          other !== enemy &&
          other.state !== 'dead' &&
          !other.archetype.isBoss &&
          other.hp < other.maxHp * 0.72 &&
          other.position.distanceTo(enemy.position) < 8.0
      );
      if (injuredAlly && Math.random() < 0.45) {
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.6;
        enemy.animator.playOnce('castRaise', 0.65, 1.2);
        callbacks.onSkillCallout(enemy.position, '💚 Hắc Ám Hồi Sinh Khí!', '#34d399');
        this.vfx.spawnShockwave(enemy.position, 7.5, 0x34d399, 0.6);
        for (const other of this.enemies) {
          if (other.state !== 'dead' && other.position.distanceTo(enemy.position) < 8.0) {
            other.hp = Math.min(other.maxHp, other.hp + Math.round(other.maxHp * 0.14));
          }
        }
        return true;
      }

      if (Math.random() < 0.55) {
        // Cursed Venom/Blood Hazard Pool under player!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.65;
        enemy.animator.playOnce('cast', 0.65, 1.25);
        callbacks.onSkillCallout(enemy.position, '☠️ U Minh Độc Vực!', '#c084fc');
        const target = playerPos.clone();
        this.vfx.spawnTelegraph(
          target,
          2.6,
          0.95,
          Math.round(enemy.attack * 1.15),
          (pos, rad, dmg) => {
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
              callbacks.onSkillHitPlayer(dmg, 'Ma', 'red', enemy);
            }
            this.vfx.spawnHazardPool(pos, rad, 4.2, Math.round(enemy.attack * 0.35), 0xa855f7, 'Ma');
          },
          0xc084fc
        );
        return true;
      } else {
        // Homing Dark Orbs!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.55;
        enemy.animator.playOnce('cast', 0.55, 1.3);
        callbacks.onSkillCallout(enemy.position, '🔮 Ma Cầu Truy Tung!', '#a855f7');
        const count = difficulty === 'dia_nguc' ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) * 0.5) * 0.55;
          const a = aimYaw + off;
          this.vfx.spawnProjectile({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.45, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 8.2,
            homingStrength: 2.1,
            fromPlayer: false,
            damage: Math.round(enemy.attack * 0.9),
            element: 'Ma',
            color: 0xc084fc,
            radius: 0.32,
            life: 3.1,
          });
        }
        return true;
      }
    }

    // 5. MID-DUNGEON MINI-BOSS: Rotates Charge, Seismic Slam & 3-Way Crimson Blade Waves!
    if (kind === 'miniboss' && dist <= 14.0) {
      enemy.skillTimer = 4.0 * diffCdMult;
      const pattern = enemy.bossSkillIndex % 3;
      enemy.bossSkillIndex++;

      if (pattern === 0) {
        // 3-Way Crimson Demon Blade Waves!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.65;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('attack3', 0.65, 1.3);
        callbacks.onSkillCallout(enemy.position, '⚔️ Huyết Đao Tam Tuyệt!', '#f43f5e');
        for (const off of [-0.32, 0, 0.32]) {
          const a = aimYaw + off;
          this.vfx.spawnBladeWave({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.35, 0)),
            direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
            speed: 12.5,
            damage: Math.round(enemy.attack * 1.1),
            element: 'Hoa',
            color: 0xf43f5e,
            scale: 1.15,
            fromPlayer: false,
          });
        }
        return true;
      } else if (pattern === 1) {
        // Juggernaut Charge (RED UNBLOCKABLE!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.85;
        enemy.chargeSignal = 'red';
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('castRaise', 0.8, 1.15);
        this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.8);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 Thủ Lĩnh Xung Phong! [NÉ]', '#ef4444');
        const dir = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
        this.vfx.spawnLineTelegraph(
          enemy.position,
          aimYaw,
          10.0,
          2.4,
          0.82,
          Math.round(enemy.attack * 1.55),
          () => {
            if (enemy.state === 'dead') return;
            enemy.state = 'charging';
            enemy.chargeDir.copy(dir);
            enemy.chargeSpeed = 16.5;
            enemy.chargeTimer = 0.6;
            enemy.chargeHitPlayer = false;
          },
          0xef4444
        );
        return true;
      } else {
        // Triple Seismic Slam Ring (RED UNBLOCKABLE!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.95;
        enemy.animator.playOnce('spin', 0.9, 1.15);
        this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.85);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 Chấn Thiên Đại Địa! [NÉ]', '#ef4444');
        this.vfx.spawnTelegraph(
          enemy.position.clone(),
          4.4,
          0.9,
          Math.round(enemy.attack * 1.5),
          (pos, rad, dmg) => {
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.35) {
              callbacks.onSkillHitPlayer(dmg, 'Tho', 'red', enemy);
            }
          },
          0xef4444
        );
        return true;
      }
    }

    // 6. MAP BOSS — 3-PHASE 5-SKILL SIGNATURE ARSENAL!
    if (kind === 'boss') {
      const phase2 = enemy.hp < enemy.maxHp * 0.65;
      const phase3 = enemy.hp < enemy.maxHp * 0.3;

      if (!enemy.bossSummonedAdds && phase2) {
        enemy.bossSummonedAdds = true;
        enemy.skillTimer = 2.8;
        enemy.animator.playOnce('castRaise', 0.72, 1.15);
        this.vfx.spawnShockwave(enemy.position, 7.5, 0xf43f5e, 0.72);
        callbacks.onBossSummonMinions(enemy.position);
        callbacks.onBossRoarToast(`🔥 PHA 2! ${enemy.displayName} triệu hồi Vệ Binh Ma Đạo & mở Ma Hỏa Địa Trận!`);
        return true;
      }
      if (!enemy.bossEnraged && phase3) {
        enemy.bossEnraged = true;
        enemy.moveSpeed *= 1.16;
        this.vfx.spawnShockwave(enemy.position, 9.0, 0xef4444, 0.8);
        callbacks.onBossRoarToast(`☠️ PHA 3 · CUỒNG NỘ! ${enemy.displayName} giải phóng toàn bộ Ma Lực!`);
      }

      const baseCd = difficulty === 'dia_nguc' ? 2.9 : difficulty === 'tu_la' ? 3.5 : 4.2;
      enemy.skillTimer = phase3 ? baseCd * 0.72 : phase2 ? baseCd * 0.85 : baseCd;

      const moveIdx = enemy.bossSkillIndex % 5;
      enemy.bossSkillIndex++;

      if (moveIdx === 0) {
        // SKILL 1: Ma Quang Hoành Trảm (110° Frontal Cone Telegraph -> Crimson Wave Sweep!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 1.05;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('castRaise', 0.95, 1.1);
        this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.9);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 MA QUANG HOÀNH TRẢM! [NÉ]', '#ef4444');
        const coneAngle = (110 * Math.PI) / 180;
        const coneRad = 8.8;
        const origin = enemy.position.clone();
        this.vfx.spawnConeTelegraph(
          origin,
          aimYaw,
          coneRad,
          coneAngle,
          0.98,
          Math.round(enemy.attack * 1.65),
          () => {
            if (enemy.state === 'dead') return;
            enemy.animator.playOnce('attack3', 0.45, 1.5);
            for (const off of [-0.6, -0.3, 0, 0.3, 0.6]) {
              const a = aimYaw + off;
              this.vfx.spawnBladeWave({
                origin: origin.clone().add(new THREE.Vector3(0, 1.5, 0)),
                direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
                speed: 14.5,
                damage: Math.round(enemy.attack * 1.05),
                element: 'Ma',
                color: 0xf43f5e,
                scale: 1.35,
                fromPlayer: false,
              });
            }
            const toP = new THREE.Vector3(playerPos.x - origin.x, 0, playerPos.z - origin.z);
            const pDist = toP.length();
            if (pDist <= coneRad) {
              const fwd = new THREE.Vector3(Math.sin(aimYaw), 0, Math.cos(aimYaw));
              const ang = Math.acos(THREE.MathUtils.clamp(fwd.dot(toP.normalize()), -1, 1));
              if (ang <= coneAngle * 0.52) {
                callbacks.onSkillHitPlayer(Math.round(enemy.attack * 1.65), 'Ma', 'red', enemy);
              }
            }
          },
          0xf43f5e
        );
        return true;
      } else if (moveIdx === 1) {
        // SKILL 2: Thiên Ma Giáng Thế (Meteor Leap Slam onto Player!)
        enemy.state = 'leaping';
        enemy.leapStart.copy(enemy.position);
        enemy.leapTarget.copy(playerPos);
        enemy.leapTarget.y = 0;
        enemy.leapElapsed = 0;
        enemy.leapDuration = 1.02;
        enemy.yaw = aimYaw;
        enemy.animator.playOnce('spin', 1.0, 1.2);
        this.vfx.spawnAttackSignalFlash(enemy.position, 'red', 0.9);
        callbacks.onAttackSignal?.('red');
        callbacks.onSkillCallout(enemy.position, '🔴 THIÊN MA GIÁNG THẾ! [NÉ]', '#ef4444');
        this.vfx.spawnTelegraph(
          enemy.leapTarget.clone(),
          4.9,
          1.0,
          Math.round(enemy.attack * 1.85),
          () => {
            // Damage & shockwaves resolved cleanly on boss landing!
          },
          0xf97316
        );
        return true;
      } else if (moveIdx === 2) {
        // SKILL 3: Huyết Ngục Lôi Trận (Multi-Ring Sky Strikes)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.72;
        enemy.animator.playOnce('castRaise', 0.7, 1.25);
        callbacks.onSkillCallout(enemy.position, '⚡ HUYẾT NGỤC LÔI TRẬN!', '#e879f9');
        const zoneCount = difficulty === 'dia_nguc' ? 6 : phase2 ? 5 : 3;
        for (let i = 0; i < zoneCount; i++) {
          const ang = (i / Math.max(1, zoneCount - 1)) * Math.PI * 2 + enemy.bossSpiralAngle;
          const rOff = i === 0 ? 0 : 3.6;
          const target = new THREE.Vector3(
            playerPos.x + Math.cos(ang) * rOff,
            0,
            playerPos.z + Math.sin(ang) * rOff
          );
          this.vfx.spawnTelegraph(
            target,
            difficulty === 'dia_nguc' ? 3.1 : 2.75,
            difficulty === 'dia_nguc' ? 0.92 : 1.08,
            Math.round(enemy.attack * 1.48),
            (pos, rad, dmg) => {
              this.vfx.spawnLightningBolt(pos, 0xe879f9);
              if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.35) {
                callbacks.onSkillHitPlayer(dmg, 'Loi', 'red', enemy);
              }
            },
            0xe879f9
          );
        }
        return true;
      } else if (moveIdx === 3) {
        // SKILL 4: Cửu U Xoắn Ốc + Homing Demon Orbs!
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.75;
        enemy.animator.playOnce('spin', 0.75, 1.35);
        callbacks.onSkillCallout(enemy.position, '🌀 CỬU U MA ĐẠN!', '#f43f5e');
        const orbCount = difficulty === 'dia_nguc' ? 14 : phase3 ? 12 : 9;
        enemy.bossSpiralAngle += 0.45;
        for (let i = 0; i < orbCount; i++) {
          const a = (i / orbCount) * Math.PI * 2 + enemy.bossSpiralAngle;
          this.vfx.spawnProjectile({
            origin: enemy.position.clone().add(new THREE.Vector3(0, 1.85, 0)),
            direction: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)),
            speed: difficulty === 'dia_nguc' ? 11.4 : 9.8,
            fromPlayer: false,
            damage: Math.round(enemy.attack * 0.92),
            element: 'Ma',
            color: 0xf43f5e,
            radius: 0.36,
          });
        }
        if (phase2 || difficulty !== 'pham_nhan') {
          for (const off of [-0.65, 0.65]) {
            const a = aimYaw + off;
            this.vfx.spawnProjectile({
              origin: enemy.position.clone().add(new THREE.Vector3(0, 2.0, 0)),
              direction: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
              speed: 8.0,
              homingStrength: 2.2,
              fromPlayer: false,
              damage: Math.round(enemy.attack * 1.05),
              element: 'Ma',
              color: 0xc084fc,
              radius: 0.4,
              life: 3.4,
            });
          }
        }
        return true;
      } else {
        // SKILL 5: Ma Hỏa Phần Thiên (Persistent Arena Demon Fire Pools!)
        enemy.state = 'skill_cast';
        enemy.skillLockTimer = 0.7;
        enemy.animator.playOnce('cast', 0.7, 1.25);
        callbacks.onSkillCallout(enemy.position, '🔥 MA HỎA PHẦN THIÊN!', '#f97316');
        const poolCount = phase3 ? 3 : 2;
        for (let i = 0; i < poolCount; i++) {
          const offset = i === 0 ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3((i === 1 ? -1 : 1) * 4.0, 0, (Math.random() - 0.5) * 3.0);
          const pos = playerPos.clone().add(offset);
          this.vfx.spawnTelegraph(
            pos,
            2.9,
            0.92,
            Math.round(enemy.attack * 1.2),
            (p, rad, dmg) => {
              if (Math.hypot(playerPos.x - p.x, playerPos.z - p.z) <= rad + 0.3) {
                callbacks.onSkillHitPlayer(dmg, 'Hoa', 'red', enemy);
              }
              this.vfx.spawnHazardPool(p, rad, 5.2, Math.round(enemy.attack * 0.42), 0xf97316, 'Hoa');
            },
            0xf97316
          );
        }
        return true;
      }
    }

    return false;
  }

  /** Active signature skill per Elite Affix so Elites feel genuinely tactical! */
  private triggerEliteSkill(
    enemy: EnemyEntity,
    playerPos: THREE.Vector3,
    difficulty: DifficultyId,
    callbacks: EnemyUpdateCallbacks
  ): void {
    const cd = difficulty === 'dia_nguc' ? 5.2 : 6.8;
    enemy.eliteSkillTimer = cd;

    if (enemy.eliteAffix === 'cuong_bao') {
      enemy.animator.playOnce('spin', 0.6, 1.5);
      callbacks.onSkillCallout(enemy.position, '🔥 Huyết Nộ Xoáy!', '#ef4444');
      this.vfx.spawnTelegraph(
        enemy.position.clone(),
        3.5,
        0.72,
        Math.round(enemy.attack * 1.4),
        (pos, rad, dmg) => {
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Hoa', 'red', enemy);
          }
        },
        0xef4444
      );
    } else if (enemy.eliteAffix === 'thiet_giap') {
      callbacks.onSkillCallout(enemy.position, '🛡️ Thiết Bích Phản Chấn!', '#fbbf24');
      this.vfx.spawnTelegraph(
        enemy.position.clone(),
        3.8,
        0.78,
        Math.round(enemy.attack * 1.25),
        (pos, rad, dmg) => {
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Tho', 'red', enemy);
          }
        },
        0xfbbf24
      );
    } else if (enemy.eliteAffix === 'toc_hanh') {
      callbacks.onSkillCallout(enemy.position, '⚡ Hư Ảnh Lôi Địa!', '#22d3ee');
      for (let i = 0; i < 2; i++) {
        const mine = enemy.position.clone().add(new THREE.Vector3((i === 0 ? -1.8 : 1.8), 0, (Math.random() - 0.5) * 2));
        this.vfx.spawnTelegraph(
          mine,
          2.2,
          0.95,
          Math.round(enemy.attack * 1.15),
          (pos, rad, dmg) => {
            this.vfx.spawnLightningBolt(pos, 0x22d3ee);
            if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
              callbacks.onSkillHitPlayer(dmg, 'Loi', 'red', enemy);
            }
          },
          0x22d3ee
        );
      }
    } else if (enemy.eliteAffix === 'huyet_thuc') {
      callbacks.onSkillCallout(enemy.position, '🩸 Huyết Tế Hút Máu!', '#c084fc');
      this.vfx.spawnTelegraph(
        playerPos.clone(),
        2.8,
        0.85,
        Math.round(enemy.attack * 1.3),
        (pos, rad, dmg) => {
          if (Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z) <= rad + 0.3) {
            callbacks.onSkillHitPlayer(dmg, 'Ma', 'red', enemy);
            if (enemy.state !== 'dead') {
              enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.round(enemy.maxHp * 0.16));
            }
          }
        },
        0xc084fc
      );
    }
  }
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, t);
}
