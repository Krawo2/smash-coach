import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { analyze } from '../lib/analysis';
import { CATEGORIES } from '../data/mistakes';
import { CharacterSelect } from '../components/CharacterSelect';
import { CharLabel } from '../components/CharBadge';
import { pct } from '../lib/util';

export function AnalysisPage() {
  const { state } = useStore();
  const [myCharId, setMyCharId] = useState<string | null>(state.profile.mainId);
  const [lastSets, setLastSets] = useState<number>(0);
  const [openMistake, setOpenMistake] = useState<string | null>(null);

  const a = useMemo(
    () => analyze(state.sets, { myCharId, lastSets: lastSets || null }),
    [state.sets, myCharId, lastSets],
  );
  const maxCat = Math.max(1, ...a.categories.map((c) => c.score));
  const planLink = `/training?char=${myCharId ?? ''}&last=${lastSets}`;

  return (
    <div>
      <header className="page-head">
        <h1>Analyse</h1>
        <Link to={planLink} className="button primary">Trainingsplan daraus erstellen →</Link>
      </header>

      <div className="card filters">
        <label>
          Mein Charakter
          <CharacterSelect value={myCharId} onChange={setMyCharId} placeholder="Alle Charaktere" />
        </label>
        <label>
          Zeitraum
          <select value={lastSets} onChange={(e) => setLastSets(Number(e.target.value))}>
            <option value={0}>Alle Sets</option>
            <option value={5}>Letzte 5 Sets</option>
            <option value={10}>Letzte 10 Sets</option>
            <option value={20}>Letzte 20 Sets</option>
          </select>
        </label>
      </div>

      <div className="stats">
        <Stat label="Sets" value={String(a.sets)} sub={`${a.setWins}/${a.setsDecided} gewonnen`} />
        <Stat label="Games" value={String(a.games)} sub={`Winrate ${pct(a.wins, a.decidedGames)}`} />
        <Stat label="Getaggte Fehler" value={String(a.events)} sub={a.games ? `${(a.events / a.games).toFixed(1)} pro Game` : '–'} />
        <Stat label="Stocks durch Fehler" value={String(a.stockLosses)} sub="als „Stock gekostet“ markiert" />
      </div>

      <section className="card">
        <h2>Erkenntnisse</h2>
        <ul className="insights">
          {a.insights.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <div className="two-col">
        <section className="card">
          <h2>Fehler nach Bereich</h2>
          {a.events === 0 ? (
            <p className="muted">Keine Daten.</p>
          ) : (
            <div className="bars">
              {a.categories.filter((c) => c.count > 0).map((c) => (
                <div key={c.id} className="bar-row">
                  <span className="bar-label">{CATEGORIES[c.id].label}</span>
                  <div className="bar-track">
                    <div className="bar" style={{ width: `${(c.score / maxCat) * 100}%`, background: CATEGORIES[c.id].color }} />
                  </div>
                  <span className="bar-value">
                    {c.count}× {c.stockLosses > 0 && <span className="muted">({c.stockLosses} Stocks)</span>}
                  </span>
                </div>
              ))}
              <p className="muted small">Balkenlänge = Gewichtung aus Schwere × Stockverlust.</p>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Matchups</h2>
          {a.matchups.length === 0 ? (
            <p className="muted">Keine abgeschlossenen Games.</p>
          ) : (
            <table>
              <thead>
                <tr><th>Gegner</th><th>Games</th><th>Winrate</th><th /></tr>
              </thead>
              <tbody>
                {a.matchups.map((m) => (
                  <tr key={m.key}>
                    <td><CharLabel id={m.key} /></td>
                    <td>{m.games}</td>
                    <td className={m.wins / m.games < 0.5 ? 'neg' : 'pos'}>{pct(m.wins, m.games)}</td>
                    <td>
                      {myCharId && <Link to={`/mu/${myCharId}/${m.key}`}>MU-Doc</Link>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {a.stages.length > 0 && (
            <>
              <h3>Stages</h3>
              <table>
                <tbody>
                  {a.stages.map((s) => (
                    <tr key={s.key}>
                      <td>{s.key}</td>
                      <td>{s.games} {s.games === 1 ? 'Game' : 'Games'}</td>
                      <td className={s.wins / s.games < 0.5 ? 'neg' : 'pos'}>{pct(s.wins, s.games)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Häufigste Fehler & Verbesserungstipps</h2>
        {a.mistakes.length === 0 ? (
          <p className="muted">Noch keine Fehler getaggt.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Fehler</th><th>Bereich</th><th>Anzahl</th><th>pro Game</th><th>Stocks</th></tr>
            </thead>
            <tbody>
              {a.mistakes.map((m, i) => {
                const open = openMistake === m.mistake.id;
                return (
                  <Fragment key={m.mistake.id}>
                    <tr className="clickable" onClick={() => setOpenMistake(open ? null : m.mistake.id)}>
                      <td>
                        {i < 3 && <span className="pill focus">Top {i + 1}</span>} {m.mistake.label}
                      </td>
                      <td style={{ color: CATEGORIES[m.mistake.category].color }}>{CATEGORIES[m.mistake.category].label}</td>
                      <td>{m.count}</td>
                      <td>{m.perGame.toFixed(2)}</td>
                      <td>{m.stockLosses}</td>
                    </tr>
                    {open && (
                      <tr className="tips-row">
                        <td colSpan={5}>
                          <p className="muted">{m.mistake.description}</p>
                          <ul>
                            {m.mistake.tips.map((t) => <li key={t}>{t}</li>)}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {a.trends.length > 0 && (
        <section className="card">
          <h2>Trend (ältere vs. neuere Games)</h2>
          <table>
            <thead>
              <tr><th>Fehler</th><th>früher / Game</th><th>zuletzt / Game</th><th /></tr>
            </thead>
            <tbody>
              {a.trends.map((t) => {
                const better = t.recentPerGame < t.olderPerGame;
                const same = t.recentPerGame === t.olderPerGame;
                return (
                  <tr key={t.mistake.id}>
                    <td>{t.mistake.label}</td>
                    <td>{t.olderPerGame.toFixed(2)}</td>
                    <td>{t.recentPerGame.toFixed(2)}</td>
                    <td className={same ? 'muted' : better ? 'pos' : 'neg'}>{same ? '→' : better ? '▼ besser' : '▲ schlechter'}</td>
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

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}
