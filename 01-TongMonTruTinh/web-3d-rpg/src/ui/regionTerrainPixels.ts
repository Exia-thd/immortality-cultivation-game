import * as THREE from 'three';
import {
  getOpenWorldRegion,
  getZoneRiverDistance,
  getZoneTerrainHeight,
  OPEN_ZONE_PLAYABLE_RADIUS,
  WATER_LEVEL,
  type OpenWorldRegionId,
} from '../core/openWorldGenerator';

export const REGION_BITMAP_SIZE = 760;

/** The land of a zone seen from above, as RGBA pixels. Takes over a second: run it in a worker. */
export function paintRegionTerrain(zoneId: OpenWorldRegionId, onProgress: (done: number) => void): Uint8ClampedArray<ArrayBuffer> {
  const size = REGION_BITMAP_SIZE;
  const data = new Uint8ClampedArray(size * size * 4);
  const zone = getOpenWorldRegion(zoneId);
  const half = size * 0.5;
  const radPx = size * 0.47;
  const worldPerPx = OPEN_ZONE_PLAYABLE_RADIUS / radPx;

  const baseColor = new THREE.Color(zone.palette.terrain.ground);
  const accentColor = new THREE.Color(zone.palette.terrain.accent);
  const peakColor = new THREE.Color(zone.liquidStyle === 'lava' ? 0x7c2d12 : 0xe2e8f0);
  const waterColor = new THREE.Color(
    zone.liquidTint?.shallow ?? (zone.liquidStyle === 'lava' ? 0xf97316 : zone.liquidStyle === 'ice' ? 0xbae6fd : 0x0ea5e9)
  );
  const c = new THREE.Color(0, 0, 0);
  const water = new THREE.Color();
  const heights = new Float32Array(size * size);
  for (let py = 0; py < size; py++) {
    if (py % 20 === 0) onProgress((py / size) * 0.85);
    for (let px = 0; px < size; px++) heights[py * size + px] = getZoneTerrainHeight(zoneId, (px - half) * worldPerPx, (py - half) * worldPerPx);
  }

  for (let py = 0; py < size; py++) {
    const wz = (py - half) * worldPerPx;
    for (let px = 0; px < size; px++) {
      const wx = (px - half) * worldPerPx;
      const dist = Math.hypot(wx, wz);
      const idx = (py * size + px) * 4;
      if (dist > OPEN_ZONE_PLAYABLE_RADIUS) {
        data[idx + 3] = 0;
        continue;
      }

      const h = heights[py * size + px];
      // 0 land .. 1 water, blended over about a pixel so shores stay smooth when zoomed in.
      let wet = 0;
      if (zone.liquidStyle !== 'none') {
        wet = (WATER_LEVEL - h) / 1.4 + 0.5;
        if (dist < 420) wet = Math.max(wet, (18 - getZoneRiverDistance(zoneId, wx, wz)) / worldPerPx + 0.5);
        wet = Math.max(0, Math.min(1, wet));
      }

      if (wet < 1) {
        // Elevation shading + contour bands for authentic Wuxia topographic map feel!
        const elevT = Math.max(0, Math.min(1, (h + 2) / 58));
        c.copy(baseColor).lerp(accentColor, elevT * 0.65);
        if (elevT > 0.62) c.lerp(peakColor, (elevT - 0.62) * 1.45);
        // Subtle hillshade from NW sunlight
        const hx = heights[py * size + Math.min(size - 1, px + 1)];
        const hz = heights[Math.min(size - 1, py + 1) * size + px];
        const shade = Math.max(0.6, Math.min(1.35, 1.0 + (h - hx + (h - hz)) * 0.05));
        c.multiplyScalar(shade * 0.72);
      }
      if (wet > 0) {
        const depthT = Math.max(0, Math.min(1, (WATER_LEVEL - h) / 2.4));
        water.copy(waterColor).multiplyScalar(1.05 - depthT * 0.34);
        c.lerp(water, wet);
      }

      data[idx] = Math.min(255, Math.round(c.r * 255));
      data[idx + 1] = Math.min(255, Math.round(c.g * 255));
      data[idx + 2] = Math.min(255, Math.round(c.b * 255));
      data[idx + 3] = 255;
    }
  }
  return data;
}
