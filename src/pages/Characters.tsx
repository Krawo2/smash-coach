import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CHARACTERS } from '../data/characters';
import { useStore } from '../lib/store';
import { CharBadge } from '../components/CharBadge';

export function CharactersPage() {
  const { state } = useStore();
  const [q, setQ] = useState('');
  const { mainId, secondaryIds } = state.profile;
  const list = CHARACTERS.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  const mine = [mainId, ...secondaryIds].filter(Boolean) as string[];

  return (
    <div>
      <header className="page-head">
        <h1>Charaktere</h1>
        <input className="search" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      </header>

      {mine.length > 0 && !q && (
        <>
          <h2>Meine Charaktere</h2>
          <div className="char-grid">
            {mine.map((id) => {
              const c = CHARACTERS.find((x) => x.id === id)!;
              return <CharTile key={id} id={id} name={c.name} tag={id === mainId ? 'Main' : 'Secondary'} />;
            })}
          </div>
          <h2>Alle Kämpfer</h2>
        </>
      )}

      <div className="char-grid">
        {list.map((c) => (
          <CharTile key={c.id} id={c.id} name={c.name} />
        ))}
      </div>
    </div>
  );
}

function CharTile({ id, name, tag }: { id: string; name: string; tag?: string }) {
  return (
    <Link to={`/charaktere/${id}`} className="char-tile">
      <CharBadge id={id} size={44} />
      <span>{name}</span>
      {tag && <span className="pill focus">{tag}</span>}
    </Link>
  );
}
