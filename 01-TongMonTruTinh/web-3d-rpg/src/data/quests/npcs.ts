import type { ConditionRule, L10n } from '../../core/quest/questTypes';
import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { HeroModelKey } from '../../core/types';
import { FAR_ZONES } from '../zones/far';

export interface NpcPlacementSpec {
  id: string;
  name: L10n;
  title: L10n;
  zoneId: OpenWorldRegionId;
  x: number;
  z: number;
  rotY: number;
  dialogueId: string;
  /** Omitted for objects such as the bounty board. */
  modelKey?: HeroModelKey;
  height?: number;
  /** Only placed in the world while an orchestrator asks for it (random encounter). */
  dynamic?: boolean;
  /** NPC schedule: present only while every condition holds. */
  when?: ConditionRule[];
  /** Present only at these hours. */
  hours?: ReadonlyArray<'day' | 'sunset' | 'night'>;
}

export const BOUNTY_BOARD_ID = 'bounty_board';
export const ENCOUNTER_NPC_ID = 'wounded_cultivator';
export const ESCORT_NPC_ID = 'disciple_ming';

export const NPCS: readonly NpcPlacementSpec[] = [
  {
    id: 'smith_lao_thiet',
    name: { vi: 'Lão Thiết', en: 'Old Tie' },
    title: { vi: 'Thợ Rèn Sơn Môn', en: 'Sect Blacksmith' },
    zoneId: 'sanctuary', x: 21, z: 3, rotY: -1.5,
    dialogueId: 'smith_lao_thiet', modelKey: 'VrmXianYi', height: 1.78,
  },
  {
    id: 'herbalist_tieu_lan',
    name: { vi: 'Tiểu Lan', en: 'Xiao Lan' },
    title: { vi: 'Dược Sư', en: 'Herbalist' },
    zoneId: 'sanctuary', x: -21, z: 3, rotY: 1.5,
    dialogueId: 'herbalist_tieu_lan', modelKey: 'VrmFlowerGirl', height: 1.62,
  },
  {
    id: ESCORT_NPC_ID,
    name: { vi: 'Tiểu Minh', en: 'Xiao Ming' },
    title: { vi: 'Đệ Tử Ngoại Môn', en: 'Outer Disciple' },
    zoneId: 'sanctuary', x: -13, z: 21, rotY: 2.6,
    dialogueId: 'disciple_ming', modelKey: 'VrmJkBob', height: 1.55,
    when: [{ key: 'realm', operator: 'LessOrEqual', expectedValue: '2' }],
  },
  {
    id: BOUNTY_BOARD_ID,
    name: { vi: 'Bảng Truy Nã', en: 'Bounty Board' },
    title: { vi: 'Thanh Vân Tông', en: 'Azure Cloud Sect' },
    zoneId: 'sanctuary', x: -6, z: -15.5, rotY: 0.35,
    dialogueId: 'bounty_board',
  },
  {
    id: ENCOUNTER_NPC_ID,
    name: { vi: 'Tu Sĩ Bị Thương', en: 'Wounded Cultivator' },
    title: { vi: 'Không rõ lai lịch', en: 'Origin unknown' },
    zoneId: 'sanctuary', x: 0, z: 0, rotY: 0,
    dialogueId: 'wounded_cultivator', modelKey: 'VrmElderFemale', height: 1.68, dynamic: true,
  },
  {
    id: 'guide_sanctuary',
    name: { vi: 'Địa Sư Hoàng Trúc', en: 'Geomancer Huang Zhu' },
    title: { vi: 'Người Dò Linh Mạch', en: 'Vein Seeker' },
    zoneId: 'sanctuary', x: 13, z: 21, rotY: -2.6,
    dialogueId: 'guide_sanctuary', modelKey: 'VrmChina', height: 1.76,
  },
  {
    id: 'guide_bamboo_forest',
    name: { vi: 'Ảnh Khách A Trúc', en: 'Shadow Guest A Zhu' },
    title: { vi: 'Trinh Sát Trúc Lâm', en: 'Bamboo Scout' },
    zoneId: 'bamboo_forest', x: 7, z: 28, rotY: -2.8,
    dialogueId: 'guide_bamboo_forest', modelKey: 'VrmXianYi', height: 1.74,
  },
  {
    id: 'guide_peach_valley',
    name: { vi: 'Đào Tiên Nữ', en: 'Peach Maiden' },
    title: { vi: 'Người Coi Vườn Đào', en: 'Orchard Keeper' },
    zoneId: 'peach_valley', x: 7, z: 28, rotY: -2.8,
    dialogueId: 'guide_peach_valley', modelKey: 'VrmFlowerGirl', height: 1.62, hours: ['day', 'sunset'],
  },
  {
    id: 'guide_peach_valley_night',
    name: { vi: 'Dạ Hồ Cô Nương', en: 'Lady of the Night Fox' },
    title: { vi: 'Bóng Dưới Trăng', en: 'Shape in the Moonlight' },
    zoneId: 'peach_valley', x: 7, z: 28, rotY: -2.8,
    dialogueId: 'guide_peach_valley_night', modelKey: 'VrmFoxFairy', height: 1.7, hours: ['night'],
  },
  {
    id: 'guide_snow_peaks',
    name: { vi: 'Lão Tiều Phu', en: 'Old Woodcutter' },
    title: { vi: 'Người Giữ Lửa', en: 'Keeper of Fires' },
    zoneId: 'snow_peaks', x: 7, z: 28, rotY: -2.8,
    dialogueId: 'guide_snow_peaks', modelKey: 'VrmXianYi', height: 1.74,
  },
  {
    id: 'guide_volcanic_basin',
    name: { vi: 'Nham Hành Giả', en: 'Lava Walker' },
    title: { vi: 'Người Đếm Triều', en: 'Tide Counter' },
    zoneId: 'volcanic_basin', x: 7, z: 28, rotY: -2.8,
    dialogueId: 'guide_volcanic_basin', modelKey: 'VrmChina', height: 1.78,
  },
  {
    id: 'guide_thunder_ruins',
    name: { vi: 'Lôi Bà Bà', en: 'Granny Thunder' },
    title: { vi: 'Kẻ Dẫn Sét', en: 'Lightning Caller' },
    zoneId: 'thunder_ruins', x: 7, z: 28, rotY: -2.8,
    dialogueId: 'guide_thunder_ruins', modelKey: 'VrmElderFemale', height: 1.66,
  },
  // The two people whose road crosses the player's again later.
  {
    id: 'cultivator_reunion',
    name: { vi: 'Tu Sĩ Năm Xưa', en: 'The Cultivator You Met' },
    title: { vi: 'Khách Vườn Đào', en: 'Guest of the Orchard' },
    zoneId: 'peach_valley', x: -9, z: 26, rotY: 2.6,
    dialogueId: 'cultivator_reunion', modelKey: 'VrmElderFemale', height: 1.68,
    when: [
      { key: 'enc_tu_si_resolved', operator: 'HasFlag' },
      { key: 'realm', operator: 'GreaterOrEqual', expectedValue: '2' },
    ],
  },
  {
    id: 'disciple_ming_snow',
    name: { vi: 'Tiểu Minh', en: 'Xiao Ming' },
    title: { vi: 'Đệ Tử Nội Môn', en: 'Inner Disciple' },
    zoneId: 'snow_peaks', x: -8, z: 27, rotY: 2.6,
    dialogueId: 'disciple_ming_snow', modelKey: 'VrmJkBob', height: 1.55,
    when: [{ key: 'realm', operator: 'GreaterOrEqual', expectedValue: '3' }],
  },
  ...FAR_ZONES.map(({ id, guide }): NpcPlacementSpec => ({
    id: `guide_${id}`,
    name: guide.name,
    title: guide.title,
    zoneId: id,
    x: 7, z: 28, rotY: -2.8,
    dialogueId: `guide_${id}`, modelKey: guide.model, height: guide.height,
  })),
];

export function getZoneNpcs(zoneId: OpenWorldRegionId): NpcPlacementSpec[] {
  return NPCS.filter((n) => n.zoneId === zoneId && !n.dynamic);
}

/** Herb nodes along the eastern jade stream; ground position is nudged to dry land by the world layer. */
export const HERB_NODES: ReadonlyArray<{ x: number; z: number }> = [
  { x: 86, z: 30 }, { x: 92, z: 44 }, { x: 84, z: 55 }, { x: 98, z: 62 }, { x: 88, z: 78 },
  { x: 96, z: 92 }, { x: 84, z: -28 }, { x: 94, z: -40 }, { x: 88, z: -52 }, { x: 100, z: 110 },
  { x: 82, z: 14 }, { x: 90, z: -14 }, { x: 78, z: 40 }, { x: 80, z: -44 },
];
export const HERB_RESPAWN_SECONDS = 150;
