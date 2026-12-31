import { pairs, t, type FarZoneSpec } from './types';

/** Green islands on a shallow turquoise sea, joined by causeways and waterspouts. */
export const AZURE_ISLES: FarZoneSpec = {
  id: 'azure_isles',
  name: t('Bích Hải Quần Đảo', 'Azure Sea Isles'),
  subtitle: 'Nam Hải · Cấp 16–25 · Nghìn hòn đảo · Vòi Rồng nâng người',
  levels: [16, 25],
  realm: 'Nguyên Anh → Hóa Thần',
  gridCol: 4,
  gridRow: 2,
  tier: 6,
  weather: 'float',
  liquid: 'water',
  liquidTint: { deep: 0x064a6e, shallow: 0x2fc0c4, accent: 0xffffff },
  minimapColor: '#1f8fa8',
  hazard: 'frost_mire',
  mobs: ['rogue', 'ninja', 'paladin'],
  miniBoss: { name: 'Hải Tặc Đầu Lĩnh', model: 'Brute' },
  boss: { name: 'Cuồng Lan Hải Hầu', model: 'Maw' },
  palette: {
    sky: { zenith: 0x2a86d4, horizon: 0xcdeaf2, tint: 0.55, sunGlow: 0xfff6d4 },
    fogDensity: 0.0011,
    light: { sun: 0xfffaea, sunIntensity: 2.6, ambientSky: 0xd8f0fc, ambientGround: 0x6f8a68, ambient: 0.6 },
    toon: { shadowTint: 0x86a4d8, rim: 0xe8fbff },
    terrain: { albedo: 0.78, ground: 0x4f9a4c, accent: 0xb8b08c, cliff: 0x8a8a80, meadow: 0x74b050, shore: 0xdcc68e, peak: 0xf0f8f0, road: 0xd2be90, riverbed: 0x4fc0b8 },
    grass: { base: 0x4a8a34, tip: 0x9cc850, accent: 0xf2e48c },
    foliage: { tint: 0x6cc048, tintAmount: 0.25, snow: 0 },
    particle: 0xe0fbff,
    grade: { shadow: 0xe6f6ff, highlight: 0xfffdec, saturation: 1.16, contrast: 1.04 },
    godRays: 0.3,
    cloudSea: { color: 0xffffff, shade: 0xa8d0e4 },
  },
  bladeHeight: 0.46,
  ground: 'aerial_grass_rock',
  paving: 0xeadfc2,
  flora: { trees: ['CommonTree_1', 'Willow_1'], studioTrees: ['PhForestTree', 'PhQuiverTree'], studioAccents: ['PhFern', 'PhShrub02', 'PhShrub03'], studioRocks: ['PhBoulder01', 'PhRock07'], rocks: ['Rock_1', 'Rock_3'], hasFlowers: true, sakuraChance: 0.04, density: 0.8 },
  skyTree: 'PhQuiverTree',
  village: { wall: 0xf4ecd8, timber: 0x5a4a3c, roof: 0x2f7f9a, roofAlt: 0x3f8f7f, stone: 0xa8a290, cloth: 0xe0683c, window: 0xffe0a0 },
  bodies: ['VrmXianYi', 'VrmFlowerGirl', 'VrmChina'],
  prefabs: ['ship_wreck', 'sea_pagoda', 'beacon_tower'],
  portalColor: 0x22d3ee,
  camp: t('Trại Bãi Ngọc', 'Pearl Beach Camp'),
  villages: pairs(`Làng Chài Hải Âu|Seagull Fishing Village
Đảo Ngọc Trai|Pearl Island
Bến Buồm Trắng|Whitesail Landing
Xóm Sóng Vỗ|Wavebreak Hamlet
Cảng Thương Hải|Merchant Harbour
Đảo Rùa Già|Old Turtle Island
Làng Muối Trắng|White Salt Village
Bến Gió Mùa|Monsoon Landing
Đảo Cọ Xanh|Green Palm Island
Làng Lưới Vá|Mended Net Village
Trấn Vọng Hải|Seawatch Town
Đảo Vỏ Ốc|Conch Island
Bến Cá Chuồn|Flying Fish Landing
Xóm Đèn Biển|Lighthouse Hamlet
Đảo Cướp Hối Lỗi|Repentant Pirate Island
Làng Tận Bờ|Last Shore Village`),
  steles: [
    t('Biển này không sâu, chỉ rộng. Người ta chết đuối ở đây vì tưởng mình có thể đứng.', 'This sea is not deep, only wide. People drown here because they believe they can stand.'),
    t('Mỗi hòn đảo là một chữ trong bức thư rồng viết cho trời. Chưa ai đọc được trọn câu.', 'Every island is one character in a letter the dragon wrote to heaven. No one has read a whole sentence.'),
    t('Thuyền trưởng cuối cùng khắc: ta không tìm thấy bờ bên kia, nhưng ta tìm thấy lý do để đi.', 'The last captain carved: I never found the far shore, but I found a reason to sail.'),
  ],
  elder: { name: 'Hải Đường Tiên Tử (Trưởng Lão Nữ)', title: 'Người Giữ Hải Đăng', gender: 'female', model: 'VrmElderFemale', greeting: 'Giữ [Shift] mà lướt trên mặt nước, đừng bơi khi có hải tặc. Cuồng Lan Hải Hầu chiếm đỉnh Đông Bắc rồi!' },
  guide: { name: t('Thuyền Trưởng Một Mắt', 'One-Eyed Captain'), title: t('Kẻ Cưỡi Vòi Rồng', 'Waterspout Rider'), model: 'VrmChina', height: 1.8 },
  lesson: {
    title: t('Cưỡi Vòi Rồng', 'Riding the Spout'),
    summary: t('Vòi Rồng hất người lên trời. Biết cưỡi thì đảo nào cũng gần.', 'A waterspout hurls you skyward. Learn to ride one and every island is near.'),
    goal: t('Để Vòi Rồng nâng lên trời 2 lần', 'Let a waterspout lift you, twice'),
    signal: 'mechanic:voi_rong',
    count: 2,
    offer: t('Thuyền ta chìm rồi, nhưng ta vẫn ra khơi mỗi ngày. Bằng cách nào? Bước vào vòi rồng, rồi đừng la.', 'My ship is at the bottom, yet I sail every day. How? Step into a waterspout, and try not to scream.'),
    accept: t('Nghe điên đấy. Ta thích.', 'That sounds mad. I like it.'),
    accepted: t('Nó hất ngươi lên thì giữ [Space] mà lượn. Lên cao rồi muốn sang đảo nào cũng được.', 'When it throws you, hold [Space] to glide. From up there every island is yours.'),
    active: t('Cột nước xoáy sáng xanh ấy. Cứ bước thẳng vào giữa.', 'The spinning column of blue light. Walk right into the middle.'),
    done: t('Ha! Không la tiếng nào. Ngươi làm thủy thủ được đấy.', 'Ha! Not one scream. You would make a sailor.'),
  },
  heights: [
    ['Cuồng Lan Nhai (Đông Bắc)', 410, -460, 72, 30, 'Dragon'],
    ['Vọng Triều Đài (Tây Bắc)', -390, -310, 58, 24, 'BellStructure'],
    ['Long Tu Đảo (Đông Nam)', 560, 230, 56, 22, 'Shrine'],
    ['Hải Tặc Trại (Tây Nam)', -470, 430, 58, 26, 'ArchBanner'],
    ['Bích Ba Đình (Nam)', 190, 540, 54, 18, 'Shrine'],
  ],
  skyIslands: ['Hải Âu Phù Đảo', 'Triều Sinh Không Đảo', 'Phi Ngư Đảo', 'Vân Phàm Tiên Đảo'],
  landmarks: [
    { id: 'lm-co-thuyen', name: t('Trầm Uyên Cổ Thuyền', 'Ship of the Deep'), prefab: 'ship_wreck', x: -180, z: 230 },
    { id: 'lm-hai-thap', name: t('Trấn Hải Tháp', 'Sea-Calming Pagoda'), prefab: 'sea_pagoda', x: 200, z: -230 },
    { id: 'lm-hai-dang', name: t('Vạn Lý Hải Đăng', 'Ten-Thousand-Mile Beacon'), prefab: 'beacon_tower', x: -640, z: -110 },
  ],
  globe: { icon: '🏝️', lon: 123, lat: -50, stroke: '#22d3ee', low: [0.24, 0.56, 0.34], high: [0.62, 0.7, 0.44] },
};
