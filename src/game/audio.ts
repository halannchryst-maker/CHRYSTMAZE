import { loadSave, updateSave } from './storage';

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

export type MusicMode =
  | 'menu'
  | 'play'
  | 'calm'
  | 'suspense'
  | 'danger'
  | 'boss'
  | 'victory'
  | 'defeat'
  | 'stopped';

const MAX_ACTIVE_CLONES = 8;

export class SoundManager {
  private muted = false;
  private musicMuted = false;
  private sfxMuted = false;
  private musicVolume = 0.65;
  private sfxVolume = 0.85;
  private trackIndex = 0;
  private lastAutoTrackIndex = -1;
  private playlistAuto = true;
  private sounds = new Map<string, HTMLAudioElement>();
  private lastPlayedAt = new Map<string, number>();
  private activeClones = 0;
  private audioCtx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private autoAdvanceTimer: number | null = null;
  private pendingSfxTimers = new Set<number>();
  private musicMode: MusicMode = 'stopped';
  private chordStep = 0;
  private suspended = false;

  constructor() {
    const save = loadSave();
    this.muted = save.preferences.muted;
    this.musicMuted = Boolean(save.preferences.musicMuted);
    this.sfxMuted = Boolean(save.preferences.sfxMuted);
    this.musicVolume = save.preferences.musicVolume;
    this.sfxVolume = save.preferences.sfxVolume;
    this.trackIndex = Math.max(0, Math.min(MUSIC_TRACKS.length - 1, save.preferences.trackIndex));
    this.playlistAuto = save.preferences.playlistAuto;

    if (typeof Audio !== 'undefined') {
      this.preload('bubble', '/assets/sounds/bubble.mp3');
      this.preload('nav', '/assets/sounds/nav.mp3');
      this.preload('shoot', '/assets/sounds/shoot.mp3');
      this.preload('pause', '/assets/sounds/pause.mp3');
      this.preload('restart', '/assets/sounds/restart.mp3');
    }
  }

  private preload(name: string, url: string) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = this.sfxVolume;
    this.sounds.set(name, audio);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isMusicMuted(): boolean {
    return this.muted || this.musicMuted;
  }

  public isSfxMuted(): boolean {
    return this.muted || this.sfxMuted;
  }

  public getMusicMode(): MusicMode {
    return this.musicMode;
  }

  /** Legacy combined getter representing the higher active volume. */
  public getVolume(): number {
    return Math.max(this.musicVolume, this.sfxVolume);
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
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
    updateSave((s) => {
      s.preferences.trackIndex = this.trackIndex;
    });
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
    updateSave((s) => {
      s.preferences.playlistAuto = this.playlistAuto;
    });
  }

  public setVolume(next: number) {
    const clamped = Math.max(0, Math.min(1, next));
    this.musicVolume = clamped;
    this.sfxVolume = clamped;
    if (clamped > 0 && this.muted) this.muted = false;
    updateSave((s) => {
      s.preferences.musicVolume = this.musicVolume;
      s.preferences.sfxVolume = this.sfxVolume;
      s.preferences.muted = this.muted;
    });
    this.updateMusicGain();
  }

  public setMusicVolume(next: number) {
    this.musicVolume = Math.max(0, Math.min(1, next));
    if (this.musicVolume > 0 && this.muted) this.muted = false;
    if (this.musicVolume > 0 && this.musicMuted) this.musicMuted = false;
    updateSave((s) => {
      s.preferences.musicVolume = this.musicVolume;
      s.preferences.muted = this.muted;
      s.preferences.musicMuted = this.musicMuted;
    });
    this.updateMusicGain();
  }

  public setSfxVolume(next: number) {
    this.sfxVolume = Math.max(0, Math.min(1, next));
    if (this.sfxVolume > 0 && this.muted) this.muted = false;
    if (this.sfxVolume > 0 && this.sfxMuted) this.sfxMuted = false;
    updateSave((s) => {
      s.preferences.sfxVolume = this.sfxVolume;
      s.preferences.muted = this.muted;
      s.preferences.sfxMuted = this.sfxMuted;
    });
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    updateSave((s) => {
      s.preferences.muted = this.muted;
    });
    this.updateMusicGain();
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    updateSave((s) => {
      s.preferences.musicMuted = this.musicMuted;
    });
    this.updateMusicGain();
    return this.musicMuted;
  }

  public toggleSfxMute(): boolean {
    this.sfxMuted = !this.sfxMuted;
    updateSave((s) => {
      s.preferences.sfxMuted = this.sfxMuted;
    });
    return this.sfxMuted;
  }

  public unlock() {
    this.suspended = false;
    this.ensureCtx();
  }

  /** Cleanly pauses audio timers & Web Audio when app goes to background. */
  public suspend() {
    this.suspended = true;
    this.clearMusicTimers();
    this.clearPendingSfxTimers();
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => undefined);
    }
  }

  /** Resumes audio cleanly when app returns to foreground. */
  public resume() {
    this.suspended = false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => undefined);
    }
    if (this.musicMode !== 'stopped') {
      this.updateMusicGain();
      this.restartMusicLoop();
    }
  }

  /** Releases timers and closes AudioContext to avoid leaks. */
  public destroy() {
    this.clearMusicTimers();
    this.clearPendingSfxTimers();
    this.musicMode = 'stopped';
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
      this.musicGain = null;
    }
  }

  private clearMusicTimers() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.autoAdvanceTimer !== null) {
      window.clearTimeout(this.autoAdvanceTimer);
      this.autoAdvanceTimer = null;
    }
  }

  private clearPendingSfxTimers() {
    for (const id of this.pendingSfxTimers) {
      window.clearTimeout(id);
    }
    this.pendingSfxTimers.clear();
  }

  private scheduleSfxTimeout(fn: () => void, ms: number) {
    if (this.suspended) return;
    const id = window.setTimeout(() => {
      this.pendingSfxTimers.delete(id);
      if (!this.suspended) fn();
    }, ms);
    this.pendingSfxTimers.add(id);
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;

    if (mode === 'stopped') {
      this.updateMusicGain(0.18);
      this.clearMusicTimers();
      return;
    }

    this.updateMusicGain(0.35);
    if (!this.suspended) {
      this.restartMusicLoop();
    }
  }

  private getModeTempoMult(): number {
    switch (this.musicMode) {
      case 'boss':
        return 0.78;
      case 'danger':
        return 0.85;
      case 'suspense':
        return 0.94;
      case 'calm':
      case 'victory':
        return 1.22;
      case 'defeat':
        return 1.3;
      case 'menu':
        return 1.12;
      default:
        return 1;
    }
  }

  private getModeGainMult(): number {
    switch (this.musicMode) {
      case 'boss':
        return 0.23;
      case 'danger':
        return 0.21;
      case 'suspense':
        return 0.195;
      case 'calm':
      case 'victory':
      case 'defeat':
        return 0.13;
      case 'menu':
        return 0.14;
      default:
        return 0.19;
    }
  }

  private restartMusicLoop() {
    this.clearMusicTimers();
    if (this.musicMode === 'stopped' || this.suspended) return;
    const track = MUSIC_TRACKS[this.trackIndex];
    const tempoMult = this.getModeTempoMult();
    this.scheduleStep();
    this.musicTimer = window.setInterval(
      () => this.scheduleStep(),
      Math.round(track.stepMs * tempoMult),
    );
  }

  public stopMusic() {
    this.setMusicMode('stopped');
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined' || this.suspended) return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.audioCtx = new Ctx();
        this.musicGain = this.audioCtx.createGain();
        this.musicGain.gain.value =
          this.isMusicMuted() || this.musicMode === 'stopped'
            ? 0
            : this.musicVolume * this.getModeGainMult();
        this.musicGain.connect(this.audioCtx.destination);
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => undefined);
    }
    return this.audioCtx;
  }

  private updateMusicGain(fadeSec = 0.28) {
    if (!this.musicGain || !this.audioCtx) return;
    const target =
      this.isMusicMuted() || this.musicMode === 'stopped'
        ? 0
        : this.musicVolume * this.getModeGainMult();
    this.musicGain.gain.setTargetAtTime(target, this.audioCtx.currentTime, fadeSec);
  }

  private pickNextTrackIndex(): number {
    if (MUSIC_TRACKS.length <= 1) return 0;
    let next = (this.trackIndex + 1) % MUSIC_TRACKS.length;
    if (next === this.lastAutoTrackIndex) {
      next = (next + 1) % MUSIC_TRACKS.length;
    }
    this.lastAutoTrackIndex = this.trackIndex;
    return next;
  }

  /** Dark ambient soundtrack playlist synthesized via Web Audio API. */
  private scheduleStep() {
    if (this.isMusicMuted() || this.musicVolume <= 0 || this.musicMode === 'stopped' || this.suspended) return;
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || !this.musicGain) return;

    const track = MUSIC_TRACKS[this.trackIndex];
    const now = ctx.currentTime;
    const chord = track.chords[this.chordStep % track.chords.length];
    const stepSec = (track.stepMs * this.getModeTempoMult()) / 1000;
    this.chordStep += 1;

    // Auto-advance seamlessly without repeating the same track back-to-back
    if (this.playlistAuto && this.chordStep >= track.stepsPerCycle) {
      this.chordStep = 0;
      this.trackIndex = this.pickNextTrackIndex();
      if (this.autoAdvanceTimer !== null) {
        window.clearTimeout(this.autoAdvanceTimer);
      }
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.autoAdvanceTimer = null;
        if (this.musicMode !== 'stopped' && !this.suspended) {
          this.restartMusicLoop();
        }
      }, 10);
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
      const beats =
        this.musicMode === 'boss' ? [0, 0.22, stepSec * 0.5, stepSec * 0.72] : [0, stepSec * 0.24];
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
    const notes =
      this.musicMode === 'boss' ? [chord[1], chord[2], chord[3], chord[2]] : [chord[1], chord[2], chord[3]];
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
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    gain.gain.setValueAtTime(gainLevel * this.sfxVolume * 1.4, now);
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
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;

    // Throttle very rapid identical sounds to avoid audio distortion/leaks
    const now = performance.now();
    const minInterval = name === 'shoot' ? 45 : name === 'nav' ? 35 : 25;
    const prev = this.lastPlayedAt.get(name) ?? 0;
    if (now - prev < minInterval) return;
    this.lastPlayedAt.set(name, now);

    const clip = this.sounds.get(name);
    if (clip && this.activeClones < MAX_ACTIVE_CLONES) {
      const clone = clip.cloneNode() as HTMLAudioElement;
      clone.volume = Math.min(1, (name === 'shoot' ? 0.5 : 0.72) * this.sfxVolume);
      this.activeClones++;
      const cleanup = () => {
        this.activeClones = Math.max(0, this.activeClones - 1);
        clone.onended = null;
        clone.onerror = null;
      };
      clone.onended = cleanup;
      clone.onerror = cleanup;
      clone.play().catch(() => {
        cleanup();
        if (name === 'bubble') this.playTone(520, 880, 0.14);
        else if (name === 'shoot') this.playTone(340, 140, 0.09, 'triangle');
        else if (name === 'nav') this.playTone(460, 560, 0.06);
      });
      return;
    }

    switch (name) {
      case 'bubble':
        this.playTone(520, 880, 0.14);
        break;
      case 'shoot':
        this.playTone(340, 140, 0.09, 'triangle');
        break;
      case 'nav':
        this.playTone(460, 560, 0.06);
        break;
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
        this.scheduleSfxTimeout(() => this.playTone(660, 990, 0.22, 'sine', 0.09), 95);
        break;
      case 'gameover':
        this.playTone(260, 90, 0.42, 'sawtooth', 0.1);
        break;
    }
  }

  public playKeyFragment(collected: number, total: number) {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const ratio = total > 1 ? (collected - 1) / (total - 1) : 0;
    const idx = Math.min(pentatonic.length - 1, Math.round(ratio * (pentatonic.length - 1)));
    const base = pentatonic[idx];
    this.playTone(base, base * 1.12, 0.18, 'sine', 0.11);
    this.scheduleSfxTimeout(() => this.playTone(base * 1.5, base * 1.52, 0.28, 'triangle', 0.085), 80);
  }

  public playKeyComplete() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.scheduleSfxTimeout(() => {
        this.playTone(n, n * 1.03, idx === notes.length - 1 ? 0.46 : 0.18, 'sine', 0.11);
      }, idx * 85);
    });
  }

  public playSonar() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.playTone(880, 520, 0.52, 'sine', 0.095);
    this.scheduleSfxTimeout(() => {
      this.playTone(1320, 780, 0.36, 'sine', 0.045);
    }, 95);
  }

  public playCompanionShot() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.playTone(760, 1180, 0.08, 'sine', 0.042);
  }

  public playCompanionBorn() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    [392, 523.25, 659.25, 1046.5].forEach((f, i) => {
      this.scheduleSfxTimeout(() => this.playTone(f, f * 1.04, 0.26, 'sine', 0.1), i * 75);
    });
  }

  public playCompanionSave() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.playTone(980, 320, 0.38, 'triangle', 0.13);
    this.scheduleSfxTimeout(() => this.playTone(660, 990, 0.26, 'sine', 0.09), 90);
  }

  public playWaveStart() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((n, idx) => {
      this.scheduleSfxTimeout(() => {
        this.playTone(n, n * 1.04, 0.16, 'triangle', 0.085);
      }, idx * 70);
    });
  }

  public playAchievement() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.scheduleSfxTimeout(() => this.playTone(f, f * 1.02, 0.22, 'triangle', 0.1), i * 70);
    });
  }

  public playEvent(kind: 'golden_rain' | 'torch_dim' | 'guardian_frenzy') {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    if (kind === 'golden_rain') {
      [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.scheduleSfxTimeout(() => this.playTone(f, f * 1.08, 0.2, 'sine', 0.08), i * 65);
      });
    } else if (kind === 'torch_dim') {
      this.playTone(220, 95, 0.55, 'triangle', 0.095);
      this.scheduleSfxTimeout(() => this.playTone(160, 70, 0.45, 'sine', 0.07), 180);
    } else {
      this.playTone(180, 320, 0.22, 'sawtooth', 0.085);
      this.scheduleSfxTimeout(() => this.playTone(240, 420, 0.28, 'sawtooth', 0.075), 140);
    }
  }
}
