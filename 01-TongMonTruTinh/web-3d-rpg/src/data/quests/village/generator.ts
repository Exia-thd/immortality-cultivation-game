import { findDrySpot, getOpenWorldRegion, OPEN_WORLD_REGIONS, getWildLandmarks, getWildSites, getZoneTerrainHeight, OPEN_ZONE_PLAYABLE_RADIUS } from '../../../core/openWorldGenerator';
import type { L10n, QuestDef, QuestObjective, QuestReward } from '../../../core/quest/questTypes';
import { deedKey, TRAIL_MARKS, trailTo, walkStart } from '../../../core/quest/deeds';
import { sideXp } from '../../../core/enemyScaling';
import { hash2, WILD_START } from '../../../core/wilds';
import { isBuildable } from '../../../core/wildSites';
import { CHAPTERS_PER_STORY, STORY_THEMES, VILLAIN_NAMES, type StoryBeat } from './stories';
import { CAMP_INDEX, findVillager, getZoneVillagers, HOME_VILLAGER_COUNT, NAME_COUNT, personName, VILLAGER_COUNT, villagerId, type VillagerSpec } from './villagers';

/**
 * Blue side quests. Every villager tells each of the 14 stories once, five chapters long, and no two villagers of a
 * zone tell the same story with the same chain of chapters. Definitions are worked out on demand: only a counter is saved.
 */
export const QUESTS_PER_VILLAGER = STORY_THEMES.length * CHAPTERS_PER_STORY;
export const VILLAGE_QUEST_COUNT = VILLAGER_COUNT * QUESTS_PER_VILLAGER;

const t = (vi: string, en: string): L10n => ({ vi, en });

export function progressKey(npc: VillagerSpec): string {
  return `vq:${npc.key}`;
}

export function villageQuestId(npc: VillagerSpec, number: number): string {
  return `vq:${npc.key}:${number}`;
}

export function themeIndexOf(npc: VillagerSpec, story: number): number {
  return (story * 3 + npc.index * 5) % STORY_THEMES.length;
}

/** 162 chapter chains per story: the odd stride gives each of the first 162 tellers their own. */
export function beatChoice(npc: VillagerSpec, theme: number): number[] {
  let c = (npc.index * 35 + theme * 11) % 162;
  const last = c % 2;
  c = (c - last) / 2;
  return [c % 3, Math.floor(c / 3) % 3, Math.floor(c / 9) % 3, Math.floor(c / 27) % 3, last];
}

interface Cast {
  K: L10n;
  P: L10n;
  L: L10n;
  V: L10n;
  N: L10n;
  H: L10n;
  neighbour: VillagerSpec;
  landmark: { x: number; z: number };
}

const castCache = new Map<string, Cast>();

/** Everybody and every place in one story, the same through all five chapters. */
function castOf(npc: VillagerSpec, story: number): Cast {
  const key = `${npc.key}/${story}`;
  let cast = castCache.get(key);
  if (cast) return cast;
  const roll = (n: number): number => hash2(npc.index, story, 700 + n);
  const byDistance = <T extends { x: number; z: number }>(list: readonly T[]): T[] =>
    [...list].sort((a, b) => Math.hypot(a.x - npc.x, a.z - npc.z) - Math.hypot(b.x - npc.x, b.z - npc.z));
  const near = byDistance(getZoneVillagers(npc.zoneId).filter((o) => o.villageIndex !== npc.villageIndex)).slice(0, 9);
  const neighbour = near[Math.floor(roll(0) * near.length)];
  const landmark = byDistance(getWildLandmarks(npc.zoneId))[Math.floor(roll(1) * 4)];
  cast = {
    K: VILLAIN_NAMES[Math.floor(roll(2) * VILLAIN_NAMES.length)],
    // The first names belong to the villagers themselves.
    P: personName(HOME_VILLAGER_COUNT + Math.floor(roll(3) * (NAME_COUNT - HOME_VILLAGER_COUNT))),
    L: { vi: landmark.name.vi, en: `the ${landmark.name.en}` },
    V: neighbour.village,
    N: neighbour.name,
    H: npc.village,
    neighbour,
    landmark,
  };
  if (castCache.size > 600) castCache.clear();
  castCache.set(key, cast);
  return cast;
}

function fill(text: L10n, cast: Cast): L10n {
  const put = (s: string, lang: 'vi' | 'en'): string => {
    const out = s.replace(/\{([KPLVNH])\}/g, (_, k: 'K' | 'P' | 'L' | 'V' | 'N' | 'H') => cast[k][lang]);
    // English villain names start with "the": give them a capital at the start of a sentence.
    return out.replace(/(^|[.!?:"] ?"?)the (?=[A-Z])/g, '$1The ');
  };
  return { vi: put(text.vi, 'vi'), en: put(text.en, 'en') };
}

/** A lonely, dry place in the fields around a village; the same quest always leads to the same one. */
function fieldSpot(npc: VillagerSpec, number: number): { x: number; z: number } {
  const height = (x: number, z: number): number => getZoneTerrainHeight(npc.zoneId, x, z);
  // People of the middle camp send you around the heart of the zone, everybody else into the wilds.
  const [from, to] = npc.villageIndex === CAMP_INDEX ? [90, WILD_START] : [WILD_START + 60, OPEN_ZONE_PLAYABLE_RADIUS - 80];
  for (let i = 0; i < 40; i++) {
    const a = hash2(npc.index, number, 900 + i) * Math.PI * 2;
    const d = 120 + hash2(npc.index, number, 950 + i) * (200 + i * 6);
    const x = Math.round(npc.x + Math.cos(a) * d);
    const z = Math.round(npc.z + Math.sin(a) * d);
    const r = Math.hypot(x, z);
    if (r > from && r < to && isBuildable(height, x, z, 5, 3.2)) return { x, z };
  }
  return findDrySpot(npc.zoneId, npc.x + 90, npc.z);
}

function campNear(npc: VillagerSpec, number: number): { x: number; z: number } {
  // The hunt marker moves to the nearest living demons by itself.
  if (npc.villageIndex === CAMP_INDEX) return fieldSpot(npc, number);
  const camps = getWildSites(npc.zoneId)
    .filter((s) => s.kind === 'camp' || s.kind === 'gold_camp')
    .sort((a, b) => Math.hypot(a.x - npc.x, a.z - npc.z) - Math.hypot(b.x - npc.x, b.z - npc.z));
  return camps[Math.floor(hash2(npc.index, number, 990) * Math.min(5, camps.length))];
}

const VISIT_LINES: readonly L10n[] = [
  t('Ngươi từ {H} tới à? Ngồi xuống, chuyện này không kể đứng được.', 'You come from {H}? Sit down. This is not told standing up.'),
  t('Ta biết sớm muộn gì cũng có người tới hỏi. Ngươi về nói lại đúng từng lời ta sắp nói.', 'I knew someone would come asking. Carry back exactly what I am about to say.'),
  t('Đường từ {H} sang đây không dễ đi. Ngươi đã tới tận nơi thì ta không giấu nữa.', 'The road from {H} is not easy. Since you came all this way, I will hide nothing.'),
  t('Khẽ thôi, vách có tai. Lại gần đây, ta nói cho nghe.', 'Quietly, walls have ears. Come closer and I will tell you.'),
  t('Lâu rồi mới có tin từ {H}. Được, ta kể hết, ngươi nhớ cho kỹ.', 'It has been long since news came from {H}. Very well, here is everything. Remember it.'),
];

/** The village side of the story's landmark, clear of its walls. */
function atLandmark(npc: VillagerSpec, cast: Cast): { x: number; z: number } {
  const dx = npc.x - cast.landmark.x;
  const dz = npc.z - cast.landmark.z;
  const d = Math.hypot(dx, dz) || 1;
  return findDrySpot(npc.zoneId, cast.landmark.x + (dx / d) * 24, cast.landmark.z + (dz / d) * 24);
}

function mainObjective(id: string, beat: StoryBeat, npc: VillagerSpec, number: number, cast: Cast, tier: number): QuestObjective {
  const zoneId = npc.zoneId;
  switch (beat.kind) {
    case 's':
      return {
        id: 'do',
        text: t(`Tìm dấu vết ngoài đồng gần ${npc.village.vi} [E]`, `Search the fields near ${npc.village.en} [E]`),
        spec: { kind: 'interact', targetId: `clue:${id}`, prop: 'clue' },
        marker: { zoneId, ...fieldSpot(npc, number) },
      };
    case 'r':
      return {
        id: 'do',
        text: t(`Thắp hương tại ${cast.L.vi} [E]`, `Light incense at ${cast.L.en} [E]`),
        spec: { kind: 'interact', targetId: `clue:${id}`, prop: 'incense' },
        marker: { zoneId, ...atLandmark(npc, cast) },
      };
    case 't': {
      const spots = trailTo(zoneId, fieldSpot(npc, number));
      return {
        id: 'do',
        text: t(`Lần theo dấu vết ngoài đồng gần ${npc.village.vi}`, `Follow the tracks in the fields near ${npc.village.en}`),
        spec: { kind: 'signal', key: deedKey(id, 'do'), count: TRAIL_MARKS },
        deed: { kind: 'trail', spots },
        marker: { zoneId, ...spots[0] },
      };
    }
    case 'p':
      return {
        id: 'do',
        text: t(`Chặn yêu ma ngoài đồng gần ${npc.village.vi}`, `Hold off the demons in the fields near ${npc.village.en}`),
        spec: { kind: 'signal', key: deedKey(id, 'do'), count: 2 },
        deed: { kind: 'guard', waves: 2 },
        marker: { zoneId, ...fieldSpot(npc, number) },
      };
    case 'e': {
      const to = atLandmark(npc, cast);
      return {
        id: 'do',
        text: t(`Hộ tống ${cast.P.vi} tới ${cast.L.vi}`, `Escort ${cast.P.en} to ${cast.L.en}`),
        spec: { kind: 'signal', key: deedKey(id, 'do'), count: 1 },
        deed: { kind: 'walk', who: cast.P, to },
        marker: { zoneId, ...walkStart(zoneId, to) },
      };
    }
    case 'v':
      return {
        id: 'do',
        text: t(`Hỏi chuyện ${cast.N.vi} ở ${cast.V.vi}`, `Speak with ${cast.N.en} in ${cast.V.en}`),
        spec: { kind: 'talk', npcId: cast.neighbour.id },
        speech: [fill(VISIT_LINES[Math.floor(hash2(npc.index, number, 980) * VISIT_LINES.length)], cast)],
      };
    case 'd':
      return {
        id: 'do',
        text: t(`Đánh bại ${cast.K.vi}`, `Defeat ${cast.K.en}`),
        spec: { kind: 'kill', count: 1, tag: `nemesis:${id}`, foe: cast.K },
        marker: { zoneId, ...fieldSpot(npc, number) },
      };
    case 'g':
      return {
        id: 'do',
        text: t('Thu Yêu Đan Hạ Phẩm từ yêu ma', 'Take Lesser Demon Cores from demons'),
        spec: { kind: 'collect', itemId: 'yeu_dan_ha', count: 3 + Math.floor(hash2(npc.index, number, 970) * 3) },
        marker: { zoneId, ...campNear(npc, number) },
      };
    case 'h':
      return {
        id: 'do',
        text: t(`Dẹp yêu ma quanh ${npc.village.vi}`, `Clear demons around ${npc.village.en}`),
        spec: { kind: 'kill', count: 4 + (tier >> 1) + Math.floor(hash2(npc.index, number, 960) * 3), zoneId },
        marker: { zoneId, ...campNear(npc, number) },
      };
  }
}

/** How much a chapter asks of the player. */
const KIND_WORTH: Record<StoryBeat['kind'], number> = { s: 0.9, r: 1, v: 1.2, h: 1.1, g: 1, d: 1.6, t: 1.1, p: 1.4, e: 1.5 };

function buildQuest(npc: VillagerSpec, number: number): QuestDef {
  const id = villageQuestId(npc, number);
  const story = Math.floor(number / CHAPTERS_PER_STORY);
  const chapter = number % CHAPTERS_PER_STORY;
  const themeIndex = themeIndexOf(npc, story);
  const theme = STORY_THEMES[themeIndex];
  const beat = theme.chapters[chapter][beatChoice(npc, themeIndex)[chapter]];
  const cast = castOf(npc, story);
  const tier = getOpenWorldRegion(npc.zoneId).tierLevel - 1;
  const last = chapter === CHAPTERS_PER_STORY - 1;
  const worth = KIND_WORTH[beat.kind] * (last ? 1.8 : 1);
  const rewards: QuestReward = {
    xp: Math.round(sideXp(OPEN_WORLD_REGIONS.findIndex((r) => r.id === npc.zoneId)) * worth),
    spiritStones: Math.round(35 * (tier + 1) * worth),
    addNumbers: [{ key: progressKey(npc), by: 1 }],
  };
  if (last) {
    rewards.pills = 1;
    rewards.items = [{ itemId: (['linh_thao', 'thiet_khoang', 'huyet_tinh', 'tien_thao'] as const)[story % 4], count: story % 4 < 2 ? 3 : 1 }];
  }
  return {
    id,
    type: 'side',
    title: t(
      `${theme.title.vi} · ${npc.village.vi} · Hồi ${chapter + 1}/${CHAPTERS_PER_STORY}`,
      `${theme.title.en} · ${npc.village.en} · Part ${chapter + 1}/${CHAPTERS_PER_STORY}`
    ),
    summary: fill(beat.offer, cast),
    giverNpcId: npc.id,
    zoneId: npc.zoneId,
    prerequisites: [{ key: progressKey(npc), operator: 'Equals', expectedValue: String(number) }],
    objectives: [
      mainObjective(id, beat, npc, number, cast, tier),
      {
        id: 'return',
        text: t(`Về gặp ${npc.name.vi} ở ${npc.village.vi}`, `Return to ${npc.name.en} in ${npc.village.en}`),
        spec: { kind: 'talk', npcId: npc.id },
        speech: [fill(beat.outro, cast)],
      },
    ],
    rewards,
    transient: true,
  };
}

const ID = /^vq:(\d{1,2})\.(\d{1,2})\.(\d):(\d{1,2})$/;
const questCache = new Map<string, QuestDef>();

export function isVillageQuestId(id: string): boolean {
  return id.startsWith('vq:');
}

export function getVillageQuest(id: string): QuestDef | undefined {
  const known = questCache.get(id);
  if (known) return known;
  const m = ID.exec(id);
  const npc = m ? findVillager(villagerId(Number(m[1]), Number(m[2]), Number(m[3]))) : undefined;
  const number = m ? Number(m[4]) : 0;
  // Only the spelling the game itself writes counts, so "07" is no second name for quest 7.
  if (!npc || number >= QUESTS_PER_VILLAGER || villageQuestId(npc, number) !== id) return undefined;
  const def = buildQuest(npc, number);
  if (questCache.size > 1200) questCache.clear();
  questCache.set(id, def);
  return def;
}

/** The chapter this person would tell next, or undefined once all their stories are told. */
export function nextVillageQuest(npc: VillagerSpec, numbers: Readonly<Record<string, number>>): QuestDef | undefined {
  return getVillageQuest(villageQuestId(npc, numbers[progressKey(npc)] ?? 0));
}
