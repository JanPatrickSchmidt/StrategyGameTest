# Evolutionen: Übersicht der Äste (Entwurf)

Stand: 2026-12-26 (V2a, V2b). Alle Äste sind **Entwürfe der Agenten** (Spec E-7, in den Daten `"draft": true`) und warten auf Jans Überarbeitung. Die Evolution ist weiter **ausgeschaltet** (`features.evolution: false`); ausprobieren lässt sie sich in der Simulation mit `npm run sim -- --games 100 --evolution --check`.

So liest sich die Tabelle:

- **Stufe 2** ab 3 XP, **Stufe 3** ab 7 XP und mindestens ★2 (E-2). Den Ast wählt der Spieler beim Übergang zu Stufe 2, ohne Wahl gilt Ast A (E-4).
- Werte sind **Zuschläge auf die ★1-Werte** der Karte (A = Angriff, L = Leben, D = Durchbruch, R = Rüstung) und wachsen danach mit dem Sternfaktor (F82). Jede Stufe nennt ihre gesamte Änderung; Stufe 3 ersetzt Stufe 2.
- Richtwerte (E-6): Stufe 2 etwa +40 % auf Angriff + Leben und **eine** neue Fähigkeit oder ein Schlüsselwort, Stufe 3 etwa +80 % und eine stärkere Fähigkeit. Die Prozentangabe in Klammern bezieht sich auf Angriff + Leben der Grundform.
- Weitere Werte: M = Mana-Maximum (kleiner = Fähigkeit öfter). Sie gehen nicht in die Prozentangabe ein (F86).
- Schlüsselwörter: **Erstschlag** (`firstStrike`), **Unverwundbar** (`unwoundable`, kann nicht verwundet werden), **Verwunden beim Sieg** (`woundOnKill`).

Leitlinien beim Entwurf (E-7): Die beiden Äste führen in verschiedene Richtungen, passen zu Klasse und Rasse, billige Karten bekommen einfache Effekte (B-2).

## Startkarten (1 Gold, V2a)

| Karte (Grundform) | Ast A | Ast B |
| --- | --- | --- |
| **Rekrut** (Krieger, 2/2, D1) | **Vorkämpfer** (Angriff): St. 2 *Vorkämpfer* +1 A, +1 L, Erstschlag (+50 %). St. 3 *Klingenmeister* +2 A, +2 L, +1 D, Erstschlag und Verwunden beim Sieg (+100 %). | **Wachposten** (Schutz): St. 2 *Wachposten* +2 L, Kampfbeginn: Schild 2 auf sich (+50 %). St. 3 *Torwächter* +1 A, +3 L, Kampfbeginn: Schild 2 auf sich und alle Verbündeten im Abstand 1 (+100 %). |
| **Schildknappe** (Krieger, 1/3) | **Schildträger** (Verteidigung): St. 2 *Schildträger* +2 L, Unverwundbar (+50 %). St. 3 *Schildmeister* +1 A, +3 L, +1 R, Unverwundbar, Kampfbeginn: Schild 2 auf benachbarte Verbündete (+100 %). | **Bannerknappe** (Unterstützung): St. 2 *Bannerknappe* +1 A, +1 L, Kampfbeginn: benachbarte Verbündete +1 Angriff (+50 %). St. 3 *Fahnenträger* +1 A, +2 L, Kampfbeginn: benachbarte Verbündete +2 Angriff (+75 %). |
| **Lehrling** (Zauberer, 1/2, Reichweite 3; Mana voll: 1 Schaden) | **Feuerschüler** (Fläche): St. 2 *Feuerschüler* +1 A, Mana voll: zusätzlich 1 Schaden an Ziel und dessen Nachbarn (+33 %). St. 3 *Flammenadept* +1 A, +2 L, Mana voll: zusätzlich 2 Schaden an Ziel und Nachbarn (+100 %). | **Heilschüler** (Unterstützung): St. 2 *Heilschüler* +1 L, Mana voll: heilt den schwächsten Verbündeten um 2 (+33 %). St. 3 *Feldheiler* +1 A, +2 L, Mana voll: heilt alle Verbündeten in der Arena um 2 (+100 %). |
| **Taschendieb** (Schurke, 1/3, D2) | **Halsabschneider** (Kampf): St. 2 *Halsabschneider* +1 A, +1 L, Verwunden beim Sieg (+50 %). St. 3 *Meuchler* +2 A, +2 L, +1 D, Verwunden beim Sieg und Erstschlag (+100 %). | **Langfinger** (Gold): St. 2 *Langfinger* +2 L, Frontsieg: +1 Gold in die Schatzkammer (+50 %). St. 3 *Diebesfürst* +1 A, +3 L, Frontsieg: stiehlt 1 Gold aus der Schatzkammer des Gegners und erhält +1 Gold (+100 %). |
| **Totengräber** (Schamane, 1/3, Reichweite 2; Verbündeter stirbt: Mana) | **Leichenrufer** (eigene Stärke): St. 2 *Leichenrufer* +1 A, +1 L, beim Tod: ruft einen Kleinen Geist (1/1) daneben (+50 %). St. 3 *Totenbeschwörer* +1 A, +3 L, beim Tod: ruft zwei Geister (2/2) daneben (+100 %). | **Seelenwächter** (Schutz): St. 2 *Seelenwächter* +1 A, +1 L, Verbündeter stirbt: Schild 1 auf den schwächsten Verbündeten (+50 %). St. 3 *Grabwächter* +1 A, +3 L, Verbündeter stirbt: Schild 2 auf alle Verbündeten in der Arena (+100 %). |

## Goblins und Menschen (Königreich, V2b)

| Karte (Grundform) | Ast A | Ast B |
| --- | --- | --- |
| **Funkenreiter** (Goblin, Schurke, 2 Gold, 4/2, D2) | **Flammenreiter** (Fläche): St. 2 *Flammenreiter* +1 A, +1 L, Sieg über einen Gegner: 1 Schaden am nächsten Gegner (+33 %). St. 3 *Feuersturmreiter* +2 A, +2 L, +1 D, Sieg: 2 Schaden an den zwei nächsten Gegnern (+67 %). | **Raubreiter** (Gold): St. 2 *Raubreiter* +1 A, +1 L, Frontsieg: stiehlt 1 Gold aus der Schatzkammer des Gegners (+33 %). St. 3 *Beutefürst* +2 A, +3 L, Frontsieg: stiehlt 2 Gold (+83 %). |
| **Goblin-Plänkler** (Goblin, Krieger, 2 Gold, 2/4, D1; beim Tod +1 Gold) | **Rottenführer** (Beschwörung): St. 2 *Rottenführer* +1 A, +1 L, beim Tod: ruft einen Goblin (1/1) daneben (+33 %). St. 3 *Bandenhäuptling* +1 A, +3 L, beim Tod: ruft zwei Goblins (+67 %). | **Zänker** (Zähigkeit): St. 2 *Zänker* +1 A, +2 L, Unverwundbar (+50 %). St. 3 *Dickschädel* +2 A, +3 L, +1 R, Unverwundbar, Kampfbeginn: Schild 2 auf sich (+83 %). |
| **Kesselflicker** (Goblin, Schamane, 3 Gold, 1/4, Reichweite 2; Kampfbeginn: ein Goblin) | **Kesselmeister** (mehr Goblins): St. 2 *Kesselmeister* +1 A, +1 L, Kampfbeginn: ein weiterer Goblin, also zwei (+40 %). St. 3 *Werkstattboss* +2 A, +2 L, Kampfbeginn: zwei weitere Goblins, also drei (+80 %). | **Funkenbrauer** (Unterstützung): St. 2 *Funkenbrauer* +2 L, Mana voll: Schild 2 auf den schwächsten Verbündeten (+40 %). St. 3 *Trankmeister* +1 A, +3 L, Mana voll: Schild 2 auf alle Verbündeten im Abstand 2 (+80 %). |
| **Söldner** (Mensch, Krieger, 2 Gold, 2/4, D1) | **Haudegen** (Angriff): St. 2 *Haudegen* +2 A, Sieg über einen Gegner: +1 Angriff für den Kampf (+33 %). St. 3 *Blutsöldner* +3 A, +2 L, Sieg: +2 Angriff für den Kampf und heilt sich um 2 (+83 %). | **Leibwächter** (Schutz): St. 2 *Leibwächter* +2 L, Kampfbeginn: Schild 2 auf benachbarte Verbündete (+33 %). St. 3 *Schildhauptmann* +1 A, +4 L, +1 R, Unverwundbar, Kampfbeginn: Schild 3 auf benachbarte Verbündete (+83 %). |
| **Fluchweber** (Mensch, Zauberer, 4 Gold, 2/5, Reichweite 3; Frontsieg: Fluch für den Gegner) | **Hexer** (Schaden): St. 2 *Hexer* +1 A, +2 L, −10 M, Mana voll: 2 Schaden am Ziel, wer daran stirbt, ist verwundet (+43 %). St. 3 *Unheilsbringer* +2 A, +4 L, −10 M, Mana voll: 3 Schaden an Ziel und dessen Nachbarn, verwundend (+86 %). | **Fluchzöllner** (Gold und Flüche): St. 2 *Fluchzöllner* +3 L, Frontsieg: stiehlt zusätzlich 1 Gold (+43 %). St. 3 *Seelenpfänder* +1 A, +5 L, Frontsieg: stiehlt 1 Gold und gibt einen zweiten Fluch (+86 %). |
| **Kopfgeldjäger** (Mensch, Schurke, 5 Gold, 5/4, D2) | **Prämienjäger** (Beute): St. 2 *Prämienjäger* +2 A, +2 L, Sieg über einen Gegner: +1 Gold in die Schatzkammer (+44 %). St. 3 *Kopfgeldbaron* +3 A, +4 L, +1 D, Sieg: +1 Gold und +1 Angriff für den Kampf (+78 %). | **Scharfrichter** (Einzelziel): St. 2 *Scharfrichter* +2 A, +2 L, Verwunden beim Sieg (+44 %). St. 3 *Henker* +3 A, +4 L, Verwunden beim Sieg und Erstschlag (+78 %). |

Hinweise: „Sieg über einen Gegner“ = die Einheit besiegt eine gegnerische Einheit im Kampf (`onKill`); Gold daraus kommt nach allen Kämpfen in die Schatzkammer. Goblin-Äste setzen auf Beschwörung, Tempo und Beute, Menschen-Äste auf Schutz, Flüche und Kopfgeld. Mit Evolution in der Simulation (100 Partien, `--evolution --check`): 11,4 Evolutionen je Partie (vorher 8,8 nur mit den Startkarten), Abnahme bestanden.

## Noch offen

- V2c–V2d: Äste für die Königreich-Karten der Zwerge und Elfen und die Klassen-Pool-Karten.
- V2e: Kalibrierung mit dem B0-Werkzeug (Stufe 2 und 3 je Ast im Zielbereich) und Abnahme von V2.

Fragen dazu: `docs/FRAGEN_AN_JAN.md` (F85, F86).
