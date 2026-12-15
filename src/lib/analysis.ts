import { CATEGORIES, getMistake, MISTAKES, type CategoryId, type Mistake } from '../data/mistakes';
import { charName } from '../data/characters';
import type { Game, GameSet } from './types';

export interface AnalysisFilter {
  myCharId?: string | null;
  oppCharId?: string | null;
  /** nur die letzten N Sets (nach Datum) */
  lastSets?: number | null;
}

export interface MistakeStat {
  mistake: Mistake;
  count: number;
  stockLosses: number;
  score: number;
  perGame: number;
}

export interface WinStat {
  key: string;
  games: number;
  wins: number;
}

export interface Trend {
  mistake: Mistake;
  olderPerGame: number;
  recentPerGame: number;
}

export interface Analysis {
  sets: number;
  games: number;
  decidedGames: number;
  wins: number;
  setWins: number;
  setsDecided: number;
  events: number;
  stockLosses: number;
  mistakes: MistakeStat[];
  categories: { id: CategoryId; count: number; score: number; stockLosses: number }[];
  matchups: WinStat[];
  stages: WinStat[];
  trends: Trend[];
  insights: string[];
}

export const eventScore = (severity: number, costStock: boolean) => severity * (costStock ? 2 : 1);

interface GameRef {
  set: GameSet;
  game: Game;
}

function selectGames(sets: GameSet[], f: AnalysisFilter): GameRef[] {
  let ordered = [...sets].sort((a, b) => b.date.localeCompare(a.date));
  if (f.lastSets) ordered = ordered.slice(0, f.lastSets);
  const refs: GameRef[] = [];
  for (const set of ordered) {
    for (const game of set.games) {
      if (f.myCharId && game.myCharId !== f.myCharId) continue;
      if (f.oppCharId && game.oppCharId !== f.oppCharId) continue;
      refs.push({ set, game });
    }
  }
  return refs;
}

function mistakeStats(refs: GameRef[]): MistakeStat[] {
  const map = new Map<string, MistakeStat>();
  for (const { game } of refs) {
    for (const ev of game.events) {
      const m = getMistake(ev.mistakeId);
      if (!m) continue;
      const st = map.get(m.id) ?? { mistake: m, count: 0, stockLosses: 0, score: 0, perGame: 0 };
      st.count++;
      if (ev.costStock) st.stockLosses++;
      st.score += eventScore(ev.severity, ev.costStock);
      map.set(m.id, st);
    }
  }
  const n = Math.max(refs.length, 1);
  return [...map.values()]
    .map((s) => ({ ...s, perGame: s.count / n }))
    .sort((a, b) => b.score - a.score || b.count - a.count);
}

function winStats(refs: GameRef[], key: (g: Game) => string | null): WinStat[] {
  const map = new Map<string, WinStat>();
  for (const { game } of refs) {
    const k = key(game);
    if (!k || game.won === null) continue;
    const st = map.get(k) ?? { key: k, games: 0, wins: 0 };
    st.games++;
    if (game.won) st.wins++;
    map.set(k, st);
  }
  return [...map.values()].sort((a, b) => b.games - a.games);
}

export function analyze(sets: GameSet[], filter: AnalysisFilter = {}): Analysis {
  const refs = selectGames(sets, filter);
  const decided = refs.filter((r) => r.game.won !== null);
  const wins = decided.filter((r) => r.game.won).length;

  const setIds = new Set(refs.map((r) => r.set.id));
  let setWins = 0;
  let setsDecided = 0;
  for (const set of sets) {
    if (!setIds.has(set.id)) continue;
    const w = set.games.filter((g) => g.won === true).length;
    const l = set.games.filter((g) => g.won === false).length;
    if (w !== l) {
      setsDecided++;
      if (w > l) setWins++;
    }
  }

  const mistakes = mistakeStats(refs);
  const categories = (Object.keys(CATEGORIES) as CategoryId[])
    .map((id) => {
      const ms = mistakes.filter((m) => m.mistake.category === id);
      return {
        id,
        count: ms.reduce((a, m) => a + m.count, 0),
        score: ms.reduce((a, m) => a + m.score, 0),
        stockLosses: ms.reduce((a, m) => a + m.stockLosses, 0),
      };
    })
    .sort((a, b) => b.score - a.score);

  // Trend: ältere Hälfte vs. neuere Hälfte der Games (chronologisch)
  const chrono = [...refs].reverse();
  const half = Math.floor(chrono.length / 2);
  const trends: Trend[] = [];
  if (half >= 2) {
    const older = mistakeStats(chrono.slice(0, half));
    const recent = mistakeStats(chrono.slice(half));
    for (const m of mistakes.slice(0, 5)) {
      const o = older.find((x) => x.mistake.id === m.mistake.id);
      const r = recent.find((x) => x.mistake.id === m.mistake.id);
      trends.push({
        mistake: m.mistake,
        olderPerGame: o ? o.count / half : 0,
        recentPerGame: r ? r.count / (chrono.length - half) : 0,
      });
    }
  }

  const matchups = winStats(refs, (g) => g.oppCharId);
  const stages = winStats(refs, (g) => g.stage || null);
  const events = mistakes.reduce((a, m) => a + m.count, 0);
  const stockLosses = mistakes.reduce((a, m) => a + m.stockLosses, 0);

  const result: Analysis = {
    sets: setIds.size,
    games: refs.length,
    decidedGames: decided.length,
    wins,
    setWins,
    setsDecided,
    events,
    stockLosses,
    mistakes,
    categories,
    matchups,
    stages,
    trends,
    insights: [],
  };
  result.insights = buildInsights(result);
  return result;
}

function buildInsights(a: Analysis): string[] {
  const out: string[] = [];
  if (a.games === 0) {
    return ['Noch keine Games erfasst. Lege unter „Sets“ ein Set an und tagge beim VOD-Schauen deine Fehler.'];
  }
  if (a.events === 0) {
    out.push('Es gibt Games, aber noch keine getaggten Fehler. Ohne Tags kann die Analyse keine Schwächen erkennen.');
  }
  const top = a.mistakes[0];
  if (top) {
    out.push(
      `Größte Baustelle: „${top.mistake.label}“ (${top.count}× in ${a.games} Games` +
        (top.stockLosses ? `, ${top.stockLosses} Stocks verloren` : '') +
        `). Tipp: ${top.mistake.tips[0]}`,
    );
  }
  const stockCat = [...a.categories].sort((x, y) => y.stockLosses - x.stockLosses)[0];
  if (stockCat && stockCat.stockLosses > 0) {
    out.push(
      `Die meisten Stocks verlierst du im Bereich „${CATEGORIES[stockCat.id].label}“ (${stockCat.stockLosses} von ${a.stockLosses}).`,
    );
  }
  const worstMu = a.matchups
    .filter((m) => m.games >= 2)
    .sort((x, y) => x.wins / x.games - y.wins / y.games)[0];
  if (worstMu && worstMu.wins / worstMu.games < 0.5) {
    out.push(
      `Schwächstes Matchup: ${charName(worstMu.key)} (${worstMu.wins}/${worstMu.games} Games gewonnen). Ein MU-Dokument dafür lohnt sich.`,
    );
  }
  const worstStage = a.stages
    .filter((s) => s.games >= 3)
    .sort((x, y) => x.wins / x.games - y.wins / y.games)[0];
  if (worstStage && worstStage.wins / worstStage.games < 0.4) {
    out.push(`Auf ${worstStage.key} gewinnst du nur ${worstStage.wins}/${worstStage.games}. Überlege, die Stage zu bannen.`);
  }
  for (const t of a.trends) {
    if (t.olderPerGame > 0 && t.recentPerGame <= t.olderPerGame * 0.6) {
      out.push(`Fortschritt: „${t.mistake.label}“ passiert zuletzt deutlich seltener.`);
    } else if (t.recentPerGame >= t.olderPerGame * 1.5 && t.recentPerGame > 0.5) {
      out.push(`Achtung: „${t.mistake.label}“ ist zuletzt häufiger geworden.`);
    }
  }
  return out;
}

/** Fokus-Fehler für den Trainingsplan; ohne Daten: Fundamentals */
export function focusMistakes(a: Analysis, count = 3): Mistake[] {
  const fromData = a.mistakes.slice(0, count).map((m) => m.mistake);
  if (fromData.length >= count) return fromData;
  const defaults = ['n_unsafe_shield', 'l_ledge_habit', 'd_di', 's_no_oos']
    .map((id) => MISTAKES.find((m) => m.id === id)!)
    .filter((m) => !fromData.some((f) => f.id === m.id));
  return [...fromData, ...defaults].slice(0, count);
}
