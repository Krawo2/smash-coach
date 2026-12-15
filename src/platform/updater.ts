/**
 * Automatische Updates der Desktop-App. Die App fragt beim Start
 * github.com/Krawo2/smash-coach/releases/latest/download/latest.json ab; neue Versionen
 * sind signiert und werden vor der Installation geprüft.
 */
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';

export type { Update };

export async function checkForUpdate(): Promise<Update | null> {
  return await check();
}

/** Lädt das Update herunter, installiert es und startet die App neu. `onProgress` bekommt 0–1 (oder null, wenn die Größe unbekannt ist). */
export async function installUpdate(update: Update, onProgress: (fraction: number | null) => void): Promise<void> {
  let total = 0;
  let done = 0;
  await update.downloadAndInstall((event) => {
    if (event.event === 'Started') total = event.data.contentLength ?? 0;
    else if (event.event === 'Progress') {
      done += event.data.chunkLength;
      onProgress(total ? Math.min(1, done / total) : null);
    } else if (event.event === 'Finished') onProgress(1);
  });
  // Unter Windows beendet sich die App beim Installieren bereits selbst.
  await relaunch();
}
