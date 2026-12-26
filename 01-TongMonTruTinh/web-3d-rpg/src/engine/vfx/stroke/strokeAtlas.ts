import * as THREE from 'three';

/** Shapes in the atlas, in cell order. All are drawn by code: no image files. */
export const STROKE_CELLS = [
  'needle', 'shard', 'leaf', 'petal',
  'droplet', 'crystal', 'flame', 'ember',
  'rock', 'puff', 'splat', 'star',
  'brushRing', 'bolt', 'crack', 'seal',
] as const;
export type StrokeCell = (typeof STROKE_CELLS)[number];

export const ATLAS_GRID = 4;
export const CELL_SIZE = 192;

/** Positive inside the shape and growing towards its middle; x and y run from -1 to 1. */
type Field = (x: number, y: number) => number;

const { abs, atan2, cos, exp, hypot, max, min, PI, pow, sin } = Math;
const hash = (n: number): number => {
  const s = sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Convex polygon given as [angle, distance] of its sides. */
const facets = (sides: ReadonlyArray<readonly [number, number]>): Field => (x, y) => {
  let d = 9;
  for (const [a, r] of sides) d = min(d, r - (x * cos(a) + y * sin(a)));
  return d;
};

function segment(x: number, y: number, ax: number, ay: number, bx: number, by: number, wa: number, wb: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return wa + (wb - wa) * t - hypot(x - ax - dx * t, y - ay - dy * t);
}

const polyline = (pts: ReadonlyArray<readonly [number, number]>, from: number, to: number) => (x: number, y: number): number => {
  let d = -9;
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const wa = from + ((to - from) * i) / n;
    const wb = from + ((to - from) * (i + 1)) / n;
    d = max(d, segment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], wa, wb));
  }
  return d;
};

const cracks = Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * PI * 2 + (hash(i) - 0.5) * 0.5;
  const reach = 0.6 + hash(i + 9) * 0.34;
  const pts = [0, 0.3, 0.62, 1].map((t, j) => {
    const bend = j === 0 ? 0 : (hash(i * 7 + j) - 0.5) * 0.6;
    return [cos(a + bend) * reach * t, sin(a + bend) * reach * t] as const;
  });
  return polyline(pts, 0.1, 0.005);
});

const bolt = polyline([[-0.8, 0.1], [-0.45, -0.24], [-0.3, 0.2], [0.18, -0.2], [0.34, 0.22], [0.92, -0.06]], 0.13, 0.02);

/** Bagua disc: two rings, eight trigrams and a taiji centre. */
const seal: Field = (x, y) => {
  const r = hypot(x, y);
  const a = atan2(y, x);
  let d = max(0.035 - abs(r - 0.88), 0.022 - abs(r - 0.5));
  const k = Math.round(a / (PI / 4));
  const local = a - k * (PI / 4);
  const along = r * sin(local);
  const out = r * cos(local);
  for (let bar = 0; bar < 3; bar++) {
    const broken = ((k + 8) >> bar) & 1;
    let line = min(0.026 - abs(out - (0.6 + bar * 0.09)), 0.15 - abs(along));
    if (broken) line = min(line, abs(along) - 0.03);
    d = max(d, line);
  }
  if (r < 0.4) {
    const upper = hypot(x, y - 0.19) < 0.19;
    const lower = hypot(x, y + 0.19) < 0.19;
    const light = upper || (x > 0 && !lower);
    const eye = min(hypot(x, y - 0.19), hypot(x, y + 0.19)) < 0.055;
    if (light !== eye) d = max(d, min(0.05, 0.4 - r + 0.01));
  }
  return d;
};

const FIELDS: Record<StrokeCell, Field> = {
  needle: (x, y) => 0.085 * pow(max(0, 1 - abs(x) / 0.96), 0.75) * (x < 0 ? 1 - abs(x) * 0.35 : 1) - abs(y),
  shard: facets([[0.35, 0.4], [1.75, 0.3], [2.75, 0.82], [4.15, 0.3], [5.75, 0.6]]),
  leaf: (x, y) => {
    const s = (x + 0.9) / 1.8;
    if (s <= 0 || s >= 1) return -1;
    const mid = 0.14 * sin(s * PI);
    const w = 0.4 * pow(sin(PI * pow(s, 0.8)), 0.9);
    const dy = abs(y - mid);
    const inside = w - dy;
    return inside <= 0 ? inside : inside * (1 - 0.8 * exp(-pow(dy / 0.035, 2)) * (1 - s * 0.6)) + 0.002;
  },
  petal: (x, y) => {
    const s = (x + 0.85) / 1.7;
    if (s <= 0) return -1;
    const w = 0.52 * pow(max(0, sin(PI * min(1, pow(s, 1.5) * 0.82))), 0.75);
    return min(w - abs(y), 0.72 - x + abs(y) * 0.7);
  },
  droplet: (x, y) => max(0.36 - hypot(x - 0.34, y), x < 0.4 && x > -0.92 ? 0.36 * pow((x + 0.92) / 1.3, 1.25) - abs(y) : -1),
  crystal: (x, y) => {
    const outer = facets([[1.0, 0.42], [-1.0, 0.42], [PI - 1.0, 0.42], [PI + 1.0, 0.42], [PI / 2, 0.26], [-PI / 2, 0.26]])(x, y);
    return outer <= 0 ? outer : outer * (y > 0.03 ? 1 : 0.55);
  },
  flame: (x, y) => {
    const s = (x + 0.88) / 1.78;
    if (s <= 0 || s >= 1) return -1;
    const mid = 0.16 * sin(s * 5.2) * s;
    const main = 0.4 * pow(sin(PI * pow(s, 0.55)), 0.9) * (1 - s * 0.35) - abs(y - mid);
    const side = segment(x, y, -0.3, 0.16, 0.28, 0.52, 0.17, 0.0);
    const side2 = segment(x, y, -0.35, -0.16, 0.1, -0.5, 0.15, 0.0);
    return max(main, side, side2);
  },
  ember: (x, y) => 0.55 - hypot(x, y * 1.15),
  rock: facets([[0.2, 0.66], [1.15, 0.58], [2.2, 0.7], [3.1, 0.62], [4.1, 0.6], [5.2, 0.72]]),
  puff: (x, y) => {
    // A lumpy disc: it stays one cloud while it dissolves.
    const a = atan2(y, x);
    const lumps = 0.09 * abs(sin(a * 2.5 + 0.6)) + 0.06 * abs(sin(a * 4 + 2));
    return 0.62 + lumps * 1.4 - hypot(x, y * 1.12);
  },
  splat: (x, y) => {
    const a = atan2(y, x);
    const r = hypot(x, y);
    const k = 11;
    const cell = Math.floor(((a + PI) / (2 * PI)) * k) % k;
    const local = ((a + PI) / (2 * PI)) * k - Math.floor(((a + PI) / (2 * PI)) * k);
    const spike = pow(sin(local * PI), 3) * (0.12 + hash(cell + 5) * 0.46);
    let d = 0.36 + spike - r;
    for (let i = 0; i < 6; i++) {
      const b = hash(i + 21) * PI * 2;
      const q = 0.72 + hash(i + 31) * 0.14;
      d = max(d, 0.035 + hash(i + 41) * 0.05 - hypot(x - cos(b) * q, y - sin(b) * q));
    }
    return d;
  },
  star: (x, y) => {
    const a = atan2(y, x);
    const r = hypot(x, y);
    const long = pow(abs(cos(a * 2)), 14) * 0.72;
    const short = pow(abs(cos(a * 2 + PI / 2)), 10) * 0.34;
    return 0.2 + long + short - r;
  },
  brushRing: (x, y) => {
    const t = (atan2(y, x) + PI) / (2 * PI);
    return 0.02 + 0.14 * pow(t, 0.8) * min(1, (1 - t) * 14) - abs(hypot(x, y) - 0.76);
  },
  bolt: (x, y) => bolt(x, y),
  crack: (x, y) => cracks.reduce((d, f) => max(d, f(x, y)), -9),
  seal,
};

/** One byte per texel: 0 outside the shape, 255 in its middle. */
export function buildStrokeAtlas(cell = CELL_SIZE): Uint8Array<ArrayBuffer> {
  const side = cell * ATLAS_GRID;
  const out = new Uint8Array(side * side);
  const values = new Float32Array(cell * cell);
  STROKE_CELLS.forEach((name, index) => {
    const field = FIELDS[name];
    let peak = 1e-6;
    for (let j = 0; j < cell; j++) {
      for (let i = 0; i < cell; i++) {
        const v = field(((i + 0.5) / cell) * 2 - 1, ((j + 0.5) / cell) * 2 - 1);
        values[j * cell + i] = v;
        if (v > peak) peak = v;
      }
    }
    const ox = (index % ATLAS_GRID) * cell;
    const oy = Math.floor(index / ATLAS_GRID) * cell;
    for (let j = 0; j < cell; j++) {
      for (let i = 0; i < cell; i++) {
        // The edge sits at 64, so filtering still has room on the outside.
        const v = values[j * cell + i] / peak;
        out[(oy + j) * side + ox + i] = Math.round(min(255, max(0, 64 + v * 191)));
      }
    }
  });
  return out;
}

/** Tileable value noise with three octaves. */
export function buildStrokeNoise(size = 128): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size * size);
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      let amp = 0.55;
      for (let o = 0, cells = 8; o < 3; o++, cells *= 2) {
        const fx = (x / size) * cells;
        const fy = (y / size) * cells;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const at = (i: number, j: number): number => hash((i % cells) * 17.3 + (j % cells) * 91.7 + o * 311);
        const tx = smooth(fx - ix);
        const ty = smooth(fy - iy);
        const a = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx;
        const b = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx;
        v += (a * (1 - ty) + b * ty) * amp;
        amp *= 0.5;
      }
      out[y * size + x] = Math.round(min(1, v) * 255);
    }
  }
  return out;
}

function redTexture(data: Uint8Array<ArrayBuffer>, side: number, wrap: THREE.Wrapping): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, side, side, THREE.RedFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = wrap;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

let shared: { atlas: THREE.DataTexture; noise: THREE.DataTexture } | null = null;

export function strokeTextures(): { atlas: THREE.DataTexture; noise: THREE.DataTexture } {
  shared ??= {
    atlas: redTexture(buildStrokeAtlas(), CELL_SIZE * ATLAS_GRID, THREE.ClampToEdgeWrapping),
    noise: redTexture(buildStrokeNoise(), 128, THREE.RepeatWrapping),
  };
  return shared;
}
