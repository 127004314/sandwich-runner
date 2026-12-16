import { CustomerReactionType, INGREDIENT_CATALOG, IngredientType } from './types';

const PENTATONIC_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];

interface MusicTheme {
  melody: number[];
  bass: number[];
  tempoMs: number;
}

const MUSIC_THEMES: MusicTheme[] = [
  // Sunny Pier Deli (Playful C major bounce)
  {
    melody: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 587.33, 523.25],
    bass: [130.81, 130.81, 174.61, 174.61, 146.83, 146.83, 196.0, 196.0, 130.81, 130.81, 174.61, 174.61, 196.0, 196.0, 130.81, 196.0],
    tempoMs: 245,
  },
  // Tropical Grill (Warm F major marimba)
  {
    melody: [349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 440.0, 523.25, 698.46, 659.25, 587.33, 523.25, 440.0, 392.0, 349.23],
    bass: [174.61, 174.61, 130.81, 130.81, 116.54, 116.54, 130.81, 130.81, 174.61, 174.61, 146.83, 146.83, 130.81, 130.81, 174.61, 130.81],
    tempoMs: 235,
  },
  // Bistro Groove (Bouncy G major cartoon jazz)
  {
    melody: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 493.88, 587.33, 783.99, 739.99, 659.25, 587.33, 523.25, 493.88, 440.0],
    bass: [196.0, 196.0, 146.83, 146.83, 164.81, 164.81, 146.83, 146.83, 196.0, 196.0, 130.81, 130.81, 146.83, 146.83, 196.0, 146.83],
    tempoMs: 225,
  },
  // Royal Gala (Cheerful D major fanfare)
  {
    melody: [587.33, 739.99, 880.0, 739.99, 659.25, 783.99, 987.77, 880.0, 739.99, 880.0, 1174.66, 987.77, 880.0, 739.99, 659.25, 587.33],
    bass: [146.83, 146.83, 196.0, 196.0, 164.81, 164.81, 220.0, 220.0, 146.83, 146.83, 196.0, 196.0, 220.0, 220.0, 146.83, 220.0],
    tempoMs: 220,
  },
];

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private masterVolume = 0.85;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicActive = false;
  private themeIndex = 0;

  private ensureContext(forChannel?: 'music' | 'sfx'): AudioContext | null {
    if (forChannel === 'music' && !this.musicEnabled) return null;
    if (forChannel === 'sfx' && !this.sfxEnabled) return null;
    if (!forChannel && !this.musicEnabled && !this.sfxEnabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master compressor for warm, non-clipping mobile audio balance
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;
      comp.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(comp);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicEnabled ? 0.52 : 0;
      this.musicBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxEnabled ? 0.88 : 0;
      this.sfxBus.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getSfxDest(ctx: AudioContext): AudioNode {
    return this.sfxBus ?? ctx.destination;
  }

  private getMusicDest(ctx: AudioContext): AudioNode {
    return this.musicBus ?? ctx.destination;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.3);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(enabled ? 0.52 : 0, this.ctx.currentTime, 0.03);
    }
    if (!enabled) {
      this.stopMusic();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(enabled ? 0.88 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public setMasterVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(1, vol));
    this.masterVolume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMuted(muted: boolean): void {
    this.setMusicEnabled(!muted);
    this.setSfxEnabled(!muted);
  }

  public isMuted(): boolean {
    return !this.musicEnabled && !this.sfxEnabled;
  }

  public setEnvironmentTheme(levelNum: number): void {
    this.themeIndex = Math.floor(Math.max(0, levelNum - 1) / 4) % MUSIC_THEMES.length;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public startMusic(): void {
    if (!this.musicEnabled || this.musicActive) return;
    const ctx = this.ensureContext('music');
    if (!ctx) return;
    this.musicActive = true;

    const scheduleStep = () => {
      if (!this.musicActive || !this.musicEnabled) return;
      const c = this.ensureContext('music');
      if (!c) return;
      const now = c.currentTime;
      const theme = MUSIC_THEMES[this.themeIndex % MUSIC_THEMES.length];
      const idx = this.musicStep % theme.melody.length;
      this.musicStep += 1;
      const dest = this.getMusicDest(c);

      // Soft playful marimba / kalimba lead
      const lead = c.createOscillator();
      const leadGain = c.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(theme.melody[idx], now);
      leadGain.gain.setValueAtTime(0.001, now);
      leadGain.gain.linearRampToValueAtTime(0.048, now + 0.014);
      leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      lead.connect(leadGain);
      leadGain.connect(dest);
      lead.start(now);
      lead.stop(now + 0.21);

      // Soft warm octave shimmer on upbeat steps
      if (idx % 4 === 2) {
        const bell = c.createOscillator();
        const bellGain = c.createGain();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(theme.melody[idx] * 2, now);
        bellGain.gain.setValueAtTime(0.001, now);
        bellGain.gain.linearRampToValueAtTime(0.016, now + 0.01);
        bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        bell.connect(bellGain);
        bellGain.connect(dest);
        bell.start(now);
        bell.stop(now + 0.15);
      }

      // Warm cartoon bass on even steps
      if (idx % 2 === 0) {
        const bass = c.createOscillator();
        const bassGain = c.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(theme.bass[idx], now);
        bassGain.gain.setValueAtTime(0.001, now);
        bassGain.gain.linearRampToValueAtTime(0.062, now + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        bass.connect(bassGain);
        bassGain.connect(dest);
        bass.start(now);
        bass.stop(now + 0.36);
      }

      // Gentle soft shaker on off-beats
      if (idx % 2 === 1) {
        const shaker = c.createBufferSource();
        shaker.buffer = this.getNoiseBuffer(c);
        const filter = c.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 5200;
        const sGain = c.createGain();
        sGain.gain.setValueAtTime(0.011, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        shaker.connect(filter);
        filter.connect(sGain);
        sGain.connect(dest);
        shaker.start(now);
        shaker.stop(now + 0.045);
      }

      this.musicTimer = window.setTimeout(scheduleStep, theme.tempoMs);
    };

    scheduleStep();
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playButton(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playLaneWhoosh(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.07);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  public playNearObstacleWarning(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    // Soft two-pip cartoon hazard alert
    [660, 880].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.068, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.065);
    });
  }

  public playCollect(stackSize: number, type?: IngredientType): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    if (type && INGREDIENT_CATALOG[type].category === 'bad') {
      this.playBadCollect();
      return;
    }

    const noteIdx = stackSize % PENTATONIC_RATIOS.length;
    const octaveBoost = Math.min(Math.floor(stackSize / PENTATONIC_RATIOS.length), 1);
    const baseFreq = 370 * PENTATONIC_RATIOS[noteIdx] * (1 + octaveBoost * 0.35);

    if (type === 'tomato') {
      // Soft juicy pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    if (type === 'cheese' || type === 'goldencheese') {
      // Satisfying soft plop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.075);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.17, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.14);
      if (type === 'goldencheese') {
        const sp = ctx.createOscillator();
        const spGain = ctx.createGain();
        sp.type = 'triangle';
        sp.frequency.setValueAtTime(1046.5, now + 0.02);
        spGain.gain.setValueAtTime(0.09, now + 0.02);
        spGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        sp.connect(spGain);
        spGain.connect(dest);
        sp.start(now + 0.02);
        sp.stop(now + 0.23);
      }
      return;
    }

    if (type === 'patty' || type === 'chicken' || type === 'sausage') {
      // Funny cartoon boing
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const pitchBase = type === 'patty' ? 195 : type === 'chicken' ? 235 : 215;
      osc.frequency.setValueAtTime(pitchBase, now);
      osc.frequency.exponentialRampToValueAtTime(pitchBase * 1.95, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(pitchBase * 1.4, now + 0.15);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.17, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.19);
      return;
    }

    if (type === 'bread') {
      // Soft bounce sound
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(270, now + 0.12);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (type === 'egg') {
      // Gentle fluffy pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(410, now);
      osc.frequency.exponentialRampToValueAtTime(690, now + 0.07);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    if (type === 'lettuce' || type === 'cucumber' || type === 'pickle' || type === 'bacon') {
      // Light crispy crunch / sizzle + friendly note
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, now + 0.07);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.12);

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.value = type === 'bacon' ? 1650 : 2500;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.095, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      noise.stop(now + 0.085);
      return;
    }

    // Default warm marimba pop (onion, truffle, chilli/hotsauce when ordered)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.42, now + 0.085);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.15);

    if (type && INGREDIENT_CATALOG[type].category === 'special') {
      const sp = ctx.createOscillator();
      const spGain = ctx.createGain();
      sp.type = 'sine';
      sp.frequency.setValueAtTime(baseFreq * 2.1, now + 0.02);
      spGain.gain.setValueAtTime(0.001, now + 0.02);
      spGain.gain.linearRampToValueAtTime(0.09, now + 0.04);
      spGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sp.connect(spGain);
      spGain.connect(dest);
      sp.start(now + 0.02);
      sp.stop(now + 0.25);
    }
  }

  public playStackThud(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.055);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playBadCollect(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.18);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playGate(positive = true): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const notes = positive ? [523.25, 659.25, 783.99, 1046.5] : [330, 277.18, 220];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = positive ? 'sine' : 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(positive ? 0.12 : 0.09, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playHit(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    // Light cartoon impact bonk
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(230, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.17);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.21);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  public playJump(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.13);

    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playBoost(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playChomp(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.15;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320 - i * 25, t);
      osc.frequency.exponentialRampToValueAtTime(115, t + 0.09);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.11);

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.09, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(t);
      noise.stop(t + 0.09);
    }
  }

  public playCustomerGiggle(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const notes = [440, 554.37, 493.88, 659.25, 587.33];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.04);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.065);
    });
  }

  public playHugeSurprise(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playReaction(type: CustomerReactionType): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);

    if (type === 'spicy') {
      // Humorous spicy gasp + sizzling steam whistle
      const gasp = ctx.createOscillator();
      const gGain = ctx.createGain();
      gasp.type = 'sine';
      gasp.frequency.setValueAtTime(420, now);
      gasp.frequency.exponentialRampToValueAtTime(980, now + 0.12);
      gGain.gain.setValueAtTime(0.13, now);
      gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      gasp.connect(gGain);
      gGain.connect(dest);
      gasp.start(now);
      gasp.stop(now + 0.16);

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900, now + 0.08);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.32);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.14, now + 0.08);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now + 0.08);
      noise.stop(now + 0.35);

      const whistle = ctx.createOscillator();
      const wGain = ctx.createGain();
      whistle.type = 'sine';
      whistle.frequency.setValueAtTime(640, now + 0.1);
      whistle.frequency.exponentialRampToValueAtTime(1480, now + 0.42);
      wGain.gain.setValueAtTime(0.1, now + 0.1);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      whistle.connect(wGain);
      wGain.connect(dest);
      whistle.start(now + 0.1);
      whistle.stop(now + 0.45);
    } else if (type === 'rotten') {
      // Funny disappointed wah-wah groan
      [290, 245, 175].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.14;
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.13);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(t);
        osc.stop(t + 0.15);
      });
    } else if (type === 'small') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(350, now);
      osc.frequency.exponentialRampToValueAtTime(215, now + 0.3);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (type === 'huge') {
      this.playHugeSurprise();
      this.playCustomerGiggle();
    } else {
      this.playCustomerGiggle();
    }
  }

  public playVictory(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    melody.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playThreeStarFanfare(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      const t = now + i * 0.072;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playSpicyAlarm(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.32);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.37);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1900;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.07, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now);
    noise.stop(now + 0.24);
  }

  public playWrongOrderBuzzer(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    [225, 165].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playHappySparkle(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    [659.25, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playGameOver(): void {
    const ctx = this.ensureContext('sfx');
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.getSfxDest(ctx);
    const notes = [392.0, 349.23, 311.13, 246.94];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
}
