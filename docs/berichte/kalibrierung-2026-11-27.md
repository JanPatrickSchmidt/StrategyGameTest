# Kampf-Kalibrierung: Messung und Bericht (2026-11-27)

Aufgabe **B0b** (M4 Balancing). Grundlage: Werkzeug aus B0a (`npm run calibrate`, `tools/sim/src/calibration.ts`), Spec **B-1** (Goldwert-Parität) und **B-3** (Messung). In dieser Aufgabe wurden **keine Kartenwerte geändert**; die Vorschläge unten sind der Ausgangspunkt für B0c.

## Kurzfassung für Jan

1. **Die Zahl der Einheiten entscheidet fast alles.** Hat eine Armee bei gleichem Gold eine Einheit mehr, gewinnt sie 67 % der Kämpfe, mit zwei mehr 80 %. Die erste Messung (B0a) hat deshalb vor allem gemessen, „wie billig“ eine Karte ist: Billige ★1-Karten sahen zu stark aus, ★2-Einheiten und teure Karten zu schwach.
2. **Faire Messung:** Beide Armeen haben jetzt auf Wunsch gleich viel Gold **und** gleich viele Einheiten (`--same-count`, neu). Damit wird sichtbar, was eine Karte pro Platz auf dem Brett taugt. Das passt zum Spiel, sobald die Kapazität von 5 Einheiten voll ist (Mittel- und Spätspiel). Ich schlage vor, diese Messung für das Ziel 45–55 % zu verwenden (**Frage F62**).
3. **Klar zu stark** (in allen Messarten): Champion der Arena (85 %), Bannerträger (79 %), Schildwall-Veteran (72 %); etwas zu stark: Donnerbüchse, Erzmagier, Klingentänzerin, Seelenhirte, Kopfgeldjäger, Waldläuferin (57–64 %).
4. **Klar zu schwach:** Mondpriesterin (39 %), Funkenreiter (43 %), Taschendieb (43 %); Hehler (29 %) und Fluchweber (45 %) wirken auch außerhalb des Kampfes und sind als Ausnahme zu prüfen.
5. **★2 ist bei billigen Karten zu schwach.** Gegen eine ★1-Karte mit dreifachen Kosten gewinnt eine ★1-Kosten-Karte als ★2 im Schnitt nur 39 % (Ziel 50–65 %). Mit Sternfaktor 2,0 statt 1,8 (ein [TUNING]-Wert, R-15.2) wären es 63 %.
6. **Der Zweikampf ★2 gegen dreifache Kosten lässt sich nur für Karten mit 1 und 2 Gold sinnvoll messen**, weil es keine Karte über 6 Gold gibt (**Frage F63**).
7. Kaum Einfluss haben: die Aufstellung (geordnet gegen zufällig 51 %), die Obergrenze von 5 Einheiten (bei gleicher Einheitenzahl fast dieselben Werte wie mit bis zu 15) und Unentschieden (0 %).

## Messaufbau

- Mini-Set: alle 24 Einheitenkarten außer Tokens, ★1 und ★2 (★2 kostet das Dreifache). Rassen-Resonanz, Anführer und Zauber sind nicht enthalten.
- Budget 6, 10 und 15 Gold im Wechsel, höchstens 5 Einheiten (`boardCapacity`), Frontarena, zufällige Aufstellung, jede Paarung von beiden Seiten.
- **Basis:** `npm run calibrate -- --battles 3000 --budget 6,10,15 --seed S` für die Seeds 1–5 (zusammen 30 000 Kämpfe).
- **Gleiche Zahl:** wie Basis mit `--same-count`, Seeds 1–5.
- Je Budget einzeln: `--budget 6` (bzw. 10, 15) `--same-count`, Seed 1, 3000 Paarungen; „bis 15 Einheiten“: `--same-count --max-units 15`; „nur ★1“: `--same-count --no-star2`, Budgets 6/10/15 einzeln zusammengefasst.
- Dauer: jeweils etwa 2 Sekunden.

## Einfluss der Einheitenzahl (Basis, Seed 1)

| Einheiten mehr als der Gegner | −4 | −3 | −2 | −1 | 0 | +1 | +2 | +3 | +4 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siegquote | 1 % | 6 % | 20 % | 34 % | 50 % | 67 % | 80 % | 94 % | 99 % |

Die Tabelle gibt das Werkzeug jetzt bei jedem Lauf aus (Abschnitt „Einheiten-Differenz“). Mit `--same-count` gibt es nur noch die Differenz 0.

## Siegquote je Karte

Siegquote in Prozent (Ziel 45–55 %). Fett: Hauptmaß „gleiche Zahl“, ▲ über 55 %, ▼ unter 45 %. „Spanne“ = kleinster bis größter Wert der fünf Seeds. Leere Felder (–): unter 30 Kämpfe, z. B. weil eine ★2-Einheit mehr kostet als das Budget. ¹ = Karte wirkt auch außerhalb des Kampfes; die Messung sieht nur den Kampfteil.

| Karte | Kosten | ★ | Basis (5 Seeds) | Spanne | Gleiche Zahl (5 Seeds) | Spanne | 6 Gold | 10 Gold | 15 Gold | bis 15 Einh. | nur ★1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Lehrling | 1 | 1 | 58 | 57–60 | **48** | 46–50 | 50 | 50 | 45 | 48 | 50 |
| Lehrling | 1 | 2 | 48 | 44–51 | **39** ▼ | 36–42 | 32 | 39 | 46 | 39 |  |
| Totengräber | 1 | 1 | 56 | 55–57 | **47** | 46–48 | 47 | 49 | 43 | 48 | 48 |
| Totengräber | 1 | 2 | 47 | 47–49 | **37** ▼ | 35–39 | 38 | 39 | 41 | 40 |  |
| Taschendieb | 1 | 1 | 55 | 53–57 | **43** ▼ | 42–43 | 43 | 46 | 42 | 44 | 44 |
| Taschendieb | 1 | 2 | 49 | 48–51 | **41** ▼ | 38–44 | 40 | 39 | 41 | 39 |  |
| Rekrut | 1 | 1 | 61 | 59–63 | **51** | 49–52 | 54 | 50 | 49 | 51 | 52 |
| Rekrut | 1 | 2 | 62 | 59–64 | **57** ▲ | 53–61 | 61 | 57 | 53 | 56 |  |
| Schildknappe | 1 | 1 | 61 | 60–63 | **55** | 53–57 | 59 | 54 | 48 | 55 | 55 |
| Schildknappe | 1 | 2 | 59 | 56–61 | **53** | 49–55 | 48 | 51 | 54 | 53 |  |
| Goblin-Plänkler | 2 | 1 | 61 | 59–63 | **50** | 49–51 | 53 | 52 | 49 | 50 | 50 |
| Goblin-Plänkler | 2 | 2 | 42 | 38–48 | **43** ▼ | 40–46 | 43 | 42 | 41 | 41 |  |
| Söldner | 2 | 1 | 60 | 58–63 | **51** | 50–52 | 53 | 51 | 49 | 52 | 51 |
| Söldner | 2 | 2 | 40 | 38–41 | **46** | 43–47 | 40 | 42 | 50 | 42 |  |
| Funkenreiter | 2 | 1 | 53 | 51–55 | **43** ▼ | 42–44 | 40 | 40 | 41 | 43 | 42 |
| Funkenreiter | 2 | 2 | 30 | 27–34 | **29** ▼ | 27–31 | 9 | 30 | 38 | 32 |  |
| Bannerträger | 3 | 1 | 80 | 78–81 | **79** ▲ | 77–81 | 84 | 80 | 75 | 76 | 75 |
| Bannerträger | 3 | 2 | 52 | 48–56 | **64** ▲ | 59–70 | – | 56 | 68 | 68 |  |
| Hehler ¹ | 3 | 1 | 39 | 38–41 | **29** ▼ | 27–30 | 17 | 25 | 38 | 31 | 28 |
| Hehler ¹ | 3 | 2 | 11 | 8–16 | **11** ▼ | 8–16 | – | 7 | 16 | 14 |  |
| Waldläuferin | 3 | 1 | 62 | 60–62 | **57** ▲ | 56–59 | 62 | 57 | 58 | 57 | 54 |
| Waldläuferin | 3 | 2 | 38 | 34–42 | **54** | 51–57 | – | 59 | 50 | 53 |  |
| Schildwall-Veteran | 3 | 1 | 74 | 73–77 | **72** ▲ | 70–74 | 80 | 70 | 69 | 73 | 69 |
| Schildwall-Veteran | 3 | 2 | 56 | 50–61 | **72** ▲ | 70–77 | – | 83 | 70 | 72 |  |
| Kesselflicker | 3 | 1 | 55 | 54–57 | **49** | 47–51 | 41 | 49 | 53 | 51 | 46 |
| Kesselflicker | 3 | 2 | 17 | 15–20 | **25** ▼ | 22–30 | – | 15 | 29 | 26 |  |
| Ahnenpfahl | 4 | 1 | 52 | 48–53 | **46** | 44–49 | 20 | 48 | 63 | 50 | 50 |
| Ahnenpfahl | 4 | 2 | 8 | 2–12 | **13** ▼ | 11–16 | – | – | 14 | 9 |  |
| Klingentänzerin | 4 | 1 | 65 | 63–68 | **62** ▲ | 58–64 | 69 | 56 | 60 | 58 | 56 |
| Klingentänzerin | 4 | 2 | 39 | 30–48 | **65** ▲ | 56–75 | – | – | 67 | 74 |  |
| Fluchweber ¹ | 4 | 1 | 55 | 53–56 | **45** ▼ | 43–46 | 40 | 46 | 52 | 43 | 40 |
| Fluchweber ¹ | 4 | 2 | 22 | 18–27 | **32** ▼ | 24–42 | – | – | 31 | 23 |  |
| Runenschmied | 4 | 1 | 54 | 53–57 | **49** | 47–51 | 45 | 51 | 54 | 48 | 44 |
| Runenschmied | 4 | 2 | 20 | 17–26 | **29** ▼ | 19–35 | – | – | 30 | 38 |  |
| Donnerbüchse | 4 | 1 | 67 | 65–70 | **64** ▲ | 59–68 | 67 | 61 | 64 | 64 | 57 |
| Donnerbüchse | 4 | 2 | 36 | 29–39 | **61** ▲ | 56–69 | – | – | 56 | 60 |  |
| Kopfgeldjäger | 5 | 1 | 59 | 57–61 | **60** ▲ | 59–62 | 67 | 51 | 57 | 58 | 52 |
| Kopfgeldjäger | 5 | 2 | 19 | 15–24 | **77** ▲ | 74–79 | – | – | 70 | 82 |  |
| Meisterdieb ¹ | 5 | 1 | 51 | 46–55 | **50** | 47–52 | 50 | 45 | 52 | 50 | 41 |
| Meisterdieb ¹ | 5 | 2 | 14 | 9–23 | **51** | 41–63 | – | – | 62 | 39 |  |
| Mondpriesterin | 5 | 1 | 43 | 39–47 | **39** ▼ | 36–41 | 30 | 40 | 47 | 35 | 32 |
| Mondpriesterin | 5 | 2 | 3 | 1–5 | **15** ▼ | 5–20 | – | – | 10 | 14 |  |
| Seelenhirte | 5 | 1 | 59 | 56–61 | **61** ▲ | 58–64 | 66 | 57 | 58 | 61 | 49 |
| Seelenhirte | 5 | 2 | 20 | 11–25 | **64** ▲ | 53–75 | – | – | 59 | 61 |  |
| Erzmagier | 6 | 1 | 56 | 53–58 | **63** ▲ | 60–66 | 72 | 63 | 64 | 62 | 43 |
| Erzmagier | 6 | 2 | – | – | **–** | – | – | – | – | – |  |
| Champion der Arena | 6 | 1 | 83 | 82–86 | **85** ▲ | 83–88 | 92 | 88 | 83 | 87 | 71 |
| Champion der Arena | 6 | 2 | – | – | **–** | – | – | – | – | – |  |

### Beobachtungen

- **Basis gegen gleiche Zahl:** Billige ★1-Karten (Lehrling, Totengräber, Taschendieb, Rekrut, Plänkler, Söldner) fallen um 6–12 Punkte, sobald die Einheitenzahl gleich ist; teure ★2-Einheiten steigen stark (Kopfgeldjäger ★2 von 19 auf 77 %). Die Basis-Messung ist für Kartenwerte also wenig aussagekräftig.
- **Stabil in jeder Messart zu stark:** Champion der Arena, Bannerträger, Schildwall-Veteran (in keinem Lauf unter 69 %).
- **Stabil zu schwach:** Mondpriesterin, Funkenreiter, Taschendieb, Hehler; ★2 von Lehrling, Totengräber, Taschendieb, Plänkler, Funkenreiter, Kesselflicker, Runenschmied, Ahnenpfahl, Mondpriesterin.
- **Budget:** Teure Karten hängen stark vom Budget ab (Ahnenpfahl 20/48/63 %, Mondpriesterin 30/40/47 % bei 6/10/15 Gold): Bei 6 Gold bleibt neben ihnen kaum Platz. Die Mischung 6/10/15 bleibt deshalb sinnvoll.
- **Obergrenze von 5 Einheiten:** Mit bis zu 15 Einheiten ändern sich die Werte bei gleicher Einheitenzahl für ★1-Karten meist um weniger als 5 Punkte, für teure ★2-Einheiten (wenige Kämpfe) um bis zu 12 Punkte in beide Richtungen. ★2-Armeen werden durch die Obergrenze nicht benachteiligt; in der Basis-Messung verlieren sie, weil sie weniger Einheiten haben.
- **Aufstellung:** In einer einmaligen Gegenprobe (12 000 Kämpfe, Fernkämpfer hinten und Nahkämpfer vorn gegen zufällige Aufstellung) gewann die geordnete Aufstellung nur 51 %. Die zufällige Aufstellung verfälscht die Messung kaum.
- **Streuung:** Bei ★1-Karten liegen die fünf Seeds meist innerhalb von ±3 Punkten, bei teuren ★2-Einheiten (wenige Kämpfe) bis ±10. Für B0c reichen 5 Seeds × 3000 Paarungen; bei teuren ★2-Einheiten sind Ergebnisse nahe der Grenze unsicher.
- **Ahnenpfahl ★2** ist strukturell schwach: Sein Angriff ist 0, und sein Buff (Zahl der Rassen) wächst nach R-15.2 nicht mit dem Stern. Ohne Resonanz und gemischte Rassen misst die Kalibrierung zudem nur einen Teil seines Werts.

## Zweikampf ★2 gegen ★1 mit dreifachen Kosten

Ein Zweikampf zweier einzelner Einheiten ist fast vorherbestimmt: Je Paarung kommt fast immer 0 % oder 100 % heraus, die Aufstellung ändert wenig. Aussagekräftig ist nur der **Durchschnitt über alle Gegner einer Kostenstufe**. Für Karten mit 3 Gold oder mehr gibt es keine ★1-Karte mit 9, 12, 15 oder 18 Gold; das Werkzeug füllt dann mit weiteren ★1-Einheiten auf, und die ★2-Einheit kämpft allein gegen bis zu fünf Gegner. Das prüft B-1 nicht sinnvoll (Ergebnis 0–3 %).

| Kosten der ★2-Karte | Gegner | Ø Siegquote ★2 (Faktor 1,8) | Faktor 2,0 | Faktor 2,4 | Faktor 2,7 |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 Gold (×3 = 3) | alle ★1-Karten mit 3 Gold | 39 % | 63 % | 81 % | 85 % |
| 2 Gold (×3 = 6) | Erzmagier, Champion der Arena | 2 % | 25 % | 25 % | 50 % |

(Faktor-Spalten: Gegenprobe mit geändertem Sternfaktor nur im Speicher, Seed 1; Ziel 50–65 %.) Die 2-Gold-Karten verlieren vor allem, weil Champion und Erzmagier selbst zu stark sind (85 bzw. 63 %). Werden die beiden schwächer, steigt diese Zeile mit.

Einzelne Paarungen (Faktor 1,8, Durchschnitt der 5 Basis-Seeds):

| ★2-Einheit | Kosten ×3 | Gegner | Siegquote ★2 (Ø 5 Seeds) |
| --- | ---: | --- | ---: |
| Lehrling | 3 | Bannerträger | 0 |
| Lehrling | 3 | Hehler | 100 |
| Lehrling | 3 | Waldläuferin | 0 |
| Lehrling | 3 | Schildwall-Veteran | 0 |
| Lehrling | 3 | Kesselflicker | 72 |
| Totengräber | 3 | Bannerträger | 0 |
| Totengräber | 3 | Hehler | 100 |
| Totengräber | 3 | Waldläuferin | 0 |
| Totengräber | 3 | Schildwall-Veteran | 0 |
| Totengräber | 3 | Kesselflicker | 45 |
| Taschendieb | 3 | Bannerträger | 0 |
| Taschendieb | 3 | Hehler | 100 |
| Taschendieb | 3 | Waldläuferin | 51 |
| Taschendieb | 3 | Schildwall-Veteran | 0 |
| Taschendieb | 3 | Kesselflicker | 0 |
| Rekrut | 3 | Bannerträger | 48 |
| Rekrut | 3 | Hehler | 100 |
| Rekrut | 3 | Waldläuferin | 46 |
| Rekrut | 3 | Schildwall-Veteran | 0 |
| Rekrut | 3 | Kesselflicker | 100 |
| Schildknappe | 3 | Bannerträger | 0 |
| Schildknappe | 3 | Hehler | 100 |
| Schildknappe | 3 | Waldläuferin | 3 |
| Schildknappe | 3 | Schildwall-Veteran | 0 |
| Schildknappe | 3 | Kesselflicker | 100 |
| Goblin-Plänkler | 6 | Erzmagier | 3 |
| Goblin-Plänkler | 6 | Champion der Arena | 0 |
| Söldner | 6 | Erzmagier | 5 |
| Söldner | 6 | Champion der Arena | 0 |
| Funkenreiter | 6 | Erzmagier | 0 |
| Funkenreiter | 6 | Champion der Arena | 0 |

Bei gleicher Einheitenzahl liegt der Durchschnitt aller ★2-Einheiten mit Faktor 1,8 bei 45 % (★1: 54 %), mit 2,0 bei 49 % (★1: 51 %), mit 2,4 bei 50 %.

## Vorschläge für B0c (noch nicht umgesetzt)

Alle Änderungen liegen innerhalb von ±50 % und betreffen nur Angriff, Leben, Durchbruch, Effektzahlen oder [TUNING]-Werte. Reihenfolge: erst der Sternfaktor, dann die Ausreißer, nach jedem Schritt neu messen.

| Nr. | Änderung | Grund (gleiche Zahl) |
| --- | --- | --- |
| V1 | Sternfaktor ★2 1,8 → **2,0** (R-15.2, [TUNING]) | ★2 billiger Karten 37–43 %, Zweikampf 1 Gold 39 % → 63 % |
| V2 | Champion der Arena: Leben 12 → 9, Angriff 6 → 5 | 85 % |
| V3 | Bannerträger: Leben 6 → 4 (der Buff +1 lässt sich nicht kleiner machen) | 79 % |
| V4 | Schildwall-Veteran: Leben 8 → 6 | 72 % |
| V5 | Donnerbüchse: Schaden 3 → 2 oder Leben 5 → 4; Erzmagier: Schaden 6 → 5; Klingentänzerin: Angriff 4 → 3; Seelenhirte und Kopfgeldjäger: Leben −1 | 60–64 %, nach V2–V4 neu prüfen |
| V6 | Funkenreiter: Leben 2 → 3; Taschendieb: Leben 2 → 3 | 43 % |
| V7 | Mondpriesterin: Angriff 2 → 3 und Schild 6 → 9 | 39 %; Schild und Leben allein reichten in der Gegenprobe nicht |
| V8 | Hehler und Fluchweber als begründete Ausnahme führen (Wert liegt außerhalb des Kampfes); Ahnenpfahl ★2 als Ausnahme oder Frage an Jan | siehe oben |

**Gegenprobe** (nur im Speicher, gleiche Zahl, Seeds 1–3): V1 bis V4 zusammen mit Mondpriesterin Leben 8/Schild 9, Funkenreiter Leben 3, Fluchweber Angriff 3 und Meisterdieb Leben 7 senkten Champion auf 67 %, Bannerträger auf 67 % und Veteran auf 58 %, hoben Funkenreiter ★2 von 28 auf 51 %. Zugleich wurde der Meisterdieb zu stark (62 %, ★2 84 %), und der Zweikampf 1 Gold stieg auf 78 %, weil seine Gegner (Bannerträger, Veteran) schwächer wurden. Die Werte beeinflussen sich also gegenseitig; B0c sollte in kleinen Schritten vorgehen und nach jedem Schritt neu messen.

## Offene Fragen (in `docs/FRAGEN_AN_JAN.md`)

- **F62:** Welche Messung gilt für das Ziel 45–55 %? Standard: gleiche Einheitenzahl (`--same-count`).
- **F63:** Wie wird B-1 für ★2-Karten ab 3 Gold geprüft? Standard: Zweikampf nur für 1 und 2 Gold (Durchschnitt über alle Gegner der Kostenstufe); ab 3 Gold gilt das Ziel 45–55 % der ★2-Einheit bei gleicher Einheitenzahl.

## B0c1: Sternfaktor ★2 = 2,0 (umgesetzt am 2026-11-27)

Änderung V1: `starMultiplier["2"]` in `packages/engine/data/config.json` von 1,8 auf 2,0 ([TUNING], +11 %). Sonst keine Datenänderung.

Messung: `npm run calibrate -- --battles 3000 --budget 6,10,15 --seed S --same-count` für S = 1–5, zusammengefasst (Unentschieden halb gezählt). „Vorher“ ist dieselbe Messung mit Faktor 1,8.

| Kennzahl | Vorher (1,8) | Nachher (2,0) | Ziel |
| --- | ---: | ---: | --- |
| alle ★1-Einheiten | 52.1 % | 49.5 % | 45–55 % |
| alle ★2-Einheiten | 43.7 % | 51.6 % | 45–55 % |
| Zweikampf ★2 (1 Gold) gegen ★1 mit 3 Gold | 38.5 % | 62.5 % | 50–65 % |
| Zweikampf ★2 (2 Gold) gegen ★1 mit 6 Gold | 1.2 % | 24.2 % | 50–65 % |

| Karte | Kosten | ★ | Kämpfe (nachher) | Vorher | Nachher | Bewertung nachher |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 1 | 10806 | 48.0 % | 47.9 % | ok |
| Lehrling | 1 | 2 | 4490 | 39.3 % | 53.5 % | ok |
| Totengräber | 1 | 1 | 10760 | 47.5 % | 46.9 % | ok |
| Totengräber | 1 | 2 | 4576 | 36.9 % | 50.8 % | ok |
| Taschendieb | 1 | 1 | 10868 | 42.5 % | 41.6 % | zu schwach |
| Taschendieb | 1 | 2 | 4470 | 40.6 % | 51.8 % | ok |
| Rekrut | 1 | 1 | 10714 | 50.9 % | 51.1 % | ok |
| Rekrut | 1 | 2 | 4408 | 56.5 % | 64.2 % | zu stark |
| Schildknappe | 1 | 1 | 10746 | 54.8 % | 54.3 % | ok |
| Schildknappe | 1 | 2 | 4282 | 52.7 % | 65.5 % | zu stark |
| Goblin-Plänkler | 2 | 1 | 7476 | 50.4 % | 48.4 % | ok |
| Goblin-Plänkler | 2 | 2 | 3164 | 43.4 % | 48.5 % | ok |
| Söldner | 2 | 1 | 7362 | 51.0 % | 49.2 % | ok |
| Söldner | 2 | 2 | 3188 | 45.8 % | 49.8 % | ok |
| Funkenreiter | 2 | 1 | 7442 | 42.7 % | 40.0 % | zu schwach |
| Funkenreiter | 2 | 2 | 3168 | 28.9 % | 35.3 % | zu schwach |
| Bannerträger | 3 | 1 | 4448 | 78.6 % | 75.4 % | zu stark |
| Bannerträger | 3 | 2 | 1644 | 63.8 % | 69.0 % | zu stark |
| Hehler | 3 | 1 | 4390 | 28.7 % | 27.8 % | zu schwach |
| Hehler | 3 | 2 | 1538 | 11.4 % | 11.1 % | zu schwach |
| Waldläuferin | 3 | 1 | 4354 | 57.1 % | 54.3 % | ok |
| Waldläuferin | 3 | 2 | 1622 | 53.9 % | 58.6 % | zu stark |
| Schildwall-Veteran | 3 | 1 | 4488 | 71.9 % | 69.8 % | zu stark |
| Schildwall-Veteran | 3 | 2 | 1430 | 72.2 % | 79.2 % | zu stark |
| Kesselflicker | 3 | 1 | 4496 | 49.0 % | 46.0 % | ok |
| Kesselflicker | 3 | 2 | 1470 | 24.8 % | 29.5 % | zu schwach |
| Ahnenpfahl | 4 | 1 | 3940 | 46.2 % | 43.4 % | zu schwach |
| Ahnenpfahl | 4 | 2 | 578 | 13.5 % | 8.1 % | zu schwach |
| Klingentänzerin | 4 | 1 | 3812 | 61.9 % | 55.8 % | zu stark |
| Klingentänzerin | 4 | 2 | 576 | 65.3 % | 64.1 % | zu stark |
| Fluchweber | 4 | 1 | 3940 | 44.7 % | 40.5 % | zu schwach |
| Fluchweber | 4 | 2 | 552 | 32.4 % | 34.2 % | zu schwach |
| Runenschmied | 4 | 1 | 4018 | 48.9 % | 44.6 % | zu schwach |
| Runenschmied | 4 | 2 | 668 | 29.0 % | 33.7 % | zu schwach |
| Donnerbüchse | 4 | 1 | 4034 | 63.8 % | 58.7 % | zu stark |
| Donnerbüchse | 4 | 2 | 582 | 61.3 % | 59.8 % | zu stark |
| Kopfgeldjäger | 5 | 1 | 3394 | 60.3 % | 53.7 % | ok |
| Kopfgeldjäger | 5 | 2 | 404 | 77.0 % | 77.0 % | zu stark |
| Meisterdieb | 5 | 1 | 3416 | 49.5 % | 42.8 % | zu schwach |
| Meisterdieb | 5 | 2 | 388 | 50.5 % | 50.5 % | ok |
| Mondpriesterin | 5 | 1 | 3518 | 38.9 % | 33.4 % | zu schwach |
| Mondpriesterin | 5 | 2 | 468 | 15.0 % | 15.0 % | zu schwach |
| Seelenhirte | 5 | 1 | 3562 | 60.9 % | 53.2 % | ok |
| Seelenhirte | 5 | 2 | 388 | 63.7 % | 63.7 % | zu stark |
| Erzmagier | 6 | 1 | 2974 | 62.7 % | 49.7 % | ok |
| Champion der Arena | 6 | 1 | 3048 | 85.4 % | 82.2 % | zu stark |

Beobachtungen:

- Das Ziel von V1 ist erreicht: ★2-Einheiten liegen im Mittel im Zielbereich, der Zweikampf bei 1 Gold ebenfalls (B-1). Lehrling, Totengräber, Taschendieb, Goblin-Plänkler und Söldner sind als ★2 jetzt im Zielbereich.
- **Neu zu stark als ★2:** Rekrut (64 %), Schildknappe (66 %), Waldläuferin (59 %); schon vorher zu stark und jetzt stärker: Schildwall-Veteran ★2 (79 %), Bannerträger ★2 (69 %). Kandidaten für B0c2/B0c3.
- Mehrere ★1-Karten sanken, weil ihre ★2-Gegner stärker wurden: Erzmagier 63 → 50 % (jetzt im Ziel), Kopfgeldjäger und Seelenhirte ★1 jetzt im Ziel, Meisterdieb ★1 50 → 43 %, Runenschmied und Ahnenpfahl ★1 knapp unter 45 %.
- Weiter klar zu stark: Champion der Arena (82 %), Bannerträger (75 %), Schildwall-Veteran (70 %) – nächster Schritt B0c2 (V2–V4).
- Weiter klar zu schwach: Mondpriesterin (33 %), Funkenreiter (40 %), Taschendieb ★1 (42 %), Kesselflicker ★2 (30 %) – B0c4.
- Zweikampf 2 Gold bleibt weit unter dem Ziel, weil die Gegner Champion und Erzmagier stark sind; nach B0c2 neu prüfen.
- Werte von ★2-Karten mit 5 Gold sind bei beiden Faktoren gleich, weil sie nur im Budget 15 als einzelne Einheit gegeneinander antreten (gleiche Paarungen, ähnlicher Ausgang); diese Zeilen sind wenig aussagekräftig.

## B0c2: Champion der Arena, Bannerträger, Schildwall-Veteran (umgesetzt am 2026-11-28)

Änderungen V2–V4 in `packages/engine/data/cards.json` (Kartenwerte nach B-3, alle innerhalb ±50 %):

| Karte | Vorher | Nachher | Änderung |
| --- | --- | --- | --- |
| Champion der Arena | Angriff 6, Leben 12 | Angriff 5, Leben 9 | −17 % / −25 % |
| Bannerträger | Leben 6 | Leben 4 | −33 % |
| Schildwall-Veteran | Leben 8 | Leben 6 | −25 % |

Messung wie bei B0c1: `npm run calibrate -- --battles 3000 --budget 6,10,15 --seed S --same-count` für S = 1–5, zusammengefasst (Unentschieden halb gezählt). „Vorher“ ist der Stand nach B0c1.

| Kennzahl | Vorher (B0c1) | Nachher (B0c2) | Ziel |
| --- | ---: | ---: | --- |
| alle ★1-Einheiten | 49.5 % | 49.2 % | 45–55 % |
| alle ★2-Einheiten | 51.6 % | 52.5 % | 45–55 % |
| Zweikampf ★2 (1 Gold) gegen ★1 mit 3 Gold | 62.5 % | 77.3 % | 50–65 % |
| Zweikampf ★2 (2 Gold) gegen ★1 mit 6 Gold | 24.2 % | 24.2 % | 50–65 % |

| Karte | Kosten | ★ | Kämpfe | Vorher | Nachher | Bewertung nachher |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 1 | 10806 | 47.9 % | 47.9 % | ok |
| Lehrling | 1 | 2 | 4490 | 53.5 % | 55.2 % | zu stark |
| Totengräber | 1 | 1 | 10760 | 46.9 % | 46.4 % | ok |
| Totengräber | 1 | 2 | 4576 | 50.8 % | 52.1 % | ok |
| Taschendieb | 1 | 1 | 10868 | 41.6 % | 41.0 % | zu schwach |
| Taschendieb | 1 | 2 | 4470 | 51.8 % | 53.0 % | ok |
| Rekrut | 1 | 1 | 10714 | 51.1 % | 51.0 % | ok |
| Rekrut | 1 | 2 | 4408 | 64.2 % | 66.3 % | zu stark |
| Schildknappe | 1 | 1 | 10746 | 54.3 % | 54.7 % | ok |
| Schildknappe | 1 | 2 | 4282 | 65.5 % | 67.8 % | zu stark |
| Goblin-Plänkler | 2 | 1 | 7476 | 48.4 % | 48.6 % | ok |
| Goblin-Plänkler | 2 | 2 | 3164 | 48.5 % | 51.5 % | ok |
| Söldner | 2 | 1 | 7362 | 49.2 % | 49.8 % | ok |
| Söldner | 2 | 2 | 3188 | 49.8 % | 52.7 % | ok |
| Funkenreiter | 2 | 1 | 7442 | 40.0 % | 39.4 % | zu schwach |
| Funkenreiter | 2 | 2 | 3168 | 35.3 % | 36.3 % | zu schwach |
| Bannerträger | 3 | 1 | 4448 | 75.4 % | 65.7 % | zu stark |
| Bannerträger | 3 | 2 | 1644 | 69.0 % | 55.0 % | ok |
| Hehler | 3 | 1 | 4390 | 27.8 % | 25.8 % | zu schwach |
| Hehler | 3 | 2 | 1538 | 11.1 % | 10.4 % | zu schwach |
| Waldläuferin | 3 | 1 | 4354 | 54.3 % | 55.6 % | zu stark |
| Waldläuferin | 3 | 2 | 1622 | 58.6 % | 61.9 % | zu stark |
| Schildwall-Veteran | 3 | 1 | 4488 | 69.8 % | 63.3 % | zu stark |
| Schildwall-Veteran | 3 | 2 | 1430 | 79.2 % | 72.7 % | zu stark |
| Kesselflicker | 3 | 1 | 4496 | 46.0 % | 45.9 % | ok |
| Kesselflicker | 3 | 2 | 1470 | 29.5 % | 29.8 % | zu schwach |
| Ahnenpfahl | 4 | 1 | 3940 | 43.4 % | 44.3 % | zu schwach |
| Ahnenpfahl | 4 | 2 | 578 | 8.1 % | 8.1 % | zu schwach |
| Klingentänzerin | 4 | 1 | 3812 | 55.8 % | 59.3 % | zu stark |
| Klingentänzerin | 4 | 2 | 576 | 64.1 % | 71.0 % | zu stark |
| Fluchweber | 4 | 1 | 3940 | 40.5 % | 41.4 % | zu schwach |
| Fluchweber | 4 | 2 | 552 | 34.2 % | 36.6 % | zu schwach |
| Runenschmied | 4 | 1 | 4018 | 44.6 % | 46.9 % | ok |
| Runenschmied | 4 | 2 | 668 | 33.7 % | 34.9 % | zu schwach |
| Donnerbüchse | 4 | 1 | 4034 | 58.7 % | 60.9 % | zu stark |
| Donnerbüchse | 4 | 2 | 582 | 59.8 % | 62.0 % | zu stark |
| Kopfgeldjäger | 5 | 1 | 3394 | 53.7 % | 55.8 % | zu stark |
| Kopfgeldjäger | 5 | 2 | 404 | 77.0 % | 77.0 % | zu stark |
| Meisterdieb | 5 | 1 | 3416 | 42.8 % | 44.2 % | zu schwach |
| Meisterdieb | 5 | 2 | 388 | 50.5 % | 50.5 % | ok |
| Mondpriesterin | 5 | 1 | 3518 | 33.4 % | 34.3 % | zu schwach |
| Mondpriesterin | 5 | 2 | 468 | 15.0 % | 15.0 % | zu schwach |
| Seelenhirte | 5 | 1 | 3562 | 53.2 % | 56.0 % | zu stark |
| Seelenhirte | 5 | 2 | 388 | 63.7 % | 63.7 % | zu stark |
| Erzmagier | 6 | 1 | 2974 | 49.7 % | 54.8 % | ok |
| Champion der Arena | 6 | 1 | 3048 | 82.2 % | 68.6 % | zu stark |

Beobachtungen:

- Alle drei Ausreißer sind deutlich schwächer, aber noch über dem Ziel: Champion 82 → 69 %, Bannerträger 75 → 66 % (★2 69 → 55 %, jetzt ok), Schildwall-Veteran 70 → 63 % (★2 79 → 73 %). Für einen weiteren Schritt ist noch Spielraum innerhalb ±50 % (z. B. Champion Leben 9 → 8, Veteran Leben 6 → 5, Bannerträger Leben 4 → 3); das geht in B0c3 ein, zusammen mit den übrigen zu starken Karten, damit nach jeder Messung alle Wechselwirkungen sichtbar sind.
- Wie in der Gegenprobe vorhergesagt, stieg der **Zweikampf 1 Gold** von 62,5 auf **77,3 %** (über dem Ziel 50–65 %), weil seine Gegner (Bannerträger, Veteran, Waldläuferin, Kesselflicker, Hehler) mit 3 Gold schwächer wurden. Treiber sind vor allem Rekrut ★2 und Schildknappe ★2 (beide schon im Kartenvergleich zu stark, 66–68 %); B0c3 sollte zuerst diese beiden behandeln und dann den Zweikampf neu prüfen.
- Leicht gestiegen sind die Karten, die vorher gegen die drei Ausreißer verloren: Klingentänzerin (★1 56 → 59 %, ★2 64 → 71 %), Donnerbüchse (59 → 61 %), Seelenhirte und Kopfgeldjäger ★1 (jetzt knapp über 55 %), Erzmagier 50 → 55 %. Runenschmied ★1 ist jetzt im Ziel (47 %).
- Unverändert zu schwach: Mondpriesterin, Funkenreiter, Taschendieb ★1, Kesselflicker ★2, Fluchweber, Hehler, Ahnenpfahl (B0c4/B0c5).
- Zweikampf 2 Gold bleibt bei 24 %: Gegner mit 6 Gold sind Champion und Erzmagier, der Champion ist trotz Abschwächung weiter stark.

## B0c3a: Rekrut und Schildknappe (umgesetzt am 2026-11-28)

Änderungen in `packages/engine/data/cards.json` (Kartenwerte nach B-3, beide innerhalb ±50 %). Beide sind Startkarten (Basis-Deck bzw. Krieger-Start), die Änderung wirkt deshalb in jeder Partie.

| Karte | Vorher | Nachher | Änderung | ★2 nachher |
| --- | --- | --- | --- | --- |
| Rekrut | Angriff 2, Leben 3, Durchbruch 1 | Leben 2 | −33 % | 4/4 |
| Schildknappe | Angriff 1, Leben 5, Durchbruch 0 | Leben 3 | −40 % | 2/6 |

Geprüfte Varianten (je 5 Seeds × 3000 Paarungen, `--same-count`):

| Variante | Rekrut ★1 / ★2 | Schildknappe ★1 / ★2 | Zweikampf 1 Gold |
| --- | ---: | ---: | ---: |
| Stand B0c2 | 51.0 / 66.3 % | 54.7 / 67.8 % | 77.3 % |
| nur Schildknappe Leben 4 | 51.9 / 67.4 % | 50.5 / 60.5 % | 75.1 % |
| nur Rekrut Leben 2 | 45.5 / 50.7 % | 55.8 / 69.0 % | 75.2 % |
| Rekrut 2, Schildknappe 4 | 46.4 / 51.9 % | 51.8 / 62.1 % | 73.1 % |
| **Rekrut 2, Schildknappe 3 (gewählt)** | **47.1 / 51.8 %** | **48.4 / 54.0 %** | **69.3 %** |

Angriff wurde nicht gesenkt: Bei Werten von 1–2 wäre jeder Schritt −50 % oder mehr.

| Kennzahl | Vorher (B0c2) | Nachher (B0c3a) | Ziel |
| --- | ---: | ---: | --- |
| alle ★1-Einheiten | 49.2 % | 49.9 % | 45–55 % |
| alle ★2-Einheiten | 52.5 % | 50.4 % | 45–55 % |
| Zweikampf ★2 (1 Gold) gegen ★1 mit 3 Gold | 77.3 % | 69.3 % | 50–65 % |
| Zweikampf ★2 (2 Gold) gegen ★1 mit 6 Gold | 24.2 % | 24.2 % | 50–65 % |

Zweikampf 1 Gold je Karte nachher: Lehrling 65.5 %, Totengräber 61.0 %, Taschendieb 90.5 %, Rekrut 79.0 % (vorher 89.2 %), Schildknappe 50.5 % (vorher 80.0 %).

| Karte | Kosten | ★ | Kämpfe | Vorher | Nachher | Bewertung nachher |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 1 | 10806 | 47.9 % | 50.3 % | ok |
| Lehrling | 1 | 2 | 4490 | 55.2 % | 58.5 % | zu stark |
| Totengräber | 1 | 1 | 10760 | 46.4 % | 49.1 % | ok |
| Totengräber | 1 | 2 | 4576 | 52.1 % | 55.1 % | zu stark |
| Taschendieb | 1 | 1 | 10868 | 41.0 % | 43.8 % | zu schwach |
| Taschendieb | 1 | 2 | 4470 | 53.0 % | 55.0 % | ok |
| Rekrut | 1 | 1 | 10714 | 51.0 % | 47.1 % | ok |
| Rekrut | 1 | 2 | 4408 | 66.3 % | 51.8 % | ok |
| Schildknappe | 1 | 1 | 10746 | 54.7 % | 48.4 % | ok |
| Schildknappe | 1 | 2 | 4282 | 67.8 % | 54.0 % | ok |
| Goblin-Plänkler | 2 | 1 | 7476 | 48.6 % | 52.0 % | ok |
| Goblin-Plänkler | 2 | 2 | 3164 | 51.5 % | 51.7 % | ok |
| Söldner | 2 | 1 | 7362 | 49.8 % | 51.9 % | ok |
| Söldner | 2 | 2 | 3188 | 52.7 % | 52.6 % | ok |
| Funkenreiter | 2 | 1 | 7442 | 39.4 % | 41.1 % | zu schwach |
| Funkenreiter | 2 | 2 | 3168 | 36.3 % | 36.0 % | zu schwach |
| Bannerträger | 3 | 1 | 4448 | 65.7 % | 67.2 % | zu stark |
| Bannerträger | 3 | 2 | 1644 | 55.0 % | 52.8 % | ok |
| Hehler | 3 | 1 | 4390 | 25.8 % | 25.4 % | zu schwach |
| Hehler | 3 | 2 | 1538 | 10.4 % | 11.0 % | zu schwach |
| Waldläuferin | 3 | 1 | 4354 | 55.6 % | 57.4 % | zu stark |
| Waldläuferin | 3 | 2 | 1622 | 61.9 % | 60.8 % | zu stark |
| Schildwall-Veteran | 3 | 1 | 4488 | 63.3 % | 66.2 % | zu stark |
| Schildwall-Veteran | 3 | 2 | 1430 | 72.7 % | 72.4 % | zu stark |
| Kesselflicker | 3 | 1 | 4496 | 45.9 % | 47.3 % | ok |
| Kesselflicker | 3 | 2 | 1470 | 29.8 % | 30.1 % | zu schwach |
| Ahnenpfahl | 4 | 1 | 3940 | 44.3 % | 45.0 % | ok |
| Ahnenpfahl | 4 | 2 | 578 | 8.1 % | 8.3 % | zu schwach |
| Klingentänzerin | 4 | 1 | 3812 | 59.3 % | 62.0 % | zu stark |
| Klingentänzerin | 4 | 2 | 576 | 71.0 % | 68.4 % | zu stark |
| Fluchweber | 4 | 1 | 3940 | 41.4 % | 43.0 % | zu schwach |
| Fluchweber | 4 | 2 | 552 | 36.6 % | 36.2 % | zu schwach |
| Runenschmied | 4 | 1 | 4018 | 46.9 % | 47.9 % | ok |
| Runenschmied | 4 | 2 | 668 | 34.9 % | 34.3 % | zu schwach |
| Donnerbüchse | 4 | 1 | 4034 | 60.9 % | 62.3 % | zu stark |
| Donnerbüchse | 4 | 2 | 582 | 62.0 % | 60.8 % | zu stark |
| Kopfgeldjäger | 5 | 1 | 3394 | 55.8 % | 55.6 % | zu stark |
| Kopfgeldjäger | 5 | 2 | 404 | 77.0 % | 77.0 % | zu stark |
| Meisterdieb | 5 | 1 | 3416 | 44.2 % | 45.8 % | ok |
| Meisterdieb | 5 | 2 | 388 | 50.5 % | 50.5 % | ok |
| Mondpriesterin | 5 | 1 | 3518 | 34.3 % | 33.4 % | zu schwach |
| Mondpriesterin | 5 | 2 | 468 | 15.0 % | 15.0 % | zu schwach |
| Seelenhirte | 5 | 1 | 3562 | 56.0 % | 56.1 % | zu stark |
| Seelenhirte | 5 | 2 | 388 | 63.7 % | 63.7 % | zu stark |
| Erzmagier | 6 | 1 | 2974 | 54.8 % | 55.0 % | ok |
| Champion der Arena | 6 | 1 | 3048 | 68.6 % | 69.9 % | zu stark |

Beobachtungen:

- Rekrut und Schildknappe sind in beiden Sternstufen im Ziel (47–54 %).
- Der Zweikampf 1 Gold sank von 77 auf 69 %, liegt aber noch über 65 %. Treiber sind jetzt Taschendieb ★2 (90 %) und Rekrut ★2 (79 %). Gegen Hehler, Kesselflicker und Bannerträger gewinnen alle fünf 1-Gold-Karten als ★2 zu 98–100 %: Der Hehler ist als Kampfeinheit sehr schwach (25 %, Ausnahme-Kandidat für B0c5), Kesselflicker und Bannerträger wirken vor allem über Verbündete, die im Zweikampf fehlen. Entschieden wird der Zweikampf deshalb gegen Veteran und Waldläuferin (Rekrut 49/46 %, Taschendieb 53/100 %, Schildknappe 0/3 %). Da Taschendieb ★1 zu schwach ist (44 %), wird er nicht abgeschwächt; der Zweikampf wird nach B0c3c und B0c4 neu geprüft.
- Leicht gestiegen sind die übrigen 1-Gold-Karten (Lehrling ★2 jetzt 58.5 %, Totengräber ★2 55.1 %) sowie Klingentänzerin ★1, Donnerbüchse ★1, Veteran ★1 und Bannerträger ★1, die vorher öfter gegen Rekrut und Schildknappe verloren. Lehrling ★2 kommt in B0c3b dazu.
- Unverändert: Kopfgeldjäger ★2 77 %, Champion 70 %; zu schwach weiter Mondpriesterin, Funkenreiter, Hehler, Fluchweber, Kesselflicker ★2, Runenschmied ★2, Ahnenpfahl ★2 (B0c4/B0c5).

## B0c3b: Lehrling, Waldläuferin, Klingentänzerin, Donnerbüchse, Kopfgeldjäger, Seelenhirte (umgesetzt am 2026-11-28)

Änderungen in `packages/engine/data/cards.json` (Kartenwerte nach B-3, alle innerhalb ±50 %). Lehrling ist Startkarte der Zauberer, die übrigen sind Königreichs- bzw. Klassen-Pool-Karten.

| Karte | Vorher | Nachher | Änderung | ★2 nachher |
| --- | --- | --- | --- | --- |
| Lehrling | Angriff 1, Leben 3, Durchbruch 0 | Leben 2 | −33 % | 2/4 |
| Waldläuferin | Angriff 3, Leben 3, Durchbruch 1 | Leben 2 | −33 % | 6/4 |
| Klingentänzerin | Angriff 4, Leben 4, Durchbruch 3 | Angriff 3 | −25 % | 6/8 |
| Donnerbüchse | Angriff 3, Leben 5, Durchbruch 1 | Leben 4 | −20 % | 6/8 |
| Kopfgeldjäger | Angriff 5, Leben 5, Durchbruch 4 | Leben 4 | −20 % | 10/8 |
| Seelenhirte | Angriff 3, Leben 7, Durchbruch 1 | Leben 6 | −14 % | 6/12 |

Geprüfte Varianten (je 5 Seeds × 3000 Paarungen, `--same-count`; Werte ★1 / ★2):

| Variante | Lehrling | Waldläuferin | Klingentänzerin | Donnerbüchse | Kopfgeldjäger | Seelenhirte | Zweikampf 1 Gold |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stand B0c3a | 50.3 / 58.5 | 57.4 / 60.8 | 62.0 / 68.4 | 62.3 / 60.8 | 55.6 / 77.0 | 56.1 / 63.7 | 69.3 % |
| v1: Leben −1 bei allen fünf (ohne Lehrling) | 49.9 / 61.2 | 49.9 / 46.9 | 57.5 / 58.2 | 53.4 / 53.6 | 46.0 / 54.5 | 51.4 / 63.7 | 77.0 % |
| v2: Klingentänzerin Angriff 3, Waldläuferin Angriff 2, Seelenhirte Leben 5 | 50.0 / 60.9 | 46.6 / 47.3 | 51.4 / 52.3 | 55.4 / 54.6 | 47.0 / 67.6 | 47.4 / 50.0 | 77.0 % |
| v3: wie v1, Waldläuferin Zauberschaden 2 → 1 statt Leben, Klingentänzerin Durchbruch 2 | 50.0 / 60.4 | 58.5 / 63.6 | 57.2 / 57.6 | 53.4 / 52.9 | 44.9 / 54.5 | 51.1 / 63.7 | 69.3 % |
| v4: wie v5, Kopfgeldjäger Angriff 4 statt Leben, Lehrling Zauberschaden 2 → 1 | 49.7 / 60.8 | 49.6 / 47.4 | 51.0 / 51.2 | 54.5 / 54.1 | 52.1 / 68.3 | 47.1 / 63.7 | 77.0 % |
| v5: Klingentänzerin Angriff 3, übrige Leben −1, Seelenhirte Leben 5 | 49.8 / 61.0 | 49.9 / 47.4 | 51.1 / 51.2 | 54.8 / 54.3 | 47.8 / 67.6 | 46.4 / 50.0 | 77.0 % |
| v6: wie v5, Seelenhirte Leben 6 | 49.8 / 60.9 | 49.7 / 47.5 | 51.0 / 51.2 | 54.8 / 54.3 | 46.3 / 54.5 | 50.8 / 63.7 | 77.0 % |
| **v7: wie v6, Lehrling Leben 2 (gewählt)** | **45.6 / 51.1** | **49.9 / 47.2** | **50.6 / 51.6** | **54.2 / 52.9** | **47.2 / 54.5** | **50.3 / 63.7** | **77.0 %** |

Beobachtungen zu den Varianten:

- **Zauberschaden wirkt kaum:** Lehrling und Waldläuferin mit halbem Zauberschaden (v3, v4) ändern ihre Siegquote nicht messbar. Die Zauber lösen in den kurzen Kämpfen offenbar selten aus (Manaleiste wird kaum voll). Hebel sind deshalb Angriff und Leben.
- **Kopfgeldjäger ★2 und Seelenhirte ★2 schließen sich gegenseitig aus:** Eine ★2-Einheit einer 5-Gold-Karte kostet 15 Gold und steht mit `--same-count` immer allein; ihr einziger Gegner ist eine andere ★2-Einheit einer 5-Gold-Karte (Kopfgeldjäger, Meisterdieb, Mondpriesterin, Seelenhirte, je rund 400 Kämpfe). Der Wert ist deshalb vor allem eine Rangfolge dieser vier: Wer den direkten Vergleich Kopfgeldjäger ★2 gegen Seelenhirte ★2 gewinnt, liegt bei 64–68 %, der andere bei 50–55 %. Mit Seelenhirte Leben 6 steht Kopfgeldjäger ★2 bei 54,5 % und Seelenhirte ★2 bei 63,7 %, mit Leben 5 umgekehrt (67,6 / 50,0 %). Gewählt ist Leben 6 (kleinere Änderung, kleinere Abweichung). Beide profitieren von der zu schwachen Mondpriesterin ★2 (B0c4); danach neu prüfen.
- **Zweikampf 1 Gold steigt wieder auf 77 %:** Entschieden wurde er bisher gegen Waldläuferin und Veteran. Jede Abschwächung der Waldläuferin (Leben oder Angriff) lässt die ★2-1-Gold-Karten gegen sie von 37 auf 75 % gewinnen. Die Waldläuferin selbst ist jetzt im Ziel (50 / 47 %); der Zweikampf wird in B0c3c weiter behandelt (Treiber: Taschendieb ★2 91 %, Lehrling ★2 80 %, Rekrut ★2 79 %, Totengräber ★2 76 %; Gegner Hehler, Kesselflicker, Bannerträger 89–100 %, Waldläuferin 75 %, Veteran 20 %).

| Kennzahl | Vorher (B0c3a) | Nachher (B0c3b) | Ziel |
| --- | ---: | ---: | --- |
| alle ★1-Einheiten | 49.9 % | 49.6 % | 45–55 % |
| alle ★2-Einheiten | 50.4 % | 51.5 % | 45–55 % |
| Zweikampf ★2 (1 Gold) gegen ★1 mit 3 Gold | 69.3 % | 77.0 % | 50–65 % |
| Zweikampf ★2 (2 Gold) gegen ★1 mit 6 Gold | 24.2 % | 24.2 % | 50–65 % |

| Karte | Kosten | ★ | Kämpfe | Vorher | Nachher | Bewertung nachher |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 1 | 10806 | 50.3 % | 45.6 % | ok |
| Lehrling | 1 | 2 | 4490 | 58.5 % | 51.1 % | ok |
| Totengräber | 1 | 1 | 10760 | 49.1 % | 49.0 % | ok |
| Totengräber | 1 | 2 | 4576 | 55.1 % | 59.7 % | zu stark |
| Taschendieb | 1 | 1 | 10868 | 43.8 % | 45.1 % | ok |
| Taschendieb | 1 | 2 | 4470 | 55.0 % | 57.8 % | zu stark |
| Rekrut | 1 | 1 | 10714 | 47.1 % | 47.7 % | ok |
| Rekrut | 1 | 2 | 4408 | 51.8 % | 54.4 % | ok |
| Schildknappe | 1 | 1 | 10746 | 48.4 % | 48.2 % | ok |
| Schildknappe | 1 | 2 | 4282 | 54.0 % | 56.5 % | zu stark |
| Goblin-Plänkler | 2 | 1 | 7476 | 52.0 % | 54.1 % | ok |
| Goblin-Plänkler | 2 | 2 | 3164 | 51.7 % | 56.3 % | zu stark |
| Söldner | 2 | 1 | 7362 | 51.9 % | 54.4 % | ok |
| Söldner | 2 | 2 | 3188 | 52.6 % | 56.2 % | zu stark |
| Funkenreiter | 2 | 1 | 7442 | 41.1 % | 41.6 % | zu schwach |
| Funkenreiter | 2 | 2 | 3168 | 36.0 % | 37.4 % | zu schwach |
| Bannerträger | 3 | 1 | 4448 | 67.2 % | 68.2 % | zu stark |
| Bannerträger | 3 | 2 | 1644 | 52.8 % | 57.3 % | zu stark |
| Hehler | 3 | 1 | 4390 | 25.4 % | 26.8 % | zu schwach |
| Hehler | 3 | 2 | 1538 | 11.0 % | 12.4 % | zu schwach |
| Waldläuferin | 3 | 1 | 4354 | 57.4 % | 49.9 % | ok |
| Waldläuferin | 3 | 2 | 1622 | 60.8 % | 47.2 % | ok |
| Schildwall-Veteran | 3 | 1 | 4488 | 66.2 % | 68.7 % | zu stark |
| Schildwall-Veteran | 3 | 2 | 1430 | 72.4 % | 76.5 % | zu stark |
| Kesselflicker | 3 | 1 | 4496 | 47.3 % | 50.8 % | ok |
| Kesselflicker | 3 | 2 | 1470 | 30.1 % | 35.6 % | zu schwach |
| Ahnenpfahl | 4 | 1 | 3940 | 45.0 % | 47.6 % | ok |
| Ahnenpfahl | 4 | 2 | 578 | 8.3 % | 9.5 % | zu schwach |
| Klingentänzerin | 4 | 1 | 3812 | 62.0 % | 50.6 % | ok |
| Klingentänzerin | 4 | 2 | 576 | 68.4 % | 51.6 % | ok |
| Fluchweber | 4 | 1 | 3940 | 43.0 % | 47.5 % | ok |
| Fluchweber | 4 | 2 | 552 | 36.2 % | 41.5 % | zu schwach |
| Runenschmied | 4 | 1 | 4018 | 47.9 % | 51.7 % | ok |
| Runenschmied | 4 | 2 | 668 | 34.3 % | 38.2 % | zu schwach |
| Donnerbüchse | 4 | 1 | 4034 | 62.3 % | 54.2 % | ok |
| Donnerbüchse | 4 | 2 | 582 | 60.8 % | 52.9 % | ok |
| Kopfgeldjäger | 5 | 1 | 3394 | 55.6 % | 47.2 % | ok |
| Kopfgeldjäger | 5 | 2 | 404 | 77.0 % | 54.5 % | ok |
| Meisterdieb | 5 | 1 | 3416 | 45.8 % | 50.3 % | ok |
| Meisterdieb | 5 | 2 | 388 | 50.5 % | 59.5 % | zu stark |
| Mondpriesterin | 5 | 1 | 3518 | 33.4 % | 35.7 % | zu schwach |
| Mondpriesterin | 5 | 2 | 468 | 15.0 % | 26.9 % | zu schwach |
| Seelenhirte | 5 | 1 | 3562 | 56.1 % | 50.3 % | ok |
| Seelenhirte | 5 | 2 | 388 | 63.7 % | 63.7 % | zu stark |
| Erzmagier | 6 | 1 | 2974 | 55.0 % | 57.0 % | zu stark |
| Champion der Arena | 6 | 1 | 3048 | 69.9 % | 71.0 % | zu stark |

Beobachtungen:

- Alle sechs Karten sind in beiden Sternstufen im Ziel, außer Seelenhirte ★2 (63,7 %, Messeffekt siehe oben). Lehrling ★1 liegt mit 45,6 % knapp im Ziel.
- Neu aus dem Ziel gestiegen (Gegner wurden schwächer): Totengräber ★2 59,7 %, Taschendieb ★2 57,8 %, Schildknappe ★2 56,5 %, Goblin-Plänkler ★2 56,3 %, Söldner ★2 56,2 %, Bannerträger ★2 57,3 %, Meisterdieb ★2 59,5 % (Rangfolge-Effekt der 5-Gold-★2). Die meisten liegen knapp über 55 % und kommen in B0c3c bzw. nach B0c4 erneut dran.
- Weiter zu stark und unverändert Aufgabe von B0c3c: Champion der Arena 71 %, Schildwall-Veteran 69 / 77 %, Bannerträger ★1 68 %; dazu Erzmagier 57 %.
- Zu schwach unverändert: Mondpriesterin, Funkenreiter, Hehler, Fluchweber ★2, Kesselflicker ★2, Runenschmied ★2, Ahnenpfahl ★2 (B0c4/B0c5).

## B0c3c1: Champion der Arena, Schildwall-Veteran, Bannerträger, zweiter Schritt (umgesetzt am 2026-11-29)

B0c3c ist geteilt in B0c3c1 (diese drei Karten), B0c3c2 (Zweikampf 1 Gold) und B0c3c3 (knapp zu starke Karten). Änderungen in `packages/engine/data/cards.json` (B-3); alle drei Werte liegen jetzt genau an der Grenze −50 % vom Startwert.

| Karte | Vorher (B0c2) | Nachher | Startwert | ★2 nachher |
| --- | --- | --- | --- | --- |
| Champion der Arena | Angriff 5, Leben 9 | Leben 6 | 6/12 | (keine ★2-Messung, 18 Gold) |
| Schildwall-Veteran | Angriff 2, Leben 6, Panzer 1 | Angriff 1 | 2/8 | 2/12 |
| Bannerträger | Angriff 2, Leben 4, Aura +1 Angriff | Leben 3 | 2/6 | 4/6 |

Geprüfte Varianten (je 5 Seeds × 3000 Paarungen, `--same-count`; Werte ★1 / ★2):

| Variante | Champion | Veteran | Bannerträger | Erzmagier | Zweikampf 1 Gold | Zweikampf 2 Gold |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stand B0c3b | 71.0 | 68.7 / 76.5 | 68.2 / 57.3 | 57.0 | 77.0 % | 24.2 % |
| v1: Champion Angriff 4, Veteran Leben 5, Bannerträger Leben 3 | 68.2 | 64.7 / 69.2 | 62.8 / 43.8 | 58.1 | 77.0 % | 24.2 % |
| v2: Champion Leben 7, Veteran Angriff 1, Bannerträger Angriff 1 | 59.0 | 55.5 / 53.1 | 65.3 / 44.0 | 59.4 | 89.0 % | 42.5 % |
| v3: Champion 4/7, Veteran Angriff 1, Bannerträger 1/3 | 55.5 | 55.8 / 53.7 | 60.2 / 33.2 | 60.2 | 89.0 % | 42.5 % |
| **v4: Champion Leben 6, Veteran Angriff 1, Bannerträger Leben 3 (gewählt)** | **47.7** | **55.6 / 51.8** | **63.4 / 45.9** | **61.6** | **86.9 %** | **51.0 %** |
| v5: Champion 4/8, Veteran 1/7, Bannerträger Leben 3 | 58.5 | 60.2 / 57.7 | 63.2 / 45.4 | 59.4 | 80.9 % | 42.5 % |
| v6: Champion 4/8, Veteran 1/5, Bannerträger Leben 3 | 59.2 | 50.4 / 41.3 | 63.4 / 47.3 | 60.0 | 90.4 % | 42.5 % |
| v7: Champion 4/7, Veteran Angriff 1, Bannerträger Leben 3 | 55.3 | 55.4 / 51.3 | 63.5 / 46.2 | 60.1 | 86.9 % | 42.5 % |

Beobachtungen zu den Varianten:

- **Veteran:** Leben −1 allein senkt ihn nur auf 65 / 69 % (v1); Angriff 1 bringt beide Sternstufen fast ins Ziel (★1 55,6 % knapp darüber). Angriff 1 und Leben 5 zusammen sind für ★2 zu viel (41 %).
- **Champion:** Angriff 4 senkt die Siegquote weniger als Leben −2. Nur Leben 6 bringt ihn ins Ziel; als Nebenwirkung steigt der Zweikampf 2 Gold von 24 auf 51 % (erstmals im Ziel), weil der Champion dort der stärkste ★1-Gegner war.
- **Bannerträger ★1 bleibt bei 60–65 %, egal ob Leben oder Angriff sinkt, während ★2 schnell unter 45 % fällt.** Seine Stärke ist die Aura (+1 Angriff für alle Verbündeten in der Arena), deren Zahl 1 nicht kleiner werden kann. Gewählt ist Leben 3 (★2 im Ziel); ★1 bleibt vorerst Ausnahme, Vorschlag an Jan als **F64** (Aura nur auf benachbarte Verbündete oder Kosten 4).
- **Zweikampf 1 Gold steigt auf 87 %:** Der Veteran war der einzige 3-Gold-Gegner, gegen den ★2-1-Gold-Karten meist verloren (vorher 20 %, jetzt 70 %). Je Karte: Taschendieb ★2 100 %, Totengräber ★2 96 %, Rekrut ★2 89 %, Lehrling ★2 80 %, Schildknappe ★2 69 %; je Gegner: Hehler und Kesselflicker 100 %, Bannerträger 89 %, Waldläuferin 75 %, Veteran 70 %. Das ist Aufgabe von B0c3c2.
- **Erzmagier steigt auf 62 %** (Champion war sein häufigster gleich teurer Gegner); dazu kommen einige ★2 billiger Karten über 55 % (B0c3c3).

| Kennzahl | Vorher (B0c3b) | Nachher (B0c3c1) | Ziel |
| --- | ---: | ---: | --- |
| alle ★1-Einheiten | 49.6 % | 49.3 % | 45–55 % |
| alle ★2-Einheiten | 51.5 % | 52.6 % | 45–55 % |
| Zweikampf ★2 (1 Gold) gegen ★1 mit 3 Gold | 77.0 % | 86.9 % | 50–65 % |
| Zweikampf ★2 (2 Gold) gegen ★1 mit 6 Gold | 24.2 % | 51.0 % | 50–65 % |

| Karte | Kosten | ★ | Kämpfe | Vorher | Nachher | Bewertung nachher |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 1 | 10806 | 45.6 % | 45.2 % | ok |
| Lehrling | 1 | 2 | 4490 | 51.1 % | 51.9 % | ok |
| Totengräber | 1 | 1 | 10760 | 49.0 % | 48.8 % | ok |
| Totengräber | 1 | 2 | 4576 | 59.7 % | 61.4 % | zu stark |
| Taschendieb | 1 | 1 | 10868 | 45.1 % | 44.8 % | zu schwach |
| Taschendieb | 1 | 2 | 4470 | 57.8 % | 59.4 % | zu stark |
| Rekrut | 1 | 1 | 10714 | 47.7 % | 47.2 % | ok |
| Rekrut | 1 | 2 | 4408 | 54.4 % | 55.2 % | zu stark |
| Schildknappe | 1 | 1 | 10746 | 48.2 % | 48.2 % | ok |
| Schildknappe | 1 | 2 | 4282 | 56.5 % | 57.2 % | zu stark |
| Goblin-Plänkler | 2 | 1 | 7476 | 54.1 % | 54.5 % | ok |
| Goblin-Plänkler | 2 | 2 | 3164 | 56.3 % | 61.8 % | zu stark |
| Söldner | 2 | 1 | 7362 | 54.4 % | 55.1 % | zu stark |
| Söldner | 2 | 2 | 3188 | 56.2 % | 61.4 % | zu stark |
| Funkenreiter | 2 | 1 | 7442 | 41.6 % | 42.2 % | zu schwach |
| Funkenreiter | 2 | 2 | 3168 | 37.4 % | 41.7 % | zu schwach |
| Bannerträger | 3 | 1 | 4448 | 68.2 % | 63.4 % | zu stark |
| Bannerträger | 3 | 2 | 1644 | 57.3 % | 45.9 % | ok |
| Hehler | 3 | 1 | 4390 | 26.8 % | 26.5 % | zu schwach |
| Hehler | 3 | 2 | 1538 | 12.4 % | 12.9 % | zu schwach |
| Waldläuferin | 3 | 1 | 4354 | 49.9 % | 51.9 % | ok |
| Waldläuferin | 3 | 2 | 1622 | 47.2 % | 55.0 % | ok |
| Schildwall-Veteran | 3 | 1 | 4488 | 68.7 % | 55.6 % | zu stark |
| Schildwall-Veteran | 3 | 2 | 1430 | 76.5 % | 51.8 % | ok |
| Kesselflicker | 3 | 1 | 4496 | 50.8 % | 52.0 % | ok |
| Kesselflicker | 3 | 2 | 1470 | 35.6 % | 39.5 % | zu schwach |
| Ahnenpfahl | 4 | 1 | 3940 | 47.6 % | 48.7 % | ok |
| Ahnenpfahl | 4 | 2 | 578 | 9.5 % | 9.3 % | zu schwach |
| Klingentänzerin | 4 | 1 | 3812 | 50.6 % | 53.8 % | ok |
| Klingentänzerin | 4 | 2 | 576 | 51.6 % | 58.2 % | zu stark |
| Fluchweber | 4 | 1 | 3940 | 47.5 % | 49.7 % | ok |
| Fluchweber | 4 | 2 | 552 | 41.5 % | 46.2 % | ok |
| Runenschmied | 4 | 1 | 4018 | 51.7 % | 53.5 % | ok |
| Runenschmied | 4 | 2 | 668 | 38.2 % | 41.2 % | zu schwach |
| Donnerbüchse | 4 | 1 | 4034 | 54.2 % | 56.7 % | zu stark |
| Donnerbüchse | 4 | 2 | 582 | 52.9 % | 57.2 % | zu stark |
| Kopfgeldjäger | 5 | 1 | 3394 | 47.2 % | 49.5 % | ok |
| Kopfgeldjäger | 5 | 2 | 404 | 54.5 % | 54.5 % | ok |
| Meisterdieb | 5 | 1 | 3416 | 50.3 % | 52.3 % | ok |
| Meisterdieb | 5 | 2 | 388 | 59.5 % | 59.5 % | zu stark |
| Mondpriesterin | 5 | 1 | 3518 | 35.7 % | 37.7 % | zu schwach |
| Mondpriesterin | 5 | 2 | 468 | 26.9 % | 26.9 % | zu schwach |
| Seelenhirte | 5 | 1 | 3562 | 50.3 % | 54.4 % | ok |
| Seelenhirte | 5 | 2 | 388 | 63.7 % | 63.7 % | zu stark |
| Erzmagier | 6 | 1 | 2974 | 57.0 % | 61.6 % | zu stark |
| Champion der Arena | 6 | 1 | 3048 | 71.0 % | 47.7 % | ok |


## P19: Messung ohne Spiegel-Verzerrung und mit Vertrauensbereich (2026-11-29, neuer Ausgangspunkt)

Aus der Prüfung vom 2026-11-29 (Befund A1). Keine Datenänderung, gemessen wird der Stand nach B0c3c1.

**Was sich am Werkzeug geändert hat** (`tools/sim/src/calibration.ts`):

- **Spiegel-Kämpfe zählen nicht mehr.** Haben beide Armeen dieselbe Karte im selben Stern, lieferte der Kampf für diese Karte bisher immer einen Sieg und eine Niederlage und zog die Quote Richtung 50 %. Solche Kämpfe zählen für diese Karte jetzt nicht (für die übrigen Karten der Armeen schon). Die Spalte „Spiegel“ nennt die ausgelassenen Kämpfe; jeder davon entfernt zwei Einträge (einen je Armee). Probe: „Kämpfe + 2 × Spiegel“ ergibt genau die bisherige Zahl (z. B. Lehrling ★1: 7998 + 2 × 1404 = 10 806). Ausgelassen wurden 15 % aller Einträge, bei den 1-Gold-Startkarten 26–27 %.
- **95-%-Vertrauensbereich** je Karte und je Zweikampf (Wilson-Intervall) in Konsole und CSV (`ci95_low_pct`, `ci95_high_pct`). Als Stichprobengröße zählen die **Paarungen**, nicht die Kämpfe: Beide Kämpfe einer Paarung (Seiten getauscht) nutzen dieselben Armeen und gehen fast immer gleich aus. Der Bereich ist dadurch eher etwas zu breit als zu eng.
- **Bewertung mit Unsicherheit:** „zu stark“/„zu schwach“ nur, wenn der ganze Bereich außerhalb des Ziels liegt; „ok“ nur, wenn er ganz im Ziel liegt; sonst **„unsicher“** (Quote nahe einer Grenze oder zu wenige Kämpfe). `MIN_FIGHTS` bleibt 30: Darunter ist die Wilson-Näherung selbst unzuverlässig (bei 30 Siegen aus 30 Kämpfen läge der Bereich schon ganz über 55 %).
- **Mehrere Seeds in einem Lauf:** `--seeds 1-5` (oder `--seeds 1,3,7`) fasst die Läufe zusammen und rechnet den Bereich über alle Paarungen. Das ersetzt das Zusammenrechnen von Hand.

Messung: `npm run calibrate -- --battles 3000 --budget 6,10,15 --same-count --seeds 1-5` (15 000 Paarungen, 30 000 Kämpfe, 7 s). „Mit Spiegeln“ ist die B0c3c1-Messung von oben (gleiche Seeds, gleiche Kämpfe).

| Kennzahl | Mit Spiegeln (B0c3c1) | Ohne Spiegel (P19) | Ziel |
| --- | ---: | ---: | --- |
| alle ★1-Einheiten (alle Kämpfe zusammen) | 49.3 % | 49.1 % | 45–55 % |
| alle ★2-Einheiten (alle Kämpfe zusammen) | 52.6 % | 52.8 % | 45–55 % |
| Zweikampf ★2 (1 Gold) gegen ★1 mit 3 Gold | 86.9 % | 86.9 % | 50–65 % |
| Zweikampf ★2 (2 Gold) gegen ★1 mit 6 Gold | 51.0 % | 51.0 % | 50–65 % |
| Bewertungen ok / unsicher / zu stark / zu schwach | 21 / – / 15 / 10 | 9 / 18 / 10 / 9 | |

Die Zweikämpfe haben keine Spiegel und sind unverändert (gleiche Zahlen wie bei B0c3c1, also reproduzierbar).

| Karte | Kosten | ★ | Kämpfe | Spiegel | Mit Spiegeln (B0c3c1) | Ohne Spiegel | 95-%-Bereich | Bewertung neu | Bewertung alt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Lehrling | 1 | 1 | 7998 | 1404 | 45.2 % | 43.5 % | 42.0–45.1 % | unsicher | ok |
| Lehrling | 1 | 2 | 4050 | 220 | 51.9 % | 52.1 % | 49.9–54.2 % | ok | ok |
| Totengräber | 1 | 1 | 7820 | 1470 | 48.8 % | 48.3 % | 46.7–49.9 % | ok | ok |
| Totengräber | 1 | 2 | 4112 | 232 | 61.4 % | 62.7 % | 60.6–64.7 % | **zu stark** | zu stark |
| Taschendieb | 1 | 1 | 7960 | 1454 | 44.8 % | 43.0 % | 41.4–44.5 % | **zu schwach** | zu schwach |
| Taschendieb | 1 | 2 | 4126 | 172 | 59.4 % | 60.2 % | 58.0–62.3 % | **zu stark** | zu stark |
| Rekrut | 1 | 1 | 7850 | 1432 | 47.2 % | 46.2 % | 44.6–47.7 % | unsicher | ok |
| Rekrut | 1 | 2 | 3964 | 222 | 55.2 % | 55.8 % | 53.6–57.9 % | unsicher | zu stark |
| Schildknappe | 1 | 1 | 7838 | 1454 | 48.2 % | 47.5 % | 46.0–49.1 % | ok | ok |
| Schildknappe | 1 | 2 | 3898 | 192 | 57.2 % | 57.9 % | 55.7–60.1 % | **zu stark** | zu stark |
| Goblin-Plänkler | 2 | 1 | 6216 | 630 | 54.5 % | 55.4 % | 53.7–57.2 % | unsicher | ok |
| Goblin-Plänkler | 2 | 2 | 2868 | 148 | 61.8 % | 63.0 % | 60.5–65.5 % | **zu stark** | zu stark |
| Söldner | 2 | 1 | 6058 | 652 | 55.1 % | 56.2 % | 54.4–58.0 % | unsicher | zu stark |
| Söldner | 2 | 2 | 2908 | 140 | 61.4 % | 62.6 % | 60.0–65.0 % | **zu stark** | zu stark |
| Funkenreiter | 2 | 1 | 6046 | 698 | 42.2 % | 40.3 % | 38.6–42.1 % | **zu schwach** | zu schwach |
| Funkenreiter | 2 | 2 | 2828 | 170 | 41.7 % | 40.7 % | 38.1–43.2 % | **zu schwach** | zu schwach |
| Bannerträger | 3 | 1 | 4008 | 220 | 63.4 % | 64.9 % | 62.8–67.0 % | **zu stark** | zu stark |
| Bannerträger | 3 | 2 | 1532 | 56 | 45.9 % | 45.6 % | 42.1–49.1 % | unsicher | ok |
| Hehler¹ | 3 | 1 | 3946 | 222 | 26.5 % | 23.9 % | 22.0–25.8 % | **zu schwach** | zu schwach |
| Hehler¹ | 3 | 2 | 1406 | 66 | 12.9 % | 9.4 % | 7.4–11.8 % | **zu schwach** | zu schwach |
| Waldläuferin | 3 | 1 | 3974 | 190 | 51.9 % | 52.1 % | 49.9–54.3 % | ok | ok |
| Waldläuferin | 3 | 2 | 1518 | 52 | 55.0 % | 55.3 % | 51.8–58.8 % | unsicher | ok |
| Schildwall-Veteran | 3 | 1 | 4040 | 224 | 55.6 % | 56.2 % | 54.0–58.3 % | unsicher | zu stark |
| Schildwall-Veteran | 3 | 2 | 1298 | 66 | 51.8 % | 52.0 % | 48.2–55.8 % | unsicher | ok |
| Kesselflicker | 3 | 1 | 4100 | 198 | 52.0 % | 52.2 % | 50.0–54.4 % | ok | ok |
| Kesselflicker | 3 | 2 | 1362 | 54 | 39.5 % | 38.7 % | 35.1–42.4 % | **zu schwach** | zu schwach |
| Ahnenpfahl | 4 | 1 | 3620 | 160 | 48.7 % | 48.6 % | 46.3–50.9 % | ok | ok |
| Ahnenpfahl | 4 | 2 | 534 | 22 | 9.3 % | 6.0 % | 3.7–9.5 % | **zu schwach** | zu schwach |
| Klingentänzerin | 4 | 1 | 3528 | 142 | 53.8 % | 54.1 % | 51.7–56.4 % | unsicher | ok |
| Klingentänzerin | 4 | 2 | 528 | 24 | 58.2 % | 58.9 % | 52.9–64.7 % | unsicher | zu stark |
| Fluchweber¹ | 4 | 1 | 3584 | 178 | 49.7 % | 49.6 % | 47.3–52.0 % | ok | ok |
| Fluchweber¹ | 4 | 2 | 504 | 24 | 46.2 % | 45.8 % | 39.8–52.0 % | unsicher | ok |
| Runenschmied | 4 | 1 | 3670 | 174 | 53.5 % | 53.9 % | 51.6–56.1 % | unsicher | ok |
| Runenschmied | 4 | 2 | 612 | 28 | 41.2 % | 40.4 % | 35.0–45.9 % | unsicher | zu schwach |
| Donnerbüchse | 4 | 1 | 3642 | 196 | 56.7 % | 57.5 % | 55.2–59.7 % | **zu stark** | zu stark |
| Donnerbüchse | 4 | 2 | 502 | 40 | 57.2 % | 58.4 % | 52.2–64.3 % | unsicher | zu stark |
| Kopfgeldjäger | 5 | 1 | 3098 | 148 | 49.5 % | 49.4 % | 46.9–51.9 % | ok | ok |
| Kopfgeldjäger | 5 | 2 | 324 | 40 | 54.5 % | 55.6 % | 47.9–63.0 % | unsicher | ok |
| Meisterdieb¹ | 5 | 1 | 3160 | 128 | 52.3 % | 52.5 % | 50.0–55.0 % | ok | ok |
| Meisterdieb¹ | 5 | 2 | 276 | 56 | 59.5 % | 63.4 % | 55.1–71.0 % | **zu stark** | zu stark |
| Mondpriesterin | 5 | 1 | 3250 | 134 | 37.7 % | 36.6 % | 34.3–39.0 % | **zu schwach** | zu schwach |
| Mondpriesterin | 5 | 2 | 328 | 70 | 26.9 % | 17.1 % | 12.1–23.6 % | **zu schwach** | zu schwach |
| Seelenhirte | 5 | 1 | 3258 | 152 | 54.4 % | 54.8 % | 52.4–57.2 % | unsicher | ok |
| Seelenhirte | 5 | 2 | 300 | 44 | 63.7 % | 67.7 % | 59.8–74.6 % | **zu stark** | zu stark |
| Erzmagier | 6 | 1 | 2710 | 132 | 61.6 % | 62.7 % | 60.1–65.3 % | **zu stark** | zu stark |
| Champion der Arena | 6 | 1 | 2792 | 128 | 47.7 % | 47.5 % | 44.8–50.1 % | unsicher | ok |

¹ = Karte wirkt auch außerhalb des Kampfes; die Messung sieht nur den Kampfteil. Erzmagier ★2 und Champion ★2 (18 Gold) kommen bei Budget 15 nicht vor.

**Beobachtungen:**

- **Ohne Spiegel rücken die Quoten von 50 % weg**, am stärksten bei Karten, die oft doppelt vorkommen: Lehrling ★1 45,2 → 43,5 %, Funkenreiter ★1 42,2 → 40,3 %, Hehler ★1 26,5 → 23,9 %, Mondpriesterin ★2 26,9 → 17,1 %, Meisterdieb ★2 59,5 → 63,4 %, Seelenhirte ★2 63,7 → 67,7 %, Goblin-Plänkler ★1 54,5 → 55,4 %.
- **Viele bisherige „ok“ sind nur „unsicher“:** Der Bereich ist bei ★1-Karten etwa ±1,5–2,5 Punkte breit, bei teuren ★2-Einheiten (300–600 Kämpfe) ±4–8 Punkte. Mit 5 Seeds × 3000 Paarungen lässt sich bei ★2 der 4- und 5-Gold-Karten meist gar nicht zwischen „ok“ und „knapp daneben“ unterscheiden. Für Entscheidungen an der Grenze braucht es mehr Paarungen (z. B. `--battles 12000`, etwa 30 s) oder einen gezielten Budget-Lauf.
- **Sicher zu stark** (ganzer Bereich über 55 %): Totengräber ★2, Taschendieb ★2, Schildknappe ★2, Goblin-Plänkler ★2, Söldner ★2, Bannerträger ★1 (F64), Donnerbüchse ★1, Meisterdieb ★2¹, Seelenhirte ★2, Erzmagier ★1. Rekrut ★2 und Söldner ★1 liegen knapp darüber, aber noch „unsicher“.
- **Sicher zu schwach** (ganzer Bereich unter 45 %): Taschendieb ★1, Funkenreiter ★1/★2, Hehler¹, Kesselflicker ★2, Ahnenpfahl ★2, Mondpriesterin ★1/★2. Lehrling ★1 ist mit 42,0–45,1 % nur knapp „unsicher“.

**Ausgangspunkt für B0c3c2 und B0c3c3:** diese Tabelle (ohne Spiegel, mit Bereich) statt der B0c3c1-Tabelle. B0c3c2 (Zweikampf 1 Gold 86,9 %) ist unverändert nötig. Für B0c3c3 sind die „sicher zu stark“-Einträge die Kandidaten; Karten mit „unsicher“ sollten erst nach einer längeren Messung angepasst werden.

## B0c3c2: Zweikampf 1 Gold und neue Tauschprobe (2026-11-30)

**Ergebnis in einem Satz:** Der Zweikampf 1 Gold (86,9 %) lässt sich über Kartenwerte nicht ins Ziel 50–65 % bringen, ohne andere Karten aus ihrem Ziel zu schieben; misst man dieselbe Frage (B-1) im Armee-Kontext, liegt die ★2-Einheit einer 1-Gold-Karte mit **59,4 %** im Ziel. Keine Datenänderung; neue Frage **F65**.

### Warum der Zweikampf allein irreführt

Im Zweikampf steht eine einzelne ★2-Einheit gegen eine einzelne 3-Gold-Karte. Die 3-Gold-Karten ziehen ihren Wert aber zum großen Teil aus Wirkungen, die erst mit Verbündeten zählen (B-2): die Aura des Bannerträgers (+1 Angriff für Verbündete), der Flächenschaden der Waldläuferin (3 Ziele), das Gold des Hehlers (außerhalb des Kampfes). Allein zählen nur Angriff und Leben, und da ist eine ★2 mit doppelten Werten überlegen. Einzelne Zweikämpfe gehen fast immer 0:100 aus (Stand B0c3c1, Reihenfolge der Gegner Bannerträger / Hehler / Waldläuferin / Veteran / Kesselflicker):

| ★2-Einheit | Zweikampf je Gegner (%) |
| --- | --- |
| Lehrling | 98 / 100 / 100 / 0 / 100 |
| Totengräber | 98 / 100 / 84 / 100 / 100 |
| Taschendieb | 100 / 100 / 100 / 100 / 100 |
| Rekrut | 100 / 100 / 46 / 100 / 100 |
| Schildknappe | 50 / 100 / 47 / 51 / 100 |

### Geprüfte Varianten (nur im Speicher, 5 Seeds × 3000 Paarungen, `--same-count`)

| Variante | Zweikampf 1 Gold | ohne Hehler | Zweikampf 2 Gold | Nebenwirkung in Armeen (★1 / ★2) |
| --- | ---: | ---: | ---: | --- |
| Stand B0c3c1 | 86.9 % | 83.6 % | 51.0 % | – |
| Sternfaktor ★2 1,9 (oder 1,8) | 31.7 % | 17.1 % | 19.4 % | Abrundung: aus 2 wird 3 statt 4, ★2 bricht überall ein |
| Kesselflicker Leben 4 → 5 | 82.0 % | 77.5 % | 51.0 % | Kesselflicker 57,2 / 44,2 % |
| Kesselflicker Leben 4 → 6 | 82.0 % | 77.5 % | 51.0 % | Kesselflicker 60,0 / 49,6 % |
| Waldläuferin Leben 2 → 3 | 79.3 % | 74.1 % | 51.0 % | Waldläuferin 62,3 / 72,0 % |
| Kesselflicker 6 und Waldläuferin 3 | 74.4 % | 68.0 % | 51.0 % | beide über 55 % |
| Kesselflicker 6 und Totengräber Leben 3 → 2 | 75.8 % | 69.8 % | 51.0 % | Totengräber ★1 41,7 % |
| Schildwall-Veteran Leben 6 → 7 | 80.9 % | 76.1 % | 51.0 % | Veteran 61,5 / 59,0 % |

- Der **Sternfaktor** ist kein Hebel: Wegen der Abrundung (R-15.2, `Math.floor`) wirkt jeder Wert unter 2,0 wie 1,5 auf die kleinen Werte der 1-Gold-Karten; 2,0 ist der einzige Wert, der sie genau verdoppelt.
- **Gegner stärken** hilft nur wenig je Schritt und schiebt die 3-Gold-Karten in Armeen über 55 %. Die beste Mischung (74 %) liegt noch weit über dem Ziel.
- **1-Gold-Karten schwächen** trifft auch ★1, und die liegen schon bei 43–48 % (Taschendieb ★1 sogar zu schwach, ★2 zu stark: das lässt sich über Werte nicht gleichzeitig lösen).
- Hehler und Kesselflicker verlieren jeden Zweikampf (10 von 25 Paarungen). Selbst wenn die ★2-Einheiten alle übrigen Zweikämpfe nur zur Hälfte gewännen, lägen sie bei 70 %.

### Neu im Werkzeug: Tauschprobe

`tools/sim/src/calibration.ts` (`runSwapTests`, `swapPairing`, `averageByCost`): Beide Armeen bekommen **dieselbe zufällige Begleitung auf denselben Feldern** (Budget minus 3·k Gold, höchstens 4 Einheiten, ★2 erlaubt); der einzige Unterschied ist ein Platz mit der ★2-Einheit (Kosten k) bzw. der ★1-Karte mit genau 3·k Gold. Jede Paarung wird mit getauschten Seiten gespielt. Gemessen wird also genau die Frage von B-1: Macht der Tausch die Armee stärker? Nur für Karten mit einem ★1-Gegenstück mit genau dreifachen Kosten (1 und 2 Gold, F63). Ausgabe als eigene Tabelle, als `tauschprobe.csv` und in der neuen Tabelle „Ø ★2 gegen ★1 mit dreifachen Kosten“ (Durchschnitt je Kostenstufe mit Vertrauensbereich, für Zweikampf und Tauschprobe). Wiederholungen je Gegner: `--swap-repeats` (Vorgabe 100). Die übrigen Messungen bleiben unverändert (eigener Zufallsstrom; geprüft: `karten.csv` und `zweikampf.csv` identisch mit vorher).

Messung: `npm run calibrate -- --battles 3000 --budget 6,10,15 --same-count --seeds 1-5` (jetzt etwa 20 s).

| Ø ★2 gegen ★1 mit dreifachen Kosten | Kämpfe | Siegquote ★2 | 95-%-Bereich | Bewertung (50–65 %) |
| --- | ---: | ---: | ---: | --- |
| Zweikampf 1 Gold | 10000 | 86.9 % | 85.9–87.8 % | zu stark |
| Zweikampf 2 Gold | 2400 | 51.0 % | 48.2–53.8 % | unsicher |
| **Tauschprobe 1 Gold** | 25000 | **59.4 %** | 58.5–60.2 % | **ok** |
| **Tauschprobe 2 Gold** | 6000 | **46.7 %** | 44.9–48.5 % | **zu schwach** |

Tauschprobe 1 Gold je ★2-Einheit: Lehrling 55,3 %, Totengräber 66,2 %, Taschendieb 64,0 %, Rekrut 55,1 %, Schildknappe 56,2 %. Je ersetzter Karte: Bannerträger 41,0 % (die Aura ist mehr wert als eine ★2, passt zu F64), Hehler 87,4 % (Wirkung außerhalb des Kampfes), Waldläuferin 57,1 %, Veteran 50,7 %, Kesselflicker 60,6 %. Ohne Hehler: 52,4 %.

Tauschprobe 2 Gold je ★2-Einheit: Goblin-Plänkler 49,0 %, Söldner 51,2 %, Funkenreiter 39,8 %; je ersetzter Karte: Erzmagier 41,0 %, Champion der Arena 52,4 %. Die Zeile liegt unter dem Ziel, weil der Erzmagier zu stark (62,7 %, B0c3c3) und der Funkenreiter zu schwach ist (40 %, B0c4). Sie wird nach diesen Schritten erneut geprüft.

### Folgerung

- Für B-1 („★2 etwas stärker als ★1 mit dreifachen Kosten“) wird bis zu Jans Antwort die **Tauschprobe** bewertet; der Zweikampf wird weiter ausgegeben, zählt aber nicht für die Abnahme (**F65**).
- Keine Kartenwerte geändert: Keine geprüfte Variante bringt den Zweikampf ins Ziel, alle verschlechtern Armee-Quoten.
- Für B0c3c3 und B0c4: Tauschprobe 2 Gold (46,7 %) im Blick behalten; Totengräber ★2 und Taschendieb ★2 liegen auch in der Tauschprobe am oberen Rand (64–66 %).

## B0c3c3a: Erzmagier und Donnerbüchse (umgesetzt am 2026-11-30)

B0c3c3 ist im Backlog in drei Schritte geteilt: **a** die beiden ★1-Karten, die sicher zu stark sind (Erzmagier, Donnerbüchse), **b** die ★2-Einheiten der 1- und 2-Gold-Karten, **c** Seelenhirte ★2 und die übrigen ★2 mit wenigen Kämpfen. Die ★1-Karten kommen zuerst, weil sie in allen Armeen mitkämpfen und der Erzmagier die Tauschprobe 2 Gold verzerrte.

**Änderung** (`packages/engine/data/cards.json`): Erzmagier Leben 8 → 6 (Startwert 8, −25 %), Donnerbüchse Leben 4 → 3 (Startwert 5, −40 %).

### Varianten (im Speicher, 5 Seeds × 3000 Paarungen, `--same-count`)

| Variante | Erzmagier ★1 | Donnerbüchse ★1 / ★2 | Tauschprobe 2 Gold | Bemerkung |
| --- | ---: | ---: | ---: | --- |
| Stand P19/B0c3c2 | 62.7 % | 57.5 / 58.4 % | 46.7 % | – |
| Erzmagier Zauberschaden 6 → 5 oder 4 | 62.7 % | 57.5 / 58.4 % | 46.7 % | **kein einziges Ergebnis ändert sich** |
| Donnerbüchse Zauberschaden 3 → 2 | 62.7 % | 57.5 / 58.4 % | 46.7 % | ebenso |
| Erzmagier Leben 7 | 60.1 % | 57.6 / 59.0 % | 49.1 % | noch zu stark |
| **Erzmagier Leben 6** | **50.7 %** | 57.8 / 61.4 % | **56.4 %** | gewählt |
| Erzmagier Angriff 2 | 41.3 % | 58.0 / 60.2 % | 57.0 % | zu schwach |
| **Donnerbüchse Leben 3** | 63.8 % | **49.9 / 47.2 %** | 46.6 % | gewählt |
| Donnerbüchse Angriff 2 | 64.0 % | 44.5 / 35.9 % | 46.7 % | ★2 zu schwach |

**Warum Zauberschaden nichts ändert:** Ein Kampf dauert im Mittel etwa 23 Ticks. Mit `manaMax` 100 und +10 Mana je Angriff (alle 10 Ticks) bzw. +5 je Treffer wirkt eine Einheit ihre Fähigkeit erst nach etwa 7–10 Angriffen; vorher ist sie oder der Gegner tot. In 3000 zufälligen Kämpfen (Budget 6/10/15) wirkten Lehrling (1604 Einsätze), Donnerbüchse (413) und Mondpriesterin (392) keine einzige Fähigkeit, Waldläuferin 2-mal (617), Erzmagier 1-mal (345). Das bestätigt die Beobachtung aus B0c3b und erklärt, warum Mondpriesterin und Lehrling ★1 über Werte schwer ins Ziel kommen. Die Mana-Regel ist nicht [TUNING], deshalb Frage **F66**.

### Messung nach der Änderung

`npm run calibrate -- --battles 3000 --budget 6,10,15 --same-count --seeds 1-5`

| Karte | ★ | Vorher (P19) | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | ---: | --- |
| Erzmagier | 1 | 62.7 % | 51.8 % | 49.1–54.5 % | ok |
| Donnerbüchse | 1 | 57.5 % | 50.2 % | 47.9–52.5 % | ok |
| Donnerbüchse | 2 | 58.4 % | 50.0 % | 43.9–56.1 % | unsicher (502 Kämpfe) |
| Klingentänzerin | 2 | 58.9 % | 64.4 % | 58.4–69.9 % | zu stark (528 Kämpfe) |
| Lehrling | 1 | 43.5 % | 43.2 % | 41.7–44.7 % | zu schwach (vorher knapp unsicher) |
| Funkenreiter | 2 | 40.7 % | 43.7 % | 41.2–46.3 % | unsicher |

| Ø ★2 gegen ★1 mit dreifachen Kosten | Vorher | Nachher | 95-%-Bereich | Bewertung (50–65 %) |
| --- | ---: | ---: | ---: | --- |
| Zweikampf 1 Gold | 86.9 % | 86.9 % | 85.9–87.8 % | zu stark (zählt nicht, F65) |
| Zweikampf 2 Gold | 51.0 % | 59.4 % | 56.6–62.1 % | ok |
| Tauschprobe 1 Gold | 59.4 % | 59.4 % | 58.5–60.2 % | ok |
| **Tauschprobe 2 Gold** | 46.7 % | **56.2 %** | 54.4–57.9 % | **ok** |

Tauschprobe 2 Gold je ersetzter Karte: Erzmagier 41,0 → 60,1 % (Goblin-Plänkler 56,7, Söldner 60,7, Funkenreiter 63,0 %), Champion der Arena 52,4 → 52,2 % (unverändert im Rahmen der Messung).

Bewertungen gesamt: ok 9 → 11, zu stark 10 → 9, zu schwach 9 → 9, unsicher 18 → 17 (2 × zu wenig Daten).

**Für die nächsten Schritte:**

- **B0c3c3b:** ★2 der 1- und 2-Gold-Karten weiter sicher zu stark: Totengräber 62,8 %, Taschendieb 60,2 %, Schildknappe 58,4 %, Goblin-Plänkler 63,6 %, Söldner 63,1 %. Die Tauschprobe 2 Gold liegt jetzt bei 56,2 %; wird ★2 der 2-Gold-Karten schwächer, sinkt sie wieder. Taschendieb ★1 ist zugleich zu schwach (42,8 %).
- **B0c3c3c:** Seelenhirte ★2 (67,7 %), Klingentänzerin ★2 (64,4 %), Meisterdieb ★2 (Wirkung außerhalb des Kampfes) mit längerer Messung prüfen (je nur 300–530 Kämpfe).
- **B0c4:** Lehrling ★1 ist jetzt „zu schwach“ (43,2 %). Wird der Funkenreiter stärker, steigt die Tauschprobe 2 Gold gegen den Erzmagier (jetzt schon 63,0 %).

## F66: Mana-Regel `manaMax` 30 (umgesetzt am 2026-12-01)

Jan hat F66 freigegeben („Alles ist zur Änderung freigegeben“). Ziel: Mana-Fähigkeiten sollen in den kurzen Frontkämpfen (Ø 23 Ticks) tatsächlich wirken.

### Wie oft wirkt eine Fähigkeit? (2000 zufällige Kämpfe, Budget 6/10/15, Wirkungen je Einsatz der Karte)

| `manaMax` | Lehrling | Waldläuferin | Donnerbüchse | Mondpriesterin | Erzmagier |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 (bisher) | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| 50 | 0.06 | 0.04 | 0.08 | 0.18 | 0.11 |
| 40 | 0.11 | 0.08 | 0.15 | 0.46 | 0.23 |
| **30** | **0.25** | **0.21** | **0.27** | **1.34** | **0.43** |
| 20 | 0.51 | 0.45 | 0.60 | 2.03 | 0.74 |
| 100, aber +25 je Angriff / +10 je Treffer | 0.07 | 0.04 | 0.06 | 0.27 | 0.14 |

Mehr Mana je Angriff wirkt kaum, weil die meisten Einheiten nur 1–3-mal angreifen. Bei 20 werden die Magier zu stark (Erzmagier ★1 74 %, Donnerbüchse ★2 68 %, Waldläuferin ★2 73 %, Mondpriesterin ★1 64 %). **Gewählt: 30.**

### Nachkalibrierung bei `manaMax` 30 (im Speicher, 5 Seeds × 3000 Paarungen, `--same-count`)

| Variante | Erzmagier ★1 | Waldläuferin ★1 / ★2 | Tauschprobe 2 Gold |
| --- | ---: | ---: | ---: |
| nur `manaMax` 30 | 63.9 % | 55.1 / 65.5 % | 46.4 % |
| + Erzmagier Schaden 4 | 61.2 % | 55.1 / 65.5 % | 48.2 % |
| + Waldläuferin Schaden 1 | 61.5 % | 52.7 / 59.3 % | 48.2 % |
| Erzmagier Leben 5, Waldläuferin 2 Ziele | 57.7 % | 54.6 / 64.0 % | 48.5 % |
| Erzmagier Leben 5 / Schaden 4, Waldläuferin Schaden 1 | 55.3 % | 52.7 / 59.3 % | 50.2 % |
| **Erzmagier Leben 5 / Schaden 3, Waldläuferin Schaden 1** | **53.4 %** | **52.7 / 59.4 %** | **51.8 %** |
| Erzmagier Leben 4 / Schaden 5, Waldläuferin Schaden 1 | 43.6 % | 52.9 / 59.4 % | 53.8 % |

### Messung nach der Änderung

`npm run calibrate -- --battles 3000 --budget 6,10,15 --same-count --seeds 1-5`

| Karte | ★ | Vorher (B0c3c3a) | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 43.2 % | 46.6 % | 45.1–48.2 % | ok |
| Lehrling | 2 | 52.4 % | 58.2 % | 56.1–60.4 % | zu stark |
| Waldläuferin | 1 | 53.1 % | 52.7 % | 50.5–54.9 % | ok |
| Waldläuferin | 2 | 57.8 % | 59.4 % | 55.9–62.9 % | zu stark |
| Donnerbüchse | 1 | 50.2 % | 54.5 % | 52.2–56.8 % | unsicher |
| Donnerbüchse | 2 | 50.0 % | 59.6 % | 53.4–65.4 % | unsicher |
| Mondpriesterin | 1 | 37.6 % | 54.5 % | 52.1–56.9 % | unsicher |
| Mondpriesterin | 2 | 17.1 % | 17.1 % | 12.1–23.6 % | zu schwach |
| Erzmagier | 1 | 51.8 % | 53.4 % | 50.7–56.0 % | unsicher |
| Totengräber | 2 | 62.8 % | 61.5 % | 59.4–63.6 % | zu stark |
| Schildknappe | 2 | 58.4 % | 55.7 % | 53.5–57.9 % | unsicher |
| Goblin-Plänkler | 2 | 63.6 % | 60.9 % | 58.3–63.4 % | zu stark |
| Söldner | 2 | 63.1 % | 60.3 % | 57.8–62.8 % | zu stark |

| Ø ★2 gegen ★1 mit dreifachen Kosten | Vorher | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | --- |
| Zweikampf 1 Gold | 86.9 % | 90.9 % | 90.1–91.7 % | zu stark (zählt nicht, F65) |
| Zweikampf 2 Gold | 59.4 % | 59.4 % | 56.6–62.1 % | ok |
| Tauschprobe 1 Gold | 59.4 % | 61.1 % | 60.2–61.9 % | ok |
| Tauschprobe 2 Gold | 56.2 % | 51.8 % | 50.0–53.6 % | ok |

Bewertungen gesamt: ok 9, unsicher 21, zu stark 10, zu schwach 6, zu wenig Daten 2 (vorher 11 / 17 / 9 / 9). Weniger „ok“, weil mehrere Karten mit Mana-Fähigkeit jetzt knapp über 55 % liegen (Donnerbüchse, Mondpriesterin, Erzmagier „unsicher“) und Lehrling ★2 auf „zu stark“ steigt.

Mondpriesterin ★2 bleibt bei 17 % mit nur 328 Kämpfen: Bei Budget 15 steht sie als einzige ★2 (15 Gold) allein gegen bis zu 5 Einheiten; ihr Schild hilft dann niemandem. Das gehört zu B0c4/B0c5.

**Partien** (`npm run sim -- --games 300 --seed 1`, GreedyBot): Siegquote je Anführer vorher/nachher Brann 38,0/29,7 %, Ilyra 17,0/20,3 %, Morgra 43,0/45,0 %, Vex 2,0/5,3 %; Runden im Schnitt 9,8 → 9,6. Die Anführer-Fähigkeiten (Schildstoß, Arkanbolzen, Rückenstich, Lebensband) wirken jetzt ebenfalls öfter; Anführer-Balancing folgt mit B1.

## B0c3c3b: ★2 der 1-Gold-Karten und Waldläuferin (umgesetzt am 2026-12-01)

**Ergebnis in einem Satz:** Totengräber, Taschendieb, Lehrling und Waldläuferin sind als ★2 nicht mehr „sicher zu stark“, ohne dass ihre ★1 aus dem Ziel fallen; Goblin-Plänkler und Söldner bleiben unverändert, weil jede Abschwächung ihrer ★2 die Tauschprobe (B-1) unter 50 % drückt (Frage **F67**).

**Änderung** (`packages/engine/data/cards.json`, alle innerhalb ±50 % der Startwerte): Taschendieb 2/2 → **1/3**, Totengräber Leben 3 → **2**, Lehrling Zauberschaden 2 → **1**, Waldläuferin Angriff 3 → **2** und Leben 2 → **3** (Startwert).

### Warum ★2 billiger Karten schwer zu treffen ist

★2 verdoppelt Angriff, Leben und Fähigkeitsschaden (R-15.2, Faktor 2,0). Bei gleichem Verhältnis Angriff/Leben liegt ★2 deshalb immer etwa gleich weit über ★1 (bei 1-Gold-Karten 10–16 Punkte). Hebel, die ★2 stärker treffen als ★1, gibt es nur über die Aufteilung von Angriff und Leben (Schwellen: wie viele Treffer braucht ein Gegner?) und über Fähigkeitszahlen, die mit dem Stern wachsen. Nicht skalierte Zahlen (Mana des Totengräbers, Zahl der Ziele der Waldläuferin) wirken auf beide Sterne gleich.

### Varianten (im Speicher, 5 Seeds × 3000 Paarungen, `--same-count`; ★1 / ★2, Tauschprobe je Karte)

| Variante | ★1 | ★2 | Tauschprobe der Karte | Bemerkung |
| --- | ---: | ---: | ---: | --- |
| Stand F66 Totengräber 1/3 | 49.6 % | 61.5 % | 67.5 % | – |
| **Totengräber Leben 2** | 43.9 % | 50.3 % | 53.3 % | gewählt |
| Totengräber Leben 2, Mana 15 | 44.1 % | 50.3 % | 53.2 % | Mana hilft ★1 nicht |
| Totengräber 2/1 | 52.4 % | 52.9 % | 55.1 % | beste Werte, aber Angriff +100 %, Leben −67 % (nicht erlaubt) |
| Totengräber 2/2 | 56.5 % | 70.0 % | 73.9 % | zu stark |
| Stand F66 Taschendieb 2/2 | 43.6 % | 59.6 % | 64.1 % | – |
| **Taschendieb 1/3** | 44.0 % | 53.1 % | 58.3 % | gewählt |
| Taschendieb Leben 1 | 37.9 % | 38.0 % | 39.1 % | zu schwach |
| Stand F66 Lehrling Schaden 2 | 46.6 % | 58.2 % | 63.2 % | – |
| **Lehrling Schaden 1** | 45.4 % | 54.9 % | 59.3 % | gewählt (Leben 2 ist schon die Untergrenze) |
| Stand F66 Goblin-Plänkler 2/4 | 53.4 % | 60.9 % | 48.7 % | – |
| Goblin 2/3 | 46.4 % | 44.7 % | 33.1 % | ★2 bricht ein |
| Goblin 3/3 | 51.7 % | 55.9 % | 47.2 % | Leben 3: Angriff-3-Karten besiegen ihn mit einem Treffer |
| Goblin 1/6 | 53.0 % | 50.1 % | 42.1 % | ★2 im Ziel, Tauschprobe zu schwach |
| Goblin 1/5 | 49.2 % | 41.6 % | 33.7 % | zu schwach |
| Söldner 2/3 | 47.2 % | 44.0 % | 35.3 % | ★2 bricht ein |
| Söldner 3/3 | 52.1 % | 55.1 % | 49.4 % | wie Goblin 3/3 |
| Söldner 1/6 | 53.5 % | 49.1 % | 43.9 % | ★2 im Ziel, Tauschprobe zu schwach |
| Stand F66 Waldläuferin 3/2 | 52.7 % | 59.4 % | – | – |
| Waldläuferin Angriff 2 | 42.3 % | 39.1 % | – | zu schwach |
| Waldläuferin 2 Ziele statt 3 | 52.5 % | 59.0 % | – | kaum Wirkung |
| **Waldläuferin 2/3** (mit den drei 1-Gold-Änderungen) | 51.0 % | 56.0 % | – | gewählt |

Kombinationen mit allen sechs Karten (Goblin und Söldner je 1/6 oder 3/3) bringen ★2 von Goblin/Söldner auf 51–56 %, aber die Tauschprobe 2 Gold auf 46,0 % (1/6) bzw. 50,5 % mit Klingentänzerin ★1 62,1 % und Donnerbüchse ★1 58,2 % (3/3, weil beide mit Angriff 3 die Goblins und Söldner mit einem Treffer besiegen). Deshalb bleiben Goblin-Plänkler und Söldner bei 2/4 (F67).

### Messung nach der Änderung

`npm run calibrate -- --battles 3000 --budget 6,10,15 --same-count --seeds 1-5`

| Karte | ★ | Vorher (F66) | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | ---: | --- |
| Lehrling | 1 | 46.6 % | 47.5 % | 46.0–49.1 % | ok |
| Lehrling | 2 | 58.2 % | 56.4 % | 54.2–58.6 % | unsicher |
| Totengräber | 1 | 49.6 % | 44.6 % | 43.0–46.1 % | unsicher |
| Totengräber | 2 | 61.5 % | 49.3 % | 47.1–51.5 % | ok |
| Taschendieb | 1 | 43.6 % | 45.8 % | 44.3–47.4 % | unsicher |
| Taschendieb | 2 | 59.6 % | 54.3 % | 52.1–56.4 % | unsicher |
| Waldläuferin | 1 | 52.7 % | 51.0 % | 48.8–53.2 % | ok |
| Waldläuferin | 2 | 59.4 % | 56.0 % | 52.4–59.5 % | unsicher |
| Goblin-Plänkler | 2 | 60.9 % | 61.4 % | 58.8–63.9 % | zu stark (F67) |
| Söldner | 2 | 60.3 % | 61.0 % | 58.5–63.5 % | zu stark (F67) |
| Rekrut | 2 | 54.6 % | 55.9 % | 53.7–58.0 % | unsicher |
| Schildknappe | 2 | 55.7 % | 56.6 % | 54.3–58.7 % | unsicher |
| Klingentänzerin | 1 | 55.2 % | 57.5 % | 55.2–59.8 % | **zu stark** (neu) |
| Klingentänzerin | 2 | 61.9 % | 65.0 % | 59.0–70.5 % | zu stark |
| Donnerbüchse | 1 | 54.5 % | 57.1 % | 54.8–59.4 % | unsicher |
| Bannerträger | 1 | 63.5 % | 67.4 % | 65.3–69.4 % | zu stark (F64) |

| Ø ★2 gegen ★1 mit dreifachen Kosten | Vorher | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | --- |
| Zweikampf 1 Gold | 90.9 % | 74.6 % | 73.4–75.8 % | zu stark (zählt nicht, F65) |
| Zweikampf 2 Gold | 59.4 % | 59.4 % | 56.6–62.1 % | ok |
| Tauschprobe 1 Gold | 61.1 % | 56.2 % | 55.3–57.0 % | ok |
| Tauschprobe 2 Gold | 51.8 % | 50.8 % | 49.0–52.5 % | unsicher |

Tauschprobe je ★2-Einheit (Durchschnitt über die ersetzten Karten): Lehrling 59,2 %, Totengräber 51,9 %, Taschendieb 57,4 %, Rekrut 56,6 %, Schildknappe 55,8 % (alle 50–65 %); Goblin-Plänkler 47,8 %, Söldner 49,4 %, Funkenreiter 55,1 %. Die Tauschprobe 2 Gold hängt an Goblin und Söldner gegen Erzmagier/Champion und hat sich durch diese Änderung nicht verschoben (Unterschied im Rahmen des Rauschens).

Bewertungen gesamt: ok 9 → 11, unsicher 21 → 22, zu stark 10 → 7, zu schwach 6 → 6, zu wenig Daten 2.

**Partien** (`npm run sim -- --games 300 --seed 1`): Brann 29,7 → 32,7 %, Ilyra 20,3 → 20,3 %, Morgra 45,0 → 44,0 %, Vex 5,3 → 3,0 % (Taschendieb ist die Startkarte der Schurken); Runden im Schnitt 9,6 → 9,5.

**Für die nächsten Schritte:**

- **B0c3c3c:** zusätzlich Klingentänzerin ★1 (57,5 %, jetzt sicher zu stark; steigt, wenn billige Karten schwächer werden) und Donnerbüchse ★1 (57,1 %) prüfen.
- **B0c4:** Totengräber ★1 (44,6 %) und Taschendieb ★1 (45,8 %) liegen am unteren Rand; Funkenreiter ★1 40,7 % (zu schwach). Ein stärkerer Funkenreiter hebt die Tauschprobe 2 Gold.
- **F67:** Goblin-Plänkler/Söldner ★2 bis zur Antwort als begründete Ausnahme für B0c5 vormerken.

## B0c3c3c: ★2 mit wenigen Kämpfen, Klingentänzerin und Donnerbüchse (umgesetzt am 2026-12-01)

**Ergebnis in einem Satz:** Die lange Messung bestätigt Klingentänzerin (★1 und ★2) und Donnerbüchse ★1 als zu stark; mit Klingentänzerin Leben 4 → 3 und Donnerbüchse Zauberschaden 3 → 2 sind beide nicht mehr „sicher zu stark“. Seelenhirte ★2 und Meisterdieb ★2 bleiben unverändert, weil ihr Wert allein aus Siegen gegen die zu schwache Mondpriesterin ★2 kommt.

**Änderung** (`packages/engine/data/cards.json`, beide innerhalb ±50 % der Startwerte): Klingentänzerin Leben 4 → **3** (Startwert 4, −25 %), Donnerbüchse Zauberschaden 3 → **2** (Startwert 3, −33 %).

### Lange Messung vor der Änderung

`npm run calibrate -- --battles 12000 --budget 6,10,15 --same-count --seeds 1-5` (60 000 Paarungen, etwa 40 Sekunden). Die Bereiche sind etwa halb so breit wie bei 3000 Paarungen; die Werte bestätigen die kurze Messung:

| Karte | ★ | 3000 Paarungen | 12 000 Paarungen | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | ---: | --- |
| Seelenhirte | 2 | 67.7 % | 68.9 % | 65.4–72.3 % | zu stark |
| Klingentänzerin | 2 | 65.0 % | 68.5 % | 65.7–71.2 % | zu stark |
| Meisterdieb | 2 | 63.4 % | 64.5 % | 60.6–68.2 % | zu stark |
| Klingentänzerin | 1 | 57.5 % | 56.7 % | 55.6–57.9 % | zu stark |
| Donnerbüchse | 1 | 57.1 % | 57.4 % | 56.3–58.5 % | zu stark |
| Donnerbüchse | 2 | – | 58.5 % | 55.6–61.5 % | zu stark |

Nebenbefund: Mit dem engeren Bereich gelten Rekrut ★2 (56,8 %) und Lehrling ★2 (56,1–56,3 %) knapp als „zu stark“; ihre Tauschprobe liegt im Ziel (F67, B-1 gegen B-3).

### Warum ★2 der 4- und 5-Gold-Karten anders zu lesen ist

★2 einer 5-Gold-Karte kostet 15 Gold und steht mit `--same-count` allein; Gegner ist immer eine andere 5-Gold-★2. ★2 einer 4-Gold-Karte (12 Gold) trifft fast nur auf andere teure ★2. Die Quote ist also vor allem eine Rangfolge innerhalb dieser kleinen Gruppe. Direkter Vergleich (★2 allein gegen ★2 allein, zufällige Felder, je 400 Paarungen mit beiden Seiten; Zeile gegen Spalte):

| 5 Gold | Kopfgeldjäger | Meisterdieb | Mondpriesterin | Seelenhirte | Ø |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kopfgeldjäger | – | 51.6 | 51.1 | 47.4 | 50.0 |
| Meisterdieb | 50.4 | – | 100.0 | 51.1 | 67.2 |
| Mondpriesterin | 52.3 | 0.0 | – | 0.0 | 17.4 |
| Seelenhirte | 51.4 | 52.3 | 100.0 | – | 67.9 |

Kopfgeldjäger, Meisterdieb und Seelenhirte sind untereinander ausgeglichen (47–52 %). Meisterdieb und Seelenhirte schlagen die Mondpriesterin ★2 immer, der Kopfgeldjäger nur zur Hälfte – daher 64–69 % gegen 52 %. Ohne Mondpriesterin lägen beide bei rund 51 %. Eine Abschwächung würde sie nur hinter den Kopfgeldjäger schieben (wie in B0c3b gesehen). **Hebel ist Mondpriesterin ★2 (15,6 %, B0c4)**; danach neu prüfen.

| 4 Gold | Ahnenpfahl | Klingentänzerin | Fluchweber | Runenschmied | Donnerbüchse | Ø |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Ahnenpfahl | – | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| Klingentänzerin | 100.0 | – | 100.0 | 100.0 | 100.0 | 100.0 |
| Fluchweber | 100.0 | 0.0 | – | 97.5 | 47.9 | 61.3 |
| Runenschmied | 100.0 | 0.0 | 2.0 | – | 2.9 | 26.2 |
| Donnerbüchse | 100.0 | 0.0 | 51.5 | 97.6 | – | 62.3 |

Allein gegen allein gewinnt die Klingentänzerin ★2 dank Erstschlag immer, auch mit Leben 3 (6 Leben als ★2). In Armeen mit Begleitung fällt das weniger ins Gewicht; dort zählt die Abschwächung (siehe unten).

### Varianten (im Speicher, 5 Seeds × 12 000 Paarungen, `--same-count`; ★1 / ★2)

| Variante | Klingentänzerin | Donnerbüchse | Bemerkung |
| --- | ---: | ---: | --- |
| Stand B0c3c3b | 56.7 / 68.5 % | 57.4 / 58.5 % | – |
| Klingentänzerin Leben 3 | 48.8 / 56.1 % | 57.9 / 61.2 % | gewählt |
| Klingentänzerin Angriff 2 | 40.6 / 35.3 % | 58.8 / 62.6 % | zu schwach |
| Donnerbüchse Angriff 2 | 56.7 / 68.6 % | 45.3 / 40.1 % | ★2 zu schwach |
| Donnerbüchse Zauberschaden 2 | 56.7 / 68.5 % | 55.5 / 54.6 % | gewählt (Leben 3 ist schon die Untergrenze) |
| **beide gewählten** | 48.8 / 56.2 % | 55.9 / 57.2 % | – |

Seit F66 (`manaMax` 30) ist der Zauberschaden ein wirksamer Hebel; in B0c3c3a war er es noch nicht.

### Messung nach der Änderung (5 Seeds × 12 000 Paarungen, `--same-count`)

| Karte | ★ | Vorher | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | ---: | --- |
| Klingentänzerin | 1 | 56.7 % | 48.8 % | 47.7–50.0 % | ok |
| Klingentänzerin | 2 | 68.5 % | 56.2 % | 53.2–59.1 % | unsicher |
| Donnerbüchse | 1 | 57.4 % | 55.9 % | 54.7–57.0 % | unsicher |
| Donnerbüchse | 2 | 58.5 % | 57.2 % | 54.3–60.2 % | unsicher |
| Seelenhirte | 2 | 68.9 % | 68.9 % | 65.4–72.3 % | zu stark (Messeffekt, siehe oben) |
| Meisterdieb | 2 | 64.5 % | 64.5 % | 60.6–68.2 % | zu stark (Messeffekt, siehe oben) |
| Mondpriesterin | 1 | 55.9 % | 56.5 % | 55.3–57.7 % | zu stark (knapp, neu) |
| Erzmagier | 1 | 54.7 % | 56.0 % | 54.6–57.2 % | unsicher |
| Seelenhirte | 1 | 53.5 % | 55.1 % | 53.9–56.3 % | unsicher |
| Bannerträger | 1 | 67.5 % | 68.3 % | 67.3–69.3 % | zu stark (F64) |

| Ø ★2 gegen ★1 mit dreifachen Kosten | Vorher | Nachher | Bewertung |
| --- | ---: | ---: | --- |
| Tauschprobe 1 Gold | 56.2 % | 56.1 % | ok |
| Tauschprobe 2 Gold | 50.8 % | 50.7 % | unsicher |

Bewertungen gesamt (12 000 Paarungen): ok 15 → 15, unsicher 13 → 15, zu stark 10 → 8, zu schwach 8 → 8, zu wenig Daten 2.

**Partien** (`npm run sim -- --games 300 --seed 1`): Brann 32,7 → 32,7 %, Ilyra 20,3 → 19,7 %, Morgra 44,0 → 44,7 %, Vex 3,0 → 3,0 %; Runden im Schnitt 9,5.

**Für die nächsten Schritte:**

- **B0c4:** Mondpriesterin ★2 (15,6 %) ist der Hebel für Seelenhirte ★2 und Meisterdieb ★2; danach beide neu prüfen. Mondpriesterin ★1 liegt knapp über 55 % – eine Änderung sollte ★2 stärker treffen als ★1 (z. B. Fähigkeitszahl statt Leben).
- Erzmagier ★1 (56,0 %) und Donnerbüchse ★1 (55,9 %) stehen knapp über dem Ziel, aber im unsicheren Bereich; nach B0c4 erneut ansehen.
- Für ★2 der 4- und 5-Gold-Karten künftig den direkten Vergleich (Kreuztabelle oben) mit heranziehen; die Armee-Quote allein ist dort eine Rangfolge in einer kleinen Gruppe.

## B0c4a: Mondpriesterin (umgesetzt am 2026-12-01)

**Ergebnis in einem Satz:** Mit Leben 6 → 7 und Schild 6 → 3 liegt die Mondpriesterin ★1 im Ziel (56,5 → 53,6 %) und ★2 nicht mehr zu schwach (15,6 → 54,3 %); unter den 5-Gold-★2 entsteht dadurch aber ein Kreis (Mondpriesterin schlägt Seelenhirte, Meisterdieb schlägt Mondpriesterin), sodass jetzt der Seelenhirte ★2 als zu schwach gilt (30,8 %).

**Änderung** (`packages/engine/data/cards.json`, beide innerhalb ±50 % der Startwerte): Mondpriesterin Leben 6 → **7** (Startwert 6, +17 %), Schild 6 → **3** (Startwert 6, −50 %, damit an der Grenze).

### Warum ★2 so schwach war

★2 einer 5-Gold-Karte kostet 15 Gold und steht mit `--same-count` immer allein gegen eine andere teure ★2. Diese Zweikämpfe gehen fast immer gleich aus (0 oder 100 %): Mondpriesterin ★2 (4 Angriff, 12 Leben) stirbt gegen Seelenhirte ★2 (6 Angriff) und Meisterdieb ★2 (8 Angriff) nach zwei Treffern, bevor ihr Mana voll ist; ihr Schild wirkt im Zweikampf also nie. Ein größerer Schild hilft deshalb nicht (Schild 9: ★2 unverändert 15,6 %, ★1 64,3 %). Was hilft, ist ein dritter überlebter Treffer (Leben 7 → 14 als ★2) oder ein schnellerer Sieg (Angriff 3).

### Varianten (im Speicher, 5 Seeds × 12 000 Paarungen, `--same-count`)

| Variante | ★1 | ★2 | Seelenhirte ★2 | Meisterdieb ★2 | Bemerkung |
| --- | ---: | ---: | ---: | ---: | --- |
| Stand B0c3c3c (2/6, Schild 6) | 56.5 % | 15.6 % | 68.9 % | 64.5 % | – |
| Leben 8 | 70.5 % | 54.3 % | 30.8 % | 64.5 % | ★1 viel zu stark |
| Schild 9 | 64.3 % | 15.6 % | 68.9 % | 64.5 % | wirkt bei ★2 nicht |
| Angriff 3 | 71.0 % | 48.8 % | 50.1 % | 48.9 % | 5-Gold-★2 ausgeglichen, ★1 viel zu stark |
| Angriff 3, Schild 3 | 64.6 % | 48.8 % | 50.1 % | 48.9 % | ★1 zu stark |
| Angriff 3, Leben 5 | 63.9 % | 33.2 % | 50.1 % | 48.9 % | ★2 verliert gegen Kopfgeldjäger |
| Angriff 3, Leben 4 | 50.5 % | 19.2 % | 50.1 % | 64.5 % | ★2 zu schwach |
| Angriff 1, Leben 9 | 53.4 % | 38.7 % | 30.8 % | 64.5 % | – |
| Leben 7, Schild 5 | 61.9 % | 54.3 % | 30.8 % | 64.5 % | – |
| Leben 7, Schild 4 | 58.4 % | 54.3 % | 30.8 % | 64.5 % | – |
| **Leben 7, Schild 3** | **53.6 %** | **54.3 %** | 30.8 % | 64.5 % | **gewählt** |
| Leben 8, Schild 3 | 58.4 % | 54.3 % | 30.8 % | 64.5 % | – |
| Leben 9, Schild 3 | 63.2 % | 54.3 % | 30.8 % | 64.5 % | – |
| Mana-Maximum 20 (nur Mondpriesterin) | 70.9 % | 15.6 % | 68.9 % | 64.5 % | wirkt bei ★2 nicht |
| Angriff 3, Schild 3, Mana-Maximum 45 | 59.5 % | 48.8 % | 50.1 % | 48.9 % | ★1 zu stark; eigenes Mana-Maximum je Karte wäre ein neuer Kartenwert, nicht verwendet |

Nur mit Angriff 3 werden die vier 5-Gold-★2 untereinander ausgeglichen (jede Paarung 47–52 %), weil dann alle einander in zwei Treffern besiegen und die Aufstellung entscheidet. Angriff 3 macht die Mondpriesterin ★1 in Armeen aber mit jedem erlaubten Ausgleich zu stark (mindestens 63,9 %, ohne neues Mana-Maximum je Karte). Gewählt ist deshalb die Variante, die beide Sternstufen der Mondpriesterin ins Ziel bringt; ★1 ist im Spiel deutlich häufiger als eine ★2 für 15 Gold.

### Direkter Vergleich 5 Gold nach der Änderung (★2 allein gegen ★2 allein, je 400 Paarungen mit beiden Seiten; Zeile gegen Spalte)

| 5 Gold | Kopfgeldjäger | Meisterdieb | Mondpriesterin | Seelenhirte |
| --- | ---: | ---: | ---: | ---: |
| Kopfgeldjäger | – | 51.9 | 49.6 | 51.1 |
| Meisterdieb | 51.2 | – | 100.0 | 48.0 |
| Mondpriesterin | 46.9 | 0.0 | – | 100.0 |
| Seelenhirte | 50.7 | 46.6 | 0.0 | – |

Vorher schlugen Meisterdieb und Seelenhirte die Mondpriesterin immer; jetzt schlägt die Mondpriesterin den Seelenhirten immer. Meisterdieb ★2 bleibt aus demselben Grund wie vorher bei 64,5 %, der Seelenhirte ★2 fällt auf 30,8 %. Das ist dieselbe Messeigenart wie in B0c3c3c: Für ★2 der 5-Gold-Karten misst die Armee-Quote nur Zweikämpfe mit festem Ausgang.

### Messung nach der Änderung (5 Seeds × 12 000 Paarungen, `--same-count`)

| Karte | ★ | Vorher | Nachher | 95-%-Bereich | Bewertung |
| --- | ---: | ---: | ---: | ---: | --- |
| Mondpriesterin | 1 | 56.5 % | 53.6 % | 52.4–54.8 % | ok |
| Mondpriesterin | 2 | 15.6 % | 54.3 % | 50.5–58.1 % | unsicher |
| Seelenhirte | 2 | 68.9 % | 30.8 % | 27.4–34.3 % | zu schwach (Messeigenart, siehe oben) |
| Meisterdieb | 2 | 64.5 % | 64.5 % | 60.6–68.2 % | zu stark (Messeigenart, siehe oben) |
| Kopfgeldjäger | 2 | 52.2 % | 52.2 % | 48.3–56.0 % | unsicher |
| Seelenhirte | 1 | 55.1 % | 55.3 % | 54.1–56.5 % | unsicher |
| Meisterdieb | 1 | 55.5 % | 55.6 % | 54.4–56.8 % | unsicher |

Tauschprobe 1/2 Gold 56,0/50,7 % (unverändert). Bewertungen gesamt: ok 15 → 16, unsicher 15 → 16, zu stark 8 → 6, zu schwach 8 → 8, zu wenig Daten 2.

**Partien** (`npm run sim -- --games 300 --seed 1`): unverändert (Brann 32,7 %, Ilyra 19,7 %, Morgra 44,7 %, Vex 3,0 %; Runden im Schnitt 9,5) – die GreedyBots kaufen die Mondpriesterin in diesen Partien kaum.

**Für die nächsten Schritte:**

- **B0c4b:** ★2 der 5-Gold-Karten (Seelenhirte ★2 30,8 %, Meisterdieb ★2 64,5 %) nicht über Kartenwerte, sondern über die Messung angehen: ein zusätzliches Budget (z. B. 18 oder 20 Gold), damit eine 15-Gold-★2 Begleitung hat und nicht nur Zweikämpfe mit festem Ausgang zählen; dann neu bewerten.
- **B0c4c/B0c4d:** übrige zu schwache Karten: Funkenreiter ★1 (41 %), Totengräber ★1 (44 %), Kesselflicker ★2 (34 %), Runenschmied ★2 (41 %), Ahnenpfahl ★2 (7 %). Taschendieb gilt seit B0c3c3b nicht mehr als zu schwach.

## B0c4b: ★2 der 5-Gold-Karten mit Begleitung (gemessen am 2026-12-02)

**Ergebnis in einem Satz:** Mit zusätzlichen Budgets von 18 und 20 Gold bekommt eine 15-Gold-★2 Begleitung, und die Messeigenart aus B0c4a verschwindet: Seelenhirte ★2 30,8 → 47,3 % (ok), Meisterdieb ★2 64,5 → 53,2 % (unsicher), Mondpriesterin ★2 54,3 → 50,6 % (ok) – **keine Änderung an Kartenwerten nötig**.

**Änderung** (nur Messwerkzeug, `tools/sim/src/calibration.ts`): neue empfohlene Budgets `RECOMMENDED_BUDGETS` = 6/10/15/18/20 Gold, auf der Befehlszeile `--budget empfohlen`. Empfohlene Messung ab jetzt:
`npm run calibrate -- --battles 12000 --budget empfohlen --same-count --seeds 1-5` (etwa 100 Sekunden).

### Warum 18 und 20 Gold

Mit höchstens 15 Gold steht eine 15-Gold-★2 immer allein gegen eine andere teure ★2-Einheit (`--same-count`), und diese Zweikämpfe gehen fast immer 0:100 aus. Mit 20 Gold kämpft sie mit 5 Gold Begleitung (eine 5-Gold-Karte oder mehrere billige), mit 18 Gold mit 3 Gold. 18 Gold gibt außerdem den ★2 der 6-Gold-Karten (Erzmagier, Champion der Arena) erstmals Daten. Jedes Budget bekommt gleich viele Paarungen (Paarung i nutzt Budget i mod 5).

### Vergleich der Budgets (5 Seeds × 12 000 Paarungen, `--same-count`)

| Karte | ★ | 6/10/15 | 6/10/15/18 | 6/10/15/20 | **6/10/15/18/20** | Bewertung (empfohlen) |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Seelenhirte | 2 | 30.8 % | 46.6 % | 43.5 % | **47.3 %** | ok |
| Meisterdieb | 2 | 64.5 % | 60.3 % | 52.4 % | **53.2 %** | unsicher (Wirkung auch außerhalb des Kampfes) |
| Mondpriesterin | 2 | 54.3 % | 54.6 % | 47.4 % | **50.6 %** | ok |
| Kopfgeldjäger | 2 | 52.2 % | 48.0 % | 44.8 % | **46.7 %** | unsicher |
| Erzmagier | 2 | – | 53.9 % | 47.5 % | **50.6 %** | ok |
| Champion der Arena | 2 | – | 46.1 % | 51.3 % | **50.2 %** | ok |
| Seelenhirte | 1 | 55.3 % | 55.7 % | 55.5 % | **56.1 %** | zu stark |
| Erzmagier | 1 | 55.8 % | 57.5 % | 57.5 % | **57.7 %** | zu stark |
| Ahnenpfahl | 2 | 7.0 % | 15.3 % | 20.9 % | **21.6 %** | zu schwach |
| Kesselflicker | 2 | 34.7 % | 36.7 % | 38.7 % | **38.9 %** | zu schwach |
| Runenschmied | 2 | 40.9 % | 39.5 % | 42.3 % | **43.0 %** | zu schwach |
| Funkenreiter | 1 | 40.9 % | 41.1 % | 41.2 % | **40.7 %** | zu schwach |
| Totengräber | 1 | 43.8 % | 43.0 % | 43.6 % | **43.4 %** | zu schwach |
| Taschendieb | 1 | 45.8 % | 44.5 % | 44.6 % | **44.2 %** | zu schwach (knapp) |
| Klingentänzerin | 2 | 55.4 % | 50.6 % | 50.0 % | **49.7 %** | ok |
| Waldläuferin | 2 | 55.5 % | 56.1 % | 58.0 % | **56.9 %** | zu stark |

Bewertungen gesamt (48 Zeilen): 6/10/15: ok 16, unsicher 16, zu schwach 8, zu stark 6, zu wenig Daten 2 → **6/10/15/18/20: ok 19, unsicher 14, zu schwach 8, zu stark 7, zu wenig Daten 0**. Tauschprobe 1/2 Gold 56,0/50,7 → 53,1/51,6 % (mehr Begleitbudgets); Zweikampf 1/2 Gold unverändert 74,6/59,4 %.

Die 4- und 5-Gold-★2 bleiben mit wenigen Tausend Kämpfen meist „unsicher“; der Mittelwert liegt bei allen fünf 5-Gold-★2 (außer Kopfgeldjäger 46,7 %) im Ziel. Der Kreis unter den 5-Gold-★2 aus B0c4a spielt mit Begleitung keine große Rolle mehr.

**Neu oder verschoben durch die breitere Messung** (für die nächsten Schritte):

- Seelenhirte ★1 56,1 % und Erzmagier ★1 57,7 % jetzt knapp zu stark (vorher unsicher); Waldläuferin ★2 56,9 % zu stark.
- Ahnenpfahl ★2 7 → 21,6 % (weiter zu schwach, aber weniger extrem), Kesselflicker ★2 38,9 %, Runenschmied ★2 43,0 %.
- Funkenreiter ★1 40,7 %, Totengräber ★1 43,4 % und Taschendieb ★1 44,2 % (knapp) zu schwach.
- Unverändert zu stark: Bannerträger ★1 69,4 % (F64), Lehrling ★2 57,5 %, Goblin-Plänkler ★2 61,1 %, Söldner ★2 60,3 % (F67).


## B0c4c: Funkenreiter ★1 und Totengräber ★1 (gemessen am 2026-12-02)

**Ergebnis in einem Satz:** Funkenreiter Angriff 3 → 4 und Totengräber Leben 2 → 3 (zurück auf den Startwert) bringen beide ★1 aus „zu schwach“ heraus (40,7 → 45,4 % bzw. 43,4 → 48,8 %); Taschendieb ★1 lässt sich innerhalb ±50 % nicht weiter stärken (Frage **F68**).

Messung: `npm run calibrate -- --battles 12000 --budget empfohlen --same-count --seeds 1-5` (5 Seeds × 12 000 Paarungen, Budgets 6/10/15/18/20). Tauschprobe je Karte = Durchschnitt über alle 3- bzw. 6-Gold-Gegner aus `tauschprobe.csv`.

### Geprüfte Varianten (je eine Änderung gegenüber dem Stand nach B0c4b)

| Variante | Funkenreiter ★1/★2 | Totengräber ★1/★2 | Taschendieb ★1/★2 | Lehrling ★1 | Tauschprobe 1/2 Gold | ok / unsicher / zu schwach / zu stark |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Ausgang (B0c4b) | 40,7 / 47,7 % | 43,4 / 50,4 % | 44,2 / 55,0 % | 44,3 % | 53,1 / 51,6 % | 19 / 14 / 8 / 7 |
| Funkenreiter Leben 2 → 3 | 52,3 / **67,3 %** | 42,6 / 48,8 % | 43,7 / 54,1 % | 43,6 % | 52,7 / 58,2 % | 19 / 14 / 9 / 6 |
| Funkenreiter Angriff 3 → 4 | 46,2 / 54,0 % | 43,1 / 49,8 % | 43,7 / 54,5 % | 44,0 % | 53,0 / 51,7 % | 21 / 12 / 8 / 7 |
| Totengräber Mana 10 → 15 | 40,6 / 47,7 % | 43,3 / 50,6 % | 44,2 / 55,0 % | 44,3 % | – | 19 / 14 / 8 / 7 (keine Wirkung) |
| Totengräber Leben 2 → 3 | 40,3 / 47,9 % | 49,0 / 59,7 % | 43,5 / 53,1 % | 43,5 % | 55,9 / 51,0 % | 19 / 14 / 7 / 8 |
| **Beide (übernommen)** | **45,4 / 54,1 %** | **48,8 / 59,7 %** | 43,1 / 52,7 % | 43,1 % | 55,9 / 51,2 % | 18 / 16 / 7 / 7 |
| zusätzlich Taschendieb Angriff 1 → 2 | 45,1 / 53,4 % | 46,9 / 58,5 % | 50,2 / **72,2 %** | 41,3 % | 60,0 / 51,7 % | verworfen (Tauschprobe Taschendieb 74,1 %) |

- **Funkenreiter:** Leben 3 macht ★2 (6/6) viel zu stark (67,3 %, Tauschprobe gegen Erzmagier 74 %); Angriff 4 (★2 8/4) trifft beide Sterne. Tauschprobe Funkenreiter 53,0 % (ok).
- **Totengräber:** Die Mana-Zahl wirkt fast nicht, weil sie nur Einheiten mit Mana-Fähigkeit füllt und erst bei Toden auslöst. Leben 3 ist der Startwert, der in B0c3c3b wegen ★2 61,5 % und Tauschprobe 67,5 % auf 2 gesenkt wurde. Mit den Budgets aus B0c4b liegt ★2 jetzt bei 59,7 % in Armeen und 63,2 % in der Tauschprobe – beides innerhalb dessen, was F67 für ★2 der 1- und 2-Gold-Karten hinnimmt (Armeen bis etwa 62 %, Tauschprobe 50–65 %).
- **Taschendieb:** steht schon an beiden Grenzen (Angriff 1 = −50 %, Leben 3 = +50 % vom Startwert 2/2); Durchbruch zählt im Kampf nicht. Angriff zurück auf 2 macht ★2 viel zu stark. Deshalb F68.

### Stand danach (alle Zeilen mit Änderung ab 1 Prozentpunkt oder neuer Bewertung)

| Karte | ★ | vorher | nachher | Bewertung |
| --- | ---: | ---: | ---: | --- |
| Funkenreiter | 1 | 40,7 % | **45,4 %** | zu schwach → unsicher |
| Funkenreiter | 2 | 47,7 % | 54,1 % | ok → unsicher |
| Totengräber | 1 | 43,4 % | **48,8 %** | zu schwach → ok |
| Totengräber | 2 | 50,4 % | 59,7 % | ok → zu stark (F67: hingenommen) |
| Taschendieb | 1 | 44,2 % | 43,1 % | zu schwach (F68) |
| Taschendieb | 2 | 55,0 % | 52,7 % | unsicher → ok |
| Lehrling | 1 | 44,3 % | 43,1 % | unsicher → zu schwach |
| Lehrling | 2 | 57,5 % | 55,6 % | zu stark → unsicher |
| Rekrut | 1 | 46,5 % | 45,3 % | ok → unsicher |
| Schildknappe | 1 | 46,8 % | 45,7 % | ok → unsicher |
| Schildknappe | 2 | 53,9 % | 53,0 % | unsicher → ok |
| Goblin-Plänkler | 2 | 61,1 % | 59,0 % | zu stark (F67) |
| Söldner | 2 | 60,3 % | 58,4 % | zu stark (F67) |
| Mondpriesterin | 1 | 54,6 % | 53,3 % | unsicher → ok |
| Erzmagier | 2 | 50,6 % | 51,6 % | ok → unsicher |

Tauschprobe 1 Gold 53,1 → 55,9 % (ok), 2 Gold 51,6 → 51,2 % (unsicher, Rauschen); je Karte 1 Gold: Lehrling 56,3, Totengräber 63,2, Taschendieb 52,8, Rekrut 53,8, Schildknappe 53,4 %; 2 Gold: Goblin-Plänkler 51,6, Söldner 49,1, Funkenreiter 53,0 %.

Partien (300, Seed 1, `npm run sim -- --games 300 --seed 1`): Brann 32,7 → 37,3 %, Ilyra 19,7 → 18,7 %, Morgra 44,7 → 41,7 %, Vex 3,0 → 2,7 %; Runden im Schnitt 9,5 → 9,7.

**Beobachtung:** Die ★1 der 1-Gold-Karten liegen alle knapp unter 50 % (43–46 %); wird eine davon stärker, sinken die anderen. Lehrling ★1 (43,1 %) steht bei der Fähigkeitszahl schon an der Grenze (1 = −50 %), nur Leben 2 → 3 (Startwert) wäre noch frei – aber genau das hatte B0c3b wegen ★2 gesenkt. Vorschlag: im Rahmen von B0c5 zusammen mit F68 prüfen.

## B0c4d: Kesselflicker ★2, Runenschmied ★2, Ahnenpfahl ★2 (gemessen am 2026-12-02)

**Ergebnis in einem Satz:** Runenschmied Angriff 2 → 3 und Leben 6 → 4 bringt ★2 aus „zu schwach“ heraus (42,8 → 44,4 %, unsicher) und lässt ★1 im Ziel (51,9 → 50,2 %); Kesselflicker und Ahnenpfahl bleiben unverändert, weil ihre Fähigkeit mit dem Stern nicht mitwächst und jede Änderung innerhalb ±50 % zuerst ★1 zu stark macht (Frage **F69**).

Messung: `npm run calibrate -- --battles 12000 --budget empfohlen --same-count --seeds 1-5` (5 Seeds × 12 000 Paarungen, Budgets 6/10/15/18/20, etwa 35 Sekunden). Startwerte: Kesselflicker 1/4 (Fernkampf, ruft zu Kampfbeginn einen Goblin 1/1), Runenschmied 2/6 (Nachbarn +1 Panzer), Ahnenpfahl 0/10 (Verbündete im Umkreis 2 erhalten +1 Angriff je eigener Rasse in der Arena).

### Warum ★2 hier schwach ist

R-15.2 verdoppelt bei ★2 Angriff, Leben, Durchbruch und Schadens-/Schildzahlen. Die drei Karten beziehen ihre Stärke aber aus Fähigkeiten, die nicht mitwachsen: Kesselflicker ★2 ruft weiter genau einen ★1-Goblin, der Panzer-Buff des Runenschmieds bleibt +1, der Ahnenpfahl gibt weiter +1 Angriff je Rasse und hat selbst Angriff 0. Eine ★2 kostet dreimal so viel Gold, liefert aber nur bei den Grundwerten das Doppelte.

### Geprüfte Varianten (je gegenüber dem Stand nach B0c4c)

| Variante | Kesselflicker ★1/★2 | Runenschmied ★1/★2 | Ahnenpfahl ★1/★2 | ok / unsicher / zu schwach / zu stark |
| --- | ---: | ---: | ---: | --- |
| Ausgang (B0c4c) | 52,6 / 38,6 % | 51,9 / 42,8 % | 55,5 / 22,0 % | 18 / 16 / 7 / 7 |
| Kesselflicker Leben 4 → 5 | **57,1** / 44,0 % | 51,8 / 41,7 % | 55,4 / 21,9 % | 20 / 14 / 6 / 8 |
| Kesselflicker Leben 4 → 6 | **58,8** / 49,2 % | 51,5 / 41,6 % | 55,4 / 21,7 % | 22 / 14 / 6 / 6 |
| Runenschmied Angriff 2 → 3 | 52,4 / 37,9 % | **62,6 / 63,9 %** | 55,0 / 21,4 % | 21 / 13 / 7 / 7 |
| Runenschmied Leben 6 → 7 | 52,2 / 38,1 % | **56,9** / 51,5 % | 55,4 / 21,7 % | 19 / 15 / 7 / 7 |
| Runenschmied Leben 6 → 8 | 52,1 / 37,5 % | **59,4** / 57,7 % | 55,3 / 21,3 % | 18 / 16 / 7 / 7 |
| Runenschmied 3/5 | 52,7 / 38,3 % | **57,9** / 55,1 % | 55,0 / 21,8 % | 23 / 13 / 6 / 6 |
| **Runenschmied 3/4 (übernommen)** | 52,8 / 39,2 % | **50,2 / 44,4 %** | 55,4 / 22,4 % | 20 / 15 / 6 / 7 |
| Runenschmied 3/4 + Kesselflicker Leben 5 | **57,2** / 44,4 % | 50,0 / 44,2 % | 55,3 / 22,3 % | 20 / 16 / 5 / 7 |
| Ahnenpfahl Leben 10 → 12 | 52,4 / 38,5 % | 51,7 / 42,6 % | **58,6** / 25,2 % | 18 / 15 / 7 / 8 |
| Ahnenpfahl Leben 10 → 15 | 52,2 / 38,2 % | 51,4 / 42,0 % | **63,2** / 30,3 % | 19 / 15 / 7 / 7 |

Fett: ★1 über dem Ziel, ★1/★2 beide zu stark bzw. die übernommenen Werte. Kesselflicker Angriff 2 (67,3/69,2 %) wurde nur zur Einordnung gemessen; es liegt über +50 % vom Startwert 1 und ist deshalb nicht erlaubt.

- **Runenschmied:** Mehr Leben oder mehr Angriff allein hebt ★1 mindestens so stark wie ★2. Angriff 3 bei weniger Leben verschiebt die Stärke zu den Grundwerten, die bei ★2 verdoppelt werden: ★1 bleibt bei 50 %, ★2 steigt auf 44,4 % (Bereich 42,6–46,2 %, „unsicher“). Leben 5 statt 4 brächte ★2 auf 55 %, aber ★1 auf 58 %.
- **Kesselflicker:** Angriff (1) und Beschwörungszahl (1) sind innerhalb ±50 % nicht veränderbar, die Goblin-Werte (1/1/1) ebenso. Mit Leben steigt ★1 schneller als ★2 aus dem Ziel; die beste Variante (Leben 5) läge mit ★1 57 % und ★2 44 % an beiden Rändern daneben. Unverändert gelassen, damit die häufig gespielte ★1 im Ziel bleibt.
- **Ahnenpfahl:** Angriff 0 lässt sich nicht prozentual ändern, die Buff-Zahl ist berechnet. Mehr Leben macht ★1 deutlich zu stark und ★2 bleibt unter 31 %. Unverändert.

### Stand danach (alle Zeilen mit Änderung ab 0,5 Prozentpunkten oder neuer Bewertung)

| Karte | ★ | vorher | nachher | Bewertung |
| --- | ---: | ---: | ---: | --- |
| Runenschmied | 1 | 51,9 % | 50,2 % | ok |
| Runenschmied | 2 | 42,8 % | **44,4 %** | zu schwach → unsicher |
| Kesselflicker | 2 | 38,6 % | 39,2 % | zu schwach (F69) |
| Ahnenpfahl | 2 | 22,0 % | 22,4 % | zu schwach (F69) |
| Funkenreiter | 1 | 45,4 % | 45,9 % | unsicher → ok |
| Rekrut | 2 | 54,6 % | 55,2 % | unsicher |
| Bannerträger | 1 | 69,1 % | 68,5 % | zu stark (F64) |
| Bannerträger | 2 | 54,4 % | 53,9 % | unsicher |
| Fluchweber | 2 | 44,1 % | 45,0 % | unsicher |
| Donnerbüchse | 2 | 55,5 % | 54,6 % | unsicher |
| Kopfgeldjäger | 1 | 49,8 % | 50,4 % | ok |
| Kopfgeldjäger | 2 | 46,6 % | 47,3 % | unsicher |
| Meisterdieb | 2 | 53,1 % | 53,6 % | unsicher |
| Erzmagier | 1 | 57,8 % | 57,3 % | zu stark (B0c4e) |
| Erzmagier | 2 | 51,6 % | 50,9 % | unsicher → ok |

Bewertungen ok / unsicher / zu schwach / zu stark: 18 / 16 / 7 / 7 → 20 / 15 / 6 / 7. Tauschprobe 1 Gold 55,9 → 55,8 % (ok), 2 Gold 51,2 → 51,4 % (unsicher, Rauschen).

Partien (300, Seed 1, `npm run sim -- --games 300 --seed 1`): unverändert gegenüber B0c4c (Brann 37,3 %, Ilyra 18,7 %, Morgra 41,7 %, Vex 2,7 %; Runden im Schnitt 9,7).

**Noch zu schwach:** Kesselflicker ★2 und Ahnenpfahl ★2 (F69), Taschendieb ★1 und Lehrling ★1 (F68), Hehler ★1/★2 (Wirkung außerhalb des Kampfes). **Noch zu stark:** Bannerträger ★1 (F64), Totengräber/Goblin-Plänkler/Söldner ★2 (F67), Waldläuferin ★2, Seelenhirte ★1, Erzmagier ★1 (B0c4e).

## B0c4e: Erzmagier ★1, Seelenhirte ★1, Waldläuferin ★2 (gemessen am 2026-12-03)

**Ergebnis in einem Satz:** Erzmagier Leben 5 → 4 und Zauberschaden 3 → 4 bringt ★1 ins Ziel (57,3 → 49,7 %) und hält ★2 dort (50,9 → 48,0 %, unsicher); Seelenhirte und Waldläuferin bleiben unverändert, weil jede Änderung innerhalb ±50 % den jeweils anderen Stern zu schwach macht (Frage **F70**).

Messung: `npm run calibrate -- --battles 12000 --budget empfohlen --same-count --seeds 1-5` (5 Seeds × 12 000 Paarungen, Budgets 6/10/15/18/20). Startwerte: Erzmagier 3/8, Zauberschaden 6; Seelenhirte 3/7; Waldläuferin 3/3, Zauberschaden 2.

### Geprüfte Varianten (je gegenüber dem Stand nach B0c4d)

| Variante | Erzmagier ★1/★2 | Seelenhirte ★1/★2 | Waldläuferin ★1/★2 | Tauschprobe 1/2 Gold | ok / unsicher / zu schwach / zu stark |
| --- | ---: | ---: | ---: | ---: | --- |
| Ausgang (B0c4d) | 57,3 / 50,9 % | 56,1 / 47,6 % | 51,1 / 56,9 % | 55,8 / 51,4 % | 20 / 15 / 6 / 7 |
| Erzmagier Leben 5 → 4 | 47,6 / **43,2 %** | 56,3 / 47,9 % | 51,1 / 57,5 % | 55,6 / 56,8 % | 20 / 16 / 6 / 6 |
| Erzmagier Angriff 3 → 2 | **43,2 / 16,0 %** | 56,7 / 49,2 % | 51,6 / 58,0 % | 55,6 / 59,0 % | 16 / 17 / 8 / 7 |
| **Erzmagier Leben 4, Zauberschaden 4 (übernommen)** | **49,7 / 48,0 %** | 56,2 / 47,7 % | 51,2 / 57,4 % | 55,7 / 55,2 % | 22 / 14 / 6 / 6 |
| Erzmagier Leben 4, Zauberschaden 5 | 51,2 / 48,6 % | 56,2 / 47,6 % | 51,2 / 57,4 % | 55,6 / 53,7 % | 22 / 14 / 6 / 6 |
| Seelenhirte Leben 6 → 5 | 57,5 / 51,4 % | 51,7 / **36,0 %** | 51,4 / 57,3 % | 55,8 / 51,4 % | 18 / 17 / 7 / 6 |
| Seelenhirte Angriff 3 → 2 | 58,0 / 53,6 % | **40,8 / 21,7 %** | 51,8 / 58,5 % | 55,7 / 51,6 % | 15 / 16 / 8 / 9 |
| Seelenhirte 4/4 | 56,9 / 51,2 % | 54,9 / **40,0 %** | 51,3 / 58,0 % | 55,7 / 51,5 % | 21 / 13 / 7 / 7 |
| Seelenhirte 4/5 | 56,8 / 50,8 % | **63,6 / 57,8 %** | 51,1 / 57,1 % | 55,7 / 51,3 % | 21 / 12 / 7 / 8 |
| Waldläuferin Leben 3 → 2 | 57,3 / 51,1 % | 56,3 / 47,9 % | 44,5 / **43,5 %** | 57,9 / 51,6 % | 21 / 14 / 7 / 6 |
| Waldläuferin 3/2 | 56,5 / 50,5 % | 55,4 / 46,9 % | 55,2 / **57,3 %** | 55,4 / 52,0 % | 20 / 16 / 6 / 6 |

Fett: der Stern, der durch die Änderung aus dem Ziel fällt, bzw. die übernommenen Werte. Die Varianten wurden im Speicher gemessen (Kartendaten mit `withUnitStats`/`withAbilityAmount` überschrieben, sonst gleicher Aufbau wie die Befehlszeile).

- **Erzmagier:** Weniger Leben allein trifft ★2 stärker als ★1 (★2 43 %), weil ★2 mit 18 Gold fast nur in den Budgets 18/20 mit wenig Begleitung kämpft und dort Treffer einstecken muss. Der höhere Zauberschaden wird bei ★2 verdoppelt (R-15.2) und gleicht das aus. Zauberschaden 4 und 5 liegen nah beieinander; 4 ist näher am Startwert-Abstand der übrigen Magier und lässt ★1 bei 50 %.
- **Seelenhirte:** Seine Fähigkeit (Anführer-XP bei Tod eines Verbündeten) wirkt nur außerhalb des Kampfes; im Kampf zählen nur Angriff 3 und Leben 6. ★2 (6/12) kämpft fast nur in den Budgets 15–20; Leben 5 senkt ★1 auf 51,7 %, aber ★2 auf 36 %. Die Verschiebung zu mehr Angriff (wie beim Runenschmied in B0c4d) macht entweder ★2 zu schwach (4/4) oder beide zu stark (4/5).
- **Waldläuferin:** Angriff 2 und Zauberschaden 1 stehen schon an der −50-%-Grenze. Leben 2 senkt ★2 unter das Ziel (43,5 %) und ★1 ebenso (44,5 %); Angriff 3 bei Leben 2 lässt ★2 bei 57 %. Reichweite und Mana-Maximum je Karte wären mögliche Stellschrauben, gehören aber bisher nicht zu den freigegebenen Werten (F70).

### Stand danach (alle Zeilen mit Änderung ab 0,5 Prozentpunkten oder neuer Bewertung)

| Karte | ★ | vorher | nachher | Bewertung |
| --- | ---: | ---: | ---: | --- |
| Erzmagier | 1 | 57,3 % | **49,7 %** | zu stark → ok |
| Erzmagier | 2 | 50,9 % | 48,0 % | ok → unsicher |
| Goblin-Plänkler | 2 | 59,2 % | 60,9 % | zu stark (F67) |
| Söldner | 2 | 58,7 % | 60,0 % | zu stark (F67) |
| Waldläuferin | 2 | 56,9 % | 57,4 % | zu stark (F70) |
| Schildwall-Veteran | 1 | 54,0 % | 53,8 % | unsicher → ok |
| Fluchweber | 2 | 45,0 % | 46,2 % | unsicher |
| Kopfgeldjäger | 2 | 47,3 % | 47,5 % | unsicher → ok |
| Meisterdieb | 1 | 54,8 % | 55,5 % | unsicher |
| Meisterdieb | 2 | 53,6 % | 54,2 % | unsicher |
| Mondpriesterin | 2 | 51,0 % | 51,5 % | ok |

Bewertungen ok / unsicher / zu schwach / zu stark: 20 / 15 / 6 / 7 → **22 / 14 / 6 / 6**. Tauschprobe 1 Gold 55,8 → 55,7 % (ok), **2 Gold 51,4 → 55,2 % (unsicher → ok)**, weil die 2-Gold-★2 jetzt öfter gegen den Erzmagier gewinnen (Goblin-Plänkler 54,4 %, Söldner 53,9 %, Funkenreiter 59,2 %). Der reine Zweikampf 2 Gold steigt dadurch auf 76,8 % (★2 gegen einen einzelnen Erzmagier ★1 mit 4 Leben gewinnt fast immer); wie in F63/F65 zählt für die Bewertung die Tauschprobe.

Partien (300, Seed 1, `npm run sim -- --games 300 --seed 1`): Brann 37,3 → 37,0 %, Ilyra 18,7 → 18,3 %, Morgra 41,7 → 42,3 %, Vex 2,7 → 2,7 %; Runden im Schnitt 9,7.

**Noch zu schwach:** Kesselflicker ★2 und Ahnenpfahl ★2 (F69), Taschendieb ★1 und Lehrling ★1 (F68), Hehler ★1/★2 (Wirkung außerhalb des Kampfes). **Noch zu stark:** Bannerträger ★1 (F64), Totengräber/Goblin-Plänkler/Söldner ★2 (F67), Seelenhirte ★1 und Waldläuferin ★2 (F70). Damit ist B0c4 abgeschlossen; weiter mit B0c5 (Ausnahmen begründen, Abschlussmessung, Abnahme B0).

## B0c5: Ausnahmen, Abschlussmessung und Abnahme B0 (2026-12-03)

**Ergebnis in einem Satz:** Die Abschlussmessung bestätigt den Stand nach B0c4e; 36 von 48 Karten-Sternstufen liegen im Ziel (ok oder unsicher), die übrigen 12 sind begründete Ausnahmen mit Bezug auf eine Frage an Jan bzw. Vorschlag V8, die Tauschprobe liegt für 1 und 2 Gold im Ziel – **Abnahme B0 bestanden**. Keine Kartenwerte geändert.

Messung: `npm run calibrate -- --battles 12000 --budget empfohlen --same-count --seeds 1-5` (5 Seeds × 12 000 Paarungen = 120 000 Kämpfe, Budgets 6/10/15/18/20, gleiche Einheitenzahl; etwa 35 Sekunden). Die Ergebnisse sind Zahl für Zahl identisch mit „Stand danach“ in B0c4e (deterministisch, keine Datenänderung seitdem).

### Abnahme im Werkzeug

Die Kalibrierung gibt am Ende jetzt den Abschnitt **„Abnahme B0“** aus (`tools/sim/src/calibrationAcceptance.ts`). Regeln:

- Eine Karte je Stern ist **im Ziel**, wenn ihre Bewertung „ok“ oder „unsicher“ ist, d. h. der 95-%-Bereich das Ziel 45–55 % berührt.
- „zu stark“/„zu schwach“ besteht nur mit einer **begründeten Ausnahme** (`B0_EXCEPTIONS`) in derselben Richtung und nur bis zu einer **Grenze**, die etwa 3 Prozentpunkte Spielraum über dem heutigen Wert lässt. Entfernt sich eine Karte später weiter vom Ziel, fällt die Abnahme wieder durch.
- Ausnahmen nach F67 (★2 der 1- und 2-Gold-Karten) gelten nur, solange die **Tauschprobe dieser Karte** im Ziel 50–65 % liegt.
- B-1 (F65): Die **Tauschprobe je Kostenstufe** (1 und 2 Gold) muss „ok“ oder „unsicher“ sein.
- Ausnahmen, deren Karte inzwischen im Ziel liegt, werden als Hinweis gemeldet; Ausnahmen ohne gemessene Karte lassen die Abnahme durchfallen.

### Begründete Ausnahmen (Stand 2026-12-03)

| Karte | ★ | Siegquote | 95-%-Bereich | Richtung | Grenze | Tauschprobe der Karte | Bezug | Begründung |
| --- | ---: | ---: | ---: | --- | ---: | ---: | --- | --- |
| Lehrling | 1 | 43,6 % | 42,8–44,4 % | zu schwach | ≥ 40 % | – | F68 | Zauberschaden schon bei −50 %; mehr Leben oder Angriff hebt ★2 über das Ziel der Tauschprobe. |
| Taschendieb | 1 | 42,9 % | 42,2–43,7 % | zu schwach | ≥ 40 % | – | F68 | Angriff 1 und Leben 3 an beiden ±50-%-Grenzen; Angriff 2 bringt ★2 auf 72 % (Tauschprobe 74 %). |
| Totengräber | 2 | 59,9 % | 58,8–61,0 % | zu stark | ≤ 63 % | 62,7 % | F67 | B-1 geht vor: ★2 „etwas stärker“ als ★1 mit dreifachen Kosten; Tauschprobe im Ziel. |
| Goblin-Plänkler | 2 | 60,9 % | 59,7–62,0 % | zu stark | ≤ 63 % | 56,0 % | F67 | Jede Abschwächung drückt die Tauschprobe gegen Erzmagier/Champion unter 50 %. |
| Söldner | 2 | 60,0 % | 58,8–61,2 % | zu stark | ≤ 63 % | 54,8 % | F67 | wie Goblin-Plänkler. |
| Bannerträger | 1 | 68,5 % | 67,5–69,5 % | zu stark | ≤ 72 % | – | F64 | Stärke steckt in der Aura (+1 Angriff für alle Verbündeten), Leben schon bei −50 % (siehe unten). |
| Hehler | 1 | 28,2 % | 27,3–29,2 % | zu schwach | ≥ 25 % | – | V8 | Wert liegt außerhalb des Kampfes (+1 Gold je Runde in der Reserve), im Kampf nur 1/3. |
| Hehler | 2 | 14,5 % | 13,5–15,6 % | zu schwach | ≥ 11 % | – | V8 | wie ★1; ★2 kostet 9 Gold und bringt im Kampf nur 2/6. |
| Waldläuferin | 2 | 57,4 % | 55,9–58,8 % | zu stark | ≤ 60 % | – | F70 | Knapp über dem Ziel; Angriff und Zauberschaden an der −50-%-Grenze, Leben 2 macht beide Sterne zu schwach. |
| Kesselflicker | 2 | 39,4 % | 38,0–40,8 % | zu schwach | ≥ 36 % | – | F69 | Beschwörung wächst mit dem Stern nicht mit; jede Änderung hebt ★1 über 55 %. |
| Ahnenpfahl | 2 | 22,6 % | 21,1–24,1 % | zu schwach | ≥ 19 % | – | F69 | Buff je Rasse wächst mit dem Stern nicht mit (Angriff 0); jede Änderung hebt ★1 über 55 %. |
| Seelenhirte | 1 | 56,2 % | 55,1–57,3 % | zu stark | ≤ 60 % | – | F70 | Knapp über dem Ziel; Fähigkeit wirkt nur außerhalb des Kampfes, Leben 5 macht ★2 zu schwach (36 %). |

Tauschprobe je Kostenstufe: 1 Gold 55,7 % (ok), 2 Gold 55,2 % (ok). Tauschprobe je Karte (★2 der 1- und 2-Gold-Karten, Ziel 50–65 %): Lehrling 56,4 %, Totengräber 62,7 %, Taschendieb 52,5 %, Rekrut 53,6 %, Schildknappe 53,3 %, Goblin-Plänkler 56,0 %, Söldner 54,8 %, Funkenreiter 54,7 % – alle im Ziel. Der reine Zweikampf (1 Gold 81,7 %, 2 Gold 76,8 %) wird nach F65 weiter ausgegeben, aber nicht bewertet.

**Keine Ausnahme nötig** (Bewertung „unsicher“, Bereich berührt das Ziel): Fluchweber ★2 46,2 % und Meisterdieb ★1/★2 55,5/54,2 %, die V8 noch als mögliche Ausnahmen nannte; ebenso Ahnenpfahl ★1 55,4 %, Donnerbüchse ★1/★2 55,4/54,9 %, Lehrling ★2 55,7 %, Rekrut ★1/★2 45,6/55,3 %, Schildknappe ★1 45,8 %, Runenschmied ★2 44,4 %, Erzmagier ★2 48,0 %.

### Bannerträger ★1 erneut geprüft (F64)

F64 sah vor, den Bannerträger in B0c5 erneut zu prüfen. Mit der heutigen Messung (im Speicher, 5 Seeds × 12 000 Paarungen, `--budget empfohlen --same-count`):

| Variante | ★1 | ★2 | Tauschprobe 1/2 Gold | ok / unsicher / zu schwach / zu stark |
| --- | ---: | ---: | ---: | --- |
| heute: 2/3 | 68,5 % | 53,9 % | 55,7 / 55,2 % | 22 / 14 / 6 / 6 |
| Angriff 1 (−50 %) | 63,7 % | **43,7 %** | 56,9 / 55,2 % | 23 / 12 / 6 / 7 |
| 1/4 | 67,9 % | 53,0 % | 55,6 / 55,5 % | 21 / 15 / 6 / 6 |

Angriff 1 senkt ★1 nur um 5 Punkte, macht aber ★2 zu schwach; Leben steht schon bei −50 %. Innerhalb der erlaubten Werte bleibt der Bannerträger ★1 zu stark; der Hebel ist der Kartentext oder die Kosten (F64, Jans Entscheidung).

### Abnahme

Alle 48 Karten-Sternstufen liegen im Ziel oder sind begründete Ausnahmen, die Tauschprobe (B-1) liegt im Ziel: **B0 ist abgenommen.** Zehn der zwölf Ausnahmen hängen an offenen Fragen an Jan (F64, F67–F70), die beiden Hehler-Zeilen an V8 (Wirkung außerhalb des Kampfes); wenn er dort Regel- oder Textänderungen freigibt, werden die Karten neu gemessen und die Ausnahmen gestrichen. Zusammenfassende Frage: **F71**.
