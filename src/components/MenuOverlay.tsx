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
  Compass,
  Moon,
  Clock,
  Swords,
  Sparkles,
  GraduationCap,
  Wrench,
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

const MENU_BG_URL = '/assets/menu_bg.jpg';
const ICON_URL = '/assets/chrystmaze_icon.jpg?v=2';

const THEME_TEXTURE_BG: Record<DecorThemeId, { image: string; gradient: string }> = {
  classic: {
    image: '/assets/wall_brick.jpg',
    gradient: 'linear-gradient(135deg, rgba(245,158,11,0.28), rgba(15,23,42,0.88))',
  },
  horror: {
    image: '/assets/wall_horror.jpg',
    gradient: 'linear-gradient(135deg, rgba(220,38,38,0.42), rgba(15,8,12,0.92))',
  },
  ice: {
    image: '/assets/floor_stone.jpg',
    gradient: 'linear-gradient(135deg, rgba(56,189,248,0.48), rgba(8,28,54,0.88))',
  },
  magma: {
    image: '/assets/wall_brick.jpg',
    gradient: 'linear-gradient(135deg, rgba(249,115,22,0.58), rgba(45,12,6,0.92))',
  },
  emerald: {
    image: '/assets/floor_stone.jpg',
    gradient: 'linear-gradient(135deg, rgba(52,211,153,0.45), rgba(6,38,28,0.90))',
  },
};

const GAME_MODES: {
  id: GameModeId;
  label: string;
  bonus: string;
  desc: string;
  accent: string;
  icon: typeof Compass;
}[] = [
  { id: 'classic', label: 'Classique', bonus: 'Campagne', desc: 'Explore et débloque les 30 portes', accent: '#f59e0b', icon: Compass },
  { id: 'echo', label: 'Écho · Nuit', bonus: '+25%', desc: 'Obscurité profonde, sonar actif', accent: '#38bdf8', icon: Moon },
  { id: 'timed', label: 'Contre-la-montre', bonus: '+30%', desc: 'Brume montante et score accéléré', accent: '#c084fc', icon: Clock },
  { id: 'arena', label: 'Arène · Survie', bonus: 'Vagues', desc: 'Survis face aux assauts continus', accent: '#fb7185', icon: Swords },
];

const GOLD_BTN_CLASS =
  'relative overflow-hidden bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#c26d07] text-[#140a02] font-display font-bold tracking-wider shadow-[0_6px_0_#78350f,0_14px_30px_rgba(245,158,11,0.38),inset_0_1px_0_rgba(255,255,255,0.65)] hover:brightness-110 active:translate-y-[3px] active:shadow-[0_3px_0_#78350f,0_8px_18px_rgba(245,158,11,0.3)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200';

const PANEL_CLASS =
  'bg-gradient-to-b from-[#111827]/92 to-[#090d16]/95 border border-amber-200/18 shadow-[0_18px_40px_rgba(0,0,0,0.62),inset_0_1px_0_rgba(255,255,255,0.08)]';

const ICON_BTN_CLASS =
  'inline-flex items-center justify-center rounded-lg bg-gradient-to-b from-slate-800/95 to-slate-950/95 border border-slate-500/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_10px_rgba(0,0,0,0.45)] hover:border-amber-300/60 hover:text-amber-200 active:translate-y-px transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

function EqualizerBars({ active }: { active: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3 w-3 shrink-0" aria-hidden="true">
      {[0.45, 1, 0.65].map((h, i) => (
        <span
          key={i}
          className={`w-[3px] rounded-xs bg-amber-300 transition-all ${active ? 'animate-pulse' : 'opacity-40'}`}
          style={{
            height: active ? `${Math.round(h * 100)}%` : '28%',
            animationDelay: `${i * 180}ms`,
          }}
        />
      ))}
    </span>
  );
}

function HeroStatRow({
  label,
  icon: Icon,
  value,
  max,
  color,
}: {
  label: string;
  icon: typeof Heart;
  value: number;
  max: number;
  color: string;
}) {
  const pct = Math.max(12, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <Icon className="w-3.5 h-3.5 shrink-0 text-slate-300" />
      <span className="w-14 text-slate-300 shrink-0 text-left">{label}</span>
      <div className="flex-1 h-2 rounded-xs bg-black/65 border border-white/10 overflow-hidden">
        <div
          className="h-full rounded-xs transition-all duration-300"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}bb, ${color})`,
            boxShadow: `0 0 8px ${color}88`,
          }}
        />
      </div>
    </div>
  );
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
      ? `Auto (${activeEnvironmentLabel ?? themeMeta.label})`
      : themeMeta.label;
  const themeTex = THEME_TEXTURE_BG[theme];

  const embers = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${(i * 19 + 7) % 94}%`,
        top: `${(i * 29 + 11) % 88}%`,
        size: 2 + (i % 3),
        delay: `${(i * 0.45).toFixed(2)}s`,
        duration: `${3.2 + (i % 4) * 0.9}s`,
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
    }, 460);
  };

  const renderHeroStats = (profile: typeof activeProfile) => (
    <div className="space-y-1.5">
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
        color="#fbbf24"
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
          className="absolute inset-0 w-full h-full object-cover opacity-28 pointer-events-none"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(245,158,11,0.16),rgba(6,9,17,0.92)_68%)] pointer-events-none" />

        <div
          className="relative z-10 flex items-center justify-between gap-2 bg-gradient-to-b from-black/85 to-black/35 border-b border-amber-300/20 shrink-0"
          style={{
            paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
            paddingBottom: '0.75rem',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          <button
            type="button"
            onClick={onBackToMenu}
            className={`${ICON_BTN_CLASS} h-9 px-3 gap-1.5 text-xs sm:text-sm font-medium text-slate-200 whitespace-nowrap shrink-0`}
          >
            <ArrowLeft className="w-4 h-4 shrink-0 text-amber-300" />
            <span className="hidden xs:inline">Retour</span>
          </button>
          <span className="font-display text-base sm:text-xl font-bold bg-gradient-to-b from-amber-100 to-amber-400 bg-clip-text text-transparent truncate">
            Choisir un héros
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            className={`${ICON_BTN_CLASS} w-9 h-9 text-slate-200 shrink-0`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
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
            <div className="w-full grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
              {CHARACTERS.map((hero) => {
                const isSelected = hero.id === character;
                const heroEvo = getCharacterEvolutionState(activeSaveSlot?.evolution, hero.id);
                const heroReady = checkEvolutionEligibility(activeSaveSlot?.evolution, hero.id).canEvolve;
                const roman = heroEvo.stage === 3 ? 'III' : heroEvo.stage === 2 ? 'II' : 'I';
                return (
                  <button
                    key={hero.id}
                    type="button"
                    onClick={() => onSelectCharacter(hero.id)}
                    className={`relative group flex flex-col items-center gap-2 p-2.5 sm:p-3 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isSelected
                        ? 'bg-gradient-to-b from-slate-800/95 to-slate-950/95 border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.28)] -translate-y-0.5'
                        : 'bg-black/45 hover:bg-slate-900/80 border-white/10 hover:border-amber-200/40'
                    }`}
                  >
                    {heroReady && (
                      <span
                        className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse"
                        title="Évolution prête"
                      />
                    )}
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 flex items-end justify-center shrink-0">
                      {heroEvo.stage >= 2 && (
                        <div
                          className="absolute inset-1 rounded-full blur-md opacity-55 pointer-events-none"
                          style={{ background: heroEvo.stage === 3 ? 'rgba(253,224,71,0.55)' : `${hero.accent}66` }}
                        />
                      )}
                      <img
                        src={getStageImage(hero.id, heroEvo.stage)}
                        alt={hero.label}
                        referrerPolicy="no-referrer"
                        className="relative z-10 w-16 h-16 sm:w-20 sm:h-20 object-contain object-bottom drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)] transition-transform duration-200 group-hover:scale-110"
                      />
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-20 px-1.5 py-[1px] rounded text-[9px] font-bold bg-slate-950 border border-amber-300/65 text-amber-200 leading-none">
                        {roman}
                      </span>
                    </div>
                    <div className="text-center min-w-0 max-w-full">
                      <div className="text-xs sm:text-sm font-bold text-white truncate">
                        {hero.label}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: hero.accent }}>
                        {hero.role}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className={`w-full max-w-3xl rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 relative overflow-hidden ${PANEL_CLASS}`}>
              <div
                className="absolute -top-16 -right-16 w-56 h-56 rounded-full blur-3xl opacity-30 pointer-events-none"
                style={{ backgroundColor: activeProfile.accent }}
              />
              <div
                className={`relative w-32 h-36 sm:w-40 sm:h-44 flex items-end justify-center shrink-0 ${
                  confirming === activeProfile.id ? 'animate-confirm-pop' : ''
                }`}
              >
                <div
                  className="absolute inset-2 rounded-full blur-2xl opacity-70 pointer-events-none"
                  style={{
                    background: activeEvoStage === 3 ? 'rgba(253,224,71,0.52)' : activeProfile.auraColor,
                  }}
                />
                <div
                  className="absolute bottom-1 left-1/2 -translate-x-1/2 w-4/5 h-3.5 rounded-full pointer-events-none"
                  style={{
                    background:
                      activeEvoStage === 3
                        ? `radial-gradient(ellipse, rgba(254,240,138,0.8), ${activeProfile.accent}66, transparent 78%)`
                        : `radial-gradient(ellipse, ${activeProfile.accent}77, transparent 78%)`,
                  }}
                />
                <img
                  src={getStageImage(activeProfile.id, activeEvoStage)}
                  alt={activeProfile.label}
                  referrerPolicy="no-referrer"
                  className={`relative z-10 w-full h-full object-contain object-bottom mb-1.5 ${
                    activeEvoStage === 3 ? 'animate-evo-float' : ''
                  }`}
                  style={{
                    filter:
                      activeEvoStage === 3
                        ? `drop-shadow(0 10px 20px rgba(0,0,0,0.85)) drop-shadow(0 0 18px rgba(253,224,71,0.52))`
                        : `drop-shadow(0 8px 16px rgba(0,0,0,0.82)) drop-shadow(0 0 12px ${activeProfile.auraColor})`,
                  }}
                />
              </div>

              <div className="relative flex-1 min-w-0 w-full text-center sm:text-left space-y-2.5">
                <div>
                  <div className="text-[11px] font-bold tracking-wider uppercase" style={{ color: activeProfile.accent }}>
                    {activeProfile.role}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {activeProfile.label}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-200">{activeProfile.bonusLabel}</p>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/50 border border-amber-300/25 text-xs text-amber-200 max-w-full">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-semibold truncate">{activeProfile.abilityName}</span>
                  <span className="text-slate-400 shrink-0">· {activeProfile.abilityCooldown}s</span>
                </div>
                <p className="text-[11px] text-slate-400">{activeProfile.abilityDesc}</p>
                {renderHeroStats(activeProfile)}
              </div>

              <div className="flex flex-col gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => handleConfirmCharacter(activeProfile.id)}
                  className={`relative w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-xl text-sm whitespace-nowrap shrink-0 ${GOLD_BTN_CLASS}`}
                >
                  <Check className="w-4 h-4" />
                  <span>VALIDER</span>
                </button>
                {onOpenEvolution && (
                  <button
                    type="button"
                    onClick={onOpenEvolution}
                    className={`${ICON_BTN_CLASS} relative w-full sm:w-auto px-4 min-h-[40px] gap-1.5 text-xs font-semibold text-amber-200 whitespace-nowrap`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Évolution ({activeProfile.stageRoman})</span>
                    {evolutionReadyCount > 0 && (
                      <span className="ml-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-400 text-[#04140d] text-[10px] font-bold flex items-center justify-center">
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
      {/* Original full-bleed backdrop */}
      <img
        src={MENU_BG_URL}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none scale-[1.03]"
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(245,158,11,0.16)_0%,rgba(8,12,23,0.72)_52%,rgba(4,6,12,0.95)_100%)] pointer-events-none" />

      {/* Ambient golden embers */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {embers.map((e, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-amber-300/65 animate-float-slow"
            style={{
              left: e.left,
              top: e.top,
              width: `${e.size}px`,
              height: `${e.size}px`,
              animationDelay: e.delay,
              animationDuration: e.duration,
              boxShadow: '0 0 8px rgba(251,191,36,0.75)',
            }}
          />
        ))}
      </div>

      {/* Crafted Metallic Top Bar */}
      <header
        className="relative z-20 shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 bg-gradient-to-b from-black/85 to-black/35 border-b border-amber-300/20"
        style={{
          paddingTop: 'max(0.55rem, env(safe-area-inset-top))',
          paddingBottom: '0.55rem',
          paddingLeft: 'max(0.6rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.6rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <div className="p-[2px] rounded-lg bg-gradient-to-br from-amber-200 via-amber-500 to-amber-900 shadow-lg shrink-0">
            <img
              src={ICON_URL}
              alt="Icône officielle ChrystMaze"
              referrerPolicy="no-referrer"
              className="w-7 h-7 xs:w-8 xs:h-8 sm:w-9 sm:h-9 rounded-[6px] object-cover block"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="font-display text-sm xs:text-base sm:text-xl font-bold bg-gradient-to-b from-amber-100 to-amber-400 bg-clip-text text-transparent truncate">
              CHRYSTMAZE
            </h1>
            <div className="text-[10px] sm:text-[11px] text-amber-200/80 tabular-nums truncate">
              {bestScore > 0 ? `Record ${bestScore}` : 'Find the Way'}
              {activeSaveSlot ? ` · ${completedCount}/${CAMPAIGN_LEVEL_COUNT}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Ouvrir le guide du joueur"
            title="Guide du joueur"
            className={`${ICON_BTN_CLASS} w-8 h-8 xs:w-9 xs:h-9 sm:w-auto sm:px-2.5 gap-1.5 text-xs font-semibold text-amber-200`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Guide</span>
          </button>
          <button
            type="button"
            onClick={onStartTutorial}
            aria-label="Lancer le tutoriel interactif"
            title="Tutoriel interactif"
            className={`${ICON_BTN_CLASS} hidden xs:inline-flex w-9 h-9 sm:w-auto sm:px-2.5 gap-1.5 text-xs font-semibold text-emerald-300`}
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Tutoriel</span>
          </button>
          {onOpenEditor && (
            <button
              type="button"
              onClick={onOpenEditor}
              aria-label="Ouvrir l’éditeur de niveaux"
              title="Éditeur de niveaux"
              className={`${ICON_BTN_CLASS} hidden xs:inline-flex w-9 h-9 sm:w-auto sm:px-2.5 gap-1.5 text-xs font-semibold text-violet-300`}
            >
              <Wrench className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline">Éditeur</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenProgress}
            aria-label="Ouvrir la progression et les succès"
            title="Progression & Succès"
            className={`${ICON_BTN_CLASS} w-8 h-8 xs:w-9 xs:h-9 sm:w-auto sm:px-2.5 gap-1.5 text-xs font-semibold text-amber-200`}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Succès</span>
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number.parseFloat(e.target.value))}
            aria-label="Volume sonore"
            className="hidden md:block w-16 accent-amber-400 cursor-pointer mx-0.5"
          />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activer le son' : 'Couper le son'}
            title={muted ? 'Activer le son' : 'Couper le son'}
            className={`${ICON_BTN_CLASS} w-8 h-8 xs:w-9 xs:h-9 text-slate-200`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Ouvrir les paramètres"
            title="Paramètres"
            className={`${ICON_BTN_CLASS} w-8 h-8 xs:w-9 xs:h-9 text-slate-200`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Center Split Stage */}
      <div
        className="relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain slim-scroll flex items-center justify-center py-3 sm:py-5"
        style={{
          paddingLeft: 'max(0.85rem, env(safe-area-inset-left))',
          paddingRight: 'max(0.85rem, env(safe-area-inset-right))',
        }}
      >
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch my-auto">
          {/* HERO STAGE */}
          <section className={`lg:col-span-7 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 relative overflow-hidden ${PANEL_CLASS}`}>
            <div
              className="absolute -top-20 -right-20 w-64 h-64 rounded-full blur-3xl pointer-events-none opacity-35 transition-colors duration-300"
              style={{ backgroundColor: activeProfile.accent }}
            />

            <div className="relative flex flex-col sm:flex-row items-center gap-4">
              {/* Framed Portrait with non-clipping mobile prev/next */}
              <div className="flex items-center justify-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => cycleHero(-1)}
                  aria-label="Héros précédent"
                  className={`${ICON_BTN_CLASS} sm:hidden w-9 h-9 rounded-full text-amber-200 shrink-0`}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenCharacters}
                  aria-label={`Ouvrir la sélection des héros (${activeProfile.label})`}
                  className="relative w-32 h-36 sm:w-44 sm:h-48 flex items-end justify-center cursor-pointer transition-transform hover:scale-[1.04] active:scale-[0.98]"
                >
                  {/* Ambient radial aura behind real evolved artwork */}
                  <div
                    className="absolute inset-2 rounded-full blur-2xl pointer-events-none transition-all duration-500"
                    style={{
                      background:
                        activeEvoStage === 3
                          ? `radial-gradient(circle, rgba(253,224,71,0.6), ${activeProfile.auraColor}, transparent 74%)`
                          : activeEvoStage === 2
                            ? `radial-gradient(circle, ${activeProfile.auraColor}, transparent 72%)`
                            : `radial-gradient(circle, ${activeProfile.accent}33, transparent 70%)`,
                    }}
                  />
                  {activeEvoStage === 3 && (
                    <div
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 sm:w-40 sm:h-40 rounded-full border border-dashed border-amber-300/45 animate-spin pointer-events-none"
                      style={{ animationDuration: '14s' }}
                    />
                  )}
                  <div
                    className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-4/5 h-3.5 rounded-full pointer-events-none"
                    style={{
                      background:
                        activeEvoStage === 3
                          ? `radial-gradient(ellipse, rgba(254,240,138,0.85), ${activeProfile.accent}77 52%, transparent 80%)`
                          : `radial-gradient(ellipse, ${activeProfile.accent}66, transparent 78%)`,
                    }}
                  />
                  <img
                    src={getStageImage(activeProfile.id, activeEvoStage)}
                    alt={activeProfile.label}
                    referrerPolicy="no-referrer"
                    className={`relative z-10 max-h-full max-w-full object-contain object-bottom mb-2 block ${
                      activeEvoStage === 3 ? 'animate-evo-float' : ''
                    }`}
                    style={{
                      filter:
                        activeEvoStage === 3
                          ? `drop-shadow(0 12px 22px rgba(0,0,0,0.88)) drop-shadow(0 0 20px rgba(253,224,71,0.55))`
                          : activeEvoStage === 2
                            ? `drop-shadow(0 10px 18px rgba(0,0,0,0.85)) drop-shadow(0 0 14px ${activeProfile.auraColor})`
                            : 'drop-shadow(0 8px 14px rgba(0,0,0,0.82))',
                    }}
                  />
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-md bg-slate-950/95 border border-amber-300/75 text-[10px] font-bold tracking-[0.18em] text-amber-200 shadow-lg">
                    {activeProfile.stageRoman}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => cycleHero(1)}
                  aria-label="Héros suivant"
                  className={`${ICON_BTN_CLASS} sm:hidden w-9 h-9 rounded-full text-amber-200 shrink-0`}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 min-w-0 w-full space-y-2.5 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1">
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-bold tracking-widest uppercase"
                      style={{ color: activeProfile.accent }}
                    >
                      {activeProfile.role} · {activeProfile.stageTitle}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                      {activeProfile.label}
                    </h2>
                  </div>
                  <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0">
                    {onOpenEvolution && (
                      <button
                        type="button"
                        onClick={onOpenEvolution}
                        className="relative inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-300/45 text-[11px] font-bold text-amber-200 cursor-pointer transition-colors"
                      >
                        <Sparkles className="w-3 h-3 text-amber-300" />
                        <span>Évolution</span>
                        {evolutionShards > 0 && (
                          <span className="text-amber-300/90 tabular-nums">· {evolutionShards}</span>
                        )}
                        {evolutionReadyCount > 0 && (
                          <span
                            className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse"
                            aria-label={`${evolutionReadyCount} évolution prête`}
                          />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onOpenCharacters}
                      className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer shrink-0"
                    >
                      7 héros →
                    </button>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/50 border border-amber-300/25 text-xs text-amber-200 max-w-full">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-semibold truncate">{activeProfile.abilityName}</span>
                  <span className="text-slate-400 shrink-0">· {activeProfile.abilityCooldown}s</span>
                </div>

                {renderHeroStats(activeProfile)}
              </div>
            </div>

            {/* 7 Original Characters Quick Strip */}
            <div className="relative pt-2.5 border-t border-white/10">
              <div className="flex items-center justify-between gap-1.5 overflow-x-auto pb-1 slim-scroll">
                {CHARACTERS.map((hero) => {
                  const active = hero.id === character;
                  const heroEvo = getCharacterEvolutionState(activeSaveSlot?.evolution, hero.id);
                  const heroReady = checkEvolutionEligibility(activeSaveSlot?.evolution, hero.id).canEvolve;
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      onClick={() => onSelectCharacter(hero.id)}
                      className={`relative flex flex-col items-center gap-1 p-1.5 rounded-xl shrink-0 transition-all cursor-pointer border ${
                        active
                          ? 'bg-slate-800/95 border-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.28)]'
                          : 'bg-black/35 border-transparent opacity-70 hover:opacity-100 hover:border-white/20'
                      }`}
                    >
                      {heroReady && (
                        <span
                          className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse"
                          title="Évolution prête"
                        />
                      )}
                      <div className="relative w-11 h-11 sm:w-12 sm:h-12 flex items-end justify-center">
                        <img
                          src={getStageImage(hero.id, heroEvo.stage)}
                          alt={hero.label}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 sm:w-12 sm:h-12 object-contain object-bottom drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)]"
                        />
                        {heroEvo.stage > 1 && (
                          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-slate-950 border border-amber-300/70 text-[8px] font-bold text-amber-200 leading-tight">
                            {heroEvo.stage === 3 ? 'III' : 'II'}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-100 leading-none">
                        {hero.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* COMMAND DECK */}
          <section className={`lg:col-span-5 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 ${PANEL_CLASS}`}>
            {/* Active Save / Campaign Banner */}
            <div className="relative overflow-hidden rounded-xl border border-amber-300/30 p-3.5 bg-black/50">
              <img
                src={themeTex.image}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
              />
              <div className="absolute inset-0 pointer-events-none" style={{ background: themeTex.gradient }} />
              <div className="relative flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold tracking-widest text-amber-300 uppercase truncate">
                    {canContinue
                      ? `${activeSaveSlot ? activeSaveSlot.name : 'Partie en cours'} · ${displayedEnvLabel}`
                      : `Prêt à entrer · ${displayedEnvLabel}`}
                  </div>
                  <div className="font-display text-lg font-bold text-white truncate">
                    {canContinue ? `Niv. ${continueLevel} · ${continueLevelName}` : 'Find the Way. Escape the Maze'}
                  </div>
                  <div className="text-xs text-slate-200 tabular-nums truncate">
                    {canContinue
                      ? `${continueMode.label} · ${continueDiff?.label ?? diffMeta.label}${continueHero ? ` · ${continueHero.label}` : ''}${activeSaveSlot ? ` · ${activeSaveSlot.totalScore} pts` : ''}`
                      : `${modeMeta.label} · ${diffMeta.label} · ${activeProfile.label}`}
                  </div>
                </div>
                <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
              </div>
            </div>

            {showNewGameForm ? (
              <form
                onSubmit={handleCreateNewGame}
                className="rounded-xl bg-slate-950/92 border border-amber-400/55 p-3.5 text-left space-y-2.5 shadow-2xl animate-modal-in"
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
                  Tes autres sauvegardes et tes records restent intacts. Départ : Niveau 1 ({diffMeta.label} · {activeProfile.label}).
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
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
                {newGameError && <p className="text-xs text-rose-300">{newGameError}</p>}
                <div className="flex items-center justify-end gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewGameForm(false);
                      setNewGameError(null);
                    }}
                    className={`${ICON_BTN_CLASS} min-h-[40px] px-3.5 text-xs font-medium text-slate-200`}
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-lg text-xs ${GOLD_BTN_CLASS}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>CRÉER & JOUER</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                {/* Sculpted Gold Primary CTA */}
                <button
                  type="button"
                  onClick={canContinue ? onContinue : handleOpenNewGame}
                  className={`w-full min-h-[56px] rounded-xl text-base sm:text-lg inline-flex items-center justify-center gap-2.5 ${GOLD_BTN_CLASS}`}
                >
                  <Play className="w-5 h-5 fill-[#140a02]" />
                  <span>{canContinue ? 'CONTINUER' : 'JOUER'}</span>
                </button>

                {/* Secondary Crafted Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleOpenNewGame}
                    className={`${ICON_BTN_CLASS} min-h-[44px] px-3 gap-1.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap`}
                  >
                    <Plus className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="truncate">Nouvelle partie</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSaves}
                    className={`${ICON_BTN_CLASS} min-h-[44px] px-3 gap-1.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap`}
                  >
                    <FolderOpen className="w-4 h-4 text-amber-300 shrink-0" />
                    <span className="truncate tabular-nums">Sauvegardes ({saveSlotsCount})</span>
                  </button>
                </div>
                {newGameError && <p className="text-xs text-rose-300">{newGameError}</p>}
              </>
            )}

            {/* Mode / Difficulty / Decor Launcher */}
            <button
              type="button"
              onClick={() => setShowModesDrawer(true)}
              className="w-full p-3 rounded-xl bg-black/45 border border-white/15 hover:border-amber-400/60 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${modeMeta.accent}25`, color: modeMeta.accent }}
                >
                  <modeMeta.icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {modeMeta.label} · {diffMeta.label}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    Décor : {displayedEnvLabel} ({modeMeta.bonus})
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-amber-300 shrink-0">Changer</span>
            </button>

            {/* Integrated Audio Bar with Equalizer */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/55 border border-amber-200/15 text-xs text-slate-200">
              <EqualizerBars active={!muted} />
              <button
                type="button"
                onClick={onPrevTrack}
                aria-label="Piste précédente"
                className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] text-slate-400 hover:text-amber-300 cursor-pointer shrink-0 rounded-md hover:bg-white/5"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="flex-1 min-w-0 truncate text-center font-medium tabular-nums">
                {trackIndex + 1}/{trackCount} · {trackName}
              </span>
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Piste suivante"
                className="inline-flex items-center justify-center min-w-[32px] min-h-[32px] text-slate-400 hover:text-amber-300 cursor-pointer shrink-0 rounded-md hover:bg-white/5"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onTogglePlaylistAuto}
                aria-label={playlistAuto ? 'Désactiver la playlist auto' : 'Activer la playlist auto'}
                title={playlistAuto ? 'Enchaînement auto activé' : 'Enchaînement auto désactivé'}
                className={`inline-flex items-center justify-center min-w-[32px] min-h-[32px] cursor-pointer transition-colors shrink-0 rounded-md hover:bg-white/5 ${
                  playlistAuto ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Subtle Control Footer */}
      <footer
        className="relative z-10 shrink-0 text-center text-[11px] text-slate-400 px-4 bg-black/60 border-t border-white/10"
        style={{
          paddingTop: '0.45rem',
          paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <span className="hidden md:inline">
          Déplacement : Flèches / ZQSD / WASD · Tir : Espace / Clic · Piège : E · Pouvoir : F / Shift · Sonar : V · Carte : M · Pause : P / Échap
        </span>
        <span className="md:hidden">
          Joystick à gauche · Actions tactiles à droite · Tutoriel accessible en haut
        </span>
      </footer>

      {/* Mode / Difficulty / Decor Modal Drawer */}
      {showModesDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowModesDrawer(false)}
        >
          <div
            className={`w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl p-5 max-h-[86dvh] overflow-y-auto slim-scroll space-y-5 animate-modal-in ${PANEL_CLASS}`}
            style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Paramètres de partie"
          >
            <div className="flex items-center justify-between gap-2 border-b border-amber-200/15 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-amber-200">
                  Paramètres de Partie
                </h3>
                <p className="text-xs text-slate-400">
                  Mode de jeu, difficulté et ambiance du labyrinthe
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModesDrawer(false)}
                aria-label="Fermer les paramètres de partie"
                className={`${ICON_BTN_CLASS} w-9 h-9 text-slate-200`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-display tracking-wider text-amber-300/90">
                MODE DE JEU
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GAME_MODES.map((m) => {
                  const active = m.id === gameMode;
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectGameMode(m.id)}
                      className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-800/95 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                          : 'bg-slate-950/65 border-slate-700/60 hover:border-slate-500'
                      }`}
                    >
                      <span
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border border-white/15"
                        style={{ backgroundColor: `${m.accent}22`, color: m.accent }}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-white truncate">{m.label}</span>
                          <span
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/50 shrink-0"
                            style={{ color: m.accent }}
                          >
                            {m.bonus}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{m.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-display tracking-wider text-amber-300/90">
                DIFFICULTÉ
              </div>
              <div className="grid grid-cols-1 xs:grid-cols-3 gap-2">
                {DIFFICULTIES.map((d) => {
                  const active = d.id === difficulty;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDifficulty(d.id)}
                      className={`py-2.5 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-amber-300/25 to-amber-500/15 border-amber-400 text-amber-200'
                          : 'bg-slate-950/65 border-slate-700/60 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-bold">{d.label}</div>
                      <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                        {d.cols}×{d.rows} · {d.baseEnemies} ennemis
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-display tracking-wider text-amber-300/90">
                DÉCOR DU LABYRINTHE
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {onSetEnvironmentMode && (
                  <button
                    type="button"
                    onClick={() => onSetEnvironmentMode('auto')}
                    className={`relative overflow-hidden rounded-xl border p-2.5 h-16 flex flex-col justify-end text-left transition-all cursor-pointer col-span-2 sm:col-span-3 ${
                      environmentMode === 'auto'
                        ? 'border-amber-400 ring-1 ring-amber-400/60 bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-sky-500/20'
                        : 'border-white/15 hover:border-white/35 bg-slate-950/70'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white truncate">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Auto (Évolutif par chapitre)</span>
                      </span>
                      {environmentMode === 'auto' && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    </div>
                    <span className="text-[10px] text-slate-300 truncate">
                      Pierre → Émeraude → Glace → Magma → Crypte selon ta progression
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
                      className={`relative overflow-hidden rounded-xl border p-2.5 h-16 flex items-end text-left transition-all cursor-pointer ${
                        active
                          ? 'border-amber-400 ring-1 ring-amber-400/60'
                          : 'border-white/15 hover:border-white/35'
                      }`}
                    >
                      <img
                        src={tex.image}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-55"
                      />
                      <div className="absolute inset-0" style={{ background: tex.gradient }} />
                      <div className="relative flex items-center justify-between w-full gap-1">
                        <span className="text-xs font-bold text-white drop-shadow truncate">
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
              className={`w-full min-h-[46px] rounded-xl text-sm ${GOLD_BTN_CLASS}`}
            >
              VALIDER
            </button>
          </div>
        </div>
      )}
    </div>
  );
}