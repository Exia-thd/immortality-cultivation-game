import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { LandmarkPrefabId } from './types';

/** Half-size of each piece on the ground at scale 1, in metres: along its own x, along its own z. */
export const PIECE_SIZE = {
  hall: [6.6, 4.6], pavilion: [3.2, 3.2], yurt: [3.4, 3.4], stilthouse: [5, 3.4], watch: [1.8, 1.8], obelisk: [1.3, 1.3],
  columns: [5.5, 1.4], arch: [5.6, 1.2], wall: [6, 1], ziggurat: [5.2, 5.2], pond: [4.8, 4.8], boat: [5, 1.9], spikes: [3, 3],
  guardian: [1.9, 1.9], tree: [1.8, 1.8], tent: [2.8, 3.2], span: [7, 1.7], cauldron: [2.6, 2.6], ribs: [5, 2.6], orrery: [2.8, 2.8],
  banners: [4.5, 0.6], swords: [4.6, 2.4], mushrooms: [3, 3], clouds: [4.6, 3.2], shell: [3.2, 2.8], stupa: [2.8, 2.8], well: [1.7, 1.7],
  rods: [3.6, 1], stall: [2.4, 1.8], graves: [4.6, 2.2],
} as const satisfies Record<string, readonly [number, number]>;

export const GREAT_SCALE = 1.4;

export type PieceKind = keyof typeof PIECE_SIZE;
/** Kind, place, quarter turns to the left, scale. */
export type Piece = readonly [kind: PieceKind, x: number, z: number, turn?: 0 | 1 | 2 | 3, scale?: number];

export interface PieceColors {
  wall: number;
  wood: number;
  roof: number;
  stone: number;
  cloth: number;
  glow: number;
  leaf: number;
}

export interface Destination {
  /** The one landmark that no other zone has; it is drawn larger than the rest. */
  great: LandmarkPrefabId;
  paving: { shape: 'round' | 'square' | 'octagon' | 'petals' | 'star' | 'cross'; size: number };
  /** Around the middle of the zone. */
  heart: readonly Piece[];
  /** Around the World Boss, relative to it; Thanh Vân has none. */
  arena: readonly Piece[];
  /** What stands on the heights beside their monument, one after another. */
  crown: readonly PieceKind[];
  /** Stands of tall trees beside the trails: x, z, radius. They hide the great landmark, then give it back. */
  screens?: ReadonlyArray<readonly [x: number, z: number, radius: number]>;
  /** Left out where the zone's village colours are used. */
  colors?: PieceColors;
}

/**
 * How each zone receives its visitors. No two share a plan: the outline of the square, the buildings and where they
 * stand all differ, so a zone can be told by its shape alone.
 */
export const DESTINATIONS: Record<OpenWorldRegionId, Destination> = {
  // The sect: a walled forecourt, twin halls and rows of planted swords along the way to the north gate.
  sanctuary: {
    great: 'sword_pagoda',
    paving: { shape: 'octagon', size: 24 },
    heart: [['hall', -29, -8, 1, 0.9], ['hall', 30, 14, 3, 0.9], ['swords', -10, -27], ['swords', 10, -27], ['wall', -20, -35], ['wall', 20, -35], ['watch', -29, -35], ['watch', 29, -35], ['stupa', -27, 24], ['well', 30, 30]],
    arena: [],
    crown: ['pavilion', 'swords', 'pond', 'hall'],
    screens: [[-194, -127, 15], [248, 166, 15], [396, 304, 14], [200, -26, 15]],
    colors: { wall: 0xe6dcc6, wood: 0x8c2f24, roof: 0x2f6f73, stone: 0x8f8877, cloth: 0x2f8a94, glow: 0xffd58a, leaf: 0x3b7046 },
  },
  // Long houses on stilts around a pool, screened by plank walls.
  bamboo_forest: {
    great: 'bamboo_gate',
    paving: { shape: 'petals', size: 15 },
    heart: [['stilthouse', -22, -12, 1], ['stilthouse', 21, -14, 1, 1.1], ['stilthouse', 16, -30], ['pond', -14, -28], ['span', -29, 9, 1, 0.8], ['stall', 27, 8, 3]],
    arena: [['arch', 0, 21], ['banners', -15, -12, 1], ['banners', 15, -12, 1], ['stilthouse', 0, -21, 0, 1.2]],
    crown: ['stilthouse', 'pond', 'banners', 'stall'],
    colors: { wall: 0xcdbb86, wood: 0x5c7a42, roof: 0x3f6a48, stone: 0x6d7a5e, cloth: 0x7fb069, glow: 0xb8ffce, leaf: 0x4d8a4a },
  },
  // A tea garden: blossom trees, a crescent of small pavilions and moonlit water.
  peach_valley: {
    great: 'great_sakura',
    paving: { shape: 'round', size: 14 },
    heart: [['tree', 14, -10, 0, 1.2], ['tree', 27, 9, 0, 1.1], ['pavilion', 12, -24, 0, 1.1], ['pavilion', 24, -20], ['pond', 27, -6, 0, 0.9], ['stall', 32, 34, 3]],
    arena: [['tree', -17, -13, 0, 1.4], ['tree', 17, -13, 0, 1.4], ['pavilion', 0, -20, 0, 1.5], ['banners', -17, 12, 1], ['banners', 17, 12, 1]],
    crown: ['pavilion', 'tree', 'pond', 'stall'],
    colors: { wall: 0xf0dcd4, wood: 0x9b2f3f, roof: 0x7a3b57, stone: 0xa99a8c, cloth: 0xf0a0bc, glow: 0xffd3e2, leaf: 0xf0aac0 },
  },
  // Nomads' felt huts huddled round, a cairn field and ice breaking through the ground.
  snow_peaks: {
    great: 'frozen_dragon',
    paving: { shape: 'round', size: 16 },
    heart: [['yurt', -17, -8], ['yurt', -26, -17, 0, 1.2], ['yurt', -15, -21, 0, 0.9], ['spikes', 18, -14, 0, 1.3], ['spikes', 28, -23], ['stupa', 14, -28], ['banners', 24, 7]],
    arena: [['spikes', -17, -14, 0, 2], ['spikes', 17, -14, 0, 2], ['spikes', 0, -22, 0, 2.4], ['spikes', -18, 13, 0, 1.2], ['spikes', 18, 13, 0, 1.2]],
    crown: ['yurt', 'stupa', 'spikes', 'banners'],
    colors: { wall: 0xe4ecf2, wood: 0x4a6b8a, roof: 0x7fa3c0, stone: 0x9db0bf, cloth: 0xc8553d, glow: 0xbfe9ff, leaf: 0x9fc4d8 },
  },
  // A smithy at the crater's lip: cauldrons in a row, slag walls and a forge hall.
  volcanic_basin: {
    great: 'magma_forge',
    paving: { shape: 'star', size: 18 },
    heart: [['cauldron', 15, -11, 0, 1.2], ['cauldron', 22, -20], ['cauldron', 30, -29, 0, 0.9], ['hall', -23, -16, 1], ['wall', -14, -30], ['obelisk', 11, -30, 0, 1.2], ['stall', 28, 6, 3]],
    arena: [['cauldron', -16, -14, 0, 1.6], ['cauldron', 16, -14, 0, 1.6], ['ziggurat', 0, -22, 0, 1.2], ['obelisk', -17, 13], ['obelisk', 17, 13]],
    crown: ['cauldron', 'wall', 'obelisk', 'hall'],
    colors: { wall: 0x7a5a4a, wood: 0x3a2a26, roof: 0x5c2e22, stone: 0x5a4640, cloth: 0xc2542a, glow: 0xff8a3c, leaf: 0x6b4a35 },
  },
  // A thunder altar: tall rods in lines and broken colonnades.
  thunder_ruins: {
    great: 'thunder_pillar',
    paving: { shape: 'cross', size: 20 },
    heart: [['rods', -17, -13], ['rods', 17, -13], ['columns', -19, -26], ['columns', 19, -26], ['obelisk', -31, -14, 0, 1.5], ['obelisk', 31, -14, 0, 1.5], ['ziggurat', 28, 12, 0, 0.8]],
    arena: [['rods', -17, 0, 1, 1.3], ['rods', 17, 0, 1, 1.3], ['columns', 0, -21, 0, 1.4], ['columns', 0, 21, 0, 0.9]],
    crown: ['rods', 'columns', 'obelisk', 'ziggurat'],
    colors: { wall: 0x8683a3, wood: 0x3a3658, roof: 0x3d3a66, stone: 0x6c698c, cloth: 0x7a5fd0, glow: 0xc4a5ff, leaf: 0x5c5984 },
  },
  // A landing among lilies: boats drawn up beside three round ponds.
  lotus_marsh: {
    great: 'giant_lotus',
    paving: { shape: 'petals', size: 17 },
    heart: [['pond', -17, -13, 0, 1.2], ['pond', 15, -13], ['pond', 26, -23, 0, 1.2], ['boat', -28, -23, 1], ['boat', -14, -27], ['pavilion', 12, -28], ['stall', 27, 8, 3]],
    arena: [['pond', -16, -13, 0, 1.4], ['pond', 16, -13, 0, 1.4], ['boat', 0, -21, 0, 1.3], ['pond', 0, 21]],
    crown: ['boat', 'pavilion', 'pond', 'stilthouse'],
  },
  // An avenue of old maples up to a hunting lodge.
  maple_hills: {
    great: 'great_maple',
    paving: { shape: 'square', size: 15 },
    heart: [['tree', -10, -12], ['tree', 10, -12], ['tree', -10, -23], ['tree', 10, -23], ['hall', 25, -20, 1, 1.1], ['tent', -22, -10], ['tent', -24, -22, 1], ['well', 23, -5]],
    arena: [['tree', -18, 0, 0, 1.4], ['tree', 18, 0, 0, 1.4], ['hall', 0, -22, 0, 1.2], ['banners', -13, 15], ['banners', 13, 15]],
    crown: ['tent', 'tree', 'hall', 'well'],
  },
  // Swallowed by the jungle: a mushroom ring and a stepped shrine nobody tends.
  poison_jungle: {
    great: 'giant_mushroom',
    paving: { shape: 'octagon', size: 12 },
    heart: [['mushrooms', 14, -8, 0, 1.1], ['mushrooms', 11, -20, 0, 1.4], ['mushrooms', -13, -12, 0, 1.3], ['ziggurat', 25, -27, 0, 1.2], ['stilthouse', -26, -22, 1], ['guardian', -12, -30], ['mushrooms', 27, 6, 0, 0.8]],
    arena: [['mushrooms', -16, -12, 0, 2], ['mushrooms', 16, -12, 0, 2], ['ziggurat', 0, -22], ['mushrooms', 0, 21, 0, 1.2], ['guardian', -18, 10], ['guardian', 18, 10]],
    crown: ['mushrooms', 'guardian', 'stilthouse', 'ziggurat'],
  },
  // A caravan stop: tents in a half ring, a well and shade cloths, a clay fort behind.
  desert_sea: {
    great: 'stone_colossus',
    paving: { shape: 'square', size: 17 },
    heart: [['tent', -24, -5, 1], ['tent', -20, -13], ['tent', -12, -22], ['well', 14, -9, 0, 1.2], ['stall', 24, -5, 3], ['stall', 24, 4, 3], ['wall', 17, -31], ['wall', 30, -23, 1], ['watch', 28, -31, 0, 1.1]],
    arena: [['wall', -20, 0, 1, 1.4], ['wall', 20, 0, 1, 1.4], ['ziggurat', 0, -23, 0, 1.3], ['obelisk', -12, 19], ['obelisk', 12, 19]],
    crown: ['tent', 'wall', 'well', 'stall'],
  },
  // A harbour without water: hulls on trestles, a slipway bridge and signal masts.
  azure_isles: {
    great: 'ship_wreck',
    paving: { shape: 'star', size: 15 },
    heart: [['boat', 19, -9, 0, 1.3], ['boat', 21, -19, 0, 1.1], ['span', -18, -10, 0, 0.9], ['watch', -29, -20, 0, 1.2], ['stilthouse', -15, -24, 0, 1.1], ['shell', 12, -30], ['banners', 28, 9, 1]],
    arena: [['boat', -18, -6, 1, 1.5], ['boat', 18, -6, 1, 1.5], ['watch', 0, -21, 0, 1.6], ['shell', -13, 18], ['shell', 13, 18]],
    crown: ['watch', 'boat', 'shell', 'span'],
  },
  // A court of shells before a domed audience hall.
  coral_palace: {
    great: 'giant_shell',
    paving: { shape: 'petals', size: 20 },
    heart: [['shell', -20, -10, 0, 1.4], ['shell', 20, -10, 0, 1.4], ['stupa', -12, -20], ['stupa', 12, -20], ['hall', -26, -29, 0, 1.1], ['spikes', 26, -27, 0, 1.5], ['columns', 27, 9, 1]],
    arena: [['shell', -17, -10, 0, 1.8], ['shell', 17, -10, 0, 1.8], ['stupa', 0, -21, 0, 1.8], ['columns', -14, 18], ['columns', 14, 18]],
    crown: ['shell', 'stupa', 'spikes', 'columns'],
  },
  // An encampment inside the ribs of something that died here.
  blood_sea: {
    great: 'blood_moon',
    paving: { shape: 'round', size: 12 },
    heart: [['ribs', -15, -12, 1, 1.5], ['ribs', 15, -12, 1, 1.5], ['cauldron', -22, -29, 0, 0.9], ['tent', 25, -10, 1], ['tent', 24, -23], ['graves', -27, -8, 1], ['obelisk', 13, -28, 0, 1.3]],
    arena: [['ribs', -18, 0, 1, 2], ['ribs', 18, 0, 1, 2], ['cauldron', 0, -21, 0, 1.8], ['graves', -12, 20], ['graves', 12, 20]],
    crown: ['ribs', 'graves', 'cauldron', 'tent'],
  },
  // A ferry for the dead: grave rows on one side, a low bridge and watching statues on the other.
  nether_land: {
    great: 'soul_lantern',
    paving: { shape: 'cross', size: 17 },
    heart: [['graves', -19, -9], ['graves', -19, -17], ['graves', -19, -25], ['guardian', 11, -11], ['guardian', 11, -20], ['guardian', 11, -29], ['span', 25, -15, 1], ['pavilion', 29, 6]],
    arena: [['graves', -15, -14], ['graves', 15, -14], ['guardian', -18, 5, 0, 1.4], ['guardian', 18, 5, 0, 1.4], ['arch', 0, -21, 0, 1.2]],
    crown: ['graves', 'guardian', 'span', 'pavilion'],
  },
  // Crystal growths set like organ pipes round a glass court.
  crystal_realm: {
    great: 'crystal_crown',
    paving: { shape: 'star', size: 20 },
    heart: [['spikes', -16, -14, 0, 1.6], ['spikes', 16, -14, 0, 1.2], ['spikes', -13, -27, 0, 1.1], ['spikes', 14, -29, 0, 1.9], ['obelisk', -29, -9, 0, 1.4], ['obelisk', 29, -9, 0, 1.4], ['orrery', 27, -20], ['pond', -27, -21, 0, 0.9]],
    arena: [['spikes', -12, -18, 0, 2.2], ['spikes', 12, -18, 0, 2.2], ['obelisk', -20, 0, 0, 1.6], ['obelisk', 20, 0, 0, 1.6], ['orrery', 0, 21, 0, 1.3]],
    crown: ['spikes', 'orrery', 'obelisk', 'pond'],
  },
  // Pavilions resting on tame clouds, joined by a bridge.
  cloud_isles: {
    great: 'cloud_stairs',
    paving: { shape: 'octagon', size: 17 },
    heart: [['clouds', -20, -11, 0, 1.2], ['clouds', 21, -10, 0, 1.3], ['clouds', 24, -25, 0, 1.1], ['pavilion', -13, -24, 0, 1.3], ['span', -27, -30, 0, 0.8], ['tree', 12, -20], ['pond', 29, 7, 0, 0.8]],
    arena: [['clouds', -19, -12, 0, 1.7], ['clouds', 19, -12, 0, 1.7], ['pavilion', 0, -21, 0, 1.8], ['clouds', 0, 21, 0, 1.2]],
    crown: ['clouds', 'pavilion', 'tree', 'span'],
  },
  // An observatory: turning rings between marker stones.
  starfall_plain: {
    great: 'star_orrery',
    paving: { shape: 'round', size: 19 },
    heart: [['orrery', -18, -12, 0, 1.6], ['orrery', 20, -22, 0, 1.1], ['obelisk', -9, -26], ['obelisk', 9, -13], ['obelisk', 28, -8], ['obelisk', -29, -5], ['yurt', -24, -27, 0, 1.1], ['stall', 28, 8, 3]],
    arena: [['orrery', 0, -21, 0, 2], ['obelisk', -20, -8], ['obelisk', 20, -8], ['obelisk', -14, 15], ['obelisk', 14, 15]],
    crown: ['orrery', 'obelisk', 'yurt', 'stupa'],
  },
  // The court of heaven: colonnades and facing halls, ranks of guardians, everything in pairs.
  heaven_court: {
    great: 'heaven_pagoda',
    paving: { shape: 'square', size: 22 },
    heart: [['guardian', -9, -11, 0, 1.2], ['guardian', 9, -11, 0, 1.2], ['guardian', -9, -20, 0, 1.2], ['guardian', 9, -20, 0, 1.2], ['hall', -27, -12, 1, 1.3], ['hall', 27, -12, 3, 1.3], ['columns', -16, -31, 0, 1.2], ['columns', 16, -31, 0, 1.2]],
    arena: [['guardian', -19, -10, 0, 1.8], ['guardian', 19, -10, 0, 1.8], ['hall', 0, -23, 0, 1.5], ['columns', -13, 19], ['columns', 13, 19]],
    crown: ['hall', 'guardian', 'columns', 'clouds'],
  },
};
