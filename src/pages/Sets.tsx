import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import type { Game, GameSet } from '../lib/types';
import { today, uid } from '../lib/util';
import { CharacterSelect } from '../components/CharacterSelect';
import { CharLabel } from '../components/CharBadge';

export function newGame(myCharId: string | null, oppCharId: string | null): Game {
  return {
    id: uid(),
    myCharId,
    oppCharId,
    stage: '',
    won: null,
    myStocksLeft: 0,
    oppStocksLeft: 0,
    vodUrl: '',
    notes: '',
    events: [],
  };
}

export function setScore(set: GameSet): string {
  const w = set.games.filter((g) => g.won === true).length;
  const l = set.games.filter((g) => g.won === false).length;
  return `${w} – ${l}`;
}

export function SetsPage() {
  const { state, update } = useStore();
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(state.sets.length === 0);
  const [form, setForm] = useState({
    date: today(),
    opponentName: '',
    event: '',
    format: 'BO3' as GameSet['format'],
    vodUrl: '',
    myCharId: state.profile.mainId,
    oppCharId: null as string | null,
  });

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    const set: GameSet = {
      id: uid(),
      date: form.date,
      opponentName: form.opponentName.trim() || 'Unbekannt',
      event: form.event.trim(),
      format: form.format,
      vodUrl: form.vodUrl.trim(),
      notes: '',
      games: [newGame(form.myCharId, form.oppCharId)],
    };
    update((s) => ({ ...s, sets: [set, ...s.sets] }));
    navigate(`/sets/${set.id}`);
  };

  const sets = [...state.sets].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <header className="page-head">
        <h1>Sets & Games</h1>
        <button className="primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Abbrechen' : '+ Neues Set'}
        </button>
      </header>

      {showForm && (
        <form className="card form-grid" onSubmit={create}>
          <label>
            Datum
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label>
            Gegner (Spielername)
            <input value={form.opponentName} onChange={(e) => setForm({ ...form, opponentName: e.target.value })} placeholder="z. B. Lokaler Rivale" />
          </label>
          <label>
            Turnier / Anlass
            <input value={form.event} onChange={(e) => setForm({ ...form, event: e.target.value })} placeholder="Weekly #12, Online, …" />
          </label>
          <label>
            Format
            <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value as GameSet['format'] })}>
              <option>BO3</option>
              <option>BO5</option>
              <option>Freundschaft</option>
            </select>
          </label>
          <label>
            Mein Charakter
            <CharacterSelect value={form.myCharId} onChange={(v) => setForm({ ...form, myCharId: v })} />
          </label>
          <label>
            Gegner-Charakter
            <CharacterSelect value={form.oppCharId} onChange={(v) => setForm({ ...form, oppCharId: v })} />
          </label>
          <label className="span-2">
            VOD-Link (YouTube/Twitch, optional)
            <input value={form.vodUrl} onChange={(e) => setForm({ ...form, vodUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
          </label>
          <div className="span-2">
            <button className="primary" type="submit">Set anlegen & Game 1 erfassen</button>
          </div>
        </form>
      )}

      {sets.length === 0 ? (
        <p className="muted">Noch keine Sets erfasst.</p>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Datum</th>
                <th>Gegner</th>
                <th>Anlass</th>
                <th>Charaktere</th>
                <th>Ergebnis</th>
                <th>Fehler</th>
              </tr>
            </thead>
            <tbody>
              {sets.map((s) => {
                const opps = [...new Set(s.games.map((g) => g.oppCharId).filter(Boolean))];
                const mine = [...new Set(s.games.map((g) => g.myCharId).filter(Boolean))];
                const events = s.games.reduce((a, g) => a + g.events.length, 0);
                return (
                  <tr key={s.id} className="clickable" onClick={() => navigate(`/sets/${s.id}`)}>
                    <td>{new Date(s.date).toLocaleDateString('de-DE')}</td>
                    <td>
                      <Link to={`/sets/${s.id}`} onClick={(e) => e.stopPropagation()}>
                        {s.opponentName}
                      </Link>
                    </td>
                    <td className="muted">{s.event || s.format}</td>
                    <td>
                      <span className="inline-list">
                        {mine.map((id) => <CharLabel key={id} id={id} />)}
                        <span className="muted">vs</span>
                        {opps.map((id) => <CharLabel key={id} id={id} />)}
                      </span>
                    </td>
                    <td><strong>{setScore(s)}</strong></td>
                    <td>{events}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
