import { useRef } from 'react';
import { emptyState, useStore } from '../lib/store';
import { CharacterSelect } from '../components/CharacterSelect';
import { CharLabel } from '../components/CharBadge';
import { readFileText } from '../platform/files';
import { useDialog } from '../components/Dialogs';
import { today } from '../lib/util';

export function ProfilePage() {
  const { state, update, replace, storage } = useStore();
  const dialog = useDialog();
  const { profile } = state;
  const fileRef = useRef<HTMLInputElement>(null);

  const setProfile = (patch: Partial<typeof profile>) => update((s) => ({ ...s, profile: { ...s.profile, ...patch } }));

  const importBackup = async (file: File) => {
    try {
      const data = JSON.parse(await readFileText(file));
      if (!(await dialog.confirm('Alle aktuellen Daten durch das Backup ersetzen?', { okLabel: 'Ersetzen', danger: true }))) return;
      replace(data);
    } catch (e) {
      void dialog.notify(`Backup konnte nicht gelesen werden: ${(e as Error).message}`);
    }
  };

  return (
    <div>
      <header className="page-head">
        <h1>Profil & Daten</h1>
      </header>

      <section className="card form-grid">
        <label>
          Spielername
          <input value={profile.playerName} onChange={(e) => setProfile({ playerName: e.target.value })} />
        </label>
        <label>
          Main
          <CharacterSelect value={profile.mainId} onChange={(v) => setProfile({ mainId: v })} />
        </label>
        <div className="span-2">
          <div className="label">Secondaries / Pocket</div>
          <div className="inline-list">
            {profile.secondaryIds.map((id) => (
              <span key={id} className="pill-removable">
                <CharLabel id={id} />
                <button className="link" onClick={() => setProfile({ secondaryIds: profile.secondaryIds.filter((x) => x !== id) })}>✕</button>
              </span>
            ))}
            <CharacterSelect
              value={null}
              placeholder="+ hinzufügen"
              onChange={(v) => v && !profile.secondaryIds.includes(v) && setProfile({ secondaryIds: [...profile.secondaryIds, v] })}
            />
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Daten</h2>
        <p className="muted small">
          {storage === 'cloud'
            ? 'Deine Daten liegen privat in deinem Claude-Konto: nur du siehst sie, auch auf anderen Geräten. Ein Backup schadet trotzdem nicht.'
            : 'Alle Daten liegen nur lokal in diesem Browser. Mach regelmäßig ein Backup, besonders bevor du den Browser-Speicher leerst.'}
          {' '}Aktuell: {state.sets.length} Sets, {state.muDocs.length} MU-Dokumente, {state.muCharts.length} MU-Charts, {state.plans.length} Pläne.
        </p>
        <div className="btn-row">
          <button className="primary" onClick={() => dialog.exportText(`smash-coach-backup-${today()}.json`, JSON.stringify(state, null, 2), 'application/json')}>
            Backup exportieren
          </button>
          <button onClick={() => fileRef.current?.click()}>Backup importieren</button>
          <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importBackup(f); }} />
          <button
            className="danger"
            onClick={async () =>
              (await dialog.confirm('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.', { okLabel: 'Alles löschen', danger: true })) &&
              replace(emptyState())
            }
          >
            Alles zurücksetzen
          </button>
        </div>
      </section>
    </div>
  );
}
