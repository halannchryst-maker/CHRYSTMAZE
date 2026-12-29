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
  RingEffect,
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
    abilityCooldown: 0,
    vortexTimer: 0,
  };
  private camera = { x: 0, y: 0 };
  private screenShake = 0;

  private bubbles: BubbleEntity[] = [];
  private traps: TrapBubbleEntity[] = [];
  private rings: RingEffect[] = [];
  private nextTrapId = 1;
  private bubblesCollected = 0;
  private bubblesQuota = 1;
  private keysCollected = 0;
  private keysTotal = 3;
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
  private doorOpenProgress = 0;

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

  public clearInputs() {
    this.keys.clear();
    this.touchMove = { x: 0, y: 0 };
  }

  public toggleMinimap() {
    this.minimapVisible = !this.minimapVisible;
    this.audio.play('nav');
    this.emitHud();
  }

  public startNewGame() {
    this.audio.unlock();
    this.clearInputs();
    this.mouse.active = false;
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
    this.clearInputs();
    this.level += 1;
    this.loadLevel(this.level, false);
    this.screen = 'PLAYING';
    this.syncMusic();
    this.audio.play('level');
    this.emitHud();
  }

  public togglePause() {
    if (this.screen === 'PLAYING') {
      this.clearInputs();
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
    this.clearInputs();
    this.screen = 'TITLE_MENU';
    this.syncMusic();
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

    if (key === ' ' && this.screen === 'PLAYING') {
      this.tryPlayerShoot();
    } else if (key === 'e' && this.screen === 'PLAYING') {
      this.placeTrapBubble();
    } else if ((key === 'f' || key === 'shift') && this.screen === 'PLAYING') {
      this.triggerActiveAbility();
    } else if (key === 'm' && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      this.toggleMinimap();
    } else if ((key === 'escape' || key === 'p') && (this.screen === 'PLAYING' || this.screen === 'PAUSED')) {
      this.togglePause();
    } else if (key === 'r' && (this.screen === 'GAME_OVER' || this.screen === 'PAUSED')) {
      this.startNewGame();
    } else if (key === 'enter' && this.screen === 'LEVEL_COMPLETE') {
      this.nextLevel();
    } else if (key === 'enter' && this.screen === 'TITLE_MENU') {
      this.startNewGame();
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

  public triggerTouchAbility() {
    this.audio.unlock();
    if (this.screen === 'PLAYING') {
      this.triggerActiveAbility();
    }
  }

  private triggerActiveAbility() {
    if (this.player.abilityCooldown > 0) return;
    const profile = CHARACTER_BY_ID[this.characterId];
    const px = this.player.x + this.player.size / 2;
    const py = this.player.y + this.player.size / 2;

    this.player.abilityCooldown = profile.abilityCooldown;
    this.audio.play('trap');

    switch (this.characterId) {
      case 'Sorcier': {
        // Solar Flash: expand light hugely and reveal fog of war around player
        this.player.lightTimer = Math.max(this.player.lightTimer, 4.5);
        this.revealFogOfWar(360);
        this.rings.push({ x: px, y: py, radius: 16, maxRadius: 290, color: '#fbbf24', life: 0.65, maxLife: 0.65 });
        this.spawnParticles(px, py, '#fbbf24', 18, 175);
        break;
      }
      case 'Archer': {
        // Piercing Arrow: passes through walls and pierces enemies for 2 damage
        let dx = this.player.aimX;
        let dy = this.player.aimY;
        if (this.mouse.active) {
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
          vx: (dx / len) * 640,
          vy: (dy / len) * 640,
          radius: 8,
          owner: 'player',
          color: '#34d399',
          life: 1.5,
          piercing: true,
          damage: 2,
          hitEnemyIds: new Set<number>(),
        });
        this.audio.play('shoot');
        this.spawnParticles(px + (dx / len) * 20, py + (dy / len) * 20, '#34d399', 12, 130);
        break;
      }
      case 'Mercenaire': {
        // Flash Dash: rapid safe substep dash with brief invulnerability
        let dx = 0;
        let dy = 0;
        if (this.keys.has('arrowleft') || this.keys.has('a') || this.keys.has('q')) dx -= 1;
        if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
        if (this.keys.has('arrowup') || this.keys.has('w') || this.keys.has('z')) dy -= 1;
        if (this.keys.has('arrowdown') || this.keys.has('s')) dy += 1;
        if (dx === 0 && dy === 0) {
          dx = this.player.aimX;
          dy = this.player.aimY;
        }
        const len = Math.hypot(dx, dy) || 1;
        const stepDx = (dx / len) * 18;
        const stepDy = (dy / len) * 18;
        for (let s = 0; s < 8; s++) {
          this.spawnParticles(this.player.x + this.player.size / 2, this.player.y + this.player.size / 2, '#fbbf24', 2, 55);
          this.moveWithWallSlide(this.player, stepDx, stepDy);
          this.clampPlayerToMazeAndDoor();
        }
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);
        break;
      }
      case 'Sorciere': {
        // Frost Wave: freezes and damages enemies within 175px
        this.rings.push({ x: px, y: py, radius: 14, maxRadius: 175, color: '#c084fc', life: 0.55, maxLife: 0.55 });
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j];
          const eCx = e.x + e.size / 2;
          const eCy = e.y + e.size / 2;
          if (Math.hypot(eCx - px, eCy - py) <= 175) {
            e.frozenTimer = Math.max(e.frozenTimer, e.archetype === 'guardian' ? 2.4 : 3.8);
            e.hp -= 1;
            e.hitFlash = 0.2;
            if (e.hp <= 0) {
              this.handleEnemyKilled(j, eCx, eCy);
            }
          }
        }
        this.spawnParticles(px, py, '#c084fc', 16, 150);
        break;
      }
      case 'Robot': {
        // Defensive Pulse: reactivates shield and clears nearby enemy projectiles
        this.player.shieldActive = true;
        this.player.shieldCooldown = 0;
        this.rings.push({ x: px, y: py, radius: 14, maxRadius: 195, color: '#60a5fa', life: 0.5, maxLife: 0.5 });
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          if (pr.owner === 'enemy' && Math.hypot(pr.x - px, pr.y - py) <= 210) {
            this.spawnParticles(pr.x, pr.y, '#60a5fa', 5, 75);
            this.projectiles.splice(i, 1);
          }
        }
        for (const e of this.enemies) {
          const eCx = e.x + e.size / 2;
          const eCy = e.y + e.size / 2;
          if (Math.hypot(eCx - px, eCy - py) <= 165) {
            e.frozenTimer = Math.max(e.frozenTimer, 1.3);
          }
        }
        this.audio.play('shield');
        break;
      }
      case 'Chevalier': {
        // Valiant Charge: armored dash dealing 2 damage to enemies struck
        let dx = 0;
        let dy = 0;
        if (this.keys.has('arrowleft') || this.keys.has('a') || this.keys.has('q')) dx -= 1;
        if (this.keys.has('arrowright') || this.keys.has('d')) dx += 1;
        if (this.keys.has('arrowup') || this.keys.has('w') || this.keys.has('z')) dy -= 1;
        if (this.keys.has('arrowdown') || this.keys.has('s')) dy += 1;
        if (dx === 0 && dy === 0) {
          dx = this.player.aimX;
          dy = this.player.aimY;
        }
        const len = Math.hypot(dx, dy) || 1;
        const struck = new Set<number>();
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.55);
        for (let s = 0; s < 8; s++) {
          this.moveWithWallSlide(this.player, (dx / len) * 16, (dy / len) * 16);
          this.clampPlayerToMazeAndDoor();
          const cx = this.player.x + this.player.size / 2;
          const cy = this.player.y + this.player.size / 2;
          this.spawnParticles(cx, cy, '#f87171', 2, 70);
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (struck.has(e.id)) continue;
            const eCx = e.x + e.size / 2;
            const eCy = e.y + e.size / 2;
            if (Math.hypot(eCx - cx, eCy - cy) <= this.player.size * 0.7 + e.size * 0.5) {
              struck.add(e.id);
              e.hp -= 2;
              e.hitFlash = 0.25;
              e.frozenTimer = Math.max(e.frozenTimer, 1.0);
              if (e.hp <= 0) this.handleEnemyKilled(j, eCx, eCy);
            }
          }
        }
        this.screenShake = 5;
        break;
      }
      case 'Magicienne': {
        // Bubble Vortex: pulls distant bubbles inward and boosts speed
        this.player.vortexTimer = 2.6;
        this.player.speedTimer = Math.max(this.player.speedTimer, 2.5);
        this.rings.push({ x: px, y: py, radius: 220, maxRadius: 24, color: '#2dd4bf', life: 0.55, maxLife: 0.55 });
        this.spawnParticles(px, py, '#2dd4bf', 16, 150);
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
    const reward = isBoss ? 180 : 50;
    this.enemies.splice(index, 1);
    this.totalEnemiesDefeated += 1;
    this.addScore(reward);
    if (isBoss) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
      this.syncMusic();
      this.spawnParticles(eCx, eCy, '#f59e0b', 26, 185);
      // Drop the Guardian's golden key fragment onto a safe open tile
      if (e.carriesKey) {
        const dropTileCol = Math.max(1, Math.min(this.maze.cols - 2, Math.floor(eCx / TILE_SIZE)));
        const dropTileRow = Math.max(1, Math.min(this.maze.rows - 2, Math.floor(eCy / TILE_SIZE)));
        let dropX = dropTileCol * TILE_SIZE + TILE_SIZE / 2;
        let dropY = dropTileRow * TILE_SIZE + TILE_SIZE / 2;
        if (this.maze.grid[dropTileRow][dropTileCol] !== 0) {
          const fallback = this.maze.exitTiles[0];
          dropX = Math.max(1, fallback.col - 2) * TILE_SIZE + TILE_SIZE / 2;
          dropY = fallback.row * TILE_SIZE + TILE_SIZE / 2;
        }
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
    this.floatingTexts.push({
      x: eCx,
      y: eCy - 12,
      text: isBoss ? (e.carriesKey ? '+180 · +1 PV · Clé !' : '+180 · +1 PV') : '+50',
      color: '#fbbf24',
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
  }

  private loadLevel(level: number, resetHp: boolean) {
    const diff = DIFFICULTY_BY_ID[this.difficultyId];
    const profile = CHARACTER_BY_ID[this.characterId];
    const seedOffset = this.difficultyId === 'facile' ? 1 : this.difficultyId === 'normale' ? 2 : 3;

    this.maze = generateMaze(level, diff.cols, diff.rows, seedOffset);
    this.bubbles = [];
    this.traps = [];
    this.rings = [];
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
    this.player.trapCharges = resetHp ? 2 : Math.min(this.player.maxTrapCharges, this.player.trapCharges + 1);
    this.player.abilityCooldown = 0;
    this.player.vortexTimer = 0;
    this.player.aimX = 1;
    this.player.aimY = 0;

    // Snap camera immediately on level start
    this.updateCamera(1);

    const floorCells = getFloorCells(this.maze).filter((c) => {
      const distStart = Math.hypot(c.col - this.maze.entrance.col, c.row - this.maze.entrance.row);
      return distStart > 2;
    });

    // Regular bubbles (score & bonus/malus effects)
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

    // Golden Key-Fragment Bubbles (spread far apart across reachable maze cells!)
    // Progression: Facile 3->4, Normale 4->5, Difficile 5->6
    this.keysTotal =
      this.difficultyId === 'facile'
        ? level >= 5 ? 4 : 3
        : this.difficultyId === 'normale'
          ? level >= 4 ? 5 : 4
          : level >= 5 ? 6 : 5;
    const bossCarriesLastKey = level >= 2;
    const floorKeysCount = Math.max(1, bossCarriesLastKey ? this.keysTotal - 1 : this.keysTotal);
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

    this.bubblesQuota = Math.max(5, Math.ceil(totalBubbles * diff.bubbleQuotaRatio));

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

    // Spawn Portal Guardian boss strictly on a guaranteed open tile inside the exit chamber
    if (level >= 2) {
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

      const bossSize = 38; // comfortable clearance inside 48px corridors
      const bossMaxHp = 6 + (level - 2) * 2;
      const bossSprite = otherChars[level % otherChars.length];
      this.enemies.push({
        id: 900 + level,
        x: chosen.col * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
        y: chosen.row * TILE_SIZE + (TILE_SIZE - bossSize) / 2,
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
        carriesKey: bossCarriesLastKey,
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

  private clampPlayerToMazeAndDoor() {
    const portalUnlockedNow = this.keysCollected >= this.keysTotal;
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
    const profile = CHARACTER_BY_ID[this.characterId];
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
    if (this.player.abilityCooldown > 0) this.player.abilityCooldown = Math.max(0, this.player.abilityCooldown - dt);
    if (this.player.vortexTimer > 0) this.player.vortexTimer = Math.max(0, this.player.vortexTimer - dt);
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

    const profile = CHARACTER_BY_ID[this.characterId];
    let speed = PLAYER_BASE_SPEED * profile.speedMult;
    if (this.player.speedTimer > 0) speed *= 1.38;
    if (this.player.slowTimer > 0) speed *= 0.65;

    this.moveWithWallSlide(this.player, ix * speed * dt, iy * speed * dt);
    this.clampPlayerToMazeAndDoor();

    // Smoothly swing double doors open once all key fragments are collected
    const portalUnlockedNow = this.keysCollected >= this.keysTotal;
    const targetOpen = portalUnlockedNow ? 1 : 0;
    this.doorOpenProgress += (targetOpen - this.doorOpenProgress) * Math.min(1, dt * 5.2);
    if (this.keyPulseFlash > 0) this.keyPulseFlash = Math.max(0, this.keyPulseFlash - dt * 1.8);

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
          // Normalized patrol with smooth corridor direction changes
          const dLen = Math.hypot(e.dirX, e.dirY) || 1;
          const ndx = e.dirX / dLen;
          const ndy = e.dirY / dLen;
          const { hitX, hitY } = this.moveWithWallSlide(e, ndx * e.speed * 0.65 * dt, ndy * e.speed * 0.65 * dt);
          if (hitX) e.dirX *= -1;
          if (hitY) e.dirY *= -1;
          if (hitX && hitY) {
            const pick = [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ][Math.floor(Math.random() * 4)];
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

    // Projectiles (with wall collisions, safe single removal, and real enemy death!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || (!p.piercing && isWallAtWorld(this.maze, p.x, p.y))) {
        this.spawnParticles(p.x, p.y, p.color, 4, 80);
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

    // Exit doorway check (unlocked only once ALL key fragments are collected)
    const ex: Rect = this.maze.exitRect;
    if (
      this.keysCollected >= this.keysTotal &&
      rectsOverlap(this.player.x, this.player.y, this.player.size, this.player.size, ex.x - 8, ex.y + 4, ex.w + 8, ex.h - 8)
    ) {
      this.clearInputs();
      this.levelBonus = 100 + this.level * 25;
      this.addScore(this.levelBonus);
      this.screen = 'LEVEL_COMPLETE';
      this.audio.play('level');
      this.emitHud();
    }
  }

  private collectBubble(b: BubbleEntity) {
    const meta = BUBBLE_META[b.type];

    if (b.type === 'cle') {
      this.keysCollected = Math.min(this.keysTotal, this.keysCollected + 1);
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
      this.clearInputs();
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

    // 3. Carved outer-wall exit doorway with hinged double oak/iron doors & radiant open portal
    const portalUnlocked = this.keysCollected >= this.keysTotal;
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

    // Heavy carved stone pillar jambs & beveled arch framing the outer-wall opening
    const stoneBase = '#475569';
    const stoneDark = '#1e293b';
    const stoneTrim = portalUnlocked ? '#34d399' : '#f59e0b';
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

    // Subtle crisp slate crest above the doorway showing key-fragment progress (never covering the door)
    const labelText = portalUnlocked ? 'SORTIE →' : `🔑 ${this.keysCollected}/${this.keysTotal}`;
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
          ctx.fillText(e.carriesKey ? 'Gardien 🔑' : 'Gardien', eCx, e.y - 20);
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

      // Brief golden radial flash when the full key is forged!
      if (this.keyPulseFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(250, 204, 21, ${this.keyPulseFlash * 0.18})`;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.restore();
      }

      // Subtle compass pointer toward exit (green when unlocked) or nearest key fragment (gold when locked)
      if (this.screen === 'PLAYING') {
        let targetX: number | null = null;
        let targetY: number | null = null;
        let pointerColor = '#10b981';

        if (portalUnlocked) {
          targetX = ex.x + ex.w / 2;
          targetY = ex.y + ex.h / 2;
          pointerColor = '#10b981';
        } else {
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
        }

        if (targetX !== null && targetY !== null) {
          const dx = targetX - pCx;
          const dy = targetY - pCy;
          const d = Math.hypot(dx, dy);
          if (d > (portalUnlocked ? 140 : 170)) {
            const angle = Math.atan2(dy, dx);
            const ax = pCx - camX + Math.cos(angle) * 56;
            const ay = pCy - camY + Math.sin(angle) * 56;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(angle);
            ctx.globalAlpha = portalUnlocked ? 0.95 : 0.7;
            ctx.fillStyle = pointerColor;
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
      }

      // 11. Safe, toggleable fog-of-war mini-map (never covers controls or active play)
      if (this.screen === 'PLAYING' && this.minimapVisible) {
        this.renderMinimap(ctx, portalUnlocked, camX, camY);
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

  private renderMinimap(ctx: CanvasRenderingContext2D, portalUnlocked: boolean, camX: number, camY: number) {
    const isMobile = this.viewW < 640;
    const mapMaxW = isMobile ? Math.min(96, this.viewW * 0.28) : Math.min(156, this.viewW * 0.18);
    const mapMaxH = isMobile ? Math.min(72, this.viewH * 0.16) : Math.min(118, this.viewH * 0.22);
    const cellPx = Math.max(1.5, Math.min(4.6, mapMaxW / this.maze.cols, mapMaxH / this.maze.rows));
    const mw = this.maze.cols * cellPx;
    const mh = this.maze.rows * cellPx;

    // On mobile, tuck neatly top-right below the HUD so it never collides with bottom touch controls.
    // On desktop, place bottom-left (opposite the bottom-right exit doorway!) and fade automatically
    // if the player, an enemy, or the exit doorway ever enters that corner.
    const x0 = isMobile ? Math.max(12, this.viewW - mw - 14) : 14;
    const y0 = isMobile ? 84 : Math.max(84, this.viewH - mh - 14);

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

    ctx.save();
    ctx.globalAlpha = playerNearMap ? 0.28 : 0.92;
    ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
    ctx.fillRect(x0 - 5, y0 - 5, mw + 10, mh + 10);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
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

    // Show exit beacon even before full exploration
    for (const et of this.maze.exitTiles) {
      ctx.fillStyle = portalUnlocked ? '#10b981' : '#f59e0b';
      ctx.fillRect(x0 + et.col * cellPx - 1, y0 + et.row * cellPx - 1, cellPx + 2, cellPx + 2);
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
      this.drawKeyIcon(ctx, mx, my, isMobile ? 0.52 : 0.62, isClose && pulse > 0.55 ? '#fef9c3' : '#facc15', '#422006');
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

    ctx.restore();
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
      keysCollected: this.keysCollected,
      keysTotal: this.keysTotal,
      bossCarriesKey: Boolean(boss?.carriesKey),
      portalUnlocked: this.keysCollected >= this.keysTotal,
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
      abilityName: profile.abilityName,
      abilityReady: this.player.abilityCooldown <= 0,
      abilityProgress: Math.max(0, Math.min(1, 1 - this.player.abilityCooldown / profile.abilityCooldown)),
      abilityRemaining: this.player.abilityCooldown,
      muted: this.audio.isMuted(),
      volume: this.audio.getVolume(),
      minimapVisible: this.minimapVisible,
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
