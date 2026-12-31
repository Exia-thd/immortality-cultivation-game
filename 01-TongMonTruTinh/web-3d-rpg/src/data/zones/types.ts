import type { L10n } from '../../core/quest/questTypes';
import type { FloatingIslandSpec, OpenWorldRegionId, PlateauSpec } from '../../core/openWorldGenerator';

export type PoiKind = 'stele' | 'trial_lamps' | 'trial_rings' | 'trial' | 'rare_herb' | 'hidden_chest' | 'mechanic';

export interface CampSpec {
  x: number;
  z: number;
  count: number;
  gold?: boolean;
}

export interface PoiSpec {
  kind: PoiKind;
  x: number;
  z: number;
}

export type LandmarkPrefabId =
  | 'sword_pagoda'
  | 'elder_pine'
  | 'giant_sword'
  | 'jade_pagoda'
  | 'bamboo_gate'
  | 'sunken_bell'
  | 'moon_pavilion'
  | 'great_sakura'
  | 'fox_shrine'
  | 'ice_spire'
  | 'frost_pagoda'
  | 'frozen_dragon'
  | 'magma_forge'
  | 'obsidian_spire'
  | 'broken_gate'
  | 'thunder_pillar'
  | 'storm_pagoda'
  | 'fallen_sword'
  | 'giant_lotus'
  | 'great_maple'
  | 'autumn_pagoda'
  | 'giant_mushroom'
  | 'jungle_temple'
  | 'sand_ziggurat'
  | 'stone_colossus'
  | 'ship_wreck'
  | 'sea_pagoda'
  | 'beacon_tower'
  | 'coral_tower'
  | 'giant_shell'
  | 'blood_moon'
  | 'bone_gate'
  | 'soul_lantern'
  | 'nether_pagoda'
  | 'crystal_crown'
  | 'prism_gate'
  | 'cloud_stairs'
  | 'golden_stairway'
  | 'star_orrery'
  | 'fallen_star'
  | 'heaven_gate'
  | 'heaven_pagoda';

export interface LandmarkSpec {
  id: string;
  name: L10n;
  prefab: LandmarkPrefabId;
  x: number;
  z: number;
  rotY?: number;
}

export type PathSpec = ReadonlyArray<readonly [x: number, z: number]>;

/** Hand-placed content of one open zone. Compass: +x is East, -z is North. */
export interface ZoneLayout {
  zoneId: OpenWorldRegionId;
  /** plateaus[0] is the dominant height; it hosts the World Boss where the zone has one. */
  plateaus: PlateauSpec[];
  floatingIslands: FloatingIslandSpec[];
  bossPos?: { x: number; z: number };
  camps: CampSpec[];
  miniBosses: Array<{ x: number; z: number; place: string }>;
  landmarks: LandmarkSpec[];
  pois: PoiSpec[];
  paths: PathSpec[];
  shrines: Array<readonly [number, number]>;
  altars: Array<{ buffKind: 'atk' | 'speed' | 'crit'; x: number; z: number }>;
  hazards: Array<readonly [number, number]>;
}
