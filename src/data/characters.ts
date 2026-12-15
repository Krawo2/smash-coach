// Smash Ultimate Roster (inkl. DLC). Echo-Fighter sind eigene Einträge,
// Pokémon-Trainer und Pyra/Mythra jeweils als ein Kämpfer (so wie in MU-Charts üblich).

export interface Character {
  id: string;
  name: string;
  /** Fighter-Nummer (Echos mit "e"), zur Sortierung */
  number: string;
  /** Seitentitel im SmashWiki ohne "(SSBU)" */
  wiki: string;
  /** Slug(s) auf ultimateframedata.com */
  ufd: string[];
  /** Gewichtsklasse grob, für Kill-Percent-Hinweise */
  weight: 'leicht' | 'mittel' | 'schwer';
  color: string;
}

const c = (
  number: string,
  id: string,
  name: string,
  weight: Character['weight'],
  color: string,
  ufd?: string[],
  wiki?: string,
): Character => ({ number, id, name, weight, color, ufd: ufd ?? [id], wiki: wiki ?? name });

export const CHARACTERS: Character[] = [
  c('1', 'mario', 'Mario', 'mittel', '#e53935'),
  c('2', 'donkey_kong', 'Donkey Kong', 'schwer', '#8d6e63'),
  c('3', 'link', 'Link', 'mittel', '#43a047'),
  c('4', 'samus', 'Samus', 'mittel', '#fb8c00'),
  c('4e', 'dark_samus', 'Dark Samus', 'mittel', '#5e35b1'),
  c('5', 'yoshi', 'Yoshi', 'mittel', '#7cb342'),
  c('6', 'kirby', 'Kirby', 'leicht', '#f06292'),
  c('7', 'fox', 'Fox', 'leicht', '#ff9800'),
  c('8', 'pikachu', 'Pikachu', 'leicht', '#fdd835'),
  c('9', 'luigi', 'Luigi', 'mittel', '#2e7d32'),
  c('10', 'ness', 'Ness', 'mittel', '#d32f2f'),
  c('11', 'captain_falcon', 'Captain Falcon', 'mittel', '#1e3a8a'),
  c('12', 'jigglypuff', 'Jigglypuff', 'leicht', '#f8bbd0'),
  c('13', 'peach', 'Peach', 'mittel', '#ec407a'),
  c('13e', 'daisy', 'Daisy', 'mittel', '#ffb300'),
  c('14', 'bowser', 'Bowser', 'schwer', '#689f38'),
  c('15', 'ice_climbers', 'Ice Climbers', 'mittel', '#4fc3f7'),
  c('16', 'sheik', 'Sheik', 'leicht', '#5c6bc0'),
  c('17', 'zelda', 'Zelda', 'leicht', '#ce93d8'),
  c('18', 'dr_mario', 'Dr. Mario', 'mittel', '#eeeeee'),
  c('19', 'pichu', 'Pichu', 'leicht', '#fff176'),
  c('20', 'falco', 'Falco', 'leicht', '#1e88e5'),
  c('21', 'marth', 'Marth', 'mittel', '#3949ab'),
  c('21e', 'lucina', 'Lucina', 'mittel', '#1565c0'),
  c('22', 'young_link', 'Young Link', 'leicht', '#66bb6a'),
  c('23', 'ganondorf', 'Ganondorf', 'schwer', '#4e342e'),
  c('24', 'mewtwo', 'Mewtwo', 'leicht', '#b39ddb'),
  c('25', 'roy', 'Roy', 'mittel', '#c62828'),
  c('25e', 'chrom', 'Chrom', 'mittel', '#283593'),
  c('26', 'mr_game_and_watch', 'Mr. Game & Watch', 'leicht', '#424242', ['mr_game_and_watch']),
  c('27', 'meta_knight', 'Meta Knight', 'leicht', '#3f51b5'),
  c('28', 'pit', 'Pit', 'mittel', '#fff59d'),
  c('28e', 'dark_pit', 'Dark Pit', 'mittel', '#37474f'),
  c('29', 'zero_suit_samus', 'Zero Suit Samus', 'leicht', '#29b6f6'),
  c('30', 'wario', 'Wario', 'schwer', '#fbc02d'),
  c('31', 'snake', 'Snake', 'schwer', '#6d7f5a'),
  c('32', 'ike', 'Ike', 'schwer', '#1976d2'),
  c('33', 'pokemon_trainer', 'Pokémon Trainer', 'mittel', '#e64a19', ['squirtle', 'ivysaur', 'charizard']),
  c('36', 'diddy_kong', 'Diddy Kong', 'leicht', '#a1887f'),
  c('37', 'lucas', 'Lucas', 'mittel', '#ffa726'),
  c('38', 'sonic', 'Sonic', 'mittel', '#1e88e5'),
  c('39', 'king_dedede', 'King Dedede', 'schwer', '#d32f2f'),
  c('40', 'olimar', 'Olimar', 'leicht', '#9e9e9e'),
  c('41', 'lucario', 'Lucario', 'mittel', '#1565c0'),
  c('42', 'rob', 'R.O.B.', 'schwer', '#9e9e9e'),
  c('43', 'toon_link', 'Toon Link', 'leicht', '#81c784'),
  c('44', 'wolf', 'Wolf', 'mittel', '#78909c'),
  c('45', 'villager', 'Villager', 'mittel', '#a5d6a7'),
  c('46', 'mega_man', 'Mega Man', 'mittel', '#039be5'),
  c('47', 'wii_fit_trainer', 'Wii Fit Trainer', 'mittel', '#e0e0e0'),
  c('48', 'rosalina_and_luma', 'Rosalina & Luma', 'leicht', '#80deea'),
  c('49', 'little_mac', 'Little Mac', 'mittel', '#43a047'),
  c('50', 'greninja', 'Greninja', 'leicht', '#3949ab'),
  c('51', 'mii_brawler', 'Mii Brawler', 'mittel', '#bdbdbd'),
  c('52', 'mii_swordfighter', 'Mii Swordfighter', 'mittel', '#bdbdbd'),
  c('53', 'mii_gunner', 'Mii Gunner', 'mittel', '#bdbdbd'),
  c('54', 'palutena', 'Palutena', 'mittel', '#a5d6a7'),
  c('55', 'pac_man', 'Pac-Man', 'mittel', '#ffeb3b'),
  c('56', 'robin', 'Robin', 'mittel', '#6a1b9a'),
  c('57', 'shulk', 'Shulk', 'mittel', '#e53935'),
  c('58', 'bowser_jr', 'Bowser Jr.', 'schwer', '#8bc34a'),
  c('59', 'duck_hunt', 'Duck Hunt', 'leicht', '#a1887f'),
  c('60', 'ryu', 'Ryu', 'mittel', '#f5f5f5'),
  c('60e', 'ken', 'Ken', 'mittel', '#e53935'),
  c('61', 'cloud', 'Cloud', 'mittel', '#fdd835'),
  c('62', 'corrin', 'Corrin', 'mittel', '#b0bec5'),
  c('63', 'bayonetta', 'Bayonetta', 'mittel', '#311b92'),
  c('64', 'inkling', 'Inkling', 'leicht', '#ff7043'),
  c('65', 'ridley', 'Ridley', 'schwer', '#7b1fa2'),
  c('66', 'simon', 'Simon', 'schwer', '#795548'),
  c('66e', 'richter', 'Richter', 'schwer', '#5d4037'),
  c('67', 'king_k_rool', 'King K. Rool', 'schwer', '#558b2f'),
  c('68', 'isabelle', 'Isabelle', 'leicht', '#ffcc80'),
  c('69', 'incineroar', 'Incineroar', 'schwer', '#c62828'),
  c('70', 'piranha_plant', 'Piranha Plant', 'schwer', '#43a047'),
  c('71', 'joker', 'Joker', 'mittel', '#b71c1c'),
  c('72', 'hero', 'Hero', 'mittel', '#5c6bc0'),
  c('73', 'banjo_and_kazooie', 'Banjo & Kazooie', 'mittel', '#ff8f00'),
  c('74', 'terry', 'Terry', 'schwer', '#c62828'),
  c('75', 'byleth', 'Byleth', 'mittel', '#455a64'),
  c('76', 'min_min', 'Min Min', 'mittel', '#ffca28'),
  c('77', 'steve', 'Steve', 'mittel', '#00acc1'),
  c('78', 'sephiroth', 'Sephiroth', 'mittel', '#9e9e9e'),
  c('79', 'pyra_mythra', 'Pyra / Mythra', 'mittel', '#ef5350', ['pyra', 'mythra'], 'Pyra and Mythra'),
  c('80', 'kazuya', 'Kazuya', 'schwer', '#6d4c41'),
  c('81', 'sora', 'Sora', 'leicht', '#1e88e5'),
];

const byId = new Map(CHARACTERS.map((ch) => [ch.id, ch]));

export function getCharacter(id: string | undefined | null): Character | undefined {
  return id ? byId.get(id) : undefined;
}

const normName = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]/g, '');

const byName = new Map<string, string>();
for (const ch of CHARACTERS) {
  byName.set(normName(ch.id), ch.id);
  byName.set(normName(ch.name), ch.id);
  byName.set(normName(ch.wiki), ch.id);
  for (const slug of ch.ufd) byName.set(normName(slug), ch.id);
}
// Häufige Kurzformen
for (const [alias, id] of [
  ['dk', 'donkey_kong'], ['falcon', 'captain_falcon'], ['puff', 'jigglypuff'], ['jiggs', 'jigglypuff'],
  ['doc', 'dr_mario'], ['gnw', 'mr_game_and_watch'], ['gameandwatch', 'mr_game_and_watch'], ['mk', 'meta_knight'],
  ['zss', 'zero_suit_samus'], ['pt', 'pokemon_trainer'], ['ddd', 'king_dedede'], ['dedede', 'king_dedede'],
  ['rosalina', 'rosalina_and_luma'], ['rosa', 'rosalina_and_luma'], ['wft', 'wii_fit_trainer'], ['mac', 'little_mac'],
  ['pacman', 'pac_man'], ['bowserjr', 'bowser_jr'], ['krool', 'king_k_rool'], ['kingkrool', 'king_k_rool'],
  ['plant', 'piranha_plant'], ['banjo', 'banjo_and_kazooie'], ['minmin', 'min_min'], ['aegis', 'pyra_mythra'],
  ['pyramythra', 'pyra_mythra'], ['rob', 'rob'], ['icies', 'ice_climbers'], ['ics', 'ice_climbers'],
  ['mythra', 'pyra_mythra'], ['pyra', 'pyra_mythra'], ['squirtle', 'pokemon_trainer'], ['ivysaur', 'pokemon_trainer'],
  ['charizard', 'pokemon_trainer'], ['duckhunt', 'duck_hunt'], ['dhd', 'duck_hunt'], ['ylink', 'young_link'],
  ['tink', 'toon_link'], ['drmario', 'dr_mario'], ['incin', 'incineroar'], ['sephi', 'sephiroth'],
  // Interne Spielnamen (Dateinamen vieler Icon-Pakete, z. B. chara_2_donkey_00.png)
  ['donkey', 'donkey_kong'], ['samusd', 'dark_samus'], ['captain', 'captain_falcon'], ['purin', 'jigglypuff'],
  ['koopa', 'bowser'], ['iceclimber', 'ice_climbers'], ['popo', 'ice_climbers'], ['nana', 'ice_climbers'],
  ['mariod', 'dr_mario'], ['younglink', 'young_link'], ['ganon', 'ganondorf'], ['gamewatch', 'mr_game_and_watch'],
  ['metaknight', 'meta_knight'], ['pitb', 'dark_pit'], ['szerosuit', 'zero_suit_samus'], ['ptrainer', 'pokemon_trainer'],
  ['pzenigame', 'pokemon_trainer'], ['pfushigisou', 'pokemon_trainer'], ['plizardon', 'pokemon_trainer'],
  ['diddy', 'diddy_kong'], ['pikmin', 'olimar'], ['robot', 'rob'], ['toonlink', 'toon_link'], ['murabito', 'villager'],
  ['rockman', 'mega_man'], ['wiifit', 'wii_fit_trainer'], ['rosetta', 'rosalina_and_luma'], ['littlemac', 'little_mac'],
  ['gekkouga', 'greninja'], ['miifighter', 'mii_brawler'], ['miiswordsman', 'mii_swordfighter'], ['miigunner', 'mii_gunner'],
  ['reflet', 'robin'], ['koopajr', 'bowser_jr'], ['kamui', 'corrin'], ['shizue', 'isabelle'], ['gaogaen', 'incineroar'],
  ['packun', 'piranha_plant'], ['jack', 'joker'], ['brave', 'hero'], ['buddy', 'banjo_and_kazooie'], ['dolly', 'terry'],
  ['master', 'byleth'], ['tantan', 'min_min'], ['pickel', 'steve'], ['edge', 'sephiroth'], ['eflame', 'pyra_mythra'],
  ['elight', 'pyra_mythra'], ['demon', 'kazuya'], ['trail', 'sora'],
] as const) byName.set(alias, id);

/**
 * Findet einen Charakter anhand von Name, ID oder Dateiname
 * ("Donkey Kong", "donkey_kong", "Mr. Game & Watch.png", "chara_2_mario_00.png" → mario).
 */
export function findCharacterId(input: string): string | null {
  const base = input.replace(/\.[a-z0-9]+$/i, '');
  const direct = byName.get(normName(base));
  if (direct) return direct;
  // Dateinamen mit Präfixen/Nummern: einzelne Teile probieren, längste Übereinstimmung zuerst
  const parts = base.split(/[\s_\-.]+/).filter(Boolean);
  for (let len = parts.length; len >= 1; len--) {
    for (let i = 0; i + len <= parts.length; i++) {
      const hit = byName.get(normName(parts.slice(i, i + len).join('')));
      if (hit) return hit;
    }
  }
  return null;
}

export function charName(id: string | undefined | null): string {
  return getCharacter(id)?.name ?? '–';
}

export const STAGES = [
  'Battlefield',
  'Small Battlefield',
  'Final Destination',
  'Pokémon Stadium 2',
  'Smashville',
  'Town and City',
  'Kalos Pokémon League',
  'Hollow Bastion',
  'Lylat Cruise',
  "Yoshi's Story",
  'Northern Cave',
  'Andere',
];
