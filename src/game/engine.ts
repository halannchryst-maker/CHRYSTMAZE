import { evaluateNewAchievements } from './achievements';
import { SoundManager } from './audio';
import { BIOMES, decorToBiomeTint, THEME_BIOMES } from './biomes';
import {
  BUBBLE_META,
  CHARACTER_BY_ID,
  CHARACTERS,
  DECOR_THEME_BY_ID,
  DIFFICULTY_BY_ID,
  PLAYER_BASE_SPEED,
  PLAYER_SIZE,
  TILE_SIZE,
} from './config';
import { evaluateBonusGoal } from './bonusGoals';
import { getDailyChallenge, getDailyDateKey } from './dailyChallenge';
import {
  countReadyEvolutions,
  getCharacterEvolutionState,
  getEffectiveCharacterStats,
  STAGE_2_REQ,
  STAGE_3_REQ,
} from './evolution';
import { getHeroCampaign } from './heroCampaigns';
import {
  getCanonicalHeroStartSeed,
  getHeroDecorById,
  mixActionSeed,
  resolveHeroDecorForLevel,
  type HeroDecor,
} from './heroDecors';
import {
  BOSS_VARIANT_COLORS,
  getChaptersForCharacter,
  getLevelSpec,
  isChapterComplete,
  type LevelSpec,
} from './levels';
import { createRng, generateRunSeed, generateValidatedMaze, getFloorCells, isWallAtWorld, shuffleWithRng } from './maze';
import { findPathAStar, hasLineOfSight } from './pathfinding';
import {
  awardEvolutionProgress,
  createSaveSlot,
  generateUniqueSaveName,
  getSaveSlotById,
  getSaveSlotForCharacter,
  levelKey,
  listSaveSlots,
  loadSave,
  recordLevelAttempt,
  recordLevelCompletion,
  saveActiveRun,
  setActiveSaveSlot,
  updateSave,
  updateSaveSlot,
} from './storage';
import type {
  AchievementDef,
  AchievementId,
  ActiveEffectView,
  BossVariant,
  BubbleEntity,
  BubbleType,
  ChapterId,
  CharacterId,
  DecorThemeId,
  DevFlags,
  DifficultyId,
  EnvironmentMode,
  EvolutionStage,
  EnemyEntity,
  FloatingText,
  GameModeId,
  GameScreenState,
  GraphicsQuality,
  GridCoord,
  HudSnapshot,
  MazeData,
  Particle,
  ProjectileEntity,
  RandomEventId,
  Rect,
  RingEffect,
  SessionSummary,
  TrapBubbleEntity,
} from './types';

interface SonarWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  isMini?: boolean;
  detectedEnemies: Set<number>;
  detectedKeys: Set<string>;
}

interface EchoPing {
  x: number;
  y: number;
  color: string;
  kind: 'enemy' | 'key';
  life: number;
  maxLife: number;
}

export class LabyrintheEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  public audio: SoundManager;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private viewW = 1280;
  private viewH = 720;

  private screen: GameScreenState = 'TITLE_MENU';
  private characterId: CharacterId = 'Mercenaire';
  private difficultyId: DifficultyId = 'normale';
  private gameMode: GameModeId = 'classic';
  private themeId: DecorThemeId = 'classic';
  private environmentMode: EnvironmentMode = 'auto';
  private chapterBanner: {
    chapterNumber: number;
    title: string;
    subtitle: string;
    accent: string;
    isBoss: boolean;
    biomeId?: ChapterId;
    narrative?: string;
    mechanic?: string;
    tip?: string;
  } | null = null;
  private lastBannerChapter = -1;
  private bossArrival: {
    name: string;
    chapterNumber: number;
    variant: BossVariant;
    maxPhases: 1 | 2 | 3;
    accent: string;
  } | null = null;
  private bossArrivalTimer = 0;

  private level = 1;
  private score = 0;
  private bestScore = 0;
  private elapsedSeconds = 0;
  private totalEnemiesDefeated = 0;
  private levelBonus = 0;
  private runTime = 0;
  private runSeed = getCanonicalHeroStartSeed('Sorcier');
  private activeHeroDecor: HeroDecor = resolveHeroDecorForLevel('Sorcier', 1, getCanonicalHeroStartSeed('Sorcier'));
  private heroDecorOverrideId: string | null = null;
  private levelSeed = 0;
  private levelDamageTaken = 0;
  private levelStartElapsed = 0;
  private levelStartScore = 0;
  private lastLevelStars = 0;
  private lastLevelScore = 0;
  private lastLevelBestScore = 0;
  private lastLevelTimeSec = 0;
  private lastLevelBestTimeSec: number | null = null;
  private lastLevelThreeStarSec = 75;
  private lastLevelBonusGoal: HudSnapshot['lastLevelBonusGoal'] = null;
  private lastLevelShardsEarned = 0;
  private lastLevelXpEarned = 0;
  private lastLevelChapterReward: HudSnapshot['lastLevelChapterReward'] = null;
  private comboCount = 0;
  private comboTimer = 0;
  private readonly comboMaxTime = 4.6;
  private isDailyChallenge = false;
  private portalExitTimer = 0;
  private readonly portalExitDuration = 2.1;
  private portalBurstStage = 0;
  private playerDeathTimer = 0;
  private readonly playerDeathDuration = 1.65;
  private playerDeathBurstStage = 0;
  private playerDeathOrigin = { x: 0, y: 0 };
  private isNewLevelRecord = false;
  private isReplayMode = false;
  private activeSaveSlotId: string | null = null;
  private graphicsQuality: GraphicsQuality = 'auto';
  private floorCellsCache: GridCoord[] = [];
  private recentAchievement: AchievementDef | null = null;
  private achievementToastTimer = 0;
  private checkpointScore = 0;
  private checkpointElapsed = 0;
  private checkpointEnemiesDefeated = 0;
  private checkpointTrapCharges = 2;
  private devFlags: DevFlags = {
    enabled: false,
    invincible: false,
    unlockAllLevels: false,
    showCollisions: false,
    showPaths: false,
    showVision: false,
    showCoords: false,
  };
  private backgrounded = false;

  private maze: MazeData;
  private player = {
    x: 0,
    y: 0,
    size: PLAYER_SIZE,
    hp: 3,
    maxHp: 3,
    aimX: 1,
    aimY: 0,
    invulnTimer: 0,
    fireCooldown: 0,
    speedTimer: 0,
    slowTimer: 0,
    lightTimer: 0,
    freezeTimer: 0,
    shieldActive: true,
    shieldCooldown: 0,
    trapCharges: 2,
    maxTrapCharges: 4,
    abilityCooldown: 0,
    vortexTimer: 0,
  };
  private camera = { x: 0, y: 0 };
  private screenShake = 0;

  private bubbles: BubbleEntity[] = [];
  private traps: TrapBubbleEntity[] = [];
  private rings: RingEffect[] = [];
  private sonarWaves: SonarWave[] = [];
  private echoPings: EchoPing[] = [];
  private sonarCooldown = 0;
  private readonly sonarMaxCooldown = 3.2;
  private keyEchoAccum = 0;
  private companion = {
    active: false,
    charges: 0,
    chargesNeeded: 5,
    x: 0,
    y: 0,
    angle: 0,
    fireCooldown: 0,
    shootFlash: 0,
    birthFlash: 0,
    lookX: 1,
    lookY: 0,
  };
  private mistFrontX = -20;
  private mistGraceTimer = 5;
  private mistDamageTimer = 0;
  private arenaWave = 1;
  private arenaWaveIntermission = 0;
  private arenaWaveBanner: string | null = null;
  private arenaWaveBannerTimer = 0;
  private arenaBubbleAccum = 0;
  private activeEvent: { id: RandomEventId; label: string; remaining: number; duration: number; color: string } | null = null;
  private nextEventTimer = 16;
  private lastEventId: RandomEventId | null = null;
  private goldenRainSpawnAccum = 0;
  private nextEnemyId = 1000;
  private nextBubbleId = 10000;
  private nextTrapId = 1;
  private bubblesCollected = 0;
  private bubblesQuota = 1;
  private keysCollected = 0;
  private keysTotal = 3;
  private levelEnemiesKilled = 0;
  private purgeTarget = 0;
  private currentLevelSpec: LevelSpec = getLevelSpec(1);
  private lastKeyTime = -99;
  private keyPulseFlash = 0;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private mouse = { x: 0, y: 0, active: false, lastMoveTime: -99 };
  private minimapVisible = true;
  private highContrastMode = false;
  private mazeBrightness = 1;
  private lastSavedAt: number | null = null;
  private lastObjectiveProgressAt = 0;
  private sessionActive = false;
  private sessionElapsedSec = 0;
  private sessionLevelsCompleted = 0;
  private sessionShardsEarned = 0;
  private sessionEnemiesDefeated = 0;
  private sessionRecordsBeaten = 0;
  private sessionScoreEarned = 0;
  private sessionSummary: SessionSummary | null = null;
  private minimapRect: { x: number; y: number; w: number; h: number } | null = null;
  private onMinimapClickCallback: (() => void) | null = null;
  private reducedMotion = false;
  private compactTouch = false;
  private doorOpenProgress = 0;

  private charImages = new Map<CharacterId, HTMLImageElement>();
  private evoImages = new Map<string, HTMLImageElement>();
  private evoImageFailed = new Set<string>();
  private wallImg: HTMLImageElement | null = null;
  private floorImg: HTMLImageElement | null = null;
  private horrorWallImg: HTMLImageElement | null = null;
  private horrorFloorImg: HTMLImageElement | null = null;
  private levelRng: () => number = Math.random;
  private hitstopTimer = 0;
  private dashTrail: Array<{ x: number; y: number; color: string; life: number; maxLife: number }> = [];
  private cachedVignetteKey = '';
  private cachedVignette: CanvasGradient | null = null;
  private lastHudEmitAt = 0;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponible');
    this.ctx = ctx;

    this.lightCanvas = document.createElement('canvas');
    const lCtx = this.lightCanvas.getContext('2d');
    if (!lCtx) throw new Error('Canvas lumière indisponible');
    this.lightCtx = lCtx;

    this.onHudUpdate = onHudUpdate;
    this.audio = new SoundManager();

    const save = loadSave();
    this.themeId = save.preferences.theme in DECOR_THEME_BY_ID ? save.preferences.theme : 'classic';
    // Always use each hero's unified decor collection (classic theme is now integrated as their default decor)
    this.environmentMode = 'auto';
    this.gameMode = save.preferences.lastMode;
    this.difficultyId = save.preferences.lastDifficulty;
    this.characterId = CHARACTER_BY_ID[save.preferences.lastCharacter] ? save.preferences.lastCharacter : 'Sorcier';
    this.graphicsQuality = save.preferences.graphicsQuality;
    this.minimapVisible = save.preferences.minimapVisible;
    this.highContrastMode = Boolean(save.preferences.highContrastMode);
    this.mazeBrightness = save.preferences.mazeBrightness ?? 1;
    this.bestScore = save.bestScores[this.gameMode] ?? save.stats.bestScoreOverall ?? 0;
    // Always bind the initial active slot strictly to the selected hero
    const matchingSlot = getSaveSlotForCharacter(this.characterId);
    this.activeSaveSlotId = matchingSlot ? matchingSlot.id : null;
    // Start deterministically from the hero's canonical seed (or resume the hero's saved seed)
    this.runSeed = matchingSlot ? matchingSlot.runSeed : getCanonicalHeroStartSeed(this.characterId);
    this.activeHeroDecor = resolveHeroDecorForLevel(
      this.characterId,
      matchingSlot?.currentLevel ?? 1,
      this.runSeed,
    );

    this.loadAssets();
    this.maze = generateValidatedMaze({
      level: 1,
      cols: 33,
      rows: 23,
      seedOffset: this.runSeed,
      loopFactor: 0.11,
      minPathRatio: 0.42,
      requiredFloorCells: 48,
    }).maze;
    this.loadLevel(1, true);
    this.resize(window.innerWidth, window.innerHeight);
    this.emitHud();
  }

  private loadAssets() {
    for (const c of CHARACTERS) {
      const img = new Image();
      img.src = c.image;
      this.charImages.set(c.id, img);
      // Load compact Stage I base portraits eagerly so the menu renders immediately
      this.ensureEvoImage(c.id, 1);
    }
    // Defer Stage II/III evolved sprites until after initial boot paint
    const preloadEvolved = () => {
      for (const c of CHARACTERS) {
        this.ensureEvoImage(c.id, 2);
        this.ensureEvoImage(c.id, 3);
      }
    };
    if (typeof window !== 'undefined') {
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (idle) {
        idle(preloadEvolved, { timeout: 2200 });
      } else {
        window.setTimeout(preloadEvolved, 1200);
      }
    }
    const wall = new Image();
    wall.src = '/assets/wall_brick.jpg';
    wall.onload = () => {
      this.wallImg = wall;
    };
    const floor = new Image();
    floor.src = '/assets/floor_stone.jpg';
    floor.onload = () => {
      this.floorImg = floor;
    };
    const hWall = new Image();
    hWall.src = '/assets/wall_horror.jpg';
    hWall.onload = () => {
      this.horrorWallImg = hWall;
    };
    const hFloor = new Image();
    hFloor.src = '/assets/floor_horror.jpg';
    hFloor.onload = () => {
      this.horrorFloorImg = hFloor;
    };
  }

  private ensureEvoImage(id: CharacterId, stage: 1 | 2 | 3): HTMLImageElement | undefined {
    const key = `${id}_${stage}`;
    if (this.evoImageFailed.has(key)) return undefined;
    const existing = this.evoImages.get(key);
    if (existing) return existing;
    const evoImg = new Image();
    evoImg.decoding = 'async';
    evoImg.onerror = () => {
      this.evoImageFailed.add(key);
    };
    evoImg.src = `/assets/characters/evo/${key}.webp`;
    this.evoImages.set(key, evoImg);
    return evoImg;
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      if (this.achievementToastTimer > 0) {
        this.achievementToastTimer = Math.max(0, this.achievementToastTimer - dt);
        if (this.achievementToastTimer === 0) {
          this.recentAchievement = null;
          this.emitHud();
        }
      }
      if (this.bossArrivalTimer > 0) {
        this.bossArrivalTimer = Math.max(0, this.bossArrivalTimer - dt);
        if (this.bossArrivalTimer === 0) {
          this.bossArrival = null;
          this.emitHud();
        }
      }

      this.runTime += dt;
      if (!this.backgrounded) {
        if (this.screen === 'PLAYING') {
          if (this.chapterBanner) {
            // Keep world paused safely until the user clicks "Commencer"
          } else if (this.playerDeathTimer > 0) {
            this.updatePlayerDeath(dt);
          } else if (this.portalExitTimer > 0) {
            this.updatePortalExit(dt);
          } else if (this.hitstopTimer > 0) {
            this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
          } else {
            if (this.comboTimer > 0) {
              this.comboTimer = Math.max(0, this.comboTimer - dt);
              if (this.comboTimer === 0) this.comboCount = 0;
            }
            this.update(dt);
          }
        } else if (this.screen === 'TITLE_MENU' || this.screen === 'CHARACTER_SELECT') {
          // Gentle idle camera drift on background canvas
          const worldW = this.maze.cols * this.maze.tileSize;
          const worldH = this.maze.rows * this.maze.tileSize;
          const maxX = Math.max(0, worldW - this.viewW);
          const maxY = Math.max(0, worldH - this.viewH);
          this.camera.x = maxX * (0.5 + 0.35 * Math.sin(this.runTime * 0.12));
          this.camera.y = maxY * (0.5 + 0.35 * Math.cos(this.runTime * 0.09));
        }
        this.render();
      }

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        if (!this.backgrounded && this.screen === 'PLAYING') {
          this.syncMusic();
          this.emitHud();
        } else if (this.runTime - this.lastHudEmitAt >= 0.45) {
          this.emitHud();
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.destroy();
  }

  private getEffectiveQuality(): Exclude<GraphicsQuality, 'auto'> {
    if (this.graphicsQuality !== 'auto') return this.graphicsQuality;
    const isNarrow = this.viewW < 768;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 4;
    if (cores <= 4 && isNarrow) return 'low';
    if (isNarrow || dpr > 2) return 'balanced';
    return 'high';
  }

  public resize(width: number, height: number) {
    const q = this.getEffectiveQuality();
    const rawDpr = window.devicePixelRatio || 1;
    const maxDpr = q === 'low' ? 1.0 : q === 'balanced' ? 1.5 : 2;
    const dpr = Math.min(rawDpr, maxDpr);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(240, height);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Offscreen lighting canvas resolution adapts cleanly to quality tier
    const lightScale = q === 'low' ? 0.35 : q === 'balanced' ? 0.5 : 0.65;
    this.lightCanvas.width = Math.max(128, Math.floor(this.viewW * lightScale));
    this.lightCanvas.height = Math.max(96, Math.floor(this.viewH * lightScale));
  }

  public setReducedMotion(enabled: boolean) {
    this.reducedMotion = enabled;
  }

  public setCompactTouch(enabled: boolean) {
    this.compactTouch = enabled;
  }

  public unlockAudio() {
    this.audio.unlock();
  }

  public playNav() {
    this.audio.unlock();
    this.audio.play('nav');
  }

  public setCharacter(id: CharacterId) {
    // Strictly forbid changing hero mid-campaign/in-run
    if (this.screen === 'PLAYING' || this.screen === 'PAUSED' || this.screen === 'LEVEL_COMPLETE') {
      return;
    }
    this.audio.unlock();
    this.characterId = id;
    const heroSlot = getSaveSlotForCharacter(id);
    this.activeSaveSlotId = heroSlot ? heroSlot.id : null;
    this.runSeed = heroSlot ? heroSlot.runSeed : getCanonicalHeroStartSeed(id);
    this.heroDecorOverrideId = null;
    this.activeHeroDecor = resolveHeroDecorForLevel(id, heroSlot?.currentLevel ?? 1, this.runSeed);
    this.themeId = this.activeHeroDecor.themeHint;
    this.currentLevelSpec = getLevelSpec(heroSlot?.currentLevel ?? 1, id);
    updateSave((s) => {
      s.preferences.lastCharacter = id;
      if (heroSlot) {
        s.activeSlotId = heroSlot.id;
      }
    });
    this.audio.play('nav');
    this.emitHud();
  }

  public setDifficulty(id: DifficultyId) {
    // Strictly forbid modifying difficulty mid-run or during active play
    if (this.screen === 'PLAYING' || this.screen === 'PAUSED' || this.screen === 'LEVEL_COMPLETE') {
      return;
    }
    this.audio.unlock();
    this.difficultyId = id;
    updateSave((s) => {
      s.preferences.lastDifficulty = id;
    });
    this.audio.play('nav');
    this.emitHud();
  }

  public setGameMode(mode: GameModeId) {
    // Strictly forbid modifying mode mid-run or during active play
    if (this.screen === 'PLAYING' || this.screen === 'PAUSED' || this.screen === 'LEVEL_COMPLETE') {
      return;
    }
    this.audio.unlock();
    this.gameMode = mode;
    const save = updateSave((s) => {
      s.preferences.lastMode = mode;
    });
    this.bestScore = save.bestScores[mode] ?? 0;
    this.audio.play('nav');
    this.emitHud();
  }

  public setTheme(theme: DecorThemeId) {
    if (!(theme in DECOR_THEME_BY_ID)) return;
    this.audio.unlock();
    this.heroDecorOverrideId = null;
    this.themeId = theme;
    this.environmentMode = theme;
    updateSave((s) => {
      s.preferences.theme = theme;
      s.preferences.environmentMode = theme;
    });
    this.audio.play('nav');
    this.emitHud();
  }

  public setEnvironmentMode(mode: EnvironmentMode) {
    this.audio.unlock();
    this.environmentMode = mode;
    if (mode === 'auto') {
      this.heroDecorOverrideId = null;
      this.activeHeroDecor = resolveHeroDecorForLevel(this.characterId, this.level, this.runSeed);
    } else {
      this.heroDecorOverrideId = null;
      this.themeId = mode;
    }
    updateSave((s) => {
      s.preferences.environmentMode = mode;
      if (mode !== 'auto') s.preferences.theme = mode;
    });
    this.audio.play('nav');
    this.emitHud();
  }

  /** Allows previewing/selecting any of the active hero's 7 unique decors live in the maze. */
  public setHeroDecorOverride(decorId: string | null) {
    this.audio.unlock();
    if (!decorId) {
      this.heroDecorOverrideId = null;
      this.environmentMode = 'auto';
      this.activeHeroDecor = resolveHeroDecorForLevel(this.characterId, this.level, this.runSeed);
      updateSave((s) => {
        s.preferences.environmentMode = 'auto';
      });
    } else {
      const found = getHeroDecorById(this.characterId, decorId);
      if (!found) return;
      this.heroDecorOverrideId = found.id;
      this.environmentMode = 'auto';
      this.activeHeroDecor = found;
      updateSave((s) => {
        s.preferences.environmentMode = 'auto';
      });
    }
    this.audio.play('nav');
    this.emitHud();
  }

  private getEffectiveTheme(): DecorThemeId {
    if (this.environmentMode === 'auto' && this.gameMode !== 'arena') {
      return this.activeHeroDecor.themeHint;
    }
    return this.themeId;
  }

  private getActiveCharacterSlot() {
    if (this.activeSaveSlotId) {
      const direct = getSaveSlotById(this.activeSaveSlotId);
      if (direct && direct.character === this.characterId) return direct;
    }
    return getSaveSlotForCharacter(this.characterId);
  }

  private getActiveEvolutionStage(id: CharacterId = this.characterId): EvolutionStage {
    const slot = id === this.characterId ? this.getActiveCharacterSlot() : getSaveSlotForCharacter(id);
    return getCharacterEvolutionState(slot?.evolution, id).stage;
  }

  private getActiveProfile() {
    return getEffectiveCharacterStats(this.characterId, this.getActiveEvolutionStage());
  }

  /** Replays transformation FX and audio chime after a player evolves a hero in EvolutionModal. */
  public notifyCharacterEvolved(characterId: CharacterId) {
    this.audio.unlock();
    this.audio.playEvolution();
    const profile = getEffectiveCharacterStats(characterId, this.getActiveEvolutionStage(characterId));
    if (this.characterId === characterId) {
      const prevMax = this.player.maxHp;
      this.player.maxHp = profile.maxHp;
      if (profile.maxHp > prevMax) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + (profile.maxHp - prevMax));
      }
      if (this.screen === 'PLAYING' || this.screen === 'PAUSED') {
        const px = this.player.x + this.player.size / 2;
        const py = this.player.y + this.player.size / 2;
        this.rings.push({ x: px, y: py, radius: 14, maxRadius: 135, color: '#fde047', life: 0.75, maxLife: 0.75 });
        this.spawnParticles(px, py, profile.accent, 22, 165);
        this.spawnParticles(px, py, '#fde047', 16, 130);
      }
    }
    this.emitHud();
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    updateSave((s) => {
      s.preferences.graphicsQuality = quality;
    });
    this.resize(this.viewW, this.viewH);
    this.emitHud();
  }

  public setScreen(screen: GameScreenState) {
    const changed = this.screen !== screen;
    this.screen = screen;
    this.syncMusic();
    if (changed) {
      this.audio.unlock();
      this.audio.play('nav');
    }
    this.emitHud();
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public nextTrack() {
    this.audio.unlock();
    this.audio.nextTrack();
    this.emitHud();
  }

  public prevTrack() {
    this.audio.unlock();
    this.audio.prevTrack();
    this.emitHud();
  }

  public togglePlaylistAuto() {
    this.audio.unlock();
    this.audio.togglePlaylistAuto();
    this.emitHud();
  }

  public setVolume(volume: number) {
    this.audio.unlock();
    this.audio.setVolume(volume);
    this.emitHud();
  }

  public setMusicVolume(volume: number) {
    this.audio.unlock();
    this.audio.setMusicVolume(volume);
    this.emitHud();
  }

  public setSfxVolume(volume: number) {
    this.audio.unlock();
    this.audio.setSfxVolume(volume);
    this.emitHud();
  }

  public toggleMusicMute() {
    this.audio.unlock();
    this.audio.toggleMusicMute();
    this.emitHud();
  }

  public toggleSfxMute() {
    this.audio.unlock();
    this.audio.toggleSfxMute();
    this.emitHud();
  }

  /** Pauses loop rendering/audio cleanly on visibilitychange/pagehide and resumes safely. */
  public setBackgrounded(hidden: boolean) {
    this.backgrounded = hidden;
    if (hidden) {
      this.clearInputs();
      if (this.screen === 'PLAYING') {
        this.screen = 'PAUSED';
        this.emitHud();
      }
      this.audio.suspend();
    } else {
      this.lastTimestamp = performance.now();
      this.audio.resume();
    }
  }

  public setRunSeed(seed: number) {
    const clean = Math.abs(Math.floor(seed)) || generateRunSeed();
    this.runSeed = clean;
    this.emitHud();
  }

  public regenerateSeedAndRestart() {
    this.runSeed = generateRunSeed();
    this.loadLevel(this.level, true);
    this.screen = 'PLAYING';
    this.syncMusic();
    this.emitHud();
  }

  public startAtLevel(level: number, options?: { replay?: boolean; difficulty?: DifficultyId; slotId?: string | null }) {
    this.audio.unlock();
    this.clearInputs();
    this.mouse.active = false;
    if (options?.difficulty) {
      this.difficultyId = options.difficulty;
    }
    const targetLevel = Math.max(1, Math.floor(level));
    this.isReplayMode = Boolean(options?.replay);
    this.level = targetLevel;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.totalEnemiesDefeated = 0;
    this.levelBonus = 0;
    this.lastLevelScore = 0;
    this.isNewLevelRecord = false;
    this.runSeed = options?.replay
      ? generateRunSeed()
      : getCanonicalHeroStartSeed(this.characterId);

    if (!this.isReplayMode && this.gameMode !== 'arena') {
      if (options?.slotId) {
        const slot = getSaveSlotById(options.slotId);
        if (slot) {
          this.activeSaveSlotId = slot.id;
          this.characterId = slot.character;
          setActiveSaveSlot(slot.id);
        }
      } else {
        const heroSlot = getSaveSlotForCharacter(this.characterId);
        this.activeSaveSlotId = heroSlot ? heroSlot.id : null;
      }
      if (!this.activeSaveSlotId) {
        const created = createSaveSlot({
          name: generateUniqueSaveName(this.characterId),
          character: this.characterId,
          difficulty: this.difficultyId,
          gameMode: this.gameMode,
          theme: getHeroCampaign(this.characterId).chapters[0].theme,
          runSeed: this.runSeed,
          currentLevel: targetLevel,
        });
        if (created.ok) this.activeSaveSlotId = created.slot.id;
      } else {
        updateSaveSlot(this.activeSaveSlotId, (slot) => {
          slot.currentLevel = targetLevel;
          if (options?.slotId) {
            slot.difficulty = this.difficultyId;
            slot.gameMode = this.gameMode as Exclude<GameModeId, 'arena'>;
            slot.theme = this.themeId;
            slot.totalScore = 0;
            slot.elapsedSeconds = 0;
            slot.enemiesDefeated = 0;
            slot.trapCharges = 2;
          }
          slot.runSeed = this.runSeed;
        });
      }
      this.captureCheckpoint(0, 0, 0, 2);
      this.saveCurrentCheckpoint(targetLevel);
    } else {
      this.captureCheckpoint(0, 0, 0, 2);
    }

    this.audio.endPause();
    this.loadLevel(this.level, true);
    this.screen = 'PLAYING';
    this.syncMusic();
    this.audio.play('restart');
    this.emitHud();
  }

  /** Replays any unlocked/completed level without altering or regressing the active save slot. */
  public replayLevel(difficulty: DifficultyId, level: number) {
    this.difficultyId = difficulty;
    if (this.gameMode === 'arena') {
      this.gameMode = 'classic';
    }
    this.startAtLevel(level, { replay: true, difficulty });
  }

  private captureCheckpoint(score: number, elapsedSeconds: number, enemiesDefeated: number, trapCharges: number) {
    this.checkpointScore = score;
    this.checkpointElapsed = elapsedSeconds;
    this.checkpointEnemiesDefeated = enemiesDefeated;
    this.checkpointTrapCharges = trapCharges;
  }

  private saveCurrentCheckpoint(levelOverride = this.level) {
    if (this.gameMode === 'arena' || this.isReplayMode) return;
    if (this.activeSaveSlotId) {
      let mismatched = false;
      const updated = updateSaveSlot(this.activeSaveSlotId, (slot) => {
        if (slot.character !== this.characterId) {
          mismatched = true;
          return;
        }
        slot.currentLevel = Math.max(1, Math.floor(levelOverride));
        slot.totalScore = this.checkpointScore;
        slot.elapsedSeconds = this.checkpointElapsed;
        slot.enemiesDefeated = this.checkpointEnemiesDefeated;
        slot.difficulty = this.difficultyId;
        slot.gameMode = this.gameMode as Exclude<GameModeId, 'arena'>;
        slot.theme = this.themeId;
        slot.runSeed = this.runSeed;
        slot.trapCharges = Math.max(0, Math.min(4, this.checkpointTrapCharges));
      });
      if (updated && !mismatched) {
        this.lastSavedAt = Date.now();
        return;
      }
      if (mismatched) return;
    }
    this.lastSavedAt = Date.now();
    saveActiveRun({
      level: levelOverride,
      score: this.checkpointScore,
      elapsedSeconds: this.checkpointElapsed,
      enemiesDefeated: this.checkpointEnemiesDefeated,
      character: this.characterId,
      difficulty: this.difficultyId,
      gameMode: this.gameMode,
      theme: this.themeId,
      runSeed: this.runSeed,
      trapCharges: this.checkpointTrapCharges,
      updatedAt: Date.now(),
    });
  }

  public continueSavedRun(slotId?: string) {
    // Explicit slotId (from SavesModal) switches to that slot's locked hero.
    // Without slotId, strictly resume the selected hero's own campaign — NEVER hijack with another hero!
    const slot = slotId
      ? getSaveSlotById(slotId)
      : getSaveSlotForCharacter(this.characterId);

    if (!slot) {
      this.startNewGame();
      return;
    }
    this.audio.unlock();
    this.clearInputs();
    this.mouse.active = false;
    this.isReplayMode = false;
    this.activeSaveSlotId = slot.id;
    setActiveSaveSlot(slot.id);
    this.characterId = slot.character;
    this.difficultyId = slot.difficulty;
    this.gameMode = slot.gameMode;
    this.themeId = slot.theme;
    this.runSeed = slot.runSeed;
    this.level = slot.currentLevel;
    this.score = slot.totalScore;
    this.elapsedSeconds = slot.elapsedSeconds;
    this.totalEnemiesDefeated = slot.enemiesDefeated;
    this.levelBonus = 0;
    this.lastLevelScore = 0;
    this.isNewLevelRecord = false;
    this.bestScore = loadSave().bestScores[this.gameMode] ?? 0;
    updateSave((s) => {
      s.preferences.lastCharacter = slot.character;
    });
    this.captureCheckpoint(slot.totalScore, slot.elapsedSeconds, slot.enemiesDefeated, slot.trapCharges);
    this.audio.endPause();
    this.lastBannerChapter = -1;
    this.screen = 'PLAYING';
    this.loadLevel(this.level, true);
    this.player.trapCharges = Math.max(2, Math.min(this.player.maxTrapCharges, slot.trapCharges));
    this.syncMusic();
    this.audio.play('restart');
    this.emitHud();
  }

  public retryCurrentLevel() {
    this.audio.unlock();
    this.clearInputs();
    this.mouse.active = false;
    this.score = this.checkpointScore;
    this.elapsedSeconds = this.checkpointElapsed;
    this.totalEnemiesDefeated = this.checkpointEnemiesDefeated;
    this.levelBonus = 0;
    this.lastLevelScore = 0;
    this.isNewLevelRecord = false;
    if (!this.isReplayMode) {
      this.saveCurrentCheckpoint(this.level);
    }
    this.audio.endPause();
    this.loadLevel(this.level, true);
    this.player.trapCharges = Math.max(2, Math.min(this.player.maxTrapCharges, this.checkpointTrapCharges));
    this.screen = 'PLAYING';
    this.syncMusic();
    this.audio.play('restart');
    this.emitHud();
  }

  public getDevFlags(): DevFlags {
    return { ...this.devFlags };
  }

  public setDevFlags(patch: Partial<DevFlags>) {
    this.devFlags = { ...this.devFlags, ...patch };
    this.emitHud();
  }

  public teleportToExit() {
    const ex = this.maze.exitRect;
    this.player.x = Math.max(TILE_SIZE, ex.x - this.player.size - 18);
    this.player.y = ex.y + (ex.h - this.player.size) / 2;
    this.updateCamera(1);
    this.revealFogOfWar();
    this.emitHud();
  }

  public simulateWin() {
    this.keysCollected = this.keysTotal;
    this.completeCurrentLevel();
  }

  public simulateDefeat() {
    this.player.hp = 0;
    this.triggerGameOver();
  }

  public reloadFromSave() {
    const save = loadSave();
    this.themeId = save.preferences.theme;
    this.graphicsQuality = save.preferences.graphicsQuality;
    this.minimapVisible = save.preferences.minimapVisible;
    this.highContrastMode = Boolean(save.preferences.highContrastMode);
    this.mazeBrightness = save.preferences.mazeBrightness ?? 1;
    const heroSlot = getSaveSlotForCharacter(this.characterId);
    this.activeSaveSlotId = heroSlot ? heroSlot.id : null;
    this.bestScore = save.bestScores[this.gameMode] ?? 0;
    this.resize(this.viewW, this.viewH);
    this.emitHud();
  }

  /** Synchronizes engine state after a save slot was renamed, deleted, or selected externally. */
  public syncSaveSlots() {
    const heroSlot = getSaveSlotForCharacter(this.characterId);
    this.activeSaveSlotId = heroSlot ? heroSlot.id : null;
    this.emitHud();
  }

  private checkAchievements(extra: {
    levelCompletedNow?: boolean;
    levelTimeSec?: number;
    levelDamageTaken?: number;
    justFusedCompanion?: boolean;
    justKilledBoss?: boolean;
    completedChapterIds?: AchievementId[];
  } = {}) {
    const save = loadSave();
    const newly = evaluateNewAchievements({
      stats: save.stats,
      alreadyUnlocked: save.achievements,
      arenaWave: this.arenaWave,
      ...extra,
    });
    if (newly.length > 0) {
      updateSave((s) => {
        for (const a of newly) {
          if (!s.achievements.includes(a.id)) s.achievements.push(a.id);
        }
      });
      this.recentAchievement = newly[0];
      this.achievementToastTimer = 3.8;
      this.audio.playAchievement();
      this.emitHud();
    }
  }

  private isExitUnlocked(): boolean {
    if (this.gameMode === 'arena') return false;
    const keysOk = this.keysTotal === 0 || this.keysCollected >= this.keysTotal;
    if (!keysOk) return false;
    if (this.currentLevelSpec.objective === 'bubbles') {
      return this.bubblesCollected >= this.bubblesQuota;
    }
    if (this.currentLevelSpec.objective === 'purge') {
      return this.levelEnemiesKilled >= this.purgeTarget;
    }
    return true;
  }

  private getObjectiveProgress(): { done: number; target: number; label: string } {
    if (this.gameMode === 'arena') {
      return { done: this.arenaWave, target: this.arenaWave, label: `Vague ${this.arenaWave}` };
    }
    const obj = this.currentLevelSpec.objective;
    if (obj === 'bubbles') {
      return {
        done: Math.min(this.bubblesQuota, this.bubblesCollected),
        target: this.bubblesQuota,
        label: this.currentLevelSpec.objectiveLabel,
      };
    }
    if (obj === 'purge') {
      return {
        done: Math.min(this.purgeTarget, this.levelEnemiesKilled),
        target: Math.max(1, this.purgeTarget),
        label: this.currentLevelSpec.objectiveLabel,
      };
    }
    return {
      done: Math.min(this.keysTotal, this.keysCollected),
      target: this.keysTotal,
      label: this.currentLevelSpec.objectiveLabel,
    };
  }

  private syncMusic() {
    // Pause is controlled explicitly by togglePause() -> pauseGameplayMusic() / resumeGameplayMusic()
    if (this.screen === 'PAUSED') return;
    if (this.screen === 'TITLE_MENU' || this.screen === 'CHARACTER_SELECT') {
      this.audio.setMusicMode('menu');
    } else if (this.screen === 'LEVEL_COMPLETE') {
      this.audio.setMusicMode('victory');
    } else if (this.screen === 'GAME_OVER') {
      this.audio.setMusicMode('defeat');
    } else if (this.screen === 'PLAYING') {
      const hasBoss = this.enemies.some((e) => e.archetype === 'guardian');
      const chasing = this.enemies.some((e) => e.state === 'chase');
      const portalUnlocked = this.isExitUnlocked();
      if (hasBoss) this.audio.setMusicMode('boss');
      else if (this.player.hp <= 1) this.audio.setMusicMode('danger');
      else if (chasing) this.audio.setMusicMode('suspense');
      else if (portalUnlocked || this.enemies.length === 0) this.audio.setMusicMode('calm');
      else this.audio.setMusicMode('play');
    } else {
      this.audio.setMusicMode('menu');
    }
  }

  public clearInputs() {
    this.keys.clear();
    this.touchMove = { x: 0, y: 0 };
  }

  public toggleMinimap() {
    this.audio.unlock();
    this.minimapVisible = !this.minimapVisible;
    updateSave((s) => {
      s.preferences.minimapVisible = this.minimapVisible;
    });
    this.audio.play('nav');
    this.emitHud();
  }

  public playHeroSelect(characterId: CharacterId) {
    this.audio.unlock();
    this.audio.playHeroSelect(characterId);
  }

  public setHighContrastMode(enabled: boolean) {
    this.audio.unlock();
    this.highContrastMode = Boolean(enabled);
    updateSave((s) => {
      s.preferences.highContrastMode = this.highContrastMode;
    });
    this.audio.play('nav');
    this.emitHud();
  }

  public setMazeBrightness(value: number) {
    const clamped = Math.max(0.7, Math.min(1.45, Number.isFinite(value) ? value : 1));
    this.mazeBrightness = clamped;
    updateSave((s) => {
      s.preferences.mazeBrightness = clamped;
    });
    this.emitHud();
  }

  public dismissSessionSummary() {
    this.sessionSummary = null;
    this.emitHud();
  }

  public setOnMinimapClick(cb: (() => void) | null) {
    this.onMinimapClickCallback = cb;
  }

  public startNewGame(options?: {
    name?: string;
    character?: CharacterId;
    difficulty?: DifficultyId;
    gameMode?: GameModeId;
  }): { ok: true } | { ok: false; error: string } {
    if (options?.character && CHARACTER_BY_ID[options.character]) {
      this.characterId = options.character;
    }
    if (options?.difficulty && options.difficulty in DIFFICULTY_BY_ID) {
      this.difficultyId = options.difficulty;
    }
    if (options?.gameMode) {
      this.gameMode = options.gameMode;
    }
    // Every user starting a new game with this hero begins from the exact same seed & default decor
    this.environmentMode = 'auto';
    this.heroDecorOverrideId = null;
    this.runSeed = getCanonicalHeroStartSeed(this.characterId);
    this.activeHeroDecor = resolveHeroDecorForLevel(this.characterId, 1, this.runSeed);
    this.themeId = this.activeHeroDecor.themeHint;
    this.bestScore = loadSave().bestScores[this.gameMode] ?? 0;

    if (this.gameMode !== 'arena') {
      const defaultName = generateUniqueSaveName(this.characterId);
      const created = createSaveSlot({
        name: options?.name?.trim() || defaultName,
        character: this.characterId,
        difficulty: this.difficultyId,
        gameMode: this.gameMode,
        theme: this.activeHeroDecor.themeHint,
        runSeed: this.runSeed,
        currentLevel: 1,
      });
      if (!created.ok) {
        return { ok: false, error: created.error };
      }
      this.activeSaveSlotId = created.slot.id;
    } else {
      // Keep Arena runs strictly isolated from campaign save slots
      this.activeSaveSlotId = null;
    }

    updateSave((s) => {
      s.preferences.lastCharacter = this.characterId;
      s.preferences.lastDifficulty = this.difficultyId;
      s.preferences.lastMode = this.gameMode;
      s.preferences.environmentMode = 'auto';
    });

    this.audio.unlock();
    this.clearInputs();
    this.mouse.active = false;
    this.isReplayMode = false;
    this.isDailyChallenge = false;
    this.lastBannerChapter = -1;
    this.chapterBanner = null;
    this.bossArrival = null;
    this.bossArrivalTimer = 0;
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.level = 1;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.totalEnemiesDefeated = 0;
    this.levelBonus = 0;
    this.lastLevelScore = 0;
    this.lastLevelBestScore = 0;
    this.lastLevelTimeSec = 0;
    this.lastLevelBestTimeSec = null;
    this.lastLevelBonusGoal = null;
    this.lastLevelShardsEarned = 0;
    this.lastLevelXpEarned = 0;
    this.lastLevelChapterReward = null;
    this.isNewLevelRecord = false;
    this.captureCheckpoint(0, 0, 0, 2);
    updateSave((s) => {
      s.stats.totalRuns += 1;
    });
    this.audio.endPause();
    // Set PLAYING before loadLevel so Chapter 1's signature audio & cinematic always trigger
    this.screen = 'PLAYING';
    this.loadLevel(1, true);
    this.syncMusic();
    this.emitHud();
    return { ok: true };
  }

  public startDailyChallenge() {
    const daily = getDailyChallenge();
    this.audio.unlock();
    this.clearInputs();
    this.mouse.active = false;
    this.isReplayMode = true;
    this.isDailyChallenge = true;
    this.gameMode = daily.gameMode;
    this.difficultyId = daily.difficulty;
    this.runSeed = daily.runSeed;
    this.level = daily.level;
    this.lastBannerChapter = -1;
    this.chapterBanner = null;
    this.bossArrival = null;
    this.bossArrivalTimer = 0;
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.totalEnemiesDefeated = 0;
    this.levelBonus = 0;
    this.lastLevelScore = 0;
    this.lastLevelBestScore = 0;
    this.lastLevelChapterReward = null;
    this.audio.endPause();
    this.screen = 'PLAYING';
    this.loadLevel(daily.level, true);
    this.syncMusic();
    this.emitHud();
  }

  public skipPortalExit() {
    if (this.portalExitTimer > 0) {
      this.portalExitTimer = 0;
      this.completeCurrentLevel();
    }
  }

  public skipPlayerDeath() {
    if (this.playerDeathTimer > 0) {
      this.playerDeathTimer = 0;
      this.triggerGameOver();
    }
  }

  public dismissChapterBanner() {
    if (this.chapterBanner) {
      this.chapterBanner = null;
      this.lastTimestamp = performance.now();
      this.audio.unlock();
      this.audio.play('nav');
      this.emitHud();
    }
  }

  public dismissBossArrival() {
    if (this.bossArrival) {
      this.bossArrival = null;
      this.bossArrivalTimer = 0;
      this.emitHud();
    }
  }

  public playStarReveal(starIndex: number) {
    this.audio.playStarReveal(starIndex);
  }

  public nextLevel() {
    this.audio.unlock();
    this.clearInputs();
    this.isReplayMode = false;
    this.isDailyChallenge = false;
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.level += 1;
    this.captureCheckpoint(this.score, this.elapsedSeconds, this.totalEnemiesDefeated, this.player.trapCharges);
    this.saveCurrentCheckpoint(this.level);
    this.audio.endPause();
    const prevChapter = this.lastBannerChapter;
    this.screen = 'PLAYING';
    this.loadLevel(this.level, false);
    this.syncMusic();
    // Avoid duplicating level completion sound; chapter/boss transitions already play their own signature cue
    if (this.lastBannerChapter === prevChapter && !this.bossArrival) {
      this.audio.playPortalEnter();
    }
    this.emitHud();
  }

  public togglePause() {
    this.audio.unlock();
    if (this.portalExitTimer > 0) {
      this.skipPortalExit();
      return;
    }
    if (this.playerDeathTimer > 0) {
      this.skipPlayerDeath();
      return;
    }
    if (this.screen === 'PLAYING') {
      this.clearInputs();
      this.screen = 'PAUSED';
      this.audio.pauseGameplayMusic(420);
      this.audio.play('pause');
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.audio.resumeGameplayMusic(520);
      this.audio.play('nav');
      this.emitHud();
    }
  }

  public setSystemPaused(paused: boolean) {
    if (paused && this.screen === 'PLAYING') {
      this.clearInputs();
      this.screen = 'PAUSED';
      this.emitHud();
    } else if (!paused && this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.emitHud();
    }
  }

  public returnToMenu() {
    this.audio.unlock();
    this.clearInputs();
    this.chapterBanner = null;
    this.bossArrival = null;
    this.bossArrivalTimer = 0;
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.isDailyChallenge = false;
    if (
      this.sessionActive &&
      (this.sessionLevelsCompleted > 0 || this.sessionEnemiesDefeated > 0 || this.sessionElapsedSec >= 12)
    ) {
      this.sessionSummary = {
        elapsedSec: Math.round(this.sessionElapsedSec),
        levelsCompleted: this.sessionLevelsCompleted,
        shardsEarned: this.sessionShardsEarned,
        enemiesDefeated: this.sessionEnemiesDefeated,
        recordsBeaten: this.sessionRecordsBeaten,
        scoreEarned: this.sessionScoreEarned,
        character: this.characterId,
      };
    }
    this.sessionActive = false;
    this.sessionElapsedSec = 0;
    this.sessionLevelsCompleted = 0;
    this.sessionShardsEarned = 0;
    this.sessionEnemiesDefeated = 0;
    this.sessionRecordsBeaten = 0;
    this.sessionScoreEarned = 0;
    this.screen = 'TITLE_MENU';
    this.audio.transitionToMenuMusic(340, 820);
    this.audio.play('nav');
    this.emitHud();
  }

  public handleKeyDown(rawKey: string) {
    this.audio.unlock();
    const key = rawKey.toLowerCase();
    this.keys.add(key);

    if (
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === 'arrowup' ||
      key === 'arrowdown' ||
      key === 'z' ||
      key === 'q' ||
      key === 's' ||
      key === 'd' ||
      key === 'w' ||
      key === 'a'
    ) {
      this.mouse.active = false;
    }

    if (this.portalExitTimer > 0 && (key === ' ' || key === 'enter')) {
      this.skipPortalExit();
      return;
    }
    if (this.playerDeathTimer > 0 && (key === ' ' || key === 'enter' || key === 'escape')) {
      this.skipPlayerDeath();
      return;
    }

    if (key === ' ' && this.screen === 'PLAYING') {
      this.tryPlayerShoot();
    } else if (key === 'e' && this.screen === 'PLAYING') {
      this.placeTrapBubble();
    } else if ((key === 'f' || key === 'shift') && this.screen === 'PLAYING') {
      this.triggerActiveAbility();
    } else if (key === 'v' && this.screen === 'PLAYING') {
      this.triggerSonarPulse();
    } else if (key === 'm' && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      this.toggleMinimap();
    } else if ((key === 'escape' || key === 'p') && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      this.togglePause();
    } else if (key === 'r' && (this.screen === 'GAME_OVER' || this.screen === 'PAUSED')) {
      if (this.gameMode !== 'arena') {
        this.retryCurrentLevel();
      } else {
        this.startNewGame();
      }
    } else if (key === 'enter' && this.screen === 'LEVEL_COMPLETE') {
      if (this.isReplayMode) {
        this.retryCurrentLevel();
      } else {
        this.nextLevel();
      }
    } else if (key === 'enter' && this.screen === 'TITLE_MENU') {
      const heroSlot = getSaveSlotForCharacter(this.characterId);
      if (heroSlot) this.continueSavedRun(heroSlot.id);
      else this.startNewGame();
    }
  }

  public handleKeyUp(rawKey: string) {
    this.keys.delete(rawKey.toLowerCase());
  }

  public handleMouseMove(clientX: number, clientY: number) {
    if (this.screen !== 'PLAYING') return;
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = clientX - rect.left;
    this.mouse.y = clientY - rect.top;
    this.mouse.active = true;
    this.mouse.lastMoveTime = this.runTime;
  }

  public handleCanvasClick(clientX: number, clientY: number) {
    this.audio.unlock();
    if (this.screen !== 'PLAYING') return;
    if (this.minimapVisible && this.minimapRect && this.onMinimapClickCallback) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const m = this.minimapRect;
      if (x >= m.x - 4 && x <= m.x + m.w + 4 && y >= m.y - 4 && y <= m.y + m.h + 4) {
        this.audio.play('nav');
        this.onMinimapClickCallback();
        return;
      }
    }
    this.handleMouseMove(clientX, clientY);
    this.tryPlayerShoot(true);
  }

  public setTouchMove(dx: number, dy: number) {
    if (dx !== 0 || dy !== 0) {
      this.audio.unlock();
    }
    this.touchMove.x = dx;
    this.touchMove.y = dy;
  }

  public triggerTouchShoot() {
    this.audio.unlock();
    if (this.screen === 'PLAYING') {
      this.tryPlayerShoot(false);
    }
  }

  public triggerTouchTrap() {
    this.audio.unlock();
    if (this.screen === 'PLAYING') {
      this.placeTrapBubble();
    }
  }

  public triggerTouchAbility() {
    this.audio.unlock();
    if (this.screen === 'PLAYING') {
      this.triggerActiveAbility();
    }
  }

  public triggerTouchSonar() {
    this.audio.unlock();
    if (this.screen === 'PLAYING') {
      this.triggerSonarPulse();
    }
  }

  private emitSonarWave(x: number, y: number, maxRadius: number, maxLife: number, color: string, isMini = false) {
    this.sonarWaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      life: maxLife,
      maxLife,
      color,
      isMini,
      detectedEnemies: new Set(),
      detectedKeys: new Set(),
    });
  }

  private triggerSonarPulse() {
    if (this.gameMode !== 'echo' || this.sonarCooldown > 0) return;
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;
    this.sonarCooldown = this.sonarMaxCooldown;
    this.emitSonarWave(px, py, 420, 1.05, '#22d3ee', false);
    this.audio.playSonar();
    this.spawnParticles(px, py, '#67e8f9', 10, 110);
    this.emitHud();
  }

  private triggerActiveAbility() {
    if (this.player.abilityCooldown > 0) return;
    const profile = this.getActiveProfile();
    const evoStage = profile.evolutionStage;
    const evoScale = evoStage === 3 ? 1.38 : evoStage === 2 ? 1.18 : 1.0;
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;

    this.player.abilityCooldown = profile.abilityCooldown;

    switch (this.characterId) {
      case 'Sorcier': {
        // Solar Flash: scales wider & brighter with evolution stage
        const flashR = Math.round(290 * evoScale);
        this.player.lightTimer = Math.max(this.player.lightTimer, 4.5 + (evoStage - 1) * 0.9);
        this.revealFogOfWar(Math.round(360 * evoScale));
        this.rings.push({ x: px, y: py, radius: 16, maxRadius: flashR, color: evoStage === 3 ? '#fef08a' : '#fbbf24', life: 0.65, maxLife: 0.65 });
        this.spawnParticles(px, py, '#fbbf24', 18 + evoStage * 4, 175);
        this.audio.playAbility('solar');
        break;
      }
      case 'Archer': {
        // Piercing Arrow: 2 dmg base, 3 dmg at Stage 3
        let dx = this.player.aimX;
        let dy = this.player.aimY;
        const recentMouse = this.mouse.active && this.runTime - this.mouse.lastMoveTime < 2.5;
        if (recentMouse) {
          const mdx = this.mouse.x + this.camera.x - px;
          const mdy = this.mouse.y + this.camera.y - py;
          const mlen = Math.hypot(mdx, mdy);
          if (mlen > 8) {
            dx = mdx / mlen;
            dy = mdy / mlen;
          }
        }
        const len = Math.hypot(dx, dy) || 1;
        this.projectiles.push({
          x: px + (dx / len) * 18,
          y: py + (dy / len) * 18,
          vx: (dx / len) * (640 + (evoStage - 1) * 55),
          vy: (dy / len) * (640 + (evoStage - 1) * 55),
          radius: 8 + (evoStage === 3 ? 2 : 0),
          owner: 'player',
          color: evoStage === 3 ? '#fde047' : '#34d399',
          life: 1.5,
          piercing: true,
          damage: evoStage === 3 ? 3 : 2,
          hitEnemyIds: new Set<number>(),
          heroStyle: this.characterId,
        });
        this.audio.play('shoot');
        this.spawnParticles(px + (dx / len) * 20, py + (dy / len) * 20, '#34d399', 12, 130);
        break;
      }
      case 'Mercenaire': {
        // Flash Dash: longer safe dash & invulnerability with evolution
        let dx = this.touchMove.x;
        let dy = this.touchMove.y;
        if (this.keys.has('arrowleft') || this.keys.has('a') || this.keys.has('q')) dx -= 1;
        if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
        if (this.keys.has('arrowup') || this.keys.has('w') || this.keys.has('z')) dy -= 1;
        if (this.keys.has('arrowdown') || this.keys.has('s')) dy += 1;
        if (Math.hypot(dx, dy) < 0.05) {
          dx = this.player.aimX;
          dy = this.player.aimY;
        }
        const len = Math.hypot(dx, dy) || 1;
        const stepDx = (dx / len) * 18;
        const stepDy = (dy / len) * 18;
        const steps = 8 + (evoStage - 1) * 2;
        const trailColor = evoStage === 3 ? '#fef08a' : '#fbbf24';
        for (let s = 0; s < steps; s++) {
          const cx = this.player.x + this.player.size / 2;
          const cy = this.player.y + this.player.size / 2;
          this.dashTrail.push({ x: cx, y: cy, color: trailColor, life: 0.24 + s * 0.015, maxLife: 0.24 + s * 0.015 });
          this.spawnParticles(cx, cy, trailColor, 2, 55);
          this.moveWithWallSlide(this.player, stepDx, stepDy, true);
          this.clampPlayerToMazeAndDoor();
        }
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45 + (evoStage - 1) * 0.14);
        this.audio.playAbility('dash');
        break;
      }
      case 'Sorciere': {
        // Frost Wave: wider & longer freeze with evolution
        const waveR = Math.round(175 * evoScale);
        this.rings.push({ x: px, y: py, radius: 14, maxRadius: waveR, color: evoStage === 3 ? '#e9d5ff' : '#c084fc', life: 0.55, maxLife: 0.55 });
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const eCx = e.x + e.size / 2;
          const eCy = e.y + e.size / 2;
          if (Math.hypot(eCx - px, eCy - py) <= waveR) {
            e.frozenTimer = Math.max(e.frozenTimer, (e.archetype === 'guardian' ? 2.4 : 3.8) + (evoStage - 1) * 0.65);
            e.hp -= 1;
            e.hitFlash = 0.2;
            if (e.hp <= 0) {
              this.handleEnemyKilled(j, eCx, eCy);
            }
          }
        }
        this.spawnParticles(px, py, '#c084fc', 16 + evoStage * 4, 150);
        this.audio.playAbility('frost');
        break;
      }
      case 'Robot': {
        // Defensive Pulse: wider clear radius & longer stun
        const pulseR = Math.round(195 * evoScale);
        this.player.shieldActive = true;
        this.player.shieldCooldown = 0;
        this.rings.push({ x: px, y: py, radius: 14, maxRadius: pulseR, color: evoStage === 3 ? '#93c5fd' : '#60a5fa', life: 0.5, maxLife: 0.5 });
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          if (pr.owner === 'enemy' && Math.hypot(pr.x - px, pr.y - py) <= pulseR + 15) {
            this.spawnParticles(pr.x, pr.y, '#60a5fa', 5, 75);
            this.projectiles.splice(i, 1);
          }
        }
        for (const e of this.enemies) {
          const eCx = e.x + e.size / 2;
          const eCy = e.y + e.size / 2;
          if (Math.hypot(eCx - px, eCy - py) <= pulseR - 25) {
            e.frozenTimer = Math.max(e.frozenTimer, 1.3 + (evoStage - 1) * 0.45);
          }
        }
        this.audio.play('shield');
        break;
      }
      case 'Chevalier': {
        // Valiant Charge: 2 dmg base, 3 dmg at Stage 3
        let dx = this.touchMove.x;
        let dy = this.touchMove.y;
        if (this.keys.has('arrowleft') || this.keys.has('a') || this.keys.has('q')) dx -= 1;
        if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
        if (this.keys.has('arrowup') || this.keys.has('w') || this.keys.has('z')) dy -= 1;
        if (this.keys.has('arrowdown') || this.keys.has('s')) dy += 1;
        if (Math.hypot(dx, dy) < 0.05) {
          dx = this.player.aimX;
          dy = this.player.aimY;
        }
        const len = Math.hypot(dx, dy) || 1;
        const struck = new Set<number>();
        const trailColor = evoStage === 3 ? '#fde047' : '#f87171';
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.55 + (evoStage - 1) * 0.14);
        for (let s = 0; s < 8 + (evoStage - 1); s++) {
          this.dashTrail.push({
            x: this.player.x + this.player.size / 2,
            y: this.player.y + this.player.size / 2,
            color: trailColor,
            life: 0.28 + s * 0.015,
            maxLife: 0.28 + s * 0.015,
          });
          this.moveWithWallSlide(this.player, (dx / len) * 16, (dy / len) * 16, true);
          this.clampPlayerToMazeAndDoor();
          const cx = this.player.x + this.player.size / 2;
          const cy = this.player.y + this.player.size / 2;
          this.spawnParticles(cx, cy, trailColor, 2, 70);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (struck.has(e.id)) continue;
            const eCx = e.x + e.size / 2;
            const eCy = e.y + e.size / 2;
            if (Math.hypot(eCx - cx, eCy - cy) <= this.player.size * 0.7 + e.size * 0.5) {
              struck.add(e.id);
              e.hp -= evoStage === 3 ? 3 : 2;
              e.hitFlash = 0.25;
              e.frozenTimer = Math.max(e.frozenTimer, 1.0 + (evoStage - 1) * 0.3);
              if (e.hp <= 0) this.handleEnemyKilled(j, eCx, eCy);
            }
          }
        }
        if (struck.size > 0) this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
        this.screenShake = 5;
        this.audio.playAbility('charge');
        break;
      }
      case 'Magicienne': {
        // Bubble Vortex: longer pull & haste with evolution
        this.player.vortexTimer = 2.6 + (evoStage - 1) * 0.7;
        this.player.speedTimer = Math.max(this.player.speedTimer, 2.5 + (evoStage - 1) * 0.6);
        this.rings.push({ x: px, y: py, radius: Math.round(220 * evoScale), maxRadius: 24, color: evoStage === 3 ? '#fef08a' : '#2dd4bf', life: 0.55, maxLife: 0.55 });
        this.spawnParticles(px, py, '#2dd4bf', 16 + evoStage * 4, 150);
        this.audio.playAbility('vortex');
        break;
      }
    }

    this.floatingTexts.push({
      x: px,
      y: py - 24,
      text: profile.abilityName,
      color: profile.accent,
      life: 0.9,
      maxLife: 0.9,
    });
    this.emitHud();
  }

  private handleEnemyKilled(index: number, eCx: number, eCy: number) {
    const e = this.enemies[index];
    const isBoss = e.archetype === 'guardian';
    const baseReward = isBoss ? 180 : 50;
    const reward = this.activeEvent?.id === 'guardian_frenzy' ? baseReward * 2 : baseReward;
    this.enemies.splice(index, 1);
    this.totalEnemiesDefeated += 1;
    this.levelEnemiesKilled += 1;
    this.sessionEnemiesDefeated += 1;
    this.lastObjectiveProgressAt = this.runTime;
    updateSave((s) => {
      s.stats.totalEnemiesDefeated += 1;
      if (isBoss) s.stats.totalBossesDefeated += 1;
    });
    if (this.gameMode !== 'arena' && this.activeSaveSlotId) {
      awardEvolutionProgress(this.activeSaveSlotId, this.characterId, {
        enemiesDefeated: 1,
        xp: isBoss ? 65 : 10,
        shards: isBoss ? 4 : 0,
        bossesDefeated: isBoss ? 1 : 0,
      });
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, isBoss ? 0.045 : 0.025);
    this.registerCombo(eCx, eCy, isBoss ? 2 : 1);
    this.checkAchievements({ justKilledBoss: isBoss });
    this.addScore(reward);
    if (this.currentLevelSpec.objective === 'purge' && this.levelEnemiesKilled === this.purgeTarget) {
      this.floatingTexts.push({
        x: eCx,
        y: eCy - 28,
        text: 'Objectif de chasse accompli !',
        color: '#34d399',
        life: 1.6,
        maxLife: 1.6,
      });
    }
    if (isBoss) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      this.syncMusic();
      this.spawnParticles(eCx, eCy, '#f59e0b', 26, 185);
      // Drop the Guardian's golden key fragment onto a guaranteed open floor tile
      if (e.carriesKey) {
        const dropTileCol = Math.max(1, Math.min(this.maze.cols - 2, Math.floor(eCx / TILE_SIZE)));
        const dropTileRow = Math.max(1, Math.min(this.maze.rows - 2, Math.floor(eCy / TILE_SIZE)));
        let dropR = dropTileRow;
        let dropC = dropTileCol;
        if (this.maze.grid[dropR][dropC] !== 0) {
          let found = false;
          const fallback = this.maze.exitTiles[0] ?? { row: dropTileRow, col: dropTileCol };
          for (let radius = 1; radius <= 5 && !found; radius++) {
            for (let dr = -radius; dr <= radius && !found; dr++) {
              for (let dc = -radius; dc <= radius && !found; dc++) {
                const nr = Math.max(1, Math.min(this.maze.rows - 2, fallback.row + dr));
                const nc = Math.max(1, Math.min(this.maze.cols - 2, fallback.col + dc));
                if (this.maze.grid[nr][nc] === 0) {
                  dropR = nr;
                  dropC = nc;
                  found = true;
                }
              }
            }
          }
          if (!found && this.floorCellsCache.length > 0) {
            dropR = this.floorCellsCache[0].row;
            dropC = this.floorCellsCache[0].col;
          }
        }
        const dropX = dropC * TILE_SIZE + TILE_SIZE / 2;
        const dropY = dropR * TILE_SIZE + TILE_SIZE / 2;
        this.bubbles.push({
          id: 9000 + this.level,
          x: dropX,
          y: dropY,
          baseY: dropY,
          radius: 15,
          type: 'cle',
          phase: 0,
          collected: false,
        });
        this.rings.push({ x: dropX, y: dropY, radius: 10, maxRadius: 72, color: '#facc15', life: 0.65, maxLife: 0.65 });
      }
    }
    const frenzyTag = this.activeEvent?.id === 'guardian_frenzy' ? ' (×2)' : '';
    this.floatingTexts.push({
      x: eCx,
      y: eCy - 12,
      text: isBoss
        ? (e.carriesKey ? `+${reward}${frenzyTag} · +1 PV · Clé !` : `+${reward}${frenzyTag} · +1 PV`)
        : `+${reward}${frenzyTag}`,
      color: this.activeEvent?.id === 'guardian_frenzy' ? '#fb7185' : '#fbbf24',
      life: isBoss ? 1.5 : 0.9,
      maxLife: isBoss ? 1.5 : 0.9,
    });
    this.audio.play('kill');
  }

  private placeTrapBubble() {
    if (this.player.trapCharges <= 0) return;
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;
    this.player.trapCharges -= 1;
    this.traps.push({
      id: this.nextTrapId++,
      x: px,
      y: py,
      radius: 20,
      life: 16,
      maxLife: 16,
      pulse: 0,
    });
    this.audio.play('trap');
    this.spawnParticles(px, py, '#e879f9', 8, 95);
    this.floatingTexts.push({
      x: px,
      y: py - 18,
      text: 'Piège posé',
      color: '#e879f9',
      life: 0.75,
      maxLife: 0.75,
    });
    this.emitHud();
  }

  private loadLevel(level: number, resetHp: boolean) {
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const profile = this.getActiveProfile();
    const diffOffset = this.difficultyId === 'facile' ? 1 : this.difficultyId === 'normale' ? 2 : 3;
    const spec = getLevelSpec(level, this.characterId);
    const heroCampaign = getHeroCampaign(this.characterId);
    this.currentLevelSpec = spec;
    // Choose from the character's unified decor pool (Level 1 opens on their default classic theme)
    const manualDecor = getHeroDecorById(this.characterId, this.heroDecorOverrideId);
    this.activeHeroDecor = manualDecor ?? resolveHeroDecorForLevel(this.characterId, level, this.runSeed);
    this.levelEnemiesKilled = 0;
    this.purgeTarget = 0;
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.bossArrival = null;
    this.bossArrivalTimer = 0;
    if (this.gameMode !== 'arena') {
      const enteredNewChapter = spec.chapterNumber !== this.lastBannerChapter;
      if (enteredNewChapter || spec.isChapterBoss) {
        this.lastBannerChapter = spec.chapterNumber;
        if (spec.isChapterBoss) {
          this.bossArrival = {
            name: spec.bossName,
            chapterNumber: spec.chapterNumber,
            variant: spec.chapter.bossVariant,
            maxPhases: spec.chapter.bossPhases,
            accent: spec.chapter.accent,
          };
          this.bossArrivalTimer = this.reducedMotion ? 1.4 : 2.6;
          if (this.screen === 'PLAYING') {
            this.audio.playBossArrival();
          }
        } else {
          const heroProfile = this.getActiveProfile();
          const tipByObjective: Record<string, string> = {
            keys: `Suis le halo doré et active le sonar (V) pour repérer les fragments de clé. Ton pouvoir « ${heroProfile.abilityName} » reste précieux face aux patrouilles.`,
            bubbles: `Recueille les bulles lumineuses sur ta route tout en récupérant les clés. Utilise « ${heroProfile.abilityName} » pour te frayer un passage rapide.`,
            purge: `Élimine les cibles hostiles en posant des pièges (E) dans les couloirs étroits. « ${heroProfile.abilityName} » te donne l’avantage en combat.`,
            guardian: `Un Gardien protège l’accès du chapitre. Esquive ses attaques télégraphiées et déclenche « ${heroProfile.abilityName} » au bon moment.`,
          };
          this.chapterBanner = {
            chapterNumber: spec.chapterNumber,
            title: spec.chapter.name,
            subtitle: `${heroCampaign.sagaTitle} · Ch. ${spec.chapterNumber}`,
            accent: spec.chapter.accent,
            isBoss: false,
            biomeId: spec.chapter.id,
            narrative: spec.chapter.narrative ?? spec.chapter.subtitle,
            mechanic: spec.chapter.questSummary ?? spec.chapter.mechanicSummary,
            tip: tipByObjective[spec.objective] ?? tipByObjective.keys,
          };
          // Stay visible until the user explicitly clicks "Commencer"
          if (this.screen === 'PLAYING') {
            this.audio.playChapterBanner(spec.chapter.id);
          }
        }
      }
    }

    if (this.screen === 'PLAYING') {
      this.sessionActive = true;
      this.sessionSummary = null;
    }
    this.lastObjectiveProgressAt = this.runTime;

    const targetCols = Math.min(47, diff.cols + spec.gridBonusCols);
    const targetRows = Math.min(33, diff.rows + spec.gridBonusRows);
    const { maze } = generateValidatedMaze({
      level,
      cols: targetCols,
      rows: targetRows,
      // Salt seed uniquely per character so every hero explores completely distinct mazes
      seedOffset: this.runSeed + diffOffset * 101 + heroCampaign.mazeProfile.salt,
      arenaMode: this.gameMode === 'arena',
      loopFactor: spec.loopFactor,
      minPathRatio: spec.minPathRatio,
      requiredFloorCells: 48 + Math.max(0, spec.enemyCountDelta) * 4,
    });
    this.maze = maze;
    this.levelSeed = this.maze.seed ?? this.runSeed;
    this.floorCellsCache = getFloorCells(this.maze);
    this.levelRng = createRng((this.levelSeed || this.runSeed || 1) ^ 0x5f3759df);
    this.levelDamageTaken = 0;
    this.levelStartElapsed = this.elapsedSeconds;
    this.levelStartScore = this.score;
    this.lastLevelStars = 0;
    this.bubbles = [];
    this.traps = [];
    this.rings = [];
    this.dashTrail = [];
    this.hitstopTimer = 0;
    this.sonarWaves = [];
    this.echoPings = [];
    this.sonarCooldown = 0;
    this.keyEchoAccum = 0;
    this.mistFrontX = -20;
    this.mistGraceTimer = 5.0;
    this.mistDamageTimer = 0;
    this.arenaWave = 1;
    this.arenaWaveIntermission = 0;
    this.arenaWaveBanner = this.gameMode === 'arena' ? 'Vague 1 !' : null;
    this.arenaWaveBannerTimer = this.gameMode === 'arena' ? 2.4 : 0;
    this.arenaBubbleAccum = 0;
    this.activeEvent = null;
    this.nextEventTimer = 14 + this.levelRng() * 6;
    this.goldenRainSpawnAccum = 0;
    this.bubblesCollected = 0;
    this.keysCollected = 0;
    this.lastKeyTime = -99;
    this.keyPulseFlash = 0;
    this.doorOpenProgress = 0;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];

    const startX = this.maze.entrance.col * TILE_SIZE + (TILE_SIZE - PLAYER_SIZE) / 2;
    const startY = this.maze.entrance.row * TILE_SIZE + (TILE_SIZE - PLAYER_SIZE) / 2;

    this.player.x = startX;
    this.player.y = startY;
    this.player.maxHp = profile.maxHp;
    this.player.hp = resetHp ? profile.maxHp : Math.min(profile.maxHp, this.player.hp + 1);
    this.player.invulnTimer = 1.0;
    this.player.fireCooldown = 0;
    this.player.speedTimer = 0;
    this.player.slowTimer = 0;
    this.player.lightTimer = 0;
    this.player.freezeTimer = 0;
    this.player.shieldActive = true;
    this.player.shieldCooldown = 0;
    this.player.trapCharges = resetHp
      ? Math.min(this.player.maxTrapCharges, 2 + spec.trapBonus)
      : Math.min(this.player.maxTrapCharges, this.player.trapCharges + 1 + (spec.phase === 'breathing' ? 1 : 0));
    this.player.abilityCooldown = 0;
    this.player.vortexTimer = 0;
    this.player.aimX = 1;
    this.player.aimY = 0;
    this.companion = {
      active: false,
      charges: 0,
      chargesNeeded: 5,
      x: startX + this.player.size / 2 + 28,
      y: startY + this.player.size / 2 - 18,
      angle: 0,
      fireCooldown: 0.6,
      shootFlash: 0,
      birthFlash: 0,
      lookX: 1,
      lookY: 0,
    };

    // Snap camera immediately on level start
    this.updateCamera(1);

    const floorCells = this.floorCellsCache.filter((c) => {
      const distStart = Math.hypot(c.col - this.maze.entrance.col, c.row - this.maze.entrance.row);
      return distStart > 2;
    });

    // Regular bubbles (score & bonus/malus effects) tuned by chapter pacing
    const totalBubbles = Math.max(8, Math.min(floorCells.length - 12, 12 + spec.bubbleCountBonus + Math.floor(level * 0.9)));
    const shuffled = shuffleWithRng(floorCells, this.levelRng);
    const usedKeys = new Set<string>();

    const specialPool: BubbleType[] =
      spec.phase === 'breathing'
        ? ['bonus', 'piege', 'lumiere', 'gel', 'bonus', 'lumiere']
        : ['bonus', 'piege', 'lumiere', 'gel', 'bonus', 'malus'];
    for (let i = 0; i < totalBubbles && i < shuffled.length; i++) {
      const cell = shuffled[i];
      usedKeys.add(`${cell.row},${cell.col}`);
      const cx = cell.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = cell.row * TILE_SIZE + TILE_SIZE / 2;
      let type: BubbleType = 'point';
      if (i % 4 === 1) {
        type = specialPool[i % specialPool.length];
      }
      this.bubbles.push({
        id: i + 1,
        x: cx,
        y: cy,
        baseY: cy,
        radius: 13,
        type,
        phase: this.levelRng() * Math.PI * 2,
        collected: false,
      });
    }

    // Golden Key-Fragment Bubbles (spread far apart across reachable maze cells!)
    const isArena = this.gameMode === 'arena';
    const baseKeys =
      this.difficultyId === 'facile' ? 3 : this.difficultyId === 'normale' ? 4 : 5;
    this.keysTotal = isArena ? 0 : Math.max(2, Math.min(6, baseKeys + spec.keysDelta));
    const hasBoss = !isArena && spec.isBossLevel;
    const bossCarriesLastKey = hasBoss && spec.objective === 'guardian';
    const floorKeysCount = isArena ? 0 : Math.max(1, bossCarriesLastKey ? this.keysTotal - 1 : this.keysTotal);
    const keyCandidates = floorCells.filter((c) => {
      if (usedKeys.has(`${c.row},${c.col}`)) return false;
      const dStart = Math.hypot(c.col - this.maze.entrance.col, c.row - this.maze.entrance.row);
      return dStart >= 4;
    });
    const fallbackPool = keyCandidates.length >= floorKeysCount ? keyCandidates : floorCells;
    const chosenKeys: { row: number; col: number }[] = [];
    const anchorPoints: { row: number; col: number }[] = [this.maze.entrance];
    for (let k = 0; k < floorKeysCount; k++) {
      let bestCell = fallbackPool[0];
      let bestMinDist = -1;
      for (const cand of fallbackPool) {
        if (chosenKeys.some((ck) => ck.row === cand.row && ck.col === cand.col)) continue;
        let minDist = Infinity;
        for (const anchor of anchorPoints) {
          const d = Math.hypot(cand.col - anchor.col, cand.row - anchor.row);
          if (d < minDist) minDist = d;
        }
        if (minDist > bestMinDist) {
          bestMinDist = minDist;
          bestCell = cand;
        }
      }
      if (bestCell) {
        chosenKeys.push(bestCell);
        anchorPoints.push(bestCell);
        usedKeys.add(`${bestCell.row},${bestCell.col}`);
        const kx = bestCell.col * TILE_SIZE + TILE_SIZE / 2;
        const ky = bestCell.row * TILE_SIZE + TILE_SIZE / 2;
        this.bubbles.push({
          id: 5000 + k + 1,
          x: kx,
          y: ky,
          baseY: ky,
          radius: 15,
          type: 'cle',
          phase: k * 1.1,
          collected: false,
        });
      }
    }

    const quotaRatio = spec.objective === 'bubbles' ? Math.min(0.75, diff.bubbleQuotaRatio + 0.08) : diff.bubbleQuotaRatio;
    this.bubblesQuota = Math.max(4, Math.min(totalBubbles, Math.ceil(totalBubbles * quotaRatio)));

    // Spawn enemies strictly far from entrance with chapter-paced counts & shooter ratio
    const otherChars = CHARACTERS.filter((c) => c.id !== this.characterId);
    const enemyCandidates = shuffled.filter((c) => {
      if (usedKeys.has(`${c.row},${c.col}`)) return false;
      const d = Math.hypot(c.col - this.maze.entrance.col, c.row - this.maze.entrance.row);
      return d >= 8;
    });
    const enemyCount = Math.max(2, Math.min(12, diff.baseEnemies + spec.enemyCountDelta));
    const shooterEvery = spec.shooterRatio >= 0.45 ? 2 : 3;
    const spawnedRegularCount = Math.min(enemyCount, enemyCandidates.length);
    for (let i = 0; i < spawnedRegularCount; i++) {
      const cell = enemyCandidates[i];
      const sprite = otherChars[i % otherChars.length];
      const archetype: 'scout' | 'shooter' = i % shooterEvery === 1 ? 'shooter' : 'scout';
      const size = 34;
      const scaledSpeed = Math.round(diff.enemySpeed * spec.enemySpeedMult + (archetype === 'scout' ? 10 : -8));
      const baseHp = archetype === 'shooter' ? 2 : 2 + Math.floor((spec.chapterNumber - 1) / 2);
      this.enemies.push({
        id: i + 1,
        x: cell.col * TILE_SIZE + (TILE_SIZE - size) / 2,
        y: cell.row * TILE_SIZE + (TILE_SIZE - size) / 2,
        size,
        speed: scaledSpeed,
        hp: baseHp,
        maxHp: baseHp,
        vision: diff.enemyVision + (archetype === 'shooter' ? 55 : 0),
        state: 'patrol',
        dirX: this.levelRng() > 0.5 ? 1 : -1,
        dirY: this.levelRng() > 0.5 ? 1 : -1,
        path: [],
        recalcTimer: this.levelRng() * 0.25,
        lastTargetCellKey: -1,
        shootTimer: 0.9 + this.levelRng() * diff.enemyShootCooldown,
        frozenTimer: 0,
        trappedTimer: 0,
        hitFlash: 0,
        imageKey: sprite.id,
        archetype,
      });
    }

    // Spawn Portal Guardian / Chapter Boss on chapter pacing boss levels
    if (hasBoss) {
      const exitTile = this.maze.exitTiles[0];
      const candidates = [
        { row: exitTile.row, col: exitTile.col - 2 },
        { row: exitTile.row + 1, col: exitTile.col - 2 },
        { row: exitTile.row, col: exitTile.col - 3 },
        { row: exitTile.row, col: exitTile.col - 1 },
      ];
      const chosen =
        candidates.find(
          (p) =>
            p.row > 0 &&
            p.row < this.maze.rows - 1 &&
            p.col > 0 &&
            p.col < this.maze.cols - 1 &&
            this.maze.grid[p.row][p.col] === 0,
        ) ?? { row: exitTile.row, col: Math.max(1, exitTile.col - 1) };

      const bossSize = 38;
      const bossBaseHp = this.difficultyId === 'facile' ? 6 : this.difficultyId === 'normale' ? 8 : 10;
      const bossMaxHp = Math.max(5, Math.round(bossBaseHp * spec.bossHpMult));
      const bossSprite = otherChars[level % otherChars.length];
      this.enemies.push({
        id: 900 + level,
        x: chosen.col * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        y: chosen.row * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        size: bossSize,
        speed: diff.enemySpeed * 0.86 + Math.min(28, spec.chapterNumber * 4),
        hp: bossMaxHp,
        maxHp: bossMaxHp,
        vision: diff.enemyVision + 130,
        state: 'patrol',
        dirX: 0,
        dirY: 1,
        path: [],
        recalcTimer: 0.2,
        lastTargetCellKey: -1,
        shootTimer: 1.4,
        frozenTimer: 0,
        trappedTimer: 0,
        hitFlash: 0,
        imageKey: bossSprite.id,
        archetype: 'guardian',
        carriesKey: bossCarriesLastKey,
        bossVariant: spec.bossVariant,
        bossName: spec.bossName,
        bossMaxPhases: spec.bossPhases,
        bossPhase: 1,
        bossTelegraphTimer: 0,
        bossRecoverTimer: 0,
      });
    }

    // Guarantee purge objective is always strictly achievable from actually spawned enemies
    if (spec.objective === 'purge') {
      const totalSpawned = this.enemies.length;
      this.purgeTarget = Math.max(1, Math.min(totalSpawned, Math.ceil(totalSpawned * 0.6)));
    } else {
      this.purgeTarget = 0;
    }

    this.revealFogOfWar();
  }

  private getCurrentLightRadius(): number {
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const profile = this.getActiveProfile();
    const bonus = this.player.lightTimer > 0 ? 115 : 0;
    const companionLight = this.companion.active ? 54 : 0;
    const chapterLightMult = this.currentLevelSpec.lightMult;
    let base = (diff.lightRadius + profile.lightBonus) * chapterLightMult + companionLight;
    if (this.gameMode === 'echo') {
      base = Math.max(106, (diff.lightRadius + profile.lightBonus) * 0.56 + companionLight * 0.8);
    } else if (this.gameMode === 'arena') {
      base = diff.lightRadius + profile.lightBonus + 110;
    }
    if (this.activeEvent?.id === 'torch_dim') {
      base = Math.max(94, base * 0.72);
    }
    const brightnessBoost = Math.max(0.85, Math.min(1.28, 0.8 + this.mazeBrightness * 0.2));
    return Math.max(94, base * brightnessBoost) + bonus;
  }

  private getMistSpeed(): number {
    const worldW = this.maze.cols * TILE_SIZE;
    const baseSeconds =
      this.difficultyId === 'facile' ? 96 : this.difficultyId === 'normale' ? 84 : 74;
    const targetSeconds = Math.max(54, baseSeconds - (this.level - 1) * 1.4);
    return worldW / targetSeconds;
  }

  private spawnRandomBubble(goldRain = false) {
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const cells = this.floorCellsCache.filter((c) => {
      const wx = c.col * TILE_SIZE + TILE_SIZE / 2;
      const wy = c.row * TILE_SIZE + TILE_SIZE / 2;
      const d = Math.hypot(wx - pCx, wy - pCy);
      return goldRain ? d >= 70 && d <= 420 : d >= 110;
    });
    if (cells.length === 0) return;
    const cell = cells[Math.floor(this.levelRng() * cells.length)];
    const x = cell.col * TILE_SIZE + TILE_SIZE / 2;
    const y = cell.row * TILE_SIZE + TILE_SIZE / 2;
    const pool: BubbleType[] = ['point', 'point', 'bonus', 'lumiere', 'gel', 'piege'];
    const type: BubbleType = goldRain ? 'point' : pool[Math.floor(this.levelRng() * pool.length)];
    this.bubbles.push({
      id: this.nextBubbleId++,
      x,
      y,
      baseY: y,
      radius: goldRain ? 14 : 13,
      type,
      phase: this.levelRng() * Math.PI * 2,
      collected: false,
      goldRain,
    });
  }

  private triggerRandomEvent() {
    const all: RandomEventId[] = ['golden_rain', 'torch_dim', 'guardian_frenzy'];
    const pool = all.filter((id) => id !== this.lastEventId);
    const pref = this.currentLevelSpec.preferredEvent;
    const chosen =
      pref && pref !== this.lastEventId && this.levelRng() < 0.55
        ? pref
        : pool[Math.floor(this.levelRng() * pool.length)];
    this.lastEventId = chosen;
    const duration = 10;

    if (chosen === 'golden_rain') {
      this.activeEvent = { id: chosen, label: 'Pluie de bulles dorées', remaining: duration, duration, color: '#facc15' };
      for (let i = 0; i < 6; i++) this.spawnRandomBubble(true);
    } else if (chosen === 'torch_dim') {
      this.activeEvent = { id: chosen, label: 'Extinction des torches', remaining: duration, duration, color: '#a78bfa' };
    } else {
      this.activeEvent = { id: chosen, label: 'Frénésie des gardiens (×2 pts)', remaining: duration, duration, color: '#fb7185' };
    }

    this.audio.playEvent(chosen);
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;
    this.floatingTexts.push({
      x: px,
      y: py - 34,
      text: this.activeEvent.label,
      color: this.activeEvent.color,
      life: 1.8,
      maxLife: 1.8,
    });
    this.emitHud();
  }

  private spawnArenaWave(wave: number) {
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const otherChars = CHARACTERS.filter((c) => c.id !== this.characterId);
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const spawnCells = this.floorCellsCache.filter((c) => {
      const wx = c.col * TILE_SIZE + TILE_SIZE / 2;
      const wy = c.row * TILE_SIZE + TILE_SIZE / 2;
      return Math.hypot(wx - pCx, wy - pCy) >= 240;
    });
    const shuffled = shuffleWithRng([...spawnCells], this.levelRng);
    const count = Math.min(shuffled.length, diff.baseEnemies + wave + 1);
    for (let i = 0; i < count; i++) {
      const cell = shuffled[i];
      const sprite = otherChars[(wave + i) % otherChars.length];
      const archetype: 'scout' | 'shooter' = i % 3 === 1 ? 'shooter' : 'scout';
      const size = 34;
      this.enemies.push({
        id: this.nextEnemyId++,
        x: cell.col * TILE_SIZE + (TILE_SIZE - size) / 2,
        y: cell.row * TILE_SIZE + (TILE_SIZE - size) / 2,
        size,
        speed: diff.enemySpeed + wave * 6 + (archetype === 'scout' ? 10 : -6),
        hp: archetype === 'shooter' ? 2 : 2 + Math.floor(wave / 3),
        maxHp: archetype === 'shooter' ? 2 : 2 + Math.floor(wave / 3),
        vision: diff.enemyVision + 190,
        state: 'chase',
        dirX: 1,
        dirY: 0,
        path: [],
        recalcTimer: this.levelRng() * 0.25,
        lastTargetCellKey: -1,
        shootTimer: 0.9 + this.levelRng() * diff.enemyShootCooldown,
        frozenTimer: 0,
        trappedTimer: 0,
        hitFlash: 0,
        imageKey: sprite.id,
        archetype,
      });
    }

    if (wave % 3 === 0 && shuffled.length > count) {
      const bossCell = shuffled[count];
      const bossSize = 38;
      const bossMaxHp = 6 + wave;
      this.enemies.push({
        id: this.nextEnemyId++,
        x: bossCell.col * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        y: bossCell.row * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        size: bossSize,
        speed: diff.enemySpeed * 0.9 + Math.min(34, wave * 4),
        hp: bossMaxHp,
        maxHp: bossMaxHp,
        vision: diff.enemyVision + 260,
        state: 'chase',
        dirX: 0,
        dirY: 1,
        path: [],
        recalcTimer: 0.2,
        lastTargetCellKey: -1,
        shootTimer: 1.3,
        frozenTimer: 0,
        trappedTimer: 0,
        hitFlash: 0,
        imageKey: otherChars[wave % otherChars.length].id,
        archetype: 'guardian',
      });
    }

    this.syncMusic();
    this.audio.playWaveStart();
  }

  private revealFogOfWar(radiusOverride?: number) {
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const radius = radiusOverride ?? this.getCurrentLightRadius();
    const minC = Math.max(0, Math.floor((pCx - radius) / TILE_SIZE));
    const maxC = Math.min(this.maze.cols - 1, Math.floor((pCx + radius) / TILE_SIZE));
    const minR = Math.max(0, Math.floor((pCy - radius) / TILE_SIZE));
    const maxR = Math.min(this.maze.rows - 1, Math.floor((pCy + radius) / TILE_SIZE));

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const tx = c * TILE_SIZE + TILE_SIZE / 2;
        const ty = r * TILE_SIZE + TILE_SIZE / 2;
        if (Math.hypot(tx - pCx, ty - pCy) <= radius * 0.96) {
          this.maze.explored[r][c] = true;
        }
      }
    }
  }

  private moveWithWallSlide(
    entity: { x: number; y: number; size: number },
    dx: number,
    dy: number,
    cornerAssist = false,
  ): { hitX: boolean; hitY: boolean } {
    let hitX = false;
    let hitY = false;

    entity.x += dx;
    const colStartX = Math.max(0, Math.floor(entity.x / TILE_SIZE));
    const colEndX = Math.min(this.maze.cols - 1, Math.floor((entity.x + entity.size) / TILE_SIZE));
    const rowStartX = Math.max(0, Math.floor(entity.y / TILE_SIZE));
    const rowEndX = Math.min(this.maze.rows - 1, Math.floor((entity.y + entity.size) / TILE_SIZE));

    for (let r = rowStartX; r <= rowEndX; r++) {
      for (let c = colStartX; c <= colEndX; c++) {
        if (this.maze.grid[r][c] !== 1) continue;
        const wallLeft = c * TILE_SIZE;
        const wallRight = wallLeft + TILE_SIZE;
        const wallTop = r * TILE_SIZE;
        const wallBottom = wallTop + TILE_SIZE;
        if (entity.x < wallRight && entity.x + entity.size > wallLeft && entity.y < wallBottom && entity.y + entity.size > wallTop) {
          if (dx > 0) entity.x = wallLeft - entity.size;
          else if (dx < 0) entity.x = wallRight;
          hitX = true;
        }
      }
    }

    entity.y += dy;
    const colStartY = Math.max(0, Math.floor(entity.x / TILE_SIZE));
    const colEndY = Math.min(this.maze.cols - 1, Math.floor((entity.x + entity.size) / TILE_SIZE));
    const rowStartY = Math.max(0, Math.floor(entity.y / TILE_SIZE));
    const rowEndY = Math.min(this.maze.rows - 1, Math.floor((entity.y + entity.size) / TILE_SIZE));

    for (let r = rowStartY; r <= rowEndY; r++) {
      for (let c = colStartY; c <= colEndY; c++) {
        if (this.maze.grid[r][c] !== 1) continue;
        const wallLeft = c * TILE_SIZE;
        const wallRight = wallLeft + TILE_SIZE;
        const wallTop = r * TILE_SIZE;
        const wallBottom = wallTop + TILE_SIZE;
        if (entity.x < wallRight && entity.x + entity.size > wallLeft && entity.y < wallBottom && entity.y + entity.size > wallTop) {
          if (dy > 0) entity.y = wallTop - entity.size;
          else if (dy < 0) entity.y = wallBottom;
          hitY = true;
        }
      }
    }

    // Gentle corridor corner rounding for the player so near-misses slide cleanly into doorways
    if (cornerAssist) {
      const maxOverlap = 10;
      if (hitX && !hitY && Math.abs(dy) < 0.01) {
        const probeCol = dx > 0 ? Math.floor((entity.x + entity.size + 2) / TILE_SIZE) : Math.floor((entity.x - 2) / TILE_SIZE);
        const topRow = Math.floor(entity.y / TILE_SIZE);
        const botRow = Math.floor((entity.y + entity.size - 1) / TILE_SIZE);
        if (probeCol >= 0 && probeCol < this.maze.cols && topRow !== botRow && topRow >= 0 && botRow < this.maze.rows) {
          const topWall = this.maze.grid[topRow][probeCol] === 1;
          const botWall = this.maze.grid[botRow][probeCol] === 1;
          if (topWall && !botWall) {
            const overlap = (topRow + 1) * TILE_SIZE - entity.y;
            if (overlap > 0 && overlap <= maxOverlap) entity.y += Math.min(overlap, Math.abs(dx) * 0.85);
          } else if (botWall && !topWall) {
            const overlap = entity.y + entity.size - botRow * TILE_SIZE;
            if (overlap > 0 && overlap <= maxOverlap) entity.y -= Math.min(overlap, Math.abs(dx) * 0.85);
          }
        }
      } else if (hitY && !hitX && Math.abs(dx) < 0.01) {
        const probeRow = dy > 0 ? Math.floor((entity.y + entity.size + 2) / TILE_SIZE) : Math.floor((entity.y - 2) / TILE_SIZE);
        const leftCol = Math.floor(entity.x / TILE_SIZE);
        const rightCol = Math.floor((entity.x + entity.size - 1) / TILE_SIZE);
        if (probeRow >= 0 && probeRow < this.maze.rows && leftCol !== rightCol && leftCol >= 0 && rightCol < this.maze.cols) {
          const leftWall = this.maze.grid[probeRow][leftCol] === 1;
          const rightWall = this.maze.grid[probeRow][rightCol] === 1;
          if (leftWall && !rightWall) {
            const overlap = (leftCol + 1) * TILE_SIZE - entity.x;
            if (overlap > 0 && overlap <= maxOverlap) entity.x += Math.min(overlap, Math.abs(dy) * 0.85);
          } else if (rightWall && !leftWall) {
            const overlap = entity.x + entity.size - rightCol * TILE_SIZE;
            if (overlap > 0 && overlap <= maxOverlap) entity.x -= Math.min(overlap, Math.abs(dy) * 0.85);
          }
        }
      }
    }

    return { hitX, hitY };
  }

  private clampPlayerToMazeAndDoor() {
    const portalUnlockedNow = this.isExitUnlocked();
    const exitDoor = this.maze.exitRect;
    const worldW = this.maze.cols * TILE_SIZE;
    const worldH = this.maze.rows * TILE_SIZE;
    this.player.x = Math.max(0, Math.min(worldW - this.player.size, this.player.x));
    this.player.y = Math.max(0, Math.min(worldH - this.player.size, this.player.y));
    if (
      !portalUnlockedNow &&
      this.player.y + this.player.size > exitDoor.y + 4 &&
      this.player.y < exitDoor.y + exitDoor.h - 4 &&
      this.player.x + this.player.size > exitDoor.x - 2
    ) {
      this.player.x = exitDoor.x - 2 - this.player.size;
    }
  }

  private tryPlayerShoot(useMouse = false) {
    if (this.player.fireCooldown > 0) return;
    const profile = this.getActiveProfile();
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;

    let dirX = this.player.aimX;
    let dirY = this.player.aimY;

    const recentMouse = this.mouse.active && this.runTime - this.mouse.lastMoveTime < 2.5;
    if (useMouse || recentMouse) {
      const targetWorldX = this.mouse.x + this.camera.x;
      const targetWorldY = this.mouse.y + this.camera.y;
      const dx = targetWorldX - px;
      const dy = targetWorldY - py;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        dirX = dx / len;
        dirY = dy / len;
      }
    }

    const len = Math.hypot(dirX, dirY) || 1;
    this.player.aimX = dirX / len;
    this.player.aimY = dirY / len;

    this.projectiles.push({
      x: px + this.player.aimX * 16,
      y: py + this.player.aimY * 16,
      vx: this.player.aimX * profile.projectileSpeed,
      vy: this.player.aimY * profile.projectileSpeed,
      radius: 6,
      owner: 'player',
      color: profile.projectileColor,
      life: 1.8,
      slowsEnemy: profile.freezeHit,
      damage: profile.projectileDamage,
      heroStyle: this.characterId,
    });

    this.player.fireCooldown = profile.fireCooldown;
    this.audio.play('shoot');
    this.spawnParticles(px + this.player.aimX * 18, py + this.player.aimY * 18, profile.projectileColor, 5, 90);
    if (this.gameMode === 'echo') {
      this.emitSonarWave(px + this.player.aimX * 14, py + this.player.aimY * 14, 155, 0.55, '#38bdf8', true);
    }
  }

  private updateCamera(alpha: number) {
    const worldW = this.maze.cols * TILE_SIZE;
    const worldH = this.maze.rows * TILE_SIZE;
    const targetX = this.player.x + this.player.size / 2 - this.viewW / 2;
    const targetY = this.player.y + this.player.size / 2 - this.viewH / 2;

    const clampedX = worldW <= this.viewW ? (worldW - this.viewW) / 2 : Math.max(0, Math.min(targetX, worldW - this.viewW));
    const clampedY = worldH <= this.viewH ? (worldH - this.viewH) / 2 : Math.max(0, Math.min(targetY, worldH - this.viewH));

    this.camera.x += (clampedX - this.camera.x) * alpha;
    this.camera.y += (clampedY - this.camera.y) * alpha;
  }

  private update(dt: number) {
    this.elapsedSeconds += dt;
    if (this.sessionActive) this.sessionElapsedSec += dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);

    // Timers
    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    if (this.player.fireCooldown > 0) this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    if (this.player.speedTimer > 0) this.player.speedTimer = Math.max(0, this.player.speedTimer - dt);
    if (this.player.slowTimer > 0) this.player.slowTimer = Math.max(0, this.player.slowTimer - dt);
    if (this.player.lightTimer > 0) this.player.lightTimer = Math.max(0, this.player.lightTimer - dt);
    if (this.player.freezeTimer > 0) this.player.freezeTimer = Math.max(0, this.player.freezeTimer - dt);
    if (this.player.abilityCooldown > 0) this.player.abilityCooldown = Math.max(0, this.player.abilityCooldown - dt);
    if (this.player.vortexTimer > 0) this.player.vortexTimer = Math.max(0, this.player.vortexTimer - dt);
    if (this.sonarCooldown > 0) this.sonarCooldown = Math.max(0, this.sonarCooldown - dt);
    if (!this.player.shieldActive) {
      this.player.shieldCooldown -= dt;
      if (this.player.shieldCooldown <= 0) {
        this.player.shieldActive = true;
        this.player.shieldCooldown = 0;
        const px = this.player.x + this.player.size / 2;
        const py = this.player.y + this.player.size / 2;
        this.spawnParticles(px, py, '#38bdf8', 10, 85);
        this.floatingTexts.push({
          x: px,
          y: py - 20,
          text: 'Bouclier prêt',
          color: '#38bdf8',
          life: 0.9,
          maxLife: 0.9,
        });
      }
    }

    // Player movement (Arrows + WASD + ZQSD + Touch)
    let ix = this.touchMove.x;
    let iy = this.touchMove.y;
    if (this.keys.has('arrowleft') || this.keys.has('a') || this.keys.has('q')) ix -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) ix += 1;
    if (this.keys.has('arrowup') || this.keys.has('w') || this.keys.has('z')) iy -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) iy += 1;

    const ilen = Math.hypot(ix, iy);
    if (ilen > 0) {
      ix /= ilen;
      iy /= ilen;
      if (!this.mouse.active || this.runTime - this.mouse.lastMoveTime >= 2.5) {
        this.player.aimX = ix;
        this.player.aimY = iy;
      }
    }

    const profile = this.getActiveProfile();
    let speed = PLAYER_BASE_SPEED * profile.speedMult;
    if (this.player.speedTimer > 0) speed *= 1.38;
    if (this.player.slowTimer > 0) speed *= 0.65;

    this.moveWithWallSlide(this.player, ix * speed * dt, iy * speed * dt, true);
    this.clampPlayerToMazeAndDoor();

    // Hold-to-shoot on Spacebar for smooth responsive combat
    if (this.keys.has(' ') && this.player.fireCooldown <= 0) {
      this.tryPlayerShoot();
    }

    // Decay dash/charge afterimage trails
    for (let i = this.dashTrail.length - 1; i >= 0; i--) {
      this.dashTrail[i].life -= dt;
      if (this.dashTrail[i].life <= 0) this.dashTrail.splice(i, 1);
    }

    // Smoothly swing double doors open once all key fragments are collected (locked in Arena mode)
    const portalUnlockedNow = this.isExitUnlocked();
    const targetOpen = portalUnlockedNow ? 1 : 0;
    this.doorOpenProgress += (targetOpen - this.doorOpenProgress) * Math.min(1, dt * 5.2);
    if (this.keyPulseFlash > 0) this.keyPulseFlash = Math.max(0, this.keyPulseFlash - dt * 1.8);

    this.revealFogOfWar();
    this.updateCamera(Math.min(1, dt * 7.5));

    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;

    // Companion glowing bubble (awakened by fusing 5 blue bubbles): scouts ahead & defends
    if (this.companion.active) {
      this.companion.angle += dt * 2.4;
      const aimLen = Math.hypot(this.player.aimX, this.player.aimY) || 1;
      const dirX = this.player.aimX / aimLen;
      const dirY = this.player.aimY / aimLen;
      // Float smartly ahead of the hero to genuinely illuminate dark corridors ahead
      const targetCompX = pCx + dirX * 48 + Math.cos(this.companion.angle) * 10;
      const targetCompY = pCy + dirY * 42 + Math.sin(this.companion.angle * 1.4) * 12 - 10;
      this.companion.x += (targetCompX - this.companion.x) * Math.min(1, dt * 5.2);
      this.companion.y += (targetCompY - this.companion.y) * Math.min(1, dt * 5.2);
      if (this.companion.fireCooldown > 0) this.companion.fireCooldown = Math.max(0, this.companion.fireCooldown - dt);
      if (this.companion.shootFlash > 0) this.companion.shootFlash = Math.max(0, this.companion.shootFlash - dt * 4);
      if (this.companion.birthFlash > 0) this.companion.birthFlash = Math.max(0, this.companion.birthFlash - dt * 1.6);

      // Find nearest enemy (or key) for expressive gaze and auto-defense
      let nearest: EnemyEntity | null = null;
      let nearestDist = 235;
      for (const e of this.enemies) {
        const ex = e.x + e.size / 2;
        const ey = e.y + e.size / 2;
        const d = Math.hypot(ex - this.companion.x, ey - this.companion.y);
        if (d < nearestDist && hasLineOfSight(this.maze, this.companion.x, this.companion.y, ex, ey)) {
          nearestDist = d;
          nearest = e;
        }
      }

      if (nearest) {
        const tx = nearest.x + nearest.size / 2;
        const ty = nearest.y + nearest.size / 2;
        const dx = tx - this.companion.x;
        const dy = ty - this.companion.y;
        const d = Math.hypot(dx, dy) || 1;
        this.companion.lookX = dx / d;
        this.companion.lookY = dy / d;

        if (this.companion.fireCooldown <= 0) {
          this.projectiles.push({
            x: this.companion.x,
            y: this.companion.y,
            vx: (dx / d) * 410,
            vy: (dy / d) * 410,
            radius: 4.8,
            owner: 'player',
            color: profile.accent,
            life: 0.95,
            damage: 1,
          });
          this.companion.fireCooldown = 1.45;
          this.companion.shootFlash = 1;
          this.audio.playCompanionShot();
          this.spawnParticles(this.companion.x, this.companion.y, profile.accent, 5, 72);
        }
      } else {
        this.companion.lookX = dirX;
        this.companion.lookY = dirY;
      }
    }

    // Random mid-level events (Golden Rain / Torch Dim / Guardian Frenzy)
    if (this.activeEvent) {
      this.activeEvent.remaining -= dt;
      if (this.activeEvent.id === 'golden_rain') {
        this.goldenRainSpawnAccum += dt;
        if (this.goldenRainSpawnAccum >= 1.7 && this.bubbles.length < 48) {
          this.goldenRainSpawnAccum = 0;
          this.spawnRandomBubble(true);
        }
      }
      if (this.activeEvent.remaining <= 0) {
        this.activeEvent = null;
        this.nextEventTimer = 22 + this.levelRng() * 8;
        this.emitHud();
      }
    } else {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        this.triggerRandomEvent();
      }
    }

    // Timed mode creeping mist advancing from the left entrance
    if (this.gameMode === 'timed') {
      if (this.mistGraceTimer > 0) {
        this.mistGraceTimer = Math.max(0, this.mistGraceTimer - dt);
      } else {
        this.mistFrontX = Math.min(this.maze.cols * TILE_SIZE, this.mistFrontX + this.getMistSpeed() * dt);
      }
      if (this.mistDamageTimer > 0) this.mistDamageTimer = Math.max(0, this.mistDamageTimer - dt);
      if (pCx < this.mistFrontX && this.mistDamageTimer <= 0) {
        this.mistDamageTimer = 1.25;
        this.damagePlayer({ ignoreShield: true, ignoreCompanion: true });
        this.floatingTexts.push({
          x: pCx,
          y: pCy - 24,
          text: 'Brume !',
          color: '#c084fc',
          life: 0.9,
          maxLife: 0.9,
        });
      }
    }

    // Arena survival wave progression & respawning bubbles
    if (this.gameMode === 'arena') {
      if (this.arenaWaveBannerTimer > 0) {
        this.arenaWaveBannerTimer = Math.max(0, this.arenaWaveBannerTimer - dt);
        if (this.arenaWaveBannerTimer === 0) this.arenaWaveBanner = null;
      }
      this.arenaBubbleAccum += dt;
      if (this.arenaBubbleAccum >= 4.2 && this.bubbles.length < 18) {
        this.arenaBubbleAccum = 0;
        this.spawnRandomBubble(this.levelRng() < 0.25);
      }
      if (this.enemies.length === 0) {
        if (this.arenaWaveIntermission <= 0) {
          this.arenaWaveIntermission = 2.4;
          const waveBonus = 100 * this.arenaWave;
          this.addScore(waveBonus);
          this.arenaWave += 1;
          updateSave((s) => {
            if (this.arenaWave > s.stats.bestWaveArena) {
              s.stats.bestWaveArena = this.arenaWave;
            }
          });
          this.checkAchievements();
          if (this.arenaWave % 3 === 0) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
          }
          this.arenaWaveBanner = `Vague ${this.arenaWave} ! (+${waveBonus} pts)`;
          this.arenaWaveBannerTimer = 2.6;
        } else {
          this.arenaWaveIntermission -= dt;
          if (this.arenaWaveIntermission <= 0) {
            this.spawnArenaWave(this.arenaWave);
          }
        }
      }
    }

    // Bubbles (magnet for Magicienne + bobbing + burst particles)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.phase += dt * 3.1;
      b.y = b.baseY + Math.sin(b.phase) * 3.5;

      const dist = Math.hypot(b.x - pCx, b.y - pCy);
      const effectiveMagnet = this.player.vortexTimer > 0 ? 340 : profile.magnetRadius;
      if (effectiveMagnet > 0 && dist < effectiveMagnet && dist > 1) {
        const pull = this.player.vortexTimer > 0 ? 420 * dt : 220 * dt;
        b.x += ((pCx - b.x) / dist) * pull;
        b.baseY += ((pCy - b.baseY) / dist) * pull;
        b.y = b.baseY;
      }

      if (dist <= b.radius + this.player.size * 0.45) {
        this.collectBubble(b);
        this.bubbles.splice(i, 1);
      }
    }

    // Placed trap bubbles: immobilize enemies that step inside
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      tr.life -= dt;
      tr.pulse += dt * 4;
      if (tr.life <= 0) {
        this.traps.splice(i, 1);
        continue;
      }
      let triggered = false;
      for (const e of this.enemies) {
        if (e.trappedTimer > 0) continue;
        const eCx = e.x + e.size / 2;
        const eCy = e.y + e.size / 2;
        if (Math.hypot(eCx - tr.x, eCy - tr.y) <= tr.radius + e.size * 0.4) {
          e.trappedTimer = e.archetype === 'guardian' ? 2.5 : 4.2;
          e.hitFlash = 0.2;
          this.addScore(25);
          this.audio.play('bubble');
          this.spawnParticles(eCx, eCy, '#e879f9', 14, 130);
          this.floatingTexts.push({
            x: eCx,
            y: eCy - 18,
            text: 'Piégé !',
            color: '#e879f9',
            life: 0.9,
            maxLife: 0.9,
          });
          triggered = true;
          break;
        }
      }
      if (triggered) this.traps.splice(i, 1);
    }

    // Enemies (A* chase + proper wall sliding + wall-aware LOS shooting)
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const playerCell = {
      row: Math.floor(pCy / TILE_SIZE),
      col: Math.floor(pCx / TILE_SIZE),
    };

    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.trappedTimer > 0) {
        e.trappedTimer = Math.max(0, e.trappedTimer - dt);
        continue;
      }
      if (e.frozenTimer > 0) {
        e.frozenTimer = Math.max(0, e.frozenTimer - dt);
        continue;
      }

      const eCx = e.x + e.size / 2;
      const eCy = e.y + e.size / 2;
      const dist = Math.hypot(pCx - eCx, pCy - eCy);
      const frenzyMult = this.activeEvent?.id === 'guardian_frenzy' ? 1.32 : 1;
      const speedMult = this.player.freezeTimer > 0 ? 0 : frenzyMult;

      if (speedMult > 0) {
        if (dist <= e.vision) {
          if (e.state !== 'chase') {
            e.state = 'chase';
            e.recalcTimer = 0.25;
          }
        } else {
          e.state = 'patrol';
        }

        // Boss recovery window after a salvo: pause movement and attacks cleanly
        if (e.archetype === 'guardian' && (e.bossRecoverTimer ?? 0) > 0) {
          e.bossRecoverTimer = Math.max(0, (e.bossRecoverTimer ?? 0) - dt);
        } else if (e.state === 'chase') {
          e.recalcTimer += dt;
          const targetCellKey = playerCell.row * this.maze.cols + playerCell.col;
          const recalcInterval = dist < 240 ? 0.28 : 0.55;
          const targetChanged = targetCellKey !== e.lastTargetCellKey;
          if (e.path.length === 0 || (e.recalcTimer >= recalcInterval && targetChanged)) {
            const start = { row: Math.floor(eCy / TILE_SIZE), col: Math.floor(eCx / TILE_SIZE) };
            e.path = findPathAStar(this.maze, start, playerCell);
            e.lastTargetCellKey = targetCellKey;
            e.recalcTimer = 0;
          }

          if (e.path.length > 0) {
            const next = e.path[0];
            const tx = next.col * TILE_SIZE + TILE_SIZE / 2;
            const ty = next.row * TILE_SIZE + TILE_SIZE / 2;
            const dx = tx - eCx;
            const dy = ty - eCy;
            const d = Math.hypot(dx, dy);
            if (d > 2) {
              const step = Math.min(d, e.speed * speedMult * dt);
              this.moveWithWallSlide(e, (dx / d) * step, (dy / d) * step);
            }
            if (d <= 6) e.path.shift();
          }

          // Multi-phase Boss logic with telegraphed attacks and fair recovery windows
          if (e.archetype === 'guardian') {
            const hpRatio = e.maxHp > 0 ? e.hp / e.maxHp : 1;
            const maxPh = e.bossMaxPhases ?? 1;
            const nextPhase: 1 | 2 | 3 =
              maxPh >= 3 && hpRatio <= 0.34 ? 3 : maxPh >= 2 && hpRatio <= 0.67 ? 2 : 1;
            if ((e.bossPhase ?? 1) < nextPhase) {
              e.bossPhase = nextPhase;
              this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
              this.screenShake = Math.max(this.screenShake, 7);
              this.audio.playBossPhase(nextPhase);
              const bpColor = BOSS_VARIANT_COLORS[e.bossVariant ?? 'stone'].ring;
              this.rings.push({
                x: eCx,
                y: eCy,
                radius: 12,
                maxRadius: 118,
                color: bpColor,
                life: 0.62,
                maxLife: 0.62,
              });
              this.rings.push({
                x: eCx,
                y: eCy,
                radius: 4,
                maxRadius: 68,
                color: '#ffffff',
                life: 0.32,
                maxLife: 0.32,
              });
              this.spawnParticles(eCx, eCy, bpColor, 18, 175);
              this.floatingTexts.push({
                x: eCx,
                y: eCy - 28,
                text: `Phase ${nextPhase} !`,
                color: bpColor,
                life: 1.35,
                maxLife: 1.35,
              });
            }
          }

          // Enemy shooter fires single bolt; Guardian boss fires fair, telegraphed phase-scaled salvos
          if ((e.archetype === 'shooter' || e.archetype === 'guardian') && dist < e.vision * 1.05) {
            if (e.archetype === 'guardian' && (e.bossTelegraphTimer ?? 0) > 0) {
              e.bossTelegraphTimer = Math.max(0, (e.bossTelegraphTimer ?? 0) - dt);
              if (e.bossTelegraphTimer === 0) {
                const phase = e.bossPhase ?? 1;
                const baseAngle = Math.atan2(pCy - eCy, pCx - eCx);
                const angles =
                  phase >= 3
                    ? [baseAngle - 0.5, baseAngle - 0.25, baseAngle, baseAngle + 0.25, baseAngle + 0.5]
                    : phase === 2
                      ? [baseAngle - 0.3, baseAngle - 0.1, baseAngle + 0.1, baseAngle + 0.3]
                      : [baseAngle - 0.24, baseAngle, baseAngle + 0.24];
                const projSpeed = phase >= 3 ? 295 : phase === 2 ? 285 : 270;
                const boltColor = BOSS_VARIANT_COLORS[e.bossVariant ?? 'stone'].ring;
                for (const ang of angles) {
                  const dirX = Math.cos(ang);
                  const dirY = Math.sin(ang);
                  this.projectiles.push({
                    x: eCx + dirX * 18,
                    y: eCy + dirY * 18,
                    vx: dirX * projSpeed,
                    vy: dirY * projSpeed,
                    radius: phase >= 3 ? 7 : 6.5,
                    owner: 'enemy',
                    color: boltColor,
                    life: 2.3,
                  });
                }
                e.bossRecoverTimer = phase >= 3 ? 0.85 : 0.45;
                e.shootTimer = Math.max(1.35, diff.enemyShootCooldown * (phase >= 3 ? 0.88 : 0.92));
              }
            } else {
              e.shootTimer -= dt;
              if (e.shootTimer <= 0 && hasLineOfSight(this.maze, eCx, eCy, pCx, pCy)) {
                if (e.archetype === 'guardian') {
                  e.bossTelegraphTimer = (e.bossPhase ?? 1) >= 3 ? 0.52 : 0.38;
                  this.rings.push({
                    x: eCx,
                    y: eCy,
                    radius: e.size * 0.45,
                    maxRadius: e.size * 1.4,
                    color: BOSS_VARIANT_COLORS[e.bossVariant ?? 'stone'].ring,
                    life: e.bossTelegraphTimer,
                    maxLife: e.bossTelegraphTimer,
                  });
                } else {
                  const baseAngle = Math.atan2(pCy - eCy, pCx - eCx);
                  const dirX = Math.cos(baseAngle);
                  const dirY = Math.sin(baseAngle);
                  this.projectiles.push({
                    x: eCx + dirX * 18,
                    y: eCy + dirY * 18,
                    vx: dirX * 265,
                    vy: dirY * 265,
                    radius: 5.5,
                    owner: 'enemy',
                    color: '#f43f5e',
                    life: 2.3,
                  });
                  e.shootTimer = diff.enemyShootCooldown;
                }
              }
            }
          }
        } else {
          // Normalized patrol with smooth corridor direction changes
          const dLen = Math.hypot(e.dirX, e.dirY) || 1;
          const ndx = e.dirX / dLen;
          const ndy = e.dirY / dLen;
          const { hitX, hitY } = this.moveWithWallSlide(e, ndx * e.speed * 0.65 * speedMult * dt, ndy * e.speed * 0.65 * speedMult * dt);
          if (hitX) e.dirX *= -1;
          if (hitY) e.dirY *= -1;
          if (hitX && hitY) {
            const pick = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ][Math.floor(this.levelRng() * 4)];
            e.dirX = pick[0];
            e.dirY = pick[1];
          }
        }
      }

      // Keep enemies inside the maze defending the doorway
      const maxEnemyX = this.maze.exitRect.x - e.size - 2;
      if (e.x > maxEnemyX) {
        e.x = maxEnemyX;
        e.dirX = -Math.abs(e.dirX || 1);
      }

      // Enemy-player contact damage
      if (this.player.invulnTimer <= 0 && rectsOverlap(e.x, e.y, e.size, e.size, this.player.x, this.player.y, this.player.size, this.player.size)) {
        this.damagePlayer();
      }
    }

    // Light pairwise separation so chasing enemies do not stack on identical pixels
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.trappedTimer > 0) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.trappedTimer > 0) continue;
        const ax = a.x + a.size / 2;
        const ay = a.y + a.size / 2;
        const bx = b.x + b.size / 2;
        const by = b.y + b.size / 2;
        const dx = bx - ax;
        const dy = by - ay;
        const dist = Math.hypot(dx, dy);
        const minDist = (a.size + b.size) * 0.44;
        if (dist < minDist) {
          const nx = dist > 0.01 ? dx / dist : 1;
          const ny = dist > 0.01 ? dy / dist : 0;
          const push = Math.min(40 * dt, (minDist - dist) * 0.5);
          this.moveWithWallSlide(a, -nx * push, -ny * push);
          this.moveWithWallSlide(b, nx * push, ny * push);
        }
      }
    }

    // Projectiles (with 2-substep tunneling prevention, wall collisions, and real enemy death)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const stepDist = Math.hypot(p.vx * dt, p.vy * dt);
      const substeps = stepDist > 14 ? 2 : 1;
      const subDt = dt / substeps;
      let hitWall = false;
      for (let s = 0; s < substeps; s++) {
        p.x += p.vx * subDt;
        p.y += p.vy * subDt;
        if (!p.piercing && isWallAtWorld(this.maze, p.x, p.y)) {
          hitWall = true;
          break;
        }
      }
      p.life -= dt;

      if (p.life <= 0 || hitWall) {
        this.spawnParticles(p.x, p.y, p.color, 4, 80);
        if (this.gameMode === 'echo' && p.life > 0) {
          this.emitSonarWave(p.x, p.y, 145, 0.52, p.color, true);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.owner === 'player') {
        let removeProj = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          if (p.hitEnemyIds && p.hitEnemyIds.has(e.id)) continue;
          const eCx = e.x + e.size / 2;
          const eCy = e.y + e.size / 2;
          if (Math.hypot(p.x - eCx, p.y - eCy) <= p.radius + e.size * 0.48) {
            e.hp -= p.damage ?? 1;
            e.hitFlash = 0.16;
            if (p.slowsEnemy) e.frozenTimer = Math.max(e.frozenTimer, 1.5);
            if (p.hitEnemyIds) p.hitEnemyIds.add(e.id);
            this.spawnParticles(p.x, p.y, e.hp <= 0 ? '#fbbf24' : p.color, e.hp <= 0 ? 14 : 6, 140);
            if (e.hp <= 0) {
              this.handleEnemyKilled(j, eCx, eCy);
            }
            if (!p.piercing) {
              removeProj = true;
              break;
            }
          }
        }
        if (removeProj) this.projectiles.splice(i, 1);
      } else {
        if (Math.hypot(p.x - pCx, p.y - pCy) <= p.radius + this.player.size * 0.42) {
          this.damagePlayer();
          this.spawnParticles(p.x, p.y, '#f43f5e', 7, 110);
          this.projectiles.splice(i, 1);
        }
      }
    }

    // Shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life -= dt;
      if (rg.life <= 0) this.rings.splice(i, 1);
    }

    // Echo mode sonar waves, mini-ripples & ambient key heartbeats
    if (this.gameMode === 'echo') {
      this.keyEchoAccum += dt;
      if (this.keyEchoAccum >= 2.8) {
        this.keyEchoAccum = 0;
        for (const b of this.bubbles) {
          if (b.type === 'cle') {
            this.emitSonarWave(b.x, b.y, 120, 0.85, '#facc15', true);
          }
        }
      }
    }

    for (let i = this.sonarWaves.length - 1; i >= 0; i--) {
      const w = this.sonarWaves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.sonarWaves.splice(i, 1);
        continue;
      }
      const prog = 1 - w.life / w.maxLife;
      w.radius = 8 + (w.maxRadius - 8) * prog;

      // Full sonar pulses reveal maze tiles on the mini-map & detect enemies/keys
      if (!w.isMini) {
        const samples = 28;
        for (let s = 0; s < samples; s++) {
          const ang = (Math.PI * 2 * s) / samples;
          const sx = w.x + Math.cos(ang) * w.radius;
          const sy = w.y + Math.sin(ang) * w.radius;
          const c = Math.floor(sx / TILE_SIZE);
          const r = Math.floor(sy / TILE_SIZE);
          if (r >= 0 && r < this.maze.rows && c >= 0 && c < this.maze.cols) {
            this.maze.explored[r][c] = true;
          }
        }

        for (const e of this.enemies) {
          if (w.detectedEnemies.has(e.id)) continue;
          const ex = e.x + e.size / 2;
          const ey = e.y + e.size / 2;
          if (Math.abs(Math.hypot(ex - w.x, ey - w.y) - w.radius) <= 30) {
            w.detectedEnemies.add(e.id);
            this.echoPings.push({
              x: ex,
              y: ey,
              color: e.carriesKey ? '#facc15' : '#fb7185',
              kind: e.carriesKey ? 'key' : 'enemy',
              life: e.carriesKey ? 3.4 : 2.6,
              maxLife: e.carriesKey ? 3.4 : 2.6,
            });
          }
        }

        for (const b of this.bubbles) {
          if (b.type !== 'cle') continue;
          const keyId = String(b.id);
          if (w.detectedKeys.has(keyId)) continue;
          if (Math.abs(Math.hypot(b.x - w.x, b.y - w.y) - w.radius) <= 30) {
            w.detectedKeys.add(keyId);
            this.echoPings.push({
              x: b.x,
              y: b.y,
              color: '#facc15',
              kind: 'key',
              life: 3.4,
              maxLife: 3.4,
            });
          }
        }
      }
    }

    for (let i = this.echoPings.length - 1; i >= 0; i--) {
      this.echoPings[i].life -= dt;
      if (this.echoPings[i].life <= 0) this.echoPings.splice(i, 1);
    }

    // Particles & floating texts (frame-rate independent damping)
    const dragFactor = Math.pow(0.025, dt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= dragFactor;
      pt.vy *= dragFactor;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Exit doorway check (unlocked when level objective is satisfied; disabled in Arena mode)
    const ex: Rect = this.maze.exitRect;
    if (
      this.portalExitTimer === 0 &&
      this.playerDeathTimer === 0 &&
      this.isExitUnlocked() &&
      rectsOverlap(this.player.x, this.player.y, this.player.size, this.player.size, ex.x - 8, ex.y + 4, ex.w + 8, ex.h - 8)
    ) {
      this.beginPortalExit();
    }
  }

  private getComboMultiplier(): number {
    if (this.comboCount >= 10) return 3;
    if (this.comboCount >= 6) return 2;
    if (this.comboCount >= 3) return 1.5;
    return 1;
  }

  private registerCombo(x: number, y: number, gain = 1) {
    const prevMult = this.getComboMultiplier();
    this.comboCount += gain;
    this.comboTimer = this.comboMaxTime;
    const nextMult = this.getComboMultiplier();
    if (nextMult > prevMult) {
      this.audio.playComboChime(nextMult);
      this.floatingTexts.push({
        x,
        y: y - 34,
        text: `COMBO ×${nextMult} !`,
        color: nextMult >= 3 ? '#fde047' : nextMult >= 2 ? '#fb923c' : '#38bdf8',
        life: 1.1,
        maxLife: 1.1,
      });
    } else if (nextMult > 1) {
      this.audio.playComboChime(nextMult);
    }
  }

  private beginPortalExit() {
    this.clearInputs();
    if (this.reducedMotion) {
      this.completeCurrentLevel();
      return;
    }
    this.portalExitTimer = this.portalExitDuration;
    this.portalBurstStage = 0;
    this.audio.pauseGameplayMusic(260);
    this.audio.playPortalEnter();
    const ex = this.maze.exitRect;
    const cx = ex.x + ex.w / 2;
    const cy = ex.y + ex.h / 2;
    this.screenShake = 7;
    this.rings.push({ x: cx, y: cy, radius: 14, maxRadius: 190, color: '#34d399', life: 0.95, maxLife: 0.95 });
    this.rings.push({ x: cx, y: cy, radius: 8, maxRadius: 135, color: '#fde047', life: 0.78, maxLife: 0.78 });
    this.spawnParticles(cx, cy, '#34d399', 30, 220);
    this.spawnParticles(cx, cy, '#fde047', 22, 185);
    this.emitHud();
  }

  private updatePortalExit(dt: number) {
    this.portalExitTimer = Math.max(0, this.portalExitTimer - dt);
    const p = 1 - this.portalExitTimer / this.portalExitDuration;
    const ex = this.maze.exitRect;
    const portalCx = ex.x + ex.w / 2;
    const portalCy = ex.y + ex.h / 2;
    const targetX = portalCx - this.player.size / 2;
    const targetY = portalCy - this.player.size / 2;

    // Pull player smoothly toward the heart of the doorway, accelerating in the vortex
    const pullRate = p < 0.35 ? 6.5 : 11.5;
    this.player.x += (targetX - this.player.x) * Math.min(1, dt * pullRate);
    this.player.y += (targetY - this.player.y) * Math.min(1, dt * pullRate);

    // Smooth camera drift toward the portal center for cinematic framing
    const desiredCamX = portalCx - this.viewW / 2;
    const desiredCamY = portalCy - this.viewH / 2;
    const worldW = this.maze.cols * TILE_SIZE;
    const worldH = this.maze.rows * TILE_SIZE;
    const clampedX = Math.max(0, Math.min(Math.max(0, worldW - this.viewW), desiredCamX));
    const clampedY = Math.max(0, Math.min(Math.max(0, worldH - this.viewH), desiredCamY));
    this.camera.x += (clampedX - this.camera.x) * Math.min(1, dt * 4.2);
    this.camera.y += (clampedY - this.camera.y) * Math.min(1, dt * 4.2);

    // Choreographed burst stages
    if (this.portalBurstStage === 0 && p >= 0.34) {
      this.portalBurstStage = 1;
      this.screenShake = Math.max(this.screenShake, 8);
      this.rings.push({ x: portalCx, y: portalCy, radius: 18, maxRadius: 240, color: '#6ee7b7', life: 0.9, maxLife: 0.9 });
      this.rings.push({ x: portalCx, y: portalCy, radius: 10, maxRadius: 165, color: '#fef08a', life: 0.72, maxLife: 0.72 });
      this.spawnParticles(portalCx, portalCy, '#a7f3d0', 26, 250);
      this.spawnParticles(portalCx, portalCy, '#fef08a', 20, 210);
    } else if (this.portalBurstStage === 1 && p >= 0.7) {
      this.portalBurstStage = 2;
      this.screenShake = Math.max(this.screenShake, 10);
      this.rings.push({ x: portalCx, y: portalCy, radius: 12, maxRadius: 310, color: '#ffffff', life: 0.7, maxLife: 0.7 });
      this.spawnParticles(portalCx, portalCy, '#ffffff', 28, 300);
      this.spawnParticles(portalCx, portalCy, '#34d399', 24, 240);
    }

    // Converging swirling motes
    if (p < 0.85 && Math.random() < 0.85) {
      const ang = this.runTime * 7 + Math.random() * Math.PI * 2;
      const dist = 56 + (1 - p) * 75;
      const sx = portalCx + Math.cos(ang) * dist;
      const sy = portalCy + Math.sin(ang) * dist;
      this.particles.push({
        x: sx,
        y: sy,
        vx: -Math.cos(ang) * 145 - Math.sin(ang) * 55,
        vy: -Math.sin(ang) * 145 + Math.cos(ang) * 55,
        color: Math.random() < 0.45 ? '#fde047' : '#6ee7b7',
        radius: 2.2 + Math.random() * 2.4,
        life: 0.55,
        maxLife: 0.55,
      });
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 9);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].radius += (this.rings[i].maxRadius - this.rings[i].radius) * Math.min(1, dt * 5.2);
      this.rings[i].life -= dt * 0.65;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt * 0.55;
      pt.y += pt.vy * dt * 0.55;
      pt.life -= dt * 0.68;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    if (this.portalExitTimer === 0) {
      this.completeCurrentLevel();
    }
  }

  private beginPlayerDeath() {
    this.clearInputs();
    if (this.reducedMotion) {
      this.triggerGameOver();
      return;
    }
    this.playerDeathTimer = this.playerDeathDuration;
    this.playerDeathBurstStage = 0;
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;
    this.playerDeathOrigin = { x: px, y: py };
    this.audio.pauseGameplayMusic(320);
    this.screenShake = 14;
    this.rings.push({ x: px, y: py, radius: 12, maxRadius: 175, color: '#ef4444', life: 0.85, maxLife: 0.85 });
    this.rings.push({ x: px, y: py, radius: 6, maxRadius: 120, color: '#fb7185', life: 0.65, maxLife: 0.65 });
    this.spawnParticles(px, py, '#ef4444', 32, 230);
    this.spawnParticles(px, py, '#fca5a5', 18, 175);
    this.spawnParticles(px, py, '#1e1b24', 18, 110);
    this.emitHud();
  }

  private updatePlayerDeath(dt: number) {
    this.playerDeathTimer = Math.max(0, this.playerDeathTimer - dt);
    const p = 1 - this.playerDeathTimer / this.playerDeathDuration;
    const { x: px, y: py } = this.playerDeathOrigin;

    // Gentle camera focus on the fallen hero
    const desiredCamX = px - this.viewW / 2;
    const desiredCamY = py - this.viewH / 2;
    const worldW = this.maze.cols * TILE_SIZE;
    const worldH = this.maze.rows * TILE_SIZE;
    const clampedX = Math.max(0, Math.min(Math.max(0, worldW - this.viewW), desiredCamX));
    const clampedY = Math.max(0, Math.min(Math.max(0, worldH - this.viewH), desiredCamY));
    this.camera.x += (clampedX - this.camera.x) * Math.min(1, dt * 3.8);
    this.camera.y += (clampedY - this.camera.y) * Math.min(1, dt * 3.8);

    // Secondary dramatic ember burst as hero collapses
    if (this.playerDeathBurstStage === 0 && p >= 0.36) {
      this.playerDeathBurstStage = 1;
      this.rings.push({ x: px, y: py, radius: 10, maxRadius: 210, color: '#991b1b', life: 0.85, maxLife: 0.85 });
      this.spawnParticles(px, py, '#fb7185', 22, 160);
      this.spawnParticles(px, py, '#450a0a', 18, 95);
    }

    // Rising soul embers while fading
    if (p >= 0.22 && p <= 0.9 && Math.random() < 0.72) {
      this.particles.push({
        x: px + (Math.random() - 0.5) * 34,
        y: py + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 28,
        vy: -55 - Math.random() * 65,
        color: Math.random() < 0.45 ? '#fda4af' : '#dc2626',
        radius: 2 + Math.random() * 2.8,
        life: 0.75,
        maxLife: 0.75,
      });
    }

    this.screenShake = Math.max(0, this.screenShake - dt * 14);
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].radius += (this.rings[i].maxRadius - this.rings[i].radius) * Math.min(1, dt * 4.5);
      this.rings[i].life -= dt * 0.7;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt * 0.65;
      pt.y += pt.vy * dt * 0.65;
      pt.life -= dt * 0.72;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 18 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    if (this.playerDeathTimer === 0) {
      this.triggerGameOver();
    }
  }

  private completeCurrentLevel() {
    this.clearInputs();
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    const timedExtra = this.gameMode === 'timed'
      ? Math.max(0, Math.round((this.maze.cols * TILE_SIZE - this.mistFrontX) / 14))
      : 0;
    const specBonus = this.currentLevelSpec.rewardBonus;
    const levelTimeSec = Math.max(0, this.elapsedSeconds - this.levelStartElapsed);
    const threeStarSec = Math.round(60 + this.maze.cols * this.maze.rows * 0.055);
    const stars = this.levelDamageTaken === 0 ? (levelTimeSec <= threeStarSec ? 3 : 2) : this.levelDamageTaken <= 1 ? 2 : 1;

    // Evaluate real bonusGoalLabel objective and award score/shards/XP
    const bonusGoal = evaluateBonusGoal({
      label: this.currentLevelSpec.bonusGoalLabel,
      levelDamageTaken: this.levelDamageTaken,
      levelTimeSec,
      bubblesCollected: this.bubblesCollected,
      enemiesKilled: this.levelEnemiesKilled,
      isBoss: this.currentLevelSpec.isBossLevel,
    });
    const bonusGoalPts = bonusGoal?.achieved ? bonusGoal.rewardScore : 0;

    this.levelBonus = 100 + this.level * 25 + specBonus + timedExtra + bonusGoalPts;
    this.addScore(this.levelBonus);

    this.lastLevelStars = stars;
    this.lastLevelTimeSec = levelTimeSec;
    this.lastLevelThreeStarSec = threeStarSec;
    this.lastLevelBonusGoal = bonusGoal;
    this.lastLevelChapterReward = null;
    this.lastLevelShardsEarned = 0;
    this.lastLevelXpEarned = 0;
    let levelScore = Math.max(0, this.score - this.levelStartScore);

    {
      const preSave = loadSave();
      const prevRec = preSave.levels[levelKey(this.difficultyId, this.level)];
      this.lastLevelBestTimeSec = prevRec?.bestTimeSec ?? null;

      updateSave((s) => {
        s.stats.totalWins += 1;
        s.stats.totalPlayTimeSec += levelTimeSec;
        const nextStreak = (s.stats.currentStreak ?? 0) + 1;
        s.stats.currentStreak = nextStreak;
        s.stats.bestStreak = Math.max(s.stats.bestStreak ?? 0, nextStreak);
        if (this.levelDamageTaken === 0) {
          s.stats.perfectLevels += 1;
          const nextNoDmg = (s.stats.noDamageStreak ?? 0) + 1;
          s.stats.noDamageStreak = nextNoDmg;
          s.stats.bestNoDamageStreak = Math.max(s.stats.bestNoDamageStreak ?? 0, nextNoDmg);
        }
      });

      // Compute newly completed chapter bonuses BEFORE recording level score so records include them
      const projectedLevels = {
        ...preSave.levels,
        [levelKey(this.difficultyId, this.level)]: {
          ...(preSave.levels[levelKey(this.difficultyId, this.level)] ?? {
            bestScore: 0,
            bestTimeSec: levelTimeSec,
            stars: 0,
            completed: true,
            plays: 1,
          }),
          completed: true,
        },
      };
      const completedChapterIds: AchievementId[] = [];
      let chapterShards = 0;
      let chapterXp = 0;
      const newlyClaimedKeys: string[] = [];
      const newTitles: string[] = [];
      const heroChapters = getChaptersForCharacter(this.characterId);
      for (const ch of heroChapters) {
        if (isChapterComplete(projectedLevels, this.difficultyId, ch)) {
          completedChapterIds.push(ch.achievementId);
          newTitles.push(ch.rewardTitle);
          const rewardKey = `${this.difficultyId}:${ch.id}`;
          if (this.activeSaveSlotId && this.gameMode !== 'arena' && !this.isDailyChallenge) {
            const slot = preSave.saveSlots.find((s) => s.id === this.activeSaveSlotId);
            if (slot && !(slot.claimedChapterRewards ?? []).includes(rewardKey) && !newlyClaimedKeys.includes(rewardKey)) {
              this.addScore(ch.rewardBonusScore);
              this.levelBonus += ch.rewardBonusScore;
              newlyClaimedKeys.push(rewardKey);
              chapterShards += 8;
              chapterXp += 100;
              this.lastLevelChapterReward = {
                chapterNumber: ch.number,
                name: ch.name,
                title: ch.rewardTitle,
                bonusScore: ch.rewardBonusScore,
                shards: 8,
                xp: 100,
                accent: ch.accent,
                isCampaignFinale: ch.endLevel === 30,
              };
            }
          }
        }
      }
      if (newTitles.length > 0) {
        updateSave((s) => {
          s.stats.earnedChapterTitles = Array.from(new Set([...(s.stats.earnedChapterTitles ?? []), ...newTitles]));
        });
      }
      if (newlyClaimedKeys.length > 0 && this.activeSaveSlotId) {
        updateSaveSlot(this.activeSaveSlotId, (draft) => {
          draft.claimedChapterRewards = [...(draft.claimedChapterRewards ?? []), ...newlyClaimedKeys];
          draft.totalScore = this.score;
        });
      }

      levelScore = Math.max(0, this.score - this.levelStartScore);
      this.lastLevelScore = levelScore;

      const recResult = recordLevelCompletion({
        difficulty: this.difficultyId,
        level: this.level,
        levelScore,
        levelTimeSec,
        stars,
        slotId: this.gameMode === 'arena' || this.isDailyChallenge ? null : this.activeSaveSlotId,
        isReplay: this.isReplayMode,
        nextCheckpoint: {
          totalScore: this.score,
          elapsedSeconds: this.elapsedSeconds,
          enemiesDefeated: this.totalEnemiesDefeated,
          trapCharges: this.player.trapCharges,
        },
      });
      this.lastLevelBestScore = recResult.newBestScore;
      this.isNewLevelRecord = recResult.isNewRecord;
      if (recResult.isNewRecord) this.sessionRecordsBeaten += 1;

      // Grant evolution shards & hero XP (with bonus goal + daily 2x shards!)
      const todayKey = getDailyDateKey();
      const dailyFirstWin = this.isDailyChallenge && !(preSave.stats.dailyCompletedDates ?? []).includes(todayKey);
      if (dailyFirstWin) {
        updateSave((s) => {
          s.stats.dailyCompletedDates = Array.from(new Set([...(s.stats.dailyCompletedDates ?? []), todayKey])).slice(-60);
        });
      }
      const bonusGoalShards = bonusGoal?.achieved ? bonusGoal.rewardShards : 0;
      const bonusGoalXp = bonusGoal?.achieved ? bonusGoal.rewardXp : 0;
      const baseShards = (this.isReplayMode ? (stars === 3 ? 1 : 0) : stars) + chapterShards + bonusGoalShards;
      const totalShards = this.isDailyChallenge ? baseShards * (dailyFirstWin ? 2 : 1) + (dailyFirstWin ? 2 : 0) : baseShards;
      const totalXp = 45 + stars * 20 + (this.isReplayMode ? 0 : 25) + chapterXp + bonusGoalXp;
      this.lastLevelShardsEarned = totalShards;
      this.lastLevelXpEarned = totalXp;
      this.sessionLevelsCompleted += 1;
      this.sessionShardsEarned += totalShards;
      this.sessionScoreEarned += levelScore;

      if (this.gameMode !== 'arena' && this.activeSaveSlotId && totalShards + totalXp > 0) {
        awardEvolutionProgress(this.activeSaveSlotId, this.characterId, {
          shards: totalShards,
          xp: totalXp,
          levelsCompleted: this.isReplayMode ? 0 : 1,
        });
      } else if (dailyFirstWin && this.activeSaveSlotId) {
        awardEvolutionProgress(this.activeSaveSlotId, this.characterId, {
          shards: totalShards,
          xp: totalXp,
        });
      }

      this.checkAchievements({
        levelCompletedNow: true,
        levelTimeSec,
        levelDamageTaken: this.levelDamageTaken,
        completedChapterIds,
      });

      if (!this.isReplayMode && this.gameMode !== 'arena') {
        if (!this.isDailyChallenge) {
          // Diverge the deterministic seed strictly from the player's actual actions during this level
          this.runSeed = mixActionSeed(this.runSeed, {
            level: this.level,
            levelScore,
            enemiesKilled: this.levelEnemiesKilled,
            levelTimeSec,
            damageTaken: this.levelDamageTaken,
            bubblesCollected: this.bubblesCollected,
            trapCharges: this.player.trapCharges,
          });
        }
        this.captureCheckpoint(this.score, this.elapsedSeconds, this.totalEnemiesDefeated, this.player.trapCharges);
        if (!this.isDailyChallenge) {
          this.saveCurrentCheckpoint(this.level + 1);
        }
      }
    }

    this.screen = 'LEVEL_COMPLETE';
    this.audio.endPause();
    this.syncMusic();
    this.audio.play('level');
    this.emitHud();
  }

  private triggerGameOver() {
    this.clearInputs();
    this.portalExitTimer = 0;
    this.playerDeathTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    const levelTimeSec = Math.max(0, this.elapsedSeconds - this.levelStartElapsed);
    this.lastLevelScore = Math.max(0, this.score - this.levelStartScore);
    this.isNewLevelRecord = false;
    {
      updateSave((s) => {
        s.stats.totalDeaths += 1;
        s.stats.totalPlayTimeSec += levelTimeSec;
        s.stats.currentStreak = 0;
        s.stats.noDamageStreak = 0;
      });
      recordLevelAttempt(
        this.difficultyId,
        this.level,
        !this.isReplayMode && this.gameMode !== 'arena' ? this.activeSaveSlotId : null,
      );
      const rec = loadSave().levels[levelKey(this.difficultyId, this.level)];
      this.lastLevelBestScore = rec?.bestScore ?? 0;
    }
    this.screen = 'GAME_OVER';
    this.syncMusic();
    this.audio.play('gameover');
    this.emitHud();
  }

  private collectBubble(b: BubbleEntity) {
    const meta = BUBBLE_META[b.type];

    if (b.type === 'cle') {
      this.keysCollected = Math.min(this.keysTotal, this.keysCollected + 1);
      this.lastObjectiveProgressAt = this.runTime;
      updateSave((s) => {
        s.stats.totalKeysCollected += 1;
      });
      if (this.gameMode !== 'arena' && this.activeSaveSlotId) {
        this.sessionShardsEarned += 1;
        awardEvolutionProgress(this.activeSaveSlotId, this.characterId, {
          shards: 1,
          xp: 12,
        });
      }
      this.checkAchievements();
      const isFastChain = this.runTime - this.lastKeyTime <= 14;
      this.lastKeyTime = this.runTime;
      const bonus = isFastChain ? 60 : 0;
      this.addScore(meta.points + bonus);

      const complete = this.keysCollected >= this.keysTotal;
      if (complete) {
        this.keyPulseFlash = 1;
        this.screenShake = 5;
        this.audio.playKeyComplete();
        this.spawnParticles(b.x, b.y, '#10b981', 18, 165);
        this.spawnParticles(b.x, b.y, '#facc15', 22, 190);
        this.rings.push({ x: b.x, y: b.y, radius: 12, maxRadius: 110, color: '#facc15', life: 0.7, maxLife: 0.7 });
        this.floatingTexts.push({
          x: b.x,
          y: b.y - 16,
          text: isFastChain ? 'Clé complète · Porte ouverte ! (+60)' : 'Clé complète · Porte ouverte !',
          color: '#fde047',
          life: 1.8,
          maxLife: 1.8,
        });
      } else {
        this.audio.playKeyFragment(this.keysCollected, this.keysTotal);
        this.spawnParticles(b.x, b.y, '#facc15', 16, 155);
        this.rings.push({ x: b.x, y: b.y, radius: 10, maxRadius: 56, color: '#facc15', life: 0.48, maxLife: 0.48 });
        this.floatingTexts.push({
          x: b.x,
          y: b.y - 14,
          text: isFastChain
            ? `Clé ${this.keysCollected}/${this.keysTotal} · Rapide +60 !`
            : `Clé ${this.keysCollected}/${this.keysTotal}`,
          color: '#fde047',
          life: 1.15,
          maxLife: 1.15,
        });
      }
      this.emitHud();
      return;
    }

    this.bubblesCollected += 1;
    this.registerCombo(b.x, b.y, 1);
    updateSave((s) => {
      s.stats.totalBubblesCollected += 1;
    });
    this.checkAchievements();
    const pts = b.goldRain ? 40 : meta.points;
    this.addScore(pts);
    this.audio.play('bubble');
    this.spawnParticles(b.x, b.y, b.goldRain ? '#facc15' : meta.color, 12, 130);
    this.floatingTexts.push({
      x: b.x,
      y: b.y - 12,
      text: b.goldRain ? '+40 Or !' : meta.label,
      color: b.goldRain ? '#fde047' : meta.color,
      life: 0.85,
      maxLife: 0.85,
    });

    if (b.type === 'point' && !b.goldRain && !this.companion.active) {
      this.companion.charges += 1;
      const pCx = this.player.x + this.player.size / 2;
      const pCy = this.player.y + this.player.size / 2;
      if (this.companion.charges >= this.companion.chargesNeeded) {
        this.companion.active = true;
        this.companion.charges = this.companion.chargesNeeded;
        this.companion.x = pCx + 34;
        this.companion.y = pCy - 18;
        this.companion.birthFlash = 1;
        this.companion.fireCooldown = 0.4;
        this.screenShake = 4;
        updateSave((s) => {
          s.stats.companionFusions += 1;
        });
        this.checkAchievements({ justFusedCompanion: true });
        this.audio.playCompanionBorn();
        this.rings.push({ x: pCx, y: pCy, radius: 14, maxRadius: 96, color: '#38bdf8', life: 0.65, maxLife: 0.65 });
        this.spawnParticles(pCx, pCy, '#38bdf8', 22, 165);
        this.spawnParticles(pCx, pCy, '#fde047', 12, 130);
        this.floatingTexts.push({
          x: pCx,
          y: pCy - 28,
          text: 'Fusion ! Compagnon éveillé',
          color: '#7dd3fc',
          life: 1.8,
          maxLife: 1.8,
        });
      } else {
        this.floatingTexts.push({
          x: b.x,
          y: b.y - 26,
          text: `Fusion ${this.companion.charges}/${this.companion.chargesNeeded}`,
          color: '#7dd3fc',
          life: 0.85,
          maxLife: 0.85,
        });
      }
      this.emitHud();
    }

    if (b.type === 'bonus') {
      this.player.speedTimer = 6.0;
    } else if (b.type === 'malus') {
      this.player.slowTimer = 3.5;
    } else if (b.type === 'lumiere') {
      this.player.lightTimer = 8.0;
    } else if (b.type === 'gel') {
      this.player.freezeTimer = 4.0;
    } else if (b.type === 'piege') {
      this.player.trapCharges = Math.min(this.player.maxTrapCharges, this.player.trapCharges + 1);
    }
  }

  private damagePlayer(options?: { ignoreShield?: boolean; ignoreCompanion?: boolean }) {
    if (this.player.invulnTimer > 0 || this.devFlags.invincible || this.playerDeathTimer > 0 || this.portalExitTimer > 0) return;

    // Rechargeable shield absorbs the hit before HP is lost (bypassed by Timed mode mist)
    if (this.player.shieldActive && !options?.ignoreShield) {
      const profile = this.getActiveProfile();
      this.player.shieldActive = false;
      this.player.shieldCooldown = profile.shieldRecharge;
      this.player.invulnTimer = 1.0;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      this.screenShake = 6;
      const px = this.player.x + this.player.size / 2;
      const py = this.player.y + this.player.size / 2;
      this.spawnParticles(px, py, '#38bdf8', 16, 150);
      this.floatingTexts.push({
        x: px,
        y: py - 18,
        text: 'Bouclier !',
        color: '#38bdf8',
        life: 0.9,
        maxLife: 0.9,
      });
      this.audio.play('shield');
      return;
    }

    // Emergency sacrifice rescue (Option C): awakened companion absorbs the fatal hit (bypassed by mist)
    if (this.companion.active && !options?.ignoreCompanion) {
      this.companion.active = false;
      this.companion.charges = 0;
      this.player.invulnTimer = 1.65;
      this.screenShake = 7;
      const px = this.player.x + this.player.size / 2;
      const py = this.player.y + this.player.size / 2;
      this.rings.push({ x: px, y: py, radius: 16, maxRadius: 190, color: '#7dd3fc', life: 0.55, maxLife: 0.55 });
      this.spawnParticles(px, py, '#38bdf8', 24, 185);
      this.spawnParticles(px, py, '#fde047', 16, 150);
      for (const e of this.enemies) {
        const ex = e.x + e.size / 2;
        const ey = e.y + e.size / 2;
        if (Math.hypot(ex - px, ey - py) <= 185) {
          e.frozenTimer = Math.max(e.frozenTimer, 1.9);
        }
      }
      this.floatingTexts.push({
        x: px,
        y: py - 24,
        text: 'Sauvé par la bulle !',
        color: '#7dd3fc',
        life: 1.5,
        maxLife: 1.5,
      });
      this.audio.playCompanionSave();
      this.emitHud();
      return;
    }

    this.player.hp -= 1;
    this.levelDamageTaken += 1;
    this.comboCount = 0;
    this.comboTimer = 0;
    updateSave((s) => {
      s.stats.noDamageStreak = 0;
    });
    this.player.invulnTimer = 1.35;
    this.screenShake = 8;
    this.audio.play('hit');
    this.spawnParticles(this.player.x + this.player.size / 2, this.player.y + this.player.size / 2, '#f87171', 12, 140);

    if (this.player.hp <= 0) {
      this.beginPlayerDeath();
    } else {
      this.syncMusic();
    }
  }

  private addScore(points: number) {
    const modeMult = this.gameMode === 'timed' ? 1.3 : this.gameMode === 'echo' ? 1.25 : 1;
    const comboMult = this.getComboMultiplier();
    const finalPoints = Math.round(points * modeMult * comboMult);
    this.score += finalPoints;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      updateSave((s) => {
        if (this.bestScore > (s.bestScores[this.gameMode] ?? 0)) {
          s.bestScores[this.gameMode] = this.bestScore;
        }
        if (this.bestScore > s.stats.bestScoreOverall) {
          s.stats.bestScoreOverall = this.bestScore;
        }
      });
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number) {
    const q = this.getEffectiveQuality();
    const scaledCount = q === 'low' ? Math.max(2, Math.round(count * 0.45)) : q === 'balanced' ? Math.max(3, Math.round(count * 0.8)) : count;
    const cap = q === 'low' ? 75 : q === 'balanced' ? 160 : 280;
    if (this.particles.length >= cap) return;
    const finalCount = Math.min(scaledCount, cap - this.particles.length);
    for (let i = 0; i < finalCount; i++) {
      const angle = (Math.PI * 2 * i) / Math.max(1, finalCount) + (Math.random() - 0.5) * 0.5;
      const spd = maxSpeed * (0.4 + Math.random() * 0.7);
      const maxLife = 0.28 + Math.random() * 0.3;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 2 + Math.random() * 3,
        color,
        life: maxLife,
        maxLife,
      });
    }
  }

  private render() {
    const ctx = this.ctx;
    const theme = this.getEffectiveTheme();
    const heroDecor = this.activeHeroDecor;
    const useHeroDecor = this.environmentMode === 'auto' && this.gameMode !== 'arena';
    const decorIntensity = Math.min(1, 0.65 + (this.currentLevelSpec.indexInChapter - 1) * 0.08);
    const biome = useHeroDecor
      ? decorToBiomeTint(heroDecor)
      : theme === 'classic'
        ? BIOMES[(this.level - 1) % BIOMES.length]
        : THEME_BIOMES[theme];
    const useHorrorTex = useHeroDecor
      ? heroDecor.useHorrorTexture
      : theme === 'horror' || theme === 'magma' || theme === 'astral';
    const activeFloorImg = useHorrorTex ? (this.horrorFloorImg ?? this.floorImg) : this.floorImg;
    const activeWallImg = useHorrorTex ? (this.horrorWallImg ?? this.wallImg) : this.wallImg;

    ctx.fillStyle = `rgb(${biome.fogColor})`;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shakeMag = this.reducedMotion ? 0 : this.screenShake;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 1.4 : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 1.4 : 0;
    const camX = Math.round(this.camera.x + shakeX);
    const camY = Math.round(this.camera.y + shakeY);

    ctx.save();
    if (this.portalExitTimer > 0 && !this.reducedMotion) {
      const t = 1 - this.portalExitTimer / this.portalExitDuration;
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const zoom = 1 + eased * 0.28;
      ctx.translate(this.viewW / 2, this.viewH / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-this.viewW / 2, -this.viewH / 2);
    } else if (this.playerDeathTimer > 0 && !this.reducedMotion) {
      const t = 1 - this.playerDeathTimer / this.playerDeathDuration;
      const eased = 1 - Math.pow(1 - t, 3);
      const zoom = 1 + eased * 0.16;
      ctx.translate(this.viewW / 2, this.viewH / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-this.viewW / 2, -this.viewH / 2);
    }
    ctx.translate(-camX, -camY);

    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const endCol = Math.min(this.maze.cols - 1, Math.ceil((camX + this.viewW) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
    const endRow = Math.min(this.maze.rows - 1, Math.ceil((camY + this.viewH) / TILE_SIZE) + 1);

    // 1. Floor tiles
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        if (this.maze.grid[r][c] === 1) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        if (activeFloorImg) {
          ctx.drawImage(activeFloorImg, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = biome.floorOverlay;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#1b2230' : '#171d29';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        if (useHeroDecor) {
          this.drawHeroDecorFloorTile(ctx, heroDecor, x, y, r, c, this.tileHash(r, c));
        }
      }
    }

    // 2. Walls with brick texture, bevel depth & distinct per-hero procedural architecture
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        if (this.maze.grid[r][c] !== 1) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        if (activeWallImg) {
          ctx.drawImage(activeWallImg, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = biome.wallOverlay;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        if (useHeroDecor) {
          this.drawHeroDecorWallTile(ctx, heroDecor, x, y, r, c, this.tileHash(r, c), decorIntensity);
        } else {
          ctx.fillStyle = biome.wallCap;
          ctx.globalAlpha = 0.25 + decorIntensity * 0.1;
          ctx.fillRect(x, y, TILE_SIZE, 4);
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);
        }
      }
    }

    // 2b. Progressive chapter-matched environmental decor (scaled cleanly by level index inside chapter)
    const lightPockets: Array<{ x: number; y: number; radius: number; seed: number }> = [];
    const creepyEyeTiles: Array<{ x: number; y: number; seed: number }> = [];
    const maxClassicTorchMod = Math.round(11 + decorIntensity * 5);
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const seed = this.tileHash(r, c);
        const mod = seed % 100;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;

        if (this.maze.grid[r][c] === 0) {
          const nearWallUp = r > 0 && this.maze.grid[r - 1][c] === 1;
          const nearWallDown = r < this.maze.rows - 1 && this.maze.grid[r + 1][c] === 1;
          const nearWallLeft = c > 0 && this.maze.grid[r][c - 1] === 1;
          const nearWallRight = c < this.maze.cols - 1 && this.maze.grid[r][c + 1] === 1;

          if (theme === 'classic') {
            // Enriched Sanctuaire de Pierre: weathered cracks, flagstone accents & warm wall sconces
            if (mod < Math.round(9 * decorIntensity)) {
              ctx.fillStyle = 'rgba(226, 232, 240, 0.06)';
              ctx.fillRect(x + 6 + (seed % 10), y + 8 + ((seed >>> 3) % 10), 14, 10);
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(x + 8, y + 18 + (seed % 14));
              ctx.lineTo(x + 22, y + 24 + ((seed >>> 2) % 10));
              ctx.stroke();
            }
            if ((nearWallUp || nearWallLeft || nearWallRight) && mod >= 12 && mod < maxClassicTorchMod) {
              const cx = nearWallLeft ? x + 9 : nearWallRight ? x + TILE_SIZE - 9 : x + 16 + (seed % (TILE_SIZE - 32));
              const cy = nearWallUp ? y + 9 : y + 16 + ((seed >>> 4) % (TILE_SIZE - 32));
              this.drawHorrorCandle(ctx, cx, cy, seed);
              lightPockets.push({ x: cx, y: cy, radius: 52, seed });
            }
          } else if (theme === 'horror') {
            if (mod < Math.round(13 * decorIntensity)) {
              this.drawFloorStainAndCracks(ctx, x, y, seed);
            } else if (mod < Math.round(24 * decorIntensity)) {
              this.drawClawMarks(ctx, x, y, seed);
            }
            if (nearWallUp && nearWallLeft && (seed % 7 < 4)) this.drawCobweb(ctx, x, y, 'tl');
            if (nearWallUp && nearWallRight && ((seed >>> 3) % 7 < 4)) this.drawCobweb(ctx, x + TILE_SIZE, y, 'tr');
            if (nearWallDown && nearWallLeft && ((seed >>> 5) % 7 < 4)) this.drawCobweb(ctx, x, y + TILE_SIZE, 'bl');
            if (nearWallDown && nearWallRight && ((seed >>> 7) % 7 < 4)) this.drawCobweb(ctx, x + TILE_SIZE, y + TILE_SIZE, 'br');
            if (mod >= 24 && mod < 32 && (r !== 1 || c !== 1)) this.drawSkullProp(ctx, x, y, seed);
            if ((nearWallUp || nearWallLeft || nearWallRight) && mod >= 32 && mod < 38) {
              const cx = nearWallLeft ? x + 10 : nearWallRight ? x + TILE_SIZE - 10 : x + 12 + (seed % (TILE_SIZE - 24));
              const cy = nearWallUp ? y + 10 : y + 12 + ((seed >>> 4) % (TILE_SIZE - 24));
              this.drawHorrorCandle(ctx, cx, cy, seed);
              lightPockets.push({ x: cx, y: cy, radius: 56, seed });
            }
          } else if (theme === 'ice') {
            if (mod < Math.round(18 * decorIntensity)) this.drawIcePatch(ctx, x, y, seed);
            if (nearWallUp && nearWallLeft && (seed % 5 < 3)) this.drawFrostCorner(ctx, x, y, 'tl');
            if (nearWallUp && nearWallRight && ((seed >>> 3) % 5 < 3)) this.drawFrostCorner(ctx, x + TILE_SIZE, y, 'tr');
            if (nearWallDown && nearWallLeft && ((seed >>> 5) % 5 < 3)) this.drawFrostCorner(ctx, x, y + TILE_SIZE, 'bl');
            if (nearWallDown && nearWallRight && ((seed >>> 7) % 5 < 3)) this.drawFrostCorner(ctx, x + TILE_SIZE, y + TILE_SIZE, 'br');
            if ((nearWallUp || nearWallLeft || nearWallRight) && mod >= 20 && mod < 28) {
              const cx = nearWallLeft ? x + 9 : nearWallRight ? x + TILE_SIZE - 9 : x + 14 + (seed % (TILE_SIZE - 28));
              const cy = nearWallUp ? y + 9 : y + 14 + ((seed >>> 4) % (TILE_SIZE - 28));
              this.drawIceCrystal(ctx, cx, cy, seed);
              lightPockets.push({ x: cx, y: cy, radius: 48, seed });
            }
          } else if (theme === 'magma') {
            if (mod < Math.round(20 * decorIntensity)) {
              this.drawLavaCrack(ctx, x, y, seed);
              if (mod < 8) lightPockets.push({ x: x + TILE_SIZE / 2, y: y + TILE_SIZE / 2, radius: 58, seed });
            }
          } else if (theme === 'emerald') {
            if (mod < Math.round(18 * decorIntensity)) this.drawMossPatch(ctx, x, y, seed);
            if (nearWallUp && (seed % 4 === 0)) this.drawVineEdge(ctx, x, y, seed);
            if (mod >= 22 && mod < 29) {
              const gx = x + 14 + (seed % (TILE_SIZE - 28));
              const gy = y + 14 + ((seed >>> 5) % (TILE_SIZE - 28));
              this.drawEmeraldRune(ctx, gx, gy, seed);
              lightPockets.push({ x: gx, y: gy, radius: 46, seed });
            }
          }
        } else {
          if (theme === 'classic' && mod < 9) {
            // Subtle chiseled stone cornice on sanctuary walls
            ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
            ctx.fillRect(x + 8, y + 6, TILE_SIZE - 16, 2);
          } else if (theme === 'horror') {
            if (mod < 14) this.drawWallChains(ctx, x, y, seed);
            const isBorder = r === 0 || c === 0 || r === this.maze.rows - 1 || c === this.maze.cols - 1;
            if (!isBorder && mod >= 84 && mod < 91) {
              creepyEyeTiles.push({ x: x + TILE_SIZE / 2, y: y + TILE_SIZE / 2, seed });
            }
          } else if (theme === 'ice' && mod < 16) {
            this.drawIceWallGlint(ctx, x, y, seed);
          } else if (theme === 'magma' && mod < 16) {
            this.drawLavaWallVein(ctx, x, y, seed);
          } else if (theme === 'emerald' && mod < 18) {
            this.drawMossWallOverhang(ctx, x, y, seed);
          }
        }
      }
    }

    // 3. Carved outer-wall exit doorway — ALWAYS synced with real isExitUnlocked() objective state!
    const portalUnlocked = this.isExitUnlocked();
    const ex = this.maze.exitRect;
    const openT = Math.max(0, Math.min(1, this.doorOpenProgress));
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 4.5);
    const doorMidY = ex.y + ex.h / 2;

    // Stone threshold porch extending into the open chamber in front of the outer wall
    ctx.save();
    ctx.fillStyle = '#242934';
    ctx.fillRect(ex.x - 16, ex.y - 4, 18, ex.h + 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(ex.x - 16, ex.y - 4, 3, ex.h + 8);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex.x - 16, doorMidY);
    ctx.lineTo(ex.x + 2, doorMidY);
    ctx.stroke();

    // Volumetric light spill pouring out into the corridor when unlocked (warm amber glow peek when locked)
    const spillGrad = ctx.createLinearGradient(ex.x + 4, doorMidY, ex.x - (portalUnlocked ? 110 : 42), doorMidY);
    if (portalUnlocked) {
      spillGrad.addColorStop(0, `rgba(16, 185, 129, ${0.42 + pulse * 0.16})`);
      spillGrad.addColorStop(0.55, `rgba(52, 211, 153, ${0.14 + pulse * 0.08})`);
      spillGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
    } else {
      spillGrad.addColorStop(0, `rgba(245, 158, 11, ${0.18 + pulse * 0.06})`);
      spillGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = spillGrad;
    ctx.beginPath();
    ctx.moveTo(ex.x + 4, ex.y + 4);
    ctx.lineTo(ex.x - (portalUnlocked ? 105 : 40), ex.y - (portalUnlocked ? 24 : 6));
    ctx.lineTo(ex.x - (portalUnlocked ? 105 : 40), ex.y + ex.h + (portalUnlocked ? 24 : 6));
    ctx.lineTo(ex.x + 4, ex.y + ex.h - 4);
    ctx.closePath();
    ctx.fill();

    // Deep recessed outer passage behind the doorway (replaces any wall look completely)
    const recessGrad = ctx.createLinearGradient(ex.x, doorMidY, ex.x + ex.w, doorMidY);
    if (portalUnlocked) {
      recessGrad.addColorStop(0, '#042f2e');
      recessGrad.addColorStop(0.42, '#059669');
      recessGrad.addColorStop(0.78, '#6ee7b7');
      recessGrad.addColorStop(1, '#fef3c7');
    } else {
      recessGrad.addColorStop(0, '#05070b');
      recessGrad.addColorStop(0.6, '#0f172a');
      recessGrad.addColorStop(1, '#020408');
    }
    ctx.fillStyle = recessGrad;
    ctx.fillRect(ex.x, ex.y + 6, ex.w, ex.h - 12);

    // Animated radiant portal energy rings & escaping light rays when unlocked
    if (openT > 0.05) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(ex.x + 2, ex.y + 8, ex.w - 2, ex.h - 16);
      ctx.clip();
      ctx.globalAlpha = openT;
      for (let i = 0; i < 3; i++) {
        const wave = (this.runTime * 1.4 + i * 0.33) % 1;
        const rx = ex.x + ex.w * (0.95 - wave * 0.85);
        ctx.strokeStyle = `rgba(236, 253, 245, ${(1 - wave) * 0.6})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(rx, doorMidY, 6 + wave * 8, 16 + wave * 24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle floating sparkles exiting the open door
      for (let i = 0; i < 6; i++) {
        const spT = (this.runTime * 0.9 + i * 0.17) % 1;
        const sx = ex.x + ex.w * (0.9 - spT * 1.15);
        const sy = doorMidY + Math.sin(this.runTime * 3 + i * 2.1) * (ex.h * 0.28);
        ctx.fillStyle = `rgba(254, 243, 199, ${(1 - spT) * 0.85})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8 + (1 - spT) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Hinged double oak-and-iron castle doors swinging cleanly into the top/bottom jambs
    const leafSpan = (ex.h - 16) / 2;
    const closedThickness = 11;
    const drawLeaf = (isTop: boolean) => {
      const hingeY = isTop ? ex.y + 8 : ex.y + ex.h - 8;
      const dir = isTop ? 1 : -1;
      const angle = dir * openT * -1.42; // swing cleanly open outward into recess
      ctx.save();
      ctx.translate(ex.x + 8, hingeY);
      ctx.rotate(angle);
      const yStart = isTop ? 0 : -leafSpan;
      // Rich dark oak door slab
      const woodGrad = ctx.createLinearGradient(0, yStart, closedThickness, yStart);
      woodGrad.addColorStop(0, '#5b3416');
      woodGrad.addColorStop(0.55, '#784421');
      woodGrad.addColorStop(1, '#3f220d');
      ctx.fillStyle = woodGrad;
      ctx.fillRect(-3, yStart, closedThickness, leafSpan);

      // Door plank bevel line
      ctx.strokeStyle = 'rgba(20, 10, 4, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3, yStart, closedThickness, leafSpan);

      // Forged iron reinforcement straps & rivets
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-3, yStart + leafSpan * 0.22, closedThickness, 4);
      ctx.fillRect(-3, yStart + leafSpan * 0.7, closedThickness, 4);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, yStart + leafSpan * 0.22 + 1, 2, 2);
      ctx.fillRect(4, yStart + leafSpan * 0.7 + 1, 2, 2);

      // Brass ring handle near center seam
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      const handleY = isTop ? leafSpan - 7 : -leafSpan + 7;
      ctx.beginPath();
      ctx.arc(-1, handleY, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };
    drawLeaf(true);
    drawLeaf(false);

    // Glowing arcane lock seal across the closed doors (fades away cleanly as they unlock)
    if (openT < 0.85) {
      const lockAlpha = Math.max(0, 1 - openT * 1.4);
      ctx.save();
      ctx.globalAlpha = lockAlpha;
      // Glowing seam slit
      ctx.fillStyle = `rgba(245, 158, 11, ${0.45 + pulse * 0.35})`;
      ctx.fillRect(ex.x + 11, ex.y + 8, 2.5, ex.h - 16);
      // Heavy iron padlock medallion at center
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex.x + 10, doorMidY, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Keyhole glyph
      ctx.fillStyle = '#fcd34d';
      ctx.beginPath();
      ctx.arc(ex.x + 10, doorMidY - 1.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(ex.x + 8.6, doorMidY, 2.8, 4.5);
      ctx.restore();
    }

    // Environment-matched stone jambs & trim framing the outer-wall opening
    const stoneBase = useHeroDecor
      ? heroDecor.stoneBase
      : theme === 'ice' ? '#38bdf8' : theme === 'magma' ? '#7c2d12' : theme === 'emerald' ? '#065f46' : theme === 'horror' ? '#3f1d38' : theme === 'cyber' ? '#0891b2' : theme === 'astral' ? '#7e22ce' : '#475569';
    const stoneDark = useHeroDecor
      ? heroDecor.stoneDark
      : theme === 'ice' ? '#0c4a6e' : theme === 'magma' ? '#431407' : theme === 'emerald' ? '#022c22' : theme === 'horror' ? '#1e0b1b' : theme === 'cyber' ? '#082f49' : theme === 'astral' ? '#2e1065' : '#1e293b';
    const stoneTrim = portalUnlocked
      ? '#34d399'
      : useHeroDecor
        ? heroDecor.stoneTrim
        : theme === 'ice' ? '#7dd3fc' : theme === 'magma' ? '#fb923c' : theme === 'horror' ? '#c084fc' : theme === 'cyber' ? '#67e8f9' : theme === 'astral' ? '#f0abfc' : '#f59e0b';
    // Top stone jamb block
    ctx.fillStyle = stoneBase;
    ctx.fillRect(ex.x - 4, ex.y - 4, ex.w + 4, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(ex.x - 4, ex.y - 4, ex.w + 4, 3);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(ex.x - 4, ex.y + 5, ex.w + 4, 3);
    // Bottom stone jamb block
    ctx.fillStyle = stoneBase;
    ctx.fillRect(ex.x - 4, ex.y + ex.h - 8, ex.w + 4, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(ex.x - 4, ex.y + ex.h - 8, ex.w + 4, 3);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(ex.x - 4, ex.y + ex.h + 1, ex.w + 4, 3);
    // Vertical bevel trim pillars facing inside the maze
    ctx.fillStyle = stoneTrim;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(ex.x - 4, ex.y + 6, 3, ex.h - 12);
    ctx.globalAlpha = 1;

    // Keystone sconces (top & bottom torchlights framing the exit door!)
    const drawSconce = (sy: number) => {
      const sg = ctx.createRadialGradient(ex.x - 2, sy, 1, ex.x - 2, sy, 14 + pulse * 3);
      sg.addColorStop(0, portalUnlocked ? 'rgba(110, 231, 183, 0.95)' : 'rgba(253, 224, 71, 0.95)');
      sg.addColorStop(0.5, portalUnlocked ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.35)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(ex.x - 2, sy, 14 + pulse * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(ex.x - 2, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    };
    drawSconce(ex.y + 2);
    drawSconce(ex.y + ex.h - 2);

    // Subtle crisp slate crest above the doorway synced with current mode & objective
    let labelText: string;
    if (this.gameMode === 'arena') {
      labelText = 'ARÈNE';
    } else if (portalUnlocked) {
      labelText = 'SORTIE →';
    } else if (this.keysCollected < this.keysTotal) {
      labelText = `🔑 ${this.keysCollected}/${this.keysTotal}`;
    } else if (this.currentLevelSpec.objective === 'bubbles') {
      labelText = `◎ ${this.bubblesCollected}/${this.bubblesQuota}`;
    } else if (this.currentLevelSpec.objective === 'purge') {
      labelText = `⚔ ${this.levelEnemiesKilled}/${this.purgeTarget}`;
    } else {
      labelText = `🔑 ${this.keysCollected}/${this.keysTotal}`;
    }
    ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
    const labelW = ctx.measureText(labelText).width + 12;
    const labelX = ex.x + ex.w / 2 - labelW / 2 - 4;
    const labelY = ex.y - 22;
    ctx.fillStyle = portalUnlocked ? 'rgba(6, 78, 59, 0.92)' : 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(labelX, labelY, labelW, 15);
    ctx.strokeStyle = stoneTrim;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(labelX, labelY, labelW, 15);
    ctx.fillStyle = portalUnlocked ? '#f8fafc' : '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, labelX + labelW / 2, labelY + 7.5);
    ctx.restore();

    // 4. Bubbles centered in tiles with glossy highlight (Golden Key-Fragment bubbles blink warmly near hero!)
    const pCxBubble = this.player.x + this.player.size / 2;
    const pCyBubble = this.player.y + this.player.size / 2;
    for (const b of this.bubbles) {
      if (b.x < camX - 50 || b.x > camX + this.viewW + 50 || b.y < camY - 50 || b.y > camY + this.viewH + 50) {
        continue;
      }
      const meta = BUBBLE_META[b.type];
      if (b.type === 'cle') {
        const dist = Math.hypot(b.x - pCxBubble, b.y - pCyBubble);
        const near = dist <= 264;
        const blinkSpeed = near ? 12 : 4.2;
        const blink = 0.5 + 0.5 * Math.sin(this.runTime * blinkSpeed + b.phase);
        const haloR = b.radius + (near ? 14 + blink * 9 : 9 + blink * 3);
        const g = ctx.createRadialGradient(b.x, b.y, b.radius * 0.15, b.x, b.y, haloR);
        g.addColorStop(0, `rgba(254, 240, 138, ${near ? 0.65 + blink * 0.3 : 0.48 + blink * 0.2})`);
        g.addColorStop(0.55, `rgba(250, 204, 21, ${near ? 0.35 + blink * 0.25 : 0.24})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Sparkling ring when close
        if (near) {
          ctx.save();
          ctx.strokeStyle = `rgba(254, 240, 138, ${0.35 + blink * 0.65})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius + 5 + blink * 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Translucent golden crystal bubble shell
        ctx.fillStyle = `rgba(250, 204, 21, ${0.34 + blink * 0.22})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = near && blink > 0.55 ? '#fef9c3' : '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glossy specular highlight
        ctx.fillStyle = 'rgba(255,255,255,0.58)';
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.32, b.y - b.radius * 0.34, b.radius * 0.24, 0, Math.PI * 2);
        ctx.fill();

        // Crisp mini golden key drawn right inside the bubble
        this.drawKeyIcon(ctx, b.x, b.y, 1.05, near && blink > 0.55 ? '#fef9c3' : '#facc15', '#713f12');
        continue;
      }

      if (b.goldRain) {
        const gPulse = 0.5 + 0.5 * Math.sin(this.runTime * 8 + b.phase);
        const halo = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.radius + 10 + gPulse * 5);
        halo.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
        halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 10 + gPulse * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.32, b.radius * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
      } else {
        const haloR = b.radius + 7 + Math.sin(b.phase * 1.4) * 2;
        const g = ctx.createRadialGradient(b.x, b.y, b.radius * 0.2, b.x, b.y, haloR);
        g.addColorStop(0, meta.glow);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = meta.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.32, b.radius * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      }
      ctx.lineWidth = this.highContrastMode ? 2.4 : 1.2;
      if (this.highContrastMode && !b.goldRain) {
        ctx.save();
        ctx.strokeStyle = '#020617';
        ctx.fillStyle = meta.color;
        const hr = b.radius + 1.5;
        ctx.beginPath();
        if (b.type === 'bonus') {
          ctx.moveTo(b.x, b.y - hr * 1.15);
          ctx.lineTo(b.x + hr * 1.05, b.y + hr * 0.9);
          ctx.lineTo(b.x - hr * 1.05, b.y + hr * 0.9);
          ctx.closePath();
        } else if (b.type === 'malus') {
          ctx.moveTo(b.x - hr * 1.05, b.y - hr * 0.9);
          ctx.lineTo(b.x + hr * 1.05, b.y - hr * 0.9);
          ctx.lineTo(b.x, b.y + hr * 1.15);
          ctx.closePath();
        } else if (b.type === 'lumiere') {
          ctx.moveTo(b.x, b.y - hr * 1.18);
          ctx.lineTo(b.x + hr * 1.18, b.y);
          ctx.lineTo(b.x, b.y + hr * 1.18);
          ctx.lineTo(b.x - hr * 1.18, b.y);
          ctx.closePath();
        } else if (b.type === 'gel') {
          for (let k = 0; k < 6; k++) {
            const ang = (k * Math.PI) / 3 - Math.PI / 6;
            const px = b.x + Math.cos(ang) * hr * 1.1;
            const py = b.y + Math.sin(ang) * hr * 1.1;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else {
          ctx.arc(b.x, b.y, hr, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (b.goldRain) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#713f12';
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('★', b.x, b.y + 0.5);
      } else if (b.type !== 'point') {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = this.highContrastMode ? '#020617' : '#0f172a';
        ctx.font = `${this.highContrastMode ? '800 12px' : '700 11px'} "Plus Jakarta Sans", sans-serif`;
        const glyph =
          b.type === 'bonus'
            ? '▲'
            : b.type === 'malus'
              ? '!'
              : b.type === 'lumiere'
                ? '◆'
                : b.type === 'piege'
                  ? '✕'
                  : '❄';
        const fallbackGlyph =
          b.type === 'bonus'
            ? '»'
            : b.type === 'malus'
              ? '!'
              : b.type === 'lumiere'
                ? '☀'
                : b.type === 'piege'
                  ? '◎'
                  : '*';
        ctx.fillText(this.highContrastMode ? glyph : fallbackGlyph, b.x, b.y + 0.5);
      }
    }

    // 4b. Placed trap bubbles on the floor
    for (const tr of this.traps) {
      const r = tr.radius + Math.sin(tr.pulse) * 2.5;
      ctx.save();
      ctx.fillStyle = this.highContrastMode ? 'rgba(232, 121, 249, 0.34)' : 'rgba(232, 121, 249, 0.22)';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.highContrastMode ? '#f5d0fe' : 'rgba(232, 121, 249, 0.85)';
      ctx.lineWidth = this.highContrastMode ? 2.6 : 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (this.highContrastMode) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tr.x - 6, tr.y - 6);
        ctx.lineTo(tr.x + 6, tr.y + 6);
        ctx.moveTo(tr.x + 6, tr.y - 6);
        ctx.lineTo(tr.x - 6, tr.y + 6);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f5d0fe';
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Enemies & Portal Guardian boss
    for (const e of this.enemies) {
      const eCx = e.x + e.size / 2;
      const eCy = e.y + e.size / 2;
      const isBoss = e.archetype === 'guardian';
      const bossPalette = BOSS_VARIANT_COLORS[e.bossVariant ?? 'stone'];
      const ring =
        e.trappedTimer > 0
          ? '#e879f9'
          : e.frozenTimer > 0 || this.player.freezeTimer > 0
            ? '#67e8f9'
            : e.hitFlash > 0 || (isBoss && (e.bossTelegraphTimer ?? 0) > 0)
              ? '#ffffff'
              : isBoss
                ? bossPalette.ring
                : e.archetype === 'shooter'
                  ? '#f43f5e'
                  : '#fb923c';

      if (isBoss || this.activeEvent?.id === 'guardian_frenzy') {
        const frenzy = this.activeEvent?.id === 'guardian_frenzy';
        const aura = ctx.createRadialGradient(eCx, eCy, e.size * 0.2, eCx, eCy, e.size * 0.95);
        aura.addColorStop(0, frenzy ? 'rgba(244, 63, 94, 0.45)' : bossPalette.aura);
        aura.addColorStop(1, frenzy ? 'rgba(244, 63, 94, 0)' : 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(eCx, eCy, e.size * 0.95, 0, Math.PI * 2);
        ctx.fill();
      }

      this.drawToken(e.imageKey, eCx, eCy, e.size / 2, ring, e.state === 'chase' || isBoss ? 0.98 : 0.76);

      // Distinct hostile silhouette overlay so enemies read instantly against friendly heroes
      ctx.save();
      ctx.fillStyle = isBoss ? 'rgba(20, 8, 18, 0.36)' : 'rgba(69, 10, 10, 0.34)';
      ctx.beginPath();
      ctx.arc(eCx, eCy, e.size / 2, 0, Math.PI * 2);
      ctx.fill();
      if (isBoss) {
        // Jagged crown spikes around Guardian boss
        ctx.strokeStyle = bossPalette.ring;
        ctx.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const ang = this.runTime * 0.8 + (k * Math.PI * 2) / 6;
          ctx.beginPath();
          ctx.moveTo(eCx + Math.cos(ang) * (e.size * 0.48), eCy + Math.sin(ang) * (e.size * 0.48));
          ctx.lineTo(eCx + Math.cos(ang) * (e.size * 0.66), eCy + Math.sin(ang) * (e.size * 0.66));
          ctx.stroke();
        }
      } else if (e.archetype === 'shooter') {
        // Crimson diamond badge for ranged enemies
        ctx.fillStyle = '#f43f5e';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(eCx + e.size * 0.38, eCy + e.size * 0.16);
        ctx.lineTo(eCx + e.size * 0.56, eCy + e.size * 0.34);
        ctx.lineTo(eCx + e.size * 0.38, eCy + e.size * 0.52);
        ctx.lineTo(eCx + e.size * 0.2, eCy + e.size * 0.34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Hostile jagged corner horns for scout enemies
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.moveTo(eCx - e.size * 0.36, eCy - e.size * 0.28);
        ctx.lineTo(eCx - e.size * 0.48, eCy - e.size * 0.52);
        ctx.lineTo(eCx - e.size * 0.18, eCy - e.size * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(eCx + e.size * 0.36, eCy - e.size * 0.28);
        ctx.lineTo(eCx + e.size * 0.48, eCy - e.size * 0.52);
        ctx.lineTo(eCx + e.size * 0.18, eCy - e.size * 0.4);
        ctx.closePath();
        ctx.fill();
      }
      if (this.highContrastMode) {
        ctx.strokeStyle = isBoss ? '#fde047' : e.archetype === 'shooter' ? '#fda4af' : '#fdba74';
        ctx.lineWidth = isBoss ? 3.2 : 2.6;
        ctx.beginPath();
        if (isBoss) {
          for (let k = 0; k < 6; k++) {
            const ang = (k * Math.PI) / 3;
            const px = eCx + Math.cos(ang) * (e.size * 0.56);
            const py = eCy + Math.sin(ang) * (e.size * 0.56);
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        } else if (e.archetype === 'shooter') {
          const r = e.size * 0.58;
          ctx.moveTo(eCx, eCy - r);
          ctx.lineTo(eCx + r, eCy);
          ctx.lineTo(eCx, eCy + r);
          ctx.lineTo(eCx - r, eCy);
          ctx.closePath();
        } else {
          const r = e.size * 0.58;
          ctx.moveTo(eCx, eCy - r);
          ctx.lineTo(eCx + r * 0.95, eCy + r * 0.8);
          ctx.lineTo(eCx - r * 0.95, eCy + r * 0.8);
          ctx.closePath();
        }
        ctx.stroke();
      }
      ctx.restore();

      // Bubble cage when trapped
      if (e.trappedTimer > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(232, 121, 249, 0.28)';
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(eCx, eCy, e.size * 0.66, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // HP bar (always visible for Guardian boss)
      if (isBoss || e.hp < e.maxHp) {
        const bw = isBoss ? 52 : 28;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(eCx - bw / 2, e.y - (isBoss ? 12 : 9), bw, isBoss ? 5 : 4);
        ctx.fillStyle = isBoss ? bossPalette.bar : '#f43f5e';
        ctx.fillRect(eCx - bw / 2, e.y - (isBoss ? 12 : 9), bw * (e.hp / e.maxHp), isBoss ? 5 : 4);
        if (isBoss) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fde68a';
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          const bLabel = e.bossName ?? 'Gardien';
          ctx.fillText(e.carriesKey ? `${bLabel} 🔑` : bLabel, eCx, e.y - 20);
        }
      }

      if (!isBoss && e.state === 'chase' && e.frozenTimer <= 0 && e.trappedTimer <= 0 && this.player.freezeTimer <= 0) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('!', eCx, e.y - 14);
      }
    }

    // 6. Player token (blinks during invulnerability) + evolution aura + rechargeable shield halo
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const profile = this.getActiveProfile();
    const evoStage = profile.evolutionStage;
    const blinking = this.player.invulnTimer > 0 && Math.floor(this.player.invulnTimer * 14) % 2 === 0;
    if (!blinking) {
      // Danger sense indicator ring for evolved heroes when enemies approach
      if (profile.dangerSenseRadius > 0) {
        const threatNear = this.enemies.some(
          (e) => Math.hypot(e.x + e.size / 2 - pCx, e.y + e.size / 2 - pCy) <= profile.dangerSenseRadius,
        );
        if (threatNear) {
          const warnPulse = 0.5 + 0.5 * Math.sin(this.runTime * 8);
          ctx.save();
          ctx.strokeStyle = `rgba(251, 113, 133, ${0.28 + warnPulse * 0.34})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(pCx, pCy, this.player.size / 2 + 15 + warnPulse * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // Dramatic layered evolution aura (Stage 2: elemental crest | Stage 3: volumetric light column, dual rings & 4 orbiting crystals)
      if (evoStage >= 2) {
        const ePulse = 0.5 + 0.5 * Math.sin(this.runTime * 4.2);
        const auraR = this.player.size * (evoStage === 3 ? 1.48 : 1.08) + ePulse * 4;
        const evoGlow = ctx.createRadialGradient(pCx, pCy, 4, pCx, pCy, auraR);
        evoGlow.addColorStop(0, evoStage === 3 ? 'rgba(254, 240, 138, 0.5)' : profile.auraColor);
        evoGlow.addColorStop(0.55, profile.auraColor);
        evoGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = evoGlow;
        ctx.beginPath();
        ctx.arc(pCx, pCy, auraR, 0, Math.PI * 2);
        ctx.fill();

        if (evoStage === 3) {
          // Subtle vertical radiant beam lifting Stage III hero out of the dark maze
          const beam = ctx.createLinearGradient(pCx, pCy + 20, pCx, pCy - 54);
          beam.addColorStop(0, 'rgba(253, 224, 71, 0.24)');
          beam.addColorStop(0.5, profile.auraColor);
          beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(pCx - 20, pCy + 16);
          ctx.lineTo(pCx - 30, pCy - 54);
          ctx.lineTo(pCx + 30, pCy - 54);
          ctx.lineTo(pCx + 20, pCy + 16);
          ctx.closePath();
          ctx.fill();
        }

        // Rotating ground arcane ring
        ctx.save();
        ctx.translate(pCx, pCy + 10);
        ctx.scale(1, 0.45);
        ctx.rotate(this.runTime * (evoStage === 3 ? 2.1 : 1.2));
        ctx.strokeStyle = evoStage === 3 ? 'rgba(253, 224, 71, 0.9)' : profile.accent;
        ctx.lineWidth = 2.4;
        ctx.setLineDash(evoStage === 3 ? [10, 5] : [6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, this.player.size / 2 + (evoStage === 3 ? 13 : 8), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (evoStage === 3) {
          for (let si = 0; si < 4; si++) {
            const ang = this.runTime * 2.6 + (si * Math.PI * 2) / 4;
            const sx = pCx + Math.cos(ang) * (this.player.size / 2 + 16);
            const sy = pCy - 4 + Math.sin(ang) * (this.player.size / 2 + 9);
            ctx.fillStyle = si % 2 === 0 ? '#fef08a' : profile.accent;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 4.5);
            ctx.lineTo(sx + 3.2, sy);
            ctx.lineTo(sx, sy + 4.5);
            ctx.lineTo(sx - 3.2, sy);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      if (this.player.shieldActive) {
        const sPulse = 0.5 + 0.5 * Math.sin(this.runTime * 4);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 + sPulse * 0.28})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pCx, pCy, this.player.size / 2 + (evoStage === 3 ? 16 : 9), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dash & Charge afterimage silhouettes
      for (const tr of this.dashTrail) {
        const tAlpha = Math.max(0, (tr.life / tr.maxLife) * 0.48);
        ctx.save();
        ctx.globalAlpha = tAlpha;
        ctx.fillStyle = tr.color;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, this.player.size * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this.drawEvolvedPlayerSprite(
        this.characterId,
        evoStage,
        pCx,
        pCy,
        this.player.size,
        evoStage === 3 ? '#fde047' : profile.accent,
        profile.auraColor,
      );

      // Subtle directional aim chevron
      const angle = Math.atan2(this.player.aimY, this.player.aimX);
      ctx.save();
      ctx.translate(pCx + Math.cos(angle) * 23, pCy + Math.sin(angle) * 23);
      ctx.rotate(angle);
      ctx.fillStyle = evoStage === 3 ? '#fef08a' : profile.accent;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 6b. Awakened expressive companion bubble (only visible after fusing 5 blue bubbles!)
    if (this.companion.active) {
      const cx = this.companion.x;
      const cy = this.companion.y;
      const cp = 0.5 + 0.5 * Math.sin(this.runTime * 6.5);
      const glowR = 22 + cp * 6 + this.companion.shootFlash * 10 + this.companion.birthFlash * 18;
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, glowR);
      glow.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
      glow.addColorStop(0.45, `${profile.accent}66`);
      glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Core orb
      const coreR = 9 + this.companion.shootFlash * 2 + this.companion.birthFlash * 4;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting golden energy ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.runTime * 2.2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, coreR + 4 + cp * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Tiny expressive glowing eyes glancing toward nearest enemy or corridor ahead
      const exOff = this.companion.lookX * 2.2;
      const eyOff = this.companion.lookY * 1.8;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - 2.6 + exOff, cy - 0.5 + eyOff, 1.5, 0, Math.PI * 2);
      ctx.arc(cx + 2.6 + exOff, cy - 0.5 + eyOff, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = profile.accent;
      ctx.beginPath();
      ctx.arc(cx - 2.4 + exOff, cy - 0.8 + eyOff, 0.7, 0, Math.PI * 2);
      ctx.arc(cx + 2.8 + exOff, cy - 0.8 + eyOff, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Projectiles — unique visual signature per hero
    for (const p of this.projectiles) {
      const angle = Math.atan2(p.vy, p.vx);
      const r = p.radius;

      if (p.owner === 'player' && p.heroStyle) {
        ctx.save();
        ctx.translate(p.x, p.y);
        switch (p.heroStyle) {
          case 'Archer': {
            // Emerald Robin Hood energy arrow with fletching & speed streak
            ctx.rotate(angle);
            ctx.globalAlpha = 0.4;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = r * 0.55;
            ctx.beginPath();
            ctx.moveTo(-r * 3.2, 0);
            ctx.lineTo(-r * 0.8, 0);
            ctx.stroke();
            ctx.globalAlpha = 1;
            // Shaft
            ctx.strokeStyle = '#a7f3d0';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(-r * 2.0, 0);
            ctx.lineTo(r * 1.1, 0);
            ctx.stroke();
            // Feathers
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(-r * 2.1, 0);
            ctx.lineTo(-r * 2.7, -r * 0.65);
            ctx.lineTo(-r * 1.5, -r * 0.15);
            ctx.lineTo(-r * 2.7, r * 0.65);
            ctx.closePath();
            ctx.fill();
            // Crystal arrowhead
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.moveTo(r * 2.2, 0);
            ctx.lineTo(r * 0.3, -r * 0.85);
            ctx.lineTo(r * 0.7, 0);
            ctx.lineTo(r * 0.3, r * 0.85);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(r * 1.8, 0);
            ctx.lineTo(r * 0.65, -r * 0.35);
            ctx.lineTo(r * 0.65, r * 0.35);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'Sorcier': {
            // Spinning purple shadow crescent dagger / shuriken
            ctx.rotate(this.runTime * 16 + angle);
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = '#7e22ce';
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = p.color;
            for (let b = 0; b < 3; b++) {
              ctx.save();
              ctx.rotate((b * Math.PI * 2) / 3);
              ctx.beginPath();
              ctx.moveTo(0, -r * 0.35);
              ctx.quadraticCurveTo(r * 1.5, -r * 0.9, r * 1.65, r * 0.35);
              ctx.quadraticCurveTo(r * 0.55, r * 0.05, 0, r * 0.35);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
            ctx.fillStyle = '#f5d0fe';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'Mercenaire': {
            // Blazing desert ember fireball with flickering corona
            ctx.rotate(angle);
            const flicker = 0.85 + Math.sin(this.runTime * 28 + p.x * 0.1) * 0.2;
            ctx.fillStyle = 'rgba(234, 88, 12, 0.45)';
            ctx.beginPath();
            ctx.ellipse(-r * 0.7, 0, r * 2.1 * flicker, r * 1.05, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.moveTo(r * 1.55, 0);
            ctx.quadraticCurveTo(r * 0.2, -r * 1.05, -r * 1.65 * flicker, 0);
            ctx.quadraticCurveTo(r * 0.2, r * 1.05, r * 1.55, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(r * 0.25, 0, r * 0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath();
            ctx.arc(r * 0.4, 0, r * 0.32, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'Sorciere': {
            // Rotating gothic moonlit amethyst star shard
            ctx.rotate(this.runTime * 9 + angle);
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = '#a78bfa';
            ctx.beginPath();
            ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            for (let k = 0; k < 8; k++) {
              const ang = (k * Math.PI) / 4;
              const rad = k % 2 === 0 ? r * 1.55 : r * 0.52;
              const vx = Math.cos(ang) * rad;
              const vy = Math.sin(ang) * rad;
              if (k === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#f5d0fe';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'Robot': {
            // Crisp futuristic cyan-white plasma laser capsule
            ctx.rotate(angle);
            ctx.fillStyle = 'rgba(34, 211, 238, 0.38)';
            ctx.beginPath();
            ctx.roundRect(-r * 2.5, -r * 0.72, r * 4.2, r * 1.44, r * 0.72);
            ctx.fill();
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.roundRect(-r * 2.0, -r * 0.44, r * 3.4, r * 0.88, r * 0.44);
            ctx.fill();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.roundRect(-r * 1.4, -r * 0.22, r * 2.4, r * 0.44, r * 0.22);
            ctx.fill();
            break;
          }
          case 'Chevalier': {
            // Royal sapphire-silver blade wave with golden cross gleam
            ctx.rotate(angle);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
            ctx.beginPath();
            ctx.arc(-r * 0.3, 0, r * 1.65, -Math.PI * 0.55, Math.PI * 0.55);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(-r * 0.45, 0, r * 1.35, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(r * 1.45, 0);
            ctx.lineTo(r * 0.55, -r * 0.42);
            ctx.lineTo(-r * 0.15, 0);
            ctx.lineTo(r * 0.55, r * 0.42);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'Magicienne': {
            // Iridescent fairy-tale soap bubble with pastel rim & double gleam
            const br = r * 1.28;
            const bGrad = ctx.createRadialGradient(-br * 0.3, -br * 0.3, br * 0.1, 0, 0, br);
            bGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
            bGrad.addColorStop(0.55, 'rgba(244, 114, 182, 0.42)');
            bGrad.addColorStop(1, 'rgba(192, 132, 252, 0.88)');
            ctx.fillStyle = bGrad;
            ctx.beginPath();
            ctx.arc(0, 0, br, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fde68a';
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.ellipse(-br * 0.36, -br * 0.36, br * 0.28, br * 0.16, -0.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(br * 0.35, br * 0.32, br * 0.14, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
        }
        ctx.restore();
      } else {
        // Enemy / companion projectile
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x - 1.5, p.y - 1.5, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7b. Shockwave rings from active hero abilities
    for (const rg of this.rings) {
      const progress = 1 - rg.life / rg.maxLife;
      const curR = rg.radius + (rg.maxRadius - rg.radius) * progress;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, curR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Particles
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 9. Floating text feedback
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#0b0e14';
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // 9b. Creeping dark mist wall in Timed mode
    if (this.gameMode === 'timed' && this.mistFrontX > 0) {
      const worldH = this.maze.rows * TILE_SIZE;
      const mistW = Math.min(this.mistFrontX, this.maze.cols * TILE_SIZE);
      const mGrad = ctx.createLinearGradient(mistW - 110, 0, mistW + 18, 0);
      mGrad.addColorStop(0, 'rgba(20, 4, 38, 0.94)');
      mGrad.addColorStop(0.75, 'rgba(67, 16, 110, 0.78)');
      mGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = mGrad;
      ctx.fillRect(0, 0, mistW + 18, worldH);

      ctx.save();
      ctx.strokeStyle = 'rgba(216, 180, 254, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let y = 0; y <= worldH; y += 22) {
        const waveX = mistW + Math.sin(y * 0.045 + this.runTime * 4.2) * 8;
        if (y === 0) ctx.moveTo(waveX, y);
        else ctx.lineTo(waveX, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 10. Cached radial torchlight darkness overlay (smooth 60 FPS)
    if (this.screen === 'PLAYING' || this.screen === 'PAUSED' || this.screen === 'LEVEL_COMPLETE' || this.screen === 'GAME_OVER') {
      const diff = DIFFICULTY_BY_ID[this.difficultyId];
      const lCtx = this.lightCtx;
      const lw = this.lightCanvas.width;
      const lh = this.lightCanvas.height;
      const scaleX = lw / this.viewW;
      const scaleY = lh / this.viewH;

      lCtx.globalCompositeOperation = 'source-over';
      lCtx.clearRect(0, 0, lw, lh);
      const darknessAlpha = this.gameMode === 'echo' ? 0.968 : diff.darknessAlpha;
      const effectiveDarkness = Math.max(0.18, Math.min(0.968, darknessAlpha / Math.max(0.7, this.mazeBrightness)));
      lCtx.fillStyle = `rgba(${biome.fogColor}, ${effectiveDarkness})`;
      lCtx.fillRect(0, 0, lw, lh);

      const flicker = Math.sin(this.runTime * 7.2) * 3.5 + Math.cos(this.runTime * 11.5) * 2;
      const pxScreen = (pCx - camX) * scaleX;
      const pyScreen = (pCy - camY) * scaleY;
      const rad = (this.getCurrentLightRadius() + flicker) * scaleX;

      lCtx.globalCompositeOperation = 'destination-out';
      const grad = lCtx.createRadialGradient(pxScreen, pyScreen, rad * 0.2, pxScreen, pyScreen, rad);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.82)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lCtx.fillStyle = grad;
      lCtx.beginPath();
      lCtx.arc(pxScreen, pyScreen, rad, 0, Math.PI * 2);
      lCtx.fill();

      // Awakened companion bubble casts its own bright scouting halo ahead through darkness
      if (this.companion.active) {
        const compScreenX = (this.companion.x - camX) * scaleX;
        const compScreenY = (this.companion.y - camY) * scaleY;
        const compRad = (96 + this.companion.birthFlash * 42) * scaleX;
        const cGrad = lCtx.createRadialGradient(compScreenX, compScreenY, compRad * 0.14, compScreenX, compScreenY, compRad);
        cGrad.addColorStop(0, 'rgba(0,0,0,0.96)');
        cGrad.addColorStop(0.6, 'rgba(0,0,0,0.55)');
        cGrad.addColorStop(1, 'rgba(0,0,0,0)');
        lCtx.fillStyle = cGrad;
        lCtx.beginPath();
        lCtx.arc(compScreenX, compScreenY, compRad, 0, Math.PI * 2);
        lCtx.fill();
      }

      // Carve expanding sonar wave bands through the darkness overlay
      for (const w of this.sonarWaves) {
        const wx = (w.x - camX) * scaleX;
        const wy = (w.y - camY) * scaleY;
        const wr = w.radius * scaleX;
        const alpha = Math.max(0, w.life / w.maxLife);
        const bandWidth = (w.isMini ? 22 : 44) * scaleX;
        lCtx.save();
        lCtx.strokeStyle = `rgba(0,0,0,${(w.isMini ? 0.65 : 0.92) * alpha})`;
        lCtx.lineWidth = bandWidth;
        lCtx.beginPath();
        lCtx.arc(wx, wy, wr, 0, Math.PI * 2);
        lCtx.stroke();
        lCtx.restore();
      }

      // Key-fragment bubbles glint softly through the darkness fog (brighter when close!)
      for (const b of this.bubbles) {
        if (b.type !== 'cle') continue;
        const bxScreen = (b.x - camX) * scaleX;
        const byScreen = (b.y - camY) * scaleY;
        const dist = Math.hypot(b.x - pCx, b.y - pCy);
        const near = dist <= 264;
        const pulse = 0.5 + 0.5 * Math.sin(this.runTime * (near ? 11 : 4) + b.phase);
        const kRad = (near ? 56 + pulse * 26 : 38 + pulse * 10) * scaleX;
        const kGrad = lCtx.createRadialGradient(bxScreen, byScreen, kRad * 0.1, bxScreen, byScreen, kRad);
        kGrad.addColorStop(0, `rgba(0,0,0,${near ? 0.92 : 0.72})`);
        kGrad.addColorStop(1, 'rgba(0,0,0,0)');
        lCtx.fillStyle = kGrad;
        lCtx.beginPath();
        lCtx.arc(bxScreen, byScreen, kRad, 0, Math.PI * 2);
        lCtx.fill();
      }

      // Soft atmospheric light pockets for themed props (skipped in Echo mode so sonar remains essential)
      if (this.gameMode !== 'echo' && lightPockets.length > 0) {
        for (const pck of lightPockets) {
          const cflicker = Math.sin(this.runTime * 7.8 + pck.seed) * 4;
          const cxScreen = (pck.x - camX) * scaleX;
          const cyScreen = (pck.y - camY) * scaleY;
          const cRad = (pck.radius + cflicker) * scaleX;
          const cGrad = lCtx.createRadialGradient(cxScreen, cyScreen, cRad * 0.1, cxScreen, cyScreen, cRad);
          cGrad.addColorStop(0, 'rgba(0,0,0,0.82)');
          cGrad.addColorStop(1, 'rgba(0,0,0,0)');
          lCtx.fillStyle = cGrad;
          lCtx.beginPath();
          lCtx.arc(cxScreen, cyScreen, cRad, 0, Math.PI * 2);
          lCtx.fill();
        }
      }

      // Exit portal glows through the fog too
      const exScreen = (ex.x + ex.w / 2 - camX) * scaleX;
      const eyScreen = (ex.y + ex.h / 2 - camY) * scaleY;
      const exitRad = (this.gameMode === 'echo'
        ? (portalUnlocked ? 115 : 64)
        : (portalUnlocked ? 125 : 80)) * scaleX;
      const eGrad = lCtx.createRadialGradient(exScreen, eyScreen, exitRad * 0.15, exScreen, eyScreen, exitRad);
      eGrad.addColorStop(0, 'rgba(0,0,0,0.95)');
      eGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lCtx.fillStyle = eGrad;
      lCtx.beginPath();
      lCtx.arc(exScreen, eyScreen, exitRad, 0, Math.PI * 2);
      lCtx.fill();

      ctx.drawImage(this.lightCanvas, 0, 0, this.viewW, this.viewH);

      // Eerie blinking crimson eyes only in Crypte Maudite theme
      if (theme === 'horror') {
        for (const eye of creepyEyeTiles) {
          this.drawCreepyEyes(ctx, eye.x - camX, eye.y - camY, eye.seed);
        }
      }

      // Theme-matched ambient floating particles (scaled by graphicsQuality; skipped on low/reduced-motion)
      const qRender = this.getEffectiveQuality();
      if (!this.reducedMotion && qRender !== 'low') {
        ctx.save();
        const ambientCount = theme === 'classic'
          ? (qRender === 'balanced' ? 8 : 14)
          : (qRender === 'balanced' ? 14 : 24);
        for (let i = 0; i < ambientCount; i++) {
          const s = (i * 2654435761) >>> 0;
          if (useHeroDecor) {
            const hb = heroDecor;
            const speedX = hb.ambientStyle === 'leaves' ? 12 + (s % 10) : hb.ambientStyle === 'sparks' ? -10 + (s % 20) : 6 + (s % 10);
            const speedY = hb.ambientStyle === 'shards' || hb.ambientStyle === 'leaves'
              ? 14 + ((s >>> 4) % 14)
              : hb.ambientStyle === 'pearls'
                ? Math.sin(this.runTime * 0.9 + i * 1.7) * 14
                : -10 - ((s >>> 4) % 14);
            const px = ((s % this.viewW) + this.runTime * speedX + Math.sin(this.runTime * 1.1 + i) * 18 + this.viewW * 10) % this.viewW;
            const py = (((s >>> 8) % this.viewH) + this.runTime * speedY + this.viewH * 100) % this.viewH;
            const a = 0.24 + 0.32 * Math.max(0, Math.sin(this.runTime * 2.4 + i * 1.3));
            const rgb = i % 3 === 0 ? hb.ambientAltRgb : hb.ambientRgb;
            ctx.fillStyle = `rgba(${rgb}, ${a})`;
            ctx.beginPath();
            if (hb.ambientStyle === 'shards') {
              ctx.moveTo(px, py - 2.6);
              ctx.lineTo(px + 2, py);
              ctx.lineTo(px, py + 2.6);
              ctx.lineTo(px - 2, py);
              ctx.closePath();
            } else {
              ctx.arc(px, py, hb.ambientStyle === 'pearls' ? 2.2 : 1.5 + (i % 2) * 0.6, 0, Math.PI * 2);
            }
            ctx.fill();
          } else if (theme === 'classic') {
            const speedX = 4 + (s % 6);
            const speedY = -6 - ((s >>> 4) % 8);
            const px = ((s % this.viewW) + this.runTime * speedX + Math.sin(this.runTime * 0.8 + i) * 14) % this.viewW;
            const py = (((s >>> 8) % this.viewH) + this.runTime * speedY + this.viewH * 100) % this.viewH;
            const a = 0.16 + 0.18 * Math.sin(this.runTime * 1.9 + i * 1.3);
            ctx.fillStyle = `rgba(253, 224, 71, ${a})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.3 + (i % 2) * 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (theme === 'ice') {
            const speedX = 10 + (s % 12);
            const speedY = 18 + ((s >>> 4) % 16);
            const px = ((s % this.viewW) + this.runTime * speedX + Math.sin(this.runTime * 1.2 + i) * 20) % this.viewW;
            const py = (((s >>> 8) % this.viewH) + this.runTime * speedY) % this.viewH;
            const a = 0.35 + 0.25 * Math.sin(this.runTime * 2.5 + i);
            ctx.fillStyle = `rgba(224, 242, 254, ${a})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.5 + (i % 2) * 0.7, 0, Math.PI * 2);
            ctx.fill();
          } else if (theme === 'magma') {
            const speedX = -6 + (s % 14);
            const speedY = -22 - ((s >>> 4) % 18);
            const px = ((s % this.viewW) + this.runTime * speedX + Math.sin(this.runTime * 1.6 + i) * 14 + this.viewW * 10) % this.viewW;
            const py = (((s >>> 8) % this.viewH) + this.runTime * speedY + this.viewH * 100) % this.viewH;
            const a = 0.42 + 0.3 * Math.sin(this.runTime * 4.2 + i);
            ctx.fillStyle = i % 3 === 0 ? `rgba(253, 224, 71, ${a})` : `rgba(249, 115, 22, ${a})`;
            ctx.beginPath();
            ctx.arc(px, py, 1.4 + (i % 2) * 0.8, 0, Math.PI * 2);
            ctx.fill();
          } else if (theme === 'emerald') {
            const speedX = 8 + (s % 10);
            const speedY = Math.sin(this.runTime * 0.8 + i * 2) * 12;
            const px = ((s % this.viewW) + this.runTime * speedX) % this.viewW;
            const py = (((s >>> 8) % this.viewH) + speedY + this.viewH * 10) % this.viewH;
            const a = 0.28 + 0.38 * Math.max(0, Math.sin(this.runTime * 2.2 + i * 1.5));
            ctx.fillStyle = i % 3 === 0 ? `rgba(254, 240, 138, ${a})` : `rgba(110, 231, 183, ${a})`;
            ctx.beginPath();
            ctx.arc(px, py, 2.0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // horror: ash & embers
            const speedX = 7 + (s % 12);
            const speedY = -6 - ((s >>> 4) % 10);
            const px = ((s % this.viewW) + this.runTime * speedX + Math.sin(this.runTime * 0.9 + i) * 18) % this.viewW;
            const py = (((s >>> 8) % this.viewH) + this.runTime * speedY + this.viewH * 100) % this.viewH;
            const isEmber = i % 6 === 0;
            const a = 0.22 + 0.18 * Math.sin(this.runTime * 2.1 + i * 1.7);
            ctx.fillStyle = isEmber ? `rgba(249, 115, 22, ${a + 0.14})` : `rgba(203, 213, 225, ${a})`;
            ctx.beginPath();
            ctx.arc(px, py, isEmber ? 1.8 : 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Dev Mode debug overlays (never shown unless Dev Mode explicitly activated)
      if (this.devFlags.enabled) {
        ctx.save();
        ctx.translate(-camX, -camY);

        if (this.devFlags.showCollisions) {
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
          ctx.lineWidth = 1;
          for (const w of this.maze.walls) {
            if (w.x + w.w < camX || w.x > camX + this.viewW || w.y + w.h < camY || w.y > camY + this.viewH) continue;
            ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
          }
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
          ctx.strokeRect(this.player.x, this.player.y, this.player.size, this.player.size);
        }

        if (this.devFlags.showVision) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          for (const e of this.enemies) {
            ctx.beginPath();
            ctx.arc(e.x + e.size / 2, e.y + e.size / 2, e.vision, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.setLineDash([]);
        }

        if (this.devFlags.showPaths) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
          ctx.lineWidth = 2;
          for (const e of this.enemies) {
            if (e.path.length === 0) continue;
            ctx.beginPath();
            ctx.moveTo(e.x + e.size / 2, e.y + e.size / 2);
            for (const step of e.path) {
              ctx.lineTo(step.col * TILE_SIZE + TILE_SIZE / 2, step.row * TILE_SIZE + TILE_SIZE / 2);
            }
            ctx.stroke();
          }
        }

        if (this.devFlags.showCoords) {
          const pRow = Math.floor(pCy / TILE_SIZE);
          const pCol = Math.floor(pCx / TILE_SIZE);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.font = '700 11px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`(${pCol},${pRow}) px:${Math.round(pCx)},${Math.round(pCy)}`, pCx, this.player.y - 12);
        }

        ctx.restore();
      }

      // Subtle atmospheric edge framing matching selected theme (cached per viewport/theme)
      if (theme !== 'classic') {
        const vKey = `${this.viewW}x${this.viewH}x${theme}`;
        if (this.cachedVignetteKey !== vKey || !this.cachedVignette) {
          const vig = ctx.createRadialGradient(
            this.viewW / 2,
            this.viewH / 2,
            Math.min(this.viewW, this.viewH) * 0.34,
            this.viewW / 2,
            this.viewH / 2,
            Math.max(this.viewW, this.viewH) * 0.78,
          );
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(
            1,
            theme === 'horror'
              ? 'rgba(18,6,14,0.24)'
              : theme === 'ice'
                ? 'rgba(8,36,68,0.2)'
                : theme === 'magma'
                  ? 'rgba(42,10,4,0.22)'
                  : 'rgba(6,36,24,0.2)',
          );
          this.cachedVignetteKey = vKey;
          this.cachedVignette = vig;
        }
        ctx.fillStyle = this.cachedVignette;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }

      // Luminous sonar wave rims & fading echo pings above the darkness layer
      if (this.sonarWaves.length > 0 || this.echoPings.length > 0) {
        ctx.save();
        for (const w of this.sonarWaves) {
          const sx = w.x - camX;
          const sy = w.y - camY;
          const a = Math.max(0, w.life / w.maxLife);
          ctx.globalAlpha = (w.isMini ? 0.5 : 0.85) * a;
          ctx.strokeStyle = w.color;
          ctx.lineWidth = w.isMini ? 2 : 3.2;
          ctx.beginPath();
          ctx.arc(sx, sy, w.radius, 0, Math.PI * 2);
          ctx.stroke();
          if (!w.isMini && w.radius > 24) {
            ctx.globalAlpha = 0.28 * a;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(sx, sy, w.radius - 16, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        for (const ping of this.echoPings) {
          const sx = ping.x - camX;
          const sy = ping.y - camY;
          const a = Math.max(0, ping.life / ping.maxLife);
          const pulse = 0.65 + 0.35 * Math.sin(this.runTime * 12);
          ctx.globalAlpha = a * pulse;
          ctx.strokeStyle = ping.color;
          ctx.fillStyle = ping.color;
          if (ping.kind === 'enemy') {
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 9);
            ctx.lineTo(sx + 9, sy);
            ctx.lineTo(sx, sy + 9);
            ctx.lineTo(sx - 9, sy);
            ctx.closePath();
            ctx.stroke();
            ctx.globalAlpha = a * 0.45;
            ctx.fill();
          } else {
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(sx, sy, 10 + (1 - a) * 14, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(sx, sy, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Brief golden radial flash when the full key is forged!
      if (this.keyPulseFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(250, 204, 21, ${this.keyPulseFlash * 0.18})`;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.restore();
      }

      // Golden rain sparkle particles across screen during Golden Rain event
      if (this.activeEvent?.id === 'golden_rain') {
        ctx.save();
        for (let i = 0; i < 22; i++) {
          const sx = ((i * 97 + this.runTime * 42) % (this.viewW + 40)) - 20;
          const sy = ((i * 151 + this.runTime * (150 + (i % 5) * 28)) % (this.viewH + 30)) - 15;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(254, 249, 195, 0.45)';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Subtle compass pointer toward exit (green when unlocked) or nearest key fragment (gold when locked)
      if (this.screen === 'PLAYING' && this.gameMode !== 'arena') {
        let targetX: number | null = null;
        let targetY: number | null = null;
        let pointerColor = '#10b981';

        if (portalUnlocked) {
          targetX = ex.x + ex.w / 2;
          targetY = ex.y + ex.h / 2;
          pointerColor = '#10b981';
        } else if (this.keysCollected < this.keysTotal) {
          // Point gently toward nearest remaining key fragment (without drawing any path)
          let bestDist = Infinity;
          for (const b of this.bubbles) {
            if (b.type !== 'cle') continue;
            const d = Math.hypot(b.x - pCx, b.y - pCy);
            if (d < bestDist) {
              bestDist = d;
              targetX = b.x;
              targetY = b.y;
            }
          }
          const bossKey = this.enemies.find((e) => e.carriesKey);
          if (bossKey) {
            const bx = bossKey.x + bossKey.size / 2;
            const by = bossKey.y + bossKey.size / 2;
            const d = Math.hypot(bx - pCx, by - pCy);
            if (d < bestDist) {
              targetX = bx;
              targetY = by;
            }
          }
          pointerColor = '#facc15';
        } else if (this.currentLevelSpec.objective === 'bubbles' && this.bubblesCollected < this.bubblesQuota) {
          let bestDist = Infinity;
          for (const b of this.bubbles) {
            if (b.type === 'cle') continue;
            const d = Math.hypot(b.x - pCx, b.y - pCy);
            if (d < bestDist) {
              bestDist = d;
              targetX = b.x;
              targetY = b.y;
            }
          }
          pointerColor = '#38bdf8';
        } else if (this.currentLevelSpec.objective === 'purge' && this.levelEnemiesKilled < this.purgeTarget) {
          let bestDist = Infinity;
          for (const e of this.enemies) {
            const bx = e.x + e.size / 2;
            const by = e.y + e.size / 2;
            const d = Math.hypot(bx - pCx, by - pCy);
            if (d < bestDist) {
              bestDist = d;
              targetX = bx;
              targetY = by;
            }
          }
          pointerColor = '#fb7185';
        }

        if (targetX !== null && targetY !== null) {
          const dx = targetX - pCx;
          const dy = targetY - pCy;
          const d = Math.hypot(dx, dy);
          if (d > (portalUnlocked ? 140 : 170)) {
            const stuckSec = Math.max(0, this.runTime - this.lastObjectiveProgressAt);
            const assistPulse = portalUnlocked || stuckSec >= 4.0;
            const pulse = assistPulse ? 0.5 + 0.5 * Math.sin(this.runTime * 5.2) : 0;
            const scale = assistPulse ? 1.05 + pulse * 0.25 : 1;
            const angle = Math.atan2(dy, dx);
            const distFromPlayer = assistPulse ? 60 + pulse * 5 : 56;
            const ax = pCx - camX + Math.cos(angle) * distFromPlayer;
            const ay = pCy - camY + Math.sin(angle) * distFromPlayer;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(angle);
            ctx.scale(scale, scale);
            if (assistPulse && !portalUnlocked) {
              ctx.globalAlpha = 0.28 + pulse * 0.28;
              ctx.fillStyle = pointerColor;
              ctx.beginPath();
              ctx.arc(0, 0, 11, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = portalUnlocked ? 0.95 : assistPulse ? 0.85 + pulse * 0.15 : 0.7;
            ctx.fillStyle = pointerColor;
            ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
            ctx.lineWidth = this.highContrastMode ? 1.8 : 1;
            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.lineTo(-5, -6);
            ctx.lineTo(-2, 0);
            ctx.lineTo(-5, 6);
            ctx.closePath();
            ctx.fill();
            if (this.highContrastMode || assistPulse) ctx.stroke();
            ctx.restore();
          }
        }
      }

      // 11. Safe, toggleable fog-of-war mini-map (hidden during cinematic exit/death sequences)
      if (this.screen === 'PLAYING' && this.minimapVisible && this.portalExitTimer === 0 && this.playerDeathTimer === 0) {
        this.renderMinimap(ctx, portalUnlocked, camX, camY);
      }

      // 12. Full-screen cinematic portal exit overlay (vortex ribbons + radiant emerald-gold bloom)
      if (this.portalExitTimer > 0 && !this.reducedMotion) {
        const p = 1 - this.portalExitTimer / this.portalExitDuration;
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const zoom = 1 + eased * 0.28;
        const pScreenX = this.viewW / 2 + (ex.x + ex.w / 2 - camX - this.viewW / 2) * zoom;
        const pScreenY = this.viewH / 2 + (ex.y + ex.h / 2 - camY - this.viewH / 2) * zoom;
        const maxR = Math.hypot(this.viewW, this.viewH) * 0.85;

        ctx.save();
        // Soft emerald edge vignette drawing focus into the doorway
        const vig = ctx.createRadialGradient(pScreenX, pScreenY, 24, pScreenX, pScreenY, maxR);
        vig.addColorStop(0, `rgba(110, 231, 183, ${0.18 + Math.sin(p * Math.PI) * 0.24})`);
        vig.addColorStop(0.45, `rgba(6, 78, 59, ${p * 0.34})`);
        vig.addColorStop(1, `rgba(4, 10, 18, ${p * 0.62})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.viewW, this.viewH);

        // Spinning radiant rune vortex centered on the portal
        ctx.save();
        ctx.translate(pScreenX, pScreenY);
        const rayCount = 8;
        const spin = this.runTime * (2.6 + p * 6.5);
        for (let i = 0; i < rayCount; i++) {
          const ang = spin + (i / rayCount) * Math.PI * 2;
          const innerR = 16 + (1 - p) * 28;
          const outerR = innerR + 48 + Math.sin(p * Math.PI) * 140;
          ctx.save();
          ctx.rotate(ang);
          ctx.globalAlpha = Math.sin(p * Math.PI) * (i % 2 === 0 ? 0.55 : 0.32);
          const beamGrad = ctx.createLinearGradient(innerR, 0, outerR, 0);
          beamGrad.addColorStop(0, i % 2 === 0 ? '#fde047' : '#6ee7b7');
          beamGrad.addColorStop(1, 'rgba(110, 231, 183, 0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(innerR, -2.5);
          ctx.lineTo(outerR, -11);
          ctx.lineTo(outerR, 11);
          ctx.lineTo(innerR, 2.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Final radiant exit bloom into LEVEL_COMPLETE
        if (p > 0.62) {
          const flash = Math.pow((p - 0.62) / 0.38, 1.8);
          const bloom = ctx.createRadialGradient(pScreenX, pScreenY, 8, pScreenX, pScreenY, maxR * 0.95);
          bloom.addColorStop(0, `rgba(255, 253, 240, ${Math.min(0.95, flash * 1.15)})`);
          bloom.addColorStop(0.42, `rgba(167, 243, 208, ${Math.min(0.88, flash * 0.92)})`);
          bloom.addColorStop(1, `rgba(6, 78, 59, ${Math.min(0.85, flash * 0.78)})`);
          ctx.fillStyle = bloom;
          ctx.fillRect(0, 0, this.viewW, this.viewH);
        }
        ctx.restore();
      }

      // 13. Full-screen dramatic death sequence overlay (crimson flash + vignette + curtain)
      if (this.playerDeathTimer > 0 && !this.reducedMotion) {
        const p = 1 - this.playerDeathTimer / this.playerDeathDuration;
        const eased = 1 - Math.pow(1 - p, 3);
        const zoom = 1 + eased * 0.16;
        const dScreenX = this.viewW / 2 + (this.playerDeathOrigin.x - camX - this.viewW / 2) * zoom;
        const dScreenY = this.viewH / 2 + (this.playerDeathOrigin.y - camY - this.viewH / 2) * zoom;
        const maxR = Math.hypot(this.viewW, this.viewH) * 0.85;

        ctx.save();
        // Immediate fatal hit crimson flash
        if (p < 0.28) {
          const hitFlash = Math.pow(1 - p / 0.28, 1.6);
          ctx.fillStyle = `rgba(220, 38, 38, ${hitFlash * 0.42})`;
          ctx.fillRect(0, 0, this.viewW, this.viewH);
        }

        // Closing crimson-obsidian vignette focused on the fallen hero
        const vig = ctx.createRadialGradient(
          dScreenX,
          dScreenY,
          Math.max(24, (1 - p) * 140),
          dScreenX,
          dScreenY,
          Math.max(90, maxR * (1 - p * 0.34)),
        );
        vig.addColorStop(0, `rgba(127, 29, 29, ${Math.min(0.32, p * 0.25)})`);
        vig.addColorStop(0.55, `rgba(38, 8, 14, ${Math.min(0.76, p * 0.82)})`);
        vig.addColorStop(1, `rgba(10, 4, 7, ${Math.min(0.95, 0.3 + p * 0.72)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.viewW, this.viewH);

        // Final fade veil into GAME_OVER screen
        if (p > 0.72) {
          const veil = (p - 0.72) / 0.28;
          ctx.fillStyle = `rgba(20, 7, 10, ${veil * 0.82})`;
          ctx.fillRect(0, 0, this.viewW, this.viewH);
        }
        ctx.restore();
      }
    }
  }

  private drawToken(id: CharacterId, cx: number, cy: number, radius: number, borderColor: string, alpha: number) {
    const ctx = this.ctx;
    const img = this.charImages.get(id);

    ctx.save();
    ctx.globalAlpha = alpha;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.85, radius * 0.85, radius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Circular avatar clip
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (img && img.complete && img.naturalWidth > 0) {
      const size = radius * 2;
      ctx.drawImage(img, cx - radius, cy - radius, size, size);
    }
    ctx.restore();

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawEvolvedPlayerSprite(
    id: CharacterId,
    stage: 1 | 2 | 3,
    cx: number,
    cy: number,
    hitboxSize: number,
    accentColor: string,
    auraColor: string,
  ) {
    const ctx = this.ctx;
    const evoImg = this.ensureEvoImage(id, stage);
    if (!evoImg || !evoImg.complete || evoImg.naturalWidth <= 0) {
      // Fallback to circular token while evolved sprites finish loading or if missing
      this.drawToken(id, cx, cy, hitboxSize / 2, accentColor, 1);
      return;
    }

    const targetH = stage === 3 ? 54 : stage === 2 ? 48 : 44;
    const aspect = evoImg.naturalWidth / Math.max(1, evoImg.naturalHeight);
    let drawH = targetH;
    let drawW = drawH * aspect;
    if (drawW > 86) {
      const scale = 86 / drawW;
      drawW *= scale;
      drawH *= scale;
    }

    // Gentle living motion: subtle breathing on Stage 1-2, poised hover on Stage 3
    const hoverAmp = stage === 3 ? 4.2 : stage === 2 ? 2.1 : 1.1;
    const hoverFreq = stage === 3 ? 3.2 : 2.6;
    const bobY = Math.sin(this.runTime * hoverFreq) * hoverAmp;
    const feetY = cy + hitboxSize * 0.44;
    const facingLeft = this.player.aimX < -0.15;

    ctx.save();

    // Grounded elliptical contact shadow scaling down slightly when hovering higher
    const shadowScale = stage === 3 ? 1 - Math.max(0, -bobY) * 0.03 : 1;
    ctx.fillStyle = stage === 3 ? 'rgba(0, 0, 0, 0.46)' : 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(
      cx,
      feetY + 2,
      Math.max(14, drawW * 0.34) * shadowScale,
      (stage === 3 ? 7.5 : 6.2) * shadowScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Active combo aura ring around the hero
    const activeComboMult = this.getComboMultiplier();
    if (activeComboMult > 1 && this.portalExitTimer === 0 && this.playerDeathTimer === 0) {
      const comboColor = activeComboMult >= 3 ? '#fde047' : activeComboMult >= 2 ? '#fb923c' : '#38bdf8';
      ctx.save();
      ctx.strokeStyle = comboColor;
      ctx.globalAlpha = 0.35 + Math.sin(this.runTime * 7) * 0.18;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, feetY, 22 + activeComboMult * 2.5, 9 + activeComboMult, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Position sprite so feet anchor cleanly on the hitbox while impressive height rises upward
    const drawCenterY = feetY - drawH / 2 + bobY;
    ctx.translate(cx, drawCenterY);
    if (this.portalExitTimer > 0 && !this.reducedMotion) {
      const p = 1 - this.portalExitTimer / this.portalExitDuration;
      const eased = p * p;
      const lift = -Math.sin(Math.min(1, p / 0.55) * Math.PI) * 18;
      const scaleX = Math.max(0.06, (1 - eased * 0.94) * (p < 0.45 ? 1 - p * 0.18 : 1));
      const scaleY = Math.max(0.08, p < 0.4 ? 1 + p * 0.32 : Math.max(0.08, (1 - (p - 0.4) / 0.6) * 1.12));
      ctx.translate(0, lift);
      ctx.rotate(eased * 6.6);
      ctx.scale(scaleX, scaleY);
      ctx.globalAlpha = Math.max(0.02, 1 - Math.pow(p, 1.8));
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 24;
    } else if (this.playerDeathTimer > 0 && !this.reducedMotion) {
      const p = 1 - this.playerDeathTimer / this.playerDeathDuration;
      const fall = p < 0.25 ? 0 : Math.min(1, (p - 0.25) / 0.55);
      const easeFall = 1 - Math.pow(1 - fall, 2);
      const recoilX = p < 0.22 ? Math.sin(p * 45) * 4.5 : 0;
      ctx.translate(recoilX, easeFall * 10);
      ctx.rotate((facingLeft ? -1 : 1) * (p < 0.22 ? -0.22 : easeFall * 1.38));
      const squashY = 1 - easeFall * 0.28;
      ctx.scale(1 + easeFall * 0.08, squashY);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (p - 0.42) / 0.58));
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 20 * (1 - p * 0.5);
    }
    if (facingLeft) {
      ctx.scale(-1, 1);
    }

    // Slight invulnerability blink when hurt
    if (
      this.player.invulnTimer > 0 &&
      this.portalExitTimer === 0 &&
      this.playerDeathTimer === 0 &&
      Math.floor(this.player.invulnTimer * 16) % 2 === 0
    ) {
      ctx.globalAlpha = 0.48;
    }

    if (stage >= 2) {
      ctx.shadowColor = stage === 3 ? '#fde047' : auraColor || accentColor;
      ctx.shadowBlur = stage === 3 ? 18 : 10;
    }

    ctx.drawImage(evoImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }


  private renderMinimap(ctx: CanvasRenderingContext2D, portalUnlocked: boolean, camX: number, camY: number) {
    const isCompact = this.viewW < 640 || this.viewH < 520 || this.compactTouch;
    const mapMaxW = isCompact ? Math.min(104, this.viewW * 0.25) : Math.min(156, this.viewW * 0.18);
    const mapMaxH = isCompact ? Math.min(76, this.viewH * 0.19) : Math.min(118, this.viewH * 0.22);
    const cellPx = Math.max(1.5, Math.min(4.6, mapMaxW / this.maze.cols, mapMaxH / this.maze.rows));
    const mw = this.maze.cols * cellPx;
    const mh = this.maze.rows * cellPx;

    // On phones, landscape phones, and touch tablets, tuck top-right below the HUD so it never collides
    // with bottom virtual controls. On desktop, place bottom-left (opposite the exit doorway).
    const x0 = isCompact ? Math.max(12, this.viewW - mw - 14) : 14;
    const y0 = isCompact ? Math.min(92, Math.max(66, this.viewH * 0.16)) : Math.max(84, this.viewH - mh - 14);

    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const pScreenX = pCx - camX;
    const pScreenY = pCy - camY;
    const exScreenX = this.maze.exitRect.x - camX;
    const exScreenY = this.maze.exitRect.y - camY;
    const entityInCorner = (sx: number, sy: number) =>
      sx > x0 - 44 && sx < x0 + mw + 24 && sy > y0 - 44 && sy < y0 + mh + 24;
    const exitOverlapsMap =
      exScreenX < x0 + mw + 20 &&
      exScreenX + this.maze.exitRect.w > x0 - 20 &&
      exScreenY < y0 + mh + 20 &&
      exScreenY + this.maze.exitRect.h > y0 - 20;
    const playerNearMap =
      exitOverlapsMap ||
      entityInCorner(pScreenX, pScreenY) ||
      this.enemies.some((e) => entityInCorner(e.x + e.size / 2 - camX, e.y + e.size / 2 - camY));

    this.minimapRect = { x: x0 - 5, y: y0 - 5, w: mw + 10, h: mh + 10 };
    ctx.save();
    ctx.globalAlpha = playerNearMap ? 0.28 : 0.92;
    ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
    ctx.fillRect(x0 - 5, y0 - 5, mw + 10, mh + 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 5, y0 - 5, mw + 10, mh + 10);

    for (let r = 0; r < this.maze.rows; r++) {
      for (let c = 0; c < this.maze.cols; c++) {
        if (!this.maze.explored[r][c]) continue;
        const val = this.maze.grid[r][c];
        if (val === 1) ctx.fillStyle = '#475569';
        else if (val === 2) ctx.fillStyle = portalUnlocked ? '#10b981' : '#f59e0b';
        else ctx.fillStyle = '#1e293b';
        ctx.fillRect(x0 + c * cellPx, y0 + r * cellPx, Math.ceil(cellPx), Math.ceil(cellPx));
      }
    }

    // Show rising mist wall on mini-map in Timed mode
    if (this.gameMode === 'timed' && this.mistFrontX > 0) {
      const mRatio = Math.max(0, Math.min(1, this.mistFrontX / (this.maze.cols * TILE_SIZE)));
      ctx.fillStyle = 'rgba(147, 51, 234, 0.45)';
      ctx.fillRect(x0, y0, mw * mRatio, mh);
      ctx.fillStyle = '#d8b4fe';
      ctx.fillRect(x0 + mw * mRatio - 1, y0, 2, mh);
    }

    // Show exit beacon even before full exploration (hidden in pure Arena mode)
    if (this.gameMode !== 'arena') {
      for (const et of this.maze.exitTiles) {
        ctx.fillStyle = portalUnlocked ? '#10b981' : '#f59e0b';
        ctx.fillRect(x0 + et.col * cellPx - 1, y0 + et.row * cellPx - 1, cellPx + 2, cellPx + 2);
      }
    }

    // Enemies within vision
    const lightR = this.getCurrentLightRadius();
    for (const e of this.enemies) {
      const eCx = e.x + e.size / 2;
      const eCy = e.y + e.size / 2;
      if (e.archetype === 'guardian') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(x0 + (eCx / TILE_SIZE) * cellPx - 2.5, y0 + (eCy / TILE_SIZE) * cellPx - 2.5, 5, 5);
      } else if (Math.hypot(eCx - pCx, eCy - pCy) <= lightR * 1.15) {
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(x0 + (eCx / TILE_SIZE) * cellPx - 1.5, y0 + (eCy / TILE_SIZE) * cellPx - 1.5, 3, 3);
      }
    }

    // Little golden key icons on the mini-map (NO path shown; blinks fast when hero is close!)
    const drawKeyMarker = (wx: number, wy: number, phaseOffset: number) => {
      const mx = x0 + (wx / TILE_SIZE) * cellPx;
      const my = y0 + (wy / TILE_SIZE) * cellPx;
      const dist = Math.hypot(wx - pCx, wy - pCy);
      const isClose = dist <= 264; // ~5.5 tiles
      const isVeryClose = dist <= 130;
      const blinkFreq = isVeryClose ? 16 : isClose ? 10.5 : 2.6;
      const pulse = 0.5 + 0.5 * Math.sin(this.runTime * blinkFreq + phaseOffset);

      if (isClose) {
        // Blinking golden beacon ring when close to a key fragment
        ctx.save();
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.3 + pulse * 0.7})`;
        ctx.lineWidth = isVeryClose ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.arc(mx, my, 4.5 + pulse * (isVeryClose ? 5.5 : 3.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalAlpha = isClose ? (pulse > 0.35 ? 1 : 0.25) : 0.78 + pulse * 0.22;
      this.drawKeyIcon(ctx, mx, my, isCompact ? 0.52 : 0.62, isClose && pulse > 0.55 ? '#fef9c3' : '#facc15', '#422006');
      ctx.restore();
    };

    for (const b of this.bubbles) {
      if (b.type !== 'cle') continue;
      drawKeyMarker(b.x, b.y, b.phase);
    }
    for (const e of this.enemies) {
      if (!e.carriesKey) continue;
      drawKeyMarker(e.x + e.size / 2, e.y + e.size / 2, 0.9);
    }

    // Player dot
    ctx.fillStyle = CHARACTER_BY_ID[this.characterId].accent;
    ctx.beginPath();
    ctx.arc(x0 + (pCx / TILE_SIZE) * cellPx, y0 + (pCy / TILE_SIZE) * cellPx, 3, 0, Math.PI * 2);
    ctx.fill();

    // Subtle tap-to-expand indicator in corner
    if (this.onMinimapClickCallback) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
      ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('⤢', x0 + mw + 2, y0 - 3);
    }

    ctx.restore();
  }

  /** Draws a crisp expanded full-level fog-of-war map inside the interactive map overlay canvas. */
  public renderFullMap(targetCanvas: HTMLCanvasElement) {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;
    const width = targetCanvas.width;
    const height = targetCanvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, width, height);

    const pad = 16;
    const cellPx = Math.max(
      4,
      Math.min((width - pad * 2) / this.maze.cols, (height - pad * 2) / this.maze.rows),
    );
    const mw = this.maze.cols * cellPx;
    const mh = this.maze.rows * cellPx;
    const x0 = Math.floor((width - mw) / 2);
    const y0 = Math.floor((height - mh) / 2);
    const portalUnlocked = this.isExitUnlocked();

    // Frame background
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(x0 - 4, y0 - 4, mw + 8, mh + 8);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x0 - 4, y0 - 4, mw + 8, mh + 8);

    // Explored grid cells
    for (let r = 0; r < this.maze.rows; r++) {
      for (let c = 0; c < this.maze.cols; c++) {
        if (!this.maze.explored[r][c]) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
          ctx.fillRect(x0 + c * cellPx, y0 + r * cellPx, Math.ceil(cellPx), Math.ceil(cellPx));
          continue;
        }
        const val = this.maze.grid[r][c];
        if (val === 1) ctx.fillStyle = '#475569';
        else if (val === 2) ctx.fillStyle = portalUnlocked ? '#10b981' : '#f59e0b';
        else ctx.fillStyle = '#1e293b';
        ctx.fillRect(x0 + c * cellPx, y0 + r * cellPx, Math.ceil(cellPx), Math.ceil(cellPx));
      }
    }

    // Rising mist front in Timed mode
    if (this.gameMode === 'timed' && this.mistFrontX > 0) {
      const mRatio = Math.max(0, Math.min(1, this.mistFrontX / (this.maze.cols * TILE_SIZE)));
      ctx.fillStyle = 'rgba(147, 51, 234, 0.36)';
      ctx.fillRect(x0, y0, mw * mRatio, mh);
      ctx.fillStyle = '#d8b4fe';
      ctx.fillRect(x0 + mw * mRatio - 1.5, y0, 3, mh);
    }

    // Exit beacon
    if (this.gameMode !== 'arena') {
      for (const et of this.maze.exitTiles) {
        const ex = x0 + (et.col + 0.5) * cellPx;
        const ey = y0 + (et.row + 0.5) * cellPx;
        ctx.fillStyle = portalUnlocked ? '#10b981' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(4, cellPx * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Enemies (boss always visible, others if explored/close)
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const lightR = this.getCurrentLightRadius();
    for (const e of this.enemies) {
      const eCx = e.x + e.size / 2;
      const eCy = e.y + e.size / 2;
      const mx = x0 + (eCx / TILE_SIZE) * cellPx;
      const my = y0 + (eCy / TILE_SIZE) * cellPx;
      if (e.archetype === 'guardian') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(5.5, cellPx * 0.6), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else if (Math.hypot(eCx - pCx, eCy - pCy) <= lightR * 1.4) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(mx, my, Math.max(3, cellPx * 0.36), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Remaining keys
    for (const b of this.bubbles) {
      if (b.type !== 'cle') continue;
      const mx = x0 + (b.x / TILE_SIZE) * cellPx;
      const my = y0 + (b.y / TILE_SIZE) * cellPx;
      this.drawKeyIcon(ctx, mx, my, Math.max(0.85, cellPx * 0.085), '#facc15', '#422006');
    }
    for (const e of this.enemies) {
      if (!e.carriesKey) continue;
      const mx = x0 + ((e.x + e.size / 2) / TILE_SIZE) * cellPx;
      const my = y0 + ((e.y + e.size / 2) / TILE_SIZE) * cellPx;
      this.drawKeyIcon(ctx, mx, my, Math.max(0.95, cellPx * 0.09), '#fde047', '#422006');
    }

    // Player marker
    const px = x0 + (pCx / TILE_SIZE) * cellPx;
    const py = y0 + (pCy / TILE_SIZE) * cellPx;
    ctx.fillStyle = CHARACTER_BY_ID[this.characterId].accent;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(5, cellPx * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private drawKeyIcon(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    fill: string,
    outline: string,
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(-0.55);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Key shaft & teeth
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(8, 0);
    ctx.moveTo(5, 0);
    ctx.lineTo(5, 3.6);
    ctx.moveTo(7.8, 0);
    ctx.lineTo(7.8, 3.1);
    ctx.stroke();

    // Key bow (ring)
    ctx.beginPath();
    ctx.arc(-4.2, 0, 3.8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = fill;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.lineTo(8, 0);
    ctx.moveTo(5, 0);
    ctx.lineTo(5, 3.4);
    ctx.moveTo(7.8, 0);
    ctx.lineTo(7.8, 2.9);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-4.2, 0, 3.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private emitHud() {
    this.lastHudEmitAt = this.runTime;
    const activeSlot = this.getActiveCharacterSlot();
    const saveSlotsCount = listSaveSlots().length;
    const profile = this.getActiveProfile();
    const effTheme = this.getEffectiveTheme();
    const effects: ActiveEffectView[] = [];
    if (this.player.speedTimer > 0) {
      effects.push({ id: 'speed', label: 'Vitesse +', remaining: this.player.speedTimer, duration: 6, color: '#34d399' });
    }
    if (this.player.slowTimer > 0) {
      effects.push({ id: 'slow', label: 'Ralenti', remaining: this.player.slowTimer, duration: 3.5, color: '#f87171' });
    }
    if (this.player.lightTimer > 0) {
      effects.push({ id: 'light', label: 'Lumière +', remaining: this.player.lightTimer, duration: 8, color: '#fbbf24' });
    }
    if (this.player.freezeTimer > 0) {
      effects.push({ id: 'freeze', label: 'Ennemis gelés', remaining: this.player.freezeTimer, duration: 4, color: '#67e8f9' });
    }

    const boss = this.enemies.find((e) => e.archetype === 'guardian');
    const shieldProgress = this.player.shieldActive
      ? 1
      : Math.max(0, Math.min(1, 1 - this.player.shieldCooldown / profile.shieldRecharge));

    this.onHudUpdate({
      screen: this.screen,
      score: this.score,
      bestScore: this.bestScore,
      level: this.level,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      bubblesCollected: this.bubblesCollected,
      bubblesQuota: this.bubblesQuota,
      keysCollected: this.keysCollected,
      keysTotal: this.keysTotal,
      bossCarriesKey: Boolean(boss?.carriesKey),
      portalUnlocked: this.isExitUnlocked(),
      enemiesRemaining: this.enemies.length,
      enemiesDefeated: this.totalEnemiesDefeated,
      elapsedSeconds: this.elapsedSeconds,
      character: this.characterId,
      difficulty: this.difficultyId,
      gameMode: this.gameMode,
      theme: this.themeId,
      sonarReady: this.sonarCooldown <= 0,
      sonarProgress: Math.max(0, Math.min(1, 1 - this.sonarCooldown / this.sonarMaxCooldown)),
      sonarRemaining: this.sonarCooldown,
      mistProgress: this.gameMode === 'timed'
        ? Math.max(0, Math.min(1, this.mistFrontX / (this.maze.cols * TILE_SIZE)))
        : 0,
      mistTimeLeft: this.gameMode === 'timed'
        ? Math.max(0, Math.ceil((this.maze.cols * TILE_SIZE - this.mistFrontX) / this.getMistSpeed()))
        : 0,
      inMist: this.gameMode === 'timed' && this.player.x + this.player.size / 2 < this.mistFrontX,
      arenaWave: this.arenaWave,
      arenaWaveBanner: this.arenaWaveBanner,
      activeEvent: this.activeEvent ? { ...this.activeEvent } : null,
      companionActive: this.companion.active,
      companionCharges: this.companion.charges,
      companionChargesNeeded: this.companion.chargesNeeded,
      trackIndex: this.audio.getTrackInfo().index,
      trackName: this.audio.getTrackInfo().name,
      trackCount: this.audio.getTrackInfo().count,
      playlistAuto: this.audio.getTrackInfo().auto,
      effects,
      fireReadyRatio: Math.max(0, Math.min(1, 1 - this.player.fireCooldown / profile.fireCooldown)),
      shieldReady: this.player.shieldActive,
      shieldProgress,
      trapCharges: this.player.trapCharges,
      maxTrapCharges: this.player.maxTrapCharges,
      bossAlive: Boolean(boss),
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      bossName: boss?.bossName,
      bossPhase: boss?.bossPhase ?? 1,
      bossMaxPhases: boss?.bossMaxPhases ?? 1,
      bossVariant: boss?.bossVariant ?? 'stone',
      chapterNumber: this.currentLevelSpec.chapterNumber,
      chapterName: this.currentLevelSpec.chapter.name,
      levelTitle: this.currentLevelSpec.name,
      levelPhaseLabel: this.currentLevelSpec.phaseLabel,
      objectiveType: this.currentLevelSpec.objective,
      objectiveLabel: this.getObjectiveProgress().label,
      objectiveDone: this.getObjectiveProgress().done,
      objectiveTarget: this.getObjectiveProgress().target,
      bonusGoalLabel: this.currentLevelSpec.bonusGoalLabel,
      abilityName: profile.abilityName,
      abilityReady: this.player.abilityCooldown <= 0,
      abilityProgress: Math.max(0, Math.min(1, 1 - this.player.abilityCooldown / profile.abilityCooldown)),
      abilityRemaining: this.player.abilityCooldown,
      muted: this.audio.isMuted(),
      musicMuted: this.audio.isMusicMuted(),
      sfxMuted: this.audio.isSfxMuted(),
      volume: this.audio.getVolume(),
      musicVolume: this.audio.getMusicVolume(),
      sfxVolume: this.audio.getSfxVolume(),
      graphicsQuality: this.graphicsQuality,
      effectiveQuality: this.getEffectiveQuality(),
      runSeed: this.runSeed,
      levelSeed: this.levelSeed,
      lastLevelStars: this.lastLevelStars,
      lastLevelScore: this.lastLevelScore,
      lastLevelBestScore: this.lastLevelBestScore,
      lastLevelTimeSec: this.lastLevelTimeSec,
      lastLevelBestTimeSec: this.lastLevelBestTimeSec,
      lastLevelThreeStarSec: this.lastLevelThreeStarSec,
      lastLevelDamageTaken: this.levelDamageTaken,
      lastLevelBonusGoal: this.lastLevelBonusGoal,
      lastLevelShardsEarned: this.lastLevelShardsEarned,
      lastLevelXpEarned: this.lastLevelXpEarned,
      lastLevelChapterReward: this.lastLevelChapterReward,
      heroEvoXp: getCharacterEvolutionState(activeSlot?.evolution, this.characterId).xp,
      heroEvoNextXp: profile.evolutionStage === 1 ? STAGE_2_REQ.xp : STAGE_3_REQ.xp,
      comboCount: this.comboCount,
      comboMult: this.getComboMultiplier(),
      comboTimerRatio: this.comboCount > 0 ? Math.max(0, Math.min(1, this.comboTimer / this.comboMaxTime)) : 0,
      currentStreak: loadSave().stats.currentStreak ?? 0,
      noDamageStreak: loadSave().stats.noDamageStreak ?? 0,
      isDailyChallenge: this.isDailyChallenge,
      dailyLabel: getDailyChallenge().label,
      dailyCompletedToday: (loadSave().stats.dailyCompletedDates ?? []).includes(getDailyDateKey()),
      portalExiting: this.portalExitTimer > 0,
      playerDying: this.playerDeathTimer > 0,
      bossArrival: this.bossArrival,
      isNewLevelRecord: this.isNewLevelRecord,
      isReplayMode: this.isReplayMode,
      activeSaveSlotId: this.activeSaveSlotId,
      activeSaveSlotName: activeSlot?.name ?? null,
      saveSlotsCount,
      activeSaveSlot: activeSlot,
      invincible: this.devFlags.invincible,
      minimapVisible: this.minimapVisible,
      highContrastMode: this.highContrastMode,
      mazeBrightness: this.mazeBrightness,
      lastSavedAt: this.lastSavedAt,
      sessionSummary: this.sessionSummary,
      levelBonus: this.levelBonus,
      recentAchievement: this.recentAchievement,
      savedRun: activeSlot
        ? {
            level: activeSlot.currentLevel,
            score: activeSlot.totalScore,
            elapsedSeconds: activeSlot.elapsedSeconds,
            enemiesDefeated: activeSlot.enemiesDefeated,
            character: activeSlot.character,
            difficulty: activeSlot.difficulty,
            gameMode: activeSlot.gameMode,
            theme: activeSlot.theme,
            runSeed: activeSlot.runSeed,
            trapCharges: activeSlot.trapCharges,
            updatedAt: activeSlot.updatedAt,
          }
        : null,
      evolutionStage: profile.evolutionStage,
      evolutionShards: activeSlot?.evolution?.shards ?? 0,
      evolutionReadyCount: countReadyEvolutions(activeSlot?.evolution),
      environmentMode: this.environmentMode,
      activeEnvironmentLabel: this.environmentMode === 'auto'
        ? this.activeHeroDecor.name
        : DECOR_THEME_BY_ID[effTheme].label,
      activeHeroDecorId: this.activeHeroDecor.id,
      heroDecorOverrideId: this.heroDecorOverrideId,
      chapterBanner: this.chapterBanner,
    });
  }

  private drawHeroDecorFloorTile(
    ctx: CanvasRenderingContext2D,
    decor: HeroDecor,
    x: number,
    y: number,
    r: number,
    c: number,
    seed: number,
  ) {
    const s = TILE_SIZE;
    const alt = (r + c) % 2 === 0;
    const mod = seed % 100;

    // Subtle per-decor color wash so each of the 7 decors per hero reads unmistakably
    ctx.fillStyle = alt ? `rgba(${decor.ambientRgb}, 0.09)` : `rgba(${decor.ambientAltRgb}, 0.04)`;
    ctx.fillRect(x, y, s, s);

    // Distinct tile grout border matched to the decor palette
    ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.16)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);

    switch (decor.ambientStyle) {
      case 'astral': {
        // Sorcier: arcane rune flagstones & inlaid diamond stars
        if (mod < 36) {
          ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.28)`;
          ctx.beginPath();
          ctx.moveTo(x + s * 0.5, y + 8);
          ctx.lineTo(x + s - 8, y + s * 0.5);
          ctx.lineTo(x + s * 0.5, y + s - 8);
          ctx.lineTo(x + 8, y + s * 0.5);
          ctx.closePath();
          ctx.stroke();
        }
        if (mod < 16) {
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, 0.5)`;
          ctx.beginPath();
          ctx.arc(x + s * 0.5, y + s * 0.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'leaves': {
        // Archer: organic woodland mossy flagstones & leaf silhouettes
        if (mod < 28) {
          ctx.fillStyle = `rgba(${decor.ambientRgb}, 0.18)`;
          ctx.beginPath();
          ctx.ellipse(x + 14 + (seed % 18), y + 14 + ((seed >>> 4) % 18), 7, 3.5, (seed % 5) * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (mod >= 28 && mod < 46) {
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, 0.28)`;
          ctx.fillRect(x + 4, y + 4, 4, 4);
          ctx.fillRect(x + s - 8, y + s - 8, 3, 3);
        }
        break;
      }
      case 'embers': {
        // Mercenaire: riveted iron floor plates & glowing slag cracks
        ctx.fillStyle = `rgba(${decor.ambientRgb}, 0.28)`;
        ctx.fillRect(x + 4, y + 4, 2.5, 2.5);
        ctx.fillRect(x + s - 6.5, y + 4, 2.5, 2.5);
        ctx.fillRect(x + 4, y + s - 6.5, 2.5, 2.5);
        ctx.fillRect(x + s - 6.5, y + s - 6.5, 2.5, 2.5);
        if (mod < 24) {
          ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.42)`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + 8, y + s - 10);
          ctx.lineTo(x + s * 0.48, y + s * 0.45);
          ctx.lineTo(x + s - 10, y + 12);
          ctx.stroke();
        }
        break;
      }
      case 'shards': {
        // Sorciere: faceted crystal/ice floor sheen & hex corner glints
        ctx.fillStyle = alt ? `rgba(${decor.ambientRgb}, 0.12)` : 'rgba(255,255,255,0.03)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + s * 0.65, y);
        ctx.lineTo(x, y + s * 0.65);
        ctx.closePath();
        ctx.fill();
        if (mod < 26) {
          ctx.strokeStyle = `rgba(${decor.ambientAltRgb}, 0.42)`;
          ctx.beginPath();
          ctx.moveTo(x + s * 0.5, y + 10);
          ctx.lineTo(x + s * 0.5, y + s - 10);
          ctx.moveTo(x + 12, y + s * 0.5);
          ctx.lineTo(x + s - 12, y + s * 0.5);
          ctx.stroke();
        }
        break;
      }
      case 'sparks': {
        // Robot: PCB circuit board traces & glowing terminal nodes
        ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.28)`;
        ctx.lineWidth = 1.2;
        if (alt) {
          ctx.beginPath();
          ctx.moveTo(x, y + s * 0.3);
          ctx.lineTo(x + s * 0.5, y + s * 0.3);
          ctx.lineTo(x + s * 0.5, y + s * 0.72);
          ctx.lineTo(x + s, y + s * 0.72);
          ctx.stroke();
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, 0.58)`;
          ctx.beginPath();
          ctx.arc(x + s * 0.5, y + s * 0.3, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'banners': {
        // Chevalier: grand checkerboard cathedral marble & gilded corner crosses
        ctx.fillStyle = alt ? `rgba(${decor.ambientRgb}, 0.14)` : 'rgba(15, 23, 42, 0.24)';
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = `rgba(${decor.ambientAltRgb}, 0.22)`;
        ctx.strokeRect(x + 5, y + 5, s - 10, s - 10);
        if (mod < 18) {
          ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.42)`;
          ctx.beginPath();
          ctx.moveTo(x + s * 0.5, y + 10);
          ctx.lineTo(x + s * 0.5, y + s - 10);
          ctx.moveTo(x + 12, y + s * 0.42);
          ctx.lineTo(x + s - 12, y + s * 0.42);
          ctx.stroke();
        }
        break;
      }
      case 'pearls': {
        // Magicienne: luminous opalescent medallion mosaic
        ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.26)`;
        ctx.beginPath();
        ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.32, 0, Math.PI * 2);
        ctx.stroke();
        if (mod < 30) {
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, 0.28)`;
          ctx.beginPath();
          ctx.arc(x + s * 0.5, y + s * 0.5, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  }

  private drawHeroDecorWallTile(
    ctx: CanvasRenderingContext2D,
    decor: HeroDecor,
    x: number,
    y: number,
    _r: number,
    _c: number,
    seed: number,
    decorIntensity: number,
  ) {
    const s = TILE_SIZE;
    // Rich tinted wall body so every decor family pops visibly even in shadows
    ctx.fillStyle = decor.stoneDark;
    ctx.globalAlpha = 0.52;
    ctx.fillRect(x, y, s, s);

    // Inner stone slab face
    ctx.fillStyle = decor.stoneBase;
    ctx.globalAlpha = 0.48;
    ctx.fillRect(x + 3, y + 5, s - 6, s - 10);

    // Signature colored top crown & trim line
    ctx.globalAlpha = 0.72 + decorIntensity * 0.22;
    ctx.fillStyle = decor.wallCap;
    ctx.fillRect(x, y, s, 5);
    ctx.fillStyle = decor.stoneTrim;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x + 2, y + 5, s - 4, 2);

    // Bottom shadow edge for crisp depth
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, y + s - 4, s, 4);

    ctx.globalAlpha = 1;
    // Distinct hero wall ornamentation
    switch (decor.ambientStyle) {
      case 'sparks': {
        // Horizontal neon LED bar across robot walls
        ctx.fillStyle = decor.wallCap;
        ctx.fillRect(x + 8, y + s * 0.5 - 1.5, s - 16, 3);
        break;
      }
      case 'embers': {
        // Glowing molten vertical mortar seam & rivets
        ctx.fillStyle = decor.torchColor;
        ctx.globalAlpha = 0.6;
        ctx.fillRect(x + s * 0.5 - 1, y + 9, 2, s - 18);
        ctx.globalAlpha = 1;
        ctx.fillStyle = decor.stoneTrim;
        ctx.fillRect(x + 5, y + 9, 3, 3);
        ctx.fillRect(x + s - 8, y + 9, 3, 3);
        break;
      }
      case 'shards': {
        // Diagonal ice crystal bevel highlight
        ctx.strokeStyle = decor.stoneTrim;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 6, y + s - 9);
        ctx.lineTo(x + s - 6, y + 10);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
      case 'astral': {
        // Glowing arcane rune pip centered on wall face
        if (seed % 3 === 0) {
          ctx.fillStyle = decor.stoneTrim;
          ctx.beginPath();
          ctx.moveTo(x + s * 0.5, y + s * 0.5 - 5);
          ctx.lineTo(x + s * 0.5 + 5, y + s * 0.5);
          ctx.lineTo(x + s * 0.5, y + s * 0.5 + 5);
          ctx.lineTo(x + s * 0.5 - 5, y + s * 0.5);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'leaves': {
        // Draped moss/vine crest along top edge
        ctx.fillStyle = decor.wallCap;
        ctx.beginPath();
        ctx.arc(x + 12, y + 6, 4.5, 0, Math.PI * 2);
        ctx.arc(x + s - 12, y + 7, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'banners': {
        // Heraldic gold studs & noble recessed frame
        ctx.strokeStyle = decor.stoneTrim;
        ctx.globalAlpha = 0.55;
        ctx.strokeRect(x + 6, y + 10, s - 12, s - 18);
        ctx.globalAlpha = 1;
        if (seed % 2 === 0) {
          ctx.fillStyle = decor.wallCap;
          ctx.fillRect(x + s * 0.5 - 3, y + 10, 6, s - 18);
        }
        break;
      }
      case 'pearls': {
        // Opalescent arched prism accent
        ctx.strokeStyle = decor.stoneTrim;
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + s * 0.5, y + s * 0.58, 9, Math.PI, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }
    }
  }

  private tileHash(r: number, c: number): number {
    let h = Math.imul(r ^ 0x9e3779b9, 73856093) ^ Math.imul(c ^ 0x85ebca6b, 19349663);
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    return (h ^ (h >>> 13)) >>> 0;
  }

  private drawFloorStainAndCracks(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const cx = x + 12 + (seed % (TILE_SIZE - 24));
    const cy = y + 12 + ((seed >>> 5) % (TILE_SIZE - 24));
    const rx = 7 + ((seed >>> 9) % 8);
    const ry = 5 + ((seed >>> 12) % 6);
    const isBlood = (seed & 1) === 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((seed >>> 3) % 360) * (Math.PI / 180));
    ctx.fillStyle = isBlood ? 'rgba(112, 18, 22, 0.44)' : 'rgba(22, 26, 30, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rx * 0.72, -ry * 0.35, rx * 0.34, ry * 0.28, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Hairline stone crack
    ctx.strokeStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-rx * 1.1, -ry * 0.4);
    ctx.lineTo(-2, 1);
    ctx.lineTo(rx * 0.95, ry * 0.65);
    ctx.stroke();
    ctx.restore();
  }

  private drawClawMarks(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const cx = x + TILE_SIZE * 0.5;
    const cy = y + TILE_SIZE * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((((seed >>> 2) % 140) - 70) * (Math.PI / 180));
    for (let i = -1; i <= 1; i++) {
      const oy = i * 4.5;
      ctx.strokeStyle = 'rgba(15, 8, 10, 0.68)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-11, oy - 1);
      ctx.quadraticCurveTo(0, oy + 2.2, 11, oy - 0.5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(128, 30, 30, 0.32)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-10, oy);
      ctx.quadraticCurveTo(0, oy + 2.9, 10, oy + 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCobweb(ctx: CanvasRenderingContext2D, x: number, y: number, corner: 'tl' | 'tr' | 'bl' | 'br') {
    const sx = corner === 'tr' || corner === 'br' ? -1 : 1;
    const sy = corner === 'bl' || corner === 'br' ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
    ctx.lineWidth = 0.9;
    const r = 18;
    // Radial strands
    for (const ang of [0.12, 0.48, 0.84, 1.18, 1.46]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      ctx.stroke();
    }
    // Concentric sagging arcs
    for (const rad of [6, 11, 16]) {
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0.08, 1.49);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSkullProp(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const px = x + 13 + (seed % (TILE_SIZE - 26));
    const py = y + 13 + ((seed >>> 6) % (TILE_SIZE - 26));
    const rot = (((seed >>> 9) % 70) - 35) * (Math.PI / 180);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    // Tiny shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(1, 2.5, 6.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crossed femur bone behind skull
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.lineTo(8, -2);
    ctx.stroke();
    // Cranium
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.arc(0, -1, 4.8, 0, Math.PI * 2);
    ctx.fill();
    // Jaw
    ctx.fillStyle = '#b8b2aa';
    ctx.fillRect(-2.6, 2.2, 5.2, 2.4);
    // Hollow dark eye sockets & nose
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(-1.7, -0.6, 1.25, 0, Math.PI * 2);
    ctx.arc(1.7, -0.6, 1.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 1.3, 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHorrorCandle(ctx: CanvasRenderingContext2D, cx: number, cy: number, seed: number) {
    const flick = Math.sin(this.runTime * 11.5 + seed) * 0.8 + Math.cos(this.runTime * 17 + seed * 0.7) * 0.45;
    ctx.save();
    // Soft warm glow on the floor
    const glow = ctx.createRadialGradient(cx, cy - 2, 1, cx, cy - 2, 22 + flick * 2);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.48)');
    glow.addColorStop(0.55, 'rgba(234, 88, 12, 0.16)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 22 + flick * 2, 0, Math.PI * 2);
    ctx.fill();
    // Wax puddle
    ctx.fillStyle = 'rgba(231, 229, 228, 0.6)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, 4.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stub body
    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(cx - 2.3, cy - 2.5, 4.6, 5.5);
    // Flame
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(cx + flick * 0.3, cy - 5.5, 2.1, 3.6, flick * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx + flick * 0.2, cy - 4.7, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawWallChains(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const lx = x + 10 + (seed % (TILE_SIZE - 20));
    const len = 18 + ((seed >>> 4) % 18);
    const sway = Math.sin(this.runTime * 1.4 + seed) * 1.5;
    ctx.save();
    // Dark vertical rust/blood drip streak behind chain
    ctx.fillStyle = 'rgba(72, 18, 18, 0.45)';
    ctx.fillRect(lx - 1.5, y, 3, len + 5);
    // Rusted hanging chain links
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.72)';
    ctx.lineWidth = 1.4;
    for (let dy = 3; dy < len; dy += 5) {
      const t = dy / len;
      ctx.beginPath();
      ctx.ellipse(lx + sway * t, y + dy, 1.9, 2.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCreepyEyes(ctx: CanvasRenderingContext2D, sx: number, sy: number, seed: number) {
    if (sx < -20 || sx > this.viewW + 20 || sy < -20 || sy > this.viewH + 20) return;
    // Slow ominous cycle: mostly dark, occasionally opens and blinks twice
    const cycle = (this.runTime * 0.42 + (seed % 100) * 0.13) % 6.0;
    if (cycle > 2.35) return;
    let open = Math.sin((cycle / 2.35) * Math.PI);
    // Quick unsettling blink near the middle
    if (cycle > 1.05 && cycle < 1.24) open *= 0.15;
    if (open < 0.08) return;

    const jitterX = Math.sin(this.runTime * 1.8 + seed) * 1.2;
    ctx.save();
    ctx.globalAlpha = Math.min(0.88, open * 0.92);
    // Faint crimson glare
    ctx.fillStyle = 'rgba(220, 38, 38, 0.25)';
    ctx.beginPath();
    ctx.arc(sx + jitterX, sy, 10, 0, Math.PI * 2);
    ctx.fill();
    // Slit eyes
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(sx - 4.2 + jitterX, sy, 2.6, Math.max(0.6, 1.9 * open), 0.12, 0, Math.PI * 2);
    ctx.ellipse(sx + 4.2 + jitterX, sy, 2.6, Math.max(0.6, 1.9 * open), -0.12, 0, Math.PI * 2);
    ctx.fill();
    // Glowing white-yellow pinpoint pupils
    ctx.fillStyle = '#fecaca';
    ctx.beginPath();
    ctx.arc(sx - 4.2 + jitterX, sy, 0.75 * open, 0, Math.PI * 2);
    ctx.arc(sx + 4.2 + jitterX, sy, 0.75 * open, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawIcePatch(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const cx = x + 14 + (seed % (TILE_SIZE - 28));
    const cy = y + 14 + ((seed >>> 5) % (TILE_SIZE - 28));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((seed >>> 3) % 180) * (Math.PI / 180));
    ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.lineTo(1, 0);
    ctx.lineTo(8, 3);
    ctx.stroke();
    ctx.restore();
  }

  private drawFrostCorner(ctx: CanvasRenderingContext2D, x: number, y: number, corner: 'tl' | 'tr' | 'bl' | 'br') {
    const sx = corner === 'tr' || corner === 'br' ? -1 : 1;
    const sy = corner === 'bl' || corner === 'br' ? -1 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, 0);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawIceCrystal(ctx: CanvasRenderingContext2D, cx: number, cy: number, seed: number) {
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 3.2 + seed);
    ctx.save();
    ctx.translate(cx, cy);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
    g.addColorStop(0, `rgba(125, 211, 252, ${0.42 + pulse * 0.2})`);
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4.2, -1);
    ctx.lineTo(2.4, 5);
    ctx.lineTo(-2.4, 5);
    ctx.lineTo(-4.2, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(1.5, -1);
    ctx.lineTo(0, 4);
    ctx.lineTo(-1.8, -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawIceWallGlint(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 1.4;
    const ox = x + 6 + (seed % 20);
    const oy = y + 6 + ((seed >>> 4) % 16);
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + 14, oy + 12);
    ctx.moveTo(ox + 4, oy - 2);
    ctx.lineTo(ox + 10, oy + 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawLavaCrack(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const pulse = 0.65 + 0.35 * Math.sin(this.runTime * 3.8 + seed);
    const cx = x + TILE_SIZE * 0.5;
    const cy = y + TILE_SIZE * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((seed >>> 3) % 180) * (Math.PI / 180));
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
    g.addColorStop(0, `rgba(249, 115, 22, ${0.38 * pulse})`);
    g.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.78 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-13, -3);
    ctx.lineTo(-4, 2);
    ctx.lineTo(5, -2);
    ctx.lineTo(13, 4);
    ctx.stroke();
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 * pulse})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawLavaWallVein(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const pulse = 0.6 + 0.4 * Math.sin(this.runTime * 3.2 + seed);
    ctx.save();
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.55 * pulse})`;
    ctx.lineWidth = 1.6;
    const lx = x + 8 + (seed % 26);
    ctx.beginPath();
    ctx.moveTo(lx, y + 3);
    ctx.lineTo(lx + 4, y + 18);
    ctx.lineTo(lx - 3, y + 33);
    ctx.lineTo(lx + 2, y + TILE_SIZE - 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawMossPatch(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const cx = x + 12 + (seed % (TILE_SIZE - 24));
    const cy = y + 12 + ((seed >>> 5) % (TILE_SIZE - 24));
    ctx.save();
    ctx.fillStyle = 'rgba(22, 163, 74, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 9, 6, ((seed >>> 3) % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.beginPath();
    ctx.arc(cx - 3, cy - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawVineEdge(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    const ox = x + 6 + (seed % (TILE_SIZE - 14));
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.62)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ox, y);
    ctx.quadraticCurveTo(ox + 5, y + 8, ox - 2, y + 14);
    ctx.stroke();
    ctx.fillStyle = 'rgba(74, 222, 128, 0.65)';
    ctx.beginPath();
    ctx.ellipse(ox + 3, y + 6, 2.5, 1.4, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawEmeraldRune(ctx: CanvasRenderingContext2D, cx: number, cy: number, seed: number) {
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 2.8 + seed);
    ctx.save();
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
    g.addColorStop(0, `rgba(52, 211, 153, ${0.4 + pulse * 0.22})`);
    g.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(110, 231, 183, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawMossWallOverhang(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(22, 163, 74, 0.48)';
    for (let i = 0; i < 3; i++) {
      const lx = x + 6 + i * 14 + ((seed >>> i) % 5);
      const r = 5 + ((seed >>> (i * 3)) % 4);
      ctx.beginPath();
      ctx.ellipse(lx, y + 4, r, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
