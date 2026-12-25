import type { L10n } from '../../core/quest/questTypes';
import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { HeroModelKey } from '../../core/types';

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
