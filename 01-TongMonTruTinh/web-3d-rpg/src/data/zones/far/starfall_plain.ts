import { pairs, t, type FarZoneSpec } from './types';

/** A dark plain of craters and mirror lakes, under a sky that keeps dropping its stars. */
export const STARFALL_PLAIN: FarZoneSpec = {
  id: 'starfall_plain',
  name: t('Tinh Hà Nguyên', 'Starfall Plain'),
  subtitle: 'Đông Bắc · Cấp 22–31 · Hố sao, hồ gương · Lưu Tinh rơi xuống đất',
  levels: [22, 31],
  realm: 'Đại Thừa',
  gridCol: 4,
  gridRow: 0,
  tier: 9,
  weather: 'fall',
  liquid: 'ice',
  liquidTint: { deep: 0x101c4c, shallow: 0x4a68c0, accent: 0xe8f0ff },
  minimapColor: '#3a4a9c',
  hazard: 'lightning_obelisk',
  mobs: ['minion', 'paladin', 'mage'],
  miniBoss: { name: 'Tinh Vẫn Cự Nhân', model: 'Mutant' },
  boss: { name: 'Phệ Tinh Thiên Lang', model: 'Warrok' },
  palette: {
    sky: { zenith: 0x141a4c, horizon: 0x6a78b8, tint: 0.92, sunGlow: 0xc8d4ff },
    fogDensity: 0.0012,
    light: { sun: 0xd8e0ff, sunIntensity: 2, ambientSky: 0x94a0e0, ambientGround: 0x3a3c6c, ambient: 0.9 },
    toon: { shadowTint: 0x6468c8, rim: 0xc8d8ff },
    terrain: { albedo: 1, ground: 0x4c5690, accent: 0x7c84b4, cliff: 0x4a4e80, meadow: 0x5a6aa8, shore: 0x7a88c0, peak: 0xc4ccf0, road: 0x8c94bc, riverbed: 0x3a4c98 },
    grass: { base: 0x2c3a74, tip: 0x7c94e0, accent: 0xf0e4a0 },
    foliage: { tint: 0x5a70c8, tintAmount: 0.65, snow: 0.2 },
    particle: 0xfff4c0,
    grade: { shadow: 0xe2e6ff, highlight: 0xf4f4ff, saturation: 1.1, contrast: 1.08 },
    godRays: 0,
    cloudSea: { color: 0x94a0d8, shade: 0x343c78 },
  },
  bladeHeight: 0.4,
  ground: 'rock_wall_02',
  paving: 0x9ca4cc,
  flora: { trees: ['PineTree_Snow_1', 'Willow_Snow_1'], studioTrees: ['PhFirTree'], studioAccents: ['CrystalCluster', 'PhShrub03', 'PhStump'], studioRocks: ['PhRock07', 'PhRock09'], rocks: ['Rock_Snow_1', 'Rock_3'], hasFlowers: true, sakuraChance: 0, density: 0.5 },
  skyTree: 'PhFirTree',
  village: { wall: 0xc4cce8, timber: 0x2c3060, roof: 0x343c84, roofAlt: 0x4c4c8c, stone: 0x7c84ac, cloth: 0xf0d070, window: 0xfff0a0 },
  bodies: ['VrmXianYi', 'VrmElderFemale', 'VrmChina'],
  prefabs: ['star_orrery', 'fallen_star', 'frost_pagoda'],
  portalColor: 0x818cf8,
  camp: t('Trại Ngắm Sao', 'Stargazer Camp'),
  villages: pairs(`Thôn Sao Rơi|Fallen Star Village
Trấn Quan Tinh|Starwatch Town
Xóm Hồ Gương|Mirror Lake Hamlet
Làng Bắc Đẩu|Northern Dipper Village
Ải Ngân Hà|Milky Way Pass
Thôn Ước Nguyện|Wish Village
Trại Nhặt Vẫn Thạch|Meteor Gatherer Camp
Bến Chức Nữ|Weaver Girl Landing
Thôn Ngưu Lang|Cowherd Village
Làng Đêm Dài|Long Night Village
Xóm Tinh Đồ|Starchart Hamlet
Trấn Thiên Lang|Sirius Town
Thôn Chổi Bạc|Silver Comet Village
Trại Canh Trời|Skyguard Camp
Làng Thất Tịch|Seventh Eve Village
Ải Tận Sao|Last Star Pass`),
  steles: [
    t('Sao rơi không phải vì mỏi. Có kẻ đang ăn chúng, bắt đầu từ những ngôi không ai đặt tên.', 'The stars do not fall from weariness. Something is eating them, starting with those no one named.'),
    t('Người xưa vẽ đường nối các sao để khỏi thấy cô đơn. Sao thì không biết mình được nối.', 'The ancients drew lines between the stars so as not to feel alone. The stars never knew they were joined.'),
    t('Nhặt một mảnh sao, ngươi giữ lại một điều ước chưa ai kịp nói.', 'Pick up a shard and you hold a wish nobody had time to speak.'),
  ],
  elder: { name: 'Quan Tinh Bà Bà (Trưởng Lão Nữ)', title: 'Người Vẽ Tinh Đồ', gender: 'female', model: 'VrmElderFemale', greeting: 'Nhìn lên trước khi nhìn xuống. Sao rơi thì tránh, sao tắt thì nhặt. Phệ Tinh Thiên Lang nằm ở đỉnh Tây Bắc!' },
  guide: { name: t('Kẻ Nhặt Sao', 'The Star Gatherer'), title: t('Người Gom Điều Ước', 'Collector of Wishes'), model: 'VrmFoxFairy', height: 1.7 },
  lesson: {
    title: t('Điều Ước Rơi', 'Fallen Wishes'),
    summary: t('Lưu Tinh rơi quanh kẻ đi giữa đồng trống. Tránh nó, rồi nhặt mảnh sao còn ấm.', 'Stars fall around whoever crosses the open plain. Dodge, then gather the shard while it is warm.'),
    goal: t('Nhặt 2 Mảnh Sao sau khi Lưu Tinh rơi', 'Gather 2 Star Shards after they fall'),
    signal: 'mechanic:tinh_van',
    count: 2,
    offer: t('Đứng yên là bị sao đè đấy. Nhưng đứng xa quá thì mảnh sao nguội mất. Nghề của ta là đứng vừa đủ gần.', 'Stand still and a star will flatten you. Stand too far and the shard goes cold. My trade is standing just close enough.'),
    accept: t('Dạy ta nghề đó.', 'Teach me your trade.'),
    accepted: t('Vòng vàng hiện trên đất là chỗ sao rơi. Ra khỏi vòng, chờ tiếng nổ, rồi chạy lại nhặt.', 'A golden ring marks the spot. Get out, wait for the crash, then run back and grab it.'),
    active: t('Mảnh sao nguội sau mười mấy giây. Nhanh chân lên.', 'A shard goes cold in a dozen seconds. Be quick.'),
    done: t('Hai điều ước, một bàn tay. Ngươi định trả chúng cho ai?', 'Two wishes in one hand. To whom will you return them?'),
  },
  heights: [
    ['Thiên Lang Khuyết (Tây Bắc)', -450, -410, 76, 40, 'MainAltar'],
    ['Quan Tinh Đài (Đông Nam)', 360, 340, 60, 34, 'BellStructure'],
    ['Bắc Đẩu Đàn (Đông Bắc)', 470, -360, 58, 36, 'Shrine'],
    ['Ngân Hà Cổ Độ (Tây Nam)', -380, 450, 60, 30, 'ArchBanner'],
    ['Tinh Vẫn Khâu (Nam)', 160, 640, 54, 26, 'Dragon'],
  ],
  skyIslands: ['Thiên Quyền Phù Đảo', 'Dao Quang Không Đảo', 'Khai Dương Đảo', 'Ngọc Hành Tiên Đảo', 'Thiên Cơ Đảo'],
  landmarks: [
    { id: 'lm-hon-thien-nghi', name: t('Hỗn Thiên Nghi', 'The Celestial Orrery'), prefab: 'star_orrery', x: 190, z: -190 },
    { id: 'lm-van-tinh', name: t('Thái Cổ Vẫn Tinh', 'The First Fallen Star'), prefab: 'fallen_star', x: -200, z: 170 },
    { id: 'lm-tinh-thap', name: t('Trích Tinh Tháp', 'Star-Plucking Tower'), prefab: 'frost_pagoda', x: 660, z: 100 },
  ],
  globe: { icon: '🌠', lon: 119, lat: 24, stroke: '#a5b4fc', low: [0.22, 0.26, 0.5], high: [0.56, 0.62, 0.86] },
};
