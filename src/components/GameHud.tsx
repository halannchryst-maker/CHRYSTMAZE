import { BookOpen, ChevronLeft, ChevronRight, Heart, HelpCircle, KeyRound, Map as MapIcon, Music, Palette, Pause, Play, Radar, Repeat, RotateCcw, Shield, Sparkles, Volume2, VolumeX, Crosshair, Disc, Zap } from 'lucide-react';
import { CHARACTER_BY_ID, DECOR_THEMES, DIFFICULTY_BY_ID } from '../game/config';
import type { DecorThemeId, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleMinimap: () => void;
  onOpenGuide: () => void;
  onStartTutorial: () => void;
  onVolumeChange: (v: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTogglePlaylistAuto: () => void;
  onSelectTheme: (theme: DecorThemeId) => void;
  onRestart: () => void;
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
  onTogglePause,
  onToggleMute,
  onToggleMinimap,
  onOpenGuide,
  onStartTutorial,
  onVolumeChange,
  onPrevTrack,
  onNextTrack,
  onTogglePlaylistAuto,
  onSelectTheme,
  onRestart,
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
      {/* Unobtrusive single-row top HUD bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-10 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-gradient-to-b from-[#0b0e14]/92 via-[#0b0e14]/65 to-transparent">
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <img
              src={profile.image}
              alt={profile.label}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover object-top ring-2"
              style={{ borderColor: profile.accent }}
            />
            <span className="hidden sm:inline text-sm font-semibold text-white whitespace-nowrap">
              {profile.label}
            </span>
          </div>

          <div className="flex items-center gap-1" aria-label={`Points de vie : ${hud.hp} sur ${hud.maxHp}`}>
            {Array.from({ length: hud.maxHp }).map((_, i) => (
              <Heart
                key={i}
                className={`w-4 h-4 ${
                  i < hud.hp ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                }`}
              />
            ))}
            <span className="ml-1 text-xs font-medium text-slate-300 tabular-nums">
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

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="text-right tabular-nums whitespace-nowrap">
            <div className="text-sm sm:text-base font-semibold text-white leading-tight">
              {hud.score} pts
            </div>
            <div className="text-[11px] text-slate-400 leading-tight">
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
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-200 hover:text-amber-300 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMinimap}
              aria-label={hud.minimapVisible ? 'Masquer la carte (M)' : 'Afficher la carte (M)'}
              aria-pressed={hud.minimapVisible}
              title={hud.minimapVisible ? 'Masquer la carte (M)' : 'Afficher la carte (M)'}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors cursor-pointer ${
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
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={hud.screen === 'PAUSED' ? 'Reprendre' : 'Pause'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer"
            >
              {hud.screen === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Compact mobile & tablet secondary status line */}
      <div className="pointer-events-none lg:hidden absolute top-13 left-4 right-4 z-10 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-300 tabular-nums">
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
        <div className="pointer-events-none absolute top-22 lg:top-16 left-1/2 -translate-x-1/2 z-10 w-60 sm:w-72 space-y-1">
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
        <div className="pointer-events-none absolute top-32 left-1/2 -translate-x-1/2 z-10 text-center">
          <div className="font-display text-2xl sm:text-3xl font-bold text-rose-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
            {hud.arenaWaveBanner}
          </div>
        </div>
      )}

      {/* Portal Guardian boss health bar */}
      {hud.bossAlive && hud.screen === 'PLAYING' && (
        <div className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-10 w-56 sm:w-76 space-y-1 ${hud.activeEvent ? 'top-32 lg:top-24' : 'top-21 lg:top-16'}`}>
          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span>Gardien du portail</span>
              {hud.bossCarriesKey && <KeyRound className="w-3 h-3 text-yellow-300" aria-label="Détient un fragment de clé" />}
            </span>
            <span>{hud.bossHp}/{hud.bossMaxHp}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-900/90 ring-1 ring-amber-500/40 overflow-hidden">
            <div
              className="h-full bg-amber-500 transition-[width] duration-150"
              style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Active bubble effects bar (lifted above mobile D-pad and above desktop bottom-left mini-map) */}
      {hud.effects.length > 0 && hud.screen === 'PLAYING' && (
        <div
          className={`pointer-events-none absolute left-4 z-10 flex flex-col gap-2 min-w-[160px] ${
            hud.minimapVisible ? 'bottom-44 sm:bottom-40' : 'bottom-44 sm:bottom-4'
          }`}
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

      {/* Touch controls shown on narrow screens */}
      {hud.screen === 'PLAYING' && (
        <div className="sm:hidden absolute bottom-5 left-4 right-4 z-10 flex items-end justify-between pointer-events-none">
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5">
            <div />
            <TouchBtn label="↑" onPress={() => onTouchDir(0, -1)} onRelease={() => onTouchDir(0, 0)} />
            <div />
            <TouchBtn label="←" onPress={() => onTouchDir(-1, 0)} onRelease={() => onTouchDir(0, 0)} />
            <TouchBtn label="↓" onPress={() => onTouchDir(0, 1)} onRelease={() => onTouchDir(0, 0)} />
            <TouchBtn label="→" onPress={() => onTouchDir(1, 0)} onRelease={() => onTouchDir(0, 0)} />
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            {hud.gameMode === 'echo' && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchSonar();
                }}
                aria-label="Onde sonar"
                className={`inline-flex items-center justify-center w-11 h-11 rounded-full font-semibold shadow-lg active:scale-95 transition-transform ${
                  hud.sonarReady ? 'bg-cyan-400/95 text-slate-950' : 'bg-slate-700/80 text-slate-300'
                }`}
              >
                <Radar className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchAbility();
              }}
              aria-label={`Pouvoir ${hud.abilityName}`}
              className={`inline-flex items-center justify-center w-12 h-12 rounded-full font-semibold shadow-lg active:scale-95 transition-transform ${
                hud.abilityReady ? 'bg-sky-400/95 text-slate-950' : 'bg-slate-700/80 text-slate-300'
              }`}
            >
              <Zap className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchTrap();
              }}
              aria-label="Poser une bulle-piège"
              className={`inline-flex items-center justify-center w-12 h-12 rounded-full text-slate-950 font-semibold shadow-lg active:scale-95 transition-transform ${
                hud.trapCharges > 0 ? 'bg-fuchsia-400/90' : 'bg-slate-600/70 text-slate-300'
              }`}
            >
              <Disc className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTouchShoot();
              }}
              aria-label="Tirer"
              className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-500/90 text-slate-950 font-semibold shadow-lg active:scale-95 transition-transform"
            >
              <Crosshair className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}

      {/* Pause modal */}
      {hud.screen === 'PAUSED' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b0e14]/75 backdrop-blur-sm px-4 py-4">
          <div className="w-full max-w-sm max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-900/95 ring-1 ring-slate-700/70 p-6 text-center space-y-5">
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
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Palette className="w-3.5 h-3.5 text-amber-300" />
                  <span>Décor</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {DECOR_THEMES.map((t) => {
                    const active = t.id === hud.theme;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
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
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
              >
                Recommencer
              </button>
              <button
                type="button"
                onClick={onReturnToMenu}
                className="w-full py-2.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/60 font-medium text-sm transition-colors cursor-pointer"
              >
                Retour au menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level complete modal */}
      {hud.screen === 'LEVEL_COMPLETE' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0b0e14]/78 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900/95 ring-1 ring-emerald-500/40 p-8 text-center space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-3xl font-bold text-emerald-400">
                Niveau {hud.level} terminé
              </h2>
              <p className="text-sm text-slate-300">
                Le portail est franchi. Bonus de passage : +{hud.levelBonus} pts.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center tabular-nums border-y border-slate-700/60 py-4">
              <div>
                <div className="text-xl font-bold text-white">{hud.score}</div>
                <div className="text-xs text-slate-400">Score</div>
              </div>
              <div>
                <div className="text-xl font-bold text-white">{hud.bubblesCollected}</div>
                <div className="text-xs text-slate-400">Bulles</div>
              </div>
              <div>
                <div className="text-xl font-bold text-white">{formatTime(hud.elapsedSeconds)}</div>
                <div className="text-xs text-slate-400">Temps</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onNextLevel}
              className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              Niveau suivant
            </button>
          </div>
        </div>
      )}

      {/* Game over modal */}
      {hud.screen === 'GAME_OVER' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#19090c]/82 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900/95 ring-1 ring-rose-500/40 p-8 text-center space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-3xl font-bold text-rose-400">Partie terminée</h2>
              <p className="text-sm text-slate-300">Appuie sur R ou clique ci-dessous pour recommencer.</p>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center tabular-nums border-y border-slate-700/60 py-4">
              <div>
                <div className="text-xl font-bold text-white">{hud.score}</div>
                <div className="text-xs text-slate-400">Score</div>
              </div>
              <div>
                <div className="text-xl font-bold text-amber-400">{hud.bestScore}</div>
                <div className="text-xs text-slate-400">Record</div>
              </div>
              <div>
                <div className="text-xl font-bold text-white">{hud.enemiesDefeated}</div>
                <div className="text-xs text-slate-400">Éliminés</div>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Rejouer
              </button>
              <button
                type="button"
                onClick={onReturnToMenu}
                className="flex-1 py-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-sm transition-colors cursor-pointer"
              >
                Menu principal
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function TouchBtn({
  label,
  onPress,
  onRelease,
}: {
  label: string;
  onPress: () => void;
  onRelease: () => void;
}) {
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onRelease();
      }}
      onPointerCancel={onRelease}
      onPointerLeave={onRelease}
      className="w-11 h-11 rounded-lg bg-slate-900/80 ring-1 ring-slate-600/70 text-slate-100 text-base font-semibold active:bg-slate-700/90"
    >
      {label}
    </button>
  );
}
