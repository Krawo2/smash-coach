/**
 * Ein Video mit einem ganzen Set (BO3/BO5) in einzelne Games zerlegen.
 * Während eines Games sind beide Prozentanzeigen lesbar; dazwischen (Ergebnis-Bildschirm,
 * Charakter- und Stage-Auswahl, Kommentatoren) nicht.
 */
import type { Sample, Timeline } from './timeline';
import { buildTimeline } from './timeline';

export interface SegmentOptions {
  /** So lange darf die Anzeige fehlen, ohne dass das Game als beendet gilt (Lesefehler, Zooms) */
  maxGap: number;
  /** Kürzere Abschnitte sind kein Game (Replays, Menüs, Fehlerkennungen) */
  minGameLength: number;
  /** Anteil lesbarer Messungen, den ein Game mindestens haben muss */
  minReadable: number;
}

export const SEGMENT_DEFAULTS: SegmentOptions = { maxGap: 10, minGameLength: 30, minReadable: 0.4 };

export interface GameSegment {
  start: number;
  end: number;
  samples: Sample[];
}

const visible = (s: Sample) => s.p1 !== null && s.p2 !== null;

export function segmentGames(samples: Sample[], options: Partial<SegmentOptions> = {}): GameSegment[] {
  const o = { ...SEGMENT_DEFAULTS, ...options };
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const runs: { start: number; end: number }[] = [];
  for (const s of sorted) {
    if (!visible(s)) continue;
    const last = runs[runs.length - 1];
    if (last && s.t - last.end <= o.maxGap) last.end = s.t;
    else runs.push({ start: s.t, end: s.t });
  }
  return runs
    .filter((r) => r.end - r.start >= o.minGameLength)
    .map((r) => ({ ...r, samples: sorted.filter((s) => s.t >= r.start && s.t <= r.end) }))
    .filter((seg) => seg.samples.filter(visible).length / Math.max(1, seg.samples.length) >= o.minReadable);
}

export interface GameResult {
  /** true = ich habe gewonnen, false = verloren, null = unklar */
  won: boolean | null;
  myDeaths: number;
  oppDeaths: number;
  /** Ob der letzte Stock des Verlierers ergänzt wurde (er ist im Video selbst nicht zu sehen) */
  finalStockAdded: boolean;
  confidence: 'hoch' | 'mittel' | 'niedrig';
}

/**
 * Ergebnis eines Games schätzen. Der letzte Stockverlust ist in der Prozentanzeige meist nicht
 * zu sehen, weil das Game mit „GAME!“ endet, bevor die Anzeige auf 0 springt.
 */
export function inferResult(tl: Timeline, mySide: 'p1' | 'p2', stocks: number): GameResult {
  const me = tl[mySide];
  const opp = tl[mySide === 'p1' ? 'p2' : 'p1'];
  const dm = me.deaths.length;
  const dO = opp.deaths.length;
  if (dO >= stocks && dm < stocks) return { won: true, myDeaths: dm, oppDeaths: dO, finalStockAdded: false, confidence: 'hoch' };
  if (dm >= stocks && dO < stocks) return { won: false, myDeaths: dm, oppDeaths: dO, finalStockAdded: false, confidence: 'hoch' };
  if (Math.max(dm, dO) !== stocks - 1) {
    // passt nicht zur Stock-Zahl: Game abgeschnitten oder falsche Einstellung
    return { won: null, myDeaths: dm, oppDeaths: dO, finalStockAdded: false, confidence: 'niedrig' };
  }
  if (dm !== dO) {
    const iLost = dm > dO;
    return {
      won: !iLost,
      myDeaths: iLost ? dm + 1 : dm,
      oppDeaths: iLost ? dO : dO + 1,
      finalStockAdded: true,
      confidence: 'mittel',
    };
  }
  // beide im letzten Stock: wer zuletzt mehr Prozent hatte, ist vermutlich gestorben
  const last = (pts: { pct: number }[]) => pts[pts.length - 1]?.pct ?? 0;
  const myPct = last(me.points);
  const oppPct = last(opp.points);
  if (myPct === oppPct) return { won: null, myDeaths: dm, oppDeaths: dO, finalStockAdded: false, confidence: 'niedrig' };
  const iLost = myPct > oppPct;
  return {
    won: !iLost,
    myDeaths: iLost ? dm + 1 : dm,
    oppDeaths: iLost ? dO : dO + 1,
    finalStockAdded: true,
    confidence: 'niedrig',
  };
}

/** Zeitleiste eines Games, ergänzt um den nicht sichtbaren letzten Stockverlust des Verlierers */
export function gameTimeline(seg: GameSegment, mySide: 'p1' | 'p2', stocks: number): { timeline: Timeline; result: GameResult } {
  const tl = buildTimeline(seg.samples);
  tl.start = seg.start;
  tl.end = seg.end;
  const result = inferResult(tl, mySide, stocks);
  if (result.finalStockAdded && result.won !== null) {
    const loserSide = result.won ? (mySide === 'p1' ? 'p2' : 'p1') : mySide;
    const track = tl[loserSide];
    const lastPct = track.points[track.points.length - 1]?.pct ?? 0;
    track.deaths = [...track.deaths, { t: seg.end, pctBefore: lastPct }];
  }
  return { timeline: tl, result };
}

/** Set-Stand aus Sicht des Spielers, z. B. „2 – 1“ */
export function setScore(results: GameResult[]): { wins: number; losses: number } {
  return {
    wins: results.filter((r) => r.won === true).length,
    losses: results.filter((r) => r.won === false).length,
  };
}

/** Format anhand der Games schätzen: wer 3 Games gewinnt oder 4+ Games → BO5 */
export function guessFormat(results: GameResult[]): 'BO3' | 'BO5' | 'Freundschaft' {
  const { wins, losses } = setScore(results);
  if (results.length >= 4 || wins >= 3 || losses >= 3) return 'BO5';
  if (results.length >= 2) return 'BO3';
  return 'Freundschaft';
}
