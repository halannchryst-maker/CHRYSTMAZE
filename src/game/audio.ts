export class SoundManager {
  private muted = false;
  private sounds = new Map<string, HTMLAudioElement>();
  private audioCtx: AudioContext | null = null;

  constructor() {
    this.preload('bubble', '/assets/sounds/bubble.mp3');
    this.preload('nav', '/assets/sounds/nav.mp3');
    this.preload('shoot', '/assets/sounds/shoot.mp3');
    this.preload('pause', '/assets/sounds/pause.mp3');
    this.preload('restart', '/assets/sounds/restart.mp3');
  }

  private preload(name: string, url: string) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = 0.35;
    this.sounds.set(name, audio);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => undefined);
    }
    return this.audioCtx;
  }

  private playTone(freq: number, endFreq: number, duration: number, type: OscillatorType = 'sine', gainLevel = 0.08) {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    gain.gain.setValueAtTime(gainLevel, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public play(name: 'bubble' | 'nav' | 'shoot' | 'pause' | 'restart' | 'hit' | 'kill' | 'level' | 'gameover') {
    if (this.muted) return;
    const clip = this.sounds.get(name);
    if (clip) {
      const clone = clip.cloneNode() as HTMLAudioElement;
      clone.volume = name === 'shoot' ? 0.25 : 0.35;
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
}
