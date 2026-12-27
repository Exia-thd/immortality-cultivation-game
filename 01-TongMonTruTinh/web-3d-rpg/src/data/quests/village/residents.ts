import { OPEN_WORLD_REGIONS, type OpenWorldRegionId } from '../../../core/openWorldGenerator';
import type { L10n } from '../../../core/quest/questTypes';
import { hash2 } from '../../../core/wilds';
import type { HeroModelKey } from '../../../core/types';
import { FAMILY_NAMES, GIVEN_NAMES } from './stories';
import { getZoneSettlements, ZONE_MODELS } from './villagers';

const RESIDENTS_PER_VILLAGE = 4;
const RESIDENTS_PER_CAMP = 6;

export interface ResidentSpec {
  id: string;
  name: L10n;
  title: L10n;
  modelKey: HeroModelKey;
  height: number;
  /** Middle of the settlement; they stroll in a ring around it. */
  cx: number;
  cz: number;
  inner: number;
  outer: number;
  /** Stays out after dark; the others go home. */
  nightOwl: boolean;
  lines: readonly L10n[];
}

const t = (vi: string, en: string): L10n => ({ vi, en });

const WORK: ReadonlyArray<{ title: L10n; line: L10n }> = [
  { title: t('Nông Dân', 'Farmer'), line: t('Ruộng năm nay tốt, chỉ lo yêu ma giẫm nát trước ngày gặt.', 'The fields are good this year, if demons do not trample them first.') },
  { title: t('Người Gánh Nước', 'Water Carrier'), line: t('Ba chục gánh một ngày. Ngươi luyện kiếm, ta luyện vai.', 'Thirty loads a day. You train your sword, I train my shoulders.') },
  { title: t('Người Hái Thuốc', 'Herb Picker'), line: t('Linh thảo mọc chỗ gió lặng. Thấy đốm sáng xanh thì cúi xuống mà hái.', 'Spirit herbs grow out of the wind. Look for a green glow near the ground.') },
  { title: t('Thợ Gốm', 'Potter'), line: t('Bình vỡ vẫn hứng được trăng, miễn là đừng đem đi múc nước.', 'A cracked jar still holds the moon. Just do not fetch water with it.') },
  { title: t('Người Bán Hàng Rong', 'Peddler'), line: t('Ta đi khắp các thôn, nơi nào có người đeo dấu chấm than xanh là nơi đó có chuyện.', 'I walk every village. Wherever a blue mark hangs over someone, there is trouble to hear about.') },
  { title: t('Đệ Tử Ngoại Môn', 'Outer Disciple'), line: t('Sư huynh bảo ta quét sân đủ một nghìn ngày mới được học ngự kiếm. Còn tám trăm.', 'A thousand days of sweeping before I may learn to fly a sword. Eight hundred left.') },
  { title: t('Cô Giáo Làng', 'Village Teacher'), line: t('Bọn trẻ hỏi ta ngoài biển có gì. Ta bảo chờ ngươi đi về rồi kể.', 'The children ask what lies beyond the sea. I told them to wait for you.') },
  { title: t('Người Chăn Hạc', 'Crane Herder'), line: t('Hạc bay thấp là sắp mưa. Hạc không bay là sắp có chuyện.', 'When cranes fly low, it rains. When they do not fly at all, something is coming.') },
  { title: t('Lữ Khách', 'Traveller'), line: t('Ta đi bộ từ cổng Đông tới đây, mòn hai đôi giày. Đường còn dài hơn ta tưởng.', 'I walked here from the East Gate and wore out two pairs of shoes. The road is longer than I thought.') },
  { title: t('Người Nấu Rượu', 'Brewer'), line: t('Rượu này ủ ba mùa hoa. Uống xong đừng ngự phong, ngã đấy.', 'Aged through three blossoms. Do not ride the wind after a cup.') },
];

const TALK: readonly L10n[] = [
  t('Đạo hữu đi đường cẩn thận.', 'Safe travels, fellow cultivator.'),
  t('Lại có người tu tiên ghé qua, hôm nay chắc là ngày lành.', 'Another cultivator passing by. It must be a lucky day.'),
  t('Đêm qua ta thấy sao băng rơi về phía núi.', 'Last night I saw a star fall behind the mountains.'),
  t('Nghe nói ngoài kia có thôn xa lắm, đi cả buổi mới tới.', 'They say there are villages so far out that walking takes half a day.'),
  t('Trưởng thôn đang tìm người giúp, ngươi qua hỏi thử xem.', 'The village head is looking for help. Go and ask.'),
  t('Hôm nay trời đẹp, phơi thóc được.', 'Fine weather today. Good for drying rice.'),
  t('Suỵt, hình như có tiếng gì ngoài bìa rừng.', 'Hush. Did you hear something at the edge of the woods?'),
  t('Ngươi mang kiếm mà mặt hiền, chắc là người tốt.', 'A sword and a gentle face. You must be a good one.'),
];

const byZone = new Map<OpenWorldRegionId, readonly ResidentSpec[]>();

/** The people who simply live there: they stroll, greet and go home at night. */
export function getZoneResidents(zoneId: OpenWorldRegionId): readonly ResidentSpec[] {
  let list = byZone.get(zoneId);
  if (list) return list;
  const zi = OPEN_WORLD_REGIONS.findIndex((r) => r.id === zoneId);
  list = getZoneSettlements(zoneId).flatMap((s) => {
    const count = s.camp ? RESIDENTS_PER_CAMP : RESIDENTS_PER_VILLAGE;
    return Array.from({ length: count }, (_, i): ResidentSpec => {
      const roll = (n: number): number => hash2(zi * 100 + s.index, i, 4400 + n);
      const work = WORK[(s.index * 3 + i + zi) % WORK.length];
      const family = FAMILY_NAMES[Math.floor(roll(0) * FAMILY_NAMES.length)];
      const given = GIVEN_NAMES[Math.floor(roll(1) * GIVEN_NAMES.length)];
      const modelKey = ZONE_MODELS[zoneId][(i + s.index) % 3];
      const first = Math.floor(roll(2) * TALK.length);
      return {
        id: `rs_${zi}_${s.index}_${i}`,
        name: t(`${family.vi} ${given.vi}`, `${family.en} ${given.en}`),
        title: work.title,
        modelKey,
        height: (modelKey === 'VrmFlowerGirl' ? 1.56 : 1.66) + roll(3) * 0.12,
        cx: s.x,
        cz: s.z,
        inner: s.camp ? 11 : 6,
        outer: s.camp ? 21 : 17,
        nightOwl: i % 3 === 0,
        lines: [work.line, TALK[first], TALK[(first + 3) % TALK.length]],
      };
    });
  });
  byZone.set(zoneId, list);
  return list;
}
