import type { ElementType, UltimateKind } from '../../core/types';
import type { StrokeCell } from '../../engine/vfx/stroke/strokeAtlas';

/** `r` is a share of the ultimate's radius, `h` metres above the ground, `t` seconds after the cast. */
interface Common {
  t?: number;
  /** Defaults to the colour of the element; 'accent' is the hero's own colour. */
  color?: number | 'accent';
}

export type UltimateStep = Common &
  (
    | { use: 'sign'; cell: StrokeCell; r: number; seconds?: number; spin?: number; glow?: number }
    | { use: 'ring'; r: number; count?: number; gap?: number }
    /** With `count`, several stand in a circle of radius `r`. */
    | { use: 'figure'; cell: StrokeCell; size: number; h: readonly [number, number]; seconds: number; travel?: number; beat?: number; growth?: number; glow?: number; drop?: boolean; spin?: number; angle?: number; count?: number; r?: number; gap?: number; hold?: number }
    | { use: 'dragon'; count: number; r: readonly [number, number]; h: readonly [number, number]; turns: number; width: number; seconds: number; travel: number }
    | { use: 'tails'; count: number; r: number; h: number; width: number; seconds: number; turns?: number; wave?: number }
    | { use: 'rain'; count: number; r: number; element?: ElementType }
    | { use: 'rise'; count: number; r: number; element?: ElementType; scale?: number }
    | { use: 'burst'; cell: StrokeCell; count: number; size: readonly [number, number]; speed: readonly [number, number]; life: readonly [number, number]; h?: number; gravity?: number; glow?: number; flat?: boolean; stretch?: number }
    /** Drifts over the area; negative `rise` falls. */
    | { use: 'float'; cell: StrokeCell; count: number; r: number; size: readonly [number, number]; seconds: number; rise: number; h?: number; glow?: number }
    | { use: 'slashes'; count: number; gap: number; r: number; inner?: number }
    | { use: 'cuts'; count: number; gap: number; r: number; width: number }
    | { use: 'pillars'; count: number; r: number; h: number; width: number; wave?: number; glow?: number }
    | { use: 'vortex'; levels: number; r: number; h: number; laps: number; other?: number }
    | { use: 'strikes'; count: number; r: number; gap: number; scale: number }
    | { use: 'cracks'; count: number; r: number }
    | { use: 'waves'; count: number; rows: number; size: number }
  );

export interface UltimateLook {
  element: ElementType;
  /** Seconds from the button to the blow: damage, sound and shake wait for it. */
  beat: number;
  /** How dark it gets behind the effect. */
  dim: number;
  steps: readonly UltimateStep[];
}

const PINK = 0xff8fbd;
const ICE = 0x9fe0ff;
const GOLD = 0xffc23d;
const VIOLET = 0xa45cff;
const BLOOD = 0xd3173a;
const AQUA = 0x35c8e8;

/** Every ultimate runs in three beats and is told apart by its emblem on the ground and its figure. */
export const ULTIMATE_LOOKS: Record<UltimateKind, UltimateLook> = {
  // --- Lightning ---
  thunder_ancestor: {
    element: 'Loi', beat: 0.16, dim: 0.5,
    steps: [
      { use: 'sign', cell: 'seal', r: 0.85, seconds: 2.4, spin: 0.35 },
      { use: 'figure', cell: 'cloud', size: 3.4, h: [8.2, 7.4], seconds: 2.5, color: 0x4d3a86, glow: 0.35, growth: 1.12, hold: 0.75 },
      { use: 'figure', cell: 'cloud', size: 2, h: [6.8, 6.6], seconds: 2.4, color: 0x64509e, glow: 0.35, count: 4, r: 0.55, hold: 0.75, t: 0.05 },
      { use: 'strikes', count: 1, r: 0, gap: 0, scale: 1.7, t: 0.14 },
      { use: 'ring', r: 1, t: 0.16 },
    ],
  },
  kimono_iaido: {
    element: 'Loi', beat: 0.22, dim: 0.55,
    steps: [
      { use: 'figure', cell: 'moon', size: 2.6, h: [4.6, 4.8], seconds: 1.7, color: 0xb9c4ff, glow: 0.8 },
      { use: 'cuts', count: 1, gap: 0, r: 1.25, width: 0.3, t: 0.18, color: 0xe6e9ff },
      { use: 'cuts', count: 9, gap: 0.05, r: 0.95, width: 0.13, t: 0.34 },
      { use: 'strikes', count: 4, r: 0.6, gap: 0.09, scale: 0.8, t: 0.78 },
      { use: 'ring', r: 1, t: 0.8 },
    ],
  },
  dream_butterfly_storm: {
    element: 'Loi', beat: 0.18, dim: 0.42,
    steps: [
      { use: 'sign', cell: 'spiral', r: 0.8, spin: -1.1, seconds: 2.1 },
      { use: 'figure', cell: 'butterfly', size: 3, h: [1.6, 4.4], seconds: 2.2, travel: 0.7, beat: 2.2, color: 0xc66bff },
      { use: 'figure', cell: 'butterfly', size: 0.8, h: [0.8, 3.2], seconds: 1.9, travel: 1.4, beat: 4, count: 7, r: 0.65, color: PINK, t: 0.1, gap: 0.05 },
      { use: 'burst', cell: 'butterfly', count: 26, size: [0.18, 0.36], speed: [3, 7], life: [0.8, 1.5], gravity: -1, color: 0xe0a0ff, t: 0.16 },
      { use: 'strikes', count: 3, r: 0.6, gap: 0.16, scale: 0.65, t: 0.3 },
      { use: 'ring', r: 1, t: 0.16, color: PINK },
    ],
  },
  shadow_velvet_storm: {
    element: 'Loi', beat: 0.16, dim: 0.55,
    steps: [
      { use: 'sign', cell: 'moon', r: 0.8, spin: 0.5, color: 0x7a3dd0, seconds: 2 },
      { use: 'tails', count: 6, r: 0.75, h: 5.6, width: 0.36, turns: 0.6, wave: 0.5, seconds: 1.9, color: 0x5b2a96 },
      { use: 'vortex', levels: 4, r: 0.75, h: 3.6, laps: 2, other: 0x2a1840 },
      { use: 'strikes', count: 6, r: 0.75, gap: 0.12, scale: 0.75, t: 0.16 },
      { use: 'float', cell: 'petal', count: 26, r: 0.85, size: [0.14, 0.26], seconds: 1.7, rise: 1.2, color: 0x3b1c5c, glow: 0.1 },
      { use: 'ring', r: 1, t: 0.14 },
    ],
  },
  school_sakura_barrage: {
    element: 'Loi', beat: 0.14, dim: 0.35,
    steps: [
      { use: 'sign', cell: 'sakura', r: 0.8, spin: 0.7, color: PINK, seconds: 1.8 },
      { use: 'slashes', count: 5, gap: 0.09, r: 0.62, color: 0x7aa7ff },
      { use: 'strikes', count: 5, r: 0.7, gap: 0.11, scale: 0.7, t: 0.14 },
      { use: 'burst', cell: 'petal', count: 34, size: [0.13, 0.24], speed: [3, 8], life: [0.8, 1.4], gravity: 0.8, color: PINK, glow: 0.3, t: 0.12 },
      { use: 'ring', r: 1, t: 0.12 },
    ],
  },
  neon_punk_shockwave: {
    element: 'Loi', beat: 0.14, dim: 0.55,
    steps: [
      { use: 'sign', cell: 'hexgrid', r: 0.95, color: 0x38e8ff, glow: 1, seconds: 2 },
      { use: 'ring', r: 1, count: 4, gap: 0.17, t: 0.12, color: 0xff3fb4 },
      { use: 'pillars', count: 8, r: 0.78, h: 6, width: 0.13, glow: 1, color: 0x38e8ff, t: 0.12 },
      { use: 'pillars', count: 4, r: 0.4, h: 7.5, width: 0.2, glow: 1, color: 0xff3fb4, t: 0.22 },
      { use: 'strikes', count: 5, r: 0.6, gap: 0.14, scale: 0.7, t: 0.2 },
      { use: 'burst', cell: 'shard', count: 24, size: [0.1, 0.24], speed: [6, 13], life: [0.4, 0.8], color: 0x38e8ff, t: 0.12 },
    ],
  },
  // --- Metal, ice and blades ---
  frost_domain: {
    element: 'Kim', beat: 0.16, dim: 0.35,
    steps: [
      { use: 'sign', cell: 'snowflake', r: 0.95, color: ICE, glow: 0.8, seconds: 2.3, spin: 0.12 },
      { use: 'rise', element: 'Thuy', count: 20, r: 0.86, t: 0.12, scale: 1.7 },
      { use: 'rain', count: 9, r: 0.7, color: 0x8fd4ff, t: 0.2 },
      { use: 'float', cell: 'snowflake', count: 24, r: 0.9, size: [0.14, 0.28], seconds: 1.9, rise: -1.1, h: 4, color: 0xd6f1ff },
      { use: 'ring', r: 1, t: 0.12, color: ICE },
    ],
  },
  abyssal_empress_domain: {
    element: 'Kim', beat: 0.18, dim: 0.5,
    steps: [
      { use: 'sign', cell: 'snowflake', r: 1, color: 0x4d8fe0, glow: 0.6, seconds: 2.4, spin: -0.2 },
      { use: 'figure', cell: 'crystal', size: 4.2, h: [0.2, 3.7], seconds: 2.2, travel: 0.22, angle: Math.PI / 2, color: 0x7cc2ff, glow: 0.4, hold: 0.7, t: 0.06 },
      { use: 'figure', cell: 'crystal', size: 2.5, h: [0, 2.1], seconds: 2, travel: 0.2, angle: Math.PI / 2, color: 0x5fa8f0, glow: 0.35, count: 8, r: 0.62, gap: 0.025, hold: 0.7, t: 0.14 },
      { use: 'burst', cell: 'crystal', count: 26, size: [0.16, 0.34], speed: [5, 11], life: [0.6, 1.1], gravity: 9, color: ICE, glow: 0.4, t: 0.16 },
      { use: 'float', cell: 'puff', count: 14, r: 0.8, size: [0.5, 0.9], seconds: 1.8, rise: 0.4, color: 0xcfe6f7, glow: 0 },
      { use: 'ring', r: 1, count: 2, gap: 0.2, t: 0.16, color: ICE },
    ],
  },
  snowberry_frost_bloom: {
    element: 'Kim', beat: 0.16, dim: 0.3,
    steps: [
      { use: 'sign', cell: 'sakura', r: 0.9, color: 0xd9efff, glow: 0.8, seconds: 2.3, spin: 0.25 },
      { use: 'figure', cell: 'sakura', size: 1.1, h: [0.6, 2.6], seconds: 2, travel: 0.6, count: 6, r: 0.6, spin: 1.2, color: 0xff9db8, glow: 0.4, t: 0.12, gap: 0.05 },
      { use: 'rain', count: 10, r: 0.8, color: 0xaee3ff, t: 0.12 },
      { use: 'float', cell: 'snowflake', count: 26, r: 0.95, size: [0.13, 0.26], seconds: 2, rise: -1, h: 4.5, color: 0xffffff },
      { use: 'float', cell: 'petal', count: 18, r: 0.9, size: [0.13, 0.22], seconds: 1.9, rise: -0.8, h: 4, color: 0xffb5c8, glow: 0.3 },
      { use: 'ring', r: 1, t: 0.14, color: ICE },
    ],
  },
  starlight_rain: {
    element: 'Kim', beat: 0.2, dim: 0.62,
    steps: [
      { use: 'sign', cell: 'starmap', r: 0.95, color: 0xffe6a0, glow: 1, seconds: 2.5, spin: 0.15 },
      { use: 'figure', cell: 'starmap', size: 3.6, h: [6.8, 7], seconds: 2, color: 0xe9b8ff, glow: 1, spin: -0.25 },
      { use: 'rain', count: 22, r: 0.92, color: 0xf0b0ff, t: 0.1 },
      { use: 'float', cell: 'star', count: 24, r: 0.95, size: [0.12, 0.34], seconds: 1.9, rise: 0.7, h: 0.5, color: 0xffe6a0 },
      { use: 'ring', r: 1, t: 0.2, color: 0xf0b0ff },
    ],
  },
  cat_flash_dance: {
    element: 'Kim', beat: 0.1, dim: 0.35,
    steps: [
      { use: 'sign', cell: 'paw', r: 0.78, color: PINK, seconds: 1.7 },
      { use: 'slashes', count: 9, gap: 0.075, r: 0.55, inner: 0.7, color: 0xffb3d6 },
      { use: 'figure', cell: 'paw', size: 0.75, h: [1, 1.8], seconds: 0.7, count: 6, r: 0.55, gap: 0.09, color: PINK, t: 0.1 },
      { use: 'cuts', count: 3, gap: 0.05, r: 0.8, width: 0.16, t: 0.78, color: 0xffe0ee },
      { use: 'burst', cell: 'needle', count: 24, size: [0.16, 0.3], speed: [7, 15], life: [0.25, 0.5], stretch: 0.2, color: 0xffd36b, t: 0.8 },
      { use: 'ring', r: 1, t: 0.1, color: PINK },
    ],
  },
  amethyst_blade_sanctum: {
    element: 'Kim', beat: 0.24, dim: 0.5,
    steps: [
      { use: 'sign', cell: 'seal', r: 0.9, color: VIOLET, spin: 0.4, seconds: 2.5 },
      { use: 'figure', cell: 'sword', size: 2.2, h: [9, 1.8], seconds: 2.1, travel: 0.22, drop: true, angle: -Math.PI / 2, count: 10, r: 0.8, gap: 0.035, color: 0xb98cff, glow: 0.5, hold: 0.72 },
      { use: 'figure', cell: 'sword', size: 4, h: [12, 3.2], seconds: 2, travel: 0.24, drop: true, angle: -Math.PI / 2, color: 0xd2b0ff, glow: 0.7, hold: 0.72 },
      { use: 'rise', element: 'Kim', count: 8, r: 0.45, t: 0.28 },
      { use: 'burst', cell: 'shard', count: 26, size: [0.12, 0.28], speed: [5, 11], life: [0.5, 0.9], gravity: 8, color: 0xc79cff, t: 0.24 },
      { use: 'ring', r: 1, count: 2, gap: 0.2, t: 0.24, color: VIOLET },
    ],
  },
  wind_blade_storm: {
    element: 'Kim', beat: 0.12, dim: 0.3,
    steps: [
      { use: 'sign', cell: 'spiral', r: 0.9, color: 0x9fe4ff, spin: 3.2, seconds: 1.8 },
      { use: 'vortex', levels: 5, r: 0.8, h: 3.4, laps: 3, other: 0xffffff, color: 0x8fdcff },
      { use: 'burst', cell: 'sword', count: 24, size: [0.5, 0.75], speed: [9, 14], life: [0.5, 0.75], flat: true, stretch: 0.015, color: 0xcdefff, glow: 0.5, h: 1.3, t: 0.12 },
      { use: 'rain', count: 10, r: 0.75, color: 0xa8e4ff, t: 0.3 },
      { use: 'ring', r: 1, t: 0.12, color: 0x9fe4ff },
    ],
  },
  // --- Fire ---
  phoenix_flame: {
    element: 'Hoa', beat: 0.18, dim: 0.45,
    steps: [
      { use: 'sign', cell: 'scorch', r: 0.85, color: 0x58180c, glow: 0, seconds: 2.4 },
      { use: 'figure', cell: 'phoenix', size: 3.7, h: [1.2, 4.8], seconds: 2.1, travel: 0.6, beat: 1.4, growth: 1.15, color: 0xff6a1c, glow: 0.9 },
      { use: 'rise', count: 20, r: 0.86, t: 0.14, scale: 1.5 },
      { use: 'float', cell: 'ember', count: 34, r: 0.85, size: [0.05, 0.11], seconds: 1.9, rise: 2.4 },
      { use: 'ring', r: 1, t: 0.16 },
    ],
  },
  phoenix_empress_ascension: {
    element: 'Hoa', beat: 0.24, dim: 0.55,
    steps: [
      { use: 'sign', cell: 'sunflower', r: 0.95, color: GOLD, glow: 0.8, spin: 0.35, seconds: 2.6 },
      { use: 'figure', cell: 'eclipse', size: 4.4, h: [5.2, 5.4], seconds: 2.2, color: 0xff8a1e, glow: 1, spin: 0.4, t: 0.05 },
      { use: 'figure', cell: 'phoenix', size: 4.5, h: [0.8, 5.2], seconds: 2.4, travel: 0.5, beat: 1.1, growth: 1.1, color: GOLD, glow: 1, t: 0.08 },
      { use: 'pillars', count: 10, r: 0.85, h: 5.5, width: 0.5, wave: 0.3, glow: 0.9, color: 0xff6a1c, t: 0.22 },
      { use: 'float', cell: 'leaf', count: 28, r: 0.9, size: [0.2, 0.36], seconds: 2, rise: -1.2, h: 5, color: 0xff9a2e, glow: 0.8 },
      { use: 'ring', r: 1, count: 3, gap: 0.18, t: 0.22, color: GOLD },
    ],
  },
  blood_moon: {
    element: 'Hoa', beat: 0.16, dim: 0.62,
    steps: [
      { use: 'figure', cell: 'moon', size: 3.6, h: [5.6, 6], seconds: 2.2, color: BLOOD, glow: 0.65 },
      { use: 'slashes', count: 4, gap: 0.13, r: 0.8, color: BLOOD, inner: 0.55 },
      { use: 'sign', cell: 'splat', r: 0.75, color: 0x5c0c1c, glow: 0, seconds: 2, t: 0.12 },
      { use: 'float', cell: 'petal', count: 30, r: 0.9, size: [0.14, 0.26], seconds: 1.9, rise: -0.9, h: 4, color: 0xe02648, glow: 0.2 },
      { use: 'ring', r: 1, t: 0.14, color: BLOOD },
    ],
  },
  nine_tail_fox_fire: {
    element: 'Hoa', beat: 0.18, dim: 0.48,
    steps: [
      { use: 'sign', cell: 'fox', r: 0.75, color: 0xff7eb0, glow: 0.7, seconds: 2.1 },
      { use: 'tails', count: 9, r: 0.62, h: 5.4, width: 0.8, turns: 0.16, wave: 0.28, seconds: 2.2, color: 0xff8a5c },
      { use: 'figure', cell: 'flame', size: 0.95, h: [0.8, 2.4], seconds: 1.8, travel: 1, count: 9, r: 0.88, angle: Math.PI / 2, color: 0xff5fa0, glow: 0.9, gap: 0.03, t: 0.12 },
      { use: 'float', cell: 'ember', count: 26, r: 0.8, size: [0.05, 0.1], seconds: 1.8, rise: 2, color: 0xff9ac0 },
      { use: 'ring', r: 1, t: 0.16, color: 0xff7eb0 },
    ],
  },
  midnight_cat_inferno: {
    element: 'Hoa', beat: 0.14, dim: 0.58,
    steps: [
      { use: 'figure', cell: 'cat', size: 2.9, h: [2.2, 4.2], seconds: 1.9, travel: 0.4, growth: 1.12, color: 0xc4204a, glow: 0.9 },
      { use: 'cuts', count: 4, gap: 0.03, r: 0.85, width: 0.24, t: 0.14, color: 0xff5a2a },
      { use: 'rise', count: 16, r: 0.84, t: 0.2, scale: 1.3 },
      { use: 'sign', cell: 'paw', r: 0.7, color: 0x6a0f22, glow: 0.3, seconds: 2 },
      { use: 'burst', cell: 'ember', count: 34, size: [0.06, 0.12], speed: [4, 10], life: [0.6, 1.2], gravity: -1, color: 0xff7a3a, t: 0.16 },
      { use: 'ring', r: 1, t: 0.14, color: 0xff3f5e },
    ],
  },
  dragon_emperor_seal: {
    element: 'Hoa', beat: 0.24, dim: 0.5,
    steps: [
      { use: 'figure', cell: 'jadeSeal', size: 2.3, h: [11, 2.4], seconds: 1.25, travel: 0.24, drop: true, color: 0xe8472c, glow: 0.9, hold: 0.7 },
      { use: 'sign', cell: 'jadeSeal', r: 0.78, color: 0xff4a2a, glow: 1, seconds: 2.5, t: 0.24 },
      { use: 'cracks', count: 6, r: 0.95, t: 0.24 },
      { use: 'dragon', count: 1, r: [0.75, 0.5], h: [-0.9, 6.8], turns: 1.3, width: 0.55, seconds: 2.2, travel: 1.7, color: GOLD, t: 0.3 },
      { use: 'rise', count: 14, r: 0.9, t: 0.28, scale: 1.2 },
      { use: 'burst', cell: 'puff', count: 12, size: [0.5, 0.9], speed: [4, 8], life: [0.5, 0.9], flat: true, color: 0xd8b48a, glow: 0, h: 0.4, t: 0.24 },
      { use: 'ring', r: 1, count: 2, gap: 0.16, t: 0.24, color: GOLD },
    ],
  },
  bushido_thunder_fang: {
    element: 'Hoa', beat: 0.2, dim: 0.45,
    steps: [
      { use: 'figure', cell: 'spike', size: 2.6, h: [8, 3.4], seconds: 0.85, travel: 0.2, drop: true, angle: -Math.PI / 2, count: 6, r: 0.34, color: 0xffe3cf, glow: 0.25, hold: 0.6 },
      { use: 'figure', cell: 'spike', size: 2, h: [-1.6, 1.4], seconds: 0.85, travel: 0.2, angle: Math.PI / 2, count: 6, r: 0.42, color: 0xffd0b8, glow: 0.25, hold: 0.6 },
      { use: 'slashes', count: 2, gap: 0.08, r: 0.9, t: 0.24, color: 0xff5a2a, inner: 0.5 },
      { use: 'sign', cell: 'sakura', r: 0.8, color: 0xff6f6f, seconds: 2, t: 0.2 },
      { use: 'rise', count: 14, r: 0.85, t: 0.24, scale: 1.3 },
      { use: 'float', cell: 'petal', count: 20, r: 0.85, size: [0.13, 0.22], seconds: 1.6, rise: 1.2, color: PINK, glow: 0.4 },
      { use: 'ring', r: 1, t: 0.2 },
    ],
  },
  crimson_velvet_burst: {
    element: 'Hoa', beat: 0.14, dim: 0.5,
    steps: [
      { use: 'sign', cell: 'rose', r: 0.8, color: BLOOD, glow: 0.4, spin: 0.5, seconds: 2.1 },
      { use: 'figure', cell: 'rose', size: 2.1, h: [0.8, 3.2], seconds: 1.6, travel: 0.35, growth: 1.35, color: 0xe5294c, glow: 0.4, spin: 0.7, hold: 0.45 },
      { use: 'burst', cell: 'petal', count: 48, size: [0.2, 0.4], speed: [4, 10], life: [0.8, 1.5], gravity: 1.4, color: 0xff3d62, glow: 0.2, h: 2.4, t: 0.3 },
      { use: 'rise', count: 14, r: 0.86, t: 0.12, scale: 1.2 },
      { use: 'ring', r: 1, count: 2, gap: 0.2, t: 0.14, color: 0xff5470 },
    ],
  },
  ninefold_wraith_eclipse: {
    element: 'Hoa', beat: 0.2, dim: 0.68,
    steps: [
      { use: 'figure', cell: 'eclipse', size: 3.4, h: [5, 5.6], seconds: 2.4, color: 0xff5a1f, glow: 1, spin: -0.5, growth: 1.1 },
      { use: 'tails', count: 9, r: 0.7, h: 4.8, width: 0.3, turns: 0.3, wave: 0.4, seconds: 2, color: 0x8d2036, t: 0.05 },
      { use: 'figure', cell: 'flame', size: 1.3, h: [0.9, 1.5], seconds: 1.8, count: 9, r: 0.8, angle: Math.PI / 2, color: 0xff6a2a, glow: 0.8, gap: 0.03, t: 0.18 },
      { use: 'sign', cell: 'scorch', r: 0.8, color: 0x30100f, glow: 0, seconds: 2.3 },
      { use: 'ring', r: 1, count: 2, gap: 0.22, t: 0.2 },
    ],
  },
  vampire_crimson_domain: {
    element: 'Hoa', beat: 0.16, dim: 0.66,
    steps: [
      { use: 'figure', cell: 'bat', size: 3.6, h: [2, 5], seconds: 2, travel: 0.45, beat: 1.6, color: 0x8f1030, glow: 0.8 },
      { use: 'figure', cell: 'bat', size: 0.85, h: [1, 4.6], seconds: 1.7, travel: 1.5, beat: 4.5, count: 9, r: 0.7, gap: 0.05, color: 0x5a1026, glow: 0.8, t: 0.1 },
      { use: 'pillars', count: 9, r: 0.82, h: 4.6, width: 0.34, wave: 0.12, color: BLOOD, glow: 0.3, t: 0.14 },
      { use: 'sign', cell: 'splat', r: 0.8, color: 0x4a0a18, glow: 0, seconds: 2.2 },
      { use: 'ring', r: 1, t: 0.14, color: BLOOD },
    ],
  },
  // --- Water ---
  water_dragon: {
    element: 'Thuy', beat: 0.2, dim: 0.4,
    steps: [
      { use: 'dragon', count: 1, r: [0.72, 0.3], h: [-1.5, 8], turns: 1.5, width: 0.85, seconds: 2.5, travel: 1.9, color: 0x2fb4e8 },
      { use: 'sign', cell: 'spiral', r: 0.88, color: 0x1f86cc, spin: 1.6, glow: 0.5, seconds: 2.3 },
      { use: 'waves', count: 14, rows: 2, size: 0.9, t: 0.16 },
      { use: 'burst', cell: 'droplet', count: 36, size: [0.13, 0.28], speed: [5, 11], life: [0.6, 1.1], gravity: 13, stretch: 0.08, t: 0.18 },
      { use: 'ring', r: 1, count: 2, gap: 0.2, t: 0.18 },
    ],
  },
  hoodie_azure_pulse: {
    element: 'Thuy', beat: 0.18, dim: 0.42,
    steps: [
      { use: 'dragon', count: 2, r: [0.35, 0.9], h: [0.8, 2.6], turns: 1.4, width: 0.5, seconds: 2.2, travel: 1.8, color: AQUA },
      { use: 'ring', r: 1, count: 4, gap: 0.22, t: 0.16, color: 0x5fe6ff },
      { use: 'sign', cell: 'seal', r: 0.6, color: AQUA, spin: -0.9, seconds: 2.1 },
      { use: 'pillars', count: 6, r: 0.5, h: 4, width: 0.32, wave: 0.2, color: 0x54c8f4, glow: 0.6, t: 0.16 },
      { use: 'float', cell: 'droplet', count: 22, r: 0.85, size: [0.1, 0.2], seconds: 1.7, rise: 1.8 },
    ],
  },
  tropical_wave: {
    element: 'Thuy', beat: 0.16, dim: 0.25,
    steps: [
      { use: 'waves', count: 14, rows: 2, size: 1.3, t: 0.08 },
      { use: 'figure', cell: 'wave', size: 3.1, h: [1.4, 2.6], seconds: 1.4, travel: 0.35, growth: 1.25, color: 0x2fa8ec, glow: 0.6, hold: 0.5 },
      { use: 'sign', cell: 'scorch', r: 0.9, color: 0x2b8fe0, glow: 0.3, seconds: 2 },
      { use: 'burst', cell: 'droplet', count: 40, size: [0.12, 0.26], speed: [5, 12], life: [0.6, 1.1], gravity: 13, stretch: 0.08, t: 0.14 },
      { use: 'float', cell: 'puff', count: 12, r: 0.85, size: [0.35, 0.7], seconds: 1.4, rise: 0.8, color: 0xe4f6ff, glow: 0 },
      { use: 'ring', r: 1, count: 2, gap: 0.24, t: 0.14 },
    ],
  },
  bikini_tidal_bloom: {
    element: 'Thuy', beat: 0.18, dim: 0.3,
    steps: [
      { use: 'sign', cell: 'lotus', r: 0.92, color: 0x3fb8ff, glow: 0.8, spin: 0.4, seconds: 2.3 },
      { use: 'pillars', count: 8, r: 0.62, h: 5, width: 0.55, wave: 0.12, color: 0x47b6f7, glow: 0.7, t: 0.14 },
      { use: 'waves', count: 12, rows: 1, size: 1.2, t: 0.3 },
      { use: 'float', cell: 'ember', count: 28, r: 0.85, size: [0.1, 0.26], seconds: 1.9, rise: 1.3, color: 0x9fe2ff, glow: 0.5 },
      { use: 'float', cell: 'petal', count: 18, r: 0.8, size: [0.16, 0.28], seconds: 1.8, rise: 1, color: PINK, glow: 0.3 },
      { use: 'ring', r: 1, t: 0.16 },
    ],
  },
  summer_spike_tsunami: {
    element: 'Thuy', beat: 0.24, dim: 0.25,
    steps: [
      { use: 'figure', cell: 'ball', size: 1.35, h: [12, 1.3], seconds: 0.42, travel: 0.24, drop: true, spin: 9, color: 0xffd34d, glow: 0.7, hold: 0.8 },
      { use: 'waves', count: 16, rows: 3, size: 1.35, t: 0.24 },
      { use: 'pillars', count: 9, r: 0.28, h: 6, width: 0.42, wave: 0.1, color: 0x47b6f7, glow: 0.7, t: 0.24 },
      { use: 'cracks', count: 5, r: 0.7, t: 0.24 },
      { use: 'sign', cell: 'star', r: 0.8, color: 0xffd34d, glow: 1, seconds: 1.5, t: 0.24 },
      { use: 'burst', cell: 'droplet', count: 40, size: [0.13, 0.28], speed: [6, 13], life: [0.6, 1.1], gravity: 13, stretch: 0.08, t: 0.24 },
      { use: 'ring', r: 1, count: 3, gap: 0.14, t: 0.24 },
    ],
  },
  // --- Wood and wind ---
  lotus_bloom: {
    element: 'Moc', beat: 0.18, dim: 0.35,
    steps: [
      { use: 'sign', cell: 'lotus', r: 0.98, color: 0x57d66a, glow: 0.7, spin: 0.25, seconds: 2.5 },
      { use: 'figure', cell: 'petal', size: 2, h: [0.6, 1.9], seconds: 2, travel: 0.3, angle: Math.PI / 2, count: 9, r: 0.36, gap: 0.02, color: PINK, glow: 0.35, growth: 1.15, hold: 0.7, t: 0.06 },
      { use: 'figure', cell: 'leaf', size: 1.5, h: [0.2, 1.3], seconds: 1.9, travel: 0.3, angle: Math.PI / 2, count: 11, r: 0.72, gap: 0.02, color: 0x3fb85a, glow: 0.2, hold: 0.7, t: 0.14 },
      { use: 'rain', count: 12, r: 0.8, t: 0.18 },
      { use: 'float', cell: 'petal', count: 30, r: 0.9, size: [0.14, 0.26], seconds: 2, rise: 1.3, color: 0xffa6c9, glow: 0.3 },
      { use: 'ring', r: 1, t: 0.16 },
    ],
  },
  ocean_breeze_vortex: {
    element: 'Moc', beat: 0.14, dim: 0.25,
    steps: [
      { use: 'vortex', levels: 7, r: 0.6, h: 6.5, laps: 3, other: 0xd8fff0, color: 0x57e0b0 },
      { use: 'sign', cell: 'spiral', r: 0.85, color: 0x3fcf9a, spin: 2.4, seconds: 2 },
      { use: 'float', cell: 'leaf', count: 34, r: 0.75, size: [0.2, 0.36], seconds: 1.9, rise: 3.2, glow: 0.25 },
      { use: 'waves', count: 10, rows: 1, size: 0.9, t: 0.12, color: 0x6fe8d0 },
      { use: 'ring', r: 1, count: 2, gap: 0.24, t: 0.12, color: 0x8ff2d0 },
    ],
  },
  sakura_charm_tempest: {
    element: 'Moc', beat: 0.16, dim: 0.35,
    steps: [
      { use: 'sign', cell: 'sakura', r: 0.95, color: 0xff8dbb, glow: 0.6, spin: -0.5, seconds: 2.4 },
      { use: 'vortex', levels: 4, r: 0.85, h: 4, laps: 2, other: 0xffe0ec, color: 0xff9cc6 },
      { use: 'burst', cell: 'petal', count: 60, size: [0.16, 0.32], speed: [3, 9], life: [1, 1.8], gravity: 0.6, color: 0xffa9cc, glow: 0.35, t: 0.14 },
      { use: 'figure', cell: 'sakura', size: 1, h: [0.8, 3.4], seconds: 1.9, travel: 1.2, count: 5, r: 0.55, spin: 1.8, color: 0xff7fb2, glow: 0.5, t: 0.14, gap: 0.05 },
      { use: 'ring', r: 1, t: 0.14, color: PINK },
    ],
  },
  candy_dream_vortex: {
    element: 'Moc', beat: 0.16, dim: 0.25,
    steps: [
      { use: 'sign', cell: 'spiral', r: 0.92, color: 0xff7fd0, glow: 0.8, spin: 2, seconds: 2.2 },
      { use: 'figure', cell: 'spiral', size: 1.9, h: [1.2, 3.8], seconds: 2, travel: 0.4, spin: -4, color: 0xc77dff, glow: 0.9 },
      { use: 'float', cell: 'ember', count: 20, r: 0.85, size: [0.14, 0.32], seconds: 2, rise: 1.5, color: 0x9fe8ff, glow: 0.4 },
      { use: 'float', cell: 'ember', count: 16, r: 0.85, size: [0.14, 0.3], seconds: 2, rise: 1.7, color: 0xffa3dc, glow: 0.4 },
      { use: 'figure', cell: 'butterfly', size: 0.65, h: [0.8, 3.4], seconds: 1.8, travel: 1.5, beat: 4, count: 6, r: 0.6, color: 0xffd45e, gap: 0.05, t: 0.1 },
      { use: 'burst', cell: 'star', count: 20, size: [0.2, 0.42], speed: [4, 8], life: [0.6, 1.1], gravity: 3, color: 0xffe066, t: 0.14 },
      { use: 'ring', r: 1, count: 2, gap: 0.2, t: 0.14, color: 0xff9ee0 },
    ],
  },
  // --- Earth and sun ---
  golden_meteor: {
    element: 'Tho', beat: 0.26, dim: 0.45,
    steps: [
      { use: 'figure', cell: 'rock', size: 2.7, h: [15, 1.6], seconds: 0.75, travel: 0.26, drop: true, spin: 2.4, color: 0xd89a45, glow: 0.35, hold: 0.55 },
      { use: 'pillars', count: 1, r: 0, h: 14, width: 1, glow: 0.8, color: 0xffa62e },
      { use: 'cracks', count: 8, r: 1, t: 0.26 },
      { use: 'sign', cell: 'crack', r: 0.8, color: GOLD, glow: 0.8, seconds: 2.4, t: 0.26 },
      { use: 'rise', count: 20, r: 0.86, t: 0.28, scale: 1.6 },
      { use: 'burst', cell: 'rock', count: 30, size: [0.18, 0.44], speed: [6, 13], life: [0.8, 1.3], gravity: 17, glow: 0, color: 0xb98148, t: 0.26 },
      { use: 'burst', cell: 'puff', count: 14, size: [0.6, 1.1], speed: [5, 9], life: [0.6, 1.1], flat: true, color: 0xcdb08a, glow: 0, h: 0.5, t: 0.26 },
      { use: 'ring', r: 1, count: 2, gap: 0.16, t: 0.26, color: GOLD },
    ],
  },
  sunflower_radiance: {
    element: 'Tho', beat: 0.18, dim: 0.42,
    steps: [
      { use: 'sign', cell: 'sunflower', r: 0.98, color: 0xffb81f, glow: 0.9, spin: 0.3, seconds: 2.5 },
      { use: 'figure', cell: 'sunflower', size: 2.6, h: [4.6, 5.4], seconds: 2.2, spin: 0.5, color: 0xffc52e, glow: 1 },
      { use: 'pillars', count: 12, r: 0.82, h: 7, width: 0.24, glow: 1, color: 0xffdf6e, t: 0.16 },
      { use: 'float', cell: 'petal', count: 30, r: 0.9, size: [0.16, 0.3], seconds: 2, rise: -1, h: 4.6, color: 0xffc83d, glow: 0.5 },
      { use: 'ring', r: 1, count: 2, gap: 0.2, t: 0.16, color: 0xffd34d },
    ],
  },
  // --- Demonic ---
  abyss_armor_breaker: {
    element: 'Ma', beat: 0.24, dim: 0.62,
    steps: [
      { use: 'figure', cell: 'sword', size: 4.8, h: [14, 3.6], seconds: 1.9, travel: 0.24, drop: true, angle: -Math.PI / 2, color: 0x7b2bb0, glow: 0.5, hold: 0.7 },
      { use: 'cracks', count: 8, r: 1, t: 0.24 },
      { use: 'sign', cell: 'crack', r: 0.75, color: 0xb04cff, glow: 0.9, seconds: 2.3, t: 0.24 },
      { use: 'rise', count: 16, r: 0.86, t: 0.28, scale: 1.4 },
      { use: 'burst', cell: 'shard', count: 34, size: [0.16, 0.4], speed: [6, 13], life: [0.6, 1.1], gravity: 12, color: 0x6a3a96, glow: 0.2, t: 0.24 },
      { use: 'ring', r: 1, count: 2, gap: 0.16, t: 0.24, color: VIOLET },
    ],
  },
  violet_acrobat_nova: {
    element: 'Ma', beat: 0.16, dim: 0.58,
    steps: [
      { use: 'sign', cell: 'spiral', r: 0.95, color: 0xd24cf0, glow: 0.9, spin: -1.6, seconds: 2.2 },
      { use: 'figure', cell: 'star', size: 3.4, h: [2.6, 2.8], seconds: 0.9, spin: 1.6, growth: 1.35, color: 0xf07cff, glow: 1, hold: 0.25, t: 0.12 },
      { use: 'tails', count: 6, r: 0.8, h: 5.2, width: 0.2, turns: 0.75, wave: 0.35, seconds: 1.8, color: 0xc838dc },
      { use: 'float', cell: 'star', count: 24, r: 0.95, size: [0.1, 0.3], seconds: 1.9, rise: 0.8, h: 0.4, color: 0xf5b0ff },
      { use: 'burst', cell: 'flame', count: 18, size: [0.4, 0.7], speed: [5, 10], life: [0.4, 0.7], color: 0x8f1f9b, glow: 0.4, t: 0.14 },
      { use: 'ring', r: 1, count: 2, gap: 0.18, t: 0.14, color: 0xe070ff },
    ],
  },
};
