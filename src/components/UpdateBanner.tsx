import { useEffect, useState } from 'react';
import { IS_TAURI } from '../platform/env';
import type { Update } from '../platform/updater';

type State =
  | { kind: 'idle' }
  | { kind: 'available'; update: Update }
  | { kind: 'installing'; update: Update; progress: number | null }
  | { kind: 'error'; message: string };

/** Hinweis oben in der Desktop-App, wenn eine neue Version bereitsteht. Im Browser unsichtbar. */
export function UpdateBanner() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!IS_TAURI) return;
    let cancelled = false;
    import('../platform/updater')
      .then((m) => m.checkForUpdate())
      .then((update) => {
        if (!cancelled && update) setState({ kind: 'available', update });
      })
      // offline oder noch kein signiertes Release: still ignorieren
      .catch((e) => console.warn('Update-Prüfung fehlgeschlagen:', e));
    return () => {
      cancelled = true;
    };
  }, []);

  if (!IS_TAURI || hidden || state.kind === 'idle') return null;

  const install = async (update: Update) => {
    setState({ kind: 'installing', update, progress: null });
    try {
      const m = await import('../platform/updater');
      await m.installUpdate(update, (progress) => setState({ kind: 'installing', update, progress }));
    } catch (e) {
      setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <div className="update-banner" role="status">
      {state.kind === 'available' && (
        <>
          <span>
            <b>Neue Version {state.update.version}</b> ist verfügbar (du hast {state.update.currentVersion}).
          </span>
          <button className="primary" onClick={() => install(state.update)}>
            Jetzt aktualisieren
          </button>
          <button onClick={() => setHidden(true)}>Später</button>
        </>
      )}
      {state.kind === 'installing' && (
        <span>
          Update auf {state.update.version} wird installiert
          {state.progress !== null ? ` … ${Math.round(state.progress * 100)}%` : ' …'} Die App startet danach neu.
        </span>
      )}
      {state.kind === 'error' && (
        <>
          <span>Update fehlgeschlagen: {state.message}</span>
          <button onClick={() => setHidden(true)}>Schließen</button>
        </>
      )}
    </div>
  );
}
