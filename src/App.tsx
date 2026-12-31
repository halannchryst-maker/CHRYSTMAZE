import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { ChapterCinematic } from './components/ChapterCinematic';
import { GameHud } from './components/GameHud';
import { LandscapeGuard } from './components/LandscapeGuard';
import { MenuOverlay } from './components/MenuOverlay';
import { OfflineBanner } from './components/OfflineBanner';
import { SceneTransition } from './components/SceneTransition';
import { SwUpdateToast } from './components/SwUpdateToast';
import { TutorialIntroCard, TutorialOverlay, type TutorialSteps } from './components/TutorialOverlay';

const GuideModal = lazy(() => import('./components/GuideModal').then((m) => ({ default: m.GuideModal })));
const SettingsModal = lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const ProgressModal = lazy(() => import('./components/ProgressModal').then((m) => ({ default: m.ProgressModal })));
const SavesModal = lazy(() => import('./components/SavesModal').then((m) => ({ default: m.SavesModal })));
const DevToolsPanel = lazy(() => import('./components/DevToolsPanel').then((m) => ({ default: m.DevToolsPanel })));
const EvolutionModal = lazy(() => import('./components/EvolutionModal').then((m) => ({ default: m.EvolutionModal })));
import { LabyrintheEngine } from './game/engine';
import { loadSave } from './game/storage';
import type { CharacterId, DevFlags, DifficultyId, EnvironmentMode, GameModeId, HudSnapshot, TouchControlsConfig } from './game/types';
import { useIsTouchDevice } from './hooks/useIsTouchDevice';

const TUTORIAL_DONE_KEY = 'chrystmaze_tutorial_done';
const REDUCED_MOTION_KEY = 'chrystmaze_reduced_motion';

const INITIAL_STEPS: TutorialSteps = {
  move: false,
  shoot: false,
  trap: false,
  ability: false,
  map: false,
  bubble: false,
};

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  score: 0,
  bestScore: 0,
  level: 1,
  hp: 3,
  maxHp: 3,
  bubblesCollected: 0,
  bubblesQuota: 8,
  keysCollected: 0,
  keysTotal: 3,
  bossCarriesKey: false,
  portalUnlocked: false,
  enemiesRemaining: 0,
  enemiesDefeated: 0,
  elapsedSeconds: 0,
  character: 'Sorcier',
  difficulty: 'normale',
  gameMode: 'classic',
  theme: 'classic',
  sonarReady: true,
  sonarProgress: 1,
  sonarRemaining: 0,
  mistProgress: 0,
  mistTimeLeft: 0,
  inMist: false,
  arenaWave: 1,
  arenaWaveBanner: null,
  activeEvent: null,
  companionActive: false,
  companionCharges: 0,
  companionChargesNeeded: 5,
  trackIndex: 0,
  trackName: 'Thème de ChrystMaze',
  trackCount: 9,
  playlistAuto: true,
  effects: [],
  fireReadyRatio: 1,
  shieldReady: true,
  shieldProgress: 1,
  trapCharges: 2,
  maxTrapCharges: 4,
  bossAlive: false,
  bossHp: 0,
  bossMaxHp: 0,
  abilityName: 'Éclat solaire',
  abilityReady: true,
  abilityProgress: 1,
  abilityRemaining: 0,
  muted: false,
  musicMuted: false,
  sfxMuted: false,
  volume: 0.85,
  musicVolume: 0.65,
  sfxVolume: 0.85,
  graphicsQuality: 'auto',
  effectiveQuality: 'balanced',
  runSeed: 1,
  levelSeed: 1,
  lastLevelStars: 0,
  lastLevelScore: 0,
  lastLevelBestScore: 0,
  isNewLevelRecord: false,
  isReplayMode: false,
  invincible: false,
  levelBonus: 0,
  minimapVisible: true,
  highContrastMode: false,
  mazeBrightness: 1,
  lastSavedAt: null,
  sessionSummary: null,
  recentAchievement: null,
  savedRun: null,
  activeSaveSlotId: null,
  activeSaveSlotName: null,
  saveSlotsCount: 0,
  activeSaveSlot: null,
};

function readTutorialDone(): boolean {
  try {
    return window.localStorage.getItem(TUTORIAL_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeTutorialDone() {
  try {
    window.localStorage.setItem(TUTORIAL_DONE_KEY, '1');
  } catch {
    // Ignore storage restriction errors
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LabyrintheEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [guideOpen, setGuideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const [savesNewGameError, setSavesNewGameError] = useState<string | null>(null);
  const [evolutionOpen, setEvolutionOpen] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [touchConfig, setTouchConfig] = useState<TouchControlsConfig>(() => loadSave().preferences.touchControls);
  const [devFlags, setDevFlags] = useState<DevFlags>(() => {
    const urlDev = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('dev') === '1';
    return {
      enabled: urlDev,
      invincible: false,
      unlockAllLevels: false,
      showCollisions: false,
      showPaths: false,
      showVision: false,
      showCoords: false,
    };
  });
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialIntroOpen, setTutorialIntroOpen] = useState(false);
  const [tutorialSteps, setTutorialSteps] = useState<TutorialSteps>(INITIAL_STEPS);
  const [tutorialCompletedBanner, setTutorialCompletedBanner] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(REDUCED_MOTION_KEY);
      if (saved !== null) return saved === '1';
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  const isTouch = useIsTouchDevice();
  const guideOpenRef = useRef(false);
  const tutorialActiveRef = useRef(false);
  const tutorialIntroOpenRef = useRef(false);
  const modalOpenRef = useRef(false);
  const screenRef = useRef(hud.screen);

  const updateDevFlags = useCallback((patch: Partial<DevFlags>) => {
    setDevFlags((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.setDevFlags(next);
      return next;
    });
  }, []);

  const toggleDevMode = useCallback(() => {
    setDevFlags((prev) => {
      const next = { ...prev, enabled: !prev.enabled };
      engineRef.current?.setDevFlags(next);
      return next;
    });
  }, []);

  const toggleReducedMotion = useCallback(() => {
    engineRef.current?.playNav();
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(REDUCED_MOTION_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  useEffect(() => {
    engineRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    engineRef.current?.setCompactTouch(isTouch);
  }, [isTouch]);

  useEffect(() => {
    document.title = 'ChrystMaze: Find the Way. Escape the Maze';
  }, []);

  useEffect(() => {
    guideOpenRef.current = guideOpen;
    tutorialIntroOpenRef.current = tutorialIntroOpen;
    modalOpenRef.current = guideOpen || settingsOpen || progressOpen || savesOpen || evolutionOpen || mapExpanded || tutorialIntroOpen;
  }, [guideOpen, settingsOpen, progressOpen, savesOpen, evolutionOpen, mapExpanded, tutorialIntroOpen]);

  useEffect(() => {
    screenRef.current = hud.screen;
    if (hud.screen !== 'PLAYING' && mapExpanded) {
      setMapExpanded(false);
    }
  }, [hud.screen, mapExpanded]);

  useEffect(() => {
    const win = window as unknown as { __chrystmazeBack?: () => boolean };
    win.__chrystmazeBack = () => {
      if (tutorialIntroOpenRef.current) {
        setTutorialIntroOpen(false);
        tutorialIntroOpenRef.current = false;
        engineRef.current?.setSystemPaused(false);
        return true;
      }
      if (modalOpenRef.current) {
        setGuideOpen(false);
        setSettingsOpen(false);
        setProgressOpen(false);
        setSavesOpen(false);
        setEvolutionOpen(false);
        setMapExpanded(false);
        return true;
      }
      const engine = engineRef.current;
      if (!engine) return false;
      const current = screenRef.current;
      if (current === 'PLAYING' || current === 'PAUSED') {
        engine.togglePause();
        return true;
      }
      if (current === 'CHARACTER_SELECT' || current === 'GAME_OVER' || current === 'LEVEL_COMPLETE') {
        engine.returnToMenu();
        return true;
      }
      return false;
    };
    return () => {
      delete win.__chrystmazeBack;
    };
  }, []);

  useEffect(() => {
    tutorialActiveRef.current = tutorialActive;
  }, [tutorialActive]);

  const markStep = useCallback((step: keyof TutorialSteps) => {
    if (!tutorialActiveRef.current) return;
    setTutorialSteps((prev) => (prev[step] ? prev : { ...prev, [step]: true }));
  }, []);

  const launchTutorial = useCallback(() => {
    setGuideOpen(false);
    guideOpenRef.current = false;
    setTutorialSteps(INITIAL_STEPS);
    setTutorialCompletedBanner(false);
    setTutorialActive(true);
    tutorialActiveRef.current = true;
    const engine = engineRef.current;
    if (!engine) return;
    if (hud.screen === 'TITLE_MENU' || hud.screen === 'CHARACTER_SELECT' || hud.screen === 'GAME_OVER') {
      engine.startNewGame();
    }
    engine.setSystemPaused(true);
    setTutorialIntroOpen(true);
    tutorialIntroOpenRef.current = true;
  }, [hud.screen]);

  const startGame = useCallback((
    options?: { name?: string; character?: CharacterId; difficulty?: DifficultyId; gameMode?: GameModeId },
  ): { ok: boolean; error?: string } => {
    setGuideOpen(false);
    guideOpenRef.current = false;
    const engine = engineRef.current;
    if (!engine) return { ok: false, error: 'Moteur de jeu indisponible.' };
    const chosenMode = options?.gameMode ?? hud.gameMode;
    const result = engine.startNewGame(options);
    if (result.ok && chosenMode !== 'arena' && !readTutorialDone()) {
      setTutorialSteps(INITIAL_STEPS);
      setTutorialCompletedBanner(false);
      setTutorialActive(true);
      tutorialActiveRef.current = true;
      engine.setSystemPaused(true);
      setTutorialIntroOpen(true);
      tutorialIntroOpenRef.current = true;
    }
    return result;
  }, [hud.gameMode]);

  const handleStartAfterIntro = useCallback(() => {
    setTutorialIntroOpen(false);
    tutorialIntroOpenRef.current = false;
    engineRef.current?.playNav();
    engineRef.current?.setSystemPaused(false);
  }, []);

  const handleSkipFromIntro = useCallback(() => {
    setTutorialIntroOpen(false);
    tutorialIntroOpenRef.current = false;
    setTutorialActive(false);
    tutorialActiveRef.current = false;
    setTutorialCompletedBanner(false);
    writeTutorialDone();
    engineRef.current?.setSystemPaused(false);
  }, []);

  const openGuide = useCallback(() => {
    if (hud.screen === 'PLAYING') {
      engineRef.current?.togglePause();
    } else {
      engineRef.current?.playNav();
    }
    setGuideOpen(true);
    guideOpenRef.current = true;
  }, [hud.screen]);

  const closeGuide = useCallback(() => {
    engineRef.current?.playNav();
    setGuideOpen(false);
    guideOpenRef.current = false;
  }, []);

  const dismissTutorial = useCallback(() => {
    setTutorialActive(false);
    tutorialActiveRef.current = false;
    setTutorialCompletedBanner(false);
    writeTutorialDone();
  }, []);

  // Mark key-fragment collection step automatically
  useEffect(() => {
    if (tutorialActive && hud.keysCollected >= 1) {
      markStep('bubble');
    }
  }, [tutorialActive, hud.keysCollected, markStep]);

  // Complete tutorial cleanly once all 6 steps are checked off
  useEffect(() => {
    if (!tutorialActive) return;
    const allDone = Object.values(tutorialSteps).every(Boolean);
    if (!allDone) return;
    writeTutorialDone();
    setTutorialCompletedBanner(true);
    const timer = window.setTimeout(() => {
      setTutorialCompletedBanner(false);
      setTutorialActive(false);
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [tutorialActive, tutorialSteps]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new LabyrintheEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.setReducedMotion(reducedMotion);
    engine.setCompactTouch(isTouch);
    engine.setOnMinimapClick(() => setMapExpanded(true));
    engine.start();

    const handleResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
    };

    let orientationTimer: number | null = null;
    const handleOrientation = () => {
      engine.clearInputs();
      handleResize();
      if (orientationTimer !== null) window.clearTimeout(orientationTimer);
      orientationTimer = window.setTimeout(() => {
        orientationTimer = null;
        handleResize();
      }, 120);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Hidden developer mode shortcut: Ctrl+Shift+D
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleDevMode();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTypingField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (modalOpenRef.current) {
        if (e.key === 'Escape') {
          setGuideOpen(false);
          setSettingsOpen(false);
          setProgressOpen(false);
          setSavesOpen(false);
          setSavesNewGameError(null);
          setEvolutionOpen(false);
          setMapExpanded(false);
        } else if (!isTypingField && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
          e.preventDefault();
        }
        return;
      }
      if (isTypingField) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'z', 'q', 's', 'd', 'w', 'a'].includes(k)) {
        markStep('move');
      } else if (k === ' ') {
        markStep('shoot');
      } else if (k === 'e') {
        markStep('trap');
      } else if (k === 'f' || k === 'shift') {
        markStep('ability');
      } else if (k === 'm') {
        markStep('map');
      }
      engine.handleKeyDown(e.key);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.key);
    };

    const handleBlur = () => {
      engine.clearInputs();
    };

    const handleVisibilityChange = () => {
      engine.setBackgrounded(document.hidden);
    };

    const handlePageHide = () => {
      engine.setBackgrounded(true);
    };

    const handlePageShow = () => {
      engine.setBackgrounded(false);
    };

    const handleFirstPointerUnlock = () => {
      engine.unlockAudio();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientation);
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('pointerdown', handleFirstPointerUnlock, { capture: true, passive: true });
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Sync initial dev mode URL flag (?dev=1)
    if (new URLSearchParams(window.location.search).get('dev') === '1') {
      engine.setDevFlags({ enabled: true });
    }

    return () => {
      if (orientationTimer !== null) window.clearTimeout(orientationTimer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientation);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('pointerdown', handleFirstPointerUnlock, { capture: true });
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      engine.destroy();
      engineRef.current = null;
    };
  }, [markStep, toggleDevMode]);

  const showMenu = hud.screen === 'TITLE_MENU' || hud.screen === 'CHARACTER_SELECT';

  return (
    <main className={`relative w-full h-[100dvh] overflow-hidden bg-[#080c17] select-none ${reducedMotion ? 'reduce-motion' : ''}`}>
      <LandscapeGuard />
      <OfflineBanner />
      <SwUpdateToast />
      <SceneTransition
        screen={hud.screen}
        level={hud.level}
        arenaWave={hud.arenaWave}
        gameMode={hud.gameMode}
        hasChapterBanner={Boolean(hud.chapterBanner || hud.bossArrival)}
        reducedMotion={reducedMotion}
      />
      {hud.screen === 'PLAYING' && !tutorialIntroOpen && (
        <ChapterCinematic
          chapterBanner={hud.chapterBanner}
          bossArrival={hud.bossArrival}
          reducedMotion={reducedMotion}
          onDismissChapter={() => engineRef.current?.dismissChapterBanner()}
          onDismissBoss={() => engineRef.current?.dismissBossArrival()}
        />
      )}
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => engineRef.current?.handleMouseMove(e.clientX, e.clientY)}
        onClick={(e) => {
          if (guideOpen) return;
          if (hud.screen === 'PLAYING') markStep('shoot');
          engineRef.current?.handleCanvasClick(e.clientX, e.clientY);
        }}
        className="block w-full h-full cursor-crosshair touch-none-pad"
      />

      {showMenu ? (
        <MenuOverlay
          screen={hud.screen}
          character={hud.character}
          difficulty={hud.difficulty}
          gameMode={hud.gameMode}
          theme={hud.theme}
          bestScore={hud.bestScore}
          muted={hud.muted}
          volume={hud.volume}
          trackIndex={hud.trackIndex}
          trackName={hud.trackName}
          trackCount={hud.trackCount}
          playlistAuto={hud.playlistAuto}
          savedRun={hud.savedRun}
          activeSaveSlot={hud.activeSaveSlot}
          saveSlotsCount={hud.saveSlotsCount}
          evolutionStage={hud.evolutionStage ?? 1}
          evolutionShards={hud.evolutionShards ?? 0}
          evolutionReadyCount={hud.evolutionReadyCount ?? 0}
          environmentMode={hud.environmentMode ?? 'auto'}
          activeEnvironmentLabel={hud.activeEnvironmentLabel}
          dailyLabel={hud.dailyLabel}
          dailyCompletedToday={hud.dailyCompletedToday}
          sessionSummary={hud.sessionSummary ?? null}
          onDismissSessionSummary={() => engineRef.current?.dismissSessionSummary()}
          onPlayHeroSelect={(id) => engineRef.current?.playHeroSelect(id)}
          onStartDailyChallenge={() => {
            setGuideOpen(false);
            guideOpenRef.current = false;
            engineRef.current?.startDailyChallenge();
          }}
          onStart={startGame}
          onContinue={() => engineRef.current?.continueSavedRun()}
          onOpenSaves={() => {
            engineRef.current?.playNav();
            setSavesOpen(true);
          }}
          onOpenGuide={openGuide}
          onStartTutorial={launchTutorial}
          onOpenProgress={() => {
            engineRef.current?.playNav();
            setProgressOpen(true);
          }}
          onOpenEvolution={() => {
            engineRef.current?.playNav();
            setEvolutionOpen(true);
          }}
          onOpenSettings={() => {
            engineRef.current?.playNav();
            setSettingsOpen(true);
          }}
          onSelectCharacter={(id) => engineRef.current?.setCharacter(id)}
          onSelectDifficulty={(id) => engineRef.current?.setDifficulty(id)}
          onSelectGameMode={(mode) => engineRef.current?.setGameMode(mode)}
          onSelectTheme={(theme) => engineRef.current?.setTheme(theme)}
          onSetEnvironmentMode={(mode: EnvironmentMode) => engineRef.current?.setEnvironmentMode(mode)}
          onSelectHeroDecor={(decorId) => engineRef.current?.setHeroDecorOverride(decorId)}
          heroDecorOverrideId={hud.heroDecorOverrideId}
          onOpenCharacters={() => engineRef.current?.setScreen('CHARACTER_SELECT')}
          onBackToMenu={() => engineRef.current?.setScreen('TITLE_MENU')}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onVolumeChange={(v) => engineRef.current?.setVolume(v)}
          onPrevTrack={() => engineRef.current?.prevTrack()}
          onNextTrack={() => engineRef.current?.nextTrack()}
          onTogglePlaylistAuto={() => engineRef.current?.togglePlaylistAuto()}
        />
      ) : (
        <GameHud
          hud={hud}
          isTouch={isTouch}
          touchConfig={touchConfig}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={toggleReducedMotion}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMinimap={() => {
            markStep('map');
            engineRef.current?.toggleMinimap();
          }}
          onOpenGuide={openGuide}
          onOpenEvolution={() => {
            engineRef.current?.playNav();
            setEvolutionOpen(true);
          }}
          onOpenSettings={() => {
            engineRef.current?.playNav();
            setSettingsOpen(true);
          }}
          onStartTutorial={launchTutorial}
          onVolumeChange={(v) => engineRef.current?.setVolume(v)}
          onPrevTrack={() => engineRef.current?.prevTrack()}
          onNextTrack={() => engineRef.current?.nextTrack()}
          onTogglePlaylistAuto={() => engineRef.current?.togglePlaylistAuto()}
          onSelectTheme={(theme) => engineRef.current?.setTheme(theme)}
          onSetEnvironmentMode={(mode: EnvironmentMode) => engineRef.current?.setEnvironmentMode(mode)}
          onSelectHeroDecor={(decorId) => engineRef.current?.setHeroDecorOverride(decorId)}
          onRestart={() => engineRef.current?.startNewGame()}
          onRetryLevel={() => engineRef.current?.retryCurrentLevel()}
          onNextLevel={() => engineRef.current?.nextLevel()}
          onReturnToMenu={() => engineRef.current?.returnToMenu()}
          onTouchDir={(dx, dy) => {
            if (dx !== 0 || dy !== 0) markStep('move');
            engineRef.current?.setTouchMove(dx, dy);
          }}
          onTouchShoot={() => {
            markStep('shoot');
            engineRef.current?.triggerTouchShoot();
          }}
          onTouchTrap={() => {
            markStep('trap');
            engineRef.current?.triggerTouchTrap();
          }}
          onTouchAbility={() => {
            markStep('ability');
            engineRef.current?.triggerTouchAbility();
          }}
          onTouchSonar={() => engineRef.current?.triggerTouchSonar()}
          onSkipPortalExit={() => engineRef.current?.skipPortalExit()}
          onSkipPlayerDeath={() => engineRef.current?.skipPlayerDeath()}
          onStarReveal={(starIdx) => engineRef.current?.playStarReveal(starIdx)}
          mapExpanded={mapExpanded}
          onToggleMapExpanded={setMapExpanded}
          onRenderFullMap={(c) => engineRef.current?.renderFullMap(c)}
          suppressPauseOverlay={tutorialIntroOpen}
        />
      )}

      {tutorialIntroOpen && hud.screen === 'PAUSED' && !guideOpen && !settingsOpen && !progressOpen && !savesOpen && !evolutionOpen && (
        <TutorialIntroCard
          isTouch={isTouch}
          onStart={handleStartAfterIntro}
          onSkip={handleSkipFromIntro}
        />
      )}

      {tutorialActive && !tutorialIntroOpen && hud.screen === 'PLAYING' && !guideOpen && !settingsOpen && !progressOpen && !savesOpen && !evolutionOpen && (
        <TutorialOverlay
          steps={tutorialSteps}
          completedBanner={tutorialCompletedBanner}
          isTouch={isTouch}
          onDismiss={dismissTutorial}
        />
      )}

      <Suspense fallback={null}>
        {guideOpen && (
          <GuideModal onClose={closeGuide} onStartTutorial={launchTutorial} />
        )}

        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            hud={hud}
            touchConfig={touchConfig}
            devModeEnabled={devFlags.enabled}
            onClose={() => {
              engineRef.current?.playNav();
              setSettingsOpen(false);
            }}
            onMusicVolume={(v) => engineRef.current?.setMusicVolume(v)}
            onSfxVolume={(v) => engineRef.current?.setSfxVolume(v)}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onToggleMusicMute={() => engineRef.current?.toggleMusicMute()}
            onToggleSfxMute={() => engineRef.current?.toggleSfxMute()}
            onGraphicsQuality={(q) => engineRef.current?.setGraphicsQuality(q)}
            onHighContrastChange={(enabled) => engineRef.current?.setHighContrastMode(enabled)}
            onMazeBrightnessChange={(value) => engineRef.current?.setMazeBrightness(value)}
            onTouchConfigChange={setTouchConfig}
            onSaveImported={() => engineRef.current?.reloadFromSave()}
            onToggleDevMode={toggleDevMode}
          />
        )}

        {progressOpen && (
          <ProgressModal
            open={progressOpen}
            character={hud.character}
            currentDifficulty={hud.difficulty}
            unlockAllLevels={devFlags.unlockAllLevels}
            onClose={() => {
              engineRef.current?.playNav();
              setProgressOpen(false);
            }}
            onSelectLevel={(diff: DifficultyId, lvl: number) => {
              setProgressOpen(false);
              engineRef.current?.replayLevel(diff, lvl);
            }}
          />
        )}

        {savesOpen && (
          <SavesModal
            open={savesOpen}
            character={hud.character}
            activeSlotId={hud.activeSaveSlotId}
            newGameError={savesNewGameError}
            onClose={() => {
              engineRef.current?.playNav();
              setSavesNewGameError(null);
              setSavesOpen(false);
            }}
            onContinueSlot={(slotId) => {
              setSavesNewGameError(null);
              setSavesOpen(false);
              engineRef.current?.continueSavedRun(slotId);
            }}
            onNewGame={() => {
              setSavesNewGameError(null);
              setSavesOpen(false);
              engineRef.current?.setScreen('CHARACTER_SELECT');
            }}
            onSlotsChanged={() => engineRef.current?.syncSaveSlots()}
          />
        )}

        {devFlags.enabled && !guideOpen && !settingsOpen && !progressOpen && !savesOpen && !evolutionOpen && (
          <DevToolsPanel
            flags={devFlags}
            hud={hud}
            onUpdateFlags={updateDevFlags}
            onJumpLevel={(lvl) => engineRef.current?.startAtLevel(lvl)}
            onSetSeed={(s) => engineRef.current?.setRunSeed(s)}
            onRegenSeed={() => engineRef.current?.regenerateSeedAndRestart()}
            onTeleportExit={() => engineRef.current?.teleportToExit()}
            onSimulateWin={() => engineRef.current?.simulateWin()}
            onSimulateDefeat={() => engineRef.current?.simulateDefeat()}
            onClose={toggleDevMode}
          />
        )}

        {evolutionOpen && (
          <EvolutionModal
            open={evolutionOpen}
            initialCharacter={hud.character}
            activeSaveSlot={hud.activeSaveSlot}
            onClose={() => {
              engineRef.current?.playNav();
              setEvolutionOpen(false);
            }}
            onSelectCharacter={(id) => engineRef.current?.setCharacter(id)}
            onEvolved={(characterId) => engineRef.current?.notifyCharacterEvolved(characterId)}
          />
        )}
      </Suspense>
    </main>
  );
}
