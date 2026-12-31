import type { HeroDecor } from './heroDecors';

export interface TileNeighbors {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export interface LightPocket {
  x: number;
  y: number;
  radius: number;
  seed: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '251, 191, 36';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return '251, 191, 36';
  return `${r}, ${g}, ${b}`;
}

function drawSkullMini(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number, eyeColor = '#0b0a10') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, -1, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-3.4, 2.2, 6.8, 3.2);
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(-2, -0.5, 1.35, 0, Math.PI * 2);
  ctx.arc(2, -0.5, 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-0.5, 1.3, 1, 1.3);
  ctx.fillRect(-2.1, 3.8, 0.9, 1.6);
  ctx.fillRect(-0.4, 3.8, 0.9, 1.6);
  ctx.fillRect(1.3, 3.8, 0.9, 1.6);
  ctx.restore();
}

function drawLeafPuff(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  dark: string,
  mid: string,
  light: string,
) {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mid;
  ctx.beginPath();
  ctx.arc(cx - r * 0.14, cy - r * 0.08, r * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(cx - r * 0.28, cy - r * 0.26, r * 0.44, 0, Math.PI * 2);
  ctx.fill();
}

function drawRoseCluster(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string, center: string, radius = 4) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - 2, cy, radius * 0.72, 0, Math.PI * 2);
  ctx.arc(cx + 2, cy - 1, radius * 0.72, 0, Math.PI * 2);
  ctx.arc(cx, cy + 2, radius * 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = center;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draws a fully custom floor texture per hero universe & sub-decor
 * (completely replacing the generic brick/stone background).
 */
export function renderHeroFloorTile(
  ctx: CanvasRenderingContext2D,
  decor: HeroDecor,
  x: number,
  y: number,
  r: number,
  c: number,
  seed: number,
  s: number,
  time: number,
): void {
  const alt = (r + c) % 2 === 0;
  const mod = seed % 100;
  const id = decor.id;

  switch (decor.ambientStyle) {
    // ── 1. SORCIER — Labyrinthe hanté ──────────────────────────────────────────
    case 'astral': {
      // Lighter slate crypt flagstones so walkable corridors clearly stand apart from dark walls
      ctx.fillStyle = alt ? shadeHex(decor.stoneDark, 1.9) : shadeHex(decor.stoneDark, 1.62);
      ctx.fillRect(x, y, s, s);
      // Irregular stone slab inlay
      ctx.fillStyle = `rgba(${decor.ambientRgb}, 0.08)`;
      ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);

      if (id.includes('geoles')) {
        // Iron dungeon drainage grates
        if (mod < 30) {
          ctx.fillStyle = 'rgba(2, 6, 12, 0.75)';
          ctx.fillRect(x + 8, y + 8, s - 16, s - 16);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
          ctx.lineWidth = 1.5;
          for (let i = 12; i < s - 10; i += 6) {
            ctx.beginPath();
            ctx.moveTo(x + i, y + 8);
            ctx.lineTo(x + i, y + s - 8);
            ctx.stroke();
          }
          ctx.strokeRect(x + 8, y + 8, s - 16, s - 16);
        }
      }

      if (mod < 24) {
        // Jagged crypt crack
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x + 6 + (seed % 10), y + 8);
        ctx.lineTo(x + s * 0.5, y + s * 0.48);
        ctx.lineTo(x + s - 8 - ((seed >>> 3) % 8), y + s - 10);
        ctx.stroke();
      } else if (mod < 40) {
        // Subtle ghostly mist puddle
        const pulse = 0.08 + 0.04 * Math.sin(time * 2 + seed);
        ctx.fillStyle = `rgba(${decor.ambientRgb}, ${pulse.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(x + s * 0.5, y + s * 0.55, 14, 8, (seed % 3) * 0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (mod < 50) {
        // Tiny scattered bone chip or dead root
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 12, y + s - 14);
        ctx.lineTo(x + 24, y + s - 20);
        ctx.stroke();
      }
      break;
    }

    // ── 2. ARCHER — Forêt style Robin des Bois ─────────────────────────────────
    case 'leaves': {
      const isAutumn = id.includes('automne');
      const isBridge = id.includes('pont');
      const isMist = id.includes('brumes');
      const baseA = isAutumn ? '#5d4226' : isMist ? '#28413c' : '#334d2d';
      const baseB = isAutumn ? '#4f3720' : isMist ? '#223834' : '#294125';

      ctx.fillStyle = alt ? baseA : baseB;
      ctx.fillRect(x, y, s, s);

      if (isBridge && ((r + c) % 3 !== 0 || mod < 48)) {
        // Rustic woodland plank walkway
        ctx.fillStyle = '#4a321f';
        ctx.fillRect(x, y, s, s);
        for (let py = 2; py < s; py += 12) {
          ctx.fillStyle = (py / 12) % 2 === 0 ? '#5c3f26' : '#4f3520';
          ctx.fillRect(x + 1, y + py, s - 2, 10);
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(x + 1, y + py + 9, s - 2, 1.5);
          // Nail dots
          ctx.fillStyle = '#291c12';
          ctx.fillRect(x + 4, y + py + 4, 2, 2);
          ctx.fillRect(x + s - 6, y + py + 4, 2, 2);
        }
        break;
      }

      // Organic dirt path speckles & grass blades (zero brick grid!)
      ctx.fillStyle = isAutumn ? 'rgba(180, 120, 62, 0.12)' : 'rgba(74, 222, 128, 0.08)';
      ctx.beginPath();
      ctx.ellipse(x + 14 + (seed % 18), y + 14 + ((seed >>> 4) % 18), 11, 7, (seed % 4) * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Stepping cobbles occasionally on forest trail
      if (mod < 18) {
        ctx.fillStyle = isAutumn ? 'rgba(168, 146, 124, 0.28)' : 'rgba(148, 163, 140, 0.24)';
        ctx.beginPath();
        ctx.ellipse(x + s * 0.45, y + s * 0.55, 8, 5.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x + s * 0.72, y + s * 0.34, 4.5, 3.2, -0.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (mod < 44) {
        // Tiny blades of grass
        const gx = x + 10 + (seed % 26);
        const gy = y + 14 + ((seed >>> 5) % 24);
        ctx.strokeStyle = isAutumn ? '#b45309' : isMist ? '#5eead4' : '#4ade80';
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 3, gy - 6);
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 1, gy - 7);
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 4, gy - 5);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (mod < 60) {
        // Fallen leaves
        const lx = x + 12 + (seed % 24);
        const ly = y + 12 + ((seed >>> 3) % 24);
        ctx.fillStyle = isAutumn ? (mod % 2 === 0 ? '#f59e0b' : '#ea580c') : '#22c55e';
        ctx.globalAlpha = isAutumn ? 0.55 : 0.34;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4.5, 2.2, (seed % 6) * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (mod < 66 && !isAutumn) {
        // Tiny white/gold wildflower
        const fx = x + 12 + (seed % 24);
        const fy = y + 12 + ((seed >>> 2) % 24);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(fx - 2, fy, 1.2, 0, Math.PI * 2);
        ctx.arc(fx + 2, fy, 1.2, 0, Math.PI * 2);
        ctx.arc(fx, fy - 2, 1.2, 0, Math.PI * 2);
        ctx.arc(fx, fy + 2, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      break;
    }

    // ── 3. MERCENAIRE — Désert ─────────────────────────────────────────────────
    case 'embers': {
      const isOasis = id.includes('oasis');
      const isCanyon = id.includes('canyon');
      const isTemple = id.includes('temple') || id.includes('ruines') || id.includes('obelisques');
      const sandA = isCanyon ? '#915235' : isOasis ? '#8e7849' : '#a27c47';
      const sandB = isCanyon ? '#7f462d' : isOasis ? '#7d683d' : '#916d3d';

      ctx.fillStyle = alt ? sandA : sandB;
      ctx.fillRect(x, y, s, s);

      if (isTemple && mod < 38) {
        // Sun-bleached ancient sandstone paving slab partially buried in sand
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 4.5, y + 4.5, s - 9, s - 9);
      } else {
        // Wind-blown desert dune ripples
        ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.22)`;
        ctx.lineWidth = 1.6;
        for (let wy = 10; wy < s; wy += 14) {
          ctx.beginPath();
          ctx.moveTo(x, y + wy);
          ctx.quadraticCurveTo(x + s * 0.35, y + wy - 4, x + s * 0.65, y + wy + 2);
          ctx.quadraticCurveTo(x + s * 0.85, y + wy + 4, x + s, y + wy);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(69, 26, 3, 0.28)';
        ctx.lineWidth = 1;
        for (let wy = 12; wy < s; wy += 14) {
          ctx.beginPath();
          ctx.moveTo(x, y + wy);
          ctx.quadraticCurveTo(x + s * 0.35, y + wy - 4, x + s * 0.65, y + wy + 2);
          ctx.quadraticCurveTo(x + s * 0.85, y + wy + 4, x + s, y + wy);
          ctx.stroke();
        }
      }

      if (isOasis && mod < 20) {
        // Shimmering oasis water puddle on the sand
        const shimmer = 0.22 + 0.08 * Math.sin(time * 3 + seed);
        ctx.fillStyle = `rgba(56, 189, 248, ${shimmer.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(x + s * 0.5, y + s * 0.5, 13, 9, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + s * 0.45, y + s * 0.46, 5, 0.3, 2.2);
        ctx.stroke();
      } else if (mod >= 55 && mod < 74) {
        // Desert pebbles & dry grit
        ctx.fillStyle = 'rgba(253, 230, 138, 0.32)';
        ctx.beginPath();
        ctx.arc(x + 12 + (seed % 20), y + 14 + ((seed >>> 4) % 20), 2.1, 0, Math.PI * 2);
        ctx.arc(x + 22 + ((seed >>> 2) % 14), y + 26 + ((seed >>> 6) % 12), 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    // ── 4. SORCIÈRE — Gothique ─────────────────────────────────────────────────
    case 'shards': {
      const isVelvet = id.includes('velours') || id.includes('roses');
      const isLibrary = id.includes('bibliotheque');

      // Lifted gothic slate flagstones so walkways pop crisply against obsidian tombstones & walls
      ctx.fillStyle = alt ? '#312741' : '#261e34';
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.16)`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);

      if (isLibrary && mod < 45) {
        // Dark aged mahogany floorboards
        ctx.fillStyle = alt ? '#2c191c' : '#241417';
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        for (let py = 12; py < s; py += 12) {
          ctx.beginPath();
          ctx.moveTo(x, y + py);
          ctx.lineTo(x + s, y + py);
          ctx.stroke();
        }
      } else {
        // Gothic diamond center tile
        ctx.fillStyle = isVelvet ? 'rgba(136, 19, 55, 0.22)' : `rgba(${decor.ambientRgb}, 0.08)`;
        ctx.beginPath();
        ctx.moveTo(x + s * 0.5, y + 5);
        ctx.lineTo(x + s - 5, y + s * 0.5);
        ctx.lineTo(x + s * 0.5, y + s - 5);
        ctx.lineTo(x + 5, y + s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(${decor.ambientAltRgb}, 0.18)`;
        ctx.stroke();
      }

      if (isVelvet && mod < 32) {
        // Scattered crimson dead rose petals
        ctx.fillStyle = 'rgba(225, 29, 72, 0.52)';
        ctx.beginPath();
        ctx.ellipse(x + 12 + (seed % 20), y + 12 + ((seed >>> 3) % 20), 3.2, 1.8, 0.6, 0, Math.PI * 2);
        ctx.ellipse(x + 26 + ((seed >>> 2) % 10), y + 28 + ((seed >>> 5) % 10), 2.4, 1.5, -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (id.includes('vitraux') && mod < 22) {
        // Soft colored stained-glass light pool cast onto the floor
        const colors = ['rgba(192,132,252,0.16)', 'rgba(244,63,94,0.14)', 'rgba(56,189,248,0.14)'];
        ctx.fillStyle = colors[seed % colors.length];
        ctx.fillRect(x + 6, y + 6, s - 12, s - 12);
      }
      break;
    }

    // ── 5. ROBOT — Technologie futuriste ───────────────────────────────────────
    case 'sparks': {
      // Sleek brushed metallic sci-fi floor plates lifted above dark server-rack walls
      ctx.fillStyle = alt ? '#1c2d48' : '#16243a';
      ctx.fillRect(x, y, s, s);
      // Inner recessed steel plate
      ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.2)`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, s - 5, s - 5);
      // Micro corner bolts
      ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
      ctx.fillRect(x + 5, y + 5, 2, 2);
      ctx.fillRect(x + s - 7, y + 5, 2, 2);
      ctx.fillRect(x + 5, y + s - 7, 2, 2);
      ctx.fillRect(x + s - 7, y + s - 7, 2, 2);

      if (id.includes('baie_reacteurs') || id.includes('atelier')) {
        // Metal cooling grate tiles
        if (mod < 30) {
          ctx.fillStyle = 'rgba(2, 6, 16, 0.65)';
          ctx.fillRect(x + 8, y + 8, s - 16, s - 16);
          ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.28)`;
          for (let gy = 12; gy < s - 9; gy += 5) {
            ctx.beginPath();
            ctx.moveTo(x + 10, y + gy);
            ctx.lineTo(x + s - 10, y + gy);
            ctx.stroke();
          }
        }
      } else if (id.includes('passerelle')) {
        // Holographic translucent hex lattice
        ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.25)`;
        ctx.beginPath();
        ctx.moveTo(x + s * 0.25, y + 6);
        ctx.lineTo(x + s * 0.75, y + 6);
        ctx.lineTo(x + s - 6, y + s * 0.5);
        ctx.lineTo(x + s * 0.75, y + s - 6);
        ctx.lineTo(x + s * 0.25, y + s - 6);
        ctx.lineTo(x + 6, y + s * 0.5);
        ctx.closePath();
        ctx.stroke();
      } else {
        // Animated PCB data circuit traces
        if (alt) {
          const glow = 0.35 + 0.3 * Math.sin(time * 3.2 + r * 0.7 + c * 0.5);
          ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.28)`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x, y + s * 0.35);
          ctx.lineTo(x + s * 0.45, y + s * 0.35);
          ctx.lineTo(x + s * 0.55, y + s * 0.65);
          ctx.lineTo(x + s, y + s * 0.65);
          ctx.stroke();
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, ${glow.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x + s * 0.5, y + s * 0.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    // ── 6. CHEVALIER — Royaume ─────────────────────────────────────────────────
    case 'banners': {
      const isDrawbridge = id.includes('pont_levis');
      const isCourtyard = id.includes('cour_honneur') || id.includes('remparts');
      const isCarpet = id.includes('trone') || id.includes('bastion') || id.includes('donjon');

      if (isDrawbridge) {
        // Heavy oak castle bridge planks
        ctx.fillStyle = '#4b3621';
        ctx.fillRect(x, y, s, s);
        for (let py = 0; py < s; py += 12) {
          ctx.fillStyle = (py / 12) % 2 === 0 ? '#5c4329' : '#4f3822';
          ctx.fillRect(x, y + py + 1, s, 10);
          ctx.fillStyle = '#1f160d';
          ctx.fillRect(x, y + py + 11, s, 1);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x + 5, y + py + 4, 2, 2);
          ctx.fillRect(x + s - 7, y + py + 4, 2, 2);
        }
        break;
      }

      if (isCourtyard) {
        // Warm sunlit royal cobblestone courtyard
        ctx.fillStyle = alt ? '#4a5263' : '#3f4656';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
        drawRoundedRect(ctx, x + 2, y + 2, s * 0.48 - 2, s * 0.48 - 2, 3);
        ctx.fill();
        drawRoundedRect(ctx, x + s * 0.52, y + 2, s * 0.48 - 2, s * 0.48 - 2, 3);
        ctx.fill();
        drawRoundedRect(ctx, x + 2, y + s * 0.52, s * 0.48 - 2, s * 0.48 - 2, 3);
        ctx.fill();
        drawRoundedRect(ctx, x + s * 0.52, y + s * 0.52, s * 0.48 - 2, s * 0.48 - 2, 3);
        ctx.fill();
        break;
      }

      // Grand palace checkerboard marble with gold corner filigree
      ctx.fillStyle = alt ? '#424b61' : '#333b4e';
      ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
      if (isCarpet && r % 2 === 1 && c % 2 === 1 && mod < 45) {
        // Subtle royal gold crest star on palace marble
        ctx.fillStyle = `rgba(${decor.ambientRgb}, 0.26)`;
        ctx.beginPath();
        ctx.moveTo(x + s * 0.5, y + 12);
        ctx.lineTo(x + s - 12, y + s * 0.5);
        ctx.lineTo(x + s * 0.5, y + s - 12);
        ctx.lineTo(x + 12, y + s * 0.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
        ctx.fillRect(x + 3, y + 3, 2, 2);
        ctx.fillRect(x + s - 5, y + s - 5, 2, 2);
      }
      break;
    }

    // ── 7. MAGICIENNE — Conte de fées ──────────────────────────────────────────
    case 'pearls': {
      const isCandy = id.includes('sucre');
      const isRainbow = id.includes('arc_en_ciel');
      const isForest = id.includes('lucioles') || id.includes('serre') || id.includes('jardin');

      if (isCandy) {
        // Pastel cream & strawberry wafer checkerboard
        ctx.fillStyle = alt ? '#593a59' : '#4a2f4d';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = alt ? 'rgba(251, 207, 232, 0.2)' : 'rgba(254, 240, 138, 0.14)';
        ctx.fillRect(x + 3, y + 3, s - 6, s - 6);
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.26)';
        ctx.strokeRect(x + 3.5, y + 3.5, s - 7, s - 7);
      } else if (isRainbow) {
        // Soft shimmering rainbow-tinted path tiles
        ctx.fillStyle = '#332b50';
        ctx.fillRect(x, y, s, s);
        const stripes = [
          'rgba(244,114,182,0.18)',
          'rgba(251,191,36,0.16)',
          'rgba(52,211,153,0.16)',
          'rgba(96,165,250,0.18)',
          'rgba(192,132,252,0.18)',
        ];
        ctx.fillStyle = stripes[(r + c) % stripes.length];
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      } else if (isForest) {
        // Enchanted velvety twilight meadow lifted cleanly above fairy obstacles
        ctx.fillStyle = alt ? '#2f454d' : '#273a41';
        ctx.fillRect(x, y, s, s);
        if (mod < 30) {
          ctx.fillStyle = `rgba(${decor.ambientRgb}, 0.18)`;
          ctx.beginPath();
          ctx.ellipse(x + s * 0.5, y + s * 0.5, 13, 9, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (mod >= 30 && mod < 52) {
          const glow = 0.45 + 0.35 * Math.sin(time * 2.8 + seed);
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, ${glow.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x + 12 + (seed % 24), y + 12 + ((seed >>> 3) % 24), 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Luminous pearlescent palace mosaic with delicate gold circles
        ctx.fillStyle = alt ? '#37315a' : '#2d284b';
        ctx.fillRect(x, y, s, s);
        ctx.strokeStyle = `rgba(${decor.ambientRgb}, 0.24)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + s * 0.5, y + s * 0.5, s * 0.32, 0, Math.PI * 2);
        ctx.stroke();
        if (mod < 38) {
          ctx.fillStyle = `rgba(${decor.ambientAltRgb}, 0.35)`;
          ctx.beginPath();
          ctx.arc(x + s * 0.5, y + s * 0.5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }
}

/**
 * Draws truly unique wall textures AND full environmental obstacle props
 * replacing plain bricks (trees, bushes, tombstones, cacti, pyramids,
 * server racks, castle towers, fairy mushrooms, etc.).
 */
export function renderHeroWallTile(
  ctx: CanvasRenderingContext2D,
  decor: HeroDecor,
  x: number,
  y: number,
  _r: number,
  _c: number,
  seed: number,
  s: number,
  isBorder: boolean,
  neighbors: TileNeighbors,
  decorIntensity: number,
  time: number,
): void {
  const mod = seed % 100;
  const cx = x + s * 0.5;
  const cy = y + s * 0.5;
  const id = decor.id;

  // Grounded ambient occlusion shadow + subtle solid footprint rim on exposed edges
  const drawWallEdgeShadows = () => {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    if (!neighbors.down) ctx.fillRect(x, y + s - 4, s, 4);
    if (!neighbors.right) ctx.fillRect(x + s - 3, y, 3, s);
    if (!neighbors.left) ctx.fillRect(x, y, 2, s);
    if (!neighbors.up) ctx.fillRect(x, y, s, 2);
  };

  // Distinct luminous aura around the foot/border of every wall touching a walkable floor tile
  // so players immediately see impassable boundaries across every decor
  const drawWallFootAura = () => {
    const auraRgb = hexToRgbString(decor.wallCap);
    const pulse = 0.86 + 0.14 * Math.sin(time * 2.4);

    if (!neighbors.down) {
      // Strongest glowing floor spill at the foot of the wall
      const grad = ctx.createLinearGradient(0, y + s, 0, y + s + 10);
      grad.addColorStop(0, `rgba(${auraRgb}, ${(0.44 * pulse).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(${auraRgb}, ${(0.18 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${auraRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + s, s, 10);

      // Crisp dark contact shadow + glowing barrier rim right on the collision edge
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillRect(x, y + s - 1, s, 1.5);
      ctx.fillStyle = `rgba(${auraRgb}, ${(0.88 * pulse).toFixed(3)})`;
      ctx.fillRect(x, y + s - 3, s, 2.2);
    }

    if (!neighbors.up) {
      const grad = ctx.createLinearGradient(0, y, 0, y - 6);
      grad.addColorStop(0, `rgba(${auraRgb}, ${(0.28 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${auraRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y - 6, s, 6);

      ctx.fillStyle = `rgba(${auraRgb}, ${(0.72 * pulse).toFixed(3)})`;
      ctx.fillRect(x, y, s, 1.8);
    }

    if (!neighbors.left) {
      const grad = ctx.createLinearGradient(x, 0, x - 6, 0);
      grad.addColorStop(0, `rgba(${auraRgb}, ${(0.28 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${auraRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x - 6, y, 6, s);

      ctx.fillStyle = `rgba(${auraRgb}, ${(0.72 * pulse).toFixed(3)})`;
      ctx.fillRect(x, y, 1.8, s);
    }

    if (!neighbors.right) {
      const grad = ctx.createLinearGradient(x + s, 0, x + s + 6, 0);
      grad.addColorStop(0, `rgba(${auraRgb}, ${(0.28 * pulse).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${auraRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(x + s, y, 6, s);

      ctx.fillStyle = `rgba(${auraRgb}, ${(0.72 * pulse).toFixed(3)})`;
      ctx.fillRect(x + s - 1.8, y, 1.8, s);
    }

    // Subtle crisp corner dots on exposed outer corners for instant corridor reading
    ctx.fillStyle = `rgba(${auraRgb}, ${(0.95 * pulse).toFixed(3)})`;
    if (!neighbors.down && !neighbors.left) ctx.fillRect(x, y + s - 3, 3, 3);
    if (!neighbors.down && !neighbors.right) ctx.fillRect(x + s - 3, y + s - 3, 3, 3);
    if (!neighbors.up && !neighbors.left) ctx.fillRect(x, y, 3, 3);
    if (!neighbors.up && !neighbors.right) ctx.fillRect(x + s - 3, y, 3, 3);
  };

  switch (decor.ambientStyle) {
    // ── 1. SORCIER — Labyrinthe hanté (ossuaire, arbres morts, geôles, cercueils) ──
    case 'astral': {
      // Base crumbling crypt stone
      ctx.fillStyle = shadeHex(decor.stoneDark, 0.95);
      ctx.fillRect(x, y, s, s);
      // Irregular weathered stone courses
      ctx.fillStyle = shadeHex(decor.stoneBase, 0.72);
      drawRoundedRect(ctx, x + 2, y + 2, 20, 14, 2);
      ctx.fill();
      drawRoundedRect(ctx, x + 24, y + 2, 22, 14, 2);
      ctx.fill();
      drawRoundedRect(ctx, x + 2, y + 18, 14, 13, 2);
      ctx.fill();
      drawRoundedRect(ctx, x + 18, y + 18, 28, 13, 2);
      ctx.fill();
      drawRoundedRect(ctx, x + 2, y + 33, 26, 13, 2);
      ctx.fill();
      drawRoundedRect(ctx, x + 30, y + 33, 16, 13, 2);
      ctx.fill();

      // Top eerie edge highlight
      ctx.fillStyle = decor.wallCap;
      ctx.globalAlpha = 0.45 + decorIntensity * 0.2;
      ctx.fillRect(x, y, s, 3);
      ctx.globalAlpha = 1;

      if (!isBorder && mod < 26) {
        // OSSUAIRE: dark recessed alcove filled with stacked skulls
        ctx.fillStyle = '#07040c';
        drawRoundedRect(ctx, x + 5, y + 7, s - 10, s - 12, 6);
        ctx.fill();
        ctx.strokeStyle = shadeHex(decor.stoneTrim, 0.5);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        drawSkullMini(ctx, x + 16, y + 22, 0.95, decor.torchColor);
        drawSkullMini(ctx, x + 32, y + 22, 0.95, decor.torchColor);
        drawSkullMini(ctx, x + 24, y + 33, 1.0, '#09050f');
      } else if (!isBorder && mod < 46) {
        // ARBRE MORT TORTURÉ (bare gnarled spooky tree over dark soil)
        ctx.fillStyle = '#100a17';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#241b2e';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 6, 18, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Gnarled trunk & skeletal branches
        ctx.strokeStyle = '#3b2d47';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, y + s - 6);
        ctx.lineTo(cx, cy + 2);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 3);
        ctx.lineTo(cx - 12, y + 10);
        ctx.moveTo(cx, cy + 1);
        ctx.lineTo(cx + 11, y + 8);
        ctx.moveTo(cx - 1, cy - 2);
        ctx.lineTo(cx - 5, y + 6);
        ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#6b5a7d';
        ctx.beginPath();
        ctx.moveTo(cx - 12, y + 10);
        ctx.lineTo(cx - 17, y + 15);
        ctx.moveTo(cx + 11, y + 8);
        ctx.lineTo(cx + 17, y + 14);
        ctx.stroke();
        // Eerie floating wisp near branches
        const wispA = 0.55 + 0.35 * Math.sin(time * 3.4 + seed);
        ctx.fillStyle = `rgba(${decor.ambientRgb}, ${wispA.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx + 10, y + 18 + Math.sin(time * 2.5 + seed) * 2, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (!isBorder && mod < 62) {
        // CERCUEIL / STÈLE HANTÉE
        ctx.fillStyle = '#181020';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#3b2218';
        ctx.beginPath();
        ctx.moveTo(cx - 7, y + 7);
        ctx.lineTo(cx + 7, y + 7);
        ctx.lineTo(cx + 12, y + 18);
        ctx.lineTo(cx + 8, y + s - 7);
        ctx.lineTo(cx - 8, y + s - 7);
        ctx.lineTo(cx - 12, y + 18);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Cross on coffin
        ctx.strokeStyle = decor.stoneTrim;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx, y + 12);
        ctx.lineTo(cx, y + 32);
        ctx.moveTo(cx - 6, y + 18);
        ctx.lineTo(cx + 6, y + 18);
        ctx.stroke();
      } else if (id.includes('geoles') && mod < 82) {
        // Iron prison cell bars over dark void
        ctx.fillStyle = '#05080d';
        ctx.fillRect(x + 3, y + 3, s - 6, s - 6);
        for (let bx = 9; bx < s - 6; bx += 7) {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(x + bx, y + 3, 2.6, s - 6);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x + bx, y + 3, 0.9, s - 6);
        }
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 3, y + 16, s - 6, 3);
        ctx.fillRect(x + 3, y + s - 16, s - 6, 3);
      } else if (mod >= 82 && mod < 94) {
        // Blinking ghostly eyes peering from inside the wall shadows!
        const blink = Math.sin(time * 2.1 + seed) > -0.82;
        if (blink) {
          ctx.fillStyle = decor.torchColor;
          ctx.shadowColor = decor.torchColor;
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.ellipse(cx - 7, cy, 3.2, 2, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 7, cy, 3.2, 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
      drawWallEdgeShadows();
      break;
    }

    // ── 2. ARCHER — Forêt Robin des Bois (ARBRES, BUISSONS, SOUCHES, CIBLES) ───
    case 'leaves': {
      const isAutumn = id.includes('automne');
      const isMist = id.includes('brumes');
      const isCamp = id.includes('campement') || id.includes('bosquet');
      const groundCol = isAutumn ? '#2e2114' : isMist ? '#162422' : '#182817';
      const darkLeaf = isAutumn ? '#7c2d12' : isMist ? '#134e4a' : '#14532d';
      const midLeaf = isAutumn ? '#ea580c' : isMist ? '#0f766e' : '#16a34a';
      const lightLeaf = isAutumn ? '#facc15' : isMist ? '#5eead4' : '#4ade80';

      // Earthy mossy undergrowth bed instead of stone brick!
      ctx.fillStyle = groundCol;
      ctx.fillRect(x, y, s, s);

      if (mod < 48) {
        // GRAND ARBRE DE SHERWOOD (thick trunk + lush layered canopy)
        const sway = Math.sin(time * 1.4 + seed) * 1.1;
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy + 13, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Trunk
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(cx - 5, cy + 4, 10, 16);
        ctx.fillStyle = '#7c4e2d';
        ctx.fillRect(cx - 3, cy + 4, 3, 15);
        // Layered foliage crown
        drawLeafPuff(ctx, cx - 8 + sway * 0.6, cy + 1, 13, darkLeaf, midLeaf, lightLeaf);
        drawLeafPuff(ctx, cx + 9 + sway * 0.6, cy + 1, 12, darkLeaf, midLeaf, lightLeaf);
        drawLeafPuff(ctx, cx + sway, cy - 8, 15, darkLeaf, midLeaf, lightLeaf);
        // Occasional berries / golden leaves
        if (seed % 3 === 0) {
          ctx.fillStyle = isAutumn ? '#fef08a' : '#ef4444';
          ctx.beginPath();
          ctx.arc(cx - 7 + sway, cy - 6, 2.2, 0, Math.PI * 2);
          ctx.arc(cx + 8 + sway, cy - 2, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mod < 78) {
        // BUISSON ÉPAIS avec baies rouges/dorées
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 12, 20, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        drawLeafPuff(ctx, cx - 10, cy + 5, 11, darkLeaf, midLeaf, lightLeaf);
        drawLeafPuff(ctx, cx + 10, cy + 5, 11, darkLeaf, midLeaf, lightLeaf);
        drawLeafPuff(ctx, cx, cy - 2, 13, darkLeaf, midLeaf, lightLeaf);
        // Berries or forest flowers
        const berryCol = isAutumn ? '#fbbf24' : isMist ? '#e0f2fe' : '#f43f5e';
        ctx.fillStyle = berryCol;
        ctx.beginPath();
        ctx.arc(cx - 6, cy + 1, 2.1, 0, Math.PI * 2);
        ctx.arc(cx + 5, cy - 3, 2, 0, Math.PI * 2);
        ctx.arc(cx + 1, cy + 6, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (isCamp && mod < 90) {
        // CIBLE D'ARCHER en paille sur chevalet en bois!
        ctx.fillStyle = '#3b2414';
        ctx.fillRect(cx - 2, cy + 6, 4, 15);
        ctx.fillRect(cx - 10, cy + 8, 3, 13);
        ctx.fillRect(cx + 7, cy + 8, 3, 13);
        ctx.fillStyle = '#d4a359';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy - 2, 3.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (mod < 92) {
        // SOUCHE D'ARBRE avec cernes & champignon
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 11, 15, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Bark sides
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(cx - 12, cy + 1, 24, 12);
        // Cut wooden top with concentric growth rings
        ctx.fillStyle = '#d6a46c';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 12, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#925f31';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 8, 5.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 4, 2.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Moss tuft
        ctx.fillStyle = midLeaf;
        ctx.beginPath();
        ctx.arc(cx + 10, cy + 7, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // PALISSADE DE RONDINS EN BOIS (for borders / camp corners)
        for (let lx = 2; lx < s - 4; lx += 9) {
          ctx.fillStyle = '#6b4226';
          ctx.fillRect(x + lx, y + 8, 8, s - 10);
          ctx.fillStyle = '#8b5a2b';
          ctx.fillRect(x + lx + 1, y + 8, 3, s - 10);
          ctx.fillStyle = '#c49a6c';
          ctx.beginPath();
          ctx.ellipse(x + lx + 4, y + 8, 4, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#3b2414';
        ctx.fillRect(x, y + 20, s, 4);
        ctx.fillRect(x, y + 34, s, 4);
      }
      break;
    }

    // ── 3. MERCENAIRE — Désert (CACTUS, PYRAMIDES, PALMIERS, ROCHERS, OBÉLISQUES) ──
    case 'embers': {
      const isOasis = id.includes('oasis');
      const isCanyon = id.includes('canyon');
      const isTemple = id.includes('temple') || id.includes('ruines') || id.includes('obelisques');

      // Warm sand/mesa base
      ctx.fillStyle = isCanyon ? '#4a2114' : '#4d361d';
      ctx.fillRect(x, y, s, s);

      if (isOasis && !isBorder && mod < 34) {
        // PALMIER D'OASIS
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy + 12, 16, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Curved trunk
        ctx.strokeStyle = '#784e2a';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 2, y + s - 6);
        ctx.quadraticCurveTo(cx + 3, cy + 4, cx, cy - 4);
        ctx.stroke();
        // Radiating palm fronds
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + Math.sin(time * 1.6 + seed) * 0.04;
          ctx.strokeStyle = i % 2 === 0 ? '#15803d' : '#22c55e';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 4);
          ctx.quadraticCurveTo(
            cx + Math.cos(ang) * 11,
            cy - 4 + Math.sin(ang) * 7 - 5,
            cx + Math.cos(ang) * 19,
            cy - 4 + Math.sin(ang) * 14 + 3,
          );
          ctx.stroke();
        }
      } else if (!isBorder && mod < 26) {
        // CACTUS SAGUARO sur lit de sable chaud
        ctx.fillStyle = '#8b683b';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 12, 17, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Cactus body
        ctx.fillStyle = '#15803d';
        drawRoundedRect(ctx, cx - 6, y + 7, 12, s - 15, 6);
        ctx.fill();
        // Left & right arms
        drawRoundedRect(ctx, cx - 15, y + 17, 10, 6, 3);
        ctx.fill();
        drawRoundedRect(ctx, cx - 15, y + 11, 6, 12, 3);
        ctx.fill();
        drawRoundedRect(ctx, cx + 5, y + 21, 10, 6, 3);
        ctx.fill();
        drawRoundedRect(ctx, cx + 9, y + 14, 6, 12, 3);
        ctx.fill();
        // Highlight ribs
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(cx - 2, y + 10, 2, s - 22);
        // Tiny pink desert blossom
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(cx, y + 7, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, y + 7, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else if ((isTemple && mod < 58) || (!isBorder && mod >= 26 && mod < 44)) {
        // MINI-PYRAMIDE / OBÉLISQUE DU DÉSERT
        if (seed % 2 === 0) {
          // Stepped sandstone pyramid viewed from top
          ctx.fillStyle = '#78350f';
          ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(x + 7, y + 7, s - 14, s - 14);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(x + 12, y + 12, s - 24, s - 24);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(x + 18, y + 18, s - 36, s - 36);
          // Diagonal facet shading
          ctx.strokeStyle = 'rgba(255, 251, 235, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 2, y + 2);
          ctx.lineTo(x + s - 2, y + s - 2);
          ctx.moveTo(x + s - 2, y + 2);
          ctx.lineTo(x + 2, y + s - 2);
          ctx.stroke();
        } else {
          // Gilded etched obelisk
          ctx.fillStyle = '#92400e';
          drawRoundedRect(ctx, x + 9, y + 18, s - 18, s - 22, 3);
          ctx.fill();
          ctx.fillStyle = '#d97706';
          ctx.beginPath();
          ctx.moveTo(cx, y + 5);
          ctx.lineTo(cx + 10, y + 16);
          ctx.lineTo(cx + 12, y + s - 8);
          ctx.lineTo(cx - 12, y + s - 8);
          ctx.lineTo(cx - 10, y + 16);
          ctx.closePath();
          ctx.fill();
          // Golden pyramidion cap
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(cx, y + 4);
          ctx.lineTo(cx + 9, y + 15);
          ctx.lineTo(cx - 9, y + 15);
          ctx.closePath();
          ctx.fill();
          // Glyph dot
          ctx.fillStyle = '#451a03';
          ctx.fillRect(cx - 2, y + 23, 4, 8);
        }
      } else {
        // ROCHERS STRATIFIÉS DE CANYON / BLOCS DE GRÈS
        const rockTop = isCanyon ? '#c2410c' : '#d97706';
        const rockMid = isCanyon ? '#9a3412' : '#b45309';
        const rockBot = isCanyon ? '#6c240c' : '#78350f';
        ctx.fillStyle = rockBot;
        drawRoundedRect(ctx, x + 1, y + 1, s - 2, s - 2, 7);
        ctx.fill();
        ctx.fillStyle = rockMid;
        drawRoundedRect(ctx, x + 3, y + 3, s - 6, s - 10, 6);
        ctx.fill();
        ctx.fillStyle = rockTop;
        drawRoundedRect(ctx, x + 6, y + 5, s - 12, s - 22, 5);
        ctx.fill();
        // Strata stripe
        ctx.fillStyle = 'rgba(254, 243, 199, 0.28)';
        ctx.fillRect(x + 7, y + 14, s - 14, 2.5);
        ctx.fillRect(x + 5, y + 27, s - 10, 2);
      }
      drawWallEdgeShadows();
      break;
    }

    // ── 4. SORCIÈRE — Gothique (PIERRES TOMBALES, FER FORGÉ, VITRAUX, GRIMOIRES) ──
    case 'shards': {
      const isLibrary = id.includes('bibliotheque');
      const isRoses = id.includes('roses');
      const isStained = id.includes('vitraux');

      // Dark slate base
      ctx.fillStyle = '#140f1b';
      ctx.fillRect(x, y, s, s);

      if (isLibrary && !isBorder && mod < 58) {
        // BIBLIOTHÈQUE GOTHIQUE (wooden shelves packed with ancient colored books)
        ctx.fillStyle = '#2d1613';
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.strokeStyle = '#5c2b22';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
        const bookCols = ['#a855f7', '#be123c', '#0f766e', '#d97706', '#4338ca', '#cbd5e1'];
        for (let row = 0; row < 3; row++) {
          const sy = y + 6 + row * 13;
          ctx.fillStyle = '#1a0c0a';
          ctx.fillRect(x + 5, sy, s - 10, 10);
          let bx = x + 6;
          let i = 0;
          while (bx < x + s - 9) {
            const bw = 4 + ((seed + row * 5 + i) % 3);
            ctx.fillStyle = bookCols[(seed + row * 3 + i) % bookCols.length];
            ctx.fillRect(bx, sy + 1, bw, 9);
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.fillRect(bx + 1, sy + 2, bw - 2, 1.5);
            bx += bw + 1;
            i++;
          }
        }
      } else if (!isBorder && mod < 42) {
        // PIERRE TOMBALE GOTHIQUE (arched headstone or gothic cross + moss + flickering candle!)
        ctx.fillStyle = '#1a201d';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 14, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        if (seed % 2 === 0) {
          // Arched stone grave marker
          ctx.fillStyle = '#64748b';
          ctx.beginPath();
          ctx.arc(cx, y + 20, 12, Math.PI, 0);
          ctx.lineTo(cx + 12, y + s - 8);
          ctx.lineTo(cx - 12, y + s - 8);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(cx - 1, y + 20, 10, Math.PI, 0);
          ctx.lineTo(cx + 9, y + s - 10);
          ctx.lineTo(cx - 11, y + s - 10);
          ctx.closePath();
          ctx.fill();
          // Engraved cross & crack
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, y + 14);
          ctx.lineTo(cx, y + 30);
          ctx.moveTo(cx - 5, y + 20);
          ctx.lineTo(cx + 5, y + 20);
          ctx.stroke();
        } else {
          // Gothic stone cross gravestone
          ctx.fillStyle = '#475569';
          ctx.fillRect(cx - 10, y + s - 12, 20, 5);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(cx - 4, y + 8, 8, 29);
          ctx.fillRect(cx - 11, y + 15, 22, 7);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(cx - 2, y + 9, 3, 27);
          ctx.fillRect(cx - 10, y + 16, 20, 2.5);
        }
        // Small flickering candle beside the tombstone
        if (seed % 3 === 0) {
          const fl = 0.7 + 0.3 * Math.sin(time * 8 + seed);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(cx + 12, y + s - 15, 3, 6);
          ctx.fillStyle = `rgba(253, 224, 71, ${fl.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx + 13.5, y + s - 17, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if ((isStained && mod < 74) || (!isBorder && mod >= 42 && mod < 58)) {
        // VITRAIL GOTHIQUE / ROSACE LUMINEUSE
        ctx.fillStyle = '#251a33';
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
        ctx.fillStyle = '#0f0a18';
        ctx.beginPath();
        ctx.arc(cx, y + 22, 14, Math.PI, 0);
        ctx.lineTo(cx + 14, y + s - 5);
        ctx.lineTo(cx - 14, y + s - 5);
        ctx.closePath();
        ctx.fill();
        // Glowing stained glass panes
        const g1 = 'rgba(192, 132, 252, 0.72)';
        const g2 = 'rgba(244, 63, 94, 0.65)';
        const g3 = 'rgba(56, 189, 248, 0.65)';
        ctx.fillStyle = g1;
        ctx.beginPath();
        ctx.arc(cx, y + 21, 10, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = g2;
        ctx.fillRect(cx - 10, y + 22, 9, 17);
        ctx.fillStyle = g3;
        ctx.fillRect(cx + 1, y + 22, 9, 17);
        // Lead framework
        ctx.strokeStyle = '#0b0712';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, y + 10);
        ctx.lineTo(cx, y + s - 6);
        ctx.moveTo(cx - 10, y + 22);
        ctx.lineTo(cx + 10, y + 22);
        ctx.stroke();
      } else if (isRoses && mod < 78) {
        // ARCEAU DE ROSES NOIRES / POURPRES
        ctx.fillStyle = '#1f291e';
        drawRoundedRect(ctx, x + 2, y + 2, s - 4, s - 4, 8);
        ctx.fill();
        drawRoseCluster(ctx, x + 13, y + 14, '#be123c', '#fda4af', 6);
        drawRoseCluster(ctx, x + 33, y + 16, '#9333ea', '#e9d5ff', 5.5);
        drawRoseCluster(ctx, x + 22, y + 32, '#be123c', '#ffe4e6', 6);
      } else {
        // GRILLE EN FER FORGÉ & PIERRE GOTHIQUE
        ctx.fillStyle = '#251c33';
        ctx.fillRect(x, y, s, s);
        ctx.fillStyle = '#3b2c4f';
        ctx.fillRect(x + 2, y + 2, s - 4, 8);
        ctx.fillRect(x + 2, y + s - 9, s - 4, 7);
        // Iron spear fence spikes
        for (let fx = 8; fx < s - 6; fx += 8) {
          ctx.fillStyle = '#09090b';
          ctx.fillRect(x + fx, y + 10, 3, s - 19);
          ctx.fillStyle = decor.stoneTrim;
          ctx.beginPath();
          ctx.moveTo(x + fx + 1.5, y + 5);
          ctx.lineTo(x + fx + 4.5, y + 11);
          ctx.lineTo(x + fx - 1.5, y + 11);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#18181b';
        ctx.fillRect(x + 2, y + 22, s - 4, 3);
      }
      drawWallEdgeShadows();
      break;
    }

    // ── 5. ROBOT — Technologie futuriste (SERVEURS, PLASMA, TURBINES, RADARS) ──
    case 'sparks': {
      // Anodized sci-fi armor block
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, x + 2, y + 2, s - 4, s - 4, 4);
      ctx.fill();
      ctx.strokeStyle = decor.wallCap;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (!isBorder && mod < 30) {
        // BAIE DE SERVEURS avec LED clignotantes
        ctx.fillStyle = '#090f1d';
        ctx.fillRect(x + 5, y + 5, s - 10, s - 10);
        for (let row = 0; row < 4; row++) {
          const ry = y + 8 + row * 8.5;
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x + 7, ry, s - 14, 6);
          for (let col = 0; col < 4; col++) {
            const on = Math.sin(time * (3 + col * 1.1) + seed + row * 2) > 0;
            ctx.fillStyle = on
              ? col === 0 ? '#22c55e' : col === 3 ? '#f59e0b' : decor.wallCap
              : '#0f172a';
            ctx.fillRect(x + 10 + col * 7, ry + 1.8, 3.5, 2.5);
          }
        }
      } else if (!isBorder && mod < 52) {
        // BOBINE / RÉACTEUR PLASMA PULSANT
        const pulse = 0.65 + 0.35 * Math.sin(time * 4.5 + seed);
        ctx.fillStyle = '#0b1222';
        ctx.beginPath();
        ctx.arc(cx, cy, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = decor.wallCap;
        ctx.lineWidth = 2.6;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + pulse * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (!isBorder && mod < 70) {
        // TURBINE DE REFROIDISSEMENT ROTATIVE
        ctx.fillStyle = '#050912';
        ctx.beginPath();
        ctx.arc(cx, cy, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(time * 3.5 + seed);
        ctx.fillStyle = '#475569';
        for (let b = 0; b < 4; b++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.lineTo(14, -5);
          ctx.lineTo(14, 3);
          ctx.lineTo(0, 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (!isBorder && mod < 84) {
        // ÉCRAN HOLOGRAPHIQUE / RADAR
        ctx.fillStyle = '#031525';
        ctx.fillRect(x + 6, y + 6, s - 12, s - 12);
        ctx.strokeStyle = decor.wallCap;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 6, y + 6, s - 12, s - 12);
        ctx.beginPath();
        ctx.arc(cx, cy, 11, 0, Math.PI * 2);
        ctx.stroke();
        const ang = (time * 2.8 + seed) % (Math.PI * 2);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 11, cy + Math.sin(ang) * 11);
        ctx.stroke();
      } else {
        // Panneau blindé avec bande néon & chevrons de sécurité
        ctx.fillStyle = decor.wallCap;
        ctx.fillRect(x + 7, y + cy - y - 2, s - 14, 4);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 6, y + 8, s - 12, 3);
        ctx.fillRect(x + 6, y + s - 11, s - 12, 3);
      }
      drawWallEdgeShadows();
      break;
    }

    // ── 6. CHEVALIER — Royaume (TOURS CRÉNELÉES, BLASONS, BRASEROS, HERSES) ─────
    case 'banners': {
      // Bright medieval castle ashlar masonry
      ctx.fillStyle = '#3f4756';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#5c6678';
      ctx.fillRect(x + 2, y + 2, 21, 13);
      ctx.fillRect(x + 25, y + 2, 21, 13);
      ctx.fillRect(x + 2, y + 17, 13, 13);
      ctx.fillRect(x + 17, y + 17, 29, 13);
      ctx.fillRect(x + 2, y + 32, 28, 14);
      ctx.fillRect(x + 32, y + 32, 14, 14);
      // Warm stone top crown highlight
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x, y, s, 3);

      if (!isBorder && mod < 28) {
        // TOUR DE GUET CRÉNELÉE
        ctx.fillStyle = '#475569';
        ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        ctx.fillStyle = '#94a3b8';
        // Merlons around perimeter
        ctx.fillRect(x + 2, y + 2, 10, 10);
        ctx.fillRect(x + s - 12, y + 2, 10, 10);
        ctx.fillRect(x + 2, y + s - 12, 10, 10);
        ctx.fillRect(x + s - 12, y + s - 12, 10, 10);
        ctx.fillRect(cx - 5, y + 2, 10, 8);
        ctx.fillRect(cx - 5, y + s - 10, 10, 8);
        // Inner slate tower cap
        ctx.fillStyle = shadeHex(decor.stoneBase, 0.9);
        ctx.fillRect(x + 10, y + 10, s - 20, s - 20);
        ctx.strokeStyle = decor.wallCap;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 10, y + 10, s - 20, s - 20);
      } else if (!isBorder && mod < 52) {
        // BOUCLIER & BANNIÈRE HÉRALDIQUE
        ctx.fillStyle = decor.stoneBase;
        ctx.fillRect(cx - 10, y + 5, 20, s - 12);
        // Gold heraldic trim
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(cx - 10, y + s - 7);
        ctx.lineTo(cx, y + s - 2);
        ctx.lineTo(cx + 10, y + s - 7);
        ctx.closePath();
        ctx.fill();
        // Shield emblem in center
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(cx, y + 12);
        ctx.lineTo(cx + 8, y + 16);
        ctx.lineTo(cx + 7, y + 26);
        ctx.lineTo(cx, y + 32);
        ctx.lineTo(cx - 7, y + 26);
        ctx.lineTo(cx - 8, y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx - 1.5, y + 14, 3, 15);
        ctx.fillRect(cx - 5, y + 19, 10, 3);
      } else if (!isBorder && mod < 68) {
        // BRASERO ROYAL DORÉ allumé
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
        const fl = 0.78 + 0.22 * Math.sin(time * 9 + seed);
        ctx.fillStyle = `rgba(251, 146, 60, ${fl.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx, cy - 1, 7 * fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy - 1, 3.6 * fl, 0, Math.PI * 2);
        ctx.fill();
      } else if (id.includes('pont_levis') && mod < 84) {
        // Heavy castle portcullis grate
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
        for (let i = 10; i < s - 6; i += 8) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x + i, y + 4, 2.5, s - 8);
          ctx.fillRect(x + 4, y + i, s - 8, 2.5);
        }
      }
      drawWallEdgeShadows();
      break;
    }

    // ── 7. MAGICIENNE — Conte de fées (CHAMPIGNONS, TOURELLES, ROSIERS, CRISTAUX) ──
    case 'pearls': {
      const isCandy = id.includes('sucre');
      const isRoseGarden = id.includes('serre') || id.includes('jardin');

      // Soft enchanted mossy/pastel base
      ctx.fillStyle = isCandy ? '#4a2545' : '#1e3536';
      ctx.fillRect(x, y, s, s);

      if (isCandy && !isBorder && mod < 36) {
        // SUCRE D'ORGE / TOUR EN SUCRE
        drawRoundedRect(ctx, x + 8, y + 4, s - 16, s - 8, 12);
        ctx.fillStyle = '#fff1f2';
        ctx.fill();
        ctx.save();
        drawRoundedRect(ctx, x + 8, y + 4, s - 16, s - 8, 12);
        ctx.clip();
        ctx.fillStyle = '#f43f5e';
        for (let sy = -6; sy < s + 10; sy += 12) {
          ctx.beginPath();
          ctx.moveTo(x + 6, y + sy);
          ctx.lineTo(x + s - 6, y + sy + 8);
          ctx.lineTo(x + s - 6, y + sy + 13);
          ctx.lineTo(x + 6, y + sy + 5);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        drawRoundedRect(ctx, x + 8, y + 4, s - 16, s - 8, 12);
        ctx.stroke();
      } else if (!isBorder && mod < 34) {
        // CHAMPIGNON GÉANT FÉERIQUE à pois lumineux!
        const capColors = ['#ec4899', '#ef4444', '#8b5cf6', '#14b8a6'];
        const capCol = capColors[seed % capColors.length];
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 14, 15, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Cream stalk
        ctx.fillStyle = '#fef3c7';
        drawRoundedRect(ctx, cx - 6, cy + 1, 12, 16, 4);
        ctx.fill();
        // Plump spotted cap
        ctx.fillStyle = capCol;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 3, 18, 14, 0, Math.PI, Math.PI * 2);
        ctx.quadraticCurveTo(cx + 18, cy + 5, cx, cy + 5);
        ctx.quadraticCurveTo(cx - 18, cy + 5, cx - 18, cy - 3);
        ctx.closePath();
        ctx.fill();
        // Luminous white polka dots
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 8, cy - 7, 3.2, 0, Math.PI * 2);
        ctx.arc(cx + 6, cy - 9, 2.6, 0, Math.PI * 2);
        ctx.arc(cx + 1, cy - 1, 3, 0, Math.PI * 2);
        ctx.arc(cx + 11, cy - 1, 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (!isBorder && mod < 58) {
        // TOURELLE DE CHÂTEAU DE FÉE (pastel cone roof + gold star!)
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(cx - 12, cy - 2, 24, 21);
        ctx.fillStyle = '#38bdf8';
        drawRoundedRect(ctx, cx - 4, cy + 6, 8, 12, 4);
        ctx.fill();
        // Conical fairy roof
        ctx.fillStyle = seed % 2 === 0 ? '#a855f7' : '#ec4899';
        ctx.beginPath();
        ctx.moveTo(cx, y + 4);
        ctx.lineTo(cx + 17, cy);
        ctx.lineTo(cx - 17, cy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        // Golden star on spire tip
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, y + 5, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if ((isRoseGarden && mod < 84) || (!isBorder && mod >= 58 && mod < 76)) {
        // ROSIER ENCHANTÉ FLEURI
        drawLeafPuff(ctx, cx - 9, cy + 4, 12, '#065f46', '#10b981', '#6ee7b7');
        drawLeafPuff(ctx, cx + 9, cy + 4, 12, '#065f46', '#10b981', '#6ee7b7');
        drawLeafPuff(ctx, cx, cy - 5, 13, '#065f46', '#10b981', '#6ee7b7');
        drawRoseCluster(ctx, cx - 8, cy - 2, '#f472b6', '#fef08a', 5);
        drawRoseCluster(ctx, cx + 7, cy + 2, '#fb7185', '#ffffff', 5);
        drawRoseCluster(ctx, cx, cy - 9, '#c084fc', '#fef08a', 4.5);
      } else {
        // CRISTAUX ARC-EN-CIEL SCINTILLANTS
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 14, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        const prism = ['#38bdf8', '#f472b6', '#fde047', '#c084fc'];
        // Left crystal
        ctx.fillStyle = prism[seed % prism.length];
        ctx.beginPath();
        ctx.moveTo(cx - 10, y + 14);
        ctx.lineTo(cx - 3, y + 26);
        ctx.lineTo(cx - 7, y + s - 8);
        ctx.lineTo(cx - 15, y + s - 8);
        ctx.closePath();
        ctx.fill();
        // Right crystal
        ctx.fillStyle = prism[(seed + 1) % prism.length];
        ctx.beginPath();
        ctx.moveTo(cx + 10, y + 12);
        ctx.lineTo(cx + 15, y + s - 8);
        ctx.lineTo(cx + 5, y + s - 8);
        ctx.lineTo(cx + 3, y + 24);
        ctx.closePath();
        ctx.fill();
        // Center tall crystal
        ctx.fillStyle = prism[(seed + 2) % prism.length];
        ctx.beginPath();
        ctx.moveTo(cx, y + 5);
        ctx.lineTo(cx + 8, y + 22);
        ctx.lineTo(cx + 6, y + s - 6);
        ctx.lineTo(cx - 6, y + s - 6);
        ctx.lineTo(cx - 8, y + 22);
        ctx.closePath();
        ctx.fill();
        // Sparkling highlight
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.beginPath();
        ctx.moveTo(cx, y + 7);
        ctx.lineTo(cx + 3, y + 22);
        ctx.lineTo(cx - 1, y + 22);
        ctx.closePath();
        ctx.fill();
      }
      drawWallEdgeShadows();
      break;
    }
  }

  // Always outline exposed wall bases with a luminous aura so solid barriers never blend into the floor
  drawWallFootAura();
}

/**
 * Adds strictly universe-matched ambient props on floor tiles (lanterns, fireflies,
 * candles, cobwebs, skulls) and collects soft dynamic light pockets without ever
 * leaking mismatched biome effects (e.g. ice onto gothic or lava onto desert).
 */
export function renderHeroAmbientFloorProps(
  ctx: CanvasRenderingContext2D,
  decor: HeroDecor,
  x: number,
  y: number,
  r: number,
  c: number,
  seed: number,
  s: number,
  neighbors: TileNeighbors,
  lightPockets: LightPocket[],
  time: number,
): void {
  const mod = seed % 100;
  const nearWall = neighbors.up || neighbors.left || neighbors.right || neighbors.down;

  switch (decor.ambientStyle) {
    case 'astral': {
      // Haunted skulls & cobwebs in corners + flickering eerie candles
      if (mod < 7 && (r !== 1 || c !== 1)) {
        drawSkullMini(ctx, x + 16 + (seed % 16), y + 16 + ((seed >>> 4) % 16), 0.72, decor.torchColor);
      }
      if (nearWall && mod >= 8 && mod < 14) {
        const lx = neighbors.left ? x + 9 : neighbors.right ? x + s - 9 : x + s * 0.5;
        const ly = neighbors.up ? y + 9 : y + s * 0.5;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(lx - 2, ly - 3, 4, 6);
        const f = 0.75 + 0.25 * Math.sin(time * 9 + seed);
        ctx.fillStyle = decor.torchColor;
        ctx.beginPath();
        ctx.arc(lx, ly - 5, 3.2 * f, 0, Math.PI * 2);
        ctx.fill();
        lightPockets.push({ x: lx, y: ly, radius: 56, seed });
      }
      break;
    }
    case 'leaves': {
      // Soft glowing forest fireflies drifting near trees/bushes
      if (nearWall && mod < 12) {
        const lx = x + s * 0.5 + Math.sin(time * 1.8 + seed) * 6;
        const ly = y + s * 0.5 + Math.cos(time * 2.1 + seed) * 5;
        const glow = 0.55 + 0.45 * Math.sin(time * 4 + seed);
        ctx.fillStyle = `rgba(254, 240, 138, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
        ctx.fill();
        lightPockets.push({ x: lx, y: ly, radius: 44, seed });
      }
      break;
    }
    case 'embers': {
      // Warm desert brass lanterns along sandstone corridors
      if (nearWall && mod < 10) {
        const lx = neighbors.left ? x + 9 : neighbors.right ? x + s - 9 : x + s * 0.5;
        const ly = neighbors.up ? y + 9 : y + s * 0.5;
        ctx.fillStyle = '#92400e';
        ctx.fillRect(lx - 3, ly - 3, 6, 7);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(lx - 1.5, ly - 1.5, 3, 4);
        lightPockets.push({ x: lx, y: ly, radius: 54, seed });
      }
      break;
    }
    case 'shards': {
      // Gothic wall sconces & wax candles (NO ice frost!)
      if (nearWall && mod < 14) {
        const lx = neighbors.left ? x + 9 : neighbors.right ? x + s - 9 : x + s * 0.5;
        const ly = neighbors.up ? y + 9 : y + s * 0.5;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(lx - 1.8, ly - 3, 3.6, 6);
        const f = 0.72 + 0.28 * Math.sin(time * 8 + seed);
        ctx.fillStyle = decor.torchColor;
        ctx.beginPath();
        ctx.arc(lx, ly - 5.5, 3.4 * f, 0, Math.PI * 2);
        ctx.fill();
        lightPockets.push({ x: lx, y: ly, radius: 56, seed });
      }
      break;
    }
    case 'sparks': {
      // Subtle sci-fi floor strip beacons near walls
      if (nearWall && mod < 14) {
        const lx = neighbors.left ? x + 5 : neighbors.right ? x + s - 5 : x + s * 0.5;
        const ly = neighbors.up ? y + 5 : y + s * 0.5;
        ctx.fillStyle = decor.wallCap;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
        ctx.fill();
        lightPockets.push({ x: lx, y: ly, radius: 50, seed });
      }
      break;
    }
    case 'banners': {
      // Warm castle torchlight pockets near pillars/walls
      if (nearWall && mod < 13) {
        const lx = neighbors.left ? x + 8 : neighbors.right ? x + s - 8 : x + s * 0.5;
        const ly = neighbors.up ? y + 8 : y + s * 0.5;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(lx, ly, 3, 0, Math.PI * 2);
        ctx.fill();
        lightPockets.push({ x: lx, y: ly, radius: 58, seed });
      }
      break;
    }
    case 'pearls': {
      // Floating fairy-tale fireflies & twinkling dust motes
      if (mod < 15) {
        const lx = x + s * 0.5 + Math.sin(time * 2.2 + seed) * 7;
        const ly = y + s * 0.5 + Math.cos(time * 1.9 + seed) * 6;
        const glow = 0.55 + 0.45 * Math.sin(time * 4.5 + seed);
        ctx.fillStyle = `rgba(${decor.ambientAltRgb}, ${glow.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
        ctx.fill();
        if (mod < 8) lightPockets.push({ x: lx, y: ly, radius: 48, seed });
      }
      break;
    }
  }
}
