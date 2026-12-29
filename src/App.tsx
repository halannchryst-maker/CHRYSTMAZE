import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { MenuOverlay } from './components/MenuOverlay';
import { LabyrintheEngine } from './game/engine';
import type { HudSnapshot } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  screen: 'TITLE_MENU',
  score: 0,
  bestScore: 0,
  level: 1,
  hp: 3,
  maxHp: 3,
  bubblesCollected: 0,
  bubblesQuota: 8,
  portalUnlocked: false,
  enemiesRemaining: 0,
  enemiesDefeated: 0,
  elapsedSeconds: 0,
  character: 'Mercenaire',
  difficulty: 'normale',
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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LabyrintheEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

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
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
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
  }, []);

  const showMenu = hud.screen === 'TITLE_MENU' || hud.screen === 'CHARACTER_SELECT';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0e14] select-none">
      <canvas
        ref={canvasRef}
        onMouseMove={(e) => engineRef.current?.handleMouseMove(e.clientX, e.clientY)}
        onClick={(e) => engineRef.current?.handleCanvasClick(e.clientX, e.clientY)}
        className="block w-full h-full cursor-crosshair"
      />

      {showMenu ? (
        <MenuOverlay
          screen={hud.screen}
          character={hud.character}
          difficulty={hud.difficulty}
          bestScore={hud.bestScore}
          muted={hud.muted}
          volume={hud.volume}
          onStart={() => engineRef.current?.startNewGame()}
          onSelectCharacter={(id) => engineRef.current?.setCharacter(id)}
          onSelectDifficulty={(id) => engineRef.current?.setDifficulty(id)}
          onOpenCharacters={() => engineRef.current?.setScreen('CHARACTER_SELECT')}
          onBackToMenu={() => engineRef.current?.setScreen('TITLE_MENU')}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onVolumeChange={(v) => engineRef.current?.setVolume(v)}
        />
      ) : (
        <GameHud
          hud={hud}
          onTogglePause={() => engineRef.current?.togglePause()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleMinimap={() => engineRef.current?.toggleMinimap()}
          onVolumeChange={(v) => engineRef.current?.setVolume(v)}
          onRestart={() => engineRef.current?.startNewGame()}
          onNextLevel={() => engineRef.current?.nextLevel()}
          onReturnToMenu={() => engineRef.current?.returnToMenu()}
          onTouchDir={(dx, dy) => engineRef.current?.setTouchMove(dx, dy)}
          onTouchShoot={() => engineRef.current?.triggerTouchShoot()}
          onTouchTrap={() => engineRef.current?.triggerTouchTrap()}
          onTouchAbility={() => engineRef.current?.triggerTouchAbility()}
        />
      )}
    </main>
  );
}
