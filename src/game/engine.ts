import { SoundManager } from './audio';
import {
  BEST_SCORE_KEY,
  BUBBLE_META,
  CHARACTER_BY_ID,
  CHARACTERS,
  DIFFICULTY_BY_ID,
  PLAYER_BASE_SPEED,
  PLAYER_SIZE,
  TILE_SIZE,
} from './config';
import { generateMaze, getFloorCells, isWallAtWorld } from './maze';
import { findPathAStar, hasLineOfSight } from './pathfinding';
import type {
  ActiveEffectView,
  BubbleEntity,
  BubbleType,
  CharacterId,
  DifficultyId,
  EnemyEntity,
  FloatingText,
  GameScreenState,
  HudSnapshot,
  MazeData,
  Particle,
  ProjectileEntity,
  Rect,
  TrapBubbleEntity,
} from './types';

interface BiomeTint {
  floorOverlay: string;
  wallOverlay: string;
  wallCap: string;
  fogColor: string;
}

const BIOMES: BiomeTint[] = [
  { floorOverlay: 'rgba(15, 23, 36, 0.42)', wallOverlay: 'rgba(18, 22, 32, 0.25)', wallCap: '#3b4252', fogColor: '10, 14, 22' },
  { floorOverlay: 'rgba(14, 32, 48, 0.44)', wallOverlay: 'rgba(20, 44, 68, 0.3)', wallCap: '#3b5875', fogColor: '8, 18, 30' },
  { floorOverlay: 'rgba(42, 24, 14, 0.4)', wallOverlay: 'rgba(56, 30, 16, 0.28)', wallCap: '#6b4932', fogColor: '18, 12, 8' },
  { floorOverlay: 'rgba(14, 38, 32, 0.42)', wallOverlay: 'rgba(18, 46, 38, 0.28)', wallCap: '#36594f', fogColor: '8, 20, 17' },
];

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

  private level = 1;
  private score = 0;
  private bestScore = 0;
  private elapsedSeconds = 0;
  private totalEnemiesDefeated = 0;
  private levelBonus = 0;
  private runTime = 0;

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
  };
  private camera = { x: 0, y: 0 };
  private screenShake = 0;

  private bubbles: BubbleEntity[] = [];
  private traps: TrapBubbleEntity[] = [];
  private nextTrapId = 1;
  private bubblesCollected = 0;
  private bubblesQuota = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private mouse = { x: 0, y: 0, active: false };

  private charImages = new Map<CharacterId, HTMLImageElement>();
  private wallImg: HTMLImageElement | null = null;
  private floorImg: HTMLImageElement | null = null;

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

    try {
      const saved = window.localStorage.getItem(BEST_SCORE_KEY);
      if (saved) this.bestScore = Number.parseInt(saved, 10) || 0;
    } catch {
      this.bestScore = 0;
    }

    this.loadAssets();
    this.maze = generateMaze(1, 33, 23, 1);
    this.loadLevel(1, true);
    this.resize(window.innerWidth, window.innerHeight);
    this.emitHud();
  }

  private loadAssets() {
    for (const c of CHARACTERS) {
      const img = new Image();
      img.src = c.image;
      this.charImages.set(c.id, img);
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
  }

  public start() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      this.runTime += dt;
      if (this.screen === 'PLAYING') {
        this.update(dt);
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

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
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
    this.audio.stopMusic();
  }

  public resize(width: number, height: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(240, height);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Offscreen lighting canvas at half resolution for silky FPS
    this.lightCanvas.width = Math.max(160, Math.floor(this.viewW * 0.5));
    this.lightCanvas.height = Math.max(120, Math.floor(this.viewH * 0.5));
  }

  public setCharacter(id: CharacterId) {
    this.characterId = id;
    this.audio.play('nav');
    this.emitHud();
  }

  public setDifficulty(id: DifficultyId) {
    this.difficultyId = id;
    this.audio.play('nav');
    this.emitHud();
  }

  public setScreen(screen: GameScreenState) {
    this.screen = screen;
    this.syncMusic();
    this.emitHud();
  }

  public toggleMute() {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public setVolume(volume: number) {
    this.audio.unlock();
    this.audio.setVolume(volume);
    this.emitHud();
  }

  private syncMusic() {
    if (this.screen === 'TITLE_MENU' || this.screen === 'CHARACTER_SELECT' || this.screen === 'PAUSED') {
      this.audio.setMusicMode('menu');
    } else if (this.screen === 'PLAYING') {
      const hasBoss = this.enemies.some((e) => e.archetype === 'guardian');
      this.audio.setMusicMode(hasBoss ? 'boss' : 'play');
    } else {
      this.audio.setMusicMode('menu');
    }
  }

  public startNewGame() {
    this.audio.unlock();
    this.level = 1;
    this.score = 0;
    this.elapsedSeconds = 0;
    this.totalEnemiesDefeated = 0;
    this.levelBonus = 0;
    this.loadLevel(1, true);
    this.screen = 'PLAYING';
    this.syncMusic();
    this.audio.play('restart');
    this.emitHud();
  }

  public nextLevel() {
    this.audio.unlock();
    this.level += 1;
    this.loadLevel(this.level, false);
    this.screen = 'PLAYING';
    this.syncMusic();
    this.audio.play('level');
    this.emitHud();
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.screen = 'PAUSED';
      this.syncMusic();
      this.audio.play('pause');
      this.emitHud();
    } else if (this.screen === 'PAUSED') {
      this.screen = 'PLAYING';
      this.syncMusic();
      this.audio.play('nav');
      this.emitHud();
    }
  }

  public returnToMenu() {
    this.keys.clear();
    this.touchMove = { x: 0, y: 0 };
    this.screen = 'TITLE_MENU';
    this.syncMusic();
    this.audio.play('nav');
    this.emitHud();
  }

  public handleKeyDown(code: string) {
    this.audio.unlock();
    this.keys.add(code);
    if (code === 'Space' && this.screen === 'PLAYING') {
      this.tryPlayerShoot();
    } else if (code === 'KeyE' && this.screen === 'PLAYING') {
      this.placeTrapBubble();
    } else if ((code === 'Escape' || code === 'KeyP') && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      this.togglePause();
    } else if (code === 'KeyR' && (this.screen === 'GAME_OVER' || this.screen === 'PAUSED')) {
      this.startNewGame();
    } else if (code === 'Enter' && this.screen === 'LEVEL_COMPLETE') {
      this.nextLevel();
    }
  }

  public handleKeyUp(code: string) {
    this.keys.delete(code);
  }

  public handleMouseMove(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = clientX - rect.left;
    this.mouse.y = clientY - rect.top;
    this.mouse.active = true;
  }

  public handleCanvasClick(clientX: number, clientY: number) {
    if (this.screen !== 'PLAYING') return;
    this.handleMouseMove(clientX, clientY);
    this.tryPlayerShoot(true);
  }

  public setTouchMove(dx: number, dy: number) {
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
  }

  private loadLevel(level: number, resetHp: boolean) {
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const profile = CHARACTER_BY_ID[this.characterId];
    const seedOffset = this.difficultyId === 'facile' ? 1 : this.difficultyId === 'normale' ? 2 : 3;

    this.maze = generateMaze(level, diff.cols, diff.rows, seedOffset);
    this.bubbles = [];
    this.traps = [];
    this.bubblesCollected = 0;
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
    this.player.trapCharges = resetHp ? 2 : Math.min(this.player.maxTrapCharges, this.player.trapCharges + 1);
    this.player.aimX = 1;
    this.player.aimY = 0;

    // Snap camera immediately on level start
    this.updateCamera(1);

    const floorCells = getFloorCells(this.maze).filter((c) => {
      const distStart = Math.hypot(c.col - this.maze.entrance.col, c.row - this.maze.entrance.row);
      return distStart > 2;
    });

    // Spawn bubbles centered inside floor tiles (fixes corner-offset bug!)
    const totalBubbles = Math.min(floorCells.length - 10, 14 + level * 3);
    const shuffled = [...floorCells].sort(() => Math.random() - 0.5);
    const usedKeys = new Set<string>();

    const specialPool: BubbleType[] = ['bonus', 'piege', 'lumiere', 'gel', 'bonus', 'malus'];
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
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }

    this.bubblesQuota = Math.max(5, Math.ceil(this.bubbles.length * diff.bubbleQuotaRatio));

    // Spawn enemies strictly far from entrance so players are never ambush-spawned
    const otherChars = CHARACTERS.filter((c) => c.id !== this.characterId);
    const enemyCandidates = shuffled.filter((c) => {
      if (usedKeys.has(`${c.row},${c.col}`)) return false;
      const d = Math.hypot(c.col - this.maze.entrance.col, c.row - this.maze.entrance.row);
      return d >= 8;
    });
    const enemyCount = diff.baseEnemies + Math.floor((level - 1) * 1.2);
    for (let i = 0; i < enemyCount && i < enemyCandidates.length; i++) {
      const cell = enemyCandidates[i];
      const sprite = otherChars[i % otherChars.length];
      const archetype: 'scout' | 'shooter' = i % 3 === 1 ? 'shooter' : 'scout';
      const size = 34;
      this.enemies.push({
        id: i + 1,
        x: cell.col * TILE_SIZE + (TILE_SIZE - size) / 2,
        y: cell.row * TILE_SIZE + (TILE_SIZE - size) / 2,
        size,
        speed: diff.enemySpeed + (level - 1) * 8 + (archetype === 'scout' ? 12 : -8),
        hp: archetype === 'shooter' ? 2 : 2 + Math.floor(level / 3),
        maxHp: archetype === 'shooter' ? 2 : 2 + Math.floor(level / 3),
        vision: diff.enemyVision + (archetype === 'shooter' ? 60 : 0),
        state: 'patrol',
        dirX: Math.random() > 0.5 ? 1 : -1,
        dirY: Math.random() > 0.5 ? 1 : -1,
        path: [],
        recalcTimer: Math.random() * 0.25,
        shootTimer: 0.9 + Math.random() * diff.enemyShootCooldown,
        frozenTimer: 0,
        trappedTimer: 0,
        hitFlash: 0,
        imageKey: sprite.id,
        archetype,
      });
    }

    // Spawn Portal Guardian boss near the exit from level 2 onward
    if (level >= 2) {
      const exitTile = this.maze.exitTiles[0];
      const bossRow = exitTile.row;
      const bossCol = Math.max(2, exitTile.col - 2);
      const bossSize = 46;
      const bossMaxHp = 6 + (level - 2) * 2;
      const bossSprite = otherChars[level % otherChars.length];
      this.enemies.push({
        id: 900 + level,
        x: bossCol * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        y: bossRow * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        size: bossSize,
        speed: diff.enemySpeed * 0.88 + Math.min(30, level * 5),
        hp: bossMaxHp,
        maxHp: bossMaxHp,
        vision: diff.enemyVision + 130,
        state: 'patrol',
        dirX: 0,
        dirY: 1,
        path: [],
        recalcTimer: 0.2,
        shootTimer: 1.4,
        frozenTimer: 0,
        trappedTimer: 0,
        hitFlash: 0,
        imageKey: bossSprite.id,
        archetype: 'guardian',
      });
    }

    this.revealFogOfWar();
  }

  private getCurrentLightRadius(): number {
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const profile = CHARACTER_BY_ID[this.characterId];
    const bonus = this.player.lightTimer > 0 ? 115 : 0;
    return diff.lightRadius + profile.lightBonus + bonus;
  }

  private revealFogOfWar() {
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const radius = this.getCurrentLightRadius();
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

  private moveWithWallSlide(entity: { x: number; y: number; size: number }, dx: number, dy: number): { hitX: boolean; hitY: boolean } {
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

    return { hitX, hitY };
  }

  private tryPlayerShoot(useMouse = false) {
    if (this.player.fireCooldown > 0) return;
    const profile = CHARACTER_BY_ID[this.characterId];
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;

    let dirX = this.player.aimX;
    let dirY = this.player.aimY;

    if (useMouse || this.mouse.active) {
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
    });

    this.player.fireCooldown = profile.fireCooldown;
    this.audio.play('shoot');
    this.spawnParticles(px + this.player.aimX * 18, py + this.player.aimY * 18, profile.projectileColor, 5, 90);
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
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);

    // Timers
    if (this.player.invulnTimer > 0) this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    if (this.player.fireCooldown > 0) this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    if (this.player.speedTimer > 0) this.player.speedTimer = Math.max(0, this.player.speedTimer - dt);
    if (this.player.slowTimer > 0) this.player.slowTimer = Math.max(0, this.player.slowTimer - dt);
    if (this.player.lightTimer > 0) this.player.lightTimer = Math.max(0, this.player.lightTimer - dt);
    if (this.player.freezeTimer > 0) this.player.freezeTimer = Math.max(0, this.player.freezeTimer - dt);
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
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA') || this.keys.has('KeyQ')) ix -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) ix += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW') || this.keys.has('KeyZ')) iy -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) iy += 1;

    const ilen = Math.hypot(ix, iy);
    if (ilen > 0) {
      ix /= ilen;
      iy /= ilen;
      if (!this.mouse.active) {
        this.player.aimX = ix;
        this.player.aimY = iy;
      }
    }

    const profile = CHARACTER_BY_ID[this.characterId];
    let speed = PLAYER_BASE_SPEED * profile.speedMult;
    if (this.player.speedTimer > 0) speed *= 1.38;
    if (this.player.slowTimer > 0) speed *= 0.65;

    this.moveWithWallSlide(this.player, ix * speed * dt, iy * speed * dt);
    this.revealFogOfWar();
    this.updateCamera(Math.min(1, dt * 7.5));

    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;

    // Bubbles (magnet for Magicienne + bobbing + burst particles)
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.phase += dt * 3.1;
      b.y = b.baseY + Math.sin(b.phase) * 3.5;

      const dist = Math.hypot(b.x - pCx, b.y - pCy);
      if (profile.magnetRadius > 0 && dist < profile.magnetRadius && dist > 1) {
        const pull = 220 * dt;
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
      const speedMult = this.player.freezeTimer > 0 ? 0 : 1;

      if (speedMult > 0) {
        if (dist <= e.vision) {
          if (e.state !== 'chase') {
            e.state = 'chase';
            e.recalcTimer = 0.25;
          }
        } else {
          e.state = 'patrol';
        }

        if (e.state === 'chase') {
          e.recalcTimer += dt;
          if (e.path.length === 0 || e.recalcTimer >= 0.35) {
            const start = { row: Math.floor(eCy / TILE_SIZE), col: Math.floor(eCx / TILE_SIZE) };
            e.path = findPathAStar(this.maze, start, playerCell);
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
              const step = Math.min(d, e.speed * dt);
              this.moveWithWallSlide(e, (dx / d) * step, (dy / d) * step);
            }
            if (d <= 6) e.path.shift();
          }

          // Enemy shooter fires single bolt; Guardian boss fires a 3-bolt fan spread
          if ((e.archetype === 'shooter' || e.archetype === 'guardian') && dist < e.vision * 1.05) {
            e.shootTimer -= dt;
            if (e.shootTimer <= 0 && hasLineOfSight(this.maze, eCx, eCy, pCx, pCy)) {
              const baseAngle = Math.atan2(pCy - eCy, pCx - eCx);
              const angles = e.archetype === 'guardian' ? [baseAngle - 0.24, baseAngle, baseAngle + 0.24] : [baseAngle];
              const projSpeed = e.archetype === 'guardian' ? 285 : 265;
              for (const ang of angles) {
                const dirX = Math.cos(ang);
                const dirY = Math.sin(ang);
                this.projectiles.push({
                  x: eCx + dirX * 18,
                  y: eCy + dirY * 18,
                  vx: dirX * projSpeed,
                  vy: dirY * projSpeed,
                  radius: e.archetype === 'guardian' ? 6.5 : 5.5,
                  owner: 'enemy',
                  color: e.archetype === 'guardian' ? '#f59e0b' : '#f43f5e',
                  life: 2.3,
                });
              }
              e.shootTimer = e.archetype === 'guardian' ? Math.max(1.2, diff.enemyShootCooldown * 0.85) : diff.enemyShootCooldown;
            }
          }
        } else {
          // Patrol with proper wall collision bouncing
          const { hitX, hitY } = this.moveWithWallSlide(e, e.dirX * e.speed * 0.65 * dt, e.dirY * e.speed * 0.65 * dt);
          if (hitX) e.dirX *= -1;
          if (hitY) e.dirY *= -1;
        }
      }

      // Enemy-player contact damage
      if (this.player.invulnTimer <= 0 && rectsOverlap(e.x, e.y, e.size, e.size, this.player.x, this.player.y, this.player.size, this.player.size)) {
        this.damagePlayer();
      }
    }

    // Projectiles (with wall collisions, safe single removal, and real enemy death!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || isWallAtWorld(this.maze, p.x, p.y)) {
        this.spawnParticles(p.x, p.y, p.color, 4, 80);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.owner === 'player') {
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const eCx = e.x + e.size / 2;
          const eCy = e.y + e.size / 2;
          if (Math.hypot(p.x - eCx, p.y - eCy) <= p.radius + e.size * 0.48) {
            e.hp -= 1;
            e.hitFlash = 0.16;
            if (p.slowsEnemy) e.frozenTimer = Math.max(e.frozenTimer, 1.5);
            this.spawnParticles(p.x, p.y, e.hp <= 0 ? '#fbbf24' : p.color, e.hp <= 0 ? 14 : 6, 140);
            if (e.hp <= 0) {
              const isBoss = e.archetype === 'guardian';
              const reward = isBoss ? 180 : 50;
              this.enemies.splice(j, 1);
              this.totalEnemiesDefeated += 1;
              this.addScore(reward);
              if (isBoss) {
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
                this.syncMusic();
                this.spawnParticles(eCx, eCy, '#f59e0b', 26, 185);
              }
              this.floatingTexts.push({
                x: eCx,
                y: eCy - 12,
                text: isBoss ? '+180 · +1 PV' : '+50',
                color: isBoss ? '#fbbf24' : '#fbbf24',
                life: isBoss ? 1.3 : 0.9,
                maxLife: isBoss ? 1.3 : 0.9,
              });
              this.audio.play('kill');
            }
            hit = true;
            break;
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      } else {
        if (Math.hypot(p.x - pCx, p.y - pCy) <= p.radius + this.player.size * 0.42) {
          this.damagePlayer();
          this.spawnParticles(p.x, p.y, '#f43f5e', 7, 110);
          this.projectiles.splice(i, 1);
        }
      }
    }

    // Particles & floating texts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Exit portal check
    const ex: Rect = this.maze.exitRect;
    if (
      this.bubblesCollected >= this.bubblesQuota &&
      rectsOverlap(this.player.x, this.player.y, this.player.size, this.player.size, ex.x, ex.y, ex.w, ex.h)
    ) {
      this.levelBonus = 100 + this.level * 25;
      this.addScore(this.levelBonus);
      this.screen = 'LEVEL_COMPLETE';
      this.audio.play('level');
      this.emitHud();
    }
  }

  private collectBubble(b: BubbleEntity) {
    const meta = BUBBLE_META[b.type];
    this.bubblesCollected += 1;
    this.addScore(meta.points);
    this.audio.play('bubble');
    this.spawnParticles(b.x, b.y, meta.color, 12, 130);
    this.floatingTexts.push({
      x: b.x,
      y: b.y - 12,
      text: meta.label,
      color: meta.color,
      life: 0.85,
      maxLife: 0.85,
    });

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

  private damagePlayer() {
    if (this.player.invulnTimer > 0) return;

    // Rechargeable shield absorbs the hit before HP is lost
    if (this.player.shieldActive) {
      const profile = CHARACTER_BY_ID[this.characterId];
      this.player.shieldActive = false;
      this.player.shieldCooldown = profile.shieldRecharge;
      this.player.invulnTimer = 1.0;
      this.screenShake = 5;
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

    this.player.hp -= 1;
    this.player.invulnTimer = 1.35;
    this.screenShake = 8;
    this.audio.play('hit');
    this.spawnParticles(this.player.x + this.player.size / 2, this.player.y + this.player.size / 2, '#f87171', 12, 140);

    if (this.player.hp <= 0) {
      this.screen = 'GAME_OVER';
      this.syncMusic();
      this.audio.play('gameover');
      this.emitHud();
    }
  }

  private addScore(points: number) {
    this.score += points;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        window.localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // Ignore storage errors
      }
    }
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed: number) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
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
    const biome = BIOMES[(this.level - 1) % BIOMES.length];

    ctx.fillStyle = `rgb(${biome.fogColor})`;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 1.4 : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 1.4 : 0;
    const camX = Math.round(this.camera.x + shakeX);
    const camY = Math.round(this.camera.y + shakeY);

    ctx.save();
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
        if (this.floorImg) {
          ctx.drawImage(this.floorImg, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = biome.floorOverlay;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#1b2230' : '#171d29';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
      }
    }

    // 2. Walls with brick texture & bevel depth
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        if (this.maze.grid[r][c] !== 1) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        if (this.wallImg) {
          ctx.drawImage(this.wallImg, x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = biome.wallOverlay;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = '#334155';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }
        ctx.fillStyle = biome.wallCap;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(x, y, TILE_SIZE, 4);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);
      }
    }

    // 3. Exit portal (double-tile height)
    const portalUnlocked = this.bubblesCollected >= this.bubblesQuota;
    const ex = this.maze.exitRect;
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 4.5);
    const portalColor = portalUnlocked ? '#10b981' : '#f59e0b';
    const portalGlow = portalUnlocked ? `rgba(16, 185, 129, ${0.28 + pulse * 0.24})` : `rgba(245, 158, 11, ${0.18 + pulse * 0.1})`;
    ctx.fillStyle = portalGlow;
    ctx.fillRect(ex.x - 4, ex.y - 4, ex.w + 8, ex.h + 8);
    ctx.fillStyle = portalUnlocked ? 'rgba(6, 78, 59, 0.85)' : 'rgba(69, 26, 3, 0.82)';
    ctx.fillRect(ex.x + 2, ex.y + 2, ex.w - 4, ex.h - 4);
    ctx.strokeStyle = portalColor;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(ex.x + 3, ex.y + 3, ex.w - 6, ex.h - 6);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(portalUnlocked ? 'SORTIE' : `${this.bubblesCollected}/${this.bubblesQuota}`, ex.x + ex.w / 2, ex.y + ex.h / 2);

    // 4. Bubbles centered in tiles with glossy highlight
    for (const b of this.bubbles) {
      if (b.x < camX - 40 || b.x > camX + this.viewW + 40 || b.y < camY - 40 || b.y > camY + this.viewH + 40) {
        continue;
      }
      const meta = BUBBLE_META[b.type];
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
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.stroke();

      if (b.type !== 'point') {
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        const glyph =
          b.type === 'bonus'
            ? '»'
            : b.type === 'malus'
              ? '!'
              : b.type === 'lumiere'
                ? '☀'
                : b.type === 'piege'
                  ? '◎'
                  : '*';
        ctx.fillText(glyph, b.x, b.y + 0.5);
      }
    }

    // 4b. Placed trap bubbles on the floor
    for (const tr of this.traps) {
      const r = tr.radius + Math.sin(tr.pulse) * 2.5;
      ctx.save();
      ctx.fillStyle = 'rgba(232, 121, 249, 0.22)';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f5d0fe';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Enemies & Portal Guardian boss
    for (const e of this.enemies) {
      const eCx = e.x + e.size / 2;
      const eCy = e.y + e.size / 2;
      const isBoss = e.archetype === 'guardian';
      const ring =
        e.trappedTimer > 0
          ? '#e879f9'
          : e.frozenTimer > 0 || this.player.freezeTimer > 0
            ? '#67e8f9'
            : e.hitFlash > 0
              ? '#ffffff'
              : isBoss
                ? '#f59e0b'
                : e.archetype === 'shooter'
                  ? '#f43f5e'
                  : '#fb923c';

      if (isBoss) {
        const aura = ctx.createRadialGradient(eCx, eCy, e.size * 0.2, eCx, eCy, e.size * 0.9);
        aura.addColorStop(0, 'rgba(245, 158, 11, 0.38)');
        aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(eCx, eCy, e.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      this.drawToken(e.imageKey, eCx, eCy, e.size / 2, ring, e.state === 'chase' || isBoss ? 0.98 : 0.76);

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
        ctx.fillStyle = isBoss ? '#f59e0b' : '#f43f5e';
        ctx.fillRect(eCx - bw / 2, e.y - (isBoss ? 12 : 9), bw * (e.hp / e.maxHp), isBoss ? 5 : 4);
        if (isBoss) {
          ctx.fillStyle = '#fde68a';
          ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('Gardien', eCx, e.y - 20);
        }
      }

      if (!isBoss && e.state === 'chase' && e.frozenTimer <= 0 && e.trappedTimer <= 0 && this.player.freezeTimer <= 0) {
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('!', eCx, e.y - 14);
      }
    }

    // 6. Player token (blinks during invulnerability) + rechargeable shield halo
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
    const profile = CHARACTER_BY_ID[this.characterId];
    const blinking = this.player.invulnTimer > 0 && Math.floor(this.player.invulnTimer * 14) % 2 === 0;
    if (!blinking) {
      if (this.player.shieldActive) {
        const sPulse = 0.5 + 0.5 * Math.sin(this.runTime * 4);
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 + sPulse * 0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pCx, pCy, this.player.size / 2 + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      this.drawToken(this.characterId, pCx, pCy, this.player.size / 2 + 1, profile.accent, 1);

      // Subtle directional aim chevron
      const angle = Math.atan2(this.player.aimY, this.player.aimX);
      ctx.save();
      ctx.translate(pCx + Math.cos(angle) * 23, pCy + Math.sin(angle) * 23);
      ctx.rotate(angle);
      ctx.fillStyle = profile.accent;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 7. Projectiles (in world coordinates — fixed vs Python camera bug!)
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x - 1.5, p.y - 1.5, p.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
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
      lCtx.fillStyle = `rgba(${biome.fogColor}, ${diff.darknessAlpha})`;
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

      // Exit portal glows through the fog too
      const exScreen = (ex.x + ex.w / 2 - camX) * scaleX;
      const eyScreen = (ex.y + ex.h / 2 - camY) * scaleY;
      const exitRad = (portalUnlocked ? 125 : 80) * scaleX;
      const eGrad = lCtx.createRadialGradient(exScreen, eyScreen, exitRad * 0.15, exScreen, eyScreen, exitRad);
      eGrad.addColorStop(0, 'rgba(0,0,0,0.95)');
      eGrad.addColorStop(1, 'rgba(0,0,0,0)');
      lCtx.fillStyle = eGrad;
      lCtx.beginPath();
      lCtx.arc(exScreen, eyScreen, exitRad, 0, Math.PI * 2);
      lCtx.fill();

      ctx.drawImage(this.lightCanvas, 0, 0, this.viewW, this.viewH);

      // Subtle compass pointer toward exit when portal is unlocked
      if (portalUnlocked && this.screen === 'PLAYING') {
        const dx = ex.x + ex.w / 2 - pCx;
        const dy = ex.y + ex.h / 2 - pCy;
        const d = Math.hypot(dx, dy);
        if (d > 140) {
          const angle = Math.atan2(dy, dx);
          const ax = pCx - camX + Math.cos(angle) * 56;
          const ay = pCy - camY + Math.sin(angle) * 56;
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(angle);
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.moveTo(9, 0);
          ctx.lineTo(-5, -6);
          ctx.lineTo(-2, 0);
          ctx.lineTo(-5, 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // 11. Mini-map with fog of war (bottom-right)
      if (this.screen === 'PLAYING') {
        this.renderMinimap(ctx, portalUnlocked);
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

  private renderMinimap(ctx: CanvasRenderingContext2D, portalUnlocked: boolean) {
    const mapMaxW = this.viewW < 640 ? 116 : 168;
    const cellPx = Math.max(2.5, Math.min(5, mapMaxW / this.maze.cols));
    const mw = this.maze.cols * cellPx;
    const mh = this.maze.rows * cellPx;
    const x0 = this.viewW - mw - 16;
    const y0 = this.viewH - mh - 16;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
    ctx.fillRect(x0 - 6, y0 - 6, mw + 12, mh + 12);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 6, y0 - 6, mw + 12, mh + 12);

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

    // Show exit beacon even before full exploration
    for (const et of this.maze.exitTiles) {
      ctx.fillStyle = portalUnlocked ? '#10b981' : '#f59e0b';
      ctx.fillRect(x0 + et.col * cellPx - 1, y0 + et.row * cellPx - 1, cellPx + 2, cellPx + 2);
    }

    // Enemies within vision
    const pCx = this.player.x + this.player.size / 2;
    const pCy = this.player.y + this.player.size / 2;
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

    // Player dot
    ctx.fillStyle = CHARACTER_BY_ID[this.characterId].accent;
    ctx.beginPath();
    ctx.arc(x0 + (pCx / TILE_SIZE) * cellPx, y0 + (pCy / TILE_SIZE) * cellPx, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private emitHud() {
    const profile = CHARACTER_BY_ID[this.characterId];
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
      portalUnlocked: this.bubblesCollected >= this.bubblesQuota,
      enemiesRemaining: this.enemies.length,
      enemiesDefeated: this.totalEnemiesDefeated,
      elapsedSeconds: this.elapsedSeconds,
      character: this.characterId,
      difficulty: this.difficultyId,
      effects,
      fireReadyRatio: Math.max(0, Math.min(1, 1 - this.player.fireCooldown / profile.fireCooldown)),
      shieldReady: this.player.shieldActive,
      shieldProgress,
      trapCharges: this.player.trapCharges,
      maxTrapCharges: this.player.maxTrapCharges,
      bossAlive: Boolean(boss),
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 0,
      muted: this.audio.isMuted(),
      volume: this.audio.getVolume(),
      levelBonus: this.levelBonus,
    });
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
