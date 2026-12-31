import { pairs, t, type FarZoneSpec } from './types';

/** An ocean of sand: wells by day, stars by night. */
export const DESERT_SEA: FarZoneSpec = {
  id: 'desert_sea',
  name: t('Hãn Hải Sa Mạc', 'Sea of Sand'),
  subtitle: 'Đông Nam Hoang Mạc · Cấp 14–24 · Biển cát, ốc đảo · Nắng Thiêu ban ngày',
  levels: [14, 24],
  realm: 'Nguyên Anh',
  gridCol: 3,
  gridRow: 2,
  tier: 6,
  weather: 'float',
  liquid: 'water',
  liquidTint: { deep: 0x0a4a5a, shallow: 0x3cb4b4, accent: 0xfff4d8 },
  minimapColor: '#c79a4e',
  hazard: 'flame_vent',
  mobs: ['rogue', 'archer', 'warrior'],
  miniBoss: { name: 'Sa Phỉ Thống Lĩnh', model: 'Warrok' },
  boss: { name: 'Hoàng Sa Cổ Đế', model: 'SkeletonZombie' },
  palette: {
    sky: { zenith: 0x4a90cc, horizon: 0xf0d8a8, tint: 0.6, sunGlow: 0xffe0a0 },
    fogDensity: 0.0013,
    light: { sun: 0xffeac0, sunIntensity: 2.7, ambientSky: 0xf4e6cc, ambientGround: 0xa88048, ambient: 0.6 },
    toon: { shadowTint: 0xb490a0, rim: 0xffe0a8 },
    terrain: { albedo: 0.86, ground: 0xd8ac62, accent: 0xc08e54, cliff: 0xa8724a, meadow: 0xe0b870, shore: 0xb8b070, peak: 0xf2d8a4, road: 0xb08c5c, riverbed: 0x4a9a94 },
    grass: { base: 0xa88a44, tip: 0xdcc070, accent: 0x9ab458 },
    foliage: { tint: 0x9aa84a, tintAmount: 0.3, snow: 0 },
    particle: 0xf6d796,
    grade: { shadow: 0xf2e6ff, highlight: 0xfff2d0, saturation: 1.08, contrast: 1.06 },
    godRays: 0,
    cloudSea: { color: 0xf6e0b8, shade: 0xcfa474 },
  },
  bladeHeight: 0.32,
  ground: 'aerial_grass_rock',
  paving: 0xe0c090,
  softStep: true,
  flora: { trees: ['CommonTree_Dead_1'], studioTrees: ['PhQuiverTree'], studioAccents: ['PhDeadTrunk', 'PhShrub02'], studioRocks: ['PhRock07', 'PhRock09'], rocks: ['Rock_1', 'Rock_3'], hasFlowers: false, sakuraChance: 0, density: 0.24 },
  skyTree: 'PhQuiverTree',
  village: { wall: 0xe2c08c, timber: 0x6b4526, roof: 0xb07a44, roofAlt: 0x9c5a34, stone: 0xb89a70, cloth: 0x2f8a94, window: 0xffcc7a },
  bodies: ['VrmChina', 'VrmXianYi', 'VrmFlowerGirl'],
  prefabs: ['sand_ziggurat', 'stone_colossus', 'fallen_sword'],
  portalColor: 0xfbbf24,
  camp: t('Trại Lạc Đà', 'Caravan Camp'),
  villages: pairs(`Ốc Đảo Nguyệt Nha|Crescent Moon Oasis
Trấn Cát Vàng|Goldsand Town
Trạm Chuông Lạc Đà|Camelbell Station
Thôn Giếng Cổ|Ancient Well Village
Ải Ngọc Môn|Jade Gate Pass
Trại Gió Cát|Windsand Camp
Chợ Tơ Lụa|Silk Market
Thôn Bóng Râm|Shade Village
Thành Lâu Lan|Loulan City
Ốc Đảo Chà Là|Date Palm Oasis
Trạm Sao Hôm|Evening Star Station
Thôn Xương Khô|Drybone Village
Trại Diều Hâu|Kite Hawk Camp
Ốc Đảo Lệ Tiên|Fairytear Oasis
Trấn Mặt Trời|Sun Town
Ải Không Người|No Man’s Pass`),
  steles: [
    t('Đây từng là đáy biển. Vua Lâu Lan xin trời một ngày không mưa để làm lễ cưới. Trời nghe nhầm thành mãi mãi.', 'This was once a sea floor. The King of Loulan begged heaven for one day without rain, for a wedding. Heaven misheard it as forever.'),
    t('Cát nhớ mọi dấu chân, chỉ là nó không chịu kể theo thứ tự.', 'The sand remembers every footprint. It just refuses to tell them in order.'),
    t('Đi ban ngày thì khát, đi ban đêm thì lạc. Người khôn đi lúc hoàng hôn.', 'Travel by day and you thirst, by night and you stray. The wise set out at dusk.'),
  ],
  elder: { name: 'Sa Hải Lữ Vương (Trưởng Lão Nam)', title: 'Chủ Đoàn Lạc Đà', gender: 'male', model: 'VrmChina', greeting: 'Nắng ở đây ăn cả chân khí. Nhớ chỗ có giếng! Hoàng Sa Cổ Đế nằm trong lăng Tây Bắc, đừng gọi tên ông ta.' },
  guide: { name: t('Lạc Đà Lão Hán', 'Old Camel Man'), title: t('Người Tìm Giếng', 'Well Finder'), model: 'VrmXianYi', height: 1.74 },
  lesson: {
    title: t('Đường Của Những Cái Giếng', 'The Road of Wells'),
    summary: t('Ban ngày nắng rút cạn chân khí. Giếng cổ là sự sống.', 'By day the sun drains your qi. The old wells are life itself.'),
    goal: t('Giải Nắng Thiêu ở Giếng Cổ 2 lần', 'Cool down at an Ancient Well, twice'),
    signal: 'mechanic:gieng_co',
    count: 2,
    offer: t('Môi ngươi nứt rồi kìa. Lạc đà của ta còn khôn hơn: nó đi từ giếng này sang giếng kia, không bao giờ đi thẳng.', 'Your lips are cracked. My camel is wiser than you: it walks from well to well and never in a straight line.'),
    accept: t('Chỉ ta đường tới giếng.', 'Show me the wells.'),
    accepted: t('Giếng có vòng đá và ánh nước xanh. Đứng cạnh tới khi mát hẳn. Còn nếu vội, chờ mặt trời lặn hãy đi.', 'Look for a ring of stone and blue light. Stay until you are cool. Or wait for the sun to set.'),
    active: t('Đêm xuống thì nắng không còn cắn. Nhưng thứ khác thì có.', 'At night the sun no longer bites. Other things do.'),
    done: t('Ngươi đi đường như một con lạc đà rồi. Đó là lời khen.', 'You travel like a camel now. That is praise.'),
  },
  heights: [
    ['Cổ Đế Hoàng Lăng (Tây Bắc)', -460, -420, 74, 34, 'MainAltar'],
    ['Thái Dương Đài (Đông Bắc)', 380, -300, 58, 28, 'BellStructure'],
    ['Sa Khâu Vọng Các (Tây Nam)', -350, 340, 58, 25, 'ArchBanner'],
    ['Hỏa Vân Thạch Lâm (Đông Nam)', 520, 420, 60, 31, 'Dragon'],
    ['Lâu Lan Di Chỉ (Nam)', 150, 600, 54, 20, 'Shrine'],
  ],
  skyIslands: ['Sa Nguyệt Phù Đảo', 'Hải Thị Không Đảo', 'Kim Ô Tiên Đảo', 'Lưu Sa Đảo'],
  landmarks: [
    { id: 'lm-kim-tu-thap', name: t('Lâu Lan Kim Đài', 'Golden Steps of Loulan'), prefab: 'sand_ziggurat', x: 200, z: 190 },
    { id: 'lm-thach-nhan', name: t('Người Đá Gác Sa Mạc', 'Stone Watcher of the Desert'), prefab: 'stone_colossus', x: -200, z: -170 },
    { id: 'lm-hoang-sa-kiem', name: t('Hoàng Sa Tàn Kiếm', 'Broken Sword in the Sand'), prefab: 'fallen_sword', x: 640, z: -110 },
  ],
  globe: { icon: '🏜️', lon: 81, lat: -48, stroke: '#fbbf24', low: [0.72, 0.52, 0.26], high: [0.86, 0.68, 0.4] },
};
