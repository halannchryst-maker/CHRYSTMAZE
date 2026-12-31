import React, { useMemo, useRef, useState } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';
import { Check, CheckCircle2, Clock, Download, FolderOpen, Lock, Pencil, Play, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { CHARACTER_BY_ID, DIFFICULTY_BY_ID } from '../game/config';
import { getHeroCampaign } from '../game/heroCampaigns';
import { CAMPAIGN_LEVEL_COUNT, getLevelName } from '../game/levels';
import {
  deleteSaveSlot,
  exportSaveJson,
  generateUniqueSaveName,
  importSaveJson,
  listSaveSlots,
  loadSave,
  MAX_SAVE_JSON_BYTES,
  renameSaveSlot,
} from '../game/storage';
import type { CharacterId, GameModeId, SaveSlot } from '../game/types';

interface SavesModalProps {
  open: boolean;
  character?: CharacterId;
  activeSlotId: string | null;
  newGameError?: string | null;
  onClose: () => void;
  onContinueSlot: (slotId: string) => void;
  onNewGame: (name?: string) => void;
  onSlotsChanged: () => void;
}

const MODE_LABELS: Record<Exclude<GameModeId, 'arena'>, string> = {
  classic: 'Classique',
  echo: 'Écho · Nuit',
  timed: 'Chrono',
};

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export const SavesModal: React.FC<SavesModalProps> = ({
  open,
  character = 'Sorcier',
  activeSlotId,
  newGameError = null,
  onClose,
  onContinueSlot,
  onNewGame,
  onSlotsChanged,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useModalFocus(open, dialogRef);
  const [refreshTick, setRefreshTick] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const slots: SaveSlot[] = useMemo(
    () => (open ? listSaveSlots() : []),
    [open, refreshTick],
  );

  if (!open) return null;

  const startRename = (slot: SaveSlot) => {
    setConfirmDeleteId(null);
    setEditingId(slot.id);
    setDraftName(slot.name);
    setFeedback(null);
  };

  const commitRename = (slotId: string) => {
    if (renameSaveSlot(slotId, draftName)) {
      setEditingId(null);
      setDraftName('');
      setFeedback('Sauvegardé ✓');
      setRefreshTick((t) => t + 1);
      onSlotsChanged();
    }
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
    setFeedback('Sauvegarde exportée en JSON ✓');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_SAVE_JSON_BYTES) {
      setFeedback('Fichier trop volumineux (max. 1 Mo).');
      return;
    }
    try {
      const text = await file.text();
      const res = importSaveJson(text);
      if (res.ok) {
        setRefreshTick((t) => t + 1);
        onSlotsChanged();
        setFeedback('Sauvegardes importées avec succès ✓');
      } else {
        setFeedback(res.error);
      }
    } catch {
      setFeedback('Impossible de lire ce fichier JSON.');
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setFeedback(null);
    onNewGame();
  };

  const cycleNewName = () => {
    setNewName((prev) => generateUniqueSaveName(character, undefined, prev.trim() ? [prev] : []));
  };

  const submitCreateForm = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = newName.trim() || generateUniqueSaveName(character);
    onNewGame(chosen);
  };

  const confirmDelete = (slotId: string) => {
    if (deleteSaveSlot(slotId)) {
      setConfirmDeleteId(null);
      setFeedback('Sauvegarde supprimée. Tes records globaux sont conservés.');
      setRefreshTick((t) => t + 1);
      onSlotsChanged();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-sm animate-screen-fade pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
      role="dialog"
      ref={dialogRef}
      aria-modal="true"
      aria-label="Mes sauvegardes"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700/75 bg-[#0d1322] text-slate-100 shadow-2xl animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderOpen className="h-5 w-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold tracking-wide text-white sm:text-xl truncate">
                Mes sauvegardes
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                {slots.length} {slots.length > 1 ? 'parties indépendantes' : 'partie indépendante'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExport}
              title="Exporter toutes les sauvegardes (JSON)"
              aria-label="Exporter en JSON"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 text-xs font-medium text-amber-200 transition hover:bg-slate-800 hover:text-amber-100 cursor-pointer"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Exporter</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importer une sauvegarde (JSON)"
              aria-label="Importer un JSON"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 text-xs font-medium text-sky-200 transition hover:bg-slate-800 hover:text-sky-100 cursor-pointer"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Importer</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 min-h-[40px] rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Nouvelle partie</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer Mes sauvegardes"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {newGameError && (
          <div className="border-b border-rose-500/30 bg-rose-950/60 px-4 py-2 text-xs font-medium text-rose-200 sm:px-6">
            {newGameError}
          </div>
        )}

        {feedback && (
          <div className="border-b border-slate-800 bg-slate-900/80 px-4 py-2 text-xs text-amber-200 sm:px-6">
            {feedback}
          </div>
        )}

        {creatingNew && (
          <form
            onSubmit={submitCreateForm}
            className="border-b border-amber-500/25 bg-slate-900/90 px-4 py-3.5 sm:px-6 space-y-2.5 animate-modal-in"
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="saves-modal-new-name" className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                Nouvelle partie · {CHARACTER_BY_ID[character].label}
              </label>
              <button
                type="button"
                onClick={() => setCreatingNew(false)}
                aria-label="Annuler la création"
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="saves-modal-new-name"
                type="text"
                maxLength={32}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={generateUniqueSaveName(character)}
                autoFocus
                className="min-w-[180px] flex-1 min-h-[40px] rounded-lg border border-amber-400/50 bg-slate-950 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400/40"
              />
              <button
                type="button"
                onClick={cycleNewName}
                title="Proposer un autre nom unique"
                aria-label="Proposer un autre nom unique"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 cursor-pointer shrink-0"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Créer & jouer</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Nom unique généré automatiquement — tu peux le modifier avant de valider.
            </p>
          </form>
        )}

        <div className="flex-1 overflow-y-auto slim-scroll p-4 sm:p-6">
          {slots.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 py-14 text-center">
              <FolderOpen className="h-10 w-10 text-slate-600" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-200">Aucune sauvegarde pour le moment</h3>
                <p className="max-w-sm text-sm text-slate-400">
                  Lance une nouvelle partie : ta progression sera enregistrée automatiquement à chaque niveau.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-2 min-h-[44px] rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Créer une partie
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/90">
              {slots.map((slot) => {
                const hero = CHARACTER_BY_ID[slot.character];
                const diff = DIFFICULTY_BY_ID[slot.difficulty];
                const isActive = slot.id === activeSlotId;
                const isEditing = editingId === slot.id;
                const isDeleting = confirmDeleteId === slot.id;

                return (
                  <div
                    key={slot.id}
                    className={`py-4 first:pt-0 last:pb-0 transition-colors ${
                      isActive ? 'text-white' : 'text-slate-100'
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <img
                          src={hero.image}
                          alt={hero.label}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 shrink-0 rounded-full object-cover object-top ring-1 ring-slate-600"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          {isEditing ? (
                            <form
                              className="flex flex-wrap items-center gap-2"
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitRename(slot.id);
                              }}
                            >
                              <input
                                type="text"
                                value={draftName}
                                maxLength={40}
                                autoFocus
                                onChange={(e) => setDraftName(e.target.value)}
                                aria-label="Nouveau nom de sauvegarde"
                                className="min-w-[160px] flex-1 rounded-lg border border-amber-400/60 bg-slate-950 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                              />
                              <button
                                type="submit"
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Valider
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="inline-flex min-h-[36px] items-center rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                              >
                                Annuler
                              </button>
                            </form>
                          ) : (
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                              <h3 className="text-base font-semibold text-white truncate max-w-full">
                                {slot.name}
                              </h3>
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-300">
                                {slot.status === 'completed' ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                    <span className="text-emerald-300">Terminée</span>
                                  </>
                                ) : (
                                  <>
                                    <Clock className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                                    <span className="text-amber-200">En cours</span>
                                  </>
                                )}
                              </span>
                              {isActive && (
                                <span className="text-xs text-slate-400">· Dernière jouée</span>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300 tabular-nums">
                            <span
                              className="inline-flex items-center gap-1 font-semibold"
                              style={{ color: hero.accent }}
                              title="Héros verrouillé pour cette campagne"
                            >
                              <Lock className="h-3 w-3 shrink-0" />
                              {hero.label}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span>{diff.label}</span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span>{MODE_LABELS[slot.gameMode]}</span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-slate-100 font-medium">
                              Niv. {slot.currentLevel} ({getLevelName(slot.currentLevel, slot.character)})
                            </span>
                          </div>
                          <div className="text-[11px] italic text-slate-400 truncate">
                            {getHeroCampaign(slot.character).sagaTitle}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400 tabular-nums">
                            <span>
                              Niveaux terminés : {slot.completedLevels.length}/{CAMPAIGN_LEVEL_COUNT}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span>Score total : {slot.totalScore} pts</span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span>{formatDate(slot.updatedAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 sm:justify-end">
                        {isDeleting ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-rose-300 font-medium">Supprimer ?</span>
                            <button
                              type="button"
                              onClick={() => confirmDelete(slot.id)}
                              className="inline-flex min-h-[40px] items-center rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[40px] items-center rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onContinueSlot(slot.id)}
                              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                            >
                              <Play className="h-3.5 w-3.5 shrink-0" />
                              Continuer
                            </button>
                            <button
                              type="button"
                              onClick={() => startRename(slot)}
                              aria-label={`Renommer ${slot.name}`}
                              title="Renommer"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(slot.id);
                              }}
                              aria-label={`Supprimer ${slot.name}`}
                              title="Supprimer"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/70 text-rose-300 transition hover:bg-rose-950/60 hover:text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
