export type GameScreenState =
  | 'TITLE_MENU'
  | 'CHARACTER_SELECT'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type DifficultyId = 'facile' | 'normale' | 'difficile';

export type GameModeId = 'classic' | 'echo' | 'timed' | 'arena';

export type DecorThemeId = 'classic' | 'horror' | 'ice' | 'magma' | 'emerald';

export type RandomEventId = 'golden_rain' | 'torch_dim' | 'guardian_frenzy';

export type CharacterId =
  | 'Sorcier'
  | 'Archer'
  | 'Mercenaire'
  | 'Sorciere'
  | 'Robot'
  | 'Chevalier'
  | 'Magicienne';

export type BubbleType = 'point' | 'bonus' | 'malus' | 'lumiere' | 'gel' | 'piege' | 'cle';

export interface CharacterProfile {
  id: CharacterId;
  label: string;
  image: string;
  accent: string;
  role: string;
  bonusLabel: string;
  speedMult: number;
  maxHp: number;
  fireCooldown: number;
  lightBonus: number;
  magnetRadius: number;
  projectileSpeed: number;
  projectileColor: string;
  freezeHit: boolean;
  shieldRecharge: number;
  abilityName: string;
  abilityDesc: string;
  abilityCooldown: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  cols: number;
  rows: number;
  baseEnemies: number;
  enemySpeed: number;
  enemyVision: number;
  enemyShootCooldown: number;
  lightRadius: number;
  darknessAlpha: number;
  bubbleQuotaRatio: number;
}

export interface GridCoord {
  row: number;
  col: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MazeData {
  level: number;
  cols: number;
  rows: number;
  tileSize: number;
  grid: number[][]; // 0 = floor, 1 = wall, 2 = exit
  explored: boolean[][];
  walls: Rect[];
  entrance: GridCoord;
  exitTiles: GridCoord[];
  exitRect: Rect;
}

export interface BubbleEntity {
  id: number;
  x: number;
  y: number;
  baseY: number;
  radius: number;
  type: BubbleType;
  phase: number;
  collected: boolean;
  goldRain?: boolean;
}

export interface TrapBubbleEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  pulse: number;
}

export interface EnemyEntity {
  id: number;
  x: number;
  y: number;
  size: number;
  speed: number;
  hp: number;
  maxHp: number;
  vision: number;
  state: 'patrol' | 'chase';
  dirX: number;
  dirY: number;
  path: GridCoord[];
  recalcTimer: number;
  shootTimer: number;
  frozenTimer: number;
  trappedTimer: number;
  hitFlash: number;
  imageKey: CharacterId;
  archetype: 'scout' | 'shooter' | 'guardian';
  carriesKey?: boolean;
}

export interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  owner: 'player' | 'enemy';
  color: string;
  life: number;
  slowsEnemy?: boolean;
  piercing?: boolean;
  damage?: number;
  hitEnemyIds?: Set<number>;
}

export interface RingEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ActiveEffectView {
  id: 'speed' | 'slow' | 'light' | 'freeze';
  label: string;
  remaining: number;
  duration: number;
  color: string;
}

export interface HudSnapshot {
  screen: GameScreenState;
  score: number;
  bestScore: number;
  level: number;
  hp: number;
  maxHp: number;
  bubblesCollected: number;
  bubblesQuota: number;
  keysCollected: number;
  keysTotal: number;
  bossCarriesKey: boolean;
  portalUnlocked: boolean;
  enemiesRemaining: number;
  enemiesDefeated: number;
  elapsedSeconds: number;
  character: CharacterId;
  difficulty: DifficultyId;
  gameMode: GameModeId;
  theme: DecorThemeId;
  sonarReady: boolean;
  sonarProgress: number;
  sonarRemaining: number;
  mistProgress: number;
  mistTimeLeft: number;
  inMist: boolean;
  arenaWave: number;
  arenaWaveBanner: string | null;
  activeEvent: { id: RandomEventId; label: string; remaining: number; duration: number; color: string } | null;
  companionActive: boolean;
  companionCharges: number;
  companionChargesNeeded: number;
  trackIndex: number;
  trackName: string;
  trackCount: number;
  playlistAuto: boolean;
  effects: ActiveEffectView[];
  fireReadyRatio: number;
  shieldReady: boolean;
  shieldProgress: number;
  trapCharges: number;
  maxTrapCharges: number;
  bossAlive: boolean;
  bossHp: number;
  bossMaxHp: number;
  abilityName: string;
  abilityReady: boolean;
  abilityProgress: number;
  abilityRemaining: number;
  muted: boolean;
  volume: number;
  minimapVisible: boolean;
  levelBonus: number;
}
