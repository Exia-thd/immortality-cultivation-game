import { pairs, t, type FarZoneSpec } from './types';

/** Red water, black fangs of rock, and altars that trade life for power. */
export const BLOOD_SEA: FarZoneSpec = {
  id: 'blood_sea',
  name: t('Cửu U Huyết Hải', 'Sea of Blood'),
  subtitle: 'Cực Đông · Cấp 20–27 · Biển đỏ, răng đá · Huyết Tế đổi máu lấy sức',
  levels: [20, 27],
  realm: 'Luyện Hư',
  gridCol: 5,
  gridRow: 1,
  tier: 8,
  weather: 'rise',
  liquid: 'water',
  liquidTint: { deep: 0x3a0408, shallow: 0xa01820, accent: 0xffb0a0 },
  minimapColor: '#8f1d24',
  hazard: 'flame_vent',
  mobs: ['mutant', 'rogue', 'paladin'],
  miniBoss: { name: 'Huyết Ảnh Tướng Quân', model: 'Vampire' },
  boss: { name: 'Huyết Hà Lão Tổ', model: 'Vampire' },
  palette: {
    sky: { zenith: 0x3a141c, horizon: 0xa8565a, tint: 0.92, sunGlow: 0xff8a6a },
    fogDensity: 0.0017,
    light: { sun: 0xffb8a4, sunIntensity: 1.9, ambientSky: 0xc8868c, ambientGround: 0x4c1c20, ambient: 1 },
    toon: { shadowTint: 0x8a4a78, rim: 0xff9a8a },
    terrain: { albedo: 1, ground: 0x4a3236, accent: 0x6e4a4c, cliff: 0x403036, meadow: 0x5e3a3c, shore: 0x7a2c2c, peak: 0x8a6a6c, road: 0x86686a, riverbed: 0x7a1c20 },
    grass: { base: 0x4a1a20, tip: 0xb83a3c, accent: 0xff7a5a },
    foliage: { tint: 0xa8242c, tintAmount: 0.65, snow: 0 },
    particle: 0xff6a5a,
    grade: { shadow: 0xffe2ea, highlight: 0xffece0, saturation: 1.06, contrast: 1.12 },
    godRays: 0,
    cloudSea: { color: 0xb0686c, shade: 0x4c2430 },
  },
  bladeHeight: 0.42,
  ground: 'rock_face_03',
  paving: 0x8a6a6a,
  flora: { trees: ['CommonTree_Dead_1', 'CommonTree_Autumn_1'], studioTrees: ['PhQuiverTree'], studioAccents: ['PhDeadTrunk', 'PhStump'], studioRocks: ['PhRock07', 'PhRock09'], rocks: ['Rock_1', 'Rock_3'], hasFlowers: false, sakuraChance: 0, density: 0.55 },
  skyTree: 'PhQuiverTree',
  village: { wall: 0xa8908c, timber: 0x2f1c20, roof: 0x5a2028, roofAlt: 0x3c2c34, stone: 0x6a5658, cloth: 0xd8b45a, window: 0xff9a6a },
  bodies: ['VrmChina', 'VrmElderFemale', 'VrmXianYi'],
  prefabs: ['blood_moon', 'bone_gate', 'obsidian_spire'],
  portalColor: 0xef4444,
  camp: t('Trại Bờ Đỏ', 'Red Shore Camp'),
  villages: pairs(`Thôn Bờ Đỏ|Red Shore Village
Trại Răng Đá|Stonefang Camp
Xóm Kẻ Sống|Hamlet of the Living
Trấn Thiết Huyết|Ironblood Town
Bến Không Hồi|No Return Landing
Thôn Tẩy Kiếm|Swordwash Village
Ải Tu La|Asura Pass
Làng Hoa Bỉ Ngạn|Spider Lily Village
Trại Tàn Quân|Remnant Camp
Thôn Chuộc Lỗi|Atonement Village
Xóm Trăng Đỏ|Red Moon Hamlet
Bến Thuyền Xương|Boneboat Landing
Trấn Bất Khuất|Unbowed Town
Thôn Vết Sẹo|Scar Village
Làng Lửa Nhỏ|Little Fire Village
Ải Cửu U|Ninefold Dark Pass`),
  steles: [
    t('Nước này là máu của trận đánh cuối cùng. Không ai nhớ đánh vì cái gì, chỉ nhớ ai đánh trước.', 'This water is the blood of the last war. No one recalls what it was for, only who struck first.'),
    t('Lão Tổ không khát máu. Lão sợ quên, nên giữ máu của từng người đã giết, gọi tên mỗi đêm.', 'The Patriarch does not thirst for blood. He fears forgetting, so he keeps the blood of each one he killed and calls their names at night.'),
    t('Tế đàn không lấy mạng ngươi. Nó chỉ hỏi: ngươi định trả bằng gì?', 'The altar does not take your life. It only asks: what will you pay with?'),
  ],
  elder: { name: 'Thiết Huyết Lão Tướng (Trưởng Lão Nam)', title: 'Người Lính Cuối Cùng', gender: 'male', model: 'VrmChina', greeting: 'Biển này đỏ vì chúng ta. Huyết Hà Lão Tổ ngồi ở đỉnh Tây Bắc, còn giữ máu của cả đội quân ta. Giúp ta đòi lại.' },
  guide: { name: t('Huyết Y Nữ', 'Lady in Blood Red'), title: t('Người Giữ Tế Đàn', 'Altar Keeper'), model: 'VrmElderFemale', height: 1.68 },
  lesson: {
    title: t('Giá Của Sức Mạnh', 'The Price of Power'),
    summary: t('Huyết Đàn đổi một phần máu lấy một cơn cuồng nộ.', 'A blood altar trades part of your life for a spell of fury.'),
    goal: t('Huyết Tế tại 2 Huyết Đàn [E]', 'Offer blood at 2 Blood Altars [E]'),
    signal: 'mechanic:huyet_te',
    count: 2,
    offer: t('Ai tới đây cũng xin sức mạnh. Ta chỉ cho ngươi chỗ, còn trả bao nhiêu thì đàn tự lấy.', 'Everyone who comes here begs for power. I can show you where. The altar takes its own price.'),
    accept: t('Ta trả được.', 'I can pay.'),
    accepted: t('Nó lấy ba phần mười máu của ngươi. Mỗi kẻ ngươi hạ sẽ trả lại một ít. Đừng tế khi đang hấp hối.', 'It takes three tenths of your blood. Everyone you fell gives a little back. Never offer when you are dying.'),
    active: t('Đàn đá đen có ngọn lửa đỏ. Đừng sợ nó, hãy sợ lúc nó tắt.', 'A black altar with a red flame. Do not fear it. Fear the moment it goes out.'),
    done: t('Ngươi biết dừng. Hiếm lắm.', 'You know when to stop. That is rare.'),
  },
  heights: [
    ['Huyết Hà Tổ Đình (Tây Bắc)', -420, -450, 74, 38, 'MainAltar'],
    ['Tu La Trường (Đông Nam)', 440, 330, 60, 30, 'Dragon'],
    ['Đoạn Đầu Đài (Đông Bắc)', 290, -350, 58, 33, 'ArchBanner'],
    ['Bỉ Ngạn Hoa Đài (Tây Nam)', -510, 280, 58, 27, 'Shrine'],
    ['Trầm Qua Khâu (Nam)', -170, 590, 54, 25, 'BellStructure'],
  ],
  skyIslands: ['Huyết Nguyệt Phù Đảo', 'Xích Vân Không Đảo', 'Tàn Hồn Đảo', 'Cửu U Tiên Đảo'],
  landmarks: [
    { id: 'lm-huyet-nguyet', name: t('Huyết Nguyệt Tế Đàn', 'Altar of the Blood Moon'), prefab: 'blood_moon', x: -190, z: 200 },
    { id: 'lm-cot-mon', name: t('Bạch Cốt Môn', 'Gate of White Bone'), prefab: 'bone_gate', x: 210, z: -180 },
    { id: 'lm-huyet-tinh-tru', name: t('Ngưng Huyết Trụ', 'Pillar of Clotted Blood'), prefab: 'obsidian_spire', x: 640, z: -100 },
  ],
  globe: { icon: '🩸', lon: 160, lat: -10, stroke: '#f87171', low: [0.34, 0.12, 0.14], high: [0.6, 0.2, 0.2] },
};
