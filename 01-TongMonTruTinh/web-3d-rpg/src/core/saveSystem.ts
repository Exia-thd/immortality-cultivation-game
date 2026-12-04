import { PlayerState, QuestState, SaveDataV1 } from './types';

export const SAVE_STORAGE_KEY = 'thanh-van-bi-canh-3d-save-v1';

export function serializeSave(player: PlayerState, quest: QuestState): string {
  const payload: SaveDataV1 = {
    version: 1,
    savedAt: new Date().toISOString(),
    player: { ...player, openedChests: [...player.openedChests] },
    quest: { ...quest },
  };
  return JSON.stringify(payload);
}

export function deserializeSave(raw: string | null): SaveDataV1 | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
    if (parsed.version !== 1 || !parsed.player || !parsed.quest) return null;
    if (
      typeof parsed.player.hp !== 'number' ||
      typeof parsed.player.level !== 'number' ||
      typeof parsed.player.classId !== 'string'
    ) {
      return null;
    }
    return parsed as SaveDataV1;
  } catch {
    return null;
  }
}

export function saveToLocalStorage(player: PlayerState, quest: QuestState): void {
  try {
    localStorage.setItem(SAVE_STORAGE_KEY, serializeSave(player, quest));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadFromLocalStorage(): SaveDataV1 | null {
  try {
    return deserializeSave(localStorage.getItem(SAVE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearLocalStorageSave(): void {
  try {
    localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
