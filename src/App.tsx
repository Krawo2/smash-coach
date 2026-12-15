import { lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, MemoryRouter, NavLink, Route, Routes } from 'react-router-dom';
import { IS_ARTIFACT, IS_TAURI } from './platform/env';
import { useStore } from './lib/store';
import { UpdateBanner } from './components/UpdateBanner';
import { Dashboard } from './pages/Dashboard';
import { SetsPage } from './pages/Sets';
import { SetDetail } from './pages/SetDetail';
import { AnalysisPage } from './pages/Analysis';
import { TrainingPage } from './pages/Training';
import { CharactersPage } from './pages/Characters';
import { CharacterDetail } from './pages/CharacterDetail';
import { MatchupDocPage } from './pages/MatchupDoc';
import { ProfilePage } from './pages/Profile';
// Auto-Analyse (OCR + Claude-SDK) erst bei Bedarf laden
const AutoAnalysisPage = lazy(() => import('./pages/AutoAnalysis').then((m) => ({ default: m.AutoAnalysisPage })));

const NAV: { to: string; label: string; short?: string; icon: string }[] = [
  { to: '/', label: 'Übersicht', icon: '◆' },
  { to: '/sets', label: 'Sets', icon: '▶' },
  { to: '/auto', label: 'Auto-Analyse', short: 'Auto', icon: '◎' },
  { to: '/analyse', label: 'Analyse', icon: '▲' },
  { to: '/training', label: 'Training', icon: '✚' },
  { to: '/charaktere', label: 'Charaktere', icon: '●' },
  { to: '/profil', label: 'Profil', icon: '☰' },
];

/** Online-Version: Der Host erlaubt keine #/pfad-Adressen, daher Navigation im Speicher */
function Router({ children }: { children: ReactNode }) {
  return IS_ARTIFACT ? <MemoryRouter>{children}</MemoryRouter> : <HashRouter>{children}</HashRouter>;
}

function SaveIndicator() {
  const { storage, saveStatus, saveMessage } = useStore();
  const text =
    saveStatus === 'error'
      ? saveMessage || 'Fehler beim Speichern'
      : saveStatus === 'saving'
        ? 'Speichert …'
        : storage === 'cloud'
          ? 'In deinem Konto gespeichert'
          : IS_TAURI
            ? 'Auf diesem PC gespeichert'
            : 'Nur in diesem Browser gespeichert';
  return (
    <div className={`save-indicator ${saveStatus}`} title={text} aria-live="polite">
      <span className="save-dot" />
      <span className="save-text">{text}</span>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <div className="layout">
        <nav className="sidebar">
          <div className="logo">
            Smash<span>Coach</span>
          </div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className="nav-link">
              <span className="nav-icon">{n.icon}</span>
              <span className="nav-label">
                <span className={n.short ? "label-long" : undefined}>{n.label}</span>
                {n.short && <span className="label-short">{n.short}</span>}
              </span>
            </NavLink>
          ))}
          <SaveIndicator />
        </nav>
        <main className="content">
          <UpdateBanner />
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/sets" element={<SetsPage />} />
            <Route path="/sets/:setId" element={<SetDetail />} />
            <Route path="/auto" element={<Suspense fallback={<p className="muted">Lädt …</p>}><AutoAnalysisPage /></Suspense>} />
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
    </Router>
  );
}
