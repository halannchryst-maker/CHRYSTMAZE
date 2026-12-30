import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Installer ChrystMaze sur cet appareil"
        title="Installer l’application"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-slate-950 bg-amber-400 hover:bg-amber-300 active:scale-95 transition-all whitespace-nowrap cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className="hidden sm:inline">Installer</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Installer ChrystMaze sur iPhone ou iPad"
          title="Installer sur iOS"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs sm:text-sm font-medium text-amber-300 bg-slate-900/80 hover:bg-slate-800 ring-1 ring-amber-400/50 active:scale-95 transition-all whitespace-nowrap cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Installer</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080d]/80 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-slate-900 ring-1 ring-slate-700/80 p-6 text-slate-100 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 id="ios-install-title" className="font-display text-lg font-bold text-amber-300">
                  Installer sur iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-slate-300 list-decimal list-inside">
                <li>
                  Appuie sur le bouton <strong className="inline-flex items-center gap-1 text-white"><Share className="w-3.5 h-3.5" /> Partager</strong> de Safari.
                </li>
                <li>Fais défiler et choisis <strong className="text-white">Sur l’écran d’accueil</strong>.</li>
                <li>Valide pour lancer <strong className="text-amber-300">ChrystMaze</strong> en plein écran.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
