import React, { useEffect, useState } from 'react';
import { Bug, Grid3X3, RefreshCw, Shield, Skull, Trophy, Unlock, Waypoints, X } from 'lucide-react';
import type { DevFlags, HudSnapshot } from '../game/types';

interface DevToolsPanelProps {
  flags: DevFlags;
  hud: HudSnapshot;
  onUpdateFlags: (patch: Partial<DevFlags>) => void;
  onJumpLevel: (lvl: number) => void;
  onSetSeed: (seed: number) => void;
  onRegenSeed: () => void;
  onTeleportExit: () => void;
  onSimulateWin: () => void;
  onSimulateDefeat: () => void;
  onOpenEditor: () => void;
  onClose: () => void;
}

export const DevToolsPanel: React.FC<DevToolsPanelProps> = ({
  flags,
  hud,
  onUpdateFlags,
  onJumpLevel,
  onSetSeed,
  onRegenSeed,
  onTeleportExit,
  onSimulateWin,
  onSimulateDefeat,
  onOpenEditor,
  onClose,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [targetLvl, setTargetLvl] = useState(String(hud.level));
  const [seedInput, setSeedInput] = useState(String(hud.runSeed));

  useEffect(() => {
    setTargetLvl(String(hud.level));
  }, [hud.level]);

  useEffect(() => {
    setSeedInput(String(hud.runSeed));
  }, [hud.runSeed]);

  if (!flags.enabled) return null;

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed left-2 top-16 z-40 flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-[#0d1322]/90 px-2.5 py-1 text-[11px] font-bold text-amber-200 shadow-lg backdrop-blur"
      >
        <Bug className="h-3.5 w-3.5" />
        DEV
      </button>
    );
  }

  return (
    <div className="fixed left-2 top-14 z-40 w-64 max-w-[calc(100vw-1rem)] rounded-xl border border-amber-400/45 bg-[#0d1322]/95 p-3 text-xs text-slate-100 shadow-2xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
        <div className="flex items-center gap-1.5 font-bold text-amber-300">
          <Bug className="h-4 w-4" />
          <span>Mode Développeur</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="rounded px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
          >
            _
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Désactiver le mode développeur"
            className="rounded p-0.5 text-slate-300 hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="rounded-lg bg-black/30 px-2 py-1 font-mono text-[10px] text-slate-300">
          Run Seed: <span className="text-amber-200">{hud.runSeed}</span> · Niv: {hud.level}
        </div>

        {/* Jump to level */}
        <div className="flex gap-1.5">
          <input
            type="number"
            min={1}
            max={99}
            value={targetLvl}
            onChange={(e) => setTargetLvl(e.target.value)}
            className="w-16 rounded-lg border border-white/15 bg-black/40 px-2 py-1 font-mono text-xs text-white"
            aria-label="Niveau cible"
          />
          <button
            type="button"
            onClick={() => onJumpLevel(Math.max(1, Number.parseInt(targetLvl, 10) || 1))}
            className="flex-1 rounded-lg bg-sky-500/20 px-2 py-1 font-semibold text-sky-200 hover:bg-sky-500/30"
          >
            Aller niveau
          </button>
        </div>

        {/* Seed input */}
        <div className="flex gap-1.5">
          <input
            type="number"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            className="flex-1 rounded-lg border border-white/15 bg-black/40 px-2 py-1 font-mono text-[11px] text-white"
            aria-label="Graine personnalisée"
          />
          <button
            type="button"
            onClick={() => {
              onSetSeed(Number.parseInt(seedInput, 10) || 1);
              onJumpLevel(hud.level);
            }}
            className="rounded-lg bg-white/10 px-2 py-1 text-[11px] hover:bg-white/20"
          >
            OK
          </button>
          <button
            type="button"
            onClick={onRegenSeed}
            title="Nouvelle graine"
            className="rounded-lg bg-amber-500/20 px-1.5 py-1 text-amber-200 hover:bg-amber-500/30"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Toggle grid */}
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { key: 'invincible', label: 'Invincible', icon: Shield },
            { key: 'unlockAllLevels', label: 'Tout débl.', icon: Unlock },
            { key: 'showCollisions', label: 'Collisions', icon: Grid3X3 },
            { key: 'showPaths', label: 'Chemins A*', icon: Waypoints },
            { key: 'showVision', label: 'Vision IA', icon: Bug },
            { key: 'showCoords', label: 'Coords', icon: Waypoints },
          ].map(({ key, label, icon: Icon }) => {
            const active = flags[key as keyof DevFlags];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdateFlags({ [key]: !active })}
                className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                  active
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={onTeleportExit}
            className="rounded-lg bg-amber-500/20 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/30"
          >
            TP Sortie
          </button>
          <button
            type="button"
            onClick={onOpenEditor}
            className="rounded-lg bg-violet-500/20 px-2 py-1 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/30"
          >
            Éditeur niv.
          </button>
          <button
            type="button"
            onClick={onSimulateWin}
            className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            <Trophy className="h-3 w-3" /> Victoire
          </button>
          <button
            type="button"
            onClick={onSimulateDefeat}
            className="flex items-center justify-center gap-1 rounded-lg bg-rose-500/20 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            <Skull className="h-3 w-3" /> Défaite
          </button>
        </div>
      </div>
    </div>
  );
};
