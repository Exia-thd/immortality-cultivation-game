import { pairs, t, type FarZoneSpec } from './types';

/** A land cut like a gem, where every blow finds an echo. */
export const CRYSTAL_REALM: FarZoneSpec = {
  id: 'crystal_realm',
  name: t('Thủy Tinh Giới', 'Crystal Realm'),
  subtitle: 'Đông Hỏa Cốc · Cấp 16–29 · Đất cắt như ngọc · Cộng Hưởng dội đòn',
  levels: [16, 29],
  realm: 'Nguyên Anh → Hóa Thần',
  gridCol: 3,
  gridRow: 1,
  tier: 6,
  weather: 'float',
  liquid: 'none',
  minimapColor: '#8a5cc8',
  hazard: 'lightning_obelisk',
  mobs: ['paladin', 'warrior', 'mage'],
  miniBoss: { name: 'Tinh Giáp Hộ Vệ', model: 'Paladin' },
  boss: { name: 'Vạn Tượng Kính Ma', model: 'Paladin' },
  palette: {
    sky: { zenith: 0x6a6cd0, horizon: 0xe4d0f0, tint: 0.7, sunGlow: 0xffe4fa },
    fogDensity: 0.0012,
    light: { sun: 0xfff0fc, sunIntensity: 2.3, ambientSky: 0xe0d4fa, ambientGround: 0x7a6a9c, ambient: 0.65 },
    toon: { shadowTint: 0x8c80dc, rim: 0xffdcff },
    terrain: { albedo: 0.88, ground: 0x9a8cc0, accent: 0xb4c4e4, cliff: 0x7c78b0, meadow: 0xa89cd0, shore: 0xc0b4dc, peak: 0xfaf0ff, road: 0xbcb0cc, riverbed: 0x7a8ccc },
    grass: { base: 0x5c5aa0, tip: 0xa8a4e8, accent: 0xff9ae8 },
    foliage: { tint: 0xb490f0, tintAmount: 0.6, snow: 0.15 },
    particle: 0xf0c8ff,
    grade: { shadow: 0xeae6ff, highlight: 0xfff4ff, saturation: 1.12, contrast: 1.04 },
    godRays: 0.5,
    cloudSea: { color: 0xfaf0ff, shade: 0xb4a4dc },
  },
  bladeHeight: 0.34,
  ground: 'rock_wall_02',
  paving: 0xd8cce8,
  flora: { trees: ['PineTree_Snow_1', 'CommonTree_1'], studioTrees: ['PhFirTree'], studioAccents: ['CrystalCluster', 'CrystalCluster', 'PhShrub03'], studioRocks: ['PhRock07', 'PhRock09'], rocks: ['Rock_Snow_1', 'Rock_3'], hasFlowers: true, sakuraChance: 0.06, density: 0.6 },
  skyTree: 'PhFirTree',
  village: { wall: 0xf0e8f8, timber: 0x4a3c70, roof: 0x6a5cb0, roofAlt: 0x4c84b4, stone: 0xa098bc, cloth: 0xe080c0, window: 0xf4d0ff },
  bodies: ['VrmElderFemale', 'VrmFlowerGirl', 'VrmXianYi'],
  prefabs: ['crystal_crown', 'prism_gate', 'ice_spire'],
  portalColor: 0xd8b4fe,
  camp: t('Trại Lăng Kính', 'Prism Camp'),
  villages: pairs(`Thôn Mài Ngọc|Gemcutter Village
Trấn Thất Sắc|Seven Colours Town
Xóm Tiếng Vang|Echo Hamlet
Làng Gương Vỡ|Broken Mirror Village
Ải Lăng Kính|Prism Pass
Thôn Cầu Vồng|Rainbow Village
Trại Đào Tinh|Crystal Digger Camp
Bến Ánh Sáng|Light Landing
Thôn Tử Tinh|Amethyst Village
Làng Chuông Gió|Windchime Village
Xóm Pha Lê|Glass Hamlet
Trấn Minh Kính|Bright Mirror Town
Thôn Bóng Đôi|Twin Shadow Village
Trại Kim Cương|Diamond Camp
Làng Im Lặng|Hush Village
Ải Vô Ảnh|No Reflection Pass`),
  steles: [
    t('Mỗi mặt tinh thạch soi ra một ngươi khác nhau. Kẻ khôn hỏi: ai đang nhìn?', 'Each facet shows a different you. The wise ask: which one is looking?'),
    t('Đất này lớn lên theo tiếng nói. Lời dối trá mọc thành gai.', 'This land grows with speech. Lies grow into thorns.'),
    t('Kính Ma không có mặt thật. Nó đánh cắp gương mặt cuối cùng người ta muốn thấy.', 'The Mirror Demon has no face of its own. It steals the last one you hoped to see.'),
  ],
  elder: { name: 'Lưu Ly Tiên Sinh (Trưởng Lão Nam)', title: 'Thợ Mài Ngọc Vạn Năm', gender: 'male', model: 'VrmXianYi', greeting: 'Gõ vào tinh thạch trước khi đánh, nó sẽ đánh cùng ngươi. Vạn Tượng Kính Ma ở đỉnh Tây Nam, đừng tin mặt nó!' },
  guide: { name: t('Cô Nương Gõ Khánh', 'The Chime Girl'), title: t('Người Nghe Đá Hát', 'Listener of Stones'), model: 'VrmFoxFairy', height: 1.68 },
  lesson: {
    title: t('Đá Cũng Biết Hát', 'Stones That Sing'),
    summary: t('Gõ một Cộng Hưởng Thạch, mỗi đòn của ngươi sẽ vang ra xung quanh.', 'Strike a resonant crystal and each of your blows rings out around you.'),
    goal: t('Đánh thức 2 Cộng Hưởng Thạch [E]', 'Wake 2 Resonant Crystals [E]'),
    signal: 'mechanic:cong_huong',
    count: 2,
    offer: t('Suỵt... nghe không? Khối đá kia đang hát nốt La. Ngươi gõ vào thử xem, nó thích người lạ lắm.', 'Shh... do you hear it? That crystal is humming. Give it a tap, it loves strangers.'),
    accept: t('Để ta gõ.', 'Let me try.'),
    accepted: t('Lúc nó còn ngân, cứ vài nhịp là sóng âm sẽ đập vào mọi kẻ thù quanh ngươi.', 'While it rings, a wave of sound will strike every enemy around you, beat after beat.'),
    active: t('Khối lớn nhất, sáng tím nhất. Nó đang đợi.', 'The biggest one, the most violet. It is waiting.'),
    done: t('Ngươi gõ đúng nhịp đấy! Đá bảo ngươi có tai.', 'You kept the beat! The stones say you have an ear.'),
  },
  heights: [
    ['Vạn Tượng Kính Đài (Tây Nam)', -420, 420, 74, 36, 'MainAltar'],
    ['Thất Thải Đỉnh (Đông Bắc)', 420, -330, 60, 32, 'Shrine'],
    ['Hồi Âm Cốc (Đông Nam)', 350, 470, 58, 26, 'BellStructure'],
    ['Tử Tinh Lĩnh (Tây Bắc)', -400, -400, 58, 34, 'ArchBanner'],
    ['Lăng Quang Nhai (Đông)', 640, 160, 54, 28, 'Shrine'],
  ],
  skyIslands: ['Lưu Ly Phù Đảo', 'Hồng Nghê Không Đảo', 'Tinh Phách Đảo', 'Thất Huyền Tiên Đảo'],
  landmarks: [
    { id: 'lm-tinh-vuong', name: t('Tinh Vương Miện', 'The Crystal Crown'), prefab: 'crystal_crown', x: 190, z: 180 },
    { id: 'lm-lang-kinh-mon', name: t('Lăng Kính Môn', 'The Prism Gate'), prefab: 'prism_gate', x: -190, z: -200 },
    { id: 'lm-huyen-tinh-tru', name: t('Huyền Tinh Trụ', 'The Dark Star Spire'), prefab: 'ice_spire', x: 170, z: -640 },
  ],
  globe: { icon: '💎', lon: 78, lat: -10, stroke: '#d8b4fe', low: [0.46, 0.4, 0.66], high: [0.8, 0.74, 0.94] },
};
