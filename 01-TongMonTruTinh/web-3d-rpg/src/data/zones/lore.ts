import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import { perFarZone } from './far';
import type { L10n } from '../../core/quest/questTypes';

const t = (vi: string, en: string): L10n => ({ vi, en });

/** Three steles per zone, read in the order they appear in the zone layout. */
export const STELE_LORE: Readonly<Record<OpenWorldRegionId, readonly [L10n, L10n, L10n]>> = {
  sanctuary: [
    t('Ngày khai sơn, tổ sư cắm một thanh kiếm xuống đất. Kiếm uống linh mạch, nghìn năm sau cao hơn cả núi.', 'On the founding day our ancestor drove a sword into the earth. It drank from the spirit veins and in a thousand years outgrew the mountain.'),
    t('Ai hỏi vì sao Kiếm Tháp có chín tầng: tầng thứ mười dành cho người còn chưa tới.', 'If you ask why the Sword Pagoda has nine tiers: the tenth is for someone who has not come yet.'),
    t('Bí Cảnh không phải nhà tù của yêu ma. Nó là vết sẹo của trời, và chúng ta chỉ canh cho nó khỏi rách thêm.', 'The Secret Realm is no prison for demons. It is a scar in the sky, and we only keep it from tearing further.'),
  ],
  bamboo_forest: [
    t('Trúc không nở hoa. Khi trúc nở hoa, cả rừng sẽ chết. Đêm Ma Tướng tới, hoa nở trắng núi.', 'Bamboo does not flower. When it does, the whole forest dies. The night the Demon General came, the hills were white with blossom.'),
    t('Kiếm sư dạy: tiếng động đầu tiên trong rừng là của kẻ sẽ thua.', 'The swordmaster taught: the first sound in the forest belongs to the one who will lose.'),
    t('Chuông chìm dưới đất vẫn kêu mỗi khi có người nói dối bên cạnh. Đã lâu lắm chưa ai nghe nó im.', 'The sunken bell still rings whenever someone lies beside it. It has been long since anyone heard it silent.'),
  ],
  peach_valley: [
    t('Hồ ly chín đuôi không ăn tim người. Nàng chỉ xin mỗi người một ký ức, và ai cũng đưa ký ức buồn nhất.', 'The nine-tailed fox does not eat hearts. She asks each visitor for one memory, and everyone gives their saddest.'),
    t('Cây đào tổ có hai bóng: một ban ngày, một ban đêm. Đừng đứng vào chỗ hai bóng chồng nhau.', 'The first peach tree casts two shadows, one by day and one by night. Do not stand where they overlap.'),
    t('Hầu Vương từng là người giữ vườn. Ba trăm năm canh hoa cho kẻ khác ngắm, rồi một hôm nó không canh nữa.', 'The Monkey King was once the gardener. Three hundred years guarding blossoms for others to admire, until one day it stopped guarding.'),
  ],
  snow_peaks: [
    t('Lửa trại trên đường này do người chết nhóm. Hãy thêm một khúc củi trước khi đi.', 'The fires on this road were lit by the dead. Add a log before you leave.'),
    t('Băng long không chết rét. Nó tự đóng băng để khỏi phải chọn phe trong trận chiến của trời.', 'The dragon did not freeze to death. It froze itself so as not to choose a side in heaven’s war.'),
    t('Ma Hoàng ngồi trên ngai băng vì ngai lửa đã có người ngồi. Cả hai từng là một.', 'The Demon Emperor sits on the throne of ice because the throne of fire is taken. The two were once one.'),
  ],
  volcanic_basin: [
    t('Dung nham thở. Chín mươi nhịp tim của người bình tĩnh là một hơi của nó.', 'The lava breathes. Ninety heartbeats of a calm man make one of its breaths.'),
    t('Lò luyện này đúc ra thanh kiếm ở sơn môn. Lửa chưa bao giờ tắt vì kiếm vẫn chưa xong.', 'This crucible forged the sword at the sect gate. The fire never went out because the sword is not finished.'),
    t('Đoạn Thiên Môn gãy từ phía bên kia. Thứ đẩy nó không muốn vào, mà muốn ra.', 'The Heaven-Severed Gate broke from the far side. Whatever pushed did not want in. It wanted out.'),
  ],
  thunder_ruins: [
    t('Sét không trừng phạt kẻ ác. Sét đánh kẻ đứng cao nhất. Vì vậy hãy xây cột cao hơn mình.', 'Lightning does not punish the wicked. It strikes whoever stands tallest. So build pillars taller than yourself.'),
    t('Thần kiếm rơi từ trời, chuôi vẫn còn ấm. Người cầm nó chưa bao giờ xuống tìm.', 'The godsword fell from heaven with its hilt still warm. Its owner never came down to look for it.'),
    t('Chín nghìn chín trăm chín mươi chín tầng, và tầng cuối là một cánh cửa mở ra chính bãi đất này.', 'Nine thousand nine hundred and ninety-nine floors, and the last is a door that opens onto this very field.'),
  ],
  ...perFarZone((z) => z.steles),
};

export function steleDialogueId(zoneId: OpenWorldRegionId, index: number): string {
  return `stele_${zoneId}_${index}`;
}
