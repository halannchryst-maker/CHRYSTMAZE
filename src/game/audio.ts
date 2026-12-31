import { loadSave, updateSave } from './storage';
import type { CharacterId } from './types';
import {
  MENU_SIGNATURE_TRACK_ID,
  MODE_TRACK_POOL,
  MUSIC_TRACKS,
  SFX_FILES,
  SFX_GAIN_SCALE,
  type MusicMode,
  type MusicTrackDef,
  type SfxFileKey,
} from './audioTracks';

export {
  MENU_SIGNATURE_TRACK_ID,
  MODE_TRACK_POOL,
  MUSIC_TRACKS,
  SFX_FILES,
  SFX_GAIN_SCALE,
  type MusicMode,
  type MusicTrackDef,
  type SfxFileKey,
};

const MAX_ACTIVE_CLONES = 8;
const MAX_ACTIVE_VOICES = 14;
const ONSET_SAFETY_MARGIN_SEC = 0.002;
const ONSET_AMPLITUDE_THRESHOLD = 0.012;
const FADE_TICK_MS = 33;
const MOOD_HYSTERESIS_MS = 2400;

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

  /** Distinct sonic signature per chapter biome with a brief music duck for dramatic impact. */
  public playChapterBanner(biomeId?: 'stone' | 'emerald' | 'frost' | 'magma' | 'shadow') {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.duckMusic(0.32, 1300);
    if (biomeId === 'emerald') {
      // Crystalline rising temple chimes
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.scheduleSfxTimeout(() => this.playTone(f, f * 1.02, 0.48, 'sine', 0.085), i * 115);
      });
    } else if (biomeId === 'frost') {
      // Glassy high ice sweep + harmonic shimmer
      this.playTone(1318.5, 987.77, 0.65, 'sine', 0.075);
      this.scheduleSfxTimeout(() => this.playTone(1760, 1567.98, 0.72, 'triangle', 0.055), 110);
      this.scheduleSfxTimeout(() => this.playTone(659.25, 1318.5, 0.48, 'sine', 0.055), 240);
    } else if (biomeId === 'magma') {
      // Low percussive volcanic rumble + rising brass tension
      this.playTone(98, 52, 0.55, 'sawtooth', 0.12);
      this.scheduleSfxTimeout(() => this.playTone(146.83, 220, 0.46, 'sawtooth', 0.095), 160);
      this.scheduleSfxTimeout(() => this.playTone(196, 110, 0.5, 'triangle', 0.1), 360);
    } else if (biomeId === 'shadow') {
      // Deep violet eclipse drone + tense tritone swell
      this.playTone(110, 73.42, 0.85, 'sawtooth', 0.085);
      this.scheduleSfxTimeout(() => this.playTone(155.56, 146.83, 0.78, 'triangle', 0.075), 140);
      this.scheduleSfxTimeout(() => this.playTone(466.16, 415.3, 0.6, 'sine', 0.05), 320);
    } else {
      // Sanctuaire de Pierre: resonant stone gong + golden fifth
      this.playTone(146.83, 110, 0.62, 'triangle', 0.11);
      this.scheduleSfxTimeout(() => this.playTone(293.66, 440.0, 0.52, 'sine', 0.08), 110);
      this.scheduleSfxTimeout(() => this.playTone(587.33, 659.25, 0.58, 'triangle', 0.06), 270);
    }
  }

  /** Dramatic silence duck + deep impact + warning swell for Guardian Boss arrival. */
  public playBossArrival() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.duckMusic(0.18, 1200);
    this.playTone(88, 42, 0.68, 'sawtooth', 0.13);
    this.scheduleSfxTimeout(() => this.playTone(130.81, 185.0, 0.52, 'sawtooth', 0.095), 210);
    this.scheduleSfxTimeout(() => this.playTone(261.63, 246.94, 0.45, 'triangle', 0.07), 440);
  }

  /** Ethereal ascending vortex sweep when entering the unlocked exit portal. */
  public playPortalEnter() {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.duckMusic(0.15, 950);
    this.playTone(220, 880, 0.55, 'sine', 0.1);
    this.scheduleSfxTimeout(() => this.playTone(329.63, 1318.5, 0.52, 'triangle', 0.075), 95);
    this.scheduleSfxTimeout(() => this.playTone(659.25, 1567.98, 0.42, 'sine', 0.06), 210);
  }

  /** Ascending crystalline chime played individually as each star reveals on Level Complete. */
  public playStarReveal(starIndex: number) {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const notes = [523.25, 659.25, 880.0];
    const base = notes[Math.max(0, Math.min(2, starIndex - 1))] ?? 523.25;
    this.playTone(base, base * 1.04, 0.28, 'sine', 0.095);
    this.scheduleSfxTimeout(() => this.playTone(base * 1.5, base * 1.52, 0.24, 'triangle', 0.055), 55);
  }

  /** Subtle pitch-ascending feedback chime when chaining bubbles/kills into a combo. */
  public playComboChime(mult: number) {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const factor = mult >= 3 ? 1.5 : mult >= 2 ? 1.28 : 1.12;
    this.playTone(440 * factor, 520 * factor, 0.12, 'triangle', 0.06);
  }

  /** Subtle signature chime unique to each hero when hovered/selected in the New Game page. */
  public playHeroSelect(characterId: CharacterId) {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    const profiles: Record<CharacterId, { notes: number[]; wave: OscillatorType; dur: number; gain: number }> = {
      Sorcier: { notes: [392.0, 587.33], wave: 'triangle', dur: 0.18, gain: 0.065 },
      Archer: { notes: [523.25, 783.99], wave: 'sine', dur: 0.14, gain: 0.06 },
      Mercenaire: { notes: [196.0, 293.66], wave: 'sawtooth', dur: 0.16, gain: 0.048 },
      Sorciere: { notes: [466.16, 698.46], wave: 'sine', dur: 0.2, gain: 0.058 },
      Robot: { notes: [659.25, 880.0], wave: 'square', dur: 0.1, gain: 0.036 },
      Chevalier: { notes: [261.63, 392.0], wave: 'triangle', dur: 0.2, gain: 0.068 },
      Magicienne: { notes: [587.33, 880.0], wave: 'sine', dur: 0.19, gain: 0.06 },
    };
    const p = profiles[characterId] ?? profiles.Sorcier;
    p.notes.forEach((freq, i) => {
      this.scheduleSfxTimeout(() => {
        this.playTone(freq, freq * 1.015, p.dur, p.wave, p.gain);
      }, i * 48);
    });
  }

  /** Dramatic rising rumble when a Portal Guardian or Chapter Boss enters a new phase. */
  public playBossPhase(phase: number) {
    if (this.isSfxMuted() || this.sfxVolume <= 0 || this.suspended) return;
    this.duckMusic(0.35, 780);
    const base = phase >= 3 ? 220 : 165;
    this.playTone(base, base * 0.55, 0.36, 'sawtooth', 0.115);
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
