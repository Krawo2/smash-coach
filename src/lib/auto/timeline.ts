/**
 * Aus den rohen OCR-Messungen (Prozentanzeige je Spieler pro Sample) wird hier eine
 * bereinigte Zeitleiste gebaut. Reine Funktionen ohne Browser-Abhängigkeiten, damit
 * sie getestet werden können.
 */

export interface Sample {
  /** Sekunde im Video */
  t: number;
  /** Gelesene Prozent für P1 / P2, null = nicht lesbar */
  p1: number | null;
  p2: number | null;
}

export interface TrackPoint {
  t: number;
  pct: number;
}

export interface Death {
  t: number;
  /** letzte sichere Prozentzahl vor dem Stockverlust */
  pctBefore: number;
}

export interface Track {
  points: TrackPoint[];
  deaths: Death[];
}

export interface Timeline {
  p1: Track;
  p2: Track;
  start: number;
  end: number;
  /** Anteil der Samples, in denen mindestens eine Anzeige lesbar war */
  readability: number;
}

export interface CleanOptions {
  /** größter plausibler Schadenssprung zwischen zwei Samples */
  maxJump: number;
  /** Prozent, ab denen ein Rückfall auf ~0 als Stockverlust zählt */
  minPctForDeath: number;
  /** wie viele folgende Messungen einen neuen Wert bestätigen müssen */
  confirm: number;
}

const DEFAULTS: CleanOptions = { maxJump: 70, minPctForDeath: 15, confirm: 1 };

/** Höchster Wert, den die Anzeige realistisch zeigt */
const MAX_PCT = 999;

/**
 * Bereinigt eine Messreihe eines Spielers.
 * Regeln: Prozent steigen nur (bis auf Stockverlust → Reset auf 0), Sprünge sind begrenzt,
 * ein neuer Wert muss von der nächsten lesbaren Messung bestätigt werden (OCR-Ausreißer).
 */
export function cleanSeries(
  raw: { t: number; v: number | null }[],
  options: Partial<CleanOptions> = {},
): Track {
  const o = { ...DEFAULTS, ...options };
  const readings = raw.filter((r): r is { t: number; v: number } => r.v !== null && r.v >= 0 && r.v <= MAX_PCT);
  const points: TrackPoint[] = [];
  const deaths: Death[] = [];
  let cur: number | null = null;

  // Ein Wert ist bestätigt, wenn die nächsten `confirm` Messungen zu ihm passen
  const confirmed = (i: number, test: (v: number) => boolean) => {
    for (let k = 1; k <= o.confirm; k++) {
      const next = readings[i + k];
      if (!next) return k > 1; // am Ende: ohne Folgemessung nicht bestätigen
      if (!test(next.v)) return false;
    }
    return true;
  };

  for (let i = 0; i < readings.length; i++) {
    const { t, v } = readings[i];
    if (cur === null) {
      // Startwert: muss bestätigt werden und klein sein (Spielbeginn) oder stabil
      if (confirmed(i, (n) => Math.abs(n - v) <= o.maxJump && n >= v)) {
        cur = v;
        points.push({ t, pct: v });
      }
      continue;
    }
    if (v === cur) continue;
    if (v > cur && v - cur <= o.maxJump) {
      if (confirmed(i, (n) => n >= v && n - v <= o.maxJump)) {
        cur = v;
        points.push({ t, pct: v });
      }
      continue;
    }
    // Rückfall: Stockverlust, wenn vorher genug Schaden und jetzt (nahe) 0
    if (v < cur && v <= 5 && cur >= o.minPctForDeath) {
      if (confirmed(i, (n) => n <= v + o.maxJump && n < cur!)) {
        deaths.push({ t, pctBefore: cur });
        cur = v;
        points.push({ t, pct: v });
      }
    }
    // alles andere: Lesefehler → ignorieren
  }
  return { points, deaths };
}

export function buildTimeline(samples: Sample[], options: Partial<CleanOptions> = {}): Timeline {
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const readable = sorted.filter((s) => s.p1 !== null || s.p2 !== null).length;
  return {
    p1: cleanSeries(sorted.map((s) => ({ t: s.t, v: s.p1 })), options),
    p2: cleanSeries(sorted.map((s) => ({ t: s.t, v: s.p2 })), options),
    start: sorted[0]?.t ?? 0,
    end: sorted[sorted.length - 1]?.t ?? 0,
    readability: sorted.length ? readable / sorted.length : 0,
  };
}

/** Prozentwert eines Tracks zu einem Zeitpunkt (letzter bekannter Wert) */
export function pctAt(track: Track, t: number): number | null {
  let last: number | null = null;
  for (const p of track.points) {
    if (p.t > t) break;
    last = p.pct;
  }
  return last;
}

/**
 * Wandelt die OCR-Ausgabe der Prozentanzeige in eine Zahl.
 * Ultimate zeigt z. B. „42.3%“; die Nachkommastelle wird verworfen.
 */
export function parsePercentText(text: string): number | null {
  const cleaned = text.replace(/[oO]/g, '0').replace(/[lI|]/g, '1').replace(/,/g, '.');
  const m = cleaned.match(/\d+(?:\.\d)?/);
  if (!m) return null;
  const n = Math.floor(parseFloat(m[0]));
  if (!Number.isFinite(n) || n > MAX_PCT) return null;
  return n;
}
