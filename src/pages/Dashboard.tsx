import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../lib/store';
import { analyze } from '../lib/analysis';
import { CharLabel } from '../components/CharBadge';
import { pct } from '../lib/util';
import { setScore } from './Sets';

export function Dashboard() {
  const { state } = useStore();
  const { profile } = state;
  const a = useMemo(() => analyze(state.sets, { myCharId: profile.mainId, lastSets: 10 }), [state.sets, profile.mainId]);
  const plan = state.plans.find((p) => p.id === state.activePlanId);
  const planItems = plan?.sessions.flatMap((s) => s.items) ?? [];
  const nextSession = plan?.sessions.find((s) => s.items.some((i) => !i.done));
  const recent = [...state.sets].sort((x, y) => y.date.localeCompare(x.date)).slice(0, 5);

  return (
    <div>
      <header className="page-head">
        <h1>Hallo{profile.playerName ? `, ${profile.playerName}` : ''}!</h1>
        <Link to="/sets" className="button primary">+ Set erfassen</Link>
      </header>

      {!profile.mainId && (
        <div className="card callout">
          Lege zuerst in deinem <Link to="/profil">Profil</Link> deinen Main fest. Analyse, Trainingspläne und MU-Dokumente richten sich danach.
        </div>
      )}

      <div className="stats">
        <div className="card stat">
          <div className="stat-label">Main</div>
          <div className="stat-value small-value"><CharLabel id={profile.mainId} /></div>
        </div>
        <div className="card stat">
          <div className="stat-label">Winrate (letzte 10 Sets)</div>
          <div className="stat-value">{pct(a.wins, a.decidedGames)}</div>
          <div className="stat-sub">{a.decidedGames} Games</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Größte Baustelle</div>
          <div className="stat-value small-value">{a.mistakes[0]?.mistake.label ?? '–'}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Trainingsplan</div>
          <div className="stat-value">{plan ? pct(planItems.filter((i) => i.done).length, planItems.length) : '–'}</div>
          <div className="stat-sub">{plan ? 'erledigt' : 'kein aktiver Plan'}</div>
        </div>
      </div>

      <div className="two-col">
        <section className="card">
          <h2>Erkenntnisse</h2>
          <ul className="insights">
            {a.insights.slice(0, 4).map((t) => <li key={t}>{t}</li>)}
          </ul>
          <Link to="/analyse">Ganze Analyse →</Link>
        </section>

        <section className="card">
          <h2>Nächste Trainingseinheit</h2>
          {nextSession ? (
            <>
              <p><strong>{nextSession.title}</strong></p>
              <ul className="small">
                {nextSession.items.map((i) => (
                  <li key={i.id} className={i.done ? 'done' : ''}>{i.title} · {i.minutes} min</li>
                ))}
              </ul>
              <Link to="/training">Zum Plan →</Link>
            </>
          ) : (
            <p className="muted">
              {plan ? 'Plan abgeschlossen! ' : ''}<Link to="/training">Neuen Trainingsplan erstellen →</Link>
            </p>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Letzte Sets</h2>
        {recent.length === 0 ? (
          <p className="muted">Noch keine Sets. <Link to="/sets">Erstes Set erfassen →</Link></p>
        ) : (
          <ul className="doc-list">
            {recent.map((s) => (
              <li key={s.id}>
                <Link to={`/sets/${s.id}`}>vs {s.opponentName}</Link>
                <span className="muted small">{new Date(s.date).toLocaleDateString('de-DE')} · {s.event || s.format}</span>
                <strong>{setScore(s)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
