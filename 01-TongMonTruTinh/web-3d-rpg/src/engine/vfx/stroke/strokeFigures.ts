/**
 * Large drawings of the atlas: creatures, emblems and warning signs. x points right and y up, from
 * -1 to 1. Unlike the small shapes they have drawn detail: ink lines and bright parts.
 */
type Field = (x: number, y: number) => number;
type Point = readonly [number, number];

const { abs, atan2, cos, max, min, PI, pow, sin, sqrt } = Math;
/** Much faster than Math.hypot, which guards against overflow. */
const hypot = (x: number, y: number): number => sqrt(x * x + y * y);

const BODY = 0.42;
/** Flat body with a thin rim; `ink` lines go down to the rim tone, `light` goes up to the core tone. */
function draw(shape: number, ink = -1, light = -1): number {
  if (shape <= 0) return max(-1, shape * 4);
  let v = min(BODY, shape * 6);
  if (ink > 0) v = min(v, max(0.03, BODY - ink * 22));
  if (light > 0) v = max(v, min(1, BODY + light * 22));
  return v;
}

const disc = (x: number, y: number, cx: number, cy: number, r: number): number => r - hypot(x - cx, y - cy);
const oval = (x: number, y: number, cx: number, cy: number, a: number, b: number): number => (1 - hypot((x - cx) / a, (y - cy) / b)) * min(a, b);

function stroke(x: number, y: number, ax: number, ay: number, bx: number, by: number, wa: number, wb: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return wa + (wb - wa) * t - hypot(x - ax - dx * t, y - ay - dy * t);
}

function path(x: number, y: number, pts: readonly Point[], from: number, to: number): number {
  const n = pts.length - 1;
  let d = -9;
  for (let i = 0; i < n; i++) d = max(d, stroke(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n));
  return d;
}

/** Convex polygon, corners counter-clockwise. */
function poly(x: number, y: number, pts: readonly Point[]): number {
  let d = 9;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    const len = hypot(bx - ax, by - ay);
    d = min(d, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / len);
  }
  return d;
}

/** Union of overlapping pieces with an ink line where two of them meet. */
function layered(parts: readonly number[]): { shape: number; ink: number } {
  let a = -9;
  let b = -9;
  for (const p of parts) {
    if (p > a) {
      b = a;
      a = p;
    } else if (p > b) b = p;
  }
  return { shape: a, ink: b > 0 ? 0.014 - (a - b) : -1 };
}

/** Angle to the nearest of `n` equal spokes. */
const spoke = (a: number, n: number, turn = 0): number => {
  const step = (2 * PI) / n;
  return a - turn - Math.round((a - turn) / step) * step;
};

const WING_TIPS: readonly Point[] = [[0.42, 0.9], [0.62, 0.78], [0.78, 0.6], [0.88, 0.38], [0.88, 0.14], [0.78, -0.08], [0.6, -0.24]];
const DIPPER: readonly Point[] = [[-0.72, 0.3], [-0.44, 0.4], [-0.18, 0.24], [0.06, 0.08], [0.12, -0.28], [0.56, -0.34], [0.62, 0.04]];

export const FIGURES = {
  /** Long head with horns, mane and whiskers, looking right. */
  dragonHead: (x, y) => {
    const mane = [[-0.93, 0.34], [-0.95, 0.06], [-0.93, -0.22], [-0.78, -0.5]].map(([tx, ty]) => stroke(x, y, -0.36, 0, tx, ty, 0.2, 0.0));
    const horn = path(x, y, [[-0.26, 0.24], [-0.46, 0.56], [-0.82, 0.76]], 0.075, 0.008);
    const horn2 = path(x, y, [[-0.12, 0.24], [-0.22, 0.6], [-0.5, 0.86]], 0.06, 0.008);
    const skull = disc(x, y, -0.24, 0.04, 0.3);
    const snout = poly(x, y, [[-0.3, -0.12], [0.8, -0.06], [0.88, 0.06], [0.8, 0.17], [0.3, 0.21], [-0.24, 0.36]]);
    const nose = disc(x, y, 0.73, 0.11, 0.12);
    const jaw = path(x, y, [[-0.26, -0.16], [0.2, -0.36], [0.62, -0.36]], 0.13, 0.05);
    const beard = path(x, y, [[0.05, -0.38], [-0.04, -0.62], [-0.2, -0.84]], 0.07, 0.004);
    const whisker = path(x, y, [[0.74, 0.02], [0.93, -0.18], [0.84, -0.52], [0.66, -0.7]], 0.032, 0.004);
    const { shape, ink } = layered([...mane, horn, horn2, max(skull, snout, nose), jaw, beard, whisker]);
    const brow = stroke(x, y, -0.2, 0.3, 0.14, 0.17, 0.035, 0.01);
    const fangs = max(...[0.12, 0.34, 0.56, 0.7].map((fx) => poly(x, y, [[fx, -0.24], [fx + 0.05, -0.06], [fx - 0.05, -0.06]])));
    return draw(max(shape, fangs), max(ink, brow, disc(x, y, 0.78, 0.13, 0.03)), max(fangs, disc(x, y, 0.0, 0.13, 0.05), oval(x, y, 0.5, 0.11, 0.2, 0.022)));
  },
  /** Seen from the front with raised wings and a long tail. */
  phoenix: (x, y) => {
    const ax = abs(x);
    const wing = WING_TIPS.map(([tx, ty]) => max(stroke(ax, y, 0.06, 0.06, tx * 0.62, ty * 0.62 + 0.04, 0.05, 0.075), stroke(ax, y, tx * 0.62, ty * 0.62 + 0.04, tx, ty, 0.075, 0.012)));
    const tail = ([[0.0, -0.94], [0.2, -0.88], [0.42, -0.74]] as const).map(([tx, ty]) => path(ax, y, [[0, -0.2], [tx * 0.4, -0.52], [tx, ty]], 0.05, 0.03));
    const eyes = max(disc(ax, y, 0, -0.86, 0.075), disc(ax, y, 0.19, -0.82, 0.07), disc(ax, y, 0.4, -0.71, 0.065));
    const body = max(oval(x, y, 0, -0.03, 0.14, 0.3), stroke(x, y, 0, 0.14, 0.03, 0.42, 0.1, 0.085), disc(x, y, 0.04, 0.47, 0.12));
    const beak = stroke(x, y, 0.12, 0.48, 0.28, 0.42, 0.05, 0.0);
    const crest = max(stroke(x, y, 0.02, 0.52, -0.1, 0.76, 0.028, 0.012), stroke(x, y, 0.04, 0.53, 0.02, 0.84, 0.028, 0.012), stroke(x, y, 0.06, 0.52, 0.15, 0.76, 0.028, 0.012));
    const { shape, ink } = layered([...wing, max(...tail, eyes), max(body, beak, crest)]);
    return draw(shape, max(ink, disc(x, y, 0.08, 0.5, 0.024)), max(oval(x, y, 0, 0, 0.07, 0.2), stroke(ax, y, 0.1, 0.12, 0.46, 0.42, 0.05, 0.012), disc(ax, y, 0, -0.86, 0.035), disc(ax, y, 0.19, -0.82, 0.032), disc(ax, y, 0.4, -0.71, 0.03)));
  },
  butterfly: (x, y) => {
    const ax = abs(x);
    const upper = max(oval(ax * 0.82 - y * 0.57, ax * 0.57 + y * 0.82, 0.12, 0.52, 0.3, 0.42), stroke(ax, y, 0.02, 0.05, 0.5, 0.5, 0.08, 0.3));
    const lower = max(oval(ax, y, 0.32, -0.3, 0.32, 0.32), stroke(ax, y, 0.4, -0.5, 0.52, -0.86, 0.1, 0.02));
    const body = max(stroke(x, y, 0, 0.24, 0, -0.4, 0.055, 0.02), path(ax, y, [[0.01, 0.24], [0.1, 0.56], [0.24, 0.7]], 0.016, 0.012));
    const { shape, ink } = layered([upper, lower, body]);
    const veins = max(...([[0.8, 0.5], [0.62, 0.72], [0.62, -0.4], [0.4, -0.62]] as const).map(([tx, ty]) => stroke(ax, y, 0.04, 0, tx, ty, 0.012, 0.004)));
    return draw(shape, max(ink, veins), max(disc(ax, y, 0.62, 0.52, 0.1), disc(ax, y, 0.4, 0.3, 0.06), disc(ax, y, 0.42, -0.4, 0.09)));
  },
  bat: (x, y) => {
    const ax = abs(x);
    const s = min(1, ax / 0.94);
    const top = 0.1 + 0.36 * pow(sin(PI * pow(s, 0.8)), 0.8);
    const low = -0.3 + 0.4 * s * s + 0.15 * abs(sin(s * PI * 3));
    const wing = min(top - y, y - low, 0.94 - ax) * 0.8;
    const body = max(oval(x, y, 0, -0.06, 0.12, 0.3), disc(x, y, 0, 0.26, 0.13), stroke(ax, y, 0.07, 0.32, 0.13, 0.5, 0.05, 0));
    const { shape, ink } = layered([wing, body]);
    const bones = max(stroke(ax, y, 0.1, 0.1, 0.36, 0.42, 0.014, 0.01), stroke(ax, y, 0.36, 0.42, 0.32, -0.2, 0.014, 0.004), stroke(ax, y, 0.36, 0.42, 0.64, -0.06, 0.014, 0.004));
    return draw(shape, max(ink, bones), disc(ax, y, 0.055, 0.28, 0.032));
  },
  fox: (x, y) => {
    const ax = abs(x);
    const face = max(poly(ax, y, [[-0.3, -0.05], [0, -0.68], [0.24, -0.34], [0.62, -0.02], [0.44, 0.32], [-0.3, 0.38]]), -9);
    const ear = poly(ax, y, [[0.08, 0.3], [0.5, 0.18], [0.54, 0.92]]);
    const eye = stroke(ax, y, 0.14, -0.04, 0.36, 0.12, 0.022, 0.03);
    const cheek = poly(ax, y, [[0.05, -0.5], [0.2, -0.34], [0.5, -0.08], [0.16, -0.18]]);
    return draw(max(face, ear), max(eye, disc(x, y, 0, -0.6, 0.05), ear > 0 && face < 0.02 ? -1 : -1), max(poly(ax, y, [[0.24, 0.36], [0.44, 0.3], [0.47, 0.7]]), oval(x, y, 0, 0.2, 0.05, 0.12), cheek));
  },
  cat: (x, y) => {
    const ax = abs(x);
    const face = oval(x, y, 0, -0.14, 0.62, 0.5);
    const ear = poly(ax, y, [[0.14, 0.2], [0.58, 0.05], [0.54, 0.78]]);
    const whisker = max(stroke(ax, y, 0.4, -0.24, 0.93, -0.14, 0.022, 0.008), stroke(ax, y, 0.4, -0.32, 0.9, -0.42, 0.022, 0.008));
    const eye = oval(ax, y, 0.25, -0.05, 0.13, 0.085);
    const mouth = path(ax, y, [[0, -0.28], [0.06, -0.38], [0.16, -0.36]], 0.018, 0.01);
    return draw(max(face, ear, whisker), max(oval(ax, y, 0.25, -0.05, 0.028, 0.08), mouth, disc(x, y, 0, -0.25, 0.035), eye > -0.03 && eye < 0 ? 0.012 : -1), eye > 0 && abs(ax - 0.25) > 0.028 ? eye : poly(ax, y, [[0.3, 0.26], [0.48, 0.18], [0.48, 0.56]]));
  },
  paw: (x, y) => {
    const ax = abs(x);
    const pad = max(oval(x, y, 0, -0.32, 0.44, 0.32), disc(ax, y, 0.22, -0.42, 0.26));
    const toes = max(oval(ax, y, 0.22, 0.42, 0.18, 0.26), oval(ax, y, 0.62, 0.1, 0.17, 0.24));
    const claws = max(stroke(ax, y, 0.22, 0.66, 0.24, 0.92, 0.05, 0), stroke(ax, y, 0.68, 0.3, 0.78, 0.54, 0.05, 0));
    return draw(max(pad, toes, claws), -1, max(oval(x, y, 0, -0.32, 0.26, 0.16), oval(ax, y, 0.22, 0.42, 0.08, 0.13), oval(ax, y, 0.62, 0.1, 0.07, 0.12)));
  },
  /** Cherry or plum blossom: five notched petals. */
  sakura: (x, y) => {
    const a = atan2(y, x);
    const r = hypot(x, y);
    const b = spoke(a, 5, PI / 2);
    const along = r * cos(b);
    const across = abs(r * sin(b));
    const s = along / 0.9;
    const petal = s <= 0 ? -1 : min(0.4 * pow(max(0, sin(PI * min(1, pow(s, 1.25) * 0.78 + 0.05))), 0.8) - across, 0.8 - along + across * 0.6);
    const stamen = max(min(0.016 - across, 0.36 - along), 0.04 - hypot(along - 0.38, across));
    return draw(petal, max(0.014 - abs(PI / 5 - abs(b)) * r, 0.012 - across > 0 && along > 0.5 && along < 0.68 ? 0.012 - across : -1), max(stamen, 0.1 - r));
  },
  sunflower: (x, y) => {
    const a = atan2(y, x);
    const r = hypot(x, y);
    const row = (turn: number, to: number): number => {
      const b = spoke(a, 14, turn);
      const s = (r * cos(b) - 0.3) / (to - 0.3);
      return s <= 0 || s >= 1 ? -1 : 0.13 * pow(sin(PI * pow(s, 0.75)), 0.8) - abs(r * sin(b));
    };
    const { shape, ink } = layered([row(0, 0.94), row(PI / 14, 0.82), 0.4 - r]);
    const seeds = r < 0.34 ? 0.02 - abs(((r * 14 + (a * 3) / PI) % 1) - 0.5) * 0.06 : -1;
    return draw(shape, max(ink, seeds), max(0.022 - abs(r - 0.4), row(0, 0.94) > 0.07 && r > 0.55 ? 0.02 : -1));
  },
  snowflake: (x, y) => {
    const b = spoke(atan2(y, x), 6, PI / 2);
    const r = hypot(x, y);
    const u = r * cos(b);
    const v = abs(r * sin(b));
    const arm = max(stroke(u, v, 0, 0, 0.92, 0, 0.055, 0.03), stroke(u, v, 0.34, 0, 0.56, 0.2, 0.045, 0.02), stroke(u, v, 0.58, 0, 0.78, 0.18, 0.04, 0.018), 0.035 - abs(u - 0.26));
    return draw(max(arm, poly(u, v, [[0.8, 0], [0.86, -0.08], [0.95, 0], [0.86, 0.08]])), -1, max(0.02 - v, stroke(u, v, 0.34, 0, 0.56, 0.2, 0.012, 0.004)));
  },
  /** Thin crescent. */
  moon: (x, y) => {
    const shape = min(disc(x, y, 0, 0, 0.88), hypot(x - 0.36, y - 0.2) - 0.72);
    return draw(shape, -1, min(disc(x, y, -0.02, -0.01, 0.84), hypot(x - 0.24, y - 0.13) - 0.8));
  },
  /** Black disc in a burning ring. */
  eclipse: (x, y) => {
    const a = atan2(y, x);
    const r = hypot(x, y);
    const tongues = 0.76 + 0.07 * sin(a * 9 + 1) + 0.05 * sin(a * 14 + 2) + 0.03 * sin(a * 23);
    return draw(tongues - r, 0.58 - r, 0.05 - abs(r - 0.63));
  },
  /** Square imperial seal with the character 天 (heaven). */
  jadeSeal: (x, y) => {
    const m = max(abs(x), abs(y));
    const mark = max(
      stroke(x, y, -0.3, 0.4, 0.3, 0.4, 0.05, 0.05),
      stroke(x, y, -0.44, 0.08, 0.44, 0.08, 0.05, 0.05),
      path(x, y, [[0, 0.4], [-0.04, 0.04], [-0.42, -0.48]], 0.055, 0.03),
      path(x, y, [[0, 0.06], [0.14, -0.2], [0.44, -0.48]], 0.055, 0.045)
    );
    return draw(0.9 - m, 0.03 - abs(m - 0.62), max(mark, 0.045 - abs(m - 0.76)));
  },
  /** Three arms winding out of the middle. */
  spiral: (x, y) => {
    const r = hypot(x, y);
    const t = (((r * 1.5 - (atan2(y, x) / (2 * PI)) * 3 + 3) % 1) + 1) % 1;
    const band = 0.13 * (1 - r * 0.45) - abs(t - 0.5) * 0.36;
    return draw(max(min(band, 0.92 - r), 0.1 - r), -1, max(min(band - 0.075, 0.8 - r), 0.06 - r));
  },
  /** Round cloud with curls, as on old scrolls. */
  cloud: (x, y) => {
    const { shape, ink } = layered([disc(x, y, -0.48, -0.06, 0.34), disc(x, y, 0.02, 0.18, 0.44), disc(x, y, 0.52, -0.02, 0.35), oval(x, y, 0, -0.28, 0.92, 0.2)]);
    const curl = (cx: number, cy: number, r: number): number => (y > cy - r * 0.2 || x < cx ? 0.016 - abs(hypot(x - cx, y - cy) - r) : -1);
    return draw(shape, max(ink, curl(-0.46, -0.06, 0.17), curl(0.02, 0.18, 0.23), curl(0.52, -0.02, 0.17)), max(min(0.02 - abs(hypot(x - 0.02, y - 0.18) - 0.35), y - 0.3), min(0.018 - abs(hypot(x + 0.48, y + 0.06) - 0.26), y - 0.02)));
  },
  /** Honeycomb of light lines in a hexagon. */
  hexgrid: (x, y) => {
    const hex = (px: number, py: number): number => max(abs(px), abs(px) * 0.5 + abs(py) * 0.866);
    const w = 0.3;
    const h = w * 1.732;
    const mod = (v: number, m: number): number => ((v % m) + m) % m;
    const near = min(hex(mod(x, w) - w / 2, mod(y, h) - h / 2), hex(mod(x + w / 2, w) - w / 2, mod(y + h / 2, h) - h / 2));
    const edge = 0.82 - hex(x, y);
    const lines = min(near - 0.122, edge);
    return draw(max(lines, min(edge, hex(x, y) - 0.74)), -1, max(min(near - 0.138, edge - 0.08), 0.02 - abs(hex(x, y) - 0.78)));
  },
  rose: (x, y) => {
    const a = atan2(y, x);
    const r = hypot(x, y);
    let ink = -1;
    for (let i = 0; i < 4; i++) {
      const at = 0.17 + i * 0.17;
      ink = max(ink, 0.016 - abs(r - at - 0.05 * abs(sin(a * 2.5 + i * 1.1)) - 0.03 * sin(a + i * 2)));
    }
    return draw(0.8 + 0.08 * abs(sin(a * 2.5 + 0.3)) - r, ink, max(0.05 - r, min(0.03 - abs(r - 0.72), cos(a - 2.1) - 0.5)));
  },
  /** The Big Dipper in a ring. */
  starmap: (x, y) => {
    const r = hypot(x, y);
    const line = path(x, y, DIPPER, 0.014, 0.014);
    let star = -9;
    for (const [sx, sy] of DIPPER) {
      const d = hypot(x - sx, y - sy);
      star = max(star, 0.045 + 0.075 * pow(abs(cos(atan2(y - sy, x - sx) * 2)), 12) - d);
    }
    const ticks = min(0.03 - abs(spoke(atan2(y, x), 28)) * r, 0.05 - abs(r - 0.83));
    return draw(max(line, star, 0.022 - abs(r - 0.91), ticks), -1, max(star - 0.018, 0.008 - abs(r - 0.91)));
  },
  ball: (x, y) => {
    const r = hypot(x, y);
    let ink = -1;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 2 * PI + 0.4;
      const u = x * cos(a) + y * sin(a);
      const v = y * cos(a) - x * sin(a);
      ink = max(ink, u > 0 ? 0.018 - abs(v - 0.3 * u * u) : -1, u > 0.15 ? 0.014 - abs(v - 0.24 - 0.2 * u * u) : -1);
    }
    return draw(0.86 - r, ink, oval(x, y, -0.34, 0.42, 0.2, 0.12));
  },
  /** Shield: this blow can be blocked. */
  guardSign: (x, y) => {
    const ax = abs(x);
    const shape = min(0.66 - ax, 0.78 - y - ax * 0.1, (y + 0.88 - pow(ax / 0.66, 2) * 0.75) * 0.7);
    return draw(shape, shape > 0.1 && shape < 0.15 ? 0.02 : -1, path(x, y, [[-0.28, 0.08], [-0.06, -0.2], [0.32, 0.36]], 0.075, 0.075));
  },
  /** Triangle with an exclamation mark: this blow must be dodged. */
  dodgeSign: (x, y) => {
    const shape = poly(x, y, [[-0.9, -0.72], [0.9, -0.72], [0, 0.86]]);
    return draw(shape, shape > 0.08 && shape < 0.12 ? 0.02 : -1, max(stroke(x, y, 0, 0.26, 0, -0.2, 0.085, 0.045), disc(x, y, 0, -0.42, 0.08)));
  },
} satisfies Record<string, Field>;

export type FigureCell = keyof typeof FIGURES;
export const FIGURE_CELLS = Object.keys(FIGURES) as FigureCell[];
