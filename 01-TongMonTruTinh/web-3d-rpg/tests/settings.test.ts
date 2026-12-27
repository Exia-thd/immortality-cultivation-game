import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage, tr } from '../src/core/i18n';
import { BINDABLE_KEYS, boundKey, cleanKeyBinds, gameCode, rebind, relabelKeys, setKeyBinds } from '../src/core/keybinds';
import { defaultSettings, parseSettings } from '../src/core/settings';
import { ACTION_KEYS, MENU_KEYS } from '../src/systems/input/keymap';
import { nextFocus, PAD, padJob, stick } from '../src/systems/input/gamepad';

afterEach(() => setKeyBinds({}));

describe('Remapped keys', () => {
  it('swaps with the key that had the job, and never leaves two jobs on one key', () => {
    let map = rebind({}, 'KeyF', 'KeyQ')!;
    expect(map).toEqual({ KeyF: 'KeyQ', KeyQ: 'KeyF' });
    map = rebind(map, 'KeyF', 'KeyT')!;
    map = rebind(map, 'Space', 'KeyF')!;
    const used = BINDABLE_KEYS.map((c) => boundKey(c, map));
    expect(new Set(used).size).toBe(used.length);
    setKeyBinds(map);
    for (const c of BINDABLE_KEYS) expect(gameCode(boundKey(c))).toBe(c);
  });

  it('puts everything back when a key returns home', () => {
    expect(rebind(rebind({}, 'KeyF', 'KeyQ')!, 'KeyF', 'KeyF')).toEqual({});
  });

  it('frees the old key when the job moves to an unused one', () => {
    setKeyBinds(rebind({}, 'KeyF', 'CapsLock')!);
    expect(gameCode('CapsLock')).toBe('KeyF');
    expect(gameCode('KeyF')).toBe('');
  });

  it('refuses Escape, Alt and unknown jobs, and drops broken saves', () => {
    expect(rebind({}, 'KeyF', 'Escape')).toBeNull();
    expect(rebind({}, 'KeyF', 'AltLeft')).toBeNull();
    expect(rebind({}, 'Escape', 'KeyF')).toBeNull();
    expect(cleanKeyBinds({ KeyF: 'KeyQ' })).toEqual({});
    expect(cleanKeyBinds({ KeyF: 'KeyQ', KeyQ: 'KeyF', Bad: 'KeyA', KeyR: 3 })).toEqual({ KeyF: 'KeyQ', KeyQ: 'KeyF' });
    expect(cleanKeyBinds(null)).toEqual({});
  });

  it('offers every key the game listens to', () => {
    const offered = new Set<string>(BINDABLE_KEYS);
    // N is a second key for the map, the right Shift a second one for dashing.
    for (const code of [...Object.keys(ACTION_KEYS), ...Object.keys(MENU_KEYS)]) if (code !== 'KeyN' && code !== 'ShiftRight') expect(offered.has(code), code).toBe(true);
  });

  it('renames keys inside texts', () => {
    setKeyBinds(rebind({}, 'KeyF', 'KeyT')!);
    expect(relabelKeys('Nhấn [F] để đỡ, phím F4 đổi người, [Esc] thoát')).toBe('Nhấn [T] để đỡ, phím F4 đổi người, [Esc] thoát');
    setLanguage('vi');
    expect(tr('Đỡ [F]', 'Parry [F]')).toBe('Đỡ [T]');
  });
});

describe('Settings', () => {
  it('survives broken and partial saves', () => {
    expect(parseSettings(null)).toEqual(defaultSettings());
    expect(parseSettings('{oops')).toEqual(defaultSettings());
    expect(parseSettings('null')).toEqual(defaultSettings());
    expect(parseSettings('{"master":7,"music":0.4,"parryAssist":true}')).toEqual({ ...defaultSettings(), music: 0.4, parryAssist: true });
  });
});

describe('Controller', () => {
  it('ignores a resting stick and reaches full speed', () => {
    expect(stick(0.1, -0.1)).toEqual({ x: 0, y: 0 });
    expect(stick(1, 0).x).toBeCloseTo(1);
    expect(Math.hypot(...Object.values(stick(0.5, 0.5)))).toBeLessThan(1);
  });

  it('only sends keys the game knows', () => {
    for (const shifted of [false, true]) {
      for (const b of Object.values(PAD)) {
        const job = padJob(b, shifted);
        if (job && job !== 'attack' && job !== 'heavy') expect(ACTION_KEYS[job] ?? MENU_KEYS[job], `${b}`).toBeDefined();
      }
    }
    expect(padJob(PAD.X, true)).toBe('Digit1');
    expect(padJob(PAD.LB, true)).toBe('KeyF');
  });

  it('moves the selection to the nearest item in that direction', () => {
    const box = (left: number, top: number) => ({ left, top, width: 10, height: 10 });
    const items = [box(100, 0), box(0, 50), box(200, 0), box(0, 200)];
    expect(nextFocus(box(0, 0), items, 1, 0)).toBe(0);
    expect(nextFocus(box(0, 0), items, 0, 1)).toBe(1);
    expect(nextFocus(box(0, 0), items, 0, -1)).toBe(-1);
    expect(nextFocus(null, items, 0, 1)).toBe(0);
  });
});
