/** true im Build für die Online-Version (claude.ai-Artefakt), sonst lokale Web-App */
export const IS_ARTIFACT = import.meta.env.VITE_TARGET === 'artifact';

/** true, wenn die App in der Desktop-Version (Tauri) läuft */
export const IS_TAURI = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

type ClaudeUse = (name: string) => Promise<unknown>;

/** Wartet kurz auf die vom Artefakt-Host bereitgestellte claude.use-Funktion */
async function getUse(): Promise<ClaudeUse | null> {
  for (let i = 0; i < 30; i++) {
    const use = (window as unknown as { claude?: { use?: ClaudeUse } }).claude?.use;
    if (typeof use === 'function') return use;
    await new Promise((r) => setTimeout(r, 100));
  }
  return null;
}

/** Liefert eine Fähigkeit des Artefakt-Hosts oder null, wenn sie hier nicht verfügbar ist */
export async function useCapability<T>(name: string): Promise<T | null> {
  if (!IS_ARTIFACT) return null;
  const use = await getUse();
  if (!use) return null;
  try {
    return ((await use(name)) as T) ?? null;
  } catch {
    return null;
  }
}
