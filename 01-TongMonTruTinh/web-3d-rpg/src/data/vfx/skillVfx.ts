import type { ElementType, SkillDefinition } from '../../core/types';
import { ELEMENT_COLORS } from '../../engine/vfx/stroke/palette';
import type { StrokeCell } from '../../engine/vfx/stroke/strokeAtlas';

export type SkillKind = SkillDefinition['kind'];

/** One drawn shape. Size is half its length in metres; glow 0 is solid matter. */
export interface Shape {
  cell: StrokeCell;
  color: number;
  size: readonly [number, number];
  glow: number;
}

/** Line between two points: `jag` breaks it like lightning, `wave` bends it like a vine or a ribbon of water. */
export interface LinkLook {
  jag: number;
  wave: number;
  width: number;
  glow: number;
}

/** What an element is made of. Every piece takes its shapes from here. */
export interface ElementKit {
  color: number;
  /** Bursts out of the ground. */
  rise: Shape;
  /** Falls from the sky. */
  fall: Shape;
  /** Flies ahead of the hero. */
  missile: Shape;
  /** Floats around the hero. */
  mote: Shape;
  /** Left on the ground. */
  mark: Shape;
  /** Thrown up at the foot of `rise` and `fall`. */
  dust: Shape;
  link: LinkLook;
}

export const ELEMENT_KITS: Record<ElementType, ElementKit> = {
  Kim: {
    color: ELEMENT_COLORS.Kim,
    rise: { cell: 'sword', color: 0xffc445, size: [0.75, 1.1], glow: 0.55 },
    fall: { cell: 'sword', color: 0xffc445, size: [0.95, 1.25], glow: 0.55 },
    missile: { cell: 'sword', color: 0xffc445, size: [0.9, 0.9], glow: 0.6 },
    mote: { cell: 'needle', color: 0xffe29a, size: [0.16, 0.28], glow: 1 },
    mark: { cell: 'star', color: 0xffc445, size: [0.75, 0.9], glow: 0.6 },
    dust: { cell: 'shard', color: 0xffd36b, size: [0.09, 0.18], glow: 0.5 },
    link: { jag: 0, wave: 0, width: 0.12, glow: 1 },
  },
  Moc: {
    color: ELEMENT_COLORS.Moc,
    rise: { cell: 'leaf', color: 0x46c257, size: [0.65, 1.0], glow: 0.2 },
    fall: { cell: 'leaf', color: 0x6fdc6a, size: [0.6, 0.8], glow: 0.3 },
    missile: { cell: 'leaf', color: 0x6fdc6a, size: [0.62, 0.62], glow: 0.4 },
    mote: { cell: 'petal', color: 0xff9ec4, size: [0.12, 0.2], glow: 0.3 },
    mark: { cell: 'lotus', color: ELEMENT_COLORS.Moc, size: [1.0, 1.1], glow: 0.5 },
    dust: { cell: 'leaf', color: 0x3da34c, size: [0.13, 0.22], glow: 0.2 },
    link: { jag: 0, wave: 0.32, width: 0.14, glow: 0.3 },
  },
  Thuy: {
    color: ELEMENT_COLORS.Thuy,
    rise: { cell: 'crystal', color: 0x7fd0ff, size: [0.65, 1.0], glow: 0.35 },
    fall: { cell: 'crystal', color: 0x9adcff, size: [0.6, 0.8], glow: 0.5 },
    missile: { cell: 'droplet', color: 0x4fb4ff, size: [0.6, 0.6], glow: 0.7 },
    mote: { cell: 'droplet', color: 0x5fc0ff, size: [0.1, 0.18], glow: 0.7 },
    mark: { cell: 'scorch', color: 0x2b8fe0, size: [0.8, 0.95], glow: 0.3 },
    dust: { cell: 'droplet', color: 0x5fc0ff, size: [0.1, 0.2], glow: 0.6 },
    link: { jag: 0, wave: 0.24, width: 0.26, glow: 0.6 },
  },
  Hoa: {
    color: ELEMENT_COLORS.Hoa,
    rise: { cell: 'flame', color: ELEMENT_COLORS.Hoa, size: [0.8, 1.25], glow: 0.9 },
    fall: { cell: 'flame', color: 0xff7a24, size: [0.8, 1.05], glow: 1 },
    missile: { cell: 'flame', color: 0xff6a1f, size: [0.78, 0.78], glow: 1 },
    mote: { cell: 'ember', color: 0xff9a35, size: [0.05, 0.1], glow: 1 },
    mark: { cell: 'scorch', color: 0x4a1c10, size: [0.95, 1.15], glow: 0 },
    dust: { cell: 'ember', color: 0xff8a2a, size: [0.06, 0.12], glow: 1 },
    link: { jag: 0, wave: 0.2, width: 0.24, glow: 0.9 },
  },
  Tho: {
    color: ELEMENT_COLORS.Tho,
    rise: { cell: 'spike', color: 0xb98148, size: [0.75, 1.15], glow: 0 },
    fall: { cell: 'rock', color: 0xb98148, size: [0.4, 0.62], glow: 0 },
    missile: { cell: 'rock', color: 0xb98148, size: [0.48, 0.48], glow: 0 },
    mote: { cell: 'rock', color: 0xd49a55, size: [0.08, 0.15], glow: 0 },
    mark: { cell: 'crack', color: 0x6b4526, size: [1.1, 1.3], glow: 0 },
    dust: { cell: 'puff', color: 0xc9a77c, size: [0.3, 0.5], glow: 0 },
    link: { jag: 0.1, wave: 0, width: 0.24, glow: 0 },
  },
  Loi: {
    color: ELEMENT_COLORS.Loi,
    rise: { cell: 'bolt', color: ELEMENT_COLORS.Loi, size: [0.8, 1.2], glow: 1 },
    fall: { cell: 'bolt', color: 0xbb8bff, size: [0.9, 1.2], glow: 1 },
    missile: { cell: 'bolt', color: 0xbb8bff, size: [0.95, 0.95], glow: 1 },
    mote: { cell: 'bolt', color: 0xc9a5ff, size: [0.22, 0.4], glow: 1 },
    mark: { cell: 'crack', color: ELEMENT_COLORS.Loi, size: [1.0, 1.2], glow: 0.9 },
    dust: { cell: 'needle', color: 0xc9a5ff, size: [0.12, 0.2], glow: 1 },
    link: { jag: 0.42, wave: 0, width: 0.17, glow: 1 },
  },
  Ma: {
    color: ELEMENT_COLORS.Ma,
    rise: { cell: 'flame', color: 0x8f1f6b, size: [0.8, 1.2], glow: 0.25 },
    fall: { cell: 'sword', color: 0x9b2a86, size: [0.95, 1.2], glow: 0.25 },
    missile: { cell: 'flame', color: 0xa3267a, size: [0.76, 0.76], glow: 0.35 },
    mote: { cell: 'petal', color: 0x7a1d5c, size: [0.13, 0.22], glow: 0.15 },
    mark: { cell: 'splat', color: 0x3a1040, size: [1.0, 1.2], glow: 0 },
    dust: { cell: 'puff', color: 0x2a1030, size: [0.28, 0.46], glow: 0 },
    link: { jag: 0, wave: 0.38, width: 0.2, glow: 0.2 },
  },
};

/** `r` is a share of the skill's radius. Times are in seconds. */
export type Step =
  | { use: 'gather'; count: number }
  | { use: 'ring'; r: number; delay?: number; at?: 'self' | 'target' }
  | { use: 'seal'; r: number; seconds: number }
  | { use: 'swirl'; r: number; arcs: number }
  | { use: 'eruption'; r: number; count: number; delay?: number }
  | { use: 'rain'; r: number; count: number }
  | { use: 'strike' }
  | { use: 'chain' }
  | { use: 'trail' }
  | { use: 'slash'; r: number }
  | { use: 'front'; count: number }
  | { use: 'motes'; r: number; count: number; seconds: number }
  | { use: 'cracks'; r: number; count: number }
  | { use: 'mark'; r: number; seconds: number; at?: 'self' | 'target' }
  | { use: 'orbit'; count: number; seconds: number }
  | { use: 'pull'; r: number; count: number }
  | { use: 'siphon' }
  | { use: 'muzzle' };

/** Every recipe runs in three beats: gather, burst, remains. */
export const SKILL_RECIPES: Record<SkillKind, readonly Step[]> = {
  aoe_self: [
    { use: 'gather', count: 8 },
    { use: 'swirl', r: 0.82, arcs: 3 },
    { use: 'ring', r: 1, delay: 0.05 },
    { use: 'eruption', r: 0.78, count: 10, delay: 0.06 },
    { use: 'mark', r: 0.32, seconds: 1.0 },
  ],
  shield_buff: [
    { use: 'gather', count: 10 },
    { use: 'seal', r: 1.9, seconds: 1.1 },
    { use: 'orbit', count: 6, seconds: 1.0 },
    { use: 'ring', r: 1, delay: 0.08 },
  ],
  sword_rain: [
    { use: 'ring', r: 1, at: 'target' },
    { use: 'rain', r: 0.88, count: 14 },
    { use: 'mark', r: 0.4, seconds: 1.3, at: 'target' },
  ],
  projectile_aoe: [{ use: 'muzzle' }, { use: 'slash', r: 1 }],
  lightning_strike: [{ use: 'muzzle' }, { use: 'strike' }, { use: 'chain' }, { use: 'ring', r: 1, at: 'target', delay: 0.05 }],
  dash_slash: [{ use: 'trail' }, { use: 'slash', r: 1 }, { use: 'chain' }],
  heal_buff: [
    { use: 'gather', count: 8 },
    { use: 'seal', r: 2.4, seconds: 1.3 },
    { use: 'ring', r: 0.8, delay: 0.1 },
    { use: 'motes', r: 0.4, count: 22, seconds: 1.4 },
    { use: 'swirl', r: 0.3, arcs: 2 },
  ],
  water_surge: [{ use: 'muzzle' }, { use: 'slash', r: 1 }, { use: 'front', count: 9 }],
  earth_slam: [
    { use: 'cracks', r: 1, count: 5 },
    { use: 'eruption', r: 0.8, count: 13 },
    { use: 'ring', r: 1 },
    { use: 'mark', r: 0.36, seconds: 1.2 },
  ],
  blood_vortex: [
    { use: 'pull', r: 1, count: 20 },
    { use: 'swirl', r: 0.9, arcs: 4 },
    { use: 'siphon' },
    { use: 'mark', r: 0.36, seconds: 1.0 },
  ],
  fan_projectiles: [{ use: 'muzzle' }],
};

/** Pairs that need something else than the general recipe. */
export const RECIPE_OVERRIDES: Partial<Record<`${SkillKind}:${ElementType}`, readonly Step[]>> = {
  // Lightning does not grow out of the ground: it comes down around the hero.
  'aoe_self:Loi': [
    { use: 'gather', count: 8 },
    { use: 'swirl', r: 0.82, arcs: 2 },
    { use: 'ring', r: 1, delay: 0.05 },
    { use: 'strike' },
    { use: 'chain' },
    { use: 'mark', r: 0.32, seconds: 1.0 },
  ],
};

export function skillRecipe(kind: SkillKind, element: ElementType): readonly Step[] {
  return RECIPE_OVERRIDES[`${kind}:${element}`] ?? SKILL_RECIPES[kind];
}

/** Both elements of a reaction show in its burst. */
export const REACTION_ELEMENTS: Record<string, readonly [ElementType, ElementType]> = {
  vaporize: ['Thuy', 'Hoa'],
  melt: ['Thuy', 'Hoa'],
  freeze: ['Thuy', 'Thuy'],
  electro_charged: ['Thuy', 'Loi'],
  bloom: ['Moc', 'Thuy'],
  overload: ['Hoa', 'Loi'],
  aggravate: ['Moc', 'Loi'],
  superconduct: ['Kim', 'Loi'],
  burning: ['Moc', 'Hoa'],
};
