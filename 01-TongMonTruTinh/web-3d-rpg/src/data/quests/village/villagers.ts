import type { L10n } from '../../../core/quest/questTypes';
import { OPEN_WORLD_REGIONS, type OpenWorldRegionId } from '../../../core/openWorldGenerator';
import { getZoneVillages, villagerSpots } from '../../../core/wilds';
import { HOME_ZONE_COUNT, perFarZone } from '../../zones/far';
import type { HeroModelKey } from '../../../core/types';
import type { NpcPlacementSpec } from '../npcs';
import { FAMILY_NAMES, FAR_GIVEN_NAMES, GIVEN_NAMES } from './stories';

/** Settlements 0-7 lie around the heart, 8 is the camp in the middle of the zone, 9-16 are in the far country. */
export const CAMP_INDEX = 8;
const NEAR_VILLAGES = 8;
export const SETTLEMENTS_PER_ZONE = 17;
export const VILLAGERS_PER_VILLAGE = 3;
const VILLAGERS_PER_ZONE = SETTLEMENTS_PER_ZONE * VILLAGERS_PER_VILLAGE;
/** People of the first six zones. Their numbers, names and stories are in saved games and stay as they are. */
export const HOME_VILLAGER_COUNT = HOME_ZONE_COUNT * VILLAGERS_PER_ZONE;
export const VILLAGER_COUNT = OPEN_WORLD_REGIONS.length * VILLAGERS_PER_ZONE;

export interface VillagerSpec extends NpcPlacementSpec {
  /** 0..VILLAGER_COUNT-1, stable: quest ids and saved progress depend on it. */
  index: number;
  /** `zone.village.slot`, the part shared by this person's quest ids and progress counter. */
  key: string;
  village: L10n;
  villageIndex: number;
  /** First words, before the story itself. */
  greeting: L10n;
}

const t = (vi: string, en: string): L10n => ({ vi, en });

export interface Settlement {
  index: number;
  camp: boolean;
  name: L10n;
  x: number;
  z: number;
  spots: ReadonlyArray<{ x: number; z: number; rotY: number }>;
}

const CAMP_NAMES: Record<OpenWorldRegionId, L10n> = {
  sanctuary: t('Quảng Trường Thanh Vân', 'Azure Cloud Square'),
  bamboo_forest: t('Trại Trúc Lâm', 'Bamboo Camp'),
  peach_valley: t('Trại Đào Hoa', 'Peach Blossom Camp'),
  snow_peaks: t('Trại Tuyết Lĩnh', 'Snow Ridge Camp'),
  volcanic_basin: t('Trại Hỏa Cốc', 'Fire Valley Camp'),
  thunder_ruins: t('Trại Lôi Đỉnh', 'Thunder Peak Camp'),
  ...perFarZone((z) => z.camp),
};

/** In front of anyone arriving in a zone, clear of its elders, fire and gates. */
const campSpots = (zoneId: OpenWorldRegionId): Settlement['spots'] =>
  (zoneId === 'sanctuary' ? ([[5.5, 18.5], [-5.5, 19], [18, 15]] as const) : ([[-6, 17], [11, 21], [-13, 21]] as const)).map(([x, z]) => {
    const spawnZ = zoneId === 'sanctuary' ? 12 : 22;
    return { x, z, rotY: Math.atan2(-x, spawnZ - z) };
  });

/** Every place people live in a zone, in the order quest ids count them. */
export function getZoneSettlements(zoneId: OpenWorldRegionId): readonly Settlement[] {
  const villages = getZoneVillages(zoneId).map((v, i): Settlement => ({
    index: i < NEAR_VILLAGES ? i : i + 1,
    camp: false,
    name: v.name,
    x: v.x,
    z: v.z,
    spots: villagerSpots(v),
  }));
  const camp: Settlement = { index: CAMP_INDEX, camp: true, name: CAMP_NAMES[zoneId], x: 0, z: zoneId === 'sanctuary' ? 0 : 10, spots: campSpots(zoneId) };
  return [...villages.slice(0, NEAR_VILLAGES), camp, ...villages.slice(NEAR_VILLAGES)];
}

/**
 * Stable number of a villager; it picks their names and how their stories go. There are 162 ways through a story, so
 * outer settlements repeat them, but always for somebody in another zone.
 */
function villagerIndex(zone: number, settlement: number, slot: number): number {
  if (zone >= HOME_ZONE_COUNT) return HOME_VILLAGER_COUNT + ((zone - HOME_ZONE_COUNT) * SETTLEMENTS_PER_ZONE + settlement) * VILLAGERS_PER_VILLAGE + slot;
  if (settlement < CAMP_INDEX) return (zone * NEAR_VILLAGES + settlement) * VILLAGERS_PER_VILLAGE + slot;
  const camps = HOME_ZONE_COUNT * NEAR_VILLAGES * VILLAGERS_PER_VILLAGE;
  if (settlement === CAMP_INDEX) return camps + zone * VILLAGERS_PER_VILLAGE + slot;
  const far = camps + HOME_ZONE_COUNT * VILLAGERS_PER_VILLAGE;
  return far + (((zone + 3) % HOME_ZONE_COUNT) * NEAR_VILLAGES + settlement - CAMP_INDEX - 1) * VILLAGERS_PER_VILLAGE + slot;
}

/** Slot 0 leads the village; the other two are drawn from the trades. */
const HEAD = { title: t('Trưởng Thôn', 'Village Head'), greeting: t('Khách đường xa, vào uống bát nước đã. Thôn nhỏ này có chuyện cần người như ngươi.', 'You have come far, drink something first. Our small village needs someone like you.') };
const STEWARD = { title: t('Chấp Sự', 'Steward'), greeting: t('Đạo hữu mới tới à? Quanh đây đang có chuyện, ta tìm người tin được mà chưa thấy ai.', 'New here, friend? There is trouble around, and I have yet to find anyone I can trust with it.') };
const TRADES: ReadonlyArray<{ title: L10n; greeting: L10n }> = [
  { title: t('Thầy Lang', 'Healer'), greeting: t('Mạch ngươi đập khỏe lắm. Người khỏe thì giúp người khác được.', 'You have a strong pulse. The strong can help others.') },
  { title: t('Người Đưa Thư', 'Courier'), greeting: t('Ta đi hết các thôn quanh đây, nghe nhiều chuyện lắm. Có một chuyện nghe rồi mất ngủ.', 'I walk to every village and hear many tales. One of them has cost me my sleep.') },
  { title: t('Chủ Quán Trà', 'Teahouse Keeper'), greeting: t('Ngồi đi, chén đầu không lấy tiền. Đổi lại ngươi nghe ta kể một chuyện.', 'Sit, the first cup is free. In return, hear me out.') },
  { title: t('Thợ Săn', 'Hunter'), greeting: t('Đi nhẹ thôi. Ngoài kia dạo này có thứ không phải thú rừng.', 'Walk softly. Something out there lately is no wild animal.') },
  { title: t('Thợ Mộc', 'Carpenter'), greeting: t('Gỗ thì ta đọc được vân, còn chuyện này ta đọc không ra. Ngươi xem giúp.', 'I can read the grain of wood, but not this affair. Help me.') },
  { title: t('Người Kể Chuyện', 'Storyteller'), greeting: t('Chuyện ta kể thường là bịa. Chuyện này thì không, tiếc thật.', 'Most of my tales are invented. This one is not, sadly.') },
  { title: t('Ngư Phủ', 'Fisher'), greeting: t('Hôm nay nước lặng mà lòng ta không lặng. Ngươi có rảnh không?', 'The water is calm today and I am not. Do you have a moment?') },
  { title: t('Người Trông Miếu', 'Shrine Keeper'), greeting: t('Sáng nay nhang tắt giữa chừng. Ta đoán là đang chờ ngươi tới.', 'The incense went out halfway this morning. It must have been waiting for you.') },
  { title: t('Thợ Dệt', 'Weaver'), greeting: t('Khung cửi của ta đứt chỉ ba lần từ sáng. Trong bụng có chuyện, tay làm không nổi.', 'My thread has snapped three times since dawn. My mind is on something else.') },
  { title: t('Cựu Binh', 'Old Soldier'), greeting: t('Nhìn cách ngươi cầm vũ khí là ta biết ngươi đánh thật. Tốt, ta cần người như vậy.', 'The way you carry that weapon says you have used it. Good, I need that.') },
];

/** Bodies are shared per zone, so meeting villagers loads at most three models. */
export const ZONE_MODELS: Record<OpenWorldRegionId, readonly [HeroModelKey, HeroModelKey, HeroModelKey]> = {
  sanctuary: ['VrmXianYi', 'VrmFlowerGirl', 'VrmChina'],
  bamboo_forest: ['VrmElderFemale', 'VrmXianYi', 'VrmFlowerGirl'],
  peach_valley: ['VrmElderFemale', 'VrmFlowerGirl', 'VrmXianYi'],
  snow_peaks: ['VrmXianYi', 'VrmElderFemale', 'VrmFlowerGirl'],
  volcanic_basin: ['VrmChina', 'VrmXianYi', 'VrmElderFemale'],
  thunder_ruins: ['VrmElderFemale', 'VrmXianYi', 'VrmChina'],
  ...perFarZone((z) => z.bodies),
};

/**
 * 20 family and 23 given names share no divisor, so the first 460 numbers all give different full names.
 * People of the far zones have given names of their own (31, so 620 more).
 */
function villagerName(index: number): L10n {
  if (index < HOME_VILLAGER_COUNT) return personName(index);
  const n = index - HOME_VILLAGER_COUNT;
  const family = FAMILY_NAMES[(n * 7 + 5) % FAMILY_NAMES.length];
  const given = FAR_GIVEN_NAMES[(n * 11 + 2) % FAR_GIVEN_NAMES.length];
  return { vi: `${family.vi} ${given.vi}`, en: `${family.en} ${given.en}` };
}

export function personName(n: number): L10n {
  const family = FAMILY_NAMES[(n * 7 + 3) % FAMILY_NAMES.length];
  const given = GIVEN_NAMES[(n * 5 + 1) % GIVEN_NAMES.length];
  return { vi: `${family.vi} ${given.vi}`, en: `${family.en} ${given.en}` };
}
export const NAME_COUNT = FAMILY_NAMES.length * GIVEN_NAMES.length;

const byZone = new Map<OpenWorldRegionId, readonly VillagerSpec[]>();

export function villagerId(zoneIndex: number, village: number, slot: number): string {
  return `vl_${zoneIndex}_${village}_${slot}`;
}

export function getZoneVillagers(zoneId: OpenWorldRegionId): readonly VillagerSpec[] {
  let list = byZone.get(zoneId);
  if (list) return list;
  const zoneIndex = OPEN_WORLD_REGIONS.findIndex((r) => r.id === zoneId);
  list = getZoneSettlements(zoneId).flatMap((village) => {
    const vi = village.index;
    return village.spots.map((spot, slot): VillagerSpec => {
      const index = villagerIndex(zoneIndex, vi, slot);
      const role = slot === 0 ? (village.camp ? STEWARD : HEAD) : TRADES[(vi * 2 + slot - 1 + zoneIndex * 3) % TRADES.length];
      const id = villagerId(zoneIndex, vi, slot);
      const modelKey = ZONE_MODELS[zoneId][slot];
      return {
        id,
        index,
        key: `${zoneIndex}.${vi}.${slot}`,
        name: villagerName(index),
        title: role.title,
        greeting: role.greeting,
        village: village.name,
        villageIndex: vi,
        zoneId,
        ...spot,
        dialogueId: `vd:${id}`,
        modelKey,
        height: modelKey === 'VrmFlowerGirl' ? 1.62 : modelKey === 'VrmElderFemale' ? 1.67 : 1.76,
      };
    });
  });
  byZone.set(zoneId, list);
  return list;
}

export function findVillager(id: string): VillagerSpec | undefined {
  const m = /^vl_(\d{1,2})_\d{1,2}_\d$/.exec(id);
  const zone = m ? OPEN_WORLD_REGIONS[Number(m[1])] : undefined;
  return zone && getZoneVillagers(zone.id).find((n) => n.id === id);
}
