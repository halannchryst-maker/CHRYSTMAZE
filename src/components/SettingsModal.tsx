import React, { useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import { Download, Eye, RotateCcw, Sliders, Smartphone, Sparkles, Sun, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { DEFAULT_TOUCH_CONTROLS, MAX_SAVE_JSON_BYTES, exportSaveJson, getLastStorageError, importSaveJson, loadSave, updateSave } from '../game/storage';
import type { GraphicsQuality, HudSnapshot, TouchControlsConfig } from '../game/types';

interface SettingsModalProps {
  open: boolean;
  hud: HudSnapshot;
  touchConfig: TouchControlsConfig;
  devModeEnabled: boolean;
  onClose: () => void;
  onMusicVolume: (v: number) => void;
  onSfxVolume: (v: number) => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onToggleSfxMute: () => void;
  onGraphicsQuality: (q: GraphicsQuality) => void;
  onHighContrastChange?: (enabled: boolean) => void;
  onMazeBrightnessChange?: (value: number) => void;
  onTouchConfigChange: (next: TouchControlsConfig) => void;
  onSaveImported: () => void;
  onToggleDevMode: () => void;
}

const QUALITY_OPTIONS: Array<{ id: GraphicsQuality; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto', desc: 'Adapté à l’appareil' },
  { id: 'low', label: 'Économique', desc: 'Fluidité maximale' },
  { id: 'balanced', label: 'Équilibré', desc: 'Bon compromis' },
  { id: 'high', label: 'Élevé', desc: 'Détails & lumière' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  hud,
  touchConfig,
  devModeEnabled,
  onClose,
  onMusicVolume,
  onSfxVolume,
  onToggleMute,
  onToggleMusicMute,
  onToggleSfxMute,
  onGraphicsQuality,
  onHighContrastChange,
  onMazeBrightnessChange,
  onTouchConfigChange,
  onSaveImported,
  onToggleDevMode,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(open, dialogRef);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [versionTaps, setVersionTaps] = useState(0);
  const tapTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const updateTouch = (patch: Partial<TouchControlsConfig>) => {
    const next = { ...touchConfig, ...patch };
    updateSave((s) => {
      s.preferences.touchControls = next;
    });
    onTouchConfigChange(next);
  };

  const handleResetTouch = () => {
    updateTouch({ ...DEFAULT_TOUCH_CONTROLS });
    setFeedback({ kind: 'ok', text: 'Commandes tactiles réinitialisées.' });
  };

  const handleExport = () => {
    const json = exportSaveJson(loadSave());
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chrystmaze-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ kind: 'ok', text: 'Sauvegarde exportée en JSON.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_SAVE_JSON_BYTES) {
      setFeedback({ kind: 'err', text: 'Fichier trop volumineux (max. 1 Mo).' });
      return;
    }
    try {
      const text = await file.text();
      const res = importSaveJson(text);
      if (res.ok) {
        onTouchConfigChange(res.save.preferences.touchControls);
        onSaveImported();
        setFeedback({ kind: 'ok', text: 'Sauvegarde importée avec succès.' });
      } else {
        setFeedback({ kind: 'err', text: res.error });
      }
    } catch {
      setFeedback({ kind: 'err', text: 'Impossible de lire le fichier sélectionné.' });
    }
  };

  const handleVersionTap = () => {
    if (tapTimerRef.current !== null) window.clearTimeout(tapTimerRef.current);
    const next = versionTaps + 1;
    if (next >= 5) {
      setVersionTaps(0);
      onToggleDevMode();
      setFeedback({
        kind: 'ok',
        text: devModeEnabled ? 'Mode développeur désactivé.' : 'Mode développeur activé !',
      });
    } else {
      setVersionTaps(next);
      tapTimerRef.current = window.setTimeout(() => setVersionTaps(0), 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
      role="dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-label="Paramètres"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-[#0d1322] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-amber-300" />
            <h2 className="text-base font-bold tracking-wide sm:text-lg">Paramètres</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les paramètres"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/15 active:scale-95 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto slim-scroll px-4 py-4 sm:px-5">
          {/* Audio */}
          <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                {hud.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
                <span>Audio</span>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className={`min-h-[34px] rounded-lg border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  hud.muted
                    ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                    : 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                }`}
              >
                {hud.muted ? 'Tout coupé' : 'Son actif'}
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>Musique</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-amber-200 tabular-nums">
                    {hud.musicMuted ? 'Coupée' : `${Math.round(hud.musicVolume * 100)}%`}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleMusicMute}
                    aria-pressed={hud.musicMuted}
                    className={`min-h-[30px] rounded-md border px-2 text-[11px] font-semibold transition cursor-pointer ${
                      hud.musicMuted
                        ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {hud.musicMuted ? 'Activer' : 'Couper'}
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={hud.musicMuted ? 0 : hud.musicVolume}
                aria-label="Volume de la musique"
                onChange={(e) => onMusicVolume(Number.parseFloat(e.target.value))}
                className="w-full min-h-[28px] accent-amber-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span>Effets sonores</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-amber-200 tabular-nums">
                    {hud.sfxMuted ? 'Coupés' : `${Math.round(hud.sfxVolume * 100)}%`}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleSfxMute}
                    aria-pressed={hud.sfxMuted}
                    className={`min-h-[30px] rounded-md border px-2 text-[11px] font-semibold transition cursor-pointer ${
                      hud.sfxMuted
                        ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {hud.sfxMuted ? 'Activer' : 'Couper'}
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={hud.sfxMuted ? 0 : hud.sfxVolume}
                aria-label="Volume des effets sonores"
                onChange={(e) => onSfxVolume(Number.parseFloat(e.target.value))}
                className="w-full min-h-[28px] accent-sky-400 cursor-pointer"
              />
            </div>
          </section>

          {/* Qualité graphique */}
          <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <Sparkles className="h-4 w-4" />
                <span>Qualité graphique</span>
              </div>
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Actif : {hud.effectiveQuality}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {QUALITY_OPTIONS.map((opt) => {
                const active = hud.graphicsQuality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onGraphicsQuality(opt.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-amber-400/60 bg-amber-400/15 text-amber-100'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[10px] leading-tight text-slate-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Accessibilité & Lisibilité */}
          <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
              <Eye className="h-4 w-4" />
              <span>Accessibilité & Lisibilité</span>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-semibold text-slate-100">Contraste élevé / Daltonisme</div>
                <div className="text-[11px] text-slate-400">
                  Formes distinctes et contours renforcés sur les clés, bulles, pièges et ennemis
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(hud.highContrastMode)}
                onClick={() => onHighContrastChange?.(!hud.highContrastMode)}
                className={`shrink-0 rounded-lg border px-3 py-1.5 font-semibold transition cursor-pointer ${
                  hud.highContrastMode
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {hud.highContrastMode ? 'Activé' : 'Désactivé'}
              </button>
            </div>

            <label className="block space-y-1.5 pt-1 border-t border-white/[0.07]">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  Luminosité du labyrinthe
                </span>
                <span className="font-mono text-amber-200 tabular-nums">
                  {Math.round((hud.mazeBrightness ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.45}
                step={0.05}
                value={hud.mazeBrightness ?? 1}
                onChange={(e) => onMazeBrightnessChange?.(Number.parseFloat(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>Ambiance sombre</span>
                <span>Standard</span>
                <span>Plein soleil</span>
              </div>
            </label>
          </section>

          {/* Commandes tactiles */}
          <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                <Smartphone className="h-4 w-4" />
                <span>Commandes tactiles</span>
              </div>
              <button
                type="button"
                onClick={handleResetTouch}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-white/15"
              >
                <RotateCcw className="h-3 w-3" />
                Réinitialiser
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-300">Disposition</span>
              <button
                type="button"
                onClick={() => updateTouch({ leftHanded: !touchConfig.leftHanded })}
                className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
                  touchConfig.leftHanded
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/15 bg-white/5 text-slate-200'
                }`}
              >
                {touchConfig.leftHanded ? 'Gaucher (Joystick à droite)' : 'Standard (Joystick à gauche)'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Taille des boutons</span>
                  <span className="font-mono text-amber-200">{Math.round(touchConfig.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.05}
                  value={touchConfig.scale}
                  onChange={(e) => updateTouch({ scale: Number.parseFloat(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Transparence</span>
                  <span className="font-mono text-amber-200">{Math.round(touchConfig.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.45}
                  max={1}
                  step={0.05}
                  value={touchConfig.opacity}
                  onChange={(e) => updateTouch({ opacity: Number.parseFloat(e.target.value) })}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Hauteur joystick</span>
                  <span className="font-mono text-amber-200">{touchConfig.joystickOffsetY}px</span>
                </div>
                <input
                  type="range"
                  min={-40}
                  max={40}
                  step={4}
                  value={touchConfig.joystickOffsetY}
                  onChange={(e) => updateTouch({ joystickOffsetY: Number.parseInt(e.target.value, 10) })}
                  className="w-full accent-sky-400"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Hauteur actions</span>
                  <span className="font-mono text-amber-200">{touchConfig.actionsOffsetY}px</span>
                </div>
                <input
                  type="range"
                  min={-40}
                  max={40}
                  step={4}
                  value={touchConfig.actionsOffsetY}
                  onChange={(e) => updateTouch({ actionsOffsetY: Number.parseInt(e.target.value, 10) })}
                  className="w-full accent-sky-400"
                />
              </label>
            </div>
          </section>

          {/* Sauvegarde */}
          <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="text-sm font-semibold text-amber-200">Sauvegarde locale</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25 active:scale-95"
              >
                <Download className="h-4 w-4" />
                Exporter JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/25 active:scale-95"
              >
                <Upload className="h-4 w-4" />
                Importer JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </section>

          {getLastStorageError() && (
            <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200">
              {getLastStorageError()}
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                feedback.kind === 'ok'
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-rose-400/35 bg-rose-500/15 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-[11px] text-slate-400 sm:px-5">
          <button
            type="button"
            onClick={handleVersionTap}
            className="select-none rounded px-1.5 py-0.5 font-mono transition hover:text-slate-200"
          >
            CHRYSTMAZE v1.0.0{devModeEnabled ? ' · DEV' : ''}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 active:scale-95"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
