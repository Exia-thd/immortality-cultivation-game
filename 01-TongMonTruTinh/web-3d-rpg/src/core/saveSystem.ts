import { computeMaxHp, computeMaxMp } from './combatMath';
import { MAX_MAP_ID } from './dungeonGenerator';
import { buildDefaultSquadFor, isValidHeroClassId } from './genshinMechanics';
import { getOpenWorldRegion, isValidZoneId } from './openWorldGenerator';
import { cloneWardrobeState, OutfitWardrobeState } from './outfitCatalog';
import { cloneSkillForgeState, SkillForgeState } from './skillForge';
import {
  BladeForm,
  DifficultyId,
  HERO_CLASSES,
  HeroClassId,
  PartyMemberState,
  PlayerState,
  QuestState,
  QuestStepId,
  REALMS,
  RealmIndex,
  SaveDataV1,
  SaveDataV2,
  SavePositionSnapshot,
  SaveSlotId,
  SaveSlotSummary,
} from './types';

export const SAVE_STORAGE_KEY = 'thanh-van-bi-canh-3d-save-v1';
const SAVE_SLOT_PREFIX = 'thanh-van-bi-canh-3d-slot-v2-';
const LAST_SLOT_KEY = 'thanh-van-bi-canh-3d-last-slot-v2';

const VALID_QUEST_STEPS = new Set<QuestStepId>([
  'talk_elder',
  'clear_corridor',
  'find_key',
  'enter_boss_arena',
  'defeat_boss',
  'victory',
]);

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(v)));
}

function clampPositiveInt(v: unknown, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) return fallback;
  return Math.min(max, Math.floor(v));
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.min(max, Math.max(min, v));
}

function asBool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function sanitizeSavedAt(v: unknown): string {
  return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : new Date().toISOString();
}

export function sanitizePlayerState(raw: Record<string, unknown>): PlayerState {
  const classId: HeroClassId = migrateLegacyHeroClassId(raw.classId);
  const difficulty: DifficultyId =
    raw.difficulty === 'pham_nhan' || raw.difficulty === 'tu_la' || raw.difficulty === 'dia_nguc'
      ? raw.difficulty
      : 'tu_la';
  const currentMapId = clampInt(raw.currentMapId, 0, MAX_MAP_ID, 0);
  const currentZoneId =
    typeof raw.currentZoneId === 'string' && isValidZoneId(raw.currentZoneId)
      ? raw.currentZoneId
      : undefined;
  const highestMapCleared = clampInt(raw.highestMapCleared, 0, MAX_MAP_ID, 0);
  const level = clampInt(raw.level, 1, 999, 1);
  const realmIndex = clampInt(raw.realmIndex, 0, REALMS.length - 1, 0) as RealmIndex;
  const defaultXpToNext = Math.round(100 * Math.pow(1.32, level - 1));
  const xpToNext = clampPositiveInt(raw.xpToNext, 1_000_000_000, defaultXpToNext);
  const xp = clampInt(raw.xp, 0, 1_000_000_000, 0);
  const defaultMaxHp = computeMaxHp(classId, level, realmIndex);
  const maxHp = clampPositiveInt(raw.maxHp, 1_000_000, defaultMaxHp);
  const hp = clampNum(raw.hp, 0, maxHp, maxHp);
  const defaultMaxMp = computeMaxMp(classId, level, realmIndex);
  const maxMp = clampPositiveInt(raw.maxMp, 1_000_000, defaultMaxMp);
  const mp = clampNum(raw.mp, 0, maxMp, maxMp);
  const bladeSpirit = clampNum(raw.bladeSpirit, 0, 100, 0);
  const bladeForm: BladeForm =
    raw.bladeForm === 0 || raw.bladeForm === 1 || raw.bladeForm === 2 ? raw.bladeForm : 0;
  const spiritStones = clampInt(raw.spiritStones, 0, 1_000_000_000, 0);
  const pills = clampInt(raw.pills, 0, 9999, 0);
  const hasBossKey = asBool(raw.hasBossKey, false);
  const shieldTimer = clampNum(raw.shieldTimer, 0, 300, 0);
  const hasteTimer = clampNum(raw.hasteTimer, 0, 300, 0);
  const defeatedEnemies = clampInt(raw.defeatedEnemies, 0, 1_000_000_000, 0);
  const openedChests = Array.isArray(raw.openedChests)
    ? raw.openedChests
        .filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 120)
        .slice(0, 2000)
    : [];
  const bossDefeated = asBool(raw.bossDefeated, false);

  return {
    classId,
    difficulty,
    currentMapId,
    ...(currentZoneId ? { currentZoneId } : {}),
    highestMapCleared,
    level,
    xp,
    xpToNext,
    realmIndex,
    hp,
    maxHp,
    mp,
    maxMp,
    bladeSpirit,
    bladeForm,
    spiritStones,
    pills,
    hasBossKey,
    shieldTimer,
    hasteTimer,
    defeatedEnemies,
    openedChests,
    bossDefeated,
  };
}

export function sanitizeQuestState(raw: Record<string, unknown>): QuestState {
  const step: QuestStepId =
    typeof raw.step === 'string' && VALID_QUEST_STEPS.has(raw.step as QuestStepId)
      ? (raw.step as QuestStepId)
      : 'talk_elder';
  const corridorTarget = clampInt(raw.corridorTarget, 1, 100, 4);
  const corridorKills = clampInt(raw.corridorKills, 0, corridorTarget, 0);
  const hasKey = asBool(raw.hasKey, false);
  const gateUnlocked = asBool(raw.gateUnlocked, false);
  const bossDefeated = asBool(raw.bossDefeated, false);

  return {
    step,
    corridorKills,
    corridorTarget,
    hasKey,
    gateUnlocked,
    bossDefeated,
  };
}

function sanitizePartyMemberState(
  classId: HeroClassId,
  raw: unknown,
  level: number,
  realmIndex: RealmIndex
): PartyMemberState | null {
  if (!isPlainRecord(raw)) return null;
  const defaultMaxHp = computeMaxHp(classId, level, realmIndex);
  const maxHp = clampPositiveInt(raw.maxHp, 1_000_000, defaultMaxHp);
  const hp = clampNum(raw.hp, 0, maxHp, maxHp);
  const defaultMaxMp = computeMaxMp(classId, level, realmIndex);
  const maxMp = clampPositiveInt(raw.maxMp, 1_000_000, defaultMaxMp);
  const mp = clampNum(raw.mp, 0, maxMp, maxMp);
  const cds = Array.isArray(raw.skillCds) ? raw.skillCds : [];
  const skillCds: [number, number, number] = [
    clampNum(cds[0], 0, 300, 0),
    clampNum(cds[1], 0, 300, 0),
    clampNum(cds[2], 0, 300, 0),
  ];
  return {
    classId,
    hp,
    maxHp,
    mp,
    maxMp,
    skillCds,
    ultCd: clampNum(raw.ultCd, 0, 300, 0),
    chargeCd: clampNum(raw.chargeCd, 0, 300, 0),
    burstEnergy: clampNum(raw.burstEnergy, 0, 100, 0),
  };
}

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
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed)) return null;
    if ((parsed.version !== 1 && parsed.version !== 2) || !isPlainRecord(parsed.player) || !isPlainRecord(parsed.quest)) {
      return null;
    }
    if (
      typeof parsed.player.hp !== 'number' ||
      typeof parsed.player.level !== 'number' ||
      typeof parsed.player.classId !== 'string'
    ) {
      return null;
    }
    return {
      version: 1,
      savedAt: sanitizeSavedAt(parsed.savedAt),
      player: sanitizePlayerState(parsed.player),
      quest: sanitizeQuestState(parsed.quest),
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
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed) || !isPlainRecord(parsed.player) || !isPlainRecord(parsed.quest)) return null;
    if (
      typeof parsed.player.hp !== 'number' ||
      typeof parsed.player.level !== 'number' ||
      typeof parsed.player.classId !== 'string'
    ) {
      return null;
    }

    const player = sanitizePlayerState(parsed.player);
    const quest = sanitizeQuestState(parsed.quest);
    const safeClass = player.classId;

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
      if (isPlainRecord(parsed.partyRoster)) {
        migratedRoster = {};
        for (const [k, v] of Object.entries(parsed.partyRoster)) {
          const mappedKey = migrateLegacyHeroClassId(k);
          if (!migratedRoster[mappedKey]) {
            const member = sanitizePartyMemberState(mappedKey, v, player.level, player.realmIndex);
            if (member) migratedRoster[mappedKey] = member;
          }
        }
        if (Object.keys(migratedRoster).length === 0) {
          migratedRoster = undefined;
        }
      }

      const rawPos = parsed.position;
      const position: SavePositionSnapshot | undefined =
        isPlainRecord(rawPos) &&
        typeof rawPos.x === 'number' &&
        Number.isFinite(rawPos.x) &&
        typeof rawPos.z === 'number' &&
        Number.isFinite(rawPos.z)
          ? {
              x: clampNum(rawPos.x, -100_000, 100_000, 0),
              y: clampNum(rawPos.y, -10_000, 100_000, 0),
              z: clampNum(rawPos.z, -100_000, 100_000, 0),
              yaw: clampNum(rawPos.yaw, -1000, 1000, Math.PI),
            }
          : undefined;

      return {
        version: 2,
        slot: parsed.slot === 1 || parsed.slot === 2 || parsed.slot === 3 ? parsed.slot : fallbackSlot,
        savedAt: sanitizeSavedAt(parsed.savedAt),
        playTimeSeconds: clampInt(parsed.playTimeSeconds, 0, 1_000_000_000, 0),
        timeOfDay: parsed.timeOfDay === 'sunset' || parsed.timeOfDay === 'night' ? parsed.timeOfDay : 'day',
        player,
        quest,
        position,
        unlockedWaypoints: Array.isArray(parsed.unlockedWaypoints)
          ? parsed.unlockedWaypoints
              .filter((w): w is string => typeof w === 'string' && w.length > 0 && w.length <= 120)
              .slice(0, 200)
          : ['wp-sanctuary'],
        activeSquad,
        partyRoster: migratedRoster,
        skillForge: isPlainRecord(parsed.skillForge)
          ? cloneSkillForgeState(parsed.skillForge as Partial<SkillForgeState>)
          : undefined,
        wardrobe: isPlainRecord(parsed.wardrobe)
          ? cloneWardrobeState(parsed.wardrobe as Partial<OutfitWardrobeState>)
          : undefined,
      };
    }

    if (parsed.version === 1) {
      return {
        version: 2,
        slot: fallbackSlot,
        savedAt: sanitizeSavedAt(parsed.savedAt),
        playTimeSeconds: 0,
        timeOfDay: 'day',
        player,
        quest,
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
