/** API-Schlüssel und Modellname ohne SDK-Import (für leichte Seiten wie das Profil). */
export const CLAUDE_MODEL = 'claude-opus-5-5';

const KEY_STORAGE = 'smash-coach.anthropicKey';

export function loadApiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveApiKey(key: string) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* ignorieren */
  }
}
