import type { ElementType } from '../core/types';
export type SfxKey =
  | 'sword_slash_1'
  | 'sword_slash_2'
  | 'sword_slash_3'
  | 'thunderclap'
  | 'draw_sword_1'
  | 'draw_sword_2'
  | 'blade_slice_1'
  | 'blade_slice_2'
  | 'dash_whoosh_1'
  | 'dash_whoosh_2'
  | 'coin_pickup_1'
  | 'coin_pickup_2'
  | 'door_open'
  | 'wood_break'
  | 'hit_normal_1'
  | 'hit_normal_2'
  | 'hit_crit_1'
  | 'hit_crit_2'
  | 'temple_bell'
  | 'crystal_chime'
  | 'step_grass_1'
  | 'step_grass_2'
  | 'step_grass_3'
  | 'step_stone_1'
  | 'step_stone_2'
  | 'step_stone_3'
  | 'step_snow_1'
  | 'step_snow_2';

export const BGM_PATHS = {
  explore: '/audio/bgm/guzheng_explore.mp3',
  boss: '/audio/bgm/boss_battle.ogg',
  ambience: '/audio/bgm/nature_ambience.ogg',
} as const;

export const SFX_PATHS: Record<SfxKey, string> = {
  sword_slash_1: '/audio/sfx/sword_slash_1.mp3',
  sword_slash_2: '/audio/sfx/sword_slash_2.mp3',
  sword_slash_3: '/audio/sfx/sword_slash_3.mp3',
  thunderclap: '/audio/sfx/thunderclap.wav',
  draw_sword_1: '/audio/sfx/draw_sword_1.ogg',
  draw_sword_2: '/audio/sfx/draw_sword_2.ogg',
  blade_slice_1: '/audio/sfx/blade_slice_1.ogg',
  blade_slice_2: '/audio/sfx/blade_slice_2.ogg',
  dash_whoosh_1: '/audio/sfx/dash_whoosh_1.ogg',
  dash_whoosh_2: '/audio/sfx/dash_whoosh_2.ogg',
  coin_pickup_1: '/audio/sfx/coin_pickup_1.ogg',
  coin_pickup_2: '/audio/sfx/coin_pickup_2.ogg',
  door_open: '/audio/sfx/door_open.ogg',
  wood_break: '/audio/sfx/wood_break.ogg',
  hit_normal_1: '/audio/sfx/hit_normal_1.ogg',
  hit_normal_2: '/audio/sfx/hit_normal_2.ogg',
  hit_crit_1: '/audio/sfx/hit_crit_1.ogg',
  hit_crit_2: '/audio/sfx/hit_crit_2.ogg',
  temple_bell: '/audio/sfx/temple_bell.ogg',
  crystal_chime: '/audio/sfx/crystal_chime.ogg',
  step_grass_1: '/audio/sfx/step_grass_1.ogg',
  step_grass_2: '/audio/sfx/step_grass_2.ogg',
  step_grass_3: '/audio/sfx/step_grass_3.ogg',
  step_stone_1: '/audio/sfx/step_stone_1.ogg',
  step_stone_2: '/audio/sfx/step_stone_2.ogg',
  step_stone_3: '/audio/sfx/step_stone_3.ogg',
  step_snow_1: '/audio/sfx/step_snow_1.ogg',
  step_snow_2: '/audio/sfx/step_snow_2.ogg',
};

export type FootstepSurface = 'grass' | 'stone' | 'snow';

/**
 * Hybrid Open-Source Real-Sample + Dynamic BGM Crossfade + Web Audio Synth Engine:
 * - Streams Chinese Guzheng exploration BGM, Nature forest ambience & Boss battle BGM with smooth crossfades
 * - Decodes & plays 28 CC0 / CC-BY real SFX samples with pitch jitter & variant cycling (zero repetition!)
 * - Gracefully layers or falls back to procedural Web Audio whenever samples are still warming up
 */
export class SynthAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly sampleBuffers = new Map<SfxKey, AudioBuffer>();
  private samplesLoading = false;

  private exploreAudio: HTMLAudioElement | null = null;
  private bossAudio: HTMLAudioElement | null = null;
  private ambienceAudio: HTMLAudioElement | null = null;
  private bgmInitialized = false;
  private bgmStarted = false;
  private exploreVol = 0;
  private bossVol = 0;
  private ambienceVol = 0;

  muted = false;
  bgmMuted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined' && window.AudioContext) {
      this.ctx = new AudioContext();
      this.preloadSfxBuffers();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Starts background decoding of all 28 open-source SFX samples once AudioContext is available */
  private preloadSfxBuffers(): void {
    if (this.samplesLoading || !this.ctx || typeof fetch === 'undefined') return;
    this.samplesLoading = true;
    const ctx = this.ctx;

    const keys = Object.keys(SFX_PATHS) as SfxKey[];
    for (const key of keys) {
      void (async () => {
        try {
          const res = await fetch(SFX_PATHS[key]);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const decoded = await ctx.decodeAudioData(arr);
          this.sampleBuffers.set(key, decoded);
        } catch {
          // Safe fallback to synth if an individual audio file fails to decode
        }
      })();
    }
  }

  /** Initializes streaming HTMLAudioElement tracks for Guzheng BGM, Boss BGM & Nature Ambience */
  private ensureBgmElements(): void {
    if (this.bgmInitialized || typeof Audio === 'undefined') return;
    this.bgmInitialized = true;

    const makeTrack = (src: string): HTMLAudioElement => {
      const a = new Audio(src);
      a.loop = true;
      a.preload = 'auto';
      a.volume = 0;
      return a;
    };

    this.exploreAudio = makeTrack(BGM_PATHS.explore);
    this.bossAudio = makeTrack(BGM_PATHS.boss);
    this.ambienceAudio = makeTrack(BGM_PATHS.ambience);
  }

  /** Call on first user interaction (click/keydown) to unlock AudioContext & start Guzheng BGM smoothly */
  unlockAndStartBgm(): void {
    this.ensureContext();
    this.ensureBgmElements();
    if (this.bgmStarted || this.muted || this.bgmMuted) return;
    this.bgmStarted = true;

    for (const track of [this.exploreAudio, this.bossAudio, this.ambienceAudio]) {
      if (!track) continue;
      void track.play().catch(() => {
        // Browser blocked autoplay before user gesture; allow retry on next interaction
        this.bgmStarted = false;
      });
    }
  }

  /** Smoothly crossfades Guzheng Exploration + Nature Ambience <-> Epic Boss Battle BGM every frame */
  updateBgm(dt: number, inBossBattle: boolean, isOpenWorld: boolean): void {
    if (!this.bgmInitialized) return;
    const silent = this.muted || this.bgmMuted || !this.bgmStarted;
    const targetExplore = silent ? 0 : inBossBattle ? 0 : 0.28;
    const targetBoss = silent ? 0 : inBossBattle ? 0.3 : 0;
    const targetAmbience = silent ? 0 : isOpenWorld ? (inBossBattle ? 0.06 : 0.16) : 0.05;

    const k = 1 - Math.exp(-2.2 * Math.min(0.1, dt));
    this.exploreVol += (targetExplore - this.exploreVol) * k;
    this.bossVol += (targetBoss - this.bossVol) * k;
    this.ambienceVol += (targetAmbience - this.ambienceVol) * k;

    if (this.exploreAudio) this.exploreAudio.volume = Math.max(0, Math.min(1, this.exploreVol));
    if (this.bossAudio) this.bossAudio.volume = Math.max(0, Math.min(1, this.bossVol));
    if (this.ambienceAudio) this.ambienceAudio.volume = Math.max(0, Math.min(1, this.ambienceVol));
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      if (this.exploreAudio) this.exploreAudio.volume = 0;
      if (this.bossAudio) this.bossAudio.volume = 0;
      if (this.ambienceAudio) this.ambienceAudio.volume = 0;
    } else if (!this.bgmMuted) {
      this.unlockAndStartBgm();
    }
    return this.muted;
  }

  toggleBgm(): boolean {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmMuted) {
      if (this.exploreAudio) this.exploreAudio.volume = 0;
      if (this.bossAudio) this.bossAudio.volume = 0;
      if (this.ambienceAudio) this.ambienceAudio.volume = 0;
    } else if (!this.muted) {
      this.unlockAndStartBgm();
    }
    return this.bgmMuted;
  }

  private playSample(
    keys: readonly SfxKey[],
    volume = 0.35,
    pitchJitter = 0.08,
    delay = 0,
    maxDuration?: number
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const available = keys.filter((k) => this.sampleBuffers.has(k));
    if (available.length === 0) return false;

    const chosen = available[Math.floor(Math.random() * available.length)];
    const buf = this.sampleBuffers.get(chosen);
    if (!buf) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.5, 1 + (Math.random() * 2 - 1) * pitchJitter);

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(volume, now);
    if (maxDuration && maxDuration < buf.duration) {
      gain.gain.setValueAtTime(volume, now + Math.max(0.05, maxDuration - 0.25));
      gain.gain.exponentialRampToValueAtTime(0.001, now + maxDuration);
    }

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, 0, maxDuration);
    return true;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 2;
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.55 + last * 1.8;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private playTone(opts: {
    freqStart: number;
    freqEnd: number;
    duration: number;
    type?: OscillatorType;
    gain?: number;
    delay?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(opts.freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), now + opts.duration);

    gain.gain.setValueAtTime(opts.gain ?? 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + opts.duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  }

  private playFilteredNoise(opts: {
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd: number;
    duration: number;
    gain: number;
    delay?: number;
  }): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(opts.freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + opts.duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(opts.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + opts.duration + 0.04);
  }

  playSlash(): void {
    const played = this.playSample(['sword_slash_1', 'sword_slash_2', 'sword_slash_3'], 0.34, 0.12);
    this.playSample(['blade_slice_1', 'blade_slice_2'], 0.24, 0.1);
    if (!played) {
      this.playTone({ freqStart: 520, freqEnd: 150, duration: 0.13, type: 'sawtooth', gain: 0.11 });
    }
  }

  playDrawSword(): void {
    if (!this.playSample(['draw_sword_1', 'draw_sword_2'], 0.38, 0.08)) {
      this.playSlash();
    }
  }

  playFootstep(surface: FootstepSurface = 'grass', isSprint = false): void {
    const vol = isSprint ? 0.24 : 0.16;
    if (surface === 'stone') {
      this.playSample(['step_stone_1', 'step_stone_2', 'step_stone_3'], vol, 0.12);
    } else if (surface === 'snow') {
      this.playSample(['step_snow_1', 'step_snow_2'], vol, 0.12);
    } else {
      this.playSample(['step_grass_1', 'step_grass_2', 'step_grass_3'], vol, 0.12);
    }
  }

  playBreakProp(): void {
    if (!this.playSample(['wood_break'], 0.44, 0.12)) {
      this.playHit(false);
    }
  }

  playCoinPickup(): void {
    if (!this.playSample(['coin_pickup_1', 'coin_pickup_2'], 0.32, 0.08)) {
      this.playOrbCollect();
    }
  }

  playCast(): void {
    this.playSample(['crystal_chime'], 0.24, 0.12);
    this.playTone({ freqStart: 320, freqEnd: 780, duration: 0.22, type: 'sine', gain: 0.11 });
  }

  /** Crisp electric arc snap for Chain Lightning & Thunder Slash! */
  playElectricCrack(delay = 0): void {
    this.playFilteredNoise({
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 780,
      duration: 0.11,
      gain: 0.13,
      delay,
    });
    this.playTone({ freqStart: 1650, freqEnd: 290, duration: 0.09, type: 'sawtooth', gain: 0.08, delay });
  }

  /** Multi-layered Lôi Tổ Thunderclap: real recorded thunderclap.wav + electric snap + sub-bass! */
  playLightning(heavy = false): void {
    this.playElectricCrack(0);
    const playedReal = this.playSample(['thunderclap'], heavy ? 0.48 : 0.32, 0.08, 0.02, heavy ? 2.4 : 1.35);
    if (!playedReal) {
      this.playFilteredNoise({
        filterType: 'lowpass',
        freqStart: heavy ? 520 : 420,
        freqEnd: 75,
        duration: heavy ? 1.45 : 0.92,
        gain: heavy ? 0.26 : 0.19,
        delay: 0.03,
      });
    }
    this.playTone({
      freqStart: heavy ? 92 : 110,
      freqEnd: 32,
      duration: heavy ? 0.6 : 0.38,
      type: 'sine',
      gain: heavy ? 0.18 : 0.12,
      delay: 0.02,
    });
  }

  /** Epic rolling multi-strike Lôi Tổ Giáng Lâm thunder storm crescendo! */
  playThunderAncestorUlt(): void {
    this.playSample(['temple_bell'], 0.4, 0.05);
    this.playLightning(true);
    this.playElectricCrack(0.16);
    this.playElectricCrack(0.34);
  }

  /** The moment an ultimate lands; thunder is only for the lightning element. */
  playUltimateBurst(element: ElementType): void {
    const boom = (from: number, to: number, gain: number, duration = 0.55): void => this.playTone({ freqStart: from, freqEnd: to, duration, type: 'sine', gain });
    const rush = (from: number, to: number, gain: number, duration: number): void => this.playFilteredNoise({ filterType: 'lowpass', freqStart: from, freqEnd: to, duration, gain });
    switch (element) {
      case 'Loi':
        this.playLightning(true);
        break;
      case 'Hoa':
        rush(1500, 130, 0.26, 0.9);
        boom(130, 38, 0.2);
        break;
      case 'Thuy':
        this.playWaterSplash(1);
        rush(900, 260, 0.2, 0.85);
        boom(105, 45, 0.12);
        break;
      case 'Moc':
        rush(2300, 620, 0.12, 0.8);
        this.playSample(['crystal_chime'], 0.3, 0.08);
        break;
      case 'Kim':
        this.playSlash();
        this.playTone({ freqStart: 1900, freqEnd: 940, duration: 0.45, type: 'triangle', gain: 0.09 });
        boom(120, 50, 0.13);
        break;
      case 'Tho':
        rush(420, 60, 0.34, 0.85);
        boom(92, 28, 0.26, 0.7);
        break;
      case 'Ma':
        rush(700, 90, 0.2, 0.8);
        this.playTone({ freqStart: 150, freqEnd: 44, duration: 0.7, type: 'sawtooth', gain: 0.1 });
        break;
    }
  }

  playHit(isCrit = false): void {
    const played = isCrit
      ? this.playSample(['hit_crit_1', 'hit_crit_2', 'sword_slash_2'], 0.38, 0.1)
      : this.playSample(['hit_normal_1', 'hit_normal_2'], 0.32, 0.12);
    if (!played) {
      this.playTone({
        freqStart: isCrit ? 640 : 210,
        freqEnd: isCrit ? 220 : 75,
        duration: isCrit ? 0.18 : 0.11,
        type: isCrit ? 'square' : 'triangle',
        gain: isCrit ? 0.14 : 0.12,
      });
    }
  }

  playDash(): void {
    const played = this.playSample(['dash_whoosh_1', 'dash_whoosh_2'], 0.36, 0.1);
    if (!played) {
      this.playTone({ freqStart: 280, freqEnd: 540, duration: 0.14, type: 'sine', gain: 0.09 });
    }
  }

  playHeal(): void {
    this.playSample(['crystal_chime'], 0.28, 0.06);
    this.playTone({ freqStart: 440, freqEnd: 660, duration: 0.2, type: 'sine', gain: 0.1 });
    this.playTone({ freqStart: 660, freqEnd: 880, duration: 0.24, type: 'sine', gain: 0.09, delay: 0.1 });
  }

  playChestOpen(): void {
    this.playSample(['coin_pickup_1', 'coin_pickup_2'], 0.42, 0.06);
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.playTone({ freqStart: f, freqEnd: f * 1.03, duration: 0.2, type: 'triangle', gain: 0.09, delay: idx * 0.07 });
    });
  }

  playBreakthrough(): void {
    this.playSample(['temple_bell'], 0.48, 0.04);
    [392, 523, 659, 784, 1046].forEach((f, idx) => {
      this.playTone({ freqStart: f, freqEnd: f * 1.05, duration: 0.35, type: 'sine', gain: 0.11, delay: idx * 0.09 });
    });
  }

  playGateOpen(): void {
    const played = this.playSample(['door_open'], 0.42, 0.06);
    if (!played) {
      this.playTone({ freqStart: 130, freqEnd: 62, duration: 0.55, type: 'sawtooth', gain: 0.14 });
    }
  }

  /** Rising electrical resonance pulse when crossing Charge Tier 1/2/3 */
  playChargeTier(tier: number): void {
    const baseFreq = tier === 3 ? 880 : tier === 2 ? 587 : 392;
    this.playTone({ freqStart: baseFreq * 0.85, freqEnd: baseFreq * 1.18, duration: 0.22, type: 'triangle', gain: 0.11 });
    this.playElectricCrack(0.02);
    if (tier === 3) {
      this.playSample(['temple_bell', 'crystal_chime'], 0.38, 0.06);
      this.playTone({ freqStart: 1318, freqEnd: 1568, duration: 0.3, type: 'sine', gain: 0.12, delay: 0.04 });
    }
  }

  /** Devastating Thunder Emperor release boom scaled by Charge Tier 1..3 */
  playChargeRelease(tier: number): void {
    this.playSample(['sword_slash_1', 'sword_slash_3'], 0.42, 0.08);
    this.playLightning(tier >= 2);
    this.playTone({
      freqStart: tier === 3 ? 210 : 165,
      freqEnd: 38,
      duration: 0.35 + tier * 0.14,
      type: 'sawtooth',
      gain: 0.14 + tier * 0.025,
    });
    if (tier === 3) {
      this.playElectricCrack(0.1);
      this.playElectricCrack(0.22);
    }
  }

  /** Distinct chime + burst for Genshin Elemental Reactions */
  playElementalReaction(kind: string): void {
    if (kind === 'overload') {
      this.playLightning(true);
      this.playTone({ freqStart: 220, freqEnd: 46, duration: 0.42, type: 'sawtooth', gain: 0.16 });
    } else if (kind === 'melt') {
      this.playSample(['crystal_chime'], 0.36, 0.1);
      this.playTone({ freqStart: 620, freqEnd: 1180, duration: 0.26, type: 'triangle', gain: 0.12 });
    } else {
      this.playSample(['crystal_chime'], 0.32, 0.1);
      this.playElectricCrack();
      this.playTone({ freqStart: 523, freqEnd: 880, duration: 0.24, type: 'sine', gain: 0.11 });
    }
  }

  playPartySwap(): void {
    this.playSample(['draw_sword_1', 'crystal_chime'], 0.3, 0.1);
    this.playTone({ freqStart: 480, freqEnd: 760, duration: 0.14, type: 'sine', gain: 0.09 });
  }

  playOrbCollect(): void {
    if (!this.playSample(['crystal_chime'], 0.22, 0.15)) {
      this.playTone({ freqStart: 780, freqEnd: 1240, duration: 0.11, type: 'sine', gain: 0.07 });
    }
  }

  /** Crisp steel-guard raise when player triggers Parry [F] */
  playParryRaise(): void {
    this.playSample(['draw_sword_1', 'draw_sword_2'], 0.34, 0.08);
    this.playTone({ freqStart: 620, freqEnd: 940, duration: 0.12, type: 'triangle', gain: 0.08 });
  }

  /** Iconic Sekiro/Naraka metallic steel-on-steel Perfect Parry CLANG! */
  playParryClash(): void {
    this.playSample(['hit_crit_1', 'hit_crit_2', 'crystal_chime'], 0.52, 0.05);
    this.playSample(['temple_bell'], 0.36, 0.04);
    this.playTone({ freqStart: 1760, freqEnd: 1320, duration: 0.28, type: 'triangle', gain: 0.16 });
    this.playTone({ freqStart: 2637, freqEnd: 2093, duration: 0.22, type: 'sine', gain: 0.12, delay: 0.015 });
    this.playTone({ freqStart: 420, freqEnd: 140, duration: 0.16, type: 'sawtooth', gain: 0.12 });
  }

  /** Heavy guard-shatter crunch when player attempts to parry an Unblockable RED attack! */
  playGuardBreak(): void {
    this.playSample(['wood_break', 'hit_normal_1'], 0.55, 0.08);
    this.playTone({ freqStart: 240, freqEnd: 52, duration: 0.38, type: 'sawtooth', gain: 0.18 });
    this.playTone({ freqStart: 165, freqEnd: 42, duration: 0.42, type: 'square', gain: 0.12, delay: 0.04 });
  }

  /** Crisp wind-chime whoosh on Perfect Dodge against a RED attack */
  playPerfectDodge(): void {
    this.playSample(['dash_whoosh_1', 'crystal_chime'], 0.38, 0.08);
    this.playTone({ freqStart: 587, freqEnd: 1175, duration: 0.18, type: 'sine', gain: 0.1 });
  }

  /** Distinct Blue (Parryable glint chime) vs Red (Unblockable danger warning gong) audio telegraph */
  playAttackWarning(signal: 'blue' | 'red'): void {
    if (signal === 'blue') {
      this.playTone({ freqStart: 1180, freqEnd: 1660, duration: 0.13, type: 'sine', gain: 0.075 });
    } else {
      this.playTone({ freqStart: 320, freqEnd: 175, duration: 0.26, type: 'sawtooth', gain: 0.11 });
      this.playTone({ freqStart: 240, freqEnd: 120, duration: 0.28, type: 'triangle', gain: 0.1, delay: 0.06 });
    }
  }

  /** Realistic water plunge / splash SFX scaled by fall/jump strength (0.2..1.0) */
  playWaterSplash(strength = 0.7): void {
    const s = Math.max(0.25, Math.min(1.0, strength));
    // Low aquatic plunge thump
    this.playTone({
      freqStart: 160 + s * 60,
      freqEnd: 48,
      duration: 0.18 + s * 0.14,
      type: 'sine',
      gain: 0.09 + s * 0.08,
    });
    // Mid-band splash rush
    this.playFilteredNoise({
      filterType: 'bandpass',
      freqStart: 950 + s * 650,
      freqEnd: 280,
      duration: 0.26 + s * 0.24,
      gain: 0.14 + s * 0.14,
    });
    // High spray droplets
    this.playFilteredNoise({
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 1200,
      duration: 0.2 + s * 0.18,
      gain: 0.06 + s * 0.07,
      delay: 0.04,
    });
  }

  /** Soft rhythmic water-stroke sweep while swimming */
  playSwimStroke(): void {
    this.playFilteredNoise({
      filterType: 'bandpass',
      freqStart: 780,
      freqEnd: 340,
      duration: 0.24,
      gain: 0.095,
    });
  }

  /** Water-wading step or crystalline Wuxia Lăng Ba Vi Bộ water-skimming step */
  playWaterStep(isWaterRun = false): void {
    this.playFilteredNoise({
      filterType: 'bandpass',
      freqStart: isWaterRun ? 1650 : 1050,
      freqEnd: isWaterRun ? 620 : 420,
      duration: isWaterRun ? 0.12 : 0.15,
      gain: isWaterRun ? 0.11 : 0.085,
    });
    if (isWaterRun) {
      this.playTone({
        freqStart: 880 + Math.random() * 180,
        freqEnd: 1320 + Math.random() * 220,
        duration: 0.09,
        type: 'sine',
        gain: 0.055,
      });
    }
  }

  /** Volcanic magma sizzle when touching lava without Lăng Ba Vi Bộ */
  playLavaSizzle(): void {
    this.playFilteredNoise({
      filterType: 'highpass',
      freqStart: 2800,
      freqEnd: 950,
      duration: 0.34,
      gain: 0.14,
    });
    this.playTone({ freqStart: 135, freqEnd: 58, duration: 0.24, type: 'sawtooth', gain: 0.09 });
  }
}
