import type { LevelBand } from '../../../core/enemyScaling';
import type { L10n } from '../../../core/quest/questTypes';
import type { PlateauSpec } from '../../../core/openWorldGenerator';
import type { EnemyKind, HazardKind, HeroGender, HeroModelKey, MonsterModelKey } from '../../../core/types';
import type { NatureModelKey, SceneryModelKey, TerrainPbrKey } from '../../assetManifest';
import type { ZonePalette } from '../palettes';
import type { LandmarkPrefabId } from '../types';

export type FarZoneId =
  | 'lotus_marsh'
  | 'maple_hills'
  | 'poison_jungle'
  | 'desert_sea'
  | 'azure_isles'
  | 'coral_palace'
  | 'blood_sea'
  | 'nether_land'
  | 'crystal_realm'
  | 'cloud_isles'
  | 'starfall_plain'
  | 'heaven_court';

export interface LiquidTint {
  deep: number;
  shallow: number;
  accent: number;
}

export interface VillageLook {
  wall: number;
  timber: number;
  roof: number;
  roofAlt: number;
  stone: number;
  cloth: number;
  window: number;
}

export interface FloraSpec {
  trees: NatureModelKey[];
  studioTrees: SceneryModelKey[];
  studioAccents: SceneryModelKey[];
  studioRocks: SceneryModelKey[];
  rocks: NatureModelKey[];
  hasFlowers: boolean;
  sakuraChance: number;
  /** Share of the usual number of plants; 1 when left out. */
  density?: number;
}

/** Everything that makes one far zone, in one place. The rest of the game reads it from here. */
export interface FarZoneSpec {
  id: FarZoneId;
  name: L10n;
  subtitle: string;
  /** Demons follow the player's level between these two. */
  levels: LevelBand;
  realm: string;
  gridCol: number;
  gridRow: number;
  /** Strength of its demons, on the scale of the first six zones (1..6). */
  tier: number;
  weather: 'fall' | 'rise' | 'float';
  liquid: 'water' | 'ice' | 'none';
  liquidTint?: LiquidTint;
  minimapColor: string;
  hazard: HazardKind;
  mobs: readonly EnemyKind[];
  miniBoss: { name: string; model: MonsterModelKey };
  boss: { name: string; model: MonsterModelKey };
  palette: ZonePalette;
  bladeHeight: number;
  ground: TerrainPbrKey;
  paving: number;
  softStep?: boolean;
  flora: FloraSpec;
  skyTree: SceneryModelKey;
  village: VillageLook;
  bodies: readonly [HeroModelKey, HeroModelKey, HeroModelKey];
  prefabs: readonly [LandmarkPrefabId, LandmarkPrefabId, LandmarkPrefabId];
  portalColor: number;
  camp: L10n;
  villages: readonly L10n[];
  steles: readonly [L10n, L10n, L10n];
  elder: { name: string; title: string; gender: HeroGender; model: HeroModelKey; greeting: string };
  guide: { name: L10n; title: L10n; model: HeroModelKey; height: number };
  /** The quest in which the guide teaches the zone's own rule. */
  lesson: { title: L10n; summary: L10n; goal: L10n; signal: string; count: number; offer: L10n; accept: L10n; accepted: L10n; active: L10n; done: L10n };
  /** [name, x, z, radius, height, monument]; the first one belongs to the World Boss. */
  heights: ReadonlyArray<readonly [string, number, number, number, number, PlateauSpec['monument']]>;
  skyIslands: readonly string[];
  landmarks: ReadonlyArray<{ id: string; name: L10n; prefab: LandmarkPrefabId; x: number; z: number }>;
  globe: { icon: string; lon: number; lat: number; stroke: string; low: readonly [number, number, number]; high: readonly [number, number, number] };
}

export const t = (vi: string, en: string): L10n => ({ vi, en });
/** "Tên Việt|English name", one per line. */
export const pairs = (text: string): L10n[] => text.trim().split('\n').map((line) => {
  const [vi, en] = line.trim().split('|');
  return { vi, en };
});
