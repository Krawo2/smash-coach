import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../lib/store';
import type { Game, GameEvent, GameSet } from '../lib/types';
import { formatTime, parseTime, uid, vodAt } from '../lib/util';
import { CATEGORIES, getMistake, MISTAKES, type CategoryId } from '../data/mistakes';
import { STAGES } from '../data/characters';
import { CharacterSelect } from '../components/CharacterSelect';
import { CharLabel } from '../components/CharBadge';
import { newGame, setScore } from './Sets';
import { useDialog } from '../components/Dialogs';

export function SetDetail() {
  const { setId } = useParams();
  const { state, update } = useStore();
  const navigate = useNavigate();
  const set = state.sets.find((s) => s.id === setId);
  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const dialog = useDialog();

  if (!set) {
    return (
      <p>
        Set nicht gefunden. <Link to="/sets">Zurück</Link>
      </p>
    );
  }

  const game = set.games.find((g) => g.id === activeGameId) ?? set.games[0];

  const updateSet = (fn: (s: GameSet) => GameSet) =>
    update((st) => ({ ...st, sets: st.sets.map((s) => (s.id === set.id ? fn(s) : s)) }));

  const updateGame = (gameId: string, fn: (g: Game) => Game) =>
    updateSet((s) => ({ ...s, games: s.games.map((g) => (g.id === gameId ? fn(g) : g)) }));

  const addGame = () => {
    const last = set.games[set.games.length - 1];
    const g = newGame(last?.myCharId ?? state.profile.mainId, last?.oppCharId ?? null);
    updateSet((s) => ({ ...s, games: [...s.games, g] }));
    setActiveGameId(g.id);
  };

  const deleteGame = async (id: string) => {
    if (!(await dialog.confirm('Dieses Game samt Fehler-Tags löschen?', { okLabel: 'Löschen', danger: true }))) return;
    updateSet((s) => ({ ...s, games: s.games.filter((g) => g.id !== id) }));
    setActiveGameId(null);
  };

  const deleteSet = async () => {
    if (!(await dialog.confirm('Ganzes Set mit allen Games löschen?', { okLabel: 'Löschen', danger: true }))) return;
    update((st) => ({ ...st, sets: st.sets.filter((s) => s.id !== set.id) }));
    navigate('/sets');
  };

  return (
    <div>
      <header className="page-head">
        <div>
          <Link to="/sets" className="muted">← Sets</Link>
          <h1>
            vs {set.opponentName} <span className="score">{setScore(set)}</span>
          </h1>
        </div>
        <button className="danger" onClick={deleteSet}>Set löschen</button>
      </header>

      <details className="card">
        <summary>Set-Details bearbeiten</summary>
        <div className="form-grid">
          <label>
            Gegner
            <input value={set.opponentName} onChange={(e) => updateSet((s) => ({ ...s, opponentName: e.target.value }))} />
          </label>
          <label>
            Datum
            <input type="date" value={set.date} onChange={(e) => updateSet((s) => ({ ...s, date: e.target.value }))} />
          </label>
          <label>
            Anlass
            <input value={set.event} onChange={(e) => updateSet((s) => ({ ...s, event: e.target.value }))} />
          </label>
          <label>
            Format
            <select value={set.format} onChange={(e) => updateSet((s) => ({ ...s, format: e.target.value as GameSet['format'] }))}>
              <option>BO3</option>
              <option>BO5</option>
              <option>Freundschaft</option>
            </select>
          </label>
          <label className="span-2">
            VOD-Link für das ganze Set
            <input value={set.vodUrl} onChange={(e) => updateSet((s) => ({ ...s, vodUrl: e.target.value }))} placeholder="https://…" />
          </label>
          <label className="span-2">
            Notizen zum Set
            <textarea rows={3} value={set.notes} onChange={(e) => updateSet((s) => ({ ...s, notes: e.target.value }))} />
          </label>
        </div>
      </details>

      <div className="tabs">
        {set.games.map((g, i) => (
          <button
            key={g.id}
            className={`tab ${g.id === game?.id ? 'active' : ''} ${g.won === true ? 'win' : g.won === false ? 'loss' : ''}`}
            onClick={() => setActiveGameId(g.id)}
          >
            Game {i + 1}
            {g.won !== null && <span className="tab-result">{g.won ? 'S' : 'N'}</span>}
          </button>
        ))}
        <button className="tab add" onClick={addGame}>+ Game</button>
      </div>

      {game ? (
        <GameEditor
          key={game.id}
          game={game}
          setVod={set.vodUrl}
          onChange={(fn) => updateGame(game.id, fn)}
          onDelete={() => deleteGame(game.id)}
        />
      ) : (
        <p className="muted">Keine Games. Füge eins hinzu.</p>
      )}
    </div>
  );
}

function GameEditor({
  game,
  setVod,
  onChange,
  onDelete,
}: {
  game: Game;
  setVod: string;
  onChange: (fn: (g: Game) => Game) => void;
  onDelete: () => void;
}) {
  const vod = game.vodUrl || setVod;
  const [time, setTime] = useState('');
  const [severity, setSeverity] = useState<1 | 2 | 3>(2);
  const [costStock, setCostStock] = useState(false);
  const [note, setNote] = useState('');
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const addEvent = (mistakeId: string) => {
    const ev: GameEvent = {
      id: uid(),
      mistakeId,
      timestamp: parseTime(time),
      severity,
      costStock,
      note: note.trim(),
    };
    onChange((g) => ({ ...g, events: [...g.events, ev] }));
    setNote('');
    setCostStock(false);
    setLastAdded(mistakeId);
  };

  const removeEvent = (id: string) => onChange((g) => ({ ...g, events: g.events.filter((e) => e.id !== id) }));

  const events = [...game.events].sort((a, b) => (a.timestamp ?? Infinity) - (b.timestamp ?? Infinity));
  const lastMistake = lastAdded ? getMistake(lastAdded) : undefined;

  return (
    <div className="game-grid">
      <section className="card">
        <h2>Game-Daten</h2>
        <div className="form-grid">
          <label>
            Mein Charakter
            <CharacterSelect value={game.myCharId} onChange={(v) => onChange((g) => ({ ...g, myCharId: v }))} />
          </label>
          <label>
            Gegner-Charakter
            <CharacterSelect value={game.oppCharId} onChange={(v) => onChange((g) => ({ ...g, oppCharId: v }))} />
          </label>
          <label>
            Stage
            <select value={game.stage} onChange={(e) => onChange((g) => ({ ...g, stage: e.target.value }))}>
              <option value="">–</option>
              {STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Ergebnis
            <div className="segmented">
              {([['Sieg', true], ['Niederlage', false], ['Offen', null]] as const).map(([label, val]) => (
                <button
                  key={label}
                  type="button"
                  className={game.won === val ? 'active' : ''}
                  onClick={() => onChange((g) => ({ ...g, won: val }))}
                >
                  {label}
                </button>
              ))}
            </div>
          </label>
          <label>
            Meine Stocks übrig
            <input type="number" min={0} max={3} value={game.myStocksLeft} onChange={(e) => onChange((g) => ({ ...g, myStocksLeft: Number(e.target.value) }))} />
          </label>
          <label>
            Gegner-Stocks übrig
            <input type="number" min={0} max={3} value={game.oppStocksLeft} onChange={(e) => onChange((g) => ({ ...g, oppStocksLeft: Number(e.target.value) }))} />
          </label>
          <label className="span-2">
            Eigener VOD-Link für dieses Game (optional, sonst Set-VOD)
            <input value={game.vodUrl} onChange={(e) => onChange((g) => ({ ...g, vodUrl: e.target.value }))} placeholder="https://…" />
          </label>
          <label className="span-2">
            Notizen / Lernpunkt aus diesem Game
            <textarea rows={3} value={game.notes} onChange={(e) => onChange((g) => ({ ...g, notes: e.target.value }))} />
          </label>
        </div>
        {vod && (
          <p>
            <a href={vod} target="_blank" rel="noreferrer">VOD öffnen ↗</a>
          </p>
        )}
        <button className="danger small" onClick={onDelete}>Game löschen</button>
      </section>

      <section className="card">
        <h2>Fehler taggen</h2>
        <p className="muted small">VOD parallel schauen, Zeit eintragen und Fehlerart anklicken.</p>
        <div className="tagger-controls">
          <label>
            Zeit (m:ss)
            <input value={time} onChange={(e) => setTime(e.target.value)} placeholder="2:15" className="time-input" />
          </label>
          <label>
            Schwere
            <div className="segmented">
              {([1, 2, 3] as const).map((s) => (
                <button key={s} type="button" className={severity === s ? 'active' : ''} onClick={() => setSeverity(s)}>
                  {['leicht', 'mittel', 'schwer'][s - 1]}
                </button>
              ))}
            </div>
          </label>
          <label className="check">
            <input type="checkbox" checked={costStock} onChange={(e) => setCostStock(e.target.checked)} />
            Hat Stock gekostet
          </label>
          <label className="grow">
            Notiz
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional, z. B. 'Fair auf Schild bei 80%'" />
          </label>
        </div>

        <div className="mistake-groups">
          {(Object.keys(CATEGORIES) as CategoryId[]).map((cat) => (
            <div key={cat} className="mistake-group">
              <div className="group-title" style={{ color: CATEGORIES[cat].color }}>{CATEGORIES[cat].label}</div>
              <div className="chip-row">
                {MISTAKES.filter((m) => m.category === cat).map((m) => (
                  <button
                    key={m.id}
                    className="chip"
                    style={{ borderColor: CATEGORIES[cat].color }}
                    title={m.description}
                    onClick={() => addEvent(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {lastMistake && (
          <div className="tip-box">
            <strong>Getaggt: {lastMistake.label}.</strong> Tipp: {lastMistake.tips[0]}
            <button className="link" onClick={() => setLastAdded(null)}>×</button>
          </div>
        )}
      </section>

      <section className="card span-all">
        <h2>Getaggte Fehler ({events.length})</h2>
        {events.length === 0 ? (
          <p className="muted">Noch nichts getaggt.</p>
        ) : (
          <ul className="event-list">
            {events.map((ev) => {
              const m = getMistake(ev.mistakeId);
              if (!m) return null;
              const open = expanded === ev.id;
              return (
                <li key={ev.id}>
                  <div className="event-row">
                    <span className="event-time">
                      {ev.timestamp != null && vod ? (
                        <a href={vodAt(vod, ev.timestamp)} target="_blank" rel="noreferrer">{formatTime(ev.timestamp)}</a>
                      ) : (
                        formatTime(ev.timestamp) || '–'
                      )}
                    </span>
                    <span className="cat-dot" style={{ background: CATEGORIES[m.category].color }} />
                    <button className="link event-label" onClick={() => setExpanded(open ? null : ev.id)}>
                      {m.label}
                    </button>
                    <span className={`sev sev-${ev.severity}`}>{'●'.repeat(ev.severity)}</span>
                    {ev.costStock && <span className="pill loss">Stock</span>}
                    <span className="muted grow">{ev.note}</span>
                    <button className="link" onClick={() => removeEvent(ev.id)} title="Löschen">✕</button>
                  </div>
                  {open && (
                    <div className="event-tips">
                      <p className="muted">{m.description}</p>
                      <ul>
                        {m.tips.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="muted small">
          Gegner: <CharLabel id={game.oppCharId} />. <Link to="/analyse">Zur Analyse →</Link>
        </p>
      </section>
    </div>
  );
}
