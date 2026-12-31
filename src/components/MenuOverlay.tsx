import { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  ArrowLeft,
  Check,
  BookOpen,
  Play,
  ChevronLeft,
  ChevronRight,
  Repeat,
  Trophy,
  Settings,
  FolderOpen,
  Plus,
  X,
  Zap,
  Heart,
  Gauge,
  Crosshair,
  Sun,
  Sparkles,
  GraduationCap,
  Wrench,
  SlidersHorizontal,
  Calendar,
} from 'lucide-react';
import { CHARACTER_BY_ID, CHARACTERS, DECOR_THEMES, DIFFICULTIES, DIFFICULTY_BY_ID } from '../game/config';
import {
  checkEvolutionEligibility,
  getCharacterEvolutionState,
  getEffectiveCharacterStats,
  getStageImage,
} from '../game/evolution';
import { CAMPAIGN_LEVEL_COUNT, getLevelName } from '../game/levels';
import type {
  CharacterId,
  DecorThemeId,
  DifficultyId,
  EnvironmentMode,
  EvolutionStage,
  GameModeId,
  GameScreenState,
  SavedRunData,
  SaveSlot,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';
import {
  EqualizerBars,
  GAME_MODES,
  GHOST_BTN_CLASS,
  GOLD_BTN_CLASS,
  HeroStatRow,
  ICON_BTN_CLASS,
  ICON_URL,
  MENU_BG_URL,
  PANEL_CLASS,
  THEME_TEXTURE_BG,
} from './menu/menuConstants';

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
  evolutionStage?: EvolutionStage;
  evolutionShards?: number;
  evolutionReadyCount?: number;
  environmentMode?: EnvironmentMode;
  activeEnvironmentLabel?: string;
  dailyLabel?: string;
  dailyCompletedToday?: boolean;
  onStartDailyChallenge?: () => void;
  onStart: (name?: string) => { ok: boolean; error?: string };
  onContinue: () => void;
  onOpenSaves: () => void;
  onOpenGuide: () => void;
  onStartTutorial: () => void;
  onOpenProgress: () => void;
  onOpenEvolution?: () => void;
  onOpenEditor?: () => void;
  onOpenSettings: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectGameMode: (mode: GameModeId) => void;
  onSelectTheme: (theme: DecorThemeId) => void;
  onSetEnvironmentMode?: (mode: EnvironmentMode) => void;
  onOpenCharacters: () => void;
  onBackToMenu: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onTogglePlaylistAuto: () => void;
}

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
  evolutionStage,
  evolutionShards = 0,
  evolutionReadyCount = 0,
  environmentMode = 'auto',
  activeEnvironmentLabel,
  dailyLabel,
  dailyCompletedToday = false,
  onStartDailyChallenge,
  onStart,
  onContinue,
  onOpenSaves,
  onOpenGuide,
  onStartTutorial,
  onOpenProgress,
  onOpenEvolution,
  onOpenEditor,
  onOpenSettings,
  onSelectCharacter,
  onSelectDifficulty,
  onSelectGameMode,
  onSelectTheme,
  onSetEnvironmentMode,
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
  const [showModesDrawer, setShowModesDrawer] = useState(false);

  const activeEvoStage: EvolutionStage =
    evolutionStage ?? getCharacterEvolutionState(activeSaveSlot?.evolution, character).stage;
  const activeProfile = getEffectiveCharacterStats(character, activeEvoStage);
  const heroIdx = CHARACTERS.findIndex((c) => c.id === character);
  const diffMeta = DIFFICULTY_BY_ID[difficulty];
  const modeMeta = GAME_MODES.find((m) => m.id === gameMode) ?? GAME_MODES[0];
  const themeMeta = DECOR_THEMES.find((t) => t.id === theme) ?? DECOR_THEMES[0];
  const displayedEnvLabel =
    environmentMode === 'auto'
      ? `Auto · ${activeEnvironmentLabel ?? themeMeta.label}`
      : themeMeta.label;
  const themeTex = THEME_TEXTURE_BG[theme];

  const embers = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        left: `${(i * 23 + 9) % 92}%`,
        top: `${(i * 31 + 13) % 86}%`,
        size: 2 + (i % 2),
        delay: `${(i * 0.55).toFixed(2)}s`,
        duration: `${4.2 + (i % 3) * 1.1}s`,
      })),
    [],
  );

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

  const cycleHero = (dir: -1 | 1) => {
    const nextIdx = (heroIdx + dir + CHARACTERS.length) % CHARACTERS.length;
    onSelectCharacter(CHARACTERS[nextIdx].id);
  };

  const canContinue = Boolean(activeSaveSlot) || Boolean(savedRun && savedRun.gameMode !== 'arena');
  const continueLevel = activeSaveSlot ? activeSaveSlot.currentLevel : (savedRun?.level ?? 1);
  const continueLevelName = getLevelName(continueLevel);
  const continueHero = activeSaveSlot ? CHARACTER_BY_ID[activeSaveSlot.character] : null;
  const continueDiff = activeSaveSlot ? DIFFICULTY_BY_ID[activeSaveSlot.difficulty] : null;
  const continueMode = activeSaveSlot
    ? (GAME_MODES.find((m) => m.id === activeSaveSlot.gameMode) ?? modeMeta)
    : modeMeta;
  const completedCount = activeSaveSlot ? activeSaveSlot.completedLevels.length : 0;

  const handleConfirmCharacter = (id: CharacterId) => {
    onSelectCharacter(id);
    setConfirming(id);
    window.setTimeout(() => {
      setConfirming(null);
      onBackToMenu();
    }, 340);
  };

  const renderHeroStats = (profile: typeof activeProfile) => (
    <div className="space-y-2">
      <HeroStatRow label="Vie" icon={Heart} value={profile.maxHp} max={6} color="#fb7185" />
      <HeroStatRow
        label="Vitesse"
        icon={Gauge}
        value={Math.round((profile.speedMult - 0.85) * 100)}
        max={46}
        color={profile.accent}
      />
      <HeroStatRow
        label="Cadence"
        icon={Crosshair}
        value={Math.round((0.6 - profile.fireCooldown) * 100)}
        max={42}
        color="#f5b942"
      />
      <HeroStatRow
        label="Torche"
        icon={Sun}
        value={profile.lightBonus + 18}
        max={65}
        color="#fde047"
      />
    </div>
  );

  if (screen === 'CHARACTER_SELECT') {
    return (
      <div className="absolute inset-0 z-20 flex flex-col bg-[#060911] text-slate-100 animate-screen-fade">
        <img
          src={MENU_BG_URL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-22 pointer-events-none"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(245,158,11,0.12),rgba(6,9,17,0.92)_64%)] pointer-events-none" />

        <header className="relative z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-[#060911]/95 to-transparent border-b border-white/[0.08] shrink-0 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
          <button
            type="button"
            onClick={onBackToMenu}
            className={`${ICON_BTN_CLASS} h-10 px-3.5 gap-2 text-xs sm:text-sm font-medium shrink-0`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0 text-amber-300" />
            <span className="hidden xs:inline">Retour</span>
          </button>
          <div className="text-center min-w-0">
            <h1 className="font-display text-base sm:text-xl font-bold tracking-[0.06em] text-amber-100 truncate">
              Choisir un héros
            </h1>
            <p className="text-[11px] text-slate-400 tabular-nums hidden xs:block">
              {CHARACTERS.length} combattants · {evolutionShards} éclats disponibles
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className={`${ICON_BTN_CLASS} w-10 h-10 shrink-0`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </header>

        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain slim-scroll flex flex-col items-center py-5 sm:py-7 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          <div className="w-full max-w-5xl my-auto flex flex-col items-center gap-5 sm:gap-7 shrink-0 animate-stage-enter">
            {/* Hero Roster Grid */}
            <div className="w-full grid grid-cols-2 xs:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
              {CHARACTERS.map((hero, idx) => {
                const isSelected = hero.id === character;
                const heroEvo = getCharacterEvolutionState(activeSaveSlot?.evolution, hero.id);
                const heroReady = checkEvolutionEligibility(activeSaveSlot?.evolution, hero.id).canEvolve;
                const roman = heroEvo.stage === 3 ? 'III' : heroEvo.stage === 2 ? 'II' : 'I';
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => onSelectCharacter(hero.id)}
                    className={`relative group flex flex-col items-center gap-2 p-3 rounded-xl border transition-[background-color,border-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isSelected
                        ? 'bg-white/[0.11] border-amber-300/85 -translate-y-0.5 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
                        : 'bg-white/[0.035] hover:bg-white/[0.075] border-white/[0.1] hover:border-white/25'
                    }`}
                  >
                    {heroReady && (
                      <span
                        className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#060911]"
                        title="Évolution prête"
                      />
                    )}
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-end justify-center shrink-0">
                      <div
                        className={`absolute inset-1 rounded-full blur-xl pointer-events-none transition-opacity duration-300 ${
                          isSelected ? 'opacity-80 animate-hero-halo' : 'opacity-25 group-hover:opacity-50'
                        }`}
                        style={{ backgroundColor: hero.accent }}
                      />
                      <img
                        src={getStageImage(hero.id, heroEvo.stage)}
                        alt={hero.label}
                        referrerPolicy="no-referrer"
                        className={`relative z-10 w-16 h-16 sm:w-20 sm:h-20 object-contain object-bottom transition-transform duration-200 ${
                          isSelected
                            ? 'animate-hero-selected-mini'
                            : 'animate-hero-idle group-hover:scale-105'
                        }`}
                        style={{
                          animationDelay: isSelected ? '0s' : `${(idx * 0.28).toFixed(2)}s`,
                          filter: isSelected
                            ? `brightness(1.34) contrast(1.08) saturate(1.14) drop-shadow(0 0 12px ${hero.accent}bb) drop-shadow(0 6px 12px rgba(0,0,0,0.75))`
                            : 'brightness(1.22) contrast(1.06) saturate(1.08) drop-shadow(0 6px 12px rgba(0,0,0,0.75))',
                        }}
                      />
                    </div>
                    <div className="text-center min-w-0 max-w-full space-y-0.5">
                      <div className={`text-xs sm:text-sm font-semibold truncate ${isSelected ? 'text-amber-100' : 'text-white'}`}>
                        {hero.label}
                      </div>
                      <div className="text-[10px] font-medium tracking-wide text-slate-300/85 truncate">
                        {hero.role} · {roman}
                      </div>
                    </div>
                    {isSelected && (
                      <span
                        className="absolute inset-x-3 bottom-0 h-[2.5px] rounded-full"
                        style={{
                          backgroundColor: '#fcd34d',
                          boxShadow: `0 0 10px ${hero.accent}`,
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Hero Showcase */}
            <div className={`w-full max-w-3xl rounded-2xl p-5 sm:p-7 flex flex-col sm:flex-row items-center gap-5 sm:gap-8 relative overflow-hidden ${PANEL_CLASS}`}>
              <div
                className="absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-22 pointer-events-none transition-colors duration-300"
                style={{ backgroundColor: activeProfile.accent }}
              />
              <div
                key={activeProfile.id}
                className={`relative w-36 h-40 sm:w-44 sm:h-48 flex items-end justify-center shrink-0 ${
                  confirming === activeProfile.id ? 'animate-confirm-pop' : 'animate-hero-switch'
                }`}
              >
                <div
                  className="absolute inset-1 rounded-full blur-2xl pointer-events-none animate-hero-halo"
                  style={{
                    background:
                      activeEvoStage === 3
                        ? `radial-gradient(circle, rgba(253,224,71,0.62), ${activeProfile.auraColor}, transparent 72%)`
                        : `radial-gradient(circle, ${activeProfile.accent}78, ${activeProfile.auraColor}, transparent 74%)`,
                  }}
                />
                {/* Orbital pedestal ring */}
                <div
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-36 h-36 sm:w-40 sm:h-40 rounded-full border-2 border-dashed pointer-events-none animate-hero-orbit"
                  style={{ borderColor: `${activeProfile.accent}aa` }}
                />
                <div
                  className="absolute bottom-1 left-1/2 -translate-x-1/2 w-4/5 h-3.5 rounded-full pointer-events-none"
                  style={{
                    background: `radial-gradient(ellipse, ${activeProfile.accent}99, transparent 78%)`,
                  }}
                />
                {[0, 1, 2, 3, 4, 5].map((sp) => (
                  <span
                    key={sp}
                    aria-hidden="true"
                    className="absolute rounded-full pointer-events-none animate-hero-sparkle"
                    style={{
                      left: `${18 + sp * 13}%`,
                      bottom: `${10 + (sp % 3) * 14}%`,
                      width: `${3 + (sp % 2) * 1.5}px`,
                      height: `${3 + (sp % 2) * 1.5}px`,
                      backgroundColor: sp % 2 === 0 ? '#fef08a' : activeProfile.accent,
                      boxShadow: `0 0 8px ${activeProfile.accent}`,
                      animationDelay: `${(sp * 0.38).toFixed(2)}s`,
                      ['--spark-dx' as string]: `${sp % 2 === 0 ? 10 : -10}px`,
                    }}
                  />
                ))}
                <img
                  src={getStageImage(activeProfile.id, activeEvoStage)}
                  alt={activeProfile.label}
                  referrerPolicy="no-referrer"
                  className="relative z-10 w-full h-full object-contain object-bottom mb-2 animate-hero-selected"
                  style={{
                    filter:
                      activeEvoStage === 3
                        ? `brightness(1.32) contrast(1.08) saturate(1.14) drop-shadow(0 12px 22px rgba(0,0,0,0.82)) drop-shadow(0 0 22px rgba(253,224,71,0.58))`
                        : `brightness(1.3) contrast(1.07) saturate(1.12) drop-shadow(0 12px 22px rgba(0,0,0,0.8)) drop-shadow(0 0 18px ${activeProfile.accent}88)`,
                  }}
                />
              </div>

              <div className="relative flex-1 min-w-0 w-full text-center sm:text-left space-y-3">
                <div>
                  <div
                    className="text-[11px] font-semibold tracking-[0.16em] uppercase"
                    style={{ color: activeProfile.accent }}
                  >
                    {activeProfile.role} · Stade {activeProfile.stageRoman}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                    {activeProfile.label}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{activeProfile.bonusLabel}</p>
                <div className="border-t border-white/[0.08] pt-2.5 flex items-center justify-center sm:justify-start gap-2 text-xs">
                  <Zap className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                  <span className="font-semibold text-amber-100">{activeProfile.abilityName}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400 tabular-nums">{activeProfile.abilityCooldown}s</span>
                </div>
                <p className="text-[11px] text-slate-400 -mt-1.5">{activeProfile.abilityDesc}</p>
                <div className="pt-1">{renderHeroStats(activeProfile)}</div>
              </div>

              <div className="relative flex flex-col gap-2.5 w-full sm:w-44 shrink-0">
                <button
                  type="button"
                  onClick={() => handleConfirmCharacter(activeProfile.id)}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-xl text-sm whitespace-nowrap ${GOLD_BTN_CLASS}`}
                >
                  <Check className="w-4 h-4" />
                  <span>VALIDER</span>
                </button>
                {onOpenEvolution && (
                  <button
                    type="button"
                    onClick={onOpenEvolution}
                    className={`${GHOST_BTN_CLASS} w-full px-4 min-h-[44px] gap-2 text-xs sm:text-sm whitespace-nowrap`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Évolution ({activeProfile.stageRoman})</span>
                    {evolutionReadyCount > 0 && (
                      <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400 text-[#04140d] text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {evolutionReadyCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between bg-[#060911] text-slate-100 animate-screen-fade overflow-hidden">
      {/* Atmospheric full-bleed backdrop */}
      <img
        src={MENU_BG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none scale-[1.03] opacity-85"
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_22%,rgba(245,158,11,0.11)_0%,rgba(6,10,19,0.78)_48%,rgba(4,6,12,0.96)_100%)] pointer-events-none" />

      {/* Subtle ambient embers */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {embers.map((e, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-amber-300/45 animate-float-slow"
            style={{
              left: e.left,
              top: e.top,
              width: `${e.size}px`,
              height: `${e.size}px`,
              animationDelay: e.delay,
              animationDuration: e.duration,
            }}
          />
        ))}
      </div>

      {/* Restrained Studio Header */}
      <header className="relative z-20 shrink-0 flex items-center justify-between gap-2 bg-gradient-to-b from-[#060911]/90 via-[#060911]/55 to-transparent border-b border-white/[0.07] pt-[max(0.6rem,env(safe-area-inset-top))] pb-2.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={ICON_URL}
            alt="Icône officielle ChrystMaze"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover block ring-1 ring-amber-300/45 shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <h1 className="font-display text-sm xs:text-base sm:text-lg font-bold tracking-[0.09em] text-amber-100 truncate">
              CHRYSTMAZE
            </h1>
            <div className="text-[10px] sm:text-[11px] text-slate-400 tabular-nums truncate">
              {bestScore > 0 ? `Record ${bestScore}` : 'Find the Way'}
              {activeSaveSlot ? ` · ${completedCount}/${CAMPAIGN_LEVEL_COUNT}` : ''}
            </div>
          </div>
        </div>

        <nav className="flex items-center gap-1 sm:gap-1.5 shrink-0" aria-label="Outils du menu">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Ouvrir le guide du joueur"
            title="Guide du joueur"
            className={`${ICON_BTN_CLASS} w-9 h-9 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium`}
          >
            <BookOpen className="w-4 h-4 shrink-0 text-amber-200/85" />
            <span className="hidden lg:inline">Guide</span>
          </button>
          <button
            type="button"
            onClick={onStartTutorial}
            aria-label="Lancer le tutoriel interactif"
            title="Tutoriel interactif"
            className={`${ICON_BTN_CLASS} hidden xs:inline-flex w-9 h-9 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium`}
          >
            <GraduationCap className="w-4 h-4 shrink-0 text-slate-300" />
            <span className="hidden lg:inline">Tutoriel</span>
          </button>
          {onOpenEditor && (
            <button
              type="button"
              onClick={onOpenEditor}
              aria-label="Ouvrir l’éditeur de niveaux"
              title="Éditeur de niveaux"
              className={`${ICON_BTN_CLASS} hidden sm:inline-flex w-9 h-9 xl:w-auto xl:px-3 gap-1.5 text-xs font-medium`}
            >
              <Wrench className="w-4 h-4 shrink-0 text-slate-300" />
              <span className="hidden xl:inline">Éditeur</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenProgress}
            aria-label="Ouvrir la progression et les succès"
            title="Progression & Succès"
            className={`${ICON_BTN_CLASS} w-9 h-9 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium`}
          >
            <Trophy className="w-4 h-4 shrink-0 text-amber-200/85" />
            <span className="hidden lg:inline">Succès</span>
          </button>
          <span className="hidden md:block w-px h-5 bg-white/10 mx-1" aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number.parseFloat(e.target.value))}
            aria-label="Volume sonore"
            className="hidden md:block w-16 accent-amber-400 cursor-pointer"
          />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            title={muted ? 'Activer le son' : 'Couper le son'}
            className={`${ICON_BTN_CLASS} w-9 h-9`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ouvrir les paramètres"
            title="Paramètres"
            className={`${ICON_BTN_CLASS} w-9 h-9`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </nav>
      </header>

      {/* Main Split Stage */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain slim-scroll flex items-center justify-center py-4 sm:py-6 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center my-auto animate-stage-enter">
          {/* LEFT: Open Hero Pedestal (no clunky box-in-box nesting) */}
          <section className="lg:col-span-7 flex flex-col justify-between gap-5 relative">
            <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-7">
              {/* Framed Hero Portrait */}
              <div className="flex items-center justify-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => cycleHero(-1)}
                  aria-label="Héros précédent"
                  className={`${ICON_BTN_CLASS} sm:hidden w-10 h-10 rounded-full shrink-0`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  key={activeProfile.id}
                  type="button"
                  onClick={onOpenCharacters}
                  aria-label={`Ouvrir la sélection des héros (${activeProfile.label})`}
                  className="group relative w-36 h-40 sm:w-48 sm:h-56 flex items-end justify-center cursor-pointer transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-2xl animate-hero-switch"
                >
                  {/* Pulsing spotlight halo behind selected hero */}
                  <div
                    className="absolute inset-0 rounded-full blur-3xl pointer-events-none animate-hero-halo"
                    style={{
                      background:
                        activeEvoStage === 3
                          ? `radial-gradient(circle, rgba(253,224,71,0.68), ${activeProfile.auraColor}, transparent 72%)`
                          : `radial-gradient(circle, ${activeProfile.accent}7a, ${activeProfile.auraColor}, transparent 72%)`,
                    }}
                  />
                  {/* Subtle rotating pedestal arcane ring */}
                  <div
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 border-dashed pointer-events-none animate-hero-orbit"
                    style={{
                      borderColor: `${activeProfile.accent}aa`,
                      boxShadow: `0 0 18px ${activeProfile.accent}44`,
                    }}
                  />
                  {/* Bright ground reflection pool */}
                  <div
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 w-4/5 h-4 rounded-full pointer-events-none"
                    style={{
                      background: `radial-gradient(ellipse, ${activeProfile.accent}a6, transparent 78%)`,
                    }}
                  />
                  {/* Rising sparkles unique to the selected hero */}
                  {[0, 1, 2, 3, 4, 5, 6].map((sp) => (
                    <span
                      key={sp}
                      aria-hidden="true"
                      className="absolute rounded-full pointer-events-none animate-hero-sparkle"
                      style={{
                        left: `${14 + sp * 11.5}%`,
                        bottom: `${10 + (sp % 3) * 14}%`,
                        width: `${3 + (sp % 2) * 1.5}px`,
                        height: `${3 + (sp % 2) * 1.5}px`,
                        backgroundColor: sp % 2 === 0 ? '#fef08a' : activeProfile.accent,
                        boxShadow: `0 0 9px ${activeProfile.accent}`,
                        animationDelay: `${(sp * 0.34).toFixed(2)}s`,
                        ['--spark-dx' as string]: `${sp % 2 === 0 ? 12 : -12}px`,
                      }}
                    />
                  ))}
                  <img
                    src={getStageImage(activeProfile.id, activeEvoStage)}
                    alt={activeProfile.label}
                    referrerPolicy="no-referrer"
                    className="relative z-10 max-h-full max-w-full object-contain object-bottom mb-2.5 block animate-hero-selected"
                    style={{
                      filter:
                        activeEvoStage === 3
                          ? 'brightness(1.32) contrast(1.08) saturate(1.14) drop-shadow(0 14px 24px rgba(0,0,0,0.8)) drop-shadow(0 0 24px rgba(253,224,71,0.62))'
                          : `brightness(1.3) contrast(1.07) saturate(1.12) drop-shadow(0 14px 22px rgba(0,0,0,0.78)) drop-shadow(0 0 20px ${activeProfile.accent}8c)`,
                    }}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => cycleHero(1)}
                  aria-label="Héros suivant"
                  className={`${ICON_BTN_CLASS} sm:hidden w-10 h-10 rounded-full shrink-0`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Clean Typographic Hero Details */}
              <div className="flex-1 min-w-0 w-full space-y-3 text-center sm:text-left">
                <div>
                  <div
                    className="text-[11px] font-semibold tracking-[0.18em] uppercase"
                    style={{ color: activeProfile.accent }}
                  >
                    {activeProfile.role} · {activeProfile.stageTitle} ({activeProfile.stageRoman})
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-[0.02em] mt-0.5 truncate">
                    {activeProfile.label}
                  </h2>
                </div>

                {/* Hairline-separated Ability & Evolution metadata (zero pill clutter) */}
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1.5 text-xs text-slate-300 border-y border-white/[0.08] py-2">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Zap className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                    <span className="font-medium text-amber-100 truncate">{activeProfile.abilityName}</span>
                    <span className="text-slate-500 tabular-nums">{activeProfile.abilityCooldown}s</span>
                  </span>
                  {onOpenEvolution && (
                    <>
                      <span className="text-white/15" aria-hidden="true">|</span>
                      <button
                        type="button"
                        onClick={onOpenEvolution}
                        className="inline-flex items-center gap-1.5 text-amber-200/90 hover:text-amber-100 font-medium cursor-pointer transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>Évolution</span>
                        {evolutionShards > 0 && (
                          <span className="text-slate-400 tabular-nums">({evolutionShards})</span>
                        )}
                        {evolutionReadyCount > 0 && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                            aria-label={`${evolutionReadyCount} évolution prête`}
                          />
                        )}
                      </button>
                    </>
                  )}
                </div>

                {renderHeroStats(activeProfile)}

                <div className="pt-0.5 flex items-center justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={onOpenCharacters}
                    className="text-xs font-medium text-amber-300/90 hover:text-amber-200 tracking-wide cursor-pointer transition-colors"
                  >
                    Voir les 7 héros →
                  </button>
                </div>
              </div>
            </div>

            {/* Minimal Bottom Hero Roster Strip */}
            <div className="pt-3 border-t border-white/[0.08]">
              <div className="flex items-center justify-between gap-1 sm:gap-2 overflow-x-auto pb-1 slim-scroll">
                {CHARACTERS.map((hero, idx) => {
                  const active = hero.id === character;
                  const heroEvo = getCharacterEvolutionState(activeSaveSlot?.evolution, hero.id);
                  const heroReady = checkEvolutionEligibility(activeSaveSlot?.evolution, hero.id).canEvolve;
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => onSelectCharacter(hero.id)}
                      className={`group relative flex flex-col items-center gap-1.5 px-2 pt-2 pb-2 rounded-lg shrink-0 transition-[background-color,opacity,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'bg-white/[0.11] opacity-100 shadow-[0_0_18px_rgba(251,191,36,0.18)]'
                          : 'opacity-90 hover:opacity-100 hover:bg-white/[0.06]'
                      }`}
                    >
                      {heroReady && (
                        <span
                          className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-1 ring-[#060911]"
                          title="Évolution prête"
                        />
                      )}
                      <div className="relative w-11 h-11 sm:w-12 sm:h-12 flex items-end justify-center">
                        <div
                          className={`absolute inset-0.5 rounded-full blur-lg pointer-events-none transition-opacity duration-300 ${
                            active ? 'opacity-85 animate-hero-halo' : 'opacity-25 group-hover:opacity-55'
                          }`}
                          style={{ backgroundColor: hero.accent }}
                        />
                        <img
                          src={getStageImage(hero.id, heroEvo.stage)}
                          alt={hero.label}
                          referrerPolicy="no-referrer"
                          className={`relative z-10 w-11 h-11 sm:w-12 sm:h-12 object-contain object-bottom ${
                            active ? 'animate-hero-selected-mini' : 'animate-hero-idle'
                          }`}
                          style={{
                            animationDelay: active ? '0s' : `${(idx * 0.31).toFixed(2)}s`,
                            filter: active
                              ? `brightness(1.34) contrast(1.08) saturate(1.14) drop-shadow(0 0 10px ${hero.accent}c4) drop-shadow(0 4px 8px rgba(0,0,0,0.72))`
                              : 'brightness(1.22) contrast(1.06) saturate(1.08) drop-shadow(0 4px 8px rgba(0,0,0,0.72))',
                          }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-medium leading-none ${
                          active ? 'text-amber-100 font-semibold' : 'text-slate-200'
                        }`}
                      >
                        {hero.label}
                      </span>
                      {active && (
                        <span
                          className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full"
                          style={{
                            backgroundColor: '#fcd34d',
                            boxShadow: `0 0 8px ${hero.accent}`,
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* RIGHT: Unified Obsidian Command Deck */}
          <section className={`lg:col-span-5 rounded-2xl overflow-hidden flex flex-col ${PANEL_CLASS}`}>
            {/* Subtle Biome Header */}
            <div className="relative px-5 py-4 border-b border-white/[0.08] overflow-hidden">
              <img
                src={themeTex.image}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-22 pointer-events-none"
              />
              <div className="absolute inset-0 pointer-events-none" style={{ background: themeTex.gradient }} />
              <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
              <div className="relative space-y-0.5">
                <div className="text-[10px] font-semibold tracking-[0.18em] text-amber-300 uppercase truncate">
                  {canContinue
                    ? `${activeSaveSlot ? activeSaveSlot.name : 'Partie en cours'} · ${displayedEnvLabel}`
                    : `Nouvelle expédition · ${displayedEnvLabel}`}
                </div>
                <div className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {canContinue ? `Niv. ${continueLevel} — ${continueLevelName}` : 'Escape the Maze'}
                </div>
                <div className="text-xs text-slate-300/90 tabular-nums truncate">
                  {canContinue
                    ? `${continueMode.label} · ${continueDiff?.label ?? diffMeta.label}${continueHero ? ` · ${continueHero.label}` : ''}${activeSaveSlot ? ` · ${activeSaveSlot.totalScore} pts` : ''}`
                    : `${modeMeta.label} · ${diffMeta.label} · ${activeProfile.label}`}
                </div>
              </div>
            </div>

            {/* Deck Controls */}
            <div className="p-5 space-y-4">
              {showNewGameForm ? (
                <form onSubmit={handleCreateNewGame} className="space-y-3 animate-modal-in">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="new-save-name" className="text-sm font-semibold text-amber-100">
                      Nouvelle sauvegarde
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
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Tes autres parties et records restent intacts. Départ au Niveau 1 ({diffMeta.label} · {activeProfile.label}).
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
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-black/45 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                  />
                  {newGameError && <p className="text-xs text-rose-300">{newGameError}</p>}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewGameForm(false);
                        setNewGameError(null);
                      }}
                      className={`${GHOST_BTN_CLASS} min-h-[42px] px-4 text-xs sm:text-sm`}
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className={`min-h-[42px] inline-flex items-center gap-1.5 px-5 rounded-xl text-xs sm:text-sm ${GOLD_BTN_CLASS}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>CRÉER & JOUER</span>
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Dominant Primary Action */}
                  <button
                    type="button"
                    onClick={canContinue ? onContinue : handleOpenNewGame}
                    className={`w-full min-h-[56px] rounded-xl text-base sm:text-lg inline-flex items-center justify-center gap-2.5 ${GOLD_BTN_CLASS}`}
                  >
                    <Play className="w-5 h-5 fill-[#140a02]" />
                    <span>{canContinue ? 'CONTINUER' : 'JOUER'}</span>
                  </button>

                  {/* Secondary Actions */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleOpenNewGame}
                      className={`${GHOST_BTN_CLASS} min-h-[44px] px-3 gap-2 text-xs sm:text-sm whitespace-nowrap`}
                    >
                      <Plus className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="truncate">Nouvelle partie</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenSaves}
                      className={`${GHOST_BTN_CLASS} min-h-[44px] px-3 gap-2 text-xs sm:text-sm whitespace-nowrap`}
                    >
                      <FolderOpen className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="truncate tabular-nums">Parties ({saveSlotsCount})</span>
                    </button>
                  </div>
                  {newGameError && <p className="text-xs text-rose-300">{newGameError}</p>}

                  {onStartDailyChallenge && (
                    <button
                      type="button"
                      onClick={onStartDailyChallenge}
                      className={`w-full min-h-[46px] px-3.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                        dailyCompletedToday
                          ? 'bg-emerald-500/[0.08] border-emerald-400/35 hover:bg-emerald-500/[0.14]'
                          : 'bg-amber-400/[0.07] border-amber-300/35 hover:bg-amber-400/[0.14]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Calendar className={`w-4 h-4 shrink-0 ${dailyCompletedToday ? 'text-emerald-300' : 'text-amber-300'}`} />
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold text-white truncate">
                            Défi du jour{dailyLabel ? ` · ${dailyLabel}` : ''}
                          </span>
                          <span className="block text-[10px] text-slate-400 truncate">
                            {dailyCompletedToday ? 'Complété aujourd’hui · Rejouable' : 'Graine unique · ×2 éclats'}
                          </span>
                        </span>
                      </span>
                      {dailyCompletedToday ? (
                        <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                      ) : (
                        <span className="text-[11px] font-bold text-amber-300 shrink-0 tabular-nums">×2</span>
                      )}
                    </button>
                  )}
                </>
              )}

              {/* Hairline-Separated Mode & Decor Selector */}
              <div className="pt-3 border-t border-white/[0.08] space-y-3">
                <button
                  type="button"
                  onClick={() => setShowModesDrawer(true)}
                  className="w-full py-2 px-1 -mx-1 rounded-lg hover:bg-white/[0.04] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-amber-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-white truncate">
                        {modeMeta.label} · {diffMeta.label}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {displayedEnvLabel} · {modeMeta.bonus}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-amber-300/90 shrink-0">Modifier</span>
                </button>

                {/* Minimal Music Strip */}
                <div className="flex items-center gap-1.5 pt-2.5 border-t border-white/[0.07] text-xs text-slate-300">
                  <EqualizerBars active={!muted} />
                  <button
                    type="button"
                    onClick={onPrevTrack}
                    aria-label="Piste précédente"
                    className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] text-slate-400 hover:text-amber-200 cursor-pointer shrink-0 rounded-lg hover:bg-white/[0.05] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="flex-1 min-w-0 truncate text-center text-[11px] sm:text-xs font-medium text-slate-300 tabular-nums">
                    {trackIndex + 1}/{trackCount} · {trackName}
                  </span>
                  <button
                    type="button"
                    onClick={onNextTrack}
                    aria-label="Piste suivante"
                    className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] text-slate-400 hover:text-amber-200 cursor-pointer shrink-0 rounded-lg hover:bg-white/[0.05] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlaylistAuto}
                    aria-label={playlistAuto ? 'Désactiver la playlist auto' : 'Activer la playlist auto'}
                    title={playlistAuto ? 'Enchaînement auto activé' : 'Enchaînement auto désactivé'}
                    className={`inline-flex items-center justify-center min-w-[32px] min-h-[32px] cursor-pointer transition-colors shrink-0 rounded-lg hover:bg-white/[0.05] ${
                      playlistAuto ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Subtle Control Footer */}
      <footer className="relative z-10 shrink-0 text-center text-[11px] text-slate-400/90 bg-gradient-to-t from-[#060911]/92 to-transparent border-t border-white/[0.06] pt-2 pb-[max(0.55rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]">
        <span className="hidden md:inline tracking-wide">
          Flèches / ZQSD / WASD · Tir Espace / Clic · Piège E · Pouvoir F · Sonar V · Carte M · Pause Échap
        </span>
        <span className="md:hidden">
          Joystick à gauche · Actions à droite · Tutoriel en haut
        </span>
      </footer>

      {/* Mode / Difficulty / Decor Modal Drawer */}
      {showModesDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-sm p-0 sm:p-4 animate-screen-fade"
          onClick={() => setShowModesDrawer(false)}
        >
          <div
            className={`w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[86dvh] overflow-y-auto slim-scroll space-y-6 animate-modal-in pb-[max(1.25rem,env(safe-area-inset-bottom))] ${PANEL_CLASS}`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Paramètres de partie"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
              <div>
                <h3 className="font-display text-lg font-bold text-amber-100 tracking-[0.04em]">
                  Paramètres de Partie
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Mode de jeu, difficulté et ambiance du labyrinthe
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModesDrawer(false)}
                aria-label="Fermer les paramètres de partie"
                className={`${ICON_BTN_CLASS} w-10 h-10`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase">
                Mode de jeu
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {GAME_MODES.map((m) => {
                  const active = m.id === gameMode;
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectGameMode(m.id)}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'bg-amber-400/[0.09] border-amber-300/70'
                          : 'bg-white/[0.025] border-white/[0.08] hover:border-white/25 hover:bg-white/[0.05]'
                      }`}
                    >
                      <Icon
                        className="w-4 h-4 mt-0.5 shrink-0"
                        style={{ color: active ? '#fcd34d' : m.accent }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-white truncate">{m.label}</span>
                          <span className="text-[11px] font-medium text-slate-400 shrink-0 tabular-nums">
                            {m.bonus}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{m.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase">
                Difficulté
              </div>
              <div className="grid grid-cols-1 xs:grid-cols-3 gap-2.5">
                {DIFFICULTIES.map((d) => {
                  const active = d.id === difficulty;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDifficulty(d.id)}
                      className={`py-3 px-3 rounded-xl border text-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'bg-amber-400/[0.11] border-amber-300/75 text-amber-100'
                          : 'bg-white/[0.025] border-white/[0.08] text-slate-300 hover:border-white/25 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="text-sm font-semibold">{d.label}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {d.cols}×{d.rows} · {d.baseEnemies} enn.
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase">
                Décor du labyrinthe
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {onSetEnvironmentMode && (
                  <button
                    type="button"
                    onClick={() => onSetEnvironmentMode('auto')}
                    className={`relative overflow-hidden rounded-xl border p-3 min-h-[60px] flex flex-col justify-end text-left transition-colors duration-150 cursor-pointer col-span-2 sm:col-span-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      environmentMode === 'auto'
                        ? 'border-amber-300/75 bg-amber-400/[0.09]'
                        : 'border-white/[0.08] hover:border-white/25 bg-white/[0.025]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white truncate">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Auto (Évolutif par chapitre)</span>
                      </span>
                      {environmentMode === 'auto' && <Check className="w-4 h-4 text-amber-300 shrink-0" />}
                    </div>
                    <span className="text-[11px] text-slate-400 truncate mt-0.5">
                      Pierre → Émeraude → Glace → Magma → Crypte
                    </span>
                  </button>
                )}
                {DECOR_THEMES.map((t) => {
                  const active = environmentMode !== 'auto' && t.id === theme;
                  const tex = THEME_TEXTURE_BG[t.id];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => (onSetEnvironmentMode ? onSetEnvironmentMode(t.id) : onSelectTheme(t.id))}
                      title={t.desc}
                      className={`relative overflow-hidden rounded-xl border p-3 h-16 flex items-end text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        active
                          ? 'border-amber-300/80'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <img
                        src={tex.image}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-48"
                      />
                      <div className="absolute inset-0" style={{ background: tex.gradient }} />
                      <div className="relative flex items-center justify-between w-full gap-1">
                        <span className="text-xs font-semibold text-white drop-shadow truncate">
                          {t.label}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowModesDrawer(false)}
              className={`w-full min-h-[48px] rounded-xl text-sm ${GOLD_BTN_CLASS}`}
            >
              APPLIQUER
            </button>
          </div>
        </div>
      )}
    </div>
  );
}