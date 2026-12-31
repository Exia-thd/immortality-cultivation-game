import { OPEN_ZONE_PLAYABLE_RADIUS, type OpenWorldRegionId } from '../core/openWorldGenerator';
import { getVistaTowers, towerOver } from '../core/vistas';

const SIZE = 128;
let kept: { key: string; canvas: HTMLCanvasElement } | null = null;

/** Clouds over the land whose tower is still shut; drawn small so that enlarging it softens the edges. */
export function mapFog(zoneId: OpenWorldRegionId, opened: readonly string[]): HTMLCanvasElement {
  const lit = new Set(getVistaTowers(zoneId).filter((t) => opened.includes(t.id)).map((t) => t.id));
  const key = `${zoneId}:${[...lit].join()}`;
  if (kept?.key === key) return kept.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const x = (((i % SIZE) + 0.5) / SIZE - 0.5) * 2 * OPEN_ZONE_PLAYABLE_RADIUS;
    const z = ((Math.floor(i / SIZE) + 0.5) / SIZE - 0.5) * 2 * OPEN_ZONE_PLAYABLE_RADIUS;
    const puff = Math.sin(x * 0.0031 + Math.sin(z * 0.0019) * 2) * Math.sin(z * 0.0027 + 1.3) * 9;
    img.data.set([34 + puff, 50 + puff, 74 + puff, lit.has(towerOver(zoneId, x, z).id) ? 0 : 246], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  kept = { key, canvas };
  return canvas;
}
