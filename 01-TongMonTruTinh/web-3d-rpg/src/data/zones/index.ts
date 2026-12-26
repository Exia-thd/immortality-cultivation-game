import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { ZoneLayout } from './types';
import { perFarZone } from './far';
import { layoutOf } from './far/layout';
import { BAMBOO_LAYOUT } from './bamboo_forest';
import { PEACH_LAYOUT } from './peach_valley';
import { SANCTUARY_LAYOUT } from './sanctuary';
import { SNOW_LAYOUT } from './snow_peaks';
import { THUNDER_LAYOUT } from './thunder_ruins';
import { VOLCANO_LAYOUT } from './volcanic_basin';

export const ZONE_LAYOUTS: Readonly<Record<OpenWorldRegionId, ZoneLayout>> = {
  sanctuary: SANCTUARY_LAYOUT,
  bamboo_forest: BAMBOO_LAYOUT,
  peach_valley: PEACH_LAYOUT,
  snow_peaks: SNOW_LAYOUT,
  volcanic_basin: VOLCANO_LAYOUT,
  thunder_ruins: THUNDER_LAYOUT,
  ...perFarZone((z, i) => layoutOf(z, 61001 + i * 331)),
};
