export class SynthAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined' && window.AudioContext) {
      this.ctx = new AudioContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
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
      // Blend crisp white + warm brown rumble for realistic thunder texture
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.55 + last * 1.8;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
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
    this.playTone({ freqStart: 520, freqEnd: 150, duration: 0.13, type: 'sawtooth', gain: 0.11 });
  }

  playCast(): void {
    this.playTone({ freqStart: 320, freqEnd: 780, duration: 0.22, type: 'sine', gain: 0.12 });
  }

  /** Crisp electric arc snap for Chain Lightning & Thunder Slash! */
  playElectricCrack(delay = 0): void {
    this.playFilteredNoise({
      filterType: 'highpass',
      freqStart: 2400,
      freqEnd: 780,
      duration: 0.11,
      gain: 0.14,
      delay,
    });
    this.playTone({ freqStart: 1650, freqEnd: 290, duration: 0.09, type: 'sawtooth', gain: 0.09, delay });
  }

  /** Multi-layered Lôi Tổ Thunderclap: high-voltage snap + deep rolling thunder rumble! */
  playLightning(heavy = false): void {
    // 1. Sharp sky-splitting electric crack
    this.playElectricCrack(0);
    // 2. Deep rolling sub-bass thunderclap
    this.playFilteredNoise({
      filterType: 'lowpass',
      freqStart: heavy ? 520 : 420,
      freqEnd: 75,
      duration: heavy ? 1.45 : 0.92,
      gain: heavy ? 0.26 : 0.19,
      delay: 0.03,
    });
    // 3. Chest-thumping thunder impact wave
    this.playTone({
      freqStart: heavy ? 92 : 110,
      freqEnd: 32,
      duration: heavy ? 0.65 : 0.42,
      type: 'sine',
      gain: heavy ? 0.22 : 0.15,
      delay: 0.02,
    });
  }

  /** Epic rolling multi-strike Lôi Tổ Giáng Lâm thunder storm crescendo! */
  playThunderAncestorUlt(): void {
    this.playLightning(true);
    this.playElectricCrack(0.16);
    this.playElectricCrack(0.34);
    this.playFilteredNoise({
      filterType: 'lowpass',
      freqStart: 480,
      freqEnd: 65,
      duration: 2.1,
      gain: 0.24,
      delay: 0.28,
    });
  }

  playHit(isCrit = false): void {
    this.playTone({
      freqStart: isCrit ? 640 : 210,
      freqEnd: isCrit ? 220 : 75,
      duration: isCrit ? 0.18 : 0.11,
      type: isCrit ? 'square' : 'triangle',
      gain: isCrit ? 0.14 : 0.12,
    });
  }

  playDash(): void {
    this.playTone({ freqStart: 280, freqEnd: 540, duration: 0.14, type: 'sine', gain: 0.09 });
  }

  playHeal(): void {
    this.playTone({ freqStart: 440, freqEnd: 660, duration: 0.2, type: 'sine', gain: 0.11 });
    this.playTone({ freqStart: 660, freqEnd: 880, duration: 0.24, type: 'sine', gain: 0.1, delay: 0.1 });
  }

  playChestOpen(): void {
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.playTone({ freqStart: f, freqEnd: f * 1.03, duration: 0.22, type: 'triangle', gain: 0.11, delay: idx * 0.07 });
    });
  }

  playBreakthrough(): void {
    [392, 523, 659, 784, 1046].forEach((f, idx) => {
      this.playTone({ freqStart: f, freqEnd: f * 1.05, duration: 0.35, type: 'sine', gain: 0.13, delay: idx * 0.09 });
    });
  }

  playGateOpen(): void {
    this.playTone({ freqStart: 130, freqEnd: 62, duration: 0.55, type: 'sawtooth', gain: 0.14 });
  }
}
