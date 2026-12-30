import { CheckCircle2, Circle, X } from 'lucide-react';

export interface TutorialSteps {
  move: boolean;
  shoot: boolean;
  trap: boolean;
  ability: boolean;
  map: boolean;
  bubble: boolean;
}

interface TutorialOverlayProps {
  steps: TutorialSteps;
  completedBanner: boolean;
  isTouch: boolean;
  onDismiss: () => void;
}

const STEP_LIST: { key: keyof TutorialSteps; label: string; keys: string; touchHint: string }[] = [
  { key: 'move', label: 'Déplace-toi', keys: 'ZQSD / WASD / Flèches', touchHint: 'Joystick à gauche' },
  { key: 'shoot', label: 'Tire une bulle', keys: 'Espace / Clic', touchHint: 'Bouton viseur orange' },
  { key: 'trap', label: 'Pose un piège', keys: 'E', touchHint: 'Bouton piège violet' },
  { key: 'ability', label: 'Active ton pouvoir', keys: 'F / Shift', touchHint: 'Bouton éclair bleu' },
  { key: 'map', label: 'Bascule la carte', keys: 'M', touchHint: 'Icône carte en haut' },
  { key: 'bubble', label: 'Trouve 1 fragment de clé', keys: 'Clé dorée sur la carte', touchHint: 'Clé dorée sur la carte' },
];

export function TutorialOverlay({ steps, completedBanner, isTouch, onDismiss }: TutorialOverlayProps) {
  const doneCount = STEP_LIST.filter((s) => steps[s.key]).length;
  const nextStep = STEP_LIST.find((s) => !steps[s.key]);

  if (completedBanner) {
    return (
      <div className="pointer-events-none fixed top-20 sm:top-16 left-1/2 -translate-x-1/2 z-30 w-[92vw] max-w-md rounded-xl bg-emerald-950/95 ring-1 ring-emerald-400/70 px-4 py-3 text-center shadow-xl">
        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Tutoriel terminé !</span>
        </div>
        <p className="text-xs text-emerald-100/90 mt-0.5">
          Récupère tous les fragments de clé dorés pour ouvrir la grande porte à droite.
        </p>
      </div>
    );
  }

  return (
    <aside
      aria-label="Tutoriel interactif"
      className="fixed z-20 w-[215px] sm:w-[258px] rounded-xl bg-slate-950/92 backdrop-blur-sm ring-1 ring-amber-400/45 shadow-2xl text-slate-100 overflow-hidden animate-modal-in"
      style={{
        top: 'calc(max(0.6rem, env(safe-area-inset-top)) + 4.4rem)',
        left: 'max(0.75rem, env(safe-area-inset-left))',
      }}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-slate-900/80">
        <div className="text-xs font-semibold text-amber-300 tabular-nums">
          Tutoriel · {doneCount}/{STEP_LIST.length}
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
