const VOLUME_KEY = 'labyrinthe_bulles_volume';
const TRACK_KEY = 'chrystmaze_music_track';
const AUTO_PLAYLIST_KEY = 'chrystmaze_playlist_auto';

export interface MusicTrackDef {
  id: string;
  name: string;
  stepMs: number;
  padType: OscillatorType;
  filterHz: number;
  heartbeat: boolean;
  arpWave: OscillatorType;
  chords: number[][];
  stepsPerCycle: number;
}

export const MUSIC_TRACKS: MusicTrackDef[] = [
  {
    id: 'shadows',
    name: 'Ombres du Labyrinthe',
    stepMs: 1650,
    padType: 'sawtooth',
    filterHz: 210,
    heartbeat: true,
    arpWave: 'triangle',
    stepsPerCycle: 16,
    chords: [
      [110.0, 164.81, 220.0, 261.63],   // Am
      [103.83, 155.56, 207.65, 246.94], // G#dim tension
      [98.0, 146.83, 196.0, 233.08],    // Gm
      [87.31, 130.81, 174.61, 220.0],   // Fmaj7 dark
    ],
  },
  {
    id: 'stalker',
    name: 'Traque Souterraine',
    stepMs: 1380,
    padType: 'sawtooth',
    filterHz: 260,
    heartbeat: true,
    arpWave: 'square',
    stepsPerCycle: 20,
    chords: [
      [82.41, 123.47, 164.81, 196.0],   // Em phrygian
      [87.31, 130.81, 174.61, 207.65],  // F
      [73.42, 110.0, 146.83, 185.0],    // D
      [77.78, 123.47, 164.81, 246.94],  // tension
    ],
  },
  {
    id: 'obsidian',
    name: 'Cœur d’Obsidienne',
    stepMs: 1520,
    padType: 'triangle',
    filterHz: 185,
    heartbeat: true,
    arpWave: 'sine',
    stepsPerCycle: 16,
    chords: [
      [65.41, 98.0, 155.56, 196.0],     // Cm
      [61.74, 92.5, 146.83, 185.0],     // B tension
      [58.27, 87.31, 138.59, 174.61],   // Bbm
      [65.41, 103.83, 155.56, 196.0],   // Ab/C
    ],
  },
  {
    id: 'crimson_mist',
    name: 'Brume Écarlate',
    stepMs: 1180,
    padType: 'sawtooth',
    filterHz: 310,
    heartbeat: true,
    arpWave: 'sawtooth',
    stepsPerCycle: 24,
    chords: [
      [92.5, 138.59, 185.0, 220.0],     // F#m
      [98.0, 146.83, 196.0, 233.08],    // G
      [82.41, 123.47, 164.81, 207.65],  // E
      [92.5, 130.81, 185.0, 261.63],    // tritone suspense
    ],
  },
  {
    id: 'last_corridor',
    name: 'Le Dernier Couloir',
    stepMs: 1280,
    padType: 'sawtooth',
    filterHz: 290,
    heartbeat: true,
    arpWave: 'triangle',
    stepsPerCycle: 20,
    chords: [
      [73.42, 110.0, 146.83, 174.61],   // Dm
      [69.3, 103.83, 138.59, 174.61],   // C# tension
      [65.41, 98.0, 130.81, 164.81],    // C
      [55.0, 110.0, 164.81, 207.65],    // A7 dark
    ],
  },
];

export class SoundManager {
  private muted = false;
  private volume = 0.5;
  private trackIndex = 0;
  private playlistAuto = true;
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
      const savedTrack = window.localStorage.getItem(TRACK_KEY);
      if (savedTrack !== null) {
        const idx = Number.parseInt(savedTrack, 10);
        if (Number.isFinite(idx) && idx >= 0 && idx < MUSIC_TRACKS.length) {
          this.trackIndex = idx;
        }
      }
      const savedAuto = window.localStorage.getItem(AUTO_PLAYLIST_KEY);
      if (savedAuto === '0') this.playlistAuto = false;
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

  public getTrackInfo() {
    return {
      index: this.trackIndex,
      name: MUSIC_TRACKS[this.trackIndex].name,
      count: MUSIC_TRACKS.length,
      auto: this.playlistAuto,
    };
  }

  public setTrack(index: number) {
    const next = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
    this.trackIndex = next;
    this.chordStep = 0;
    try {
      window.localStorage.setItem(TRACK_KEY, String(this.trackIndex));
    } catch {
      // Ignore storage failures
    }
    this.restartMusicLoop();
  }

  public nextTrack() {
    this.setTrack(this.trackIndex + 1);
  }

  public prevTrack() {
    this.setTrack(this.trackIndex - 1);
  }

  public togglePlaylistAuto() {
    this.playlistAuto = !this.playlistAuto;
    try {
      window.localStorage.setItem(AUTO_PLAYLIST_KEY, this.playlistAuto ? '1' : '0');
    } catch {
      // Ignore storage failures
    }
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
    this.restartMusicLoop();
  }

  private restartMusicLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicMode === 'stopped') return;
    const track = MUSIC_TRACKS[this.trackIndex];
    const tempoMult = this.musicMode === 'boss' ? 0.8 : this.musicMode === 'menu' ? 1.12 : 1;
    this.scheduleStep();
    this.musicTimer = window.setInterval(() => this.scheduleStep(), Math.round(track.stepMs * tempoMult));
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
        this.musicGain.gain.value = this.muted ? 0 : this.volume * 0.19;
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
    const target =
      this.muted || this.musicMode === 'stopped'
        ? 0
        : this.volume * (this.musicMode === 'menu' ? 0.14 : this.musicMode === 'boss' ? 0.23 : 0.19);
    this.musicGain.gain.setTargetAtTime(target, this.audioCtx.currentTime, 0.2);
  }

  /** Royalty-free dark tension procedural soundtrack playlist synthesized via Web Audio API. */
  private scheduleStep() {
    if (this.muted || this.volume <= 0 || this.musicMode === 'stopped') return;
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || !this.musicGain) return;

    const track = MUSIC_TRACKS[this.trackIndex];
    const now = ctx.currentTime;
    const chord = track.chords[this.chordStep % track.chords.length];
    const stepSec = (track.stepMs * (this.musicMode === 'boss' ? 0.8 : 1)) / 1000;
    this.chordStep += 1;

    // Auto-advance to the next tension track seamlessly at the end of a full cycle
    if (this.playlistAuto && this.chordStep >= track.stepsPerCycle) {
      this.chordStep = 0;
      this.trackIndex = (this.trackIndex + 1) % MUSIC_TRACKS.length;
      window.setTimeout(() => this.restartMusicLoop(), 10);
      return;
    }

    // 1. Deep subterranean dark drone pad (detuned pair for eerie tension)
    const detunes = [-6, 6];
    for (const det of detunes) {
      const pad = ctx.createOscillator();
      const padFilter = ctx.createBiquadFilter();
      const padEnv = ctx.createGain();
      pad.type = track.padType;
      pad.frequency.setValueAtTime(chord[0], now);
      pad.detune.setValueAtTime(det, now);
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(
        this.musicMode === 'boss' ? track.filterHz * 1.4 : track.filterHz,
        now,
      );
      padEnv.gain.setValueAtTime(0.001, now);
      padEnv.gain.linearRampToValueAtTime(0.24, now + 0.28);
      padEnv.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.05);
      pad.connect(padFilter);
      padFilter.connect(padEnv);
      padEnv.connect(this.musicGain);
      pad.start(now);
      pad.stop(now + stepSec * 1.08);
    }

    // 2. Rhythmic low heartbeat thump ("lub-dub") that builds real suspense
    if (track.heartbeat) {
      const beats = this.musicMode === 'boss' ? [0, 0.22, stepSec * 0.5, stepSec * 0.72] : [0, stepSec * 0.24];
      for (const offset of beats) {
        const sub = ctx.createOscillator();
        const subEnv = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(this.musicMode === 'boss' ? 88 : 74, now + offset);
        sub.frequency.exponentialRampToValueAtTime(34, now + offset + 0.16);
        subEnv.gain.setValueAtTime(0.001, now + offset);
        subEnv.gain.linearRampToValueAtTime(offset === 0 ? 0.52 : 0.3, now + offset + 0.015);
        subEnv.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
        sub.connect(subEnv);
        subEnv.connect(this.musicGain);
        sub.start(now + offset);
        sub.stop(now + offset + 0.24);
      }
    }

    // 3. Eerie metallic / crystalline suspense arpeggio
    const notes = this.musicMode === 'boss' ? [chord[1], chord[2], chord[3], chord[2]] : [chord[1], chord[2], chord[3]];
    const arpSpacing = stepSec / (notes.length + 0.35);
    notes.forEach((freq, idx) => {
      const start = now + idx * arpSpacing + 0.06;
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = track.arpWave;
      osc.frequency.setValueAtTime(freq * (idx % 2 === 1 ? 2 : 1), start);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(920, start);
      flt.frequency.exponentialRampToValueAtTime(280, start + 0.45);
      env.gain.setValueAtTime(0.001, start);
      env.gain.linearRampToValueAtTime(track.arpWave === 'sine' ? 0.2 : 0.1, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
      osc.connect(flt);
      flt.connect(env);
      env.connect(this.musicGain!);
      osc.start(start);
      osc.stop(start + 0.56);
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

  public playSonar() {
    if (this.muted || this.volume <= 0) return;
    this.playTone(880, 520, 0.52, 'sine', 0.095);
    window.setTimeout(() => {
      this.playTone(1320, 780, 0.36, 'sine', 0.045);
    }, 95);
  }

  public playCompanionShot() {
    if (this.muted || this.volume <= 0) return;
    this.playTone(760, 1180, 0.08, 'sine', 0.042);
  }

  public playCompanionBorn() {
    if (this.muted || this.volume <= 0) return;
    [392, 523.25, 659.25, 1046.5].forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 1.04, 0.26, 'sine', 0.1), i * 75);
    });
  }

  public playCompanionSave() {
    if (this.muted || this.volume <= 0) return;
    this.playTone(980, 320, 0.38, 'triangle', 0.13);
    window.setTimeout(() => this.playTone(660, 990, 0.26, 'sine', 0.09), 90);
  }

  public playWaveStart() {
    if (this.muted || this.volume <= 0) return;
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((n, idx) => {
      window.setTimeout(() => {
        this.playTone(n, n * 1.04, 0.16, 'triangle', 0.085);
      }, idx * 70);
    });
  }

  public playEvent(kind: 'golden_rain' | 'torch_dim' | 'guardian_frenzy') {
    if (this.muted || this.volume <= 0) return;
    if (kind === 'golden_rain') {
      [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        window.setTimeout(() => this.playTone(f, f * 1.08, 0.2, 'sine', 0.08), i * 65);
      });
    } else if (kind === 'torch_dim') {
      this.playTone(220, 95, 0.55, 'triangle', 0.095);
      window.setTimeout(() => this.playTone(160, 70, 0.45, 'sine', 0.07), 180);
    } else {
      this.playTone(180, 320, 0.22, 'sawtooth', 0.085);
      window.setTimeout(() => this.playTone(240, 420, 0.28, 'sawtooth', 0.075), 140);
    }
  }
}
