import React, { useMemo, useState } from 'react';
import { Award, Lock, Play, Star, Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { DIFFICULTIES } from '../game/config';
import { getHighestUnlockedLevel, levelKey, loadSave } from '../game/storage';
import type { DifficultyId, GameModeId } from '../game/types';

const GAME_MODES: Array<{ id: GameModeId; label: string }> = [
  { id: 'classic', label: 'Classique' },
  { id: 'echo', label: 'Écho · Nuit' },
  { id: 'timed', label: 'Chrono' },
  { id: 'arena', label: 'Arène' },
];

interface ProgressModalProps {
  open: boolean;
  currentDifficulty: DifficultyId;
  unlockAllLevels: boolean;
  onClose: () => void;
  onSelectLevel: (difficulty: DifficultyId, level: number) => void;
}

const LEVELS_DISPLAY_COUNT = 12;

export const ProgressModal: React.FC<ProgressModalProps> = ({
  open,
  currentDifficulty,
  unlockAllLevels,
  onClose,
  onSelectLevel,
}) => {
  const [tab, setTab] = useState<'levels' | 'stats' | 'achievements'>('levels');
  const [diff, setDiff] = useState<DifficultyId>(currentDifficulty);

  const save = useMemo(() => (open ? loadSave() : loadSave()), [open]);

  if (!open) return null;

  const highestUnlocked = unlockAllLevels ? LEVELS_DISPLAY_COUNT : getHighestUnlockedLevel(save, diff);
  const unlockedAchSet = new Set(save.achievements);
  const totalStars = Object.values(save.levels).reduce((acc, l) => acc + l.stars, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Progression et records"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-[#0d1322] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-300" />
            <h2 className="text-base font-bold sm:text-lg">Progression & Succès</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la progression"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/15 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 border-b border-white/10 px-4 py-2.5 sm:px-5">
          {[
            { id: 'levels', label: 'Niveaux' },
            { id: 'stats', label: 'Records & Stats' },
            { id: 'achievements', label: `Succès (${save.achievements.length}/${ACHIEVEMENTS.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'levels' | 'stats' | 'achievements')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
          {tab === 'levels' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDiff(d.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        diff === d.id
                          ? 'border-amber-400/60 bg-amber-400/20 text-amber-100'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-amber-200">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{totalStars} étoiles au total</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {Array.from({ length: LEVELS_DISPLAY_COUNT }, (_, i) => i + 1).map((lvl) => {
                  const info = save.levels[levelKey(diff, lvl)];
                  const unlocked = lvl <= highestUnlocked;
                  const stars = info?.stars ?? 0;

                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectLevel(diff, lvl)}
                      className={`group relative flex flex-col items-center justify-between gap-1.5 rounded-xl border p-3 transition ${
                        unlocked
                          ? info?.completed
                            ? 'border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95'
                            : 'border-amber-400/35 bg-white/[0.04] hover:bg-amber-400/15 active:scale-95'
                          : 'cursor-not-allowed border-white/5 bg-white/[0.02] opacity-45'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-300">Niv. {lvl}</span>
                        {unlocked ? (
                          <Play className="h-3 w-3 text-amber-300 opacity-80 group-hover:opacity-100" />
                        ) : (
                          <Lock className="h-3 w-3 text-slate-500" />
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 py-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="text-[10px] text-slate-400">
                        {info?.bestTimeSec != null
                          ? `${Math.round(info.bestTimeSec)}s · ${info.bestScore} pts`
                          : unlocked
                            ? 'Disponible'
                            : 'Verrouillé'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-4">
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-200/80">
                  Records par mode
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {GAME_MODES.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center"
                    >
                      <div className="text-[11px] text-slate-400">{m.label}</div>
                      <div className="mt-1 font-mono text-lg font-bold text-amber-200">
                        {save.bestScores[m.id] ?? 0}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-200/80">
                  Statistiques globales
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    { label: 'Parties lancées', val: save.stats.totalRuns },
                    { label: 'Victoires', val: save.stats.totalWins },
                    { label: 'Défaites', val: save.stats.totalDeaths },
                    { label: 'Bulles collectées', val: save.stats.totalBubblesCollected },
                    { label: 'Clés récupérées', val: save.stats.totalKeysCollected },
                    { label: 'Ennemis vaincus', val: save.stats.totalEnemiesDefeated },
                    { label: 'Gardiens vaincus', val: save.stats.totalBossesDefeated },
                    { label: 'Fusions compagnon', val: save.stats.companionFusions },
                    { label: 'Niveaux parfaits', val: save.stats.perfectLevels },
                    { label: 'Meilleure vague Arène', val: save.stats.bestWaveArena },
                    {
                      label: 'Temps de jeu',
                      val: `${Math.floor(save.stats.totalPlayTimeSec / 60)}m ${Math.round(save.stats.totalPlayTimeSec % 60)}s`,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
                    >
                      <div className="text-[11px] text-slate-400">{item.label}</div>
                      <div className="font-mono text-base font-bold text-slate-100">{item.val}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = unlockedAchSet.has(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition ${
                      unlocked
                        ? 'border-amber-400/40 bg-amber-500/10'
                        : 'border-white/10 bg-white/[0.02] opacity-60'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/30 text-xl">
                      {unlocked ? a.icon : <Award className="h-5 w-5 text-slate-500" />}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-100">{a.title}</div>
                      <div className="text-xs text-slate-400">{a.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
