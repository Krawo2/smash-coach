import { findCharacterId } from '../data/characters';

/**
 * Icons, die im Projekt unter src/assets/icons/ liegen, werden beim Build
 * eingebunden. Der Dateiname bestimmt den Charakter (z. B. mario.png,
 * "Donkey Kong.webp"). Liegen dort keine Dateien, ist die Liste leer.
 */
const bundled = import.meta.glob('../assets/icons/*.{png,webp,jpg,jpeg,svg,gif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

export const BUNDLED_ICONS: Record<string, string> = {};
for (const [path, url] of Object.entries(bundled)) {
  const id = findCharacterId(path.split('/').pop() ?? '');
  if (id) BUNDLED_ICONS[id] = url;
}

const ICON_SIZE = 128;

/** Verkleinert ein Bild auf max. 128 px (quadratisch, zentriert) und liefert eine Data-URL */
export function imageFileToIcon(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error(`${file.name} ist kein Bild`));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, ICON_SIZE / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = ICON_SIZE;
      canvas.height = ICON_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas nicht verfügbar'));
        return;
      }
      ctx.drawImage(img, (ICON_SIZE - w) / 2, (ICON_SIZE - h) / 2, w, h);
      URL.revokeObjectURL(url);
      const webp = canvas.toDataURL('image/webp', 0.85);
      resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`${file.name} konnte nicht gelesen werden`));
    };
    img.src = url;
  });
}

export interface IconImportResult {
  icons: Record<string, string>;
  unmatched: string[];
  failed: string[];
}

/** Ordnet mehrere Bilddateien anhand des Dateinamens Charakteren zu */
export async function importIconFiles(files: File[]): Promise<IconImportResult> {
  const result: IconImportResult = { icons: {}, unmatched: [], failed: [] };
  for (const file of files) {
    const id = findCharacterId(file.name);
    if (!id) {
      result.unmatched.push(file.name);
      continue;
    }
    try {
      result.icons[id] = await imageFileToIcon(file);
    } catch {
      result.failed.push(file.name);
    }
  }
  return result;
}
