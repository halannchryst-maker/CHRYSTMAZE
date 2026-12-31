import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Play, Save, Trash2, Upload, X } from 'lucide-react';
import {
  createEmptyCustomLevel,
  exportCustomLevelJson,
  importCustomLevelJson,
  validateCustomLevel,
} from '../game/customLevel';
import { loadSave, updateSave } from '../game/storage';
import type { CustomCellType, CustomLevelData, GridCoord } from '../game/types';

interface LevelEditorModalProps {
  open: boolean;
  onClose: () => void;
  onTestLevel: (level: CustomLevelData) => void;
}

const TOOLS: Array<{ id: CustomCellType; label: string; color: string }> = [
  { id: 'wall', label: 'Mur', color: 'bg-slate-600' },
  { id: 'floor', label: 'Sol', color: 'bg-slate-900 border border-white/20' },
  { id: 'start', label: 'Départ', color: 'bg-sky-500' },
  { id: 'exit', label: 'Sortie', color: 'bg-emerald-500' },
  { id: 'key', label: 'Clé', color: 'bg-amber-400' },
  { id: 'bubble', label: 'Bulle', color: 'bg-cyan-400' },
  { id: 'enemy', label: 'Ennemi', color: 'bg-rose-500' },
  { id: 'boss', label: 'Boss', color: 'bg-orange-500' },
];

const sameCoord = (a: GridCoord, b: GridCoord) => a.row === b.row && a.col === b.col;

export const LevelEditorModal: React.FC<LevelEditorModalProps> = ({ open, onClose, onTestLevel }) => {
  const [level, setLevel] = useState<CustomLevelData>(() => {
    const saved = loadSave().customLevels;
    return saved[0] ?? createEmptyCustomLevel('Niveau Perso 1', 15, 11);
  });
  const [tool, setTool] = useState<CustomCellType>('wall');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [savedList, setSavedList] = useState<CustomLevelData[]>(() => loadSave().customLevels);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const validation = useMemo(() => validateCustomLevel(level), [level]);

  if (!open) return null;

  const paintCell = (row: number, col: number) => {
    setLevel((prev) => {
      const nextGrid = prev.grid.map((r) => r.slice());
      let entrance = prev.entrance;
      let exitTiles = prev.exitTiles.slice();
      let keys = prev.keys.filter((c) => !sameCoord(c, { row, col }));
      let bubbles = prev.bubbles.filter((c) => !sameCoord(c, { row, col }));
      let enemies = prev.enemies.filter((c) => !sameCoord(c, { row, col }));
      let boss = prev.boss && sameCoord(prev.boss, { row, col }) ? null : prev.boss;

      if (tool === 'wall') {
        nextGrid[row][col] = 1;
        exitTiles = exitTiles.filter((c) => !sameCoord(c, { row, col }));
      } else if (tool === 'floor') {
        nextGrid[row][col] = 0;
        exitTiles = exitTiles.filter((c) => !sameCoord(c, { row, col }));
      } else if (tool === 'start') {
        nextGrid[row][col] = 0;
        entrance = { row, col };
      } else if (tool === 'exit') {
        nextGrid[row][col] = 2;
        if (!exitTiles.some((c) => sameCoord(c, { row, col }))) {
          exitTiles = [...exitTiles, { row, col }];
        }
      } else if (tool === 'key') {
        nextGrid[row][col] = 0;
        keys = [...keys, { row, col }];
      } else if (tool === 'bubble') {
        nextGrid[row][col] = 0;
        bubbles = [...bubbles, { row, col }];
      } else if (tool === 'enemy') {
        nextGrid[row][col] = 0;
        enemies = [...enemies, { row, col }];
      } else if (tool === 'boss') {
        nextGrid[row][col] = 0;
        boss = { row, col };
      }

      return { ...prev, grid: nextGrid, entrance, exitTiles, keys, bubbles, enemies, boss, updatedAt: Date.now() };
    });
  };

  const handleSave = () => {
    const updated = { ...level, updatedAt: Date.now() };
    const nextSave = updateSave((s) => {
      const idx = s.customLevels.findIndex((l) => l.id === updated.id);
      if (idx >= 0) s.customLevels[idx] = updated;
      else s.customLevels.unshift(updated);
    });
    setSavedList([...nextSave.customLevels]);
    setMsg({ kind: 'ok', text: `Niveau « ${updated.name} » enregistré.` });
  };

  const handleDelete = (id: string) => {
    const nextSave = updateSave((s) => {
      s.customLevels = s.customLevels.filter((l) => l.id !== id);
    });
    setSavedList([...nextSave.customLevels]);
  };

  const handleExport = () => {
    const blob = new Blob([exportCustomLevelJson(level)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${level.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'niveau'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg({ kind: 'ok', text: 'Niveau exporté en JSON.' });
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = importCustomLevelJson(text);
    if (res.ok) {
      setLevel(res.level);
      setMsg({ kind: 'ok', text: `Niveau « ${res.level.name} » importé.` });
    } else {
      setMsg({ kind: 'err', text: res.error });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Éditeur de niveaux"
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-violet-400/35 bg-[#0d1322] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-bold">Éditeur de niveaux</h2>
            <input
              type="text"
              value={level.name}
              onChange={(e) => setLevel((p) => ({ ...p, name: e.target.value }))}
              className="w-40 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-xs text-white sm:w-52"
              placeholder="Nom du niveau"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l’éditeur"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 hover:bg-white/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 sm:flex-row sm:p-4">
          {/* Palette */}
          <div className="flex flex-col gap-2 sm:w-44 sm:shrink-0">
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-2">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTool(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                    tool === t.id
                      ? 'border-amber-400 bg-amber-400/20 text-amber-100'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className={`h-3 w-3 shrink-0 rounded-sm ${t.color}`} />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500/20 px-2 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                <Save className="h-3.5 w-3.5" /> Sauvegarder
              </button>
              <button
                type="button"
                disabled={!validation.valid}
                onClick={() => onTestLevel(level)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-2 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" /> Tester en jeu
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleExport}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-[11px] hover:bg-white/10"
                >
                  <Download className="h-3 w-3" /> Export
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-[11px] hover:bg-white/10"
                >
                  <Upload className="h-3 w-3" /> Import
                </button>
                <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
              </div>
              <button
                type="button"
                onClick={() => setLevel(createEmptyCustomLevel(`Niveau ${savedList.length + 1}`, 15, 11))}
                className="w-full rounded-lg border border-white/10 bg-white/5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
              >
                Nouveau vierge
              </button>
            </div>

            {savedList.length > 0 && (
              <div className="space-y-1 border-t border-white/10 pt-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sauvegardés
                </div>
                {savedList.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setLevel(item)}
                      className="flex-1 truncate rounded bg-white/5 px-2 py-1 text-left text-[11px] hover:bg-white/15"
                    >
                      {item.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="rounded p-1 text-rose-400 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grid + validation */}
          <div className="flex flex-1 flex-col gap-2">
            <div className="overflow-auto rounded-xl border border-white/10 bg-black/40 p-2">
              <div
                className="mx-auto grid gap-[1px]"
                style={{
                  gridTemplateColumns: `repeat(${level.cols}, minmax(20px, 28px))`,
                  width: 'fit-content',
                }}
              >
                {level.grid.map((rowArr, r) =>
                  rowArr.map((cell, c) => {
                    const coord = { row: r, col: c };
                    const isStart = sameCoord(level.entrance, coord);
                    const isExit = cell === 2 || level.exitTiles.some((t) => sameCoord(t, coord));
                    const isKey = level.keys.some((t) => sameCoord(t, coord));
                    const isBubble = level.bubbles.some((t) => sameCoord(t, coord));
                    const isEnemy = level.enemies.some((t) => sameCoord(t, coord));
                    const isBoss = level.boss && sameCoord(level.boss, coord);

                    let cls = cell === 1 ? 'bg-slate-600' : 'bg-slate-900';
                    let glyph = '';
                    if (isExit) {
                      cls = 'bg-emerald-500/80';
                      glyph = 'S';
                    } else if (isStart) {
                      cls = 'bg-sky-500';
                      glyph = 'D';
                    } else if (isBoss) {
                      cls = 'bg-orange-500';
                      glyph = 'B';
                    } else if (isEnemy) {
                      cls = 'bg-rose-500';
                      glyph = 'E';
                    } else if (isKey) {
                      cls = 'bg-amber-400 text-slate-950';
                      glyph = 'K';
                    } else if (isBubble) {
                      cls = 'bg-cyan-400 text-slate-950';
                      glyph = '•';
                    }

                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onClick={() => paintCell(r, c)}
                        className={`flex aspect-square items-center justify-center rounded-[2px] text-[10px] font-bold transition hover:brightness-125 ${cls}`}
                      >
                        {glyph}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>

            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                validation.valid
                  ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-400/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              {validation.valid ? (
                <>
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Niveau valide (Chemin vérifié · {validation.reachableCount} cases accessibles).
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{validation.errors.join(' ')}</span>
                </>
              )}
            </div>

            {msg && (
              <div className={`text-xs font-medium ${msg.kind === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>
                {msg.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
