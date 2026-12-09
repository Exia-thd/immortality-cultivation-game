import { buildDefaultSquadFor, isValidHeroClassId } from './genshinMechanics';
import { getOpenWorldRegion, isValidZoneId } from './openWorldGenerator';
import { cloneWardrobeState, OutfitWardrobeState } from './outfitCatalog';
import { cloneSkillForgeState, SkillForgeState } from './skillForge';
import {
  HERO_CLASSES,
  HeroClassId,
  PartyMemberState,
  PlayerState,
  QuestState,
  REALMS,
  SaveDataV1,
  SaveDataV2,
  SavePositionSnapshot,
  SaveSlotId,
  SaveSlotSummary,
} from './types';

export const SAVE_STORAGE_KEY = 'thanh-van-bi-canh-3d-save-v1';
const SAVE_SLOT_PREFIX = 'thanh-van-bi-canh-3d-slot-v2-';
const LAST_SLOT_KEY = 'thanh-van-bi-canh-3d-last-slot-v2';

const LEGACY_HERO_ID_MIGRATION: Record<string, HeroClassId> = {
  ChienCoAnhDao: 'ChienCoAnhDaoV2',
  BongChuyenHaNhat: 'BongChuyenHaNhatV2',
  CuuViBachHo: 'KiemTu',
  HaiLamBikini: 'HaiYenHaNhat',
  NuHoangRavenyth: 'HacNgocDaHoi',
  TieuLocBikini: 'HaiYenHaNhat',
  MyNhanHaiDao: 'AnhKimHaiDao',
};

/** Maps retired Sketchfab hero IDs onto their preserved VRM Nguyên Khối equivalents (or KiemTu fallback). */
export function migrateLegacyHeroClassId(rawId: unknown): HeroClassId {
  if (typeof rawId === 'string') {
    const mapped = LEGACY_HERO_ID_MIGRATION[rawId];
    if (mapped) return mapped;
    if (isValidHeroClassId(rawId)) return rawId;
  }
  return 'KiemTu';
}

export interface SaveProgressInput {
  player: PlayerState;
  quest: QuestState;
  position?: SavePositionSnapshot;
  unlockedWaypoints?: Iterable<string>;
  activeSquad?: readonly HeroClassId[];
  partyRoster?: Record<HeroClassId, PartyMemberState>;
  skillForge?: SkillForgeState;
  wardrobe?: OutfitWardrobeState;
  timeOfDay?: 'day' | 'sunset' | 'night';
  playTimeSeconds?: number;
}

export function getSlotKey(slot: SaveSlotId): string {
  return `${SAVE_SLOT_PREFIX}${slot}`;
}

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
    const parsed = JSON.parse(raw) as Partial<Omit<SaveDataV2, 'version'> & { version?: number }>;
    if ((parsed.version !== 1 && parsed.version !== 2) || !parsed.player || !parsed.quest) return null;
    if (
      typeof parsed.player.hp !== 'number' ||
      typeof parsed.player.level !== 'number' ||
      typeof parsed.player.classId !== 'string'
    ) {
      return null;
    }
    return {
      version: 1,
      savedAt: parsed.savedAt ?? new Date().toISOString(),
      player: parsed.player,
      quest: parsed.quest,
    };
  } catch {
    return null;
  }
}

export function serializeSaveV2(slot: SaveSlotId, input: SaveProgressInput): string {
  const lead: HeroClassId = isValidHeroClassId(input.player.classId) ? input.player.classId : 'KiemTu';
  const squad =
    input.activeSquad && input.activeSquad.length > 0
      ? input.activeSquad.filter((id) => isValidHeroClassId(id)).slice(0, 4)
      : buildDefaultSquadFor(lead);
  if (!squad.includes(lead)) {
    squad.unshift(lead);
    if (squad.length > 4) squad.pop();
  }

  const rosterCopy: Partial<Record<HeroClassId, PartyMemberState>> = {};
  if (input.partyRoster) {
    for (const [k, v] of Object.entries(input.partyRoster)) {
      if (isValidHeroClassId(k) && v) {
        rosterCopy[k] = {
          ...v,
          skillCds: [...v.skillCds] as [number, number, number],
        };
      }
    }
  }

  const payload: SaveDataV2 = {
    version: 2,
    slot,
    savedAt: new Date().toISOString(),
    playTimeSeconds: Math.max(0, Math.round(input.playTimeSeconds ?? 0)),
    timeOfDay: input.timeOfDay ?? 'day',
    player: { ...input.player, openedChests: [...input.player.openedChests] },
    quest: { ...input.quest },
    position: input.position ? { ...input.position } : undefined,
    unlockedWaypoints: Array.from(new Set(input.unlockedWaypoints ?? ['wp-sanctuary'])),
    activeSquad: squad,
    partyRoster: Object.keys(rosterCopy).length > 0 ? rosterCopy : undefined,
    skillForge: input.skillForge ? cloneSkillForgeState(input.skillForge) : undefined,
    wardrobe: input.wardrobe ? cloneWardrobeState(input.wardrobe) : undefined,
  };
  return JSON.stringify(payload);
}

/** Parses either V2 or legacy V1 JSON string into a clean SaveDataV2 payload */
export function deserializeSaveV2(raw: string | null, fallbackSlot: SaveSlotId = 1): SaveDataV2 | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Omit<SaveDataV2, 'version'> & { version?: number }>;
    if (!parsed.player || !parsed.quest) return null;
    if (
      typeof parsed.player.hp !== 'number' ||
      typeof parsed.player.level !== 'number' ||
      typeof parsed.player.classId !== 'string'
    ) {
      return null;
    }

    const safeClass: HeroClassId = migrateLegacyHeroClassId(parsed.player.classId);
    const player: PlayerState = {
      ...parsed.player,
      classId: safeClass,
      openedChests: Array.isArray(parsed.player.openedChests) ? [...parsed.player.openedChests] : [],
    };

    if (parsed.version === 2) {
      const squadRaw: HeroClassId[] = [];
      if (Array.isArray(parsed.activeSquad)) {
        for (const rawId of parsed.activeSquad) {
          const migrated = migrateLegacyHeroClassId(rawId);
          if (!squadRaw.includes(migrated)) squadRaw.push(migrated);
          if (squadRaw.length >= 4) break;
        }
      }
      const activeSquad = squadRaw.length > 0 ? squadRaw : buildDefaultSquadFor(safeClass);
      if (!activeSquad.includes(safeClass)) {
        activeSquad.unshift(safeClass);
        if (activeSquad.length > 4) activeSquad.pop();
      }

      let migratedRoster: Partial<Record<HeroClassId, PartyMemberState>> | undefined;
      if (parsed.partyRoster && typeof parsed.partyRoster === 'object') {
        migratedRoster = {};
        for (const [k, v] of Object.entries(parsed.partyRoster)) {
          if (!v) continue;
          const mappedKey = migrateLegacyHeroClassId(k);
          if (!migratedRoster[mappedKey]) {
            migratedRoster[mappedKey] = v;
          }
        }
      }

      return {
        version: 2,
        slot: parsed.slot === 1 || parsed.slot === 2 || parsed.slot === 3 ? parsed.slot : fallbackSlot,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
        playTimeSeconds: typeof parsed.playTimeSeconds === 'number' ? parsed.playTimeSeconds : 0,
        timeOfDay: parsed.timeOfDay === 'sunset' || parsed.timeOfDay === 'night' ? parsed.timeOfDay : 'day',
        player,
        quest: { ...parsed.quest },
        position:
          parsed.position &&
          typeof parsed.position.x === 'number' &&
          typeof parsed.position.z === 'number'
            ? {
                x: parsed.position.x,
                y: typeof parsed.position.y === 'number' ? parsed.position.y : 0,
                z: parsed.position.z,
                yaw: typeof parsed.position.yaw === 'number' ? parsed.position.yaw : Math.PI,
              }
            : undefined,
        unlockedWaypoints: Array.isArray(parsed.unlockedWaypoints)
          ? parsed.unlockedWaypoints.filter((w): w is string => typeof w === 'string')
          : ['wp-sanctuary'],
        activeSquad,
        partyRoster: migratedRoster,
        skillForge: parsed.skillForge ? cloneSkillForgeState(parsed.skillForge) : undefined,
        wardrobe: parsed.wardrobe ? cloneWardrobeState(parsed.wardrobe) : undefined,
      };
    }

    if (parsed.version === 1) {
      return {
        version: 2,
        slot: fallbackSlot,
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
        playTimeSeconds: 0,
        timeOfDay: 'day',
        player,
        quest: { ...parsed.quest },
        unlockedWaypoints: ['wp-sanctuary'],
        activeSquad: buildDefaultSquadFor(safeClass),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getLastUsedSaveSlot(): SaveSlotId {
  try {
    const v = Number(localStorage.getItem(LAST_SLOT_KEY));
    if (v === 1 || v === 2 || v === 3) return v;
  } catch {
    // Ignore storage errors
  }
  return 1;
}

export function saveProgressToSlot(slot: SaveSlotId, input: SaveProgressInput): void {
  try {
    const serialized = serializeSaveV2(slot, input);
    localStorage.setItem(getSlotKey(slot), serialized);
    localStorage.setItem(LAST_SLOT_KEY, String(slot));
    // Also mirror to legacy key so older loaders always find the latest progress
    localStorage.setItem(SAVE_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function loadProgressFromSlot(slot: SaveSlotId): SaveDataV2 | null {
  try {
    const raw = localStorage.getItem(getSlotKey(slot));
    if (raw) return deserializeSaveV2(raw, slot);
    if (slot === 1) {
      return deserializeSaveV2(localStorage.getItem(SAVE_STORAGE_KEY), 1);
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function deleteSaveSlot(slot: SaveSlotId): void {
  try {
    localStorage.removeItem(getSlotKey(slot));
    if (slot === 1) {
      localStorage.removeItem(SAVE_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function listSaveSlots(): SaveSlotSummary[] {
  const slots: SaveSlotId[] = [1, 2, 3];
  return slots.map((slot) => {
    const data = loadProgressFromSlot(slot);
    if (!data) return { slot, empty: true };
    const cls = HERO_CLASSES[data.player.classId] ?? HERO_CLASSES.KiemTu;
    const realm = REALMS[data.player.realmIndex] ?? REALMS[0];
    const isOw = data.player.currentMapId === 0 || data.player.currentMapId === undefined;
    const zoneLabel = isOw
      ? getOpenWorldRegion(isValidZoneId(data.player.currentZoneId) ? data.player.currentZoneId : 'sanctuary').name
      : `Bí Cảnh Tầng #${data.player.currentMapId}`;
    return {
      slot,
      empty: false,
      savedAt: data.savedAt,
      heroName: cls.heroName,
      classId: cls.id,
      level: data.player.level,
      realmName: realm.name,
      zoneLabel,
      playTimeSeconds: data.playTimeSeconds,
      squadCount: data.activeSquad.length,
    };
  });
}

export function hasAnySavedProgress(): boolean {
  return listSaveSlots().some((s) => !s.empty);
}

export function exportSaveSlotJson(slot: SaveSlotId): string | null {
  const data = loadProgressFromSlot(slot);
  if (!data) return null;
  return JSON.stringify(data, null, 2);
}

export function importSaveSlotJson(raw: string, targetSlot: SaveSlotId): SaveDataV2 | null {
  const parsed = deserializeSaveV2(raw, targetSlot);
  if (!parsed) return null;
  parsed.slot = targetSlot;
  try {
    localStorage.setItem(getSlotKey(targetSlot), JSON.stringify(parsed));
    localStorage.setItem(LAST_SLOT_KEY, String(targetSlot));
  } catch {
    // Ignore storage errors
  }
  return parsed;
}

/** Legacy 1-slot convenience wrappers preserved for backward compatibility */
export function saveToLocalStorage(player: PlayerState, quest: QuestState): void {
  saveProgressToSlot(getLastUsedSaveSlot(), { player, quest });
}

export function loadFromLocalStorage(): SaveDataV2 | null {
  const last = getLastUsedSaveSlot();
  return loadProgressFromSlot(last) ?? loadProgressFromSlot(1);
}

export function clearLocalStorageSave(): void {
  deleteSaveSlot(1);
  deleteSaveSlot(2);
  deleteSaveSlot(3);
}
