import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Play,
  Redo2,
  Save,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  createEmptyCustomLevel,
  exportCustomLevelJson,
  importCustomLevelJson,
  MAX_CUSTOM_JSON_BYTES,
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

function cloneLevel(l: CustomLevelData): CustomLevelData {
  return {
    ...l,
    grid: l.grid.map((r) => r.slice()),
    entrance: { ...l.entrance },
    exitTiles: l.exitTiles.map((c) => ({ ...c })),
    keys: l.keys.map((c) => ({ ...c })),
    bubbles: l.bubbles.map((c) => ({ ...c })),
    enemies: l.enemies.map((c) => ({ ...c })),
    boss: l.boss ? { ...l.boss } : null,
  };
}

function resizeLevelGrid(prev: CustomLevelData, newCols: number, newRows: number): CustomLevelData {
  const cols = Math.max(7, Math.min(27, Math.floor(newCols)));
  const rows = Math.max(7, Math.min(21, Math.floor(newRows)));
  const nextGrid: number[][] = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) return 1;
      if (r < prev.rows - 1 && c < prev.cols - 1 && prev.grid[r]?.[c] === 1) return 1;
      return 0;
    }),
  );
  const clampIn = (g: GridCoord): GridCoord => ({
    row: Math.max(1, Math.min(rows - 2, g.row)),
    col: Math.max(1, Math.min(cols - 2, g.col)),
  });
  const entrance = clampIn(prev.entrance);
  nextGrid[entrance.row][entrance.col] = 0;

  let exitTiles = prev.exitTiles
    .map((e) => ({
      row: Math.max(1, Math.min(rows - 2, e.row)),
      col: Math.max(1, Math.min(cols - 1, e.col === prev.cols - 1 ? cols - 1 : e.col)),
    }))
    .filter((e, i, arr) => arr.findIndex((o) => sameCoord(o, e)) === i);
  if (exitTiles.length === 0) {
    exitTiles = [{ row: Math.floor(rows / 2), col: cols - 1 }];
  }
  for (const ex of exitTiles) nextGrid[ex.row][ex.col] = 2;

  const insideOnly = (c: GridCoord) => c.row > 0 && c.row < rows - 1 && c.col > 0 && c.col < cols - 1;
  return {
    ...prev,
    cols,
    rows,
    grid: nextGrid,
    entrance,
    exitTiles,
    keys: prev.keys.filter(insideOnly),
    bubbles: prev.bubbles.filter(insideOnly),
    enemies: prev.enemies.filter(insideOnly),
    boss: prev.boss && insideOnly(prev.boss) ? prev.boss : null,
    updatedAt: Date.now(),
  };
}

export const LevelEditorModal: React.FC<LevelEditorModalProps> = ({ open, onClose, onTestLevel }) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(open, dialogRef);
  const [level, setLevel] = useState<CustomLevelData>(() => {
    const saved = loadSave().customLevels;
    return saved[0] ?? createEmptyCustomLevel('Niveau Perso 1', 15, 11);
  });
  const [undoStack, setUndoStack] = useState<CustomLevelData[]>([]);
  const [redoStack, setRedoStack] = useState<CustomLevelData[]>([]);
  const [tool, setTool] = useState<CustomCellType>('wall');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [savedList, setSavedList] = useState<CustomLevelData[]>(() => loadSave().customLevels);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isPaintingRef = useRef(false);
  const strokePushedRef = useRef(false);

  const validation = useMemo(() => validateCustomLevel(level), [level]);

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const previous = u[u.length - 1];
      setRedoStack((r) => [...r.slice(-29), cloneLevel(level)]);
      setLevel(previous);
      return u.slice(0, -1);
    });
  }, [level]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setUndoStack((u) => [...u.slice(-29), cloneLevel(level)]);
      setLevel(next);
      return r.slice(0, -1);
    });
  }, [level]);

  useEffect(() => {
    if (!open) return;
    const stopPaint = () => {
      isPaintingRef.current = false;
      strokePushedRef.current = false;
    };
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('pointerup', stopPaint);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerup', stopPaint);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, handleUndo, handleRedo]);

  if (!open) return null;

  const pushHistoryOnce = (snapshot: CustomLevelData) => {
    setUndoStack((u) => [...u.slice(-29), cloneLevel(snapshot)]);
    setRedoStack([]);
  };

  const paintCell = (row: number, col: number, recordUndo = false) => {
    if (recordUndo && !strokePushedRef.current) {
      pushHistoryOnce(level);
      strokePushedRef.current = true;
    }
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

  const handleResize = (cols: number, rows: number) => {
    pushHistoryOnce(level);
    setLevel((prev) => resizeLevelGrid(prev, cols, rows));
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
    setConfirmDeleteId(null);
    setMsg({ kind: 'ok', text: 'Niveau supprimé.' });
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
    if (file.size > MAX_CUSTOM_JSON_BYTES) {
      setMsg({ kind: 'err', text: 'Fichier trop volumineux (max. 500 Ko).' });
      return;
    }
    try {
      const text = await file.text();
      const res = importCustomLevelJson(text);
      if (res.ok) {
        pushHistoryOnce(level);
        setLevel(res.level);
        setMsg({ kind: 'ok', text: `Niveau « ${res.level.name} » importé.` });
      } else {
        setMsg({ kind: 'err', text: res.error });
      }
    } catch {
      setMsg({ kind: 'err', text: 'Impossible de lire le fichier sélectionné.' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]"
      role="dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-label="Éditeur de niveaux"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-violet-400/35 bg-[#0d1322] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold">Éditeur de niveaux</h2>
            <input
              type="text"
              value={level.name}
              maxLength={40}
              onChange={(e) => setLevel((p) => ({ ...p, name: e.target.value }))}
              className="w-40 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1 text-xs text-white sm:w-52"
              placeholder="Nom du niveau"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Annuler (Ctrl+Z)"
              aria-label="Annuler"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Rétablir (Ctrl+Y)"
              aria-label="Rétablir"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-200 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l’éditeur"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 hover:bg-white/15 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 sm:flex-row sm:p-4">
          {/* Palette */}
          <div className="flex flex-col gap-2 sm:w-48 sm:shrink-0">
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-2">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTool(t.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition cursor-pointer ${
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

            {/* Grid resize */}
            <div className="rounded-lg border border-white/10 bg-black/25 p-2 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Taille ({level.cols} × {level.rows})
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-1 rounded bg-white/5 px-1.5 py-0.5">
                  <span className="text-slate-400">L</span>
                  <button
                    type="button"
                    onClick={() => handleResize(level.cols - 2, level.rows)}
                    className="px-1 font-bold hover:text-amber-300 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="font-mono">{level.cols}</span>
                  <button
                    type="button"
                    onClick={() => handleResize(level.cols + 2, level.rows)}
                    className="px-1 font-bold hover:text-amber-300 cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center justify-between gap-1 rounded bg-white/5 px-1.5 py-0.5">
                  <span className="text-slate-400">H</span>
                  <button
                    type="button"
                    onClick={() => handleResize(level.cols, level.rows - 2)}
                    className="px-1 font-bold hover:text-amber-300 cursor-pointer"
                  >
                    −
                  </button>
                  <span className="font-mono">{level.rows}</span>
                  <button
                    type="button"
                    onClick={() => handleResize(level.cols, level.rows + 2)}
                    className="px-1 font-bold hover:text-amber-300 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <button
                type="button"
                onClick={handleSave}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500/20 px-2 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Sauvegarder
              </button>
              <button
                type="button"
                disabled={!validation.valid}
                onClick={() => onTestLevel(level)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-2 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" /> Tester en jeu
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleExport}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Download className="h-3 w-3" /> Export
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 py-1.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Import
                </button>
                <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
              </div>
              <button
                type="button"
                onClick={() => {
                  pushHistoryOnce(level);
                  setLevel(createEmptyCustomLevel(`Niveau ${savedList.length + 1}`, level.cols, level.rows));
                }}
                className="w-full rounded-lg border border-white/10 bg-white/5 py-1 text-[11px] text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                Nouveau vierge
              </button>
            </div>

            {savedList.length > 0 && (
              <div className="space-y-1 border-t border-white/10 pt-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Sauvegardés ({savedList.length})
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto slim-scroll pr-0.5">
                  {savedList.map((item) => (
                    <div key={item.id} className="flex items-center gap-1">
                      {confirmDeleteId === item.id ? (
                        <>
                          <span className="flex-1 truncate text-[10px] text-rose-300">Supprimer ?</span>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                          >
                            Oui
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200 cursor-pointer"
                          >
                            Non
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              pushHistoryOnce(level);
                              setLevel(cloneLevel(item));
                            }}
                            className="flex-1 truncate rounded bg-white/5 px-2 py-1 text-left text-[11px] hover:bg-white/15 cursor-pointer"
                          >
                            {item.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Supprimer ${item.name}`}
                            className="rounded p-1 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Grid + validation */}
          <div className="flex flex-1 flex-col gap-2 min-w-0">
            <div className="overflow-auto rounded-xl border border-white/10 bg-black/40 p-2 select-none">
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
                        onPointerDown={(e) => {
                          e.preventDefault();
                          isPaintingRef.current = true;
                          strokePushedRef.current = false;
                          paintCell(r, c, true);
                        }}
                        onPointerEnter={() => {
                          if (isPaintingRef.current && (tool === 'wall' || tool === 'floor' || tool === 'bubble')) {
                            paintCell(r, c, false);
                          }
                        }}
                        className={`flex aspect-square items-center justify-center rounded-[2px] text-[10px] font-bold transition hover:brightness-125 cursor-crosshair ${cls}`}
                      >
                        {glyph}
                      </button>
                    );
                  }),
                )}
              </div>
            </div>

            <div className="text-[11px] text-slate-400">
              Astuce : clique et glisse pour tracer rapidement des murs, sols ou bulles. Utilise <kbd className="rounded bg-white/10 px-1 text-slate-200">Ctrl+Z</kbd> pour annuler.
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
