import { useState } from 'react';
import { Volume2, VolumeX, ArrowLeft, Check, BookOpen, Play, ChevronLeft, ChevronRight, Repeat, Music, Palette, Trophy, Settings, FolderOpen, Plus, X, Users } from 'lucide-react';
import { CHARACTER_BY_ID, CHARACTERS, DECOR_THEMES, DIFFICULTIES, DIFFICULTY_BY_ID } from '../game/config';
import { getLevelName } from '../game/levels';
import type { CharacterId, DecorThemeId, DifficultyId, GameModeId, GameScreenState, SavedRunData, SaveSlot } from '../game/types';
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
  savedRun: SavedRunData | null;
  activeSaveSlot: SaveSlot | null;
  saveSlotsCount: number;
  onStart: (name?: string) => { ok: boolean; error?: string };
  onContinue: () => void;
  onOpenSaves: () => void;
  onOpenGuide: () => void;
  onStartTutorial: () => void;
  onOpenProgress: () => void;
  onOpenSettings: () => void;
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
  savedRun,
  activeSaveSlot,
  saveSlotsCount,
  onStart,
  onContinue,
  onOpenSaves,
  onOpenGuide,
  onStartTutorial,
  onOpenProgress,
  onOpenSettings,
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
  const [showNewGameForm, setShowNewGameForm] = useState(false);
  const [newGameName, setNewGameName] = useState('');
  const [newGameError, setNewGameError] = useState<string | null>(null);
  const activeProfile = CHARACTER_BY_ID[character];

  const handleOpenNewGame = () => {
    setNewGameError(null);
    if (gameMode === 'arena') {
      const res = onStart();
      if (!res.ok && res.error) setNewGameError(res.error);
      return;
    }
    setNewGameName('');
    setShowNewGameForm(true);
  };

  const handleCreateNewGame = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onStart(newGameName.trim() || undefined);
    if (!res.ok) {
      setNewGameError(res.error ?? 'Impossible de créer une nouvelle sauvegarde.');
      return;
    }
    setShowNewGameForm(false);
    setNewGameName('');
    setNewGameError(null);
  };

  const canContinue = Boolean(activeSaveSlot) || Boolean(savedRun && savedRun.gameMode !== 'arena');
  const continueLevel = activeSaveSlot ? activeSaveSlot.currentLevel : (savedRun?.level ?? 1);
  const continueHero = activeSaveSlot ? CHARACTER_BY_ID[activeSaveSlot.character] : null;
  const continueDiff = activeSaveSlot ? DIFFICULTY_BY_ID[activeSaveSlot.difficulty] : null;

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
          className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain slim-scroll flex flex-col items-center py-4 sm:py-6"
          style={{
            paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
            paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="w-full max-w-5xl my-auto flex flex-col items-center gap-4 sm:gap-6 shrink-0">
            <div className="w-full grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3.5">
              {CHARACTERS.map((hero) => {
                const isSelected = hero.id === character;
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => onSelectCharacter(hero.id)}
                    className={`group flex flex-col items-center gap-2 p-2.5 sm:p-3 rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isSelected
                        ? 'bg-slate-800/95 ring-2 ring-amber-400/90 -translate-y-0.5'
                        : 'bg-slate-900/75 hover:bg-slate-800/80 ring-1 ring-slate-700/60'
                    }`}
                  >
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden ring-2 ring-slate-600/80 bg-slate-800 shrink-0">
                      <img
                        src={hero.image}
                        alt={hero.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <div className="text-center min-w-0 max-w-full">
                      <div className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                        {hero.label}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-400 truncate">
                        {hero.role}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="w-full max-w-2xl flex flex-col sm:flex-row items-center gap-4 sm:gap-6 bg-slate-900/85 ring-1 ring-slate-700/60 rounded-2xl p-4 sm:p-6">
              <div
                className={`w-20 h-20 sm:w-28 sm:h-28 rounded-full overflow-hidden shrink-0 ring-2 bg-slate-800 ${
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
              <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5 sm:space-y-2">
                <div className="flex flex-wrap items-baseline justify-center sm:justify-start gap-x-2 gap-y-0.5 text-slate-400 text-xs">
                  <span className="font-display text-xl sm:text-2xl font-semibold text-white">
                    {activeProfile.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeProfile.role}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300">{activeProfile.bonusLabel}</p>
                <p className="text-[11px] sm:text-xs text-amber-300">
                  Pouvoir actif (F / Shift) : {activeProfile.abilityName} — {activeProfile.abilityDesc} ({activeProfile.abilityCooldown}s)
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 pt-0.5 text-xs text-slate-400 tabular-nums">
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[44px] rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Valider
              </button>
            </div>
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
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Ouvrir le guide du joueur"
            title="Guide du joueur"
            className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden sm:inline">Guide</span>
          </button>
          <button
            type="button"
            onClick={onStartTutorial}
            aria-label="Lancer le tutoriel interactif"
            title="Tutoriel interactif"
            className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="hidden sm:inline">Tutoriel</span>
          </button>
          <button
            type="button"
            onClick={onOpenSaves}
            aria-label="Ouvrir mes sauvegardes"
            title="Mes sauvegardes"
            className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all whitespace-nowrap cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden lg:inline">Sauvegardes</span>
          </button>
          <button
            type="button"
            onClick={onOpenProgress}
            aria-label="Ouvrir la progression et les succès"
            title="Progression & Succès"
            className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:px-3 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all whitespace-nowrap cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="hidden lg:inline">Progression</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ouvrir les paramètres"
            title="Paramètres"
            className="inline-flex items-center justify-center w-9 h-9 min-h-[36px] rounded-lg text-slate-200 bg-slate-900/80 hover:bg-slate-800 active:scale-95 ring-1 ring-slate-700/70 transition-all shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4 shrink-0" />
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
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain slim-scroll flex flex-col items-center text-center"
        style={{
          paddingTop: '0.75rem',
          paddingBottom: '0.75rem',
          paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        }}
      >
        <div className="w-full max-w-3xl my-auto flex flex-col items-center gap-3 sm:gap-4 py-2 shrink-0">
          <div className="flex flex-col items-center gap-1.5 sm:gap-2 w-full">
            <div className="pt-2 pb-1 shrink-0">
              <img
                src="/assets/chrystmaze_icon.jpg?v=2"
                alt="Icône officielle ChrystMaze"
                referrerPolicy="no-referrer"
                className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 [@media(max-height:520px)]:w-14 [@media(max-height:520px)]:h-14 rounded-2xl object-cover ring-2 ring-amber-400/75 shadow-[0_10px_28px_rgba(0,0,0,0.65)] animate-float-slow block"
              />
            </div>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl [@media(max-height:520px)]:text-2xl font-bold tracking-wide text-white text-balance drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] leading-tight">
              ChrystMaze
            </h1>
            <p className="font-display text-xs sm:text-base md:text-lg tracking-wider text-amber-300/95">
              Find the Way. Escape the Maze
            </p>
            <p className="[@media(max-height:520px)]:hidden text-xs sm:text-sm md:text-base text-slate-200/95 max-w-md sm:max-w-lg mx-auto leading-relaxed px-2">
              Récupère tous les fragments de clé dorés pour ouvrir la grande porte, active le pouvoir unique de ton héros et échappe au labyrinthe.
            </p>
          </div>

          <div className="w-full max-w-2xl flex flex-col items-center gap-3">
            {canContinue ? (
              <div className="w-full flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={onContinue}
                  className="w-full sm:w-auto sm:min-w-[290px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-sm sm:text-base transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_10px_30px_rgba(245,158,11,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Play className="w-4 h-4 fill-slate-950 shrink-0" />
                  Continuer · Niveau {continueLevel}
                </button>
                {activeSaveSlot && (
                  <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-300/95 tabular-nums px-2">
                    <span className="font-medium text-amber-200">{activeSaveSlot.name}</span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span>{getLevelName(activeSaveSlot.currentLevel)}</span>
                    {continueHero && (
                      <>
                        <span aria-hidden="true" className="text-slate-500">·</span>
                        <span>{continueHero.label}</span>
                      </>
                    )}
                    {continueDiff && (
                      <>
                        <span aria-hidden="true" className="text-slate-500">·</span>
                        <span>{continueDiff.label}</span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span>{activeSaveSlot.totalScore} pts</span>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenNewGame}
                className="w-full sm:w-auto sm:min-w-[260px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-sm sm:text-base transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_10px_30px_rgba(245,158,11,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Play className="w-4 h-4 fill-slate-950 shrink-0" />
                Jouer
              </button>
            )}

            {showNewGameForm ? (
              <form
                onSubmit={handleCreateNewGame}
                className="w-full max-w-md rounded-xl bg-slate-950/92 ring-1 ring-amber-400/55 p-3.5 sm:p-4 text-left space-y-2.5 shadow-2xl animate-modal-in"
              >
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="new-save-name" className="text-xs sm:text-sm font-semibold text-amber-200">
                    Nouvelle sauvegarde indépendante
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewGameForm(false);
                      setNewGameError(null);
                    }}
                    aria-label="Annuler la nouvelle partie"
                    className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Tes autres sauvegardes et tes records restent intacts. Départ : Niveau 1 ({DIFFICULTY_BY_ID[difficulty].label} · {activeProfile.label}).
                </p>
                <input
                  id="new-save-name"
                  type="text"
                  maxLength={32}
                  value={newGameName}
                  onChange={(e) => {
                    setNewGameName(e.target.value);
                    if (newGameError) setNewGameError(null);
                  }}
                  placeholder={`Ex. Partie ${saveSlotsCount + 1}`}
                  autoFocus
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-slate-900 ring-1 ring-slate-700 focus:ring-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
                {newGameError && (
                  <p className="text-xs text-rose-300">{newGameError}</p>
                )}
                <div className="flex items-center justify-end gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewGameForm(false);
                      setNewGameError(null);
                    }}
                    className="min-h-[40px] px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Créer et jouer
                  </button>
                </div>
              </form>
            ) : (
              <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={handleOpenNewGame}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-900/85 hover:bg-slate-800/95 active:scale-[0.98] text-slate-100 ring-1 ring-slate-600/70 text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Nouvelle partie</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSaves}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-900/85 hover:bg-slate-800/95 active:scale-[0.98] text-slate-100 ring-1 ring-slate-600/70 text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="tabular-nums">Sauvegardes ({saveSlotsCount})</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-900/85 hover:bg-slate-800/95 active:scale-[0.98] text-slate-100 ring-1 ring-slate-600/70 text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer"
                >
                  <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Progression</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCharacters}
                  className="inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-900/85 hover:bg-slate-800/95 active:scale-[0.98] text-slate-100 ring-1 ring-slate-600/70 text-xs sm:text-sm font-medium transition-all whitespace-nowrap cursor-pointer"
                >
                  <img
                    src={activeProfile.image}
                    alt={activeProfile.label}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover object-top ring-1 ring-slate-400/60 shrink-0"
                  />
                  <span className="truncate">{activeProfile.label}</span>
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:inline" />
                </button>
              </div>
            )}
            {newGameError && !showNewGameForm && (
              <p className="text-xs text-rose-300">{newGameError}</p>
            )}
          </div>

          <div className="flex flex-col items-center gap-2 w-full max-w-2xl">
            <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-lg bg-slate-900/80 ring-1 ring-slate-700/70 max-w-full">
              {DIFFICULTIES.map((diff) => {
                const active = diff.id === difficulty;
                return (
                  <button
                    key={diff.id}
                    type="button"
                    onClick={() => onSelectDifficulty(diff.id)}
                    className={`px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-lg bg-slate-900/80 ring-1 ring-slate-700/70 max-w-full">
              <button
                type="button"
                onClick={() => onSelectGameMode('classic')}
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  gameMode === 'arena'
                    ? 'bg-rose-400 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Arène · Survie
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-lg bg-slate-900/80 ring-1 ring-slate-700/70 max-w-full">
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
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

            <div className="w-full max-w-[300px] sm:max-w-[340px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-950/75 ring-1 ring-slate-700/60 text-xs text-slate-300">
              <Music className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <button
                type="button"
                onClick={onPrevTrack}
                aria-label="Piste précédente"
                className="p-1 hover:text-white cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="flex-1 min-w-0 text-center truncate tabular-nums">
                {trackIndex + 1}/{trackCount} · {trackName}
              </span>
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Piste suivante"
                className="p-1 hover:text-white cursor-pointer shrink-0"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlaylistAuto}
                aria-label={playlistAuto ? 'Désactiver la playlist auto' : 'Activer la playlist auto'}
                title={playlistAuto ? 'Enchaînement auto activé' : 'Enchaînement auto désactivé'}
                className={`p-1 cursor-pointer transition-colors shrink-0 ${playlistAuto ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
            </div>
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
