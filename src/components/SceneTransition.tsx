import { useEffect, useRef, useState } from 'react';
import { getChapterForLevel, getLevelName } from '../game/levels';
import type { GameModeId, GameScreenState } from '../game/types';

interface SceneTransitionProps {
  screen: GameScreenState;
  level: number;
  arenaWave: number;
  gameMode: GameModeId;
  isCustomLevel?: boolean;
  customLevelName?: string | null;
  hasChapterBanner: boolean;
  reducedMotion: boolean;
}

interface TransitionCue {
  id: number;
  kind: 'enter' | 'menu';
  eyebrow?: string;
  title?: string;
  accent?: string;
}

export function SceneTransition({
  screen,
  level,
  arenaWave,
  gameMode,
  isCustomLevel = false,
  customLevelName = null,
  hasChapterBanner,
  reducedMotion,
}: SceneTransitionProps) {
  const [cue, setCue] = useState<TransitionCue | null>(null);
  const seqRef = useRef(0);
  const prevRef = useRef<{ screen: GameScreenState; level: number; arenaWave: number }>({
    screen,
    level,
    arenaWave,
  });

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = { screen, level, arenaWave };

    if (reducedMotion) {
      setCue(null);
      return;
    }

    const enteringPlay =
      screen === 'PLAYING' &&
      (prev.screen === 'TITLE_MENU' ||
        prev.screen === 'CHARACTER_SELECT' ||
        prev.screen === 'LEVEL_COMPLETE' ||
        prev.screen === 'GAME_OVER' ||
        (prev.screen === 'PLAYING' && prev.level !== level));

    const returningMenu =
      screen === 'TITLE_MENU' &&
      (prev.screen === 'PLAYING' ||
        prev.screen === 'PAUSED' ||
        prev.screen === 'LEVEL_COMPLETE' ||
        prev.screen === 'GAME_OVER');

    if (!enteringPlay && !returningMenu) return;

    seqRef.current += 1;
    const id = seqRef.current;

    if (returningMenu) {
      setCue({ id, kind: 'menu' });
      const timer = window.setTimeout(() => {
        setCue((cur) => (cur?.id === id ? null : cur));
      }, 520);
      return () => window.clearTimeout(timer);
    }

    let eyebrow: string | undefined;
    let title: string | undefined;
    let accent: string | undefined;

    if (gameMode === 'arena') {
      eyebrow = 'Arène · Survie';
      title = `Vague ${arenaWave}`;
      accent = '#fb7185';
    } else if (isCustomLevel) {
      eyebrow = 'Niveau personnalisé';
      title = customLevelName ?? 'Labyrinthe';
      accent = '#c4b5fd';
    } else {
      const ch = getChapterForLevel(level);
      eyebrow = `Chapitre ${ch.number} · Niveau ${level}`;
      title = getLevelName(level);
      accent = ch.accent;
    }

    setCue({ id, kind: 'enter', eyebrow, title, accent });
    const timer = window.setTimeout(() => {
      setCue((cur) => (cur?.id === id ? null : cur));
    }, 2300);
    return () => window.clearTimeout(timer);
  }, [screen, level, arenaWave, gameMode, isCustomLevel, customLevelName, reducedMotion]);

  if (!cue || reducedMotion) return null;

  return (
    <div key={cue.id} className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      {/* Fast obsidian dissolve veil — never blocks input */}
      <div
        className="absolute inset-0 animate-veil-out"
        style={{
          background:
            cue.kind === 'enter'
              ? 'radial-gradient(circle at 50% 45%, rgba(24,34,54,0.88) 0%, #060911 72%)'
              : '#060911',
        }}
      />

      {/* Brief floating level title card (hidden if chapterBanner is already active) */}
      {cue.kind === 'enter' && !hasChapterBanner && cue.title && screen === 'PLAYING' && (
        <div className="fixed left-1/2 top-[24%] sm:top-[20%] max-w-[88vw] px-6 py-2.5 text-center animate-level-card">
          <div
            className="text-[10px] font-semibold uppercase tracking-[0.26em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
            style={{ color: cue.accent ?? '#fbbf24' }}
          >
            {cue.eyebrow}
          </div>
          <div className="font-display text-lg sm:text-2xl font-bold text-white tracking-[0.04em] drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)] truncate">
            {cue.title}
          </div>
          <div
            className="mx-auto mt-1 h-[1px] w-20"
            style={{
              background: `linear-gradient(90deg, transparent, ${cue.accent ?? '#fbbf24'}99, transparent)`,
            }}
          />
        </div>
      )}
    </div>
  );
}
