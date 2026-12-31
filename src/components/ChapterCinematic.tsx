import { useEffect, useMemo } from 'react';
import { Crown, Play, Sparkles } from 'lucide-react';
import { BOSS_VARIANT_COLORS } from '../game/levels';
import type { ChapterId, HudSnapshot } from '../game/types';

interface ChapterCinematicProps {
  chapterBanner: HudSnapshot['chapterBanner'];
  bossArrival: HudSnapshot['bossArrival'];
  reducedMotion: boolean;
  onDismissChapter: () => void;
  onDismissBoss: () => void;
}

const BIOME_GRADIENTS: Record<ChapterId, string> = {
  stone:
    'radial-gradient(circle at 50% 42%, rgba(245,158,11,0.22) 0%, rgba(24,18,12,0.88) 54%, rgba(6,8,14,0.96) 100%)',
  emerald:
    'radial-gradient(circle at 50% 48%, rgba(16,185,129,0.24) 0%, rgba(6,28,26,0.9) 52%, rgba(4,10,12,0.96) 100%)',
  frost:
    'radial-gradient(circle at 50% 38%, rgba(56,189,248,0.28) 0%, rgba(8,22,42,0.9) 54%, rgba(4,8,18,0.96) 100%)',
  magma:
    'radial-gradient(circle at 50% 62%, rgba(249,115,22,0.28) 0%, rgba(36,12,8,0.9) 54%, rgba(10,5,6,0.96) 100%)',
  shadow:
    'radial-gradient(circle at 50% 42%, rgba(167,139,250,0.22) 0%, rgba(18,10,34,0.92) 52%, rgba(5,4,10,0.97) 100%)',
};

const BIOME_PARTICLE_COLORS: Record<ChapterId, string> = {
  stone: '#fcd34d',
  emerald: '#6ee7b7',
  frost: '#7dd3fc',
  magma: '#fb923c',
  shadow: '#c4b5fd',
};

export function ChapterCinematic({
  chapterBanner,
  bossArrival,
  reducedMotion,
  onDismissChapter,
  onDismissBoss,
}: ChapterCinematicProps) {
  const activeKind: 'chapter' | 'boss' | null = bossArrival
    ? 'boss'
    : chapterBanner
      ? 'chapter'
      : null;

  useEffect(() => {
    // Only boss arrival overlay allows quick keyboard skip; chapter intro waits for explicit "Commencer" click
    if (activeKind !== 'boss') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        onDismissBoss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeKind, onDismissBoss]);

  const particles = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${(i * 19 + 7) % 94}%`,
        top: `${(i * 29 + 11) % 88}%`,
        size: 2 + (i % 3),
        delay: `${((i * 0.27) % 2.4).toFixed(2)}s`,
        duration: `${(2.2 + (i % 4) * 0.45).toFixed(2)}s`,
      })),
    [],
  );

  if (bossArrival) {
    const palette = BOSS_VARIANT_COLORS[bossArrival.variant] ?? BOSS_VARIANT_COLORS.stone;
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`Arrivée du boss ${bossArrival.name}. Toucher pour passer.`}
        onClick={onDismissBoss}
        className="fixed inset-0 z-30 flex items-center justify-center px-6 cursor-pointer animate-screen-fade"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${palette.bar}36 0%, rgba(10,6,14,0.88) 54%, rgba(4,4,8,0.96) 100%)`,
        }}
      >
        {/* Expanding warning rings */}
        {!reducedMotion && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
            <div
              className="w-56 h-56 sm:w-80 sm:h-80 rounded-full border-2 animate-boss-ring"
              style={{ borderColor: `${palette.ring}aa` }}
            />
            <div
              className="absolute w-72 h-72 sm:w-[26rem] sm:h-[26rem] rounded-full border animate-boss-ring"
              style={{ borderColor: `${palette.bar}66`, animationDelay: '0.55s' }}
            />
          </div>
        )}

        <div className="relative text-center max-w-md space-y-3 animate-cine-in">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border bg-black/45"
            style={{ borderColor: `${palette.ring}88`, color: palette.ring }}
          >
            <Crown className="h-6 w-6" />
          </div>

          <div
            className="text-[11px] font-bold uppercase tracking-[0.28em]"
            style={{ color: palette.ring }}
          >
            Gardien · Chapitre {bossArrival.chapterNumber}
          </div>

          <h2
            className="font-display text-3xl sm:text-5xl font-bold text-white tracking-[0.04em]"
            style={{ textShadow: `0 6px 28px rgba(0,0,0,0.95), 0 0 24px ${palette.bar}66` }}
          >
            {bossArrival.name}
          </h2>

          <div
            className="mx-auto h-[1px] w-36"
            style={{
              background: `linear-gradient(90deg, transparent, ${palette.ring}, transparent)`,
            }}
          />

          <div className="flex items-center justify-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase text-slate-200 tabular-nums">
            <span>
              {bossArrival.maxPhases > 1 ? `${bossArrival.maxPhases} phases` : '1 phase'}
            </span>
          </div>

          <p className="pt-3 text-[11px] tracking-wide text-slate-400">
            Toucher ou appuyer sur une touche pour passer
          </p>
        </div>
      </div>
    );
  }

  if (!chapterBanner) return null;

  const biome: ChapterId = chapterBanner.biomeId ?? 'stone';
  const accent = chapterBanner.accent || BIOME_PARTICLE_COLORS[biome];
  const particleColor = BIOME_PARTICLE_COLORS[biome];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chapitre ${chapterBanner.chapterNumber} : ${chapterBanner.title}`}
      className="fixed inset-0 z-30 flex items-center justify-center px-6 animate-screen-fade"
      style={{ background: BIOME_GRADIENTS[biome] }}
    >
      {/* Bespoke biome atmosphere layers */}
      {!reducedMotion && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {biome === 'stone' && (
            <>
              <div className="absolute -left-20 top-1/4 w-72 h-72 rounded-full bg-amber-500/15 blur-3xl animate-eclipse-pulse" />
              <div className="absolute -right-20 bottom-1/4 w-72 h-72 rounded-full bg-amber-400/12 blur-3xl animate-eclipse-pulse" style={{ animationDelay: '0.8s' }} />
              {particles.map((p, i) => (
                <span
                  key={i}
                  className="absolute rounded-full animate-dust-float"
                  style={{
                    left: p.left,
                    top: p.top,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    backgroundColor: particleColor,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                  }}
                />
              ))}
            </>
          )}

          {biome === 'emerald' && (
            <>
              <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-emerald-950/55 via-emerald-900/18 to-transparent" />
              {particles.map((p, i) => (
                <span
                  key={i}
                  className="absolute rounded-full shadow-[0_0_10px_rgba(110,231,183,0.9)] animate-firefly-rise"
                  style={{
                    left: p.left,
                    top: `${45 + (i * 11) % 48}%`,
                    width: `${p.size + 1}px`,
                    height: `${p.size + 1}px`,
                    backgroundColor: particleColor,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                  }}
                />
              ))}
            </>
          )}

          {biome === 'frost' && (
            <>
              <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-sky-300/24 to-transparent animate-frost-sweep" />
              <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-cyan-200/18 to-transparent animate-frost-sweep" style={{ animationDelay: '0.45s' }} />
              {particles.slice(0, 14).map((p, i) => (
                <span
                  key={i}
                  className="absolute rotate-45 bg-sky-200/80 animate-dust-float"
                  style={{
                    left: p.left,
                    top: p.top,
                    width: `${p.size + 2}px`,
                    height: `${p.size + 2}px`,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                  }}
                />
              ))}
            </>
          )}

          {biome === 'magma' && (
            <>
              <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-orange-600/28 via-rose-700/10 to-transparent animate-eclipse-pulse" />
              {particles.map((p, i) => (
                <span
                  key={i}
                  className="absolute rounded-full shadow-[0_0_8px_rgba(249,115,22,0.85)] animate-ember-fall"
                  style={{
                    left: p.left,
                    top: `${(i * 13) % 55}%`,
                    width: `${p.size}px`,
                    height: `${p.size + 2}px`,
                    backgroundColor: i % 3 === 0 ? '#fde047' : particleColor,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                  }}
                />
              ))}
            </>
          )}

          {biome === 'shadow' && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-72 h-72 sm:w-[26rem] sm:h-[26rem] rounded-full border border-violet-300/25 border-dashed animate-rune-spin" />
              <div className="absolute w-56 h-56 sm:w-80 sm:h-80 rounded-full bg-[#07050f] shadow-[0_0_70px_rgba(139,92,246,0.45),inset_0_0_30px_rgba(167,139,250,0.2)] animate-eclipse-pulse" />
            </div>
          )}
        </div>
      )}

      {/* Centered Cinematic Typography */}
      <div className="relative z-10 text-center max-w-lg space-y-3 animate-cine-in">
        <div
          className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.28em]"
          style={{ color: accent }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>
            {chapterBanner.isBoss
              ? `Chapitre ${chapterBanner.chapterNumber} · Gardien`
              : `Chapitre ${chapterBanner.chapterNumber}`}
          </span>
        </div>

        <h2
          className="font-display text-3xl sm:text-5xl font-bold text-white tracking-[0.04em] leading-tight"
          style={{ textShadow: `0 6px 26px rgba(0,0,0,0.92), 0 0 22px ${accent}44` }}
        >
          {chapterBanner.title}
        </h2>

        <div
          className="mx-auto h-[1px] w-32"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          }}
        />

        {chapterBanner.narrative && (
          <p className="text-sm sm:text-base italic text-slate-200/95 leading-relaxed">
            « {chapterBanner.narrative} »
          </p>
        )}

        {(chapterBanner.mechanic || chapterBanner.subtitle) && (
          <p className="text-xs sm:text-sm font-medium text-slate-300/90">
            {chapterBanner.mechanic ?? chapterBanner.subtitle}
          </p>
        )}

        {chapterBanner.tip && (
          <div className="mx-auto max-w-md rounded-xl border border-amber-300/25 bg-black/45 px-4 py-2.5 text-left text-xs text-amber-100/90 leading-relaxed">
            <span className="font-bold uppercase tracking-wider text-[10px] text-amber-300 block mb-0.5">
              Astuce tactique
            </span>
            {chapterBanner.tip}
          </div>
        )}

        <div className="pt-4">
          <button
            type="button"
            onClick={onDismissChapter}
            autoFocus
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-8 py-3 rounded-xl font-display font-bold text-sm sm:text-base tracking-[0.08em] text-[#140a02] bg-gradient-to-b from-[#fcd34d] via-[#f59e0b] to-[#c26d07] border border-amber-200/60 shadow-[0_8px_24px_rgba(245,158,11,0.35),inset_0_1px_0_rgba(255,250,235,0.65)] hover:brightness-110 active:scale-[0.98] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <Play className="w-4 h-4 fill-[#140a02]" />
            <span>COMMENCER</span>
          </button>
        </div>
      </div>
    </div>
  );
}
