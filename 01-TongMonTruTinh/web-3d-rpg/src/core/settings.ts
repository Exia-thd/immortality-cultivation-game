import { cleanKeyBinds, setKeyBinds, type KeyBinds } from './keybinds';

/** What the settings window changes, apart from language, camera and graphics, which have their own keys. */
export interface GameSettings {
  /** Volumes from 0 to 1. */
  master: number;
  sfx: number;
  music: number;
  /** Longer time to parry. */
  parryAssist: boolean;
  invertY: boolean;
  /** Damage numbers of ordinary hits; reactions, crits and heals always show. */
  damageNumbers: boolean;
  /** Arrow to the objective; `auto` shows it to beginners, in the Secret Realm and in saves that always had it. */
  guideArrow: 'auto' | 'on' | 'off';
  keys: KeyBinds;
}

const KEY = 'thanh-van-settings-v1';

export function defaultSettings(): GameSettings {
  return { master: 1, sfx: 1, music: 1, parryAssist: false, invertY: false, damageNumbers: true, guideArrow: 'auto', keys: {} };
}

export function parseSettings(json: string | null): GameSettings {
  const base = defaultSettings();
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(json ?? '{}') as Record<string, unknown>;
  } catch {
    return base;
  }
  if (typeof raw !== 'object' || !raw) return base;
  const volume = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1);
  return {
    master: volume(raw.master),
    sfx: volume(raw.sfx),
    music: volume(raw.music),
    parryAssist: raw.parryAssist === true,
    invertY: raw.invertY === true,
    damageNumbers: raw.damageNumbers !== false,
    guideArrow: raw.guideArrow === 'on' || raw.guideArrow === 'off' ? raw.guideArrow : 'auto',
    keys: cleanKeyBinds(raw.keys),
  };
}

export function loadSettings(): GameSettings {
  let json: string | null = null;
  try {
    json = localStorage.getItem(KEY);
  } catch {
    // Storage may be blocked; the defaults do.
  }
  const settings = parseSettings(json);
  setKeyBinds(settings.keys);
  return settings;
}

export function saveSettings(settings: GameSettings): void {
  setKeyBinds(settings.keys);
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Same: they last until the game is closed.
  }
}
