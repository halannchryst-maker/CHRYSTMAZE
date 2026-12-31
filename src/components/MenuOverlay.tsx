import { useEffect, useMemo, useState } from 'react';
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
  Zap,
  Heart,
  Gauge,
  Crosshair,
  Sun,
  Sparkles,
  GraduationCap,
  Calendar,
  Target,
  RefreshCw,
  KeyRound,
  Shield,
  DoorOpen,
  LogOut,
} from 'lucide-react';
import { CHARACTER_BY_ID, CHARACTERS, DIFFICULTIES, DIFFICULTY_BY_ID } from '../game/config';
import {
  getCharacterEvolutionState,
  getEffectiveCharacterStats,
  getStageImage,
} from '../game/evolution';
import { getHeroCampaign } from '../game/heroCampaigns';
import {
  getCanonicalHeroStartSeed,
  getHeroDecorById,
  getHeroDefaultDecor,
  resolveHeroDecorForLevel,
} from '../game/heroDecors';
import { CAMPAIGN_LEVEL_COUNT, getLevelName } from '../game/levels';
import { computeNextMilestone } from '../game/milestones';
import { generateUniqueSaveName, loadSave } from '../game/storage';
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
  SessionSummary,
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

interface StartGameOptions {
  name?: string;
  character?: CharacterId;
  difficulty?: DifficultyId;
  gameMode?: GameModeId;
}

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
  sessionSummary?: SessionSummary | null;
  onDismissSessionSummary?: () => void;
  onPlayHeroSelect?: (id: CharacterId) => void;
  onStartDailyChallenge?: () => void;
  onStart: (options?: StartGameOptions) => { ok: boolean; error?: string };
  onContinue: () => void;
  onOpenSaves: () => void;
  onOpenGuide: () => void;
  onStartTutorial: () => void;
  onOpenProgress: () => void;
  onOpenEvolution?: () => void;
  onOpenSettings: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectGameMode: (mode: GameModeId) => void;
  onSelectTheme: (theme: DecorThemeId) => void;
  onSetEnvironmentMode?: (mode: EnvironmentMode) => void;
  onSelectHeroDecor?: (decorId: string | null) => void;
  heroDecorOverrideId?: string | null;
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
  dailyLabel,
  dailyCompletedToday = false,
  sessionSummary = null,
  onDismissSessionSummary,
  onPlayHeroSelect,
  onStartDailyChallenge,
  onStart,
  onContinue,
  onOpenSaves,
  onOpenGuide,
  onStartTutorial,
  onOpenProgress,
  onOpenEvolution,
  onOpenSettings,
  heroDecorOverrideId = null,
  onOpenCharacters,
  onBackToMenu,
  onToggleMute,
  onVolumeChange,
  onPrevTrack,
  onNextTrack,
  onTogglePlaylistAuto,
}: MenuOverlayProps) {
  // Draft configuration strictly isolated to the New Game / Character Selection page
  const [draftCharacter, setDraftCharacter] = useState<CharacterId>(character);
  const [draftDifficulty, setDraftDifficulty] = useState<DifficultyId>(difficulty);
  const [draftGameMode, setDraftGameMode] = useState<GameModeId>(gameMode === 'arena' ? 'classic' : gameMode);
  const [newGameName, setNewGameName] = useState<string>(() => generateUniqueSaveName(character));
  const [newGameError, setNewGameError] = useState<string | null>(null);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [exitedOnWeb, setExitedOnWeb] = useState(false);

  const handleConfirmExit = () => {
    setShowQuitConfirm(false);
    const win = window as Window & {
      ChrystMazeNative?: { exitApp?: () => void };
      Capacitor?: { Plugins?: { App?: { exitApp?: () => void } } };
    };
    if (win.ChrystMazeNative?.exitApp) {
      win.ChrystMazeNative.exitApp();
      return;
    }
    if (win.Capacitor?.Plugins?.App?.exitApp) {
      win.Capacitor.Plugins.App.exitApp();
      return;
    }
    try {
      window.close();
    } catch {
      // Browser security may prevent closing tabs not opened via script
    }
    setExitedOnWeb(true);
  };

  // Reset draft cleanly whenever entering the New Game page
  useEffect(() => {
    if (screen === 'CHARACTER_SELECT') {
      setDraftCharacter(character);
      setDraftDifficulty(difficulty);
      setDraftGameMode(gameMode === 'arena' ? 'classic' : gameMode);
      setNewGameName(generateUniqueSaveName(character));
      setNewGameError(null);
    }
  }, [screen, character, difficulty, gameMode]);

  const activeSlot = activeSaveSlot;
  const displayedHeroId: CharacterId = activeSlot ? activeSlot.character : character;
  const displayedDiffId: DifficultyId = activeSlot ? activeSlot.difficulty : difficulty;
  const displayedModeId: GameModeId = activeSlot ? activeSlot.gameMode : gameMode;

  const heroCampaign = getHeroCampaign(displayedHeroId);
  const activeEvoStage: EvolutionStage =
    evolutionStage ?? getCharacterEvolutionState(activeSlot?.evolution, displayedHeroId).stage;
  const activeProfile = getEffectiveCharacterStats(displayedHeroId, activeEvoStage);
  const diffMeta = DIFFICULTY_BY_ID[displayedDiffId];
  const modeMeta = GAME_MODES.find((m) => m.id === displayedModeId) ?? GAME_MODES[0];

  const heroCurrentDecor =
    getHeroDecorById(displayedHeroId, heroDecorOverrideId) ??
    resolveHeroDecorForLevel(
      displayedHeroId,
      activeSlot?.currentLevel ?? 1,
      activeSlot?.runSeed ?? getCanonicalHeroStartSeed(displayedHeroId),
    );
  const themeTex = THEME_TEXTURE_BG[heroCurrentDecor.themeHint];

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

  const canContinue = Boolean(activeSlot);
  const continueLevel = activeSlot ? activeSlot.currentLevel : 1;
  const continueLevelName = getLevelName(continueLevel, displayedHeroId);
  const continueHero = activeSlot ? CHARACTER_BY_ID[activeSlot.character] : null;
  const completedCount = activeSlot ? activeSlot.completedLevels.length : 0;

  const currentSave = loadSave();
  const nextMilestone = computeNextMilestone({
    character: displayedHeroId,
    difficulty: displayedDiffId,
    activeSlot,
    levels: currentSave.levels,
    dailyCompletedToday,
    dailyLabel,
  });

  const handleMilestoneClick = () => {
    if (nextMilestone.action === 'evolution' && onOpenEvolution) {
      onOpenEvolution();
    } else if (nextMilestone.action === 'daily' && onStartDailyChallenge) {
      onStartDailyChallenge();
    } else if (nextMilestone.action === 'progress') {
      onOpenProgress();
    } else if (canContinue) {
      onContinue();
    } else {
      onOpenCharacters();
    }
  };

  void savedRun; // Keep prop accepted for compatibility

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

  // =========================================================================
  // NEW GAME PAGE (CHARACTER_SELECT): Hero + Difficulty + Mode + Unique Name
  // =========================================================================
  if (screen === 'CHARACTER_SELECT') {
    const draftProfile = getEffectiveCharacterStats(draftCharacter, 1);
    const draftCampaign = getHeroCampaign(draftCharacter);
    const draftDefaultDecor = getHeroDefaultDecor(draftCharacter);

    const handleSelectDraftHero = (id: CharacterId) => {
      setDraftCharacter(id);
      setNewGameName(generateUniqueSaveName(id));
      setNewGameError(null);
      onPlayHeroSelect?.(id);
    };

    const handleCycleDefaultName = () => {
      setNewGameName((prev) =>
        generateUniqueSaveName(draftCharacter, undefined, prev.trim() ? [prev] : []),
      );
      if (newGameError) setNewGameError(null);
    };

    const handleLaunchNewGame = (e: React.FormEvent) => {
      e.preventDefault();
      setNewGameError(null);
      const res = onStart({
        name: draftGameMode === 'arena' ? undefined : (newGameName.trim() || generateUniqueSaveName(draftCharacter)),
        character: draftCharacter,
        difficulty: draftDifficulty,
        gameMode: draftGameMode,
      });
      if (!res.ok) {
        setNewGameError(res.error ?? 'Impossible de créer une nouvelle partie.');
      }
    };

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
            <span className="hidden xs:inline">Menu</span>
          </button>
          <div className="text-center min-w-0">
            <h1 className="font-display text-base sm:text-xl font-bold tracking-[0.06em] text-amber-100 truncate">
              Nouvelle partie
            </h1>
            <p className="text-[11px] text-slate-400 truncate hidden xs:block">
              Choisis ton héros, la difficulté et le mode de jeu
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

        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain slim-scroll flex flex-col items-center py-4 sm:py-6 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1.75rem,env(safe-area-inset-bottom))]">
          <form
            onSubmit={handleLaunchNewGame}
            className="w-full max-w-5xl my-auto flex flex-col items-center gap-4 sm:gap-5 shrink-0 animate-stage-enter"
          >
            {/* 1. 7 Heroes Roster Grid */}
            <div className="w-full space-y-2">
              <div className="text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase px-0.5">
                1. Personnage ({CHARACTERS.length} héros uniques)
              </div>
              <div className="w-full grid grid-cols-2 xs:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-2.5">
                {CHARACTERS.map((hero, idx) => {
                  const isSelected = hero.id === draftCharacter;
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => handleSelectDraftHero(hero.id)}
                      className={`relative group flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-[background-color,border-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        isSelected
                          ? 'bg-white/[0.11] border-amber-300/85 -translate-y-0.5 shadow-[0_0_24px_rgba(251,191,36,0.22)]'
                          : 'bg-white/[0.035] hover:bg-white/[0.075] border-white/[0.1] hover:border-white/25'
                      }`}
                    >
                      <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-end justify-center shrink-0">
                        <div
                          className={`absolute inset-1 rounded-full blur-xl pointer-events-none transition-opacity duration-300 ${
                            isSelected ? 'opacity-80 animate-hero-halo' : 'opacity-25 group-hover:opacity-50'
                          }`}
                          style={{ backgroundColor: hero.accent }}
                        />
                        <img
                          src={getStageImage(hero.id, 1)}
                          alt={hero.label}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className={`relative z-10 w-14 h-14 sm:w-16 sm:h-16 object-contain object-bottom transition-transform duration-200 ${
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
                        <div className={`text-xs font-semibold truncate ${isSelected ? 'text-amber-100' : 'text-white'}`}>
                          {hero.label}
                        </div>
                        <div className="text-[10px] font-medium tracking-wide text-slate-300/85 truncate">
                          {hero.role}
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
            </div>

            {/* 2. Selected Hero Showcase + New Game Configuration */}
            <div className={`w-full rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 relative overflow-hidden ${PANEL_CLASS}`}>
              <div
                className="absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-22 pointer-events-none transition-colors duration-300"
                style={{ backgroundColor: draftProfile.accent }}
              />

              {/* Left: Hero Profile & Lore */}
              <div className="lg:col-span-6 flex flex-col sm:flex-row items-center sm:items-start gap-5 relative">
                <div
                  key={draftProfile.id}
                  className="relative w-32 h-36 sm:w-36 sm:h-44 flex items-end justify-center shrink-0 animate-hero-switch"
                >
                  <div
                    className="absolute inset-1 rounded-full blur-2xl pointer-events-none animate-hero-halo"
                    style={{
                      background: `radial-gradient(circle, ${draftProfile.accent}78, ${draftProfile.auraColor}, transparent 74%)`,
                    }}
                  />
                  <div
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-32 h-32 rounded-full border-2 border-dashed pointer-events-none animate-hero-orbit"
                    style={{ borderColor: `${draftProfile.accent}aa` }}
                  />
                  <img
                    src={getStageImage(draftProfile.id, 1)}
                    alt={draftProfile.label}
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    className="relative z-10 w-full h-full object-contain object-bottom mb-1.5 animate-hero-selected"
                    style={{
                      filter: `brightness(1.3) contrast(1.07) saturate(1.12) drop-shadow(0 12px 22px rgba(0,0,0,0.8)) drop-shadow(0 0 18px ${draftProfile.accent}88)`,
                    }}
                  />
                </div>

                <div className="relative flex-1 min-w-0 w-full text-center sm:text-left space-y-2.5">
                  <div>
                    <div
                      className="text-[11px] font-semibold tracking-[0.16em] uppercase"
                      style={{ color: draftProfile.accent }}
                    >
                      {draftProfile.role} · {draftCampaign.realmName}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                      {draftProfile.label}
                    </h2>
                    <p className="text-xs italic text-amber-100/85 mt-0.5">
                      {draftCampaign.sagaTitle}
                    </p>
                  </div>
                  <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3">
                    {draftCampaign.prologue}
                  </p>
                  <div className="flex items-center justify-center sm:justify-start gap-2 text-[11px] text-slate-300">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-white/25"
                      style={{ backgroundColor: draftDefaultDecor.wallCap }}
                    />
                    <span>
                      Décor par défaut : <strong className="text-white">{draftDefaultDecor.name}</strong> (+ 7 décors dédiés)
                    </span>
                  </div>
                  <div className="border-t border-white/[0.08] pt-2 flex items-center justify-center sm:justify-start gap-2 text-xs">
                    <Zap className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                    <span className="font-semibold text-amber-100">{draftProfile.abilityName}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-400 tabular-nums">{draftProfile.abilityCooldown}s</span>
                  </div>
                  <p className="text-[11px] text-slate-400 -mt-1.5">{draftProfile.abilityDesc}</p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-[10px] font-semibold text-slate-300 border-t border-white/[0.06] pt-2">
                    <span>
                      Portée :{' '}
                      <strong className="text-amber-200">
                        {draftProfile.projectileSpeed >= 540 ? 'Longue' : draftProfile.projectileSpeed >= 460 ? 'Moyenne' : 'Courte'}
                      </strong>
                    </span>
                    <span>
                      Effet :{' '}
                      <strong className="text-amber-200">
                        {draftProfile.freezeHit ? 'Gel' : draftProfile.magnetRadius >= 80 ? 'Attraction' : 'Impact'}
                      </strong>
                    </span>
                    <span>
                      Mobilité :{' '}
                      <strong className="text-amber-200">
                        {draftProfile.speedMult >= 1.15 ? 'Rapide' : draftProfile.speedMult >= 1.03 ? 'Agile' : 'Solide'}
                      </strong>
                    </span>
                  </div>
                  <div className="pt-0.5">{renderHeroStats(draftProfile)}</div>
                </div>
              </div>

              {/* Right: Difficulty + Game Mode + Save Name + Start */}
              <div className="lg:col-span-6 relative space-y-4 lg:border-l lg:border-white/[0.08] lg:pl-6 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Difficulty */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase">
                      2. Difficulté de la partie
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {DIFFICULTIES.map((d) => {
                        const active = d.id === draftDifficulty;
                        const recLabel =
                          d.id === 'facile'
                            ? 'Idéal pour débuter'
                            : d.id === 'normale'
                              ? 'Équilibré'
                              : 'Défi';
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setDraftDifficulty(d.id)}
                            className={`py-2.5 px-2 rounded-xl border text-center transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              active
                                ? 'bg-amber-400/[0.14] border-amber-300/80 text-amber-100'
                                : 'bg-white/[0.025] border-white/[0.08] text-slate-300 hover:border-white/25 hover:bg-white/[0.05]'
                            }`}
                          >
                            <div className="text-xs sm:text-sm font-semibold">{d.label}</div>
                            <div className="text-[9px] font-medium text-amber-200/85 mt-0.5">
                              {recLabel}
                            </div>
                            <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                              {d.cols}×{d.rows} · {d.baseEnemies} enn.
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Game Mode */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase">
                      3. Mode de jeu
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {GAME_MODES.map((m) => {
                        const active = m.id === draftGameMode;
                        const Icon = m.icon;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setDraftGameMode(m.id)}
                            className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              active
                                ? 'bg-amber-400/[0.11] border-amber-300/75'
                                : 'bg-white/[0.025] border-white/[0.08] hover:border-white/25 hover:bg-white/[0.05]'
                            }`}
                          >
                            <Icon
                              className="w-4 h-4 mt-0.5 shrink-0"
                              style={{ color: active ? '#fcd34d' : m.accent }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-white truncate">{m.label}</div>
                              <div className="text-[10px] text-slate-400 truncate">{m.bonus}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Unique editable Save Name (hidden for Arena) */}
                  {draftGameMode !== 'arena' && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="new-game-save-name"
                        className="block text-[11px] font-semibold tracking-[0.16em] text-amber-300/90 uppercase"
                      >
                        4. Nom de la sauvegarde
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="new-game-save-name"
                          type="text"
                          maxLength={32}
                          value={newGameName}
                          onChange={(e) => {
                            setNewGameName(e.target.value);
                            if (newGameError) setNewGameError(null);
                          }}
                          placeholder={generateUniqueSaveName(draftCharacter)}
                          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-black/45 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          onClick={handleCycleDefaultName}
                          title="Proposer un autre nom unique"
                          aria-label="Proposer un autre nom unique"
                          className={`${GHOST_BTN_CLASS} min-h-[44px] min-w-[44px] inline-flex items-center justify-center shrink-0`}
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {newGameError && <p className="text-xs text-rose-300">{newGameError}</p>}
                </div>

                {/* Launch Action */}
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="submit"
                    className={`flex-1 inline-flex items-center justify-center gap-2 px-5 min-h-[50px] rounded-xl text-sm sm:text-base whitespace-nowrap ${GOLD_BTN_CLASS}`}
                  >
                    <Play className="w-4 h-4 fill-[#140a02]" />
                    <span>COMMENCER ({draftProfile.label})</span>
                  </button>
                  {onOpenEvolution && (
                    <button
                      type="button"
                      onClick={onOpenEvolution}
                      className={`${GHOST_BTN_CLASS} px-4 min-h-[50px] gap-2 text-xs sm:text-sm whitespace-nowrap shrink-0`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Évolution</span>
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
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SIMPLIFIED MAIN MENU (TITLE_MENU)
  // =========================================================================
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

      {/* Studio Header: Guide, Tutoriel, Progression, Volume, Paramètres */}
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
              {activeSlot ? ` · ${completedCount}/${CAMPAIGN_LEVEL_COUNT}` : ''}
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
            className={`${ICON_BTN_CLASS} inline-flex w-9 h-9 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium`}
          >
            <GraduationCap className="w-4 h-4 shrink-0 text-slate-300" />
            <span className="hidden lg:inline">Tutoriel</span>
          </button>
          <button
            type="button"
            onClick={onOpenProgress}
            aria-label="Ouvrir la progression et les succès"
            title="Progression & Succès"
            className={`${ICON_BTN_CLASS} w-9 h-9 sm:w-auto sm:px-3 gap-1.5 text-xs font-medium`}
          >
            <Trophy className="w-4 h-4 shrink-0 text-amber-200/85" />
            <span className="hidden lg:inline">Progression</span>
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
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center my-auto animate-stage-enter">
          {/* LEFT: Current Hero Showcase (read-only — hero switching happens in New Game or Saves) */}
          <section className="lg:col-span-6 flex flex-col sm:flex-row items-center gap-5 sm:gap-7 relative">
            <div
              key={activeProfile.id}
              className="relative w-36 h-40 sm:w-48 sm:h-56 flex items-end justify-center shrink-0 animate-hero-switch"
            >
              <div
                className="absolute inset-0 rounded-full blur-3xl pointer-events-none animate-hero-halo"
                style={{
                  background:
                    activeEvoStage === 3
                      ? `radial-gradient(circle, rgba(253,224,71,0.68), ${activeProfile.auraColor}, transparent 72%)`
                      : `radial-gradient(circle, ${activeProfile.accent}7a, ${activeProfile.auraColor}, transparent 72%)`,
                }}
              />
              <div
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 border-dashed pointer-events-none animate-hero-orbit"
                style={{
                  borderColor: `${activeProfile.accent}aa`,
                  boxShadow: `0 0 18px ${activeProfile.accent}44`,
                }}
              />
              <div
                className="absolute bottom-2 left-1/2 -translate-x-1/2 w-4/5 h-4 rounded-full pointer-events-none"
                style={{
                  background: `radial-gradient(ellipse, ${activeProfile.accent}a6, transparent 78%)`,
                }}
              />
              {[0, 1, 2, 3, 4, 5].map((sp) => (
                <span
                  key={sp}
                  aria-hidden="true"
                  className="absolute rounded-full pointer-events-none animate-hero-sparkle"
                  style={{
                    left: `${16 + sp * 13}%`,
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
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className="relative z-10 max-h-full max-w-full object-contain object-bottom mb-2.5 block animate-hero-selected"
                style={{
                  filter:
                    activeEvoStage === 3
                      ? 'brightness(1.32) contrast(1.08) saturate(1.14) drop-shadow(0 14px 24px rgba(0,0,0,0.8)) drop-shadow(0 0 24px rgba(253,224,71,0.62))'
                      : `brightness(1.3) contrast(1.07) saturate(1.12) drop-shadow(0 14px 22px rgba(0,0,0,0.78)) drop-shadow(0 0 20px ${activeProfile.accent}8c)`,
                }}
              />
            </div>

            <div className="flex-1 min-w-0 w-full space-y-3 text-center sm:text-left">
              <div>
                <div
                  className="text-[11px] font-semibold tracking-[0.18em] uppercase truncate"
                  style={{ color: activeProfile.accent }}
                >
                  {activeProfile.role} · {heroCampaign.realmName} · {activeProfile.stageRoman}
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-[0.02em] mt-0.5 truncate">
                  {activeProfile.label}
                </h2>
                <p className="text-xs italic text-amber-100/80 mt-0.5 line-clamp-1">
                  {heroCampaign.sagaTitle}
                </p>
              </div>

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
            </div>
          </section>

          {/* RIGHT: Essential Main Menu Command Deck */}
          <section className={`lg:col-span-6 rounded-2xl overflow-hidden flex flex-col ${PANEL_CLASS}`}>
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
                    ? `${activeSlot ? activeSlot.name : heroCampaign.sagaTitle} · ${heroCurrentDecor.name}`
                    : `${heroCampaign.sagaTitle} · ${heroCurrentDecor.name}`}
                </div>
                <div className="font-display text-lg sm:text-xl font-bold text-white truncate">
                  {canContinue ? `Niv. ${continueLevel} — ${continueLevelName}` : 'Prêt pour l’aventure'}
                </div>
                <div className="text-xs text-slate-300/90 tabular-nums truncate">
                  {canContinue
                    ? `${modeMeta.label} · ${diffMeta.label}${continueHero ? ` · ${continueHero.label}` : ''}${activeSlot ? ` · ${activeSlot.totalScore} pts` : ''}`
                    : 'Trouve les clés dorées dans le labyrinthe, repousse les ennemis et ouvre la porte.'}
                </div>
              </div>
            </div>

            {/* Primary Menu Actions */}
            <div className="p-5 space-y-3">
              {canContinue ? (
                <>
                  <button
                    type="button"
                    onClick={onContinue}
                    className={`w-full min-h-[58px] px-3.5 rounded-xl flex items-center justify-between gap-3 ${GOLD_BTN_CLASS}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={getStageImage(continueHero?.id ?? displayedHeroId, activeEvoStage)}
                        alt={continueHero?.label ?? activeProfile.label}
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover object-top ring-2 ring-[#140a02]/40 bg-[#140a02]/20 shrink-0"
                      />
                      <span className="text-left min-w-0 leading-tight">
                        <span className="block text-sm sm:text-base font-bold truncate">
                          Continuer la partie
                        </span>
                        <span className="block text-[11px] font-semibold text-[#140a02]/80 tabular-nums truncate">
                          {continueHero?.label ?? activeProfile.label} · Niv. {continueLevel}
                        </span>
                      </span>
                    </span>
                    <Play className="w-5 h-5 fill-[#140a02] shrink-0" />
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenCharacters}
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
                      <span className="truncate tabular-nums">Sauvegardes ({saveSlotsCount})</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 text-center pb-1">
                    <div className="rounded-xl bg-amber-500/[0.08] border border-amber-400/20 px-2 py-2 space-y-1">
                      <KeyRound className="w-4 h-4 mx-auto text-amber-300" />
                      <div className="text-[11px] font-semibold text-amber-100 leading-tight">1. Clés dorées</div>
                    </div>
                    <div className="rounded-xl bg-rose-500/[0.08] border border-rose-400/20 px-2 py-2 space-y-1">
                      <Shield className="w-4 h-4 mx-auto text-rose-300" />
                      <div className="text-[11px] font-semibold text-rose-100 leading-tight">2. Ennemis</div>
                    </div>
                    <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/20 px-2 py-2 space-y-1">
                      <DoorOpen className="w-4 h-4 mx-auto text-emerald-300" />
                      <div className="text-[11px] font-semibold text-emerald-100 leading-tight">3. Sortie</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCharacters}
                    className={`w-full min-h-[54px] rounded-xl text-base sm:text-lg inline-flex items-center justify-center gap-2.5 ${GOLD_BTN_CLASS}`}
                  >
                    <Play className="w-5 h-5 fill-[#140a02]" />
                    <span>Nouvelle partie</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSaves}
                    className={`${GHOST_BTN_CLASS} w-full min-h-[44px] px-3 gap-2 text-xs sm:text-sm whitespace-nowrap`}
                  >
                    <FolderOpen className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="truncate tabular-nums">Sauvegardes ({saveSlotsCount})</span>
                  </button>
                </>
              )}

              {/* Daily Challenge */}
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
                        {dailyCompletedToday ? 'Complété aujourd’hui · Rejouable' : 'Défi unique · ×2 éclats'}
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

              {/* Discreet Next Milestone Goal */}
              <button
                type="button"
                onClick={handleMilestoneClick}
                className="w-full rounded-xl border border-white/[0.09] bg-white/[0.03] hover:bg-white/[0.06] px-3.5 py-2.5 text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Target className="w-3.5 h-3.5 shrink-0" style={{ color: nextMilestone.accent }} />
                    <span className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                        Prochain palier
                      </span>
                      <span className="block text-xs font-semibold text-white truncate">
                        {nextMilestone.title}
                      </span>
                    </span>
                  </span>
                  <span
                    className="text-[11px] font-semibold shrink-0 whitespace-nowrap"
                    style={{ color: nextMilestone.accent }}
                  >
                    {nextMilestone.ctaLabel} →
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1 rounded-full bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(4, Math.round(nextMilestone.progress * 100))}%`,
                        backgroundColor: nextMilestone.accent,
                      }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 truncate max-w-[55%]">
                    {nextMilestone.detail}
                  </span>
                </div>
              </button>

              {/* Music Bar */}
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

              {/* Quit App Button */}
              <button
                type="button"
                onClick={() => setShowQuitConfirm(true)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-rose-400/25 bg-rose-500/[0.06] hover:bg-rose-500/[0.14] hover:border-rose-400/50 text-rose-200/90 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Quitter le jeu</span>
              </button>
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

      {/* Session Summary Card */}
      {sessionSummary && screen === 'TITLE_MENU' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 backdrop-blur-sm animate-screen-fade p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Récapitulatif de session"
          onClick={onDismissSessionSummary}
        >
          <div
            className={`relative w-full max-w-md rounded-2xl p-6 space-y-5 animate-modal-in ${PANEL_CLASS}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/65 to-transparent" />
            <div className="flex items-center gap-3.5">
              <img
                src={CHARACTER_BY_ID[sessionSummary.character].image}
                alt={CHARACTER_BY_ID[sessionSummary.character].label}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover object-top ring-1 ring-amber-300/50 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                  Fin de session
                </div>
                <h2 className="font-display text-xl font-bold text-white truncate">
                  Récapitulatif · {CHARACTER_BY_ID[sessionSummary.character].label}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums text-center">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="text-lg font-bold text-white">
                  {Math.floor(sessionSummary.elapsedSec / 60)}:{String(sessionSummary.elapsedSec % 60).padStart(2, '0')}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Temps joué</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="text-lg font-bold text-amber-300">+{sessionSummary.shardsEarned}</div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Éclats gagnés</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="text-lg font-bold text-emerald-300">{sessionSummary.levelsCompleted}</div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Niveaux réussis</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="text-lg font-bold text-sky-300">{sessionSummary.recordsBeaten}</div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">Records battus</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-300 border-t border-white/[0.08] pt-3 tabular-nums">
              <span>Ennemis vaincus : <strong className="text-white">{sessionSummary.enemiesDefeated}</strong></span>
              <span>Score : <strong className="text-amber-200">+{sessionSummary.scoreEarned} pts</strong></span>
            </div>

            <button
              type="button"
              onClick={onDismissSessionSummary}
              className={`w-full min-h-[44px] rounded-xl text-sm font-bold ${GOLD_BTN_CLASS}`}
            >
              Continuer
            </button>
          </div>
        </div>
      )}

      {/* Quit Confirmation Modal */}
      {showQuitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm animate-screen-fade p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quitter le jeu"
          onClick={() => setShowQuitConfirm(false)}
        >
          <div
            className={`relative w-full max-w-sm rounded-2xl p-6 space-y-4 text-center animate-modal-in ${PANEL_CLASS}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 mx-auto rounded-2xl border border-rose-400/35 bg-rose-500/10 flex items-center justify-center text-rose-300">
              <LogOut className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-xl font-bold text-white">Quitter ChrystMaze ?</h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Ta progression et tes sauvegardes sont déjà enregistrées automatiquement.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowQuitConfirm(false)}
                className={`${GHOST_BTN_CLASS} min-h-[44px] px-3 text-sm`}
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="min-h-[44px] px-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Quitter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Web Fallback Goodbye Screen (when browser blocks window.close) */}
      {exitedOnWeb && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080c17]/95 backdrop-blur-md animate-screen-fade p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Application fermée"
        >
          <div className="max-w-sm text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-amber-200">À bientôt !</h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Tu peux fermer cet onglet en toute sécurité. Ta progression est sauvegardée.
            </p>
            <button
              type="button"
              onClick={() => setExitedOnWeb(false)}
              className={`${GOLD_BTN_CLASS} min-h-[44px] px-6 rounded-xl text-sm`}
            >
              Revenir au menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}