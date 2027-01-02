# Projektnotizen für Agenten

Dieses Repository enthält den Prototyp eines Strategiespiels: Deckbuilding (wie Dominion) trifft automatischen Kampf auf Hexfeldern (wie TFT), 4 Spieler im Free for All, mit Anführern, Fronten und einer umkämpften Mitte.

**Rollen:** Jan ist Produktverantwortlicher und entscheidet über das Spieldesign. Er programmiert nicht. Agenten (Claude) schreiben den gesamten Code. Jan ist zeitweise nicht erreichbar; die Arbeit darf deshalb nie auf eine Antwort von ihm warten.

## Zu Beginn jeder Sitzung lesen, in dieser Reihenfolge

1. `CLAUDE.md` (diese Datei)
2. `docs/STATUS.md` – aktueller Stand, letzte Einträge, Blockaden
3. `docs/BACKLOG.md` – Meilensteine, Aufgaben, Abnahmekriterien
4. `docs/FRAGEN_AN_JAN.md` – offene Fragen und die bis dahin gewählten Standards
5. Die für die Aufgabe relevanten Abschnitte von `docs/spec/regeln-prototyp.md`, `docs/spec/balancing.md`, `docs/spec/erweiterungen.md` und `packages/engine/data/README.md`

## Arbeitsablauf pro Sitzung

1. `git pull` auf `main`.
2. `npm ci` und `npm test` und `npm run typecheck`. **Ist der Stand rot, wird zuerst repariert**, bevor Neues entsteht.
3. Die oberste offene Aufgabe aus `docs/BACKLOG.md` nehmen (Reihenfolge einhalten, Abhängigkeiten beachten). Zu große Aufgaben im Backlog in kleinere aufteilen und nur die erste davon erledigen.
4. Umsetzen, mit Tests. Jede Regel aus der Spec, die umgesetzt wird, bekommt mindestens einen Test, dessen Name die Regel-Kennung enthält (z. B. `R-9.4: Krieger ziehen Angriffe auf sich`).
5. `npm test` und `npm run typecheck` müssen grün sein.
6. `docs/BACKLOG.md` abhaken, einen Eintrag oben in `docs/STATUS.md` ergänzen (Datum, Aufgabe, Ergebnis, nächster Schritt).
7. Committen und auf `main` pushen. Nur grüne Stände werden gepusht.

Lieber eine Aufgabe sauber abschließen als drei anfangen.

## Entscheidungsregeln

**Agenten dürfen selbst entscheiden:**
- Alles Technische: Architektur innerhalb der Leitplanken unten, Datenstrukturen, Bibliotheken (sparsam), Refactorings.
- Mit **[TUNING]** markierte Zahlen in der Spec, um höchstens ±50 % vom Startwert, wenn Simulationsdaten das stützen. Jede Änderung wird in `docs/ENTSCHEIDUNGEN.md` mit Begründung und Daten festgehalten.
- Lücken oder Widersprüche in der Spec: die einfachste Auslegung wählen, die zum Rest der Spec passt, umsetzen und als Frage in `docs/FRAGEN_AN_JAN.md` notieren (inklusive der gewählten Auslegung).

**Grundsatz für Auslegungen (von Jan):** Effekte so früh wie möglich abhandeln und im Zweifel zugunsten des Spielers auslegen (Spec R-1.9).

**Agenten dürfen nicht entscheiden:**
- Spielregeln ändern, Mechaniken hinzufügen oder streichen, Kartentexte inhaltlich ändern.
- Stattdessen: Vorschlag in `docs/FRAGEN_AN_JAN.md` aufschreiben und nach der bestehenden Regel weiterarbeiten.

## Not-Aus

- Lässt sich ein roter Stand in einer Sitzung nicht reparieren: auf den letzten grünen Commit zurücksetzen (`git revert`, keine History umschreiben), in `docs/STATUS.md` oben **BLOCKIERT** mit Ursache eintragen, pushen, Sitzung beenden.
- Stehen oben in `docs/STATUS.md` bereits **drei BLOCKIERT-Einträge in Folge**: nichts mehr ändern außer einem kurzen Statuseintrag, damit kein Kontingent verbraucht wird, bis Jan zurück ist.
- Niemals Tests löschen oder abschwächen, um grün zu werden.

## Technische Leitplanken

- **Sprache:** TypeScript, `strict`, kein `any`. Code und Bezeichner auf Englisch, Dokumentation auf Deutsch.
- **Workspaces:** `packages/engine` (reine Spiellogik), später `apps/client` (Babylon.js), `tools/sim` (Simulation).
- **Engine ist rein:** keine Ein-/Ausgabe, kein Netzwerk, kein `Date`, kein `Math.random`. Zufall nur über den Seed-Generator (`packages/engine/src/rng.ts`).
- **Deterministisch:** gleicher Seed + gleiche Eingaben = identisches Ereignisprotokoll. Dafür gibt es einen eigenen Test.
- **Daten statt Code:** Karten, Anführer und Zahlen nur aus `packages/engine/data/`. Neue Effekt-Bausteine im Effekt-System ergänzen und in `data/README.md` dokumentieren.
- **Ereignisse:** Jede Zustandsänderung erzeugt ein Ereignis (Spec R-19). Der Client animiert nur Ereignisse.
- **Tests:** Vitest. Tests liegen neben dem Code (`*.test.ts`).
- **Abhängigkeiten:** Nur hinzufügen, wenn sie klar Zeit sparen; in `docs/ENTSCHEIDUNGEN.md` notieren.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm ci` | Abhängigkeiten installieren |
| `npm test` | Alle Tests |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run build:sandbox` | Kampf-Sandbox nach `docs/play/sandbox.html` bauen (nach Änderungen an Engine, Daten oder `apps/sandbox` neu bauen und mit committen) |
| `npm run build:play` | Partie gegen 3 Bots nach `docs/play/index.html` und `docs/play/assets/` bauen (GitHub Pages; nach Änderungen an Engine, Daten oder `apps/client` neu bauen und mit committen) |
| `npm run sim -- --games 100` | Simulation mit Bots (`tools/sim`), CSV nach `sim-output/`; `--evolution` bzw. `--world-events` schalten Evolution bzw. Weltereignisse nur für den Lauf ein (mit `--world-events` zusätzlich Kennzahlen je Ereignis und Abnahme „kein Ereignis dominiert“, W1e); weitere Optionen siehe `docs/STATUS.md` „Zum Ausprobieren“ |
| `npm run calibrate -- --battles 2000 --budget 6,10,15` | Kampf-Kalibrierung (B0, `tools/sim/src/calibration.ts`): Siegquote je Karte und Sternstufe, ★2 gegen dreifache Kosten; CSVs nach `sim-output/` |
| `npm run calibrate:evolution -- --repeats 200` | Evolutions-Kalibrierung (V2e1, `tools/sim/src/evolutionCalibration.ts`): Tauschprobe je Karte mit Ästen (Stufe 2/3 gegen Grundform, Ast A gegen Ast B), Bewertung nach `EVOLUTION_TARGETS` (F90); CSV nach `sim-output/evolution-<seed>/`; Optionen `--seed`, `--seeds 1,2,3` (mehrere Seeds: je Seed eine CSV, addiert und Vergleich, V2e2d), `--escort 0,4,8`, `--cards id,id`, `--out` |
| `npm run series -- --games-per-setup 2000` | Simulationsreihe (B1a, `tools/sim/src/series.ts`): alle 24 Sitzordnungen der Anführer gleich oft mit GreedyBots, Kennzahlen und Bewertung nach B-3; CSVs nach `sim-output/reihe-<seed>-<n>/` |
| `npm run charts -- --current docs/sim/reihe-<datum> --history "B1b=docs/sim/reihe-…,…" --out ordner` | Berichtsdiagramme (B3a, `tools/sim/src/charts.ts`): SVG-Bilder aus den CSVs der Simulationsreihe (Siegquoten, Runden, Siegarten, Karten, Sitzordnung, Verlauf) |
| `npm run screenshots -- ordner [seed]` | Bildschirmfotos der Partie-Seite (G1a, `tools/screenshots/oberflaeche.mjs`): alle Phasen einer Partie bei 1280 × 720 und 1920 × 1080 als JPG; braucht Playwright mit Chromium (in der Agenten-Umgebung vorinstalliert, nicht Teil von `npm ci`) und eine gebaute Seite (`npm run build:play`) |
| `npm run screenshots:figuren -- ordner [breite]` | Bildschirmfotos der Figuren-Übersicht (G2b, `tools/screenshots/figuren.mjs`): eine ganze Seite je Zusammenstellung (Übersicht, Spielerfarben, Sternstufen, verwundet, Blickwinkel, Evolution) als JPG; braucht Playwright und eine gebaute Seite (`npm run build:play`, baut `docs/play/figuren.html` mit) |
| `npm run screenshots:evolution -- ordner [--seed 1] [--groesse 1920x1080] [--runden 10]` | Bildschirmfotos der Evolution in einer Partie (V3d, `tools/screenshots/evolution.mjs`): Evolution eines Bots in der Wiedergabe (Bildfolge mit angehaltener Uhr), Glitzern „bereit“, Meldung, Astwahl vor und nach der Wahl von Ast B, eigene Evolution, Brett mit entwickelten Figuren, Hilfe; Exit-Code 1, wenn ein Schritt fehlt; braucht Playwright und eine gebaute Seite |
| `npm run bildrate -- [--groesse 1280x720] [--schatten bedarf\|immer] [--csv datei] [--evolution] [--seite ordner]` | Bildrate der Partie-Seite (G3e, `tools/screenshots/bildrate.mjs`): Bilder je Sekunde und Schatten-Neuzeichnungen beim Planen und in der Wiedergabe (Runde 1 und 5); braucht Playwright und eine gebaute Seite; in der Agenten-Umgebung Software-Darstellung (nur für Vergleiche vorher/nachher); `--evolution` mit `?evolution=an`, `--seite` misst eine andere gebaute Seite (z. B. alter Stand aus `git archive <commit> docs/play`) |
| `npm run ueberspringen -- [--seed 1] [--runden 6] [--bild ordner] [--evolution]` | Tempo und Überspringen der Kampfwiedergabe prüfen (G4e, `tools/screenshots/ueberspringen.mjs`): spielt Runden mit allen Tempi, klickt „Kampf überspringen“/„Alle überspringen“ und meldet Reste (Teilchen, Texte, Wiedergabe-Figuren) oder Seitenfehler; Exit-Code 1 bei Fehlschlag; `--evolution` spielt mit `?evolution=an` (V3c, Evolutionsgruppen ab etwa Runde 4); braucht Playwright und eine gebaute Seite |

## Commits

Kurze, beschreibende Commit-Nachrichten auf Deutsch, z. B. `Engine: Zielwahl im Kampf (R-9.4)`. Ein Commit pro abgeschlossenem Teilschritt.

## Externe Dokumente

Das Design-Dokument und das Technik-Dokument liegen bei claude.ai und sind in Agenten-Sitzungen eventuell nicht lesbar. Alles, was für den Code nötig ist, steht in `docs/`.
