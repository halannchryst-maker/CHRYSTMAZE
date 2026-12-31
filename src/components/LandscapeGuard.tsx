import { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any') => Promise<void>;
};

async function tryLockLandscape(enterFullscreen = false): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (enterFullscreen && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen can be rejected without a user gesture or on unsupported browsers (e.g. iOS Safari)
  }
  try {
    const orientation = window.screen?.orientation as LockableOrientation | undefined;
    if (orientation?.lock) {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // Orientation lock is ignored outside fullscreen/PWA on some mobile browsers
  }
  return false;
}

/**
 * Encourages landscape mode on mobile phones in browsers (and attempts OS-level
 * orientation lock when supported). Never affects desktop screens or Android APKs
 * already locked to sensorLandscape.
 */
export function LandscapeGuard() {
  const [needsRotate, setNeedsRotate] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const checkOrientation = useCallback(() => {
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const isPortrait = window.innerHeight > window.innerWidth;
    const isPhoneWidth = window.innerWidth <= 640;
    const show = coarse && isPortrait && isPhoneWidth;
    setNeedsRotate(show);
    if (!show) {
      setDismissed(false);
    }
  }, []);

  useEffect(() => {
    checkOrientation();
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (coarse) {
      void tryLockLandscape(false);
    }

    const handleFirstGesture = () => {
      if (window.matchMedia('(pointer: coarse)').matches) {
        void tryLockLandscape(false);
      }
    };

    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    window.addEventListener('pointerdown', handleFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
  }, [checkOrientation]);

  if (!needsRotate || dismissed) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Passer en mode paysage"
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-5 px-6 text-center bg-[#080c17]/95 backdrop-blur-md"
    >
      <div className="w-16 h-16 rounded-2xl border border-amber-300/40 bg-amber-400/10 flex items-center justify-center text-amber-300 animate-pulse">
        <RotateCcw className="w-8 h-8" />
      </div>
      <div className="space-y-2 max-w-xs">
        <h2 className="font-display text-xl font-bold text-amber-200 tracking-wide">
          Mode paysage requis
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Tourne ton téléphone à l’horizontale pour profiter du jeu en plein écran.
        </p>
      </div>
      <button
        type="button"
        onClick={async () => {
          await tryLockLandscape(true);
          checkOrientation();
        }}
        className="px-5 py-2.5 rounded-xl bg-amber-400 text-[#140a02] text-sm font-bold shadow-lg active:scale-95 transition cursor-pointer"
      >
        Passer en plein écran paysage
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-xs text-slate-400 underline underline-offset-4 hover:text-slate-200 cursor-pointer"
      >
        Continuer quand même
      </button>
    </div>
  );
}
