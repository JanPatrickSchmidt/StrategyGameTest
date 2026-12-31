# Evolution im Browser-Spiel – Abnahme V3 (2026-12-31)

Bericht für Jan zur Abnahme von Meilenstein-Aufgabe **V3 Evolution: Darstellung** (Regel E-8, Teilaufgaben V3a–V3c, Abnahme V3d).

## Kurzfassung

1. **Abnahme bestanden.** In einer echten Partie gegen die Bots (`?evolution=an`, Seed 1) ist die Evolution vollständig zu sehen und zu bedienen: Bots entwickeln Einheiten in der Wiedergabe (ab Runde 4), am Rundenende glitzert eine bereite eigene Evolution und die Meldung nennt sie (Runde 5), im Schritt Ausspielen stehen beide Äste nebeneinander und ein Klick wählt (Runde 6), danach entwickelt sich die eigene Einheit in der Wiedergabe sichtbar in ihre neue Form (Heiligenschein für Ast B), und das Schild zeigt „St.2B“.
2. **Bildrate unverändert.** Mit Evolution läuft die Seite so schnell wie der Stand vor V3 (Unterschiede im Rauschen der Messung). Nur während einer Evolutionsgruppe werden die Schatten öfter neu gezeichnet, weil die Figur anschwillt – das ist gewollt und kurz.
3. **Hilfe überarbeitet.** Die Hilfe ist jetzt in Abschnitte gegliedert (Brett, Planen, Kampfwiedergabe, Evolution). Die Beschreibung der Wiedergabe war seit G4 veraltet („Fähigkeiten blitzen golden“, „besiegte blenden aus“) und beschreibt jetzt Hiebspur, Glut-Geschoss, Funken, Tintenschlieren und Asche. Der neue Abschnitt Evolution erklärt XP, Stufen, Astwahl, Schild und Animation.
4. **Befunde (nicht abnahmekritisch), als Nacharbeit V3e im Backlog:** (a) Der Text „Evolution: Name“ über der Figur ist in der Wiedergabe sehr klein, deutlich kleiner als Schadenszahlen. (b) Beim Planen zeigt die eigene Figur mit bereiter Evolution schon die Vorschau von Ast A („St.2A“) statt „Evo↑“, weil die Vorschau die Regel „ohne Wahl gilt Ast A“ vorwegnimmt; bei den Bots steht korrekt „Evo↑“. (c) Bei 1280 × 720 schiebt der Kasten der Astwahl die Schrittleiste aus dem sichtbaren Bereich der Planung (der Bereich scrollt, alles bleibt bedienbar). **Alle drei behoben mit V3e** (Abschnitt „Nacharbeit V3e“ am Ende).
5. **Eine neue Frage (F92):** E-8 verlangt die Astwahl „als eigenen Dialog“. Umgesetzt ist sie als goldener Kasten im Schritt Ausspielen (kein Fenster über dem Spiel). Bis zu deiner Antwort bleibt es beim Kasten.

## Ablauf der Prüfung

Neues Werkzeug `npm run screenshots:evolution -- ordner` (`tools/screenshots/evolution.mjs`, Playwright). Es spielt mit dem Autopiloten, hält bei jeder Wiedergabe die Uhr der Seite an (Playwright-Uhr) und lässt sie in festen Schritten laufen. So zeigt jedes Bild einen bestimmten Augenblick der Animation, obwohl die Agenten-Umgebung ohne Grafikkarte nur wenige Bilder je Sekunde zeichnet. Das Werkzeug meldet einen Fehler (Exit-Code 1), wenn ein Schritt nicht erreicht wird oder die Seite Fehler meldet. Ergebnis bei Seed 1 (1920 × 1080 und 1280 × 720): alle Schritte erreicht, keine Seitenfehler.

Zusätzlich:
- Vitest: 4 neue Tests „V3d: …“ in `apps/client/src/evolutionAcceptance.test.ts` spielen dieselbe Partie ohne Browser (Bot-Evolution in der Wiedergabe, Meldung und Angebot beider Äste, Wahl von Ast B mit Schild „St.2B“, Hilfe-Text).
- `npm run ueberspringen -- --runden 10 --evolution`: Tempo und Überspringen mit Evolution, keine Reste, keine Seitenfehler.

## Bilder

Alle Bilder in `bilder/evolution-v3d-2026-12-31/` (Software-Darstellung der Agenten-Umgebung, Seed 1).

**Schalter im Menü** – Haken „Evolution“ (oder `?evolution=an` in der Adresse):

![Menü](bilder/evolution-v3d-2026-12-31/1920x1080-01-menue-evolution.jpg)

**Evolution eines Bots in der Wiedergabe (Runde 4, „Evolution: Vorkämpfer (Bot 2)“)** – sechs Augenblicke im Abstand von 0,25 s Spielzeit bei Tempo 0,5×: goldenes Licht sammelt sich, die Figur schwillt an, wechselt die Form (Zackenkrone, Ast A), das Licht stiebt auseinander:

![Ausschnitt Bot-Evolution](bilder/evolution-v3d-2026-12-31/ausschnitt-evolution-bot.jpg)

Ganze Seite, Anfang und Mitte der Gruppe:

![Bot-Evolution Anfang](bilder/evolution-v3d-2026-12-31/1920x1080-02-evolution-bot-r4-01.jpg)
![Bot-Evolution Mitte](bilder/evolution-v3d-2026-12-31/1920x1080-02-evolution-bot-r4-03.jpg)

**Bereite Evolution am Rundenende (Runde 5, „Evolution bereit: 1 Einheit (Du)“)** – kleines Glitzern an der Figur:

![Evolution bereit](bilder/evolution-v3d-2026-12-31/1920x1080-02b-evolution-bereit-r5-02.jpg)

**Meldung und Astwahl (Runde 6)** – oben „Evolution bereit: Schildknappe (Stufe 2) – Ast wählen im Schritt Ausspielen.“, unten der goldene Kasten mit beiden Ästen (Schildträger mit Unverwundbar, Bannerknappe mit Angriffsbonus für Nachbarn):

![Astwahl](bilder/evolution-v3d-2026-12-31/1920x1080-04-astwahl.jpg)

Nach dem Klick auf Ast B (hervorgehoben, Meldung „Schildknappe entwickelt sich zu Bannerknappe.“, Vorschau auf dem Brett „St.2B“):

![Ast B gewählt](bilder/evolution-v3d-2026-12-31/1920x1080-05-astwahl-ast-b.jpg)

Dasselbe bei 1280 × 720 (die Planung scrollt, Befund c):

![Astwahl 1280](bilder/evolution-v3d-2026-12-31/1280x720-04-astwahl.jpg)
![Ast B gewählt 1280](bilder/evolution-v3d-2026-12-31/1280x720-05-astwahl-ast-b.jpg)

**Eigene Evolution in der Wiedergabe (Runde 6, „Evolution: Bannerknappe (Du)“)** – am Ende steht die Figur mit schwebendem Heiligenschein (Ast B) da:

![Ausschnitt eigene Evolution](bilder/evolution-v3d-2026-12-31/ausschnitt-evolution-eigen.jpg)

**Brett in Runde 10** – eigene Arenen und Gesamtansicht mit mehreren entwickelten Figuren („St.2A“, „St.2B“) und bereiten Evolutionen der Bots („Evo↑“):

![Brett eigene Arenen](bilder/evolution-v3d-2026-12-31/1920x1080-07-brett-eigene-arenen-r10.jpg)
![Brett Gesamtansicht](bilder/evolution-v3d-2026-12-31/1920x1080-08-brett-gesamtansicht-r10.jpg)

**Hilfe, Abschnitt Evolution:**

![Hilfe](bilder/evolution-v3d-2026-12-31/1920x1080-10-hilfe-evolution.jpg)

## Bildrate vorher und nachher

`npm run bildrate -- --runde 7` (Agenten-Umgebung ohne Grafikkarte, Software-Darstellung, Seed 1, je 4 s, Wiedergabe bei 0,5×). „Vorher“ ist die gebaute Seite vor V3a (Commit `fbaee7f`, mit der neuen Option `--seite` gemessen), „nachher“ der heutige Stand ohne und mit `--evolution`. CSVs in `bilder/evolution-v3d-2026-12-31/bildrate-*.csv`. Verglichen wird nur innerhalb dieser Sitzung.

| Messung (Bilder/s) | 1280 × 720 vorher | nachher, Evolution aus | nachher, Evolution an | 1920 × 1080 vorher | nachher, Evolution an |
| --- | --- | --- | --- | --- | --- |
| Runde 1 Planen (eigene Arenen) | 14,2 | 13,1 | 13,4 | 6,1 | 6,1 |
| Runde 1 Planen (Gesamtansicht) | 16,8 | 14,9 | 15,5 | 7,2 | 7,2 |
| Runde 1 Wiedergabe | 17,6 | 18,2 | 18,0 | 8,3 | 8,0 |
| Runde 7 Planen (eigene Arenen) | 9,2 | 10,0 | 9,8 | 5,3 | 5,3 |
| Runde 7 Planen (Gesamtansicht) | 11,7 | 12,6 | 12,2 | 6,2 | 7,0 |
| Runde 7 Wiedergabe | 11,9 | 13,0 | 11,6 | 6,4 | 7,0 |

**Befund:** Kein messbarer Unterschied; alle Abweichungen liegen im Rauschen (etwa ±1,5 Bilder/s bei 1280 × 720). Entwickelte Figuren haben ein paar Teile mehr (Krone, Heiligenschein), das fällt nicht ins Gewicht. Die Wiedergabe von Runde 7 mit Evolution beginnt mit Evolutionsgruppen; dabei wurden die Schatten in 25 von 47 Bildern neu gezeichnet (ohne Evolution 6 von 52), weil die Figur anschwillt und sich hebt. Die Bildrate leidet darunter nicht messbar. Ob die Seite auf echter Grafik flüssig läuft, lässt sich hier weiter nicht messen (siehe G3e in `brett-2026-12-21.md`).

## Was V3 insgesamt gebracht hat

- **V3a:** Schalter (`?evolution=an`, Haken im Menü), Astwahl im Schritt Ausspielen mit Vorschau beider Formen (Werte bei den aktuellen Sternen, neue Fähigkeiten, Ausblick auf Stufe 3).
- **V3b:** Figur nach der Evolution: größer, Ast A mit Zackenkrone und Schulterdornen, Ast B mit Heiligenschein und Rückenschild, Stufe 3 in Gold bzw. leuchtend; Schild „Evo↑“ bzw. „St.2A“; Figuren-Übersicht „Evolution“.
- **V3c:** Animation in der Wiedergabe (Licht, Anschwellen, Formwechsel, Teilchen), Glitzern bei „bereit“, Meldung nach der Runde.
- **V3d:** Abnahme mit Bildschirmfotos und Bildrate, Hilfe neu gegliedert und auf den aktuellen Stand gebracht, Werkzeug `npm run screenshots:evolution`, Optionen `--evolution` und `--seite` für `npm run bildrate`.

Regeln, Daten und Engine sind unverändert. Die Evolution bleibt im Spiel standardmäßig aus (`features.evolution` in `config.json`), bis du sie freigibst.

## Nacharbeit V3e (2026-12-31)

Die drei Befunde aus Punkt 4 der Kurzfassung sind behoben. Regeln, Daten und Engine bleiben unverändert. Bilder mit `npm run screenshots:evolution` (Seed 1), vorher = Bilder der Abnahme V3d oben.

**(a) Evolutionstext so groß wie Schadenszahlen.** Ein Text über der Figur hat ein Schild fester Höhe; passte der Text nicht in die Breite, wurde bisher die Schrift verkleinert – bei „Evolution: Bannerknappe“ auf etwa ein Drittel. Jetzt wird das Schild eines Wiedergabe-Texts breiter (höchstens vierfach) und die Schrift bleibt so groß wie bei „−4“. Das gilt für alle langen Wiedergabe-Texte, auch „+1 Anführer-XP“ oder „−2 Schild“, die vorher leicht verkleinert waren.

![Evolution in der Wiedergabe, nachher](bilder/evolution-v3e-2026-12-31/1920x1080-06-evolution-eigen-r6-04.jpg)

**(b) „Evo↑“ beim Planen statt stillschweigend Ast A.** Das Brett zeigt beim Planen für eigene Einheiten mit offener Astwahl die Grundform mit „Evo↑“ (und deren Leben), bis du einen Ast wählst; danach die gewählte Form („St.2B“). Hand, Gold und Regeln rechnen weiter wie vorher. Vorher stand an der Schildknappe rechts schon „St.2A 4♥“, jetzt „★ Evo↑ 3♥“:

![Astwahl 1920, nachher](bilder/evolution-v3e-2026-12-31/1920x1080-04-astwahl.jpg)

**(c) Schrittleiste bleibt sichtbar.** Die Schrittleiste „1 Ausspielen · 2 Kaufen · 3 Aufstellen“ bleibt oben in der Planung stehen, wenn der Bereich darunter scrollt (wie Hand und Gold unten); der Kasten der Astwahl ist etwas kompakter. Bei 1280 × 720 vor und nach der Wahl von Ast B (vorher war die Schrittleiste nach dem Scrollen verschwunden, siehe oben):

![Astwahl 1280, nachher](bilder/evolution-v3e-2026-12-31/1280x720-04-astwahl.jpg)
![Ast B gewählt 1280, nachher](bilder/evolution-v3e-2026-12-31/1280x720-05-astwahl-ast-b.jpg)

Tests: `effectTextSize.test.ts` „V3e: …“ (Schriftgröße), `evolutionChoice.test.ts` „V3e: Brett beim Planen …“, `screenLayout.test.ts` „V3e/E-8: …“.
