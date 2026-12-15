/**
 * Heuristische Fehlererkennung auf Basis der bereinigten Prozent-Zeitleiste.
 * Die Regeln erkennen nur, was sich aus Schaden und Stockverlusten ablesen lässt.
 * Was im Bild passiert ist (Ledge, Schild, Recovery …), prüft optional die KI.
 */
import type { Character } from '../../data/characters';
import type { Timeline, Track } from './timeline';
import { pctAt } from './timeline';

export type FindingKind =
  | 'early_death'
  | 'very_early_death'
  | 'combo_taken'
  | 'missed_kill'
  | 'passive'
  | 'low_punish'
  | 'quick_stocks';

export interface Finding {
  id: string;
  kind: FindingKind;
  /** Sekunde im Video, an der der Moment beginnt */
  t: number;
  /** Ende des Moments (für Frame-Auswahl der KI) */
  tEnd: number;
  mistakeId: string;
  title: string;
  detail: string;
  /** 0–1: wie sicher die Heuristik ist */
  confidence: number;
  severity: 1 | 2 | 3;
  costStock: boolean;
}

export interface DetectOptions {
  mySide: 'p1' | 'p2';
  myWeight: Character['weight'] | null;
  oppWeight: Character['weight'] | null;
}

/** Prozent, unter denen ein Stockverlust als früh gilt */
export const EARLY_KILL: Record<Character['weight'], number> = { leicht: 75, mittel: 90, schwer: 105 };
/** Prozent, ab denen ein Gegner normalerweise sterben sollte */
export const SHOULD_DIE: Record<Character['weight'], number> = { leicht: 130, mittel: 145, schwer: 160 };

/** Nach einem Stockverlust: Wiedereinstieg, in dem kein Schaden möglich ist */
const RESPAWN_GRACE = 4;
const COMBO_WINDOW = 4;
const COMBO_MIN = 30;
const PASSIVE_SECONDS = 25;
const OPENING_GAP = 2;

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

interface Hit {
  t: number;
  tEnd: number;
  dmg: number;
  pctEnd: number;
}

/** Schadenszuwächse eines Tracks zu Sequenzen zusammenfassen (Lücke < OPENING_GAP s) */
export function openings(track: Track, gap = OPENING_GAP): Hit[] {
  const hits: Hit[] = [];
  let prev = track.points[0];
  for (let i = 1; i < track.points.length; i++) {
    const p = track.points[i];
    const d = p.pct - prev.pct;
    if (d > 0) {
      const last = hits[hits.length - 1];
      if (last && p.t - last.tEnd <= gap) {
        last.dmg += d;
        last.tEnd = p.t;
        last.pctEnd = p.pct;
      } else {
        hits.push({ t: p.t, tEnd: p.t, dmg: d, pctEnd: p.pct });
      }
    }
    prev = p;
  }
  return hits;
}

export function detectFindings(tl: Timeline, opts: DetectOptions): Finding[] {
  const me = tl[opts.mySide];
  const opp = tl[opts.mySide === 'p1' ? 'p2' : 'p1'];
  const myW = opts.myWeight ?? 'mittel';
  const oppW = opts.oppWeight ?? 'mittel';
  const out: Finding[] = [];
  // stabile ID (Art + Sekunde), damit Live-Neuberechnungen Nutzerentscheidungen behalten
  const add = (f: Omit<Finding, 'id'>) => {
    let id = `${f.kind}@${Math.round(f.t)}`;
    while (out.some((o) => o.id === id)) id += '+';
    out.push({ ...f, id });
  };

  // 1) Eigene Stockverluste: früh oder sehr früh
  for (const d of me.deaths) {
    const limit = EARLY_KILL[myW];
    if (d.pctBefore < 45) {
      add({
        kind: 'very_early_death',
        t: Math.max(tl.start, d.t - 8),
        tEnd: d.t,
        mistakeId: 'r_gimped',
        title: `Stock bei nur ${d.pctBefore}% verloren`,
        detail:
          'Sehr früher Stockverlust: meist Gimp, Self-Destruct oder ein schlechter Recovery-Weg. Prüfe die Sekunden davor im Video.',
        confidence: 0.75,
        severity: 3,
        costStock: true,
      });
    } else if (d.pctBefore < limit) {
      add({
        kind: 'early_death',
        t: Math.max(tl.start, d.t - 6),
        tEnd: d.t,
        mistakeId: 'd_di',
        title: `Früher Stockverlust bei ${d.pctBefore}%`,
        detail: `Für einen ${myW}en Charakter liegt das unter ~${limit}%. Häufige Ursachen: fehlendes Survival-DI, Kill-Option nicht respektiert, Edgeguard.`,
        confidence: 0.6,
        severity: 2,
        costStock: true,
      });
    }
  }

  // 2) Combo/Punish kassiert: ≥ COMBO_MIN % in kurzem Fenster
  for (const h of openings(me, COMBO_WINDOW / 2)) {
    if (h.dmg >= COMBO_MIN && h.tEnd - h.t <= COMBO_WINDOW * 2) {
      add({
        kind: 'combo_taken',
        t: Math.max(tl.start, h.t - 2),
        tEnd: h.tEnd,
        mistakeId: 'd_di',
        title: `${h.dmg}% am Stück kassiert`,
        detail:
          'Eine lange Combo oder ein großer Punish. Prüfe den Einstieg (welche Option wurde bestraft?) und ob DI/SDI oder ein früher Escape möglich war.',
        confidence: 0.5,
        severity: h.dmg >= 50 ? 3 : 2,
        costStock: false,
      });
    }
  }

  // 3) Kill verpasst: Gegner lebt deutlich über der üblichen Kill-Prozentzahl
  const killAt = SHOULD_DIE[oppW];
  const lifeEnds = [...opp.deaths.map((d) => d.t), tl.end];
  let lifeStart = tl.start;
  for (const end of lifeEnds) {
    const crossed = opp.points.find((p) => p.t >= lifeStart && p.t < end && p.pct >= killAt);
    if (crossed && end - crossed.t >= 8) {
      const top = Math.max(...opp.points.filter((p) => p.t >= lifeStart && p.t < end).map((p) => p.pct));
      add({
        kind: 'missed_kill',
        t: crossed.t,
        tEnd: Math.min(end, crossed.t + 20),
        mistakeId: 'p_missed_kill',
        title: `Gegner überlebt bis ${top}%`,
        detail: `Ab ${killAt}% sollte ein ${oppW}er Charakter sterben. Der Gegner lebte noch ${Math.round(end - crossed.t)} s weiter. Kill-Confirms und Kill-Setups prüfen.`,
        confidence: 0.65,
        severity: top >= killAt + 30 ? 3 : 2,
        costStock: false,
      });
    }
    lifeStart = end;
  }

  // 4) Passivität: lange kein Schaden ausgeteilt (ohne Respawn-Phasen)
  const dealt = openings(opp, 0.01);
  const busy = [...me.deaths, ...opp.deaths].map((d) => d.t);
  let lastDeal = tl.start;
  const checkGap = (from: number, to: number) => {
    // Respawn-Zeiten aus der Lücke herausrechnen
    const pause = busy.filter((b) => b > from && b < to).length * RESPAWN_GRACE;
    if (to - from - pause >= PASSIVE_SECONDS) {
      add({
        kind: 'passive',
        t: from,
        tEnd: to,
        mistakeId: 'm_passive',
        title: `${Math.round(to - from)} s ohne Treffer`,
        detail:
          'In dieser Phase hast du keinen Schaden gemacht. Wenn du nicht bewusst Zeit herunterspielst: Bühne zurückerobern und Approaches mischen.',
        confidence: 0.45,
        severity: 1,
        costStock: false,
      });
    }
  };
  for (const h of dealt) {
    checkGap(lastDeal, h.t);
    lastDeal = h.tEnd;
  }
  checkGap(lastDeal, tl.end);

  // 5) Wenig Schaden pro Opening (Spielübersicht)
  const myOpenings = openings(opp);
  if (myOpenings.length >= 6) {
    const avg = myOpenings.reduce((s, h) => s + h.dmg, 0) / myOpenings.length;
    if (avg < 12) {
      const worst = myOpenings.filter((h) => h.dmg < 8);
      add({
        kind: 'low_punish',
        t: worst[0]?.t ?? myOpenings[0].t,
        tEnd: worst[0]?.tEnd ?? myOpenings[0].tEnd,
        mistakeId: 'p_suboptimal_punish',
        title: `Nur ${avg.toFixed(1)}% pro Opening`,
        detail: `Aus ${myOpenings.length} Openings im Schnitt wenig Schaden (${worst.length} davon unter 8%). Bessere Folge-Optionen und Punish-Tabelle üben.`,
        confidence: 0.4,
        severity: 2,
        costStock: false,
      });
    }
  }

  // 6) Zwei eigene Stocks kurz hintereinander: Tilt/Autopilot
  for (let i = 1; i < me.deaths.length; i++) {
    const a = me.deaths[i - 1];
    const b = me.deaths[i];
    if (b.t - a.t <= 35) {
      add({
        kind: 'quick_stocks',
        t: a.t,
        tEnd: b.t,
        mistakeId: 'm_tilt',
        title: `Zwei Stocks in ${Math.round(b.t - a.t)} s verloren`,
        detail: `Stockverluste bei ${fmt(a.t)} und ${fmt(b.t)}. Nach einem Stockverlust kurz resetten, statt sofort zurückzuschlagen.`,
        confidence: 0.5,
        severity: 2,
        costStock: true,
      });
    }
  }

  return out.sort((a, b) => a.t - b.t);
}

export interface GameSummary {
  myDeaths: number;
  oppDeaths: number;
  dealt: number;
  taken: number;
  myOpenings: number;
  avgPerOpening: number;
}

export function summarize(tl: Timeline, mySide: 'p1' | 'p2'): GameSummary {
  const me = tl[mySide];
  const opp = tl[mySide === 'p1' ? 'p2' : 'p1'];
  const sumDmg = (t: Track) => openings(t, 0.01).reduce((s, h) => s + h.dmg, 0);
  const myOpen = openings(opp);
  return {
    myDeaths: me.deaths.length,
    oppDeaths: opp.deaths.length,
    dealt: sumDmg(opp),
    taken: sumDmg(me),
    myOpenings: myOpen.length,
    avgPerOpening: myOpen.length ? myOpen.reduce((s, h) => s + h.dmg, 0) / myOpen.length : 0,
  };
}

export { pctAt };
