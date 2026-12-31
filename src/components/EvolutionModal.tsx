import { useMemo, useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import {
  Check,
  Crosshair,
  Gauge,
  Heart,
  History,
  Lock,
  Shield,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { CHARACTER_BY_ID, CHARACTERS } from '../game/config';
import {
  checkEvolutionEligibility,
  createDefaultEvolution,
  EVOLUTION_TREES,
  getCharacterEvolutionState,
  getEffectiveCharacterStats,
  getStageImage,
  getStageVisualScale,
} from '../game/evolution';
import { evolveSlotCharacter, getActiveSaveSlot } from '../game/storage';
import type { CharacterId, EvolutionStage, SaveSlot } from '../game/types';

interface EvolutionModalProps {
  open: boolean;
  initialCharacter: CharacterId;
  activeSaveSlot: SaveSlot | null;
  onClose: () => void;
  onSelectCharacter?: (id: CharacterId) => void;
  onEvolved?: (characterId: CharacterId, newStage: EvolutionStage) => void;
}

const RISING_SPARKS = [
  { left: '18%', delay: '0s', size: 4 },
  { left: '34%', delay: '0.7s', size: 3 },
  { left: '52%', delay: '1.3s', size: 5 },
  { left: '68%', delay: '0.35s', size: 3 },
  { left: '82%', delay: '1.75s', size: 4 },
];

/** Dramatic full-body transparent character pedestal showcasing real mockup evolution art. */
function StagePedestal({
  characterId,
  stage,
  size = 'md',
  transforming = false,
  locked = false,
}: {
  characterId: CharacterId;
  stage: EvolutionStage;
  size?: 'sm' | 'md' | 'lg';
  transforming?: boolean;
  locked?: boolean;
}) {
  const hero = CHARACTER_BY_ID[characterId];
  const def = EVOLUTION_TREES[characterId].stages[stage - 1];
  const imgSrc = getStageImage(characterId, stage);
  const scaleFactor = getStageVisualScale(stage);

  if (size === 'sm') {
    return (
      <div className="relative w-14 h-14 flex items-end justify-center shrink-0">
        {stage >= 2 && (
          <div
            className="absolute inset-1 rounded-full blur-md opacity-60 pointer-events-none"
            style={{ background: def.auraColor }}
          />
        )}
        <img
          src={imgSrc}
          alt={`${hero.label} - ${def.title}`}
          referrerPolicy="no-referrer"
          className={`relative z-10 w-14 h-14 object-contain object-bottom drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)] transition-transform ${
            transforming ? 'scale-110' : ''
          }`}
          style={{ filter: stage === 3 ? 'brightness(1.1) contrast(1.06)' : undefined }}
        />
        <span
          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 z-20 px-1.5 py-[1px] rounded text-[9px] font-bold tracking-widest bg-slate-950 border shadow"
          style={{ color: def.badgeColor, borderColor: `${def.badgeColor}99` }}
        >
          {def.roman}
        </span>
      </div>
    );
  }

  const boxClass = size === 'lg' ? 'h-48 sm:h-56 w-full' : 'h-40 sm:h-48 w-full';
  const baseImgH = size === 'lg' ? 176 : 154;
  const imgHeightPx = Math.round(baseImgH * (size === 'lg' ? Math.max(0.86, scaleFactor) : scaleFactor));

  return (
    <div className={`relative flex items-end justify-center overflow-visible ${boxClass}`}>
      {/* Vertical volumetric light pillar behind evolved heroes */}
      {stage >= 2 && (
        <div
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full blur-2xl pointer-events-none"
          style={{
            width: stage === 3 ? '82%' : '62%',
            height: stage === 3 ? '92%' : '76%',
            background:
              stage === 3
                ? `radial-gradient(ellipse at bottom, rgba(253,224,71,0.52) 0%, ${def.auraColor} 45%, transparent 78%)`
                : `radial-gradient(ellipse at bottom, ${def.auraColor} 0%, transparent 72%)`,
          }}
        />
      )}

      {/* Counter-rotating radiant runic crest behind Stage III */}
      {stage === 3 && (
        <>
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 sm:w-44 sm:h-44 rounded-full border border-amber-300/45 border-dashed animate-spin pointer-events-none"
            style={{ animationDuration: '14s' }}
          />
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 sm:w-36 sm:h-36 rounded-full border pointer-events-none animate-spin"
            style={{
              borderColor: `${hero.accent}66`,
              borderTopColor: '#fef08a',
              animationDuration: '8s',
              animationDirection: 'reverse',
            }}
          />
        </>
      )}

      {/* Rising energy motes for Stage II & III */}
      {stage >= 2 && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {RISING_SPARKS.slice(0, stage === 3 ? 5 : 3).map((sp, i) => (
            <span
              key={i}
              className="absolute bottom-5 rounded-full animate-evo-rise"
              style={{
                left: sp.left,
                width: `${sp.size}px`,
                height: `${sp.size}px`,
                animationDelay: sp.delay,
                backgroundColor: stage === 3 && i % 2 === 0 ? '#fef08a' : hero.accent,
                boxShadow: `0 0 8px ${stage === 3 ? '#fde047' : hero.accent}`,
              }}
            />
          ))}
        </div>
      )}

      {/* Glowing elliptical pedestal base */}
      <div
        className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full pointer-events-none"
        style={{
          width: stage === 3 ? '80%' : stage === 2 ? '68%' : '54%',
          height: stage === 3 ? '18px' : '14px',
          background:
            stage === 3
              ? `radial-gradient(ellipse, rgba(254,240,138,0.8) 0%, ${hero.accent}66 48%, transparent 78%)`
              : stage === 2
                ? `radial-gradient(ellipse, ${hero.accent}77 0%, transparent 78%)`
                : 'radial-gradient(ellipse, rgba(148,163,184,0.38) 0%, transparent 78%)',
          boxShadow: stage === 3 ? '0 0 22px rgba(253,224,71,0.5)' : stage === 2 ? `0 0 14px ${hero.accent}44` : undefined,
        }}
      />
      <div
        className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border pointer-events-none"
        style={{
          width: stage === 3 ? '70%' : stage === 2 ? '58%' : '46%',
          height: '10px',
          borderColor: stage === 3 ? 'rgba(253,224,71,0.75)' : stage === 2 ? `${hero.accent}88` : 'rgba(148,163,184,0.3)',
        }}
      />

      {/* Full-body evolved hero artwork */}
      <img
        src={imgSrc}
        alt={`${hero.label} - ${def.title}`}
        referrerPolicy="no-referrer"
        className={`relative z-10 object-contain object-bottom mb-2.5 transition-all duration-300 select-none ${
          transforming
            ? 'animate-evo-reveal'
            : stage === 3
              ? 'animate-evo-float'
              : ''
        } ${locked ? 'brightness-80 saturate-75 opacity-85' : ''}`}
        style={{
          height: `${Math.min(imgHeightPx, size === 'lg' ? 168 : 148)}px`,
          maxWidth: '94%',
          filter: locked
            ? 'drop-shadow(0 6px 10px rgba(0,0,0,0.8))'
            : 'drop-shadow(0 8px 14px rgba(0,0,0,0.85))',
        }}
      />

      {/* Stage Roman numeral badge */}
      <span
        className="absolute -bottom-1 left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-[0.2em] bg-slate-950/95 border shadow-lg"
        style={{
          color: def.badgeColor,
          borderColor: `${def.badgeColor}aa`,
          boxShadow: stage === 3 ? '0 0 14px rgba(253,224,71,0.45)' : undefined,
        }}
      >
        STADE {def.roman}
      </span>
    </div>
  );
}

export function EvolutionModal({
  open,
  initialCharacter,
  activeSaveSlot,
  onClose,
  onSelectCharacter,
  onEvolved,
}: EvolutionModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(open, dialogRef);
  const [selectedId, setSelectedId] = useState<CharacterId>(initialCharacter);
  const [error, setError] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{
    id: CharacterId;
    fromStage: EvolutionStage;
    toStage: EvolutionStage;
  } | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const liveSlot = useMemo(() => activeSaveSlot ?? getActiveSaveSlot(), [activeSaveSlot, celebration]);
  const evolution = liveSlot?.evolution ?? createDefaultEvolution();

  if (!open) return null;

  const hero = CHARACTER_BY_ID[selectedId];
  const charState = getCharacterEvolutionState(evolution, selectedId);
  const elig = checkEvolutionEligibility(evolution, selectedId);
  const tree = EVOLUTION_TREES[selectedId];
  const currentStats = getEffectiveCharacterStats(selectedId, charState.stage);
  const nextStats = elig.nextStage ? getEffectiveCharacterStats(selectedId, elig.nextStage) : null;

  const handleEvolve = () => {
    setError(null);
    if (!liveSlot) {
      setError('Lance d’abord une partie sauvegardée pour débloquer et enregistrer tes évolutions.');
      return;
    }
    const res = evolveSlotCharacter(liveSlot.id, selectedId);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setCelebration({ id: selectedId, fromStage: res.fromStage, toStage: res.toStage });
    onEvolved?.(selectedId, res.toStage);
  };

  const recentHistory = [...(evolution.history ?? [])].reverse().slice(0, 8);

  return (
    <>
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-sm p-2 sm:p-4 animate-screen-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Évolution des personnages"
    >
      <div
        className="relative w-full max-w-5xl max-h-[93dvh] flex flex-col rounded-2xl bg-gradient-to-b from-[#0e1526] via-[#090e1c] to-[#050811] border border-amber-300/35 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-black/55 border-b border-amber-300/20 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-amber-200 flex items-center gap-2 truncate">
              <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
              <span>Évolution des Héros</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate">
              {liveSlot
                ? `Sauvegarde : ${liveSlot.name} · Apparence et puissance sauvegardées`
                : 'Aucune sauvegarde active — crée une partie pour faire évoluer tes héros'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/45 text-xs sm:text-sm font-bold text-amber-200 tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{evolution.shards} Éclat{evolution.shards > 1 ? 's' : ''}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’évolution"
              className="w-9 h-9 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-white/15 flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto slim-scroll p-3.5 sm:p-6 space-y-5">
          {/* 7 Heroes Strip using REAL evolved transparent artwork */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 slim-scroll">
            {CHARACTERS.map((h) => {
              const st = getCharacterEvolutionState(evolution, h.id);
              const eInfo = checkEvolutionEligibility(evolution, h.id);
              const active = h.id === selectedId;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(h.id);
                    setError(null);
                    onSelectCharacter?.(h.id);
                  }}
                  className={`relative flex flex-col items-center gap-1.5 px-2.5 py-2 rounded-xl border shrink-0 min-w-[82px] transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-b from-slate-800/95 to-slate-950/95 border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.3)] -translate-y-0.5'
                      : 'bg-black/40 border-white/10 hover:border-amber-200/40 opacity-80 hover:opacity-100'
                  }`}
                >
                  {eInfo.canEvolve && (
                    <span
                      className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse"
                      title="Évolution disponible"
                    />
                  )}
                  <StagePedestal
                    characterId={h.id}
                    stage={st.stage}
                    size="sm"
                    transforming={celebration?.id === h.id}
                  />
                  <span className="text-[10px] font-semibold text-slate-100 mt-1.5 truncate max-w-[74px]">
                    {h.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Dramatic 3-Stage Side-by-Side Evolution Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 items-stretch">
            {tree.stages.map((st) => {
              const unlocked = charState.stage >= st.stage;
              const isCurrent = charState.stage === st.stage;
              const isNext = elig.nextStage === st.stage;
              const stats = getEffectiveCharacterStats(selectedId, st.stage);
              const justRevealed = celebration?.id === selectedId && celebration.toStage === st.stage;

              return (
                <div
                  key={st.stage}
                  className={`relative rounded-2xl p-4 border flex flex-col items-center text-center gap-3 overflow-hidden transition-all ${
                    justRevealed
                      ? 'bg-gradient-to-b from-amber-500/25 via-slate-900 to-slate-950 border-amber-300 shadow-[0_0_42px_rgba(251,191,36,0.45)]'
                      : isCurrent
                        ? st.stage === 3
                          ? 'bg-gradient-to-b from-amber-950/45 via-[#0f172a] to-[#060913] border-amber-300/90 shadow-[0_0_32px_rgba(253,224,71,0.22)]'
                          : 'bg-gradient-to-b from-slate-800/90 via-[#0e1629] to-[#060913] border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                        : unlocked
                          ? 'bg-gradient-to-b from-slate-900/75 to-[#060913] border-emerald-400/35'
                          : isNext
                            ? 'bg-gradient-to-b from-slate-900/85 to-[#060913] border-sky-400/45'
                            : 'bg-black/50 border-white/10'
                  }`}
                >
                  {/* Subtle accent glow in upper corner */}
                  <div
                    className="absolute -top-14 left-1/2 -translate-x-1/2 w-48 h-28 rounded-full blur-3xl opacity-30 pointer-events-none"
                    style={{ backgroundColor: st.stage === 3 ? '#fde047' : hero.accent }}
                  />

                  <div className="relative z-10 flex items-center justify-between w-full text-[10px] font-bold uppercase tracking-wider">
                    <span style={{ color: st.badgeColor }}>{st.subtitle}</span>
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Check className="w-3 h-3" /> Actuel
                      </span>
                    ) : unlocked ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Check className="w-3 h-3" /> Acquis
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Lock className="w-3 h-3" /> Verrouillé
                      </span>
                    )}
                  </div>

                  {/* Real transparent evolution sprite on glowing pedestal */}
                  <StagePedestal
                    characterId={selectedId}
                    stage={st.stage}
                    size={st.stage === 3 ? 'lg' : 'md'}
                    transforming={justRevealed}
                    locked={!unlocked}
                  />

                  <div className="relative z-10 mt-1">
                    <h3 className="font-display text-base sm:text-lg font-bold text-white">
                      {st.title}
                    </h3>
                    <div className="text-[11px] font-semibold mt-0.5" style={{ color: hero.accent }}>
                      {st.passiveName}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-snug">{st.passiveDesc}</p>
                  </div>

                  <div className="relative z-10 w-full rounded-xl bg-black/50 border border-white/10 p-2.5 text-[11px] space-y-1.5 text-left tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-slate-400"><Heart className="w-3 h-3 text-rose-400" /> Vie max</span>
                      <span className="font-bold text-white">{stats.maxHp} PV</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-slate-400"><Gauge className="w-3 h-3 text-sky-400" /> Vitesse</span>
                      <span className="font-bold text-white">{Math.round(stats.speedMult * 100)}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-slate-400"><Crosshair className="w-3 h-3 text-amber-300" /> Tir</span>
                      <span className="font-bold text-white">{stats.fireCooldown.toFixed(2)}s</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-slate-400"><Shield className="w-3 h-3 text-cyan-300" /> Bouclier</span>
                      <span className="font-bold text-white">{stats.shieldRecharge.toFixed(1)}s</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-slate-400"><Sun className="w-3 h-3 text-yellow-300" /> Torche</span>
                      <span className="font-bold text-white">
                        {stats.lightBonus === 0
                          ? 'Standard'
                          : stats.lightBonus < 25
                            ? 'Renforcée'
                            : stats.lightBonus < 55
                              ? 'Étendue'
                              : 'Rayonnante'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-slate-400"><Zap className="w-3 h-3 text-emerald-300" /> Pouvoir</span>
                      <span className="font-bold text-white">{stats.abilityCooldown.toFixed(1)}s</span>
                    </div>
                  </div>

                  <div className="relative z-10 text-[11px] text-amber-200/95 mt-auto pt-1 font-medium">
                    {st.abilityUpgradeNote}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Requirements & Action Footer */}
          <div className="rounded-2xl bg-black/55 border border-amber-300/25 p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-white">
                  {elig.isMaxStage
                    ? `${hero.label} a atteint sa forme légendaire !`
                    : `Prochaine évolution : ${tree.stages[(elig.nextStage ?? 2) - 1].title}`}
                </div>
                <div className="text-xs text-slate-400 tabular-nums">
                  {charState.xp} XP · {charState.levelsCompleted} niv. · {charState.bossesDefeated} boss
                </div>
              </div>

              {!elig.isMaxStage && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className={`px-3 py-2 rounded-lg border flex items-center justify-between ${elig.shardsMet ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200' : 'bg-slate-900/70 border-white/10 text-slate-300'}`}>
                    <span>Éclats d’évolution</span>
                    <span className="font-bold">{elig.shardsHave}/{elig.shardsNeed}</span>
                  </div>
                  <div className={`px-3 py-2 rounded-lg border flex items-center justify-between ${elig.milestoneMet ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-200' : 'bg-slate-900/70 border-white/10 text-slate-300'}`}>
                    <span>Maîtrise (au choix)</span>
                    <span className="font-bold">
                      {elig.xpHave}/{elig.xpNeed} XP ou {elig.levelsHave}/{elig.levelsNeed} niv.
                      {elig.bossesNeed > 0 ? ` ou ${elig.bossesHave}/${elig.bossesNeed} boss` : ''}
                    </span>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-400">
                Gagne des Éclats en terminant des niveaux (+1 à +3), des clés (+1), des boss (+4), des chapitres (+8) ou tous les 5 ennemis vaincus.
              </p>
              {nextStats && (
                <p className="text-[11px] text-emerald-300 font-medium">
                  Transformation : Vitesse {Math.round(currentStats.speedMult * 100)}% → {Math.round(nextStats.speedMult * 100)}%
                  {nextStats.maxHp > currentStats.maxHp ? ' · +1 PV max' : ''}
                  {nextStats.lightBonus > currentStats.lightBonus ? ' · Torche améliorée' : ''}
                </p>
              )}
              {error && <p className="text-xs text-rose-300 font-medium">{error}</p>}
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 min-w-[210px]">
              <button
                type="button"
                disabled={!elig.canEvolve || elig.isMaxStage}
                onClick={handleEvolve}
                className={`min-h-[50px] px-5 rounded-xl font-display text-sm font-bold tracking-wider inline-flex items-center justify-center gap-2 transition-all ${
                  elig.canEvolve && !elig.isMaxStage
                    ? 'bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] text-[#140a02] shadow-[0_5px_0_#78350f,0_14px_28px_rgba(245,158,11,0.45)] hover:brightness-110 active:translate-y-[2px] cursor-pointer'
                    : 'bg-slate-800/70 text-slate-500 border border-white/10 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                <span>{elig.isMaxStage ? 'STADE MAX' : `ÉVOLUER (${elig.shardsNeed})`}</span>
              </button>

              {recentHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className="min-h-[36px] px-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-white/10 text-xs text-slate-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-amber-300" />
                  <span>{showHistory ? 'Masquer l’historique' : `Historique (${recentHistory.length})`}</span>
                </button>
              )}
            </div>
          </div>

          {showHistory && recentHistory.length > 0 && (
            <div className="rounded-xl bg-black/45 border border-white/10 p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Historique des évolutions
              </div>
              {recentHistory.map((h, idx) => (
                <div key={`${h.timestamp}-${idx}`} className="flex items-center justify-between gap-2 text-xs text-slate-300 border-b border-white/5 last:border-0 py-1">
                  <span>
                    <strong className="text-white">{CHARACTER_BY_ID[h.characterId].label}</strong> · Stade {h.fromStage} → Stade {h.toStage}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    Niv. {h.level} · {new Date(h.timestamp).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Cinematic full-screen Evolution Transformation Celebration (rendered outside transformed modal to avoid clipping) */}
    {celebration && (() => {
      const cHero = CHARACTER_BY_ID[celebration.id];
      const cDef = EVOLUTION_TREES[celebration.id].stages[celebration.toStage - 1];
      const cStats = getEffectiveCharacterStats(celebration.id, celebration.toStage);
      const pStats = getEffectiveCharacterStats(celebration.id, celebration.fromStage);
      return (
        <div
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center p-5 sm:p-8 text-center overflow-y-auto"
          style={{
            background: `radial-gradient(circle at 50% 42%, #131e33 0%, #070b15 55%, #04070e 100%)`,
          }}
          onClick={() => setCelebration(null)}
        >
          {/* Initial blinding light flash */}
          <div className="pointer-events-none fixed inset-0 bg-amber-100 animate-evo-flash" />

          {/* Expanding double shockwave rings */}
          <div
            className="pointer-events-none fixed w-56 h-56 rounded-full border-4 animate-evo-shockwave"
            style={{ borderColor: '#fef08a' }}
          />
          <div
            className="pointer-events-none fixed w-48 h-48 rounded-full border-2 animate-evo-shockwave"
            style={{ borderColor: cHero.accent, animationDelay: '120ms' }}
          />

          <div
            className="relative z-10 flex flex-col items-center gap-4 sm:gap-5 max-w-lg w-full my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="text-xs sm:text-sm font-bold uppercase tracking-[0.3em]"
              style={{ color: celebration.toStage === 3 ? '#fde047' : cHero.accent }}
            >
              Évolution accomplie
            </div>

            {/* Before -> After crisp showcase */}
            <div className="relative flex items-end justify-center gap-5 sm:gap-8 py-3 px-4 w-full">
              <div className="flex flex-col items-center opacity-75">
                <div className="relative h-24 sm:h-28 w-24 sm:w-28 flex items-end justify-center rounded-2xl bg-slate-900/80 border border-white/15 p-2 shadow-lg">
                  <img
                    src={getStageImage(celebration.id, celebration.fromStage)}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain object-bottom"
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-300 mt-1.5">
                  Stade {celebration.fromStage === 2 ? 'II' : 'I'}
                </span>
              </div>

              <span className="text-amber-300 font-display text-2xl sm:text-3xl mb-12 animate-pulse shrink-0">→</span>

              <div className="flex flex-col items-center">
                <div
                  className="relative h-44 sm:h-52 w-40 sm:w-48 flex items-end justify-center rounded-2xl border p-3 shadow-2xl"
                  style={{
                    background: `radial-gradient(ellipse at bottom, ${cDef.auraColor} 0%, rgba(11,17,32,0.92) 70%)`,
                    borderColor: celebration.toStage === 3 ? 'rgba(253,224,71,0.7)' : `${cHero.accent}88`,
                    boxShadow: celebration.toStage === 3
                      ? '0 0 38px rgba(253,224,71,0.28), 0 18px 40px rgba(0,0,0,0.85)'
                      : `0 0 30px ${cDef.auraColor}, 0 18px 40px rgba(0,0,0,0.85)`,
                  }}
                >
                  <img
                    src={getStageImage(celebration.id, celebration.toStage)}
                    alt={`${cHero.label} - ${cDef.title}`}
                    referrerPolicy="no-referrer"
                    className="relative z-10 h-full w-full object-contain object-bottom animate-evo-reveal"
                    style={{
                      filter: 'drop-shadow(0 8px 14px rgba(0,0,0,0.8))',
                    }}
                  />
                </div>
                <span
                  className="text-[11px] font-bold uppercase tracking-widest mt-1.5"
                  style={{ color: cDef.badgeColor }}
                >
                  Stade {cDef.roman}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display text-2xl sm:text-4xl font-bold bg-gradient-to-b from-amber-100 via-amber-300 to-amber-500 bg-clip-text text-transparent">
                {cDef.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-200 max-w-md mx-auto leading-relaxed">
                <strong className="text-amber-200">{cDef.passiveName}</strong> — {cDef.passiveDesc}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs tabular-nums">
              <span className="px-3 py-1 rounded-lg bg-white/10 border border-amber-300/35 text-amber-200 font-semibold">
                Vitesse {Math.round(pStats.speedMult * 100)}% → {Math.round(cStats.speedMult * 100)}%
              </span>
              {cStats.maxHp > pStats.maxHp && (
                <span className="px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/45 text-rose-200 font-semibold">
                  +{cStats.maxHp - pStats.maxHp} PV max
                </span>
              )}
              <span className="px-3 py-1 rounded-lg bg-sky-500/20 border border-sky-400/45 text-sky-200 font-semibold">
                Pouvoir prêt en {cStats.abilityCooldown.toFixed(1)} s
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCelebration(null)}
              className="mt-1 min-h-[48px] px-10 rounded-xl font-display font-bold text-sm tracking-wider bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] text-[#140a02] shadow-[0_5px_0_#78350f,0_14px_30px_rgba(245,158,11,0.5)] hover:brightness-110 cursor-pointer"
            >
              CONTINUER
            </button>
          </div>
        </div>
      );
    })()}
    </>
  );
}
