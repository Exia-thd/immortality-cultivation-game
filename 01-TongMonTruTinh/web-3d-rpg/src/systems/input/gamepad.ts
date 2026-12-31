/** Standard mapping of an Xbox-style pad (PlayStation pads report the same numbers). */
export const PAD = {
  A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15,
} as const;

/** What a button does: a key of the keyboard by its default code, or a mouse button. */
export type PadJob = string;

const PLAIN: Readonly<Record<number, PadJob>> = {
  [PAD.A]: 'Space',
  [PAD.B]: 'ShiftLeft',
  [PAD.X]: 'attack',
  [PAD.Y]: 'heavy',
  [PAD.LB]: 'KeyF',
  [PAD.LT]: 'KeyE',
  [PAD.RT]: 'KeyX',
  [PAD.BACK]: 'KeyM',
  [PAD.START]: 'Tab',
  [PAD.L3]: 'KeyG',
  [PAD.R3]: 'KeyV',
  [PAD.UP]: 'F1',
  [PAD.RIGHT]: 'F2',
  [PAD.DOWN]: 'F3',
  [PAD.LEFT]: 'F4',
};

/** While RB is held. */
const SHIFTED: Readonly<Record<number, PadJob>> = {
  [PAD.X]: 'Digit1',
  [PAD.Y]: 'Digit2',
  [PAD.B]: 'Digit3',
  [PAD.A]: 'Digit4',
  [PAD.UP]: 'KeyQ',
  [PAD.LEFT]: 'KeyR',
  [PAD.DOWN]: 'KeyL',
  [PAD.RIGHT]: 'KeyC',
  [PAD.BACK]: 'KeyJ',
  [PAD.START]: 'KeyP',
  [PAD.R3]: 'KeyN',
};

export function padJob(button: number, shifted: boolean): PadJob | undefined {
  return (shifted ? SHIFTED[button] : undefined) ?? PLAIN[button];
}

/** Round dead zone, rescaled so that the stick starts from zero at its edge. */
export function stick(x: number, y: number, dead = 0.18): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len <= dead) return { x: 0, y: 0 };
  const k = Math.min(1, (len - dead) / (1 - dead)) / len;
  return { x: x * k, y: y * k };
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The item to move to from `from`: the nearest one ahead, with sideways distance counting double. */
export function nextFocus(from: Box | null, boxes: readonly Box[], dx: number, dy: number): number {
  if (!from) return boxes.length ? 0 : -1;
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    const x = b.left + b.width / 2 - cx;
    const y = b.top + b.height / 2 - cy;
    const ahead = x * dx + y * dy;
    if (ahead < 4) return;
    const score = ahead + Math.abs(x * dy - y * dx) * 2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}
