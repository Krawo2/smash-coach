import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppState } from './types';
import { createPersistence, type Persistence, type SaveStatus } from '../platform/persistence';

export const emptyState = (): AppState => ({
  version: 1,
  profile: { playerName: '', mainId: null, secondaryIds: [] },
  sets: [],
  muCharts: [],
  muDocs: [],
  customResources: [],
  plans: [],
  activePlanId: null,
  customIcons: {},
});

/** Übernimmt fehlende Felder aus dem Default, damit ältere Backups weiter laden */
export function normalizeState(raw: unknown): AppState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  const arr = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
  return {
    ...base,
    ...r,
    version: 1,
    profile: { ...base.profile, ...(r.profile ?? {}) },
    sets: arr(r.sets),
    muCharts: arr(r.muCharts),
    muDocs: arr(r.muDocs),
    customResources: arr(r.customResources),
    plans: arr(r.plans),
    activePlanId: r.activePlanId ?? null,
    customIcons: r.customIcons && typeof r.customIcons === 'object' ? r.customIcons : {},
  };
}

type Updater = (draft: AppState) => AppState;

interface StoreValue {
  state: AppState;
  update: (fn: Updater) => void;
  replace: (next: AppState) => void;
  storage: Persistence['kind'];
  saveStatus: SaveStatus;
  saveMessage: string;
}

const StoreContext = createContext<StoreValue | null>(null);

type Phase = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready' };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveMessage, setSaveMessage] = useState('');
  const persistence = useRef<Persistence | null>(null);
  const saved = useRef<AppState | null>(null);

  const start = useCallback(async () => {
    setPhase({ kind: 'loading' });
    try {
      const p = persistence.current ?? (await createPersistence());
      persistence.current = p;
      p.onStatus((s, m) => {
        setSaveStatus(s);
        setSaveMessage(m ?? '');
      });
      const loaded = normalizeState(await p.load());
      saved.current = loaded;
      setState(loaded);
      setPhase({ kind: 'ready' });
    } catch (e) {
      setPhase({ kind: 'error', message: (e as Error).message || 'Unbekannter Fehler' });
    }
  }, []);

  useEffect(() => {
    void start();
  }, [start]);

  // Nur echte Änderungen nach dem Laden speichern
  useEffect(() => {
    const p = persistence.current;
    if (phase.kind !== 'ready' || !p || !saved.current || saved.current === state) return;
    p.save(saved.current, state);
    saved.current = state;
  }, [state, phase]);

  useEffect(() => {
    const flush = () => persistence.current?.flush();
    const onVis = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const update = useCallback((fn: Updater) => setState((s) => fn(s)), []);
  const replace = useCallback((next: AppState) => setState(normalizeState(next)), []);

  if (phase.kind === 'loading') {
    return (
      <div className="splash">
        <div className="logo">Smash<span>Coach</span></div>
        <p className="muted">Daten werden geladen …</p>
      </div>
    );
  }
  if (phase.kind === 'error') {
    return (
      <div className="splash">
        <div className="logo">Smash<span>Coach</span></div>
        <p>Deine Daten konnten nicht geladen werden ({phase.message}).</p>
        <button className="primary" onClick={() => void start()}>Erneut versuchen</button>
      </div>
    );
  }

  return (
    <StoreContext.Provider
      value={{ state, update, replace, storage: persistence.current?.kind ?? 'local', saveStatus, saveMessage }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore außerhalb des StoreProvider');
  return ctx;
}
