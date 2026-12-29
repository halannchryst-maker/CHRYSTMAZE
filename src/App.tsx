import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GuideModal } from './components/GuideModal';
import { MenuOverlay } from './components/MenuOverlay';
import { TutorialOverlay, type TutorialSteps } from './components/TutorialOverlay';
import { LabyrintheEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

const TUTORIAL_DONE_KEY = 'chrystmaze_tutorial_done';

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
  character: 'Mercenaire',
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
  trackName: 'Ombres du Labyrinthe',
  trackCount: 5,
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
  abilityName: 'Dash éclair',
  abilityReady: true,
  abilityProgress: 1,
  abilityRemaining: 0,
  muted: false,
  volume: 0.5,
  levelBonus: 0,
  minimapVisible: true,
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
  const [tutorialActive, setTutorialActive] = useState(false);
  const [tutorialSteps, setTutorialSteps] = useState<TutorialSteps>(INITIAL_STEPS);
  const [tutorialCompletedBanner, setTutorialCompletedBanner] = useState(false);
  const guideOpenRef = useRef(false);
  const tutorialActiveRef = useRef(false);

  useEffect(() => {
    document.title = 'ChrystMaze: Find the Way. Escape the Maze';
    const iconUrl = '/assets/chrystmaze_icon.jpg?v=2';
    document.head.querySelectorAll('link[rel*="icon"]').forEach((el) => el.remove());
    for (const rel of ['icon', 'shortcut icon', 'apple-touch-icon']) {
      const link = document.createElement('link');
      link.rel = rel;
      if (rel !== 'apple-touch-icon') link.type = 'image/jpeg';
      link.href = iconUrl;
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    guideOpenRef.current = guideOpen;
  }, [guideOpen]);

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
    } else if (hud.screen === 'PAUSED') {
      engine.togglePause();
    }
  }, [hud.screen]);

  const startGame = useCallback(() => {
    setGuideOpen(false);
    guideOpenRef.current = false;
    if (!readTutorialDone()) {
      setTutorialSteps(INITIAL_STEPS);
      setTutorialCompletedBanner(false);
      setTutorialActive(true);
      tutorialActiveRef.current = true;
    }
    engineRef.current?.startNewGame();
  }, []);

  const openGuide = useCallback(() => {
    if (hud.screen === 'PLAYING') {
      engineRef.current?.togglePause();
    }
    setGuideOpen(true);
    guideOpenRef.current = true;
  }, [hud.screen]);

  const closeGuide = useCallback(() => {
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
    engine.start();

    const handleResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (guideOpenRef.current) {
        if (e.key === 'Escape') {
          setGuideOpen(false);
        }
        return;
      }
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
      if (document.hidden) {
        engine.clearInputs();
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      engine.destroy();
      engineRef.current = null;
    };
  }, [markStep]);

  const showMenu = hud.screen === 'TITLE_MENU' || hud.screen === 'CHARACTER_SELECT';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0e14] select-none">
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => engineRef.current?.handleMouseMove(e.clientX, e.clientY)}
        onClick={(e) => {
          if (guideOpen) return;
          if (hud.screen === 'PLAYING') markStep('shoot');
          engineRef.current?.handleCanvasClick(e.clientX, e.clientY);
        }}
        className="block w-full h-full cursor-crosshair"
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
          onStart={startGame}
          onOpenGuide={openGuide}
          onStartTutorial={launchTutorial}
          onSelectCharacter={(id) => engineRef.current?.setCharacter(id)}
          onSelectDifficulty={(id) => engineRef.current?.setDifficulty(id)}
          onSelectGameMode={(mode) => engineRef.current?.setGameMode(mode)}
          onSelectTheme={(theme) => engineRef.current?.setTheme(theme)}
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
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMinimap={() => {
            markStep('map');
            engineRef.current?.toggleMinimap();
          }}
          onOpenGuide={openGuide}
          onStartTutorial={launchTutorial}
          onVolumeChange={(v) => engineRef.current?.setVolume(v)}
          onPrevTrack={() => engineRef.current?.prevTrack()}
          onNextTrack={() => engineRef.current?.nextTrack()}
          onTogglePlaylistAuto={() => engineRef.current?.togglePlaylistAuto()}
          onSelectTheme={(theme) => engineRef.current?.setTheme(theme)}
          onRestart={() => engineRef.current?.startNewGame()}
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
        />
      )}

      {tutorialActive && hud.screen === 'PLAYING' && !guideOpen && (
        <TutorialOverlay
          steps={tutorialSteps}
          completedBanner={tutorialCompletedBanner}
          onDismiss={dismissTutorial}
        />
      )}

      {guideOpen && (
        <GuideModal onClose={closeGuide} onStartTutorial={launchTutorial} />
      )}
    </main>
  );
}
