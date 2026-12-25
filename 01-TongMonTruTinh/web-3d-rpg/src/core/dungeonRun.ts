import { FLOOR_BANDS, FloorBand, getFloorBand } from './dungeonAssembler';
import { DungeonModifierId, modifierSet } from './dungeonModifiers';
import { MAX_MAP_ID } from './dungeonGenerator';
import type { DifficultyId } from './types';

/** What a save keeps about dungeon climbing: the current run's modifiers and the personal records. */
export interface DungeonProgress {
  modifiers: DungeonModifierId[];
  highest: Partial<Record<DifficultyId, number>>;
  /** Fastest boss kill per floor band, in seconds. */
  best: Partial<Record<FloorBand['id'], number>>;
}

const DIFFS: readonly DifficultyId[] = ['pham_nhan', 'tu_la', 'dia_nguc'];

export function createDungeonProgress(): DungeonProgress {
  return { modifiers: [], highest: {}, best: {} };
}

export function recordClear(p: DungeonProgress, floor: number, difficulty: DifficultyId, seconds: number): { newHighest: boolean; newBest: boolean } {
  const band = getFloorBand(floor).id;
  const newHighest = floor > (p.highest[difficulty] ?? 0);
  const newBest = seconds > 0 && seconds < (p.best[band] ?? Infinity);
  if (newHighest) p.highest[difficulty] = floor;
  if (newBest) p.best[band] = Math.round(seconds);
  return { newHighest, newBest };
}

export function sanitizeDungeonProgress(raw: unknown): DungeonProgress {
  const out = createDungeonProgress();
  if (typeof raw !== 'object' || raw === null) return out;
  const r = raw as Record<string, unknown>;
  if (Array.isArray(r.modifiers)) out.modifiers = [...modifierSet(r.modifiers.filter((m): m is string => typeof m === 'string'))].slice(0, 3);
  const highest = (r.highest ?? {}) as Record<string, unknown>;
  for (const d of DIFFS) {
    const v = highest[d];
    if (typeof v === 'number' && v >= 1) out.highest[d] = Math.min(MAX_MAP_ID, Math.floor(v));
  }
  const best = (r.best ?? {}) as Record<string, unknown>;
  for (const b of FLOOR_BANDS) {
    const v = best[b.id];
    if (typeof v === 'number' && v >= 1) out.best[b.id] = Math.min(86_400, Math.floor(v));
  }
  return out;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
