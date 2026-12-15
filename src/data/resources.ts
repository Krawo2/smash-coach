import type { Character } from './characters';

export interface ResourceLink {
  title: string;
  url: string;
  kind: 'Frame Data' | 'Wiki' | 'Videos' | 'Turniere' | 'Community' | 'Suche' | 'Eigene';
  description?: string;
}

/** Allgemeine, frei zugängliche Ressourcen für Smash Ultimate */
export const GENERAL_RESOURCES: ResourceLink[] = [
  {
    title: 'Ultimate Frame Data',
    url: 'https://ultimateframedata.com/',
    kind: 'Frame Data',
    description: 'Frame Data, On-Shield-Werte und Hitboxen aller Kämpfer.',
  },
  {
    title: 'SmashWiki',
    url: 'https://www.ssbwiki.com/',
    kind: 'Wiki',
    description: 'Mechaniken, Techniken und Charakterseiten.',
  },
  {
    title: 'Liquipedia Smash',
    url: 'https://liquipedia.net/smash/',
    kind: 'Turniere',
    description: 'Turnierergebnisse, Spielerprofile und Main-Charaktere von Pros.',
  },
  {
    title: 'start.gg',
    url: 'https://www.start.gg/',
    kind: 'Turniere',
    description: 'Turniere finden, Brackets und Ergebnisse.',
  },
  {
    title: 'r/smashbros',
    url: 'https://www.reddit.com/r/smashbros/',
    kind: 'Community',
    description: 'Community, Diskussionen, Links zu Charakter-Discords.',
  },
];

/** Grundlegende Mechanik-Seiten im SmashWiki */
export const MECHANIC_GUIDES: ResourceLink[] = [
  ['Directional Influence (DI)', 'Directional_influence'],
  ['Smash DI (SDI)', 'Smash_directional_influence'],
  ['Shield / Out of Shield', 'Out_of_shield'],
  ['Perfect Shield (Parry)', 'Perfect_shield'],
  ['Ledge-Optionen', 'Ledge'],
  ['Edgeguarding', 'Edgeguarding'],
  ['Tech / Tech-Chase', 'Tech-chasing'],
  ['Short Hop & Fast Fall', 'Short_hop'],
  ['Dash Dance', 'Dash-dancing'],
  ['Rage', 'Rage'],
  ['Stale-Move Negation', 'Stale-move_negation'],
  ['Landing Lag', 'Landing_lag'],
].map(([title, page]) => ({
  title,
  url: `https://www.ssbwiki.com/${page}`,
  kind: 'Wiki' as const,
}));

const wikiUrl = (ch: Character) =>
  `https://www.ssbwiki.com/${encodeURIComponent(`${ch.wiki} (SSBU)`.replace(/ /g, '_'))}`;

const yt = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

/** Charakterspezifische Links (Frame Data, Wiki, Suchanfragen für Guides/MU-Charts) */
export function characterResources(ch: Character): ResourceLink[] {
  const links: ResourceLink[] = [
    ...ch.ufd.map((slug) => ({
      title: `Frame Data${ch.ufd.length > 1 ? ` (${slug})` : ''}`,
      url: `https://ultimateframedata.com/${slug}`,
      kind: 'Frame Data' as const,
    })),
    { title: 'SmashWiki-Seite', url: wikiUrl(ch), kind: 'Wiki' },
    {
      title: 'Liquipedia: Spieler & Ergebnisse',
      url: `https://liquipedia.net/smash/index.php?search=${encodeURIComponent(ch.name + ' Ultimate')}`,
      kind: 'Turniere',
    },
    { title: 'YouTube: Guides', url: yt(`${ch.name} smash ultimate guide`), kind: 'Suche' },
    { title: 'YouTube: Combos & Tech', url: yt(`${ch.name} smash ultimate combos tech`), kind: 'Suche' },
    { title: 'YouTube: MU-Charts von Pros', url: yt(`${ch.name} matchup chart smash ultimate`), kind: 'Suche' },
    {
      title: 'Reddit: MU-Chart-Diskussionen',
      url: `https://www.reddit.com/r/smashbros/search/?q=${encodeURIComponent(ch.name + ' matchup chart')}`,
      kind: 'Suche',
    },
  ];
  return links;
}

/** Links zum gezielten Studium eines Matchups */
export function matchupResources(me: Character, opp: Character): ResourceLink[] {
  return [
    { title: `YouTube: ${me.name} vs ${opp.name} (VODs)`, url: yt(`${me.name} vs ${opp.name} smash ultimate`), kind: 'Suche' },
    { title: `YouTube: ${opp.name} Matchup-Guide`, url: yt(`how to beat ${opp.name} smash ultimate`), kind: 'Suche' },
    ...opp.ufd.map((slug) => ({
      title: `Frame Data Gegner (${slug})`,
      url: `https://ultimateframedata.com/${slug}`,
      kind: 'Frame Data' as const,
    })),
  ];
}
