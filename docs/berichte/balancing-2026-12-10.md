# Balancing-Bericht für Jan (2026-12-10)

Aufgabe **B3** (M4 Balancing), Teil **B3b**. Dieser Bericht fasst zusammen, was in B0 (Kampf-Kalibrierung), B1 (Simulationsreihen) und B2 (Tuning) gemessen und geändert wurde, und wo deine Entscheidung gebraucht wird. Die Diagramme stammen aus B3a (`npm run charts`), alle Zahlen aus der Abschlussmessung **B2c3** (24 Sitzordnungen × 500 Partien = 12.000 Partien mit vier GreedyBots, Seeds 1–12.000, Stand 2026-12-09), sofern nicht anders angegeben. In dieser Aufgabe wurden **keine Spielwerte geändert**.

Ausführliche Herleitungen stehen in zwei Arbeitsberichten:

- Kampf-Kalibrierung (B0): [`kalibrierung-2026-11-27.md`](kalibrierung-2026-11-27.md)
- Simulationsreihen und Tuning (B1, B2): [`simulation-2026-12-04.md`](simulation-2026-12-04.md)

## Kurzfassung für Jan

1. **Anführer: Ziel erreicht.** Hauptmann Brann gewinnt 29,8 %, Morgra 24,1 %, Ilyra 24,0 %, Vex 22,1 % (Ziel: keiner über 35 %, fair wären 25 %). Der höchste 95-%-Bereich endet bei 30,6 %. Zu Beginn von B2 lag Brann noch bei 45,8 %, vor B2 Morgra bei 44,7 %.
2. **Siegarten: Ziel für Leben und Macht erreicht.** Leben 83,4 %, Macht 16,6 % (Ziel je mindestens 10 %). Das Rundenlimit (30 Runden) wird nie erreicht, 0 % – nach dem Standard zu **F73** zählt es für das 10-%-Ziel nicht.
3. **Rundenzahl: Ziel verfehlt.** Partien dauern im Schnitt **9,3 Runden** (Median 9, längste 16), das Ziel ist 15–20. Mit allen Hebeln, die ich ändern darf, ist nicht mehr drin. Hier brauche ich deine Entscheidung (**F76**, dazu F74 und F73, siehe unten).
4. **Kampf-Kalibrierung: abgeschlossen.** 36 von 48 Karten-Sternstufen liegen im Ziel 45–55 %, zwölf sind begründete Ausnahmen (**F71**). ★2-Einheiten sind jetzt etwa so stark wie ★1-Karten mit dreifachen Kosten (Sternfaktor 2,0 statt 1,8).
5. **Die Sitzordnung wirkt stark.** Je nachdem, wer neben wem sitzt, gewinnt Brann zwischen 12,8 % und 64,9 %. Über alle 24 Sitzordnungen gleicht sich das aus, in einer einzelnen Partie aber nicht. Ein guter Teil davon kommt von den Bots (siehe „Aussagekraft“).
6. **Geändert wurden nur Zahlen, keine Regeln und keine Kartentexte**, alle innerhalb ±50 % der Startwerte. Einzige Ausnahme ist das Mana-Maximum 100 → 30, das du mit F66 freigegeben hast. Insgesamt 18 Karten (dazu der Totengräber, der wieder auf dem Startwert steht), Branns Ast „Standhaft“, Vex' Leben, Sternfaktor und Grundschaden (Tabelle unten).
7. **Was ich von dir brauche, in dieser Reihenfolge:** F76 (wie kommen wir auf 15–20 Runden, oder gilt ein kürzeres Ziel?), F71 (Ausnahmeliste der Kalibrierung), F73 (Rundenlimit als Siegart), F77 (darf M5 Evolution schon beginnen, solange B2 auf F76 wartet?). Dazu seit 2026-12-13 F79 (Branns „Standhaft“ Stufe 2 gibt weniger Angriff als der Sammelruf, ist das gewollt?). Bis dahin bleibt B2 offen; alles andere läuft nach den Standards in `docs/FRAGEN_AN_JAN.md` weiter.

## Ziele aus B-3 auf einen Blick

| Ziel (Spec `balancing.md`, B-3) | Ergebnis | Bewertung |
| --- | --- | --- |
| Kampf: Siegquote je Karte 45–55 % bei gleichem Goldwert | 36 von 48 Karten-Sternstufen im Ziel, 12 begründete Ausnahmen | erreicht mit Ausnahmen (F71) |
| Kampf: ★2 gegen ★1 mit dreifachen Kosten 50–65 % | Tauschprobe 1 Gold 55,7 %, 2 Gold 55,2 % | erreicht (Messart nach F65) |
| Partie: kein Anführer über 35 % | höchster Wert Brann 29,8 % (29,0–30,6 %) | erreicht |
| Partie: keine Siegart unter 10 % | Leben 83,4 %, Macht 16,6 %, Rundenlimit 0 % | erreicht für Leben und Macht (F73) |
| Partie: im Mittel 15–20 Runden | Ø 9,3 Runden | **verfehlt** (F76) |

## Ergebnisse mit Diagrammen

Alle Bilder liegen als SVG in `docs/berichte/bilder/balancing-2026-12-09/` und lassen sich auf GitHub oder im Browser direkt öffnen.

### Siegquote je Anführer

![Siegquote je Anführer mit 95-%-Bereich und Grenze 35 %](bilder/balancing-2026-12-09/siegquoten.svg)

| Anführer | Siegquote | 95-%-Bereich | Siege durch Leben / Macht | ausgeschieden | gewählter Ast |
| --- | ---: | ---: | ---: | ---: | --- |
| Hauptmann Brann | 29,8 % | 29,0–30,6 % | 74 % / 26 % | 69,2 % | „Standhaft“ (100 %) |
| Morgra | 24,1 % | 23,3–24,9 % | 89 % / 11 % | 73,3 % | „Schar“ (100 %) |
| Ilyra | 24,0 % | 23,2–24,8 % | 86 % / 14 % | 73,1 % | „Sturm“ (98 %) |
| Vex | 22,1 % | 21,4–22,8 % | 88 % / 12 % | 76,0 % | „Doppelt“ (98 %) |

Brann gewinnt als Einziger oft über Macht (ein Viertel seiner Siege). Jeder Anführer wählt den Ast, der auch erzwungen am stärksten ist (Messung B2b2a/B2b2b1); mit keinem erzwungenen Ast lag ein Anführer über 35 %.

### Verlauf der Siegquoten über alle Messungen

![Verlauf der Siegquoten von B1b bis B2c3](bilder/balancing-2026-12-09/verlauf-siegquoten.svg)

- **B1b** (vor dem Tuning): Morgra 44,7 %, Vex 4,0 %. Ursache war fast nur der Bot (Kauf bei Gleichstand nach Alphabet, Anführer blieb immer in der Startfront, Schattenschritt ohne Ziel).
- **B2a5** (besserer Bot, keine Wertänderung): Brann 45,8 %, Ilyra 12,1 %.
- **B2b2b2** (Branns „Standhaft“ abgeschwächt, Bot wählt den stärksten Ast): Brann 31,3 %, Vex 19,1 %.
- **B2b4** (Vex Leben 7): alle vier zwischen 21,3 % und 30,1 %.
- **B2c3** (Durchbruch gesenkt, Grundschaden später): alle vier zwischen 22,1 % und 29,8 %.

### Rundenzahl

![Verteilung der Rundenzahl mit Zielbereich 15–20](bilder/balancing-2026-12-09/runden.svg)

![Verlauf der durchschnittlichen Rundenzahl](bilder/balancing-2026-12-09/verlauf-runden.svg)

Die meisten Partien enden nach 8–10 Runden (77,7 %), nur 20 von 12.000 Partien erreichen 15 Runden oder mehr. Über alle Messungen hat sich der Schnitt kaum bewegt (B1b 9,6, B2a5 8,7, B2b4 8,9, B2c3 9,3).

**Warum die Partien so kurz sind** (Messung B2c1): Jede verlorene Front kostet im Schnitt 3,8 Leben (2,8 Durchbruch und 1 Grundschaden), und fast jeder Spieler verliert fast jede Runde eine Front. Bei 30 Startleben ist man damit nach etwa 8–10 Runden draußen. Für 15–20 Runden dürfte eine Niederlage nur etwa 1,9 Leben kosten. Alle freigegebenen Hebel zusammen (Durchbruch aller Karten −50 %, Grundschaden-Anstieg erst nach Runde 15, Machtsieg 6) bringen höchstens 10,1 Runden und drücken Vex auf 14 %. Umgesetzt ist deshalb nur der Teil, der die Anführer nicht aus dem Gleichgewicht bringt (9,3 Runden).

**Möglichkeiten (F76):** (a) Rundenziel auf etwa 10–12 senken; (b) Startleben erhöhen (R-4.3, z. B. 45–60, braucht deine Freigabe, F74); (c) eine Regel ändern, z. B. Durchbruch nur der stärksten 2–3 überlebenden Einheiten, kein Grundschaden in den ersten Runden oder Schaden je Runde gedeckelt; (d) eine Kombination.

### Siegarten

![Anteil der Siegarten Leben, Macht und Rundenlimit](bilder/balancing-2026-12-09/siegarten.svg)

Machtsiege stiegen über das Tuning von 12,8 % (B2b4) auf 16,6 %, weil Partien etwas länger dauern. Das Rundenlimit (30) bleibt bei 0 %. Soll es als Siegart zählen, müsste es auf etwa 20–22 sinken (F73).

### Karten

![Kaufquote je Karte, alle Spieler und Sieger](bilder/balancing-2026-12-09/karten.svg)

Kaufquote = Anteil der Spieler-Partien mit mindestens einem Kauf der Karte. Auffällig:

- **Kopfgeldjäger** (37,4 %, bei Siegern 41,3 %) und **Mondpriesterin** (37,5 %) sind die meistgekauften Einheiten; **Goldbarren** kaufen die Bots in einem Drittel der Partien.
- **Champion der Arena** kaufen Sieger deutlich öfter (25,7 %) als alle Spieler (18,3 %), vor allem über Brann.
- **Selten gekauft** (unter 5 %): Ahnenpfahl, Bannerträger, Hehler, Frostlanze, Funkenschmiede, Kriegsruf, Läutern, Geistertrommel, Giftklinge. **Silber** kauft der GreedyBot nie; das liegt an seiner Kaufregel, nicht unbedingt an der Karte.
- Die Kaufzahlen zeigen vor allem, wie der GreedyBot kauft (teuerste bezahlbare Karte, bei Gleichstand nach Bot-Zufall). Ob eine Karte für Menschen attraktiv ist, sagen sie nur begrenzt.

### Sitzordnung

![Siegquote je Anführer über die 24 Sitzordnungen](bilder/balancing-2026-12-09/sitzordnungen.svg)

| Anführer | Spanne je Sitzordnung | Sitzordnungen über 35 % |
| --- | ---: | ---: |
| Hauptmann Brann | 12,8–64,9 % | 8 von 24 |
| Ilyra | 7,5–52,1 % | 8 von 24 |
| Morgra | 5,9–50,6 % | 6 von 24 |
| Vex | 10,1–29,5 % | 0 von 24 |

Der Sitzplatz selbst macht fast nichts (Platz 1–4: 23,9–25,7 %). Entscheidend ist, wer neben wem sitzt: Vex bremst seine Nachbarn, Brann gewinnt ohne Vex als Nachbarn 48,9–59,8 %, mit Vex daneben 14,4–21,8 %. Das ist kein Fehler im Spiel, zeigt aber, dass die Wechselwirkungen der Anführer groß sind. Ob das mit menschlichen Spielern auch so ist, lässt sich mit Bots allein nicht klären.

## Was in B0–B2 geändert wurde

Alle Änderungen mit Begründung und Messdaten stehen in `docs/ENTSCHEIDUNGEN.md`. Startwerte sind die erste Fassung der Daten (eingefroren in `packages/engine/src/startValues/`); der Test `startValues.test.ts` prüft bei jedem Lauf, dass keine Zahl mehr als ±50 % davon abweicht.

### Regeln und [TUNING]-Werte

| Wert | Start | Jetzt | Schritt | Grund |
| --- | ---: | ---: | --- | --- |
| Sternfaktor ★2 (R-15.2) | 1,8 | 2,0 | B0c1 | ★2-Einheiten waren schwächer als ★1-Karten mit dreifachen Kosten |
| Mana-Maximum (R-9.2) | 100 | 30 | F66 (von dir freigegeben) | Mana-Fähigkeiten lösten im Kampf fast nie aus |
| Grundschaden steigt nach Runde (R-10.5) | 10 | 15 | B2c2 | etwas längere Partien |
| Startleben, Machtsieg, Rundenlimit | 30 / 5 / 30 | unverändert | – | Startleben kein [TUNING]-Wert (F74); Machtsieg 6 drückte Machtsiege unter 10 % |

### Anführer

| Anführer | Wert | Start | Jetzt | Schritt |
| --- | --- | ---: | ---: | --- |
| Hauptmann Brann | Ast „Standhaft“ Stufe 2 / 3 / 4 (Angriff/Leben) | +2/+4, +3/+6, +3/+10 | +1/+2, +2/+3, +2/+5 | B2b1 |
| Vex | Leben | 6 | 7 | B2b3 |

### Karten

| Karte | Geändert (Start → jetzt) | Schritte |
| --- | --- | --- |
| Rekrut | Leben 3 → 2 | B0c3a |
| Schildknappe | Leben 5 → 3 | B0c3a |
| Lehrling | Leben 3 → 2, Zauberschaden 2 → 1 | B0c3b, B0c3c3b |
| Taschendieb | Angriff 2 → 1, Leben 2 → 3 | B0c3c3b |
| Funkenreiter | Angriff 3 → 4, Durchbruch 3 → 2 | B0c4c, B2c2 |
| Goblin-Plänkler | Durchbruch 2 → 1 | B2c2 |
| Waldläuferin | Angriff 3 → 2, Zauberschaden 2 → 1 (Leben zurück auf Startwert 3) | B0c3b, F66, B0c3c3b |
| Schildwall-Veteran | Angriff 2 → 1, Leben 8 → 6 | B0c2, B0c3c1 |
| Bannerträger | Leben 6 → 3 | B0c2, B0c3c1 |
| Runenschmied | Angriff 2 → 3, Leben 6 → 4 | B0c4d |
| Donnerbüchse | Leben 5 → 3, Zauberschaden 3 → 2 | B0c3b, B0c3c3a, B0c3c3c |
| Klingentänzerin | Angriff 4 → 3, Leben 4 → 3, Durchbruch 3 → 2 | B0c3b, B0c3c3c, B2c2 |
| Kopfgeldjäger | Leben 5 → 4, Durchbruch 4 → 2 | B0c3b, B2c2 |
| Mondpriesterin | Leben 6 → 7, Schild 6 → 3 | B0c4a |
| Meisterdieb | Durchbruch 5 → 3 | B2c2 |
| Seelenhirte | Leben 7 → 6 | B0c3b |
| Champion der Arena | Angriff 6 → 5, Leben 12 → 6, Durchbruch 3 → 2 | B0c2, B0c3c1, B2c2 |
| Erzmagier | Leben 8 → 4, Zauberschaden 6 → 4 | B0c3c3a, F66, B0c4e |
| Totengräber | Leben 3 → 2 → 3 (wieder Startwert) | B0c3c3b, B0c4c |

Unverändert: Hehler, Fluchweber, Kesselflicker, Ahnenpfahl, alle Zauber und Ressourcenkarten, Ilyra und Morgra. Mehrere Werte stehen schon an der ±50-%-Grenze (Champion Leben, Bannerträger Leben, Veteran Angriff, Erzmagier Leben, Goblin-Plänkler und Kopfgeldjäger Durchbruch, Taschendieb, Branns „Standhaft“). Weitere Abschwächungen dieser Karten gehen nur über dich.

### Verbesserungen am Bot (keine Regeländerung)

Damit die Werte nicht an Schwächen des Bots angepasst werden, wurde zuerst der GreedyBot verbessert (B2a, B2b2b1, P23): Kauf bei Gleichstand über den Bot-Zufall statt nach Alphabet, Anführer in die Front mit dem größten Rückstand, Schattenschritt mit Ziel, Astwahl nach einer Bewertung, die zur Messung passt, Einheitenwerte direkt aus der Engine.

## Aussagekraft: was die Zahlen zeigen und was nicht

- **Es spielen Bots, keine Menschen.** Der GreedyBot kauft die teuerste bezahlbare Karte, plant einfach und blufft nicht. Starke Kombinationen, die ein Mensch findet, kommen in den Messungen kaum vor. Die Zahlen zeigen grobe Ungleichgewichte zuverlässig, Feinheiten nicht.
- **Einige Bot-Bewertungszahlen wurden nach gemessenen Siegquoten gewählt.** Sie sind keine Spielregeln und stehen deshalb im Bot-Code (`packages/engine/src/bots/greedyBot.ts`), nicht in `data/`. Drei davon wurden ausdrücklich so eingestellt, dass die Messung „passt“:
  - `BRANCH_RESONANCE_VALUE` = 4 (Wert, wenn ein beschworener Geist eine Resonanz-Stufe erreicht): Mit 8 wählte Morgra öfter „Seelenband“ und gewann seltener (17,9 % statt 21,7 %), deshalb 4.
  - `BRANCH_ENEMY_STAYS` = 0,3 (Anteil, mit dem ein Gegner bei der Auflösung noch auf seinem geplanten Feld steht): eingestellt an der Ast-Messung B2b2a, damit der Bot Ilyras Flächenschaden („Sturm“) so hoch bewertet, wie er erzwungen gewinnt (33,7 %).
  - Angriffs-Deckel in `zoneBuffGain`: Angriff zählt bei der Astbewertung nur bis zu den typischen Leben der Gegner (B2b2b1); seitdem wählt Brann wieder „Standhaft“.

  Damit hängen die Anführer-Siegquoten und die gewählten Äste **auch von diesen Bot-Zahlen ab**, nicht nur von den Spieldaten. Eine andere, ebenso vernünftige Bewertung kann einen Anführer um einige Punkte verschieben (Beispiel Morgra: 4 Punkte). Die Zahlen zeigen also, wie ausgeglichen die Anführer **für diesen Bot** sind; ob Menschen dieselben Äste gleich stark finden, ist offen. Zu Branns „Standhaft“ siehe F79.
- **Die Sitzordnung ist ein großer Faktor.** Über alle 24 Sitzordnungen gemittelt sind die Anführer ausgeglichen; in einer einzelnen Partie kann ein Anführer je nach Nachbarn trotzdem deutlich vorne liegen.
- **Die Stichprobe ist groß genug.** 12.000 Partien ergeben für jede Siegquote einen 95-%-Bereich von etwa ±0,8 Punkten. Unterschiede unter etwa 1,5 Punkten zwischen zwei Messungen sind Zufall.
- **Die Kampf-Kalibrierung misst Kämpfe ohne Anführer, Zauber und Rassen-Boni** in Armeen gleichen Goldwerts und gleicher Einheitenzahl (F62). Karten, deren Stärke außerhalb des Kampfes liegt (Hehler, Fluchweber, Seelenhirte), wirken dort schwächer, als sie im Spiel sind.
- **Die Rundenzahl hängt am Spieltempo der Bots.** Menschen könnten Fronten bewusst aufgeben oder verteidigen; das würde die Partiedauer verändern. Am Grundproblem (3,8 Leben je verlorener Front bei 30 Startleben) ändert das wenig.

## Daten zum Selbstauswerten

Alle CSVs sind mit Komma getrennt, Dezimalpunkt, UTF-8, erste Zeile Spaltennamen. Sie lassen sich direkt in Excel, Numbers oder Google Tabellen öffnen. Prozentwerte enden auf `_pct`. Geteilte Siege (alle gleichzeitig ausgeschieden) zählen anteilig, deshalb gibt es gebrochene Siegzahlen.

### Abschlussmessung B2c3: `docs/sim/reihe-2026-12-09/`

| Datei | Inhalt | Wichtige Spalten |
| --- | --- | --- |
| [`anfuehrer.csv`](../sim/reihe-2026-12-09/anfuehrer.csv) | Siegquote je Anführer | `win_rate_pct` Siegquote, `ci95_low_pct`/`ci95_high_pct` 95-%-Bereich, `wins_life`/`wins_power`/`wins_round_limit` Siege je Siegart, `avg_placement` Ø Platz, `eliminated_pct` ausgeschieden, `verdict` Bewertung gegen B-3 |
| [`siegarten.csv`](../sim/reihe-2026-12-09/siegarten.csv) | Anteil der Siegarten | `kind` Siegart, `share_pct` Anteil mit 95-%-Bereich, `verdict` |
| [`runden.csv`](../sim/reihe-2026-12-09/runden.csv) | Rundenverteilung | `rounds` Rundenzahl, `games` Partien, `share_pct` Anteil |
| [`karten.csv`](../sim/reihe-2026-12-09/karten.csv) | Käufe je Karte | `buys` Käufe gesamt, `buys_per_player_game` Käufe je Spieler und Partie, `buy_rate_pct` Kaufquote, `winner_buy_rate_pct` Kaufquote der Sieger |
| [`aeste.csv`](../sim/reihe-2026-12-09/aeste.csv) | Gewählter Ast je Anführer | `share_pct` wie oft gewählt, `win_rate_pct` Siegquote mit diesem Ast |
| [`sitze.csv`](../sim/reihe-2026-12-09/sitze.csv) | Siegquote je Sitzplatz 0–3 | `win_rate_pct` |
| [`aufstellungen.csv`](../sim/reihe-2026-12-09/aufstellungen.csv) | je Sitzordnung (24 Zeilen) | `setup` Anführer auf Platz 0–3, `mean_rounds` Ø Runden, `win_pct_<anführer>` Siegquoten |
| [`nachbarn.csv`](../sim/reihe-2026-12-09/nachbarn.csv) | Siegquote je Anführer nach linkem und rechtem Nachbarn | `left_neighbor`, `right_neighbor`, `win_rate_pct` |

### Frühere Messungen (gleiche Dateien, zum Vergleich)

| Ordner | Messung |
| --- | --- |
| [`docs/sim/reihe-2026-12-04/`](../sim/reihe-2026-12-04/) | B1b: Ausgangslage, 24 × 2.000 Partien, alter Bot |
| [`docs/sim/reihe-2026-12-05/`](../sim/reihe-2026-12-05/) | B2a5: verbesserter Bot, Werte unverändert |
| [`docs/sim/reihe-2026-12-07/`](../sim/reihe-2026-12-07/) | B2b2b2: Branns „Standhaft“ abgeschwächt, neue Astwahl |
| [`docs/sim/reihe-2026-12-08/`](../sim/reihe-2026-12-08/) | B2b4: Vex Leben 7 |
| [`docs/sim/aeste-2026-12-07b/`](../sim/aeste-2026-12-07b/) | B2b2b1: jeder Ast einzeln erzwungen (je 24 × 100, eine `anfuehrer-<anführer>-<ast>.csv` je Ast) |
| [`docs/sim/hebel-2026-12-08/`](../sim/hebel-2026-12-08/) und [`hebel-2026-12-09/`](../sim/hebel-2026-12-09/) | B2c1/B2c2: Hebel für die Rundenzahl (`hebel.csv`: eine Zeile je Variante mit Siegquoten, Machtanteil und Runden) |

Die Rohdaten je Partie (`partien.csv`, mehrere MB) sind nicht eingecheckt. Sie entstehen neu mit `npm run series -- --games-per-setup 500` in `sim-output/reihe-1-500/` (etwa 4–5 Minuten).

## Selbst ausprobieren

- **Spielen:** https://janpatrickschmidt.github.io/StrategyGameTest/play/ (Partie gegen drei Bots mit den aktuellen Werten).
- **Messung wiederholen:** `npm run series -- --games-per-setup 500`; mit `--branch brann:reach` einen Ast erzwingen, mit `--set powerToWin=6` oder `--card arena_champion.stats.hp=8` eine Variante nur im Speicher messen (Daten bleiben unverändert).
- **Diagramme neu erzeugen:** `npm run charts -- --current docs/sim/reihe-2026-12-09 --history "B1b=docs/sim/reihe-2026-12-04,B2a5=docs/sim/reihe-2026-12-05,B2b2b2=docs/sim/reihe-2026-12-07,B2b4=docs/sim/reihe-2026-12-08,B2c3=docs/sim/reihe-2026-12-09" --out ordner`.
