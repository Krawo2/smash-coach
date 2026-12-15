import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import { analyze, focusMistakes } from '../lib/analysis';
import { generatePlan, weakMatchups } from '../lib/plan';
import type { TrainingPlan } from '../lib/types';
import { CharacterSelect } from '../components/CharacterSelect';
import { CharLabel } from '../components/CharBadge';
import { useDialog } from '../components/Dialogs';
import { CAN_PRINT } from '../platform/files';

export function TrainingPage() {
  const { state, update } = useStore();
  const [params] = useSearchParams();
  const [myCharId, setMyCharId] = useState<string | null>(params.get('char') || state.profile.mainId);
  const [lastSets, setLastSets] = useState(Number(params.get('last') || 10));
  const [daysPerWeek, setDays] = useState(3);
  const [minutes, setMinutes] = useState(60);
  const [weeks, setWeeks] = useState(2);
  const [focusCount, setFocusCount] = useState(3);
  const [extraMu, setExtraMu] = useState<string | null>(null);
  const dialog = useDialog();

  const a = useMemo(() => analyze(state.sets, { myCharId, lastSets: lastSets || null }), [state.sets, myCharId, lastSets]);
  const preview = focusMistakes(a, focusCount);
  const mus = weakMatchups(a);

  const plan = state.plans.find((p) => p.id === state.activePlanId) ?? null;

  const create = () => {
    const p = generatePlan(a, {
      daysPerWeek,
      minutesPerSession: minutes,
      weeks,
      focusCount,
      matchupIds: extraMu ? [extraMu] : [],
    });
    update((s) => ({ ...s, plans: [p, ...s.plans], activePlanId: p.id }));
  };

  const updatePlan = (fn: (p: TrainingPlan) => TrainingPlan) =>
    update((s) => ({ ...s, plans: s.plans.map((p) => (p.id === s.activePlanId ? fn(p) : p)) }));

  const toggle = (sessionId: string, itemId: string) =>
    updatePlan((p) => ({
      ...p,
      sessions: p.sessions.map((se) =>
        se.id !== sessionId ? se : { ...se, items: se.items.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it)) },
      ),
    }));

  const deletePlan = async (id: string) => {
    if (!(await dialog.confirm('Trainingsplan löschen?', { okLabel: 'Löschen', danger: true }))) return;
    update((s) => ({
      ...s,
      plans: s.plans.filter((p) => p.id !== id),
      activePlanId: s.activePlanId === id ? null : s.activePlanId,
    }));
  };

  return (
    <div>
      <header className="page-head">
        <h1>Trainingspläne</h1>
      </header>

      <section className="card">
        <h2>Neuen Plan erstellen</h2>
        <div className="form-grid four">
          <label>
            Analyse für Charakter
            <CharacterSelect value={myCharId} onChange={setMyCharId} placeholder="Alle" />
          </label>
          <label>
            Datengrundlage
            <select value={lastSets} onChange={(e) => setLastSets(Number(e.target.value))}>
              <option value={0}>Alle Sets</option>
              <option value={5}>Letzte 5 Sets</option>
              <option value={10}>Letzte 10 Sets</option>
              <option value={20}>Letzte 20 Sets</option>
            </select>
          </label>
          <label>
            Einheiten pro Woche
            <input type="number" min={1} max={7} value={daysPerWeek} onChange={(e) => setDays(clamp(+e.target.value, 1, 7))} />
          </label>
          <label>
            Minuten pro Einheit
            <input type="number" min={20} max={240} step={5} value={minutes} onChange={(e) => setMinutes(clamp(+e.target.value, 20, 240))} />
          </label>
          <label>
            Wochen
            <input type="number" min={1} max={8} value={weeks} onChange={(e) => setWeeks(clamp(+e.target.value, 1, 8))} />
          </label>
          <label>
            Anzahl Fokus-Schwächen
            <input type="number" min={1} max={5} value={focusCount} onChange={(e) => setFocusCount(clamp(+e.target.value, 1, 5))} />
          </label>
          <label>
            Zusätzliches Matchup
            <CharacterSelect value={extraMu} onChange={setExtraMu} placeholder="keins" />
          </label>
        </div>
        <div className="preview">
          <div>
            <strong>Fokus:</strong>{' '}
            {preview.map((m) => m.label).join(', ')}
            {a.events === 0 && <span className="muted"> (Fundamentals, noch keine Fehlerdaten)</span>}
          </div>
          <div>
            <strong>Problem-Matchups:</strong>{' '}
            {mus.length ? mus.map((id) => <CharLabel key={id} id={id} />) : <span className="muted">keine erkannt</span>}
          </div>
        </div>
        <button className="primary" onClick={create}>Plan generieren</button>
      </section>

      {state.plans.length > 1 && (
        <div className="card filters">
          <label>
            Aktiver Plan
            <select value={state.activePlanId ?? ''} onChange={(e) => update((s) => ({ ...s, activePlanId: e.target.value || null }))}>
              {state.plans.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {plan && <PlanView plan={plan} onToggle={toggle} onDelete={() => deletePlan(plan.id)} />}
    </div>
  );
}

function PlanView({
  plan,
  onToggle,
  onDelete,
}: {
  plan: TrainingPlan;
  onToggle: (sessionId: string, itemId: string) => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const dialog = useDialog();
  const all = plan.sessions.flatMap((s) => s.items);
  const done = all.filter((i) => i.done).length;
  const weeks = [...new Set(plan.sessions.map((s) => s.week))];

  return (
    <section className="card">
      <header className="page-head">
        <div>
          <h2>{plan.title}</h2>
          <ul className="muted small plain">
            {plan.summary.map((s) => <li key={s}>{s}</li>)}
          </ul>
        </div>
        <div className="btn-row">
          <button onClick={() => dialog.exportText(`${plan.title}.md`, planToMarkdown(plan), 'text/markdown')}>Als Markdown</button>
          {CAN_PRINT && <button onClick={() => window.print()}>Drucken</button>}
          <button className="danger" onClick={onDelete}>Löschen</button>
        </div>
      </header>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
        <span>{done} / {all.length} erledigt</span>
      </div>

      {weeks.map((w) => (
        <div key={w}>
          <h3>Woche {w}</h3>
          <div className="sessions">
            {plan.sessions.filter((s) => s.week === w).map((s) => {
              const total = s.items.reduce((a, i) => a + i.minutes, 0);
              return (
                <div key={s.id} className={`session ${s.items.every((i) => i.done) ? 'complete' : ''}`}>
                  <div className="session-title">
                    {s.title.split(' · ').slice(1).join(' · ')} <span className="muted">({total} min)</span>
                  </div>
                  <ul className="plain">
                    {s.items.map((it) => (
                      <li key={it.id} className={`plan-item ${it.done ? 'done' : ''}`}>
                        <label className="check">
                          <input type="checkbox" checked={it.done} onChange={() => onToggle(s.id, it.id)} />
                          <span>
                            {it.title} <span className="muted">· {it.minutes} min</span>
                          </span>
                        </label>
                        <button className="link small" onClick={() => setOpen(open === it.id ? null : it.id)}>
                          {open === it.id ? 'weniger' : 'Details'}
                        </button>
                        {open === it.id && <p className="detail">{it.detail}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}

function planToMarkdown(p: TrainingPlan): string {
  const lines = [`# ${p.title}`, '', ...p.summary.map((s) => `- ${s}`), ''];
  for (const s of p.sessions) {
    lines.push(`## ${s.title}`, '');
    for (const it of s.items) {
      lines.push(`- [${it.done ? 'x' : ' '}] **${it.title}** (${it.minutes} min)`);
      for (const d of it.detail.split('\n')) lines.push(`  - ${d}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

const clamp = (n: number, min: number, max: number) => (Number.isNaN(n) ? min : Math.min(max, Math.max(min, n)));
