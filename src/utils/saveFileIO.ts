import { MAX_SAVE_JSON_BYTES, exportSaveJson, importSaveJson, loadSave, type SaveDataV2 } from '../game/storage';

/**
 * Triggers a JSON download of the current save state.
 * Defers revoking the object URL so mobile browsers/WebViews can finish reading it.
 */
export function downloadSaveJsonFile(): void {
  const json = exportSaveJson(loadSave());
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chrystmaze-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Reads and validates an imported JSON save file before persisting it.
 */
export async function importSaveJsonFile(
  file: File,
): Promise<{ ok: true; save: SaveDataV2 } | { ok: false; error: string }> {
  if (file.size > MAX_SAVE_JSON_BYTES) {
    return { ok: false, error: 'Fichier trop volumineux (max. 1 Mo).' };
  }
  try {
    const text = await file.text();
    return importSaveJson(text);
  } catch {
    return { ok: false, error: 'Impossible de lire ce fichier de sauvegarde.' };
  }
}
