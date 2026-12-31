export type LiquidStyle = 'water' | 'ice' | 'lava' | 'none';

export type QinggongMode = 'ground' | 'air' | 'soar' | 'plunge' | 'swim' | 'water_run';

export interface QinggongState {
  mode: QinggongMode;
  vy: number;
  jumpCount: number; // 0 = grounded, 1 = Jump, 2 = Double Air-Step, 3 = Triple Air-Flip
  stamina: number; // 0..100 Qinggong spirit energy
  maxStamina: number;
  /** Part of the missing stamina that went into flying; it comes back slowly. */
  flightDebt: number;
  airTime: number;
  plungeStartHeight: number;
  soarBoostActive: boolean;
  /** True when gracefully gliding / slow-falling off a Floating Sky Island or high cliff */
  glideActive: boolean;
  /** Depth of liquid beneath waterLevel at current position (0 when dry) */
  waterDepth: number;
  /** True when standing/walking in shallow water (0.06m..1.05m) */
  isWading: boolean;
  /** Continuous phase driving buoyant bobbing, swim strokes & water-run cadence */
  swimBobPhase: number;
  /** Accumulated seconds sprinting across water surface (Lăng Ba Vi Bộ) */
  waterRunStreak: number;
  /** Internal cooldown between lava burn ticks */
  lavaTickTimer: number;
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
  boostHeld: boolean; // Shift while soaring, sprinting, or Lăng Ba Vi Bộ water-running
  /** World water/liquid plane Y coordinate (e.g. WATER_LEVEL = -1.2) */
  waterLevel?: number;
  /** Liquid surface behavior for the current zone */
  liquidStyle?: LiquidStyle;
  /** 1 when left out; less where the body floats, as on the sea floor. */
  gravityScale?: number;
}

export interface QinggongStepResult {
  nextY: number;
  landed: boolean;
  plungeImpactMultiplier: number; // > 0 if a Plunge Attack just struck solid ground!
  soarSpeed: number; // Recommended horizontal speed when soaring
  staminaDepleted: boolean;
  /** True on the exact frame hero plunges/enters deep water or shallow splash */
  enteredWater: boolean;
  /** True on the exact frame hero climbs back onto dry shore from swimming/water-run */
  exitedWater: boolean;
  /** Normalized 0..1 splash intensity scaled by impact velocity */
  splashStrength: number;
  /** Liquid surface Y coordinate for spawning ripples/splashes */
  waterSurfaceY: number;
  /** True on the exact frame hero activates Lăng Ba Vi Bộ (Thủy Thượng Phiêu) */
  waterRunStarted: boolean;
  /** True when hero is scorched by volcanic magma without Lăng Ba Vi Bộ */
  lavaBurned: boolean;
}

/** Stamina per second on the ground, and for what was spent on flying: empty to full then takes over 8 s. */
export const STAMINA_REGEN = 28;
export const FLIGHT_REGEN = 12;

function spendOnFlight(state: QinggongState, amount: number): void {
  const spent = Math.min(state.stamina, amount);
  state.stamina -= spent;
  state.flightDebt = Math.min(state.maxStamina - state.stamina, state.flightDebt + spent);
}

/** Gives stamina back: at `rate` for ordinary use, never faster than FLIGHT_REGEN for what flying took. */
export function restoreStamina(state: QinggongState, rate: number, dt: number): void {
  const debt = Math.min(state.flightDebt, state.maxStamina - state.stamina);
  const plain = Math.min(state.maxStamina - state.stamina - debt, rate * dt);
  const owed = Math.min(debt, Math.min(rate, FLIGHT_REGEN) * dt);
  state.stamina = Math.min(state.maxStamina, state.stamina + plain + owed);
  state.flightDebt = debt - owed;
}

export const QINGGONG_GRAVITY = 24.5;
export const QINGGONG_JUMP_VY = 10.6;
export const QINGGONG_AIR_STEP_VY = 11.4;
export const QINGGONG_WATER_LEAP_VY = 11.6;
export const QINGGONG_PLUNGE_VY = -31.0;

/** Water depth thresholds (meters below water surface) */
export const WATER_WADE_DEPTH = 0.08;
export const WATER_SWIM_ENTER_DEPTH = 1.05;
export const WATER_SWIM_EXIT_DEPTH = 0.88;
/** Chest-deep swim offset beneath water surface (for ~1.72m tall hero) */
export const WATER_SWIM_FLOAT_OFFSET = 1.12;
/** Water-run (Lăng Ba Vi Bộ) skim offset above water surface */
export const WATER_RUN_SURFACE_OFFSET = 0.04;

export function createInitialQinggongState(): QinggongState {
  return {
    mode: 'ground',
    vy: 0,
    jumpCount: 0,
    stamina: 100,
    maxStamina: 100,
    flightDebt: 0,
    airTime: 0,
    plungeStartHeight: 0,
    soarBoostActive: false,
    glideActive: false,
    waterDepth: 0,
    isWading: false,
    swimBobPhase: 0,
    waterRunStreak: 0,
    lavaTickTimer: 0,
  };
}

/**
 * Handles pressing [Space]:
 * - On ground -> Jump 1 (vy = 10.6)
 * - In swim / water_run -> Thủy Thượng Đằng Không (Water-Surface Qinggong Leap, vy = 11.6!)
 * - In air (jumpCount 1 or 2) -> Đạp Không Khinh Công (Double / Triple Air-Flip!)
 * - In air (jumpCount >= 3) -> Enter full 360° Ngự Phong Soar Flight!
 */
export function triggerJumpOrSoar(
  state: QinggongState,
  mayFly = true
): { action: 'jump1' | 'water_leap' | 'air_step' | 'start_soar' | 'no_flight' | 'none' } {
  if (state.mode === 'plunge') return { action: 'none' };

  if (state.mode === 'swim' || state.mode === 'water_run') {
    state.mode = 'air';
    state.vy = QINGGONG_WATER_LEAP_VY;
    state.jumpCount = 1;
    state.airTime = 0;
    state.glideActive = false;
    state.waterRunStreak = 0;
    state.isWading = false;
    return { action: 'water_leap' };
  }

  if (state.mode === 'ground') {
    state.mode = 'air';
    state.vy = QINGGONG_JUMP_VY;
    state.jumpCount = 1;
    state.airTime = 0;
    state.glideActive = false;
    state.isWading = false;
    return { action: 'jump1' };
  }

  if (state.mode === 'air') {
    if (state.jumpCount < 3 && state.stamina >= 6) {
      state.jumpCount += 1;
      state.vy = QINGGONG_AIR_STEP_VY;
      state.glideActive = false;
      state.stamina = Math.max(0, state.stamina - 6);
      return { action: 'air_step' };
    }
    if (!mayFly) return { action: 'no_flight' };
    if (state.stamina >= 10) {
      state.mode = 'soar';
      state.glideActive = false;
      state.vy = Math.max(2.5, state.vy);
      return { action: 'start_soar' };
    }
  }

  return { action: 'none' };
}

/**
 * Handles pressing [G] (Where Winds Meet instant Đại Khinh Công takeoff / disengage):
 * - If grounded, swimming, water-running, or airborne -> Launches upward into 360° Ngự Phong Soar Flight!
 * - If already soaring -> Smoothly disengages back to controlled descent.
 */
export function toggleQinggongSoar(
  state: QinggongState
): { started: boolean; stopped: boolean } {
  if (state.mode === 'plunge') return { started: false, stopped: false };

  if (state.mode === 'soar') {
    state.mode = 'air';
    state.soarBoostActive = false;
    state.glideActive = false;
    state.vy = Math.min(state.vy, 1.5);
    return { started: false, stopped: true };
  }

  if (state.stamina < 12) {
    return { started: false, stopped: false };
  }

  state.mode = 'soar';
  state.jumpCount = Math.max(state.jumpCount, 1);
  state.vy = 10.4; // Graceful upward Qinggong launch impulse (also bursts cleanly out of water!)
  spendOnFlight(state, 8);
  state.glideActive = false;
  state.waterRunStreak = 0;
  state.isWading = false;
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
  if (
    state.mode === 'ground' ||
    state.mode === 'plunge' ||
    state.mode === 'swim' ||
    state.mode === 'water_run' ||
    heightAboveGround < 2.0
  ) {
    return false;
  }
  state.mode = 'plunge';
  state.soarBoostActive = false;
  state.plungeStartHeight = heightAboveGround;
  state.vy = QINGGONG_PLUNGE_VY;
  return true;
}

/**
 * Steps vertical Qinggong physics, flight altitude steering, water buoyancy, swimming,
 * Wuxia Lăng Ba Vi Bộ (Thủy Thượng Phiêu water-running), frozen ice & volcanic magma!
 */
export function stepQinggongPhysics(
  state: QinggongState,
  input: QinggongStepInput
): QinggongStepResult {
  const { dt, isOpenWorld } = input;
  const liquidStyle: LiquidStyle = input.liquidStyle ?? 'none';
  const hasLiquid = liquidStyle !== 'none' && input.waterLevel !== undefined;
  const waterSurfaceY = input.waterLevel ?? -9999;

  // Frozen rivers in Snow Peaks act as solid walkable glacial ice!
  const rawGroundY = input.groundY;
  const effectiveGroundY =
    hasLiquid && liquidStyle === 'ice' ? Math.max(rawGroundY, waterSurfaceY) : rawGroundY;

  const isLiquidFluid = hasLiquid && (liquidStyle === 'water' || liquidStyle === 'lava');
  const depth = isLiquidFluid ? Math.max(0, waterSurfaceY - rawGroundY) : 0;
  state.waterDepth = depth;
  state.lavaTickTimer = Math.max(0, state.lavaTickTimer - dt);

  const maxCeiling = isOpenWorld ? effectiveGroundY + 150 : effectiveGroundY + 7.5;
  let nextY = input.currentY;
  let landed = false;
  let plungeImpactMultiplier = 0;
  let staminaDepleted = false;
  let soarSpeed = 0;
  let enteredWater = false;
  let exitedWater = false;
  let splashStrength = 0;
  let waterRunStarted = false;
  let lavaBurned = false;

  const canWaterRun =
    isLiquidFluid &&
    depth >= WATER_WADE_DEPTH &&
    input.boostHeld &&
    input.moveLen > 0.12 &&
    state.stamina >= (state.mode === 'water_run' ? 0.5 : 10);

  // =========================================================================
  // 1. LĂNG BA VI BỘ — THỦY THƯỢNG PHIÊU (WATER-RUNNING ON SURFACE!)
  // =========================================================================
  if (state.mode === 'water_run') {
    state.isWading = false;
    state.jumpCount = 0;
    state.airTime = 0;
    state.soarBoostActive = false;

    if (!isLiquidFluid || depth < WATER_WADE_DEPTH) {
      // Seamlessly ran onto dry bank!
      state.mode = 'ground';
      state.vy = 0;
      state.waterRunStreak = 0;
      exitedWater = true;
      nextY = effectiveGroundY;
    } else if (!input.boostHeld || input.moveLen <= 0.12 || state.stamina <= 0.5) {
      const ranOut = state.stamina <= 0.5;
      staminaDepleted = ranOut;
      state.waterRunStreak = 0;
      if (liquidStyle === 'water' && depth >= WATER_SWIM_ENTER_DEPTH) {
        // Gracefully drop from water-run into swimming!
        state.mode = 'swim';
        state.vy = -2.2;
        enteredWater = true;
        splashStrength = 0.55;
        nextY = waterSurfaceY - WATER_SWIM_FLOAT_OFFSET * 0.65;
      } else {
        state.mode = 'ground';
        state.vy = 0;
        state.isWading = depth >= WATER_WADE_DEPTH;
        nextY = effectiveGroundY;
      }
    } else {
      // Skim smoothly across the liquid surface with buoyant spring + rhythmic stride bob!
      state.swimBobPhase += dt * 11.0;
      state.waterRunStreak += dt;
      state.stamina = Math.max(0, state.stamina - 8.5 * dt);
      const targetSurfaceY =
        waterSurfaceY + WATER_RUN_SURFACE_OFFSET + Math.sin(state.swimBobPhase) * 0.025;
      const blend = 1 - Math.exp(-18 * dt);
      nextY = input.currentY + (targetSurfaceY - input.currentY) * blend;
      state.vy = 0;
    }

    return {
      nextY,
      landed,
      plungeImpactMultiplier,
      soarSpeed,
      staminaDepleted,
      enteredWater,
      exitedWater,
      splashStrength,
      waterSurfaceY,
      waterRunStarted,
      lavaBurned,
    };
  }

  // =========================================================================
  // 2. SWIMMING / TREADING DEEP WATER (BUOYANCY PHYSICS!)
  // =========================================================================
  if (state.mode === 'swim') {
    state.isWading = false;
    state.jumpCount = 0;
    state.airTime = 0;
    state.soarBoostActive = false;
    state.waterRunStreak = 0;

    if (!isLiquidFluid || liquidStyle !== 'water' || depth < WATER_SWIM_EXIT_DEPTH) {
      // Climbed out onto shallow bank / dry shore!
      state.mode = 'ground';
      state.vy = 0;
      state.isWading = isLiquidFluid && depth >= WATER_WADE_DEPTH;
      exitedWater = true;
      nextY = effectiveGroundY;
    } else if (input.boostHeld && input.moveLen > 0.15 && state.stamina >= 12) {
      // Burst upward out of swimming straight into Lăng Ba Vi Bộ (Thủy Thượng Phiêu)!
      state.mode = 'water_run';
      state.vy = 0;
      state.stamina = Math.max(0, state.stamina - 4);
      waterRunStarted = true;
      splashStrength = 0.72;
      nextY = waterSurfaceY + WATER_RUN_SURFACE_OFFSET;
    } else {
      // Buoyant spring back toward waterline:
      // - Treading upright (idle): chest-deep at waterSurfaceY - 1.12 (head & shoulders cleanly above water)
      // - Swimming forward (53° horizontal pitch around foot pivot): waterSurfaceY - 0.68 (head, back & stroking arms cleanly at waterline!)
      const isMoving = input.moveLen > 0.1;
      state.swimBobPhase += dt * (isMoving ? 6.4 : 2.6);
      const bobAmp = isMoving ? 0.04 : 0.05;
      const depthOffset = isMoving ? 0.68 : WATER_SWIM_FLOAT_OFFSET;
      const targetSwimY = Math.max(
        rawGroundY + 0.05,
        waterSurfaceY - depthOffset + Math.sin(state.swimBobPhase) * bobAmp
      );

      // Spring-damper buoyancy so high falls dip under water and bob right back up!
      const springAccel = (targetSwimY - input.currentY) * 26.0 - state.vy * 6.5;
      state.vy += springAccel * dt;
      nextY = Math.max(rawGroundY + 0.02, input.currentY + state.vy * dt);

      // Treading water regenerates stamina gently; normal swimming keeps stamina steady
      const regen = isMoving ? 2.5 : 8.5;
      restoreStamina(state, regen, dt);
    }

    return {
      nextY,
      landed,
      plungeImpactMultiplier,
      soarSpeed,
      staminaDepleted,
      enteredWater,
      exitedWater,
      splashStrength,
      waterSurfaceY,
      waterRunStarted,
      lavaBurned,
    };
  }

  // =========================================================================
  // 3. GROUNDED (DRY LAND OR SHALLOW WADING)
  // =========================================================================
  if (state.mode === 'ground') {
    // Stepping off a Floating Sky Island, cliff, bridge, or tall rock (> 0.72m drop):
    // NEVER snap instantaneously to the ground below! Transition smoothly into graceful airborne descent / feather-glide!
    const ledgeDrop = input.currentY - effectiveGroundY;
    if (ledgeDrop > 0.72) {
      state.mode = 'air';
      state.isWading = false;
      state.jumpCount = 1;
      state.airTime = 0;
      state.soarBoostActive = false;
      state.waterRunStreak = 0;
      state.vy = -1.1;
      state.glideActive = ledgeDrop >= 3.2;
    }
  }

  if (state.mode === 'ground') {
    state.vy = 0;
    state.jumpCount = 0;
    state.airTime = 0;
    state.soarBoostActive = false;
    state.glideActive = false;
    state.waterRunStreak = 0;

    // Activating Lăng Ba Vi Bộ directly from shallow wading / shore sprint!
    if (canWaterRun && depth >= 0.25) {
      state.mode = 'water_run';
      state.isWading = false;
      waterRunStarted = true;
      splashStrength = 0.5;
      nextY = waterSurfaceY + WATER_RUN_SURFACE_OFFSET;
      return {
        nextY,
        landed: false,
        plungeImpactMultiplier: 0,
        soarSpeed: 0,
        staminaDepleted: false,
        enteredWater: false,
        exitedWater: false,
        splashStrength,
        waterSurfaceY,
        waterRunStarted,
        lavaBurned: false,
      };
    }

    // Walking straight into deep water -> smooth transition into swimming!
    if (liquidStyle === 'water' && depth >= WATER_SWIM_ENTER_DEPTH) {
      state.mode = 'swim';
      state.isWading = false;
      state.vy = -1.2;
      enteredWater = true;
      splashStrength = 0.42;
      nextY = Math.max(rawGroundY, waterSurfaceY - WATER_SWIM_FLOAT_OFFSET);
      return {
        nextY,
        landed: false,
        plungeImpactMultiplier: 0,
        soarSpeed: 0,
        staminaDepleted: false,
        enteredWater,
        exitedWater: false,
        splashStrength,
        waterSurfaceY,
        waterRunStarted: false,
        lavaBurned: false,
      };
    }

    // Volcanic magma burn when wading/stepping in lava without Lăng Ba Vi Bộ
    if (liquidStyle === 'lava' && depth >= 0.16 && state.lavaTickTimer <= 0) {
      lavaBurned = true;
      state.lavaTickTimer = 0.85;
    }

    const wasWading = state.isWading;
    state.isWading = liquidStyle === 'water' && depth >= WATER_WADE_DEPTH;
    if (!wasWading && state.isWading) {
      enteredWater = true;
      splashStrength = 0.28;
    } else if (wasWading && !state.isWading) {
      exitedWater = true;
    }

    restoreStamina(state, STAMINA_REGEN, dt);
    return {
      nextY: effectiveGroundY,
      landed: false,
      plungeImpactMultiplier: 0,
      soarSpeed: 0,
      staminaDepleted: false,
      enteredWater,
      exitedWater,
      splashStrength,
      waterSurfaceY,
      waterRunStarted: false,
      lavaBurned,
    };
  }

  // =========================================================================
  // 4. AIRBORNE (JUMP / AIR-STEP / SOAR / PLUNGE)
  // =========================================================================
  state.isWading = false;
  state.airTime += dt;

  if (state.mode === 'soar') {
    const boosting = input.boostHeld && input.moveLen > 0.1 && state.stamina > 3;
    state.soarBoostActive = boosting;
    soarSpeed = boosting ? 36.0 : input.moveLen > 0.1 ? 22.0 : 0;

    // Stamina drain tuned for massive 2,000m Genshin-scale zones (~40s cruising, ~24s turbo boost!)
    const drainRate = boosting ? 4.2 : input.moveLen > 0.1 ? 2.4 : 1.4;
    spendOnFlight(state, drainRate * dt);
    if (state.stamina <= 0.05) {
      state.mode = 'air';
      state.soarBoostActive = false;
      staminaDepleted = true;
    } else {
      let targetVy = 0;
      if (input.ascendHeld) {
        targetVy = 15.5;
      } else if (input.descendHeld) {
        targetVy = -15.5;
      } else if (input.moveLen > 0.1) {
        const pitchClimb = -Math.sin(input.cameraPitch) * (boosting ? 24.0 : 16.0);
        targetVy = pitchClimb;
      } else {
        targetVy = 0;
      }
      const blend = 1 - Math.exp(-8.5 * dt);
      state.vy = state.vy + (targetVy - state.vy) * blend;
    }
  } else if (state.mode === 'plunge') {
    state.glideActive = false;
    state.vy = Math.max(-42, state.vy - 18 * dt);
  } else {
    // Normal airborne jump / falling arc + graceful Xianxia Feather-Glide when descending off Sky Islands/cliffs or holding Space!
    const heightAboveFloor = input.currentY - effectiveGroundY;
    const wantsGlide =
      !input.descendHeld &&
      state.vy <= 0.05 &&
      (state.glideActive || (input.ascendHeld && heightAboveFloor > 1.8));
    if (wantsGlide) {
      state.glideActive = true;
      state.vy = Math.max(-4.8, state.vy - 7.5 * dt);
    } else {
      state.glideActive = false;
      const g = input.descendHeld ? 36.0 : QINGGONG_GRAVITY * (input.gravityScale ?? 1);
      state.vy = Math.max(input.descendHeld ? -34 : -26, state.vy - g * dt);
    }
  }

  nextY += state.vy * dt;

  if (nextY > maxCeiling) {
    nextY = maxCeiling;
    if (state.vy > 0) state.vy = 0;
  }

  // Falling / Diving onto Water or Lava Surface!
  if (isLiquidFluid && depth >= WATER_WADE_DEPTH && state.vy <= 0.1) {
    // A) Wuxia Thủy Thượng Phiêu catch: holding Shift + moving catches cleanly right on the water surface!
    if (canWaterRun && nextY <= waterSurfaceY + WATER_RUN_SURFACE_OFFSET + 0.12 && state.mode !== 'plunge') {
      state.mode = 'water_run';
      state.vy = 0;
      state.jumpCount = 0;
      state.airTime = 0;
      state.soarBoostActive = false;
      nextY = waterSurfaceY + WATER_RUN_SURFACE_OFFSET;
      waterRunStarted = true;
      splashStrength = Math.min(1, Math.max(0.45, Math.abs(state.vy) / 14 + 0.35));
      return {
        nextY,
        landed: false,
        plungeImpactMultiplier: 0,
        soarSpeed: 0,
        staminaDepleted,
        enteredWater: false,
        exitedWater: false,
        splashStrength,
        waterSurfaceY,
        waterRunStarted,
        lavaBurned: false,
      };
    }

    // B) Plunging / Falling into Deep Water -> Dramatic Splash + Buoyant Submerge -> Swim!
    if (liquidStyle === 'water' && depth >= WATER_SWIM_ENTER_DEPTH) {
      const impactSpeed = Math.abs(state.vy);
      if (nextY <= waterSurfaceY - WATER_SWIM_FLOAT_OFFSET * 0.45) {
        enteredWater = true;
        splashStrength = Math.min(1, Math.max(0.35, impactSpeed / 18));
        // Damp downward plunge into buoyant dip that springs back up to swim level!
        state.vy = -Math.min(5.8, impactSpeed * 0.35);
        state.mode = 'swim';
        state.jumpCount = 0;
        state.airTime = 0;
        state.soarBoostActive = false;
        nextY = Math.max(rawGroundY + 0.05, waterSurfaceY - WATER_SWIM_FLOAT_OFFSET * 0.9);
        return {
          nextY,
          landed: false,
          plungeImpactMultiplier: 0,
          soarSpeed: 0,
          staminaDepleted,
          enteredWater,
          exitedWater: false,
          splashStrength,
          waterSurfaceY,
          waterRunStarted: false,
          lavaBurned: false,
        };
      }
    }
  }

  // Solid Ground / Shallow Bed / Frozen Ice touchdown detection
  if (nextY <= effectiveGroundY + 0.02 && state.vy <= 0.1) {
    const impactSpeed = Math.abs(state.vy);
    if (state.mode === 'plunge') {
      const hBonus = Math.min(0.9, Math.max(0, (state.plungeStartHeight - 2.0) * 0.08));
      plungeImpactMultiplier = 1.55 + hBonus;
    }
    nextY = effectiveGroundY;
    state.mode = 'ground';
    state.vy = 0;
    state.jumpCount = 0;
    state.airTime = 0;
    state.soarBoostActive = false;
    state.glideActive = false;
    state.isWading = liquidStyle === 'water' && depth >= WATER_WADE_DEPTH;
    landed = true;
    if (state.isWading) {
      enteredWater = true;
      splashStrength = Math.min(1, Math.max(0.32, impactSpeed / 16));
    }
    if (liquidStyle === 'lava' && depth >= 0.16) {
      lavaBurned = true;
      state.lavaTickTimer = 0.85;
    }
  }

  return {
    nextY,
    landed,
    plungeImpactMultiplier,
    soarSpeed,
    staminaDepleted,
    enteredWater,
    exitedWater,
    splashStrength,
    waterSurfaceY,
    waterRunStarted,
    lavaBurned,
  };
}
