import { describe, expect, it } from 'vitest';
import { analyze, focusMistakes } from './analysis';
import { generatePlan } from './plan';
import { formatTime, parseTime, vodAt } from './util';
import { parseChartImport } from '../pages/CharacterDetail';
import { CHARACTERS, findCharacterId } from '../data/characters';
import { DRILLS, MISTAKES } from '../data/mistakes';
import type { Game, GameEvent, GameSet } from './types';

const ev = (mistakeId: string, costStock = false, severity: 1 | 2 | 3 = 2): GameEvent => ({
  id: Math.random().toString(),
  mistakeId,
  timestamp: null,
  severity,
  costStock,
  note: '',
});

const game = (opp: string, won: boolean | null, events: GameEvent[], stage = 'Battlefield'): Game => ({
  id: Math.random().toString(),
  myCharId: 'mario',
  oppCharId: opp,
  stage,
  won,
  myStocksLeft: 0,
  oppStocksLeft: 0,
  vodUrl: '',
  notes: '',
  events,
});

const set = (date: string, games: Game[]): GameSet => ({
  id: date + Math.random(),
  date,
  opponentName: 'X',
  event: '',
  format: 'BO3',
  vodUrl: '',
  notes: '',
  games,
});

describe('Daten', () => {
  it('hat eindeutige Charakter-IDs und vollständiges Roster', () => {
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
    expect(CHARACTERS.length).toBe(86);
  });
  it('jeder Fehler verweist auf existierende Drills', () => {
    for (const m of MISTAKES) for (const d of m.drills) expect(DRILLS[d], `${m.id} → ${d}`).toBeDefined();
  });
});

describe('analyze', () => {
  const sets = [
    set('2026-01-01', [
      game('steve', false, [ev('l_ledge_habit', true), ev('l_ledge_habit', true)]),
      game('steve', false, [ev('n_unsafe_shield')]),
    ]),
    set('2026-02-01', [
      game('pikachu', true, [ev('n_unsafe_shield', false, 1)]),
      game('pikachu', true, []),
    ]),
  ];

  it('zählt Games, Siege und Sets', () => {
    const a = analyze(sets);
    expect(a.games).toBe(4);
    expect(a.wins).toBe(2);
    expect(a.setWins).toBe(1);
    expect(a.setsDecided).toBe(2);
    expect(a.stockLosses).toBe(2);
  });

  it('gewichtet Stockverluste bei der Rangfolge', () => {
    const a = analyze(sets);
    expect(a.mistakes[0].mistake.id).toBe('l_ledge_habit');
    expect(a.mistakes[0].score).toBe(8); // 2 × (2 × 2)
    expect(a.categories[0].id).toBe('ledge');
  });

  it('erkennt das schwächste Matchup', () => {
    const a = analyze(sets);
    expect(a.insights.some((t) => t.includes('Steve'))).toBe(true);
  });

  it('filtert nach Gegner und letzten Sets', () => {
    expect(analyze(sets, { oppCharId: 'pikachu' }).games).toBe(2);
    expect(analyze(sets, { lastSets: 1 }).games).toBe(2);
    expect(analyze(sets, { lastSets: 1 }).wins).toBe(2);
  });

  it('nutzt ohne Daten Fundamentals als Fokus', () => {
    const f = focusMistakes(analyze([]), 3);
    expect(f).toHaveLength(3);
  });
});

describe('generatePlan', () => {
  it('erzeugt Einheiten im Zeitbudget mit Fokus auf Top-Schwäche', () => {
    const sets = [set('2026-01-01', [game('steve', false, [ev('l_ledge_habit', true)])])];
    const p = generatePlan(analyze(sets), { daysPerWeek: 3, minutesPerSession: 60, weeks: 2, focusCount: 2, matchupIds: [] });
    expect(p.sessions).toHaveLength(6);
    for (const s of p.sessions) {
      expect(s.items.reduce((a, i) => a + i.minutes, 0)).toBeLessThanOrEqual(60);
      expect(s.items[0].drillId).toBe('warmup');
    }
    expect(p.sessions[0].items.some((i) => i.drillId === 'ledge_options')).toBe(true);
    expect(p.sessions.some((s) => s.items.some((i) => i.title.includes('Steve')))).toBe(true);
    expect(p.sessions[2].items.some((i) => i.drillId === 'vod_review')).toBe(true);
  });
});

describe('util', () => {
  it('parst und formatiert Zeiten', () => {
    expect(parseTime('2:15')).toBe(135);
    expect(parseTime('1:02:03')).toBe(3723);
    expect(parseTime('abc')).toBeNull();
    expect(formatTime(135)).toBe('2:15');
    expect(formatTime(3723)).toBe('1:02:03');
  });
  it('baut VOD-Links mit Zeitstempel', () => {
    expect(vodAt('https://www.youtube.com/watch?v=abc', 90)).toBe('https://www.youtube.com/watch?v=abc&t=90s');
    expect(vodAt('https://youtu.be/abc', 5)).toBe('https://youtu.be/abc?t=5s');
    expect(vodAt('https://www.twitch.tv/videos/1', 3661)).toContain('t=1h1m1s');
  });
});

describe('findCharacterId', () => {
  it('ordnet Namen, IDs, Kurzformen und Dateinamen zu', () => {
    expect(findCharacterId('Mario.png')).toBe('mario');
    expect(findCharacterId('Donkey Kong.webp')).toBe('donkey_kong');
    expect(findCharacterId('Mr. Game & Watch.png')).toBe('mr_game_and_watch');
    expect(findCharacterId('chara_2_mario_00.png')).toBe('mario');
    expect(findCharacterId('toon_link_01.png')).toBe('toon_link');
    expect(findCharacterId('Dark Pit.png')).toBe('dark_pit');
    expect(findCharacterId('Zero Suit Samus.png')).toBe('zero_suit_samus');
    expect(findCharacterId('Pokémon Trainer.png')).toBe('pokemon_trainer');
    expect(findCharacterId('zss.png')).toBe('zero_suit_samus');
    expect(findCharacterId('Pyra_Mythra.png')).toBe('pyra_mythra');
    expect(findCharacterId('R.O.B..png')).toBe('rob');
    expect(findCharacterId('chara_2_donkey_00.png')).toBe('donkey_kong');
    expect(findCharacterId('chara_2_purin_00.png')).toBe('jigglypuff');
    expect(findCharacterId('chara_2_samusd_00.png')).toBe('dark_samus');
    expect(findCharacterId('chara_2_pitb_00.png')).toBe('dark_pit');
    expect(findCharacterId('chara_2_eflame_first_00.png')).toBe('pyra_mythra');
    expect(findCharacterId('hintergrund.png')).toBeNull();
  });
  it('erkennt jeden Kämpfer an seinem Namen', () => {
    for (const c of CHARACTERS) expect(findCharacterId(c.name + '.png'), c.name).toBe(c.id);
  });
});

describe('MU-Chart-Import', () => {
  it('akzeptiert Namen und IDs und klemmt Werte', () => {
    const c = parseChartImport({ author: 'Pro', ratings: { Pikachu: -1, steve: -5, 'Mr. Game & Watch': 2, Unbekannt: 1 } }, 'mario');
    expect(c.ratings).toEqual({ pikachu: -1, steve: -3, mr_game_and_watch: 2 });
    expect(c.author).toBe('Pro');
  });
  it('wirft bei fehlenden ratings', () => {
    expect(() => parseChartImport({ author: 'x' }, 'mario')).toThrow();
  });
});
