import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import type { GameEvent, GameSet } from '../lib/types';
import { formatTime, parseTime, today, uid } from '../lib/util';
import { charName, getCharacter, STAGES } from '../data/characters';
import { getMistake, MISTAKES } from '../data/mistakes';
import { CharacterSelect } from '../components/CharacterSelect';
import { useDialog } from '../components/Dialogs';
import { newGame } from './Sets';
import { buildTimeline, pctAt, type Sample, type Timeline } from '../lib/auto/timeline';
import { detectFindings, summarize, type Finding } from '../lib/auto/detect';
import {
  captureJpeg,
  DEFAULT_CALIBRATION,
  frameTimes,
  loadCalibration,
  readFrame,
  sampleVideo,
  saveCalibration,
  type HudCalibration,
  type Region,
} from '../lib/auto/video';
import { terminateOcr } from '../lib/auto/ocr';
import {
  CLAUDE_MODEL,
  describeError,
  estimateCostUsd,
  loadApiKey,
  reviewMoment,
  type ClaudeResult,
} from '../lib/auto/claude';
import { ApiKeyBox } from '../components/ApiKeyBox';

type Status = 'open' | 'accepted' | 'rejected';
interface FindingState extends Finding {
  status: Status;
  ai?: ClaudeResult;
  aiError?: string;
  aiBusy?: boolean;
}

const FRAMES_PER_MOMENT = 4;

export function AutoAnalysisPage() {
  const { state, update } = useStore();
  const navigate = useNavigate();
  const dialog = useDialog();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [duration, setDuration] = useState(0);

  const [mySide, setMySide] = useState<'p1' | 'p2'>('p1');
  const [myCharId, setMyCharId] = useState<string | null>(state.profile.mainId);
  const [oppCharId, setOppCharId] = useState<string | null>(null);
  const [stage, setStage] = useState('');
  const [opponentName, setOpponentName] = useState('');
  const [stocks, setStocks] = useState(3);
  const [fps, setFps] = useState(2);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [cal, setCal] = useState<HudCalibration>(loadCalibration);
  const [showHud, setShowHud] = useState(true);
  const [test, setTest] = useState<{ p1: string; p2: string; img1: string; img2: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [progress, setProgress] = useState<{ done: number; total: number; t: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [samples, setSamples] = useState<Sample[] | null>(null);
  const [findings, setFindings] = useState<FindingState[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const [apiKey, setApiKey] = useState(loadApiKey);
  const [spent, setSpent] = useState(0);

  useEffect(() => saveCalibration(cal), [cal]);
  useEffect(() => () => {
    abortRef.current?.abort();
    void terminateOcr();
  }, []);
  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  const timeline: Timeline | null = useMemo(() => (samples ? buildTimeline(samples) : null), [samples]);
  const summary = useMemo(() => (timeline ? summarize(timeline, mySide) : null), [timeline, mySide]);

  const runDetection = (tl: Timeline) => {
    const fs = detectFindings(tl, {
      mySide,
      myWeight: getCharacter(myCharId ?? '')?.weight ?? null,
      oppWeight: getCharacter(oppCharId ?? '')?.weight ?? null,
    });
    setFindings(fs.map((f) => ({ ...f, status: 'open' })));
    const s = summarize(tl, mySide);
    // Ergebnis-Vermutung: wer weniger Stocks verloren hat
    setResult(s.oppDeaths >= stocks || s.myDeaths < s.oppDeaths ? true : s.myDeaths >= stocks || s.myDeaths > s.oppDeaths ? false : null);
  };

  // Neu bewerten, wenn Seite/Charaktere nach der Analyse geändert werden
  useEffect(() => {
    if (timeline) runDetection(timeline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeline, mySide, myCharId, oppCharId]);

  const loadFile = (file: File | undefined) => {
    if (!file) return;
    setVideoUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setSamples(null);
    setFindings([]);
    setTest(null);
  };

  const testFrame = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setBusy('Lese aktuelles Bild … (beim ersten Mal wird die Texterkennung geladen)');
    try {
      const c = { p1: document.createElement('canvas'), p2: document.createElement('canvas') };
      const r = await readFrame(v, cal, c);
      const show = (x: typeof r.p1) => (x.value === null ? `nicht lesbar („${x.text}“)` : `${x.value}%`);
      setTest({ p1: show(r.p1), p2: show(r.p2), img1: c.p1.toDataURL(), img2: c.p2.toDataURL() });
    } catch (e) {
      await dialog.notify(`Texterkennung fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    } finally {
      setBusy(null);
    }
  };

  const analyse = async () => {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSamples(null);
    setFindings([]);
    setProgress({ done: 0, total: 1, t: 0 });
    try {
      const s = await sampleVideo(v, cal, {
        fps,
        from: parseTime(from) ?? 0,
        to: parseTime(to) ?? v.duration,
        signal: ctrl.signal,
        onProgress: (p) => setProgress({ done: p.done, total: p.total, t: p.t }),
      });
      setSamples(s);
    } catch (e) {
      await dialog.notify(`Analyse abgebrochen: ${e instanceof Error ? e.message : e}`);
    } finally {
      setProgress(null);
      abortRef.current = null;
    }
  };

  const jump = (t: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    v.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const setFinding = (id: string, patch: Partial<FindingState>) =>
    setFindings((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const percentLog = (f: Finding): string[] => {
    if (!timeline) return [];
    const me = timeline[mySide];
    const opp = timeline[mySide === 'p1' ? 'p2' : 'p1'];
    const out: string[] = [];
    for (let t = Math.max(timeline.start, f.t - 4); t <= f.tEnd + 2; t += 2) {
      out.push(`${formatTime(t)} Ich ${pctAt(me, t) ?? '?'}% / Gegner ${pctAt(opp, t) ?? '?'}%`);
    }
    return out;
  };

  const askClaude = async (f: FindingState) => {
    const v = videoRef.current;
    if (!v || !apiKey) return;
    setFinding(f.id, { aiBusy: true, aiError: undefined });
    try {
      const times = frameTimes(f.t, f.tEnd, FRAMES_PER_MOMENT, v.duration);
      const frames: string[] = [];
      for (const t of times) frames.push(await captureJpeg(v, t));
      const res = await reviewMoment(apiKey, {
        myChar: myCharId ? charName(myCharId) : 'unbekannt',
        oppChar: oppCharId ? charName(oppCharId) : 'unbekannt',
        stage,
        mySide: mySide === 'p1' ? 'P1' : 'P2',
        heuristicTitle: f.title,
        heuristicDetail: f.detail,
        suggestedMistakeId: f.mistakeId,
        frameTimes: times,
        percentLog: percentLog(f),
      }, frames);
      setSpent((s) => s + res.costUsd);
      const patch: Partial<FindingState> = { ai: res, aiBusy: false };
      if (res.verdict) {
        if (res.verdict.mistakeId !== 'none' && getMistake(res.verdict.mistakeId)) patch.mistakeId = res.verdict.mistakeId;
        patch.status = res.verdict.confirmed ? 'accepted' : 'rejected';
      }
      setFinding(f.id, patch);
    } catch (e) {
      setFinding(f.id, { aiBusy: false, aiError: describeError(e) });
    }
  };

  const askAll = async () => {
    const open = findings.filter((f) => !f.ai && f.status !== 'rejected');
    const cost = estimateCostUsd(FRAMES_PER_MOMENT) * open.length;
    const ok = await dialog.confirm(
      `${open.length} Momente mit ${CLAUDE_MODEL} prüfen? Je Moment werden ${FRAMES_PER_MOMENT} Standbilder gesendet. Geschätzte Kosten: ca. ${cost.toFixed(2)} US-$ (wird über deinen API-Schlüssel abgerechnet).`,
      { okLabel: 'Prüfen' },
    );
    if (!ok) return;
    for (const f of open) await askClaude(f);
  };

  const accepted = findings.filter((f) => f.status === 'accepted');

  const saveAsSet = () => {
    const tl = timeline;
    const game = newGame(myCharId, oppCharId);
    game.stage = stage;
    game.won = result;
    if (tl && summary) {
      game.myStocksLeft = Math.max(0, stocks - summary.myDeaths);
      game.oppStocksLeft = Math.max(0, stocks - summary.oppDeaths);
    }
    game.notes = `Automatisch analysiert aus „${fileName}“.`;
    game.events = accepted.map<GameEvent>((f) => ({
      id: uid(),
      mistakeId: f.mistakeId,
      timestamp: Math.round(f.t),
      severity: f.severity,
      costStock: f.costStock,
      note: [f.title, f.ai?.verdict?.explanation].filter(Boolean).join(' – '),
    }));
    const set: GameSet = {
      id: uid(),
      date: today(),
      opponentName: opponentName.trim() || 'Unbekannt',
      event: 'Auto-Analyse',
      format: 'Freundschaft',
      vodUrl: '',
      notes: '',
      games: [game],
    };
    update((st) => ({ ...st, sets: [set, ...st.sets] }));
    navigate(`/sets/${set.id}`);
  };

  return (
    <div>
      <header className="page-head">
        <div>
          <h1>Auto-Analyse</h1>
          <p className="muted">
            Video laden, HUD einstellen, analysieren: Die App liest die Prozentanzeigen aus und markiert verdächtige Momente.
            Optional prüft Claude die Momente anhand von Standbildern.
          </p>
        </div>
      </header>

      <section className="card">
        <h2>1. Video & Match</h2>
        <div className="form-grid">
          <label className="span-2">
            Videodatei (Aufnahme der Switch oder Capture-Karte, ein Game oder ein Set)
            <input type="file" accept="video/*" onChange={(e) => loadFile(e.target.files?.[0])} />
          </label>
          <label>
            Ich spiele als
            <div className="segmented">
              {(['p1', 'p2'] as const).map((s) => (
                <button key={s} type="button" className={mySide === s ? 'active' : ''} onClick={() => setMySide(s)}>
                  {s.toUpperCase()} {s === 'p1' ? '(links)' : '(rechts)'}
                </button>
              ))}
            </div>
          </label>
          <label>
            Stocks
            <select value={stocks} onChange={(e) => setStocks(Number(e.target.value))}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Mein Charakter
            <CharacterSelect value={myCharId} onChange={setMyCharId} />
          </label>
          <label>
            Gegner-Charakter
            <CharacterSelect value={oppCharId} onChange={setOppCharId} />
          </label>
          <label>
            Gegner
            <input value={opponentName} onChange={(e) => setOpponentName(e.target.value)} placeholder="Name (optional)" />
          </label>
          <label>
            Stage
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              <option value="">–</option>
              {STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {videoUrl && (
        <section className="card">
          <h2>2. HUD einstellen</h2>
          <p className="muted small-text">
            Spule zu einer Stelle, an der beide Prozentanzeigen zu sehen sind. Zieh die Rahmen über die <b>großen Ziffern</b>{' '}
            (ohne Nachkommastelle und ohne Charakterbild). Unten rechts am Rahmen änderst du die Größe.
          </p>
          <div className="video-wrap">
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            />
            {showHud && !progress && (
              <div className="hud-layer">
                <HudBox label="P1" region={cal.p1} onChange={(r) => setCal((c) => ({ ...c, p1: r }))} />
                <HudBox label="P2" region={cal.p2} onChange={(r) => setCal((c) => ({ ...c, p2: r }))} />
              </div>
            )}
          </div>
          <div className="btn-row" style={{ marginTop: '0.6rem' }}>
            <button onClick={testFrame} disabled={!!busy || !!progress}>Aktuelles Bild testen</button>
            <button onClick={() => setShowHud((s) => !s)}>{showHud ? 'Rahmen ausblenden' : 'Rahmen zeigen'}</button>
            <button onClick={() => setCal(DEFAULT_CALIBRATION)}>Rahmen zurücksetzen</button>
          </div>
          {busy && <p className="muted">{busy}</p>}
          {test && (
            <div className="ocr-test">
              {(['p1', 'p2'] as const).map((s) => (
                <div key={s}>
                  <div className="stat-label">{s.toUpperCase()} gelesen</div>
                  <img src={s === 'p1' ? test.img1 : test.img2} alt={`Aufbereiteter Ausschnitt ${s.toUpperCase()}`} />
                  <div><b>{s === 'p1' ? test.p1 : test.p2}</b></div>
                </div>
              ))}
              <p className="muted small-text">
                Das Schwarz-Weiß-Bild zeigt, was die Texterkennung sieht. Die Ziffern sollten klar und vollständig sein.
              </p>
            </div>
          )}
        </section>
      )}

      {videoUrl && (
        <section className="card">
          <h2>3. Analysieren</h2>
          <div className="form-grid four">
            <label>
              Bilder pro Sekunde
              <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
                <option value={1}>1 (schnell)</option>
                <option value={2}>2 (empfohlen)</option>
                <option value={4}>4 (genau, langsam)</option>
              </select>
            </label>
            <label>
              Von (mm:ss)
              <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="0:00" />
            </label>
            <label>
              Bis (mm:ss)
              <input value={to} onChange={(e) => setTo(e.target.value)} placeholder={duration ? formatTime(duration) : 'Ende'} />
            </label>
          </div>
          {progress ? (
            <>
              <div className="progress">
                <div className="progress-bar" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
                <span>
                  {progress.done} / {progress.total} Bilder · {formatTime(progress.t)}
                </span>
              </div>
              <button onClick={() => abortRef.current?.abort()}>Abbrechen</button>
            </>
          ) : (
            <button className="primary" onClick={analyse}>
              {samples ? 'Erneut analysieren' : 'Analyse starten'}
            </button>
          )}
          <p className="muted small-text">
            Alles läuft lokal in deinem Browser, das Video wird nicht hochgeladen. Ein 7-Minuten-Game mit 2 Bildern pro Sekunde
            braucht je nach Gerät einige Minuten.
          </p>
        </section>
      )}

      {timeline && summary && (
        <section className="card">
          <h2>Ergebnis</h2>
          {timeline.readability < 0.5 && (
            <p className="callout card">
              Nur {Math.round(timeline.readability * 100)}% der Bilder waren lesbar. Prüfe die HUD-Rahmen mit „Aktuelles Bild
              testen“, sonst sind die Ergebnisse unzuverlässig.
            </p>
          )}
          <div className="stats">
            <Stat label="Stocks verloren" value={summary.myDeaths} />
            <Stat label="Stocks genommen" value={summary.oppDeaths} />
            <Stat label="Schaden ausgeteilt" value={`${summary.dealt}%`} />
            <Stat label="Pro Opening" value={`${summary.avgPerOpening.toFixed(1)}%`} sub={`${summary.myOpenings} Openings`} />
          </div>
          <PercentChart timeline={timeline} mySide={mySide} onJump={jump} />
        </section>
      )}

      {timeline && (
        <section className="card">
          <div className="page-head">
            <h2>Erkannte Momente ({findings.length})</h2>
            <div className="btn-row">
              <button onClick={() => setFindings((fs) => fs.map((f) => ({ ...f, status: f.status === 'rejected' ? f.status : 'accepted' })))}>
                Alle übernehmen
              </button>
              <button className="primary" onClick={askAll} disabled={!apiKey || findings.length === 0}>
                Alle mit Claude prüfen
              </button>
            </div>
          </div>
          {findings.length === 0 && <p className="muted">Keine auffälligen Momente gefunden.</p>}
          <ul className="event-list">
            {findings.map((f) => (
              <FindingRow
                key={f.id}
                f={f}
                canAsk={!!apiKey}
                onJump={() => jump(f.t)}
                onStatus={(s) => setFinding(f.id, { status: s })}
                onMistake={(m) => setFinding(f.id, { mistakeId: m })}
                onAsk={() => askClaude(f)}
              />
            ))}
          </ul>
          {spent > 0 && <p className="muted small-text">KI-Kosten in dieser Sitzung: ca. {spent.toFixed(3)} US-$</p>}
        </section>
      )}

      {timeline && (
        <section className="card">
          <h2>4. Speichern</h2>
          <div className="form-grid">
            <label>
              Ergebnis
              <div className="segmented">
                {([['Sieg', true], ['Niederlage', false], ['Offen', null]] as const).map(([label, val]) => (
                  <button key={label} type="button" className={result === val ? 'active' : ''} onClick={() => setResult(val)}>
                    {label}
                  </button>
                ))}
              </div>
            </label>
          </div>
          <p className="muted">
            {accepted.length} übernommene Fehler werden als Game gespeichert und fließen in Analyse und Trainingsplan ein.
          </p>
          <button className="primary" onClick={saveAsSet}>Als Set speichern</button>
        </section>
      )}

      <section className="card">
        <h2>KI-Prüfung mit Claude (optional)</h2>
        <ApiKeyBox value={apiKey} onChange={setApiKey} />
      </section>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub muted">{sub}</div>}
    </div>
  );
}

function FindingRow({
  f,
  canAsk,
  onJump,
  onStatus,
  onMistake,
  onAsk,
}: {
  f: FindingState;
  canAsk: boolean;
  onJump: () => void;
  onStatus: (s: Status) => void;
  onMistake: (id: string) => void;
  onAsk: () => void;
}) {
  const m = getMistake(f.mistakeId);
  const v = f.ai?.verdict;
  return (
    <li className={`finding ${f.status}`}>
      <div className="event-row">
        <button className="link event-time" onClick={onJump} title="Im Video anspringen">
          {formatTime(f.t)}
        </button>
        <span className="event-label grow">{f.title}</span>
        <span className="pill" title="Wie sicher die automatische Erkennung ist">{Math.round(f.confidence * 100)}%</span>
        <span className="sev">{'●'.repeat(f.severity)}</span>
      </div>
      <div className="event-tips">
        <p className="muted">{f.detail}</p>
        <label className="finding-mistake">
          Fehler
          <select value={f.mistakeId} onChange={(e) => onMistake(e.target.value)}>
            {MISTAKES.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        {m && <p>💡 {m.tips[0]}</p>}
        {f.aiBusy && <p className="muted">Claude prüft den Moment …</p>}
        {f.aiError && <p className="neg">{f.aiError}</p>}
        {f.ai?.refused && <p className="muted">Claude hat diese Anfrage abgelehnt.</p>}
        {v && (
          <div className="ai-box">
            <b>Claude: {v.confirmed ? 'bestätigt' : 'eher kein Fehler'}</b> ({Math.round(v.confidence * 100)}%)
            <p>{v.explanation}</p>
            {v.tip && <p>💡 {v.tip}</p>}
            {f.ai?.fellBack && <p className="muted small-text">Beantwortet von {f.ai.servedBy} (Fallback-Modell).</p>}
          </div>
        )}
        <div className="btn-row">
          <button className={`small ${f.status === 'accepted' ? 'primary' : ''}`} onClick={() => onStatus(f.status === 'accepted' ? 'open' : 'accepted')}>
            ✓ Übernehmen
          </button>
          <button className={`small ${f.status === 'rejected' ? 'danger' : ''}`} onClick={() => onStatus(f.status === 'rejected' ? 'open' : 'rejected')}>
            ✕ Verwerfen
          </button>
          <button className="small" onClick={onAsk} disabled={!canAsk || f.aiBusy} title={canAsk ? '' : 'API-Schlüssel unten eintragen'}>
            Mit Claude prüfen (~{estimateCostUsd(FRAMES_PER_MOMENT).toFixed(2)} $)
          </button>
        </div>
      </div>
    </li>
  );
}

/** Verschiebbarer/skalierbarer Rahmen über dem Video (Koordinaten relativ 0–1) */
function HudBox({ label, region, onChange }: { label: string; region: Region; onChange: (r: Region) => void }) {
  const drag = useRef<{ mode: 'move' | 'resize'; x: number; y: number; start: Region; w: number; h: number } | null>(null);

  const down = (mode: 'move' | 'resize') => (e: RPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const layer = (e.currentTarget.closest('.hud-layer') as HTMLElement).getBoundingClientRect();
    drag.current = { mode, x: e.clientX, y: e.clientY, start: region, w: layer.width, h: layer.height };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / d.w;
    const dy = (e.clientY - d.y) / d.h;
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    if (d.mode === 'move') {
      onChange({ ...d.start, x: clamp(d.start.x + dx, 0, 1 - d.start.w), y: clamp(d.start.y + dy, 0, 1 - d.start.h) });
    } else {
      onChange({ ...d.start, w: clamp(d.start.w + dx, 0.01, 1 - d.start.x), h: clamp(d.start.h + dy, 0.01, 1 - d.start.y) });
    }
  };
  const up = () => {
    drag.current = null;
  };

  return (
    <div
      className="hud-box"
      style={{ left: `${region.x * 100}%`, top: `${region.y * 100}%`, width: `${region.w * 100}%`, height: `${region.h * 100}%` }}
      onPointerDown={down('move')}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <span className="hud-label">{label}</span>
      <div className="hud-handle" onPointerDown={down('resize')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
    </div>
  );
}

function PercentChart({ timeline, mySide, onJump }: { timeline: Timeline; mySide: 'p1' | 'p2'; onJump: (t: number) => void }) {
  const W = 800;
  const H = 180;
  const me = timeline[mySide];
  const opp = timeline[mySide === 'p1' ? 'p2' : 'p1'];
  const span = Math.max(1, timeline.end - timeline.start);
  const maxPct = Math.max(100, ...me.points.map((p) => p.pct), ...opp.points.map((p) => p.pct));
  const x = (t: number) => ((t - timeline.start) / span) * W;
  const y = (p: number) => H - (p / maxPct) * (H - 10);
  const path = (pts: { t: number; pct: number }[]) => {
    if (!pts.length) return '';
    let d = `M${x(pts[0].t)},${y(pts[0].pct)}`;
    for (let i = 1; i < pts.length; i++) d += ` H${x(pts[i].t)} V${y(pts[i].pct)}`;
    return d + ` H${x(timeline.end)}`;
  };
  return (
    <div className="pct-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Prozentverlauf beider Spieler">
        <path d={path(opp.points)} className="line opp" />
        <path d={path(me.points)} className="line me" />
        {me.deaths.map((d) => (
          <line key={`m${d.t}`} x1={x(d.t)} x2={x(d.t)} y1={0} y2={H} className="death me" onClick={() => onJump(d.t)} />
        ))}
        {opp.deaths.map((d) => (
          <line key={`o${d.t}`} x1={x(d.t)} x2={x(d.t)} y1={0} y2={H} className="death opp" onClick={() => onJump(d.t)} />
        ))}
      </svg>
      <div className="chart-legend">
        <span className="me">— Ich</span>
        <span className="opp">— Gegner</span>
        <span className="muted">senkrechte Linie = Stockverlust (anklickbar)</span>
        <span className="muted">
          {formatTime(timeline.start)} – {formatTime(timeline.end)}
        </span>
      </div>
    </div>
  );
}
