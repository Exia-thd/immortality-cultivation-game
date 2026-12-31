import type { InputGroup } from '../../core/quest/questTypes';

export type MenuAction = 'elder' | 'map' | 'squad' | 'forge' | 'wardrobe' | 'save' | 'questLog' | 'gear' | 'book';
export type GameAction =
  | 'jump' | 'soar' | 'dash' | 'bladeForm' | 'parry' | 'lockOn'
  | 'skill1' | 'skill2' | 'skill3' | 'ultimate' | 'charge' | 'extraSkill'
  | 'party1' | 'party2' | 'party3' | 'party4' | 'partyNext'
  | 'pill' | 'interact' | 'weaponMount' | 'recenterCamera' | 'timeOfDay' | 'toggleHud' | 'demonCore' | 'wind';

/** Menus toggle: the same key closes whatever window is open. */
export const MENU_KEYS: Readonly<Record<string, MenuAction>> = {
  KeyB: 'elder',
  KeyM: 'map',
  KeyU: 'squad',
  KeyK: 'forge',
  KeyO: 'wardrobe',
  KeyP: 'save',
  KeyJ: 'questLog',
  KeyI: 'gear',
  Tab: 'book',
};

export const ACTION_KEYS: Readonly<Record<string, GameAction>> = {
  Space: 'jump',
  KeyG: 'soar',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyR: 'bladeForm',
  KeyF: 'parry',
  KeyV: 'lockOn',
  Digit1: 'skill1',
  Digit2: 'skill2',
  Digit3: 'skill3',
  Digit4: 'ultimate',
  Digit5: 'charge',
  KeyX: 'extraSkill',
  F1: 'party1',
  F2: 'party2',
  F3: 'party3',
  F4: 'party4',
  KeyZ: 'partyNext',
  KeyQ: 'pill',
  KeyE: 'interact',
  KeyY: 'weaponMount',
  KeyC: 'recenterCamera',
  KeyT: 'timeOfDay',
  KeyH: 'toggleHud',
  KeyL: 'demonCore',
  KeyN: 'wind',
};

/** Actions the tutorial opens step by step. The systems enforce this; the table documents and tests it. */
export const ACTION_GATES: Readonly<Partial<Record<GameAction, InputGroup>>> = {
  skill1: 'skills',
  skill2: 'skills',
  skill3: 'skills',
  charge: 'skills',
  ultimate: 'ultimate',
  extraSkill: 'ultimate',
  bladeForm: 'ultimate',
  parry: 'mastery',
  lockOn: 'mastery',
  soar: 'mastery',
  party1: 'party',
  party2: 'party',
  party3: 'party',
  party4: 'party',
  partyNext: 'party',
};

/** The browser would otherwise scroll the page or open help. */
export const PREVENT_DEFAULT_KEYS: ReadonlySet<string> = new Set(['Space', 'F1', 'F2', 'F3', 'F4']);

/** Pressing any of these after Alt+Tab re-locks the camera. */
export const RELOCK_KEYS: ReadonlySet<string> = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyX', 'KeyF', 'KeyG',
]);

export type KeyResolution =
  | { kind: 'menu'; action: MenuAction }
  | { kind: 'action'; action: GameAction }
  | { kind: 'none' };

/** Pure lookup used by InputSystem. An open window swallows every game action but menus still toggle. */
export function resolveKey(code: string, windowOpen: boolean): KeyResolution {
  const menu = MENU_KEYS[code];
  if (menu) return { kind: 'menu', action: menu };
  const action = ACTION_KEYS[code];
  return action && !windowOpen ? { kind: 'action', action } : { kind: 'none' };
}
