export interface Profile {
  playerName: string;
  mainId: string | null;
  secondaryIds: string[];
}

export interface GameEvent {
  id: string;
  mistakeId: string;
  /** Sekunden im VOD (optional) */
  timestamp: number | null;
  /** 1 = klein, 2 = mittel, 3 = schwer */
  severity: 1 | 2 | 3;
  /** Hat dieser Fehler einen Stock gekostet? */
  costStock: boolean;
  note: string;
}

export interface Game {
  id: string;
  myCharId: string | null;
  oppCharId: string | null;
  stage: string;
  /** true = gewonnen, false = verloren, null = noch offen */
  won: boolean | null;
  myStocksLeft: number;
  oppStocksLeft: number;
  vodUrl: string;
  notes: string;
  events: GameEvent[];
}

export interface GameSet {
  id: string;
  date: string;
  opponentName: string;
  event: string;
  format: 'BO3' | 'BO5' | 'Freundschaft';
  vodUrl: string;
  notes: string;
  games: Game[];
}

export interface MuChart {
  id: string;
  /** Charakter, aus dessen Sicht das Chart ist */
  charId: string;
  author: string;
  sourceUrl: string;
  /** Wertung -3 … +3 je Gegner (aus Sicht von charId) */
  ratings: Record<string, number>;
  updatedAt: string;
}

export interface MatchupDoc {
  id: string;
  myCharId: string;
  oppCharId: string;
  sections: Record<string, string>;
  checklist: { id: string; text: string; done: boolean }[];
  updatedAt: string;
}

export interface CustomResource {
  id: string;
  /** null = allgemein */
  charId: string | null;
  title: string;
  url: string;
  note: string;
}

export interface PlanItem {
  id: string;
  drillId: string;
  title: string;
  minutes: number;
  detail: string;
  focus?: string;
  done: boolean;
}

export interface PlanSession {
  id: string;
  week: number;
  day: number;
  title: string;
  items: PlanItem[];
}

export interface TrainingPlan {
  id: string;
  createdAt: string;
  title: string;
  summary: string[];
  sessions: PlanSession[];
}

export interface AppState {
  version: 1;
  profile: Profile;
  sets: GameSet[];
  muCharts: MuChart[];
  muDocs: MatchupDoc[];
  customResources: CustomResource[];
  plans: TrainingPlan[];
  activePlanId: string | null;
  /** Vom Nutzer hochgeladene Charakter-Icons (Data-URLs, verkleinert) */
  customIcons: Record<string, string>;
}
