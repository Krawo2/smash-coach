import { useState } from 'react';
import { CLAUDE_MODEL, saveApiKey } from '../lib/auto/apiKey';

/** Eingabe des eigenen Anthropic-API-Schlüssels. Wird nur in diesem Browser gespeichert. */
export function ApiKeyBox({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const [draft, setDraft] = useState('');
  const save = () => {
    saveApiKey(draft);
    onChange(draft.trim());
    setDraft('');
  };
  const remove = () => {
    saveApiKey('');
    onChange('');
  };
  return (
    <div className="api-key-box">
      <p className="muted small-text">
        Für die KI-Prüfung schickt die App pro Moment einige Standbilder an Claude ({CLAUDE_MODEL}). Dafür brauchst du einen
        eigenen API-Schlüssel aus der Claude Console (console.anthropic.com → API Keys). Die Kosten laufen über dein
        Konto; vor jeder Prüfung siehst du eine Schätzung.
      </p>
      <p className="muted small-text">
        Der Schlüssel wird nur in diesem Browser gespeichert und nur an api.anthropic.com gesendet. Er ist nicht Teil
        von Backups. Wer Zugriff auf diesen Browser hat, kann ihn auslesen: Nutze am besten einen eigenen Schlüssel mit
        Ausgabenlimit. Ein Fallback-Modell ist aktiviert: Lehnt Claude eine Anfrage ab, beantwortet sie automatisch ein
        anderes Claude-Modell.
      </p>
      {value ? (
        <div className="btn-row" style={{ alignItems: 'center' }}>
          <span className="pill">Schlüssel gespeichert (…{value.slice(-4)})</span>
          <button className="danger small" onClick={remove}>Entfernen</button>
        </div>
      ) : (
        <div className="inline-form">
          <input
            type="password"
            autoComplete="off"
            placeholder="sk-ant-…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Anthropic-API-Schlüssel"
          />
          <button className="primary" onClick={save} disabled={!draft.trim()}>Speichern</button>
        </div>
      )}
    </div>
  );
}
