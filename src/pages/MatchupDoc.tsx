import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getCharacter } from '../data/characters';
import { DEFAULT_CHECKLIST, MU_SECTIONS, muDocToMarkdown } from '../data/muTemplate';
import { matchupResources } from '../data/resources';
import { useStore } from '../lib/store';
import type { MatchupDoc } from '../lib/types';
import { analyze } from '../lib/analysis';
import { pct, uid } from '../lib/util';
import { CharBadge } from '../components/CharBadge';
import { useDialog } from '../components/Dialogs';
import { CAN_PRINT } from '../platform/files';

export function MatchupDocPage() {
  const { myId, oppId } = useParams();
  const me = getCharacter(myId);
  const opp = getCharacter(oppId);
  const { state, update } = useStore();
  const [newItem, setNewItem] = useState('');
  const dialog = useDialog();

  const existing = state.muDocs.find((d) => d.myCharId === myId && d.oppCharId === oppId);
  const stats = useMemo(() => analyze(state.sets, { myCharId: myId, oppCharId: oppId }), [state.sets, myId, oppId]);

  if (!me || !opp) return <p>Unbekanntes Matchup. <Link to="/charaktere">Zurück</Link></p>;

  const doc: MatchupDoc = existing ?? {
    id: uid(),
    myCharId: me.id,
    oppCharId: opp.id,
    sections: {},
    checklist: DEFAULT_CHECKLIST.map((text) => ({ id: uid(), text, done: false })),
    updatedAt: new Date().toISOString(),
  };

  const save = (fn: (d: MatchupDoc) => MatchupDoc) =>
    update((s) => {
      const current = s.muDocs.find((d) => d.id === doc.id) ?? doc;
      const next = { ...fn(current), updatedAt: new Date().toISOString() };
      const exists = s.muDocs.some((d) => d.id === doc.id);
      return { ...s, muDocs: exists ? s.muDocs.map((d) => (d.id === doc.id ? next : d)) : [...s.muDocs, next] };
    });

  const remove = async () => {
    if (!(await dialog.confirm('MU-Dokument löschen?', { okLabel: 'Löschen', danger: true }))) return;
    update((s) => ({ ...s, muDocs: s.muDocs.filter((d) => d.id !== doc.id) }));
  };

  const chartRatings = state.muCharts
    .filter((c) => c.charId === me.id && c.ratings[opp.id] !== undefined)
    .map((c) => ({ author: c.author, value: c.ratings[opp.id] }));

  return (
    <div>
      <header className="page-head">
        <div className="title-with-badge">
          <CharBadge id={me.id} size={40} />
          <span className="vs">vs</span>
          <CharBadge id={opp.id} size={40} />
          <div>
            <Link to={`/charaktere/${me.id}`} className="muted">← {me.name}</Link>
            <h1>{me.name} vs {opp.name}</h1>
          </div>
        </div>
        <div className="btn-row">
          <button onClick={() => dialog.exportText(`MU ${me.name} vs ${opp.name}.md`, muDocToMarkdown(doc), 'text/markdown')}>Als Markdown</button>
          {CAN_PRINT && <button onClick={() => window.print()}>Drucken</button>}
          {existing && <button className="danger" onClick={remove}>Löschen</button>}
        </div>
      </header>

      <div className="doc-layout">
        <div>
          {MU_SECTIONS.map((sec) => (
            <section key={sec.key} className="card doc-section">
              <h2>{sec.title}</h2>
              <textarea
                rows={4}
                placeholder={sec.hint}
                value={doc.sections[sec.key] ?? ''}
                onChange={(e) => save((d) => ({ ...d, sections: { ...d.sections, [sec.key]: e.target.value } }))}
              />
            </section>
          ))}
        </div>

        <aside>
          <section className="card">
            <h2>MU-Plan</h2>
            <ul className="plain">
              {doc.checklist.map((c) => (
                <li key={c.id} className={`plan-item ${c.done ? 'done' : ''}`}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={c.done}
                      onChange={() => save((d) => ({ ...d, checklist: d.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) }))}
                    />
                    <span>{c.text}</span>
                  </label>
                  <button className="link small" onClick={() => save((d) => ({ ...d, checklist: d.checklist.filter((x) => x.id !== c.id) }))}>✕</button>
                </li>
              ))}
            </ul>
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newItem.trim()) return;
                save((d) => ({ ...d, checklist: [...d.checklist, { id: uid(), text: newItem.trim(), done: false }] }));
                setNewItem('');
              }}
            >
              <input placeholder="Neue Aufgabe" value={newItem} onChange={(e) => setNewItem(e.target.value)} />
              <button type="submit">+</button>
            </form>
          </section>

          <section className="card">
            <h2>Meine Bilanz</h2>
            {stats.decidedGames === 0 ? (
              <p className="muted small">Noch keine Games in diesem Matchup erfasst.</p>
            ) : (
              <>
                <p>
                  {stats.wins}/{stats.decidedGames} Games gewonnen ({pct(stats.wins, stats.decidedGames)})
                </p>
                {stats.mistakes.length > 0 && (
                  <>
                    <h3>Häufigste Fehler im MU</h3>
                    <ul className="small">
                      {stats.mistakes.slice(0, 5).map((m) => (
                        <li key={m.mistake.id}>{m.mistake.label} ({m.count}×)</li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
            {chartRatings.length > 0 && (
              <>
                <h3>MU-Chart-Wertungen</h3>
                <ul className="small">
                  {chartRatings.map((r) => (
                    <li key={r.author}>{r.author}: {r.value > 0 ? '+' : ''}{r.value}</li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card">
            <h2>Ressourcen</h2>
            <ul className="link-list">
              {matchupResources(me, opp).map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noreferrer">{l.title} ↗</a>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
