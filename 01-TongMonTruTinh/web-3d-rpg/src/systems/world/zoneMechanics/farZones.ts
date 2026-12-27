import { t, type FarZoneId } from '../../../data/zones/far/types';
import { BoonMechanic, type BoonSpec } from './boon';
import { ExposureMechanic, type ExposureSpec } from './exposure';
import { GuardTrialMechanic } from './guardTrial';
import { StarfallMechanic } from './starfall';
import type { MechanicContext, ZoneMechanic } from './types';
import { UpdraftMechanic, type UpdraftSpec } from './updraft';

type MechanicClass = new (ctx: MechanicContext) => ZoneMechanic;

const exposure = (spec: ExposureSpec): MechanicClass => class extends ExposureMechanic {
  constructor(ctx: MechanicContext) {
    super(ctx, spec);
  }
};
const boon = (spec: BoonSpec): MechanicClass => class extends BoonMechanic {
  constructor(ctx: MechanicContext) {
    super(ctx, spec);
  }
};
const updraft = (spec: UpdraftSpec): MechanicClass => class extends UpdraftMechanic {
  constructor(ctx: MechanicContext) {
    super(ctx, spec);
  }
};

/** What each far zone asks of the traveller. */
export const FAR_MECHANICS: Record<FarZoneId, MechanicClass> = {
  lotus_marsh: boon({
    signal: 'mechanic:lien_dai', look: 'lotus', color: 0xf9a8d4, barColor: '#f9a8d4', icon: '🪷',
    node: t('Liên Đài', 'Lotus Seat'), boon: t('Liên Hoa Hộ Thể', 'Lotus Ward'),
    prompt: t('[E] Tọa thiền trên Liên Đài', '[E] Meditate on the Lotus Seat'),
    effect: t('Hồi 40% máu, giảm 35% sát thương nhận', 'Heals 40%, take 35% less damage'),
    channel: 1.8, duration: 60, heal: 0.4, incoming: 0.65,
  }),
  maple_hills: boon({
    signal: 'mechanic:thu_y', look: 'maple', color: 0xffa24a, barColor: '#fb923c', icon: '🍁',
    node: t('Phong Linh', 'Spirit Maple'), boon: t('Thu Ý', 'Will of Autumn'),
    prompt: t('[E] Lắng nghe lá rơi', '[E] Listen to the falling leaves'),
    effect: t('Sát thương +40%, hạ địch kéo dài thêm 6 giây', '+40% damage, each kill adds 6 seconds'),
    channel: 1.8, duration: 45, outgoing: 1.4, onKill: { extend: 6 },
  }),
  poison_jungle: exposure({
    signal: 'mechanic:giai_doc', look: 'spring', color: 0x7dffce, barColor: '#c084fc', icon: '☠️', safeIcon: '🌿',
    label: t('Độc Chướng', 'Miasma'), counts: 'up', gainPerS: 1.4, hero: { element: 'Moc', resist: 0.45 },
    hints: {
      safe: t('Độc đang được rửa sạch', 'The poison is washing away'),
      low: t('Giải Độc Tuyền và thôn làng rửa được độc', 'Clean springs and villages wash it off'),
      high: t('Độc ngấm sâu: tìm vòng sáng xanh ngọc', 'The poison runs deep: find a jade ring'),
      full: t('Tới Giải Độc Tuyền ngay', 'Reach a clean spring now'),
    },
  }),
  desert_sea: exposure({
    signal: 'mechanic:gieng_co', look: 'well', color: 0x7fe6f5, barColor: '#fbbf24', icon: '☀️', safeIcon: '💧',
    label: t('Nắng Thiêu', 'Scorching Sun'), counts: 'up', gainPerS: 1.5, hero: { element: 'Hoa', resist: 0.5 },
    strength: (app) => (app.timeOfDay === 'night' ? 0 : app.timeOfDay === 'day' ? 1 : 0.5),
    slows: true,
    hints: {
      safe: t('Đang giải nhiệt', 'Cooling down'),
      low: t('Giếng cổ và bóng mát làng mạc giúp giải nhiệt', 'Old wells and village shade cool you'),
      high: t('Say nắng, chân nặng dần: tìm giếng', 'Sunstruck, legs like lead: find a well'),
      full: t('Tới giếng cổ hoặc chờ đêm xuống [T]', 'Reach a well or wait for night [T]'),
      asleep: t('Đêm sa mạc mát lạnh: đi đường lúc này', 'The desert night is cool: travel now'),
    },
  }),
  azure_isles: updraft({ signal: 'mechanic:voi_rong', icon: '🌊', label: t('Vòi Rồng', 'Waterspout'), color: 0x8fe9ff, barColor: '#67e8f9' }),
  coral_palace: exposure({
    signal: 'mechanic:bong_khi', look: 'bubble', color: 0xbfefff, barColor: '#7dd3fc', icon: '🫧', safeIcon: '🫧',
    label: t('Dưỡng Khí', 'Breath'), counts: 'down', gainPerS: 1.3, hero: { element: 'Thuy', resist: 0.35 }, gravityScale: 0.42,
    hints: {
      safe: t('Phổi đang đầy lại', 'Filling your lungs'),
      low: t('Dưới biển nhảy rất cao; Bong Bóng Khí cho dưỡng khí', 'You leap high down here; air bubbles restore breath'),
      high: t('Sắp hết hơi: tìm Bong Bóng Khí', 'Running out: find an air bubble'),
      full: t('Tới Bong Bóng Khí ngay', 'Reach an air bubble now'),
    },
  }),
  blood_sea: boon({
    signal: 'mechanic:huyet_te', look: 'blood', color: 0xff3b2c, barColor: '#f87171', icon: '🩸',
    node: t('Huyết Đàn', 'Blood Altar'), boon: t('Huyết Nộ', 'Blood Fury'),
    prompt: t('[E] Huyết Tế (mất 30% máu)', '[E] Offer blood (30% of your life)'),
    effect: t('Sát thương +70%, hạ địch hồi 6% máu', '+70% damage, each kill heals 6%'),
    channel: 0, duration: 40, blood: true, outgoing: 1.7, onKill: { heal: 0.06 },
  }),
  nether_land: exposure({
    signal: 'mechanic:hon_dang', look: 'lamp', color: 0x7dffd0, barColor: '#94a3b8', icon: '👻', safeIcon: '🏮',
    label: t('Âm Khí', 'Yin Qi'), counts: 'up', gainPerS: 1.3, hero: { element: 'Ma', resist: 0.4 },
    strength: (app) => (app.timeOfDay === 'night' ? 1.5 : 1),
    slows: true,
    hints: {
      safe: t('Hồn Đăng đang xua âm khí', 'The soul lamp burns it away'),
      low: t('Đi theo ánh Hồn Đăng; ban đêm âm khí dày gấp rưỡi', 'Follow the soul lamps; at night the Yin is half again as thick'),
      high: t('Lạnh gáy, chân nặng: quay lại ánh đèn', 'A chill, heavy legs: turn back to a lamp'),
      full: t('Tới Hồn Đăng ngay', 'Reach a soul lamp now'),
    },
  }),
  crystal_realm: boon({
    signal: 'mechanic:cong_huong', look: 'crystal', color: 0xc4a5ff, barColor: '#c4b5fd', icon: '💎',
    node: t('Cộng Hưởng Thạch', 'Resonant Crystal'), boon: t('Cộng Hưởng', 'Resonance'),
    prompt: t('[E] Gõ Cộng Hưởng Thạch', '[E] Strike the crystal'),
    effect: t('Sóng âm liên tục đánh yêu ma quanh ngươi', 'Waves of sound strike the demons around you'),
    channel: 0, duration: 50, waves: { every: 2.2, radius: 9, power: 1.1 },
  }),
  cloud_isles: updraft({ signal: 'mechanic:phong_nhan', icon: '🌀', label: t('Phong Nhãn', 'Eye of the Wind'), color: 0xffffff, barColor: '#e0f2fe' }),
  starfall_plain: StarfallMechanic,
  heaven_court: GuardTrialMechanic,
};
