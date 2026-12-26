/** How much of the effects is drawn. */
export type EffectLevel = 'full' | 'medium' | 'low';
export const EFFECT_LEVELS: readonly EffectLevel[] = ['full', 'medium', 'low'];

export interface EffectSettings {
  level: EffectLevel;
  /** Less shaking, no flashes. */
  calm: boolean;
}

const KEY = 'thanh-van-vfx-v1';
/** Share of the particles that is drawn. */
export const LEVEL_DENSITY: Record<EffectLevel, number> = { full: 1, medium: 0.6, low: 0.35 };

export function parseEffectSettings(raw: string | null): EffectSettings {
  const settings: EffectSettings = { level: 'full', calm: false };
  try {
    const saved = JSON.parse(raw ?? '{}') as Partial<EffectSettings> | null;
    if (saved?.level && EFFECT_LEVELS.includes(saved.level)) settings.level = saved.level;
    settings.calm = saved?.calm === true;
  } catch {
    // A broken entry falls back to the defaults.
  }
  return settings;
}

export function loadEffectSettings(): EffectSettings {
  try {
    return parseEffectSettings(localStorage.getItem(KEY));
  } catch {
    return parseEffectSettings(null);
  }
}

export function saveEffectSettings(settings: EffectSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked; the setting then lasts until the game closes.
  }
}
