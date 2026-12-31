import { loadSave, updateSave } from './storage';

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

export interface MusicTrackDef {
  id: string;
  name: string;
  url: string;
  durationSec: number;
  /** Relative gain compensation computed from measured mean volume (-18.8 dB target). */
  gainScale: number;
  /** True for short ~20-30 s musical cues/stingers rather than full-length themes. */
  isCue: boolean;
  /** Game moods where this track fits naturally. */
  moods: MusicMode[];
  /** Whether a non-playlist mood plays this track once (e.g. victory/defeat). */
  oneShot?: boolean;
  /** Fallback Web Audio synthesizer parameters if an audio file cannot load. */
  stepMs: number;
  padType: OscillatorType;
  filterHz: number;
  heartbeat: boolean;
  arpWave: OscillatorType;
  chords: number[][];
  stepsPerCycle: number;
}

export const MENU_SIGNATURE_TRACK_ID = 'menu_theme';

export const MUSIC_TRACKS: MusicTrackDef[] = [
  {
    id: 'menu_theme',
    name: 'Thème de ChrystMaze',
    url: '/assets/sounds/music/menu-theme.mp3',
    durationSec: 180.85,
    gainScale: 0.98,
    isCue: false,
    moods: ['menu', 'play'],
    stepMs: 1650,
    padType: 'sawtooth',
    filterHz: 210,
    heartbeat: true,
    arpWave: 'triangle',
    stepsPerCycle: 16,
    chords: [
      [110.0, 164.81, 220.0, 261.63],
      [103.83, 155.56, 207.65, 246.94],
      [98.0, 146.83, 196.0, 233.08],
      [87.31, 130.81, 174.61, 220.0],
    ],
  },
  {
    id: 'explore_theme',
    name: 'Écho des Couloirs',
    url: '/assets/sounds/music/explore-theme.mp3',
    durationSec: 175.93,
    gainScale: 1.0,
    isCue: false,
    moods: ['play', 'suspense'],
    stepMs: 1520,
    padType: 'triangle',
    filterHz: 195,
    heartbeat: true,
    arpWave: 'sine',
    stepsPerCycle: 16,
    chords: [
      [65.41, 98.0, 155.56, 196.0],
      [61.74, 92.5, 146.83, 185.0],
      [58.27, 87.31, 138.59, 174.61],
      [65.41, 103.83, 155.56, 196.0],
    ],
  },
  {
    id: 'boss_theme',
    name: 'L’Éveil du Gardien',
    url: '/assets/sounds/music/boss-theme.mp3',
    durationSec: 116.32,
    gainScale: 1.02,
    isCue: false,
    moods: ['boss', 'danger'],
    stepMs: 1180,
    padType: 'sawtooth',
    filterHz: 310,
    heartbeat: true,
    arpWave: 'sawtooth',
    stepsPerCycle: 24,
    chords: [
      [92.5, 138.59, 185.0, 220.0],
      [98.0, 146.83, 196.0, 233.08],
      [82.41, 123.47, 164.81, 207.65],
      [92.5, 130.81, 185.0, 261.63],
    ],
  },
  {
    id: 'calm_flute',
    name: 'Clairière Sereine',
    url: '/assets/sounds/music/calm-flute.mp3',
    durationSec: 29.34,
    gainScale: 0.96,
    isCue: true,
    moods: ['calm'],
    stepMs: 1700,
    padType: 'sine',
    filterHz: 240,
    heartbeat: false,
    arpWave: 'sine',
    stepsPerCycle: 16,
    chords: [
      [130.81, 196.0, 246.94, 293.66],
      [110.0, 164.81, 220.0, 261.63],
      [116.54, 174.61, 220.0, 261.63],
      [98.0, 146.83, 196.0, 246.94],
    ],
  },
  {
    id: 'calm_strings',
    name: 'Repos du Voyageur',
    url: '/assets/sounds/music/calm-strings.mp3',
    durationSec: 21.34,
    gainScale: 0.9,
    isCue: true,
    moods: ['calm'],
    stepMs: 1720,
    padType: 'triangle',
    filterHz: 220,
    heartbeat: false,
    arpWave: 'triangle',
    stepsPerCycle: 16,
    chords: [
      [146.83, 220.0, 261.63, 329.63],
      [130.81, 196.0, 246.94, 293.66],
      [110.0, 164.81, 220.0, 261.63],
      [98.0, 146.83, 196.0, 293.66],
    ],
  },
  {
    id: 'suspense_cue',
    name: 'Souffle d’Obsidienne',
    url: '/assets/sounds/music/suspense-cue.mp3',
    durationSec: 29.88,
    gainScale: 1.05,
    isCue: true,
    moods: ['suspense', 'danger'],
    stepMs: 1380,
    padType: 'sawtooth',
    filterHz: 250,
    heartbeat: true,
    arpWave: 'square',
    stepsPerCycle: 20,
    chords: [
      [82.41, 123.47, 164.81, 196.0],
      [87.31, 130.81, 174.61, 207.65],
      [73.42, 110.0, 146.83, 185.0],
      [77.78, 123.47, 164.81, 246.94],
    ],
  },
  {
    id: 'transition_cue',
    name: 'Passage des Sceaux',
    url: '/assets/sounds/music/transition-cue.mp3',
    durationSec: 29.94,
    gainScale: 1.05,
    isCue: true,
    moods: ['play'],
    stepMs: 1280,
    padType: 'sawtooth',
    filterHz: 280,
    heartbeat: true,
    arpWave: 'triangle',
    stepsPerCycle: 20,
    chords: [
      [73.42, 110.0, 146.83, 174.61],
      [69.3, 103.83, 138.59, 174.61],
      [65.41, 98.0, 130.81, 164.81],
      [55.0, 110.0, 164.81, 207.65],
    ],
  },
  {
    id: 'victory_cue',
    name: 'Porte de Cristal',
    url: '/assets/sounds/music/victory-cue.mp3',
    durationSec: 29.94,
    gainScale: 1.05,
    isCue: true,
    moods: ['victory'],
    oneShot: true,
    stepMs: 1450,
    padType: 'triangle',
    filterHz: 320,
    heartbeat: false,
    arpWave: 'sine',
    stepsPerCycle: 16,
    chords: [
      [130.81, 164.81, 196.0, 261.63],
      [146.83, 185.0, 220.0, 293.66],
      [164.81, 196.0, 246.94, 329.63],
      [196.0, 246.94, 293.66, 392.0],
    ],
  },
  {
    id: 'defeat_cue',
    name: 'Chute dans l’Ombre',
    url: '/assets/sounds/music/defeat-cue.mp3',
    durationSec: 29.94,
    gainScale: 1.1,
    isCue: true,
    moods: ['defeat'],
    oneShot: true,
    stepMs: 1850,
    padType: 'sawtooth',
    filterHz: 160,
    heartbeat: false,
    arpWave: 'sine',
    stepsPerCycle: 12,
    chords: [
      [82.41, 123.47, 155.56, 196.0],
      [73.42, 110.0, 138.59, 174.61],
      [65.41, 98.0, 130.81, 155.56],
      [55.0, 82.41, 110.0, 130.81],
    ],
  },
];

/** Ordered track indices for each adaptive game mood. */
export const MODE_TRACK_POOL: Record<Exclude<MusicMode, 'stopped'>, string[]> = {
  menu: [MENU_SIGNATURE_TRACK_ID],
  play: ['explore_theme', 'transition_cue', 'menu_theme'],
  calm: ['calm_flute', 'calm_strings'],
  suspense: ['suspense_cue', 'explore_theme'],
  danger: ['boss_theme', 'suspense_cue'],
  boss: ['boss_theme'],
  victory: ['victory_cue'],
  defeat: ['defeat_cue'],
};

const MAX_ACTIVE_CLONES = 8;
const MAX_ACTIVE_VOICES = 14;
const ONSET_SAFETY_MARGIN_SEC = 0.002;
const ONSET_AMPLITUDE_THRESHOLD = 0.012;
const FADE_TICK_MS = 33;
const MOOD_HYSTERESIS_MS = 2400;

export const SFX_FILES = {
  bubble: '/assets/sounds/bubble.mp3',
  nav: '/assets/sounds/nav.mp3',
  shoot: '/assets/sounds/shoot.mp3',
  pause: '/assets/sounds/pause.mp3',
  restart: '/assets/sounds/restart.mp3',
} as const;

export type SfxFileKey = keyof typeof SFX_FILES;

const SFX_GAIN_SCALE: Record<SfxFileKey, number> = {
  bubble: 0.72,
  nav: 0.62,
  shoot: 0.52,
  pause: 0.72,
  restart: 0.75,
};

interface DecodedSfx {
  buffer: AudioBuffer;
  onsetSec: number;
}

interface DeckState {
  audio: HTMLAudioElement;
  trackIndex: number;
  baseGain: number;
}

function findTrackIndexById(id: string): number {
  const idx = MUSIC_TRACKS.findIndex((t) => t.id === id);
  return idx >= 0 ? idx : 0;
}

/**
 * Finds the first non-silent sample offset inside a decoded AudioBuffer so
 * MP3 encoder padding / leading silence never delays touch or key feedback.
 */
export function detectOnsetOffset(
  channelData: ArrayLike<number>[],
  sampleRate: number,
  threshold = ONSET_AMPLITUDE_THRESHOLD,
  maxTrimSec = 0.45,
): number {
  if (!channelData.length || sampleRate <= 0) return 0;
  const length = channelData[0].length;
  const maxSamples = Math.min(length, Math.floor(sampleRate * maxTrimSec));
  for (let i = 0; i < maxSamples; i++) {
    let peak = 0;
    for (let c = 0; c < channelData.length; c++) {
      const v = Math.abs(channelData[c][i]);
      if (v > peak) peak = v;
    }
    if (peak >= threshold) {
      return Math.max(0, i / sampleRate - ONSET_SAFETY_MARGIN_SEC);
    }
  }
  return 0;
}

export class SoundManager {
  private muted = false;
  private musicMuted = false;
  private sfxMuted = false;
  private musicVolume = 0.65;
  private sfxVolume = 0.85;
  private trackIndex = 0;
  private lastAutoTrackIndex = -1;
  private playlistAuto = true;
  private manualTrackOverride = false;
  private usingRealMusic = false;
  private musicFailedUrls = new Set<string>();
  private pendingMusicStart = false;
  private lastMoodSwitchAt = 0;
  private duckMultiplier = 1;
  private duckTimer: number | null = null;
  private fadeTimer: number | null = null;
  private decks: [DeckState, DeckState] | null = null;
  private activeDeckIdx: 0 | 1 = 0;
  private sounds = new Map<string, HTMLAudioElement>();
  private rawSfxData = new Map<SfxFileKey, ArrayBuffer>();
  private decodedSfx = new Map<SfxFileKey, DecodedSfx>();
  private decodingSfx = new Set<SfxFileKey>();
  private lastPlayedAt = new Map<string, number>();
  private activeClones = 0;
  private activeVoices = 0;
  private audioCtx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private autoAdvanceTimer: number | null = null;
  private pendingSfxTimers = new Set<number>();
  private musicMode: MusicMode = 'stopped';
  private chordStep = 0;
  private suspended = false;
  private gameplayPaused = false;
  private pausedMode: MusicMode = 'play';
  private pausedTrackIndex: number | null = null;
  private pausedTrackTime = 0;
  private pendingTransitionTimer: number | null = null;
  private deckEndHandlers: [(() => void) | null, (() => void) | null] = [null, null];
  private deckErrHandlers: [(() => void) | null, (() => void) | null] = [null, null];

  constructor() {
    const save = loadSave();
    this.muted = save.preferences.muted;
    this.musicMuted = Boolean(save.preferences.musicMuted);
    this.sfxMuted = Boolean(save.preferences.sfxMuted);
    this.musicVolume = save.preferences.musicVolume;
    this.sfxVolume = save.preferences.sfxVolume;
    this.trackIndex = Math.max(0, Math.min(MUSIC_TRACKS.length - 1, save.preferences.trackIndex));
    this.playlistAuto = save.preferences.playlistAuto;

    const entries = Object.entries(SFX_FILES) as [SfxFileKey, string][];
    if (typeof Audio !== 'undefined') {
      this.initMusicDecks();
      for (const [name, url] of entries) {
        this.preload(name, url);
      }
    }
    if (typeof fetch !== 'undefined' && typeof window !== 'undefined') {
      for (const [name, url] of entries) {
        this.prefetchSfxBuffer(name, url);
      }
    }
  }

  private createDeck(index: 0 | 1): DeckState {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = 0;
    audio.loop = false;

    const onEnded = () => {
      if (this.activeDeckIdx !== index || this.suspended || this.musicMode === 'stopped') return;
      this.handleTrackEnded();
    };
    const onError = () => {
      const currentUrl = MUSIC_TRACKS[this.decks?.[index].trackIndex ?? this.trackIndex]?.url;
      if (currentUrl) {
        this.musicFailedUrls.add(currentUrl);
      }
      if (this.activeDeckIdx === index && this.musicMode !== 'stopped' && !this.suspended) {
        this.fallbackToSynthLoop();
      }
    };

    this.deckEndHandlers[index] = onEnded;
    this.deckErrHandlers[index] = onError;
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return { audio, trackIndex: -1, baseGain: 0 };
  }

  private initMusicDecks() {
    this.decks = [this.createDeck(0), this.createDeck(1)];
    this.usingRealMusic = true;
    // Gently prime the signature menu track metadata without forcing full download
    const sigIdx = findTrackIndexById(MENU_SIGNATURE_TRACK_ID);
    const first = this.decks[0];
    first.audio.src = MUSIC_TRACKS[sigIdx].url;
    first.trackIndex = sigIdx;
  }

  private preload(name: string, url: string) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = this.sfxVolume;
    this.sounds.set(name, audio);
  }

  private prefetchSfxBuffer(name: SfxFileKey, url: string) {
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (!buf) return;
        this.rawSfxData.set(name, buf);
        if (this.audioCtx) {
          this.decodeSfxEntry(name);
        }
      })
      .catch(() => undefined);
  }

  private decodeAllSfxBuffers() {
    if (!this.audioCtx) return;
    for (const key of this.rawSfxData.keys()) {
      this.decodeSfxEntry(key);
    }
  }

  private decodeSfxEntry(name: SfxFileKey) {
    const ctx = this.audioCtx;
    if (!ctx || this.decodedSfx.has(name) || this.decodingSfx.has(name)) return;
    const raw = this.rawSfxData.get(name);
    if (!raw || typeof ctx.decodeAudioData !== 'function') return;
    this.decodingSfx.add(name);
    // Pass a sliced copy because decodeAudioData detaches the input ArrayBuffer
    const copy = raw.slice(0);
    ctx
      .decodeAudioData(copy)
      .then((buffer) => {
        const channels: ArrayLike<number>[] = [];
        for (let c = 0; c < buffer.numberOfChannels; c++) {
          channels.push(buffer.getChannelData(c));
        }
        const onsetSec = detectOnsetOffset(channels, buffer.sampleRate);
        this.decodedSfx.set(name, { buffer, onsetSec });
      })
      .catch(() => undefined)
      .finally(() => {
        this.decodingSfx.delete(name);
      });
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

  public isGameplayPaused(): boolean {
    return this.gameplayPaused;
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
    const safeIdx = Math.max(0, Math.min(MUSIC_TRACKS.length - 1, this.trackIndex));
    return {
      index: safeIdx,
      name: MUSIC_TRACKS[safeIdx].name,
      count: MUSIC_TRACKS.length,
      auto: this.playlistAuto,
    };
  }

  public setTrack(index: number) {
    const next = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
    this.lastAutoTrackIndex = this.trackIndex;
    this.trackIndex = next;
    this.manualTrackOverride = true;
    this.chordStep = 0;
    updateSave((s) => {
      s.preferences.trackIndex = this.trackIndex;
    });
    if (this.musicMode !== 'stopped' && !this.suspended) {
      if (this.canUseRealTrack(next)) {
        this.crossfadeToTrack(next, 650, true);
      } else {
        this.restartSynthLoop();
      }
    }
  }

  public nextTrack() {
    this.setTrack(this.trackIndex + 1);
  }

  public prevTrack() {
    this.setTrack(this.trackIndex - 1);
  }

  public togglePlaylistAuto() {
    this.playlistAuto = !this.playlistAuto;
    if (this.playlistAuto) {
      this.manualTrackOverride = false;
    }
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
    this.applyActiveMusicVolume();
    this.updateMusicGain();
    this.updateSfxGain();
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
    this.applyActiveMusicVolume();
    this.updateMusicGain();
    if (this.pendingMusicStart && !this.isMusicMuted() && this.musicVolume > 0 && !this.suspended) {
      this.tryStartPendingMusic();
    }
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
    this.updateSfxGain();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    updateSave((s) => {
      s.preferences.muted = this.muted;
    });
    this.applyActiveMusicVolume();
    this.updateMusicGain();
    this.updateSfxGain();
    if (!this.isMusicMuted() && this.musicMode !== 'stopped' && !this.suspended) {
      this.tryStartPendingMusic();
    }
    return this.muted;
  }

  public toggleMusicMute(): boolean {
    this.musicMuted = !this.musicMuted;
    updateSave((s) => {
      s.preferences.musicMuted = this.musicMuted;
    });
    this.applyActiveMusicVolume();
    this.updateMusicGain();
    if (!this.isMusicMuted() && this.musicMode !== 'stopped' && !this.suspended) {
      this.tryStartPendingMusic();
    }
    return this.musicMuted;
  }

  public toggleSfxMute(): boolean {
    this.sfxMuted = !this.sfxMuted;
    updateSave((s) => {
      s.preferences.sfxMuted = this.sfxMuted;
    });
    this.updateSfxGain();
    return this.sfxMuted;
  }

  public unlock() {
    this.suspended = false;
    this.ensureCtx();
    if (this.pendingMusicStart || (this.decks && this.musicMode !== 'stopped' && this.decks[this.activeDeckIdx].audio.paused && !this.isOneShotCompleted())) {
      this.tryStartPendingMusic();
    }
  }

  private isOneShotCompleted(): boolean {
    if (!this.decks) return false;
    const deck = this.decks[this.activeDeckIdx];
    const track = MUSIC_TRACKS[this.trackIndex];
    return Boolean(track?.oneShot && deck.audio.ended && !this.playlistAuto);
  }

  private tryStartPendingMusic() {
    if (this.suspended || this.gameplayPaused || this.musicMode === 'stopped' || this.isMusicMuted() || this.musicVolume <= 0) {
      return;
    }
    if (!this.canUseRealTrack(this.trackIndex)) {
      this.pendingMusicStart = false;
      this.restartSynthLoop();
      return;
    }
    if (!this.decks) return;
    const active = this.decks[this.activeDeckIdx];
    const targetTrack = MUSIC_TRACKS[this.trackIndex];
    const needsLoad = active.trackIndex !== this.trackIndex || !active.audio.src;
    if (needsLoad) {
      this.pendingMusicStart = false;
      this.crossfadeToTrack(this.trackIndex, 850, false);
      return;
    }
    if (active.audio.paused && !(targetTrack.oneShot && active.audio.ended)) {
      this.pendingMusicStart = false;
      const playPromise = active.audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise
          .then(() => {
            this.fadeDeckToTarget(this.activeDeckIdx, 500);
          })
          .catch(() => {
            this.pendingMusicStart = true;
          });
      }
    }
  }

  /** Cleanly pauses audio timers, music decks & Web Audio when app goes to background. */
  public suspend() {
    this.suspended = true;
    this.clearFadeTimer();
    this.clearDuckTimer();
    this.clearMusicTimers();
    this.clearPendingSfxTimers();
    if (this.decks) {
      for (const deck of this.decks) {
        try {
          deck.audio.pause();
        } catch {
          // Ignore pause errors in restricted environments
        }
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => undefined);
    }
  }

  /** Resumes audio cleanly when app returns to foreground (respects active pause state). */
  public resume() {
    this.suspended = false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => undefined);
    }
    if (this.gameplayPaused) {
      this.updateSfxGain();
      return;
    }
    if (this.musicMode !== 'stopped') {
      if (this.canUseRealTrack(this.trackIndex) && this.decks) {
        const active = this.decks[this.activeDeckIdx];
        const track = MUSIC_TRACKS[this.trackIndex];
        if (!this.isMusicMuted() && this.musicVolume > 0 && !(track.oneShot && active.audio.ended)) {
          const p = active.audio.play();
          if (p && typeof p.catch === 'function') {
            p.then(() => this.fadeDeckToTarget(this.activeDeckIdx, 450)).catch(() => {
              this.pendingMusicStart = true;
            });
          }
        }
      } else {
        this.updateMusicGain();
        this.restartSynthLoop();
      }
    }
    this.updateSfxGain();
  }

  /** Smoothly fades out active gameplay music on Pause and prevents new music from starting until resumed or exited. */
  public pauseGameplayMusic(fadeMs = 420) {
    if (this.gameplayPaused) return;
    this.clearPendingTransitionTimer();
    this.clearDuckTimer();
    this.clearPendingSfxTimers();
    this.clearMusicTimers();
    this.gameplayPaused = true;
    this.pausedMode = this.musicMode !== 'stopped' ? this.musicMode : 'play';
    this.pausedTrackIndex = this.trackIndex;
    this.duckMultiplier = 1;

    if (this.decks) {
      const active = this.decks[this.activeDeckIdx];
      try {
        this.pausedTrackTime = Number.isFinite(active.audio.currentTime) ? active.audio.currentTime : 0;
      } catch {
        this.pausedTrackTime = 0;
      }
      this.fadeOutAllDecks(fadeMs);
    }
    if (this.musicGain && this.audioCtx) {
      this.musicGain.gain.setTargetAtTime(0, this.audioCtx.currentTime, Math.max(0.08, fadeMs / 3200));
    }
  }

  /** Smoothly restores the exact paused gameplay music from where it stopped (no duplicate instances). */
  public resumeGameplayMusic(fadeMs = 520, fallbackMode: MusicMode = 'play') {
    this.clearPendingTransitionTimer();
    if (!this.gameplayPaused) {
      this.setMusicMode(fallbackMode);
      return;
    }
    this.gameplayPaused = false;
    const targetMode = this.pausedMode !== 'stopped' ? this.pausedMode : fallbackMode;
    this.musicMode = targetMode;

    if (this.suspended || targetMode === 'stopped' || this.isMusicMuted() || this.musicVolume <= 0) {
      return;
    }

    const restoreTrack = this.pausedTrackIndex ?? this.trackIndex;
    this.trackIndex = Math.max(0, Math.min(MUSIC_TRACKS.length - 1, restoreTrack));

    if (this.canUseRealTrack(this.trackIndex) && this.decks) {
      const deck = this.decks[this.activeDeckIdx];
      const track = MUSIC_TRACKS[this.trackIndex];
      const needsSrc = deck.trackIndex !== this.trackIndex || !deck.audio.src;
      if (needsSrc) {
        deck.audio.src = track.url;
        deck.audio.preload = 'auto';
        deck.trackIndex = this.trackIndex;
      }
      if (!deck.audio.ended && this.pausedTrackTime > 0.25 && this.pausedTrackTime < track.durationSec - 1) {
        try {
          deck.audio.currentTime = this.pausedTrackTime;
        } catch {
          // Ignore seek errors before metadata finishes loading
        }
      }
      deck.audio.volume = 0;
      deck.baseGain = 0;
      const p = deck.audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.pendingMusicStart = false;
          this.fadeDeckToTarget(this.activeDeckIdx, fadeMs);
        }).catch(() => {
          this.pendingMusicStart = true;
        });
      } else {
        this.fadeDeckToTarget(this.activeDeckIdx, fadeMs);
      }
    } else {
      this.updateMusicGain(Math.max(0.15, fadeMs / 2500));
      this.restartSynthLoop();
    }
  }

  /** Clears the pause lock without restarting the old paused track (used before retry/next level/game over). */
  public endPause() {
    this.clearPendingTransitionTimer();
    this.gameplayPaused = false;
    this.pausedTrackIndex = null;
    this.pausedTrackTime = 0;
  }

  /** Fades out any gameplay/paused music cleanly before launching the signature menu theme (zero overlap). */
  public transitionToMenuMusic(fadeOutMs = 340, fadeInMs = 820) {
    this.clearPendingTransitionTimer();
    this.clearDuckTimer();
    this.clearPendingSfxTimers();
    this.clearMusicTimers();
    this.gameplayPaused = false;
    this.manualTrackOverride = false;
    this.duckMultiplier = 1;

    const menuIdx = findTrackIndexById(MENU_SIGNATURE_TRACK_ID);
    const alreadyMenuPlaying =
      this.musicMode === 'menu' &&
      this.decks &&
      this.decks[this.activeDeckIdx].trackIndex === menuIdx &&
      !this.decks[this.activeDeckIdx].audio.paused;
    if (alreadyMenuPlaying) {
      this.fadeDeckToTarget(this.activeDeckIdx, fadeInMs);
      return;
    }

    const hasAudibleDeck =
      this.decks && this.decks.some((d) => !d.audio.paused && d.audio.volume > 0.01);

    if (hasAudibleDeck && !this.suspended && !this.isMusicMuted() && this.musicVolume > 0) {
      this.musicMode = 'stopped';
      this.fadeOutAllDecks(fadeOutMs);
      this.pendingTransitionTimer = window.setTimeout(() => {
        this.pendingTransitionTimer = null;
        if (this.suspended || this.gameplayPaused) return;
        this.musicMode = 'menu';
        this.trackIndex = menuIdx;
        this.chordStep = 0;
        if (this.canUseRealTrack(menuIdx)) {
          this.crossfadeToTrack(menuIdx, fadeInMs, false);
        } else {
          this.updateMusicGain(0.35);
          this.restartSynthLoop();
        }
      }, Math.max(80, fadeOutMs));
      return;
    }

    this.musicMode = 'menu';
    this.trackIndex = menuIdx;
    this.chordStep = 0;
    if (this.suspended) return;
    if (this.canUseRealTrack(menuIdx)) {
      this.crossfadeToTrack(menuIdx, fadeInMs, false);
    } else {
      this.updateMusicGain(0.35);
      this.restartSynthLoop();
    }
  }

  /** Releases timers, detaches deck listeners and closes AudioContext to avoid leaks. */
  public destroy() {
    this.clearPendingTransitionTimer();
    this.clearFadeTimer();
    this.clearDuckTimer();
    this.clearMusicTimers();
    this.clearPendingSfxTimers();
    this.gameplayPaused = false;
    this.musicMode = 'stopped';
    this.pendingMusicStart = false;
    if (this.decks) {
      this.decks.forEach((deck, idx) => {
        const onEnd = this.deckEndHandlers[idx];
        const onErr = this.deckErrHandlers[idx];
        if (onEnd) deck.audio.removeEventListener('ended', onEnd);
        if (onErr) deck.audio.removeEventListener('error', onErr);
        try {
          deck.audio.pause();
          deck.audio.removeAttribute('src');
          deck.audio.load();
        } catch {
          // Ignore cleanup errors
        }
      });
      this.decks = null;
      this.deckEndHandlers = [null, null];
      this.deckErrHandlers = [null, null];
    }
    this.decodedSfx.clear();
    this.decodingSfx.clear();
    this.activeVoices = 0;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
      this.musicGain = null;
      this.sfxGain = null;
    }
  }

  private clearPendingTransitionTimer() {
    if (this.pendingTransitionTimer !== null) {
      window.clearTimeout(this.pendingTransitionTimer);
      this.pendingTransitionTimer = null;
    }
  }

  private clearFadeTimer() {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private clearDuckTimer() {
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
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

  /** Briefly lowers background music so a crystalline reward or key chime shines clearly. */
  public duckMusic(factor = 0.45, durationMs = 950) {
    if (this.suspended || this.musicMode === 'stopped') return;
    this.duckMultiplier = Math.max(0.15, Math.min(1, factor));
    this.applyActiveMusicVolume();
    this.updateMusicGain(0.12);
    this.clearDuckTimer();
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      this.duckMultiplier = 1;
      this.applyActiveMusicVolume();
      this.updateMusicGain(0.32);
    }, durationMs);
  }

  private canUseRealTrack(index: number): boolean {
    if (!this.usingRealMusic || !this.decks) return false;
    const track = MUSIC_TRACKS[index];
    return Boolean(track && !this.musicFailedUrls.has(track.url));
  }

  private selectTrackForMode(mode: Exclude<MusicMode, 'stopped'>): number {
    const poolIds = MODE_TRACK_POOL[mode];
    const poolIndices = poolIds.map(findTrackIndexById);
    // If current track already fits this mode, keep playing it seamlessly
    if (poolIndices.includes(this.trackIndex)) {
      return this.trackIndex;
    }
    if (poolIndices.length === 1) {
      return poolIndices[0];
    }
    // Avoid immediate back-to-back repetition when choosing a fresh track
    const candidate = poolIndices.find((idx) => idx !== this.lastAutoTrackIndex && idx !== this.trackIndex);
    return candidate ?? poolIndices[0];
  }

  public setMusicMode(mode: MusicMode) {
    // Never start new tracks or overwrite paused mood while explicitly paused!
    if (this.gameplayPaused && mode !== 'stopped') {
      return;
    }
    if (this.musicMode === mode) return;

    // Gentle hysteresis between ambient exploration states prevents jarring flip-flopping
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const isCalmOscillation =
      (this.musicMode === 'suspense' && (mode === 'play' || mode === 'calm')) ||
      (this.musicMode === 'play' && mode === 'calm') ||
      (this.musicMode === 'calm' && mode === 'play');
    if (isCalmOscillation && now - this.lastMoodSwitchAt < MOOD_HYSTERESIS_MS) {
      return;
    }

    const prevMode = this.musicMode;
    this.musicMode = mode;
    this.lastMoodSwitchAt = now;

    if (mode === 'stopped') {
      this.pendingMusicStart = false;
      this.clearMusicTimers();
      this.fadeOutAllDecks(320);
      this.updateMusicGain(0.18);
      return;
    }

    // Release manual track override on major end-of-level / menu transitions so mood cues play
    if (mode === 'victory' || mode === 'defeat') {
      this.manualTrackOverride = false;
    } else if (prevMode === 'victory' || prevMode === 'defeat') {
      this.manualTrackOverride = false;
    }

    // Pin the iconic menu signature track when entering the menu from idle/end screens
    let nextTrackIdx = this.trackIndex;
    if (!this.manualTrackOverride) {
      if (mode === 'menu') {
        nextTrackIdx = findTrackIndexById(MENU_SIGNATURE_TRACK_ID);
      } else {
        nextTrackIdx = this.selectTrackForMode(mode);
      }
    }

    const trackChanged = nextTrackIdx !== this.trackIndex;
    if (trackChanged) {
      this.lastAutoTrackIndex = this.trackIndex;
      this.trackIndex = nextTrackIdx;
      this.chordStep = 0;
    }

    if (this.suspended) return;

    const fadeMs =
      mode === 'victory' || mode === 'defeat'
        ? 480
        : mode === 'boss' || mode === 'danger'
          ? 750
          : mode === 'menu'
            ? 950
            : 1150;

    if (this.canUseRealTrack(this.trackIndex)) {
      this.clearMusicTimers();
      const active = this.decks![this.activeDeckIdx];
      const alreadyPlayingTarget =
        !trackChanged && active.trackIndex === this.trackIndex && !active.audio.paused && !active.audio.ended;
      if (alreadyPlayingTarget) {
        this.fadeDeckToTarget(this.activeDeckIdx, 500);
      } else {
        this.crossfadeToTrack(this.trackIndex, fadeMs, mode === 'victory' || mode === 'defeat');
      }
    } else {
      this.updateMusicGain(0.35);
      this.restartSynthLoop();
    }
  }

  private getTargetDeckVolume(trackIndex: number): number {
    if (this.isMusicMuted() || this.musicVolume <= 0 || this.musicMode === 'stopped' || this.gameplayPaused) {
      return 0;
    }
    const track = MUSIC_TRACKS[trackIndex] ?? MUSIC_TRACKS[0];
    return Math.max(0, Math.min(1, this.musicVolume * this.getRealMusicModeMix() * track.gainScale * this.duckMultiplier));
  }

  private getRealMusicModeMix(): number {
    switch (this.musicMode) {
      case 'boss':
        return 0.68;
      case 'danger':
        return 0.64;
      case 'suspense':
        return 0.58;
      case 'victory':
        return 0.6;
      case 'defeat':
        return 0.56;
      case 'calm':
        return 0.5;
      case 'menu':
        return 0.56;
      default:
        return 0.56;
    }
  }

  private applyActiveMusicVolume() {
    if (!this.decks) return;
    const active = this.decks[this.activeDeckIdx];
    if (active.trackIndex >= 0 && this.fadeTimer === null) {
      const target = this.getTargetDeckVolume(active.trackIndex);
      active.baseGain = target;
      active.audio.volume = target;
    }
  }

  private fadeDeckToTarget(deckIdx: 0 | 1, durationMs: number) {
    if (!this.decks) return;
    this.clearFadeTimer();
    const deck = this.decks[deckIdx];
    const startVol = deck.audio.volume;
    const targetVol = this.getTargetDeckVolume(deck.trackIndex >= 0 ? deck.trackIndex : this.trackIndex);
    if (Math.abs(startVol - targetVol) < 0.01 || durationMs <= 0) {
      deck.baseGain = targetVol;
      deck.audio.volume = targetVol;
      return;
    }
    const startTime = Date.now();
    this.fadeTimer = window.setInterval(() => {
      if (!this.decks) {
        this.clearFadeTimer();
        return;
      }
      const progress = Math.min(1, (Date.now() - startTime) / durationMs);
      const eased = Math.sin((progress * Math.PI) / 2);
      const currentTarget = this.getTargetDeckVolume(deck.trackIndex >= 0 ? deck.trackIndex : this.trackIndex);
      deck.audio.volume = Math.max(0, Math.min(1, startVol + (currentTarget - startVol) * eased));
      deck.baseGain = deck.audio.volume;
      if (progress >= 1) {
        this.clearFadeTimer();
      }
    }, FADE_TICK_MS);
  }

  private fadeOutAllDecks(durationMs: number) {
    if (!this.decks) return;
    this.clearFadeTimer();
    const startVols: [number, number] = [this.decks[0].audio.volume, this.decks[1].audio.volume];
    const startTime = Date.now();
    this.fadeTimer = window.setInterval(() => {
      if (!this.decks) {
        this.clearFadeTimer();
        return;
      }
      const progress = Math.min(1, (Date.now() - startTime) / durationMs);
      const mult = Math.cos((progress * Math.PI) / 2);
      this.decks[0].audio.volume = Math.max(0, startVols[0] * mult);
      this.decks[1].audio.volume = Math.max(0, startVols[1] * mult);
      if (progress >= 1) {
        this.clearFadeTimer();
        for (const d of this.decks) {
          d.audio.pause();
          d.audio.volume = 0;
          d.baseGain = 0;
        }
      }
    }, FADE_TICK_MS);
  }

  private crossfadeToTrack(trackIndex: number, fadeMs: number, forceRestart: boolean) {
    if (!this.decks || !this.canUseRealTrack(trackIndex)) return;
    this.clearFadeTimer();
    this.clearMusicTimers();

    const prevIdx = this.activeDeckIdx;
    const prevDeck = this.decks[prevIdx];
    const nextIdx: 0 | 1 = prevIdx === 0 ? 1 : 0;
    const incomingDeck = this.decks[nextIdx];
    const track = MUSIC_TRACKS[trackIndex];

    let sameOnIncoming = false;
    if (incomingDeck.trackIndex === trackIndex && incomingDeck.audio.src) {
      try {
        const resolved = new URL(track.url, window.location.href).href;
        sameOnIncoming = incomingDeck.audio.src === resolved;
      } catch {
        sameOnIncoming = incomingDeck.audio.src.endsWith(track.url);
      }
    }
    if (!sameOnIncoming) {
      incomingDeck.audio.src = track.url;
      incomingDeck.audio.preload = 'auto';
      incomingDeck.trackIndex = trackIndex;
    }
    if (forceRestart || !sameOnIncoming || incomingDeck.audio.ended) {
      try {
        incomingDeck.audio.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata is loaded
      }
    }

    const startPrevVol = prevDeck.audio.paused ? 0 : prevDeck.audio.volume;
    incomingDeck.audio.volume = 0;
    incomingDeck.baseGain = 0;
    this.activeDeckIdx = nextIdx;

    if (this.isMusicMuted() || this.musicVolume <= 0) {
      prevDeck.audio.pause();
      prevDeck.audio.volume = 0;
      return;
    }

    const playPromise = incomingDeck.audio.play();
    const runCrossfade = () => {
      this.pendingMusicStart = false;
      const startTime = Date.now();
      this.fadeTimer = window.setInterval(() => {
        if (!this.decks) {
          this.clearFadeTimer();
          return;
        }
        const progress = Math.min(1, (Date.now() - startTime) / Math.max(80, fadeMs));
        const gainIn = Math.sin((progress * Math.PI) / 2);
        const gainOut = Math.cos((progress * Math.PI) / 2);
        const target = this.getTargetDeckVolume(trackIndex);
        incomingDeck.audio.volume = Math.max(0, Math.min(1, target * gainIn));
        incomingDeck.baseGain = incomingDeck.audio.volume;
        if (startPrevVol > 0.001) {
          prevDeck.audio.volume = Math.max(0, startPrevVol * gainOut);
        }
        if (progress >= 1) {
          this.clearFadeTimer();
          prevDeck.audio.pause();
          prevDeck.audio.volume = 0;
          prevDeck.baseGain = 0;
        }
      }, FADE_TICK_MS);
    };

    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(runCrossfade).catch(() => {
        // Likely autoplay restriction before first user interaction
        this.pendingMusicStart = true;
        prevDeck.audio.volume = startPrevVol;
      });
    } else {
      runCrossfade();
    }
  }

  private handleTrackEnded() {
    if (this.musicMode === 'stopped' || this.suspended || this.gameplayPaused) return;
    const finished = MUSIC_TRACKS[this.trackIndex];

    // Victory & defeat cues play cleanly once without looping awkwardly
    if (!this.manualTrackOverride && finished?.oneShot && (this.musicMode === 'victory' || this.musicMode === 'defeat')) {
      return;
    }

    // Respect single-track repeat when playlistAuto is disabled (reuse already-buffered active deck)
    if (!this.playlistAuto || this.manualTrackOverride) {
      if (this.canUseRealTrack(this.trackIndex) && this.decks) {
        const active = this.decks[this.activeDeckIdx];
        if (active.trackIndex === this.trackIndex && active.audio.src) {
          try {
            active.audio.currentTime = 0;
          } catch {
            // Ignore seek errors
          }
          const p = active.audio.play();
          if (p && typeof p.then === 'function') {
            p.then(() => this.fadeDeckToTarget(this.activeDeckIdx, 450)).catch(() => {
              this.pendingMusicStart = true;
            });
          } else {
            this.fadeDeckToTarget(this.activeDeckIdx, 450);
          }
        } else {
          this.crossfadeToTrack(this.trackIndex, 600, true);
        }
      }
      return;
    }

    let nextIdx: number;
    if (this.musicMode !== 'menu' && this.musicMode !== 'boss') {
      const poolIds = MODE_TRACK_POOL[this.musicMode];
      const pool = poolIds.map(findTrackIndexById);
      if (pool.length > 1) {
        const candidates = pool.filter((idx) => idx !== this.trackIndex);
        const fresh = candidates.find((idx) => idx !== this.lastAutoTrackIndex);
        nextIdx = fresh ?? candidates[0];
      } else {
        nextIdx = pool[0];
      }
    } else {
      // Menu signature theme & boss theme loop seamlessly
      nextIdx = this.trackIndex;
    }

    this.lastAutoTrackIndex = this.trackIndex;
    this.trackIndex = nextIdx;
    if (this.canUseRealTrack(nextIdx)) {
      this.crossfadeToTrack(nextIdx, 900, true);
    }
  }

  private fallbackToSynthLoop() {
    this.clearFadeTimer();
    if (this.decks) {
      for (const d of this.decks) {
        try {
          d.audio.pause();
          d.audio.volume = 0;
        } catch {
          // Ignore pause errors
        }
      }
    }
    this.ensureCtx();
    this.updateMusicGain(0.3);
    this.restartSynthLoop();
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

  private restartSynthLoop() {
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
          this.isMusicMuted() || this.musicMode === 'stopped' || this.canUseRealTrack(this.trackIndex)
            ? 0
            : this.musicVolume * this.getModeGainMult() * this.duckMultiplier;
        this.musicGain.connect(this.audioCtx.destination);

        this.sfxGain = this.audioCtx.createGain();
        this.sfxGain.gain.value = this.isSfxMuted() ? 0 : this.sfxVolume;
        this.sfxGain.connect(this.audioCtx.destination);

        this.decodeAllSfxBuffers();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => undefined);
    }
    return this.audioCtx;
  }

  private updateMusicGain(fadeSec = 0.28) {
    if (!this.musicGain || !this.audioCtx) return;
    const realActive = this.canUseRealTrack(this.trackIndex);
    const target =
      this.isMusicMuted() || this.musicMode === 'stopped' || realActive
        ? 0
        : this.musicVolume * this.getModeGainMult() * this.duckMultiplier;
    this.musicGain.gain.setTargetAtTime(target, this.audioCtx.currentTime, fadeSec);
  }

  private updateSfxGain(fadeSec = 0.03) {
    if (!this.sfxGain || !this.audioCtx) return;
    const target = this.isSfxMuted() ? 0 : this.sfxVolume;
    this.sfxGain.gain.setTargetAtTime(target, this.audioCtx.currentTime, fadeSec);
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

  /** Dark ambient soundtrack fallback synthesized via Web Audio API. */
  private scheduleStep() {
    if (
      this.isMusicMuted() ||
      this.musicVolume <= 0 ||
      this.musicMode === 'stopped' ||
      this.suspended ||
      this.canUseRealTrack(this.trackIndex)
    ) {
      return;
    }
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || !this.musicGain) return;

    const track = MUSIC_TRACKS[this.trackIndex];
    const now = ctx.currentTime;
    const chord = track.chords[this.chordStep % track.chords.length];
    const stepSec = (track.stepMs * this.getModeTempoMult()) / 1000;
    this.chordStep += 1;

    if (this.playlistAuto && this.chordStep >= track.stepsPerCycle) {
      this.chordStep = 0;
      this.trackIndex = this.pickNextTrackIndex();
      if (this.autoAdvanceTimer !== null) {
        window.clearTimeout(this.autoAdvanceTimer);
      }
      this.autoAdvanceTimer = window.setTimeout(() => {
        this.autoAdvanceTimer = null;
        if (this.musicMode !== 'stopped' && !this.suspended) {
          this.restartSynthLoop();
        }
      }, 10);
      return;
    }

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
    const bus = this.sfxGain;
    const peak = bus ? gainLevel * 1.4 : gainLevel * this.sfxVolume * 1.4;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(bus ?? ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private playDecodedSfx(name: SfxFileKey): boolean {
    const decoded = this.decodedSfx.get(name);
    if (!decoded || this.activeVoices >= MAX_ACTIVE_VOICES) return false;
    const ctx = this.ensureCtx();
    if (!ctx || !this.sfxGain) return false;

    const src = ctx.createBufferSource();
    src.buffer = decoded.buffer;

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = SFX_GAIN_SCALE[name];

    src.connect(voiceGain);
    voiceGain.connect(this.sfxGain);

    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      src.onended = null;
      try {
        src.disconnect();
        voiceGain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };

    const offset = Math.min(decoded.onsetSec, Math.max(0, decoded.buffer.duration - 0.02));
    src.start(ctx.currentTime, offset);
    return true;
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
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minInterval = name === 'shoot' ? 45 : name === 'nav' ? 35 : 25;
    const prev = this.lastPlayedAt.get(name) ?? 0;
    if (now - prev < minInterval) return;
    this.lastPlayedAt.set(name, now);

    // 1. Prefer zero-latency decoded Web Audio buffer with onset-silence trimming
    if (name in SFX_FILES) {
      const key = name as SfxFileKey;
      if (this.playDecodedSfx(key)) return;
      if (this.audioCtx && !this.decodedSfx.has(key)) {
        this.decodeSfxEntry(key);
      }
    }

    // 2. Fallback to HTMLAudioElement while AudioBuffer is decoding or unavailable
    const clip = this.sounds.get(name);
    if (clip && this.activeClones < MAX_ACTIVE_CLONES) {
      const clone = clip.cloneNode() as HTMLAudioElement;
      const scale = name in SFX_GAIN_SCALE ? SFX_GAIN_SCALE[name as SfxFileKey] : 0.72;
      clone.volume = Math.min(1, scale * this.sfxVolume);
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
        this.playFallbackTone(name);
      });
      return;
    }

    this.playFallbackTone(name);
  }

  private playFallbackTone(name: string) {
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
      case 'pause':
        this.playTone(420, 260, 0.14, 'triangle', 0.08);
        break;
      case 'restart':
        this.playTone(330, 520, 0.18, 'triangle', 0.08);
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
    this.duckMusic(0.45, 950);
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
    this.duckMusic(0.55, 750);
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
    this.duckMusic(0.5, 850);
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

  /** Ascending crystalline fanfare played during a character evolution transformation. */
  public playEvolution() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.duckMusic(0.38, 1200);
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this.scheduleSfxTimeout(() => {
        this.playTone(n, n * 1.03, idx === notes.length - 1 ? 0.55 : 0.2, idx >= 4 ? 'sine' : 'triangle', 0.11);
      }, idx * 75);
    });
  }

  /** Soft mystical chime when revealing a new chapter environment. */
  public playChapterBanner() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.playTone(293.66, 440.0, 0.42, 'sine', 0.075);
    this.scheduleSfxTimeout(() => this.playTone(587.33, 659.25, 0.48, 'triangle', 0.06), 140);
  }

  /** Dramatic rising rumble when a Portal Guardian or Chapter Boss enters a new phase. */
  public playBossPhase(phase: number) {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.duckMusic(0.55, 650);
    const base = phase >= 3 ? 220 : 165;
    this.playTone(base, base * 0.55, 0.36, 'sawtooth', 0.11);
    this.scheduleSfxTimeout(() => this.playTone(base * 1.5, base * 2.1, 0.32, 'triangle', 0.095), 90);
  }

  /** Distinct punchy cue for hero active abilities (dash, charge, solar flash, frost wave, vortex). */
  public playAbility(kind: 'solar' | 'dash' | 'frost' | 'charge' | 'vortex') {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    if (kind === 'solar') {
      this.playTone(440, 1180, 0.28, 'sine', 0.09);
      this.scheduleSfxTimeout(() => this.playTone(880, 1320, 0.22, 'triangle', 0.06), 60);
    } else if (kind === 'dash') {
      this.playTone(520, 160, 0.16, 'triangle', 0.09);
    } else if (kind === 'frost') {
      this.playTone(1046, 520, 0.26, 'sine', 0.08);
      this.scheduleSfxTimeout(() => this.playTone(1568, 780, 0.2, 'sine', 0.05), 45);
    } else if (kind === 'charge') {
      this.playTone(180, 390, 0.2, 'sawtooth', 0.095);
    } else {
      this.playTone(260, 740, 0.32, 'sine', 0.085);
    }
  }
}
