import { pairs, t, type FarZoneSpec } from './types';

/** Lily ponds and dikes south of the sect: the gentlest of the far lands. */
export const LOTUS_MARSH: FarZoneSpec = {
  id: 'lotus_marsh',
  name: t('Liên Hoa Đại Trạch', 'Lotus Marsh'),
  subtitle: 'Nam Thanh Vân · Cấp 2–21 · Ngàn đầm sen · Liên Đài hộ thể',
  levels: [2, 21],
  realm: 'Luyện Khí → Trúc Cơ',
  gridCol: 0,
  gridRow: 2,
  tier: 2,
  weather: 'float',
  liquid: 'water',
  liquidTint: { deep: 0x0d3b33, shallow: 0x3f9a78, accent: 0xf4fff2 },
  minimapColor: '#3f8f6b',
  hazard: 'frost_mire',
  mobs: ['goblin', 'archer', 'parasite'],
  miniBoss: { name: 'Đầm Sen Thủ Vệ', model: 'Brute' },
  boss: { name: 'Vạn Niên Nê Yêu', model: 'Maw' },
  palette: {
    sky: { zenith: 0x5aa6c8, horizon: 0xdcecdc, tint: 0.5, sunGlow: 0xfff0c8 },
    fogDensity: 0.0017,
    light: { sun: 0xfff3d8, sunIntensity: 2.2, ambientSky: 0xe0f3ec, ambientGround: 0x5a7348, ambient: 0.62 },
    toon: { shadowTint: 0x8fa8c4, rim: 0xfff0d0 },
    terrain: { albedo: 0.88, ground: 0x5a9450, accent: 0xa8b088, cliff: 0x7b8272, meadow: 0x84ac58, shore: 0x8f9a5e, peak: 0xeaf5e6, road: 0xb5a57c, riverbed: 0x3f7a62 },
    grass: { base: 0x5a8238, tip: 0xa8c862, accent: 0xf4b6cf },
    foliage: { tint: 0x8fc05a, tintAmount: 0.2, snow: 0 },
    particle: 0xffc4dc,
    grade: { shadow: 0xeafaf2, highlight: 0xfffbe8, saturation: 1.1, contrast: 1.03 },
    godRays: 0.6,
    cloudSea: { color: 0xf5fff8, shade: 0xb2d2c2 },
  },
  bladeHeight: 0.72,
  ground: 'forest_ground_04',
  paving: 0xcfd2b8,
  flora: { trees: ['Willow_1', 'CommonTree_1'], studioTrees: ['PhForestTree'], studioAccents: ['PhFern', 'PhShrub02', 'PhShrub03', 'PhMoss'], studioRocks: ['PhRockMoss01', 'PhRockMoss02'], rocks: ['Rock_Moss_1', 'Rock_Moss_3'], hasFlowers: true, sakuraChance: 0.05, density: 0.8 },
  skyTree: 'PhForestTree',
  village: { wall: 0xece4cc, timber: 0x6a4a30, roof: 0x4f7f62, roofAlt: 0x7f8f5a, stone: 0x8d9080, cloth: 0xd77f9f, window: 0xffdc9a },
  bodies: ['VrmFlowerGirl', 'VrmXianYi', 'VrmElderFemale'],
  prefabs: ['giant_lotus', 'jade_pagoda', 'sunken_bell'],
  portalColor: 0xf9a8d4,
  camp: t('Trại Bến Sen', 'Lotus Landing Camp'),
  villages: pairs(`Thôn Ngó Sen|Lotusroot Village
Bến Hoa Đăng|Lantern Landing
Xóm Cò Trắng|White Egret Hamlet
Làng Đài Các|Lilypad Village
Thôn Thủy Vân|Watercloud Village
Trại Lưới Bạc|Silver Net Camp
Ải Lau Sậy|Reed Pass
Bến Sương Mai|Morning Dew Landing
Thôn Tịnh Đế|Twin Bloom Village
Xóm Đò Chiều|Evening Ferry Hamlet
Làng Hạt Sen|Lotus Seed Village
Trấn Nghìn Đầm|Thousand Ponds Town
Thôn Bèo Trôi|Driftweed Village
Bến Tận Thủy|Water’s End Landing
Xóm Ếch Kêu|Frogsong Hamlet
Làng Mưa Lá|Leafrain Village`),
  steles: [
    t('Sen mọc từ bùn mà không oán bùn. Kẻ tu hành hay quên nửa sau của câu này.', 'The lotus grows from mud and bears it no grudge. Cultivators tend to forget the second half.'),
    t('Nơi đây từng là hồ của Thanh Vân. Tổ sư khâu trời, đường chỉ kéo căng, hồ trôi đi mất. Dân trong hồ vẫn chờ có người sang hỏi thăm.', 'This was once the lake of Azure Cloud. When the founder sewed the sky the thread pulled tight and the lake slipped away. Its people still wait for someone to ask after them.'),
    t('Mỗi bông sen lớn là một người đã ngồi thiền quá lâu. Ngồi xuống cạnh họ, đừng gọi dậy.', 'Every great lotus is someone who meditated too long. Sit beside them. Do not wake them.'),
  ],
  elder: { name: 'Hà Tiên Cô (Trưởng Lão Nữ)', title: 'Người Giữ Ngàn Đầm', gender: 'female', model: 'VrmElderFemale', greeting: 'Đi trên bờ ruộng cho khô chân. Vạn Niên Nê Yêu ngủ ở gò Tây Nam, đừng để nó kéo ngươi xuống bùn!' },
  guide: { name: t('Chèo Đò A Liên', 'Ferrygirl A Lian'), title: t('Người Đưa Đò', 'Marsh Ferrygirl'), model: 'VrmFlowerGirl', height: 1.62 },
  lesson: {
    title: t('Ngồi Trên Đài Sen', 'A Seat on the Lotus'),
    summary: t('Những đài sen lớn biết chữa lành cho người chịu ngồi yên.', 'The great lotus seats heal anyone willing to sit still.'),
    goal: t('Tọa thiền trên 2 Liên Đài [E]', 'Meditate on 2 Lotus Seats [E]'),
    signal: 'mechanic:lien_dai',
    count: 2,
    offer: t('Khách đi đò hay vội. Vội thì ngã xuống nước. Ngươi thử ngồi lên đài sen một lát xem, vết thương sẽ tự khép.', 'My passengers are always in a hurry, and people in a hurry fall in. Sit on a lotus seat for a moment and your wounds will close.'),
    accept: t('Ta ngồi thử.', 'I will try.'),
    accepted: t('Đài nào còn sáng là còn linh khí. Ngồi xong, da ngươi cứng như lá sen, nước đổ không dính.', 'A glowing seat still holds qi. Afterwards blows will roll off you like water off a leaf.'),
    active: t('Có một đài sen ngay gần trại. Nó sáng màu hồng.', 'There is a seat close to the camp. It glows pink.'),
    done: t('Đấy, có mất gì đâu. Ai chịu ngồi yên thì đầm này nuôi.', 'See, it cost you nothing. The marsh looks after those who can sit still.'),
  },
  heights: [
    ['Nê Yêu Cổ Khâu (Tây Nam)', -440, 390, 70, 25, 'MainAltar'],
    ['Liên Tâm Đài (Đông Bắc)', 320, -300, 58, 21, 'Shrine'],
    ['Thính Vũ Các (Đông Nam)', 500, 270, 56, 19, 'ArchBanner'],
    ['Bạch Lộ Cương (Tây Bắc)', -330, -430, 56, 23, 'BellStructure'],
    ['Ngư Ca Đình (Nam)', 170, 570, 54, 17, 'Shrine'],
  ],
  skyIslands: ['Liên Diệp Phù Đảo', 'Thủy Nguyệt Không Đảo', 'Bạch Lộ Tiên Đảo', 'Hà Hương Đảo'],
  landmarks: [
    { id: 'lm-lien-vuong', name: t('Vạn Niên Liên Vương', 'The Lotus King'), prefab: 'giant_lotus', x: -190, z: 170 },
    { id: 'lm-thuy-thap', name: t('Thủy Tâm Tháp', 'Pagoda of the Still Lake'), prefab: 'jade_pagoda', x: 230, z: -590 },
    { id: 'lm-tram-ho-chung', name: t('Trầm Hồ Cổ Chung', 'Bell of the Lost Lake'), prefab: 'sunken_bell', x: 610, z: -110 },
  ],
  globe: { icon: '🪷', lon: -45, lat: -50, stroke: '#f9a8d4', low: [0.24, 0.5, 0.34], high: [0.56, 0.68, 0.42] },
};
