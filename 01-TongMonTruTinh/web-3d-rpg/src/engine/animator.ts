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

    this.playLoop('idle', 0);
  }

  getResolvedClipName(state: AnimState): string | null {
    return this.actions.get(state)?.getClip().name ?? null;
  }

  /** Smoothly drives Idle <-> Walk <-> Run/Sprint proportionally to actual ground speed ratio (0..1.55) */
  updateLocomotion(speedRatio: number): void {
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

  /** Smoothly drives Where Winds Meet aerial animations (Fall / Hover / High-Speed Flight / Plunge) */
  updateAerialState(mode: 'air' | 'soar' | 'plunge', horizSpeed: number, boosting = false): void {
    if (this.dead || this.lockedUntil > 0) return;
    if (mode === 'plunge') {
      this.playLoop('plunge', 0.08, 1.25);
      return;
    }
    if (mode === 'soar') {
      if (horizSpeed > 3.5) {
        this.playLoop('fly', 0.18, boosting ? 1.22 : 0.95);
      } else {
        this.playLoop('hover', 0.22, 1.0);
      }
      return;
    }
    // Normal falling arc after Jump / Air-Flip finishes its brief one-shot
    this.playLoop('fall', 0.16, 1.0);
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

  playOnce(state: AnimState, lockDuration = 0.38, timeScale = 1.45, fadeIn = 0.07): void {
    if (this.dead) return;
    const next = this.actions.get(state) ?? this.actions.get('attack1');
    if (!next) return;

    next.enabled = true;
    next.reset();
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

    const clipDur = next.getClip().duration / Math.max(0.2, timeScale);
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
  }

  isLocked(): boolean {
    return this.lockedUntil > 0;
  }
}
