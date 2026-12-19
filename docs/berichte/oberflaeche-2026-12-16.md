# Oberfläche: Bestandsaufnahme (G1a, 2026-12-16)

Stand der Online-Partie (`docs/play/index.html`, Commit `d9e2246`) gegen die visuelle Richtung (`docs/stil/visuelle-richtung.md`). Alle Bilder wurden mit `npm run screenshots -- ordner 1` (Seed 1, Playwright, Chromium) in zwei Fenstergrößen aufgenommen: **1280 × 720** (kleinster Zielbildschirm) und **1920 × 1080**. Alle 30 Bilder liegen in `docs/berichte/bilder/oberflaeche-2026-12-16/`; unten sind die wichtigsten eingebunden.

## Kurzfassung für Jan

- **Das Spiel ist heute eine lange Webseite, kein Spielbildschirm.** Eine schmale Spalte (höchstens 900 px breit, etwa 2.500 px hoch) mit Anleitung, Knöpfen, Tabelle, Brett, Planung, Kartenliste und Entwickler-Text untereinander. Beim Start (1280 × 720) sieht man **kein Brett**, nur Text und Tabelle. Brett und Hand sind nie gleichzeitig zu sehen; für jeden Zug muss man scrollen.
- **Vom TFT-Aufbau fehlt fast alles:** Hand und Gold sind nicht unten, Gegnerinfos stehen als breite Tabelle über dem Brett statt am Rand, der Kaufbereich ist kein einblendbares Fenster, sondern ein Raster über mehrere Bildschirmhöhen.
- **Das Brett selbst ist schon brauchbar** (schräge Kamera, Arenen in Spielerfarben, erdiger Grundton), aber Beschriftungen sind in der Übersicht winzig und in der Kampfansicht abgeschnitten.
- **Ein echter Fehler:** Während die Kämpfe noch abgespielt werden, zeigen Tafel und Meldung schon das Ergebnis der Runde (Leben −3, „Runde 2: plane deinen Zug“). Die Spannung der Wiedergabe ist damit weg.
- **Vorschlag:** G1 in sieben Teilaufgaben G1b–G1h (unten); zuerst das Bildschirm-Gerüst (alles ohne Scrollen sichtbar), dann Gegnerleiste, Hand, Kaufleiste, Planungsschritte, Kampfwiedergabe und Partieende. Keine Regel- oder Datenänderung, alle bisherigen Bedienungen bleiben.

Ich brauche von dir nichts, bevor es weitergeht. Wenn dir an der Reihenfolge oder an einem Punkt etwas nicht passt, reicht ein kurzer Hinweis.

## Bilder

### Planen: Start (Schritt Ausspielen)

1280 × 720, so sieht man die Seite nach dem Laden – kein Brett im Bild:

![Start 1280 × 720](bilder/oberflaeche-2026-12-16/1280x720-01-start.jpg)

1920 × 1080: mehr als die Hälfte der Breite bleibt leer, das Brett beginnt erst unten am Rand:

![Start 1920 × 1080](bilder/oberflaeche-2026-12-16/1920x1080-01-start.jpg)

Die ganze Seite (1280 breit, auf ein Bild verkleinert anzusehen):

![Ganze Seite](bilder/oberflaeche-2026-12-16/1280x720-02-ganze-seite.jpg)

Brett (nach unten gescrollt) und darunter die Planung:

![Brett](bilder/oberflaeche-2026-12-16/1280x720-03-brett.jpg)

![Planung Ausspielen](bilder/oberflaeche-2026-12-16/1280x720-04-planen-ausspielen.jpg)

Einheitenkarte „Rekrut“ gewählt: das Brett hebt die erlaubten Felder hervor (gut erkennbar), die Hand steht aber unter dem Brett:

![Karte gewählt](bilder/oberflaeche-2026-12-16/1280x720-04b-ausspielen-karte-gewaehlt.jpg)

### Planen: Kaufen

Das Kaufangebot füllt mehrere Bildschirmhöhen; Brett und Hand sind dabei nicht zu sehen:

![Kaufen](bilder/oberflaeche-2026-12-16/1280x720-05-planen-kaufen.jpg)

### Planen: Aufstellen

Aufstellen mit Auswahllisten; die Anführer-Fähigkeit wird hier gewählt, die Kartenliste und der Entwickler-Text folgen darunter:

![Aufstellen](bilder/oberflaeche-2026-12-16/1280x720-06-planen-aufstellen.jpg)

### Kampfwiedergabe

Oben während der Wiedergabe: Tafel und Meldung zeigen bereits Runde 2 und die Lebensverluste (Fehler, siehe Schwäche 4):

![Kampf oben](bilder/oberflaeche-2026-12-16/1280x720-08-kampf-oben.jpg)

Kamera auf der laufenden Arena: Beschriftungen am Rand abgeschnitten („Bot 4 · 45“, „Mitte“), die Arena steht nicht in der Bildmitte, Leben über den Figuren sind sehr klein:

![Kampf Brett 1280](bilder/oberflaeche-2026-12-16/1280x720-09-kampf-brett.jpg)

![Kampf Brett 1920](bilder/oberflaeche-2026-12-16/1920x1080-09-kampf-brett.jpg)

Nach den Kämpfen (Erfahrung): Kamera wieder in der Übersicht, „+1 XP“ kaum lesbar:

![Nach den Kämpfen](bilder/oberflaeche-2026-12-16/1280x720-10-kampf-spaeter.jpg)

### Partieende

Ergebnis als Tafel oben (klar lesbar), das Brett spielt keine Rolle mehr:

![Partieende 1280](bilder/oberflaeche-2026-12-16/1280x720-12-partieende.jpg)

![Partieende 1920](bilder/oberflaeche-2026-12-16/1920x1080-12-partieende.jpg)

## Schwächen gegen die visuelle Richtung, nach Wirkung geordnet

| Nr. | Schwäche | Wo sichtbar | Wirkung |
| --- | --- | --- | --- |
| 1 | **Seite statt Spielbildschirm:** eine Spalte von höchstens 900 px, etwa 2.500 px hoch. Brett nicht im ersten Blick (1280 × 720), Brett und Hand nie gleichzeitig sichtbar, bei 1920 × 1080 über 50 % der Breite leer. Jeder Planungsschritt braucht Scrollen zwischen Brett und Planung. | 01, 02, 04, 04b | sehr hoch – betrifft jede Runde |
| 2 | **Hand und Gold nicht unten:** Hand als schlichte Textknöpfe („Rekrut (1)“) mitten im Planungsblock; Gold als Textzeile; keine Kartenoptik (Kosten, Typ, Werte auf einen Blick). „Planung bestätigen“ steht unter der Planung und ist oft nicht im Bild. | 04, 04c, 06 | sehr hoch |
| 3 | **Gegnerinfos als breite Tabelle über dem Brett** statt am Rand: 10 Spalten, Zellen brechen um („im / Spiel“, „Schatz- / kammer“), kleine Schrift, viel Text („0 · nächstes Halten: +2 Gold“). Spielerfarben fehlen in der Tafel; „Du“ ist dort gold, auf dem Brett aber blau – und Gold/Orange ist auf dem Brett die Farbe von Bot 4. | 01, 08 | hoch |
| 4 | **Ergebnis vor der Wiedergabe sichtbar (Fehler):** Während die Kämpfe laufen, zeigen Tafel und Meldung schon Runde 2 und die Lebensverluste; die Säulen auf dem Brett zeigen noch die alten Leben. | 08, 09 (1920) | hoch – nimmt die Spannung |
| 5 | **Kaufbereich nicht einblendbar:** Raster über mehrere Bildschirmhöhen, verdrängt Brett und Hand; keine kompakte Ansicht, Kartentext immer voll ausgeschrieben. | 05 | mittel bis hoch |
| 6 | **Planungsschritte schwach gekennzeichnet:** drei gleich aussehende Knöpfe ohne Reihenfolge oder Zähler; der goldene (primäre) Knopf oben ist „Autopilot: eine Runde“, nicht „Planung bestätigen“; „Runde auslassen“, „Autopilot“ und „Neue Partie“ stehen gleichrangig neben der Hauptaktion. | 01, 04 | mittel |
| 7 | **Entwickler-Texte im Spiel:** lange Anleitung oben (13 Zeilen mit Aufgaben-Kennungen wie „C3b“, „C4c2a“), Regel-Kennungen in Texten („R-6.4“), Zustands-Text (`#state`) als Block am Seitenende. | 01, 02, 06 | mittel |
| 8 | **Beschriftungen auf dem Brett:** in der Übersicht winzig (Einheiten-Leben „St.1 7♥“ etwa 8 px, Arenen-Namen „Bot 2 – Bot 3“), Namensschilder überdecken Felder; in der Kampfansicht abgeschnitten, Arena nicht mittig; „+1 XP“ kaum lesbar. | 03, 09, 10 | mittel |
| 9 | **Wiedergabe-Leiste unter dem Brett** mit technischer Angabe („0,1 s von 0,1 s“); bei 1280 × 720 nur nach Scrollen zusammen mit dem Brett zu sehen. | 09 | niedrig bis mittel |
| 10 | **Partieende ohne Bühne:** Ergebnis-Tafel klar, aber nur als Seitenblock; das Brett bleibt im letzten Zustand, kein Abschluss-Bild. | 12, 13 | niedrig |
| 11 | **Farbwelt und Materialien** (gehört zu G3): Grundton erdig und passend, Panels und Knöpfe aber flach und „Web-artig“; Brett ohne Licht-Stimmung, Hexfelder wie Kunststoff. | alle | niedrig für G1 (G3) |

Was schon gut ist und bleiben sollte: die schräge Kamera auf das ganze Brett, Arenen in Spielerfarben, die Hervorhebung erlaubter Felder (04b), die Kartentexte im Kaufangebot, die Ergebnis-Tafel am Partieende, Tempo- und Überspringen-Knöpfe.

## Vorschlag für die weiteren Teilaufgaben

Reihenfolge nach Wirkung; jede endet mit Bildschirmfotos (`npm run screenshots`), neu gebauter Seite (`npm run build:play`) und grünen Client-Tests. Alle bisherigen Bedienungen bleiben erhalten (bestehende Element-Kennungen bleiben, damit die Tests weiter greifen).

1. **G1b Bildschirm-Gerüst:** Brett füllt das Fenster, kein Seiten-Scrollen; feste Bereiche über dem Brett: oben eine schmale Rundenleiste (Runde, Phase, Meldung, Menü mit Seed/Neue Partie/Autopilot), rechts Platz für die Gegnerleiste, unten Platz für Hand und Gold. Anleitung und Zustands-Text in einklappbare „Hilfe“ bzw. „Details“. Abnahme: bei 1280 × 720 sind Brett, Hand, Gold, Gegnerinfos und „Planung bestätigen“ gleichzeitig ohne Scrollen sichtbar.
2. **G1c Gegnerleiste am Rand:** je Spieler eine Kachel in seiner Spielerfarbe (gleich wie auf dem Brett, auch für „Du“): Anführer und Stufe, Leben, Macht, Serie, Front-Hinweis; Einzelheiten (Mitte, Karten, Schatzkammer) beim Überfahren mit der Maus.
3. **G1d Hand und Gold unten:** Handkarten als kleine Karten (Name, Kosten, Typ, Angriff/Leben), gewählt/gesperrt klar markiert; Rundenvorrat und Schatzkammer groß daneben; „Planung bestätigen“ rechts unten, immer sichtbar und als einziger primärer Knopf.
4. **G1e Kaufleiste zum Einblenden:** Kaufangebot als einblendbare Leiste über dem Brett (öffnen/schließen), kompakte Karten mit vollem Text beim Überfahren, Basis und Königreich getrennt.
5. **G1f Planungsschritte:** Schrittleiste „1 Ausspielen · 2 Kaufen · 3 Aufstellen“ mit Zählern der geplanten Aktionen; kompakte Liste „Geplant“; Regel-Kennungen aus den Spieltexten in die Hilfe.
6. **G1g Kampfwiedergabe:** Tafel und Meldung erst nach der Wiedergabe (oder nach dem Überspringen) auf die neue Runde stellen; Wiedergabe-Leiste über dem Brett; Kamera so, dass die laufende Arena mittig und ganz im Bild ist; Beschriftungen auf dem Brett größer und ohne Abschneiden.
7. **G1h Partieende und Abschluss G1:** Ergebnis als Einblendung über dem Brett; Abschlussbericht mit Bildern vorher/nachher (Abnahme von G1).

Farben, Materialien und Licht (Schwäche 11) bleiben für G3, die Figuren für G2.

## Werkzeug

`npm run screenshots -- <ordner> [seed]` (`tools/screenshots/oberflaeche.mjs`) startet einen kleinen Webserver auf `docs/play/`, spielt eine Partie mit Seed `seed` (Standard 1) durch und speichert 15 Bilder je Fenstergröße: Start, ganze Seite, Brett, die drei Planungsschritte, Karte gewählt, Kampfwiedergabe (oben, Brett, später), Runde 2, Partieende. Es braucht Playwright mit Chromium (in der Agenten-Umgebung vorinstalliert, keine neue Abhängigkeit im Projekt) und eine gebaute Seite (`npm run build:play`). Spätere G-Teilaufgaben nutzen es für die Bildschirmfoto-Prüfung und den Vorher/Nachher-Vergleich.

## Nachtrag G1b: Bildschirm-Gerüst (2026-12-16)

Die Partie ist jetzt ein Spielbildschirm statt einer langen Seite: Das Fenster wird ganz ausgefüllt, die Seite scrollt nicht mehr.

- **Oben** eine schmale Rundenleiste: Runde und Phase, die aktuelle Meldung (einzeilig, voller Text beim Überfahren), rechts **Hilfe** (die bisherige Anleitung, eingeklappt) und **Menü** (Seed, Neue Partie, Runde auslassen, Autopilot).
- **Mitte** das Brett, so groß wie der Platz erlaubt; die Wiedergabe-Leiste liegt während der Kämpfe unten auf dem Brett.
- **Rechts** die Spielerleiste: die bisherige Tafel, je Spieler als Block statt zehn Spalten (Kacheln in Spielerfarben folgen mit G1c); darüber am Partieende das Ergebnis; darunter eingeklappt „Deine Karten“ und „Details (Zustand als Text)“.
- **Unten** die Planung (Schritte, Gold, Hand, Geplant); sie scrollt bei Bedarf innen, **„Planung bestätigen“ bleibt immer am unteren Rand sichtbar**.

Prüfung mit `npm run screenshots` (Seed 1), das jetzt zusätzlich misst, ob die Teile ganz im Fenster liegen – bei **1280 × 720 und 1920 × 1080, zu Beginn und in Runde 2: Brett, Hand, Gold, Gegnerinfos und „Planung bestätigen“ gleichzeitig sichtbar, kein Seiten-Scrollen.** Noch offen und für die nächsten Teilaufgaben vorgesehen: Spielerfarben und Überfahren-Einzelheiten (G1c), Hand als Karten (G1d), Kaufangebot als Leiste – heute scrollt es innen in der Planung (G1e), Ergebnis-Fehler während der Wiedergabe und Leiste über dem Brett (G1g), Ergebnis als Einblendung (G1h).

1280 × 720, Start (vorher: Bild 01 oben, kein Brett zu sehen):

![G1b Start 1280](bilder/oberflaeche-g1b-2026-12-16/1280x720-01-start.jpg)

1280 × 720, Einheitenkarte gewählt – Brett mit erlaubten Feldern und Hand gleichzeitig:

![G1b Karte gewählt](bilder/oberflaeche-g1b-2026-12-16/1280x720-04b-ausspielen-karte-gewaehlt.jpg)

1280 × 720, Kaufen (Angebot scrollt innen, Bestätigen bleibt sichtbar):

![G1b Kaufen](bilder/oberflaeche-g1b-2026-12-16/1280x720-05-planen-kaufen.jpg)

1280 × 720, Kampfwiedergabe (Leiste auf dem Brett; die Tafel zeigt noch vorab das Ergebnis – G1g):

![G1b Kampf](bilder/oberflaeche-g1b-2026-12-16/1280x720-08-kampf-oben.jpg)

1280 × 720, Partieende (Ergebnis rechts oben):

![G1b Partieende](bilder/oberflaeche-g1b-2026-12-16/1280x720-12-partieende.jpg)

1920 × 1080, Start:

![G1b Start 1920](bilder/oberflaeche-g1b-2026-12-16/1920x1080-01-start.jpg)

Weitere Bilder (Aufstellen, Runde 2) im selben Ordner.

## Nachtrag G1c: Gegnerleiste am Rand (2026-12-17)

Die Spielerleiste rechts besteht jetzt aus **einer Kachel je Spieler in seiner Spielerfarbe – genau wie auf dem Brett**. „Du“ ist damit blau (vorher gold in der Tafel, blau auf dem Brett; Gold ist die Farbe von Bot 4). Die Farben kommen für Brett und Leiste aus derselben Stelle (`apps/client/src/playerColors.ts`).

Jede Kachel zeigt:

- **Name** in der Spielerfarbe, rechts **Anführer und Stufe** („Ilyra · Stufe 1“);
- groß **Leben (♥) und Macht (✦)** gegen das Siegziel, mit der Änderung der letzten Runde in Klammern („42♥ (−3)  ✦ 0/7“);
- **Serie** mit dem Bonusgold je Runde;
- **Front-Hinweis** aus deiner Sicht: auf deiner Kachel deine beiden Gegner („Fronten: links Bot 4 · rechts Bot 2“), auf den anderen „an deiner linken Front“, „an deiner rechten Front“, „an deinen beiden Fronten“ (zwei Spieler übrig) oder „nicht an deiner Front“; ausgeschiedene Spieler „raus“, am Partieende die Platzierung.

**Beim Überfahren mit der Maus** (oder mit der Tab-Taste) klappt die Kachel die Einzelheiten auf: Ast, Mitte (Halteserie und was das nächste Halten bringt), Schatzkammer, Karten (Deck · Hand · Ablage), Fronten und Status. Die Einzelheiten klappen in der Kachel auf statt daneben zu schweben, weil ein schwebendes Feld vom Scrollbereich der Leiste abgeschnitten würde. Ausgeschiedene Spieler sind blass und grau.

Prüfung mit `npm run screenshots` (Seed 1): bei 1280 × 720 und 1920 × 1080, zu Beginn und in Runde 2, sind Brett, Hand, Gold, Gegnerinfos und „Planung bestätigen“ weiter gleichzeitig ohne Scrollen sichtbar. Keine Regel- oder Datenänderung.

1280 × 720, Runde 2 (vorher: Tafel als Textblöcke ohne Farben, siehe G1b):

![G1c Runde 2](bilder/oberflaeche-g1c-2026-12-17/1280x720-11-runde-2-oben.jpg)

1280 × 720, Maus auf der Kachel von Bot 2 – Einzelheiten aufgeklappt:

![G1c Überfahren 1280](bilder/oberflaeche-g1c-2026-12-17/1280x720-ueberfahren.jpg)

1920 × 1080, Maus auf der Kachel von Bot 2:

![G1c Überfahren 1920](bilder/oberflaeche-g1c-2026-12-17/1920x1080-ueberfahren.jpg)

1280 × 720, Partieende (ausgeschiedene Spieler blass, Platzierung in der Kachel):

![G1c Partieende](bilder/oberflaeche-g1c-2026-12-17/1280x720-12-partieende.jpg)

## Nachtrag G1d: Hand und Gold unten (2026-12-17)

Am unteren Rand der Planung steht jetzt eine **feste Leiste, die nie wegscrollt**: links die Hand, in der Mitte groß das Gold, rechts „Planung bestätigen“. Darüber steht wie bisher der Inhalt des gewählten Schritts (Ausspielen, Kaufen, Aufstellen); nur dieser Teil scrollt, wenn er länger ist.

- **Handkarten als kleine Karten:** Name, Kosten als goldene Münze oben rechts, Typ („Einheit“, „Zauber (vor dem Kampf)“ …) und bei Einheiten Angriff ⚔ und Leben ♥. Der volle Kartentext steht beim Überfahren und – wie bisher – sichtbar über der Leiste, sobald eine Karte gewählt ist.
- **Gewählt** ist klar zu sehen: goldener Rahmen, getönter Hintergrund, die Karte hebt sich leicht an. **Gesperrt** sind Karten mit gestricheltem Rahmen, blass und mit Grund in Rot: „Gold reicht nicht“ (Rundenvorrat und Schatzkammer zusammen zu wenig, keine alternativen Kosten), „wird automatisch ausgespielt“ (Ressourcen, R-6.4), „nicht ausspielbar“ (Flüche). Alles Weitere prüft die Engine wie bisher beim Planen.
- **Die Hand ist in jedem Schritt sichtbar.** Ein Klick auf eine Handkarte im Schritt Kaufen oder Aufstellen wechselt zu Ausspielen und wählt die Karte; danach geht es wie bisher weiter (Einheit: hervorgehobenes Feld auf dem Brett anklicken oder unten den Ort wählen; Zauber: Ziel wählen). Erneuter Klick hebt die Wahl auf.
- **Gold groß daneben:** Rundenvorrat und Schatzkammer als große Zahlen (die Entnahme aus der Schatzkammer bleibt oben im Schritt).
- **„Planung bestätigen“ rechts unten**, größer, und jetzt **der einzige goldene (primäre) Knopf** während der Planung: der aktuelle Schritt ist nur noch gold umrandet, der Autopilot im Menü ist ein normaler Knopf. Am Partieende bleibt „Neue Partie“ hervorgehoben.

Prüfung mit `npm run screenshots` (Seed 1): bei 1280 × 720 und 1920 × 1080, zu Beginn und in Runde 2, sind Brett, Hand, Gold, Gegnerinfos und „Planung bestätigen“ gleichzeitig ohne Scrollen sichtbar. Keine Regel- oder Datenänderung.

1280 × 720, Ausspielen mit gewählter Karte (Rekrut gold umrandet, Kartentext darüber):

![G1d Karte gewählt](bilder/oberflaeche-g1d-2026-12-17/1280x720-04b-ausspielen-karte-gewaehlt.jpg)

1280 × 720, Schritt Kaufen – die Hand bleibt unten sichtbar:

![G1d Kaufen](bilder/oberflaeche-g1d-2026-12-17/1280x720-05-planen-kaufen.jpg)

1280 × 720, Runde 2:

![G1d Runde 2 1280](bilder/oberflaeche-g1d-2026-12-17/1280x720-11-runde-2-oben.jpg)

1920 × 1080, Runde 2 (Rundenvorrat 3, Schatzkammer 6):

![G1d Runde 2 1920](bilder/oberflaeche-g1d-2026-12-17/1920x1080-11-runde-2-oben.jpg)

## Nachtrag G1e: Kaufleiste zum Einblenden (2026-12-17)

Das Kaufangebot steht nicht mehr unten in der Planung, sondern als **Leiste oben über dem Brett**, die sich ein- und ausblenden lässt.

- **Öffnen:** Schritt „Kaufen“ wählen (oder im Schritt Kaufen „Kaufleiste öffnen“). **Schließen:** „✕ Schließen“ oben rechts in der Leiste, „Kaufleiste schließen“ in der Planung, die Taste Esc oder ein Wechsel zu Ausspielen/Aufstellen (auch ein Klick auf eine Handkarte). Der Knopf in der Planung nennt die Zahl der geplanten Käufe, z. B. „Kaufleiste öffnen (2 gekauft)“.
- **Getrennte Abschnitte:** Basis, Königreich und Klassen-Pool (mit Name der Klasse) je mit eigener Überschrift.
- **Kompakte Karten** wie die Handkarten: Name, Kosten als goldene Münze, Typ (bei Einheiten mit ⚔/♥), Stapelstand zu Rundenbeginn und „gekauft N“. Gesperrte Karten sind gestrichelt und blass mit kurzem Grund („Gold reicht nicht“, „Stapel leer“, „Stapel ausgeschöpft“).
- **Voller Kartentext beim Überfahren** (oder mit der Tab-Taste): in der Infozeile unten in der Leiste und als Tooltip, mit Kosten, Regeltext, bereits gekauften Kopien und – bei Sperre – dem vollen Grund mit Regel-Kennung (R-11.3, R-11.4).
- Oben in der Leiste stehen Rundenvorrat und Schatzkammer; Gold und Hand unten bleiben sichtbar. Ein Klick auf eine Karte plant den Kauf wie bisher (die Engine entscheidet, ob er möglich ist).

Prüfung mit `npm run screenshots` (Seed 1): bei 1280 × 720 und 1920 × 1080 auch mit offener Kaufleiste Brett, Hand, Gold, Gegnerinfos und „Planung bestätigen“ ohne Seiten-Scrollen sichtbar. Bei 1280 × 720 passen Basis und die erste Reihe des Königreichs in die Leiste, der Rest scrollt innen. Keine Regel- oder Datenänderung.

1280 × 720, Kaufleiste offen, Maus auf „Läutern“ (voller Text unten in der Leiste):

![G1e offen 1280](bilder/oberflaeche-g1e-2026-12-17/1280x720-05a-kaufleiste-offen-ueberfahren.jpg)

1280 × 720, Kaufleiste geschlossen (Schritt Kaufen, Knopf „Kaufleiste öffnen“):

![G1e geschlossen 1280](bilder/oberflaeche-g1e-2026-12-17/1280x720-05b-kaufleiste-geschlossen.jpg)

1920 × 1080, offen und geschlossen:

![G1e offen 1920](bilder/oberflaeche-g1e-2026-12-17/1920x1080-05a-kaufleiste-offen-ueberfahren.jpg)

![G1e geschlossen 1920](bilder/oberflaeche-g1e-2026-12-17/1920x1080-05b-kaufleiste-geschlossen.jpg)

## Nachtrag G1f: Planungsschritte (2026-12-18)

Die drei Schritte der Planung sind jetzt klar als Abfolge zu erkennen, und was geplant ist, steht kompakt darunter.

- **Schrittleiste „1 Ausspielen · 2 Kaufen · 3 Aufstellen“:** die Schritte als zusammenhängende Leiste mit Nummer in einem Kreis (Reihenfolge der Ausführung, R-5) und einem **Zähler der geplanten Aktionen** je Schritt (gold, sobald dort etwas geplant ist; rot, wenn eine Aktion abgelehnt würde). Der aktuelle Schritt ist gold umrandet. Wechseln bleibt jederzeit frei bis zum Bestätigen. Beim Überfahren: „Schritt 2 von 3: Kaufen – 2 Aktionen geplant“.
- **Kompakte Liste „Geplant“:** je Schritt eine Zeile („1 Ausspielen“, „2 Kaufen“ …) mit kleinen Einträgen; gleiche Aktionen sind zusammengefasst („Silber kaufen ×2“), × entfernt eine davon. Abgelehnte Aktionen stehen gestrichelt mit Grund.
- **Regel-Kennungen aus den Spieltexten in die Hilfe:** Meldungen, Sperrgründe, Tooltips der Karten und Kaufleiste sowie das Ergebnis am Partieende nennen keine Kennungen wie „(R-6.4)“ mehr. Die Hilfe hat dafür einen Abschnitt **„Regeln zum Nachschlagen“** mit jeder Kennung, die im Spiel vorkommt, und einer kurzen Erklärung (Zahlen aus `config.json`, z. B. Machtsieg bei 7). Der Hilfetext nennt auch keine Aufgaben-Kennungen („C3b“, „G1e“) mehr.

Prüfung mit `npm run screenshots` (Seed 1, jetzt mit den neuen Bildern 04d, 05c und 11b): bei 1280 × 720 und 1920 × 1080 weiter Brett, Hand, Gold, Gegnerinfos und „Planung bestätigen“ ohne Seiten-Scrollen sichtbar. Keine Regel- oder Datenänderung.

1280 × 720, Schritt 1 Ausspielen, eine Einheit geplant (Zähler 1, Eintrag in „Geplant“):

![G1f Ausspielen 1280](bilder/oberflaeche-g1f-2026-12-18/1280x720-04d-ausspielen-geplant.jpg)

1280 × 720, Schritt 2 Kaufen mit offener Kaufleiste, eine Karte gekauft:

![G1f Kaufen 1280](bilder/oberflaeche-g1f-2026-12-18/1280x720-05c-kaufleiste-gekauft.jpg)

1280 × 720, Schritt 3 Aufstellen:

![G1f Aufstellen 1280](bilder/oberflaeche-g1f-2026-12-18/1280x720-06-planen-aufstellen.jpg)

1920 × 1080, Schritt 3 Aufstellen mit „Geplant“ aus zwei Schritten:

![G1f Aufstellen 1920](bilder/oberflaeche-g1f-2026-12-18/1920x1080-06-planen-aufstellen.jpg)

Hilfe mit „Regeln zum Nachschlagen“ (1280 × 720, nach unten gescrollt):

![G1f Hilfe 1280](bilder/oberflaeche-g1f-2026-12-18/1280x720-11b-hilfe-regeln.jpg)

## Nachtrag G1g1: Ergebnis erst nach der Wiedergabe (2026-12-18)

G1g ist in zwei Teile geteilt: **G1g1** (dieser Nachtrag) behebt Schwäche 4, **G1g2** folgt mit Kamera, Beschriftungen auf dem Brett und der Angabe in der Wiedergabe-Leiste (Schwächen 8 und 9).

- **Kein Ergebnis mehr vor dem Ende der Wiedergabe:** Solange die Kämpfe einer Runde abgespielt werden, zeigen Rundenleiste, Spielerkacheln (Leben, Macht, Serie), „Deine Karten“, der Zustands-Text und die Ergebnis-Tafel am Partieende noch den Stand **vor** der Runde. Die Meldung oben lautet „Runde 1: Die Kämpfe werden abgespielt …“. Erst wenn die Wiedergabe endet – oder mit „Alle überspringen“ abgebrochen wird – springt alles auf die neue Runde, mit den Änderungen in Klammern und der Notiz der Runde (z. B. gekaufte Karten). Am Partieende erscheint das Ergebnis also erst nach dem letzten Kampf.
- **Wiedergabe-Leiste:** liegt seit G1b schon unten über dem Brett (Tempo, „Kampf überspringen“, „Alle überspringen“); unverändert.
- Die Planung der nächsten Runde bleibt unten wie bisher sofort bedienbar. Keine Regel- oder Datenänderung.

Test: `apps/client/src/replayHold.test.ts` („G1g1: kein Ergebnis vor Ende der Wiedergabe …“ spielt eine ganze Partie mit Autopilot und prüft nach jeder Runde, dass Tafel, Zustands-Text und Spielende bis zum Ende der Wiedergabe auf dem alten Stand bleiben).

Während der Wiedergabe von Runde 1 (1280 × 720): Tafel „Runde 1“, alle Leben noch 45, Meldung „Die Kämpfe werden abgespielt“:

![G1g1 Wiedergabe 1280](bilder/oberflaeche-g1g1-2026-12-18/1280x720-08-kampf-oben.jpg)

Nach der Wiedergabe (1280 × 720): Runde 2, Lebensverluste in Klammern:

![G1g1 Runde 2 1280](bilder/oberflaeche-g1g1-2026-12-18/1280x720-11-runde-2-oben.jpg)

Dasselbe bei 1920 × 1080:

![G1g1 Wiedergabe 1920](bilder/oberflaeche-g1g1-2026-12-18/1920x1080-08-kampf-oben.jpg)

![G1g1 Runde 2 1920](bilder/oberflaeche-g1g1-2026-12-18/1920x1080-11-runde-2-oben.jpg)

Partieende nach der letzten Wiedergabe (1280 × 720):

![G1g1 Partieende 1280](bilder/oberflaeche-g1g1-2026-12-18/1280x720-12-partieende.jpg)

## Nachtrag G1g2: Kamera und Beschriftungen in der Wiedergabe (2026-12-18)

Behebt die Schwächen 8 (Beschriftungen auf dem Brett) und 9 (Wiedergabe-Leiste); damit ist G1g erledigt.

- **Kamera auf die laufende Arena:** Der Abstand wird jetzt aus der Größe der Arena (samt Figuren), dem Blickwinkel und der Größe des Bretts berechnet (`apps/client/src/boardFraming.ts`). Die Arena steht ganz und mittig im **sichtbaren** Teil des Bretts, also über der Wiedergabe-Leiste – bei 1280 × 720 genauso wie bei 1920 × 1080. Auch die Gesamtansicht zwischen den Kämpfen rückt über die Leiste, statt unten von ihr verdeckt zu werden.
- **Keine abgeschnittenen Namensschilder mehr:** Während die Kamera auf einer Arena steht, sind die Schilder der Arenen („Mitte“, „Bot 2 – Bot 3“) und der Sitze („Bot 4 · 45♥“) ausgeblendet – sie ragten vorher halb ins Bild. Welche Arena läuft, steht in der Leiste.
- **Größere Beschriftungen:** Einheiten-Leben über den Figuren, Treffer- und Erfahrungs-Texte („−4“, „+1 XP“) und die Namensschilder wachsen jetzt nach ihrem eigenen Abstand zur Kamera und der Höhe des Bretts mit, sodass sie auf dem Bildschirm eine Mindesthöhe haben (Schilder über Figuren 20 Bildpunkte, Treffer-Texte 24, Namensschilder 22; vorher etwa 8). Nahe und ferne Schilder sind dadurch etwa gleich groß. Schilder über den Figuren wachsen nach oben und verdecken die Figur nicht.
- **Wiedergabe-Leiste ohne Sekunden:** statt „Kampf 1 von 1: Bot 3 – Bot 4 · 0,1 s von 0,1 s“ steht dort „Kampf 1 von 1: Bot 3 – Bot 4“, nach dem letzten Schlag „· entschieden“. Den Fortschritt der ganzen Runde zeigt ein goldener Balken an der Oberkante der Leiste (beim Überfahren „Runde zu 40 % abgespielt“). Die Leiste ist einzeilig und dadurch niedriger.

Keine Regel- oder Datenänderung. Tests: `apps/client/src/boardFraming.test.ts` (7 Tests „G1g2: …“: mit einer echten Babylon-Kamera wird für jede Arena und drei Brettgrößen geprüft, dass alle Feldecken und Figurenspitzen im sichtbaren Teil über der Leiste liegen, die Arena mittig steht und mehr als die Hälfte des Bilds füllt; Mindestgröße der Schilder), dazu „G1g2“-Tests für Leistentext, Fortschritt und Kamerafahrt in `roundAnimation.test.ts` und `cameraGlide.test.ts`. `npm run screenshots` spielt die Wiedergabe für das Kampfbild jetzt mit 0,5× ab, damit die Kamera im kurzen ersten Kampf ankommt.

Kampf in der Arena (1280 × 720): Arena mittig über der Leiste, Leben und Treffer lesbar, keine halben Schilder am Rand:

![G1g2 Kampf 1280](bilder/oberflaeche-g1g2-2026-12-18/1280x720-09-kampf-brett.jpg)

Dasselbe bei 1920 × 1080:

![G1g2 Kampf 1920](bilder/oberflaeche-g1g2-2026-12-18/1920x1080-09-kampf-brett.jpg)

Gesamtansicht während der Wiedergabe (Wirkungen vor den Kämpfen, 1280 × 720) – das Brett steht über der Leiste, der Balken zeigt den Fortschritt:

![G1g2 Übersicht 1280](bilder/oberflaeche-g1g2-2026-12-18/1280x720-08-kampf-oben.jpg)

Nach den Kämpfen (Durchbruch, „−2 Leben“ an der Säule, 1280 × 720):

![G1g2 Nach den Kämpfen 1280](bilder/oberflaeche-g1g2-2026-12-18/1280x720-10-kampf-spaeter.jpg)

Planung in Runde 2 – Gesamtansicht mit größeren Schildern (1280 × 720 und 1920 × 1080):

![G1g2 Runde 2 1280](bilder/oberflaeche-g1g2-2026-12-18/1280x720-11-runde-2-oben.jpg)

![G1g2 Runde 2 1920](bilder/oberflaeche-g1g2-2026-12-18/1920x1080-11-runde-2-oben.jpg)

## Nachtrag G1h (2026-12-19): Partieende als Einblendung – Abschluss G1

### Was neu ist

- **Ergebnis über dem Brett:** Nach der Wiedergabe des letzten Kampfs (G1g1) erscheint mitten über dem abgedunkelten Brett eine Ergebnis-Karte: groß „Du gewinnst!“ (bzw. „Bot 3 gewinnt.“, geteilter Sieg), darunter die eigene Platzierung („Du belegst Platz 1.“ oder „Du bist in Runde 6 ausgeschieden (Platz 4).“), die Siegart und die Platzierungstafel mit Medaillenpunkten für Platz 1–3. Bei einer Niederlage ist der Rahmen nicht gold.
- **Zwei Knöpfe:** „Neue Partie (Seed N+1)“ startet sofort die nächste Partie (mit dem nächsten Seed, damit nicht dieselbe Partie wiederkommt; „Neue Partie“ im Menü mit frei wählbarem Seed bleibt). „Brett ansehen“ (oder Esc) schließt die Karte, das Brett im Endzustand bleibt sichtbar; oben rechts steht dann „Ergebnis anzeigen“ zum Wiederöffnen.
- Die Spielerleiste rechts enthält kein Ergebnis mehr; dort stehen am Ende weiter die Kacheln mit Platzierung (G1c).
- Neues reines Modul `apps/client/src/resultOverlay.ts`, Tests in `resultOverlay.test.ts` (6 Tests „G1h: …“ bzw. mit R-13.2–R-13.5). Keine Regel- oder Datenänderung.

1280 × 720, Partieende (Seed 1):

![G1h Partieende 1280](bilder/oberflaeche-g1h-2026-12-19/1280x720-12-partieende.jpg)

1920 × 1080:

![G1h Partieende 1920](bilder/oberflaeche-g1h-2026-12-19/1920x1080-12-partieende.jpg)

Nach „Brett ansehen“ (1280 × 720):

![G1h Brett am Ende 1280](bilder/oberflaeche-g1h-2026-12-19/1280x720-12b-partieende-brett.jpg)

## Abschlussbericht G1: vorher und nachher

Alle Bilder mit `npm run screenshots -- ordner 1` (Seed 1). Vorher = Bestandsaufnahme G1a (`bilder/oberflaeche-2026-12-16/`), nachher = Stand nach G1h (`bilder/oberflaeche-g1h-2026-12-19/`, 28 Bilder).

### Die elf Schwächen aus G1a

| Nr. | Schwäche (G1a) | Behoben mit | Stand jetzt |
| --- | --- | --- | --- |
| 1 | Seite statt Spielbildschirm | G1b | Ein Bildschirm ohne Seiten-Scrollen: Rundenleiste oben, Brett in der Mitte, Spielerleiste rechts, Planung unten; bei 1280 × 720 und 1920 × 1080 sind Brett, Hand, Gold, Gegner und „Planung bestätigen“ gleichzeitig sichtbar. |
| 2 | Hand und Gold nicht unten | G1d | Feste Leiste unten mit Handkarten als kleine Karten (Kosten, Typ, ⚔/♥), Rundenvorrat und Schatzkammer groß, „Planung bestätigen“ rechts als einziger goldener Knopf. |
| 3 | Gegnerinfos als Tabelle über dem Brett | G1c | Kacheln in Spielerfarben am rechten Rand („Du“ blau wie auf dem Brett), Front-Hinweis, Einzelheiten beim Überfahren. |
| 4 | Ergebnis vor der Wiedergabe sichtbar (Fehler) | G1g1 | Leiste, Kacheln, Meldung und Ergebnis zeigen bis zum Ende der Wiedergabe den Stand vor der Runde. |
| 5 | Kaufbereich nicht einblendbar | G1e | Kaufleiste blendet sich über dem Brett ein und aus (Esc), kompakte Karten, voller Text beim Überfahren. |
| 6 | Planungsschritte schwach gekennzeichnet | G1f, G1d | Nummerierte Schritte mit Zählern, kompakte Liste „Geplant“; Autopilot und „Runde auslassen“ im Menü. |
| 7 | Entwickler-Texte im Spiel | G1b, G1f | Anleitung unter „Hilfe“, Zustands-Text eingeklappt unter „Details“, Regel-Kennungen nur noch in „Regeln zum Nachschlagen“. |
| 8 | Beschriftungen auf dem Brett zu klein/abgeschnitten | G1g2 | Schilder mit Mindestgröße, keine halben Schilder am Rand, Kamera zeigt die laufende Arena ganz. |
| 9 | Wiedergabe-Leiste unter dem Brett, technische Angabe | G1b, G1g2 | Leiste über dem Brett, „Kampf 1 von 2: Mitte“ mit Fortschrittsbalken. |
| 10 | Partieende ohne Bühne | G1h | Ergebnis-Karte über dem Brett mit „Neue Partie“ und „Brett ansehen“. |
| 11 | Farbwelt und Materialien | – (G3) | Unverändert, gehört zu G3. |

**Abnahme G1:** Schwächen 1–10 sind behoben; 11 ist wie geplant G3 zugeordnet. Bei beiden Zielgrößen ist jede Phase ohne Seiten-Scrollen bedienbar. Keine Regel- oder Datenänderung in ganz G1.

### Bilder im Vergleich (1280 × 720)

Start der Partie – vorher:

![Vorher Start](bilder/oberflaeche-2026-12-16/1280x720-01-start.jpg)

nachher:

![Nachher Start](bilder/oberflaeche-g1h-2026-12-19/1280x720-01-start.jpg)

Ausspielen mit gewählter Karte – vorher:

![Vorher Ausspielen](bilder/oberflaeche-2026-12-16/1280x720-04b-ausspielen-karte-gewaehlt.jpg)

nachher:

![Nachher Ausspielen](bilder/oberflaeche-g1h-2026-12-19/1280x720-04b-ausspielen-karte-gewaehlt.jpg)

Kaufen – vorher:

![Vorher Kaufen](bilder/oberflaeche-2026-12-16/1280x720-05-planen-kaufen.jpg)

nachher (Kaufleiste offen):

![Nachher Kaufen](bilder/oberflaeche-g1h-2026-12-19/1280x720-05a-kaufleiste-offen-ueberfahren.jpg)

Kampfwiedergabe – vorher:

![Vorher Kampf](bilder/oberflaeche-2026-12-16/1280x720-09-kampf-brett.jpg)

nachher:

![Nachher Kampf](bilder/oberflaeche-g1h-2026-12-19/1280x720-09-kampf-brett.jpg)

Partieende – vorher:

![Vorher Partieende](bilder/oberflaeche-2026-12-16/1280x720-12-partieende.jpg)

nachher:

![Nachher Partieende](bilder/oberflaeche-g1h-2026-12-19/1280x720-12-partieende.jpg)

Dieselben Bilder bei 1920 × 1080 liegen in beiden Ordnern mit dem Vorsatz `1920x1080-`.
