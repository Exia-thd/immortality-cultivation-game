import { pairs, t, type FarZoneSpec } from './types';

/** A drowned forest under violet mist; staying alive means knowing the next clean spring. */
export const POISON_JUNGLE: FarZoneSpec = {
  id: 'poison_jungle',
  name: t('Nam Cương Độc Lâm', 'Southern Poison Jungle'),
  subtitle: 'Nam Hỏa Cốc · Cấp 9–23 · Chướng khí ngấm dần · Giải Độc Tuyền',
  levels: [9, 23],
  realm: 'Kim Đan',
  gridCol: 2,
  gridRow: 2,
  tier: 4,
  weather: 'rise',
  liquid: 'water',
  liquidTint: { deep: 0x1a2a12, shallow: 0x5e7a24, accent: 0xc8e070 },
  minimapColor: '#4c6b2a',
  hazard: 'frost_mire',
  mobs: ['parasite', 'goblin', 'mutant'],
  miniBoss: { name: 'Cổ Độc Vu Sư', model: 'Wizard' },
  boss: { name: 'Vạn Độc Ma Mẫu', model: 'Parasite' },
  palette: {
    sky: { zenith: 0x4a6a5c, horizon: 0xa9b98c, tint: 0.85, sunGlow: 0xe4f08c },
    fogDensity: 0.0024,
    light: { sun: 0xeaf0b0, sunIntensity: 1.9, ambientSky: 0xb4cca0, ambientGround: 0x3c4a28, ambient: 0.8 },
    toon: { shadowTint: 0x7c6fa8, rim: 0xd4f08a },
    terrain: { albedo: 1, ground: 0x3c5a2c, accent: 0x5e6444, cliff: 0x4c5240, meadow: 0x4f7a30, shore: 0x5c5a34, peak: 0x8a9a70, road: 0x7c7450, riverbed: 0x4a5a24 },
    grass: { base: 0x2f5a24, tip: 0x7cae3c, accent: 0xb45ad0 },
    foliage: { tint: 0x4c8a34, tintAmount: 0.4, snow: 0 },
    particle: 0xb6f05a,
    grade: { shadow: 0xeee6ff, highlight: 0xf6ffd8, saturation: 1.08, contrast: 1.09 },
    godRays: 0.7,
    cloudSea: { color: 0xc4d0a4, shade: 0x6c7a58 },
  },
  bladeHeight: 0.8,
  ground: 'forrest_ground_01',
  paving: 0x9c9a74,
  flora: { trees: ['Bamboo_3', 'Willow_1', 'CommonTree_1'], studioTrees: ['PhForestTree', 'PhFirTree'], studioAccents: ['PhFern', 'PhShrub04', 'PhShrubSorrel', 'PhDeadTrunk', 'PhMoss', 'PhFern'], studioRocks: ['PhRockMoss01', 'PhRockMoss02'], rocks: ['Rock_Moss_1', 'Rock_Moss_3'], hasFlowers: true, sakuraChance: 0 },
  skyTree: 'PhForestTree',
  village: { wall: 0xa89a6c, timber: 0x4a3a22, roof: 0x5a6a32, roofAlt: 0x6e5a34, stone: 0x6c7058, cloth: 0x8a4aa0, window: 0xd8f07a },
  bodies: ['VrmElderFemale', 'VrmXianYi', 'VrmFlowerGirl'],
  prefabs: ['giant_mushroom', 'jungle_temple', 'sunken_bell'],
  portalColor: 0xa3e635,
  camp: t('Trại Khói Ngải', 'Mugwort Smoke Camp'),
  villages: pairs(`Bản Nấm Tím|Violet Mushroom Village
Trại Rễ Đa|Banyan Root Camp
Thôn Ngải Cứu|Mugwort Village
Bản Trăn Ngủ|Sleeping Python Village
Ải Chướng Khí|Miasma Pass
Xóm Cầu Mây|Rattan Bridge Hamlet
Trại Bắt Rắn|Snakecatcher Camp
Bản Trống Đồng|Bronze Drum Village
Thôn Mưa Dầm|Longrain Village
Bến Lá Mục|Rotleaf Landing
Bản Bướm Đêm|Nightmoth Village
Trấn Thuốc Đắng|Bittermedicine Town
Xóm Cây Rỗng|Hollowtree Hamlet
Bản Vượn Hú|Gibbon Call Village
Trại Dây Leo|Creeper Camp
Bản Cuối Rừng|Forest’s End Village`),
  steles: [
    t('Độc là thuốc uống sai liều. Thuốc là độc uống đúng lúc. Người thì uống cả hai mà không hỏi.', 'Poison is medicine in the wrong measure, medicine is poison at the right time. People drink both and never ask.'),
    t('Ma Mẫu từng là thầy lang giỏi nhất Nam Cương. Bà nếm độc thay người bệnh, từng ngụm, suốt trăm năm.', 'The Mother was once the finest healer of the south. She tasted poison on behalf of the sick, sip by sip, for a hundred years.'),
    t('Rừng này không giết khách. Nó chỉ giữ lại những ai thở quá sâu.', 'The jungle does not kill its guests. It merely keeps those who breathe too deeply.'),
  ],
  elder: { name: 'Vu Bà Bà (Trưởng Lão Nữ)', title: 'Thầy Thuốc Nam Cương', gender: 'female', model: 'VrmElderFemale', greeting: 'Thấy đầu óc quay cuồng thì tìm suối trong mà tắm. Vạn Độc Ma Mẫu ở đỉnh Đông Bắc, hãy uống thuốc trước khi lên!' },
  guide: { name: t('Cậu Bé Thổi Khèn', 'Reed-Pipe Boy'), title: t('Người Biết Đường', 'The One Who Knows the Way'), model: 'VrmJkBob', height: 1.5 },
  lesson: {
    title: t('Thở Cho Khéo', 'How to Breathe'),
    summary: t('Chướng khí ngấm vào phổi từng chút. Suối trong rửa nó đi.', 'The miasma seeps into the lungs. Clean springs wash it away.'),
    goal: t('Rửa sạch Độc Chướng ở Giải Độc Tuyền 2 lần', 'Wash the poison off at a Clean Spring, twice'),
    signal: 'mechanic:giai_doc',
    count: 2,
    offer: t('Ông thở to quá! Cả rừng nghe thấy, mà phổi ông cũng đầy khói tím rồi. Để tôi chỉ chỗ suối trong cho.', 'You breathe so loudly! The whole forest hears it, and your lungs are full of violet smoke. Let me show you the clean springs.'),
    accept: t('Chỉ ta với.', 'Show me.'),
    accepted: t('Suối trong sáng màu xanh ngọc. Bước vào vòng sáng, đứng tới khi hết ngứa mũi là được.', 'They glow like jade. Step into the ring and stay until your nose stops itching.'),
    active: t('Đừng đợi tới lúc nhìn một thành hai mới chịu đi tìm suối nha.', 'Do not wait until you see double to look for one.'),
    done: t('Hết khói rồi! Giờ ông thở giống người rừng rồi đó.', 'No more smoke! Now you breathe like one of us.'),
  },
  heights: [
    ['Vạn Độc Quật (Đông Bắc)', 450, -400, 72, 32, 'MainAltar'],
    ['Cổ Vu Tế Đàn (Tây Nam)', -430, 320, 58, 27, 'Shrine'],
    ['Đằng La Nhai (Tây Bắc)', -290, -540, 56, 29, 'ArchBanner'],
    ['Trùng Minh Cốc (Đông Nam)', 340, 380, 58, 24, 'BellStructure'],
    ['Mê Vụ Lâm (Tây)', -640, -200, 54, 22, 'Shrine'],
  ],
  skyIslands: ['Độc Hoa Phù Đảo', 'Lục Vụ Không Đảo', 'Trùng Thiên Đảo', 'Bích Đằng Tiên Đảo'],
  landmarks: [
    { id: 'lm-co-khuan', name: t('Thiên Niên Cự Khuẩn', 'The Thousand-Year Mushroom'), prefab: 'giant_mushroom', x: 190, z: -180 },
    { id: 'lm-vu-mieu', name: t('Vu Tộc Cổ Miếu', 'Temple of the Shaman Clan'), prefab: 'jungle_temple', x: -210, z: 610 },
    { id: 'lm-ngam-chung', name: t('Ngậm Độc Chung', 'Bell That Swallowed Poison'), prefab: 'sunken_bell', x: 640, z: 160 },
  ],
  globe: { icon: '🍄', lon: 39, lat: -50, stroke: '#a3e635', low: [0.16, 0.32, 0.12], high: [0.4, 0.44, 0.2] },
};
