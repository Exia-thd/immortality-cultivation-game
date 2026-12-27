import { rebind } from '../../core/keybinds';
import { defaultSettings, saveSettings, type GameSettings } from '../../core/settings';
import type { GameApp } from '../../game/gameApp';
import { openSettingsWindow, type SettingsTab } from '../../ui/panels/SettingsWindow';

/** The settings window and everything it changes. */
export class SettingsSystem {
  private tab: SettingsTab = 'play';

  constructor(private readonly app: GameApp) {}

  /** Puts the stored settings to work. */
  apply(): void {
    const s = this.app.settings;
    this.app.audio.setVolumes(s.master, s.sfx, s.music);
    this.app.cameraRig.invertY = s.invertY;
    this.app.hud.overlays.damageNumbers = s.damageNumbers;
  }

  private change(part: Partial<GameSettings>): void {
    Object.assign(this.app.settings, part);
    saveSettings(this.app.settings);
    this.apply();
  }

  /** The hotbar and the quest box name keys too. */
  private relabel(): void {
    const { app } = this;
    app.hud.refreshLanguage(app.mode === 'playing' ? app.player.classId : undefined, app.skillForge);
  }

  open(tab: SettingsTab = this.tab): void {
    const { app } = this;
    if (app.isZoneLoading) return;
    this.tab = tab;
    app.keys.clear();
    app.cameraRig.exitLock(true);
    const again = (run: () => void) => (): void => {
      run();
      this.open();
    };
    openSettingsWindow(app.hud, {
      tab,
      settings: app.settings,
      sensitivity: app.cameraRig.sensitivity,
      cameraMode: app.cameraRig.controlMode,
      quality: app.graphicsQuality,
      effects: app.render.effects,
      onTab: (t) => this.open(t),
      onChange: (part) => this.change(part),
      onVolumeSet: () => app.audio.playCoinPickup(),
      onSensitivity: (p) => again(() => app.cameraControl.setSensitivity(p))(),
      onCameraMode: (m) => again(() => app.cameraControl.setControlMode(m))(),
      onQuality: (q) => again(() => app.render.setGraphicsQuality(q))(),
      onEffectLevel: (l) => again(() => app.render.setEffectLevel(l))(),
      onCalm: again(() => app.render.toggleCalmEffects()),
      onLanguage: (l) => again(() => app.meta.handleSetLanguage(l))(),
      onRebind: (code, pressed) => {
        const keys = rebind(app.settings.keys, code, pressed);
        if (keys) {
          this.change({ keys });
          this.relabel();
        }
        this.open();
        return keys !== null;
      },
      onResetKeys: again(() => {
        this.change({ keys: defaultSettings().keys });
        this.relabel();
      }),
      onClose: () => app.cameraControl.closeModalAndResume(true),
    });
  }
}
