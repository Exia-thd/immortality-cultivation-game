import { pairs, t, type FarZoneSpec } from './types';

/** The empty palace city of the gods: white terraces, gold roofs, and soldiers still following the last order. */
export const HEAVEN_COURT: FarZoneSpec = {
  id: 'heaven_court',
  name: t('Thiên Đình Phế Tích', 'Ruins of the Heavenly Court'),
  subtitle: 'Tận Cùng Đông Bắc · Cấp 25–36 · Ngai trống trên trời · Thiên Binh Khảo',
  levels: [25, 36],
  realm: 'Tiên Đế',
  gridCol: 5,
  gridRow: 0,
  tier: 10,
  weather: 'fall',
  liquid: 'none',
  minimapColor: '#d8b45c',
  hazard: 'lightning_obelisk',
  mobs: ['paladin', 'warrior', 'archer'],
  miniBoss: { name: 'Trấn Thiên Thần Tướng', model: 'Paladin' },
  boss: { name: 'Thiên Đế Tàn Ảnh', model: 'Demon' },
  palette: {
    sky: { zenith: 0x5a8cd8, horizon: 0xfcecc8, tint: 0.65, sunGlow: 0xffe8a0 },
    fogDensity: 0.0012,
    light: { sun: 0xfff0c4, sunIntensity: 2.6, ambientSky: 0xfff4e0, ambientGround: 0xb09c70, ambient: 0.6 },
    toon: { shadowTint: 0xa89cd0, rim: 0xffe8a8 },
    terrain: { albedo: 0.8, ground: 0xd4ccb4, accent: 0xe8dcc0, cliff: 0xbcb09c, meadow: 0xc4cc9c, shore: 0xe4dcc4, peak: 0xffffff, road: 0xe0cc98, riverbed: 0xc4d4dc },
    grass: { base: 0x9ca468, tip: 0xdcdc9c, accent: 0xffe08a },
    foliage: { tint: 0xf0cc60, tintAmount: 0.6, snow: 0 },
    particle: 0xffe9a8,
    grade: { shadow: 0xf0ecff, highlight: 0xfff8e0, saturation: 1.06, contrast: 1.03 },
    godRays: 1,
    cloudSea: { color: 0xfffaec, shade: 0xe4cc9c },
  },
  bladeHeight: 0.32,
  ground: 'stone_tiles_02',
  paving: 0xfff0d0,
  flora: { trees: ['CommonTree_Autumn_1', 'PineTree_1'], studioTrees: ['PhForestTree', 'PhFirTree'], studioAccents: ['PhShrub03', 'PhFern', 'CrystalCluster'], studioRocks: ['PhBoulder01', 'PhRock09'], rocks: ['Rock_1', 'Rock_3'], hasFlowers: true, sakuraChance: 0.1, density: 0.4 },
  skyTree: 'PhForestTree',
  village: { wall: 0xfffaf0, timber: 0xb0823c, roof: 0xe0b040, roofAlt: 0x5c9cc4, stone: 0xdcd4c0, cloth: 0xc83c3c, window: 0xfff0b0 },
  bodies: ['VrmElderFemale', 'VrmChina', 'VrmFlowerGirl'],
  prefabs: ['heaven_gate', 'heaven_pagoda', 'golden_stairway'],
  portalColor: 0xfde047,
  camp: t('Trại Nam Thiên', 'South Heaven Camp'),
  villages: pairs(`Phường Ngự Thiện|Imperial Kitchen Ward
Thôn Dao Trì|Jade Pool Village
Trại Thiên Mã|Heavenly Horse Camp
Xóm Bàn Đào|Peach Banquet Hamlet
Ải Nam Thiên|South Heaven Pass
Phường Chức Cẩm|Brocade Weavers’ Ward
Thôn Lưu Tiên|Exiled Immortal Village
Trấn Quảng Hàn|Moon Palace Town
Thôn Đánh Trống|Thunderdrum Village
Phường Ti Mệnh|Fate Clerks’ Ward
Xóm Rắc Mưa|Rainmaker Hamlet
Trại Thiên Hà|Heavenly River Camp
Thôn Lò Bát Quái|Eight Trigrams Village
Phường Bút Mực|Ink and Brush Ward
Làng Ngai Trống|Empty Throne Village
Ải Tam Thập Tam|Thirty-Third Heaven Pass`),
  steles: [
    t('Chiếu cuối cùng: đóng cổng, giữ hàng ngũ, chờ trẫm về. Không ghi ngày.', 'The last edict: close the gates, hold the line, await Our return. It bears no date.'),
    t('Trời không sụp. Trời chỉ bị bỏ lại, như một căn nhà cũ người ta định quay về dọn.', 'Heaven did not fall. It was merely left behind, like an old house one means to come back and clean.'),
    t('Kẻ lên tới đây thường hỏi ngai ở đâu. Chưa ai hỏi chổi ở đâu.', 'Those who climb this high ask where the throne is. No one has yet asked for the broom.'),
  ],
  elder: { name: 'Ti Mệnh Tinh Quân (Trưởng Lão Nữ)', title: 'Người Giữ Sổ Mệnh', gender: 'female', model: 'VrmElderFemale', greeting: 'Sổ mệnh trống trơn từ ngày họ đi, nên ta không biết ngươi sẽ thắng hay thua. Thiên Đế Tàn Ảnh ngồi ở điện Đông Bắc.' },
  guide: { name: t('Thiên Binh Già', 'The Old Heavenly Soldier'), title: t('Lính Gác Quên Đổi Ca', 'Guard Never Relieved'), model: 'VrmChina', height: 1.8 },
  lesson: {
    title: t('Đổi Ca Gác', 'Relief of the Guard'),
    summary: t('Thiên binh vẫn canh Thiên Lệnh Đài. Chỉ kẻ thắng họ mới có quyền cho họ nghỉ.', 'The heavenly guard still holds the edict altars. Only one who defeats them may send them to rest.'),
    goal: t('Vượt qua Thiên Binh Khảo tại 1 Thiên Lệnh Đài [E]', 'Pass the Trial of the Guard at 1 Edict Altar [E]'),
    signal: 'mechanic:thien_binh',
    count: 1,
    offer: t('Ngươi tới đổi ca cho ta à? ...Không phải sao. Ba nghìn năm rồi, ta cứ hỏi vậy mỗi lần có người tới.', 'Have you come to relieve me? ...No? Three thousand years, and I ask everyone who comes.'),
    accept: t('Để ta đổi ca cho các ngươi.', 'I will relieve you all.'),
    accepted: t('Vậy phải theo quân luật: tới Thiên Lệnh Đài, đọc lệnh, đánh thắng tổ gác. Thắng rồi họ mới được ngủ.', 'Then by the rules of the army: go to an edict altar, read the order, defeat the watch. Only then may they sleep.'),
    active: t('Đài có lệnh kỳ vàng. Đừng nương tay, họ sẽ tủi thân.', 'Look for the golden banner. Do not hold back, it would shame them.'),
    done: t('Tổ ba đã ngủ rồi. Nghe không? Họ ngáy. Ba nghìn năm mới có tiếng ngáy trên trời.', 'The third watch is asleep. Do you hear? They snore. The first snores in heaven for three thousand years.'),
  },
  heights: [
    ['Lăng Tiêu Bảo Điện (Đông Bắc)', 440, -440, 78, 44, 'Dragon'],
    ['Dao Trì Tiên Đài (Tây Bắc)', -395, -335, 60, 36, 'Shrine'],
    ['Đấu Mẫu Cung (Đông Nam)', 470, 340, 60, 34, 'BellStructure'],
    ['Trảm Tiên Đài (Tây Nam)', -390, 430, 60, 38, 'MainAltar'],
    ['Quảng Hàn Cung (Tây)', -650, -170, 54, 30, 'ArchBanner'],
  ],
  skyIslands: ['Đâu Suất Phù Đảo', 'Ly Hận Không Đảo', 'Thái Hư Đảo', 'Cửu Tiêu Tiên Đảo', 'Tam Thanh Đảo'],
  landmarks: [
    { id: 'lm-nam-thien-mon', name: t('Nam Thiên Môn', 'South Gate of Heaven'), prefab: 'heaven_gate', x: 190, z: 200 },
    { id: 'lm-thong-thien-thap', name: t('Thông Thiên Bảo Tháp', 'Pagoda to the Highest Heaven'), prefab: 'heaven_pagoda', x: -190, z: -190 },
    { id: 'lm-dang-thien-the', name: t('Đăng Thiên Thê', 'The Last Stairway'), prefab: 'golden_stairway', x: 170, z: -640 },
  ],
  globe: { icon: '👑', lon: 160, lat: 26, stroke: '#fde047', low: [0.76, 0.68, 0.44], high: [0.98, 0.93, 0.78] },
};
