import * as THREE from 'three';
import { GameAction, MenuAction, PREVENT_DEFAULT_KEYS, RELOCK_KEYS, resolveKey } from './keymap';
import type { GameApp } from '../../game/gameApp';

/** Keys whose lesson goes by another name. Parrying, skills and executions are learned by succeeding, not by pressing. */
const LESSON_SIGNALS: Readonly<Partial<Record<GameAction, string>>> = {
  parry: 'press:parry',
  party1: 'swap',
  party2: 'swap',
  party3: 'swap',
  party4: 'swap',
  partyNext: 'swap',
};

/** Turns DOM keyboard and mouse events into game actions. */
export class InputSystem {
  constructor(private readonly app: GameApp) {}

  private openMenu(action: MenuAction): void {
    const { progression, zones, meta, session, story } = this.app;
    const menus: Record<MenuAction, () => void> = {
      elder: () => progression.openElderDialog(),
      map: () => zones.openMapCompass(),
      squad: () => meta.openSquadModal(),
      forge: () => meta.openSkillForgeModal(),
      wardrobe: () => meta.openWardrobeModal(),
      save: () => session.openSaveModal(),
      questLog: () => story.openQuestLog(),
      gear: () => this.app.gear.openModal(),
      book: () => this.app.cultivation.open(),
    };
    this.app.guide.note(`menu:${action}`);
    menus[action]();
  }

  private swapTo(slot: number): void {
    const id = this.app.activeSquad[slot];
    if (id) void this.app.party.quickSwapParty(id);
  }

  private runAction(action: GameAction): void {
    const { app } = this;
    const actions: Record<GameAction, () => void> = {
      jump: () => app.locomotion.handleJumpOrSoarKey(),
      soar: () => app.locomotion.handleToggleSoarKey(),
      dash: () => {
        if (app.qinggong.mode === 'ground') app.locomotion.tryDash();
      },
      bladeForm: () => app.combat.tryTransformBlade(),
      parry: () => app.combat.tryParry(),
      lockOn: () => app.cameraControl.toggleTargetLock(),
      skill1: () => app.combat.queueOrCastSkill(1),
      skill2: () => app.combat.queueOrCastSkill(2),
      skill3: () => app.combat.queueOrCastSkill(3),
      ultimate: () => app.ultimates.castHeroUltimate(),
      charge: () => app.charge.startChargeSkill(),
      extraSkill: () => app.ultimates.castExtraSkill(),
      party1: () => this.swapTo(0),
      party2: () => this.swapTo(1),
      party3: () => this.swapTo(2),
      party4: () => this.swapTo(3),
      partyNext: () => app.party.cycleQuickSwapParty(),
      pill: () => app.progression.tryUsePill(),
      interact: () => app.interaction.tryInteract(),
      weaponMount: () => app.avatar.toggleWeaponMount(),
      recenterCamera: () => app.cameraRig.recenterBehind(app.playerYaw),
      demonCore: () => app.gear.castCore(),
      timeOfDay: () => void app.zones.cycleTimeOfDay(),
      toggleHud: () => {
        const hidden = app.hud.toggleHudVisibility();
        app.hud.showToast(hidden ? '👁️ Đã ẩn giao diện — nhấn [H] để hiện lại' : '👁️ Đã hiện giao diện Minimalist');
      },
    };
    // First, while the moment the lesson is about still lasts.
    this.app.guide.note(LESSON_SIGNALS[action] ?? action);
    actions[action]();
  }

  bindInput(): void {
    const unlockAudioOnce = () => {
      this.app.audio.unlockAndStartBgm();
    };
    window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
    window.addEventListener('keydown', (e) => {
      this.app.audio.unlockAndStartBgm();
      const code = e.code;
      if (this.app.mode === 'title' && this.app.heroSelectReturnState && code === 'Escape') {
        e.preventDefault();
        void this.app.session.cancelInPlaceHeroSwitch();
        return;
      }
      if (this.app.mode !== 'playing') return;

      // Allow typing map numbers cleanly inside input fields!
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        if (code === 'Escape') this.app.hud.closeModal();
        return;
      }

      if (code === 'Escape') {
        if (this.app.hud.isModalOpen()) this.app.cameraControl.closeModalAndResume(true);
        else this.app.cameraRig.exitLock(true);
        return;
      }

      // Hold Alt to temporarily free cursor for UI buttons; releasing Alt re-arms auto-relock!
      if (code === 'AltLeft' || code === 'AltRight') {
        e.preventDefault();
        if (this.app.cameraRig.isLocked()) this.app.cameraRig.exitLock(true);
        return;
      }

      const windowOpen = this.app.hud.isModalOpen();
      const key = resolveKey(code, windowOpen || this.app.isZoneLoading);
      if (key.kind === 'menu') {
        e.preventDefault();
        if (windowOpen) this.app.cameraControl.closeModalAndResume(true);
        else this.openMenu(key.action);
        return;
      }

      if (this.app.questUi.isDialogueOpen()) {
        if (!e.repeat && this.app.questUi.handleDialogueKey(code)) e.preventDefault();
        return;
      }
      if (windowOpen || this.app.isZoneLoading) return;

      if (RELOCK_KEYS.has(code)) this.app.cameraRig.tryAutoRelock();
      this.app.keys.add(code);
      if (PREVENT_DEFAULT_KEYS.has(code)) e.preventDefault();
      if (key.kind === 'action' && !e.repeat) this.runAction(key.action);
    });

    window.addEventListener('keyup', (e) => {
      this.app.keys.delete(e.code);
      if (e.code === 'Digit5' && this.app.chargeActive) {
        this.app.charge.releaseChargeSkill();
      }
      if ((e.code === 'AltLeft' || e.code === 'AltRight') && this.app.mode === 'playing' && !this.app.hud.isModalOpen()) {
        this.app.cameraRig.markPendingRelock();
      }
    });

    window.addEventListener('blur', () => {
      this.app.keys.clear();
      this.app.lmbHolding = false;
      this.app.lmbChargeAttempted = false;
      if (this.app.chargeActive) this.app.charge.cancelChargeSkill(true);
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.app.keys.clear();
        this.app.lmbHolding = false;
        this.app.lmbChargeAttempted = false;
        if (this.app.chargeActive) this.app.charge.cancelChargeSkill(true);
      } else if (this.app.mode === 'playing' && !this.app.hud.isModalOpen()) {
        this.app.cameraRig.markPendingRelock();
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2 && this.app.mode === 'playing' && !this.app.hud.isModalOpen() && !this.app.isZoneLoading) {
        if (this.app.cameraRig.controlMode === 'rmb_orbit' && !this.app.cameraRig.wasRmbDragged()) {
          this.app.combat.queueOrVerticalAttack();
        }
      }
      if (e.button === 0) {
        this.app.lmbChargeAttempted = false;
        if (this.app.chargeActive && this.app.lmbHolding) {
          this.app.lmbHolding = false;
          this.app.charge.releaseChargeSkill();
        } else if (this.app.lmbHolding) {
          this.app.lmbHolding = false;
          if (this.app.mode === 'playing' && !this.app.hud.isModalOpen() && !this.app.isZoneLoading) {
            this.app.combat.queueOrBasicAttack();
          }
        }
      }
    });

    this.app.canvas.addEventListener('mousedown', (e) => {
      if (this.app.mode !== 'playing' || this.app.hud.isModalOpen() || this.app.isZoneLoading) return;
      if (e.button === 1) {
        e.preventDefault();
        this.app.cameraControl.toggleTargetLock();
        return;
      }
      if (e.button === 2 && this.app.cameraRig.isLocked()) {
        // Naraka Right-Click = Vertical Heavy Cleave (Chém Dọc)! Shift handles Dodge!
        e.preventDefault();
        this.app.combat.queueOrVerticalAttack();
        return;
      }
      if (e.button === 0) {
        if (this.app.cameraRig.controlMode === 'auto_lock' && !this.app.cameraRig.isLocked()) {
          this.app.cameraRig.requestLock();
          return;
        }
        // In the air: instant Aerial Plunge Slam! On ground: tap = Combo, hold >0.28s = 3-Tier Charged Skill!
        if (this.app.qinggong.mode !== 'ground') {
          this.app.combat.queueOrBasicAttack();
        } else {
          this.app.lmbHolding = true;
          this.app.lmbChargeAttempted = false;
          this.app.lmbDownTime = performance.now();
        }
      }
    });
  }

  getInputDirection(): THREE.Vector3 {
    const fwd = this.app.cameraRig.getForwardFlat();
    const right = this.app.cameraRig.getRightFlat();
    const move = new THREE.Vector3();
    if (this.app.keys.has('KeyW') || this.app.keys.has('ArrowUp')) move.add(fwd);
    if (this.app.keys.has('KeyS') || this.app.keys.has('ArrowDown')) move.sub(fwd);
    if (this.app.keys.has('KeyD') || this.app.keys.has('ArrowRight')) move.add(right);
    if (this.app.keys.has('KeyA') || this.app.keys.has('ArrowLeft')) move.sub(right);
    if (move.lengthSq() > 0.001) move.normalize();
    return move;
  }
}
