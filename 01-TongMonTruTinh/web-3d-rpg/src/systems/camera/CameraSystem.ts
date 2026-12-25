import { CameraControlMode, CameraSensitivityPreset } from '../../engine/cameraRig';
import { sharedStyleUniforms } from '../../engine/stylizedShaders';
import { EnemyEntity } from '../../game/enemyController';
import type { GameApp } from '../../game/gameApp';

/** Camera preferences, pointer lock hand-over and target lock-on. */
export class CameraSystem {
  constructor(private readonly app: GameApp) {}

  cycleCameraSensitivity(): CameraSensitivityPreset {
    const preset = this.app.cameraRig.cycleSensitivity();
    this.app.hud.setSensitivityLabel(preset);
    try {
      localStorage.setItem('thanh-van-cam-sens-v1', preset);
    } catch {
      // Ignore storage errors
    }
    const vn: Record<CameraSensitivityPreset, string> = { low: 'Thấp', medium: 'Vừa', high: 'Cao' };
    this.app.hud.showToast(`🎯 Độ nhạy chuột Camera: ${vn[preset]}`);
    return preset;
  }

  toggleCameraControlMode(): CameraControlMode {
    const mode = this.app.cameraRig.toggleControlMode();
    this.app.hud.setCameraControlModeLabel(mode);
    this.app.hud.setPointerLocked(this.app.cameraRig.isLocked(), mode);
    try {
      localStorage.setItem('thanh-van-cam-mode-v1', mode);
    } catch {
      // Ignore storage errors
    }
    this.app.hud.showToast(
      mode === 'rmb_orbit'
        ? '🖱️ Chuột Tự Do (2 Màn Hình): Giữ Chuột Phải xoay 360° · Nhấp Chuột Phải Chém Dọc Đường Dài (CD 3.5s) · Chuột Trái Combo 5 (Nhát 5 Rộng)'
        : '🖱️ Tự Khóa 360°: Chuột Trái Combo 5 (Nhát 5 Rộng) · Chuột Phải Chém Dọc Đường Dài (CD 3.5s) · [Shift] Né · [F] Đỡ Đòn Xanh!'
    );
    return mode;
  }

  closeModalAndResume(relock = true): void {
    this.app.hud.closeModal();
    if (relock && this.app.mode === 'playing' && this.app.cameraRig.controlMode === 'auto_lock') {
      this.app.cameraRig.markPendingRelock();
      this.app.cameraRig.requestLock();
    }
  }

  toggleTargetLock(): void {
    if (!this.app.quests.requireInput('mastery')) return;
    if (this.app.lockedEnemy) {
      this.app.lockedEnemy = null;
      this.app.cameraRig.setLockTarget(null);
      this.app.hud.showToast('🔓 Đã hủy khóa mục tiêu');
      return;
    }

    const camFwd = this.app.cameraRig.getForwardFlat();
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;

    for (const e of this.app.enemies.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.position.x - this.app.playerPos.x;
      const dz = e.position.z - this.app.playerPos.z;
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
      this.app.lockedEnemy = best;
      this.app.cameraRig.setLockTarget(best.position);
      this.app.hud.showToast(`🎯 Đã khóa mục tiêu: ${best.displayName}`);
    } else {
      this.app.hud.showToast('Không có yêu ma nào phía trước tầm ngắm để khóa!');
    }
  }

  validateLockTarget(): void {
    // Validate Target Lock-On (auto-clear if target died or fled > 34m)
    if (this.app.lockedEnemy) {
      const lockDist = Math.hypot(
        this.app.lockedEnemy.position.x - this.app.playerPos.x,
        this.app.lockedEnemy.position.z - this.app.playerPos.z
      );
      if (this.app.lockedEnemy.state === 'dead' || lockDist > 34) {
        this.app.lockedEnemy = null;
        this.app.cameraRig.setLockTarget(null);
      }
    }
  }

  updateTitleScene(dt: number): void {
    sharedStyleUniforms.uTime.value = this.app.elapsed;
    this.app.worldTick.updateWorldAnimations(dt);
    this.app.playerAnimator?.update(dt);
    const previewStage = Math.floor((this.app.elapsed / 3.2) % 3) as 0 | 1 | 2;
    this.app.hengdao?.setForm(previewStage);
    this.app.hengdao?.update(dt);
    if (this.app.playerRoot) {
      const ret = this.app.heroSelectReturnState;
      const anchorX = ret ? ret.pos.x : 0;
      const anchorZ = ret ? ret.pos.z : 5.0;
      const waterFloor =
        this.app.world?.liquidStyle && this.app.world.liquidStyle !== 'none' && this.app.world.waterLevel !== undefined
          ? this.app.world.waterLevel + 0.08
          : -Infinity;
      const titleY = ret
        ? Math.max(ret.pos.y, waterFloor)
        : this.app.world
          ? this.app.world.getGroundHeight(0, 5.0)
          : 0;
      this.app.playerRoot.position.set(anchorX, titleY, anchorZ);
      this.app.playerRoot.rotation.y = Math.sin(this.app.elapsed * 0.55) * 0.65;
      this.app.playerFillLight.position.set(anchorX + 0.3, titleY + 1.85, anchorZ + 1.4);
      this.app.camera.position.set(anchorX + 0.35, titleY + 1.42, anchorZ + 2.55);
      this.app.camera.lookAt(anchorX, titleY + 1.05, anchorZ);
    } else {
      this.app.camera.position.set(0.35, 1.42, 7.55);
      this.app.camera.lookAt(0, 1.05, 5.0);
    }
    this.app.audio.updateBgm(dt, false, true);
    this.app.render.renderScene();
  }
}
