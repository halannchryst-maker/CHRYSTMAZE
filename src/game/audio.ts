const VOLUME_KEY = 'labyrinthe_bulles_volume';

export class SoundManager {
  private muted = false;
  private volume = 0.5;
  private sounds = new Map<string, HTMLAudioElement>();
  private audioCtx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicMode: 'menu' | 'play' | 'boss' | 'stopped' = 'stopped';
  private chordStep = 0;

  constructor() {
    try {
      const saved = window.localStorage.getItem(VOLUME_KEY);
      if (saved !== null) {
        const parsed = Number.parseFloat(saved);
        if (Number.isFinite(parsed)) this.volume = Math.max(0, Math.min(1, parsed));
      }
    } catch {
      this.volume = 0.5;
    }

    this.preload('bubble', '/assets/sounds/bubble.mp3');
    this.preload('nav', '/assets/sounds/nav.mp3');
    this.preload('shoot', '/assets/sounds/shoot.mp3');
    this.preload('pause', '/assets/sounds/pause.mp3');
    this.preload('restart', '/assets/sounds/restart.mp3');
  }

  private preload(name: string, url: string) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = this.volume;
    this.sounds.set(name, audio);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(next: number) {
    this.volume = Math.max(0, Math.min(1, next));
    if (this.volume > 0 && this.muted) this.muted = false;
    try {
      window.localStorage.setItem(VOLUME_KEY, this.volume.toFixed(2));
    } catch {
      // Ignore storage failures
    }
    this.updateMusicGain();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.updateMusicGain();
    return this.muted;
  }

  public unlock() {
    this.ensureCtx();
  }

  public setMusicMode(mode: 'menu' | 'play' | 'boss' | 'stopped') {
    if (this.musicMode === mode) return;
    this.musicMode = mode;

    if (mode === 'stopped') {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }

    this.updateMusicGain();
    if (this.musicTimer === null) {
      this.scheduleStep();
      this.musicTimer = window.setInterval(() => this.scheduleStep(), 1900);
    }
  }

  public stopMusic() {
    this.setMusicMode('stopped');
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
        this.musicGain = this.audioCtx.createGain();
        this.musicGain.gain.value = this.muted ? 0 : this.volume * 0.16;
        this.musicGain.connect(this.audioCtx.destination);
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => undefined);
    }
    return this.audioCtx;
  }

  private updateMusicGain() {
    if (!this.musicGain || !this.audioCtx) return;
    const target = this.muted || this.musicMode === 'stopped' ? 0 : this.volume * (this.musicMode === 'menu' ? 0.12 : 0.17);
    this.musicGain.gain.setTargetAtTime(target, this.audioCtx.currentTime, 0.2);
  }

  /** Royalty-free procedural subterranean ambient soundtrack synthesized via Web Audio API. */
  private scheduleStep() {
    if (this.muted || this.volume <= 0 || this.musicMode === 'stopped') return;
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || !this.musicGain) return;

    const now = ctx.currentTime;
    const calmChords = [
      [146.83, 220.0, 261.63, 329.63], // Dm7
      [130.81, 196.0, 246.94, 293.66], // Cmaj9-ish
      [116.54, 174.61, 220.0, 261.63], // Bbmaj7
      [110.0, 164.81, 196.0, 261.63], // Am7
    ];
    const bossChords = [
      [146.83, 174.61, 220.0, 293.66], // Dm
      [138.59, 174.61, 207.65, 277.18], // tension
      [130.81, 155.56, 196.0, 261.63], // Cm
      [110.0, 164.81, 220.0, 277.18], // A
    ];
    const palette = this.musicMode === 'boss' ? bossChords : calmChords;
    const chord = palette[this.chordStep % palette.length];
    this.chordStep += 1;

    // Warm low pad
    const pad = ctx.createOscillator();
    const padFilter = ctx.createBiquadFilter();
    const padEnv = ctx.createGain();
    pad.type = this.musicMode === 'boss' ? 'sawtooth' : 'triangle';
    pad.frequency.setValueAtTime(chord[0] * 0.5, now);
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(this.musicMode === 'boss' ? 320 : 240, now);
    padEnv.gain.setValueAtTime(0.001, now);
    padEnv.gain.linearRampToValueAtTime(0.32, now + 0.45);
    padEnv.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
    pad.connect(padFilter);
    padFilter.connect(padEnv);
    padEnv.connect(this.musicGain);
    pad.start(now);
    pad.stop(now + 1.9);

    // Soft floating bubble-like arpeggio chimes
    const arpSpacing = this.musicMode === 'boss' ? 0.28 : 0.42;
    chord.slice(1).forEach((freq, idx) => {
      const start = now + idx * arpSpacing + 0.08;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * (idx === 2 ? 2 : 1), start);
      env.gain.setValueAtTime(0.001, start);
      env.gain.linearRampToValueAtTime(0.22, start + 0.05);
      env.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
      osc.connect(env);
      env.connect(this.musicGain!);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainLevel = 0.08,
  ) {
    if (this.muted || this.volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    gain.gain.setValueAtTime(gainLevel * this.volume * 1.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public play(
    name:
      | 'bubble'
      | 'nav'
      | 'shoot'
      | 'pause'
      | 'restart'
      | 'hit'
      | 'kill'
      | 'level'
      | 'gameover'
      | 'shield'
      | 'trap',
  ) {
    if (this.muted || this.volume <= 0) return;
    const clip = this.sounds.get(name);
    if (clip) {
      const clone = clip.cloneNode() as HTMLAudioElement;
      clone.volume = Math.min(1, (name === 'shoot' ? 0.5 : 0.72) * this.volume);
      clone.play().catch(() => {
        if (name === 'bubble') this.playTone(520, 880, 0.14);
        else if (name === 'shoot') this.playTone(340, 140, 0.09, 'triangle');
        else if (name === 'nav') this.playTone(460, 560, 0.06);
      });
      return;
    }

    switch (name) {
      case 'hit':
        this.playTone(190, 75, 0.18, 'sawtooth', 0.1);
        break;
      case 'shield':
        this.playTone(620, 260, 0.24, 'triangle', 0.11);
        break;
      case 'trap':
        this.playTone(280, 620, 0.18, 'sine', 0.1);
        break;
      case 'kill':
        this.playTone(320, 740, 0.18, 'triangle', 0.09);
        break;
      case 'level':
        this.playTone(440, 660, 0.14, 'sine', 0.09);
        setTimeout(() => this.playTone(660, 990, 0.22, 'sine', 0.09), 95);
        break;
      case 'gameover':
        this.playTone(260, 90, 0.42, 'sawtooth', 0.1);
        break;
    }
  }

  public playKeyFragment(collected: number, total: number) {
    if (this.muted || this.volume <= 0) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const ratio = total > 1 ? (collected - 1) / (total - 1) : 0;
    const idx = Math.min(pentatonic.length - 1, Math.round(ratio * (pentatonic.length - 1)));
    const base = pentatonic[idx];
    this.playTone(base, base * 1.12, 0.18, 'sine', 0.11);
    window.setTimeout(() => this.playTone(base * 1.5, base * 1.52, 0.28, 'triangle', 0.085), 80);
  }

  public playKeyComplete() {
    if (this.muted || this.volume <= 0) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      window.setTimeout(() => {
        this.playTone(n, n * 1.03, idx === notes.length - 1 ? 0.46 : 0.18, 'sine', 0.11);
      }, idx * 85);
    });
  }
}
