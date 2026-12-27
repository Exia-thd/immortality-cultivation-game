import { sideXp } from '../../core/enemyScaling';
import { OPEN_WORLD_REGIONS } from '../../core/openWorldGenerator';
import type { QuestDef } from '../../core/quest/questTypes';
import { FAR_ZONES } from '../zones/far';
import { ZONE_LAYOUTS } from '../zones';
import { MAIN_STORY, MAIN_STORY_FIRST } from './mainStory';
import { getVillageQuest, isVillageQuestId } from './village/generator';

export const TUTORIAL_QUEST_ID = 'main_nhap_mon';
export const ENCOUNTER_QUEST_ID = 'enc_tu_si';
export const ESCORT_QUEST_ID = 'comp_tieu_minh';
/** The single hero new saves earn through play. Saves made before Phase 1 keep the full roster. */
export const COMPANION_REWARD_HERO = 'AnhTu' as const;
export const ESCORT_DESTINATION = { x: -240, z: 470, radius: 34 };

const lessonXp = (zoneId: string): number => Math.round(sideXp(OPEN_WORLD_REGIONS.findIndex((r) => r.id === zoneId)) * 1.4);

export const QUEST_LIST: readonly QuestDef[] = [
  {
    id: TUTORIAL_QUEST_ID,
    type: 'main',
    title: { vi: 'Nhập Môn Thanh Vân', en: 'Joining the Azure Cloud Sect' },
    summary: {
      vi: 'Bước chân đầu tiên trên con đường tu tiên: bái kiến Chưởng Môn, luyện đao pháp và vượt thiên kiếp Trúc Cơ.',
      en: 'First steps on the path: meet the Sect Master, train your blade and survive the Foundation tribulation.',
    },
    giverNpcId: 'elder_thanh_van',
    zoneId: 'sanctuary',
    prerequisites: [],
    objectives: [
      {
        id: 'talk',
        text: { vi: 'Bái kiến Trưởng Lão ở quảng trường', en: 'Greet an Elder on the plaza' },
        spec: { kind: 'talk', npcId: 'elder_thanh_van' },
        marker: { zoneId: 'sanctuary', x: 9.5, z: -5.5 },
      },
      {
        id: 'kill',
        text: { vi: 'Hạ yêu binh quanh sơn môn (Chuột trái)', en: 'Defeat demons near the gate (Left click)' },
        spec: { kind: 'kill', count: 5, zoneId: 'sanctuary' },
        marker: { zoneId: 'sanctuary', x: 74, z: -64 },
        unlocksOnDone: ['skills'],
      },
      {
        id: 'skill',
        text: { vi: 'Dùng kỹ năng [1] [2] [3] đánh trúng yêu ma', en: 'Land hits with skills [1] [2] [3]' },
        spec: { kind: 'signal', key: 'skill:hit', count: 3 },
        marker: { zoneId: 'sanctuary', x: -78, z: -68 },
      },
      {
        id: 'cores',
        text: { vi: 'Thu Yêu Đan Hạ Phẩm từ yêu ma', en: 'Collect Lesser Demon Cores' },
        spec: { kind: 'collect', itemId: 'yeu_dan_ha', count: 3 },
        marker: { zoneId: 'sanctuary', x: -78, z: -68 },
        unlocksOnDone: ['ultimate'],
      },
      {
        id: 'realm',
        text: { vi: 'Độ kiếp đột phá Trúc Cơ (Trưởng Lão hoặc phím B)', en: 'Break through to Foundation (Elder or B)' },
        spec: { kind: 'realm', minRealm: 1 },
        marker: { zoneId: 'sanctuary', x: 9.5, z: -5.5 },
      },
    ],
    rewards: { xp: 120, spiritStones: 50, unlockInputs: ['mastery'], setFlags: ['da_nhap_mon'], startQuest: 'main_thu_luyen' },
  },
  {
    id: 'main_thu_luyen',
    type: 'main',
    title: { vi: 'Thử Luyện Bí Cảnh', en: 'Trial of the Secret Realm' },
    summary: {
      vi: 'Bước qua Cổng Bí Cảnh sau quảng trường, đánh bại chủ nhân của một tầng bất kỳ.',
      en: 'Step through the Secret Realm gate behind the plaza and defeat the master of any floor.',
    },
    giverNpcId: 'elder_thanh_van',
    prerequisites: [{ key: 'da_nhap_mon', operator: 'HasFlag' }],
    objectives: [
      {
        id: 'boss',
        text: { vi: 'Hạ Boss một tầng Bí Cảnh', en: 'Defeat the Boss of a Secret Realm floor' },
        spec: { kind: 'kill', count: 1, tag: 'dungeon_boss' },
        marker: { zoneId: 'sanctuary', x: 0, z: -20 },
      },
    ],
    rewards: { xp: 130, spiritStones: 120, pills: 2, items: [{ itemId: 'huyet_tinh', count: 1 }], startQuest: MAIN_STORY_FIRST },
  },
  ...MAIN_STORY,
  {
    id: 'side_linh_thao',
    type: 'side',
    title: { vi: 'Linh Thảo Cho Dược Sư', en: 'Herbs for the Herbalist' },
    summary: {
      vi: 'Tiểu Lan cần linh thảo mọc ven suối phía Đông. Coi chừng yêu ma quanh đó.',
      en: 'Xiao Lan needs herbs growing by the eastern stream. Demons roam nearby.',
    },
    giverNpcId: 'herbalist_tieu_lan',
    zoneId: 'sanctuary',
    prerequisites: [],
    objectives: [
      {
        id: 'herbs',
        text: { vi: 'Hái Linh Thảo ven suối phía Đông [E]', en: 'Gather Spirit Herbs by the eastern stream [E]' },
        spec: { kind: 'collect', itemId: 'linh_thao', count: 10 },
        marker: { zoneId: 'sanctuary', x: 88, z: 40 },
      },
      {
        id: 'return',
        text: { vi: 'Đem linh thảo về cho Tiểu Lan', en: 'Bring the herbs to Xiao Lan' },
        spec: { kind: 'talk', npcId: 'herbalist_tieu_lan' },
        marker: { zoneId: 'sanctuary', x: -21, z: 3 },
      },
    ],
    rewards: { xp: 80, pills: 3, setFlags: ['herbalist_discount'] },
  },
  {
    id: 'side_quang_sat',
    type: 'side',
    title: { vi: 'Lửa Lò Rèn', en: 'Keep the Forge Burning' },
    summary: {
      vi: 'Lão Thiết thiếu quặng sắt. Yêu binh quanh sơn môn thường mang theo.',
      en: 'Old Tie is short of iron ore. Goblins near the gate often carry some.',
    },
    giverNpcId: 'smith_lao_thiet',
    zoneId: 'sanctuary',
    prerequisites: [],
    objectives: [
      {
        id: 'ore',
        text: { vi: 'Lấy Quặng Sắt từ yêu binh', en: 'Take Iron Ore from goblins' },
        spec: { kind: 'collect', itemId: 'thiet_khoang', count: 5 },
        marker: { zoneId: 'sanctuary', x: 78, z: 72 },
      },
      {
        id: 'return',
        text: { vi: 'Giao quặng cho Lão Thiết', en: 'Deliver the ore to Old Tie' },
        spec: { kind: 'talk', npcId: 'smith_lao_thiet' },
        marker: { zoneId: 'sanctuary', x: 21, z: 3 },
      },
    ],
    rewards: { xp: 90, spiritStones: 90 },
  },
  {
    id: 'bounty_ho_phap',
    type: 'bounty',
    title: { vi: 'Truy Nã: Hộ Pháp Thử Luyện', en: 'Bounty: Trial Guardian' },
    summary: {
      vi: 'Hộ Pháp Thử Luyện mất khống chế trên cao nguyên. Có thể nhận lại sau 20 phút.',
      en: 'A Trial Guardian has gone berserk on the plateau. Repeatable every 20 minutes.',
    },
    giverNpcId: 'bounty_board',
    zoneId: 'sanctuary',
    prerequisites: [{ key: 'level', operator: 'GreaterOrEqual', expectedValue: '2' }],
    objectives: [
      {
        id: 'guardian',
        text: { vi: 'Hạ một Sơn Môn Hộ Pháp', en: 'Defeat a Gate Guardian' },
        spec: { kind: 'kill', count: 1, zoneId: 'sanctuary', tag: 'miniboss' },
        marker: { zoneId: 'sanctuary', x: -316, z: -134 },
      },
    ],
    rewards: { xp: 160, spiritStones: 110 },
    repeatable: { cooldownSeconds: 1200 },
  },
  {
    id: ENCOUNTER_QUEST_ID,
    type: 'encounter',
    title: { vi: 'Tu Sĩ Gặp Nạn', en: 'A Cultivator in Need' },
    summary: {
      vi: 'Có người bị thương gần đây. Quyết định của ngươi sẽ được ghi nhớ.',
      en: 'Someone is hurt nearby. What you decide will be remembered.',
    },
    zoneId: 'sanctuary',
    prerequisites: [{ key: 'enc_tu_si_resolved', operator: 'NotFlag' }],
    objectives: [
      {
        id: 'decide',
        text: { vi: 'Tìm và nói chuyện với tu sĩ bị thương', en: 'Find and speak to the wounded cultivator' },
        spec: { kind: 'flag', key: 'enc_tu_si_resolved' },
      },
    ],
    rewards: {},
    timeLimitSeconds: 120,
  },
  {
    id: 'enc_ban_do',
    type: 'encounter',
    title: { vi: 'Bản Đồ Của Người Lạ', en: "The Stranger's Map" },
    summary: {
      vi: 'Tu sĩ được cứu tặng một mảnh bản đồ, đánh dấu một nơi ở phía Tây.',
      en: 'The rescued cultivator gave you a map marking a spot to the west.',
    },
    zoneId: 'sanctuary',
    prerequisites: [{ key: 'karma_good', operator: 'HasFlag' }],
    objectives: [
      {
        id: 'find',
        text: { vi: 'Tới nơi đánh dấu trên bản đồ', en: 'Reach the marked spot' },
        spec: { kind: 'reach', zoneId: 'sanctuary', x: -190, z: 60, radius: 14 },
      },
    ],
    rewards: { xp: 120, spiritStones: 150, pills: 2, items: [{ itemId: 'bia_da_manh', count: 1 }] },
  },
  {
    id: ESCORT_QUEST_ID,
    type: 'companion',
    title: { vi: 'Tiểu Sư Muội Lạc Đường', en: 'The Lost Junior Disciple' },
    summary: {
      vi: 'Hộ tống Tiểu Minh tới Tàng Kinh Cổ Các ở cao nguyên Tây Nam. Đừng để yêu ma hại sư muội.',
      en: 'Escort Xiao Ming to the Scripture Pavilion on the south-west plateau. Keep the demons away.',
    },
    giverNpcId: 'disciple_ming',
    zoneId: 'sanctuary',
    prerequisites: [{ key: 'level', operator: 'GreaterOrEqual', expectedValue: '2' }],
    objectives: [
      {
        id: 'escort',
        text: { vi: 'Hộ tống Tiểu Minh tới Tàng Kinh Cổ Các', en: 'Escort Xiao Ming to the Scripture Pavilion' },
        spec: { kind: 'signal', key: 'escort:arrived', count: 1 },
        marker: { zoneId: 'sanctuary', x: ESCORT_DESTINATION.x, z: ESCORT_DESTINATION.z },
      },
    ],
    rewards: { xp: 180, spiritStones: 80, unlockHero: COMPANION_REWARD_HERO, unlockInputs: ['party'] },
  },
  {
    id: 'mech_linh_mach',
    type: 'side',
    title: { vi: 'Hơi Thở Của Núi', en: 'Breath of the Mountain' },
    summary: { vi: 'Địa Sư muốn thử xem ngươi có cảm được linh mạch chảy dưới chân không.', en: 'The geomancer wants to see if you can feel the veins beneath your feet.' },
    giverNpcId: 'guide_sanctuary',
    zoneId: 'sanctuary',
    prerequisites: [],
    objectives: [
      {
        id: 'learn',
        text: { vi: 'Hấp thụ 2 Linh Mạch [E]', en: 'Absorb 2 Spirit Veins [E]' },
        spec: { kind: 'signal', key: 'mechanic:linh_mach', count: 2 },
        marker: { zoneId: 'sanctuary', x: 46, z: 128 },
      },
    ],
    rewards: { xp: lessonXp('sanctuary'), spiritStones: 100, items: [{ itemId: 'tien_thao', count: 1 }] },
  },
  {
    id: 'mech_danh_len',
    type: 'side',
    title: { vi: 'Bóng Trong Trúc', en: 'Shadow in the Bamboo' },
    summary: { vi: 'Nấp trong bụi trúc dày, chờ lính tuần quay lưng rồi ra đòn.', en: 'Hide in a thicket, wait for a sentry to turn away, then strike.' },
    giverNpcId: 'guide_bamboo_forest',
    zoneId: 'bamboo_forest',
    prerequisites: [],
    objectives: [
      {
        id: 'learn',
        text: { vi: 'Đánh lén 3 yêu ma chưa phát hiện ra ngươi', en: 'Ambush 3 demons that have not noticed you' },
        spec: { kind: 'signal', key: 'mechanic:danh_len', count: 3 },
        marker: { zoneId: 'bamboo_forest', x: 40, z: 74 },
      },
    ],
    rewards: { xp: lessonXp('bamboo_forest'), spiritStones: 160, items: [{ itemId: 'tien_thao', count: 1 }] },
  },
  {
    id: 'mech_da_ho',
    type: 'side',
    title: { vi: 'Trăng Trên Vườn Đào', en: 'Moon Over the Orchard' },
    summary: { vi: 'Ban đêm nguyệt đàn thức giấc. Gọi hồ linh ra và vượt qua chúng.', en: 'At night the moon altars wake. Call the fox spirits and best them.' },
    giverNpcId: 'guide_peach_valley',
    zoneId: 'peach_valley',
    prerequisites: [],
    objectives: [
      {
        id: 'learn',
        text: { vi: 'Vượt qua Dạ Hồ Tinh tại một Nguyệt Đàn (ban đêm [T])', en: 'Best the Night Foxes at a Moon Altar (at night [T])' },
        spec: { kind: 'signal', key: 'mechanic:da_ho', count: 1 },
        marker: { zoneId: 'peach_valley', x: 70, z: 170 },
      },
    ],
    rewards: { xp: lessonXp('peach_valley'), spiritStones: 240, items: [{ itemId: 'tien_thao', count: 1 }] },
  },
  {
    id: 'mech_suoi_am',
    type: 'side',
    title: { vi: 'Giữ Lửa', en: 'Keeping the Fire' },
    summary: { vi: 'Hàn khí ngấm dần vào xương. Học cách đi từ đống lửa này sang đống lửa khác.', en: 'The cold sinks into the bone. Learn to travel from fire to fire.' },
    giverNpcId: 'guide_snow_peaks',
    zoneId: 'snow_peaks',
    prerequisites: [],
    objectives: [
      {
        id: 'learn',
        text: { vi: 'Sưởi cho Hàn Khí tan hết 2 lần', en: 'Warm up until the Cold is gone, twice' },
        spec: { kind: 'signal', key: 'mechanic:suoi_am', count: 2 },
        marker: { zoneId: 'snow_peaks', x: 60, z: -210 },
      },
    ],
    rewards: { xp: lessonXp('snow_peaks'), spiritStones: 320, items: [{ itemId: 'tien_thao', count: 1 }] },
  },
  {
    id: 'mech_trieu_rut',
    type: 'side',
    title: { vi: 'Đếm Nhịp Dung Nham', en: 'Counting the Tide' },
    summary: { vi: 'Khi dung nham rút, đáy rãnh lộ ra những rương bị nuốt năm xưa.', en: 'When the lava ebbs, the trench floor shows chests swallowed long ago.' },
    giverNpcId: 'guide_volcanic_basin',
    zoneId: 'volcanic_basin',
    prerequisites: [],
    objectives: [
      {
        id: 'learn',
        text: { vi: 'Mở 1 Rương Đáy Nham lúc triều rút', en: 'Open 1 trench cache at low tide' },
        spec: { kind: 'signal', key: 'mechanic:trieu_rut', count: 1 },
        marker: { zoneId: 'volcanic_basin', x: -110, z: 150 },
      },
    ],
    rewards: { xp: lessonXp('volcanic_basin'), spiritStones: 420, items: [{ itemId: 'tien_thao', count: 1 }] },
  },
  {
    id: 'mech_dan_loi',
    type: 'side',
    title: { vi: 'Mượn Tay Trời', en: 'Borrowing Heaven’s Hand' },
    summary: { vi: 'Đứng cạnh Lôi Trụ, sét sẽ đánh vào trụ và giật tất cả yêu ma quanh đó.', en: 'Stand near a rod and the lightning takes the rod, shocking every demon around it.' },
    giverNpcId: 'guide_thunder_ruins',
    zoneId: 'thunder_ruins',
    prerequisites: [],
    objectives: [
      {
        id: 'learn',
        text: { vi: 'Dẫn 2 tia Thiên Lôi vào Lôi Trụ hoặc yêu ma', en: 'Guide 2 bolts into a rod or a demon' },
        spec: { kind: 'signal', key: 'mechanic:dan_loi', count: 2 },
        marker: { zoneId: 'thunder_ruins', x: 70, z: -40 },
      },
    ],
    rewards: { xp: lessonXp('thunder_ruins'), spiritStones: 560, items: [{ itemId: 'tien_thao', count: 1 }] },
  },
  ...FAR_ZONES.map(({ id, tier, lesson }): QuestDef => {
    const at = ZONE_LAYOUTS[id].pois.find((p) => p.kind === 'mechanic')!;
    return {
      id: `mech_${id}`,
      type: 'side',
      title: lesson.title,
      summary: lesson.summary,
      giverNpcId: `guide_${id}`,
      zoneId: id,
      prerequisites: [],
      objectives: [
        { id: 'learn', text: lesson.goal, spec: { kind: 'signal', key: lesson.signal, count: lesson.count }, marker: { zoneId: id, x: at.x, z: at.z } },
      ],
      rewards: { xp: lessonXp(id), spiritStones: 60 + tier * 90, items: [{ itemId: 'tien_thao', count: 1 }] },
    };
  }),
];

/**
 * Every quest by id. The hand-written ones can be listed; the ten thousand village quests are worked out when their id
 * is asked for, so they cost nothing until someone meets their teller.
 */
export const QUEST_DEFS: Readonly<Record<string, QuestDef>> = new Proxy<Record<string, QuestDef>>(
  Object.fromEntries(QUEST_LIST.map((q) => [q.id, q])),
  {
    get: (known, key) => {
      if (typeof key !== 'string') return undefined;
      if (isVillageQuestId(key)) return getVillageQuest(key);
      return Object.hasOwn(known, key) ? known[key] : undefined;
    },
  }
);
