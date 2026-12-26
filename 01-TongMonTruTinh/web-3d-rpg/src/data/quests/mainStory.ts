import { findDrySpot, OPEN_WORLD_REGIONS, type OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { L10n, QuestDef, QuestObjective, QuestReward } from '../../core/quest/questTypes';
import { getZoneVillages } from '../../core/wilds';
import type { RealmIndex } from '../../core/types';
import { ZONE_LAYOUTS } from '../zones';
import { villagerId } from './village/villagers';

/**
 * The yellow main story, "The Unfinished Sword": 36 chapters, six per zone, one after the other.
 * It grows out of the stones already standing in the world: the sword the founder planted, the scar the Secret Realm
 * covers, the emperor who became two, and the owner who never came down for his blade.
 */

const t = (vi: string, en: string): L10n => ({ vi, en });
type Line = readonly [vi: string, en: string];
type Step = (questId: string, index: number) => QuestObjective;
type Place = string | { village: number } | { x: number; z: number };

/** Worked out on first use: finding dry ground needs the finished terrain. */
function lazyMarker(zoneId: OpenWorldRegionId, place: Place, reach: number): () => { zoneId: OpenWorldRegionId; x: number; z: number } {
  let found: { zoneId: OpenWorldRegionId; x: number; z: number } | null = null;
  return () => {
    if (found) return found;
    let at = { x: 0, z: 0 };
    if (typeof place === 'string') {
      const lm = ZONE_LAYOUTS[zoneId].landmarks.find((l) => l.id === place);
      if (!lm) throw new Error(`Main story: unknown landmark ${place}`);
      const d = Math.hypot(lm.x, lm.z) || 1;
      at = { x: lm.x - (lm.x / d) * reach, z: lm.z - (lm.z / d) * reach };
    } else if ('village' in place) {
      const v = getZoneVillages(zoneId)[place.village];
      const d = Math.hypot(v.x, v.z);
      at = { x: v.x - (v.x / d) * 150, z: v.z - (v.z / d) * 150 };
    } else at = place;
    found = { zoneId, ...findDrySpot(zoneId, at.x, at.z) };
    return found;
  };
}

function withMarker(o: Omit<QuestObjective, 'marker'>, marker: () => QuestObjective['marker']): QuestObjective {
  return Object.defineProperty({ ...o } as QuestObjective, 'marker', { get: marker, enumerable: true });
}

const talk = (npcId: string, text: Line, ...speech: Line[]): Step => (_, i) => ({
  id: `s${i}`,
  text: t(...text),
  spec: { kind: 'talk', npcId },
  speech: speech.map((l) => t(...l)),
});
const look = (zoneId: OpenWorldRegionId, place: Place, text: Line, prop: 'clue' | 'incense' = 'clue'): Step => (questId, i) =>
  withMarker({ id: `s${i}`, text: t(...text), spec: { kind: 'interact', targetId: `clue:${questId}:${i}`, prop } }, lazyMarker(zoneId, place, 26));
const duel = (zoneId: OpenWorldRegionId, place: Place, foe: Line, text: Line): Step => (questId, i) =>
  withMarker({ id: `s${i}`, text: t(...text), spec: { kind: 'kill', count: 1, tag: `nemesis:${questId}:${i}`, foe: t(...foe) } }, lazyMarker(zoneId, place, 46));
const hunt = (zoneId: OpenWorldRegionId, count: number, text: Line): Step => (_, i) => {
  const camp = ZONE_LAYOUTS[zoneId].camps[0];
  return { id: `s${i}`, text: t(...text), spec: { kind: 'kill', count, zoneId }, marker: { zoneId, x: camp.x, z: camp.z } };
};
const boss = (zoneId: OpenWorldRegionId, text: Line): Step => (_, i) => {
  const at = ZONE_LAYOUTS[zoneId].bossPos!;
  return { id: `s${i}`, text: t(...text), spec: { kind: 'kill', count: 1, zoneId, tag: 'world_boss' }, marker: { zoneId, x: at.x, z: at.z } };
};
const dungeon = (text: Line): Step => (_, i) => ({
  id: `s${i}`,
  text: t(...text),
  spec: { kind: 'kill', count: 1, tag: 'dungeon_boss' },
  marker: { zoneId: 'sanctuary', x: 0, z: -20 },
});
const realm = (minRealm: RealmIndex, text: Line): Step => (_, i) => ({ id: `s${i}`, text: t(...text), spec: { kind: 'realm', minRealm } });
const practise = (key: string, count: number, text: Line): Step => (_, i) => ({ id: `s${i}`, text: t(...text), spec: { kind: 'signal', key, count } });

interface Chapter {
  title: Line;
  summary: Line;
  steps: Step[];
  bonus?: Partial<QuestReward>;
}

const ELDER = 'elder_thanh_van';
const head = (zone: number, village: number): string => villagerId(zone, village, 0);

const S: OpenWorldRegionId = 'sanctuary';
const B: OpenWorldRegionId = 'bamboo_forest';
const P: OpenWorldRegionId = 'peach_valley';
const W: OpenWorldRegionId = 'snow_peaks';
const V: OpenWorldRegionId = 'volcanic_basin';
const T: OpenWorldRegionId = 'thunder_ruins';

const BOOKS: Readonly<Record<OpenWorldRegionId, readonly Chapter[]>> = {
  sanctuary: [
    {
      title: ['Thanh Kiếm Ngân Nga', 'The Humming Sword'],
      summary: ['Đêm ngươi bước ra khỏi Bí Cảnh, Thanh Vân Cự Kiếm tự ngân lên. Ba nghìn năm nay nó chưa từng kêu.', 'The night you left the Secret Realm the Azure Cloud Greatsword began to hum. It had been silent for three thousand years.'],
      steps: [
        talk(ELDER, ['Hỏi Trưởng Lão về tiếng kiếm ngân', 'Ask the Elder about the humming'],
          ['Ngươi cũng nghe thấy? Cả tông môn chỉ có ba người nghe được. Hai người kia đã quỳ xuống khóc.', 'You hear it too? Only three in the whole sect can. The other two fell to their knees and wept.'],
          ['Tới chân Cự Kiếm ở phía Đông Nam đi. Đừng chạm vào lưỡi, chỉ nhìn thôi, rồi về kể ta nghe.', 'Go to the foot of the Greatsword in the south-east. Do not touch the blade. Look, then come and tell me.']),
        look(S, 'lm-cu-kiem', ['Xem xét chân Thanh Vân Cự Kiếm [E]', 'Examine the foot of the Greatsword [E]']),
        talk(ELDER, ['Kể lại cho Trưởng Lão', 'Report to the Elder'],
          ['Một vết nứt, và có ánh sáng rỉ ra... Vậy là đến lúc rồi. Tổ sư từng dặn: kiếm nứt không phải vì cũ, mà vì chưa xong.', 'A crack, with light seeping through... Then it is time. Our founder warned: it will not crack from age, but because it was never finished.']),
      ],
    },
    {
      title: ['Tầng Thứ Mười', 'The Tenth Tier'],
      summary: ['Kiếm Tháp có chín tầng, nhưng bản vẽ của tổ sư lại vẽ mười. Trưởng Lão muốn biết tầng cuối dành cho ai.', 'The Sword Pagoda has nine tiers, yet the founder drew ten. The Elder wants to know whom the last one is for.'],
      steps: [
        hunt(S, 6, ['Dẹp yêu binh chặn đường tới Kiếm Tháp', 'Clear the demons on the way to the Sword Pagoda']),
        look(S, 'lm-kiem-thap', ['Đọc chữ khắc dưới chân Kiếm Tháp [E]', 'Read the carving below the Sword Pagoda [E]']),
        talk(ELDER, ['Đọc lại chữ khắc cho Trưởng Lão', 'Recite the carving to the Elder'],
          ['"Tầng mười xây bằng năm thứ không ai cầm được trên tay." Ta đọc câu này từ nhỏ mà chưa bao giờ hiểu.', '"The tenth tier is built of five things no hand can hold." I have read that since childhood and never understood it.'],
          ['Dân dưới núi gần đây đều mơ thấy thanh kiếm. Thôn Vọng Vân mơ nhiều nhất. Đi hỏi trưởng thôn ở đó giúp ta.', 'The people below the mountain have begun to dream of the sword, most of all in Cloudwatch Village. Ask the village head there.']),
      ],
    },
    {
      title: ['Giấc Mơ Của Cả Thôn', 'A Village With One Dream'],
      summary: ['Mọi người ở Thôn Vọng Vân mơ cùng một giấc: có kẻ đứng dưới chân kiếm, thì thầm bảo nó gãy đi.', 'Everyone in Cloudwatch Village shares one dream: someone stands below the sword and whispers for it to break.'],
      steps: [
        talk(head(0, 0), ['Gặp trưởng thôn Vọng Vân', 'Meet the head of Cloudwatch Village'],
          ['Đêm nào cũng vậy. Kẻ đó không có mặt, chỉ có cái miệng, và nó cứ nói: "Gãy đi, gãy đi, ta mệt rồi."', 'Every night the same. It has no face, only a mouth, and it keeps saying: "Break, break, I am tired."'],
          ['Sáng nay bọn trẻ thấy nó thật, giữa ban ngày, ngay ngoài đồng. Xin ngươi đuổi nó đi.', 'This morning the children saw it for real, in daylight, out in the fields. Please drive it away.']),
        duel(S, { village: 0 }, ['Kẻ Thì Thầm', 'The Whisperer'], ['Đánh bại Kẻ Thì Thầm', 'Defeat the Whisperer']),
        talk(head(0, 0), ['Báo tin cho trưởng thôn', 'Bring the news to the village head'],
          ['Trước khi tan, nó nói gì? "Chủ nhân ta ở phương Bắc, và cả phương Nam"? Một người sao ở được hai nơi...', 'What did it say as it faded? "My master is in the north, and in the south"? How can one person be in two places...'],
          ['Ngươi cầm chút lòng thành này. Đêm nay chắc thôn ta ngủ ngon.', 'Take this with our thanks. I think we shall sleep well tonight.']),
      ],
    },
    {
      title: ['Cổ Tùng Nhớ Hết', 'The Pine Remembers'],
      summary: ['Địa Sư nói linh mạch dưới núi đang chảy ngược về phía thanh kiếm. Cổ Tùng vạn năm có lẽ còn nhớ vì sao.', 'The geomancer says the spirit veins now flow backwards into the sword. The ancient pine may remember why.'],
      steps: [
        talk('guide_sanctuary', ['Hỏi Địa Sư Hoàng Trúc về linh mạch', 'Ask Geomancer Huang Zhu about the veins'],
          ['Linh mạch chảy ngược từ hôm kiếm ngân. Thanh kiếm đang đói, hoặc đang gom sức để làm một việc rất lớn.', 'The veins have run backwards since the sword first hummed. It is hungry, or gathering strength for something great.'],
          ['Cây tùng phía Tây già hơn cả tông môn. Đặt tay lên rễ nó mà nghe.', 'The pine in the west is older than the sect. Lay a hand on its roots and listen.']),
        look(S, 'lm-co-tung', ['Lắng nghe Cổ Tùng Vạn Niên [E]', 'Listen to the Ten-Thousand-Year Pine [E]'], 'incense'),
        talk('guide_sanctuary', ['Trở lại gặp Địa Sư', 'Return to the geomancer'],
          ['Cây nhớ tiếng hai người cãi nhau? Một người đòi rèn tiếp thanh kiếm, một người bảo dừng lại...', 'The pine remembers two voices arguing? One wanted to go on forging, the other begged to stop...'],
          ['Người đòi dừng lại chính là tổ sư. Vậy người kia là ai? Trưởng Lão chắc biết, và chắc đang giấu.', 'The one who begged to stop was our founder. Then who was the other? The Elder must know, and must be hiding it.']),
      ],
    },
    {
      title: ['Vết Sẹo Của Trời', "The Sky's Scar"],
      summary: ['Bí Cảnh là vết rách trên trời được khâu lại. Muốn biết nó rách thêm chưa, phải hỏi kẻ canh giữ bên trong.', 'The Secret Realm is a tear in the sky, sewn shut. To learn whether it is widening, ask those who guard it from within.'],
      steps: [
        dungeon(['Hạ chủ nhân một tầng Bí Cảnh', 'Defeat the master of a Secret Realm floor']),
        talk(ELDER, ['Chất vấn Trưởng Lão', 'Confront the Elder'],
          ['Ngươi thấy những vết chỉ khâu rồi. Phải, chính thanh kiếm là cây kim. Nó gãy thì đường chỉ bung, và trời sẽ mở ra.', 'So you saw the stitches. Yes, the sword is the needle. If it breaks the thread comes loose and the sky will open.'],
          ['Còn người muốn rèn tiếp... là đại đệ tử của tổ sư. Tên người ấy đã bị đục khỏi mọi tấm bia.', 'And the one who wanted to go on forging... was the founder’s first disciple. That name was chiselled off every stone.']),
      ],
      bonus: { items: [{ itemId: 'bia_da_manh', count: 1 }] },
    },
    {
      title: ['Lời Thề Thanh Vân', 'The Azure Cloud Vow'],
      summary: ['Để rèn xong thanh kiếm cần năm thứ không ai cầm được: Tĩnh, Tình, Hàn, Hỏa và Danh. Mỗi thứ nằm ở một phương trời.', 'Finishing the sword takes five things no hand can hold: Stillness, Memory, Cold, Fire and a Name. Each lies under a different sky.'],
      steps: [
        look(S, 'lm-cu-kiem', ['Lập lời thề trước Cự Kiếm [E]', 'Swear the vow before the Greatsword [E]'], 'incense'),
        talk(ELDER, ['Từ biệt Trưởng Lão', 'Take leave of the Elder'],
          ['Tĩnh ở rừng trúc. Tình ở cốc đào. Hàn trên núi tuyết, Hỏa dưới lòng núi lửa. Còn Danh thì ở nơi sét đánh.', 'Stillness is in the bamboo. Memory is in the peach valley. Cold on the snow peaks, Fire under the volcano, and the Name where lightning falls.'],
          ['Bắt đầu từ phía Đông. Tìm Ảnh Khách A Trúc trong Thúy Trúc Tiên Lâm. Đi đi, và nhớ quay về.', 'Begin in the east. Find A Zhu, the Shadow Guest, in the Jade Bamboo Forest. Go, and remember to come back.']),
      ],
      bonus: { pills: 3 },
    },
  ],
  bamboo_forest: [
    {
      title: ['Hoa Trúc Nở Trắng', 'White Bamboo Blossom'],
      summary: ['Trúc chỉ nở hoa khi cả rừng sắp chết. Sáng nay A Trúc thấy bông đầu tiên.', 'Bamboo flowers only when the whole forest is about to die. This morning A Zhu saw the first bloom.'],
      steps: [
        talk('guide_bamboo_forest', ['Tìm A Trúc ở Thúy Trúc Tiên Lâm', 'Find A Zhu in the Jade Bamboo Forest'],
          ['Thanh Vân Tông cử ngươi tới? Muộn mất ba hôm. Nhìn kia, trúc trổ hoa rồi.', 'The Azure Cloud Sect sent you? Three days late. Look there, the bamboo is flowering.'],
          ['Ma Tướng trở lại. Quân của hắn đi tới đâu, hoa nở tới đó. Chặn bớt lại đã rồi nói chuyện Tĩnh với động.', 'The Demon General is back, and blossom follows his troops. Thin them out first, then we may speak of stillness.']),
        hunt(B, 8, ['Chặn quân Ma Tướng trong rừng trúc', 'Hold back the General’s troops in the bamboo']),
        talk('guide_bamboo_forest', ['Trở lại gặp A Trúc', 'Return to A Zhu'],
          ['Ngươi đánh được, nhưng ồn quá. Muốn lấy được Tĩnh, trước hết phải biết trong rừng này ai đang nói dối.', 'You can fight, but you are loud. To win Stillness you must first learn who in this forest is lying.']),
      ],
    },
    {
      title: ['Chiếc Chuông Biết Nói Dối', 'The Bell That Hears Lies'],
      summary: ['Trầm Chung chìm dưới đất vẫn kêu mỗi khi có người nói dối gần đó. Mấy hôm nay nó kêu suốt đêm.', 'The sunken bell rings whenever someone lies nearby. These past nights it has not stopped.'],
      steps: [
        look(B, 'lm-tram-chung', ['Áp tai vào Trầm Chung [E]', 'Put an ear to the Sunken Bell [E]']),
        talk(head(1, 0), ['Hỏi trưởng thôn Trúc Ảnh', 'Question the head of Bamboo Shadow Village'],
          ['Chuông gọi tên Thôn Thính Vũ à? Bên đó vừa mua được nhiều gạo lắm, giữa năm mất mùa. Ta không dám hỏi.', 'The bell named Listening Rain Village? They bought a great deal of rice lately, in a famine year. I did not dare ask how.'],
          ['Ngươi là người ngoài, ngươi hỏi được. Nhưng nhẹ lời thôi, đói thì ai cũng yếu lòng.', 'You are a stranger, so you can. But be gentle. Hunger weakens anyone.']),
      ],
    },
    {
      title: ['Giá Của Một Tấm Bản Đồ', 'The Price of a Map'],
      summary: ['Có người ở Thôn Thính Vũ đã bán bản đồ lối mòn cho Ma Tướng để đổi lấy gạo cho lũ trẻ.', 'Someone in Listening Rain Village sold the General a map of the hidden trails, for rice to feed the children.'],
      steps: [
        talk(head(1, 4), ['Gặp trưởng thôn Thính Vũ', 'Meet the head of Listening Rain Village'],
          ['...Là ta bán. Bốn mươi đứa trẻ, ba ngày không có gì ăn. Ngươi muốn chém thì chém đi.', '...I sold it. Forty children, three days without food. Strike me down if you must.'],
          ['Nhưng tấm bản đồ còn nằm trong tay gã đưa tin. Hắn chưa đi xa. Nếu ngươi lấy lại được...', 'But the messenger still carries the map, and has not gone far. If you could take it back...']),
        duel(B, { village: 4 }, ['Ảnh Sứ Của Ma Tướng', "The General's Shadow Envoy"], ['Chặn Ảnh Sứ, lấy lại bản đồ', 'Stop the Shadow Envoy and take back the map']),
        talk(head(1, 4), ['Trả bản đồ cho trưởng thôn', 'Return the map to the village head'],
          ['Ngươi không vạch tội ta trước cả thôn. Ta sẽ tự nói, tối nay. Chuông kia ta nghe đủ rồi.', 'You did not shame me before the village. I will tell them myself, tonight. I have heard enough of that bell.']),
      ],
    },
    {
      title: ['Học Cách Im Lặng', 'Learning Silence'],
      summary: ['Kiếm sư rừng trúc dạy: tiếng động đầu tiên là của kẻ sẽ thua. A Trúc muốn ngươi học trước khi gặp Ma Tướng.', 'The swordmaster taught that the first sound belongs to the loser. A Zhu wants you to learn this before you face the General.'],
      steps: [
        practise('mechanic:danh_len', 2, ['Nấp trong bụi trúc và đánh lén 2 yêu ma', 'Hide in a thicket and ambush 2 demons']),
        talk('guide_bamboo_forest', ['Cho A Trúc thấy ngươi đã hiểu', 'Show A Zhu you have understood'],
          ['Ngươi tới sau lưng ta từ lúc nào vậy? Ha, tốt. Ta suýt rút dao.', 'How long have you been behind me? Ha, good. I nearly drew my knife.'],
          ['Đêm nay trúc sẽ nở trắng cả rừng, trừ khi có người hạ được Ma Tướng. Ta biết hắn ngồi ở đâu.', 'Tonight the whole forest will turn white unless someone brings the General down. I know where he sits.']),
      ],
    },
    {
      title: ['Ma Tướng Trúc Lâm', 'General of the Bamboo'],
      summary: ['Trúc Lâm Ma Tướng không ghét rừng trúc. Hắn chỉ được sai tới để làm nó ồn ào.', 'The Bamboo Demon General does not hate the forest. He was merely sent to make it loud.'],
      steps: [
        boss(B, ['Hạ Trúc Lâm Ma Tướng', 'Defeat the Bamboo Demon General']),
        talk('guide_bamboo_forest', ['Báo tin cho A Trúc', 'Bring A Zhu the news'],
          ['Hoa ngừng nở rồi. Ngươi nghe thử xem... Đúng, không có gì để nghe cả. Đẹp không?', 'The blossom has stopped. Listen... Yes, there is nothing to hear. Beautiful, is it not?'],
          ['Hắn nhắc tới "hai vị chủ nhân cãi nhau từ hai đầu trời"? Nhớ kỹ câu đó. Giờ thì lên Ngọc Tháp đi, trước khi gió về.', 'He spoke of "two masters quarrelling from both ends of the sky"? Remember that. Now go to the Jade Pagoda before the wind returns.']),
      ],
    },
    {
      title: ['Giọt Tĩnh Lặng', 'A Drop of Stillness'],
      summary: ['Trên Bích Ngọc Trúc Tháp, có một khoảnh khắc trong ngày khi cả khu rừng nín thở. Đó là thứ đầu tiên.', 'At the Jade Bamboo Pagoda there is one moment when the whole forest holds its breath. That is the first of the five.'],
      steps: [
        look(B, 'lm-ngoc-thap', ['Ngồi thiền dưới Bích Ngọc Trúc Tháp [E]', 'Meditate below the Jade Bamboo Pagoda [E]'], 'incense'),
        talk('guide_bamboo_forest', ['Từ biệt A Trúc', 'Say farewell to A Zhu'],
          ['Ngươi mang nó trong người rồi. Ta biết, vì bước chân ngươi không còn tiếng.', 'You carry it now. I can tell, because your steps make no sound.'],
          ['Thứ thứ hai ở Đào Hoa Tiên Cốc, phía Bắc sơn môn. Ở đó họ không xin tiền, họ xin ký ức. Giữ cho chặt.', 'The second lies in Peach Blossom Valley, north of the sect. There they ask not for coin but for memories. Hold yours tightly.']),
      ],
      bonus: { items: [{ itemId: 'tien_thao', count: 1 }] },
    },
  ],
  peach_valley: [
    {
      title: ['Cốc Hoa Không Tàn', 'The Valley That Never Fades'],
      summary: ['Hoa đào ở đây nở quanh năm. Dân trong cốc không nhớ nổi lần cuối cùng thấy hoa rụng là khi nào.', 'Peach blossom lasts all year here. Nobody in the valley can recall when a petal last fell.'],
      steps: [
        realm(1, ['Đạt cảnh giới Trúc Cơ', 'Reach the Foundation realm']),
        talk(head(2, 0), ['Gặp trưởng thôn Đào Khê ở Đào Hoa Tiên Cốc', 'Meet the head of Peach Brook Village in Peach Blossom Valley'],
          ['Chào ngươi, lần đầu tới à? Ủa... ta vừa hỏi câu này rồi phải không? Dạo này ta quên nhiều lắm.', 'Welcome, is this your first visit? Oh... did I just ask that? I forget so much these days.'],
          ['Cả thôn đều quên. Mà lạ là chỉ quên chuyện buồn. Ban đầu ai cũng mừng, giờ thì ta sợ.', 'The whole village forgets, and only the sad things. At first we were glad. Now I am afraid.']),
        hunt(P, 8, ['Dẹp lũ yêu ma rình quanh vườn đào', 'Clear the demons lurking around the orchards']),
      ],
    },
    {
      title: ['Cái Bóng Thứ Hai', 'The Second Shadow'],
      summary: ['Thiên Niên Đào Tổ có hai cái bóng. Đứng vào chỗ hai bóng chồng nhau sẽ thấy điều mình đã quên.', 'The first peach tree casts two shadows. Stand where they overlap and you will see what you forgot.'],
      steps: [
        look(P, 'lm-dao-to', ['Đứng vào giữa hai chiếc bóng của Đào Tổ [E]', 'Stand between the two shadows of the peach tree [E]']),
        talk(head(2, 0), ['Kể lại cho trưởng thôn Đào Khê', 'Tell the head of Peach Brook Village'],
          ['Ngươi thấy một con khỉ già quét lá? Người coi vườn... Phải rồi, từng có một người coi vườn! Sao ta lại quên được?', 'You saw an old monkey sweeping leaves? The gardener... Yes, there was a gardener! How could I forget?'],
          ['Có kẻ đang nhặt ký ức của chúng ta như nhặt quả rụng. Thôn Hồ Vĩ sống cạnh miếu hồ ly, chắc họ biết.', 'Someone is gathering our memories like windfallen fruit. Foxtail Village lives beside the fox shrine and may know.']),
      ],
    },
    {
      title: ['Kẻ Nhặt Ký Ức', 'The Memory Gatherer'],
      summary: ['Ai cũng đổ cho hồ ly, nhưng hồ ly chỉ xin một ký ức mỗi người. Kẻ này lấy hết.', 'Everyone blames the fox, but the fox asks for only one memory each. This thief takes them all.'],
      steps: [
        talk(head(2, 4), ['Hỏi trưởng thôn Hồ Vĩ', 'Ask the head of Foxtail Village'],
          ['Đừng đổ oan cho nàng ấy. Hồ ly xin, còn kẻ này lấy trộm. Nó mang bao tải, đi trong sương sớm.', 'Do not blame her. The fox asks, this one steals. It carries a sack and walks in the morning mist.'],
          ['Ta còn nhớ được vì ta ghi hết lên vách nhà. Nó vừa đi qua đây, ngươi đuổi còn kịp.', 'I remember only because I write everything on my walls. It just passed. You can still catch it.']),
        duel(P, { village: 4 }, ['Kẻ Nhặt Ký Ức', 'The Memory Gatherer'], ['Đánh bại Kẻ Nhặt Ký Ức', 'Defeat the Memory Gatherer']),
        talk(head(2, 4), ['Mang bao tải về cho trưởng thôn', 'Bring the sack to the village head'],
          ['Mở ra đi... Ôi. Ta nhớ mẹ ta rồi. Buồn quá. Cảm ơn ngươi, buồn mà quý quá.', 'Open it... Oh. I remember my mother. It hurts. Thank you. It hurts, and it is precious.'],
          ['Trong bao có dấu triện của Hầu Vương. Vậy là người coi vườn năm xưa sai nó đi lấy.', 'The sack bears the Monkey King’s seal. So it was the old gardener who sent it.']),
      ],
    },
    {
      title: ['Ba Trăm Năm Canh Hoa', 'Three Hundred Years of Blossom'],
      summary: ['Hầu Vương từng canh hoa cho kẻ khác ngắm. Vì sao có một ngày hắn thôi canh?', 'The Monkey King guarded blossoms for others to admire. Why did he stop one day?'],
      steps: [
        look(P, 'lm-nguyet-cac', ['Tìm sổ coi vườn ở Vọng Nguyệt Cao Các [E]', 'Find the gardener’s book at the Moon-Gazing Pavilion [E]']),
        talk(head(2, 0), ['Đọc sổ cho trưởng thôn nghe', 'Read the book to the village head'],
          ['"Hôm nay không ai chào ta. Hôm qua cũng vậy. Ba trăm năm cũng vậy." ...Chúng ta đã quên hắn trước.', '"Nobody greeted me today. Nor yesterday. Nor in three hundred years." ...We forgot him first.'],
          ['Hắn lấy ký ức để xem trong đó có mình không. Và không tìm thấy. Trời ơi.', 'He steals memories to look for himself in them, and finds nothing. Heaven forgive us.'],
          ['Máu đã nhuộm lông hắn rồi, không gọi về được nữa. Ngươi hãy cho hắn nghỉ.', 'Blood has stained his fur and he cannot be called back. Let him rest.']),
      ],
    },
    {
      title: ['Người Coi Vườn', 'The Gardener'],
      summary: ['Huyết Hầu Sơn Vương đợi trên núi, giữa vườn hoa mà hắn không cho phép tàn.', 'The Blood Monkey King waits on the mountain, amid blossom he will not allow to fall.'],
      steps: [
        boss(P, ['Hạ Huyết Hầu Sơn Vương', 'Defeat the Blood Monkey King']),
        talk(head(2, 0), ['Về lại Thôn Đào Khê', 'Return to Peach Brook Village'],
          ['Nhìn kìa, cánh hoa đầu tiên rụng! Bọn trẻ chưa thấy bao giờ, chúng tưởng trời đổ tuyết.', 'Look, the first petal is falling! The children have never seen it. They think it is snow.'],
          ['Chúng ta sẽ dựng bia cho hắn, ghi: "Người coi vườn". Mỗi sáng sẽ có người ra chào.', 'We will raise a stone: "The Gardener". Someone will greet it every morning.']),
      ],
    },
    {
      title: ['Một Ký Ức', 'One Memory'],
      summary: ['Cửu Vĩ Hồ xin mỗi người một ký ức, và ai cũng đưa ký ức buồn nhất. Thanh kiếm lại cần điều ngược lại.', 'The nine-tailed fox asks for one memory and everyone gives their saddest. The sword needs the opposite.'],
      steps: [
        look(P, 'lm-ho-mieu', ['Dâng một ký ức vui tại Cửu Vĩ Hồ Miếu [E]', 'Offer a happy memory at the Fox Shrine [E]'], 'incense'),
        talk(head(2, 4), ['Kể cho trưởng thôn Hồ Vĩ', 'Tell the head of Foxtail Village'],
          ['Ngươi cho nàng ký ức vui, và nàng khóc? Nàng chưa từng được ai cho điều gì như vậy.', 'You gave her a happy memory and she cried? Nobody has ever given her such a thing.'],
          ['Nàng trả lại cho ngươi rồi, còn gói kèm thứ mà ngươi cần. Đó là Tình. Nó không nặng, chỉ ấm.', 'She gave it back, wrapped around what you need. That is Memory. It is not heavy, only warm.'],
          ['Đường tiếp theo lên Tuyết Lĩnh, qua cổng Đông. Mặc thêm áo.', 'Next is the Snow Peaks, through the eastern gate. Wear another coat.']),
      ],
      bonus: { items: [{ itemId: 'tien_thao', count: 1 }] },
    },
  ],
  snow_peaks: [
    {
      title: ['Lửa Của Người Chết', 'Fires of the Dead'],
      summary: ['Những đống lửa trên đường tuyết không do người sống nhóm. Lão Tiều Phu bảo hãy thêm củi trước khi hỏi.', 'No living hand lit the fires on the snow road. The old woodcutter says to add a log before asking.'],
      steps: [
        realm(2, ['Đạt cảnh giới Kim Đan', 'Reach the Golden Core realm']),
        talk('guide_snow_peaks', ['Gặp Lão Tiều Phu ở Tuyết Lĩnh Băng Phong', 'Meet the Old Woodcutter on the Snow Peaks'],
          ['Người mang Tĩnh và Tình mà còn sống leo tới đây, ngươi là người thứ hai. Người đầu tiên không quay về.', 'You are the second to climb here alive with Stillness and Memory. The first never came back.'],
          ['Đi sưởi đi. Lửa ở đây do các đệ tử Thanh Vân ngày xưa nhóm. Họ chết cả rồi, mà lửa vẫn chờ.', 'Go and warm yourself. Azure Cloud disciples of old lit these fires. They are all dead, and the fires still wait.']),
        practise('mechanic:suoi_am', 1, ['Sưởi bên một đống lửa cho Hàn Khí tan hết', 'Warm up at a fire until the Cold is gone']),
        talk('guide_snow_peaks', ['Trở lại gặp Lão Tiều Phu', 'Return to the Old Woodcutter'],
          ['Ngươi nghe họ hát trong lửa chưa? Họ hát tên một người. Chính là cái tên bị đục khỏi bia đấy.', 'Did you hear them singing in the flames? They sing one name, the name chiselled off your stones.'],
          ['Ta không dám nói tên đó ra. Hỏi con rồng đi, nó chẳng sợ ai.', 'I dare not say it aloud. Ask the dragon. It fears nobody.']),
      ],
    },
    {
      title: ['Con Rồng Không Chọn Phe', 'The Dragon Who Would Not Choose'],
      summary: ['Băng Long tự đóng băng để khỏi phải chọn phe trong trận chiến của trời. Có lẽ giờ nó chịu nói.', 'The dragon froze itself so as not to choose a side in the war of heaven. Perhaps it will speak now.'],
      steps: [
        look(W, 'lm-bang-long', ['Hỏi chuyện Băng Long Hóa Thạch [E]', 'Speak to the Frozen Dragon [E]'], 'incense'),
        talk('guide_snow_peaks', ['Thuật lại lời con rồng', 'Repeat the dragon’s words'],
          ['"Hắn muốn vá trời. Trời không cho. Hắn bị xé làm đôi: nửa lạnh ngồi trên núi, nửa nóng ngồi dưới đất."', '"He wanted to mend the sky. The sky refused. He was torn in two: the cold half on the mountain, the hot half under the ground."'],
          ['Vậy Ma Hoàng và Ma Đế là một người. Là đại đệ tử của tông môn ngươi. Ta giữ lửa ở đây cũng vì chờ hắn hết lạnh.', 'So the Emperor of Snow and the Emperor of Flame are one man, the first disciple of your own sect. I keep these fires hoping he will thaw.']),
      ],
    },
    {
      title: ['Trạm Cuối Của Quạ', "The Crow's Last Station"],
      summary: ['Trạm Hàn Nha giữ thư chưa gửi được suốt nghìn năm. Trong đó có một lá đề gửi tổ sư Thanh Vân.', 'Coldcrow Station has kept undelivered letters for a thousand years. One is addressed to the founder of Azure Cloud.'],
      steps: [
        talk(head(3, 1), ['Gặp trưởng trạm Hàn Nha', 'Meet the head of Coldcrow Station'],
          ['Thư gửi Thanh Vân? Có, một lá, không tem, không tên người gửi. Nhưng hôm qua có kẻ cướp mất túi thư.', 'A letter for Azure Cloud? One, with no stamp and no sender. But yesterday someone robbed the mailbag.'],
          ['Hắn nói Ma Hoàng cấm ai đọc nó. Ta đưa thư nửa đời, chưa bao giờ để mất lá nào. Xin ngươi.', 'He said the Emperor forbids anyone to read it. Half my life I have carried letters and never lost one. Please.']),
        duel(W, { village: 1 }, ['Tuyết Nha Tặc', 'The Snowcrow Bandit'], ['Đoạt lại túi thư từ Tuyết Nha Tặc', 'Take the mailbag back from the Snowcrow Bandit']),
        talk(head(3, 1), ['Mở lá thư cùng trưởng trạm', 'Open the letter with the station head'],
          ['"Sư phụ, con sai rồi. Con lạnh quá. Xin người gọi tên con một lần." ...Thư viết từ nghìn năm trước.', '"Master, I was wrong. I am so cold. Please call my name just once." ...It was written a thousand years ago.'],
          ['Không ai trả lời cả, vì thư chưa bao giờ tới nơi. Ngươi mang nó theo đi.', 'Nobody answered, because it never arrived. Take it with you.']),
      ],
    },
    {
      title: ['Hai Chiếc Ngai', 'Two Thrones'],
      summary: ['Hàn Nguyệt Tuyết Tháp nhìn thẳng tới ngai băng. Từ đó có thể thấy vì sao Ma Hoàng không bao giờ rời chỗ ngồi.', 'The Cold Moon Pagoda looks straight at the throne of ice. From there one can see why the Emperor never leaves it.'],
      steps: [
        hunt(W, 10, ['Phá vòng vây dưới chân Tuyết Tháp', 'Break the ring of guards below the pagoda']),
        look(W, 'lm-tuyet-thap', ['Nhìn về ngai băng từ Hàn Nguyệt Tuyết Tháp [E]', 'Look toward the throne from the Cold Moon Pagoda [E]']),
        talk('guide_snow_peaks', ['Kể điều đã thấy', 'Tell what you saw'],
          ['Hắn cầm một nửa cây búa rèn? Nửa kia chắc ở dưới núi lửa. Vậy là hắn vẫn muốn rèn cho xong, cả nghìn năm nay.', 'He holds half a forging hammer? The other half must lie under the volcano. So he has wanted to finish it, all these thousand years.'],
          ['Hắn không còn nghe được ai nữa. Muốn hắn nghe, phải đánh vỡ lớp băng trước đã.', 'He can no longer hear anyone. To make him listen you must first break the ice.']),
      ],
    },
    {
      title: ['Tuyết Sơn Ma Hoàng', 'Emperor of the Snow Mountain'],
      summary: ['Nửa lạnh của đại đệ tử vẫn ngồi trên ngai, tay cầm nửa cây búa. Hãy đọc cho hắn nghe lá thư của chính hắn.', 'The cold half of the first disciple sits enthroned with half a hammer. Read him his own letter.'],
      steps: [
        boss(W, ['Hạ Tuyết Sơn Ma Hoàng', 'Defeat the Snow Mountain Demon Emperor']),
        talk('guide_snow_peaks', ['Báo tin cho Lão Tiều Phu', 'Bring the news to the Old Woodcutter'],
          ['Hắn hỏi ngươi: "Sư phụ có giận không?" ...Ngươi trả lời sao? Thôi, đừng kể. Ta già rồi, dễ khóc.', 'He asked you: "Was master angry?" ...What did you say? No, do not tell me. I am old and I cry easily.'],
          ['Hắn không chết. Hắn chỉ thôi lạnh. Nửa cây búa này hắn gửi ngươi, đem xuống cho nửa kia.', 'He is not dead. He has only stopped being cold. He leaves you this half of the hammer, for his other half.']),
      ],
    },
    {
      title: ['Hơi Thở Băng', 'Breath of Ice'],
      summary: ['Hàn không phải là rét. Hàn là thứ giữ cho mọi vật khỏi vội vàng. Nó đọng trên đỉnh Thiên Trụ.', 'Cold is not frost. Cold is what keeps the world from hurrying. It gathers upon the Skybearing Spire.'],
      steps: [
        look(W, 'lm-bang-tru', ['Hứng hơi thở băng ở Thiên Trụ Băng Phong [E]', 'Catch the breath of ice at the Skybearing Spire [E]'], 'incense'),
        talk('guide_snow_peaks', ['Từ biệt Lão Tiều Phu', 'Say farewell to the Old Woodcutter'],
          ['Ba thứ rồi. Hai người trước... à không, một người trước ngươi cũng dừng ở con số ba.', 'Three of five. The one before you also stopped at three.'],
          ['Xuống Xích Diễm Hỏa Cốc đi, ở phía Đông rừng trúc. Nửa nóng của hắn không dễ khóc như nửa này đâu.', 'Go down to the Crimson Flame Valley, east of the bamboo. His hot half does not cry as easily as this one.']),
      ],
      bonus: { items: [{ itemId: 'tien_thao', count: 2 }] },
    },
  ],
  volcanic_basin: [
    {
      title: ['Bốn Mươi Năm Đếm Triều', 'Forty Years of Counting'],
      summary: ['Nham Hành Giả đếm triều dung nham từ hồi còn trẻ. Tháng này nó thở nhanh gấp đôi.', 'The Lava Walker has counted the tide since youth. This month it breathes twice as fast.'],
      steps: [
        realm(3, ['Đạt cảnh giới Nguyên Anh', 'Reach the Nascent Soul realm']),
        talk('guide_volcanic_basin', ['Gặp Nham Hành Giả ở Xích Diễm Hỏa Cốc', 'Meet the Lava Walker in the Crimson Flame Valley'],
          ['Ngươi mang hơi lạnh vào đây, dung nham vừa giật mình một cái. Nó thở nhanh lắm, như người đang giận.', 'You brought cold in with you, and the lava flinched. It breathes so fast, like someone furious.'],
          ['Lính của Ma Đế đang gom củi, gom sắt, gom cả người. Chúng định nhóm lại lò cũ.', 'The Flame Emperor’s soldiers gather wood, iron and even people. They mean to relight the old crucible.']),
        hunt(V, 10, ['Chặn quân gom củi của Ma Đế', 'Stop the Emperor’s gatherers']),
        talk('guide_volcanic_basin', ['Trở lại gặp Nham Hành Giả', 'Return to the Lava Walker'],
          ['Chậm lại được nửa nhịp rồi. Đủ để ngươi tới gần Luyện Lô mà không cháy mất lông mày.', 'It slowed by half a beat. Enough for you to approach the Crucible and keep your eyebrows.']),
      ],
    },
    {
      title: ['Lò Chưa Bao Giờ Tắt', 'The Fire That Never Went Out'],
      summary: ['Thiên Hỏa Luyện Lô đã đúc ra thanh kiếm ở sơn môn. Lửa chưa tắt vì việc chưa xong.', 'The Heavenfire Crucible forged the sword at the sect gate. Its fire never died because the work was never done.'],
      steps: [
        look(V, 'lm-luyen-lo', ['Xem xét Thiên Hỏa Luyện Lô [E]', 'Examine the Heavenfire Crucible [E]']),
        talk(head(4, 1), ['Hỏi trưởng trấn Lô Hỏa về cái đe', 'Ask the head of Furnace Town about the anvil'],
          ['Hai dấu tay trên đe? Một lớn một nhỏ. Sư phụ và đồ đệ, đánh chung một nhịp búa. Thợ rèn nhìn là biết.', 'Two handprints on the anvil? One large, one small. Master and pupil, striking in one rhythm. Any smith can see it.'],
          ['Người ta kể sư phụ buông búa trước. Ông nói: "Kiếm mà xong thì phải có người chết." Đồ đệ không nghe.', 'They say the master put down his hammer first. "If this sword is finished, someone must die." The pupil would not listen.']),
      ],
    },
    {
      title: ['Những Người Bị Bắt Đi Rèn', 'Those Taken to the Forge'],
      summary: ['Quản lò của Ma Đế bắt thợ rèn khắp vùng. Trấn Lô Hỏa đã mất mười hai người.', 'The Emperor’s forgemaster has been seizing smiths. Furnace Town alone has lost twelve.'],
      steps: [
        duel(V, { village: 1 }, ['Quản Lò Xích Tu', 'Forgemaster Redbeard'], ['Đánh bại Quản Lò Xích Tu', 'Defeat Forgemaster Redbeard']),
        talk(head(4, 1), ['Báo tin cho trưởng trấn', 'Tell the head of Furnace Town'],
          ['Đủ mười hai người, đều về cả! Có người còn cằn nhằn là bỏ dở mẻ thép.', 'All twelve, home again! One of them is grumbling about an unfinished batch of steel.'],
          ['Họ kể Ma Đế không ác với họ. Hắn chỉ hỏi đi hỏi lại: "Búa của ta đâu?" Nửa cây búa ngươi cầm, giữ cho kỹ.', 'They say the Emperor was not cruel. He only kept asking: "Where is my hammer?" Keep that half you carry safe.']),
      ],
    },
    {
      title: ['Cánh Cửa Gãy Từ Bên Kia', 'The Gate Broken From Beyond'],
      summary: ['Đoạn Thiên Môn gãy vì có thứ muốn đi ra. Thanh kiếm được rèn để khâu đúng cánh cửa này.', 'The Heaven-Severed Gate broke because something wanted out. The sword was forged to sew this very gate shut.'],
      steps: [
        look(V, 'lm-doan-mon', ['Nhìn qua Đoạn Thiên Môn [E]', 'Look through the Heaven-Severed Gate [E]']),
        look(V, 'lm-hac-dieu', ['Đọc lời nguyền trên Hắc Diệu Thần Trụ [E]', 'Read the oath on the Obsidian God-Spire [E]']),
        talk('guide_volcanic_basin', ['Kể cho Nham Hành Giả', 'Tell the Lava Walker'],
          ['Phía bên kia không phải ma quỷ? Là người, đang chạy trốn? ...Bốn mươi năm ta đếm triều cho kẻ khác chạy mà không biết.', 'Beyond it are no demons, but people, fleeing? ...For forty years I counted the tide for them and never knew.'],
          ['Vậy tổ sư khâu trời lại, nhốt họ ở ngoài. Còn đồ đệ muốn làm cho xong thanh kiếm để mở ra. Ai đúng, hả ngươi?', 'So your founder sewed the sky and shut them out, and the pupil wanted to finish the sword to open it. Which of them was right?']),
      ],
    },
    {
      title: ['Xích Viêm Ma Đế', 'Emperor of Crimson Flame'],
      summary: ['Nửa nóng của đại đệ tử không quên điều gì, và không tha thứ cho ai, trước hết là chính mình.', 'The hot half of the first disciple forgets nothing and forgives no one, himself least of all.'],
      steps: [
        boss(V, ['Hạ Xích Viêm Ma Đế', 'Defeat the Crimson Flame Demon Emperor']),
        talk('guide_volcanic_basin', ['Trở lại gặp Nham Hành Giả', 'Return to the Lava Walker'],
          ['Hai nửa cây búa vừa chạm nhau là liền lại! Rồi hắn ngồi xuống, ngủ như đứa trẻ. Ta đếm được nhịp thở của hắn.', 'The halves of the hammer touched and became one! Then he sat down and slept like a child. I could count his breaths.'],
          ['Chín mươi nhịp tim một hơi. Đúng bằng dung nham ngày xưa. Hóa ra bấy lâu nay ta đếm hơi thở của hắn.', 'Ninety heartbeats to a breath, just as the lava used to be. All this time I was counting his breathing.']),
      ],
    },
    {
      title: ['Mồi Lửa Cuối', 'The Last Ember'],
      summary: ['Hỏa không phải giận dữ. Hỏa là điều khiến người ta không chịu bỏ dở. Hãy lấy nó từ lòng Luyện Lô.', 'Fire is not rage. Fire is what will not leave a thing half done. Take it from the heart of the Crucible.'],
      steps: [
        look(V, 'lm-luyen-lo', ['Lấy mồi lửa trong Thiên Hỏa Luyện Lô [E]', 'Take the ember from the Heavenfire Crucible [E]'], 'incense'),
        talk('guide_volcanic_basin', ['Từ biệt Nham Hành Giả', 'Say farewell to the Lava Walker'],
          ['Lò tắt rồi. Lần đầu tiên trong đời ta thấy núi này có sao. Đẹp thật.', 'The furnace is out. For the first time in my life I see stars over this mountain. Lovely.'],
          ['Còn mỗi cái Tên. Lên Thái Cổ Lôi Đỉnh, cổng Bắc. Ở đó sét chỉ đánh người đứng cao nhất, nên nhớ cúi đầu.', 'Only the Name is left. Take the north gate to the Thunder Summit. Lightning there strikes whoever stands tallest, so remember to bow.']),
      ],
      bonus: { items: [{ itemId: 'tien_thao', count: 2 }, { itemId: 'huyet_tinh', count: 2 }] },
    },
  ],
  thunder_ruins: [
    {
      title: ['Người Gọi Sét', 'The Lightning Caller'],
      summary: ['Lôi Bà Bà nói sét ở đây không đánh bừa. Nó đang tìm một người, và ngươi có mùi giống người đó.', 'Granny Thunder says the lightning here is not blind. It is searching for someone, and you smell like them.'],
      steps: [
        realm(4, ['Đạt cảnh giới Hóa Thần', 'Reach the Soul Severing realm']),
        talk('guide_thunder_ruins', ['Gặp Lôi Bà Bà ở Thái Cổ Lôi Đỉnh', 'Meet Granny Thunder on the Ancient Thunder Summit'],
          ['Bốn thứ trong người ngươi kêu leng keng, ta nghe từ hôm qua. Thứ năm thì phải để trời nhìn mặt đã.', 'Those four things in you jingle so loudly I have heard them since yesterday. For the fifth, heaven must first see your face.'],
          ['Đứng cạnh Lôi Trụ, để sét rơi. Nếu nó tha cho ngươi, ta sẽ nói tiếp.', 'Stand beside a rod and let the lightning fall. If it spares you, I will say more.']),
        practise('mechanic:dan_loi', 1, ['Dẫn 1 tia Thiên Lôi vào Lôi Trụ hoặc yêu ma', 'Guide 1 bolt into a rod or a demon']),
        talk('guide_thunder_ruins', ['Trở lại gặp Lôi Bà Bà', 'Return to Granny Thunder'],
          ['Nó tha ngươi. Lại còn liếm ngươi một cái, ha! Vậy thì đi mà nhìn thanh kiếm rơi từ trời xuống.', 'It spared you. It even gave you a lick, ha! Then go and look at the sword that fell from heaven.']),
      ],
    },
    {
      title: ['Chuôi Kiếm Còn Ấm', 'The Hilt Still Warm'],
      summary: ['Trụy Thiên Thần Kiếm rơi từ trời mà chủ nhân chưa bao giờ xuống tìm. Hay là người ấy không xuống được?', 'The Fallen Godsword dropped from the sky and its owner never came for it. Or could they not come?'],
      steps: [
        look(T, 'lm-truy-kiem', ['Chạm vào chuôi Trụy Thiên Thần Kiếm [E]', 'Touch the hilt of the Fallen Godsword [E]']),
        talk(head(5, 7), ['Hỏi trưởng xóm Mộ Kiếm', 'Ask the head of Swordgrave Hamlet'],
          ['Nó giống hệt Cự Kiếm nhà ngươi phải không? Vì là một đôi. Một thanh khâu từ bên này, một thanh khâu từ bên kia.', 'It is the twin of your Greatsword, is it not? They are a pair. One sews from this side, the other from beyond.'],
          ['Người bên kia cũng có một tổ sư, cũng có một đồ đệ. Họ ném kiếm xuống đây để xin chúng ta: đừng khâu nữa.', 'They too had a founder and a disciple over there. They threw the sword down to beg us: stop sewing.']),
      ],
    },
    {
      title: ['Thôn Không Có Tiếng', 'The Soundless Village'],
      summary: ['Ở Thôn Vô Thanh, không ai dám gọi tên ai. Cứ cái tên nào được nói ra thì sét mang nó đi mất.', 'In Soundless Village nobody dares say a name. Whatever name is spoken, the lightning carries off.'],
      steps: [
        talk(head(5, 5), ['Gặp trưởng thôn Vô Thanh', 'Meet the head of Soundless Village'],
          ['Suỵt. Đừng hỏi tên ta. Yêu Vương treo hết tên người ta lên cành, cành nào nặng thì cây lớn nhanh.', 'Hush. Do not ask my name. The Demon King hangs our names on his branches. The heavier the branch, the faster he grows.'],
          ['Con chim cắt của hắn đang bay quanh đây, chuyên rình nghe trộm. Bắt được nó thì chúng ta mới dám nói to.', 'His shrike flies around here, always listening. Bring it down and we may dare to speak aloud.']),
        duel(T, { village: 5 }, ['Kẻ Cắp Tên', 'The Name Thief'], ['Đánh bại Kẻ Cắp Tên', 'Defeat the Name Thief']),
        talk(head(5, 5), ['Trở lại Thôn Vô Thanh', 'Return to Soundless Village'],
          ['Ngươi nghe không? Cả thôn đang gọi nhau! Mười hai năm rồi ta mới nghe vợ ta gọi tên ta.', 'Do you hear? The whole village is calling out! After twelve years my wife has said my name again.'],
          ['Trong túi nó có một cái tên rất cũ, cũ nghìn năm. Yêu Vương giữ tên thật của đồ đệ kia. Đó là thứ ngươi tìm.', 'In its pouch was an ancient tag, a thousand years old. The Demon King holds the disciple’s true name. That is what you seek.']),
      ],
    },
    {
      title: ['Cột Cao Hơn Người', 'Taller Than a Man'],
      summary: ['Kình Thiên Lôi Trụ được dựng để sét đánh nó thay cho người. Trên thân cột khắc tên những ai đã từng đứng ra chịu.', 'The Heavenward Pillar was raised so that lightning would strike it instead of people. It bears the names of those who once stood in its place.'],
      steps: [
        hunt(T, 12, ['Đánh tan quân Yêu Vương quanh Lôi Trụ', 'Scatter the Demon King’s host around the pillar']),
        look(T, 'lm-loi-tru', ['Đọc những cái tên trên Kình Thiên Lôi Trụ [E]', 'Read the names on the Heavenward Pillar [E]']),
        look(T, 'lm-loi-thap', ['Gióng chuông ở Phong Lôi Cổ Tháp [E]', 'Ring the bell at the Storm Pagoda [E]'], 'incense'),
        talk('guide_thunder_ruins', ['Gặp Lôi Bà Bà trước trận cuối', 'See Granny Thunder before the last battle'],
          ['Tên ta cũng ở trên đó, hàng thứ ba. Hồi trẻ ta cao lắm. Thôi, đừng nhìn ta như vậy.', 'My name is there as well, third row. I was tall in my youth. Do not look at me like that.'],
          ['Khô Mộc Yêu Vương mọc lên từ hạt giống của nỗi quên. Chặt nó đi, mọi cái tên sẽ rơi xuống như quả chín.', 'The Withered King grew from a seed of forgetting. Cut it down and every name will fall like ripe fruit.']),
      ],
    },
    {
      title: ['Khô Mộc Yêu Vương', 'The Withered Demon King'],
      summary: ['Kẻ giữ tên của muôn người chờ ở cuối vùng sấm sét. Trên cành cao nhất treo cái tên bị đục khỏi bia.', 'The keeper of countless names waits at the edge of the storm. On the highest branch hangs the name chiselled from the stones.'],
      steps: [
        boss(T, ['Hạ Khô Mộc Yêu Vương', 'Defeat the Withered Demon King']),
        talk('guide_thunder_ruins', ['Mang cái tên về cho Lôi Bà Bà', 'Bring the name to Granny Thunder'],
          ['Đọc lên đi. ..."Vân Quy". Mây trở về. Tổ sư đặt cho hắn cái tên đẹp vậy, rồi lại tự tay đục đi.', 'Read it. ..."Yun Gui". The cloud that returns. Your founder gave him so lovely a name, then chiselled it away.'],
          ['Đủ năm thứ rồi. Về nhà đi. Gọi tên hắn trước thanh kiếm, rồi quyết xem nó là kim hay là chìa khóa.', 'You have all five. Go home. Say his name before the sword, then decide whether it is a needle or a key.']),
      ],
      bonus: { items: [{ itemId: 'tien_thao', count: 3 }] },
    },
    {
      title: ['Thanh Kiếm Đã Xong', 'The Finished Sword'],
      summary: ['Tĩnh, Tình, Hàn, Hỏa, Danh. Người mà tầng thứ mười chờ đợi đã về tới chân kiếm.', 'Stillness, Memory, Cold, Fire and Name. The one the tenth tier was waiting for has come back to the sword.'],
      steps: [
        look(S, 'lm-cu-kiem', ['Gọi tên Vân Quy trước Thanh Vân Cự Kiếm [E]', 'Speak the name Yun Gui before the Greatsword [E]'], 'incense'),
        duel(S, 'lm-cu-kiem', ['Bóng Của Tổ Sư', "The Founder's Shadow"], ['Vượt qua Bóng Của Tổ Sư', "Overcome the Founder's Shadow"]),
        look(S, 'lm-kiem-thap', ['Bước lên tầng thứ mười của Kiếm Tháp [E]', 'Climb to the tenth tier of the Sword Pagoda [E]']),
        talk(ELDER, ['Gặp Trưởng Lão', 'Meet the Elder'],
          ['Vết nứt đã liền. Thanh kiếm không khâu trời nữa, cũng không xé trời. Nó mở một cánh cửa, vừa đủ cho một người đi qua, và đóng lại được.', 'The crack has closed. The sword no longer sews the sky, nor tears it. It opens a door, just wide enough for one, and the door can be shut again.'],
          ['Sáng nay có hai người lạ ngồi dưới gốc tùng uống trà với nhau, một người áo trắng, một người áo đỏ. Rồi chỉ còn một người, áo xám, cười rất hiền.', 'This morning two strangers sat under the pine drinking tea, one in white and one in red. Then there was only one, in grey, with a gentle smile.'],
          ['Người ấy nhờ ta chuyển lời: "Cảm ơn đã gọi tên ta." Ta cũng cảm ơn ngươi. Tầng thứ mười từ nay là của ngươi.', 'He asked me to tell you: "Thank you for calling my name." I thank you as well. The tenth tier is yours from this day.']),
      ],
      bonus: { pills: 10, items: [{ itemId: 'tien_thao', count: 5 }], setFlags: ['kiem_da_xong'] },
    },
  ],
};

const MAIN_XP = [180, 320, 520, 780, 1100, 1500];

export const MAIN_STORY: readonly QuestDef[] = OPEN_WORLD_REGIONS.flatMap(({ id: zoneId }, zone) =>
  BOOKS[zoneId].map((c, i): QuestDef => {
    const id = `ms_${zone + 1}_${i + 1}`;
    const last = i === BOOKS[zoneId].length - 1;
    const next = last ? (zone < OPEN_WORLD_REGIONS.length - 1 ? `ms_${zone + 2}_1` : undefined) : `ms_${zone + 1}_${i + 2}`;
    const fight = i === 4 ? 1.6 : 1;
    return {
      id,
      type: 'main',
      title: t(...c.title),
      summary: t(...c.summary),
      zoneId,
      prerequisites: [],
      objectives: c.steps.map((step, n) => step(id, n)),
      rewards: {
        xp: Math.round(MAIN_XP[zone] * fight),
        spiritStones: Math.round((90 + zone * 90) * fight),
        ...c.bonus,
        startQuest: next,
      },
    };
  })
);
export const MAIN_STORY_FIRST = MAIN_STORY[0].id;
