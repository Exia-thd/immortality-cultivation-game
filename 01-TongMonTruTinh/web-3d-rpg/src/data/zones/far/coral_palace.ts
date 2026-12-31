import { pairs, t, type FarZoneSpec } from './types';

/** The dragon king's sea floor, drained of water but not of its laws: bodies are light, air is precious. */
export const CORAL_PALACE: FarZoneSpec = {
  id: 'coral_palace',
  name: t('Long Cung San Hô', 'Coral Dragon Palace'),
  subtitle: 'Đáy Nam Hải · Cấp 18–26 · Người nhẹ như bọt · Dưỡng Khí có hạn',
  levels: [18, 26],
  realm: 'Hóa Thần',
  gridCol: 5,
  gridRow: 2,
  tier: 7,
  weather: 'rise',
  liquid: 'none',
  minimapColor: '#1c6f86',
  hazard: 'lightning_obelisk',
  mobs: ['paladin', 'mage', 'mutant'],
  miniBoss: { name: 'Tuần Hải Dạ Xoa', model: 'Demon' },
  boss: { name: 'Nghịch Lân Giao Vương', model: 'Mutant' },
  palette: {
    sky: { zenith: 0x0c4a6c, horizon: 0x3f9aa8, tint: 0.94, sunGlow: 0xa8f4f0 },
    fogDensity: 0.0024,
    light: { sun: 0xbff4f4, sunIntensity: 1.9, ambientSky: 0x7cc8dc, ambientGround: 0x3a6a78, ambient: 0.85 },
    toon: { shadowTint: 0x5a80c0, rim: 0x9af4f0 },
    terrain: { albedo: 1, ground: 0x5c9aa0, accent: 0xb07a90, cliff: 0x587a8c, meadow: 0x7ab4a8, shore: 0xc8c8a4, peak: 0xf0b4c0, road: 0xc4c8b0, riverbed: 0x2a6a80 },
    grass: { base: 0x1f7a74, tip: 0x5ad4b8, accent: 0xff8ab0 },
    foliage: { tint: 0xff7a9a, tintAmount: 0.7, snow: 0 },
    particle: 0xc8ffff,
    grade: { shadow: 0xd6ecff, highlight: 0xe8fff8, saturation: 1.14, contrast: 1.05 },
    godRays: 1,
    cloudSea: { color: 0x7cc0cc, shade: 0x2a6078 },
  },
  bladeHeight: 0.95,
  ground: 'ganges_river_pebbles',
  paving: 0xc4d8d0,
  softStep: true,
  flora: { trees: ['CommonTree_Autumn_1', 'Willow_Autumn_1'], studioTrees: ['PhQuiverTree'], studioAccents: ['CrystalCluster', 'PhShrub03', 'PhFern', 'PhShrubSorrel'], studioRocks: ['PhRock07', 'PhRockMoss02'], rocks: ['Rock_3', 'Rock_Moss_1'], hasFlowers: true, sakuraChance: 0, density: 0.7 },
  skyTree: 'PhQuiverTree',
  village: { wall: 0xe8dcd4, timber: 0x3f5f70, roof: 0xc05a7a, roofAlt: 0x3f8a9a, stone: 0x7f9aa0, cloth: 0xf0c060, window: 0x9afff0 },
  bodies: ['VrmFlowerGirl', 'VrmElderFemale', 'VrmChina'],
  prefabs: ['coral_tower', 'giant_shell', 'sea_pagoda'],
  portalColor: 0x2dd4bf,
  camp: t('Trại Bọt Biển', 'Foam Camp'),
  villages: pairs(`Phường San Hô Đỏ|Red Coral Ward
Thôn Giao Nhân|Merfolk Village
Xóm Vỏ Trai|Oystershell Hamlet
Trấn Lưu Ly|Lapis Town
Bến Hải Quỳ|Anemone Landing
Thôn Rong Biển|Kelp Village
Trại Tuần Hải|Seapatrol Camp
Làng Lệ Châu|Teardrop Pearl Village
Phường Dệt Giao Tiêu|Mersilk Ward
Thôn Cá Đèn|Lanternfish Village
Xóm Khe Tối|Darkcleft Hamlet
Trấn Trân Châu|Pearl Town
Thôn Tiếng Ốc|Conchcall Village
Trại Mỏ Neo|Anchor Camp
Làng Hải Mã|Seahorse Village
Ải Thâm Uyên|Abyss Pass`),
  steles: [
    t('Long Vương trả nước cho sa mạc, từ đó cung điện khô. Không ai cảm ơn, vì không ai biết.', 'The Dragon King gave his water to the desert, and his palace has been dry ever since. No one thanked him, for no one knew.'),
    t('Nước mắt giao nhân hóa ngọc. Vì vậy người ta tìm cách làm họ khóc.', 'The tears of merfolk turn to pearls. That is why people find ways to make them weep.'),
    t('Vảy ngược mọc dưới cổ rồng, chạm vào là chết. Kẻ phản nghịch là chiếc vảy tự xé mình ra.', 'A dragon has one reversed scale: touch it and die. The rebel is the scale that tore itself free.'),
  ],
  elder: { name: 'Quy Thừa Tướng (Trưởng Lão Nam)', title: 'Tể Tướng Long Cung', gender: 'male', model: 'VrmXianYi', greeting: 'Ở đây nhảy một bước bằng ba bước, nhưng thở thì phải đếm! Nghịch Lân Giao Vương chiếm chính điện phía Tây Nam.' },
  guide: { name: t('Giao Nhân Tiểu Châu', 'Mermaid Xiao Zhu'), title: t('Người Thổi Bong Bóng', 'Bubble Blower'), model: 'VrmFlowerGirl', height: 1.62 },
  lesson: {
    title: t('Bong Bóng Của Tiểu Châu', 'Xiao Zhu’s Bubbles'),
    summary: t('Dưới đáy biển, hơi thở là thứ quý nhất. Bong bóng khí mọc lên từ những khe đá.', 'On the sea floor nothing is worth more than breath. Air bubbles rise from clefts in the rock.'),
    goal: t('Lấy đầy Dưỡng Khí trong Bong Bóng 2 lần', 'Fill your lungs in an Air Bubble, twice'),
    signal: 'mechanic:bong_khi',
    count: 2,
    offer: t('Người trên bờ hay quên thở lắm! Mặt bạn tím rồi kìa. Vào bong bóng của mình đi, mình thổi từ sáng đó.', 'Surface people always forget to breathe! Your face is turning blue. Step into my bubbles, I have been blowing them since dawn.'),
    accept: t('Cảm ơn, ta cần nó.', 'Thank you, I need it.'),
    accepted: t('Bong bóng lớn phát sáng. Đứng trong đó tới khi phổi đầy. Người hệ Thủy thì nhịn lâu hơn.', 'The big glowing ones. Stand inside until your lungs are full. Water cultivators can hold out longer.'),
    active: t('Phổi đầy rồi hãy nhảy, nhảy ở đây vui lắm!', 'Fill up first, then jump. Jumping here is the best part!'),
    done: t('Bạn thở giống giao nhân rồi. Chỉ thiếu cái đuôi thôi.', 'You breathe like one of us. All you lack is a tail.'),
  },
  heights: [
    ['Nghịch Lân Điện (Tây Nam)', -430, 440, 74, 36, 'Dragon'],
    ['Trân Châu Đài (Đông Bắc)', 370, -350, 58, 28, 'Shrine'],
    ['Giao Tiêu Các (Tây Bắc)', -480, -300, 58, 30, 'ArchBanner'],
    ['San Hô Vương Tọa (Đông Nam)', 420, 460, 60, 32, 'MainAltar'],
    ['Hải Quỳ Viên (Đông)', 640, -200, 54, 24, 'BellStructure'],
  ],
  skyIslands: ['Thủy Tinh Phù Đảo', 'Long Châu Không Đảo', 'Ngư Tinh Đảo', 'Lam Hải Tiên Đảo'],
  landmarks: [
    { id: 'lm-san-ho-thap', name: t('Vạn Niên San Hô', 'The Elder Coral'), prefab: 'coral_tower', x: 190, z: 210 },
    { id: 'lm-cu-boi', name: t('Trân Châu Cự Bối', 'Shell of the Great Pearl'), prefab: 'giant_shell', x: -200, z: -190 },
    { id: 'lm-long-cung-thap', name: t('Long Cung Cổ Tháp', 'Pagoda of the Dragon Court'), prefab: 'sea_pagoda', x: 170, z: -620 },
  ],
  globe: { icon: '🐚', lon: 165, lat: -48, stroke: '#2dd4bf', low: [0.2, 0.5, 0.54], high: [0.78, 0.44, 0.54] },
};
