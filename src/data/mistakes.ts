// Fehler-Katalog: jede Fehlerart hat Erklärung, Verbesserungstipps und verknüpfte Drills.
// Die Analyse zählt getaggte Fehler, der Trainingsplan greift auf die Drills zu.

export type CategoryId =
  | 'neutral'
  | 'punish'
  | 'disadvantage'
  | 'ledge'
  | 'edgeguard'
  | 'recovery'
  | 'defense'
  | 'mental';

export const CATEGORIES: Record<CategoryId, { label: string; color: string }> = {
  neutral: { label: 'Neutral', color: '#4f8cff' },
  punish: { label: 'Advantage & Punish', color: '#2bb673' },
  disadvantage: { label: 'Disadvantage', color: '#e5533d' },
  ledge: { label: 'Ledge', color: '#f2a93b' },
  edgeguard: { label: 'Edgeguard', color: '#16a5a5' },
  recovery: { label: 'Recovery', color: '#a35cff' },
  defense: { label: 'Shield & Defensive', color: '#8a94a6' },
  mental: { label: 'Mental & Adaption', color: '#e04fa0' },
};

export interface Drill {
  id: string;
  name: string;
  minutes: number;
  setup: string;
  goal: string;
}

export interface Mistake {
  id: string;
  category: CategoryId;
  label: string;
  description: string;
  tips: string[];
  drills: string[];
}

export const DRILLS: Record<string, Drill> = {
  warmup: {
    id: 'warmup',
    name: 'Tech-Skill-Warmup',
    minutes: 10,
    setup: 'Training Mode, Final Destination. Short-Hop-Aerials mit Fastfall, Dash Dance, Shield Drop, Ledge-Optionen.',
    goal: 'Hände warm, Inputs sauber. Kein Ergebnisdruck.',
  },
  spacing: {
    id: 'spacing',
    name: 'Spacing gegen Schild',
    minutes: 15,
    setup: 'Training Mode, CPU-Verhalten „Schild“. Aerials mit der Hitbox-Spitze treffen, mit Fade-Back und Fastfall.',
    goal: '20 Treffer hintereinander, bei denen du nach dem Hit außer Grab-Reichweite landest.',
  },
  framedata_main: {
    id: 'framedata_main',
    name: 'Frame-Data-Studium (eigener Main)',
    minutes: 15,
    setup: 'Frame-Data-Seite deines Mains öffnen (Ressourcen-Tab). On-Shield-Werte aller Aerials und Tilts notieren.',
    goal: 'Top 5 sicherste Moves und Top 3 unsicherste Moves kennen und im MU-Dokument notieren.',
  },
  movement: {
    id: 'movement',
    name: 'Movement-Kontrolle',
    minutes: 10,
    setup: 'Training Mode, CPU „Laufen“. Dash Dance, Walk, Pivot, Shield Drop durch Plattformen, Zentrum halten.',
    goal: 'Ohne Rolle zurück ins Zentrum kommen, Abstand immer knapp außerhalb der CPU-Reichweite.',
  },
  whiff_punish: {
    id: 'whiff_punish',
    name: 'Whiff-Punish-Training',
    minutes: 15,
    setup: 'CPU (Level 9) oder Partner. Knapp außerhalb der gegnerischen Reichweite bleiben, auf Whiff mit Dash-Attack/Dash-Grab/schnellem Aerial bestrafen.',
    goal: 'Reichweite deiner Whiff-Punishes kennen, 5 erfolgreiche Whiff-Punishes pro Stock.',
  },
  mixup: {
    id: 'mixup',
    name: 'Option-Mixing',
    minutes: 20,
    setup: 'Arena oder Partner. Pro Stock bewusst mindestens 3 verschiedene Approaches (Empty Hop → Grab, Spaced Aerial, Warten/Schild, Plattform).',
    goal: 'Keine Option mehr als 2x hintereinander. Danach notieren, welche Option am besten funktioniert hat.',
  },
  grounded_neutral: {
    id: 'grounded_neutral',
    name: 'Boden-Neutral-Challenge',
    minutes: 20,
    setup: 'Arena/Freundschaftsspiele: einen Stock lang nur mit klarem Grund springen (Projektil, Whiff-Punish, Combo).',
    goal: 'Weniger Anti-Air-Treffer kassieren, Bodenoptionen (Walk, Shield, Tilts) bewusst nutzen.',
  },
  projectile: {
    id: 'projectile',
    name: 'Projektil-Handling',
    minutes: 15,
    setup: 'CPU mit Projektil-Charakter auf „Angriff“. Rhythmus finden: Shield, Short Hop über Projektile, Perfect Shield, Approach-Pfad.',
    goal: 'Ohne Schaden von Rand zu Rand vorarbeiten.',
  },
  combo_consistency: {
    id: 'combo_consistency',
    name: 'Combo-Konsistenz',
    minutes: 15,
    setup: 'Training Mode, Prozent per Einstellung fixieren. 3 Bread-&-Butter-Combos je 10x an einem leichten, mittleren und schweren Charakter.',
    goal: 'Mindestens 8/10 pro Combo. Fehlversuche: welcher Input ist das Problem?',
  },
  punish_table: {
    id: 'punish_table',
    name: 'Punish-Tabelle erstellen',
    minutes: 20,
    setup: 'Für 0–40 %, 40–80 % und 80 %+ den besten Punish nach Grab, nach Schild und nach Landing notieren und testen.',
    goal: 'Eine kurze Tabelle, die du auswendig kennst. Gerne ins MU-Dokument übernehmen.',
  },
  kill_confirms: {
    id: 'kill_confirms',
    name: 'Kill-Confirms & Kill-Percents',
    minutes: 15,
    setup: 'Training Mode: Kill-Confirms gegen leichte, mittlere und schwere Charaktere testen, Prozentbereich notieren (mit und ohne DI).',
    goal: 'Für jede Gewichtsklasse wissen, ab wann welcher Kill-Move/Confirm tötet.',
  },
  landing_trap: {
    id: 'landing_trap',
    name: 'Landing-Traps',
    minutes: 15,
    setup: 'CPU „Springen“ oder Partner auf hohen Prozenten. Unter dem Gegner positionieren, auf Airdodge/Landung warten und bestrafen.',
    goal: 'Nicht in den Gegner springen, sondern seine Landung abwarten.',
  },
  tech_chase: {
    id: 'tech_chase',
    name: 'Tech-Chase',
    minutes: 10,
    setup: 'Training Mode, Tech-Option der CPU auf „Zufällig“. Moves nutzen, die Tech-Situationen erzeugen, dann auf Tech-in-place/Roll reagieren.',
    goal: 'Mindestens 50 % der Techs korrekt covern.',
  },
  landing_mixups: {
    id: 'landing_mixups',
    name: 'Disadvantage-Mixups',
    minutes: 15,
    setup: 'Partner oder CPU Level 9 auf hohen Prozenten. Jede Landung bewusst anders: Drift, Doppelsprung, Fastfall, Plattform, Airdodge nur gezielt.',
    goal: 'Doppelsprung als letzte Ressource behalten, Airdodge nicht als Standard.',
  },
  di: {
    id: 'di',
    name: 'DI / SDI',
    minutes: 10,
    setup: 'Partner oder CPU Level 9, hohe Prozente. Survival-DI senkrecht zur Flugbahn, Combo-DI weg vom Gegner, SDI bei Multihits.',
    goal: 'DI muss automatisch passieren. Im VOD prüfen.',
  },
  tech: {
    id: 'tech',
    name: 'Techen & Getup-Optionen',
    minutes: 10,
    setup: 'CPU „Angriff“, Situationen mit Wand/Boden-Kontakt erzeugen. Tech-in-place, Roll in/weg, Getup-Attack mischen.',
    goal: 'Tech-Timing sicher, Optionen gemischt.',
  },
  ledge_options: {
    id: 'ledge_options',
    name: 'Ledge-Optionen',
    minutes: 15,
    setup: 'CPU Level 9 oder Partner. 50 Ledge-Grabs, jede Option bewusst wählen: Neutral Getup, Jump, Roll, Attack, Ledge Drop → Aerial, Ledge Hang.',
    goal: 'Unbesiegbarkeitsframes kennen, keine Option öfter als 2x hintereinander.',
  },
  ledge_trap: {
    id: 'ledge_trap',
    name: 'Ledge-Trapping',
    minutes: 15,
    setup: 'Partner an der Ledge. Position knapp neben der Ledge, die häufigste Option covern, auf Rolls und Jumps reagieren.',
    goal: 'Feste Position und Lieblings-Cover-Move für jede Getup-Option kennen.',
  },
  edgeguard: {
    id: 'edgeguard',
    name: 'Edgeguard-Lab',
    minutes: 15,
    setup: 'CPU Level 9 offstage schlagen. Verschiedene Edgeguard-Routen pro Recovery-Typ testen (früh offstage, Ledge-Trump, 2-Frame, Stage-Cover).',
    goal: 'Pro häufigem Gegner eine sichere Edgeguard-Route kennen.',
  },
  recovery_mix: {
    id: 'recovery_mix',
    name: 'Recovery-Mix',
    minutes: 10,
    setup: 'Von verschiedenen Positionen offstage recovern: hoch/tief, Ledge/Bühne, Doppelsprung früh/spät, Airdodge zur Bühne.',
    goal: 'Recovery-Grenzen kennen, mindestens 4 unterschiedliche Routen.',
  },
  oos: {
    id: 'oos',
    name: 'Out-of-Shield-Drill',
    minutes: 10,
    setup: 'CPU „Angriff“. Schild halten, bei jedem Treffer die schnellste OoS-Option (Up-B, Up-Smash, Jump-Aerial, Grab) ausführen.',
    goal: 'Die 3 schnellsten OoS-Optionen deines Mains kennen und sicher ausführen.',
  },
  vod_review: {
    id: 'vod_review',
    name: 'VOD-Review',
    minutes: 25,
    setup: 'Ein eigenes Set anschauen und Fehler mit Zeitstempel in der App taggen.',
    goal: 'Mindestens 5 Fehler getaggt und pro Game einen Lernpunkt notiert.',
  },
  mental_routine: {
    id: 'mental_routine',
    name: 'Mental-Routine',
    minutes: 5,
    setup: 'Vor jedem Game: ein Fokuspunkt. Zwischen Stocks: 3 tiefe Atemzüge, kurz überlegen, was der Gegner macht.',
    goal: 'Ruhig bleiben und bewusst adaptieren statt im Autopilot spielen.',
  },
  mu_study: {
    id: 'mu_study',
    name: 'Matchup-Studium',
    minutes: 20,
    setup: 'Pro-VOD des Matchups anschauen (Ressourcen-Links), MU-Dokument ergänzen: Gameplan, gefährliche Moves, Stagewahl.',
    goal: 'MU-Dokument hat mindestens Gameplan, Bestrafen und Stages ausgefüllt.',
  },
  apply: {
    id: 'apply',
    name: 'Anwenden in Matches',
    minutes: 30,
    setup: 'Arena, Online oder Freundschaftsspiele mit genau einem Fokuspunkt aus dieser Einheit.',
    goal: 'Nach jedem Game notieren, wie oft der Fokuspunkt umgesetzt wurde.',
  },
};

export const MISTAKES: Mistake[] = [
  // Neutral
  {
    id: 'n_unsafe_shield',
    category: 'neutral',
    label: 'Unsafe auf Schild',
    description: 'Ein Move traf den Schild und wurde bestraft (z. B. Shield-Grab, OoS-Option).',
    tips: [
      'Kenne die On-Shield-Werte deiner Moves und nutze für Pressure nur die sicheren.',
      'Mit der Hitbox-Spitze spacen und rückwärts driften (Fade-Back).',
      'Bei Schild-Lesung: Grab, Empty Hop oder warten statt dem nächsten Aerial.',
    ],
    drills: ['spacing', 'framedata_main'],
  },
  {
    id: 'n_overextend',
    category: 'neutral',
    label: 'Overextended / zu aggressiv',
    description: 'Ohne Grund hineingelaufen oder nach einem Treffer weiter gedrückt und bestraft worden.',
    tips: [
      'Nach einem Treffer, der kein Follow-Up hat: zurück ins Neutral, nicht weiter drücken.',
      'Bühnenkontrolle zuerst. Lass den Gegner auf dich zukommen, wenn er im Nachteil ist.',
      'Dash Dance und Walk statt Run-in.',
    ],
    drills: ['movement', 'whiff_punish'],
  },
  {
    id: 'n_predictable_approach',
    category: 'neutral',
    label: 'Vorhersehbarer Approach',
    description: 'Dieselbe Approach-Option mehrfach wiederholt, der Gegner hat sie gelesen.',
    tips: [
      'Regel: keine Option mehr als 2x hintereinander.',
      'Mische Empty Hop, Grab, Spaced Aerial, Warten und Plattformen.',
      'Beobachte, welche Option der Gegner bestraft, und nimm genau die raus.',
    ],
    drills: ['mixup'],
  },
  {
    id: 'n_jump_habit',
    category: 'neutral',
    label: 'Zu viel gesprungen',
    description: 'In Anti-Airs gesprungen oder in der Luft bestraft worden.',
    tips: [
      'Springe nur mit klarem Zweck (Projektil, Whiff-Punish, Combo).',
      'Am Boden bleiben, schildeln und walken, um Anti-Airs zu ködern.',
      'Kenne die Anti-Air-Moves des Gegners (MU-Dokument).',
    ],
    drills: ['grounded_neutral'],
  },
  {
    id: 'n_no_whiff_punish',
    category: 'neutral',
    label: 'Whiff-Punish verpasst',
    description: 'Der Gegner hat einen Move verfehlt und es kam keine Bestrafung.',
    tips: [
      'Lerne Endlag der wichtigsten Moves des Gegners.',
      'Kenne die Reichweite deiner Dash-Attack und deines Dash-Grabs.',
      'Knapp außerhalb der Reichweite stehen, nicht direkt davor.',
    ],
    drills: ['whiff_punish'],
  },
  {
    id: 'n_stage_control',
    category: 'neutral',
    label: 'Bühnenkontrolle verloren',
    description: 'Unnötig in die Ecke gedrängt worden.',
    tips: [
      'Zentrum halten, auch wenn es kurz Schaden kostet.',
      'Plattformen zum Rauskommen nutzen statt Rolle.',
      'In der Ecke: Schild und Jump-Out mischen, nicht immer Rolle.',
    ],
    drills: ['movement'],
  },
  {
    id: 'n_projectile',
    category: 'neutral',
    label: 'Projektile schlecht gehandhabt',
    description: 'Durch Projektile Schaden gefressen oder nicht reingekommen.',
    tips: [
      'Rhythmus der Projektile erkennen und dazwischen vorrücken.',
      'Perfect Shield und Short Hops nutzen, um schneller vorzurücken.',
      'Nicht ungeduldig werden: Projektil-Spieler warten auf deinen schlechten Approach.',
    ],
    drills: ['projectile'],
  },
  // Punish
  {
    id: 'p_dropped_combo',
    category: 'punish',
    label: 'Combo gedroppt',
    description: 'Eine bekannte Combo wurde nicht durchgezogen.',
    tips: [
      'Combos im Training bis 80–90 % Konsistenz üben, bevor du sie im Match nutzt.',
      'Prozent-Fenster der Combos kennen.',
      'Unter Druck lieber die einfachere, sichere Combo wählen.',
    ],
    drills: ['combo_consistency'],
  },
  {
    id: 'p_suboptimal_punish',
    category: 'punish',
    label: 'Zu wenig Schaden aus Punish',
    description: 'Bestraft, aber deutlich weniger Schaden/Position als möglich.',
    tips: [
      'Einfache Punish-Tabelle nach Prozentbereich lernen.',
      'Nach dem Punish auf gute Folgesituation achten (Ledge, Juggle).',
    ],
    drills: ['punish_table'],
  },
  {
    id: 'p_missed_kill',
    category: 'punish',
    label: 'Kill-Möglichkeit verpasst',
    description: 'Gegner war auf Kill-Percent, aber es kam kein Kill-Move oder Confirm.',
    tips: [
      'Kill-Percents für leichte, mittlere und schwere Charaktere kennen.',
      'Rage und Stale-Moves beachten. Kill-Move nicht im Neutral verbrauchen.',
      'Feste Kill-Confirms trainieren.',
    ],
    drills: ['kill_confirms'],
  },
  {
    id: 'p_poor_juggle',
    category: 'punish',
    label: 'Juggle/Landing-Trap schlecht',
    description: 'Vorteilsposition (Gegner in der Luft) nicht genutzt.',
    tips: [
      'Unter den Gegner, aber nicht direkt in seinen Fastfall-Aerial.',
      'Auf den Airdodge warten und dann bestrafen.',
      'Landeoptionen (Drift, Plattform) covern statt blind zu springen.',
    ],
    drills: ['landing_trap'],
  },
  {
    id: 'p_tech_chase',
    category: 'punish',
    label: 'Tech-Chase verpasst',
    description: 'Gegner auf dem Boden/missed Tech nicht bestraft.',
    tips: [
      'Default-Position wählen, von der aus du Roll und Tech-in-place erreichst.',
      'Gewohnheiten des Gegners merken (z. B. rollt immer weg).',
    ],
    drills: ['tech_chase'],
  },
  // Disadvantage
  {
    id: 'd_airdodge_habit',
    category: 'disadvantage',
    label: 'Airdodge-Gewohnheit beim Landen',
    description: 'Vorhersehbarer Airdodge in der Landung, bestraft worden.',
    tips: [
      'Landeoptionen mischen: Drift, Fastfall, Doppelsprung, Plattform, Aerial.',
      'Airdodge nur, wenn eine Hitbox wirklich kommt.',
      'Richtung Ledge landen ist oft sicherer als in die Mitte.',
    ],
    drills: ['landing_mixups'],
  },
  {
    id: 'd_jump_burned',
    category: 'disadvantage',
    label: 'Doppelsprung zu früh verbraucht',
    description: 'Ohne Doppelsprung keine Optionen mehr und bestraft worden.',
    tips: [
      'Doppelsprung als Rettung behalten.',
      'Erst driften und schauen, dann reagieren.',
    ],
    drills: ['landing_mixups'],
  },
  {
    id: 'd_di',
    category: 'disadvantage',
    label: 'Falsches/kein DI oder SDI',
    description: 'Zu früh gestorben oder in Combos geblieben, weil DI fehlte.',
    tips: [
      'Survival-DI: senkrecht zur Flugbahn (meist in die Bühne/nach oben).',
      'Combo-DI: weg vom Gegner, auf hohen Prozenten nicht in die Blastzone.',
      'Multihits: SDI raus.',
    ],
    drills: ['di'],
  },
  {
    id: 'd_bad_getup',
    category: 'disadvantage',
    label: 'Tech verpasst / schlechter Getup',
    description: 'Nicht getecht oder vorhersehbare Getup-Option.',
    tips: ['Tech-Timing trainieren.', 'Tech-in-place, Roll in, Roll weg und Getup-Attack mischen.'],
    drills: ['tech'],
  },
  // Ledge
  {
    id: 'l_ledge_habit',
    category: 'ledge',
    label: 'Vorhersehbare Ledge-Option',
    description: 'Gleiche Getup-Option wiederholt und bestraft worden.',
    tips: [
      'Alle Optionen mischen: Neutral, Jump, Roll, Attack, Drop → Aerial, Hang.',
      'Unbesiegbarkeit nutzen. Nicht ohne Grund sofort aufstehen.',
      'Beobachten, wo der Gegner steht, und die Option wählen, die seine Position schlägt.',
    ],
    drills: ['ledge_options'],
  },
  {
    id: 'l_no_ledge_trap',
    category: 'ledge',
    label: 'Ledge-Trap verpasst',
    description: 'Gegner an der Ledge, aber kein Druck / falsche Position.',
    tips: [
      'Feste Ledge-Trap-Position finden, von der aus du Jump und Neutral Getup coverst.',
      'Häufigste Option des Gegners covern, auf den Rest reagieren.',
    ],
    drills: ['ledge_trap'],
  },
  // Edgeguard
  {
    id: 'e_no_edgeguard',
    category: 'edgeguard',
    label: 'Edgeguard nicht versucht',
    description: 'Gegner offstage, aber keine Edgeguard-Situation erzeugt.',
    tips: [
      'Recovery des Gegners kennen: Wo ist die Schwachstelle?',
      'Mindestens eine sichere Edgeguard-Option pro Charakter (oft Ledge-Trump oder Stage-Cover).',
    ],
    drills: ['edgeguard'],
  },
  {
    id: 'e_bad_edgeguard',
    category: 'edgeguard',
    label: 'Edgeguard missglückt / zu tief',
    description: 'Edgeguard hat nicht funktioniert oder eigene Recovery gefährdet.',
    tips: [
      'Doppelsprung behalten, wenn du offstage gehst.',
      'Lieber 2-Frame/Ledge-Trump als tiefe Risiko-Aerials.',
      'Risiko und Ertrag abwägen: Bei Stock-Führung sicherer spielen.',
    ],
    drills: ['edgeguard'],
  },
  // Recovery
  {
    id: 'r_predictable',
    category: 'recovery',
    label: 'Vorhersehbare Recovery',
    description: 'Gleiche Recovery-Route und edgegeguarded worden.',
    tips: [
      'Hoch, tief, Ledge, Bühne mischen.',
      'Timing variieren: Doppelsprung früh oder spät.',
      'Airdodge zur Bühne als Mixup.',
    ],
    drills: ['recovery_mix'],
  },
  {
    id: 'r_sd',
    category: 'recovery',
    label: 'Self-Destruct (SD)',
    description: 'Ohne Fremdeinwirkung einen Stock verloren.',
    tips: ['Recovery-Grenzen deines Mains kennen.', 'Ruhig bleiben, nach SD einen Reset im Kopf machen.'],
    drills: ['recovery_mix'],
  },
  {
    id: 'r_gimped',
    category: 'recovery',
    label: 'Früh gegimpt',
    description: 'Auf niedrigen Prozenten offstage gestorben.',
    tips: [
      'DI weg vom Gegner, Doppelsprung sparen.',
      'Bei gefährlichen Edgeguardern hoch recovern.',
    ],
    drills: ['recovery_mix', 'di'],
  },
  // Defense
  {
    id: 's_shield_long',
    category: 'defense',
    label: 'Zu lange geschildet',
    description: 'Gegrabbt, Shield-Break oder durch Shield-Pressure bestraft.',
    tips: [
      'Schild ist kein Ruheplatz: nach Block direkt OoS-Option oder Bewegung.',
      'Grab-Lesungen: Spotdodge oder Jump-Out mischen.',
    ],
    drills: ['oos'],
  },
  {
    id: 's_no_oos',
    category: 'defense',
    label: 'OoS-Punish verpasst',
    description: 'Unsicheren Move auf Schild nicht bestraft.',
    tips: [
      'Die 3 schnellsten OoS-Optionen deines Mains auswendig kennen.',
      'Im MU-Dokument notieren, welche Moves des Gegners unsafe sind.',
    ],
    drills: ['oos'],
  },
  {
    id: 's_roll_habit',
    category: 'defense',
    label: 'Roll-/Spotdodge-Gewohnheit',
    description: 'Zu oft gerollt/gespotdodged und bestraft worden.',
    tips: [
      'Rollen ist leicht zu bestrafen. Lieber walken, springen oder schildeln.',
      'Wenn du rollst, nicht immer in dieselbe Richtung.',
    ],
    drills: ['movement'],
  },
  // Mental
  {
    id: 'm_no_adapt',
    category: 'mental',
    label: 'Nicht adaptiert',
    description: 'Gleichen Fehler mehrfach gemacht, ohne die Strategie anzupassen.',
    tips: [
      'Zwischen Stocks einen Gedanken fassen: Was hat mich gerade getroffen?',
      'Nach jedem Game ein konkretes Adjustment festlegen.',
    ],
    drills: ['vod_review', 'mental_routine'],
  },
  {
    id: 'm_tilt',
    category: 'mental',
    label: 'Tilt / Autopilot',
    description: 'Emotional gespielt, Entscheidungen ohne Plan.',
    tips: [
      'Atmen, Hände kurz lockern, Fokus auf den Prozess statt auf das Ergebnis.',
      'Feste Routine zwischen Games.',
    ],
    drills: ['mental_routine'],
  },
  {
    id: 'm_passive',
    category: 'mental',
    label: 'Zu passiv',
    description: 'Gegner hatte zu viel Zeit und Raum, keine Initiative.',
    tips: [
      'Bei Rückstand gezielt Druck aufbauen, Bühnenkontrolle erzwingen.',
      'Konditionieren: einmal ein sicherer Approach, dann Mixup.',
    ],
    drills: ['mixup'],
  },
  {
    id: 'm_stage_pick',
    category: 'mental',
    label: 'Schlechte Stagewahl',
    description: 'Stage gewählt oder nicht gebannt, die das Matchup verschlechtert.',
    tips: ['Stage-Picks und -Bans pro Matchup im MU-Dokument festlegen.'],
    drills: ['mu_study'],
  },
];

const mistakeById = new Map(MISTAKES.map((m) => [m.id, m]));
export const getMistake = (id: string) => mistakeById.get(id);
