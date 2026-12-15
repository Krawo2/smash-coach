# Smash Coach

Trainings- und Analyse-App für **Super Smash Bros. Ultimate**: Web-App (React + TypeScript + Vite).

Die App gibt es in zwei Varianten aus demselben Code:

| Variante | Build | Speicherung |
|---|---|---|
| Lokal | `npm run build` → `dist/` | localStorage im Browser |
| Online (claude.ai-Artefakt) | `npm run build:artifact` → `dist-artifact/` | privat im Claude-Konto (`db`-Fähigkeit), geräteübergreifend |

Die Unterschiede stecken in `src/platform/`: Speicherung, Datei-Export und Router (die Online-Variante nutzt einen MemoryRouter, weil der Host keine `#/pfad`-Adressen erlaubt). Dialoge sind in beiden Varianten eigene Komponenten (`src/components/Dialogs.tsx`), da Browser-Dialoge in Artefakten blockiert sind.

## Features

- **Auto-Analyse**: Drei Quellen: **YouTube/Twitch-Tab teilen** (die App liest das Video live mit, während es läuft; Pausen werden am Standbild erkannt, Momente verlinken auf den YouTube-Zeitstempel), **Capture-Karte live** und **Videodatei**. Rahmen über die beiden Prozentanzeigen ziehen, analysieren. Die App liest die Prozente lokal im Browser per Texterkennung (tesseract.js), erkennt Stockverluste und markiert verdächtige Momente: früher oder sehr früher Stockverlust (abhängig vom Gewicht), große kassierte Combos, verpasste Kills (Gegner lebt weit über Kill-Prozent), lange Phasen ohne Treffer, wenig Schaden pro Opening, zwei Stocks kurz hintereinander. Jeder Moment springt per Klick ins Video und kann übernommen, verworfen oder einem anderen Fehler zugeordnet werden. Übernommene Momente werden als Set gespeichert und fließen in Auswertung und Trainingsplan ein.
- **KI-Prüfung mit Claude (optional)**: Mit eigenem Anthropic-API-Schlüssel schickt die App pro Moment 4 Standbilder plus Prozentverlauf an Claude (`claude-opus-5-5`, strukturierte Antwort). Claude bestätigt oder verwirft den Moment, wählt den passenden Fehler und gibt einen Tipp. Kostenschätzung vor dem Senden (ca. 0,03–0,06 US-$ pro Moment). Der Schlüssel liegt nur im Browser (localStorage), ist nicht Teil von Backups und geht nur an api.anthropic.com. Lehnt Claude eine Anfrage ab, beantwortet sie automatisch ein Fallback-Modell (`fallbacks: "default"`).
- **Set- & Game-Analyse**: Sets und Games erfassen (Charaktere, Stage, Ergebnis, Stocks, VOD-Link). Beim VOD-Schauen Fehler mit Zeitstempel taggen: 30 Fehlerarten in 8 Bereichen (Neutral, Punish, Disadvantage, Ledge, Edgeguard, Recovery, Shield, Mental), Schwere und „hat Stock gekostet“. Zeitstempel springen direkt an die Stelle im YouTube- oder Twitch-VOD.
- **Auswertung**: Winrate pro Matchup und Stage, Fehler nach Bereich gewichtet, Top-Schwächen mit Verbesserungstipps, Trend (ältere vs. neuere Games), automatisch formulierte Erkenntnisse.
- **Trainingspläne**: Werden aus der Analyse erzeugt. Einheiten mit Warmup, Drills zur Top-Schwäche, Matchup-Studium der Problem-Matchups, wöchentlichem VOD-Review und Anwendungsblock, angepasst an Zeitbudget, Einheiten/Woche und Wochen. Abhaken, Fortschritt, Export als Markdown, Drucken.
- **Charaktere & Ressourcen**: Komplettes Roster (inkl. DLC). Pro Charakter Links zu Frame Data, SmashWiki, Liquipedia, Suchen nach Guides, Combos und Pro-MU-Charts; dazu eigene Links (Discords, Docs). Mechanik-Guides (DI, OoS, Ledge, Edgeguarding …).
- **MU-Charts**: Eigene Charts oder Charts von Pros (mit Quelle) erfassen, mehrere Charts vergleichen und mitteln, JSON-Import/-Export.
- **MU-Dokumente & MU-Pläne**: Vorlage mit Gameplan, gefährlichen Moves, Punishes, Combos, Ledge, Edgeguard, Stages und Spielernotizen. Dazu Checkliste (MU-Plan), eigene Bilanz und häufigste Fehler im Matchup. Export als Markdown.
- **Backup**: Alle Daten als JSON exportieren und importieren.
- **Charakter-Icons**: Im Profil mehrere Bilder auf einmal hochladen (Zuordnung über den Dateinamen, auch interne Namen wie `chara_2_donkey_00.png`) oder pro Charakter durch Tippen aufs Icon. Bilder in `src/assets/icons/` werden beim Build für alle Besucher eingebunden. Ohne Icon erscheint ein farbiges Kürzel.
- **Speicherstatus**: Anzeige in der Seitenleiste, ob gespeichert wird, gespeichert ist oder ein Fehler auftrat.

## Desktop-App (Windows, macOS, Linux)

Die Desktop-Version ist dieselbe App, verpackt mit [Tauri](https://tauri.app). Installer gibt es unter **Releases** (für jede Version) bzw. bei jedem Push auf `main` unter **Actions → Desktop-App bauen → Artifacts**.

- Daten liegen lokal auf dem PC (getrennt von der Browser-Version; Umzug über Backup exportieren/importieren).
- Links öffnen im normalen Browser, Exporte über einen Speichern-Dialog.
- Auto-Analyse: „Fenster teilen“ statt „Tab teilen“, Capture-Karte wie im Browser.
- Die Installer sind nicht signiert: Windows zeigt „Unbekannter Herausgeber“ (Weitere Informationen → Trotzdem ausführen), macOS einen nicht verifizierten Entwickler (Rechtsklick → Öffnen).
- **Automatische Updates** (ab Version 0.2.0): Beim Start fragt die App das neueste GitHub-Release ab und bietet ein Update an („Jetzt aktualisieren“ → herunterladen, installieren, neu starten). Updates sind signiert und werden vor der Installation geprüft.
  - Voraussetzung im Repository: Secret `TAURI_SIGNING_PRIVATE_KEY` (privater Schlüssel zum öffentlichen Schlüssel in `src-tauri/tauri.conf.json`). Ohne das Secret entstehen Installer, aber keine Update-Dateien.
  - Neue Version veröffentlichen: Version in `package.json` erhöhen, dann **Actions → Desktop-App bauen → Run workflow** mit „release“.
  - Den privaten Schlüssel nie committen; geht er verloren, können bestehende Installationen keine Updates mehr annehmen.

Lokal bauen (braucht Rust und unter Linux die WebKitGTK-Pakete, siehe `.github/workflows/desktop.yml`):

```bash
npm run desktop:dev     # Entwicklungsfenster
npm run desktop:build   # Installer nach src-tauri/target/release/bundle/
```

## Starten

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Unit-Tests
npm run build      # Produktions-Build nach dist/ (lokale Variante)
npm run build:artifact  # Build der Online-Variante nach dist-artifact/
```

## Struktur

```
src/
  data/        Roster, Fehler-Katalog + Drills, Ressourcen, MU-Vorlage
  lib/         Typen, Store, Analyse, Plan-Generator, Hilfsfunktionen
  lib/auto/    Auto-Analyse: Zeitleiste, Heuristiken, OCR, Video-Sampling, Claude-Anbindung
  platform/    Lokal vs. online: Speicherung, Datei-Export, Erkennung der Umgebung
  pages/       Übersicht, Sets, Set-Detail (Tagger), Analyse, Training, Charaktere, MU-Dokument, Profil
  components/  Charakter-Auswahl, Charakter-Badge
```

Fehlerarten, Tipps und Drills liegen in `src/data/mistakes.ts` und lassen sich dort leicht erweitern.

## Roadmap

- **Browser-Erweiterung** mit Analyse-Knopf direkt unter YouTube-Videos (schneller als Echtzeit).
- Erkennung weiterer HUD-Elemente (Stock-Icons, "GAME!"-Bildschirm, Charaktere) und Feinabstimmung an echten Aufnahmen.
- **Desktop**: Signierung der Installer (Windows/macOS).
- **Handy**: PWA (Manifest + Service Worker) oder [Capacitor](https://capacitorjs.com).
- Speicher von localStorage auf IndexedDB oder SQLite umstellen, optional Sync.
- Eingebetteter VOD-Player mit „Zeit übernehmen“-Button beim Taggen.

## Hinweise

- Die Auto-Analyse ist bisher nur mit einem künstlich erzeugten Testvideo geprüft (als Datei, als geteilter Tab und als simulierte Capture-Karte). Auf echten Aufnahmen hängt die Trefferquote stark von Auflösung, Kompression und genauer Rahmen-Einstellung ab.
- Die OCR-Dateien (Worker, WASM, Sprachdaten) kopiert `npm run dev`/`npm run build` automatisch aus `node_modules` nach `public/ocr` (nicht im Repository).
- Die Links zu ultimateframedata.com folgen dem Schema `ultimateframedata.com/<charakter>` und sind noch nicht einzeln geprüft.
- Das Repository enthält keine offiziellen Nintendo-Grafiken. Wer Icons in `src/assets/icons/` ablegt, ist für deren Nutzungsrechte selbst verantwortlich.
