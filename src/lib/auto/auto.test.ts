import { describe, expect, it } from 'vitest';
import { buildTimeline, cleanSeries, parsePercentText, type Sample } from './timeline';
import { detectFindings, openings, summarize } from './detect';
import { frameTimes } from './video';
import { estimateCostUsd } from './claude';

/** Erzeugt Samples aus Stützpunkten [t, pct] (Treppenfunktion), 2 pro Sekunde */
function series(points: [number, number][], end: number, fps = 2): { t: number; v: number }[] {
  const out: { t: number; v: number }[] = [];
  for (let i = 0; i <= end * fps; i++) {
    const t = i / fps;
    let v = points[0][1];
    for (const [pt, pv] of points) if (pt <= t) v = pv;
    out.push({ t, v });
  }
  return out;
}

function samples(p1: [number, number][], p2: [number, number][], end: number): Sample[] {
  const a = series(p1, end);
  const b = series(p2, end);
  return a.map((s, i) => ({ t: s.t, p1: s.v, p2: b[i].v }));
}

describe('parsePercentText', () => {
  it('liest typische OCR-Ausgaben', () => {
    expect(parsePercentText('42.3%')).toBe(42);
    expect(parsePercentText(' 105% ')).toBe(105);
    expect(parsePercentText('O%')).toBe(0);
    expect(parsePercentText('l7')).toBe(17);
    expect(parsePercentText('')).toBeNull();
    expect(parsePercentText('%')).toBeNull();
  });
});

describe('cleanSeries', () => {
  it('ignoriert einzelne Ausreißer und Nullwerte', () => {
    const raw = series([[0, 0], [5, 20], [10, 45]], 15).map((r) => ({ ...r }));
    raw[14].v = 88; // einzelner Lesefehler (Sprung)
    raw[16] = { t: raw[16].t, v: null as unknown as number }; // nicht lesbar
    raw[24].v = 4; // falscher Rückfall ohne Bestätigung
    const track = cleanSeries(raw);
    expect(track.points.map((p) => p.pct)).toEqual([0, 20, 45]);
    expect(track.deaths).toHaveLength(0);
  });

  it('erkennt Stockverluste am Reset auf 0', () => {
    const track = cleanSeries(series([[0, 0], [10, 60], [20, 120], [30, 0], [40, 35]], 45));
    expect(track.deaths).toEqual([{ t: 30, pctBefore: 120 }]);
  });

  it('lässt unplausible Sprünge weg', () => {
    const track = cleanSeries(series([[0, 0], [5, 150]], 10));
    expect(track.points.map((p) => p.pct)).toEqual([0]);
  });
});

describe('detectFindings', () => {
  // P1 = ich (Mario, mittel), P2 = Gegner
  const tl = buildTimeline(
    samples(
      [
        [0, 0], [10, 12], [12, 22], [13, 55], // 43% Combo kassiert
        [30, 70], [40, 0], // Stock bei 70% verloren (früh)
        [50, 20], [60, 0], // Stock bei 20% verloren (sehr früh) + zwei Stocks in 20 s
        [70, 10],
      ],
      [
        [0, 0], [5, 10], [8, 20], [15, 60], [20, 100], [25, 150], [45, 170], // überlebt lange über 145%
        [80, 0], // Stock genommen erst bei 80 s
      ],
      120,
    ),
  );

  const fs = detectFindings(tl, { mySide: 'p1', myWeight: 'mittel', oppWeight: 'mittel' });
  const kinds = fs.map((f) => f.kind);

  it('findet die erwarteten Momente', () => {
    expect(kinds).toContain('combo_taken');
    expect(kinds).toContain('early_death');
    expect(kinds).toContain('very_early_death');
    expect(kinds).toContain('missed_kill');
    expect(kinds).toContain('quick_stocks');
    expect(kinds).toContain('passive'); // 45 s → 120 s ohne Treffer
  });

  it('ordnet passende Fehler aus dem Katalog zu', () => {
    const byKind = Object.fromEntries(fs.map((f) => [f.kind, f]));
    expect(byKind.very_early_death.mistakeId).toBe('r_gimped');
    expect(byKind.very_early_death.costStock).toBe(true);
    expect(byKind.missed_kill.mistakeId).toBe('p_missed_kill');
    expect(byKind.quick_stocks.mistakeId).toBe('m_tilt');
    expect(fs.every((f, i) => i === 0 || fs[i - 1].t <= f.t)).toBe(true);
  });

  it('Seite tauschen wertet aus Sicht von P2', () => {
    const p2 = detectFindings(tl, { mySide: 'p2', myWeight: 'mittel', oppWeight: 'mittel' });
    expect(p2.some((f) => f.kind === 'very_early_death')).toBe(false);
    expect(p2.some((f) => f.kind === 'missed_kill')).toBe(false);
  });

  it('fasst das Game zusammen', () => {
    const s = summarize(tl, 'p1');
    expect(s.myDeaths).toBe(2);
    expect(s.oppDeaths).toBe(1);
    expect(s.dealt).toBe(170);
  });

  it('meldet bei sauberem Spiel nichts', () => {
    const clean = buildTimeline(
      samples(
        [[0, 0], [20, 15], [40, 30], [60, 50]],
        [[0, 0], [10, 20], [20, 45], [30, 70], [40, 100], [50, 130], [55, 0], [65, 25], [75, 60]],
        80,
      ),
    );
    expect(detectFindings(clean, { mySide: 'p1', myWeight: 'mittel', oppWeight: 'mittel' })).toEqual([]);
  });
});

describe('Hilfen', () => {
  it('openings fasst nahe Treffer zusammen', () => {
    const track = { points: [{ t: 0, pct: 0 }, { t: 1, pct: 10 }, { t: 2, pct: 25 }, { t: 10, pct: 30 }], deaths: [] };
    expect(openings(track).map((h) => h.dmg)).toEqual([25, 5]);
  });

  it('frameTimes verteilt Bilder gleichmäßig', () => {
    expect(frameTimes(10, 16, 4, 100)).toEqual([10, 12, 14, 16]);
    expect(frameTimes(-2, 0, 2, 100)).toEqual([0, 1]);
  });

  it('Kostenschätzung liegt im erwarteten Bereich', () => {
    const c = estimateCostUsd(4);
    expect(c).toBeGreaterThan(0.01);
    expect(c).toBeLessThan(0.2);
  });
});

import { changedPixels, nearestFrame, startClock, tickClock, STATIC_TICKS_FOR_PAUSE } from './live';

describe('Live-Uhr', () => {
  it('läuft mit der Wiedergabe-Geschwindigkeit', () => {
    let c = startClock(30);
    for (let i = 0; i < 4; i++) c = tickClock(c, 0.5, 2, false);
    expect(c.videoTime).toBe(34);
    expect(c.paused).toBe(false);
  });

  it('hält bei Standbild an und nimmt die Standbild-Zeit zurück', () => {
    let c = startClock(0);
    c = tickClock(c, 1, 1, false); // 1
    for (let i = 0; i < STATIC_TICKS_FOR_PAUSE + 2; i++) c = tickClock(c, 1, 1, true);
    expect(c.paused).toBe(true);
    expect(c.videoTime).toBe(1);
    c = tickClock(c, 1, 1, false); // weiter
    expect(c.paused).toBe(false);
    expect(c.videoTime).toBe(2);
  });

  it('kurzes Standbild zählt nicht als Pause', () => {
    let c = startClock(0);
    c = tickClock(c, 1, 1, true);
    c = tickClock(c, 1, 1, false);
    expect(c.videoTime).toBe(2);
  });

  it('ohne Pausen-Erkennung läuft die Uhr immer', () => {
    let c = startClock(0);
    for (let i = 0; i < 5; i++) c = tickClock(c, 1, 1, true, false);
    expect(c.videoTime).toBe(5);
  });

  it('changedPixels und nearestFrame', () => {
    expect(changedPixels(null, new Uint8Array([1, 2]))).toBe(2);
    expect(changedPixels(new Uint8Array([10, 20, 30]), new Uint8Array([12, 40, 30]))).toBe(1);
    const frames = [{ t: 1 }, { t: 2 }, { t: 5 }];
    expect(nearestFrame(frames, 4.2, 3)?.t).toBe(5);
    expect(nearestFrame(frames, 20, 3)).toBeNull();
  });
});

describe('stabile Finding-IDs', () => {
  it('IDs bleiben gleich, wenn später weitere Momente dazukommen', () => {
    const early = buildTimeline(samples([[0, 0], [10, 20], [14, 0], [20, 5]], [[0, 0], [5, 10]], 25));
    const later = buildTimeline(samples([[0, 0], [10, 20], [14, 0], [20, 5], [30, 50], [40, 0]], [[0, 0], [5, 10]], 45));
    const o = { mySide: 'p1' as const, myWeight: 'mittel' as const, oppWeight: 'mittel' as const };
    const a = detectFindings(early, o).map((f) => f.id);
    const b = detectFindings(later, o).map((f) => f.id);
    expect(a.length).toBeGreaterThan(0);
    for (const id of a.filter((x) => !x.startsWith('passive'))) expect(b).toContain(id);
  });
});

import { gameTimeline, guessFormat, inferResult, segmentGames } from './segment';

/** Set aus mehreren Games mit Menü-Pausen (keine lesbare Anzeige) dazwischen */
function setSamples(games: { p1: [number, number][]; p2: [number, number][]; len: number }[], pause = 20): Sample[] {
  const out: Sample[] = [];
  let offset = 0;
  for (const g of games) {
    for (const s of samples(g.p1, g.p2, g.len)) out.push({ t: s.t + offset, p1: s.p1, p2: s.p2 });
    offset += g.len + 0.5;
    for (let t = 0; t < pause; t += 0.5) out.push({ t: offset + t, p1: null, p2: null });
    offset += pause;
  }
  return out;
}

describe('Set-Zerlegung', () => {
  // Game 1: ich verliere (meine 2 sichtbaren Tode, Gegner 1) – 3 Stocks
  const g1 = { p1: [[0, 0], [10, 40], [20, 80], [30, 0], [40, 45], [50, 90], [60, 0], [70, 35], [80, 70]] as [number, number][], p2: [[0, 0], [15, 60], [25, 120], [40, 0], [70, 40]] as [number, number][], len: 90 };
  // Game 2: ich gewinne (Gegner 2 sichtbare Tode)
  const g2 = { p1: [[0, 0], [30, 60]] as [number, number][], p2: [[0, 0], [8, 55], [15, 110], [20, 0], [30, 65], [40, 130], [45, 0], [60, 50]] as [number, number][], len: 70 };
  const all = setSamples([g1, g2]);

  it('findet zwei Games mit den richtigen Grenzen', () => {
    const segs = segmentGames(all);
    expect(segs).toHaveLength(2);
    expect(segs[0].start).toBe(0);
    expect(segs[0].end).toBe(90);
    expect(segs[1].start).toBeCloseTo(110.5, 1);
  });

  it('kurze Lesefehler teilen ein Game nicht, kurze Schnipsel zählen nicht', () => {
    const noisy = all.map((s) => (s.t > 40 && s.t < 44 ? { ...s, p1: null } : s));
    noisy.push({ t: 100, p1: 5, p2: 7 }); // einzelne Fehlerkennung im Menü
    expect(segmentGames(noisy)).toHaveLength(2);
  });

  it('schätzt Ergebnis und ergänzt den letzten Stock', () => {
    const [s1, s2] = segmentGames(all);
    const a = gameTimeline(s1, 'p1', 3);
    expect(a.result.won).toBe(false);
    expect(a.result.finalStockAdded).toBe(true);
    expect(a.timeline.p1.deaths).toHaveLength(3);
    expect(a.timeline.p1.deaths[2].pctBefore).toBe(70);
    const b = gameTimeline(s2, 'p1', 3);
    expect(b.result.won).toBe(true);
    expect(b.timeline.p2.deaths).toHaveLength(3);
    // aus Sicht von P2 genau umgekehrt
    expect(gameTimeline(s2, 'p2', 3).result.won).toBe(false);
  });

  it('meldet unklar, wenn die Stock-Zahl nicht passt', () => {
    const [s1] = segmentGames(all);
    expect(inferResult(gameTimeline(s1, 'p1', 4).timeline, 'p1', 4).won).toBeNull();
  });

  it('Format-Schätzung', () => {
    const r = (won: boolean) => ({ won, myDeaths: 0, oppDeaths: 0, finalStockAdded: false, confidence: 'hoch' as const });
    expect(guessFormat([r(true), r(false), r(true)])).toBe('BO3');
    expect(guessFormat([r(true), r(true), r(false), r(true)])).toBe('BO5');
    expect(guessFormat([r(true)])).toBe('Freundschaft');
  });
});
