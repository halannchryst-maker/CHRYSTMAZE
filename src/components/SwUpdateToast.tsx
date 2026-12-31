import { RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export const SW_UPDATE_EVENT = 'chrystmaze:sw-update';

interface SwUpdateDetail {
  apply?: () => void;
}

export function SwUpdateToast() {
  const [visible, setVisible] = useState(false);
  const [applyFn, setApplyFn] = useState<(() => void) | null>(null);

  useEffect(() => {
    const onUpdate = (event: Event) => {
      const detail = (event as CustomEvent<SwUpdateDetail>).detail;
      setApplyFn(() => (typeof detail?.apply === 'function' ? detail.apply : () => window.location.reload()));
      setVisible(true);
    };
    window.addEventListener(SW_UPDATE_EVENT, onUpdate);
    return () => window.removeEventListener(SW_UPDATE_EVENT, onUpdate);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex items-center gap-2.5 rounded-xl border border-amber-400/50 bg-slate-950/95 px-3.5 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur"
    >
      <RefreshCw className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
      <span className="font-medium whitespace-nowrap">Nouvelle version disponible</span>
      <button
        type="button"
        onClick={() => {
          if (applyFn) applyFn();
          else window.location.reload();
        }}
        className="rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-slate-950 transition hover:bg-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        Mettre à jour
      </button>
      <button
        type="button"
        aria-label="Fermer la notification de mise à jour"
        onClick={() => setVisible(false)}
        className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
