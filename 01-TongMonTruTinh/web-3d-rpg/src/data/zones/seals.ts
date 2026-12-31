import type { OpenWorldRegionId } from '../../core/openWorldGenerator';
import type { L10n } from '../../core/quest/questTypes';

const t = (vi: string, en: string): L10n => ({ vi, en });

/** What opens the sealed trials of each zone. */
export const SEAL_HINTS: Record<OpenWorldRegionId, L10n> = {
  sanctuary: t('hấp thụ Linh Mạch ở gần để dẫn linh khí tới', 'absorb the Spirit Vein nearby to lead qi here'),
  bamboo_forest: t('ẩn thân trong bụi trúc dày ở gần rồi quay lại', 'hide in the thicket nearby, then come back'),
  peach_valley: t('vượt qua Dạ Hồ Tinh ở nguyệt đàn gần đây', 'defeat the night foxes of the moon altar nearby'),
  snow_peaks: t('chịu lạnh rồi sưởi ấm hẳn bên đống lửa lớn gần đây', 'bear the cold, then warm up fully at the great fire nearby'),
  volcanic_basin: t('chờ dung nham rút xuống mức thấp nhất', 'wait until the lava ebbs to its lowest'),
  thunder_ruins: t('dẫn thiên lôi ở cột thu lôi gần đây', 'draw the thunder at the rod nearby'),
  lotus_marsh: t('tọa thiền trên Liên Đài gần đây', 'meditate on the Lotus Seat nearby'),
  maple_hills: t('lắng nghe lá rơi ở Phong Linh gần đây', 'listen to the falling leaves at the Spirit Maple nearby'),
  poison_jungle: t('để độc ngấm rồi rửa sạch ở Giải Độc Tuyền gần đây', 'let the poison in, then wash it off at the clean spring nearby'),
  desert_sea: t('đội nắng rồi giải nhiệt ở giếng cổ gần đây', 'bear the sun, then cool down at the old well nearby'),
  azure_isles: t('cưỡi Vòi Rồng gần đây lên cao', 'ride the waterspout nearby up high'),
  coral_palace: t('nín thở rồi lấy hơi ở Bong Bóng Khí gần đây', 'hold your breath, then fill your lungs at the air bubble nearby'),
  blood_sea: t('hiến máu ở Huyết Đàn gần đây', 'offer blood at the altar nearby'),
  nether_land: t('chịu âm khí rồi xua sạch ở Hồn Đăng gần đây', 'bear the Yin qi, then burn it away at the soul lamp nearby'),
  crystal_realm: t('gõ Cộng Hưởng Thạch gần đây', 'strike the resonant crystal nearby'),
  cloud_isles: t('cưỡi Phong Nhãn gần đây lên cao', 'ride the Eye of the Wind nearby up high'),
  starfall_plain: t('nhặt mảnh sao rơi, tinh đàn gần đây gọi được sao', 'take a fallen star shard; the star altar nearby can call one'),
  heaven_court: t('vượt thử thách Thiên Binh gần đây', 'pass the test of the heavenly guards nearby'),
};
