# Evolutionen: Übersicht der Äste (Entwurf)

Stand: 2026-12-26 (V2a). Alle Äste sind **Entwürfe der Agenten** (Spec E-7, in den Daten `"draft": true`) und warten auf Jans Überarbeitung. Die Evolution ist weiter **ausgeschaltet** (`features.evolution: false`); ausprobieren lässt sie sich in der Simulation mit `npm run sim -- --games 100 --evolution --check`.

So liest sich die Tabelle:

- **Stufe 2** ab 3 XP, **Stufe 3** ab 7 XP und mindestens ★2 (E-2). Den Ast wählt der Spieler beim Übergang zu Stufe 2, ohne Wahl gilt Ast A (E-4).
- Werte sind **Zuschläge auf die ★1-Werte** der Karte (A = Angriff, L = Leben, D = Durchbruch, R = Rüstung) und wachsen danach mit dem Sternfaktor (F82). Jede Stufe nennt ihre gesamte Änderung; Stufe 3 ersetzt Stufe 2.
- Richtwerte (E-6): Stufe 2 etwa +40 % auf Angriff + Leben und **eine** neue Fähigkeit oder ein Schlüsselwort, Stufe 3 etwa +80 % und eine stärkere Fähigkeit. Die Prozentangabe in Klammern bezieht sich auf Angriff + Leben der Grundform.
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

## Noch offen

- V2b–V2d: Äste für die Königreich-Karten (Goblins/Menschen, Zwerge/Elfen) und die Klassen-Pool-Karten.
- V2e: Kalibrierung mit dem B0-Werkzeug (Stufe 2 und 3 je Ast im Zielbereich) und Abnahme von V2.

Fragen dazu: `docs/FRAGEN_AN_JAN.md` (F85).
