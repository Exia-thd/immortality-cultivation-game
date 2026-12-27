import type { OpenWorldRegionId } from '../core/openWorldGenerator';
import { paintRegionTerrain } from './regionTerrainPixels';

const port = self as unknown as { onmessage: ((e: MessageEvent<OpenWorldRegionId>) => void) | null; postMessage(message: unknown, transfer?: Transferable[]): void };

port.onmessage = ({ data: zoneId }) => {
  const pixels = paintRegionTerrain(zoneId, (progress) => port.postMessage({ zoneId, progress }));
  port.postMessage({ zoneId, pixels }, [pixels.buffer]);
};
