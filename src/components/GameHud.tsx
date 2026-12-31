import { useRef, useState } from 'react';
import { Award, BookOpen, ChevronLeft, ChevronRight, Heart, HelpCircle, KeyRound, Map as MapIcon, Music, Palette, Pause, Play, Radar, Repeat, RotateCcw, Settings, Shield, Sparkles, Star, Volume2, VolumeX, Crosshair, Disc, Zap } from 'lucide-react';
import { CHARACTER_BY_ID, DECOR_THEMES, DIFFICULTY_BY_ID } from '../game/config';
import { getStageImage } from '../game/evolution';
import { BOSS_VARIANT_COLORS } from '../game/levels';
import { getLevelName } from '../game/levels';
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
  onRestart: () => void;
  onRetryLevel: () => void;
  onNextLevel: () => void;
  onReturnToMenu: () => void;
  onTouchDir: (dx: number, dy: number) => void;
  onTouchShoot: () => void;
  onTouchTrap: () => void;
  onTouchAbility: () => void;
  onTouchSonar: () => void;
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
  onSelectTheme,
  onSetEnvironmentMode,
  onRestart,
  onRetryLevel,
  onNextLevel,
  onReturnToMenu,
  onTouchDir,
  onTouchShoot,
  onTouchTrap,
  onTouchAbility,
  onTouchSonar,
}: GameHudProps) {
  const profile = CHARACTER_BY_ID[hud.character];
  const diff = DIFFICULTY_BY_ID[hud.difficulty];

  return (
    <>
      {/* Unobtrusive single-row top HUD bar with safe-area notch support */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-center justify-between gap-2 sm:gap-4 bg-gradient-to-b from-[#080c17]/94 via-[#080c17]/72 to-transparent"
        style={{
          paddingTop: 'max(0.6rem, env(safe-area-inset-top))',
          paddingBottom: '0.6rem',
          paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        }}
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
                  className="w-9 h-9 xs:w-10 xs:h-10 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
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

      {/* Chapter discovery / Boss arrival banner */}
      {hud.chapterBanner && hud.screen === 'PLAYING' && (
        <div
          className={`pointer-events-none fixed left-1/2 top-24 sm:top-28 -translate-x-1/2 z-20 max-w-[90vw] px-5 py-2.5 rounded-xl border bg-[#070b14]/92 backdrop-blur-sm text-center shadow-2xl animate-modal-in ${
            hud.chapterBanner.isBoss ? 'border-rose-400/60' : 'border-amber-300/50'
          }`}
        >
          <div
            className="text-[10px] font-bold uppercase tracking-[0.2em]"
            style={{ color: hud.chapterBanner.accent }}
          >
            {hud.chapterBanner.isBoss
              ? `Chapitre ${hud.chapterBanner.chapterNumber} · Gardien`
              : `Chapitre ${hud.chapterBanner.chapterNumber}`}
          </div>
          <div className="font-display text-base sm:text-xl font-bold text-white truncate">
            {hud.chapterBanner.title}
          </div>
          <div className="text-[11px] text-slate-300 truncate">{hud.chapterBanner.subtitle}</div>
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
                  <span className="text-[10px] opacity-85 shrink-0">P{curPh}/{maxPh}</span>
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

      {/* Pause modal */}
      {hud.screen === 'PAUSED' && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#080c17]/78 backdrop-blur-sm animate-screen-fade"
          style={{
            paddingTop: 'max(1rem, env(safe-area-inset-top))',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto slim-scroll rounded-2xl bg-slate-900/96 ring-1 ring-slate-700/75 p-6 text-center space-y-4 shadow-2xl animate-modal-in">
            <h2 className="font-display text-3xl font-bold text-white">Pause</h2>
            <div className="text-sm text-slate-300 tabular-nums space-y-1">
              <p>Score : {hud.score} pts · Niveau {hud.level}</p>
              <p>Ennemis restants : {hud.enemiesRemaining}</p>
            </div>
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 text-xs text-slate-300">
                <span className="whitespace-nowrap">Volume</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={hud.muted ? 0 : hud.volume}
                  onChange={(e) => onVolumeChange(Number.parseFloat(e.target.value))}
                  aria-label="Volume sonore"
                  className="flex-1 accent-amber-400 cursor-pointer"
                />
                <span className="w-9 text-right tabular-nums">{hud.muted ? '0%' : `${Math.round(hud.volume * 100)}%`}</span>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/75 ring-1 ring-slate-700/60 text-xs text-slate-300">
                <Music className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <button
                  type="button"
                  onClick={onPrevTrack}
                  aria-label="Piste précédente"
                  className="p-1 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="flex-1 truncate text-center tabular-nums">
                  {hud.trackIndex + 1}/{hud.trackCount} · {hud.trackName}
                </span>
                <button
                  type="button"
                  onClick={onNextTrack}
                  aria-label="Piste suivante"
                  className="p-1 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlaylistAuto}
                  aria-label={hud.playlistAuto ? 'Désactiver enchaînement auto' : 'Activer enchaînement auto'}
                  title={hud.playlistAuto ? 'Enchaînement auto activé' : 'Enchaînement auto désactivé'}
                  className={`p-1 cursor-pointer ${hud.playlistAuto ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 text-left">
                <div className="flex items-center justify-between gap-1.5 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-amber-300" />
                    <span>Décor</span>
                  </span>
                  {hud.activeEnvironmentLabel && (
                    <span className="text-[10px] text-amber-200/80 truncate">{hud.activeEnvironmentLabel}</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {onSetEnvironmentMode && (
                    <button
                      type="button"
                      onClick={() => onSetEnvironmentMode('auto')}
                      className={`col-span-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        hud.environmentMode === 'auto'
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'bg-slate-950/75 text-slate-300 hover:text-white ring-1 ring-slate-700/60'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>Auto (par chapitre)</span>
                    </button>
                  )}
                  {DECOR_THEMES.map((t) => {
                    const active = hud.environmentMode !== 'auto' && t.id === hud.theme;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => (onSetEnvironmentMode ? onSetEnvironmentMode(t.id) : onSelectTheme(t.id))}
                        title={t.desc}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          t.id === 'classic' ? 'col-span-2 justify-center' : ''
                        } ${
                          active
                            ? 'bg-slate-100 text-slate-950'
                            : 'bg-slate-950/75 text-slate-300 hover:text-white ring-1 ring-slate-700/60'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: t.swatch }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleReducedMotion}
                aria-pressed={reducedMotion}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/75 ring-1 ring-slate-700/60 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <span>Réduire les animations</span>
                <span className={`font-semibold ${reducedMotion ? 'text-amber-300' : 'text-slate-500'}`}>
                  {reducedMotion ? 'Activé' : 'Désactivé'}
                </span>
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Reprendre
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                  Guide
                </button>
                <button
                  type="button"
                  onClick={onStartTutorial}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  Tutoriel
                </button>
              </div>
              {onOpenEvolution && (
                <button
                  type="button"
                  onClick={onOpenEvolution}
                  className="relative w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 min-h-[42px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Évolution ({hud.evolutionShards ?? 0} éclats)</span>
                  {(hud.evolutionReadyCount ?? 0) > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400 text-[#04140d] text-[10px] font-bold flex items-center justify-center">
                      {hud.evolutionReadyCount}
                    </span>
                  )}
                </button>
              )}
              {hud.gameMode !== 'arena' && !hud.isCustomLevel ? (
                <button
                  type="button"
                  onClick={onRetryLevel}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 min-h-[42px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-amber-300" />
                  Réessayer le niveau {hud.level}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRestart}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[42px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-amber-300" />
                  Recommencer
                </button>
              )}
              <button
                type="button"
                onClick={onReturnToMenu}
                className="w-full py-2.5 min-h-[42px] rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60 font-medium text-sm transition-colors cursor-pointer"
              >
                Quitter vers le menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level complete modal */}
      {hud.screen === 'LEVEL_COMPLETE' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#080c17]/82 backdrop-blur-sm px-4 py-4 animate-screen-fade">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto slim-scroll rounded-2xl bg-slate-900/96 ring-1 ring-emerald-500/45 p-6 sm:p-8 text-center space-y-5 shadow-2xl animate-modal-in">
            <div className="space-y-2">
              <div className="flex items-center justify-center gap-1.5">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`h-7 w-7 ${
                      s <= hud.lastLevelStars
                        ? 'fill-amber-400 text-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.65)]'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-emerald-400">
                {hud.isCustomLevel
                  ? `${hud.customLevelName ?? 'Niveau perso'} terminé`
                  : `Niveau ${hud.level} terminé`}
              </h2>
              {!hud.isCustomLevel && (
                <p className="text-sm font-medium text-slate-200">{getLevelName(hud.level)}</p>
              )}
              <p className="text-xs sm:text-sm text-slate-300">
                {hud.isReplayMode
                  ? 'Rediffusion terminée — ta progression générale reste intacte.'
                  : `Portail franchi · Bonus de passage : +${hud.levelBonus} pts.`}
              </p>
              {!hud.isCustomLevel && hud.lastLevelBestScore > 0 && (
                <p className={`text-xs font-semibold tabular-nums ${hud.isNewLevelRecord ? 'text-amber-300' : 'text-slate-400'}`}>
                  {hud.isNewLevelRecord
                    ? `Nouveau record du niveau : ${hud.lastLevelScore} pts !`
                    : `Record du niveau conservé : ${hud.lastLevelBestScore} pts`}
                </p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 text-center tabular-nums border-y border-slate-700/60 py-4">
              <div>
                <div className="text-lg sm:text-xl font-bold text-white">{hud.lastLevelScore}</div>
                <div className="text-[11px] sm:text-xs text-slate-400">Score niveau</div>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-bold text-white">{hud.bubblesCollected}</div>
                <div className="text-[11px] sm:text-xs text-slate-400">Bulles</div>
              </div>
              <div>
                <div className="text-lg sm:text-xl font-bold text-white">{formatTime(hud.elapsedSeconds)}</div>
                <div className="text-[11px] sm:text-xs text-slate-400">Temps</div>
              </div>
            </div>
            {hud.isReplayMode ? (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={onRetryLevel}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3 min-h-[44px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Rejouer ce niveau
                </button>
                <button
                  type="button"
                  onClick={onReturnToMenu}
                  className="flex-1 py-3 min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
                >
                  Menu principal
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onNextLevel}
                  className="w-full py-3 min-h-[44px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Niveau suivant
                </button>
                <button
                  type="button"
                  onClick={onReturnToMenu}
                  className="w-full py-2.5 min-h-[40px] rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60 font-medium text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  Quitter vers le menu
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Game over modal */}
      {hud.screen === 'GAME_OVER' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#19090c]/86 backdrop-blur-sm px-4 py-4 animate-screen-fade">
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto slim-scroll rounded-2xl bg-slate-900/96 ring-1 ring-rose-500/45 p-6 sm:p-8 text-center space-y-5 shadow-2xl animate-modal-in">
            <div className="space-y-1.5">
              <h2 className="font-display text-3xl font-bold text-rose-400">Défaite</h2>
              <p className="text-sm font-medium text-slate-200 tabular-nums">
                {hud.gameMode === 'arena'
                  ? `Vague ${hud.arenaWave} · Arène`
                  : hud.isCustomLevel
                    ? (hud.customLevelName ?? 'Niveau personnalisé')
                    : `Niveau ${hud.level} · ${getLevelName(hud.level)}`}
              </p>
              <p className="text-xs text-slate-400">
                {hud.gameMode === 'arena'
                  ? 'Appuie sur R ou clique ci-dessous pour relancer une arène.'
                  : 'Ta sauvegarde, tes niveaux terminés et tes records restent intacts.'}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums border-y border-slate-700/60 py-4">
              <div>
                <div className="text-lg font-bold text-white">{hud.lastLevelScore}</div>
                <div className="text-[11px] text-slate-400">Score niv.</div>
              </div>
              <div>
                <div className="text-lg font-bold text-white">{hud.score}</div>
                <div className="text-[11px] text-slate-400">Total</div>
              </div>
              <div>
                <div className="text-lg font-bold text-amber-400">{hud.bestScore}</div>
                <div className="text-[11px] text-slate-400">Record</div>
              </div>
              <div>
                <div className="text-lg font-bold text-white">{hud.enemiesDefeated}</div>
                <div className="text-[11px] text-slate-400">Éliminés</div>
              </div>
            </div>
            <div className="text-xs text-slate-400 tabular-nums">
              Temps : {formatTime(hud.elapsedSeconds)}
              {hud.activeSaveSlotName ? ` · Sauvegarde : ${hud.activeSaveSlotName}` : ''}
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={hud.gameMode === 'arena' ? onRestart : onRetryLevel}
                className="w-full inline-flex items-center justify-center gap-2 py-3 min-h-[46px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {hud.gameMode === 'arena'
                  ? 'Réessayer l’arène'
                  : `Réessayer · Niveau ${hud.level}`}
              </button>
              <button
                type="button"
                onClick={onReturnToMenu}
                className="w-full py-2.5 min-h-[42px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
              >
                Quitter vers le menu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function VirtualJoystick({ onChange }: { onChange: (dx: number, dy: number) => void }) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy, active: true });

    const normDist = dist / maxR;
    if (normDist < 0.2) {
      onChange(0, 0);
    } else {
      onChange(dx / maxR, dy / maxR);
    }
  };

  const reset = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onChange(0, 0);
  };

  return (
    <div
      ref={padRef}
      role="application"
      aria-label="Joystick de déplacement"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        reset();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      onLostPointerCapture={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      className="pointer-events-auto relative w-28 h-28 sm:w-32 sm:h-32 [@media(max-height:460px)]:w-24 [@media(max-height:460px)]:h-24 rounded-full bg-slate-950/55 ring-2 ring-slate-400/35 backdrop-blur-xs flex items-center justify-center touch-none-pad shadow-xl"
    >
      <div className="absolute inset-3 rounded-full ring-1 ring-slate-500/20 pointer-events-none" />
      <div
        className={`w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:460px)]:w-10 [@media(max-height:460px)]:h-10 rounded-full pointer-events-none transition-colors shadow-lg ${
          knob.active
            ? 'bg-amber-400/90 ring-2 ring-amber-200/90'
            : 'bg-slate-200/35 ring-2 ring-slate-200/55'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
}
