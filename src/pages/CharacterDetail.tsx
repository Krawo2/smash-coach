import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CHARACTERS, findCharacterId, getCharacter, type Character } from '../data/characters';
import { characterResources, GENERAL_RESOURCES, MECHANIC_GUIDES, type ResourceLink } from '../data/resources';
import { useStore } from '../lib/store';
import type { MuChart } from '../lib/types';
import { uid } from '../lib/util';
import { CharBadge, CharLabel } from '../components/CharBadge';
import { CharacterSelect } from '../components/CharacterSelect';
import { readFileText } from '../platform/files';
import { useDialog } from '../components/Dialogs';
import { imageFileToIcon } from '../lib/icons';

type Tab = 'resources' | 'chart' | 'docs';

export function CharacterDetail() {
  const { charId } = useParams();
  const ch = getCharacter(charId);
  const [tab, setTab] = useState<Tab>('resources');
  if (!ch) return <p>Unbekannter Charakter. <Link to="/charaktere">Zurück</Link></p>;

  return (
    <div>
      <header className="page-head">
        <div className="title-with-badge">
          <IconEditor ch={ch} />
          <div>
            <Link to="/charaktere" className="muted">← Charaktere</Link>
            <h1>{ch.name}</h1>
            <span className="muted small">Fighter #{ch.number} · Gewichtsklasse: {ch.weight}</span>
          </div>
        </div>
      </header>
      <div className="tabs">
        <button className={`tab ${tab === 'resources' ? 'active' : ''}`} onClick={() => setTab('resources')}>Ressourcen & Guides</button>
        <button className={`tab ${tab === 'chart' ? 'active' : ''}`} onClick={() => setTab('chart')}>MU-Charts</button>
        <button className={`tab ${tab === 'docs' ? 'active' : ''}`} onClick={() => setTab('docs')}>MU-Dokumente</button>
      </div>
      {tab === 'resources' && <ResourcesTab ch={ch} />}
      {tab === 'chart' && <ChartTab ch={ch} />}
      {tab === 'docs' && <DocsTab ch={ch} />}
    </div>
  );
}

function LinkList({ links }: { links: ResourceLink[] }) {
  return (
    <ul className="link-list">
      {links.map((l) => (
        <li key={l.url}>
          <span className="pill">{l.kind}</span>
          <a href={l.url} target="_blank" rel="noreferrer">{l.title} ↗</a>
          {l.description && <span className="muted small"> {l.description}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Großes Icon mit Hochladen / Zurücksetzen eines eigenen Icons */
function IconEditor({ ch }: { ch: Character }) {
  const { state, update } = useStore();
  const dialog = useDialog();
  const fileRef = useRef<HTMLInputElement>(null);
  const hasCustom = Boolean(state.customIcons[ch.id]);

  const upload = async (file: File) => {
    try {
      const icon = await imageFileToIcon(file);
      update((s) => ({ ...s, customIcons: { ...s.customIcons, [ch.id]: icon } }));
    } catch (e) {
      void dialog.notify((e as Error).message);
    }
  };

  const reset = () =>
    update((s) => {
      const customIcons = { ...s.customIcons };
      delete customIcons[ch.id];
      return { ...s, customIcons };
    });

  return (
    <div className="icon-editor">
      <button className="icon-button" title="Eigenes Icon hochladen" onClick={() => fileRef.current?.click()}>
        <CharBadge id={ch.id} size={56} />
        <span className="icon-edit-hint">✎</span>
      </button>
      {hasCustom && (
        <button className="link small" onClick={reset}>Icon zurücksetzen</button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void upload(f);
        }}
      />
    </div>
  );
}

function ResourcesTab({ ch }: { ch: Character }) {
  const { state, update } = useStore();
  const [form, setForm] = useState({ title: '', url: '', note: '' });
  const custom = state.customResources.filter((r) => r.charId === ch.id);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.url.trim()) return;
    update((s) => ({
      ...s,
      customResources: [...s.customResources, { id: uid(), charId: ch.id, title: form.title.trim() || form.url, url: form.url.trim(), note: form.note.trim() }],
    }));
    setForm({ title: '', url: '', note: '' });
  };

  return (
    <div className="two-col">
      <section className="card">
        <h2>{ch.name}: Frame Data, Wiki & Guides</h2>
        <LinkList links={characterResources(ch)} />
        <h3>Meine Links</h3>
        <p className="muted small">Discord-Server, Google-Docs von Pros, Lieblings-Guides: alles, was du für diesen Charakter sammeln willst.</p>
        {custom.length > 0 && (
          <ul className="link-list">
            {custom.map((r) => (
              <li key={r.id}>
                <span className="pill">Eigene</span>
                <a href={r.url} target="_blank" rel="noreferrer">{r.title} ↗</a>
                {r.note && <span className="muted small"> {r.note}</span>}
                <button className="link" onClick={() => update((s) => ({ ...s, customResources: s.customResources.filter((x) => x.id !== r.id) }))}>✕</button>
              </li>
            ))}
          </ul>
        )}
        <form className="inline-form" onSubmit={add}>
          <input placeholder="Titel" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input placeholder="https://…" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <input placeholder="Notiz" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <button type="submit">Hinzufügen</button>
        </form>
      </section>
      <section className="card">
        <h2>Mechanik-Guides</h2>
        <LinkList links={MECHANIC_GUIDES} />
        <h2>Allgemein</h2>
        <LinkList links={GENERAL_RESOURCES} />
      </section>
    </div>
  );
}

const RATING_LABEL: Record<number, string> = { [-3]: '-3', [-2]: '-2', [-1]: '-1', 0: '±0', 1: '+1', 2: '+2', 3: '+3' };

function ChartTab({ ch }: { ch: Character }) {
  const { state, update } = useStore();
  const charts = state.muCharts.filter((c) => c.charId === ch.id);
  const [editId, setEditId] = useState<string | null>(charts[0]?.id ?? null);
  const [newAuthor, setNewAuthor] = useState('');
  const [newSource, setNewSource] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const dialog = useDialog();

  const addChart = (chart: MuChart) => {
    update((s) => ({ ...s, muCharts: [...s.muCharts, chart] }));
    setEditId(chart.id);
  };

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    addChart({ id: uid(), charId: ch.id, author: newAuthor.trim() || 'Ich', sourceUrl: newSource.trim(), ratings: {}, updatedAt: new Date().toISOString() });
    setNewAuthor('');
    setNewSource('');
  };

  const setRating = (chartId: string, oppId: string, val: string) =>
    update((s) => ({
      ...s,
      muCharts: s.muCharts.map((c) => {
        if (c.id !== chartId) return c;
        const ratings = { ...c.ratings };
        if (val === '') delete ratings[oppId];
        else ratings[oppId] = Number(val);
        return { ...c, ratings, updatedAt: new Date().toISOString() };
      }),
    }));

  const remove = async (id: string) => {
    if (!(await dialog.confirm('MU-Chart löschen?', { okLabel: 'Löschen', danger: true }))) return;
    update((s) => ({ ...s, muCharts: s.muCharts.filter((c) => c.id !== id) }));
  };

  const importFile = async (file: File) => {
    try {
      const chart = parseChartImport(JSON.parse(await readFileText(file)), ch.id);
      addChart(chart);
      void dialog.notify(`Importiert: ${Object.keys(chart.ratings).length} Wertungen von „${chart.author}“.`);
    } catch (err) {
      void dialog.notify(`Import fehlgeschlagen: ${(err as Error).message}`);
    }
  };

  const avg = (oppId: string) => {
    const vals = charts.map((c) => c.ratings[oppId]).filter((v) => v !== undefined);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  const opponents = CHARACTERS.filter((c) => c.id !== ch.id);

  return (
    <div>
      <section className="card">
        <h2>MU-Charts für {ch.name}</h2>
        <p className="muted small">
          Trage dein eigenes Chart ein oder übertrage das Chart eines Pro-Spielers mit Quelle (Video, Tweet, Doc).
          Skala −3 (stark im Nachteil) bis +3 (stark im Vorteil). Mehrere Charts werden nebeneinander verglichen und gemittelt.
          Pro-Charts findest du über den Ressourcen-Tab („YouTube: MU-Charts von Pros“).
        </p>
        <form className="inline-form" onSubmit={create}>
          <input placeholder="Autor (z. B. Pro-Spieler oder „Ich“)" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} />
          <input placeholder="Quelle (URL, optional)" value={newSource} onChange={(e) => setNewSource(e.target.value)} />
          <button type="submit">Neues Chart</button>
          <button type="button" onClick={() => fileRef.current?.click()}>JSON importieren</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importFile(f); }} />
        </form>
        <details className="small muted">
          <summary>Import-Format</summary>
          <pre>{`{
  "author": "Spielername",
  "sourceUrl": "https://…",
  "ratings": { "Pikachu": -1, "steve": -2, "Mario": 0 }
}`}</pre>
          Schlüssel dürfen Charakternamen oder IDs sein.
        </details>
      </section>

      {charts.length > 0 && (
        <section className="card table-wrap">
          <div className="filters">
            <label>
              Bearbeiten
              <select value={editId ?? ''} onChange={(e) => setEditId(e.target.value)}>
                {charts.map((c) => <option key={c.id} value={c.id}>{c.author}</option>)}
              </select>
            </label>
          </div>
          <table className="chart-table">
            <thead>
              <tr>
                <th>Gegner</th>
                {charts.map((c) => (
                  <th key={c.id}>
                    {c.sourceUrl ? <a href={c.sourceUrl} target="_blank" rel="noreferrer">{c.author} ↗</a> : c.author}
                    <div className="btn-row">
                      <button className="link small" onClick={() => dialog.exportText(`mu-chart-${ch.id}-${c.author}.json`, JSON.stringify(exportChart(c), null, 2), 'application/json')}>Export</button>
                      <button className="link small" onClick={() => remove(c.id)}>✕</button>
                    </div>
                  </th>
                ))}
                {charts.length > 1 && <th>Ø</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {opponents.map((opp) => {
                const a = avg(opp.id);
                return (
                  <tr key={opp.id}>
                    <td><CharLabel id={opp.id} /></td>
                    {charts.map((c) => {
                      const v = c.ratings[opp.id];
                      return (
                        <td key={c.id} className={`rating r${v ?? 'x'}`}>
                          {c.id === editId ? (
                            <select value={v ?? ''} onChange={(e) => setRating(c.id, opp.id, e.target.value)}>
                              <option value="">–</option>
                              {[3, 2, 1, 0, -1, -2, -3].map((r) => <option key={r} value={r}>{RATING_LABEL[r]}</option>)}
                            </select>
                          ) : (
                            v !== undefined ? RATING_LABEL[v] : '–'
                          )}
                        </td>
                      );
                    })}
                    {charts.length > 1 && (
                      <td className={`rating r${a === null ? 'x' : Math.round(a)}`}>{a === null ? '–' : (a > 0 ? '+' : '') + a.toFixed(1)}</td>
                    )}
                    <td><Link to={`/mu/${ch.id}/${opp.id}`} className="small">MU-Doc</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

function exportChart(c: MuChart) {
  return { author: c.author, sourceUrl: c.sourceUrl, charId: c.charId, ratings: c.ratings };
}

export function parseChartImport(raw: unknown, charId: string): MuChart {
  if (!raw || typeof raw !== 'object') throw new Error('Kein JSON-Objekt');
  const r = raw as { author?: unknown; sourceUrl?: unknown; ratings?: unknown };
  if (!r.ratings || typeof r.ratings !== 'object') throw new Error('Feld „ratings“ fehlt');
  const ratings: Record<string, number> = {};
  const unknown: string[] = [];
  for (const [k, v] of Object.entries(r.ratings as Record<string, unknown>)) {
    const id = findCharacterId(k);
    const n = Number(v);
    if (!id) unknown.push(k);
    else if (!Number.isNaN(n)) ratings[id] = Math.max(-3, Math.min(3, Math.round(n)));
  }
  if (unknown.length) console.warn('Unbekannte Charaktere im Import:', unknown);
  return {
    id: uid(),
    charId,
    author: typeof r.author === 'string' && r.author ? r.author : 'Import',
    sourceUrl: typeof r.sourceUrl === 'string' ? r.sourceUrl : '',
    ratings,
    updatedAt: new Date().toISOString(),
  };
}

function DocsTab({ ch }: { ch: Character }) {
  const { state } = useStore();
  const navigate = useNavigate();
  const [opp, setOpp] = useState<string | null>(null);
  const docs = state.muDocs.filter((d) => d.myCharId === ch.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <section className="card">
      <h2>Matchup-Dokumente ({ch.name} vs …)</h2>
      <div className="inline-form">
        <CharacterSelect value={opp} onChange={setOpp} placeholder="Gegner wählen" />
        <button className="primary" disabled={!opp} onClick={() => opp && navigate(`/mu/${ch.id}/${opp}`)}>
          Dokument öffnen / anlegen
        </button>
      </div>
      {docs.length === 0 ? (
        <p className="muted">Noch keine MU-Dokumente.</p>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => {
            const filled = Object.values(d.sections).filter((v) => v.trim()).length;
            const done = d.checklist.filter((c) => c.done).length;
            return (
              <li key={d.id}>
                <Link to={`/mu/${d.myCharId}/${d.oppCharId}`}>
                  <CharLabel id={d.oppCharId} />
                </Link>
                <span className="muted small">
                  {filled} Abschnitte · MU-Plan {done}/{d.checklist.length} · {new Date(d.updatedAt).toLocaleDateString('de-DE')}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
