import { FAR_ZONES } from '../data/zones/far';
import { relabelKeys } from './keybinds';

export type GameLanguage = 'vi' | 'en';

const LANG_STORAGE_KEY = 'thanh-van-lang-v1';

let currentLang: GameLanguage = 'vi';

export function initLanguage(): GameLanguage {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'vi') {
        currentLang = saved;
      }
    }
  } catch {
    currentLang = 'vi';
  }
  return currentLang;
}

export function getLanguage(): GameLanguage {
  return currentLang;
}

export function setLanguage(lang: GameLanguage): GameLanguage {
  currentLang = lang;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    }
  } catch {
    // Ignore storage errors
  }
  return currentLang;
}

export function toggleLanguage(): GameLanguage {
  return setLanguage(currentLang === 'vi' ? 'en' : 'vi');
}

/** Concise bilingual helper: returns Vietnamese by default, or English when switched to 'en' */
export function tr(vi: string, en: string): string {
  return relabelKeys(currentLang === 'en' ? en : vi);
}

export const REALM_NAMES_EN: readonly string[] = [
  'Qi Condensation',
  'Foundation',
  'Golden Core',
  'Nascent Soul',
  'Soul Severing',
  'Void Refining',
  'Mahayana',
  'Immortal Emperor',
];

export const REGION_NAMES_EN: Record<string, string> = {
  sanctuary: 'Azure Cloud Sanctuary',
  bamboo_forest: 'Jade Bamboo Forest',
  peach_valley: 'Peach Blossom Valley',
  snow_peaks: 'Frostwind Snow Peaks',
  volcanic_basin: 'Crimson Volcanic Basin',
  thunder_ruins: 'Nine-Heavens Thunder Ruins',
  ...Object.fromEntries(FAR_ZONES.map((z) => [z.id, z.name.en])),
};

export const DIFFICULTY_LABELS_EN: Record<string, string> = {
  pham_nhan: 'Mortal',
  tu_la: 'Asura (Hard)',
  dia_nguc: 'Inferno',
};

export function getRealmLabel(index: number, viName: string): string {
  return currentLang === 'en' ? (REALM_NAMES_EN[index] ?? viName) : viName;
}

export function getRegionLabel(regionId: string, viName: string): string {
  return currentLang === 'en' ? (REGION_NAMES_EN[regionId] ?? viName) : viName;
}

export function getDifficultyLabel(diffId: string, viLabel: string): string {
  return currentLang === 'en' ? (DIFFICULTY_LABELS_EN[diffId] ?? viLabel) : viLabel;
}

/** The text of a bilingual pair in the chosen language. */
export function L(text: { vi: string; en: string }): string {
  return tr(text.vi, text.en);
}
