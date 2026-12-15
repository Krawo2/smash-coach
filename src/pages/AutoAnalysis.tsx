import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../lib/store';
import type { GameEvent, GameSet } from '../lib/types';
import { formatTime, parseTime, today, uid, vodAt } from '../lib/util';
import { charName, getCharacter, STAGES } from '../data/characters';
import { getMistake, MISTAKES } from '../data/mistakes';
import { CharacterSelect } from '../components/CharacterSelect';
import { useDialog } from '../components/Dialogs';
import { newGame } from './Sets';
import { pctAt, type Sample, type Timeline } from '../lib/auto/timeline';
import { detectFindings, summarize, type Finding, type GameSummary } from '../lib/auto/detect';
import { gameTimeline, guessFormat, segmentGames, setScore as autoSetScore, type GameResult } from '../lib/auto/segment';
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
import { getOcrWorker, terminateOcr } from '../lib/auto/ocr';
import {
  createTicker,
  FrameStore,
  changedPixels,
  listCameras,
  requestCameraStream,
  requestTabStream,
  startClock,
  STATIC_MAX_CHANGED,
  stopStream,
  thumbnail,
  tickClock,
  videoToJpeg,
  type ClockState,
} from '../lib/auto/live';
import {
  CLAUDE_MODEL,
  describeError,
  estimateCostUsd,
  loadApiKey,
  reviewMoment,
  type ClaudeResult,
} from '../lib/auto/claude';
import { ApiKeyBox } from '../components/ApiKeyBox';
import { IS_TAURI } from '../platform/env';

type Status = 'open' | 'accepted' | 'rejected';
interface FindingState extends Finding {
  /** Index des Games im Video (0-basiert) */
  game: number;
  status: Status;
  ai?: ClaudeResult;
  aiError?: string;
  aiBusy?: boolean;
}

const FRAMES_PER_MOMENT = 4;

type Source = 'file' | 'tab' | 'camera';

/** Einstellungen, die pro Game vom Set-Standard abweichen können (Counterpicks, Seitenwechsel) */
interface GameOverride {
  side?: 'p1' | 'p2';
  myCharId?: string | null;
  oppCharId?: string | null;
  stage?: string;
  won?: boolean | null;
}

interface AnalyzedGame {
  index: number;
  start: number;
  end: number;
  side: 'p1' | 'p2';
  myCharId: string | null;
  oppCharId: string | null;
  stage: string;
  timeline: Timeline;
  result: GameResult;
  won: boolean | null;
  summary: GameSummary;
}

interface LiveRun {
  /** Ob zuletzt eine Prozentanzeige lesbar war (also gerade ein Game läuft) */
  hudVisible: boolean;
  clock: ClockState;
  last: number;
  prevThumb: Uint8Array | null;
  busy: boolean;
  ticks: number;
  samples: Sample[];
  stopTicker: () => void;
  canvases: { p1: HTMLCanvasElement; p2: HTMLCanvasElement };
  thumbCanvas: HTMLCanvasElement;
}

interface LiveInfo {
  t: number;
  paused: boolean;
  p1: number | null;
  p2: number | null;
  frames: number;
  samples: number;
}

export function AutoAnalysisPage() {
  const { state, update } = useStore();
  const navigate = useNavigate();
  const dialog = useDialog();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [duration, setDuration] = useState(0);
  const [source, setSource] = useState<Source>('tab');
  const [running, setRunning] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [ytUrl, setYtUrl] = useState('');
  const [ytStart, setYtStart] = useState('');
  const [speed, setSpeed] = useState(1);
  const [detectPause, setDetectPause] = useState(true);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [cameraId, setCameraId] = useState('');
  const [live, setLive] = useState<LiveInfo | null>(null);
  const [hidden, setHidden] = useState(false);
  const liveRef = useRef<LiveRun | null>(null);
  const frameStore = useRef(new FrameStore());
  const [overrides, setOverrides] = useState<Record<number, GameOverride>>({});
  const [activeGame, setActiveGame] = useState(0);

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
  const [apiKey, setApiKey] = useState(loadApiKey);
  const [spent, setSpent] = useState(0);

  useEffect(() => saveCalibration(cal), [cal]);
  useEffect(() => () => {
    abortRef.current?.abort();
    liveRef.current?.stopTicker();
    void terminateOcr();
  }, []);
  // Stream an das Video hängen, beim Verlassen beenden
  useEffect(() => {
    const v = videoRef.current;
    if (v && stream) {
      v.srcObject = stream;
      void v.play().catch(() => undefined);
    }
    return () => stopStream(stream);
  }, [stream]);
  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  // Video in Games zerlegen; passt nichts (z. B. sehr kurzer Clip), gilt alles als ein Game
  const games: AnalyzedGame[] = useMemo(() => {
    if (!samples || samples.length < 4) return [];
    let segs = segmentGames(samples);
    if (!segs.length) {
      if (samples.length < 10) return [];
      segs = [{ start: samples[0].t, end: samples[samples.length - 1].t, samples }];
    }
    return segs.map((seg, index) => {
      const o = overrides[index] ?? {};
      const side = o.side ?? mySide;
      const { timeline, result } = gameTimeline(seg, side, stocks);
      return {
        index,
        start: seg.start,
        end: seg.end,
        side,
        myCharId: o.myCharId !== undefined ? o.myCharId : myCharId,
        oppCharId: o.oppCharId !== undefined ? o.oppCharId : oppCharId,
        stage: o.stage ?? stage,
        timeline,
        result,
        won: o.won !== undefined ? o.won : result.won,
        summary: summarize(timeline, side),
      };
    });
  }, [samples, overrides, mySide, myCharId, oppCharId, stage, stocks]);

  const game = games[Math.min(activeGame, games.length - 1)] ?? null;
  const score = autoSetScore(games.map((g) => ({ ...g.result, won: g.won })));

  // Momente je Game erkennen; bisherige Entscheidungen (übernommen/verworfen, KI, geänderter Fehler) behalten
  useEffect(() => {
    const fs = games.flatMap((g) =>
      detectFindings(g.timeline, {
        mySide: g.side,
        myWeight: getCharacter(g.myCharId)?.weight ?? null,
        oppWeight: getCharacter(g.oppCharId)?.weight ?? null,
      }).map((f) => ({ ...f, id: `g${g.index + 1}:${f.id}`, game: g.index })),
    );
    setFindings((prev) => {
      const old = new Map(prev.map((f) => [f.id, f]));
      return fs.map((f) => {
        const o = old.get(f.id);
        return o
          ? { ...f, status: o.status, mistakeId: o.mistakeId, ai: o.ai, aiError: o.aiError, aiBusy: o.aiBusy }
          : { ...f, status: 'open' as Status };
      });
    });
  }, [games]);

  const setOverride = (index: number, patch: GameOverride) =>
    setOverrides((o) => ({ ...o, [index]: { ...o[index], ...patch } }));

  const resetResults = () => {
    setSamples(null);
    setFindings([]);
    setTest(null);
    setLive(null);
    setOverrides({});
    setActiveGame(0);
    frameStore.current.clear();
  };

  const changeSource = (s: Source) => {
    if (liveRef.current) stopLive();
    setStream(null);
    setVideoUrl(null);
    setSource(s);
    resetResults();
    if (s === 'camera') void listCameras().then(setCameras);
  };

  const connect = async () => {
    try {
      const st = source === 'tab' ? await requestTabStream() : await requestCameraStream(cameraId || undefined);
      st.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopLive();
        setStream(null);
      });
      resetResults();
      setStream(st);
      if (source === 'camera') setCameras(await listCameras()); // Namen erst nach Erlaubnis sichtbar
    } catch (e) {
      if (e instanceof DOMException && e.name === 'NotAllowedError') return; // Nutzer hat abgebrochen
      await dialog.notify(`Verbindung fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    }
  };

  const disconnect = () => {
    stopLive();
    setStream(null);
  };

  const startLive = async () => {
    const v = videoRef.current;
    if (!v || !stream || liveRef.current) return;
    setBusy('Texterkennung wird geladen …');
    try {
      await getOcrWorker();
    } catch (e) {
      setBusy(null);
      await dialog.notify(`Texterkennung konnte nicht geladen werden: ${e instanceof Error ? e.message : e}`);
      return;
    }
    setBusy(null);
    resetResults();
    setSamples([]);
    const isTab = source === 'tab';
    const run: LiveRun = {
      clock: startClock(isTab ? parseTime(ytStart) ?? 0 : 0),
      last: performance.now(),
      prevThumb: null,
      busy: false,
      ticks: 0,
      samples: [],
      stopTicker: () => undefined,
      canvases: { p1: document.createElement('canvas'), p2: document.createElement('canvas') },
      thumbCanvas: document.createElement('canvas'),
      hudVisible: false,
    };
    const calNow = cal;
    const playSpeed = isTab ? speed : 1;
    const pauseOn = isTab && detectPause;
    const storeEvery = Math.max(1, Math.round(fps)); // ~1 Bild pro Sekunde für die KI aufheben
    const onTick = async () => {
      if (run.busy || !v.videoWidth) return;
      run.busy = true;
      try {
        const now = performance.now();
        const dt = (now - run.last) / 1000;
        run.last = now;
        const thumb = thumbnail(v, run.thumbCanvas);
        const isStatic = changedPixels(run.prevThumb, thumb) <= STATIC_MAX_CHANGED;
        run.prevThumb = thumb;
        // Pausen nur im Game erkennen: Menüs zwischen den Games sind oft fast standbildartig,
        // und eine angehaltene Uhr würde dort die Lücke zwischen zwei Games verschlucken.
        run.clock = tickClock(run.clock, dt, playSpeed, isStatic, pauseOn && run.hudVisible);
        run.ticks++;
        let p1: number | null = null;
        let p2: number | null = null;
        if (!run.clock.paused) {
          const t = +run.clock.videoTime.toFixed(2);
          const r = await readFrame(v, calNow, run.canvases);
          p1 = r.p1.value;
          p2 = r.p2.value;
          run.hudVisible = p1 !== null || p2 !== null;
          run.samples.push({ t, p1, p2 });
          if (run.ticks % storeEvery === 0) {
            frameStore.current.add(t, videoToJpeg(v));
          }
        }
        if (run.ticks % Math.max(1, Math.round(fps * 2)) === 0) setSamples([...run.samples]);
        setLive({
          t: run.clock.videoTime,
          paused: run.clock.paused,
          p1,
          p2,
          frames: frameStore.current.size,
          samples: run.samples.length,
        });
      } finally {
        run.busy = false;
      }
    };
    run.stopTicker = createTicker(1000 / fps, () => void onTick());
    liveRef.current = run;
    setRunning(true);
    setShowHud(false);
  };

  function stopLive() {
    const run = liveRef.current;
    if (!run) return;
    run.stopTicker();
    liveRef.current = null;
    setRunning(false);
    setSamples([...run.samples]);
    setLive((l) => (l ? { ...l, paused: true } : l));
  }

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

  const canJump = source === 'file' || (source === 'tab' && !!ytUrl.trim());
  const jump = (t: number) => {
    if (source !== 'file') {
      if (ytUrl.trim()) window.open(vodAt(ytUrl.trim(), Math.max(0, t - 2)), '_blank', 'noopener');
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = t;
    v.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const setFinding = (id: string, patch: Partial<FindingState>) =>
    setFindings((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const percentLog = (f: FindingState): string[] => {
    const g = games[f.game];
    if (!g) return [];
    const timeline = g.timeline;
    const me = timeline[g.side];
    const opp = timeline[g.side === 'p1' ? 'p2' : 'p1'];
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
      let times: number[];
      let frames: string[] = [];
      if (source === 'file') {
        times = frameTimes(f.t, f.tEnd, FRAMES_PER_MOMENT, v.duration);
        for (const t of times) frames.push(await captureJpeg(v, t));
      } else {
        const got = frameStore.current.jpegsAt(frameTimes(f.t, f.tEnd, FRAMES_PER_MOMENT, Infinity));
        times = got.times;
        frames = got.data;
        if (!frames.length) throw new Error('Für diesen Moment wurden keine Bilder gespeichert.');
      }
      const g = games[f.game];
      const res = await reviewMoment(apiKey, {
        myChar: g?.myCharId ? charName(g.myCharId) : 'unbekannt',
        oppChar: g?.oppCharId ? charName(g.oppCharId) : 'unbekannt',
        stage: g?.stage ?? stage,
        mySide: (g?.side ?? mySide) === 'p1' ? 'P1' : 'P2',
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
    const how =
      source === 'file'
        ? `Automatisch analysiert aus „${fileName}“.`
        : source === 'tab'
          ? 'Automatisch analysiert (geteilter Tab).'
          : 'Automatisch analysiert (Capture-Karte, live).';
    const vod = source === 'tab' ? ytUrl.trim() : '';
    const savedGames = games.map((g) => {
      const out = newGame(g.myCharId, g.oppCharId);
      out.stage = g.stage;
      out.won = g.won;
      out.myStocksLeft = g.won === true ? Math.max(1, stocks - g.summary.myDeaths) : Math.max(0, stocks - g.summary.myDeaths);
      out.oppStocksLeft = g.won === false ? Math.max(1, stocks - g.summary.oppDeaths) : Math.max(0, stocks - g.summary.oppDeaths);
      out.notes = `${how} Video ${formatTime(g.start)}–${formatTime(g.end)}.`;
      out.events = accepted
        .filter((f) => f.game === g.index)
        .map<GameEvent>((f) => ({
          id: uid(),
          mistakeId: f.mistakeId,
          timestamp: Math.round(f.t),
          severity: f.severity,
          costStock: f.costStock,
          note: [f.title, f.ai?.verdict?.explanation].filter(Boolean).join(' – '),
        }));
      return out;
    });
    const set: GameSet = {
      id: uid(),
      date: today(),
      opponentName: opponentName.trim() || 'Unbekannt',
      event: 'Auto-Analyse',
      format: guessFormat(games.map((g) => ({ ...g.result, won: g.won }))),
      vodUrl: vod,
      notes: '',
      games: savedGames,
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
            Videodatei, YouTube-Tab oder Capture-Karte: Die App liest die Prozentanzeigen aus und markiert verdächtige
            Momente. Optional prüft Claude die Momente anhand von Standbildern.
          </p>
        </div>
      </header>

      <section className="card">
        <h2>1. Quelle & Match</h2>
        <div className="segmented source-switch" role="tablist" aria-label="Videoquelle">
          {([['tab', IS_TAURI ? 'YouTube / Fenster teilen' : 'YouTube / Tab teilen'], ['file', 'Videodatei'], ['camera', 'Capture-Karte']] as const).map(([id, label]) => (
            <button key={id} type="button" className={source === id ? 'active' : ''} onClick={() => changeSource(id)}>
              {label}
            </button>
          ))}
        </div>
        {source === 'tab' && (
          <div className="source-help">
            <ol className="small-text">
              <li>Öffne das Match auf YouTube (oder Twitch) in einem <b>eigenen Fenster</b> und stell 720p oder mehr ein, am besten Vollbild oder Kinomodus.</li>
              <li>
                {IS_TAURI
                  ? 'Klick auf „Fenster auswählen“ und wähle das Browserfenster mit dem Video.'
                  : 'Klick auf „Tab auswählen“ und wähle den Tab mit dem Video.'}
              </li>
              <li>Spul zum Anfang des Sets oder Games, stell die HUD-Rahmen ein, trag die Startzeit ein und starte gleichzeitig Video und Analyse.</li>
            </ol>
            <p className="muted small-text">
              Die Analyse läuft so schnell wie das Video. Lass die App sichtbar (z. B. Fenster nebeneinander), sonst bremst der
              Browser sie aus. Pausierst du das Video, merkt die App das am Standbild und hält die Uhr an.
            </p>
            <p className="muted small-text">
              <b>Ganze Sets:</b> Einfach das komplette Set-Video laufen lassen. Die App erkennt die einzelnen Games an den
              Menüs dazwischen. Tipp: Mit 2× Geschwindigkeit dauert ein BO3 nur etwa 10 Minuten.
            </p>
          </div>
        )}
        <div className="form-grid">
          {source === 'file' && (
            <label className="span-2">
              Videodatei (eigene Aufnahme oder in YouTube Studio heruntergeladenes eigenes Video)
              <input type="file" accept="video/*" onChange={(e) => loadFile(e.target.files?.[0])} />
            </label>
          )}
          {source === 'tab' && (
            <>
              <label className="span-2">
                YouTube-Link (für Sprünge zu den Momenten und den VOD-Link im Set)
                <input value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
              </label>
              <label>
                Startzeit im Video beim Start der Analyse (mm:ss)
                <input value={ytStart} onChange={(e) => setYtStart(e.target.value)} placeholder="0:00" />
              </label>
              <label>
                Wiedergabe-Geschwindigkeit
                <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
                  {[1, 1.25, 1.5, 2].map((x) => (
                    <option key={x} value={x}>{x}×</option>
                  ))}
                </select>
              </label>
              <label className="check span-2">
                <input type="checkbox" checked={detectPause} onChange={(e) => setDetectPause(e.target.checked)} />
                Pausen am Standbild erkennen
              </label>
            </>
          )}
          {source === 'camera' && (
            <label className="span-2">
              Capture-Karte
              <select value={cameraId} onChange={(e) => setCameraId(e.target.value)}>
                <option value="">Standard / beim Verbinden wählen</option>
                {cameras.map((c, i) => (
                  <option key={c.deviceId || i} value={c.deviceId}>
                    {c.label || `Videoquelle ${i + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {source !== 'file' && (
            <div className="span-2 btn-row">
              {stream ? (
                <button onClick={disconnect}>Verbindung trennen</button>
              ) : (
                <button className="primary" onClick={connect}>
                  {source === 'tab' ? (IS_TAURI ? 'Fenster auswählen' : 'Tab auswählen') : 'Capture-Karte verbinden'}
                </button>
              )}
            </div>
          )}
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

      {(videoUrl || stream) && (
        <section className="card">
          <h2>2. HUD einstellen</h2>
          <p className="muted small-text">
            Spule zu einer Stelle, an der beide Prozentanzeigen zu sehen sind. Zieh die Rahmen über die <b>großen Ziffern</b>{' '}
            (ohne Nachkommastelle und ohne Charakterbild). Unten rechts am Rahmen änderst du die Größe.
          </p>
          <div className="video-wrap">
            {videoUrl ? (
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              />
            ) : (
              <video ref={videoRef} autoPlay muted playsInline />
            )}
            {showHud && !progress && !running && (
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

      {stream && (
        <section className="card">
          <h2>3. Live analysieren</h2>
          {running ? (
            <>
              <div className="live-status">
                <span className={`live-dot ${live?.paused ? 'paused' : ''}`} />
                <b>{live?.paused ? 'Pausiert (Standbild)' : 'Läuft'}</b>
                <span>Video-Zeit {formatTime(live?.t ?? 0)}</span>
                <span>P1 {live?.p1 ?? '–'}% · P2 {live?.p2 ?? '–'}%</span>
                <span className="muted">{live?.samples ?? 0} Messungen · {live?.frames ?? 0} Bilder für die KI</span>
              </div>
              {hidden && (
                <p className="callout card small-text">
                  Dieser Tab ist im Hintergrund. Der Browser kann die Analyse dann verlangsamen; besser beide Fenster nebeneinander.
                </p>
              )}
              <button className="primary" onClick={stopLive}>Analyse beenden</button>
            </>
          ) : (
            <>
              <div className="form-grid four">
                <label>
                  Messungen pro Sekunde
                  <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
                    <option value={1}>1</option>
                    <option value={2}>2 (empfohlen)</option>
                    <option value={4}>4</option>
                  </select>
                </label>
              </div>
              <button className="primary" onClick={startLive} disabled={!!busy}>
                {samples ? 'Neue Live-Analyse starten' : 'Live-Analyse starten'}
              </button>
              <p className="muted small-text">
                {source === 'tab'
                  ? 'Starte das Video im selben Moment. Die Momente erscheinen schon während des Games unten in der Liste.'
                  : 'Läuft in Echtzeit mit, während du spielst. Die Momente erscheinen schon während des Games unten in der Liste.'}
              </p>
            </>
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

      {samples && samples.length > 0 && games.length === 0 && (
        <section className="card">
          <h2>Ergebnis</h2>
          <p className="muted">
            Noch kein Game erkannt. Ein Game zählt, sobald beide Prozentanzeigen mindestens 30 Sekunden lesbar sind. Wenn
            das länger so bleibt, prüfe die HUD-Rahmen mit „Aktuelles Bild testen“.
          </p>
        </section>
      )}

      {game && (
        <section className="card">
          <div className="page-head">
            <h2>Ergebnis</h2>
            {games.length > 1 && (
              <div className="set-score">
                Set {score.wins} – {score.losses}
              </div>
            )}
          </div>
          <div className="tabs">
            {games.map((g) => (
              <button
                key={g.index}
                className={`tab ${g.index === game.index ? 'active' : ''} ${g.won === true ? 'win' : g.won === false ? 'loss' : ''}`}
                onClick={() => setActiveGame(g.index)}
                title={`${formatTime(g.start)}–${formatTime(g.end)}`}
              >
                Game {g.index + 1}
                {g.won !== null && <span className="tab-result">{g.won ? 'S' : 'N'}</span>}
                <span className="tab-time">{formatTime(g.start)}</span>
              </button>
            ))}
          </div>
          {game.timeline.readability < 0.5 && (
            <p className="callout card">
              Nur {Math.round(game.timeline.readability * 100)}% der Bilder in diesem Game waren lesbar. Prüfe die HUD-Rahmen
              mit „Aktuelles Bild testen“, sonst sind die Ergebnisse unzuverlässig.
            </p>
          )}
          <div className="form-grid game-settings">
            <label>
              Ich bin in diesem Game
              <div className="segmented">
                {(['p1', 'p2'] as const).map((sd) => (
                  <button key={sd} type="button" className={game.side === sd ? 'active' : ''} onClick={() => setOverride(game.index, { side: sd })}>
                    {sd.toUpperCase()}
                  </button>
                ))}
              </div>
            </label>
            <label>
              Ergebnis
              <div className="segmented">
                {([['Sieg', true], ['Niederlage', false], ['Offen', null]] as const).map(([label, val]) => (
                  <button key={label} type="button" className={game.won === val ? 'active' : ''} onClick={() => setOverride(game.index, { won: val })}>
                    {label}
                  </button>
                ))}
              </div>
            </label>
            <label>
              Mein Charakter
              <CharacterSelect value={game.myCharId} onChange={(v) => setOverride(game.index, { myCharId: v })} />
            </label>
            <label>
              Gegner-Charakter
              <CharacterSelect value={game.oppCharId} onChange={(v) => setOverride(game.index, { oppCharId: v })} />
            </label>
            <label>
              Stage
              <select value={game.stage} onChange={(e) => setOverride(game.index, { stage: e.target.value })}>
                <option value="">–</option>
                {STAGES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <div className="muted small-text result-hint">
              {game.result.finalStockAdded
                ? `Ergebnis geschätzt (${{ hoch: 'hohe', mittel: 'mittlere', niedrig: 'niedrige' }[game.result.confidence]} Sicherheit): Der letzte Stock ist im Video nicht als Reset zu sehen und wurde ergänzt.`
                : game.result.won === null
                  ? 'Ergebnis unklar: Die Stockverluste passen nicht zur eingestellten Stock-Zahl. Bitte selbst wählen.'
                  : 'Ergebnis aus den Stockverlusten abgelesen.'}
            </div>
          </div>
          <div className="stats">
            <Stat label="Stocks verloren" value={game.summary.myDeaths} />
            <Stat label="Stocks genommen" value={game.summary.oppDeaths} />
            <Stat label="Schaden ausgeteilt" value={`${game.summary.dealt}%`} />
            <Stat label="Pro Opening" value={`${game.summary.avgPerOpening.toFixed(1)}%`} sub={`${game.summary.myOpenings} Openings`} />
          </div>
          <PercentChart timeline={game.timeline} mySide={game.side} onJump={jump} />
        </section>
      )}

      {game && (
        <section className="card">
          <div className="page-head">
            <h2>
              Erkannte Momente{games.length > 1 ? ` in Game ${game.index + 1}` : ''} ({findings.filter((f) => f.game === game.index).length})
            </h2>
            <div className="btn-row">
              <button onClick={() => setFindings((fs) => fs.map((f) => ({ ...f, status: f.status === 'rejected' ? f.status : 'accepted' })))}>
                {games.length > 1 ? 'Alle im Set übernehmen' : 'Alle übernehmen'}
              </button>
              <button className="primary" onClick={askAll} disabled={!apiKey || findings.length === 0}>
                {games.length > 1 ? 'Alle im Set mit Claude prüfen' : 'Alle mit Claude prüfen'}
              </button>
            </div>
          </div>
          {findings.filter((f) => f.game === game.index).length === 0 && <p className="muted">Keine auffälligen Momente in diesem Game.</p>}
          <ul className="event-list">
            {findings
              .filter((f) => f.game === game.index)
              .map((f) => (
                <FindingRow
                  key={f.id}
                  f={f}
                  canAsk={!!apiKey}
                  canJump={canJump}
                  onJump={() => jump(f.t)}
                  onStatus={(st) => setFinding(f.id, { status: st })}
                  onMistake={(m) => setFinding(f.id, { mistakeId: m })}
                  onAsk={() => askClaude(f)}
                />
              ))}
          </ul>
          {spent > 0 && <p className="muted small-text">KI-Kosten in dieser Sitzung: ca. {spent.toFixed(3)} US-$</p>}
        </section>
      )}

      {game && (
        <section className="card">
          <h2>4. Speichern</h2>
          <ul className="save-summary">
            {games.map((g) => (
              <li key={g.index}>
                <b>Game {g.index + 1}</b> ({formatTime(g.start)}–{formatTime(g.end)}):{' '}
                {g.won === true ? 'Sieg' : g.won === false ? 'Niederlage' : 'offen'} ·{' '}
                {findings.filter((f) => f.game === g.index && f.status === 'accepted').length} übernommene Fehler
              </li>
            ))}
          </ul>
          <p className="muted">
            {games.length > 1 ? `Das Set (${score.wins} – ${score.losses}) wird` : 'Das Game wird'} mit {accepted.length} übernommenen
            Fehlern gespeichert und fließt in Analyse und Trainingsplan ein.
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
  canJump,
  onJump,
  onStatus,
  onMistake,
  onAsk,
}: {
  f: FindingState;
  canAsk: boolean;
  canJump: boolean;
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
        {canJump ? (
          <button className="link event-time" onClick={onJump} title="Im Video anspringen">
            {formatTime(f.t)}
          </button>
        ) : (
          <span className="event-time muted">{formatTime(f.t)}</span>
        )}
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
