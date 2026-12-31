import { pairs, t, type FarZoneSpec } from './types';

/** Flat-topped pillars in a sea of cloud, with winds that carry you from one to the next. */
export const CLOUD_ISLES: FarZoneSpec = {
  id: 'cloud_isles',
  name: t('Bồng Lai Vân Hải', 'Penglai Sea of Clouds'),
  subtitle: 'Đông Lôi Đỉnh · Cấp 19–30 · Đảo đá trên biển mây · Phong Nhãn đưa bay',
  levels: [19, 30],
  realm: 'Luyện Hư',
  gridCol: 3,
  gridRow: 0,
  tier: 7,
  weather: 'float',
  liquid: 'water',
  liquidTint: { deep: 0xc8dcec, shallow: 0xf4faff, accent: 0xffffff },
  minimapColor: '#9cc4dc',
  hazard: 'lightning_obelisk',
  mobs: ['ninja', 'archer', 'mage'],
  miniBoss: { name: 'Vân Trung Kiếm Vệ', model: 'Ninja' },
  boss: { name: 'Thôn Vân Bằng Ma', model: 'Warrok' },
  palette: {
    sky: { zenith: 0x3c8ce0, horizon: 0xeaf4fc, tint: 0.6, sunGlow: 0xfff4d0 },
    fogDensity: 0.0014,
    light: { sun: 0xfff8e4, sunIntensity: 2.5, ambientSky: 0xeaf4ff, ambientGround: 0x9cb0a8, ambient: 0.6 },
    toon: { shadowTint: 0x9ab0e4, rim: 0xfffbe4 },
    terrain: { albedo: 0.8, ground: 0x7cb06c, accent: 0xc8c4b4, cliff: 0xa4a49c, meadow: 0x98c47c, shore: 0xe8ece8, peak: 0xffffff, road: 0xd8ccb0, riverbed: 0xe4eef6 },
    grass: { base: 0x6a9a50, tip: 0xb8dc88, accent: 0xffffff },
    foliage: { tint: 0xa8dc90, tintAmount: 0.3, snow: 0.1 },
    particle: 0xffffff,
    grade: { shadow: 0xeef4ff, highlight: 0xfffdf0, saturation: 1.08, contrast: 1.0 },
    godRays: 0.8,
    cloudSea: { color: 0xffffff, shade: 0xc0d8ec },
  },
  bladeHeight: 0.44,
  ground: 'aerial_grass_rock',
  paving: 0xf0ead8,
  flora: { trees: ['PineTree_1', 'Willow_1'], studioTrees: ['PhFirTree', 'PhForestTree'], studioAccents: ['PhFern', 'PhShrub03', 'PhMoss'], studioRocks: ['PhBoulder01', 'PhRockMoss01'], rocks: ['Rock_Moss_1', 'Rock_3'], hasFlowers: true, sakuraChance: 0.16, density: 0.75 },
  skyTree: 'PhFirTree',
  village: { wall: 0xffffff, timber: 0x8c6a4c, roof: 0x5aa0c8, roofAlt: 0xe0b85c, stone: 0xc4c4bc, cloth: 0x7ab8e0, window: 0xfff0c0 },
  bodies: ['VrmFlowerGirl', 'VrmXianYi', 'VrmElderFemale'],
  prefabs: ['cloud_stairs', 'moon_pavilion', 'giant_sword'],
  portalColor: 0xe0f2fe,
  camp: t('Trại Đón Gió', 'Windward Camp'),
  villages: pairs(`Thôn Trên Mây|Overcloud Village
Bến Hạc Trắng|White Crane Landing
Trấn Bồng Lai|Penglai Town
Xóm Thả Diều|Kiteflyer Hamlet
Làng Phơi Mây|Clouddrying Village
Ải Thiên Phong|Heavenwind Pass
Thôn Đào Tiên|Immortal Peach Village
Trại Dây Thừng|Ropeway Camp
Thôn Doanh Châu|Yingzhou Village
Bến Phương Trượng|Fangzhang Landing
Xóm Chuông Sớm|Dawn Bell Hamlet
Làng Nhặt Sao|Starpicker Village
Trấn Lăng Vân|Skyreach Town
Thôn Gió Ngủ|Sleeping Wind Village
Trại Cánh Diều|Kitewing Camp
Ải Hư Không|Void Pass`),
  steles: [
    t('Ai cũng muốn lên Bồng Lai để khỏi chết. Người Bồng Lai thì muốn xuống núi một lần để được sống.', 'Everyone climbs to Penglai to escape death. The people of Penglai long to go down once, and live.'),
    t('Mây là biển của những ai không biết bơi.', 'Cloud is the sea of those who cannot swim.'),
    t('Bằng điểu bay chín vạn dặm không nghỉ. Khi dừng lại, nó mới thấy mình đói.', 'The roc flew ninety thousand miles without rest. Only when it stopped did it notice its hunger.'),
  ],
  elder: { name: 'Vân Hạc Tiên Ông (Trưởng Lão Nam)', title: 'Chủ Đảo Bồng Lai', gender: 'male', model: 'VrmXianYi', greeting: 'Rơi xuống mây không chết, chỉ ngượng thôi. Thôn Vân Bằng Ma làm tổ ở đỉnh Đông Nam, nó nuốt mất ba hòn đảo rồi!' },
  guide: { name: t('Tiên Đồng Thả Diều', 'The Kite Child'), title: t('Bạn Của Gió', 'Friend of the Wind'), model: 'VrmJkBob', height: 1.5 },
  lesson: {
    title: t('Bước Vào Gió', 'Stepping Into the Wind'),
    summary: t('Phong Nhãn là chỗ gió đứng lại. Bước vào, nó sẽ đưa ngươi lên.', 'The wind’s eye is where the wind stands still. Step in and it lifts you.'),
    goal: t('Để Phong Nhãn đưa lên cao 2 lần', 'Let a Wind’s Eye carry you up, twice'),
    signal: 'mechanic:phong_nhan',
    count: 2,
    offer: t('Diều của con đứt dây rồi mà nó vẫn bay! Vì nó ngồi đúng chỗ gió. Người lớn có muốn thử không?', 'My kite string snapped, yet it still flies! It sits where the wind sits. Want to try, grown-up?'),
    accept: t('Chỉ ta chỗ gió ngồi.', 'Show me where the wind sits.'),
    accepted: t('Mấy cột gió trắng xoay xoay đó! Lên rồi thì giữ [Space] để lượn, hoặc [G] để bay luôn.', 'Those white spinning pillars! Once up, hold [Space] to glide, or press [G] to fly.'),
    active: t('Đừng nhìn xuống. Mà nhìn xuống cũng được, đẹp lắm!', 'Do not look down. Or do, it is lovely!'),
    done: t('Người lớn cười rồi kìa! Gió nói lần sau tới nữa nhé.', 'You are smiling! The wind says to come again.'),
  },
  heights: [
    ['Bằng Ma Sào (Đông Nam)', 440, 410, 76, 40, 'Dragon'],
    ['Quan Vân Đài (Tây Bắc)', -400, -350, 60, 34, 'Shrine'],
    ['Hạc Minh Lĩnh (Đông Bắc)', 360, -430, 58, 36, 'BellStructure'],
    ['Phi Thăng Đài (Tây Nam)', -450, 370, 60, 32, 'ArchBanner'],
    ['Linh Chi Phố (Bắc)', -170, -640, 54, 28, 'Shrine'],
  ],
  skyIslands: ['Doanh Châu Phù Đảo', 'Phương Trượng Không Đảo', 'Bạch Hạc Đảo', 'Bồng Lai Tiên Đảo', 'Thiên Phong Đảo'],
  landmarks: [
    { id: 'lm-thien-the', name: t('Bồng Lai Thiên Thê', 'Stairway of Penglai'), prefab: 'cloud_stairs', x: -190, z: 190 },
    { id: 'lm-vong-nguyet', name: t('Vọng Nguyệt Tiên Đình', 'Moonwatch Pavilion'), prefab: 'moon_pavilion', x: 200, z: -190 },
    { id: 'lm-van-kiem', name: t('Xuyên Vân Kiếm', 'Cloudpiercing Sword'), prefab: 'giant_sword', x: 640, z: -120 },
  ],
  globe: { icon: '☁️', lon: 79, lat: 26, stroke: '#e0f2fe', low: [0.5, 0.68, 0.54], high: [0.9, 0.95, 0.98] },
};
