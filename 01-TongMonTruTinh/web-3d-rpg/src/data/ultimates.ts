import type { SynthAudio } from '../engine/audioSystem';
import type { ElementType, UltimateKind } from '../core/types';

type SoundCue = {
  [K in keyof SynthAudio]: SynthAudio[K] extends (...args: infer A) => void ? [K, ...A] : never;
}[keyof SynthAudio];

export interface UltimateHit {
  /** Extra reach added to the ultimate's radius. */
  pad: number;
  element: ElementType;
  critBonus: number;
  /** Seconds; bosses are immune. */
  stun?: number;
  burn?: number;
  shred?: number;
}

/** What an ultimate does once cast. The shared part (cost, aim, camera, signature VFX) lives in UltimateSystem. */
export interface UltimateSpec {
  sounds: SoundCue[];
  /** Hits every enemy in range with status effects. */
  hit?: UltimateHit;
  /** Plain area damage that also smashes destructibles. */
  area?: { element: ElementType };
  /** Fractions of max HP. */
  healSelf?: number;
  healSquad?: number;
  lifesteal?: { perHit: number; max: number };
  shieldSeconds?: number;
  hasteSeconds?: number;
  stormStrikes?: number;
  thunderAura?: boolean;
  toast?: string;
}

/** `Record` makes a missing entry a compile error when a new UltimateKind is added. */
export const ULTIMATE_SPECS: Record<UltimateKind, UltimateSpec> = {
  thunder_ancestor: {
    sounds: [['playThunderAncestorUlt']],
    thunderAura: true,
    stormStrikes: 7,
  },
  frost_domain: {
    sounds: [['playUltimateBurst', 'Kim'], ['playElementalReaction', 'melt']],
    hit: { pad: 1.0, stun: 2.8, element: 'Kim', critBonus: 0.35 },
  },
  phoenix_flame: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playElementalReaction', 'overload']],
    hit: { pad: 1.0, burn: 5.5, element: 'Hoa', critBonus: 0.3 },
  },
  lotus_bloom: {
    sounds: [['playUltimateBurst', 'Moc'], ['playHeal']],
    healSquad: 0.45,
    toast: '🌿 Thanh Đế Vạn Hoa Kiếm Trận đã hồi 45% HP cho toàn bộ Đội Hình 4 Nữ Tu!',
    area: { element: 'Moc' },
  },
  water_dragon: {
    sounds: [['playUltimateBurst', 'Thuy'], ['playHeal']],
    healSquad: 0.3,
    hit: { pad: 1.0, stun: 1.4, element: 'Thuy', critBonus: 0.25 },
  },
  blood_moon: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playSlash']],
    lifesteal: { perHit: 0.12, max: 0.48 },
    hit: { pad: 1.0, element: 'Hoa', critBonus: 1.0 },
  },
  golden_meteor: {
    sounds: [['playUltimateBurst', 'Tho']],
    hit: { pad: 1.2, stun: 2.5, shred: 9.0, element: 'Tho', critBonus: 0.45 },
  },
  starlight_rain: {
    sounds: [['playUltimateBurst', 'Kim']],
    area: { element: 'Kim' },
  },
  cat_flash_dance: {
    sounds: [['playUltimateBurst', 'Kim'], ['playHeal']],
    hit: { pad: 1.0, stun: 1.8, element: 'Kim', critBonus: 1.0 },
    healSelf: 0.28,
  },
  kimono_iaido: {
    sounds: [['playUltimateBurst', 'Loi'], ['playSlash']],
    thunderAura: true,
    hit: { pad: 1.1, stun: 2.4, element: 'Loi', critBonus: 0.65 },
  },
  dragon_emperor_seal: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playElementalReaction', 'overload']],
    shieldSeconds: 7.5,
    hit: { pad: 1.2, stun: 2.0, burn: 5.5, element: 'Hoa', critBonus: 0.4 },
  },
  abyss_armor_breaker: {
    sounds: [['playUltimateBurst', 'Ma']],
    lifesteal: { perHit: 0.12, max: 0.45 },
    hit: { pad: 1.1, shred: 9.0, element: 'Ma', critBonus: 1.0 },
  },
  tropical_wave: {
    sounds: [['playUltimateBurst', 'Thuy'], ['playHeal']],
    healSquad: 0.3,
    hit: { pad: 1.0, stun: 1.5, element: 'Thuy', critBonus: 0.35 },
  },
  ocean_breeze_vortex: {
    sounds: [['playUltimateBurst', 'Moc'], ['playHeal']],
    healSquad: 0.35,
    hasteSeconds: 7.0,
    area: { element: 'Moc' },
  },
  nine_tail_fox_fire: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playElementalReaction', 'overload']],
    lifesteal: { perHit: 0.3, max: 0.3 },
    hit: { pad: 1.0, burn: 6.0, element: 'Hoa', critBonus: 1.0 },
  },
  dream_butterfly_storm: {
    sounds: [['playUltimateBurst', 'Loi']],
    hit: { pad: 1.0, stun: 2.2, element: 'Loi', critBonus: 1.0 },
  },
  sunflower_radiance: {
    sounds: [['playUltimateBurst', 'Tho'], ['playHeal']],
    healSquad: 0.25,
    hit: { pad: 1.1, stun: 2.4, shred: 9.0, element: 'Tho', critBonus: 0.45 },
  },
  shadow_velvet_storm: {
    sounds: [['playUltimateBurst', 'Loi']],
    hit: { pad: 1.0, stun: 2.2, element: 'Loi', critBonus: 0.65 },
  },
  bikini_tidal_bloom: {
    sounds: [['playUltimateBurst', 'Thuy'], ['playHeal']],
    healSquad: 0.32,
    hit: { pad: 1.0, stun: 1.8, element: 'Thuy', critBonus: 0.4 },
  },
  midnight_cat_inferno: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playElementalReaction', 'overload']],
    lifesteal: { perHit: 0.28, max: 0.28 },
    hit: { pad: 1.0, burn: 6.0, element: 'Hoa', critBonus: 0.8 },
  },
  sakura_charm_tempest: {
    sounds: [['playUltimateBurst', 'Moc'], ['playHeal']],
    healSquad: 0.35,
    area: { element: 'Moc' },
  },
  amethyst_blade_sanctum: {
    sounds: [['playUltimateBurst', 'Kim']],
    shieldSeconds: 6.0,
    hit: { pad: 1.0, stun: 2.4, element: 'Kim', critBonus: 0.5 },
  },
  phoenix_empress_ascension: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playElementalReaction', 'overload']],
    healSquad: 0.35,
    shieldSeconds: 6.5,
    hit: { pad: 1.2, stun: 2.2, burn: 6.5, element: 'Hoa', critBonus: 0.65 },
  },
  abyssal_empress_domain: {
    sounds: [['playUltimateBurst', 'Kim'], ['playElementalReaction', 'melt']],
    hit: { pad: 1.2, stun: 3.0, shred: 10.0, element: 'Kim', critBonus: 0.75 },
  },
  wind_blade_storm: {
    sounds: [['playUltimateBurst', 'Kim']],
    hit: { pad: 1.0, element: 'Kim', critBonus: 1.0 },
  },
  school_sakura_barrage: {
    sounds: [['playUltimateBurst', 'Loi']],
    thunderAura: true,
    hit: { pad: 1.0, stun: 1.6, element: 'Loi', critBonus: 0.45 },
  },
  bushido_thunder_fang: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playSlash'], ['playElementalReaction', 'overload']],
    hit: { pad: 1.0, burn: 5.5, element: 'Hoa', critBonus: 0.6 },
  },
  summer_spike_tsunami: {
    sounds: [['playUltimateBurst', 'Thuy'], ['playHeal']],
    healSquad: 0.3,
    hit: { pad: 1.0, stun: 1.6, element: 'Thuy', critBonus: 0.35 },
  },
  neon_punk_shockwave: {
    sounds: [['playUltimateBurst', 'Loi']],
    hit: { pad: 1.0, stun: 2.4, element: 'Loi', critBonus: 0.5 },
  },
  crimson_velvet_burst: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playSlash'], ['playElementalReaction', 'overload']],
    lifesteal: { perHit: 0.12, max: 0.45 },
    hit: { pad: 1.0, burn: 5.0, element: 'Hoa', critBonus: 1.0 },
  },
  violet_acrobat_nova: {
    sounds: [['playUltimateBurst', 'Ma']],
    hit: { pad: 1.0, shred: 9.0, element: 'Ma', critBonus: 0.6 },
  },
  candy_dream_vortex: {
    sounds: [['playUltimateBurst', 'Moc'], ['playHeal']],
    healSquad: 0.35,
    area: { element: 'Moc' },
  },
  ninefold_wraith_eclipse: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playElementalReaction', 'overload']],
    hit: { pad: 1.0, burn: 6.0, element: 'Hoa', critBonus: 1.0 },
  },
  snowberry_frost_bloom: {
    sounds: [['playUltimateBurst', 'Kim'], ['playElementalReaction', 'melt']],
    hit: { pad: 1.0, stun: 2.6, element: 'Kim', critBonus: 0.5 },
  },
  vampire_crimson_domain: {
    sounds: [['playUltimateBurst', 'Hoa'], ['playSlash']],
    lifesteal: { perHit: 0.12, max: 0.48 },
    hit: { pad: 1.0, element: 'Hoa', critBonus: 1.0 },
  },
  hoodie_azure_pulse: {
    sounds: [['playUltimateBurst', 'Thuy'], ['playHeal']],
    healSquad: 0.35,
    hit: { pad: 1.0, stun: 1.6, element: 'Thuy', critBonus: 0.3 },
  },
};
