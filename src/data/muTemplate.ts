import type { MatchupDoc } from '../lib/types';
import { charName } from './characters';

export const MU_SECTIONS: { key: string; title: string; hint: string }[] = [
  { key: 'overview', title: 'Überblick', hint: 'Wie schätzt du das MU ein? Stärken und Schwächen des Gegners in 2–3 Sätzen.' },
  { key: 'neutral', title: 'Neutral-Gameplan', hint: 'Wo will ich stehen? Welche Moves kontrollieren den Raum? Was muss ich vermeiden?' },
  { key: 'threats', title: 'Gefährliche Moves des Gegners', hint: 'Moves mit Startup, Reichweite und Kill-Potenzial. Wie umgehe ich sie?' },
  { key: 'punish', title: 'Was ich bestrafen kann', hint: 'Unsichere Moves auf Schild (Frame Data), Endlag, Landing Lag. Mit welcher Option bestrafe ich?' },
  { key: 'combos', title: 'Combos & Kill-Confirms', hint: 'Was funktioniert gegen Gewicht/Fallgeschwindigkeit dieses Charakters, bei welchen Prozenten?' },
  { key: 'disadvantage', title: 'Disadvantage & Landen', hint: 'Wie juggelt der Gegner? Welche Landeoptionen sind sicher?' },
  { key: 'ledge', title: 'Ledge (beide Seiten)', hint: 'Seine Ledge-Traps / meine Getup-Optionen. Meine Ledge-Traps gegen seine Optionen.' },
  { key: 'edgeguard', title: 'Edgeguard & Recovery', hint: 'Schwachstellen seiner Recovery. Wie recovere ich gegen ihn?' },
  { key: 'stages', title: 'Stages (Pick & Ban)', hint: 'Starter-Wahl, Counterpicks, Bans und Begründung.' },
  { key: 'players', title: 'Gegner-Spieler & Gewohnheiten', hint: 'Notizen zu konkreten Spielern: Lieblings-Optionen, Ledge-Habits, Out-of-Shield.' },
];

export const DEFAULT_CHECKLIST = [
  'Frame Data des Gegners: 5 unsichere Moves notieren',
  'Ein Pro-Set dieses Matchups anschauen',
  'Kill-Percents gegen diesen Charakter testen',
  'Edgeguard-Route gegen seine Recovery im Training testen',
  'Stage-Picks und Bans festlegen',
];

export function muDocToMarkdown(doc: MatchupDoc): string {
  const lines = [`# ${charName(doc.myCharId)} vs ${charName(doc.oppCharId)}`, ''];
  for (const s of MU_SECTIONS) {
    const txt = doc.sections[s.key]?.trim();
    if (!txt) continue;
    lines.push(`## ${s.title}`, '', txt, '');
  }
  if (doc.checklist.length) {
    lines.push('## MU-Plan', '');
    for (const c of doc.checklist) lines.push(`- [${c.done ? 'x' : ' '}] ${c.text}`);
    lines.push('');
  }
  lines.push(`_Zuletzt bearbeitet: ${new Date(doc.updatedAt).toLocaleString('de-DE')}_`);
  return lines.join('\n');
}
