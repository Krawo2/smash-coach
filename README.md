# Smash Coach

Trainings- und Analyse-App für **Super Smash Bros. Ultimate**: Web-App (React + TypeScript + Vite), Daten lokal im Browser.

## Features

- **Set- & Game-Analyse**: Sets und Games erfassen (Charaktere, Stage, Ergebnis, Stocks, VOD-Link). Beim VOD-Schauen Fehler mit Zeitstempel taggen: 30 Fehlerarten in 8 Bereichen (Neutral, Punish, Disadvantage, Ledge, Edgeguard, Recovery, Shield, Mental), Schwere und „hat Stock gekostet“. Zeitstempel springen direkt an die Stelle im YouTube- oder Twitch-VOD.
- **Auswertung**: Winrate pro Matchup und Stage, Fehler nach Bereich gewichtet, Top-Schwächen mit Verbesserungstipps, Trend (ältere vs. neuere Games), automatisch formulierte Erkenntnisse.
- **Trainingspläne**: Werden aus der Analyse erzeugt. Einheiten mit Warmup, Drills zur Top-Schwäche, Matchup-Studium der Problem-Matchups, wöchentlichem VOD-Review und Anwendungsblock, angepasst an Zeitbudget, Einheiten/Woche und Wochen. Abhaken, Fortschritt, Export als Markdown, Drucken.
- **Charaktere & Ressourcen**: Komplettes Roster (inkl. DLC). Pro Charakter Links zu Frame Data, SmashWiki, Liquipedia, Suchen nach Guides, Combos und Pro-MU-Charts; dazu eigene Links (Discords, Docs). Mechanik-Guides (DI, OoS, Ledge, Edgeguarding …).
- **MU-Charts**: Eigene Charts oder Charts von Pros (mit Quelle) erfassen, mehrere Charts vergleichen und mitteln, JSON-Import/-Export.
- **MU-Dokumente & MU-Pläne**: Vorlage mit Gameplan, gefährlichen Moves, Punishes, Combos, Ledge, Edgeguard, Stages und Spielernotizen. Dazu Checkliste (MU-Plan), eigene Bilanz und häufigste Fehler im Matchup. Export als Markdown.
- **Backup**: Alle Daten als JSON exportieren und importieren.

## Starten

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Unit-Tests
npm run build      # Produktions-Build nach dist/
```

## Struktur

```
src/
  data/        Roster, Fehler-Katalog + Drills, Ressourcen, MU-Vorlage
  lib/         Typen, Speicher (localStorage), Analyse, Plan-Generator, Hilfsfunktionen
  pages/       Übersicht, Sets, Set-Detail (Tagger), Analyse, Training, Charaktere, MU-Dokument, Profil
  components/  Charakter-Auswahl, Charakter-Badge
```

Fehlerarten, Tipps und Drills liegen in `src/data/mistakes.ts` und lassen sich dort leicht erweitern.

## Roadmap

- **Desktop**: mit [Tauri](https://tauri.app) verpacken. HashRouter und relative Pfade sind schon dafür vorbereitet.
- **Handy**: PWA (Manifest + Service Worker) oder [Capacitor](https://capacitorjs.com).
- Speicher von localStorage auf IndexedDB oder SQLite umstellen, optional Sync.
- Eingebetteter VOD-Player mit „Zeit übernehmen“-Button beim Taggen.

## Hinweise

- Die Links zu ultimateframedata.com folgen dem Schema `ultimateframedata.com/<charakter>` und sind noch nicht einzeln geprüft.
- Es werden keine offiziellen Nintendo-Grafiken verwendet; Charaktere werden durch farbige Kürzel dargestellt.
