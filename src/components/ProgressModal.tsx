import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import { Award, BookOpen, CheckCircle2, Crown, Lock, Play, RotateCcw, Shield, Star, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { CHARACTER_BY_ID, DIFFICULTIES, DIFFICULTY_BY_ID } from '../game/config';
import { getHeroCampaign } from '../game/heroCampaigns';
import {
  CAMPAIGN_LEVELS,
  getChapterProgress,
  getChaptersForCharacter,
  getChapterUnlockRequirement,
  getLevelsForChapter,
  isChapterComplete,
} from '../game/levels';
import { getHighestUnlockedLevel, getSaveSlotForCharacter, levelKey, loadSave } from '../game/storage';
import type { ChapterId, CharacterId, DifficultyId, GameModeId, LevelPacingPhase } from '../game/types';

const GAME_MODES: Array<{ id: GameModeId; label: string }> = [
  { id: 'classic', label: 'Classique' },
  { id: 'echo', label: 'Écho · Nuit' },
  { id: 'timed', label: 'Chrono' },
  { id: 'arena', label: 'Arène' },
];

const PHASE_ACCENTS: Record<LevelPacingPhase, string> = {
  discovery: 'text-sky-300',
  adaptation: 'text-cyan-300',
  mastery: 'text-emerald-300',
  tension: 'text-amber-300',
  challenge: 'text-orange-300',
  breathing: 'text-teal-300',
  boss: 'text-rose-300',
  renewal: 'text-violet-300',
};

interface ProgressModalProps {
  open: boolean;
  character?: CharacterId;
  currentDifficulty: DifficultyId;
  unlockAllLevels: boolean;
  onClose: () => void;
  onSelectLevel: (difficulty: DifficultyId, level: number) => void;
}

type LevelFilterId = 'all' | 'missing_stars' | 'boss';

export const ProgressModal: React.FC<ProgressModalProps> = ({
  open,
  character = 'Sorcier',
  currentDifficulty,
  unlockAllLevels,
  onClose,
  onSelectLevel,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(open, dialogRef);
  const [tab, setTab] = useState<'levels' | 'chronicles' | 'stats' | 'achievements'>('levels');
  const [diff, setDiff] = useState<DifficultyId>(currentDifficulty);
  const [selectedChapterId, setSelectedChapterId] = useState<ChapterId>('stone');
  const [levelFilter, setLevelFilter] = useState<LevelFilterId>('all');

  useEffect(() => {
    if (open) {
      setDiff(currentDifficulty);
      setLevelFilter('all');
    }
  }, [open, currentDifficulty]);

  const save = useMemo(() => loadSave(), [open]);
  const activeSlot = useMemo(() => (open ? getSaveSlotForCharacter(character) : null), [open, character]);
  const hero = CHARACTER_BY_ID[character];
  const heroCampaign = getHeroCampaign(character);
  const heroChapters = useMemo(() => getChaptersForCharacter(character), [character]);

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
  const selectedChapter = heroChapters.find((c) => c.id === selectedChapterId) ?? heroChapters[0];
  const chapterLevels = getLevelsForChapter(selectedChapter.id, character);
  const chapterStats = getChapterProgress(save.levels, diff, selectedChapter);
  const chapterUnlocked = unlockAllLevels || highestUnlocked >= selectedChapter.startLevel;
  const chapterCompleted = isChapterComplete(save.levels, diff, selectedChapter);
  const chapterUnlockText = getChapterUnlockRequirement(selectedChapter);

  const quickLaunchLevel = (() => {
    if (!chapterUnlocked) return null;
    const firstUnfinished = chapterLevels.find((m) => {
      const rec = save.levels[levelKey(diff, m.level)];
      return !rec?.completed && m.level <= highestUnlocked;
    });
    if (firstUnfinished) return firstUnfinished.level;
    return selectedChapter.startLevel;
  })();

  const missingStarsCount = chapterLevels.filter((m) => (save.levels[levelKey(diff, m.level)]?.stars ?? 0) < 3).length;
  const bossCount = chapterLevels.filter((m) => m.isBossLevel).length;

  const filteredLevels = chapterLevels.filter((meta) => {
    if (levelFilter === 'boss') return meta.isBossLevel;
    if (levelFilter === 'missing_stars') return (save.levels[levelKey(diff, meta.level)]?.stars ?? 0) < 3;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm animate-screen-fade pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
      role="dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-label="Progression et chapitres"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/75 bg-[#0d1322] text-slate-100 shadow-2xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={hero.image}
              alt={hero.label}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover object-top ring-1 shrink-0"
              style={{ borderColor: hero.accent }}
            />
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold tracking-wide text-white sm:text-xl truncate">
                {heroCampaign.sagaTitle}
              </h2>
              <p className="text-xs text-slate-400 tabular-nums truncate">
                {hero.label} · {heroCampaign.realmName} · {completedCountForDiff}/{CAMPAIGN_LEVELS.length} niveaux ({diffLabel}) · {totalStars} ★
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

        {/* Segmented tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 px-4 py-2.5 sm:px-6 overflow-x-auto">
          {[
            { id: 'levels', label: `Chapitres (${heroChapters.length})` },
            { id: 'chronicles', label: 'Chroniques' },
            { id: 'stats', label: 'Records & Stats' },
            { id: 'achievements', label: `Succès (${save.achievements.length}/${ACHIEVEMENTS.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'levels' | 'chronicles' | 'stats' | 'achievements')}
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
          {tab === 'chronicles' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-4 space-y-1.5">
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-amber-300">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Prologue · {heroCampaign.realmName}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{heroCampaign.sagaTitle}</h3>
                <p className="text-xs sm:text-sm italic text-slate-200/90 leading-relaxed">
                  « {heroCampaign.prologue} »
                </p>
              </div>

              <div className="space-y-3">
                {heroChapters.map((ch) => {
                  const unlocked = unlockAllLevels || highestUnlocked >= ch.startLevel;
                  const completed = isChapterComplete(save.levels, diff, ch);
                  return (
                    <article
                      key={ch.id}
                      className={`rounded-xl border p-4 space-y-2 transition ${
                        unlocked
                          ? 'border-slate-700/80 bg-slate-900/70'
                          : 'border-slate-800/70 bg-slate-950/45 opacity-65'
                      }`}
                      style={{ borderLeftWidth: '4px', borderLeftColor: unlocked ? ch.accent : '#334155' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="text-[11px] font-bold uppercase tracking-wider shrink-0"
                            style={{ color: unlocked ? ch.accent : '#64748b' }}
                          >
                            Chapitre {ch.number}
                          </span>
                          <h4 className="font-display text-base font-bold text-white truncate">
                            {ch.name}
                          </h4>
                        </div>
                        {completed ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 shrink-0">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Accompli
                          </span>
                        ) : unlocked ? (
                          <span className="text-[11px] font-medium text-amber-200 shrink-0">En cours</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 shrink-0">
                            <Lock className="h-3 w-3" />
                            Verrouillé
                          </span>
                        )}
                      </div>

                      {unlocked ? (
                        <>
                          {ch.narrative && (
                            <p className="text-xs sm:text-sm italic text-slate-200/95 leading-relaxed">
                              « {ch.narrative} »
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-white/[0.06]">
                            <span>{ch.questSummary ?? ch.mechanicSummary}</span>
                            <span className="inline-flex items-center gap-1 font-semibold" style={{ color: ch.accent }}>
                              <Crown className="h-3 w-3" />
                              {ch.bossName}
                            </span>
                          </div>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          {getChapterUnlockRequirement(ch) ?? `Atteins le niveau ${ch.startLevel} pour débloquer ce récit.`}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'levels' && (
            <div className="space-y-5">
              {/* Difficulty selector + summary */}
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
                  {completedCountForDiff}/{CAMPAIGN_LEVELS.length} niveaux · Profondeurs infinies au-delà du niv. 30
                </div>
              </div>

              {/* 5 Hero Chapter Selector Strip */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {heroChapters.map((ch) => {
                  const prog = getChapterProgress(save.levels, diff, ch);
                  const unlocked = unlockAllLevels || highestUnlocked >= ch.startLevel;
                  const done = isChapterComplete(save.levels, diff, ch);
                  const isSelected = ch.id === selectedChapter.id;

                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setSelectedChapterId(ch.id)}
                      className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800/85 border-slate-400/70 shadow-lg'
                          : unlocked
                            ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-800/50'
                            : 'bg-slate-950/50 border-slate-800/60 opacity-65 hover:opacity-85'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className="text-[11px] font-bold uppercase tracking-wider"
                          style={{ color: unlocked ? ch.accent : '#64748b' }}
                        >
                          Ch. {ch.number}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        ) : unlocked ? (
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {prog.completed}/{prog.total}
                          </span>
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs font-semibold text-white leading-tight truncate">
                        {ch.name}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${(prog.completed / prog.total) * 100}%`,
                            backgroundColor: ch.accent,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Chapter Banner with Quick-Launch */}
              <div
                className="rounded-xl border border-slate-800 bg-slate-900/75 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                style={{ borderLeftWidth: '4px', borderLeftColor: selectedChapter.accent }}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-white">
                      Chapitre {selectedChapter.number} — {selectedChapter.name}
                    </h3>
                    {chapterCompleted && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Terminé
                      </span>
                    )}
                  </div>
                  {selectedChapter.narrative && (
                    <p className="text-xs italic text-slate-200/90 leading-relaxed">
                      « {selectedChapter.narrative} »
                    </p>
                  )}
                  <p className="text-xs text-slate-400">
                    {selectedChapter.questSummary ?? selectedChapter.mechanicSummary}
                  </p>
                  {!chapterUnlocked && chapterUnlockText && (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      {chapterUnlockText}
                    </p>
                  )}
                </div>
                <div className="shrink-0 flex flex-col items-start sm:items-end gap-2 text-xs tabular-nums">
                  <div className="space-y-0.5 text-left sm:text-right">
                    <div className="inline-flex items-center gap-1 font-semibold" style={{ color: selectedChapter.accent }}>
                      <Crown className="h-3.5 w-3.5" />
                      <span>{selectedChapter.bossName}</span>
                    </div>
                    <div className="text-slate-400">
                      {selectedChapter.rewardTitle} (+{selectedChapter.rewardBonusScore} pts) · {chapterStats.stars}/{chapterStats.maxStars} ★
                    </div>
                  </div>
                  {quickLaunchLevel !== null ? (
                    <button
                      type="button"
                      onClick={() => onSelectLevel(diff, quickLaunchLevel)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-lg text-xs font-bold text-slate-950 transition hover:brightness-110 active:scale-[0.98] cursor-pointer whitespace-nowrap shadow-md"
                      style={{ backgroundColor: selectedChapter.accent }}
                    >
                      <Play className="h-3.5 w-3.5 fill-slate-950 shrink-0" />
                      <span>
                        {chapterCompleted ? 'Rejouer le chapitre' : 'Continuer le chapitre'}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg border border-slate-700/80 bg-slate-950/60 text-xs font-medium text-slate-500">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      Chapitre verrouillé
                    </span>
                  )}
                </div>
              </div>

              {/* Filter bar: Tous / À 3 étoiles / Boss */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-950/75 p-1 ring-1 ring-slate-800">
                  {[
                    { id: 'all' as LevelFilterId, label: `Tous (${chapterLevels.length})` },
                    { id: 'missing_stars' as LevelFilterId, label: `À 3 étoiles (${missingStarsCount})` },
                    { id: 'boss' as LevelFilterId, label: `Boss (${bossCount})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLevelFilter(f.id)}
                      className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                        levelFilter === f.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {filteredLevels.length} {filteredLevels.length > 1 ? 'niveaux affichés' : 'niveau affiché'}
                </span>
              </div>

              {/* Levels grid inside selected chapter */}
              {filteredLevels.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 py-8 px-4 text-center space-y-2.5">
                  <p className="text-sm font-medium text-slate-200">
                    {levelFilter === 'missing_stars'
                      ? 'Bravo ! Tous les niveaux de ce chapitre ont déjà 3 étoiles.'
                      : 'Aucun niveau ne correspond à ce filtre dans ce chapitre.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setLevelFilter('all')}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    Afficher tous les niveaux
                  </button>
                </div>
              ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLevels.map((meta) => {
                  const lvl = meta.level;
                  const record = save.levels[levelKey(diff, lvl)];
                  const completed = Boolean(record?.completed);
                  const unlocked = completed || lvl <= highestUnlocked;
                  const isCurrent = activeSlot?.difficulty === diff && activeSlot.currentLevel === lvl && unlocked;
                  const stars = record?.stars ?? 0;
                  const plays = record?.plays ?? 0;
                  const unlockCond = lvl > 1 ? `Termine le niveau ${lvl - 1}` : 'Toujours ouvert';

                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onSelectLevel(diff, lvl)}
                      className={`group flex flex-col justify-between gap-2.5 rounded-xl border p-4 text-left transition ${
                        unlocked
                          ? completed
                            ? 'border-emerald-500/35 bg-emerald-500/[0.06] hover:bg-emerald-500/[0.12] cursor-pointer active:scale-[0.99]'
                            : isCurrent
                              ? 'border-amber-400/70 bg-amber-500/[0.08] hover:bg-amber-500/[0.14] cursor-pointer active:scale-[0.99]'
                              : 'border-slate-700/80 bg-slate-900/70 hover:bg-slate-800/80 cursor-pointer active:scale-[0.99]'
                          : 'cursor-not-allowed border-slate-800/80 bg-slate-950/50 opacity-55'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
                            <span className="font-medium text-slate-400">Niveau {lvl}</span>
                            <span className="text-slate-600">·</span>
                            <span className={`font-semibold ${PHASE_ACCENTS[meta.phase]}`}>
                              {meta.phaseLabel}
                            </span>
                          </div>
                          <div className="mt-0.5 text-sm font-semibold text-white truncate flex items-center gap-1.5">
                            {meta.isBossLevel && <Shield className="h-3.5 w-3.5 text-rose-400 shrink-0" />}
                            <span className="truncate">{meta.name}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400 truncate">
                            {meta.objectiveLabel}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold shrink-0">
                          {completed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : unlocked ? (
                            <Play className="h-3.5 w-3.5 text-amber-300" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-slate-500" />
                          )}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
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
                        <div className="flex items-center gap-1.5 text-xs text-slate-300 tabular-nums">
                          <span className="font-semibold text-amber-200">
                            {record?.bestScore ? `${record.bestScore} pts` : '—'}
                          </span>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-slate-400">
                            {plays} {plays > 1 ? 'essais' : 'essai'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                        {unlocked ? (
                          <>
                            <span>
                              {record?.bestTimeSec != null
                                ? `Record : ${Math.round(record.bestTimeSec)}s`
                                : meta.bonusGoalLabel}
                            </span>
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-300 group-hover:text-amber-200 shrink-0">
                              {completed ? <RotateCcw className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                              {completed ? 'Rejouer' : isCurrent ? 'Reprendre' : 'Jouer'}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-500">{unlockCond}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              )}

              <p className="text-[11px] text-slate-500">
                Rejouer un niveau débloqué ne fait jamais régresser ta sauvegarde active et ne remplace jamais un meilleur record.
              </p>
            </div>
          )}

          {tab === 'stats' && (() => {
            const earnedTitles = new Set(save.stats.earnedChapterTitles ?? []);
            const dailyCount = (save.stats.dailyCompletedDates ?? []).length;
            const totalMins = Math.floor(save.stats.totalPlayTimeSec / 60);
            const totalHours = Math.floor(totalMins / 60);
            const formattedPlayTime = totalHours > 0
              ? `${totalHours}h ${String(totalMins % 60).padStart(2, '0')}m`
              : `${totalMins}m ${Math.round(save.stats.totalPlayTimeSec % 60)}s`;

            return (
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
                    Séries & Défis
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {[
                      { label: 'Série de victoires', val: save.stats.currentStreak ?? 0 },
                      { label: 'Meilleure série', val: save.stats.bestStreak ?? 0 },
                      { label: 'Série sans dégât', val: save.stats.noDamageStreak ?? 0 },
                      { label: 'Record sans dégât', val: save.stats.bestNoDamageStreak ?? 0 },
                      { label: 'Défis du jour', val: dailyCount },
                      { label: 'Temps de jeu', val: formattedPlayTime },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className="rounded-xl border border-amber-400/20 bg-amber-500/[0.04] px-3.5 py-2.5"
                      >
                        <div className="text-xs text-slate-400">{item.label}</div>
                        <div className="font-mono text-base font-bold text-amber-100 tabular-nums">{item.val}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-2.5 text-xs font-semibold text-slate-400">
                    Titres de chapitre ({earnedTitles.size}/{heroChapters.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {heroChapters.map((ch) => {
                      const unlocked = earnedTitles.has(ch.rewardTitle);
                      return (
                        <div
                          key={ch.id}
                          className={`rounded-xl border p-3 transition ${
                            unlocked
                              ? 'border-amber-400/40 bg-slate-900/75'
                              : 'border-slate-800/80 bg-slate-950/50 opacity-55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: unlocked ? ch.accent : '#64748b' }}
                            >
                              Ch. {ch.number}
                            </span>
                            {unlocked ? (
                              <Crown className="h-3.5 w-3.5 shrink-0" style={{ color: ch.accent }} />
                            ) : (
                              <Lock className="h-3 w-3 text-slate-600 shrink-0" />
                            )}
                          </div>
                          <div className={`mt-1 text-xs font-semibold truncate ${unlocked ? 'text-white' : 'text-slate-500'}`}>
                            {unlocked ? ch.rewardTitle : 'Verrouillé'}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">{ch.name}</div>
                        </div>
                      );
                    })}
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
            );
          })()}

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
