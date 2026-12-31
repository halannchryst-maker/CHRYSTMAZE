import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Lock, Play, RotateCcw, Star, Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { DIFFICULTIES, DIFFICULTY_BY_ID } from '../game/config';
import { CAMPAIGN_LEVELS } from '../game/levels';
import { getActiveSaveSlot, getHighestUnlockedLevel, levelKey, loadSave } from '../game/storage';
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
  const activeSlot = useMemo(() => (open ? getActiveSaveSlot() : null), [open]);

  if (!open) return null;

  const highestUnlocked = unlockAllLevels
    ? CAMPAIGN_LEVELS.length
    : getHighestUnlockedLevel(save, diff);
  const unlockedAchSet = new Set(save.achievements);
  const totalStars = Object.values(save.levels).reduce((acc, l) => acc + l.stars, 0);
  const completedCountForDiff = CAMPAIGN_LEVELS.filter(
    (meta) => save.levels[levelKey(diff, meta.level)]?.completed,
  ).length;
  const diffLabel = DIFFICULTY_BY_ID[diff].label;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm animate-screen-fade"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Progression et records"
    >
      <div className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/75 bg-[#0d1322] text-slate-100 shadow-2xl animate-modal-in">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <Trophy className="h-5 w-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-wide text-white sm:text-xl truncate">
                Progression & Records
              </h2>
              <p className="text-xs text-slate-400 tabular-nums truncate">
                {activeSlot
                  ? `Sauvegarde active : ${activeSlot.name} · ${totalStars} étoiles au total`
                  : `${totalStars} étoiles au total · Records indépendants des sauvegardes`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la progression"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean segmented tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 px-4 py-2.5 sm:px-6 overflow-x-auto">
          {[
            { id: 'levels', label: 'Carte des niveaux' },
            { id: 'stats', label: 'Records & Stats' },
            { id: 'achievements', label: `Succès (${save.achievements.length}/${ACHIEVEMENTS.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'levels' | 'stats' | 'achievements')}
              className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto slim-scroll p-4 sm:p-6">
          {tab === 'levels' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1 rounded-lg bg-slate-950/70 p-1 ring-1 ring-slate-800 w-fit">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDiff(d.id)}
                      className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                        diff === d.id
                          ? 'bg-slate-100 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  {completedCountForDiff}/{CAMPAIGN_LEVELS.length} niveaux terminés en {diffLabel}
                  <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
                  Rejouer un niveau conserve toujours ta sauvegarde
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CAMPAIGN_LEVELS.map((meta) => {
                  const lvl = meta.level;
                  const record = save.levels[levelKey(diff, lvl)];
                  const completed = Boolean(record?.completed);
                  const unlocked = completed || lvl <= highestUnlocked;
                  const stars = record?.stars ?? 0;
                  const plays = record?.plays ?? 0;

                  const statusLabel = completed
                    ? 'Terminé'
                    : unlocked
                      ? 'Débloqué'
                      : 'Verrouillé';

                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectLevel(diff, lvl)}
                      className={`group flex flex-col justify-between gap-3 rounded-xl border p-4 text-left transition ${
                        unlocked
                          ? completed
                            ? 'border-emerald-500/35 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.12] cursor-pointer active:scale-[0.99]'
                            : 'border-amber-400/40 bg-slate-900/70 hover:bg-slate-800/80 cursor-pointer active:scale-[0.99]'
                          : 'cursor-not-allowed border-slate-800/80 bg-slate-950/50 opacity-55'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-400 tabular-nums">
                            Niveau {lvl} · {diffLabel}
                          </div>
                          <div className="mt-0.5 text-sm font-semibold text-white truncate">
                            {meta.name}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold shrink-0">
                          {completed ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              <span className="text-emerald-300">{statusLabel}</span>
                            </>
                          ) : unlocked ? (
                            <>
                              <Play className="h-3.5 w-3.5 text-amber-300" />
                              <span className="text-amber-200">{statusLabel}</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5 text-slate-500" />
                              <span className="text-slate-500">{statusLabel}</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                        <div className="flex items-center gap-0.5" aria-label={`${stars} étoiles sur 3`}>
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-3.5 w-3.5 ${
                                s <= stars ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-300 tabular-nums">
                          <span className="font-semibold text-amber-200">
                            {record?.bestScore ? `${record.bestScore} pts` : '—'}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-400">
                            {plays} {plays > 1 ? 'essais' : 'essai'}
                          </span>
                        </div>
                      </div>

                      {unlocked && (
                        <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                          <span>
                            {record?.bestTimeSec != null
                              ? `Meilleur temps : ${Math.round(record.bestTimeSec)}s`
                              : 'Aucun record enregistré'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-300 group-hover:text-amber-200">
                            {completed ? <RotateCcw className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            {completed ? 'Rejouer' : 'Jouer'}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2.5 text-xs font-semibold text-slate-400">
                  Records globaux par mode
                </h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {GAME_MODES.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-center"
                    >
                      <div className="text-xs text-slate-400">{m.label}</div>
                      <div className="mt-1 font-mono text-lg font-bold text-amber-200 tabular-nums">
                        {save.bestScores[m.id] ?? 0}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-xs font-semibold text-slate-400">
                  Statistiques cumulées
                </h3>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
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
                      className="rounded-xl border border-slate-800 bg-slate-900/50 px-3.5 py-2.5"
                    >
                      <div className="text-xs text-slate-400">{item.label}</div>
                      <div className="font-mono text-base font-bold text-slate-100 tabular-nums">{item.val}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = unlockedAchSet.has(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 transition ${
                      unlocked
                        ? 'border-amber-400/35 bg-amber-500/[0.08]'
                        : 'border-slate-800 bg-slate-950/40 opacity-60'
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/30 text-xl">
                      {unlocked ? a.icon : <Award className="h-5 w-5 text-slate-500" />}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-100">{a.title}</div>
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
