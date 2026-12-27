import type { OpenWorldRegionId } from '../core/openWorldGenerator';
import { paintRegionTerrain, REGION_BITMAP_SIZE } from './regionTerrainPixels';

type Reply = { zoneId: OpenWorldRegionId; progress: number; pixels?: undefined } | { zoneId: OpenWorldRegionId; pixels: Uint8ClampedArray<ArrayBuffer> };

const bitmaps = new Map<OpenWorldRegionId, HTMLCanvasElement>();
/** Zones being painted, with how far each has come (0..1). */
const pending = new Map<OpenWorldRegionId, number>();
let worker: Worker | null = null;

function keep(zoneId: OpenWorldRegionId, pixels: Uint8ClampedArray<ArrayBuffer>): void {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = REGION_BITMAP_SIZE;
  canvas.getContext('2d')!.putImageData(new ImageData(pixels, REGION_BITMAP_SIZE), 0, 0);
  bitmaps.set(zoneId, canvas);
  pending.delete(zoneId);
}

function startWorker(): Worker {
  const w = new Worker(new URL('./regionTerrain.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (data.pixels) keep(data.zoneId, data.pixels);
    else pending.set(data.zoneId, data.progress);
  };
  // Without a worker the map still has to appear, even if the game stops for a second.
  w.onerror = (e) => {
    console.error('Region map worker:', e.message);
    for (const zoneId of [...pending.keys()]) keep(zoneId, paintRegionTerrain(zoneId, () => undefined));
  };
  return w;
}

/** Starts painting the map of a zone in the background, unless it is already there. */
export function requestRegionTerrain(zoneId: OpenWorldRegionId): void {
  if (bitmaps.has(zoneId) || pending.has(zoneId)) return;
  pending.set(zoneId, 0);
  worker ??= startWorker();
  worker.postMessage(zoneId);
}

/** The painted land of a zone, or null while it is still on its way. */
export function regionTerrainBitmap(zoneId: OpenWorldRegionId): HTMLCanvasElement | null {
  return bitmaps.get(zoneId) ?? null;
}

export function regionTerrainProgress(zoneId: OpenWorldRegionId): number {
  return bitmaps.has(zoneId) ? 1 : (pending.get(zoneId) ?? 0);
}
