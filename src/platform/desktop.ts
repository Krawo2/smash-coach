/**
 * Desktop-App (Tauri): externe Links im System-Browser öffnen, Dateien über den
 * Speichern-Dialog schreiben. Die Plugins werden nur in der Desktop-App geladen.
 */
import { IS_TAURI } from './env';

export async function openExternal(url: string): Promise<void> {
  if (!IS_TAURI) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const { openUrl } = await import('@tauri-apps/plugin-opener');
  await openUrl(url);
}

/** Speichern-Dialog + Datei schreiben. Gibt false zurück, wenn der Nutzer abbricht. */
export async function saveFileDesktop(filename: string, text: string): Promise<boolean> {
  const [{ save }, { writeTextFile }] = await Promise.all([
    import('@tauri-apps/plugin-dialog'),
    import('@tauri-apps/plugin-fs'),
  ]);
  const ext = filename.includes('.') ? filename.split('.').pop()! : 'txt';
  const path = await save({ defaultPath: filename, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (!path) return false;
  await writeTextFile(path, text);
  return true;
}

const isExternal = (href: string) => /^(https?:|mailto:)/i.test(href);

/**
 * In der Desktop-App öffnen Links mit target="_blank" und window.open() sonst nichts.
 * Beides wird auf den System-Browser umgeleitet.
 */
export function installDesktopLinkHandling() {
  if (!IS_TAURI) return;
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || !isExternal(a.href)) return;
      e.preventDefault();
      void openExternal(a.href);
    },
    true,
  );
  const original = window.open.bind(window);
  window.open = (url?: string | URL, target?: string, features?: string) => {
    const href = url ? String(url) : '';
    if (isExternal(href)) {
      void openExternal(href);
      return null;
    }
    return original(url, target, features);
  };
}
