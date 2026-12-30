import { useState } from 'react';
import { Volume2, VolumeX, ArrowLeft, Check, BookOpen, Play, ChevronLeft, ChevronRight, Repeat, Music, Palette } from 'lucide-react';
import { CHARACTER_BY_ID, CHARACTERS, DECOR_THEMES, DIFFICULTIES } from '../game/config';
import type { CharacterId, DecorThemeId, DifficultyId, GameModeId, GameScreenState } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface MenuOverlayProps {
  screen: GameScreenState;
  character: CharacterId;
  difficulty: DifficultyId;
  gameMode: GameModeId;
  theme: DecorThemeId;
  bestScore: number;
  muted: boolean;
  volume: number;
  trackIndex: number;
  trackName: string;
  trackCount: number;
  playlistAuto: boolean;
  onStart: () => void;
  onOpenGuide: () => void;
  onStartTutorial: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectGameMode: (mode: GameModeId) => void;
  onSelectTheme: (theme: DecorThemeId) => void;
  onOpenCharacters: () => void;
  onBackToMenu: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTogglePlaylistAuto: () => void;
}

const MENU_BG_URL = '/assets/menu_bg.jpg';

export function MenuOverlay({
  screen,
  character,
  difficulty,
  gameMode,
  theme,
  bestScore,
  muted,
  volume,
  trackIndex,
  trackName,
  trackCount,
  playlistAuto,
  onStart,
  onOpenGuide,
  onStartTutorial,
  onSelectCharacter,
  onSelectDifficulty,
  onSelectGameMode,
  onSelectTheme,
  onOpenCharacters,
  onBackToMenu,
  onToggleMute,
  onVolumeChange,
  onPrevTrack,
  onNextTrack,
  onTogglePlaylistAuto,
}: MenuOverlayProps) {
  const [confirming, setConfirming] = useState<CharacterId | null>(null);
  const activeProfile = CHARACTER_BY_ID[character];

  const handleConfirmCharacter = (id: CharacterId) => {
    onSelectCharacter(id);
    setConfirming(id);
    window.setTimeout(() => {
      setConfirming(null);
      onBackToMenu();
    }, 460);
  };

  if (screen === 'CHARACTER_SELECT') {
    return (
      <div className="absolute inset-0 z-20 flex flex-col bg-[#080c17]/94 backdrop-blur-sm text-slate-100 animate-screen-fade">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none"
          style={{ backgroundImage: `url(${MENU_BG_URL})` }}
        />
        <div
          className="relative z-10 flex items-center justify-between gap-2 border-b border-slate-700/50 shrink-0"
          style={{
            paddingTop: 'max(0.85rem, env(safe-area-inset-top))',
            paddingBottom: '0.85rem',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex items-center gap-1.5 min-h-[40px] text-xs sm:text-sm font-medium text-slate-300 hover:text-white active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg px-2 py-1"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">Retour</span>
          </button>
          <span className="font-display text-base sm:text-xl font-semibold tracking-wide text-slate-100 truncate">
            Choisir un héros
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>

        <div
          className="relative z-10 flex-1 overflow-y-auto overscroll-contain slim-scroll py-5 sm:py-8 flex flex-col items-center justify-start sm:justify-center gap-5 sm:gap-7"
          style={{
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
            paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="w-full max-w-5xl grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-4">
            {CHARACTERS.map((hero) => {
              const isSelected = hero.id === character;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => onSelectCharacter(hero.id)}
                  className={`group flex flex-col items-center gap-2.5 p-3 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'bg-slate-800/95 ring-2 ring-amber-400/90 -translate-y-1'
                      : 'bg-slate-900/75 hover:bg-slate-800/80 ring-1 ring-slate-700/60'
                  }`}
                >
                  <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full overflow-hidden ring-2 ring-slate-600/80 bg-slate-800 shrink-0">
                    <img
                      src={hero.image}
                      alt={hero.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                  <div className="text-center">
                    <div className="text-sm font-semibold text-slate-100 whitespace-nowrap">
                      {hero.label}
                    </div>
                    <div className="text-xs text-slate-400 whitespace-nowrap">
                      {hero.role}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="w-full max-w-2xl flex flex-col sm:flex-row items-center gap-6 bg-slate-900/85 ring-1 ring-slate-700/60 rounded-2xl p-6">
            <div
              className={`w-28 h-28 rounded-full overflow-hidden shrink-0 ring-2 bg-slate-800 ${
                confirming === activeProfile.id ? 'animate-confirm-pop' : ''
              }`}
              style={{ borderColor: activeProfile.accent, boxShadow: `0 0 28px ${activeProfile.accent}40` }}
            >
              <img
                src={activeProfile.image}
                alt={activeProfile.label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="flex items-baseline justify-center sm:justify-start gap-2 text-slate-400 text-xs">
                <span className="font-display text-2xl font-semibold text-white">
                  {activeProfile.label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeProfile.role}</span>
              </div>
              <p className="text-sm text-slate-300">{activeProfile.bonusLabel}</p>
              <p className="text-xs text-amber-300">
                Pouvoir actif (F / Shift) : {activeProfile.abilityName} — {activeProfile.abilityDesc} ({activeProfile.abilityCooldown}s)
              </p>
              <div className="flex items-center justify-center sm:justify-start gap-4 pt-1 text-xs text-slate-400 tabular-nums">
                <span>PV : {activeProfile.maxHp}</span>
                <span aria-hidden="true">·</span>
                <span>Vitesse : {Math.round(activeProfile.speedMult * 100)}%</span>
                <span aria-hidden="true">·</span>
                <span>Cadence : {(1 / activeProfile.fireCooldown).toFixed(1)}/s</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleConfirmCharacter(activeProfile.id)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Valider
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between text-slate-100 animate-screen-fade">
      <img
        src={MENU_BG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(11,14,20,0.62)_0%,rgba(14,8,18,0.34)_60%,rgba(8,5,12,0.58)_100%)] pointer-events-none" />

      <div
        className="relative z-10 flex items-center justify-between gap-2 shrink-0"
        style={{
          paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
          paddingBottom: '0.5rem',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="text-xs sm:text-sm font-medium text-slate-200 tabular-nums truncate">
          {bestScore > 0 ? `Record : ${bestScore}` : 'Nouvelle partie'}
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Ouvrir le guide du joueur"
            title="Guide du joueur"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden sm:inline">Guide</span>
          </button>
          <button
            type="button"
            onClick={onStartTutorial}
            aria-label="Lancer le tutoriel interactif"
            title="Tutoriel interactif"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="hidden sm:inline">Tutoriel</span>
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number.parseFloat(e.target.value))}
            aria-label="Volume sonore"
            className="hidden md:block w-20 accent-amber-400 cursor-pointer ml-1"
          />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-200 bg-slate-900/60 hover:bg-slate-800/80 active:scale-95 transition-all cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <div
        className="relative z-10 flex-1 overflow-y-auto overscroll-contain slim-scroll flex flex-col items-center justify-center py-3 sm:py-4 text-center gap-3.5 sm:gap-5"
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex flex-col items-center gap-1.5 sm:gap-2 max-w-3xl my-auto">
          <img
            src="/assets/chrystmaze_icon.jpg"
            alt="Icône officielle ChrystMaze"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-22 sm:h-22 rounded-2xl object-cover ring-2 ring-amber-400/70 shadow-[0_10px_32px_rgba(0,0,0,0.65)] animate-float-slow shrink-0"
          />
          <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-bold tracking-wide text-white text-balance drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] leading-tight">
            ChrystMaze
          </h1>
          <p className="font-display text-sm sm:text-lg tracking-wider text-amber-300/95">
            Find the Way. Escape the Maze
          </p>
          <p className="text-xs sm:text-sm md:text-base text-slate-200/95 max-w-md sm:max-w-lg mx-auto leading-relaxed px-2">
            Récupère tous les fragments de clé dorés pour ouvrir la grande porte, active le pouvoir unique de ton héros et échappe au labyrinthe.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3 w-full max-w-sm sm:max-w-none justify-center">
          <button
            type="button"
            onClick={onStart}
            className="w-full sm:w-auto px-8 py-3 min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-sm sm:text-base transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_28px_rgba(245,158,11,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Commencer la partie
          </button>
          <button
            type="button"
            onClick={onOpenCharacters}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 py-2.5 min-h-[44px] rounded-xl bg-slate-900/85 hover:bg-slate-800/95 active:scale-[0.98] text-slate-100 ring-1 ring-slate-600/70 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={activeProfile.image}
              alt={activeProfile.label}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover object-top ring-1 ring-slate-400/60"
            />
            <span className="text-sm font-medium">Héros : {activeProfile.label}</span>
          </button>
        </div>

        <div className="flex flex-col items-center gap-2 w-full max-w-2xl">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900/80 ring-1 ring-slate-700/70">
            {DIFFICULTIES.map((diff) => {
              const active = diff.id === difficulty;
              return (
                <button
                  key={diff.id}
                  type="button"
                  onClick={() => onSelectDifficulty(diff.id)}
                  className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-100 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {diff.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-lg bg-slate-900/80 ring-1 ring-slate-700/70">
            <button
              type="button"
              onClick={() => onSelectGameMode('classic')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'classic'
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Classique
            </button>
            <button
              type="button"
              onClick={() => onSelectGameMode('echo')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'echo'
                  ? 'bg-cyan-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Écho · Nuit (+25%)
            </button>
            <button
              type="button"
              onClick={() => onSelectGameMode('timed')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'timed'
                  ? 'bg-purple-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Contre-la-montre (+30%)
            </button>
            <button
              type="button"
              onClick={() => onSelectGameMode('arena')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                gameMode === 'arena'
                  ? 'bg-rose-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Arène · Survie
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-lg bg-slate-900/80 ring-1 ring-slate-700/70">
            <span className="inline-flex items-center gap-1 px-2 text-[11px] font-medium text-slate-400">
              <Palette className="w-3.5 h-3.5 text-amber-300" />
              Décor :
            </span>
            {DECOR_THEMES.map((t) => {
              const active = t.id === theme;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  title={t.desc}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-100 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/30"
                    style={{ backgroundColor: t.swatch }}
                    aria-hidden="true"
                  />
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 ring-1 ring-slate-700/60 text-xs text-slate-300">
            <Music className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <button
              type="button"
              onClick={onPrevTrack}
              aria-label="Piste précédente"
              className="p-0.5 hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-[140px] sm:min-w-[165px] text-center truncate tabular-nums">
              {trackIndex + 1}/{trackCount} · {trackName}
            </span>
            <button
              type="button"
              onClick={onNextTrack}
              aria-label="Piste suivante"
              className="p-0.5 hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlaylistAuto}
              aria-label={playlistAuto ? 'Désactiver la playlist auto' : 'Activer la playlist auto'}
              title={playlistAuto ? 'Enchaînement auto activé' : 'Enchaînement auto désactivé'}
              className={`p-0.5 cursor-pointer transition-colors ${playlistAuto ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div
        className="relative z-10 shrink-0 bg-gradient-to-t from-[#03050a]/92 via-[#050811]/60 to-transparent text-center text-[11px] sm:text-xs text-slate-300"
        style={{
          paddingTop: '0.6rem',
          paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="hidden md:flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>Déplacement : Flèches / ZQSD / WASD</span>
          <span aria-hidden="true">·</span>
          <span>Tir : Espace / Clic</span>
          <span aria-hidden="true">·</span>
          <span>Piège : E</span>
          <span aria-hidden="true">·</span>
          <span>Pouvoir : F / Shift</span>
          <span aria-hidden="true">·</span>
          <span>Sonar : V</span>
          <span aria-hidden="true">·</span>
          <span>Carte : M</span>
          <span aria-hidden="true">·</span>
          <span>Pause : P / Échap</span>
        </div>
        <div className="md:hidden text-slate-300/90">
          Joystick tactile à gauche · Boutons d’action à droite
        </div>
      </div>
    </div>
  );
}
