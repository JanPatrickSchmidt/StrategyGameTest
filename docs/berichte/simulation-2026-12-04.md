# Simulationsreihe: Messung und Bericht (2026-12-04)

Aufgabe **B1b** (M4 Balancing). Grundlage: Werkzeug aus B1a (`npm run series`, `tools/sim/src/series.ts`), Spec **B-3** („Partie-Simulationen“). In dieser Aufgabe wurden **keine Spielwerte geändert**. Die Versuche weiter unten liefen nur zur Einordnung mit vorübergehend geänderten Dateien, die danach zurückgesetzt wurden.

## Kurzfassung für Jan

1. **Ziele B-3 nicht erreicht.** Morgra gewinnt 44,7 % (Ziel höchstens 35 %), Vex nur 4,0 %. Partien dauern im Schnitt 9,6 Runden (Ziel 15–20). Siegarten: Leben 72 %, Macht 28 %, Rundenlimit 0 % (siehe F73).
2. **Morgras Stärke ist die Beschwörung.** Ohne ihre Anführer-Fähigkeit fällt Morgra von 45 % auf 7 %. Geister zählen nicht gegen die Kapazität (R-3.6) und bringen je 1 Durchbruch mit (R-10.1). Aus B0 wissen wir: Eine Einheit mehr bei gleichem Gold gewinnt 67 % der Kämpfe.
3. **Vex' Schattenschritt bringt dem GreedyBot nichts.** Mit und ohne Fähigkeit gewinnt Vex 4 %. Dazu kommt die schwache Kampfeinheit (6 Leben). Vex scheidet in 91 % der Partien aus.
4. **Die Sitzordnung entscheidet fast so viel wie der Anführer.** Morgra gewinnt je nach Nachbarn zwischen 16 % und 80 %, Ilyra zwischen 4 % und 51 %. Ursache ist vor allem der Bot: Er bewegt seinen Anführer nie aus dessen Startfront `left` (R-4.4). Startet der Anführer im Versuch rechts, kehrt sich das Muster genau um.
5. **Die Kaufzahlen sagen wenig über die Stärke der Karten.** Bei gleichem Preis kauft der GreedyBot immer die Karte, deren ID im Alphabet zuerst kommt. Deshalb kauft er Schildwall-Veteran, Kesselflicker, Runenschmied, Donnerbüchse, Funkenreiter und 7 weitere Karten nie.
6. **Mit den freigegebenen Stellschrauben allein erreichen die Partien kaum 15–20 Runden.** Selbst Leben 45 und Machtsieg bei 7 ergeben nur 12,1 Runden, und die Startleben sind kein [TUNING]-Wert (R-4.3). Daraus entsteht die neue **Frage F74**.
7. **Vorschlag für B2:** zuerst den GreedyBot verbessern (Kauf bei Gleichstand, Anführer bewegen, Schattenschritt), dann neu messen und erst danach Werte tunen. Sonst würden wir Werte an Schwächen des Bots anpassen.
8. **Nachtrag 2026-12-05 (B2a5, Abschnitt am Ende):** Mit dem verbesserten Bot (24 × 500 Partien) gewinnt jetzt **Brann 45,8 %** (verfehlt), Morgra 21,8 %, Vex 20,3 %, Ilyra 12,1 %. Partien dauern 8,7 Runden. Morgras Ausreißer kam also vor allem vom Bot; Brann mit dem Ast „Standhaft“ ist der neue Ansatzpunkt für B2b.
9. **Nachtrag 2026-12-06 (B2b1, Abschnitt am Ende):** Branns Ast „Standhaft“ abgeschwächt (Stufe 2/3/4 jetzt +1/+2, +2/+3, +2/+5 auf Angriff/Leben, vorher +2/+4, +3/+6, +3/+10). Vorschau 24 × 100: **Brann 45,6 → 26,6 %**, Morgra 21,7 → 31,8 %, Vex 21,0 → 24,3 %, Ilyra 11,7 → 17,2 %; alle Anführer im Ziel. Aber: Der Bot wählt „Standhaft“ jetzt nicht mehr. Wird der Ast erzwungen, gewinnt Brann damit noch 35,9 %, mit „Weite“ (unverändert) ebenfalls 35,9 %. Brann bleibt damit der Anführer, den ein guter Spieler am ehesten ausreizen kann (B2b2).
10. **Nachtrag 2026-12-07 (B2b2a, Abschnitt am Ende):** Jeder Ast wurde mit der neuen Option `--branch` einzeln erzwungen (je 24 × 100). Zwei Äste liegen über 35 %: **Brann „Standhaft“ 36,1 %** und **„Weite“ 35,6 %**; knapp darunter **Ilyra „Sturm“ 33,7 %**, obwohl Ilyra mit dem normalen Bot nur 17 % gewinnt. Der Bot wählt oft den schwächeren Ast: Brann zu 78 % „Wucht“ (erzwungen 21,9 %), Ilyra nie „Sturm“. Morgra wählt immer „Schar“; ihre anderen Äste sind schwächer (26,7 / 20,7 %). Spielt Vex „Beute“, steigt Morgra auf 39,7 %. Nachsteuern folgt in B2b2b.
11. **Nachtrag 2026-12-07 (B2b2b1, Abschnitt am Ende):** Der Bot wählt seinen Ast jetzt nach einer besseren Bewertung (keine Regel- oder Zahlenänderung): Angriff über die Leben typischer Gegner hinaus zählt nicht mehr, und Flächenschaden gilt als verlässlicher, weil Gegner sich bis zum Aufdecken bewegen können. Jetzt wählt jeder Anführer seinen stärksten Ast (Brann „Standhaft“, Ilyra „Sturm“, Vex „Doppelt“, Morgra „Schar“). Vorschau 24 × 100: **Brann 31,5 %, Ilyra 26,0 %, Morgra 22,7 %, Vex 19,8 %** – alle im Ziel. Neu erzwungen liegt **kein Ast mehr über 35 %** (höchster: Brann „Standhaft“ 31,5 %). Brann kommt nur über 35 %, wenn ein Nachbar einen schwachen Ast spielt (bis 36,9 %). Ob Brann noch getunt werden muss, klärt die größere Messung in B2b2b2.
12. **Nachtrag 2026-12-07 (B2b2b2, Abschnitt am Ende):** Die große Messung (24 × 500, 12.000 Partien) bestätigt die Vorschau: **Brann 31,3 % (95-%-Bereich 30,5–32,2 %)**, Ilyra 26,1 %, Morgra 23,5 %, Vex 19,1 %. Brann liegt sicher unter 35 %, deshalb wurde **nichts getunt**. Offen bleibt die starke Abhängigkeit von der Sitzordnung (Brann je nach Nachbarn 16–62 %) und die Partiedauer (Ø 8,9 Runden, B2c).
13. **Nachtrag 2026-12-08 (B2b3, Abschnitt am Ende):** Ilyra (26,1 %) und Morgra (23,5 %) liegen nahe 25 % und brauchen **kein Tuning**. Vex war mit 19,1 % der schwächste Anführer; seine Leben steigen von 6 auf **7** (+17 %, innerhalb ±50 %). Vorschau 24 × 100: **Vex 19,8 → 22,2 %**, Brann 31,5 → 29,8 %, Ilyra 26,0 → 25,7 %, Morgra 22,7 → 22,4 %; Machtsiege 11,8 %, Runden unverändert 8,9. Durchbruch 4 hätte Vex auf 24,4 % gebracht, drückt aber die Machtsiege auf 10,3 % (knapp am Ziel von 10 %) und verkürzt die Partien; deshalb die Leben.
14. **Nachtrag 2026-12-08 (B2b4, Abschnitt am Ende):** Abschlussmessung 24 × 500 (12.000 Partien) mit Vex Leben 7: **Brann 30,1 %, Ilyra 25,4 %, Morgra 23,2 %, Vex 21,3 %** – alle vier im Ziel (≤ 35 %), der höchste 95-%-Bereich endet bei 30,9 %. Vex steigt gegenüber B2b2b2 um 2,2 Punkte (19,1 → 21,3 %). Damit ist **B2b abgeschlossen**. Offen bleiben die kurzen Partien (Ø 8,9 Runden, B2c) und die starke Abhängigkeit von der Sitzordnung.
15. **Nachtrag 2026-12-08 (B2c1, Abschnitt am Ende):** Alle für die Rundenzahl freigegebenen Hebel einzeln und kombiniert gemessen (24 × 100, nur im Speicher, neues Werkzeug `--set`/`--breakthrough-factor`). **Kein zulässiger Hebel bringt die Partien über 10,1 Runden** (Ziel 15–20): Durchbruch aller Karten −50 % → 9,8 Runden, dazu Grundschaden erst ab Runde 15 und Machtsieg 6 → 10,1 Runden, kostet aber Vex 8 Punkte (22,2 → 14,3 %). Ursache: Jede verlorene Front kostet im Schnitt 3,8 Leben (2,8 Durchbruch + 1 Grundschaden), jeder Spieler verliert fast jede Runde eine Front; für 15–20 Runden dürfte eine Niederlage nur etwa 1,9 Leben kosten. Daraus entsteht **Frage F76**.
16. **Nachtrag 2026-12-09 (B2c2, Abschnitt am Ende):** Durchbruch von sechs Karten gezielt gesenkt (Funkenreiter, Goblin-Plänkler, Kopfgeldjäger, Klingentänzerin, Champion der Arena, Meisterdieb) und Grundschaden-Anstieg erst nach Runde 15. Vorschau 24 × 100: **9,3 Runden** (vorher 8,9), Brann 29,6 %, Ilyra 24,3 %, Morgra 23,3 %, Vex 22,7 %, Machtsiege 15,9 %. Der Taschendieb bleibt bei Durchbruch 2, weil seine Senkung allein Vex auf 18 % drückt. Machtsieg bleibt 5 (bei 6 nur 8,3 % Machtsiege). Mehr ist mit den freigegebenen Hebeln nicht drin, ohne Vex unter 20 % oder die Machtsiege unter 10 % zu drücken (F76).
17. **Nachtrag 2026-12-09 (B2c3, Abschnitt am Ende):** Abschlussmessung 24 × 500 (12.000 Partien) mit den Werten aus B2c2 bestätigt die Vorschau: **Brann 29,8 %, Ilyra 24,0 %, Morgra 24,1 %, Vex 22,1 %** – alle im Ziel, keiner unter 20 %. Machtsiege 16,6 %. **Die Partien dauern 9,3 Runden** (Median 9, längste 16; vorher 8,9). Das ist die Meldung für F76: Mit den freigegebenen Hebeln ist nicht mehr drin; für 15–20 Runden brauche ich deine Entscheidung zu F76/F74.
18. **Nachtrag 2026-12-16 (B2d4, Abschnitt am Ende):** **Startleben 45 und Machtsieg 7 übernommen** (F80 (a)), Abschlussmessung 24 × 500: **Ø 13,1 Runden** (vorher 9,3; Ziel 15–20 verfehlt), **Brann 36,6 % (35,7–37,5 %) – über 35 %, verfehlt**, Ilyra 22,7 %, Morgra 24,8 %, Vex 15,9 %; Machtsiege 28,2 % (Ziel nach F73 nur ≥ 10 %, erfüllt). Die Vorschau aus B2d2 ist bestätigt; Brann liegt jetzt sicher über der Grenze. Ergebnis als **F81** an Jan.

## Messaufbau

- Befehl: `npm run series -- --games-per-setup 2000` (Seed 1, also Seeds 1–48.000). Gespielt wurden alle 24 Sitzordnungen der vier Anführer mit je 2.000 Partien, also 48.000 Partien mit 4 GreedyBots (F72). Dauer 875 Sekunden, keine Partie mit Fehler.
- Ein geteilter Sieg (alle gleichzeitig ausgeschieden) zählt anteilig. Der 95-%-Bereich ist nach Wilson berechnet.
- Zusammenfassungs-CSVs liegen in `docs/sim/reihe-2026-12-04/`: `anfuehrer.csv`, `siegarten.csv`, `runden.csv`, `karten.csv`, `sitze.csv`, `aufstellungen.csv`, `nachbarn.csv`. Die Datei `partien.csv` (21 MB) ist nicht eingecheckt. Sie entsteht mit dem Befehl oben neu in `sim-output/reihe-1-2000/`.
- Neu in dieser Aufgabe: Das Werkzeug gibt jetzt auch die **Siegquote je Anführer nach linkem und rechtem Nachbarn** aus (Abschnitt „Nachbarn“, `nachbarn.csv`).

## Ergebnisse

### Anführer (Ziel: höchstens 35 %)

| Anführer | Siegquote | 95-%-Bereich | Ø Platz | ausgeschieden | Siege durch Leben / Macht | Platz 1 / 2 / 3 / 4 | Bewertung |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Morgra | **44,7 %** | 44,3–45,1 % | 1,94 | 41,8 % | 90 % / 10 % | 45 / 26 / 20 / 10 % | verfehlt |
| Hauptmann Brann | 32,7 % | 32,3–33,2 % | 2,31 | 65,3 % | 37 % / 63 % | 33 / 21 / 28 / 18 % | im Ziel (knapp) |
| Ilyra | 18,6 % | 18,3–19,0 % | 2,49 | 69,5 % | 89 % / 11 % | 19 / 35 / 25 / 21 % | im Ziel |
| Vex | **4,0 %** | 3,8–4,1 % | 3,23 | 91,3 % | 84 % / 16 % | 4 / 19 / 27 / 50 % | im Ziel (aber fair wären 25 %) |

Brann gewinnt als einziger meist über **Macht**: Er hält die Mitte am längsten. Morgra und Ilyra gewinnen fast nur über **Leben**. Der Spec-Wortlaut prüft nur die Obergrenze von 35 %. Mit 4 % ist Vex aber genauso ein Ausreißer wie Morgra.

### Siegarten (Ziel: jede mindestens 10 %)

| Siegart | Partien | Anteil | Bewertung |
| --- | ---: | ---: | --- |
| Leben | 34.690 | 72,3 % | im Ziel |
| Macht | 13.310 | 27,7 % | im Ziel |
| Rundenlimit | 0 | 0,0 % | verfehlt (nach dem Standard zu F73 nicht gewertet) |

### Rundenzahl (Ziel: im Mittel 15–20)

Schnitt 9,6, Median 9, kürzeste Partie 6, längste 14 Runden, also **zu kurz**.

| Runden | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Anteil | 0,0 % | 1,4 % | 23,9 % | 26,6 % | 22,2 % | 16,5 % | 7,6 % | 1,7 % | 0,1 % |

Der Grundschaden steigt erst ab Runde 11 (R-10.5) und wirkt deshalb fast nie. Das Tempo kommt aus dem Durchbruch der überlebenden Einheiten.

### Sitzplätze und Sitzordnungen

Die Sitzplätze 0–3 liegen alle bei 24,8–25,3 %. Ein fester Sitzplatz ist also kein Vorteil. Die **Nachbarn** dagegen entscheiden sehr viel. Links sitzt der Spieler davor im Ring (R-2.2). Gegen ihn kämpft die eigene Front `left`, in der der Anführer startet (R-4.4).

| Anführer | links Brann | links Ilyra | links Vex | links Morgra |
| --- | --- | --- | --- | --- |
| Morgra | 26 % (rechts Ilyra) / 17 % (rechts Vex) | **72 %** (rechts Brann) / 45 % (rechts Vex) | **80 %** (rechts Brann) / 29 % (rechts Ilyra) | – |
| Brann | – | 30 % (rechts Morgra) / 40 % (rechts Vex) | 42 % (rechts Ilyra) / 50 % (rechts Morgra) | 14 % (rechts Ilyra) / 20 % (rechts Vex) |
| Ilyra | 7 % (rechts Morgra) / 4 % (rechts Vex) | – | **51 %** (rechts Brann) / 7 % (rechts Morgra) | 31 % (rechts Brann) / 13 % (rechts Vex) |
| Vex | 1 % (rechts Ilyra) / 0,5 % (rechts Morgra) | 11 % (rechts Brann) / 2 % (rechts Morgra) | – | 6 % (rechts Brann) / 2 % (rechts Ilyra) |

Je Sitzordnung schwankt Morgra zwischen 15,8 % und 82,8 % (`aufstellungen.csv`).

### Karten

| # | Karte | Kosten | Käufe je Spieler-Partie | Kaufquote | Kaufquote Sieger |
| ---: | --- | ---: | ---: | ---: | ---: |
| 1 | Goldbarren | 6 | 1,41 | 38,0 % | 41,2 % |
| 2 | Goblin-Plänkler | 2 | 1,29 | 76,3 % | 80,3 % |
| 3 | Kopfgeldjäger | 5 | 0,90 | 61,8 % | 65,7 % |
| 4 | Waldläuferin | 3 | 0,51 | 33,5 % | 45,2 % |
| 5 | Bürde | 3 | 0,48 | 44,0 % | 45,8 % |
| 6 | Champion der Arena | 6 | 0,46 | 20,0 % | 29,5 % |
| 7 | Klingentänzerin | 4 | 0,45 | 33,9 % | 30,7 % |
| 8 | Erzmagier | 6 | 0,33 | 16,7 % | 15,8 % |
| 9 | Bannerträger | 3 | 0,25 | 16,7 % | 22,2 % |
| 10 | Feuerball | 4 | 0,23 | 21,4 % | 30,1 % |

**Nie gekauft:** Silber, Funkenreiter, Kesselflicker, Fluchweber, Schildwall-Veteran, Runenschmied, Donnerbüchse, Kriegsbeute, Kriegsruf, Funkenschmiede, Frostlanze, Geistertrommel. **Fast nie gekauft:** Söldner (20-mal), Seelenhirte (3-mal), Meisterdieb, Mondpriesterin.

Was jeder Anführer meist kauft (Käufe je Partie):

- Brann: Champion der Arena 1,8, Goblin-Plänkler 1,3, Bannerträger 1,0.
- Ilyra: Goblin-Plänkler 1,5, Erzmagier 1,3, Waldläuferin 1,0.
- Vex: Goldbarren 2,3, Goblin-Plänkler 1,2, Hehler 0,9.
- Morgra: Goldbarren 3,4, Goblin-Plänkler 1,3, Kopfgeldjäger 1,1, Waldläuferin 1,0.

Bei Vex und Morgra gibt es in der Klassenauslage keine Einheit für 6 Gold. Mit 6 Gold kaufen sie deshalb Goldbarren.

## Einordnung: Ursachen der Ausreißer

Zur Einordnung liefen kurze Versuche mit je 24 × 100 Partien (Seeds 1–2.400, gleiche Bots). Ihre Ergebnisse stimmen mit der Vorschau aus B1a überein (Morgra 45,2 %, Brann 31,9 %, Ilyra 19,2 %, Vex 3,6 %, Schnitt 9,6 Runden). Jede Änderung wurde nur vorübergehend gemacht und danach zurückgesetzt.

| Versuch | Brann | Ilyra | Vex | Morgra | Ø Runden | Siegart Macht |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ausgangslage (Vorschau B1a) | 31,9 % | 19,2 % | 3,6 % | 45,2 % | 9,6 | 26,5 % |
| Bot bevorzugt bei Gleichstand die rechte statt der linken Front | 32,1 % | 19,4 % | 3,8 % | 44,7 % | 9,6 | – |
| Anführer startet in der Front `right` statt `left` | 29,2 % | 19,6 % | 2,9 % | 48,3 % | 9,5 | – |
| Vex nutzt keine Anführer-Fähigkeit | 32,2 % | 19,3 % | 3,9 % | 44,6 % | 9,6 | – |
| Morgra nutzt keine Anführer-Fähigkeit | 55,3 % | 28,1 % | 9,5 % | **7,0 %** | 9,7 | – |
| Startleben 45 statt 30 (kein [TUNING]-Wert) | 46,5 % | 15,6 % | 5,3 % | 32,6 % | 10,8 | 54,4 % |
| Machtsieg bei 7 statt 5 Punkten ([TUNING], +40 %) | 23,9 % | 21,8 % | 4,2 % | 50,1 % | 10,0 | 9,2 % |
| Startleben 45 und Machtsieg bei 7 | 36,1 % | 18,4 % | 3,8 % | 41,6 % | 12,1 | 30,5 % |

**Morgra.** Ihre Beschwörung trägt ihre Siege, ohne sie gewinnt sie nur 7 %. Der GreedyBot nimmt immer den ersten Ast (R-7.7, hier „Schar“) und beschwört dadurch je Runde 1 Geist (Stufe 1) bis 3 Geister (Stufe 4). Geister zählen nicht gegen die Kapazität (R-3.6), und jeder überlebende Geist bringt 1 Durchbruch (R-10.1). Das passt zu B0: Die Zahl der Einheiten entscheidet fast jeden Kampf. Dazu heilt Morgras Kampfeinheit („Lebensband“). Am Ende einer Partie hat Morgra im Schnitt 7,3 Leben, die anderen −2,6 bis 1,5.

**Vex.** Der Schattenschritt des GreedyBots setzt die stärkste Front-Einheit auf die hintere Reihe des Gegners. Das bringt messbar nichts: Mit und ohne Fähigkeit gewinnt Vex gleich oft. Der Bot nutzt außerdem nur den ersten Ast („Doppelt“), bewegt aber trotzdem nur eine Einheit. Die Kampfeinheit von Vex hat 6 Leben und startet in der Front. Weil Vex die Partie fast immer verliert, lässt sich aus diesen Daten nicht sagen, ob Vex an sich zu schwach ist oder nur vom Bot schlecht gespielt wird.

**Sitzordnung.** Der GreedyBot bewegt seinen Anführer nie (er bewegt nur Karten-Einheiten aus der Reserve und Verwundete). Der Anführer kämpft deshalb die ganze Partie in der Front `left`, also immer gegen den linken Nachbarn. Startet der Anführer im Versuch in `right`, kehrt sich das Nachbarmuster genau um: Morgra mit Brann links gewinnt dann 75–83 % statt 17–26 %. Bevorzugt der Bot bei Gleichstand die andere Front, ändert sich dagegen nichts. Weil Menschen ihren Anführer bewegen dürfen (R-7.2), ist das eher eine Schwäche des Bots als eine Schwäche der Regeln. Für B2 heißt das: Erst wenn der Bot seinen Anführer gezielt einsetzt, lässt sich die Stärke der Anführer fair messen.

**Kaufverhalten.** Der GreedyBot kauft die teuerste bezahlbare Karte. Bei gleichem Preis entscheidet die Kartenart, danach die ID im Alphabet. So kauft ein Bot mit 3 Gold immer den Bannerträger (`banner_bearer`, nur Krieger), den Hehler (`fence`, nur Schurken) oder die Waldläuferin (`ranger`), nie den Schildwall-Veteranen (`shieldwall_veteran`) oder den Kesselflicker (`tinker`). Ebenso schlägt die Klingentänzerin (`blade_dancer`) bei 4 Gold Fluchweber, Runenschmied und Donnerbüchse. Silber wird nie gekauft, weil der Bot bei gleichem Preis eine Einheit nimmt. Die Liste „nie gekauft“ ist also kein Urteil über die Karten.

**Rundenzahl.** Partien enden nach 8–11 Runden, weil Durchbruch-Schaden das Leben schnell senkt. Dazu kommen Machtpunkte aus der Mitte: ab der dritten gehaltenen Runde in Folge 1 je Runde (R-10.4). Mehr Leben allein verlängert die Partie kaum, dann gewinnt eben Brann über Macht (Leben 45: 10,8 Runden, 54 % Machtsiege). Ein höherer Machtsieg allein lässt die Machtsiege unter 10 % fallen. Erst beides zusammen ergibt 12,1 Runden, das Ziel liegt aber bei 15–20. Freigegeben sind nur der Machtsieg (höchstens 7,5), der Grundschaden und die Kartenwerte, die Startleben nicht. Das allein reicht voraussichtlich nicht für 15–20 Runden: **Frage F74**.

## Ansatzpunkte für B2

Reihenfolge nach Wirkung und danach, was Agenten selbst entscheiden dürfen:

1. **GreedyBot verbessern** (technisch, ohne Regeländerung):
   - Bei gleichem Preis nicht mehr nach Alphabet kaufen, sondern zufällig über den Bot-Seed oder nach Kartenstärke.
   - Den Anführer in die Front mit dem größten Rückstand stellen oder in die Mitte.
   - Für den Schattenschritt ein sinnvolles Ziel wählen, und mit dem Ast „Doppelt“ zwei Einheiten bewegen.
   - Den Ast wählen statt immer den ersten zu nehmen.

   Danach die Reihe neu messen (24 × 500 Partien reichen für Unterschiede ab etwa 2 Punkten).
2. **Morgra:** die Effektzahlen der Beschwörung (Anzahl und Werte der Geister je Ast, höchstens ±50 %) und ihre Heilung („Lebensband“ 4) tunen. Zusätzlich die Kampfwerte über B-3 prüfen. Ob Geister gegen die Kapazität zählen sollen, ist eine Regelfrage (R-3.6) und nur nach Rückfrage bei Jan zu ändern.
3. **Vex:** erst nach Punkt 1 neu bewerten. Bleibt Vex klar unter 25 %, kommen Leben der Kampfeinheit (6, bis 9) und die Effektzahlen der Äste in Frage.
4. **Rundenzahl:** innerhalb der Freigaben den Machtsieg (bis 7) und den Durchbruch der Karten (höchstens −50 %) senken. Ob mehr nötig ist, klärt F74.
5. **Kartenauswahl:** Die Kaufquoten erst nach Punkt 1 auswerten. Erst dann sieht man, welche Karten wirklich gemieden werden.

## Nachtrag B2a1: Kauf bei Gleichstand über den Bot-Seed (2026-12-04)

Der GreedyBot kauft weiter die teuerste bezahlbare Karte (bei gleichen Kosten Einheit vor Ressource vor Zauber), löst aber einen verbleibenden Gleichstand jetzt über seinen eigenen Seed auf statt nach dem Alphabet. Keine Spielwerte geändert.

Vorschau mit `npm run series -- --games-per-setup 100` (24 × 100 Partien, Seeds 1–2400, 74 s, ohne Fehler), verglichen mit der Vorschau aus B1a (gleiche Seeds, alter Bot):

| Kennzahl | B1a (alter Bot) | B2a1 |
| --- | ---: | ---: |
| Morgra | 45,2 % | 39,6 % (37,7–41,6 %) |
| Hauptmann Brann | 31,9 % | 42,4 % (40,4–44,3 %) |
| Ilyra | 19,2 % | 14,8 % |
| Vex | 3,6 % | 3,3 % |
| Siegart Leben / Macht / Limit | 73,5 / 26,5 / 0 % | 63,4 / 36,6 / 0 % |
| Runden (Schnitt) | 9,6 | 10,0 |
| Nie gekaufte Karten | 12 | 1 (Silber) |

Einordnung: Die Kartenvielfalt steigt deutlich (fast jede Karte wird jetzt gekauft; Champion der Arena ist bei Siegern mit 41 % Kaufquote auffällig). Brann gewinnt jetzt am häufigsten, vor allem über Machtsiege; Morgra fällt, bleibt aber über 35 %. Die Abhängigkeit von der Sitzordnung bleibt groß (Brann 27–56 %, Morgra 17–68 % je nach Nachbarn), weil der Anführer noch immer in der Startfront bleibt (nächster Schritt B2a2). Die Zahlen sind eine Vorschau; die belastbare Messung folgt in B2a5 (24 × 500).

## Nachtrag B2a2: Anführer gezielt positionieren (2026-12-04)

Der GreedyBot lässt den Anführer nicht mehr in der Startfront `left` stehen. In der Aufstellung berechnet er je Front den Bedarf (Stärke der gegenüberliegenden Zone minus eigene Stärke ohne den Anführer) und stellt den Anführer in die Front mit dem größten Bedarf. Hat keine Front Rückstand, geht der Anführer in die Mitte. Steht er schon in der Zone mit dem größten Bedarf, bleibt er stehen; verwundete Anführer werden nicht umgestellt. Keine Spielwerte geändert.

Vorschau mit `npm run series -- --games-per-setup 100` (24 × 100 Partien, Seeds 1–2400, 43 s, ohne Fehler), verglichen mit der Vorschau aus B2a1 (gleiche Seeds). Zum Vergleich eine verworfene Variante ohne Mitte (der Anführer bleibt stehen, wenn keine Front Rückstand hat):

| Kennzahl | B2a1 | B2a2 (übernommen) | Variante ohne Mitte |
| --- | ---: | ---: | ---: |
| Hauptmann Brann | 42,4 % | 36,0 % (34,1–37,9 %) | 41,7 % |
| Morgra | 39,6 % | 33,5 % (31,6–35,4 %) | 32,8 % |
| Ilyra | 14,8 % | 17,0 % | 15,5 % |
| Vex | 3,3 % | 13,5 % | 10,0 % |
| Siegart Leben / Macht / Limit | 63,4 / 36,6 / 0 % | 82,7 / 17,3 / 0 % | 72,1 / 27,9 / 0 % |
| Runden (Schnitt) | 10,0 | 9,1 | 9,3 |

Einordnung: Die Siegquoten rücken deutlich zusammen; Vex profitiert am stärksten (3 → 13,5 %), Brann und Morgra liegen knapp an der 35-%-Grenze („unsicher“). Machtsiege werden seltener, weil der Anführer die Mitte nur noch besetzt, wenn beide Fronten ohne ihn gleichauf sind. Die Partien werden etwas kürzer (9,1 Runden). Die Sitzordnung entscheidet weiterhin stark (Brann 25–59 %, Morgra 17–53 % je nach Nachbarn); der Bot reagiert auf das Brett der Vorrunde, und alle Spieler ziehen gleichzeitig. Nächste Schritte: Schattenschritt (B2a3), Astwahl (B2a4), dann die belastbare Messung 24 × 500 (B2a5).

## Nachtrag B2a3: Schattenschritt mit sinnvollem Ziel (2026-12-05)

Vex' Schattenschritt (R-16.6) setzt eine Einheit jetzt **hinter einen angreifbaren Gegner** statt blind auf die hinterste gegnerische Reihe. Der GreedyBot wählt in derselben Frontarena ein freies Feld der gegnerischen Hälfte, das an einen kämpfenden Gegner grenzt; bevorzugt wird ein Feld hinter einem Gegner (von der eigenen Hälfte aus gesehen), dann ein Feld neben einem Fernkämpfer, dann der schwächste angrenzende Gegner. Bewegt werden zuerst Nahkämpfer, die keine Schurken sind (Schurken springen ohnehin, R-9.4), stärkste zuerst; beim Ast „Doppelt“ zwei (Stufe 4: drei) Einheiten auf verschiedene Felder. Ohne Gegner in der Arena (leere Front) geht die Einheit wie bisher auf die hinterste Reihe, dann zählen nur die Buffs der Äste. Die Mitte bleibt außen vor. Keine Spielwerte geändert.

Vorschau mit `npm run series -- --games-per-setup 100` (24 × 100 Partien, Seeds 1–2400, 41 s, ohne Fehler), verglichen mit B2a2 (gleiche Seeds):

| Kennzahl | B2a2 | B2a3 |
| --- | ---: | ---: |
| Hauptmann Brann | 36,0 % | 35,9 % (34,0–37,9 %) |
| Morgra | 33,5 % | 29,1 % (27,3–31,0 %) |
| Ilyra | 17,0 % | 14,6 % |
| Vex | 13,5 % | 20,3 % (18,7–22,0 %) |
| Siegart Leben / Macht / Limit | 82,7 / 17,3 / 0 % | 83,8 / 16,2 / 0 % |
| Runden (Schnitt) | 9,1 | 9,0 |

Einordnung: Vex gewinnt deutlich häufiger (13,5 → 20,3 %), vor allem auf Kosten von Morgra und Ilyra. Nur Brann liegt noch knapp an der 35-%-Grenze („unsicher“). Die Sitzordnung entscheidet weiterhin stark (Brann 23–57 %, Ilyra 6–28 %); wer Vex als Nachbarn hat, verliert jetzt öfter. Rundenzahl und Siegarten bleiben nahezu gleich (zu kurz, kein Rundenlimit). Nächste Schritte: Astwahl (B2a4), dann die belastbare Messung 24 × 500 (B2a5).

## Nachtrag B2a4: Astwahl (2026-12-05)

Der GreedyBot wählt seinen Ast (R-7.7) jetzt selbst, statt beim Aufdecken automatisch den ersten zu bekommen. Er bewertet jeden Ast nach dem Brett nach dem Ausspielen in Stärkepunkten (Angriff × 2 + Leben, wie die übrige Bot-Bewertung) und summiert über die Stufen 2 bis 4, weil die Wahl bleibt: Brann zählt die Stärkung je Einheit mal die eigenen Einheiten in den besten Zonen, Ilyra den Schaden je getroffenem Gegner (gedeckelt durch dessen Leben, Verwunden +4), Morgra Anzahl × Stärke der Geister (Resonanz-Stufe erreicht: +4), Vex die bewegbaren Einheiten (wie der Schattenschritt sie wählt) × (Bewegung 4 + Stärkungen) plus 2 je Beute-Gold. Gleichstand entscheidet der Bot-Seed. Keine Spielwerte geändert.

Gewählte Äste in 240 Partien (alle 24 Sitzordnungen × 10): Brann fast immer „Standhaft“ (238 von 240, sonst „Weite“), Ilyra „Wucht“ 156 / „Kette“ 84, Morgra immer „Schar“, Vex fast immer „Doppelt“ (238, sonst „Hinterhalt“). Bisher bekam jeder automatisch den ersten Ast (Weite, Kette, Doppelt, Schar).

Vorschau mit `npm run series -- --games-per-setup 100` (24 × 100 Partien, Seeds 1–2400, 47 s, ohne Fehler), verglichen mit B2a3 (gleiche Seeds):

| Kennzahl | B2a3 | B2a4 |
| --- | ---: | ---: |
| Hauptmann Brann | 35,9 % | 45,6 % (43,7–47,6 %) |
| Morgra | 29,1 % | 21,7 % (20,1–23,4 %) |
| Vex | 20,3 % | 21,0 % (19,4–22,7 %) |
| Ilyra | 14,6 % | 11,7 % (10,4–13,0 %) |
| Siegart Leben / Macht / Limit | 83,8 / 16,2 / 0 % | 86,6 / 13,4 / 0 % |
| Runden (Schnitt) | 9,0 | 8,7 |

Einordnung: Brann mit „Standhaft“ (+2 Angriff und +4 Leben für alle Einheiten der Zone, auf Stufe 4 +3/+10) ist mit Abstand am stärksten und verfehlt das 35-%-Ziel klar; das ist ein Hinweis für das Tuning in B2b, kein Bot-Fehler. Eine Variante mit höherem Resonanzwert für Morgra (8 statt 4, dann wählt Morgra oft „Seelenband“) spielte schlechter (Morgra 17,9 %, Brann 47,0 %) und wurde verworfen. Die Sitzordnung entscheidet weiter stark (Brann 25–75 %, Ilyra 3–23 % je nach Nachbarn). Nächster Schritt: die belastbare Messung 24 × 500 (B2a5).

## Nachtrag B2a5: Neumessung 24 × 500 mit dem verbesserten Bot (2026-12-05)

Abschluss von **B2a**. Gemessen wurde der GreedyBot mit allen vier Verbesserungen (B2a1 Kauf bei Gleichstand, B2a2 Anführer positionieren, B2a3 Schattenschritt, B2a4 Astwahl). Keine Spielwerte geändert.

- Befehl: `npm run series -- --games-per-setup 500` (Seed 1, also Seeds 1–12.000; 24 Sitzordnungen × 500 = 12.000 Partien), Dauer 218 Sekunden, keine Partie mit Fehler.
- Zusammenfassungs-CSVs in `docs/sim/reihe-2026-12-05/` (gleiche Dateien wie bei B1b). `partien.csv` (5 MB) ist nicht eingecheckt und entsteht mit dem Befehl oben in `sim-output/reihe-1-500/`.
- Die Vorschau aus B2a4 (24 × 100) wird bestätigt: Die Siegquoten liegen höchstens 0,7 Punkte daneben (die Seeds 1–2.400 sind in beiden Messungen enthalten).

### Vergleich mit B1b

| Kennzahl | B1b (alter Bot, 24 × 2.000) | B2a5 (neuer Bot, 24 × 500) | Ziel B-3 |
| --- | ---: | ---: | --- |
| Hauptmann Brann | 32,7 % | **45,8 %** (44,9–46,7 %) – verfehlt | ≤ 35 % |
| Morgra | **44,7 %** | 21,8 % (21,1–22,6 %) | ≤ 35 % |
| Vex | 4,0 % | 20,3 % (19,6–21,0 %) | ≤ 35 % (fair 25 %) |
| Ilyra | 18,6 % | 12,1 % (11,5–12,7 %) | ≤ 35 % (fair 25 %) |
| Siegart Leben / Macht / Limit | 72,3 / 27,7 / 0 % | 86,9 / 13,1 / 0 % | je ≥ 10 % (Limit nach F73 nicht gewertet) |
| Runden Schnitt (Median, Spanne) | 9,6 (9, 6–14) | 8,7 (9, 5–13) | 15–20 |
| Spanne je Sitzordnung (`aufstellungen.csv`) | Morgra 15,8–82,8 %, Ilyra 3,4–53,8 %, Brann 11,6–51,5 %, Vex 0,4–11,6 % | Brann 24,9–77,9 %, Morgra 4,1–47,6 %, Vex 10,2–34,1 %, Ilyra 2,7–24,6 % | – |
| Sitzplätze 0–3 | 24,8–25,3 % | 24,1–26,1 % | – |
| Ø Leben am Ende | Morgra 7,3, andere −2,6 bis 1,5 | Brann 2,6, Morgra −0,8, Vex −1,3, Ilyra −1,9 | – |
| Nie gekaufte Karten | 12 | 1 (Silber) | – |

Rundenverteilung B2a5: 7 Runden 12,5 %, 8 Runden 35,7 %, 9 Runden 29,5 %, 10 Runden 13,8 %, 11 Runden 6,6 %, 12–13 Runden 1,4 %.

Was jeder Anführer jetzt meist kauft (Käufe je Partie): Brann Champion der Arena 1,3, Kopfgeldjäger 0,5, Mondpriesterin 0,5; Ilyra Erzmagier 1,0, Mondpriesterin 0,5, Kopfgeldjäger 0,5; Vex Goldbarren 2,3, Feuerball 0,3, Meisterdieb 0,3; Morgra Goldbarren 2,3, Kopfgeldjäger, Mondpriesterin und Seelenhirte je 0,3. Am seltensten gekauft werden Giftklinge, Geistertrommel, Läutern und Kriegsruf (je unter 2 % der Spieler-Partien).

### Einordnung

1. **Der Ausreißer hat gewechselt: jetzt Brann statt Morgra.** Morgras 45 % in B1b kamen zu großen Teilen von der Schwäche des Bots (Anführer blieb links, Ast „Schar“ immer gewählt, Vex ohne sinnvollen Schattenschritt). Mit dem verbesserten Bot liegt Morgra bei 22 %. Brann gewinnt 46 %, vor allem seit er den Ast „Standhaft“ wählt (B2a4: +2 Angriff und +4 Leben für alle Einheiten seiner Zone, Stufe 4 +3/+10). Das ist der wichtigste Ansatzpunkt für B2b.
2. **Ilyra ist jetzt am schwächsten** (12 %, scheidet in 87 % der Partien aus). Vex hat sich von 4 % auf 20 % erholt und liegt nahe an fair.
3. **Die Sitzordnung entscheidet weiter stark**, aber anders: Brann gewinnt 74 %, wenn Morgra links und Ilyra rechts sitzt, aber nur 27 %, wenn Ilyra links und Vex rechts sitzt. Wer Vex als Nachbarn hat, verliert öfter (Ilyra mit Vex links 3,6–8,4 %, Morgra mit Vex links 4,9–18,8 %). Ein Teil davon bleibt Bot-Verhalten: Alle Spieler ziehen gleichzeitig, und der Bot reagiert auf das Brett der Vorrunde.
4. **Die Partien sind noch kürzer geworden** (8,7 statt 9,6 Runden), Machtsiege seltener (13 %, knapp über der 10-%-Grenze). Der Bot stellt seinen Anführer nur in die Mitte, wenn beide Fronten ohne ihn gleichauf sind (B2a2). Das Rundenziel 15–20 ist weiter weit entfernt (B2c, F74).
5. **Die Kaufzahlen sind jetzt aussagekräftig.** Außer Silber wird jede Karte gekauft. Champion der Arena hat bei Siegern eine doppelt so hohe Kaufquote (38,6 %) wie insgesamt (18,0 %), vor allem durch Brann. Erzmagier umgekehrt (9,3 % bei Siegern, 16,0 % insgesamt), vor allem durch Ilyra.

### Folgerung für B2

- **B2b** zuerst Brann (Ast „Standhaft“, Effektzahlen höchstens ±50 %), dabei Ilyra im Blick (Äste „Wucht“/„Kette“, Kampfeinheit). Morgra und Vex liegen jetzt im Ziel und sollten sich dabei nicht wieder weit von 25 % entfernen.
- **B2c** Rundenzahl: Ausgangspunkt ist jetzt 8,7 Runden; der Abstand zum Ziel ist größer als in B1b. Ohne Antwort auf F74 (Startleben) bleibt das Ziel voraussichtlich unerreichbar.

## Nachtrag B2b1: Branns Ast „Standhaft“ abgeschwächt (2026-12-06)

Erster Tuning-Schritt von **B2b**. Geändert: nur die Effektzahlen von Branns Ast „Standhaft“ in `packages/engine/data/leaders.json`, alle innerhalb ±50 % der Startwerte (B-3, Eintrag in `docs/ENTSCHEIDUNGEN.md`).

| Stufe | Start (bis B2a5) | Jetzt (B2b1) | Änderung |
| --- | --- | --- | --- |
| 2 | +2 Angriff, +4 Leben | +1 Angriff, +2 Leben | −50 % / −50 % |
| 3 | +3 Angriff, +6 Leben | +2 Angriff, +3 Leben | −33 % / −50 % |
| 4 | +3 Angriff, +10 Leben | +2 Angriff, +5 Leben | −33 % / −50 % |

Gemessen wurde jeweils mit `npm run series -- --games-per-setup 100` (24 × 100 = 2.400 Partien, Seeds 1–2.400, je etwa 42 Sekunden).

### Vorschau mit dem normalen Bot

| Kennzahl | Vorher (gleiche Seeds) | Nachher | Ziel B-3 |
| --- | ---: | ---: | --- |
| Hauptmann Brann | 45,6 % (43,7–47,6) | **26,6 %** (24,9–28,4) | ≤ 35 % |
| Morgra | 21,7 % | 31,8 % (30,0–33,7) | ≤ 35 % |
| Vex | 21,0 % | 24,3 % | ≤ 35 % |
| Ilyra | 11,7 % | 17,2 % (15,8–18,8) | ≤ 35 % |
| Siegart Leben / Macht | 86,6 / 13,4 % | 85,5 / 14,5 % | je ≥ 10 % |
| Runden Schnitt | 8,7 | 8,9 | 15–20 |

### Warum der Sprung so groß ist: die Astwahl des Bots

Der Bot bewertet Äste mit einer festen Formel (B2a4: Angriff zählt doppelt, Leben einfach, Summe der Stufen 2–4 je Einheit). „Wucht“ kommt so auf 30 Punkte je Einheit, „Standhaft“ hatte 36. Mit jeder spürbaren Abschwächung fällt „Standhaft“ unter 30, und der Bot wählt stattdessen „Wucht“ (alle Einheiten in einer Zone) oder „Weite“ (mehrere Zonen). Deshalb ergaben alle geprüften Abschwächungen, die „Standhaft“ unter 30 Punkte bringen, in der Vorschau exakt dieselben Zahlen (26,6 %). Die Vorschau misst also eher „Brann ohne Standhaft“ als „Brann mit schwächerem Standhaft“.

Damit das Tuning nicht nur an der Bot-Formel hängt, wurde zusätzlich mit **erzwungenem Ast** gemessen (nur für diese Versuche ein vorübergehender Eingriff in den Bot, danach zurückgesetzt):

| Brann spielt immer … | Startwerte | Standhaft −50 % Leben (+2/+2, +3/+3, +3/+5) | −50 % Leben, Angriff 2 (+2/+2, +2/+3, +2/+5) | **B2b1** (+1/+2, +2/+3, +2/+5) |
| --- | ---: | ---: | ---: | ---: |
| „Standhaft“ | 45,6 % | 39,0 % | 37,1 % | **35,9 %** (34,0–37,9) |
| „Wucht“ | 22,6 % | – | – | – |
| „Weite“ | 35,9 % | – | – | – |

Auch eine Abschwächung um nur −25 % Leben (+2/+3, +3/+4, +3/+7) ließ Brann mit erzwungenem „Standhaft“ bei 42,3 %. Erst die gewählte, fast größtmögliche Abschwächung bringt „Standhaft“ an die Grenze von 35 %. „Standhaft“ bleibt der stärkste Ast, „Wucht“ ist der schwächste.

### Einordnung

1. **Mit dem normalen Bot liegen jetzt alle vier Anführer im Ziel** (17–32 %). Morgra ist von 22 % auf 32 % gestiegen, weil Brann weniger gewinnt; Ilyra hat sich von 12 % auf 17 % erholt.
2. **Ein Spieler, der „Standhaft“ oder „Weite“ gezielt spielt, gewinnt mit Brann noch etwa 36 %.** Leben-Stärkungen sind im Kampf offenbar mehr wert, als die Bot-Formel annimmt. Weitere Schritte am Ast „Standhaft“ sind kaum noch möglich (Stufe 2 steht bei beiden Zahlen an der −50-%-Grenze).
3. **Nächster Schritt (B2b2):** Erzwungene Astwahl als Option der Simulationsreihe einbauen, damit jeder Ast eines Anführers getrennt gemessen werden kann; damit Brann über alle Äste prüfen („Weite“ 35,9 %) und wenn nötig an „Weite“ oder an Branns Grundwerten nachsteuern. Die Bot-Bewertung von Leben dabei überprüfen.

## Nachtrag B2b2a: Jeder Ast einzeln erzwungen (2026-12-07)

**Neue Option:** `npm run series -- --games-per-setup 100 --branch brann:reach` lässt alle GreedyBots, die Brann spielen, immer den Ast „Weite“ wählen (mehrere Anführer: `--branch brann:reach,ilyra:storm`). Alle anderen Anführer wählen wie bisher. Die Engine bleibt unverändert; die Vorgabe ist eine Option des Bots (`forcedBranches`).

**Messung:** je Ast 24 × 100 Partien (Seeds 1–2.400, dieselben Seeds wie die Vorschau in P23), GreedyBots, Werte seit B2b1/P23. In jeder gemessenen Partie erreichten alle Anführer Stufe 2, also gilt die Vorgabe in allen 2.400 Partien. Die Siegquoten-CSVs je Ast liegen in `docs/sim/aeste-2026-12-07/`.

### Siegquote des Anführers mit erzwungenem Ast

| Anführer | Ast | wählt der Bot von sich aus | Siegquote erzwungen | 95-%-Bereich | Bewertung (≤ 35 %) |
| --- | --- | ---: | ---: | ---: | --- |
| Brann | „Weite“ | 22 % | **35,6 %** | 33,7–37,5 % | unsicher |
| Brann | „Wucht“ | 78 % | 21,9 % | 20,3–23,6 % | im Ziel |
| Brann | „Standhaft“ | 0 % | **36,1 %** | 34,2–38,0 % | unsicher |
| Ilyra | „Kette“ | 36 % | 17,9 % | 16,4–19,4 % | im Ziel |
| Ilyra | „Sturm“ | 0 % | **33,7 %** | 31,8–35,6 % | unsicher |
| Ilyra | „Wucht“ | 64 % | 16,6 % | 15,2–18,2 % | im Ziel |
| Vex | „Doppelt“ | 98 % | 23,2 % | 21,5–24,9 % | im Ziel |
| Vex | „Hinterhalt“ | 2 % | 19,9 % | 18,4–21,6 % | im Ziel |
| Vex | „Beute“ | 0 % | 15,9 % | 14,5–17,4 % | im Ziel |
| Morgra | „Schar“ | 100 % | 34,1 % | 32,3–36,0 % | unsicher |
| Morgra | „Ahnen“ | 0 % | 26,7 % | 25,0–28,5 % | im Ziel |
| Morgra | „Seelenband“ | 0 % | 20,7 % | 19,1–22,3 % | im Ziel |
| *alle normal* | – | – | Brann 25,7 / Ilyra 17,0 / Vex 23,1 / Morgra 34,1 % | – | – |

„Wählt der Bot von sich aus“: Anteil der 2.400 Partien derselben Seeds, in denen der normale GreedyBot am Ende diesen Ast hatte (einmalige Auszählung, nicht Teil der CSVs).

### Wirkung auf die anderen Anführer

| Erzwungen | Brann | Ilyra | Vex | Morgra |
| --- | ---: | ---: | ---: | ---: |
| Brann „Weite“ | 35,6 % | 14,7 % | 20,1 % | 29,5 % |
| Brann „Wucht“ | 21,9 % | 17,8 % | 24,7 % | **35,6 %** |
| Brann „Standhaft“ | 36,1 % | 14,8 % | 22,5 % | 26,5 % |
| Ilyra „Sturm“ | 18,8 % | 33,7 % | 21,9 % | 25,7 % |
| Vex „Hinterhalt“ | 24,3 % | 18,3 % | 19,9 % | **37,6 %** |
| Vex „Beute“ | 24,5 % | 19,9 % | 15,9 % | **39,7 %** |
| Morgra „Ahnen“ | 31,7 % | 17,1 % | 24,4 % | 26,7 % |
| Morgra „Seelenband“ | 32,6 % | 19,2 % | 27,5 % | 20,7 % |

Siegarten in allen Messungen: Leben 85–87 %, Macht 12,5–15,2 % (Ziel je ≥ 10 %); Runden im Schnitt 8,8–9,1 (Ziel 15–20, unverändert verfehlt).

### Einordnung

1. **Brann ist mit zwei von drei Ästen an der Grenze.** „Standhaft“ (36,1 %) und „Weite“ (35,6 %) liegen knapp über 35 %, der 95-%-Bereich reicht auf beide Seiten. „Standhaft“ ist bei Stufe 2 schon an der −50-%-Grenze (B2b1); Spielraum gibt es noch bei „Weite“ und bei Branns Grundwerten. Das ist B2b2b.
2. **Der Bot wählt bei Brann und Ilyra meist den schwächsten Ast.** Brann nimmt zu 78 % „Wucht“ (21,9 %), Ilyra zu 64 % „Wucht“ (16,6 %) und nie „Sturm“ (33,7 %). Die Formel aus B2a4 (Angriff doppelt, Leben einfach, Summe über die Einheiten einer Zone) bevorzugt also Äste, die im Kampf wenig bringen. Die normale Messung unterschätzt deshalb Brann und vor allem Ilyra. Ilyras niedrige Quote (17 %) ist zu einem großen Teil ein Bot-Effekt und kein Grund, Ilyra stärker zu machen.
3. **Morgras 34 % hängen an „Schar“.** Der Bot wählt immer „Schar“; „Ahnen“ und „Seelenband“ sind deutlich schwächer. Morgra steigt über 35 %, sobald ein Nachbar schwächer spielt (Brann „Wucht“, Vex „Hinterhalt“/„Beute“). Für B2b3 ist „Schar“ der Ansatzpunkt, nicht Morgras Grundwerte.
4. **Vex' Äste liegen alle im Ziel**, „Doppelt“ ist der beste und wird fast immer gewählt; „Beute“ ist mit 15,9 % der schwächste Ast im Spiel.
5. **Vorschlag für B2b2b:** zuerst die Astbewertung des Bots an die Messung anpassen (technisch, ohne Regeländerung), damit die normale Messung zeigt, was ein guter Spieler erreicht; danach Brann („Weite“ oder Grundwerte) nachsteuern und mit erzwungenen Ästen gegenprüfen. Ilyra und Morgra folgen in B2b3.

## Nachtrag B2b2b1: Astbewertung des Bots an der Messung ausgerichtet (2026-12-07)

**Anlass:** Die Messung B2b2a zeigte, dass der GreedyBot bei Brann und Ilyra meist den schwächsten Ast wählte. Damit unterschätzte die normale Messung, was ein guter Spieler mit diesen Anführern erreicht. Geändert wurde nur die Bewertung im Bot (`packages/engine/src/bots/greedyBot.ts`); Regeln, Karten- und Anführerwerte sind unverändert.

**Was der Bot jetzt anders rechnet:**

1. **Stärkungen (Brann):** Der Wert einer Einheit ist ungefähr „wirksamer Angriff × Leben“. Angriff zählt dabei nur bis zu den durchschnittlichen Leben der kämpfenden Gegner-Einheiten; mehr Angriff tötet nicht schneller. Vorher zählte jeder Angriffspunkt doppelt und jeder Lebenspunkt einfach, egal wie klein die Gegner waren. Gegen die kleinen Einheiten des Spiels (im Mittel etwa 2 Angriff und 4 Leben) verliert „Wucht“ (+4 Angriff) dadurch viel Wert, „Standhaft“ (Angriff und Leben) kaum.
2. **Schaden (Ilyra):** Ilyra wählt ihr Zielfeld in der Planung, die Gegner planen aber gleichzeitig und können Einheiten setzen oder bewegen (R-8.1; Vex' Schattenschritt löst sogar vor dem Schaden aus, R-8.2). Der Bot rechnet deshalb damit, dass ein Gegner nur zu 30 % noch auf seinem Feld steht und sich der Rest auf die Nachbarfelder verteilt. Flächenschaden („Sturm“: Feld und Nachbarn) trifft damit verlässlicher als Einzelfelder („Kette“, „Wucht“). Den Anteil 30 % habe ich an der Messung gewählt: mit 50 % wählte Ilyra nur in der Hälfte der Partien „Sturm“ (Siegquote 21,5 %), mit 30 % fast immer (26,0 %).
3. **Neu in der Simulationsreihe:** `partien.csv` hat eine Spalte `branch` (Ast am Partieende), die Zusammenfassung eine Tabelle „Gewählte Äste“ und es gibt `aeste.csv` (Anteil und Siegquote je Ast). Die Siegquote „mit Ast“ ist keine Ast-Stärke, weil der Bot je nach Lage wählt; dafür bleibt `--branch`.

**Messung:** 24 × 100 Partien (Seeds 1–2.400, wie B2b2a), GreedyBots; normal und jeder Ast einzeln erzwungen. CSVs in `docs/sim/aeste-2026-12-07b/` (`anfuehrer-<anführer>-<ast>.csv`, `anfuehrer-normal.csv`, `aeste-normal.csv`, zum Vergleich `aeste-normal-vorher.csv`).

### Welchen Ast der Bot wählt

| Anführer | Ast | vorher (B2b2a) | jetzt | erzwungen vorher | erzwungen jetzt |
| --- | --- | ---: | ---: | ---: | ---: |
| Brann | „Weite“ | 22 % | 0 % | 35,6 % | 26,4 % |
| Brann | „Wucht“ | 78 % | 0 % | 21,9 % | 14,9 % |
| Brann | „Standhaft“ | 0 % | **100 %** | 36,1 % | **31,5 %** |
| Ilyra | „Kette“ | 36 % | 1 % | 17,9 % | 15,1 % |
| Ilyra | „Sturm“ | 0 % | **98 %** | 33,7 % | **26,1 %** |
| Ilyra | „Wucht“ | 64 % | 1 % | 16,6 % | 14,5 % |
| Vex | „Doppelt“ | 98 % | **98 %** | 23,2 % | **20,0 %** |
| Vex | „Hinterhalt“ | 2 % | 2 % | 19,9 % | 16,0 % |
| Vex | „Beute“ | 0 % | 0 % | 15,9 % | 10,9 % |
| Morgra | „Schar“ | 100 % | **100 %** | 34,1 % | **22,7 %** |
| Morgra | „Ahnen“ | 0 % | 0 % | 26,7 % | 20,3 % |
| Morgra | „Seelenband“ | 0 % | 0 % | 20,7 % | 13,8 % |

„Erzwungen“: Siegquote des Anführers, wenn er immer diesen Ast nimmt; die anderen Anführer wählen selbst (vorher mit der alten, jetzt mit der neuen Bewertung). Die erzwungenen Werte sind jetzt niedriger, weil die Gegner besser wählen.

### Siegquote normal

| | Brann | Ilyra | Vex | Morgra | Runden Ø | Machtsiege |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vorher (B2b2a) | 25,7 % | 17,0 % | 23,1 % | 34,1 % | 9,0 | 13,1 % |
| jetzt | **31,5 %** (29,6–33,3) | **26,0 %** (24,3–27,8) | **19,8 %** (18,3–21,5) | **22,7 %** (21,0–24,4) | 8,9 | 12,4 % |

### Wirkung auf die Nachbarn (Brann)

Brann steigt über 35 %, wenn ein anderer Anführer einen schwachen Ast spielt: Ilyra „Kette“ erzwungen → Brann 36,9 %, Ilyra „Wucht“ → 35,9 %, Morgra „Seelenband“ → 36,2 %. Mit den Ästen, die der Bot von sich aus wählt, bleibt Brann bei 31,5 %.

### Einordnung

1. **Jeder Anführer wählt jetzt seinen stärksten Ast**, und der Bot spielt damit näher an dem, was ein guter Spieler erreicht. Die Abnahme von B2b2b („kein erzwungener Ast über 35 %“) ist für die Anführer selbst erfüllt.
2. **Ilyras niedrige Quote war ein Bot-Effekt**, wie in B2b2a vermutet: mit „Sturm“ liegt sie bei 26 %.
3. **Morgras 34 % waren zum Teil ein Effekt der schwachen Nachbarn:** Mit besser spielendem Brann und Ilyra fällt Morgra auf 22,7 %, auch mit „Schar“.
4. **Brann bleibt der stärkste Anführer (31,5 %)**, aber im Ziel. Weil der 95-%-Bereich bei 100 Partien je Sitzordnung bis 33,3 % reicht und Brann bei schwachen Nachbarn über 35 % kommt, prüft B2b2b2 das mit 24 × 500, bevor etwas getunt wird.
5. Siegarten und Rundenzahl ändern sich kaum (Leben 87,6 %, Macht 12,4 %, Ø 8,9 Runden; B2c bleibt offen).

## Nachtrag B2b2b2: Brann mit dem neuen Bot bestätigt (2026-12-07)

**Frage:** Liegt Brann mit dem Bot aus B2b2b1 auch in der großen Messung sicher unter 35 %? Die Vorschau (24 × 100) ergab 31,5 % mit 95-%-Bereich bis 33,3 %. **Keine Spielwerte geändert.**

- Befehl: `npm run series -- --games-per-setup 500` (Seeds 1–12.000, wie B2a5; 24 Sitzordnungen × 500 = 12.000 Partien), Dauer 393 Sekunden, keine Partie mit Fehler.
- Zusammenfassungs-CSVs in `docs/sim/reihe-2026-12-07/` (wie B2a5, zusätzlich `aeste.csv`). `partien.csv` ist nicht eingecheckt und entsteht mit dem Befehl oben in `sim-output/reihe-1-500/`.

### Ergebnis

| Kennzahl | B2a5 (24 × 500, alter Ast-Bot) | Vorschau B2b2b1 (24 × 100) | **B2b2b2 (24 × 500)** | Ziel B-3 |
| --- | ---: | ---: | ---: | --- |
| Hauptmann Brann | 45,8 % | 31,5 % | **31,3 %** (30,5–32,2 %) | ≤ 35 % |
| Ilyra | 12,1 % | 26,0 % | **26,1 %** (25,3–26,8 %) | ≤ 35 % (fair 25 %) |
| Morgra | 21,8 % | 22,7 % | **23,5 %** (22,8–24,3 %) | ≤ 35 % |
| Vex | 20,3 % | 19,8 % | **19,1 %** (18,4–19,8 %) | ≤ 35 % (fair 25 %) |
| Siegart Leben / Macht / Limit | 86,9 / 13,1 / 0 % | 87,6 / 12,4 / 0 % | 86,8 / 13,2 / 0 % | je ≥ 10 % (Limit nach F73 nicht gewertet) |
| Runden Schnitt (Median, Spanne) | 8,7 (9, 5–13) | 8,9 | 8,9 (9, 6–14) | 15–20 |
| Sitzplätze 0–3 | 24,1–26,1 % | – | 24,1–25,6 % | – |
| Gewählter Ast | – | Brann/Ilyra/Vex/Morgra 100/98/98/100 % stärkster Ast | Brann „Standhaft“ 100 %, Ilyra „Sturm“ 98,4 %, Vex „Doppelt“ 98,0 %, Morgra „Schar“ 100 % | – |

Rundenverteilung: 6 Runden 0,3 %, 7 Runden 10,1 %, 8 Runden 31,3 %, 9 Runden 29,3 %, 10 Runden 16,6 %, 11 Runden 8,7 %, 12–14 Runden 3,5 %.

### Sitzordnung und Nachbarn

Die Siegquote hängt weiter stark davon ab, wer neben wem sitzt (`aufstellungen.csv`, `nachbarn.csv`):

| Anführer | Spanne je Sitzordnung | Sitzordnungen über 35 % |
| --- | ---: | ---: |
| Brann | 16,4–62,1 % | 8 von 24 |
| Ilyra | 10,0–52,5 % | 8 von 24 |
| Morgra | 6,1–48,4 % | 4 von 24 |
| Vex | 10,6–27,4 % | 0 von 24 |

Brann ist am stärksten, wenn Vex nicht sein Nachbar ist: links Morgra, rechts Ilyra 58,1 %; links Ilyra, rechts Morgra 49,0 %. Sitzt Vex neben ihm, gewinnt Brann nur 17,7–24,9 %. Umgekehrt ist Vex' Nachbarschaft für alle anderen ungünstig (Morgra mit Vex links und Brann rechts 7,0 %).

### Einordnung

1. **Brann ist bestätigt und braucht kein Tuning.** Der 95-%-Bereich (30,5–32,2 %) liegt klar unter 35 %. Nach der Abnahme von B2b2b2 bleibt „Standhaft“ unverändert.
2. **Die Vorschau mit 24 × 100 war verlässlich:** Alle vier Siegquoten liegen höchstens 0,8 Punkte neben der Vorschau.
3. **Alle Anführer liegen im Ziel.** Ilyra (26,1 %) und Morgra (23,5 %) brauchen nach dieser Messung kein Tuning; das prüft B2b3 formal. Vex ist mit 19,1 % der schwächste Anführer, liegt aber im Ziel; B2b3 soll ihn „nahe 25 %“ halten.
4. **Die Sitzordnung bleibt ein großer Faktor** (Brann 16–62 %). Das ist kein Ziel von B-3 (dort zählt die Siegquote über alle Sitzordnungen), sollte Jan aber bekannt sein: Vex bremst seine Nachbarn deutlich.
5. **Partien bleiben zu kurz** (Ø 8,9 Runden statt 15–20) – unverändert offen für B2c bzw. Frage F74.

## Nachtrag B2b3: Ilyra und Morgra geprüft, Vex gestärkt (2026-12-08)

**Frage:** Brauchen Ilyra und Morgra nach der Bestätigung B2b2b2 noch Tuning, und wie bleibt Vex nahe 25 %?

**Ilyra und Morgra:** In der großen Messung B2b2b2 (24 × 500) liegen Ilyra bei 26,1 % (25,3–26,8 %) und Morgra bei 23,5 % (22,8–24,3 %). Beide sind nahe am fairen Wert 25 % und weit unter 35 %; **keine Änderung**.

**Vex:** 19,1 % (18,4–19,8 %), der ganze Bereich liegt unter 20 %. Geprüft wurden einzelne Zahlen von Vex (Startwerte Angriff 4, Leben 6, Durchbruch 3, Rückenstich Faktor 2), jeweils Vorschau 24 × 100 mit den Seeds 1–2400 (gleiche Seeds wie die Vorschau B2b2b1):

| Variante | Brann | Ilyra | Vex | Morgra | Machtsiege | Ø Runden |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vorher (Vorschau B2b2b1) | 31,5 % | 26,0 % | 19,8 % | 22,7 % | 12,4 % | 8,9 |
| **Leben 7 (+17 %), übernommen** | 29,8 % | 25,7 % | **22,2 %** (20,6–23,9 %) | 22,4 % | 11,8 % | 8,9 |
| Leben 8 (+33 %) | 30,2 % | 25,2 % | 21,8 % | 22,8 % | 11,5 % | 8,9 |
| Leben 9 (+50 %) | 29,2 % | 25,4 % | 22,7 % | 22,7 % | 11,5 % | 8,8 |
| Durchbruch 4 (+33 %) | 30,3 % | 24,0 % | 24,4 % | 21,4 % | **10,3 %** (9,1–11,5 %) | 8,7 |
| Rückenstich Faktor 3 (+50 %) | 31,3 % | 26,1 % | 19,9 % | 22,7 % | 12,4 % | 8,9 |
| Leben 7 und Faktor 3 | 29,5 % | 25,7 % | 22,4 % | 22,4 % | 11,6 % | 8,9 |

**Einordnung:**

1. **Mehr Leben hilft Vex, aber nur bis etwa 22 %.** Ab 7 Leben bringt jedes weitere Leben nichts mehr messbar (alle Bereiche überlappen). Deshalb die kleinste wirksame Änderung: **Leben 6 → 7**.
2. **Der Rückenstich ist kein Hebel.** Faktor 3 ändert nichts; die Mana-Fähigkeit des Anführers löst offenbar zu selten aus, um zu zählen.
3. **Durchbruch 4 bringt Vex am nächsten an 25 %**, kostet aber Machtsiege (10,3 %, Bereich unter 10 % möglich) und verkürzt die Partien (8,7 Runden). Beides arbeitet gegen B-3 und gegen B2c. Nicht übernommen; kann nach B2c erneut geprüft werden.
4. Vex bleibt mit 22 % der schwächste Anführer, alle vier liegen zwischen 22 und 30 %. Die Abschlussmessung 24 × 500 folgt in B2b4.

Zusammenfassungs-CSVs der Vorschau mit Leben 7: `docs/sim/vorschau-2026-12-08/`.

## Nachtrag B2b4: Abschlussmessung B2b (2026-12-08)

**Frage:** Bestätigt die große Messung den Stand nach B2b1–B2b3 (Brann „Standhaft“ abgeschwächt, Bot-Astwahl verbessert, Vex Leben 7)? **Keine Spielwerte geändert.**

- Befehl: `npm run series -- --games-per-setup 500` (Seeds 1–12.000, wie B2a5 und B2b2b2; 24 Sitzordnungen × 500 = 12.000 Partien), Dauer 215 Sekunden, keine Partie mit Fehler.
- Zusammenfassungs-CSVs in `docs/sim/reihe-2026-12-08/` (gleiche Dateien wie `reihe-2026-12-07/`). `partien.csv` ist nicht eingecheckt und entsteht mit dem Befehl oben in `sim-output/reihe-1-500/`.

### Ergebnis

| Kennzahl | B2a5 (Start B2b) | B2b2b2 (Vex Leben 6) | Vorschau B2b3 (24 × 100) | **B2b4 (24 × 500)** | Ziel B-3 |
| --- | ---: | ---: | ---: | ---: | --- |
| Hauptmann Brann | 45,8 % | 31,3 % | 29,8 % | **30,1 %** (29,3–30,9 %) | ≤ 35 % |
| Ilyra | 12,1 % | 26,1 % | 25,7 % | **25,4 %** (24,6–26,2 %) | ≤ 35 % (fair 25 %) |
| Morgra | 21,8 % | 23,5 % | 22,4 % | **23,2 %** (22,5–24,0 %) | ≤ 35 % |
| Vex | 20,3 % | 19,1 % | 22,2 % | **21,3 %** (20,5–22,0 %) | ≤ 35 % (fair 25 %) |
| Siegart Leben / Macht / Limit | 86,9 / 13,1 / 0 % | 86,8 / 13,2 / 0 % | 88,2 / 11,8 / 0 % | 87,2 / 12,8 / 0 % | je ≥ 10 % (Limit nach F73 nicht gewertet) |
| Runden Schnitt (Median, Spanne) | 8,7 (9, 5–13) | 8,9 (9, 6–14) | 8,9 | 8,9 (9, 6–14) | 15–20 |
| Sitzplätze 0–3 | 24,1–26,1 % | 24,1–25,6 % | – | 24,1–25,6 % | – |
| Gewählter Ast | – | Standhaft 100 / Sturm 98,4 / Doppelt 98,0 / Schar 100 % | – | Standhaft 100 / Sturm 98,4 / Doppelt 97,9 / Schar 100 % | – |

Rundenverteilung: 6 Runden 0,4 %, 7 Runden 11,3 %, 8 Runden 32,2 %, 9 Runden 29,0 %, 10 Runden 16,1 %, 11 Runden 8,0 %, 12–14 Runden 3,0 %.

### Sitzordnung

| Anführer | Spanne je Sitzordnung | Sitzordnungen über 35 % |
| --- | ---: | ---: |
| Brann | 14,0–64,9 % | 8 von 24 |
| Ilyra | 8,6–53,5 % | 8 von 24 |
| Morgra | 4,9–49,0 % | 5 von 24 |
| Vex | 12,0–28,3 % | 0 von 24 |

Wie in B2b2b2 bremst Vex seine Nachbarn: Brann gewinnt ohne Vex als Nachbarn 49,7–59,7 %, mit Vex daneben 15,4–22,3 %; Morgra mit Vex links und Brann rechts nur 6,0 %.

### Einordnung

1. **B2b ist abgeschlossen.** Alle vier Anführer liegen sicher unter 35 % (höchster 95-%-Bereich: Brann bis 30,9 %), die Spanne zwischen stärkstem und schwächstem Anführer ist von 33,7 Punkten (B2a5) auf 8,8 Punkte geschrumpft.
2. **Vex Leben 7 wirkt, etwas schwächer als in der Vorschau:** 19,1 → 21,3 % (Vorschau 22,2 %; die Bereiche überlappen). Vex bleibt der schwächste Anführer, aber im Ziel. Weiteres Nachsteuern an Vex (z. B. Durchbruch 4, siehe B2b3) erst zusammen mit B2c prüfen, weil es die Partiedauer betrifft.
3. **Die Vorschau 24 × 100 bleibt verlässlich:** Alle Werte liegen höchstens 0,9 Punkte neben der Vorschau B2b3.
4. **Offen:** Partien dauern weiter nur 8,9 Runden (Ziel 15–20, B2c und Frage F74); die Sitzordnung wirkt stark (siehe oben), ist aber kein Ziel von B-3.

## Nachtrag B2c1: Hebel für die Rundenzahl gemessen (2026-12-08)

**Ziel:** Vor jeder Datenänderung messen, wie weit die freigegebenen Stellschrauben (F74: Machtsieg, Durchbruch der Karten, Grundschaden; Startleben bleiben 30) die Partien verlängern.

**Werkzeug:** Die Simulationsreihe kennt jetzt Messvarianten, die nur im Speicher gelten (`tools/sim/src/variant.ts`, `packages/engine/data/` bleibt unverändert):

- `--set pfad=wert[,…]` setzt Zahlen in `config.json`, z. B. `--set powerToWin=6,baseDamage.rampStartsAfterRound=15`.
- `--breakthrough-factor f` multipliziert `breakthrough` aller Karten und Anführer mit `f` (gerundet, x,5 aufwärts; 0 bleibt 0, ein Wert über 0 bleibt mindestens 1). Mit `0.5` ergibt das die größte erlaubte Senkung (−50 %, B-3): 2 → 1, 3 → 2, 4 → 2, 5 → 3; Durchbruch 1 (Rekrut, Söldner, Geister, Goblin, Brann, Ilyra) kann nicht sinken.

**Messung:** je 24 × 100 Partien, Seeds 1–2.400, GreedyBots (gleiche Seeds wie die Vorschau B2b3; die Basis stimmt mit ihr genau überein). CSV: `docs/sim/hebel-2026-12-08/hebel.csv`.

| Variante | Brann | Ilyra | Vex | Morgra | Machtsiege | Ø Runden (Median, Spanne) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Basis (Stand B2b4) | 29,8 % | 25,7 % | 22,2 % | 22,4 % | 11,8 % | 8,9 (9, 6–13) |
| Durchbruch × 0,5 | 33,1 % | 28,4 % | 13,7 % | 24,9 % | 21,5 % | 9,8 (10, 7–14) |
| Machtsieg 7 | 29,2 % | 25,8 % | 22,5 % | 22,5 % | **2,5 %** | 9,0 (9, 6–13) |
| Durchbruch × 0,5 + Machtsieg 7 | 31,7 % | 28,7 % | 14,2 % | 25,3 % | **5,8 %** | 10,1 (10, 7–14) |
| Grundschaden-Anstieg erst nach Runde 15 | 29,8 % | 25,6 % | 22,3 % | 22,4 % | 12,7 % | 8,9 (9, 6–16) |
| Durchbruch × 0,5 + Grundschaden ab 15 | 33,4 % | 28,1 % | 13,7 % | 24,7 % | 22,7 % | 9,8 (10, 7–16) |
| **Durchbruch × 0,5 + Grundschaden ab 15 + Machtsieg 6** | 32,3 % | 28,0 % | **14,3 %** | 25,4 % | 13,1 % | **10,1** (10, 7–16) |
| *zum Vergleich, nicht freigegeben:* Kapazität 4 | 28,0 % | 22,9 % | 23,6 % | 25,4 % | 12,2 % | 9,0 (9, 6–13) |
| *zum Vergleich, nicht freigegeben:* Kapazität 3 | 26,5 % | 19,2 % | 23,8 % | 30,5 % | 16,1 % | 9,2 (9, 6–13) |
| *zum Vergleich:* alles zusammen inkl. Kapazität 3 | 29,8 % | 19,6 % | 16,7 % | 33,9 % | 17,5 % | 10,4 (10, 7–16) |

Die Kapazität (R-3.6) ist zwar ein [TUNING]-Wert, gehört aber nicht zu den Hebeln, die der Standard zu F74 für B2 nennt; sie wurde nur zur Einordnung gemessen.

**Woher der Schaden kommt** (einmalige Auswertung der Ereignisse `breakthrough_damage` in 480 Partien, Seeds 1–480, mit einem Hilfsskript, das nicht im Repository bleibt):

| | Basis | Alles zusammen (inkl. Kapazität 3) |
| --- | ---: | ---: |
| Verlorene Fronten je Partie | 31,8 | 38,0 |
| Verlorene Fronten je Spieler und Runde | 0,90 | 0,91 |
| Leben je verlorener Front (Durchbruch + Grundschaden) | 3,8 (2,8 + 1,0) | 3,1 (2,1 + 1,0) |
| Leere Fronten (R-10.2) | selten (unter 4 %) | selten |
| Leben, die Karten selbst kosten (`life_paid`) | fast keine | fast keine |

### Einordnung

1. **Das Ziel 15–20 Runden ist mit den freigegebenen Hebeln nicht erreichbar.** Die beste zulässige Kombination bringt 10,1 statt 8,9 Runden. Fast jede Front wird entschieden, und jeder Spieler verliert im Schnitt 0,9 Fronten je Runde. Mit 30 Leben müsste eine Niederlage für 15–20 Runden nur etwa 30 / (17,5 × 0,9) ≈ 1,9 Leben kosten; schon der Grundschaden allein ist 1, und der Durchbruch bleibt auch bei −50 % bei etwa 2,1 (viele Einheiten haben Durchbruch 1, ★2 verdoppelt ihn, Geister und Goblins zählen mit).
2. **Durchbruch −50 % ist der einzige spürbare Hebel (+0,9 Runden), trifft aber Vex hart** (22,2 → 13,7 %): Sein eigener Durchbruch sinkt 3 → 2, Meisterdieb und Kopfgeldjäger verlieren am meisten. Gleichzeitig steigen die Machtsiege auf über 20 %, weil das Leben langsamer sinkt, die Mitte aber gleich schnell Macht bringt.
3. **Machtsieg 7 allein bringt nichts** (+0,1 Runden) und drückt die Machtsiege unter 10 % (2,5 %). Mit Durchbruch −50 % passt **Machtsieg 6**: Machtsiege 13,1 %.
4. **Grundschaden später ansteigen lassen wirkt praktisch nicht**, weil kaum eine Partie Runde 11 erreicht; erst bei längeren Partien wird dieser Hebel wichtig (dann eher als Bremse gegen zu lange Partien).
5. **Kapazität 3** würde Morgra stärken (Geister zählen nicht, R-3.6) und verlängert kaum (9,2 Runden).

**Vorschlag für B2c2** (keine Datenänderung in B2c1): Durchbruch nicht pauschal, sondern gezielt senken (Karten mit hohem Durchbruch, Vex' eigener Durchbruch möglichst nicht), Machtsieg so wählen, dass die Machtsiege bei 10–20 % bleiben, und dabei alle Anführer nahe 25 % halten. Ob das Rundenziel geändert oder ein weiterer Hebel freigegeben wird, klärt **F76**.

## Nachtrag B2c2: Durchbruch gezielt gesenkt (2026-12-09)

**Ziel (Standard zu F76):** mit den freigegebenen Hebeln möglichst viele Runden, alle Anführer höchstens 35 % und möglichst nahe 25 % (keiner unter 20 %), Machtsiege 10–20 %.

**Werkzeug:** neue Messoption `--card id.pfad=wert[,…]` für einzelne Werte von Karten oder Anführern, nur im Speicher (z. B. `--card master_thief.stats.breakthrough=3,vex.stats.hp=8`). Sie gilt nach `--breakthrough-factor`, ein Einzelwert gewinnt also.

**Messung:** je 24 × 100 Partien, Seeds 1–2.400, GreedyBots (gleiche Seeds wie B2c1; die Basis stimmt mit B2c1 genau überein). Gesenkt wurden die sieben Karten mit Durchbruch 2 oder mehr, jeweils so weit, wie B-3 erlaubt (Meisterdieb 5 → 3 statt 2,5). Durchbruch 1 kann nicht weiter sinken. CSV: `docs/sim/hebel-2026-12-09/hebel.csv`.

| Variante | Brann | Ilyra | Vex | Morgra | Machtsiege | Ø Runden (Median, Spanne) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Basis (Stand B2b4) | 29,8 % | 25,7 % | 22,2 % | 22,4 % | 11,8 % | 8,9 (9, 6–13) |
| nur Funkenreiter 3 → 2 | 29,3 % | 25,5 % | 22,3 % | 23,0 % | 12,1 % | 8,9 (9, 6–13) |
| nur Goblin-Plänkler 2 → 1 | 29,8 % | 25,8 % | 21,7 % | 22,8 % | 11,8 % | 8,9 (9, 6–13) |
| nur Taschendieb 2 → 1 | 32,0 % | 27,1 % | **18,1 %** | 22,7 % | 14,1 % | 9,0 (9, 6–13) |
| nur Kopfgeldjäger 4 → 2 | 30,3 % | 24,9 % | 22,7 % | 22,1 % | 13,7 % | 9,1 (9, 6–14) |
| nur Klingentänzerin 3 → 2 | 30,0 % | 25,1 % | 22,3 % | 22,7 % | 12,0 % | 8,9 (9, 6–13) |
| nur Champion der Arena 3 → 2 | 29,7 % | 26,0 % | 22,1 % | 22,3 % | 12,1 % | 8,9 (9, 6–13) |
| nur Meisterdieb 5 → 3 | 29,8 % | 25,6 % | 22,1 % | 22,6 % | 11,9 % | 8,9 (9, 6–13) |
| alle 7 hohen Durchbrüche (−33 bis −50 %) | 31,0 % | 27,0 % | 18,3 % | 23,7 % | 17,6 % | 9,5 (9, 7–14) |
| alle 7 + Machtsieg 6 | 30,3 % | 26,5 % | 19,0 % | 24,2 % | 9,3 % | 9,6 (9, 7–14) |
| alle 7 + Grundschaden ab 15 | 31,2 % | 26,8 % | 18,5 % | 23,5 % | 18,4 % | 9,5 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Machtsieg 6 | 30,3 % | 26,4 % | 19,3 % | 23,9 % | 10,2 % | 9,7 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Meisterdieb 4 | 31,2 % | 26,9 % | 18,3 % | 23,6 % | 18,3 % | 9,5 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Vex Leben 8 | 30,8 % | 27,3 % | 17,9 % | 24,0 % | 17,0 % | 9,5 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Machtsieg 6 + Vex Leben 8 | 30,4 % | 27,0 % | 18,5 % | 24,1 % | 9,3 % | 9,7 (10, 7–16) |
| alle 7 + Grundschaden ab 15 + Vex Angriff 5 | 29,2 % | 28,5 % | 16,9 % | 25,5 % | 16,9 % | 9,5 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Machtsieg 6 + Vex Angriff 5 | 28,6 % | 28,4 % | 17,0 % | 26,1 % | 8,9 % | 9,7 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Vex Durchbruch 4 | 28,1 % | 23,9 % | 25,0 % | 23,1 % | 15,2 % | 9,2 (9, 7–16) |
| alle 7 + Grundschaden ab 15 + Machtsieg 6 + Vex Durchbruch 4 | 28,1 % | 23,7 % | 25,1 % | 23,1 % | 8,2 % | 9,4 (9, 7–16) |
| 6 ohne Taschendieb | 29,6 % | 24,3 % | 22,6 % | 23,5 % | 15,1 % | 9,3 (9, 7–14) |
| 6 ohne Taschendieb + Grundschaden ab 13 | 29,6 % | 24,3 % | 22,7 % | 23,3 % | 15,9 % | 9,3 (9, 7–15) |
| **6 ohne Taschendieb + Grundschaden ab 15 (übernommen)** | 29,6 % | 24,3 % | 22,7 % | 23,3 % | 15,9 % | **9,3** (9, 7–16) |
| 6 ohne Taschendieb + Grundschaden ab 15 + Machtsieg 6 | 28,9 % | 24,5 % | 23,3 % | 23,3 % | **8,3 %** | 9,5 (9, 7–16) |
| **Vorschau mit den neuen Daten (ohne Variante)** | **29,6 %** | **24,3 %** | **22,7 %** | **23,3 %** | **15,9 %** | **9,3** (9, 7–16) |

### Einordnung

1. **Übernommen:** Funkenreiter 3 → 2, Goblin-Plänkler 2 → 1, Kopfgeldjäger 4 → 2, Klingentänzerin 3 → 2, Champion der Arena 3 → 2, Meisterdieb 5 → 3 und Grundschaden-Anstieg erst nach Runde 15. Die Partien dauern **9,3 statt 8,9 Runden**, die längsten 16 statt 13. Alle Anführer liegen zwischen 22,7 und 29,6 %, die Machtsiege bei 15,9 %.
2. **Der Taschendieb ist Vex' Startkarte** (Startkarte der Schurken, zwei Stück im Startdeck). Einzeln gesenkt ändert nur er die Siegquoten spürbar (Vex 22,2 → 18,1 %); die anderen sechs Karten kosten Vex fast nichts. Ohne den Taschendieb gehen 0,2 Runden verloren (9,5 → 9,3), dafür bleibt Vex über 20 %.
3. **Vex lässt sich mit den Taschendieb-Senkungen nicht gut ausgleichen.** Vex Leben 8 oder Angriff 5 helfen nicht (17,9 / 16,9 %). Vex Durchbruch 4 bringt ihn auf 25 %, verkürzt die Partien aber wieder auf 9,2 Runden.
4. **Machtsieg bleibt 5.** Mit 6 dauern die Partien 0,2 Runden länger, aber die Machtsiege fallen auf 8,3 % (Ziel mindestens 10 %). Die Variante mit allen sieben Karten und Machtsieg 6 (9,7 Runden, Machtsiege 10,2 %) scheidet aus, weil Vex auf 19,3 % fällt.
5. **Der späte Grundschaden ändert den Schnitt kaum** (9,3 Runden mit Anstieg nach 10, 13 oder 15), lässt aber die längsten Partien länger laufen (14 → 16 Runden). Er wurde übernommen, weil er die Partien nicht verkürzt und für längere Partien (nach F76) ohnehin später ansetzen muss.
6. **Das Ziel 15–20 Runden bleibt außer Reichweite.** Die gezielte Senkung bringt +0,4 Runden, die pauschale Senkung aus B2c1 +0,9 Runden, aber auf Kosten von Vex. Die Entscheidung liegt bei Jan (**F76**). Die Abschlussmessung 24 × 500 folgt in B2c3.


## Nachtrag B2c3: Abschlussmessung B2c (2026-12-09)

**Frage:** Bestätigt die große Messung die Vorschau aus B2c2 (Durchbruch von sechs Karten gesenkt, Grundschaden-Anstieg erst nach Runde 15)? Wie viele Runden dauern die Partien jetzt (Meldung für **F76**)? **Keine Spielwerte geändert.**

- Befehl: `npm run series -- --games-per-setup 500` (Seeds 1–12.000, wie B2a5, B2b2b2 und B2b4; 24 Sitzordnungen × 500 = 12.000 Partien), Dauer 260 Sekunden, keine Partie mit Fehler.
- Zusammenfassungs-CSVs in `docs/sim/reihe-2026-12-09/` (gleiche Dateien wie `reihe-2026-12-08/`). `partien.csv` ist nicht eingecheckt und entsteht mit dem Befehl oben in `sim-output/reihe-1-500/`.

### Ergebnis

| Kennzahl | B2b4 (Start B2c) | Vorschau B2c2 (24 × 100) | **B2c3 (24 × 500)** | Ziel B-3 |
| --- | ---: | ---: | ---: | --- |
| Hauptmann Brann | 30,1 % | 29,6 % | **29,8 %** (29,0–30,6 %) | ≤ 35 % |
| Ilyra | 25,4 % | 24,3 % | **24,0 %** (23,2–24,8 %) | ≤ 35 % (fair 25 %) |
| Morgra | 23,2 % | 23,3 % | **24,1 %** (23,3–24,9 %) | ≤ 35 % |
| Vex | 21,3 % | 22,7 % | **22,1 %** (21,4–22,8 %) | ≤ 35 % (fair 25 %) |
| Siegart Leben / Macht / Limit | 87,2 / 12,8 / 0 % | 84,1 / 15,9 / 0 % | 83,4 / 16,6 / 0 % | je ≥ 10 % (Limit nach F73 nicht gewertet) |
| Runden Schnitt (Median, Spanne) | 8,9 (9, 6–14) | 9,3 (9, 7–16) | **9,3** (9, 6–16) | 15–20 |
| Sitzplätze 0–3 | 24,1–25,6 % | – | 23,9–25,7 % | – |
| Gewählter Ast | Standhaft 100 / Sturm 98,4 / Doppelt 97,9 / Schar 100 % | – | Standhaft 100 / Sturm 98,4 / Doppelt 97,9 / Schar 100 % | – |

Rundenverteilung: 6 Runden 0,03 %, 7 Runden 4,8 %, 8 Runden 25,3 %, 9 Runden 31,2 %, 10 Runden 21,2 %, 11 Runden 11,0 %, 12 Runden 4,3 %, 13–16 Runden 2,2 %. Gegenüber B2b4 haben sich die Partien um etwa eine halbe Runde nach hinten verschoben (7 Runden 11,3 → 4,8 %, 10 Runden und mehr 27,1 → 38,3 %).

### Sitzordnung

| Anführer | Spanne je Sitzordnung | Sitzordnungen über 35 % |
| --- | ---: | ---: |
| Brann | 12,8–64,9 % | 8 von 24 |
| Ilyra | 7,5–52,1 % | 8 von 24 |
| Morgra | 5,9–50,6 % | 6 von 24 |
| Vex | 10,1–29,5 % | 0 von 24 |

Das Muster aus B2b4 bleibt: Vex bremst seine Nachbarn (Brann ohne Vex als Nachbarn 48,9–59,8 %, mit Vex daneben 14,4–21,8 %).

### Einordnung

1. **Die Vorschau ist bestätigt.** Alle Anführer liegen höchstens 0,8 Punkte neben der Vorschau B2c2 und sicher unter 35 % (höchster 95-%-Bereich: Brann bis 30,6 %). Die Spanne stärkster/schwächster Anführer ist von 8,8 (B2b4) auf 7,7 Punkte gesunken, keiner liegt unter 20 %.
2. **Machtsiege 16,6 %** (B2b4 12,8 %) – im Zielbereich 10–20 %.
3. **Meldung für F76: Die Partien dauern jetzt im Schnitt 9,3 Runden** (Median 9, längste 16; vorher 8,9). Mehr geben die freigegebenen Hebel nicht her, ohne Vex unter 20 % oder die Machtsiege unter 10 % zu drücken (B2c1, B2c2). Für 15–20 Runden braucht es eine Entscheidung von Jan: Rundenziel senken, Startleben erhöhen (F74) oder eine Regeländerung (F76).
4. **B2c ist damit abgeschlossen**, das Ziel 15–20 Runden ist mit den freigegebenen Hebeln nicht erreicht.

## Nachtrag B2d1: Branns „Standhaft“ nach F79 (2026-12-15)

Jan hat F79 entschieden: „Standhaft“ gibt auf Stufe 2 wieder +2 Angriff (wie der ersetzte Sammelruf), dafür weniger Leben. Neue Werte Stufe 2/3/4: **+2/+2, +2/+3, +3/+5** (vorher +1/+2, +2/+3, +2/+5; Startwerte +2/+4, +3/+6, +3/+10).

Vorschau 24 × 100 (Seeds 1–2.400), vorher → nachher:

| Anführer | vorher | nachher (95-%-Bereich) |
| --- | --- | --- |
| Hauptmann Brann | 29,6 % | **31,4 %** (29,6–33,3 %) |
| Ilyra | 24,3 % | 23,7 % |
| Vex | 22,7 % | 22,0 % |
| Morgra | 23,3 % | 22,9 % |

Machtsiege 15,9 → 16,2 %, Ø 9,3 Runden (unverändert). Mit erzwungenem Ast (`--branch brann:steadfast`) dasselbe Ergebnis, weil der Bot „Standhaft“ ohnehin immer wählt. Brann bleibt mit dem ganzen 95-%-Bereich unter 35 %, deshalb kein weiteres Nachsteuern. Die Abschlussmessung 24 × 500 folgt mit B2d4 zusammen mit den neuen Startleben.


## Nachtrag B2d2: Startleben 45–60 (F76/F74, 2026-12-15)

Jan hat mit F76/F74 die Startleben (R-4.3, bisher 30) im Bereich **45–60** freigegeben. Der Wächter (`packages/engine/src/startValues/`, `CONFIG_RANGE_RELEASES` in `tuning.ts`) lässt jetzt für `startingLife` den Startwert 30 oder jeden Wert von 45 bis 60 zu; 44, 61 und auch Werte innerhalb ±50 % wie 40 lehnt er ab. **Daten unverändert** (Übernahme in B2d4).

Gemessen je 24 × 100 Partien (Seeds 1–2.400, vier GreedyBots, Stand B2d1) mit `npm run series -- --games-per-setup 100 --set …`, nur im Speicher. Machtsieg (R-13.3, Start 5) darf nach B-3 höchstens 7 sein (7,5 wäre ±50 %, Machtpunkte sind ganzzahlig). Zum Vergleich der Stand nach B2d1 (Startleben 30): Brann 31,4 %, Machtsiege 16,2 %, Ø 9,3 Runden.

| Startleben | Machtsieg | Grundschaden steigt nach Runde | Brann | Ilyra | Vex | Morgra | Machtsiege | Ø Runden (Median, max) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 45 | 5 | 15 | 36,9 % | 25,0 % | 14,8 % | 23,4 % | 54,8 % | 11,7 (12, 20) |
| 50 | 5 | 15 | 37,6 % | 25,1 % | 15,2 % | 22,0 % | 64,3 % | 12,1 (12, 19) |
| 55 | 5 | 15 | 38,1 % | 24,9 % | 15,4 % | 21,6 % | 71,7 % | 12,3 (12, 20) |
| 60 | 5 | 15 | 38,8 % | 25,7 % | 15,0 % | 20,5 % | 78,0 % | 12,3 (12, 21) |
| **45** | **7** | 15 | **35,8 %** (33,9–37,8) | 24,3 % | 15,1 % | 24,8 % | **27,6 %** | **13,2** (13, 20) |
| 50 | 7 | 15 | 37,1 % | 24,0 % | 14,6 % | 24,3 % | 38,4 % | 13,9 (14, 20) |
| 55 | 7 | 15 | 39,1 % | 22,9 % | 14,4 % | 23,5 % | 47,2 % | 14,4 (15, 21) |
| 60 | 7 | 15 | 39,5 % | 22,8 % | 14,3 % | 23,5 % | 55,3 % | 14,7 (15, 21) |
| 50 | 7 | 10 | 36,9 % | 24,1 % | 13,6 % | 25,4 % | 28,0 % | 12,9 (13, 17) |
| 55 | 7 | 10 | 37,8 % | 25,1 % | 13,0 % | 24,1 % | 35,0 % | 13,3 (14, 18) |
| 60 | 7 | 10 | 37,6 % | 24,9 % | 12,9 % | 24,6 % | 40,3 % | 13,6 (14, 18) |
| 60 | 7 | 7 | 36,8 % | 24,9 % | 13,0 % | 25,3 % | 25,3 % | 12,5 (13, 16) |

Alle Zahlen und Befehle: [`docs/sim/startleben-2026-12-15/startleben.csv`](../sim/startleben-2026-12-15/startleben.csv).

**Was die Messung zeigt:**

- **Mehr Leben verlängert die Partien, aber weniger als erhofft:** 30 → 60 Leben bringt mit Machtsieg 5 nur 9,3 → 12,3 Runden, weil die Partien dann über Macht enden. Mit 60 Leben gewinnen 78 % über Macht.
- **Machtsieg 7 (die Obergrenze) reicht nicht, um die Machtsiege bei 10–20 % zu halten.** Schon bei 45 Leben sind es 27,6 %, bei 60 Leben 55,3 %. Die einzige andere Macht-Zahl (+1 Machtpunkt ab Serie 3 in der Mitte, R-10.4) kann nicht kleiner werden (1 → 0 ist außerhalb ±50 %).
- **Ein früherer Grundschaden-Anstieg** (zurück auf Runde 10 oder 7) senkt die Machtsiege, kostet aber genau die gewonnenen Runden wieder (60 Leben, Anstieg nach Runde 7: 12,5 Runden, 25,3 % Macht).
- **Brann steigt mit jedem Leben über 45 über 35 %**, weil er am meisten über Macht gewinnt. **Vex fällt auf 13–15 %** (Ziel aus B-3 nur „keiner über 35 %“, aber deutlich unter fair).
- **15–20 Runden erreicht keine Variante im Schnitt**; am nächsten kommen 60 Leben mit Machtsieg 7 (14,7, Median 15) – dann aber mit 55 % Machtsiegen und Brann 39,5 %.

**Empfehlung für B2d4: Startleben 45 mit Machtsieg 7.** Das ist die einzige Variante, bei der Brann noch „unsicher“ (95-%-Bereich reicht unter 35 %) und die Machtsiege am nächsten an 10–20 % liegen; die Partien werden um fast 4 Runden länger (9,3 → 13,2). Die Ziele „Machtsiege 10–20 %“ und „Ø 15–20 Runden“ bleiben damit verfehlt. Ob mehr Leben mit stärkerer Macht-Bremse gewollt ist, habe ich Jan als **F80** gefragt; bis zur Antwort gilt die Empfehlung als Standard für B2d4.

## Nachtrag B2d4: Startleben 45 und Machtsieg 7 übernommen, Abschlussmessung (2026-12-16)

**Änderung (F80 (a), Standard bis zu Jans Antwort):** `packages/engine/data/config.json`: `startingLife` 30 → **45** (R-4.3, von Jan freigegebener Bereich 45–60), `powerToWin` 5 → **7** (R-13.3, [TUNING], +40 %, innerhalb ±50 %). Sonst keine Werte geändert. Online-Spiel und Sandbox sind neu gebaut.

- Befehl: `npm run series -- --games-per-setup 500` (Seeds 1–12.000, wie B2c3; 24 Sitzordnungen × 500 = 12.000 Partien), Dauer 540 Sekunden (doppelt so lang wie B2c3, weil die Partien länger dauern), keine Partie mit Fehler.
- Zusammenfassungs-CSVs in [`docs/sim/reihe-2026-12-16/`](../sim/reihe-2026-12-16/) (gleiche Dateien wie `reihe-2026-12-09/`). `partien.csv` ist nicht eingecheckt.
- Diagramme neu erzeugt in [`docs/berichte/bilder/balancing-2026-12-16/`](bilder/balancing-2026-12-16/) (Verlauf jetzt B1b → … → B2c3 → B2d4).

### Ergebnis

| Kennzahl | B2c3 (30 Leben, Machtsieg 5) | Vorschau B2d2 (24 × 100) | **B2d4 (24 × 500)** | Ziel B-3 |
| --- | ---: | ---: | ---: | --- |
| Hauptmann Brann | 29,8 % | 35,8 % | **36,6 %** (35,7–37,5 %) | ≤ 35 % – **verfehlt** |
| Ilyra | 24,0 % | 24,3 % | **22,7 %** (21,9–23,4 %) | ≤ 35 % (fair 25 %) |
| Morgra | 24,1 % | 24,8 % | **24,8 %** (24,0–25,6 %) | ≤ 35 % |
| Vex | 22,1 % | 15,1 % | **15,9 %** (15,3–16,6 %) | ≤ 35 % (fair 25 %) |
| Siegart Leben / Macht / Limit | 83,4 / 16,6 / 0 % | 72,4 / 27,6 / 0 % | 71,8 / 28,2 / 0 % | Leben und Macht je ≥ 10 % (F73) |
| Runden Schnitt (Median, Spanne) | 9,3 (9, 6–16) | 13,2 (13, bis 20) | **13,1** (13, 9–20) | 15–20 – **verfehlt** |
| Sitzplätze 0–3 | 23,9–25,7 % | – | 23,2–26,7 % | – |
| Gewählter Ast | Standhaft 100 / Sturm 98,4 / Doppelt 97,9 / Schar 100 % | – | Standhaft 100 / Sturm 98,4 / Doppelt 97,9 / Schar 100 % | – |

Rundenverteilung: 9 Runden 1,8 %, 10 Runden 8,4 %, 11 Runden 13,3 %, 12 Runden 16,2 %, 13 Runden 18,8 %, 14 Runden 15,8 %, 15 Runden 11,4 %, 16 Runden 8,4 %, 17 Runden 4,2 %, 18 Runden 1,4 %, 19–20 Runden 0,3 %. **Ein Viertel der Partien (25,7 %) erreicht 15 Runden oder mehr** (B2c3: 0,3 %).

Brann gewinnt 37,6 % seiner Siege über Macht (1.652 von 4.392), Ilyra 27,7 %, Morgra 18,9 %, Vex 21,5 %.

### Sitzordnung

| Anführer | Spanne je Sitzordnung | Sitzordnungen über 35 % |
| --- | ---: | ---: |
| Brann | 21,1–64,2 % | 9 von 24 |
| Ilyra | 8,7–43,2 % | 3 von 24 |
| Morgra | 6,6–44,7 % | 4 von 24 |
| Vex | 7,0–26,8 % | 0 von 24 |

### Einordnung

1. **Die Vorschau aus B2d2 ist bestätigt** (alle Werte höchstens 1,6 Punkte daneben). Die Partien dauern fast 4 Runden länger (9,3 → 13,1), ein Viertel erreicht den Zielbereich, der Schnitt bleibt unter 15.
2. **Brann liegt jetzt sicher über 35 %** (der ganze 95-%-Bereich 35,7–37,5 %). Er profitiert von den längeren Partien vor allem über Macht. **Vex fällt auf 15,9 %** (vorher 22,1 %); das verletzt B-3 nicht („keiner über 35 %“), ist aber weit unter fair.
3. **Machtsiege 28,2 %** – nach F73 zählt nur „mindestens 10 %“, das ist erfüllt; die Spanne 10–20 % aus F76 wird überschritten.
4. **B2 bleibt offen.** Die Abnahme von B2d4 (Ø 15–20 Runden und alle Anführer ≤ 35 %) ist nicht erreicht. Nach dem Backlog geht das Ergebnis als **F81** an Jan (Möglichkeiten: Brann gezielt schwächen, Machtsieg über 7 freigeben, Startleben weiter erhöhen, Mitte seltener Macht geben). Bis zur Antwort bleiben Startleben 45 und Machtsieg 7, und die Arbeit geht nach Jans Reihenfolge mit Meilenstein G weiter.
