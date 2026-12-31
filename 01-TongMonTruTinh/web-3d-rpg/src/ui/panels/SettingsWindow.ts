import { boundName } from '../../core/keybinds';
import { getLanguage, L, tr, type GameLanguage } from '../../core/i18n';
import type { L10n } from '../../core/quest/questTypes';
import type { GameSettings } from '../../core/settings';
import type { CameraControlMode, CameraSensitivityPreset } from '../../engine/cameraRig';
import type { EffectLevel, EffectSettings } from '../../engine/vfx/effectSettings';
import type { GraphicsQualityPreset } from '../../engine/worldTypes';
import { CREDITS } from '../../data/credits';
import type { HudManager } from '../hudManager';
import { button, el } from './dom';

export type SettingsTab = 'play' | 'keys' | 'pad' | 'picture' | 'sound' | 'credits';

export interface SettingsWindowInput {
  tab: SettingsTab;
  settings: Readonly<GameSettings>;
  sensitivity: CameraSensitivityPreset;
  cameraMode: CameraControlMode;
  quality: GraphicsQualityPreset;
  effects: EffectSettings;
  onTab(tab: SettingsTab): void;
  onChange(part: Partial<GameSettings>): void;
  /** A sound volume was let go of: play a sample. */
  onVolumeSet(): void;
  onSensitivity(preset: CameraSensitivityPreset): void;
  onCameraMode(mode: CameraControlMode): void;
  onQuality(quality: GraphicsQualityPreset): void;
  onEffectLevel(level: EffectLevel): void;
  onCalm(): void;
  onLanguage(lang: GameLanguage): void;
  /** False when the pressed key may not be used. */
  onRebind(code: string, pressed: string): boolean;
  onResetKeys(): void;
  onClose(): void;
}

const t = (vi: string, en: string): L10n => ({ vi, en });

function line(title: string, why: string, side: HTMLElement): HTMLElement {
  const r = el('div', 'set-row');
  const words = el('div', 'book-words');
  words.append(el('strong', '', title));
  if (why) words.append(el('span', '', why));
  r.append(words, side);
  return r;
}

function choice<T extends string>(now: T, options: ReadonlyArray<readonly [T, string]>, pick: (v: T) => void): HTMLElement {
  const box = el('div', 'set-choice');
  for (const [value, name] of options) {
    const b = button(name, () => pick(value), value === now ? 'diff-pill active' : 'diff-pill');
    b.setAttribute('aria-pressed', String(value === now));
    box.append(b);
  }
  return box;
}

function onOff(now: boolean, pick: (v: boolean) => void): HTMLElement {
  const box = choice(now ? 'on' : 'off', [['off', tr('Tắt', 'Off')], ['on', tr('Bật', 'On')]], (v) => {
    // Shown at once: these do not rebuild the window.
    box.querySelectorAll('button').forEach((b, i) => {
      const active = (i === 1) === (v === 'on');
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    pick(v === 'on');
  });
  return box;
}

function slider(value: number, label: string, onInput: (v: number) => void, onDone?: () => void): HTMLElement {
  const box = el('div', 'set-slider');
  const range = el('input');
  range.type = 'range';
  range.min = '0';
  range.max = '100';
  range.step = '5';
  range.value = String(Math.round(value * 100));
  range.setAttribute('aria-label', label);
  const shown = el('span', '', `${range.value}%`);
  range.addEventListener('input', () => {
    shown.textContent = `${range.value}%`;
    onInput(Number(range.value) / 100);
  });
  if (onDone) range.addEventListener('change', onDone);
  box.append(range, shown);
  return box;
}

function playTab(i: SettingsWindowInput): HTMLElement[] {
  return [
    line(tr('Ngôn ngữ', 'Language'), '', choice(getLanguage(), [['vi', 'Tiếng Việt'], ['en', 'English']], i.onLanguage)),
    line(
      tr('Hỗ trợ đỡ đòn', 'Parry assist'),
      tr('Thời gian đỡ trúng dài gần gấp đôi. Đòn đỏ vẫn phải né.', 'Nearly twice as long to land a parry. Red attacks must still be dodged.'),
      onOff(i.settings.parryAssist, (parryAssist) => i.onChange({ parryAssist }))
    ),
    line(tr('Số sát thương', 'Damage numbers'), tr('Tắt thì chỉ còn chí mạng, hồi máu và phản ứng.', 'Off leaves only crits, healing and reactions.'), onOff(i.settings.damageNumbers, (damageNumbers) => i.onChange({ damageNumbers }))),
    line(
      tr('Mũi tên mục tiêu', 'Objective arrow'),
      tr('Tự động: chỉ hiện ở chương đầu và trong Bí Cảnh. Lúc nào cũng gọi gió [N] chỉ đường được.', 'Auto: only in the first chapter and the Secret Realm. You can always call the wind [N] to show the way.'),
      choice(i.settings.guideArrow, [['auto', tr('Tự động', 'Auto')], ['on', tr('Bật', 'On')], ['off', tr('Tắt', 'Off')]], (guideArrow) => i.onChange({ guideArrow }))
    ),
    line(tr('Độ nhạy chuột', 'Mouse sensitivity'), '', choice(i.sensitivity, [['low', tr('Thấp', 'Low')], ['medium', tr('Vừa', 'Medium')], ['high', tr('Cao', 'High')]], i.onSensitivity)),
    line(tr('Đảo trục dọc', 'Invert vertical look'), '', onOff(i.settings.invertY, (invertY) => i.onChange({ invertY }))),
    line(
      tr('Xoay góc nhìn', 'Turning the view'),
      tr('Tự do: giữ chuột phải để xoay, hợp với hai màn hình.', 'Free: hold the right button to turn, good with two monitors.'),
      choice(i.cameraMode, [['auto_lock', tr('Khóa chuột', 'Locked mouse')], ['rmb_orbit', tr('Tự do', 'Free')]], i.onCameraMode)
    ),
  ];
}

function pictureTab(i: SettingsWindowInput): HTMLElement[] {
  return [
    line(tr('Đồ họa', 'Graphics'), tr('Siêu nét cần card đồ họa rời.', 'Ultra needs a dedicated graphics card.'), choice(i.quality, [['fast', tr('Mượt', 'Smooth')], ['balanced', tr('Cân bằng', 'Balanced')], ['ultra', tr('Siêu nét', 'Ultra')]], i.onQuality)),
    line(tr('Hiệu ứng chiêu', 'Skill effects'), '', choice(i.effects.level, [['low', tr('Ít', 'Low')], ['medium', tr('Vừa', 'Medium')], ['full', tr('Đầy đủ', 'Full')]], i.onEffectLevel)),
    line(tr('Giảm rung và chớp sáng', 'Less shaking and flashing'), tr('Dành cho người dễ chóng mặt.', 'For players who get motion sick.'), choice(i.effects.calm ? 'on' : 'off', [['off', tr('Tắt', 'Off')], ['on', tr('Bật', 'On')]], i.onCalm)),
  ];
}

function soundTab(i: SettingsWindowInput): HTMLElement[] {
  const volume = (key: 'master' | 'sfx' | 'music', name: string): HTMLElement =>
    line(name, '', slider(i.settings[key], name, (v) => i.onChange({ [key]: v }), key === 'music' ? undefined : i.onVolumeSet));
  return [volume('master', tr('Âm lượng chung', 'Overall volume')), volume('music', tr('Nhạc nền', 'Music')), volume('sfx', tr('Tiếng động', 'Sound effects'))];
}

const KEY_GROUPS: ReadonlyArray<{ name: L10n; keys: ReadonlyArray<readonly [code: string, name: L10n]> }> = [
  {
    name: t('Di chuyển', 'Moving'),
    keys: [
      ['KeyW', t('Tiến', 'Forward')], ['KeyS', t('Lùi', 'Back')], ['KeyA', t('Sang trái', 'Left')], ['KeyD', t('Sang phải', 'Right')],
      ['Space', t('Nhảy', 'Jump')], ['ShiftLeft', t('Lướt né', 'Dash')], ['KeyG', t('Ngự phong', 'Fly')], ['KeyC', t('Nhìn thẳng', 'Look ahead')],
    ],
  },
  {
    name: t('Chiến đấu', 'Fighting'),
    keys: [
      ['KeyF', t('Đỡ đòn', 'Parry')], ['Digit1', t('Kỹ năng 1', 'Skill 1')], ['Digit2', t('Kỹ năng 2', 'Skill 2')], ['Digit3', t('Kỹ năng 3', 'Skill 3')],
      ['Digit4', t('Tuyệt kỹ', 'Ultimate')], ['Digit5', t('Tụ lực', 'Charged blow')], ['KeyX', t('Bí kíp', 'Scroll skill')], ['KeyR', t('Hóa hình đao', 'Blade form')],
      ['KeyL', t('Yêu hạch', 'Demon core')], ['KeyV', t('Khóa mục tiêu', 'Lock on')], ['KeyQ', t('Uống đan', 'Drink pill')], ['KeyY', t('Cầm / đeo kiếm', 'Draw / sheathe')],
      ['F1', t('Nhân vật 1', 'Hero 1')], ['F2', t('Nhân vật 2', 'Hero 2')], ['F3', t('Nhân vật 3', 'Hero 3')], ['F4', t('Nhân vật 4', 'Hero 4')], ['KeyZ', t('Đổi người kế', 'Next hero')],
    ],
  },
  {
    name: t('Cửa sổ và khác', 'Windows and others'),
    keys: [
      ['KeyE', t('Tương tác', 'Interact')], ['Tab', t('Sổ Tu Luyện', 'Cultivation Book')], ['KeyM', t('Bản đồ', 'Map')], ['KeyJ', t('Nhiệm vụ', 'Quests')],
      ['KeyI', t('Trang bị', 'Gear')], ['KeyK', t('Nâng kỹ năng', 'Skills')], ['KeyU', t('Đội hình', 'Squad')], ['KeyO', t('Trang phục', 'Outfits')],
      ['KeyB', t('Đột phá', 'Breakthrough')], ['KeyP', t('Lưu game', 'Saves')], ['KeyT', t('Đổi giờ trời', 'Time of day')], ['KeyH', t('Ẩn giao diện', 'Hide interface')],
      ['KeyN', t('Gọi gió dẫn đường', 'Guiding wind')],
    ],
  },
];

/** Waits for the next key and gives it the job. Clicking elsewhere or Escape changes nothing. */
function capture(b: HTMLButtonElement, code: string, i: SettingsWindowInput): void {
  const before = b.textContent;
  b.textContent = tr('Bấm phím…', 'Press a key…');
  b.classList.add('active');
  const stop = (): void => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('pointerdown', stop, true);
    b.textContent = before;
    b.classList.remove('active');
  };
  const onKey = (e: KeyboardEvent): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
    stop();
    if (e.code !== 'Escape' && !i.onRebind(code, e.code)) i.onTab('keys');
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('pointerdown', stop, true);
}

function keysTab(i: SettingsWindowInput): HTMLElement[] {
  const out: HTMLElement[] = [
    el('p', 'book-lead', tr('Bấm vào một ô rồi bấm phím mới. Phím đã có việc thì hai bên đổi chỗ cho nhau.', 'Click a key, then press the new one. If it is already taken, the two swap.')),
  ];
  for (const g of KEY_GROUPS) {
    const grid = el('div', 'set-keys');
    for (const [code, name] of g.keys) {
      const cell = el('div', 'set-key');
      const b: HTMLButtonElement = button(boundName(code), () => capture(b, code, i), i.settings.keys[code] ? 'kbd set-moved' : 'kbd');
      b.setAttribute('aria-label', `${L(name)}: ${boundName(code)}`);
      cell.append(el('span', '', L(name)), b);
      grid.append(cell);
    }
    out.push(el('h3', '', L(g.name)), grid);
  }
  out.push(el('p', 'book-lead', tr('Chuột trái đánh, chuột phải chém dọc, chuột giữa khóa mục tiêu. Alt nhả chuột, Esc đóng cửa sổ.', 'Left button attacks, right cleaves, middle locks on. Alt frees the mouse, Esc closes windows.')));
  if (Object.keys(i.settings.keys).length) out.push(button(tr('Trả về phím mặc định', 'Reset all keys'), i.onResetKeys, 'btn-secondary'));
  return out;
}

const PAD_LINES: ReadonlyArray<readonly [string, L10n]> = [
  ['L', t('Di chuyển', 'Move')], ['R', t('Xoay góc nhìn', 'Turn the view')], ['X', t('Đánh, giữ để tụ lực', 'Attack, hold to charge')], ['Y', t('Chém dọc', 'Cleave')],
  ['A', t('Nhảy', 'Jump')], ['B', t('Lướt né', 'Dash')], ['LB', t('Đỡ đòn', 'Parry')], ['LT', t('Tương tác', 'Interact')], ['RT', t('Bí kíp', 'Scroll skill')],
  ['RB + X / Y / B', t('Kỹ năng 1 / 2 / 3', 'Skill 1 / 2 / 3')], ['RB + A', t('Tuyệt kỹ', 'Ultimate')], ['RB + ↑', t('Uống đan', 'Drink pill')],
  ['RB + ←', t('Hóa hình đao', 'Blade form')], ['RB + ↓', t('Yêu hạch', 'Demon core')], ['↑ → ↓ ←', t('Đổi nhân vật 1–4', 'Hero 1–4')],
  ['L3', t('Ngự phong', 'Fly')], ['R3', t('Khóa mục tiêu', 'Lock on')], ['Start', t('Sổ Tu Luyện', 'Cultivation Book')], ['Back', t('Bản đồ', 'Map')],
  ['RB + Back', t('Nhiệm vụ', 'Quests')], ['RB + Start', t('Lưu game', 'Saves')], ['RB + R3', t('Gọi gió dẫn đường', 'Guiding wind')],
];

function padTab(): HTMLElement[] {
  const grid = el('div', 'set-keys');
  for (const [key, job] of PAD_LINES) {
    const cell = el('div', 'set-key');
    cell.append(el('span', '', L(job)), el('span', 'kbd', key));
    grid.append(cell);
  }
  return [
    el('p', 'book-lead', tr('Cắm tay cầm rồi bấm một nút là dùng được. Trong cửa sổ: cần trái để chọn, A để bấm, B để đóng.', 'Plug in a controller and press a button. In windows: left stick selects, A presses, B closes.')),
    grid,
  ];
}

function creditsTab(): HTMLElement[] {
  const out: HTMLElement[] = [el('p', 'book-lead', tr('Cảm ơn những người đã chia sẻ tác phẩm của mình. Một số mô hình, âm thanh đã được chỉnh lại cho hợp với game.', 'Thank you to everyone who shared their work. Some models and sounds were changed to fit the game.'))];
  for (const group of CREDITS) {
    out.push(el('h3', '', L(group.name)));
    for (const [work, author, licence] of group.works) out.push(line(work, author, el('span', 'kbd', licence)));
  }
  return out;
}

const TABS: ReadonlyArray<{ id: SettingsTab; name: L10n; build(i: SettingsWindowInput): HTMLElement[] }> = [
  { id: 'play', name: t('Cách chơi', 'Play'), build: playTab },
  { id: 'keys', name: t('Phím', 'Keys'), build: keysTab },
  { id: 'pad', name: t('Tay cầm', 'Controller'), build: padTab },
  { id: 'picture', name: t('Hình ảnh', 'Picture'), build: pictureTab },
  { id: 'sound', name: t('Âm thanh', 'Sound'), build: soundTab },
  { id: 'credits', name: t('Ghi công', 'Credits'), build: creditsTab },
];

export function openSettingsWindow(hud: HudManager, input: SettingsWindowInput): void {
  const before = hud.modalEl.querySelector<HTMLElement>('.book-body');
  const scroll = before?.dataset.tab === `set-${input.tab}` ? before.scrollTop : 0;
  hud.openCustomModal('book-mode', (host) => {
    const card = el('div', 'modal-card book-card');
    const head = el('div', 'quest-log-head');
    head.append(el('h2', '', tr('Cài đặt', 'Settings')), button(tr('Đóng', 'Close'), input.onClose, 'btn-secondary'));
    const tabs = el('div', 'book-tabs');
    for (const x of TABS) tabs.append(button(L(x.name), () => input.onTab(x.id), x.id === input.tab ? 'diff-pill active' : 'diff-pill'));
    const body = el('div', 'book-body');
    body.dataset.tab = `set-${input.tab}`;
    body.append(...TABS.find((x) => x.id === input.tab)!.build(input));
    card.append(head, tabs, body);
    host.append(card);
    body.scrollTop = scroll;
  });
}
