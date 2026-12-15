import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AppState } from './types';

const STORAGE_KEY = 'smash-coach-v1';

export const emptyState = (): AppState => ({
  version: 1,
  profile: { playerName: '', mainId: null, secondaryIds: [] },
  sets: [],
  muCharts: [],
  muDocs: [],
  customResources: [],
  plans: [],
  activePlanId: null,
});

/** Übernimmt fehlende Felder aus dem Default, damit ältere Backups weiter laden */
export function normalizeState(raw: unknown): AppState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppState>;
  return {
    ...base,
    ...r,
    version: 1,
    profile: { ...base.profile, ...(r.profile ?? {}) },
  };
}

function load(): AppState {
  try {
    const txt = localStorage.getItem(STORAGE_KEY);
    return txt ? normalizeState(JSON.parse(txt)) : emptyState();
  } catch {
    return emptyState();
  }
}

type Updater = (draft: AppState) => AppState;

interface StoreValue {
  state: AppState;
  update: (fn: Updater) => void;
  replace: (next: AppState) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const update = useCallback((fn: Updater) => setState((s) => fn(s)), []);
  const replace = useCallback((next: AppState) => setState(normalizeState(next)), []);

  return <StoreContext.Provider value={{ state, update, replace }}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore außerhalb des StoreProvider');
  return ctx;
}
