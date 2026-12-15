import { DRILLS, type Mistake } from '../data/mistakes';
import { charName } from '../data/characters';
import { focusMistakes, type Analysis } from './analysis';
import type { PlanItem, PlanSession, TrainingPlan } from './types';
import { uid } from './util';

export interface PlanOptions {
  daysPerWeek: number;
  minutesPerSession: number;
  weeks: number;
  focusCount: number;
  /** zusätzlich gezielt zu trainierende Matchups (Gegner-IDs) */
  matchupIds: string[];
}

const DAY_NAMES = ['Tag 1', 'Tag 2', 'Tag 3', 'Tag 4', 'Tag 5', 'Tag 6', 'Tag 7'];

function item(drillId: string, minutes?: number, focus?: string, extra?: string): PlanItem {
  const d = DRILLS[drillId];
  return {
    id: uid(),
    drillId,
    title: d.name,
    minutes: minutes ?? d.minutes,
    detail: [d.setup, `Ziel: ${d.goal}`, extra].filter(Boolean).join('\n'),
    focus,
    done: false,
  };
}

/** Matchups mit der schlechtesten Bilanz (mind. 1 Game), ergänzt um manuell gewählte */
export function weakMatchups(a: Analysis, max = 2): string[] {
  return a.matchups
    .filter((m) => m.games >= 1 && m.wins / m.games < 0.5)
    .sort((x, y) => x.wins / x.games - y.wins / y.games || y.games - x.games)
    .slice(0, max)
    .map((m) => m.key);
}

export function generatePlan(a: Analysis, opts: PlanOptions): TrainingPlan {
  const focus: Mistake[] = focusMistakes(a, opts.focusCount);
  const muTargets = [...new Set([...opts.matchupIds, ...weakMatchups(a)])];
  const sessions: PlanSession[] = [];
  let sessionIndex = 0;

  for (let week = 1; week <= opts.weeks; week++) {
    for (let day = 0; day < opts.daysPerWeek; day++) {
      const isLastOfWeek = day === opts.daysPerWeek - 1;
      const f = focus[sessionIndex % focus.length];
      const items: PlanItem[] = [];
      let budget = opts.minutesPerSession;

      const add = (it: PlanItem) => {
        if (it.minutes <= budget) {
          items.push(it);
          budget -= it.minutes;
        }
      };

      add(item('warmup'));

      // Hauptblock: Drills zur Fokus-Schwäche
      const progression = week > 1 ? `Woche ${week}: Ziel gegenüber der Vorwoche steigern.` : undefined;
      for (const drillId of f.drills) add(item(drillId, undefined, f.label, progression));

      // Matchup-Block jede zweite Einheit
      if (muTargets.length && sessionIndex % 2 === 1) {
        const opp = muTargets[Math.floor(sessionIndex / 2) % muTargets.length];
        const it = item('mu_study', undefined, `MU vs ${charName(opp)}`);
        it.title = `Matchup-Studium: ${charName(opp)}`;
        add(it);
      }

      // VOD-Review am letzten Tag der Woche
      if (isLastOfWeek) add(item('vod_review'));

      if (sessionIndex % 3 === 2) add(item('mental_routine'));

      // Restzeit: Anwenden in echten Matches
      if (budget >= 10) {
        const it = item('apply', budget, f.label, `Fokuspunkt: ${f.label}. ${f.tips[0]}`);
        items.push(it);
        budget = 0;
      }

      sessions.push({
        id: uid(),
        week,
        day: day + 1,
        title: `Woche ${week} · ${DAY_NAMES[day]} · Fokus: ${f.label}`,
        items,
      });
      sessionIndex++;
    }
  }

  const summary = [
    `Fokus-Schwächen: ${focus.map((m) => m.label).join(', ')}`,
    muTargets.length ? `Matchups: ${muTargets.map(charName).join(', ')}` : 'Keine Problem-Matchups erkannt.',
    `${opts.weeks} Woche(n) × ${opts.daysPerWeek} Einheiten à ${opts.minutesPerSession} Minuten`,
    a.games === 0
      ? 'Basiert noch nicht auf eigenen Daten (Fundamentals). Erfasse Sets für einen persönlicheren Plan.'
      : `Basiert auf ${a.games} Games mit ${a.events} getaggten Fehlern.`,
  ];

  return {
    id: uid(),
    createdAt: new Date().toISOString(),
    title: `Trainingsplan vom ${new Date().toLocaleDateString('de-DE')}`,
    summary,
    sessions,
  };
}
