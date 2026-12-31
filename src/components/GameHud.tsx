import { useEffect, useRef, useState } from 'react';
import { VirtualJoystick } from './hud/VirtualJoystick';
import {
  EMERALD_BTN_CLASS,
  EqualizerBars,
  GHOST_BTN_CLASS,
  GOLD_BTN_CLASS,
  PANEL_CLASS,
  SUBTLE_BTN_CLASS,
} from './menu/menuConstants';
import { ArrowRight, Award, BookOpen, Check, ChevronLeft, ChevronRight, Crown, Flame, Heart, HelpCircle, KeyRound, Map as MapIcon, Maximize2, Palette, Pause, Play, Radar, Repeat, RotateCcw, Settings, Shield, SlidersHorizontal, Sparkles, Star, Volume2, VolumeX, Crosshair, Disc, X, Zap } from 'lucide-react';
import { CHARACTER_BY_ID, DIFFICULTY_BY_ID } from '../game/config';
import { getUnifiedHeroDecors } from '../game/heroDecors';
import { getStageImage } from '../game/evolution';
import { BOSS_VARIANT_COLORS, getLevelName } from '../game/levels';
import type { DecorThemeId, EnvironmentMode, HudSnapshot, TouchControlsConfig } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  isTouch: boolean;
  touchConfig: TouchControlsConfig;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleMinimap: () => void;
  onOpenGuide: () => void;
  onOpenEvolution?: () => void;
  onOpenSettings: () => void;
  onStartTutorial: () => void;
  onVolumeChange: (v: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTogglePlaylistAuto: () => void;
  onSelectTheme: (theme: DecorThemeId) => void;
  onSetEnvironmentMode?: (mode: EnvironmentMode) => void;
  onSelectHeroDecor?: (decorId: string | null) => void;
  onRestart: () => void;
  onRetryLevel: () => void;
  onNextLevel: () => void;
  onReturnToMenu: () => void;
  onTouchDir: (dx: number, dy: number) => void;
  onTouchShoot: () => void;
  onTouchTrap: () => void;
  onTouchAbility: () => void;
  onTouchSonar: () => void;
  onSkipPortalExit?: () => void;
  onSkipPlayerDeath?: () => void;
  onStarReveal?: (starIndex: number) => void;
  mapExpanded?: boolean;
  onToggleMapExpanded?: (open: boolean) => void;
  onRenderFullMap?: (canvas: HTMLCanvasElement) => void;
  suppressPauseOverlay?: boolean;
}

function formatTime(totalSeconds: number): string {
  const s = Math.floor(totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  isTouch,
  touchConfig,
  reducedMotion,
  onToggleReducedMotion,
  onTogglePause,
  onToggleMute,
  onToggleMinimap,
  onOpenGuide,
  onOpenEvolution,
  onOpenSettings,
  onStartTutorial,
  onVolumeChange,
  onPrevTrack,
  onNextTrack,
  onTogglePlaylistAuto,
  onSetEnvironmentMode,
  onSelectHeroDecor,
  onRestart,
  onRetryLevel,
  onNextLevel,
  onReturnToMenu,
  onTouchDir,
  onTouchShoot,
  onTouchTrap,
  onTouchAbility,
  onTouchSonar,
  onSkipPortalExit,
  onSkipPlayerDeath,
  onStarReveal,
  mapExpanded = false,
  onToggleMapExpanded,
  onRenderFullMap,
  suppressPauseOverlay = false,
}: GameHudProps) {
  const [pauseTab, setPauseTab] = useState<'main' | 'ambiance'>('main');
  const [animatedScore, setAnimatedScore] = useState(0);
  const [animatedBonus, setAnimatedBonus] = useState(0);
  const [showSavedToast, setShowSavedToast] = useState(false);
  const lastSeenSaveRef = useRef<number | null>(hud.lastSavedAt ?? null);
  const fullMapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const starRevealRef = useRef(onStarReveal);
  starRevealRef.current = onStarReveal;

  useEffect(() => {
    const ts = hud.lastSavedAt ?? null;
    if (ts && ts !== lastSeenSaveRef.current) {
      lastSeenSaveRef.current = ts;
      setShowSavedToast(true);
      const timer = window.setTimeout(() => setShowSavedToast(false), 2100);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [hud.lastSavedAt]);

  useEffect(() => {
    if (!mapExpanded || !onRenderFullMap) return;
    let rafId = 0;
    const draw = () => {
      if (fullMapCanvasRef.current) {
        onRenderFullMap(fullMapCanvasRef.current);
      }
      rafId = window.requestAnimationFrame(draw);
    };
    draw();
    return () => window.cancelAnimationFrame(rafId);
  }, [mapExpanded, onRenderFullMap]);

  useEffect(() => {
    if (hud.screen !== 'PAUSED' && pauseTab !== 'main') {
      setPauseTab('main');
    }
  }, [hud.screen, pauseTab]);

  // Animated score/bonus count-up and staggered ascending star chimes on LEVEL_COMPLETE
  useEffect(() => {
    if (hud.screen !== 'LEVEL_COMPLETE') return;
    const targetScore = hud.lastLevelScore;
    const targetBonus = hud.levelBonus;
    const timers: number[] = [];

    if (reducedMotion) {
      setAnimatedScore(targetScore);
      setAnimatedBonus(targetBonus);
    } else {
      setAnimatedScore(0);
      setAnimatedBonus(0);
      const start = performance.now();
      const duration = 560;
      let rafId = 0;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - t) ** 3;
        setAnimatedScore(Math.round(targetScore * eased));
        setAnimatedBonus(Math.round(targetBonus * eased));
        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
      timers.push(rafId);

      // Sync ascending chimes with the star-pop delays (140, 290, 440ms)
      for (let s = 1; s <= hud.lastLevelStars; s += 1) {
        const starIdx = s;
        const tid = window.setTimeout(() => {
          starRevealRef.current?.(starIdx);
        }, 140 + (starIdx - 1) * 150);
        timers.push(tid);
      }

      return () => {
        window.cancelAnimationFrame(rafId);
        timers.slice(1).forEach((id) => window.clearTimeout(id));
      };
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [hud.screen, hud.lastLevelScore, hud.levelBonus, hud.lastLevelStars, reducedMotion]);

  const profile = CHARACTER_BY_ID[hud.character];
  const diff = DIFFICULTY_BY_ID[hud.difficulty];

  return (
    <>
      {/* Unobtrusive single-row top HUD bar with safe-area notch support */}
      <div
        className="pointer-events-none animate-hud-enter absolute top-0 left-0 right-0 z-10 flex items-center justify-between gap-2 sm:gap-4 bg-gradient-to-b from-[#060911]/92 via-[#060911]/62 to-transparent pt-[max(0.6rem,env(safe-area-inset-top))] pb-3 pl-[max(0.85rem,env(safe-area-inset-left))] pr-[max(0.85rem,env(safe-area-inset-right))]"
      >
        <div className="flex items-center gap-1.5 xs:gap-2.5 sm:gap-5 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative shrink-0">
              <div
                className="w-8 h-8 xs:w-9 xs:h-9 rounded-full bg-slate-950/90 flex items-center justify-center overflow-visible ring-2"
                style={{
                  borderColor: (hud.evolutionStage ?? 1) === 3 ? '#fde047' : profile.accent,
                  boxShadow:
                    (hud.evolutionStage ?? 1) === 3
                      ? '0 0 12px rgba(253,224,71,0.55)'
                      : (hud.evolutionStage ?? 1) === 2
                        ? `0 0 9px ${profile.accent}66`
                        : undefined,
                }}
              >
                <img
                  src={getStageImage(hud.character, hud.evolutionStage ?? 1)}
                  alt={profile.label}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 xs:w-10 xs:h-10 object-contain"
                  style={{
                    filter: 'brightness(1.24) contrast(1.06) saturate(1.1) drop-shadow(0 2px 4px rgba(0,0,0,0.75))',
                  }}
                />
              </div>
              {(hud.evolutionStage ?? 1) > 1 && (
                <span className="absolute -bottom-1 -right-1 px-1 rounded bg-slate-950 border border-amber-300/80 text-[8px] font-bold text-amber-200 leading-tight">
                  {hud.evolutionStage === 3 ? 'III' : 'II'}
                </span>
              )}
            </div>
            <span className="hidden sm:inline text-sm font-semibold text-white whitespace-nowrap">
              {profile.label}
            </span>
          </div>

          <div className="flex items-center gap-0.5 xs:gap-1" aria-label={`Points de vie : ${hud.hp} sur ${hud.maxHp}`}>
            {Array.from({ length: hud.maxHp }).map((_, i) => (
              <Heart
                key={i}
                className={`w-3.5 h-3.5 xs:w-4 xs:h-4 ${
                  i < hud.hp ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                }`}
              />
            ))}
            <span className="ml-0.5 xs:ml-1 text-[11px] xs:text-xs font-medium text-slate-300 tabular-nums">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs sm:text-sm text-slate-300 tabular-nums whitespace-nowrap">
            <span>{hud.gameMode === 'arena' ? `Vague ${hud.arenaWave}` : `Niveau ${hud.level}`}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            {hud.gameMode === 'arena' ? (
              <span className="text-rose-300 font-medium">
                Ennemis {hud.enemiesRemaining}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 ${hud.portalUnlocked ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-medium'}`}
                aria-label={`Fragments de clé : ${hud.keysCollected} sur ${hud.keysTotal}`}
              >
                {Array.from({ length: hud.keysTotal }).map((_, i) => (
                  <KeyRound
                    key={i}
                    className={`w-3.5 h-3.5 transition-colors ${
                      i < hud.keysCollected
                        ? hud.portalUnlocked
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
                <span className="ml-0.5">
                  {hud.keysCollected}/{hud.keysTotal}
                  {hud.portalUnlocked ? ' · Sortie' : ''}
                </span>
              </span>
            )}
            {hud.gameMode !== 'arena' && (hud.objectiveType === 'bubbles' || hud.objectiveType === 'purge') && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={
                    (hud.objectiveDone ?? 0) >= (hud.objectiveTarget ?? 1)
                      ? 'text-emerald-400 font-semibold'
                      : hud.objectiveType === 'purge'
                        ? 'text-rose-300 font-medium'
                        : 'text-sky-300 font-medium'
                  }
                >
                  {hud.objectiveType === 'purge' ? 'Cibles' : 'Bulles'} {hud.objectiveDone ?? 0}/{hud.objectiveTarget ?? 1}
                </span>
              </>
            )}
            {hud.gameMode === 'timed' && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className={`${hud.inMist ? 'text-purple-300 font-bold animate-pulse' : 'text-purple-300 font-medium'}`}>
                  Brume {hud.mistTimeLeft}s
                </span>
              </>
            )}
            <div className="hidden lg:flex items-center gap-3">
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Shield className={`w-3.5 h-3.5 ${hud.shieldReady ? 'text-sky-300' : 'text-slate-500'}`} />
                {hud.shieldReady ? 'Prêt' : `${Math.round(hud.shieldProgress * 100)}%`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-fuchsia-300">
                Pièges {hud.trapCharges}/{hud.maxTrapCharges}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={`inline-flex items-center gap-1 ${hud.companionActive ? 'text-cyan-300 font-semibold' : 'text-sky-400/90'}`}>
                <Sparkles className="w-3.5 h-3.5" />
                {hud.companionActive ? 'Bulle alliée' : `Fusion ${hud.companionCharges}/${hud.companionChargesNeeded}`}
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={`inline-flex items-center gap-1 ${hud.abilityReady ? 'text-amber-300 font-medium' : 'text-slate-400'}`}>
                <Zap className="w-3.5 h-3.5" />
                {hud.abilityReady ? `${hud.abilityName} (F)` : `${hud.abilityRemaining.toFixed(1)}s`}
              </span>
              {hud.gameMode === 'echo' && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className={`inline-flex items-center gap-1 ${hud.sonarReady ? 'text-cyan-300 font-medium' : 'text-slate-400'}`}>
                    <Radar className="w-3.5 h-3.5" />
                    {hud.sonarReady ? 'Sonar (V)' : `${hud.sonarRemaining.toFixed(1)}s`}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 xs:gap-2 sm:gap-4 shrink-0">
          <div className="text-right tabular-nums whitespace-nowrap">
            <div className="text-xs xs:text-sm sm:text-base font-semibold text-white leading-tight">
              {hud.score} pts
            </div>
            <div className="text-[10px] xs:text-[11px] text-slate-400 leading-tight">
              {formatTime(hud.elapsedSeconds)} · {diff.label}
              {hud.gameMode === 'echo'
                ? ' · Écho'
                : hud.gameMode === 'timed'
                  ? ' · Chrono'
                  : hud.gameMode === 'arena'
                    ? ' · Arène'
                    : ''}
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={onOpenGuide}
              aria-label="Ouvrir le guide et les commandes"
              title="Guide et commandes"
              className="hidden xs:inline-flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-lg text-slate-200 hover:text-amber-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMinimap}
              aria-label={hud.minimapVisible ? 'Masquer la carte (M)' : 'Afficher la carte (M)'}
              aria-pressed={hud.minimapVisible}
              title={hud.minimapVisible ? 'Masquer la carte (M)' : 'Afficher la carte (M)'}
              className={`inline-flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-lg transition-colors cursor-pointer ${
                hud.minimapVisible
                  ? 'text-amber-300 hover:bg-slate-800/80'
                  : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/80'
              }`}
            >
              <MapIcon className="w-4 h-4" />
            </button>
            {onToggleMapExpanded && hud.screen === 'PLAYING' && (
              <button
                type="button"
                onClick={() => onToggleMapExpanded(!mapExpanded)}
                aria-label="Agrandir la mini-carte"
                title="Agrandir la carte"
                className="hidden sm:inline-flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-lg text-slate-300 hover:text-amber-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={hud.muted ? 'Activer le son' : 'Couper le son'}
              className="inline-flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Paramètres"
              title="Paramètres"
              className="inline-flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-lg text-slate-200 hover:text-amber-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={hud.screen === 'PAUSED' ? 'Reprendre' : 'Pause'}
              className="inline-flex items-center justify-center w-8 h-8 xs:w-9 xs:h-9 rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {hud.screen === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Compact mobile & tablet secondary status line */}
      <div
        className="pointer-events-none lg:hidden absolute z-10 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-300 tabular-nums"
        style={{
          top: 'calc(max(0.6rem, env(safe-area-inset-top)) + 2.85rem)',
          left: 'max(0.85rem, env(safe-area-inset-left))',
          right: 'max(0.85rem, env(safe-area-inset-right))',
        }}
      >
        <span className="md:hidden">
          {hud.gameMode === 'arena' ? `Vague ${hud.arenaWave}` : `Niv. ${hud.level}`}
        </span>
        <span aria-hidden="true" className="md:hidden text-slate-600">·</span>
        {hud.gameMode === 'arena' ? (
          <span className="md:hidden text-rose-300 font-medium">Enn. {hud.enemiesRemaining}</span>
        ) : (
          <span className={`md:hidden inline-flex items-center gap-1 ${hud.portalUnlocked ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-medium'}`}>
            <KeyRound className="w-3 h-3" />
            {hud.keysCollected}/{hud.keysTotal}
            {hud.portalUnlocked ? ' · Sortie' : ''}
          </span>
        )}
        {hud.gameMode !== 'arena' && (hud.objectiveType === 'bubbles' || hud.objectiveType === 'purge') && (
          <>
            <span aria-hidden="true" className="md:hidden text-slate-600">·</span>
            <span
              className={`md:hidden ${
                (hud.objectiveDone ?? 0) >= (hud.objectiveTarget ?? 1)
                  ? 'text-emerald-400 font-semibold'
                  : hud.objectiveType === 'purge'
                    ? 'text-rose-300 font-medium'
                    : 'text-sky-300 font-medium'
              }`}
            >
              {hud.objectiveType === 'purge' ? 'Cibles' : 'Bulles'} {hud.objectiveDone ?? 0}/{hud.objectiveTarget ?? 1}
            </span>
          </>
        )}
        {hud.gameMode === 'timed' && (
          <>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className={hud.inMist ? 'text-purple-300 font-bold animate-pulse' : 'text-purple-300'}>
              Brume {hud.mistTimeLeft}s
            </span>
          </>
        )}
        <span aria-hidden="true" className="md:hidden text-slate-600">·</span>
        <span className="inline-flex items-center gap-1 text-sky-300">
          <Shield className={`w-3 h-3 ${hud.shieldReady ? 'text-sky-300' : 'text-slate-500'}`} />
          {hud.shieldReady ? 'Prêt' : `${Math.round(hud.shieldProgress * 100)}%`}
        </span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="text-fuchsia-300">Pièges {hud.trapCharges}</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className={`inline-flex items-center gap-1 ${hud.companionActive ? 'text-cyan-300 font-semibold' : 'text-sky-400/90'}`}>
          <Sparkles className="w-3 h-3" />
          {hud.companionActive ? 'Bulle' : `${hud.companionCharges}/${hud.companionChargesNeeded}`}
        </span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className={`inline-flex items-center gap-1 ${hud.abilityReady ? 'text-amber-300 font-medium' : 'text-slate-400'}`}>
          <Zap className="w-3 h-3" />
          {hud.abilityReady ? 'Prêt' : `${hud.abilityRemaining.toFixed(1)}s`}
        </span>
        {hud.gameMode === 'echo' && (
          <>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className={`inline-flex items-center gap-1 ${hud.sonarReady ? 'text-cyan-300 font-medium' : 'text-slate-400'}`}>
              <Radar className="w-3 h-3" />
              {hud.sonarReady ? 'Sonar' : `${hud.sonarRemaining.toFixed(1)}s`}
            </span>
          </>
        )}
      </div>

      {/* Random mid-level event banner */}
      {hud.activeEvent && hud.screen === 'PLAYING' && (
        <div className="pointer-events-none absolute top-24 sm:top-22 lg:top-16 left-1/2 -translate-x-1/2 z-10 w-[min(16rem,82vw)] sm:w-72 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums" style={{ color: hud.activeEvent.color }}>
            <span>{hud.activeEvent.label}</span>
            <span>{hud.activeEvent.remaining.toFixed(1)}s</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-900/85 overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.activeEvent.remaining / hud.activeEvent.duration) * 100))}%`,
                backgroundColor: hud.activeEvent.color,
              }}
            />
          </div>
        </div>
      )}

      {/* Arena wave announcement banner */}
      {hud.arenaWaveBanner && hud.screen === 'PLAYING' && (
        <div className="pointer-events-none absolute top-32 left-1/2 -translate-x-1/2 z-10 text-center px-3">
          <div className="font-display text-xl sm:text-3xl font-bold text-rose-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
            {hud.arenaWaveBanner}
          </div>
        </div>
      )}

      {/* Tap-to-skip overlay during the staged portal exit sequence */}
      {hud.portalExiting && hud.screen === 'PLAYING' && (
        <button
          type="button"
          onClick={() => onSkipPortalExit?.()}
          aria-label="Passer la sortie du portail"
          className="fixed inset-0 z-20 flex items-end justify-center pb-10 bg-transparent cursor-pointer"
        >
          <span className="rounded-full bg-[#060911]/70 border border-emerald-300/35 px-4 py-1.5 text-[11px] font-medium tracking-wide text-emerald-100/90 backdrop-blur-xs">
            Toucher pour passer
          </span>
        </button>
      )}

      {/* Tap-to-skip overlay during the dramatic player death sequence */}
      {hud.playerDying && hud.screen === 'PLAYING' && (
        <button
          type="button"
          onClick={() => onSkipPlayerDeath?.()}
          aria-label="Passer l'animation de défaite"
          className="fixed inset-0 z-20 flex items-end justify-center pb-10 bg-transparent cursor-pointer"
        >
          <span className="rounded-full bg-[#14070a]/75 border border-rose-400/40 px-4 py-1.5 text-[11px] font-medium tracking-wide text-rose-100/90 backdrop-blur-xs">
            Toucher pour passer
          </span>
        </button>
      )}

      {/* Active Combo Multiplier Badge */}
      {hud.screen === 'PLAYING' && (hud.comboMult ?? 1) > 1 && (
        <div
          key={`combo-${hud.comboMult}`}
          className="pointer-events-none fixed right-3 sm:right-5 top-[calc(max(0.6rem,env(safe-area-inset-top))+4.2rem)] sm:top-[calc(max(0.6rem,env(safe-area-inset-top))+3.4rem)] z-10 flex flex-col items-end gap-1 animate-combo-pop"
        >
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/55 bg-[#0b101d]/88 px-3 py-1.5 backdrop-blur-sm shadow-[0_6px_22px_rgba(245,158,11,0.28)]">
            <Flame className="h-3.5 w-3.5 text-amber-300" />
            <span className="font-display text-sm sm:text-base font-bold text-amber-200 tabular-nums leading-none">
              ×{hud.comboMult}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/80 tabular-nums">
              {hud.comboCount ?? 0}
            </span>
          </div>
          <div className="h-1 w-20 rounded-full bg-slate-900/90 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-[width] duration-75"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.comboTimerRatio ?? 0) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Portal Guardian / Chapter Boss health bar */}
      {hud.bossAlive && hud.screen === 'PLAYING' && (() => {
        const bp = BOSS_VARIANT_COLORS[hud.bossVariant ?? 'stone'];
        const maxPh = hud.bossMaxPhases ?? 1;
        const curPh = hud.bossPhase ?? 1;
        return (
          <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-10 w-[min(16rem,82vw)] sm:w-80 space-y-1 ${hud.activeEvent ? 'top-34 sm:top-32 lg:top-24' : 'top-24 sm:top-21 lg:top-16'}`}>
            <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums" style={{ color: bp.ring }}>
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <span className="truncate">{hud.bossName || 'Gardien du portail'}</span>
                {maxPh > 1 && (
                  <span className="text-[10px] opacity-85 shrink-0">Phase {curPh}/{maxPh}</span>
                )}
                {hud.bossCarriesKey && <KeyRound className="w-3 h-3 text-yellow-300 shrink-0" aria-label="Détient un fragment de clé" />}
              </span>
              <span className="shrink-0">{hud.bossHp}/{hud.bossMaxHp}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-900/90 ring-1 ring-white/15 overflow-hidden">
              <div
                className="h-full transition-[width] duration-150"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
                  backgroundColor: bp.bar,
                }}
              />
            </div>
          </div>
        );
      })()}

      {/* Active bubble effects bar (lifted above virtual joystick on touch devices and above desktop bottom-left mini-map) */}
      {hud.effects.length > 0 && hud.screen === 'PLAYING' && (
        <div
          className={`pointer-events-none absolute z-10 flex flex-col gap-2 min-w-[148px] max-w-[44vw] ${
            isTouch ? 'bottom-40 sm:bottom-44' : hud.minimapVisible ? 'bottom-40' : 'bottom-4'
          }`}
          style={{ left: 'max(1rem, env(safe-area-inset-left))' }}
        >
          {hud.effects.map((eff) => (
            <div key={eff.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-medium text-slate-200 tabular-nums">
                <span>{eff.label}</span>
                <span>{eff.remaining.toFixed(1)}s</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800/80 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${Math.max(0, Math.min(100, (eff.remaining / eff.duration) * 100))}%`,
                    backgroundColor: eff.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Real Achievement unlocked toast */}
      {hud.recentAchievement && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-xl border border-amber-400/50 bg-[#0d1322]/95 px-4 py-2.5 text-left shadow-2xl backdrop-blur animate-modal-in">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/20 text-lg">
            {hud.recentAchievement.icon || <Award className="h-4 w-4 text-amber-300" />}
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Succès débloqué
            </div>
            <div className="text-xs font-semibold text-white">{hud.recentAchievement.title}</div>
          </div>
        </div>
      )}

      {/* Subtle non-blocking orientation hint on narrow portrait phones */}
      {hud.screen === 'PLAYING' && isTouch && (
        <div className="pointer-events-none hidden portrait:sm:hidden portrait:max-[420px]:block fixed bottom-[9.2rem] left-1/2 -translate-x-1/2 z-10 text-[10px] text-slate-400/80 whitespace-nowrap">
          Astuce : mode paysage pour un champ de vision élargi
        </div>
      )}

      {/* Ergonomic customizable multi-touch controls for smartphones & tablets */}
      {hud.screen === 'PLAYING' && isTouch && (
        <div
          className={`absolute bottom-0 left-0 right-0 z-10 flex items-end justify-between pointer-events-none ${
            touchConfig.leftHanded ? 'flex-row-reverse' : 'flex-row'
          }`}
          style={{
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            opacity: touchConfig.opacity,
          }}
        >
          <div
            style={{
              transform: `translateY(${touchConfig.joystickOffsetY}px) scale(${touchConfig.scale})`,
              transformOrigin: touchConfig.leftHanded ? 'bottom right' : 'bottom left',
            }}
          >
            <VirtualJoystick onChange={onTouchDir} />
          </div>

          <div
            className="pointer-events-auto flex items-end gap-2 sm:gap-2.5 touch-none-pad"
            style={{
              transform: `translateY(${touchConfig.actionsOffsetY}px) scale(${touchConfig.scale})`,
              transformOrigin: touchConfig.leftHanded ? 'bottom left' : 'bottom right',
            }}
          >
            <div className="flex flex-col items-center gap-2">
              {hud.gameMode === 'echo' && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onTouchSonar();
                  }}
                  aria-label="Onde sonar"
                  className={`inline-flex items-center justify-center w-12 h-12 rounded-full font-semibold shadow-lg ring-2 active:scale-90 transition-transform cursor-pointer ${
                    hud.sonarReady
                      ? 'bg-cyan-400/95 text-slate-950 ring-cyan-200/70'
                      : 'bg-slate-800/85 text-slate-400 ring-slate-600/60'
                  }`}
                >
                  <Radar className="w-5 h-5" />
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTouchTrap();
                }}
                aria-label={`Poser une bulle-piège (${hud.trapCharges} restantes)`}
                className={`relative inline-flex items-center justify-center w-12 h-12 sm:w-13 sm:h-13 rounded-full text-slate-950 font-semibold shadow-lg ring-2 active:scale-90 transition-transform cursor-pointer ${
                  hud.trapCharges > 0
                    ? 'bg-fuchsia-400/92 ring-fuchsia-200/70'
                    : 'bg-slate-800/80 text-slate-400 ring-slate-600/60'
                }`}
              >
                <Disc className="w-5 h-5" />
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950 text-[10px] font-bold text-fuchsia-200 ring-1 ring-fuchsia-400/70 flex items-center justify-center tabular-nums">
                  {hud.trapCharges}
                </span>
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTouchAbility();
                }}
                aria-label={`Pouvoir ${hud.abilityName}`}
                className={`inline-flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:460px)]:w-11 [@media(max-height:460px)]:h-11 rounded-full font-semibold shadow-lg ring-2 active:scale-90 transition-transform cursor-pointer ${
                  hud.abilityReady
                    ? 'bg-sky-400/95 text-slate-950 ring-sky-200/70'
                    : 'bg-slate-800/85 text-slate-400 ring-slate-600/60'
                }`}
              >
                <Zap className="w-5 h-5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTouchShoot();
                }}
                aria-label="Tirer une bulle"
                className="inline-flex items-center justify-center w-15 h-15 sm:w-[70px] sm:h-[70px] [@media(max-height:460px)]:w-14 [@media(max-height:460px)]:h-14 rounded-full bg-amber-500/95 text-slate-950 font-semibold shadow-xl ring-2 ring-amber-200/80 active:scale-90 transition-transform cursor-pointer"
              >
                <Crosshair className="w-6 h-6 sm:w-7 sm:h-7" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause modal — clean studio layout with Partie / Audio & Décor tabs */}
      {hud.screen === 'PAUSED' && !suppressPauseOverlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#060911]/80 backdrop-blur-sm animate-screen-fade pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div className={`relative w-full max-w-sm max-h-[90dvh] overflow-y-auto slim-scroll rounded-2xl overflow-hidden animate-modal-in ${PANEL_CLASS}`}>
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/65 to-transparent" />
            <div className="relative p-6 space-y-5 text-center">
              {/* Header */}
              <div className="space-y-1">
                <div className="text-[10px] font-semibold tracking-[0.22em] text-amber-300/90 uppercase">
                  {hud.gameMode === 'arena' ? `Arène · Vague ${hud.arenaWave}` : `Niveau ${hud.level} · ${getLevelName(hud.level)}`}
                </div>
                <h2 className="font-display text-3xl font-bold tracking-[0.06em] text-white">
                  Pause
                </h2>
              </div>

              {/* Clean unboxed stat strip */}
              <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3 tabular-nums">
                <div>
                  <div className="text-base font-bold text-white">{hud.score}</div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Score</div>
                </div>
                <div>
                  <div className="text-base font-bold text-white">
                    {hud.gameMode === 'arena' ? hud.enemiesRemaining : `${hud.keysCollected}/${hud.keysTotal}`}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">
                    {hud.gameMode === 'arena' ? 'Ennemis' : 'Clés'}
                  </div>
                </div>
                <div>
                  <div className="text-base font-bold text-white">{formatTime(hud.elapsedSeconds)}</div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5">Temps</div>
                </div>
              </div>

              {/* Sleek 2-tab switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07]" role="tablist" aria-label="Sections du menu pause">
                <button
                  type="button"
                  role="tab"
                  aria-selected={pauseTab === 'main'}
                  onClick={() => setPauseTab('main')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    pauseTab === 'main'
                      ? 'bg-white/[0.11] text-amber-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Partie
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pauseTab === 'ambiance'}
                  onClick={() => setPauseTab('ambiance')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    pauseTab === 'ambiance'
                      ? 'bg-white/[0.11] text-amber-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Audio & Décor</span>
                </button>
              </div>

              {pauseTab === 'main' ? (
                <div className="flex flex-col gap-2.5 animate-screen-fade">
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className={`w-full min-h-[50px] rounded-xl text-sm inline-flex items-center justify-center gap-2 ${GOLD_BTN_CLASS}`}
                  >
                    <Play className="w-4 h-4 fill-[#140a02]" />
                    <span>REPRENDRE</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onOpenGuide}
                      className={`${GHOST_BTN_CLASS} min-h-[42px] gap-1.5 text-xs`}
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                      <span>Guide</span>
                    </button>
                    <button
                      type="button"
                      onClick={onStartTutorial}
                      className={`${GHOST_BTN_CLASS} min-h-[42px] gap-1.5 text-xs`}
                    >
                      <Play className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Tutoriel</span>
                    </button>
                  </div>

                  {onOpenEvolution && (
                    <button
                      type="button"
                      onClick={onOpenEvolution}
                      className={`${GHOST_BTN_CLASS} w-full min-h-[42px] gap-2 text-xs text-amber-100 border-amber-300/25`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Évolution ({hud.evolutionShards ?? 0} éclats)</span>
                      {(hud.evolutionReadyCount ?? 0) > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400 text-[#04140d] text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {hud.evolutionReadyCount}
                        </span>
                      )}
                    </button>
                  )}

                  {hud.gameMode !== 'arena' ? (
                    <button
                      type="button"
                      onClick={onRetryLevel}
                      className={`${GHOST_BTN_CLASS} w-full min-h-[42px] gap-2 text-xs sm:text-sm`}
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                      <span>Réessayer le niveau {hud.level}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onRestart}
                      className={`${GHOST_BTN_CLASS} w-full min-h-[42px] gap-2 text-xs sm:text-sm`}
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                      <span>Recommencer</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onReturnToMenu}
                    className={`${SUBTLE_BTN_CLASS} w-full min-h-[40px] text-xs sm:text-sm`}
                  >
                    Menu principal
                  </button>
                </div>
              ) : (
                <div className="space-y-4 text-left animate-screen-fade">
                  {/* Volume */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-300 tabular-nums">
                      <span>Volume général</span>
                      <span className="text-amber-200 font-medium">
                        {hud.muted ? '0%' : `${Math.round(hud.volume * 100)}%`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={hud.muted ? 0 : hud.volume}
                      onChange={(e) => onVolumeChange(Number.parseFloat(e.target.value))}
                      aria-label="Volume sonore"
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {/* Track Controls */}
                  <div className="flex items-center gap-1.5 py-2 border-y border-white/[0.08] text-xs text-slate-300">
                    <EqualizerBars active={!hud.muted} />
                    <button
                      type="button"
                      onClick={onPrevTrack}
                      aria-label="Piste précédente"
                      className="p-1.5 text-slate-400 hover:text-amber-200 rounded-lg hover:bg-white/[0.05] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="flex-1 truncate text-center text-[11px] tabular-nums">
                      {hud.trackIndex + 1}/{hud.trackCount} · {hud.trackName}
                    </span>
                    <button
                      type="button"
                      onClick={onNextTrack}
                      aria-label="Piste suivante"
                      className="p-1.5 text-slate-400 hover:text-amber-200 rounded-lg hover:bg-white/[0.05] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onTogglePlaylistAuto}
                      aria-label={hud.playlistAuto ? 'Désactiver enchaînement auto' : 'Activer enchaînement auto'}
                      title={hud.playlistAuto ? 'Enchaînement auto activé' : 'Enchaînement auto désactivé'}
                      className={`p-1.5 rounded-lg hover:bg-white/[0.05] cursor-pointer ${
                        hud.playlistAuto ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Decor Switcher */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5 text-amber-300" />
                        <span>Décors de {profile.label}</span>
                      </span>
                      {hud.activeEnvironmentLabel && (
                        <span className="text-[11px] text-amber-200/85 truncate max-w-[55%]">
                          {hud.activeEnvironmentLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {onSetEnvironmentMode && (
                        <button
                          type="button"
                          onClick={() => onSetEnvironmentMode('auto')}
                          className={`col-span-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            hud.environmentMode === 'auto' && !hud.heroDecorOverrideId
                              ? 'bg-amber-400/[0.14] border-amber-300/75 text-amber-100'
                              : 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:text-white'
                          }`}
                        >
                          <Sparkles className="w-3 h-3 shrink-0 text-amber-300" />
                          <span>Auto · Rotation des décors</span>
                        </button>
                      )}

                      {getUnifiedHeroDecors(hud.character).map((d) => {
                        const isCurrent = hud.activeHeroDecorId === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onSelectHeroDecor?.(d.id)}
                            title={d.isDefault ? `${d.name} (Décor par défaut)` : d.name}
                            className={`inline-flex items-center gap-1.5 px-2 py-2 rounded-lg text-[10.5px] font-medium border transition-colors cursor-pointer text-left ${
                              isCurrent
                                ? 'bg-amber-400/[0.14] border-amber-300/80 text-amber-100'
                                : d.isDefault
                                  ? 'bg-white/[0.04] border-amber-400/35 text-slate-200 hover:text-white hover:border-amber-300/60'
                                  : 'bg-white/[0.025] border-white/[0.07] text-slate-300 hover:text-white hover:border-white/20'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25"
                              style={{ backgroundColor: d.wallCap }}
                              aria-hidden="true"
                            />
                            <span className="truncate flex-1">{d.name}</span>
                            {d.isDefault && (
                              <span
                                className="text-[9px] font-semibold uppercase tracking-wide text-amber-300/90 shrink-0"
                                title="Décor par défaut"
                              >
                                Défaut
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Reduced motion toggle */}
                  <button
                    type="button"
                    onClick={onToggleReducedMotion}
                    aria-pressed={reducedMotion}
                    className={`${GHOST_BTN_CLASS} w-full justify-between gap-3 px-3.5 py-2.5 text-xs`}
                  >
                    <span className="text-left">Réduire les animations</span>
                    <span className={`font-semibold shrink-0 ${reducedMotion ? 'text-amber-300' : 'text-slate-500'}`}>
                      {reducedMotion ? 'Activé' : 'Désactivé'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onTogglePause}
                    className={`w-full min-h-[46px] rounded-xl text-sm inline-flex items-center justify-center gap-2 ${GOLD_BTN_CLASS}`}
                  >
                    <Play className="w-4 h-4 fill-[#140a02]" />
                    <span>REPRENDRE</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Level complete modal — celebratory obsidian, emerald & gold progression loop */}
      {hud.screen === 'LEVEL_COMPLETE' && (() => {
        const levelTime = hud.lastLevelTimeSec ?? 0;
        const bestTime = hud.lastLevelBestTimeSec ?? null;
        const threeStarSec = hud.lastLevelThreeStarSec ?? 75;
        const damageTaken = hud.lastLevelDamageTaken ?? 0;
        const zeroDmg = damageTaken === 0;
        const fastEnough = levelTime <= threeStarSec;
        const timeDelta = bestTime !== null && bestTime > 0 ? Math.round(levelTime - bestTime) : null;
        const bonusGoal = hud.lastLevelBonusGoal ?? null;
        const shardsEarned = hud.lastLevelShardsEarned ?? 0;
        const xpEarned = hud.lastLevelXpEarned ?? 0;
        const evoXp = hud.heroEvoXp ?? 0;
        const evoNextXp = hud.heroEvoNextXp ?? 100;
        const evoRatio = evoNextXp > 0 ? Math.max(0, Math.min(100, (evoXp / evoNextXp) * 100)) : 100;
        const chReward = hud.lastLevelChapterReward ?? null;
        const readyCount = hud.evolutionReadyCount ?? 0;

        return (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#050b0e]/86 backdrop-blur-sm animate-screen-fade pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
            <div className={`relative w-full max-w-md max-h-[92dvh] overflow-y-auto slim-scroll rounded-2xl animate-modal-in ${PANEL_CLASS}`}>
              <div className="sticky top-0 z-10 h-[1px] bg-gradient-to-r from-transparent via-emerald-300/75 to-transparent" />
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-48 rounded-full bg-emerald-400/18 blur-3xl pointer-events-none" />

              <div className="relative p-5 sm:p-7 text-center space-y-4 sm:space-y-5">
                {/* Stars & Title */}
                <div className="space-y-2">
                  <div className="flex items-center justify-center gap-2.5">
                    {[1, 2, 3].map((s, idx) => (
                      <Star
                        key={s}
                        className={`h-8 w-8 sm:h-9 sm:w-9 animate-star-pop ${
                          s <= hud.lastLevelStars
                            ? 'fill-amber-300 text-amber-300 drop-shadow-[0_0_16px_rgba(251,191,36,0.72)]'
                            : 'text-white/15'
                        }`}
                        style={{ animationDelay: `${140 + idx * 150}ms` }}
                      />
                    ))}
                  </div>

                  <div>
                    <div className="text-[10px] font-semibold tracking-[0.22em] text-emerald-300/95 uppercase">
                      {hud.isDailyChallenge
                        ? `Défi du jour · ${hud.dailyLabel ?? ''}`
                        : hud.isReplayMode
                          ? 'Rejeu terminé'
                          : chReward?.isCampaignFinale
                            ? 'Campagne achevée !'
                            : 'Portail franchi'}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-[0.04em] mt-0.5">
                      {`Niveau ${hud.level} terminé`}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5">{getLevelName(hud.level, hud.character)}</p>
                  </div>

                  {/* New record highlight */}
                  {hud.isNewLevelRecord && (
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/12 px-3 py-0.5 text-[11px] font-bold text-amber-200 tracking-wide">
                      <Crown className="h-3 w-3 text-amber-300" />
                      <span>Nouveau record · {hud.lastLevelScore} pts</span>
                    </div>
                  )}
                  {!hud.isNewLevelRecord && hud.lastLevelBestScore > 0 && (
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      Meilleur score : {hud.lastLevelBestScore} pts
                    </p>
                  )}
                </div>

                {/* Chapter Completion / Campaign Finale Banner */}
                {chReward && (
                  <div
                    className="rounded-xl border px-4 py-3 text-left space-y-1.5"
                    style={{
                      borderColor: `${chReward.accent}66`,
                      background: `linear-gradient(135deg, ${chReward.accent}1f 0%, rgba(10,15,28,0.85) 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em]"
                        style={{ color: chReward.accent }}
                      >
                        <Crown className="h-3.5 w-3.5" />
                        {chReward.isCampaignFinale
                          ? 'Victoire finale · L’Abîme s’ouvre'
                          : `Chapitre ${chReward.chapterNumber} terminé`}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">
                      Titre obtenu : <span style={{ color: chReward.accent }}>{chReward.title}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-200 tabular-nums">
                      <span>+{chReward.bonusScore} pts</span>
                      <span className="text-amber-300">+{chReward.shards} éclats</span>
                      <span className="text-sky-300">+{chReward.xp} XP</span>
                    </div>
                    {chReward.isCampaignFinale && (
                      <p className="text-[11px] text-slate-300/90 pt-0.5">
                        Tu as vaincu les 5 Gardiens. L’Abîme infini t’attend au-delà du niveau 30.
                      </p>
                    )}
                  </div>
                )}

                {/* Animated KPI strip — using TRUE level time (lastLevelTimeSec) */}
                <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3 tabular-nums">
                  <div>
                    <div className="text-lg sm:text-xl font-bold text-white">{animatedScore}</div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">Score niv.</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl font-bold text-white">{hud.bubblesCollected}</div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">Bulles</div>
                  </div>
                  <div>
                    <div className="text-lg sm:text-xl font-bold text-white">{formatTime(levelTime)}</div>
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">
                      {timeDelta !== null
                        ? timeDelta < 0
                          ? `Record ${timeDelta}s`
                          : timeDelta === 0
                            ? 'Record égalé'
                            : `+${timeDelta}s`
                        : 'Temps niv.'}
                    </div>
                  </div>
                </div>

                {!hud.isReplayMode && hud.levelBonus > 0 && (
                  <p className="text-[11px] text-slate-400 tabular-nums -mt-2">
                    Bonus de passage inclus :{' '}
                    <span className="text-emerald-300 font-semibold">+{animatedBonus} pts</span>
                  </p>
                )}

                {/* 3-star criteria + evaluated Bonus Goal */}
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5 text-left space-y-1.5 text-[11px] sm:text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-300 font-medium">Critères 3 étoiles</span>
                      <div className="flex items-center gap-2.5 tabular-nums">
                        <span className={`inline-flex items-center gap-1 ${zeroDmg ? 'text-emerald-300 font-semibold' : 'text-slate-500'}`}>
                          {zeroDmg ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          0 dégât
                        </span>
                        <span className={`inline-flex items-center gap-1 ${fastEnough ? 'text-emerald-300 font-semibold' : 'text-slate-500'}`}>
                          {fastEnough ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          ≤ {threeStarSec}s
                        </span>
                      </div>
                    </div>

                    {bonusGoal && (
                      <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-1.5">
                        <span className={`inline-flex items-center gap-1.5 min-w-0 truncate ${bonusGoal.achieved ? 'text-amber-200 font-semibold' : 'text-slate-400'}`}>
                          {bonusGoal.achieved ? (
                            <Check className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                          ) : (
                            <X className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                          )}
                          <span className="truncate">{bonusGoal.label}</span>
                        </span>
                        <span className={`shrink-0 tabular-nums font-semibold ${bonusGoal.achieved ? 'text-amber-300' : 'text-slate-600'}`}>
                          {bonusGoal.achieved
                            ? `+${bonusGoal.rewardScore} pts · +${bonusGoal.rewardShards} écl.`
                            : 'Manqué'}
                        </span>
                      </div>
                    )}
                  </div>

                {/* Rewards & Hero Evolution Progress */}
                {(shardsEarned > 0 || xpEarned > 0 || readyCount > 0) && (
                  <div className="rounded-xl border border-amber-300/20 bg-amber-400/[0.04] px-3.5 py-2.5 text-left space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        <span>
                          +{shardsEarned} éclats{hud.isDailyChallenge ? ' (×2)' : ''}
                        </span>
                      </span>
                      <span className="font-semibold text-sky-300">
                        +{xpEarned} XP · {profile.label}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-black/50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-[width] duration-500"
                          style={{ width: `${evoRatio}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
                        <span>Progression d’évolution</span>
                        <span>{evoNextXp > 0 ? `${evoXp}/${evoNextXp} XP` : 'Stade MAX'}</span>
                      </div>
                    </div>
                    {readyCount > 0 && onOpenEvolution && (
                      <button
                        type="button"
                        onClick={onOpenEvolution}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300/55 bg-amber-400/15 hover:bg-amber-400/25 py-2 text-xs font-bold text-amber-100 transition-colors cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                        <span>Évolution prête ! ({readyCount})</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Actions */}
                {hud.isReplayMode ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={onRetryLevel}
                      className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[48px] rounded-xl text-sm ${EMERALD_BTN_CLASS}`}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>REJOUER</span>
                    </button>
                    <button
                      type="button"
                      onClick={onReturnToMenu}
                      className={`${GHOST_BTN_CLASS} flex-1 min-h-[48px] text-sm`}
                    >
                      Menu principal
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={onNextLevel}
                      className={`w-full inline-flex items-center justify-center gap-2 min-h-[50px] rounded-xl text-sm sm:text-base ${EMERALD_BTN_CLASS}`}
                    >
                      <span>{chReward?.isCampaignFinale ? 'ENTRER DANS L’ABÎME' : 'NIVEAU SUIVANT'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onReturnToMenu}
                      className={`${SUBTLE_BTN_CLASS} w-full min-h-[40px] text-xs sm:text-sm`}
                    >
                      Menu principal
                    </button>
                  </div>
                )}

                {/* Active Streaks Footer */}
                {((hud.currentStreak ?? 0) > 1 || (hud.noDamageStreak ?? 0) > 0) && (
                  <div className="flex items-center justify-center gap-3 text-[11px] text-slate-400 tabular-nums -mt-1">
                    {(hud.currentStreak ?? 0) > 1 && (
                      <span className="inline-flex items-center gap-1 text-amber-300/90 font-medium">
                        <Flame className="h-3 w-3" />
                        Série {hud.currentStreak}
                      </span>
                    )}
                    {(hud.noDamageStreak ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-emerald-300/90 font-medium">
                        <Shield className="h-3 w-3" />
                        Sans dégât ×{hud.noDamageStreak}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Game over modal — dignified crimson obsidian screen */}
      {hud.screen === 'GAME_OVER' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#14070a]/86 backdrop-blur-sm animate-screen-fade pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <div className={`relative w-full max-w-md max-h-[90dvh] overflow-y-auto slim-scroll rounded-2xl overflow-hidden animate-modal-in ${PANEL_CLASS}`}>
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-rose-400/65 to-transparent" />
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-48 rounded-full bg-rose-500/18 blur-3xl pointer-events-none" />
            <div className="relative p-6 sm:p-8 text-center space-y-6">
              <div className="flex flex-col items-center gap-2.5">
                <div className="w-16 h-16 rounded-full bg-black/50 ring-1 ring-rose-400/40 flex items-center justify-center overflow-hidden">
                  <img
                    src={getStageImage(hud.character, hud.evolutionStage ?? 1)}
                    alt={profile.label}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 object-contain grayscale opacity-80"
                  />
                </div>
                <div>
                  <div className="text-[10px] font-semibold tracking-[0.22em] text-rose-300/90 uppercase tabular-nums">
                    {hud.gameMode === 'arena'
                      ? `Arène · Vague ${hud.arenaWave}`
                      : `Niveau ${hud.level} · ${getLevelName(hud.level, hud.character)}`}
                  </div>
                  <h2 className="font-display text-3xl font-bold text-rose-300 tracking-[0.06em] mt-0.5">
                    Défaite
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {hud.gameMode === 'arena'
                      ? 'Appuie sur R pour relancer une arène immédiatement.'
                      : 'Ta sauvegarde, tes niveaux terminés et tes records restent intacts.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] border-y border-white/[0.08] py-3.5 tabular-nums">
                <div className="py-1.5 sm:py-0">
                  <div className="text-lg font-bold text-white">{hud.lastLevelScore}</div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">Score niv.</div>
                </div>
                <div className="py-1.5 sm:py-0">
                  <div className="text-lg font-bold text-white">{hud.score}</div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">Total</div>
                </div>
                <div className="py-1.5 sm:py-0">
                  <div className="text-lg font-bold text-amber-300">{hud.bestScore}</div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">Record</div>
                </div>
                <div className="py-1.5 sm:py-0">
                  <div className="text-lg font-bold text-white">{hud.enemiesDefeated}</div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">Éliminés</div>
                </div>
              </div>

              <div className="text-xs text-slate-400 tabular-nums -mt-3">
                Temps : {formatTime(hud.elapsedSeconds)}
                {hud.activeSaveSlotName ? ` · ${hud.activeSaveSlotName}` : ''}
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={hud.gameMode === 'arena' ? onRestart : onRetryLevel}
                  className={`w-full inline-flex items-center justify-center gap-2 min-h-[52px] rounded-xl text-sm sm:text-base ${GOLD_BTN_CLASS}`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>
                    {hud.gameMode === 'arena' ? 'REVANCHE IMMÉDIATE · ARÈNE' : `REVANCHE IMMÉDIATE · NIV. ${hud.level}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onReturnToMenu}
                  className={`${GHOST_BTN_CLASS} w-full min-h-[44px] text-sm`}
                >
                  Menu principal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle transient Sauvegardé ✓ confirmation toast */}
      {showSavedToast && (
        <div
          className="pointer-events-none fixed bottom-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-[#071612]/90 px-3 py-1.5 text-xs font-semibold text-emerald-200 shadow-lg backdrop-blur-sm animate-modal-in"
          role="status"
          aria-live="polite"
        >
          <Check className="w-3.5 h-3.5 text-emerald-300" />
          <span>Sauvegardé ✓</span>
        </div>
      )}

      {/* Expandable interactive full-level map modal */}
      {mapExpanded && hud.screen === 'PLAYING' && onToggleMapExpanded && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 backdrop-blur-sm p-4 animate-screen-fade"
          role="dialog"
          aria-modal="true"
          aria-label="Carte du niveau"
          onClick={() => onToggleMapExpanded(false)}
        >
          <div
            className={`relative w-full max-w-2xl rounded-2xl p-4 sm:p-5 space-y-3 animate-modal-in ${PANEL_CLASS}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-bold text-amber-100 truncate">
                  Carte du niveau {hud.level}
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  {hud.keysCollected}/{hud.keysTotal} clés · {hud.portalUnlocked ? 'Sortie déverrouillée' : 'Sortie scellée'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleMapExpanded(false)}
                aria-label="Fermer la carte"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-[#070b14]">
              <canvas
                ref={fullMapCanvasRef}
                width={680}
                height={440}
                className="block w-full h-auto max-h-[64dvh] object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-500" />
                Héros
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
                Clé / Gardien
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${hud.portalUnlocked ? 'bg-emerald-400' : 'bg-amber-500'}`} />
                Sortie
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                Ennemi proche
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
