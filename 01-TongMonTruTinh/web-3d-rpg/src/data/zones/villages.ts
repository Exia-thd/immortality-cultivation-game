import type { L10n } from '../../core/quest/questTypes';
import type { OpenWorldRegionId } from '../../core/openWorldGenerator';

const v = (vi: string, en: string): L10n => ({ vi, en });

/** Eight settlements in the wilds of each zone: four on the inner ring, four on the frontier. */
export const VILLAGE_NAMES: Readonly<Record<OpenWorldRegionId, readonly L10n[]>> = {
  sanctuary: [
    v('Thôn Vọng Vân', 'Cloudwatch Village'),
    v('Bến Ngọc Khê', 'Jade Creek Landing'),
    v('Trấn Hạ Sơn', 'Foothill Town'),
    v('Xóm Tùng Âm', 'Pineshade Hamlet'),
    v('Thôn Cổ Tỉnh', 'Old Well Village'),
    v('Ải Thanh Phong', 'Clearwind Pass'),
    v('Làng Mạch Hương', 'Wheatscent Village'),
    v('Trại Lạc Hà', 'Sunset Camp'),
  ],
  bamboo_forest: [
    v('Thôn Trúc Ảnh', 'Bamboo Shadow Village'),
    v('Bến Lục Thủy', 'Greenwater Landing'),
    v('Xóm Đan Lâu', 'Basketweaver Hamlet'),
    v('Trấn Vụ Ẩn', 'Misthidden Town'),
    v('Thôn Thính Vũ', 'Listening Rain Village'),
    v('Làng Mặc Trúc', 'Inkbamboo Village'),
    v('Trại Thiên Trụ', 'Pillar Camp'),
    v('Xóm Đom Đóm', 'Firefly Hamlet'),
  ],
  peach_valley: [
    v('Thôn Đào Khê', 'Peach Brook Village'),
    v('Trấn Hồng Lạc', 'Fallen Petal Town'),
    v('Làng Tửu Hương', 'Winescent Village'),
    v('Xóm Bán Nguyệt', 'Half Moon Hamlet'),
    v('Thôn Hồ Vĩ', 'Foxtail Village'),
    v('Bến Phù Hoa', 'Driftblossom Landing'),
    v('Làng Thê Điền', 'Terrace Village'),
    v('Trại Xuân Tàn', 'Late Spring Camp'),
  ],
  snow_peaks: [
    v('Thôn Bạch Lô', 'Whitehearth Village'),
    v('Trạm Hàn Nha', 'Coldcrow Station'),
    v('Xóm Tuyết Tùng', 'Snowpine Hamlet'),
    v('Trấn Băng Kiều', 'Icebridge Town'),
    v('Làng Lang Yên', 'Wolfsmoke Village'),
    v('Thôn Cực Quang', 'Aurora Village'),
    v('Trại Đoạn Nhai', 'Brokencliff Camp'),
    v('Xóm Lửa Tàn', 'Ember Hamlet'),
  ],
  volcanic_basin: [
    v('Thôn Tro Ấm', 'Warm Ash Village'),
    v('Trấn Lô Hỏa', 'Furnace Town'),
    v('Xóm Hắc Diệu', 'Obsidian Hamlet'),
    v('Bến Nham Triều', 'Lavatide Landing'),
    v('Làng Xích Thổ', 'Redearth Village'),
    v('Trại Miệng Núi', 'Craterlip Camp'),
    v('Thôn Lưu Hoàng', 'Brimstone Village'),
    v('Xóm Than Hồng', 'Livecoal Hamlet'),
  ],
  thunder_ruins: [
    v('Thôn Dẫn Lôi', 'Stormrod Village'),
    v('Trấn Tàn Bi', 'Broken Stele Town'),
    v('Xóm Cổ Đài', 'Old Terrace Hamlet'),
    v('Trại Phong Vân', 'Windcloud Camp'),
    v('Làng Tử Điện', 'Violet Bolt Village'),
    v('Thôn Vô Thanh', 'Soundless Village'),
    v('Ải Thiên Khuyết', 'Skybreach Pass'),
    v('Xóm Mộ Kiếm', 'Swordgrave Hamlet'),
  ],
};
