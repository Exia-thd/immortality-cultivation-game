import * as THREE from 'three';
import { raycastColliders2D } from '../core/collision';
import { BoxCollider2D } from '../core/types';
import { OcclusionManager } from './occlusionManager';

export type CameraSensitivityPreset = 'low' | 'medium' | 'high';
export type CameraControlMode = 'auto_lock' | 'rmb_orbit';

export const CAMERA_SENSITIVITY_MULT: Record<CameraSensitivityPreset, number> = {
  low: 0.65,
  medium: 1.0,
  high: 1.45,
};

/**
 * Filters out notorious browser/Windows Pointer-Lock first-frame movement spikes
 * (e.g., ±800px jumps on lock/unlock) while preserving crisp 1:1 mouse motion.
 */
export function filterPointerDelta(dx: number, dy: number, maxDelta = 180): { dx: number; dy: number } {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { dx: 0, dy: 0 };
  if (Math.abs(dx) > maxDelta || Math.abs(dy) > maxDelta) return { dx: 0, dy: 0 };
  return { dx, dy };
}

export interface OrbitCameraInput {
  pivot: THREE.Vector3;
  yaw: number;
  pitch: number;
  distance: number;
  shoulderOffset: number;
  groundHeightFn?: (x: number, z: number) => number;
  minGroundClearance?: number;
}

/**
 * Pure, testable AAA Over-The-Shoulder orbit camera transform (Naraka: Bladepoint / Wukong style):
 * - Allows looking up (-0.35 rad / -20°) to down (+1.18 rad / +68°)
 * - Applies right-shoulder lateral framing offset so the heroine never blocks the crosshair target
 * - Prevents camera from ever sinking beneath rolling 3D hills via multi-sample ground clamping
 */
export function computeOrbitCameraTransform(input: OrbitCameraInput): {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  clampedDistance: number;
} {
  const pitch = THREE.MathUtils.clamp(input.pitch, -0.35, 1.18);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Right vector perpendicular to camera forward (-sin(yaw), 0, -cos(yaw))
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);

  // Back vector pointing from pivot toward camera
  const backX = Math.sin(input.yaw);
  const backZ = Math.cos(input.yaw);

  let effectiveDist = input.distance;
  const clearance = input.minGroundClearance ?? 0.58;

  // Multi-sample terrain slope check along the spring-arm so steep hillsides behind the hero
  // gently shorten the arm & lift camera smoothly above the ridge!
  if (input.groundHeightFn) {
    for (const frac of [0.45, 0.75, 1.0]) {
      const sampleDist = effectiveDist * frac;
      const sx = input.pivot.x + rightX * input.shoulderOffset * frac + backX * cosP * sampleDist;
      const sz = input.pivot.z + rightZ * input.shoulderOffset * frac + backZ * cosP * sampleDist;
      const sy = input.pivot.y + sinP * sampleDist;
      const groundY = input.groundHeightFn(sx, sz);
      if (sy < groundY + clearance && frac < 1.0 && sinP < 0.25) {
        // Pull arm slightly inward if a tall hill sits directly behind the player
        effectiveDist = Math.max(2.6, effectiveDist * 0.86);
      }
    }
  }

  const camX = input.pivot.x + rightX * input.shoulderOffset + backX * cosP * effectiveDist;
  const camZ = input.pivot.z + rightZ * input.shoulderOffset + backZ * cosP * effectiveDist;
  let camY = input.pivot.y + sinP * effectiveDist;

  if (input.groundHeightFn) {
    const camGround = input.groundHeightFn(camX, camZ);
    if (camY < camGround + clearance) {
      camY = camGround + clearance;
    }
  }

  const lookAt = new THREE.Vector3(
    input.pivot.x + rightX * input.shoulderOffset * 0.75,
    input.pivot.y + 0.06,
    input.pivot.z + rightZ * input.shoulderOffset * 0.75
  );

  return {
    position: new THREE.Vector3(camX, camY, camZ),
    lookAt,
    clampedDistance: effectiveDist,
  };
}

/**
 * AAA Third-Person Action Camera Rig inspired by Naraka: Bladepoint / Black Myth: Wukong:
 * - Instant 1:1 Pointer-Lock 360° free orbit (click canvas to lock, Alt/Esc to free cursor)
 * - Right-click drag fallback whenever cursor is unlocked
 * - Decoupled damped pivot follow (zero mouse-lag!) + soft terrain Y smoothing
 * - Over-the-shoulder right offset + full look-up (-20°) to look-down (+68°) range
 * - Dual anti-clipping (2D wall spring-arm + 3D Open-World terrain elevation clamp) + see-through OcclusionManager
 * - Smooth Combat Target Lock-On framing (MMB / V) + dynamic sprint/dash FOV
 */
export class ThirdPersonCameraRig {
  yaw = 0; // 0 looks along -Z (North)
  pitch = 0.22; // Natural cinematic ~12.5° action horizon angle (Naraka style!)
  targetDistance = 5.6;
  distance = 5.6;
  sensitivity: CameraSensitivityPreset = 'medium';
  controlMode: CameraControlMode = 'auto_lock';
  invertY = false;

  private effectiveDistance = 5.6;
  private shoulderOffset = 0.42;
  private shakeIntensity = 0;
  private targetFov = 58;
  private cinematicZoomTimer = 0;
  private cinematicFovDelta = 0;
  private cinematicDistDelta = 0;
  private readonly pivotPos = new THREE.Vector3(0, 1.52, 5);
  private readonly currentPos = new THREE.Vector3(0, 3.2, 10.6);
  private readonly currentLook = new THREE.Vector3(0, 1.56, 5);
  private readonly lookAhead = new THREE.Vector3();
  private readonly occlusion = new OcclusionManager();
  private groundHeightFn: (x: number, z: number) => number = () => 0;
  private lockTargetPos: THREE.Vector3 | null = null;
  private lockChangeCb: ((locked: boolean) => void) | null = null;
  private allowLock = false;
  private dragging = false;
  private lmbFallbackDragging = false;
  private pendingRelock = false;
  private userManuallyUnlocked = false;
  private lastUnlockTime = 0;
  private rmbDownTime = 0;
  private rmbDragDist = 0;
  private lastX = 0;
  private lastY = 0;

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly canvas: HTMLCanvasElement) {
    this.camera.fov = this.targetFov;
    this.camera.updateProjectionMatrix();
    this.bindEvents();
  }

  private bindEvents(): void {
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      const locked = this.isLocked();
      if (locked) {
        this.dragging = false;
        this.lmbFallbackDragging = false;
        this.pendingRelock = false;
        this.userManuallyUnlocked = false;
        this.canvas.classList.remove('canvas-dragging');
      } else {
        this.lastUnlockTime = performance.now();
        if (this.allowLock && this.controlMode === 'auto_lock' && !this.userManuallyUnlocked) {
          // Lost lock due to Alt+Tab, second monitor, or OS interruption -> auto-relock on next key/click!
          this.pendingRelock = true;
        }
      }
      this.lockChangeCb?.(locked);
    });

    document.addEventListener('pointerlockerror', () => {
      if (this.allowLock && this.controlMode === 'auto_lock') {
        this.pendingRelock = true;
      }
    });

    window.addEventListener('blur', () => {
      this.dragging = false;
      this.lmbFallbackDragging = false;
      this.canvas.classList.remove('canvas-dragging');
      if (this.allowLock && this.controlMode === 'auto_lock') {
        this.userManuallyUnlocked = false;
        this.pendingRelock = true;
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 2 && (!this.isLocked() || this.controlMode === 'rmb_orbit')) {
        this.dragging = true;
        this.rmbDownTime = performance.now();
        this.rmbDragDist = 0;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.canvas.classList.add('canvas-dragging');
      } else if (
        e.button === 0 &&
        this.allowLock &&
        this.controlMode === 'auto_lock' &&
        !this.isLocked() &&
        performance.now() - this.lastUnlockTime < 1400
      ) {
        // Inside Chromium's 1.25s post-Esc cooldown: allow smooth drag fallback immediately!
        this.lmbFallbackDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        this.dragging = false;
        this.canvas.classList.remove('canvas-dragging');
      } else if (e.button === 0) {
        this.lmbFallbackDragging = false;
      }
    });

    window.addEventListener('mousemove', (e) => {
      const mult = CAMERA_SENSITIVITY_MULT[this.sensitivity];
      const ySign = this.invertY ? -1 : 1;

      if (this.isLocked()) {
        const { dx, dy } = filterPointerDelta(e.movementX, e.movementY);
        if (dx === 0 && dy === 0) return;
        this.yaw -= dx * 0.0024 * mult;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0019 * mult * ySign, -0.35, 1.18);
      } else if (this.dragging || this.lmbFallbackDragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (this.dragging) {
          this.rmbDragDist += Math.hypot(dx, dy);
        }
        this.yaw -= dx * 0.0044 * mult;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0036 * mult * ySign, -0.35, 1.18);
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.allowLock) return;
        this.targetDistance = THREE.MathUtils.clamp(this.targetDistance + e.deltaY * 0.0045, 3.2, 11.5);
      },
      { passive: true }
    );
  }

  /** Cinematic punch-in zoom for Execution Finishers ([E] Trảm Sát) & Parry Assists! */
  triggerCinematicZoom(duration = 0.52, fovDelta = -10, distDelta = -1.6): void {
    this.cinematicZoomTimer = Math.max(this.cinematicZoomTimer, duration);
    this.cinematicFovDelta = fovDelta;
    this.cinematicDistDelta = distDelta;
  }

  setAllowPointerLock(allow: boolean): void {
    this.allowLock = allow;
    if (!allow) {
      this.pendingRelock = false;
      if (this.isLocked()) {
        this.exitLock(true);
      }
    } else if (this.controlMode === 'auto_lock') {
      this.pendingRelock = true;
    }
  }

  setControlMode(mode: CameraControlMode): void {
    this.controlMode = mode;
    if (mode === 'rmb_orbit') {
      this.pendingRelock = false;
      this.userManuallyUnlocked = true;
      this.exitLock(true);
    } else if (this.allowLock) {
      this.userManuallyUnlocked = false;
      this.pendingRelock = true;
    }
  }

  toggleControlMode(): CameraControlMode {
    const next: CameraControlMode = this.controlMode === 'auto_lock' ? 'rmb_orbit' : 'auto_lock';
    this.setControlMode(next);
    return next;
  }

  isPendingRelock(): boolean {
    return this.pendingRelock;
  }

  markPendingRelock(): void {
    if (this.allowLock && this.controlMode === 'auto_lock') {
      this.userManuallyUnlocked = false;
      this.pendingRelock = true;
    }
  }

  /** Called on gameplay keydown (WASD/Space/Skills) or modal close — re-acquires Pointer Lock seamlessly! */
  tryAutoRelock(): boolean {
    if (!this.allowLock || this.controlMode !== 'auto_lock' || this.isLocked() || !this.pendingRelock) {
      return false;
    }
    this.requestLock();
    return true;
  }

  /** True if the user dragged RMB enough to count as camera orbit rather than a quick Dodge tap */
  wasRmbDragged(): boolean {
    return this.rmbDragDist > 7 || performance.now() - this.rmbDownTime > 210;
  }

  onPointerLockChange(cb: (locked: boolean) => void): void {
    this.lockChangeCb = cb;
  }

  isLocked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  requestLock(): void {
    if (!this.allowLock || this.controlMode !== 'auto_lock' || this.isLocked()) return;
    this.userManuallyUnlocked = false;
    try {
      const maybePromise = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Keep pendingRelock armed so next keypress/click succeeds cleanly after Chromium's 1.25s cooldown
          this.pendingRelock = true;
        });
      }
    } catch {
      this.pendingRelock = true;
    }
  }

  exitLock(manual = false): void {
    this.dragging = false;
    this.lmbFallbackDragging = false;
    this.canvas.classList.remove('canvas-dragging');
    this.userManuallyUnlocked = manual;
    if (manual) this.pendingRelock = false;
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
  }

  setSensitivity(preset: CameraSensitivityPreset): void {
    this.sensitivity = preset;
  }

  cycleSensitivity(): CameraSensitivityPreset {
    const order: CameraSensitivityPreset[] = ['low', 'medium', 'high'];
    this.sensitivity = order[(order.indexOf(this.sensitivity) + 1) % order.length];
    return this.sensitivity;
  }

  setGroundHeightFn(fn: (x: number, z: number) => number): void {
    this.groundHeightFn = fn;
  }

  setLockTarget(pos: THREE.Vector3 | null): void {
    this.lockTargetPos = pos;
  }

  recenterBehind(playerYaw: number): void {
    // Player faces (+sin(playerYaw), +cos(playerYaw)); camera looks along (-sin(camYaw), -cos(camYaw))
    this.yaw = playerYaw + Math.PI;
    this.pitch = 0.22;
  }

  setOccluders(roots: readonly THREE.Object3D[]): void {
    this.occlusion.setOccluders(roots);
  }

  clearOccluders(): void {
    this.occlusion.clear();
  }

  /** Lowered when the player asks for less shaking. */
  shakeScale = 1;

  addShake(amount: number): void {
    this.shakeIntensity = Math.min(0.65, Math.max(this.shakeIntensity, amount * this.shakeScale));
  }

  setBoostFov(active: boolean): void {
    this.targetFov = active ? 66 : 58;
  }

  /** Dramatic Genshin-style camera FOV tightening while holding Charged Skill (58° -> 49°) */
  setChargeZoom(ratio: number): void {
    this.targetFov = 58 - THREE.MathUtils.clamp(ratio, 0, 1) * 9;
  }

  snapTo(target: THREE.Vector3): void {
    this.lookAhead.set(0, 0, 0);
    this.distance = this.targetDistance;
    this.effectiveDistance = this.distance;
    this.pivotPos.set(target.x, target.y + 1.5, target.z);

    const xform = computeOrbitCameraTransform({
      pivot: this.pivotPos,
      yaw: this.yaw,
      pitch: this.pitch,
      distance: this.effectiveDistance,
      shoulderOffset: this.shoulderOffset,
      groundHeightFn: this.groundHeightFn,
    });
    this.currentPos.copy(xform.position);
    this.currentLook.copy(xform.lookAt);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  update(
    target: THREE.Vector3,
    dt: number,
    velocity?: THREE.Vector3,
    colliders?: readonly BoxCollider2D[]
  ): void {
    // 1. Smoothly zoom wheel distance
    this.distance = THREE.MathUtils.lerp(this.distance, this.targetDistance, 1 - Math.exp(-12 * dt));

    // 2. Smooth Target Lock-On auto-framing (Naraka / Wukong / Sekiro style)
    if (this.lockTargetPos) {
      const toEnemyX = this.lockTargetPos.x - target.x;
      const toEnemyZ = this.lockTargetPos.z - target.z;
      const horizDist = Math.hypot(toEnemyX, toEnemyZ);
      if (horizDist > 0.4) {
        // Camera forward is (-sin(yaw), -cos(yaw)), so desired yaw = atan2(-dx, -dz)
        const desiredYaw = Math.atan2(-toEnemyX, -toEnemyZ);
        let diffYaw = desiredYaw - this.yaw;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        this.yaw += diffYaw * (1 - Math.exp(-7.5 * dt));

        const dy = this.lockTargetPos.y + 1.15 - (target.y + 1.5);
        const desiredPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(3, horizDist)) + 0.16, -0.1, 0.55);
        this.pitch = THREE.MathUtils.lerp(this.pitch, desiredPitch, 1 - Math.exp(-6 * dt));
      }
    }

    // 3. Subtle movement look-ahead (kept small so aiming feels rock-solid)
    if (velocity && !this.lockTargetPos) {
      const desiredAheadX = THREE.MathUtils.clamp(velocity.x * 0.06, -0.55, 0.55);
      const desiredAheadZ = THREE.MathUtils.clamp(velocity.z * 0.06, -0.55, 0.55);
      const aheadAlpha = 1 - Math.exp(-6 * dt);
      this.lookAhead.x = THREE.MathUtils.lerp(this.lookAhead.x, desiredAheadX, aheadAlpha);
      this.lookAhead.z = THREE.MathUtils.lerp(this.lookAhead.z, desiredAheadZ, aheadAlpha);
    } else {
      const decay = 1 - Math.exp(-8 * dt);
      this.lookAhead.x = THREE.MathUtils.lerp(this.lookAhead.x, 0, decay);
      this.lookAhead.z = THREE.MathUtils.lerp(this.lookAhead.z, 0, decay);
    }

    // 4. Decoupled Pivot Follow (fast XZ follow, extra-smooth Y over hills -> ZERO mouse lag!)
    const xzAlpha = 1 - Math.exp(-16 * dt);
    const yAlpha = 1 - Math.exp(-10.5 * dt);
    this.pivotPos.x = THREE.MathUtils.lerp(this.pivotPos.x, target.x + this.lookAhead.x, xzAlpha);
    this.pivotPos.z = THREE.MathUtils.lerp(this.pivotPos.z, target.z + this.lookAhead.z, xzAlpha);
    this.pivotPos.y = THREE.MathUtils.lerp(this.pivotPos.y, target.y + 1.5, yAlpha);

    // 5. Wall Spring-Arm collision (2D dungeon/gate walls) + Cinematic Execution Zoom
    if (this.cinematicZoomTimer > 0) {
      this.cinematicZoomTimer = Math.max(0, this.cinematicZoomTimer - dt);
    }
    const cinDist = this.cinematicZoomTimer > 0 ? this.cinematicDistDelta : 0;
    const rawTransform = computeOrbitCameraTransform({
      pivot: this.pivotPos,
      yaw: this.yaw,
      pitch: this.pitch,
      distance: Math.max(2.6, this.distance + cinDist),
      shoulderOffset: this.shoulderOffset,
      groundHeightFn: this.groundHeightFn,
    });

    let desiredDist = rawTransform.clampedDistance;
    if (colliders && colliders.length > 0) {
      const hit = raycastColliders2D(
        this.pivotPos.x,
        this.pivotPos.z,
        rawTransform.position.x,
        rawTransform.position.z,
        colliders,
        0.25,
        this.pivotPos.y,
        true
      );
      if (hit && hit.t < 0.96) {
        desiredDist = Math.max(2.6, rawTransform.clampedDistance * hit.t * 0.92);
      }
    }

    // Pull in instantly when blocked; release smoothly when clear
    const distRate = desiredDist < this.effectiveDistance ? 22 : 8;
    this.effectiveDistance = THREE.MathUtils.lerp(this.effectiveDistance, desiredDist, 1 - Math.exp(-distRate * dt));

    // Gently reduce lateral shoulder offset when zoomed very close or pressed against a wall
    const dynamicShoulder = this.shoulderOffset * THREE.MathUtils.clamp((this.effectiveDistance - 2.4) / 2.2, 0.2, 1);

    // 6. Apply exact 1:1 yaw/pitch orbit transform around the damped pivot!
    const finalTransform = computeOrbitCameraTransform({
      pivot: this.pivotPos,
      yaw: this.yaw,
      pitch: this.pitch,
      distance: this.effectiveDistance,
      shoulderOffset: dynamicShoulder,
      groundHeightFn: this.groundHeightFn,
    });

    this.currentPos.copy(finalTransform.position);
    this.currentLook.copy(finalTransform.lookAt);

    // Subtle look-at bias toward locked target so both heroine and boss stay cleanly framed
    if (this.lockTargetPos) {
      const enemyFocus = new THREE.Vector3(
        this.lockTargetPos.x,
        this.lockTargetPos.y + 1.15,
        this.lockTargetPos.z
      );
      this.currentLook.lerp(enemyFocus, 0.28);
    }

    // 7. Smooth dynamic FOV when sprinting, dashing, executing, or unleashing Chung Giải Cự Đao
    const desiredFov = this.targetFov + (this.cinematicZoomTimer > 0 ? this.cinematicFovDelta : 0);
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, desiredFov, 1 - Math.exp(-11 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPos);
    if (this.shakeIntensity > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);
    }
    this.camera.lookAt(this.currentLook);

    // 8. Smooth See-Through Fade on trees/pillars/walls directly between camera and hero
    this.occlusion.update(this.camera.position, target, dt);
  }

  getForwardFlat(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
  }

  getRightFlat(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();
  }
}
