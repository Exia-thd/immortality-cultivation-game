import { pairs, t, type FarZoneSpec } from './types';

/** Where the dead walk down broad steps to a green river. */
export const NETHER_LAND: FarZoneSpec = {
  id: 'nether_land',
  name: t('U Minh Quỷ Vực', 'Netherworld Domain'),
  subtitle: 'Đông Lục · Cấp 18–28 · Sông Vong Xuyên · Âm Khí và Hồn Đăng',
  levels: [18, 28],
  realm: 'Hóa Thần → Luyện Hư',
  gridCol: 4,
  gridRow: 1,
  tier: 7,
  weather: 'rise',
  liquid: 'water',
  liquidTint: { deep: 0x04201c, shallow: 0x1fa07a, accent: 0xb8ffe0 },
  minimapColor: '#2b5a52',
  hazard: 'frost_mire',
  mobs: ['minion', 'mage', 'rogue'],
  miniBoss: { name: 'Câu Hồn Sứ Giả', model: 'Wizard' },
  boss: { name: 'U Minh Quỷ Đế', model: 'Demon' },
  palette: {
    sky: { zenith: 0x16202e, horizon: 0x5a8078, tint: 0.94, sunGlow: 0x9affd0 },
    fogDensity: 0.0021,
    light: { sun: 0xb4e4d4, sunIntensity: 1.75, ambientSky: 0x7ca49c, ambientGround: 0x2c3a3c, ambient: 1 },
    toon: { shadowTint: 0x5a5a9c, rim: 0x9affdc },
    terrain: { albedo: 1, ground: 0x3c4a4a, accent: 0x5c6470, cliff: 0x3a424c, meadow: 0x44605a, shore: 0x4a6a5c, peak: 0x7a8a94, road: 0x788480, riverbed: 0x1f5a4a },
    grass: { base: 0x24403c, tip: 0x5a9a84, accent: 0xe03c5a },
    foliage: { tint: 0x3f6a64, tintAmount: 0.6, snow: 0 },
    particle: 0x8affd0,
    grade: { shadow: 0xdceaff, highlight: 0xe8fff4, saturation: 1.02, contrast: 1.1 },
    godRays: 0,
    cloudSea: { color: 0x7c9a98, shade: 0x2c3c48 },
  },
  bladeHeight: 0.52,
  ground: 'mossy_rock',
  paving: 0x7c8886,
  flora: { trees: ['CommonTree_Dead_1', 'Willow_1'], studioTrees: ['PhFirTree', 'PhQuiverTree'], studioAccents: ['PhDeadTrunk', 'PhStump', 'PhFern'], studioRocks: ['PhRock07', 'PhRockMoss01'], rocks: ['Rock_1', 'Rock_Moss_1'], hasFlowers: true, sakuraChance: 0, density: 0.65 },
  skyTree: 'PhFirTree',
  village: { wall: 0xaab4b0, timber: 0x24303a, roof: 0x2c4a50, roofAlt: 0x40405c, stone: 0x5c6a6c, cloth: 0xb03048, window: 0x9affc8 },
  bodies: ['VrmElderFemale', 'VrmChina', 'VrmXianYi'],
  prefabs: ['soul_lantern', 'nether_pagoda', 'bone_gate'],
  portalColor: 0x34d399,
  camp: t('Trại Cầu Nại Hà', 'Bridge of Sighs Camp'),
  villages: pairs(`Quán Mạnh Bà|Granny Meng’s Inn
Thôn Chờ Đò|Ferrywait Village
Xóm Đèn Lồng|Paper Lantern Hamlet
Trấn Phong Đô|Fengdu Town
Bến Vong Xuyên|River of Forgetting Landing
Thôn Quên Tên|Nameless Village
Ải Quỷ Môn|Ghost Gate Pass
Trại Đưa Tang|Mourner Camp
Làng Giấy Trắng|White Paper Village
Thôn Canh Ba|Third Watch Village
Xóm Hồi Hương|Homeward Hamlet
Trấn Phán Quan|Judge’s Town
Thôn Bóng Đứng|Standing Shadow Village
Bến Hoa Đỏ|Redflower Landing
Làng Tiếng Khóc|Weeping Village
Ải Luân Hồi|Rebirth Pass`),
  steles: [
    t('Canh Mạnh Bà không làm người ta quên. Nó chỉ làm người ta thôi hỏi.', 'Granny Meng’s soup does not make you forget. It merely makes you stop asking.'),
    t('Bậc thang này đi xuống thì nhẹ. Đi lên thì phải mang theo mọi điều đã làm.', 'These stairs are easy going down. Going up, you carry all that you have done.'),
    t('Quỷ Đế ngồi chờ một người đã hứa quay lại. Ngài đóng cổng luân hồi để người ấy khỏi đi lạc.', 'The Ghost Emperor waits for someone who promised to return. He shut the gate of rebirth so that they would not lose their way.'),
  ],
  elder: { name: 'Mạnh Bà (Trưởng Lão Nữ)', title: 'Người Nấu Canh Quên', gender: 'female', model: 'VrmElderFemale', greeting: 'Còn thở thì chưa phải uống canh. Âm khí ở đây ngấm nhanh, theo hồn đăng mà đi. Quỷ Đế ngự đỉnh Đông Bắc.' },
  guide: { name: t('Bạch Vô Thường', 'White Impermanence'), title: t('Người Thắp Đèn', 'Lamplighter'), model: 'VrmXianYi', height: 1.82 },
  lesson: {
    title: t('Theo Ánh Hồn Đăng', 'By the Soul Lamps'),
    summary: t('Âm khí kéo người sống xuống. Hồn đăng nhắc họ rằng họ còn sống.', 'Yin qi drags the living down. The soul lamps remind them that they are alive.'),
    goal: t('Xua hết Âm Khí bên Hồn Đăng 2 lần', 'Burn away the Yin at a Soul Lamp, twice'),
    signal: 'mechanic:hon_dang',
    count: 2,
    offer: t('Ngươi còn thở. Bất tiện quá, sổ của ta không có tên ngươi. Đi theo đèn đi, kẻo ta phải viết thêm.', 'You are still breathing. How awkward, you are not in my ledger. Follow the lamps, or I shall have to write you in.'),
    accept: t('Khỏi viết. Ta đi theo đèn.', 'Keep your pen. I will follow the lamps.'),
    accepted: t('Đèn xanh ngọc, có vòng sáng. Đêm xuống âm khí dày gấp rưỡi, liệu mà đi.', 'Jade-green, with a ring of light. At night the Yin is half again as thick, so plan ahead.'),
    active: t('Thấy lạnh gáy chưa? Đó là lúc quay lại đèn.', 'Feel a chill on your neck? That is your cue to turn back.'),
    done: t('Tốt. Sổ của ta vẫn sạch. Hẹn ngươi thật lâu nữa.', 'Good, my ledger stays clean. I will see you a very long time from now.'),
  },
  heights: [
    ['Quỷ Đế Âm Điện (Đông Bắc)', 440, -430, 76, 38, 'Dragon'],
    ['Vọng Hương Đài (Tây Bắc)', -310, -330, 58, 31, 'BellStructure'],
    ['Nghiệt Kính Đài (Đông Nam)', 500, 300, 58, 27, 'MainAltar'],
    ['Phán Quan Điện (Tây Nam)', -420, 410, 60, 33, 'ArchBanner'],
    ['Tam Sinh Thạch (Nam)', 180, 600, 54, 22, 'Shrine'],
  ],
  skyIslands: ['U Hồn Phù Đảo', 'Minh Nguyệt Không Đảo', 'Dẫn Độ Đảo', 'Bỉ Ngạn Tiên Đảo'],
  landmarks: [
    { id: 'lm-hon-dang', name: t('Vạn Hồn Đăng', 'Lamp of Ten Thousand Souls'), prefab: 'soul_lantern', x: 180, z: 200 },
    { id: 'lm-u-minh-thap', name: t('U Minh Tháp', 'Pagoda of the Dark'), prefab: 'nether_pagoda', x: -200, z: -180 },
    { id: 'lm-quy-mon', name: t('Quỷ Môn Quan', 'The Ghost Gate'), prefab: 'bone_gate', x: -640, z: 110 },
  ],
  globe: { icon: '👻', lon: 120, lat: -14, stroke: '#6ee7b7', low: [0.16, 0.28, 0.28], high: [0.36, 0.46, 0.48] },
};
