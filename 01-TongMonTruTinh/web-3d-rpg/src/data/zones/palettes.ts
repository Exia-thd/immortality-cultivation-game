import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import { perFarZone } from './far';

/** Every colour that gives one open zone its mood. Nothing else should hard-code zone colours. */
export interface ZonePalette {
  sky: {
    zenith: number;
    /** Also the fog colour, so far mountains always melt into the sky behind them. */
    horizon: number;
    /** 0..1: how strongly the palette paints over the shared HDRI sky at the zenith. */
    tint: number;
    /** Scattered light around the sun. */
    sunGlow: number;
  };
  fogDensity: number;
  light: {
    sun: number;
    sunIntensity: number;
    ambientSky: number;
    ambientGround: number;
    /** 0..1: strength of the light that reaches shadows. Low keeps shadows deep; murky zones need more. */
    ambient: number;
  };
  /** Toon shading of characters. */
  toon: { shadowTint: number; rim: number };
  terrain: {
    /** Brightness of the whole ground. Pale land must stay below white in the sun, or it glows and swallows people. */
    albedo: number;
    ground: number;
    accent: number;
    cliff: number;
    meadow: number;
    shore: number;
    peak: number;
    road: number;
    riverbed: number;
  };
  grass: { base: number; tip: number; accent: number };
  foliage: { tint: number; tintAmount: number; snow: number };
  particle: number;
  /** Final colour grade. */
  grade: { shadow: number; highlight: number; saturation: number; contrast: number };
  /** 0 disables light shafts in the zone. */
  godRays: number;
  cloudSea: { color: number; shade: number };
}

export const ZONE_PALETTES: Record<OpenWorldRegionId, ZonePalette> = {
  sanctuary: {
    sky: { zenith: 0x3f86c4, horizon: 0xc3dbe6, tint: 0.35, sunGlow: 0xffe9c4 },
    fogDensity: 0.00135,
    light: { sun: 0xfff1d6, sunIntensity: 2.35, ambientSky: 0xdcecfb, ambientGround: 0x5a6b3c, ambient: 0.62 },
    toon: { shadowTint: 0x8f8fc4, rim: 0xffe7bd },
    terrain: { albedo: 0.92, ground: 0x4c8549, accent: 0xb0a68b, cliff: 0x7d7a72, meadow: 0x709a4e, shore: 0xcdbd98, peak: 0xeef6ff, road: 0xb09c74, riverbed: 0x3b8694 },
    grass: { base: 0x5f7a3c, tip: 0x9db565, accent: 0xd3c786 },
    foliage: { tint: 0x7fae4e, tintAmount: 0.12, snow: 0 },
    particle: 0xfbcfe8,
    grade: { shadow: 0xeef2ff, highlight: 0xfff6e6, saturation: 1.08, contrast: 1.05 },
    godRays: 0.35,
    cloudSea: { color: 0xf6fbff, shade: 0xb4cbdc },
  },
  bamboo_forest: {
    sky: { zenith: 0x4b8f93, horizon: 0xc6dccb, tint: 0.55, sunGlow: 0xf6f2c0 },
    fogDensity: 0.0015,
    light: { sun: 0xfbf4cf, sunIntensity: 2.2, ambientSky: 0xcfe9dc, ambientGround: 0x3e5a34, ambient: 0.66 },
    toon: { shadowTint: 0x7f9fae, rim: 0xe9f7c4 },
    terrain: { albedo: 0.92, ground: 0x3c7347, accent: 0x7f9478, cliff: 0x68756b, meadow: 0x688a4c, shore: 0xb7b189, peak: 0xdfeee6, road: 0xa39a72, riverbed: 0x3b8694 },
    grass: { base: 0x4c6f37, tip: 0x84a656, accent: 0xb9c57a },
    foliage: { tint: 0x6fae52, tintAmount: 0.16, snow: 0 },
    particle: 0xc8f29a,
    grade: { shadow: 0xe6f4ee, highlight: 0xfdf8dd, saturation: 1.06, contrast: 1.06 },
    godRays: 0.85,
    cloudSea: { color: 0xeef7f0, shade: 0x9fbfae },
  },
  peach_valley: {
    sky: { zenith: 0x7a9ccb, horizon: 0xf3d3c6, tint: 0.5, sunGlow: 0xffd9a0 },
    fogDensity: 0.0015,
    light: { sun: 0xffe5c2, sunIntensity: 2.3, ambientSky: 0xfbe3e0, ambientGround: 0x7a6148, ambient: 0.62 },
    toon: { shadowTint: 0xb08ab8, rim: 0xffd6c0 },
    terrain: { albedo: 0.9, ground: 0x6f8f45, accent: 0xc2a288, cliff: 0x93796d, meadow: 0x95a75f, shore: 0xddc39f, peak: 0xfbeee6, road: 0xb89a78, riverbed: 0x4d8c92 },
    grass: { base: 0x72884a, tip: 0xafbe6e, accent: 0xefb6c5 },
    foliage: { tint: 0xf0a2b8, tintAmount: 0.1, snow: 0 },
    particle: 0xf9a8d4,
    grade: { shadow: 0xf6ecff, highlight: 0xfff2e2, saturation: 1.1, contrast: 1.03 },
    godRays: 0.8,
    cloudSea: { color: 0xfff3ec, shade: 0xe0b3ad },
  },
  snow_peaks: {
    sky: { zenith: 0x4f86c0, horizon: 0xb9ccde, tint: 0.45, sunGlow: 0xeee3cf },
    fogDensity: 0.0012,
    light: { sun: 0xfff3e0, sunIntensity: 1.95, ambientSky: 0xd6e6f8, ambientGround: 0x8d9db4, ambient: 0.55 },
    toon: { shadowTint: 0x8da6d8, rim: 0xf0f7ff },
    terrain: { albedo: 0.62, ground: 0xc2d2e6, accent: 0x94a3b8, cliff: 0x7488a0, meadow: 0xb9cbe0, shore: 0xc7d8ea, peak: 0xf2f7ff, road: 0x9fb0bf, riverbed: 0xaad0e6 },
    grass: { base: 0x8a9dae, tip: 0xc6d5e2, accent: 0xe6eff7 },
    foliage: { tint: 0x5d7f78, tintAmount: 0.45, snow: 0.85 },
    particle: 0xffffff,
    grade: { shadow: 0xe6eeff, highlight: 0xfffaf0, saturation: 1.02, contrast: 1.05 },
    godRays: 0,
    cloudSea: { color: 0xffffff, shade: 0xb3c6dc },
  },
  volcanic_basin: {
    sky: { zenith: 0x4a3540, horizon: 0xb98570, tint: 0.88, sunGlow: 0xff9a52 },
    fogDensity: 0.0015,
    light: { sun: 0xffc695, sunIntensity: 2.1, ambientSky: 0xd9a390, ambientGround: 0x5e2a1c, ambient: 0.85 },
    toon: { shadowTint: 0xa0657a, rim: 0xffa86a },
    terrain: { albedo: 1, ground: 0x4a3029, accent: 0x7a5142, cliff: 0x4f3a36, meadow: 0x6a4a3c, shore: 0x6e2f17, peak: 0x5e4640, road: 0x7a5f51, riverbed: 0x9a3412 },
    grass: { base: 0x4a3026, tip: 0x9a6240, accent: 0xd8874a },
    foliage: { tint: 0x7a4a38, tintAmount: 0.4, snow: 0 },
    particle: 0xfb923c,
    grade: { shadow: 0xf8e6ee, highlight: 0xffefdc, saturation: 1.05, contrast: 1.08 },
    godRays: 0,
    cloudSea: { color: 0xc09484, shade: 0x5e3d3c },
  },
  thunder_ruins: {
    sky: { zenith: 0x363a5e, horizon: 0x9b9cb8, tint: 0.88, sunGlow: 0xd9c4f2 },
    fogDensity: 0.0015,
    light: { sun: 0xe9e4f2, sunIntensity: 1.95, ambientSky: 0xb3b2dc, ambientGround: 0x3f3a58, ambient: 0.8 },
    toon: { shadowTint: 0x7d74b8, rim: 0xcdbcff },
    terrain: { albedo: 1, ground: 0x4b4a5e, accent: 0x6d6884, cliff: 0x504d66, meadow: 0x5c6470, shore: 0x7d7a92, peak: 0x9a97b4, road: 0x857f9a, riverbed: 0x4a5a78 },
    grass: { base: 0x3a4358, tip: 0x737fa0, accent: 0xa892d6 },
    foliage: { tint: 0x5f6684, tintAmount: 0.5, snow: 0 },
    particle: 0xe9d5ff,
    grade: { shadow: 0xe9e6ff, highlight: 0xf8f1ff, saturation: 1.04, contrast: 1.09 },
    godRays: 0,
    cloudSea: { color: 0xb9b3d2, shade: 0x57527c },
  },
  ...perFarZone((z) => z.palette),
};

export type SkyTime = 'day' | 'sunset' | 'night';

/** Shared shifts applied on top of each palette; `mix` is how far a zone colour moves toward the target. */
export const TIME_OF_DAY = {
  day: null,
  sunset: { zenith: 0x4a4c80, horizon: 0xe9a27e, glow: 0xffa060, mix: 0.68, tint: 0.35, sun: 0xffa463, sunScale: 0.92, ambientScale: 0.85, rim: 0xffb472 },
  night: { zenith: 0x0a1230, horizon: 0x24365c, glow: 0x9fc4ff, mix: 0.9, tint: 0.35, sun: 0x93c5fd, sunScale: 0.3, ambientScale: 0.46, rim: 0x7dd3fc },
} as const;
