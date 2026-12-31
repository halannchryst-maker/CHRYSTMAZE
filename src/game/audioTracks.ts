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

/** Ordered track IDs for each adaptive game mood. */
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

export const SFX_FILES = {
  bubble: '/assets/sounds/bubble.mp3',
  nav: '/assets/sounds/nav.mp3',
  shoot: '/assets/sounds/shoot.mp3',
  pause: '/assets/sounds/pause.mp3',
  restart: '/assets/sounds/restart.mp3',
} as const;

export type SfxFileKey = keyof typeof SFX_FILES;

export const SFX_GAIN_SCALE: Record<SfxFileKey, number> = {
  bubble: 0.72,
  nav: 0.62,
  shoot: 0.52,
  pause: 0.72,
  restart: 0.75,
};
