import { pairs, t, type FarZoneSpec } from './types';

/** Ranges of red hills where autumn never ends. */
export const MAPLE_HILLS: FarZoneSpec = {
  id: 'maple_hills',
  name: t('Hồng Diệp Thu Sơn', 'Crimson Maple Hills'),
  subtitle: 'Nam Trúc Lâm · Cấp 5–22 · Mùa thu không dứt · Thu Ý tăng công',
  levels: [5, 22],
  realm: 'Trúc Cơ',
  gridCol: 1,
  gridRow: 2,
  tier: 3,
  weather: 'fall',
  liquid: 'water',
  minimapColor: '#a8481f',
  hazard: 'flame_vent',
  mobs: ['archer', 'warrior', 'ninja'],
  miniBoss: { name: 'Phong Diệp Đao Khách', model: 'Ninja' },
  boss: { name: 'Thu Sát Cuồng Quân', model: 'Warrok' },
  palette: {
    sky: { zenith: 0x5a8cc4, horizon: 0xf2d9b0, tint: 0.5, sunGlow: 0xffd08a },
    fogDensity: 0.0014,
    light: { sun: 0xffe2b4, sunIntensity: 2.4, ambientSky: 0xf4e2cc, ambientGround: 0x80552c, ambient: 0.62 },
    toon: { shadowTint: 0xb0809c, rim: 0xffcf9a },
    terrain: { albedo: 0.9, ground: 0x94783c, accent: 0xb58a62, cliff: 0x86695a, meadow: 0xb08a42, shore: 0xcfb083, peak: 0xf5e2c8, road: 0xa78660, riverbed: 0x44808a },
    grass: { base: 0x8a6a2c, tip: 0xd6a444, accent: 0xe8622c },
    foliage: { tint: 0xe0481c, tintAmount: 0.72, snow: 0 },
    particle: 0xff8a4a,
    grade: { shadow: 0xf6eaff, highlight: 0xfff0d6, saturation: 1.12, contrast: 1.05 },
    godRays: 0.9,
    cloudSea: { color: 0xfff2e0, shade: 0xdcab84 },
  },
  bladeHeight: 0.5,
  ground: 'brown_mud_leaves_01',
  paving: 0xd2b48c,
  flora: { trees: ['CommonTree_Autumn_1', 'PineTree_Autumn_1', 'Willow_Autumn_1'], studioTrees: ['PhForestTree'], studioAccents: ['PhShrub02', 'PhShrubSorrel', 'PhStump', 'PhFern'], studioRocks: ['PhRockMoss01', 'PhBoulder01'], rocks: ['Rock_1', 'Rock_3'], hasFlowers: true, sakuraChance: 0 },
  skyTree: 'PhForestTree',
  village: { wall: 0xeadcc0, timber: 0x6e3524, roof: 0x8a3f26, roofAlt: 0x6a5140, stone: 0x958574, cloth: 0xc8862e, window: 0xffc070 },
  bodies: ['VrmXianYi', 'VrmElderFemale', 'VrmFlowerGirl'],
  prefabs: ['great_maple', 'autumn_pagoda', 'broken_gate'],
  portalColor: 0xfb7a3c,
  camp: t('Trại Lá Đỏ', 'Red Leaf Camp'),
  villages: pairs(`Thôn Lá Rụng|Fallingleaf Village
Trấn Phong Lâm|Maplewood Town
Xóm Khói Bếp|Hearthsmoke Hamlet
Làng Hồng Chín|Ripe Persimmon Village
Thôn Tiễn Thu|Farewell Autumn Village
Ải Nhạn Nam|Southgoose Pass
Trại Đốn Củi|Woodcutter Camp
Bến Diệp Chu|Leafboat Landing
Thôn Hoàng Hôn|Duskfall Village
Làng Rượu Cúc|Chrysanthemum Wine Village
Xóm Gió Heo|Coldwind Hamlet
Trấn Vân Cẩm|Brocade Cloud Town
Thôn Hạt Dẻ|Chestnut Village
Trại Sương Đỏ|Redfrost Camp
Làng Cố Hương|Old Home Village
Ải Tịch Mịch|Silent Pass`),
  steles: [
    t('Ở đây không có mùa đông, vì chưa ai chịu nói lời từ biệt.', 'Winter does not come here, for no one has agreed to say goodbye.'),
    t('Lá rụng bao nhiêu thì cây mọc lại bấy nhiêu. Người đi bao nhiêu thì đường dài thêm bấy nhiêu.', 'For every leaf that falls another grows. For everyone who leaves, the road grows longer.'),
    t('Đao khách hỏi: chém bao nhiêu lá mới thành danh? Sư phụ đáp: tới khi con thấy tiếc một chiếc.', 'The swordsman asked how many leaves he must cut to win a name. His master said: until you regret one.'),
  ],
  elder: { name: 'Phong Diệp Lão Nhân (Trưởng Lão Nam)', title: 'Người Quét Lá Thu Sơn', gender: 'male', model: 'VrmXianYi', greeting: 'Ta quét lá ở đây ba trăm năm, quét chưa hết một ngày. Thu Sát Cuồng Quân trấn đỉnh Đông Nam, đao của hắn nặng lắm!' },
  guide: { name: t('Đao Khách Hồng Y', 'Red-Robed Swordsman'), title: t('Kẻ Chém Lá', 'Leaf Cutter'), model: 'VrmChina', height: 1.78 },
  lesson: {
    title: t('Thu Ý', 'The Will of Autumn'),
    summary: t('Dưới gốc phong già, đao ý sắc như gió cuối thu.', 'Beneath the old maples, a blade grows as keen as the last autumn wind.'),
    goal: t('Lĩnh ngộ Thu Ý dưới 2 gốc Phong Linh [E]', 'Grasp the Will of Autumn under 2 Spirit Maples [E]'),
    signal: 'mechanic:thu_y',
    count: 2,
    offer: t('Ngươi chém nhanh nhưng chém ồn. Lại gốc phong đứng một lúc, nghe lá rơi. Khi nghe được chiếc đầu tiên, đao ngươi sẽ khác.', 'You cut fast, but loudly. Stand under a maple and listen to the leaves. When you hear the first one fall, your blade will change.'),
    accept: t('Ta sẽ lắng nghe.', 'I will listen.'),
    accepted: t('Thu Ý không ở lại lâu. Nhưng mỗi kẻ địch ngã xuống, nó nán thêm một chút.', 'The Will does not stay long. Yet each enemy that falls makes it linger.'),
    active: t('Gốc phong có lá phát sáng, ngay ngoài trại.', 'Look for a maple with glowing leaves, just outside the camp.'),
    done: t('Giờ thì đao ngươi im rồi. Kẻ địch sẽ không kịp nghe.', 'Now your blade is quiet. They will not hear it coming.'),
  },
  heights: [
    ['Thu Sát Đài (Đông Nam)', 430, 440, 72, 34, 'Dragon'],
    ['Quan Phong Đình (Tây Bắc)', -370, -290, 60, 28, 'Shrine'],
    ['Lạc Diệp Quan (Tây Nam)', -340, 480, 58, 26, 'ArchBanner'],
    ['Nhạn Môn Cổ Đài (Đông Bắc)', 300, -520, 58, 30, 'BellStructure'],
    ['Hồng Vân Lĩnh (Đông)', 610, -190, 54, 24, 'MainAltar'],
  ],
  skyIslands: ['Phong Diệp Phù Đảo', 'Thu Thủy Không Đảo', 'Nhạn Hồi Đảo', 'Hồng Vân Tiên Đảo'],
  landmarks: [
    { id: 'lm-phong-vuong', name: t('Thiên Niên Phong Vương', 'The Thousand-Year Maple'), prefab: 'great_maple', x: -170, z: 200 },
    { id: 'lm-thu-thap', name: t('Vọng Thu Tháp', 'Autumn Watch Pagoda'), prefab: 'autumn_pagoda', x: 180, z: -260 },
    { id: 'lm-ly-biet-mon', name: t('Ly Biệt Môn', 'Gate of Partings'), prefab: 'broken_gate', x: -620, z: 90 },
  ],
  globe: { icon: '🍁', lon: -3, lat: -52, stroke: '#fb923c', low: [0.55, 0.3, 0.12], high: [0.78, 0.42, 0.16] },
};
