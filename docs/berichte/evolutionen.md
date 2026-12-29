# Evolutionen: Übersicht der Äste (Entwurf)

Stand: 2026-12-29 (V2a–V2d, Kalibrierung V2e1, Anpassungen V2e2a–c, Gesamtmessung V2e2d, **Abnahme V2e3 bestanden**; Tabellen zeigen die angepassten Werte). Alle Äste sind **Entwürfe der Agenten** (Spec E-7, in den Daten `"draft": true`) und warten auf Jans Überarbeitung. Die Evolution ist weiter **ausgeschaltet** (`features.evolution: false`); ausprobieren lässt sie sich in der Simulation mit `npm run sim -- --games 100 --evolution --check`.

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
| **Schildknappe** (Krieger, 1/3) | **Schildträger** (Verteidigung): St. 2 *Schildträger* +1 A, +1 L, Unverwundbar (+50 %). St. 3 *Schildmeister* +1 A, +3 L, Unverwundbar, Kampfbeginn: Schild 2 auf benachbarte Verbündete (+100 %). | **Bannerknappe** (Unterstützung): St. 2 *Bannerknappe* +1 A, +1 L, Kampfbeginn: benachbarte Verbündete +1 Angriff (+50 %). St. 3 *Fahnenträger* +1 A, +3 L, Kampfbeginn: benachbarte Verbündete +2 Angriff (+100 %). |
| **Lehrling** (Zauberer, 1/2, Reichweite 3; Mana voll: 1 Schaden) | **Feuerschüler** (Fläche): St. 2 *Feuerschüler* +1 A, Mana voll: zusätzlich 1 Schaden an Ziel und dessen Nachbarn (+33 %). St. 3 *Flammenadept* +1 A, +2 L, Mana voll: zusätzlich 2 Schaden an Ziel und Nachbarn (+100 %). | **Heilschüler** (Unterstützung): St. 2 *Heilschüler* +1 L, Mana voll: heilt den schwächsten Verbündeten um 2 (+33 %). St. 3 *Feldheiler* +1 A, +2 L, Mana voll: heilt alle Verbündeten in der Arena um 2 (+100 %). |
| **Taschendieb** (Schurke, 1/3, D2) | **Halsabschneider** (Kampf): St. 2 *Halsabschneider* +1 A, +1 L, Verwunden beim Sieg (+50 %). St. 3 *Meuchler* +2 A, +1 L, +1 D, Verwunden beim Sieg und Erstschlag (+75 %). | **Langfinger** (Gold): St. 2 *Langfinger* +1 A, +1 L, Frontsieg: +1 Gold in die Schatzkammer (+50 %). St. 3 *Diebesfürst* +2 A, +3 L, Frontsieg: stiehlt 1 Gold aus der Schatzkammer des Gegners und erhält +1 Gold (+125 %). |
| **Totengräber** (Schamane, 1/3, Reichweite 2; Verbündeter stirbt: Mana) | **Leichenrufer** (eigene Stärke): St. 2 *Leichenrufer* +1 A, +1 L, beim Tod: ruft einen Kleinen Geist (1/1) daneben (+50 %). St. 3 *Totenbeschwörer* +1 A, +3 L, beim Tod: ruft zwei Geister (2/2) daneben (+100 %). | **Seelenwächter** (Schutz): St. 2 *Seelenwächter* +1 A, +1 L, Verbündeter stirbt: Schild 1 auf den schwächsten Verbündeten (+50 %). St. 3 *Grabwächter* +1 A, +3 L, Verbündeter stirbt: Schild 2 auf alle Verbündeten in der Arena (+100 %). |

## Goblins und Menschen (Königreich, V2b)

| Karte (Grundform) | Ast A | Ast B |
| --- | --- | --- |
| **Funkenreiter** (Goblin, Schurke, 2 Gold, 4/2, D2) | **Flammenreiter** (Fläche): St. 2 *Flammenreiter* +1 A, +3 L, Sieg über einen Gegner: 1 Schaden am nächsten Gegner (+67 %). St. 3 *Feuersturmreiter* +2 A, +3 L, +1 D, Sieg: 1 Schaden an den zwei nächsten Gegnern (+83 %). | **Raubreiter** (Gold): St. 2 *Raubreiter* +1 A, +3 L, Frontsieg: stiehlt 1 Gold aus der Schatzkammer des Gegners (+67 %). St. 3 *Beutefürst* +2 A, +4 L, Frontsieg: stiehlt 2 Gold (+100 %). |
| **Goblin-Plänkler** (Goblin, Krieger, 2 Gold, 2/4, D1; beim Tod +1 Gold) | **Rottenführer** (Beschwörung): St. 2 *Rottenführer* +1 A, +1 L, beim Tod: ruft einen Goblin (1/1) daneben (+33 %). St. 3 *Bandenhäuptling* +2 A, +3 L, beim Tod: ruft zwei Goblins (+83 %). | **Zänker** (Zähigkeit): St. 2 *Zänker* +1 A, +2 L, Unverwundbar (+50 %). St. 3 *Dickschädel* +2 A, +3 L, Unverwundbar, Kampfbeginn: Schild 2 auf sich (+83 %). |
| **Kesselflicker** (Goblin, Schamane, 3 Gold, 1/4, Reichweite 2; Kampfbeginn: ein Goblin) | **Kesselmeister** (mehr Goblins): St. 2 *Kesselmeister* +1 A, +1 L, Kampfbeginn: ein weiterer Goblin, also zwei (+40 %). St. 3 *Werkstattboss* +2 A, +2 L, Kampfbeginn: zwei weitere Goblins, also drei (+80 %). | **Funkenbrauer** (Unterstützung): St. 2 *Funkenbrauer* +1 A, +2 L, Mana voll: Schild 2 auf den schwächsten Verbündeten (+60 %). St. 3 *Trankmeister* +2 A, +3 L, Mana voll: Schild 3 auf alle Verbündeten im Abstand 2 (+100 %). |
| **Söldner** (Mensch, Krieger, 2 Gold, 2/4, D1) | **Haudegen** (Angriff): St. 2 *Haudegen* +2 A, Sieg über einen Gegner: +1 Angriff für den Kampf (+33 %). St. 3 *Blutsöldner* +3 A, +2 L, Sieg: +2 Angriff für den Kampf und heilt sich um 2 (+83 %). | **Leibwächter** (Schutz): St. 2 *Leibwächter* +2 L, Kampfbeginn: Schild 2 auf benachbarte Verbündete (+33 %). St. 3 *Schildhauptmann* +1 A, +4 L, +1 R, Unverwundbar, Kampfbeginn: Schild 3 auf benachbarte Verbündete (+83 %). |
| **Fluchweber** (Mensch, Zauberer, 4 Gold, 2/5, Reichweite 3; Frontsieg: Fluch für den Gegner) | **Hexer** (Schaden): St. 2 *Hexer* +1 A, +1 L, −10 M, Mana voll: 2 Schaden am Ziel, wer daran stirbt, ist verwundet (+29 %). St. 3 *Unheilsbringer* +2 A, +4 L, −10 M, Mana voll: 3 Schaden an Ziel und dessen Nachbarn, verwundend (+86 %). | **Fluchzöllner** (Gold und Flüche): St. 2 *Fluchzöllner* +4 L, Frontsieg: stiehlt zusätzlich 1 Gold (+57 %). St. 3 *Seelenpfänder* +2 A, +6 L, Frontsieg: stiehlt 1 Gold und gibt einen zweiten Fluch (+114 %). |
| **Kopfgeldjäger** (Mensch, Schurke, 5 Gold, 5/4, D2) | **Prämienjäger** (Beute): St. 2 *Prämienjäger* +2 A, +3 L, Sieg über einen Gegner: +1 Gold in die Schatzkammer (+56 %). St. 3 *Kopfgeldbaron* +3 A, +6 L, +1 D, Sieg: +1 Gold und +1 Angriff für den Kampf (+100 %). | **Scharfrichter** (Einzelziel): St. 2 *Scharfrichter* +2 A, +2 L, Verwunden beim Sieg (+44 %). St. 3 *Henker* +2 A, +5 L, Verwunden beim Sieg und Erstschlag (+78 %). |

Hinweise: „Sieg über einen Gegner“ = die Einheit besiegt eine gegnerische Einheit im Kampf (`onKill`); Gold daraus kommt nach allen Kämpfen in die Schatzkammer. Goblin-Äste setzen auf Beschwörung, Tempo und Beute, Menschen-Äste auf Schutz, Flüche und Kopfgeld. Mit Evolution in der Simulation (100 Partien, `--evolution --check`): 11,4 Evolutionen je Partie (vorher 8,8 nur mit den Startkarten), Abnahme bestanden.

## Zwerge und Elfen (Königreich, V2c)

| Karte (Grundform) | Ast A | Ast B |
| --- | --- | --- |
| **Schildwall-Veteran** (Zwerg, Krieger, 3 Gold, 1/6, R1) | **Bollwerk** (Standhalten): St. 2 *Bollwerk* +1 A, +2 L, Unverwundbar (+43 %). St. 3 *Unbeugsamer* +2 A, +4 L, +1 R, Unverwundbar, Kampfbeginn: Schild 3 auf sich (+86 %). | **Vergelter** (Rache): St. 2 *Vergelter* +1 A, +1 L, Verbündeter stirbt: +1 Angriff für den Kampf (+29 %). St. 3 *Ahnenrächer* +2 A, +3 L, Verbündeter stirbt: +2 Angriff für den Kampf und Schild 2 auf sich (+71 %). |
| **Runenschmied** (Zwerg, Schamane, 4 Gold, 3/4; Kampfbeginn: Nachbarn +1 Rüstung) | **Runenmeister** (Rüstung breiter): St. 2 *Runenmeister* +1 A, +1 L, Kampfbeginn: +1 Rüstung für alle Verbündeten im Abstand 2, auch sich (+29 %). St. 3 *Runenfürst* +2 A, +3 L, Kampfbeginn: +1 Rüstung für alle Verbündeten in der Arena und Schild 2 auf die Nachbarn (+71 %). | **Kriegsschmied** (Angriff): St. 2 *Kriegsschmied* +2 A, +1 L, Kampfbeginn: Nachbarn +1 Angriff (+43 %). St. 3 *Hammerfürst* +3 A, +3 L, Kampfbeginn: Nachbarn +2 Angriff (+86 %). |
| **Donnerbüchse** (Zwerg, Zauberer, 4 Gold, 3/3, Reichweite 3; Mana voll: 2 Schaden an Ziel und Nachbarn) | **Kanonier** (mehr Schaden): St. 2 *Kanonier* +1 A, +1 L, Mana voll: zusätzlich 1 Schaden an den zwei nächsten Gegnern (+33 %). St. 3 *Großkanonier* +2 A, +3 L, Mana voll: zusätzlich 2 Schaden an den drei nächsten Gegnern (+83 %). | **Erschütterer** (Kontrolle): St. 2 *Erschütterer* +1 A, +1 L, Mana voll: betäubt das Ziel 10 Ticks (+33 %). St. 3 *Bergdonner* +2 A, +3 L, Mana voll: betäubt Ziel und dessen Nachbarn 15 Ticks (+83 %). |
| **Waldläuferin** (Elf, Zauberer, 3 Gold, 2/3, Reichweite 4; Mana voll: 1 Schaden an den drei nächsten Gegnern) | **Pfeilhagel** (Fläche): St. 2 *Pfeilhagel* +1 A, +1 L, Mana voll: zusätzlich 1 Schaden an den zwei nächsten Gegnern (+40 %). St. 3 *Sturmschützin* +2 A, +2 L, Mana voll: zusätzlich 2 Schaden an den drei nächsten Gegnern (+80 %). | **Jägerin** (Einzelziel): St. 2 *Jägerin* +1 A, +1 L, Mana voll: zusätzlich 2 Schaden am nächsten Gegner, wer daran stirbt, ist verwundet (+40 %). St. 3 *Meisterschützin* +2 A, +2 L, Mana voll: 4 verwundender Schaden am nächsten Gegner (+80 %). |
| **Klingentänzerin** (Elf, Schurke, 4 Gold, 3/3, D2, Erstschlag) | **Schleiertänzerin** (Überleben): St. 2 *Schleiertänzerin* +1 A, +1 L, Kampfbeginn: Schild 2 auf sich (+33 %). St. 3 *Nebelklinge* +2 A, +2 L, +1 D, Kampfbeginn: Schild 2 auf sich, Sieg über einen Gegner: Schild 2 auf sich (+67 %). | **Schattenklinge** (Einzelziel): St. 2 *Schattenklinge* +2 A, +2 L, Verwunden beim Sieg (+67 %). St. 3 *Todestänzerin* +3 A, +4 L, Verwunden beim Sieg, Sieg: +2 Angriff für den Kampf (+117 %). |
| **Mondpriesterin** (Elf, Schamane, 5 Gold, 2/7, Reichweite 2; Mana voll: Schild 3 auf den schwächsten Verbündeten) | **Mondhüterin** (Schutz breiter): St. 2 *Mondhüterin* +1 A, +2 L, Mana voll: zusätzlich Schild 1 auf alle Verbündeten im Abstand 2 (+33 %). St. 3 *Hohepriesterin* +2 A, +5 L, Mana voll: zusätzlich Schild 3 auf alle Verbündeten in der Arena (+78 %). | **Sternenruferin** (Angriff): St. 2 *Sternenruferin* +1 A, +2 L, Mana voll: zusätzlich 1 Schaden an den zwei nächsten Gegnern (+33 %). St. 3 *Sternenzorn* +2 A, +4 L, Mana voll: zusätzlich 3 Schaden an den drei nächsten Gegnern (+67 %). |

Hinweise: Zwergen-Äste setzen auf Rüstung, Standhalten und schwere Geschütze, Elfen-Äste auf Reichweite, Präzision und Schutz durch Magie. Neue Fähigkeiten einer Stufe wirken **nach** denen der Karte. Damit eine zusätzliche Salve nicht verpufft, wenn schon die Grundfähigkeit das Ziel besiegt, zielen Kanonier und Jägerin auf den **nächsten Gegner** statt auf das aktuelle Ziel (F87). Mit Evolution in der Simulation (100 Partien, `--evolution --check`): 13,2 Evolutionen je Partie (vorher 11,4), Abnahme bestanden.

## Klassen-Pool-Karten (V2d)

| Karte (Grundform) | Ast A | Ast B |
| --- | --- | --- |
| **Bannerträger** (Krieger, 3 Gold, 2/3; Kampfbeginn: alle Verbündeten der Arena +1 Angriff) | **Fahnenwächter** (Schutz): St. 2 *Fahnenwächter* +1 A, +1 L, Kampfbeginn: Schild 2 auf die Nachbarn (+40 %). St. 3 *Standartenhüter* +2 A, +2 L, Kampfbeginn: Schild 1 auf alle Verbündeten der Arena (+80 %). | **Schlachtrufer** (Angriff): St. 2 *Schlachtrufer* +2 A, +1 L, Kampfbeginn: alle Verbündeten der Arena +1 Durchbruch (+60 %). St. 3 *Kriegsfanfare* +3 A, +3 L, Kampfbeginn: alle Verbündeten +1 Durchbruch, Nachbarn +1 Angriff (+120 %). |
| **Champion der Arena** (Krieger, 6 Gold, 5/6; Sieg: dauerhaft +1 Angriff) | **Arenafürst** (Ausdauer): St. 2 *Arenafürst* +2 A, +3 L, Sieg über einen Gegner: heilt sich um 3 (+45 %). St. 3 *Unbesiegter* +4 A, +6 L, Sieg: heilt sich um 4 und Schild 2 auf sich (+91 %). | **Schlächter** (Fläche): St. 2 *Schlächter* +3 A, +2 L, Sieg: 2 Schaden an den zwei nächsten Gegnern (+45 %). St. 3 *Arenaschrecken* +5 A, +4 L, Verwunden beim Sieg, Sieg: 3 Schaden an den drei nächsten Gegnern (+82 %). |
| **Erzmagier** (Zauberer, 6 Gold, 3/4, Reichweite 4; Mana voll: 4 Schaden an Ziel und Nachbarn) | **Feuerfürst** (mehr Schaden): St. 2 *Feuerfürst* +1 A, +2 L, Mana voll: zusätzlich 2 Schaden an den drei nächsten Gegnern (+43 %). St. 3 *Inferno* +3 A, +5 L, Mana voll: zusätzlich 3 Schaden an den fünf nächsten Gegnern (+114 %). | **Zeitweber** (Kontrolle): St. 2 *Zeitweber* +1 A, +2 L, Mana voll: betäubt die zwei nächsten Gegner 10 Ticks (+43 %). St. 3 *Chronomant* +2 A, +4 L, Mana voll: betäubt die drei nächsten Gegner 15 Ticks (+86 %). |
| **Hehler** (Schurke, 3 Gold, 1/3; zu Rundenbeginn in der Reserve: 1 Gold in den Rundenvorrat) | **Schieber** (Wirtschaft): St. 2 *Schieber* +1 A, +2 L, zu Rundenbeginn in der Reserve: zusätzlich 1 Gold in die Schatzkammer (+75 %). St. 3 *Schwarzmarktbaron* +1 A, +2 L, dazu Frontsieg: 1 Gold in die Schatzkammer (+75 %). | **Bestecher** (Kontrolle): St. 2 *Bestecher* +1 A, Kampfbeginn: betäubt den nächsten Gegner 10 Ticks (+25 %). St. 3 *Drahtzieher* +3 L, Kampfbeginn: betäubt die zwei nächsten Gegner 15 Ticks (+75 %). |
| **Meisterdieb** (Schurke, 5 Gold, 4/5, D3; Frontsieg: stiehlt 2 Gold) | **Goldene Hand** (Beute): St. 2 *Goldene Hand* +2 A, +2 L, Frontsieg: zusätzlich 1 Gold in die Schatzkammer (+44 %). St. 3 *Diebeskönig* +3 A, +7 L, Frontsieg: 1 Gold und stiehlt 1 Gold mehr (+111 %). | **Assassine** (Einzelziel): St. 2 *Assassine* +3 A, +1 L, Erstschlag (+44 %). St. 3 *Schattenmörder* +3 A, +3 L, Erstschlag, Verwunden beim Sieg (+67 %). |
| **Ahnenpfahl** (Schamane, 4 Gold, 0/10; Kampfbeginn: Verbündete im Abstand 2 + Angriff je eigener Rasse) | **Geisterpfahl** (Schutz): St. 2 *Geisterpfahl* +7 L, Kampfbeginn: Schild 3 auf Verbündete im Abstand 2, auch sich (+70 %). St. 3 *Ahnenthron* +1 A, +9 L, Kampfbeginn: Schild 2 auf alle Verbündeten der Arena (+100 %). | **Kriegstotem** (Angriff): St. 2 *Kriegstotem* +1 A, +3 L, Kampfbeginn: Verbündete im Abstand 2 +1 Durchbruch (+40 %). St. 3 *Blutpfahl* +1 A, +7 L, Kampfbeginn: Verbündete im Abstand 2 +1 Durchbruch und +1 Angriff (+80 %). |
| **Seelenhirte** (Schamane, 5 Gold, 3/6, Reichweite 2; Verbündeter stirbt: 1 Anführer-XP) | **Seelenhüter** (Schutz): St. 2 *Seelenhüter* +1 A, +2 L, Verbündeter stirbt: Schild 2 auf den schwächsten Verbündeten (+33 %). St. 3 *Seelenfürst* +2 A, +6 L, Verbündeter stirbt: Schild 3 auf den schwächsten Verbündeten, heilt Verbündete im Abstand 2 um 2 (+89 %). | **Geisterrufer** (Beschwörung): St. 2 *Geisterrufer* +3 L, Kampfbeginn: ruft einen Kleinen Geist neben sich (+33 %). St. 3 *Ahnenbeschwörer* +2 A, +4 L, Kampfbeginn: zwei Kleine Geister (+67 %). |

Hinweise: Die teuren Karten (Champion, Erzmagier, Meisterdieb, Seelenhirte) bekommen in Stufe 3 zwei Wirkungen oder größere Reichweiten (B-2), die günstigen (Bannerträger, Hehler) bleiben einfacher. Krieger-Äste setzen auf Schutz oder Durchbruch für die ganze Reihe, Zauberer auf Fläche oder Betäubung, Schurken auf Beute oder Erstschlag, Schamanen auf Schilde oder Beschwörung. Stufennamen sind über alle Karten eindeutig (Test). Mit Evolution in der Simulation (100 Partien, `--evolution --check`): 13,9 Evolutionen je Partie (vorher 13,2), Abnahme bestanden. Seit V2d haben **alle** Einheitenkarten außer Tokens zwei Äste (Inhalts-Prüfung im Test).

## Kalibrierung (V2e1, erste Messung 2026-12-28)

Werkzeug: `npm run calibrate:evolution -- --repeats 200` (`tools/sim/src/evolutionCalibration.ts`). Es misst jede Karte als **Tauschprobe**: Zwei Armeen mit derselben zufälligen ★1-Begleitung (0, 4 oder 8 Gold) auf denselben Feldern, der einzige Unterschied ist ein Platz mit derselben Karte in zwei Formen. Je Karte sechs Proben: Stufe 2 Ast A und B gegen die Grundform (★1), Stufe 3 Ast A und B gegen die Grundform ★2, Ast A gegen Ast B in Stufe 2 (★1) und Stufe 3 (★2). Ergebnisse: `docs/sim/evolution-2026-12-28/` (`zusammenfassung.md`, `evolution.csv`).

| Über alle Karten | Siegquote | Ziel (Vorschlag F90) |
| --- | ---: | ---: |
| Stufe 2 gegen Grundform | 86,8 % | 75–95 % |
| Stufe 3 gegen Grundform ★2 | 97,6 % | 85–100 % |
| Ast A gegen Ast B, Stufe 2 | 48,4 % | 40–60 % |
| Ast A gegen Ast B, Stufe 3 | 48,8 % | 40–60 % |

Im Schnitt sind die Äste ausgeglichen. Von 144 Proben sind 76 im Ziel, 39 unsicher, 14 zu stark und 15 zu schwach. Die Ausreißer liegen fast alle beim **Gleichgewicht der Äste**:

- Ast A deutlich stärker: Schildknappe Stufe 3 (86 %), Kesselflicker (84 %/83 %), Klingentänzerin (84 %/94 %), Fluchweber (90 %/76 %), Bannerträger Stufe 3 (93 %), Funkenreiter Stufe 3 (78 %), Taschendieb (78 %/86 %).
- Ast B deutlich stärker (Ast A unter 40 %): Schildwall-Veteran Stufe 2 (10 %), Goblin-Plänkler Stufe 3 (11 %), Mondpriesterin Stufe 3 (14 %), Hehler (17 %/5 %), Schildknappe Stufe 2 (20 %), Meisterdieb (22 %/20 %), Erzmagier Stufe 3 (23 %), Kopfgeldjäger Stufe 3 (23 %), Ahnenpfahl Stufe 3 (26 %), Seelenhirte Stufe 2 (31 %).
- Stufen-Ausreißer: Runenmeister, Sternenruferin und Seelenhüter (Stufe 2 über 98 %) zu stark; Raubreiter, Schlachtrufer und Schattenklinge (Stufe 2 unter 63 %) zu schwach.

Mit * markierte Stufen haben Wirkungen außerhalb des Kampfes (Gold, Flüche). Die Probe misst sie nicht, ein schwächerer Wert im Kampf kann dort gewollt sein (Taschendieb B, Funkenreiter B, Fluchweber B, Hehler, Meisterdieb A). Werte angepasst werden erst in V2e2.

## Anpassung V2e2a (Startkarten, Goblins und Menschen, 2026-12-28)

Angepasst wurden nur die Ausreißer der ersten Messung unter den Startkarten und den Goblins/Menschen, über Wertzuschläge und Effektzahlen; Fähigkeiten und Schlüsselwörter sind dieselben. Die Tabellen oben zeigen schon die neuen Werte. Gemessen mit `npm run calibrate:evolution -- --repeats 200 --seed 1` (sowie `--seed 2` und `--seed 3`), Werte unten im Mittel der drei Seeds.

| Karte | Änderung | Ast A gegen B St. 2 vorher → nachher | St. 3 vorher → nachher |
| --- | --- | ---: | ---: |
| Schildknappe | A2 +2 L → +1 A/+1 L; A3 ohne +1 R; B3 +2 L → +3 L | 20 % → 43 % | 89 % → 48 % |
| Taschendieb | B2 +2 L → +1 A/+1 L; A3 +2 L → +1 L; B3 +1 A → +2 A | 77 % → 49 % | 87 % → 67 % * |
| Funkenreiter | A2 +1 L → +3 L, B2 +1 L → +3 L; A3 +2 L → +3 L, Siegschaden 2 → 1; B3 +3 L → +4 L | 56 % → 58 % | 76 % → 64 % * |
| Goblin-Plänkler | A3 +1 A → +2 A; B3 ohne +1 R | 53 % → 53 % | 10 % → 51 % |
| Kesselflicker | B2 +1 A; B3 +1 A → +2 A, Schild 2 → 3 | 85 % → 48 % | 82 % → 54 % |
| Fluchweber | A2 +2 L → +1 L; B2 +3 L → +4 L; B3 +1 A/+5 L → +2 A/+6 L | 90 % → 45 % | 76 % → 56 % |
| Kopfgeldjäger | A2 +2 L → +3 L; A3 +4 L → +6 L; B3 +3 A/+4 L → +2 A/+5 L | 55 % → 57 % | 23 % → 44 % |

\* Ast B wirkt auch außerhalb des Kampfes (Gold). Funkenreiter Stufe 3 liegt mit 64 % im 95-%-Bereich noch im Ziel („unsicher“). **Taschendieb Stufe 3 bleibt eine begründete Ausnahme**: Der Diebesfürst stiehlt beim Frontsieg 1 Gold und erhält 1 Gold (2 Gold Unterschied je Sieg), darf im Kampf also schwächer sein. Näher an 50 % kommt er mit den Leitplanken nicht: Ein Lebenspunkt weniger beim Meuchler (+2 A/+0 L) unterschreitet +55 %, ein Lebenspunkt mehr beim Diebesfürsten +125 %, und +1 A/+4 L kippt auf 31 %. Für V2e3 kommt die Ausnahme in die Liste im Werkzeug.

Stufen gegen die Grundform bleiben im Ziel (Stufe 2 81–95 %, Stufe 3 93–100 %). Über alle elf Startkarten und Goblin/Menschen-Karten (66 Proben je Seed): vorher 8 zu stark und 4–5 zu schwach, nachher **keine** bis auf die eine Ausnahme (Seed 1; Seeds 2 und 3 ohne Ausreißer). Gelernt beim Anpassen: Die Tauschprobe springt in Stufen, weil ein Lebenspunkt auf ★2 zwei Leben sind und dann ein Treffer mehr nötig ist (z. B. Kopfgeldbaron +4 L → +5 L: 23 % → 68 %); Rüstung wirkt viel stärker, als ihr Platz in der Prozentangabe vermuten lässt (sie zählt dort nicht), deshalb fiel sie bei Schildmeister und Dickschädel weg. Simulation mit Evolution (100 Partien, `--evolution --check`): 13,8 Evolutionen je Partie, Abnahme bestanden.

## Anpassung V2e2b (Zwerge und Elfen, 2026-12-28)

Angepasst wurden die Ausreißer der ersten Messung unter den Zwergen und Elfen, wieder nur über Wertzuschläge und Effektzahlen (Fähigkeiten und Schlüsselwörter gleich). Donnerbüchse und Waldläuferin waren schon im Ziel und bleiben unverändert. Die Tabelle oben zeigt die neuen Werte. Gemessen mit `npm run calibrate:evolution -- --repeats 200 --seed 1 --cards shieldwall_veteran,runesmith,thunder_gun,ranger,blade_dancer,moon_priestess` (sowie `--seed 2` und `--seed 3`), Werte im Mittel der drei Seeds.

| Karte | Änderung | Ast A gegen B St. 2 vorher → nachher | St. 3 vorher → nachher | Auffällige Stufe gegen Grundform vorher → nachher |
| --- | --- | ---: | ---: | --- |
| Schildwall-Veteran | B2 +2 A/+1 L → +1 A/+1 L; B3 +3 A → +2 A | 7 % → 51 % | 44 % → 53 % | Vergelter 98 % → 97 % |
| Runenschmied | A2 +2 L → +1 L; A3 +4 L → +3 L | 57 % → 52 % | 58 % → 54 % | Runenmeister 97 % → 94 % |
| Klingentänzerin | A2 und A3 Schild beim Kampfbeginn 3 → 2; B2 +2 A → +2 A/+2 L; B3 +2 L → +4 L | 84 % → 49 % | 95 % → 53 % | Schattenklinge 61 % → 90 % |
| Mondpriesterin | A2 +3 L → +2 L, Schild 2 → 1; B2 +2 A → +1 A, Schaden 2 → 1; B3 +3 A → +2 A | 36 % → 52 % | 15 % → 48 % | Sternenruferin 99 % → 97 % |

Über die sechs Zwergen- und Elfenkarten (36 Proben je Seed): vorher je Seed 7 Ausreißer (4 zu stark, 3 zu schwach), nachher in allen drei Seeds **keine** (10–12 „unsicher“, der Rest im Ziel). Im Schnitt: Stufe 2 gegen Grundform 91 %, Stufe 3 gegen Grundform ★2 99 %, Ast A gegen Ast B 49–52 % (Stufe 2) und 50–51 % (Stufe 3). Keine Ausnahme nötig.

Gelernt beim Anpassen: Bei der Mondpriesterin (Grundform 2 Angriff) entscheidet **ein Angriffspunkt** fast alles. Mondhüterin mit +0 A gewinnt gegen die Sternenruferin nur 16–20 %, mit +1 A 49–81 % je nach Schild und Schaden. Beide Stufe-2-Formen liegen gegen die Grundform nahe 95–97 %, weil schon +1 Angriff und ein paar Leben für eine 5-Gold-Heilerin viel ausmachen; mit der Untergrenze von +25 % (Leitplanke) geht es kaum tiefer, deshalb wurden Schild und Schaden der Stufe 2 auf 1 gesenkt. Die Klingentänzerin mit Erstschlag profitiert stark von einem Schild beim Kampfbeginn, der reine Angriffs-Ast brauchte mehr Leben (Todestänzerin jetzt +117 %, unter der Leitplanke von 125 %).

## Anpassung V2e2c (Klassen-Pool-Karten, 2026-12-28)

Angepasst wurden die Klassen-Pool-Karten, wieder nur über Wertzuschläge und Effektzahlen (Fähigkeiten und Schlüsselwörter gleich; beim Chronomanten fällt der Zuschlag „Mana-Maximum −10“ weg). Gemessen wurden alle sieben, auch der Champion der Arena (in der ersten Messung ohne Ausreißer, aber Stufe 3 knapp unter 40 %). Die Tabelle oben zeigt die neuen Werte. Gemessen mit `npm run calibrate:evolution -- --repeats 200 --seed 1 --cards banner_bearer,arena_champion,archmage,fence,master_thief,ancestor_pole,soul_shepherd` (sowie `--seed 2` und `--seed 3`), Werte im Mittel der drei Seeds.

| Karte | Änderung | Ast A gegen B St. 2 vorher → nachher | St. 3 vorher → nachher | Auffällige Stufe gegen Grundform vorher → nachher |
| --- | --- | ---: | ---: | --- |
| Bannerträger | A3 Schild 2 → 1; B2 +2 A → +2 A/+1 L; B3 +1 L → +3 L | 61 % → 57 % | 93 % → 59 % | Schlachtrufer 55 % → 79 % |
| Champion der Arena | A3 +5 L → +6 L | 43 % → 43 % | 36 % → 44 % | – |
| Erzmagier | A3 +2 A/+4 L → +3 A/+5 L; B3 ohne Mana-Maximum −10 | 49 % → 49 % | 26 % → 44 % | – |
| Hehler | A2 +1 L → +2 L; B2 +1 A/+1 L → +1 A; B3 +1 A/+2 L → +3 L | 18 % → 54 % * | 5 % → 58 % * | Bestecher 93 % → 87 % |
| Meisterdieb | A3 +4 L → +7 L; B3 +4 A → +3 A (Stufe 2 unverändert) | 22 % → 22 % * | 21 % → 38 % * | – |
| Ahnenpfahl | A2 +4 L → +7 L, Schild 2 → 3; A3 +7 L → +9 L; B3 +2 A/+6 L → +1 A/+7 L | 34 % → 46 % | 26 % → 53 % | Geisterpfahl 76 % → 79 % |
| Seelenhirte | A2 +3 L → +2 L; A3 +5 L → +6 L; B2 +2 A/+2 L → +3 L; B3 +3 A → +2 A | 37 % → 47 % | 34 % → 47 % | Seelenhüter 98 % → 97 % |

\* Ast A wirkt auch außerhalb des Kampfes (Gold).

Über die sieben Karten (42 Proben je Seed): vorher je Seed 8–10 Ausreißer (7–8 zu schwach, 1–2 zu stark), nachher in allen drei Seeds **nur noch einer**, die begründete Ausnahme unten (15–17 „unsicher“, der Rest im Ziel). Im Schnitt: Stufe 2 gegen Grundform 89–90 %, Stufe 3 gegen Grundform ★2 98–99 %, Ast A gegen Ast B 45–46 % (Stufe 2) und 47–50 % (Stufe 3).

**Meisterdieb Stufe 2 bleibt eine begründete Ausnahme** (Goldene Hand gegen Assassine 20–24 %): Die Goldene Hand erhält beim Frontsieg 1 Gold zusätzlich, darf im Kampf also schwächer sein. Näher an 50 % kommt sie mit ganzzahligen Zuschlägen nicht, weil die Probe an Treffer-Schwellen springt (Grundform 4/5): Die Assassine mit Erstschlag tötet mit 7 Angriff eine Goldene Hand mit 7 Leben vor deren erstem Schlag. Ausprobiert (A gegen B): 6/7 gegen 7/6 22 %, 6/8 gegen 7/6 65 %, 6/7 gegen 6/6 66 %, 6/6 gegen 6/6 22 %, 6/8 gegen 6/7 23 %, 6/8 gegen 7/7 18 %, 5/8 gegen 7/6 20 %, 5/9 gegen 6/6 27 %. Jede Form zwischen 40 und 60 % fehlt; eine Goldene Hand über 60 % wäre im Kampf stärker **und** brächte Gold, deshalb bleibt die alte Form. Stufe 3 (Diebeskönig 37–40 %, „unsicher“) liegt aus demselben Grund knapp unter der Mitte. Für V2e3 kommt die Ausnahme in die Liste im Werkzeug.

Gelernt beim Anpassen: Bei Karten mit 0 oder 1 Angriff (Ahnenpfahl, Hehler) entscheidet ein Angriffspunkt fast alles (Geisterpfahl mit +1 A: 34 % → 92 %; Hehler mit einem Angriffspunkt mehr in Ast A als in Ast B: 76–80 %, mit gleichem Angriff 18 % bzw. 5 %), deshalb wurde dort über Leben und Schild angepasst. Simulation mit Evolution (100 Partien, `--evolution --check`): 13,8 Evolutionen je Partie, Abnahme bestanden.

## Gesamtmessung V2e2d (alle Karten, fünf Seeds, 2026-12-29)

Nach den Anpassungen V2e2a–c wurden alle 24 Karten mit Ästen gemeinsam gemessen, mit fünf Seeds statt einem. Neu im Werkzeug ist dafür die Option `--seeds`: `npm run calibrate:evolution -- --repeats 200 --seeds 1,2,3,4,5 --out docs/sim/evolution-2026-12-29` (etwa 1 Minute). Sie schreibt je Seed eine Tabelle (`seed-<n>/`), alle Seeds addiert in `evolution.csv` und einen Vergleich der Seeds (`zusammenfassung.md`: Siegquote je Seed, zusammen, Bewertung und in welchen Seeds die Probe allein ein Ausreißer ist). Die **Vorher**-Messung ist derselbe Aufruf mit den Kartendaten vor V2e2a (Ordner `vorher/`); ihr Seed 1 stimmt genau mit der ersten Messung V2e1 überein.

| Über alle Karten | vorher (5 Seeds) | nachher (5 Seeds) | Ziel (Vorschlag F90) |
| --- | ---: | ---: | ---: |
| Stufe 2 gegen Grundform | 87,1 % | 89,5 % | 75–95 % |
| Stufe 3 gegen Grundform ★2 | 97,6 % | 98,6 % | 85–100 % |
| Ast A gegen Ast B, Stufe 2 | 49,3 % | 48,8 % | 40–60 % |
| Ast A gegen Ast B, Stufe 3 | 49,4 % | 51,2 % | 40–60 % |

| Ausreißer („zu stark“ + „zu schwach“, von 144 Proben) | Seed 1 | Seed 2 | Seed 3 | Seed 4 | Seed 5 | alle Seeds addiert |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| vorher | 29 | 30 | 28 | 27 | 28 | 39 |
| nachher | 2 | 1 | 1 | 2 | 2 | 4 |

Die Mittelwerte haben sich kaum bewegt, die Streuung der einzelnen Karten aber stark: Von 39 Ausreißern (alle Seeds addiert, 2000 Paarungen je Probe) bleiben vier. Addiert ist die Messung strenger als ein einzelner Seed, weil der 95-%-Bereich schmaler wird; deshalb tauchen dort zwei Proben auf, die in keinem oder nur einem Seed allein auffallen.

| Verbleibender Ausreißer (addiert) | vorher | nachher | Ausreißer in Seeds | Einordnung |
| --- | ---: | ---: | --- | --- |
| Meisterdieb, Goldene Hand gegen Assassine (Stufe 2) * | 22,4 % | 22,4 % | 1–5 | begründete Ausnahme (V2e2c): Gold-Ast, keine ganzzahlige Form zwischen 40 und 60 % |
| Taschendieb, Meuchler gegen Diebesfürst (Stufe 3) * | 87,4 % | 67,4 % | 1, 4 | begründete Ausnahme (V2e2a): Ast B mit Gold, darf im Kampf schwächer sein |
| Funkenreiter, Feuersturmreiter gegen Beutefürst (Stufe 3) * | 75,8 % | 65,3 % | 5 | neu als Ausreißer erkannt (V2e2a mit drei Seeds: 64 %, „unsicher“); Ast B (Beutefürst) bringt Gold, derselbe Fall wie Taschendieb Stufe 3 – Kandidat für die Ausnahmeliste |
| Seelenhirte, Seelenhüter gegen Grundform (Stufe 2) | 98,4 % | 97,2 % | – | nur addiert knapp über 95 % (95,9–98,0 %), in jedem Seed allein „unsicher“; wie Sternenruferin und Runenmeister eine Stufe 2, die mit den Leitplanken kaum tiefer geht |

\* Wirkung auch außerhalb des Kampfes (Gold); die Probe misst sie nicht.

Alle anderen 140 Proben sind addiert „ok“ (125) oder „unsicher“ (15). Ast A gegen Ast B liegt außer bei den drei Gold-Ästen oben zwischen 37 und 62 %; außerhalb von 40–60 % (alle „unsicher“, also mit dem 95-%-Bereich noch im Ziel) liegen Lehrling Stufe 3 (62,3 %), Hehler Stufe 3 (60,2 %), Rekrut Stufe 3 (39,0 %) und Meisterdieb Stufe 3 (37,1 %, Gold-Ast). Simulation mit Evolution (100 Partien, `npm run sim -- --games 100 --evolution --check`): 13,8 Evolutionen je Partie, 0 Befunde, Abnahme bestanden.

Für die Abnahme V2e3 bleibt zu entscheiden: Ausnahmeliste im Werkzeug mit Taschendieb Stufe 3, Meisterdieb Stufe 2 und (neu) Funkenreiter Stufe 3, alle drei mit Gold-Ast; Seelenhüter entweder um einen Punkt senken oder ebenfalls als Ausnahme führen. Vorschlag der Agenten: Abnahme nach der addierten Messung über fünf Seeds (strenger und weniger vom Zufall eines Seeds abhängig).

## Abnahme V2e3 (2026-12-29)

**Ergebnis: V2 abgenommen.** Die Abnahme ist jetzt Teil des Werkzeugs: `npm run calibrate:evolution -- --repeats 200 --seeds 1,2,3,4,5` prüft am Ende die Messung (bei mehreren Seeds alle addiert) und schreibt das Ergebnis als `abnahme.md` in den Ausgabeordner (Code `tools/sim/src/evolutionAcceptance.ts`, Tests „V2e3 …“). Geprüft wird:

- **Jede Einheit hat zwei Äste:** alle 24 Einheitenkarten außer Tokens haben Ast A und B, die Inhalts-Prüfung nach E-6/E-7 meldet keinen Verstoß.
- **Jede Probe im Ziel**, „unsicher“ (95-%-Bereich berührt das Ziel) oder eine **begründete Ausnahme** in derselben Richtung und nur bis zu deren Grenze (wie bei der Abnahme B0). Ausnahmen für Gold-Äste gelten nur, wenn die Probe eine Wirkung außerhalb des Kampfes hat.
- **Simulation mit Evolution:** `npm run sim -- --games 100 --evolution --check` bestanden (100 von 100 Partien beendet, 13,8 Evolutionen je Partie, 0 Befunde).

Messung: Gesamtmessung V2e2d, unverändert (die Kartendaten wurden in V2e3 nicht geändert; erneute Messung ergibt dieselbe CSV), Abnahme `docs/sim/evolution-2026-12-29/abnahme.md`. 144 Proben: 140 im Ziel oder „unsicher“, 4 begründete Ausnahmen, 0 offen.

| Ausnahme | gemessen (addiert) | Grenze | Begründung |
| --- | ---: | ---: | --- |
| Taschendieb, Meuchler gegen Diebesfürst (Stufe 3) * | 67,4 % | höchstens 70,5 % | Ast B bringt Gold, darf im Kampf schwächer sein (F90) |
| Funkenreiter, Feuersturmreiter gegen Beutefürst (Stufe 3) * | 65,3 % | höchstens 68,5 % | Ast B bringt Gold, derselbe Fall wie Taschendieb |
| Meisterdieb, Goldene Hand gegen Assassine (Stufe 2) * | 22,4 % | mindestens 19 % | Ast A bringt Gold; keine ganzzahlige Form zwischen 40 und 60 % (V2e2c) |
| Seelenhirte, Seelenhüter gegen Grundform (Stufe 2) | 97,2 % | höchstens 99 % | Zuschlag +3 ist schon die Untergrenze der E-6-Leitplanke; eine schwächere Fähigkeit kippt die Äste (siehe unten) |

\* Wirkung auch außerhalb des Kampfes (Gold); die Probe misst sie nicht.

**Seelenhüter senken?** Zwei Versuche, gemessen wie oben (Seeds 1–5 addiert, nur Seelenhirte):

| Variante | Stufe 2 A gegen Grundform | Ast A gegen Ast B, Stufe 2 |
| --- | ---: | ---: |
| heute (Angriff +1, Leben +2, Schild 2) | 97,2 % (zu stark) | 47,0 % (ok) |
| Schild 1 statt 2 | 94,2 % (unsicher) | 35,3 % (zu schwach) |
| Angriff 0, Leben +3 | 96,9 % (zu stark) | 41,3 % (unsicher) |

Weil das Gleichgewicht der Äste die Hauptfrage ist (F90), bleiben die Werte und der Seelenhüter steht als Ausnahme in der Liste. Frage dazu: F91.

## Noch offen

- Jans Überarbeitung der Äste (alle als Entwurf markiert, E-7) und Antworten auf F85–F91.
- V3: Darstellung der Evolution im 3D-Client (E-8).

Fragen dazu: `docs/FRAGEN_AN_JAN.md` (F85, F86, F87, F88, F90, F91).
