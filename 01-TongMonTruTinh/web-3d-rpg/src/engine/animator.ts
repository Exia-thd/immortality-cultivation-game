import * as THREE from 'three';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'airFlip'
  | 'fall'
  | 'fly'
  | 'hover'
  | 'plunge'
  | 'swimIdle'
  | 'swimMove'
  | 'waterRun'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'spin'
  | 'cast'
  | 'castRaise'
  | 'dodge'
  | 'hit'
  | 'death'
  | 'interact'
  | 'cheer';

export type AnimatorStyle = 'heavy_monster' | 'upright_female';

const HEAVY_CLIP_PRIORITIES: Record<AnimState, string[]> = {
  idle: ['Great_Sword_Idle'],
  walk: ['Great_Sword_Walk', 'Great_Sword_Run'],
  run: ['Great_Sword_Run', 'Great_Sword_Walk'],
  jump: ['Jump', 'Falling_Idle'],
  airFlip: ['Front_Twist_Flip', 'Jump'],
  fall: ['Falling_Idle', 'Floating'],
  fly: ['Floating', 'Falling_Idle', 'Flying'],
  hover: ['Floating', 'Falling_Idle', 'Breathing_Idle'],
  plunge: ['Great_Sword_Jump_Attack', 'Great_Sword_Slash', 'Falling_Idle'],
  swimIdle: ['Floating', 'Falling_Idle', 'Breathing_Idle'],
  swimMove: ['Floating', 'Falling_Idle', 'Jogging'],
  waterRun: ['Jogging', 'Great_Sword_Run', 'Female_Walk'],
  attack1: ['Great_Sword_Attack', 'Great_Sword_Slash_3'],
  attack2: ['Great_Sword_Slash_3', 'Great_Sword_Attack'],
  attack3: ['Great_Sword_Slash', 'Great_Sword_High_Spin_Attack'],
  spin: ['Great_Sword_High_Spin_Attack', 'Great_Sword_Slash'],
  cast: ['Standing_2H_Magic_Area_Attack_02', 'Great_Sword_Slash'],
  castRaise: ['Roar', 'Standing_2H_Magic_Area_Attack_02'],
  dodge: ['Sprinting_Forward_Roll', 'Jogging', 'Great_Sword_Run'],
  hit: ['Hit_Reaction_4'],
  death: ['Falling_Back_Death'],
  interact: ['Roar', 'Great_Sword_Idle'],
  cheer: ['Roar', 'Standing_2H_Magic_Area_Attack_02'],
};

const UPRIGHT_FEMALE_PRIORITIES: Record<AnimState, string[]> = {
  ...HEAVY_CLIP_PRIORITIES,
  idle: ['Breathing_Idle', 'Happy_Idle', 'Great_Sword_Idle'],
  walk: ['Female_Walk', 'Jogging', 'Great_Sword_Walk'],
  run: ['Jogging', 'Female_Walk', 'Great_Sword_Run'],
  interact: ['Happy_Idle', 'Breathing_Idle'],
  cheer: ['Happy_Idle', 'Breathing_Idle'],
};

/**
 * Fluid animation state controller using Three.js warped crossFadeTo,
 * speed-proportional locomotion (Idle <-> Walk <-> Run), zero end-of-clip freeze,
 * and instant dodge-cancel support.
 */
export class CharacterAnimator {
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips = new Map<string, THREE.AnimationClip>();
  private readonly actions = new Map<AnimState, THREE.AnimationAction>();
  private readonly style: AnimatorStyle;
  private currentState: AnimState | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private lockedUntil = 0;
  private dead = false;

  // Procedural water-swimming bone overlay (layered cleanly after mixer.update every frame)
  private readonly swimBones: {
    leftArm?: THREE.Object3D;
    rightArm?: THREE.Object3D;
    leftForeArm?: THREE.Object3D;
    rightForeArm?: THREE.Object3D;
    leftUpLeg?: THREE.Object3D;
    rightUpLeg?: THREE.Object3D;
    leftLeg?: THREE.Object3D;
    rightLeg?: THREE.Object3D;
    head?: THREE.Object3D;
  } = {};
  private swimTargetWeight = 0;
  private swimWeight = 0;
  private swimMoveTarget = 0;
  private swimMoveBlend = 0;
  private swimPhase = 0;
  private readonly tmpSwimEuler = new THREE.Euler();
  private readonly tmpSwimQuat = new THREE.Quaternion();

  constructor(
    root: THREE.Object3D,
    animations: THREE.AnimationClip[],
    style: AnimatorStyle = 'heavy_monster'
  ) {
    this.style = style;
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of animations) {
      this.clips.set(clip.name, clip);
    }

    const priorities = style === 'upright_female' ? UPRIGHT_FEMALE_PRIORITIES : HEAVY_CLIP_PRIORITIES;
    (Object.keys(priorities) as AnimState[]).forEach((state) => {
      for (const name of priorities[state]) {
        const clip = this.clips.get(name);
        if (clip) {
          this.actions.set(state, this.mixer.clipAction(clip));
          break;
        }
      }
    });

    // Discover humanoid limb bones once for fluid procedural swim-stroke & flutter-kick layering
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Bone) && obj.type !== 'Bone') return;
      const n = obj.name.replace(/^mixamorig\d*:?/i, '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!this.swimBones.leftArm && (n === 'leftarm' || n === 'leftupperarm' || n === 'jbiplupperarm' || n === 'bip001lupperarm')) {
        this.swimBones.leftArm = obj;
      } else if (!this.swimBones.rightArm && (n === 'rightarm' || n === 'rightupperarm' || n === 'jbiprupperarm' || n === 'bip001rupperarm')) {
        this.swimBones.rightArm = obj;
      } else if (!this.swimBones.leftForeArm && (n === 'leftforearm' || n === 'leftlowerarm' || n === 'jbipllowerarm' || n === 'bip001lforearm')) {
        this.swimBones.leftForeArm = obj;
      } else if (!this.swimBones.rightForeArm && (n === 'rightforearm' || n === 'rightlowerarm' || n === 'jbiprlowerarm' || n === 'bip001rforearm')) {
        this.swimBones.rightForeArm = obj;
      } else if (!this.swimBones.leftUpLeg && (n === 'leftupleg' || n === 'leftupperleg' || n === 'jbiplupperleg' || n === 'bip001lthigh')) {
        this.swimBones.leftUpLeg = obj;
      } else if (!this.swimBones.rightUpLeg && (n === 'rightupleg' || n === 'rightupperleg' || n === 'jbiprupperleg' || n === 'bip001rthigh')) {
        this.swimBones.rightUpLeg = obj;
      } else if (!this.swimBones.leftLeg && (n === 'leftleg' || n === 'leftlowerleg' || n === 'jbipllowerleg' || n === 'bip001lcalf')) {
        this.swimBones.leftLeg = obj;
      } else if (!this.swimBones.rightLeg && (n === 'rightleg' || n === 'rightlowerleg' || n === 'jbiprlowerleg' || n === 'bip001rcalf')) {
        this.swimBones.rightLeg = obj;
      } else if (!this.swimBones.head && (n === 'head' || n === 'jbipchead' || n === 'bip001head')) {
        this.swimBones.head = obj;
      }
    });

    this.playLoop('idle', 0);
  }

  getResolvedClipName(state: AnimState): string | null {
    return this.actions.get(state)?.getClip().name ?? null;
  }

  /** Smoothly drives Idle <-> Walk <-> Run/Sprint proportionally to actual ground speed ratio (0..1.55) */
  updateLocomotion(speedRatio: number): void {
    this.swimTargetWeight = 0;
    this.swimMoveTarget = 0;
    if (this.dead || this.lockedUntil > 0) return;
    if (speedRatio < 0.08) {
      this.playLoop('idle', 0.2, 1.0);
    } else if (speedRatio < 0.45) {
      const ts = THREE.MathUtils.clamp(0.88 + speedRatio * 1.1, 0.88, 1.32);
      this.playLoop('walk', 0.15, ts);
    } else {
      const baseRun = this.style === 'upright_female' ? 1.02 : 0.78;
      const ts = THREE.MathUtils.clamp(baseRun + (speedRatio - 0.45) * 0.55, 0.96, 1.62);
      this.playLoop('run', 0.14, ts);
    }
  }

  /** Smoothly drives Where Winds Meet aerial animations (Fall / Feather-Glide / Hover / High-Speed Flight / Plunge) */
  updateAerialState(
    mode: 'air' | 'soar' | 'plunge',
    horizSpeed: number,
    boosting = false,
    gliding = false
  ): void {
    this.swimTargetWeight = 0;
    this.swimMoveTarget = 0;
    if (this.dead || this.lockedUntil > 0) return;
    if (mode === 'plunge') {
      this.playLoop('plunge', 0.08, 1.25);
      return;
    }
    if (mode === 'soar' || gliding) {
      if (horizSpeed > 3.5) {
        this.playLoop('fly', 0.18, boosting ? 1.22 : gliding ? 0.88 : 0.95);
      } else {
        this.playLoop('hover', 0.22, gliding ? 0.9 : 1.0);
      }
      return;
    }
    // Normal falling arc after Jump / Air-Flip finishes its brief one-shot
    this.playLoop('fall', 0.16, 1.0);
  }

  /**
   * Drives clear, unmistakable water animations:
   * - 'swim': rhythmic breaststroke/freestyle arm sweeps + leg flutter kicks (treading when idle, stroking when moving)
   * - 'water_run': agile high-cadence Lăng Ba Vi Bộ (Thủy Thượng Phiêu) sprint across the water surface!
   */
  updateWaterState(mode: 'swim' | 'water_run', horizSpeed: number, swimPhase: number): void {
    this.swimPhase = swimPhase;
    if (this.dead || this.lockedUntil > 0) return;
    if (mode === 'water_run') {
      this.swimTargetWeight = 0;
      this.swimMoveTarget = 0;
      const ts = THREE.MathUtils.clamp(1.36 + horizSpeed * 0.02, 1.36, 1.72);
      this.playLoop('waterRun', 0.12, ts);
      return;
    }
    const moving = horizSpeed > 0.42;
    this.swimTargetWeight = moving ? 1.0 : 0.78;
    this.swimMoveTarget = moving ? 1.0 : 0.0;
    this.playLoop(moving ? 'swimMove' : 'swimIdle', 0.2, moving ? 1.08 : 0.76);
  }

  playLoop(state: AnimState, fadeSeconds = 0.16, timeScale = 1.0): void {
    if (this.dead) return;
    if (this.lockedUntil > 0) return;
    if (this.currentState === state) {
      if (this.currentAction) {
        this.currentAction.timeScale = THREE.MathUtils.lerp(this.currentAction.timeScale, timeScale, 0.25);
      }
      return;
    }

    const next = this.actions.get(state) ?? this.actions.get('idle');
    if (!next) return;

    next.enabled = true;
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(timeScale);

    if (this.currentAction && this.currentAction !== next) {
      next.reset().play();
      this.currentAction.crossFadeTo(next, fadeSeconds, true);
    } else {
      next.reset().fadeIn(fadeSeconds).play();
    }

    this.currentAction = next;
    this.currentState = state;
  }

  /** `startAt` skips the wind-up of a clip, in clip seconds. */
  playOnce(state: AnimState, lockDuration = 0.38, timeScale = 1.45, fadeIn = 0.07, startAt = 0): void {
    if (this.dead) return;
    const next = this.actions.get(state) ?? this.actions.get('attack1');
    if (!next) return;

    next.enabled = true;
    next.reset();
    next.time = startAt;
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = false;
    next.setEffectiveWeight(1);
    next.setEffectiveTimeScale(timeScale);

    if (this.currentAction && this.currentAction !== next) {
      next.play();
      this.currentAction.crossFadeTo(next, fadeIn, false);
    } else {
      next.fadeIn(fadeIn).play();
    }

    const clipDur = (next.getClip().duration - startAt) / Math.max(0.2, timeScale);
    // Release lock slightly before clip ends so we smoothly blend back into Run/Idle with ZERO end-freeze!
    this.lockedUntil = Math.min(lockDuration, Math.max(0.16, clipDur * 0.8));
    this.currentAction = next;
    this.currentState = state;
  }

  /** Immediately interrupts an attack or recovery animation (used for snappy Dodge-Cancel!) */
  cancelOneShot(): void {
    if (this.dead) return;
    this.lockedUntil = 0;
  }

  playDeath(): void {
    if (this.dead) return;
    this.dead = true;
    this.lockedUntil = Infinity;
    const action = this.actions.get('death');
    if (!action) return;
    action.enabled = true;
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.setEffectiveWeight(1);
    action.setEffectiveTimeScale(1.0);
    if (this.currentAction && this.currentAction !== action) {
      action.play();
      this.currentAction.crossFadeTo(action, 0.12, false);
    } else {
      action.play();
    }
    this.currentAction = action;
    this.currentState = 'death';
  }

  revive(): void {
    this.dead = false;
    this.lockedUntil = 0;
    this.currentState = null;
    this.playLoop('idle', 0.18);
  }

  update(dt: number): void {
    if (this.lockedUntil > 0 && Number.isFinite(this.lockedUntil)) {
      this.lockedUntil = Math.max(0, this.lockedUntil - dt);
    }
    this.mixer.update(dt);

    // Smoothly blend procedural breaststroke/freestyle limb overlay when swimming or treading water
    const blendK = 1 - Math.exp(-9.5 * dt);
    this.swimWeight += (this.swimTargetWeight - this.swimWeight) * blendK;
    this.swimMoveBlend += (this.swimMoveTarget - this.swimMoveBlend) * blendK;
    if (this.swimWeight > 0.01 && !this.dead) {
      this.applyProceduralSwimOverlay();
    }
  }

  private addBoneEuler(bone: THREE.Object3D | undefined, rx: number, ry: number, rz: number): void {
    if (!bone) return;
    this.tmpSwimEuler.set(rx, ry, rz, 'XYZ');
    this.tmpSwimQuat.setFromEuler(this.tmpSwimEuler);
    bone.quaternion.multiply(this.tmpSwimQuat);
  }

  private applyProceduralSwimOverlay(): void {
    const w = this.swimWeight;
    const m = this.swimMoveBlend;
    const ph = this.swimPhase;

    // Breaststroke sweep when swimming forward, gentle sculling when treading water
    const strokeSin = Math.sin(ph);
    const strokeCos = Math.cos(ph);
    const kickSin = Math.sin(ph * (1.2 + m * 0.8));

    // Keep head lifted cleanly above waterline when horizontal body tilts forward
    this.addBoneEuler(this.swimBones.head, -0.52 * m * w, 0, 0);

    // Symmetric breaststroke pull + reach on arms (reads super clearly from 3rd-person camera!)
    const armFwd = (-0.58 * m + strokeSin * (0.48 * m + 0.22 * (1 - m))) * w;
    const armOut = (0.36 + strokeCos * (0.42 * m + 0.18 * (1 - m))) * w;
    this.addBoneEuler(this.swimBones.leftArm, armFwd, armOut * 0.55, armOut * 0.35);
    this.addBoneEuler(this.swimBones.rightArm, armFwd, -armOut * 0.55, -armOut * 0.35);

    const elbowBend = (0.35 + (0.5 - 0.5 * strokeSin) * 0.45) * w;
    this.addBoneEuler(this.swimBones.leftForeArm, -elbowBend * 0.35, -elbowBend * 0.65, 0);
    this.addBoneEuler(this.swimBones.rightForeArm, -elbowBend * 0.35, elbowBend * 0.65, 0);

    // Alternating flutter kick on legs
    const legSwing = kickSin * (0.34 * m + 0.16 * (1 - m)) * w;
    this.addBoneEuler(this.swimBones.leftUpLeg, legSwing, 0, 0);
    this.addBoneEuler(this.swimBones.rightUpLeg, -legSwing, 0, 0);
    const kneeFlex = (0.24 * m + 0.32 * (1 - m)) * w;
    this.addBoneEuler(this.swimBones.leftLeg, Math.max(0, kneeFlex - legSwing * 0.5), 0, 0);
    this.addBoneEuler(this.swimBones.rightLeg, Math.max(0, kneeFlex + legSwing * 0.5), 0, 0);
  }

  isLocked(): boolean {
    return this.lockedUntil > 0;
  }
}
