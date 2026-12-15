import type { AppState } from '../lib/types';
import { IS_ARTIFACT, useCapability } from './env';

/**
 * Speicherschicht.
 * - Lokal: der ganze Zustand als JSON in localStorage.
 * - Online (Artefakt): private Dokumente des Nutzers unter data/users/<id>/…
 *   Ein Dokument pro Set / MU-Dokument / MU-Chart / Plan, damit kein Dokument
 *   an die Größengrenze stößt. Geschrieben werden nur geänderte Einträge,
 *   pro Dokument gebündelt und nacheinander.
 */

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface Persistence {
  /** 'cloud' = im Claude-Konto, 'local' = nur dieser Browser */
  kind: 'cloud' | 'local';
  load(): Promise<unknown | null>;
  /** Wird nach jeder Zustandsänderung mit altem und neuem Zustand aufgerufen */
  save(prev: AppState, next: AppState): void;
  /** Ausstehende Schreibvorgänge sofort ausführen */
  flush(): void;
  onStatus(cb: (s: SaveStatus, message?: string) => void): void;
}

const STORAGE_KEY = 'smash-coach-v1';

function localPersistence(): Persistence {
  let statusCb: (s: SaveStatus, m?: string) => void = () => {};
  return {
    kind: 'local',
    async load() {
      try {
        const txt = localStorage.getItem(STORAGE_KEY);
        return txt ? JSON.parse(txt) : null;
      } catch {
        return null;
      }
    },
    save(_prev, next) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        statusCb('saved');
      } catch {
        statusCb('error', 'Speichern im Browser nicht möglich.');
      }
    },
    flush() {},
    onStatus(cb) {
      statusCb = cb;
    },
  };
}

// ---- Online-Speicher -------------------------------------------------------

interface Snap {
  exists: boolean;
  id: string;
  data(): Record<string, unknown> | undefined;
}
interface DocRef {
  get(): Promise<Snap>;
  set(d: Record<string, unknown>): Promise<void>;
  delete(): Promise<void>;
  collection(p: string): ColRef;
}
interface ColRef {
  get(): Promise<{ docs: Snap[] }>;
  doc(id: string): DocRef;
}
interface Db {
  doc(p: string): DocRef;
}
interface User {
  id(): Promise<string | null>;
}

const LISTS = ['sets', 'muDocs', 'muCharts', 'plans'] as const;
type ListKey = (typeof LISTS)[number];

/** Dokument-IDs dürfen nur bestimmte Zeichen enthalten */
const safeId = (id: string) => id.replace(/[^A-Za-z0-9_\-.~:@+]/g, '_');

/** Entfernt undefined-Werte und gefrorene Objekte */
const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

const settingsOf = (s: AppState) => ({
  version: s.version,
  profile: s.profile,
  activePlanId: s.activePlanId,
  customResources: s.customResources,
});

class DocWriter {
  private pending = new Map<string, Record<string, unknown> | null>();
  private inflight = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private errors = 0;

  constructor(
    private ref: (path: string) => DocRef,
    private status: (s: SaveStatus, m?: string) => void,
  ) {}

  schedule(path: string, data: Record<string, unknown> | null) {
    this.pending.set(path, data);
    this.status('saving');
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 800);
  }

  flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    for (const path of [...this.pending.keys()]) {
      if (!this.inflight.has(path)) void this.write(path);
    }
  }

  private async write(path: string) {
    const data = this.pending.get(path);
    this.pending.delete(path);
    this.inflight.add(path);
    try {
      const ref = this.ref(path);
      if (data === null || data === undefined) await ref.delete();
      else await ref.set(plain(data));
    } catch (e) {
      const err = e as { code?: string; message?: string };
      // Bei vorübergehenden Fehlern einmal erneut versuchen
      if (err.code === 'unavailable' && !this.pending.has(path)) {
        this.pending.set(path, data ?? null);
        setTimeout(() => this.flush(), 1500 + Math.random() * 1000);
      }
      this.errors++;
      this.status(
        'error',
        err.code === 'quota_exceeded'
          ? 'Speicherplatz voll: Lösche alte Sets oder Pläne.'
          : 'Speichern fehlgeschlagen. Änderungen bleiben bis zum Neuladen erhalten.',
      );
    } finally {
      this.inflight.delete(path);
    }
    if (this.pending.has(path)) {
      void this.write(path);
    } else if (this.pending.size === 0 && this.inflight.size === 0) {
      if (this.errors === 0) this.status('saved');
      this.errors = 0;
    }
  }
}

async function cloudPersistence(): Promise<Persistence | null> {
  const [db, user] = await Promise.all([useCapability<Db>('db'), useCapability<User>('user')]);
  if (!db || !user) return null;
  const uid = await user.id();
  if (!uid) return null;

  const base = `data/users/${uid}/settings`;
  let statusCb: (s: SaveStatus, m?: string) => void = () => {};
  const writer = new DocWriter((p) => db.doc(p), (s, m) => statusCb(s, m));
  const listPath = (key: ListKey, id: string) => `${base}/${key}/${safeId(id)}`;

  return {
    kind: 'cloud',
    async load() {
      const timeout = new Promise<never>((_, rej) =>
        setTimeout(() => rej(new Error('Zeitüberschreitung beim Laden')), 10000),
      );
      const read = async () => {
        const settingsRef = db.doc(base);
        const [settings, ...lists] = await Promise.all([
          settingsRef.get(),
          ...LISTS.map((k) => settingsRef.collection(k).get()),
        ]);
        const result: Record<string, unknown> = settings.exists ? plain(settings.data()!) : {};
        LISTS.forEach((k, i) => {
          result[k] = (lists[i] as { docs: Snap[] }).docs.filter((d) => d.exists).map((d) => plain(d.data()!));
        });
        const icons = await settingsRef.collection('icons').get();
        result.customIcons = Object.fromEntries(
          icons.docs.filter((d) => d.exists).map((d) => {
            const v = d.data() as { charId: string; url: string };
            return [v.charId, v.url];
          }),
        );
        const empty = !settings.exists && LISTS.every((k) => (result[k] as unknown[]).length === 0) && icons.docs.length === 0;
        return empty ? null : result;
      };
      return Promise.race([read(), timeout]);
    },
    save(prev, next) {
      const ps = settingsOf(prev);
      const ns = settingsOf(next);
      if (
        ps.profile !== ns.profile ||
        ps.activePlanId !== ns.activePlanId ||
        ps.customResources !== ns.customResources ||
        prev === next
      ) {
        writer.schedule(base, ns);
      }
      for (const key of LISTS) {
        const before = new Map((prev[key] as { id: string }[]).map((x) => [x.id, x]));
        const after = next[key] as { id: string }[];
        if (before.size === 0 && after.length === 0) continue;
        if ((prev[key] as unknown) === (next[key] as unknown) && prev !== next) continue;
        for (const item of after) {
          if (before.get(item.id) !== item) writer.schedule(listPath(key, item.id), item as unknown as Record<string, unknown>);
          before.delete(item.id);
        }
        for (const id of before.keys()) writer.schedule(listPath(key, id), null);
      }
      if (prev.customIcons !== next.customIcons) {
        const iconPath = (charId: string) => `${base}/icons/${safeId(charId)}`;
        for (const [charId, url] of Object.entries(next.customIcons)) {
          if (prev.customIcons[charId] !== url) writer.schedule(iconPath(charId), { charId, url });
        }
        for (const charId of Object.keys(prev.customIcons)) {
          if (!(charId in next.customIcons)) writer.schedule(iconPath(charId), null);
        }
      }
    },
    flush: () => writer.flush(),
    onStatus(cb) {
      statusCb = cb;
    },
  };
}

/** Wählt die passende Speicherung. In der Online-Version ohne Konto-Speicher: Browser als Notlösung. */
export async function createPersistence(): Promise<Persistence> {
  if (IS_ARTIFACT) {
    const cloud = await cloudPersistence();
    if (cloud) return cloud;
  }
  return localPersistence();
}
