/**
 * Remapped keys. The game always works with its own default codes; what the player presses is
 * translated on the way in and key names in texts are translated on the way out.
 */

/** Default code → key the player chose. Only differences are kept. */
export type KeyBinds = Readonly<Record<string, string>>;

/** Every key that can be moved, in the order the settings show them. */
export const BINDABLE_KEYS = [
  'KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'KeyG',
  'KeyF', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyX', 'KeyR', 'KeyL', 'KeyV',
  'KeyE', 'KeyQ', 'KeyZ', 'F1', 'F2', 'F3', 'F4',
  'Tab', 'KeyM', 'KeyJ', 'KeyI', 'KeyK', 'KeyU', 'KeyO', 'KeyB', 'KeyP',
  'KeyY', 'KeyC', 'KeyT', 'KeyH', 'KeyN',
] as const;

const BINDABLE: ReadonlySet<string> = new Set(BINDABLE_KEYS);
/** Keys with a fixed job that must never be given away. */
const RESERVED: ReadonlySet<string> = new Set(['Escape', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'F5', 'F11', 'F12']);

let binds: KeyBinds = {};
let toDefault: ReadonlyMap<string, string> = new Map();

export function setKeyBinds(next: KeyBinds): void {
  binds = next;
  toDefault = new Map(Object.entries(next).map(([code, key]) => [key, code]));
}

export function getKeyBinds(): KeyBinds {
  return binds;
}

/** The key that currently does the job of `code`. */
export function boundKey(code: string, map: KeyBinds = binds): string {
  return map[code] ?? code;
}

/** Default code for a pressed key; a key whose job was moved elsewhere does nothing. */
export function gameCode(pressed: string): string {
  const moved = toDefault.get(pressed);
  if (moved) return moved;
  return binds[pressed] ? '' : pressed;
}

/** Gives the job of `code` to `pressed`. A key already in use swaps places. Null when not allowed. */
export function rebind(map: KeyBinds, code: string, pressed: string): KeyBinds | null {
  if (!BINDABLE.has(code) || RESERVED.has(pressed) || !pressed) return null;
  const old = boundKey(code, map);
  const next: Record<string, string> = { ...map, [code]: pressed };
  const other = BINDABLE_KEYS.find((c) => c !== code && boundKey(c, map) === pressed);
  if (other) next[other] = old;
  for (const c of Object.keys(next)) if (next[c] === c) delete next[c];
  return next;
}

/** Drops anything a hand-edited or outdated save may contain. */
export function cleanKeyBinds(raw: unknown): KeyBinds {
  let map: KeyBinds = {};
  if (typeof raw !== 'object' || !raw) return map;
  const entries = Object.entries(raw).filter(([c, k]) => BINDABLE.has(c) && typeof k === 'string' && k && !RESERVED.has(k));
  const all = Object.fromEntries(entries) as Record<string, string>;
  const used = BINDABLE_KEYS.map((c) => boundKey(c, all));
  if (new Set(used).size === used.length) map = all;
  return map;
}

const NAMES: Readonly<Record<string, string>> = {
  ShiftLeft: 'Shift', ShiftRight: 'R-Shift', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
};

export function keyName(code: string): string {
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

/** Name of the key that currently does the job of `code`. */
export function boundName(code: string): string {
  return keyName(boundKey(code));
}

const CODE_OF_NAME: ReadonlyMap<string, string> = new Map(BINDABLE_KEYS.map((c) => [keyName(c), c]));

/** `F` → whatever does the job of F now; other words stay as they are. */
export function relabelKey(name: string): string {
  const code = CODE_OF_NAME.get(name);
  return code && binds[code] ? keyName(binds[code]) : name;
}

const KEY_IN_TEXT = /(\[|[Pp]hím |[Kk]ey )([A-Z]|[1-5]|F[1-4]|Tab|Space|Shift)(?![\p{L}\d])/gu;

/** Texts name keys as `[F]` or `phím F`. */
export function relabelKeys(text: string): string {
  if (toDefault.size === 0) return text;
  return text.replace(KEY_IN_TEXT, (_, lead: string, name: string) => lead + relabelKey(name));
}
