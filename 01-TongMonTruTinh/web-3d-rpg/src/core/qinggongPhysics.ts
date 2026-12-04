export type QinggongMode = 'ground' | 'air' | 'soar' | 'plunge';

export interface QinggongState {
  mode: QinggongMode;
  vy: number;
  jumpCount: number; // 0 = grounded, 1 = Jump, 2 = Double Air-Step, 3 = Triple Air-Flip
  stamina: number; // 0..100 Qinggong spirit energy
  maxStamina: number;
  airTime: number;
  plungeStartHeight: number;
  soarBoostActive: boolean;
}

export interface QinggongStepInput {
  dt: number;
  currentY: number;
  groundY: number;
  isOpenWorld: boolean;
  /** Horizontal desired movement vector (length 0..1) */
  moveLen: number;
  /** Camera pitch in radians: negative = looking UP, positive = looking DOWN */
  cameraPitch: number;
  ascendHeld: boolean; // Space while soaring
  descendHeld: boolean; // Ctrl while soaring
  boostHeld: boolean; // Shift while soaring or sprinting
}

export interface QinggongStepResult {
  nextY: number;
  landed: boolean;
  plungeImpactMultiplier: number; // > 0 if a Plunge Attack just struck the ground!
  soarSpeed: number; // Recommended horizontal speed when soaring
  staminaDepleted: boolean;
}

export const QINGGONG_GRAVITY = 24.5;
export const QINGGONG_JUMP_VY = 10.6;
export const QINGGONG_AIR_STEP_VY = 11.4;
export const QINGGONG_PLUNGE_VY = -31.0;

export function createInitialQinggongState(): QinggongState {
  return {
    mode: 'ground',
    vy: 0,
    jumpCount: 0,
    stamina: 100,
    maxStamina: 100,
    airTime: 0,
    plungeStartHeight: 0,
    soarBoostActive: false,
  };
}

/**
 * Handles pressing [Space]:
 * - On ground -> Jump 1 (vy = 10.6)
 * - In air (jumpCount 1 or 2) -> Đạp Không Khinh Công (Double / Triple Air-Flip!)
 * - In air (jumpCount >= 3) -> Enter full 360° Ngự Phong Soar Flight!
 */
export function triggerJumpOrSoar(
  state: QinggongState
): { action: 'jump1' | 'air_step' | 'start_soar' | 'none' } {
  if (state.mode === 'plunge') return { action: 'none' };

  if (state.mode === 'ground') {
    state.mode = 'air';
    state.vy = QINGGONG_JUMP_VY;
    state.jumpCount = 1;
    state.airTime = 0;
    return { action: 'jump1' };
  }

  if (state.mode === 'air') {
    if (state.jumpCount < 3 && state.stamina >= 6) {
      state.jumpCount += 1;
      state.vy = QINGGONG_AIR_STEP_VY;
      state.stamina = Math.max(0, state.stamina - 6);
      return { action: 'air_step' };
    }
    if (state.stamina >= 10) {
      state.mode = 'soar';
      state.vy = Math.max(2.5, state.vy);
      return { action: 'start_soar' };
    }
  }

  return { action: 'none' };
}

/**
 * Handles pressing [G] (Where Winds Meet instant Đại Khinh Công takeoff / disengage):
 * - If grounded or airborne -> Launches upward into 360° Ngự Phong Soar Flight!
 * - If already soaring -> Smoothly disengages back to controlled descent.
 */
export function toggleQinggongSoar(
  state: QinggongState
): { started: boolean; stopped: boolean } {
  if (state.mode === 'plunge') return { started: false, stopped: false };

  if (state.mode === 'soar') {
    state.mode = 'air';
    state.soarBoostActive = false;
    state.vy = Math.min(state.vy, 1.5);
    return { started: false, stopped: true };
  }

  if (state.stamina < 12) {
    return { started: false, stopped: false };
  }

  state.mode = 'soar';
  state.jumpCount = Math.max(state.jumpCount, 1);
  state.vy = 9.8; // Graceful upward Qinggong launch impulse!
  state.stamina = Math.max(0, state.stamina - 8);
  return { started: true, stopped: false };
}

/**
 * Handles pressing Attack [LMB / J] while high enough above ground (> 2.0m):
 * Initiates a high-speed aerial Plunge Slam (Không Trung Trảm)!
 */
export function triggerAerialPlunge(
  state: QinggongState,
  currentY: number,
  groundY: number
): boolean {
  const heightAboveGround = currentY - groundY;
  if (state.mode === 'ground' || state.mode === 'plunge' || heightAboveGround < 2.0) {
    return false;
  }
  state.mode = 'plunge';
  state.soarBoostActive = false;
  state.plungeStartHeight = heightAboveGround;
  state.vy = QINGGONG_PLUNGE_VY;
  return true;
}

/**
 * Steps vertical Qinggong physics, flight altitude steering, ceiling caps, stamina, and landing!
 */
export function stepQinggongPhysics(
  state: QinggongState,
  input: QinggongStepInput
): QinggongStepResult {
  const { dt, groundY, isOpenWorld } = input;
  const maxCeiling = isOpenWorld ? groundY + 150 : groundY + 7.5;
  let nextY = input.currentY;
  let landed = false;
  let plungeImpactMultiplier = 0;
  let staminaDepleted = false;
  let soarSpeed = 0;

  if (state.mode === 'ground') {
    state.vy = 0;
    state.jumpCount = 0;
    state.airTime = 0;
    state.soarBoostActive = false;
    // Fast stamina regeneration on the ground (slow drain only if sprinting isn't blocking regen)
    state.stamina = Math.min(state.maxStamina, state.stamina + 28 * dt);
    return {
      nextY: groundY,
      landed: false,
      plungeImpactMultiplier: 0,
      soarSpeed: 0,
      staminaDepleted: false,
    };
  }

  state.airTime += dt;

  if (state.mode === 'soar') {
    const boosting = input.boostHeld && input.moveLen > 0.1 && state.stamina > 3;
    state.soarBoostActive = boosting;
    soarSpeed = boosting ? 36.0 : input.moveLen > 0.1 ? 22.0 : 0;

    // Stamina drain tuned for massive 1,600m Genshin-scale zones (~40s cruising, ~24s turbo boost!)
    const drainRate = boosting ? 4.2 : input.moveLen > 0.1 ? 2.4 : 1.4;
    state.stamina = Math.max(0, state.stamina - drainRate * dt);
    if (state.stamina <= 0.05) {
      state.mode = 'air';
      state.soarBoostActive = false;
      staminaDepleted = true;
    } else {
      // Smooth 3D vertical flight control:
      // - Looking UP (cameraPitch < 0) while moving climbs smoothly; looking DOWN dives!
      // - Space ascends, Ctrl descends, otherwise hovers gently!
      let targetVy = 0;
      if (input.ascendHeld) {
        targetVy = 15.5;
      } else if (input.descendHeld) {
        targetVy = -15.5;
      } else if (input.moveLen > 0.1) {
        // Camera pitch negative = looking up -> positive climb!
        const pitchClimb = -Math.sin(input.cameraPitch) * (boosting ? 24.0 : 16.0);
        targetVy = pitchClimb;
      } else {
        targetVy = 0; // Graceful Xianxia mid-air hover!
      }
      const blend = 1 - Math.exp(-8.5 * dt);
      state.vy = state.vy + (targetVy - state.vy) * blend;
    }
  } else if (state.mode === 'plunge') {
    state.vy = Math.max(-42, state.vy - 18 * dt);
  } else {
    // Normal airborne jump / falling arc
    state.vy = Math.max(-28, state.vy - QINGGONG_GRAVITY * dt);
  }

  nextY += state.vy * dt;

  // Enforce clean altitude ceiling (62m above Open Zone terrain, 7.5m inside Dungeons)
  if (nextY > maxCeiling) {
    nextY = maxCeiling;
    if (state.vy > 0) state.vy = 0;
  }

  // Ground touchdown detection
  if (nextY <= groundY + 0.02 && state.vy <= 0.1) {
    if (state.mode === 'plunge') {
      // Damage scales from 1.55x to 2.45x depending on plunge drop height!
      const hBonus = Math.min(0.9, Math.max(0, (state.plungeStartHeight - 2.0) * 0.08));
      plungeImpactMultiplier = 1.55 + hBonus;
    }
    nextY = groundY;
    state.mode = 'ground';
    state.vy = 0;
    state.jumpCount = 0;
    state.airTime = 0;
    state.soarBoostActive = false;
    landed = true;
  }

  return {
    nextY,
    landed,
    plungeImpactMultiplier,
    soarSpeed,
    staminaDepleted,
  };
}
