import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Dashboard } from './pages/Dashboard';
import { SetsPage } from './pages/Sets';
import { SetDetail } from './pages/SetDetail';
import { AnalysisPage } from './pages/Analysis';
import { TrainingPage } from './pages/Training';
import { CharactersPage } from './pages/Characters';
import { CharacterDetail } from './pages/CharacterDetail';
import { MatchupDocPage } from './pages/MatchupDoc';
import { ProfilePage } from './pages/Profile';

const NAV = [
  { to: '/', label: 'Übersicht', icon: '◆' },
  { to: '/sets', label: 'Sets', icon: '▶' },
  { to: '/analyse', label: 'Analyse', icon: '▲' },
  { to: '/training', label: 'Training', icon: '✚' },
  { to: '/charaktere', label: 'Charaktere', icon: '●' },
  { to: '/profil', label: 'Profil', icon: '☰' },
];

export default function App() {
  return (
    <HashRouter>
      <div className="layout">
        <nav className="sidebar">
          <div className="logo">
            Smash<span>Coach</span>
          </div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className="nav-link">
              <span className="nav-icon">{n.icon}</span>
              <span className="nav-label">{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/sets" element={<SetsPage />} />
            <Route path="/sets/:setId" element={<SetDetail />} />
            <Route path="/analyse" element={<AnalysisPage />} />
            <Route path="/training" element={<TrainingPage />} />
            <Route path="/charaktere" element={<CharactersPage />} />
            <Route path="/charaktere/:charId" element={<CharacterDetail />} />
            <Route path="/mu/:myId/:oppId" element={<MatchupDocPage />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="*" element={<p>Seite nicht gefunden.</p>} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  );
}
