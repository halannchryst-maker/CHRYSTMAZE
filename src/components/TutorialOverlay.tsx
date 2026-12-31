import { useEffect } from 'react';
import { CheckCircle2, Circle, DoorOpen, KeyRound, Play, Shield, X } from 'lucide-react';

export interface TutorialSteps {
  move: boolean;
  shoot: boolean;
  trap: boolean;
  ability: boolean;
  map: boolean;
  bubble: boolean;
}

interface TutorialIntroCardProps {
  isTouch: boolean;
  onStart: () => void;
  onSkip: () => void;
}

export function TutorialIntroCard({ isTouch, onStart, onSkip }: TutorialIntroCardProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart, onSkip]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Comment jouer"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#050811]/86 backdrop-blur-sm animate-screen-fade pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
    >
      <div className="relative w-full max-w-lg max-h-[90dvh] overflow-y-auto slim-scroll rounded-2xl border border-amber-400/35 bg-[#0d1426] text-slate-100 shadow-2xl animate-modal-in">
        <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/70 to-transparent" />

        <div className="p-5 sm:p-6 space-y-4">
          <div className="text-center space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
              Le but du jeu
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Comment gagner une partie ?
            </h2>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-start gap-3 rounded-xl bg-amber-500/[0.08] border border-amber-400/25 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                <KeyRound className="h-5 w-5" />
              </span>
              <div className="min-w-0 leading-snug">
                <div className="text-sm font-bold text-amber-200">1. Trouve les clés dorées</div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Explore le labyrinthe avec ta torche et ramasse tous les fragments dorés (repérés sur la mini-carte).
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-rose-500/[0.08] border border-rose-400/25 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-300">
                <Shield className="h-5 w-5" />
              </span>
              <div className="min-w-0 leading-snug">
                <div className="text-sm font-bold text-rose-200">2. Protège-toi des ennemis</div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Tire pour repousser les gardiens, pose un piège ou active ton pouvoir spécial.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25 p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                <DoorOpen className="h-5 w-5" />
              </span>
              <div className="min-w-0 leading-snug">
                <div className="text-sm font-bold text-emerald-200">3. Ouvre la grande porte</div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Dès que la clé est complète, la sortie s’ouvre à droite : franchis-la pour avancer !
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-white/[0.04] border border-white/[0.08] px-3 py-2 text-center text-[11px] text-slate-300">
            {isTouch
              ? 'Joystick gauche : bouger · Viseur : tirer · Piège & éclair : défendre'
              : 'Flèches / ZQSD : bouger · Espace / Clic : tirer · E : piège · F : pouvoir'}
          </div>

          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStart}
              className="flex-1 sm:flex-none min-h-[46px] px-7 rounded-xl font-display font-bold text-sm tracking-wide bg-gradient-to-b from-[#fef08a] via-[#f59e0b] to-[#b45309] text-[#140a02] shadow-[0_4px_0_#78350f,0_10px_24px_rgba(245,158,11,0.4)] hover:brightness-110 active:scale-[0.98] transition inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-[#140a02]" />
              <span>Compris, jouer !</span>
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[46px] px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 transition cursor-pointer"
            >
              Passer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface TutorialOverlayProps {
  steps: TutorialSteps;
  completedBanner: boolean;
  isTouch: boolean;
  onDismiss: () => void;
}

const STEP_LIST: { key: keyof TutorialSteps; label: string; keys: string; touchHint: string }[] = [
  { key: 'move', label: 'Déplace-toi', keys: 'ZQSD / WASD / Flèches', touchHint: 'Joystick à gauche' },
  { key: 'bubble', label: 'Ramasse 1 clé dorée', keys: 'Clé dorée sur la carte', touchHint: 'Clé dorée sur la carte' },
  { key: 'shoot', label: 'Tire une bulle', keys: 'Espace / Clic', touchHint: 'Bouton viseur orange' },
  { key: 'trap', label: 'Pose un piège', keys: 'E', touchHint: 'Bouton piège violet' },
  { key: 'ability', label: 'Active ton pouvoir', keys: 'F / Shift', touchHint: 'Bouton éclair bleu' },
  { key: 'map', label: 'Ouvre la carte', keys: 'M', touchHint: 'Icône carte en haut' },
];

export function TutorialOverlay({ steps, completedBanner, isTouch, onDismiss }: TutorialOverlayProps) {
  const doneCount = STEP_LIST.filter((s) => steps[s.key]).length;
  const nextStep = STEP_LIST.find((s) => !steps[s.key]);

  if (completedBanner) {
    return (
      <div className="pointer-events-none fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-md rounded-xl bg-emerald-950/95 ring-1 ring-emerald-400/70 px-4 py-3 text-center shadow-xl">
        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Tu as tout compris !</span>
        </div>
        <p className="text-xs text-emerald-100/90 mt-0.5">
          Récupère toutes les clés dorées pour ouvrir la grande porte à droite.
        </p>
      </div>
    );
  }

  return (
    <aside
      aria-label="Objectif et tutoriel"
      className="fixed z-20 w-[225px] sm:w-[264px] rounded-xl bg-slate-950/92 backdrop-blur-sm ring-1 ring-amber-400/45 shadow-2xl text-slate-100 overflow-hidden animate-modal-in"
      style={{
        top: 'calc(max(0.6rem, env(safe-area-inset-top)) + 4.4rem)',
        left: 'max(0.75rem, env(safe-area-inset-left))',
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900/80">
        <div className="text-xs font-semibold text-amber-300 tabular-nums">
          Premiers pas · {doneCount}/{STEP_LIST.length}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors cursor-pointer"
        >
          <span>Passer</span>
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3 py-1.5 border-b border-slate-800/70 bg-amber-500/[0.06] text-[11px] font-medium text-amber-100/95">
        But : clés dorées → grande porte
      </div>

      {/* Desktop checklist */}
      <ul className="hidden sm:block divide-y divide-slate-800/70 px-3 py-1">
        {STEP_LIST.map((step) => {
          const done = steps[step.key];
          return (
            <li
              key={step.key}
              className={`flex items-start gap-2 py-1.5 text-xs transition-opacity ${
                done ? 'opacity-55' : 'opacity-100'
              }`}
            >
              {done ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-amber-400/80 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 leading-tight">
                <div className={done ? 'line-through text-slate-400' : 'text-slate-100 font-medium'}>
                  {step.label}
                </div>
                {!done && (
                  <div className="text-[10.5px] text-amber-300/90 mt-0.5">
                    {isTouch ? step.touchHint : step.keys}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {/* Mobile compact single next step so play space stays wide open */}
      {nextStep && (
        <div className="sm:hidden px-3 py-2 text-xs leading-snug">
          <div className="font-medium text-white">{nextStep.label}</div>
          <div className="text-[11px] text-amber-300 mt-0.5">
            {isTouch ? nextStep.touchHint : nextStep.keys}
          </div>
        </div>
      )}
    </aside>
  );
}
