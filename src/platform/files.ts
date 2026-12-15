import { IS_ARTIFACT, IS_TAURI, useCapability } from './env';
import { saveFileDesktop } from './desktop';

interface Downloads {
  save(req: { filename: string; data: string }): Promise<{ status: string }>;
}

export type SaveOutcome = 'saved' | 'declined' | 'unavailable';

/** Bietet eine Textdatei zum Download an. "unavailable" → Aufrufer zeigt den Text zum Kopieren an. */
export async function saveTextFile(filename: string, text: string, mime = 'text/plain'): Promise<SaveOutcome> {
  if (IS_TAURI) {
    try {
      return (await saveFileDesktop(filename, text)) ? 'saved' : 'declined';
    } catch {
      return 'unavailable';
    }
  }
  if (!IS_ARTIFACT) {
    const blob = new Blob([text], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'saved';
  }
  const downloads = await useCapability<Downloads>('downloads');
  if (!downloads) return 'unavailable';
  try {
    await downloads.save({ filename, data: text });
    return 'saved';
  } catch (e) {
    const code = (e as { code?: string }).code;
    return code === 'declined' || code === 'rate_limited' ? 'declined' : 'unavailable';
  }
}

export function readFileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

/** Drucken ist in der Online-Version vom Host blockiert; die macOS/Linux-Webviews können nicht drucken */
export const CAN_PRINT = !IS_ARTIFACT && (!IS_TAURI || /Windows/i.test(navigator.userAgent));
