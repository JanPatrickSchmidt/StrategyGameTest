# Weltereignisse: Übersicht (Entwurf)

Stand: 2027-01-02 (W1e, Abnahme W1). Alle Ereignisse sind **Entwürfe der Agenten** (in den Daten `"draft": true`) und warten auf Jans Überarbeitung. Im Spiel sind die Weltereignisse weiter **ausgeschaltet** (`features.worldEvents: false`); in der Simulation schaltet `--world-events` sie für einen Lauf ein. **Ergebnis der Messung: kein Ereignis dominiert** (Abschnitt „Messung W1e“ unten).

So funktioniert es (Spec `erweiterungen.md` W-1 bis W-3, Fragen F93 und F94):

- Zu jedem Rundenbeginn wird als Allererstes ein Ereignis aus einem gemischten Stapel aufgedeckt. Es gilt für **alle Spieler gleich** bis zum Ende des Aufräumens. Ist der Stapel leer, werden die abgelegten Ereignisse gemischt; dasselbe Ereignis kommt nie zwei Runden hintereinander.
- Nur **Gelegenheiten**, keine reinen Nachteile (W-2). Jedes Ereignis verschiebt Anreize: mal lohnt Kaufen, mal Angreifen, mal die Mitte, mal Sparen.
- Damit kein Ereignis allein eine Partie entscheidet, ist jedes klein gehalten: höchstens 2 Gold bzw. 2 Anführer-XP je Spieler, 1 Karte mehr, +1 Durchbruch oder doppeltes Gold der Mitte (zum Vergleich: Startleben 45, Zinsen höchstens 2 Gold je Runde, die Mitte gibt 2 Gold).

## Die 11 Ereignisse

| Ereignis | Wirkung in dieser Runde | Anreiz | Daten |
| --- | --- | --- | --- |
| **Handelskarawane** | Der erste Kauf jedes Spielers kostet 1 Gold weniger (nicht unter 0). | Kaufen statt Sparen | `firstBuyDiscount` 1 |
| **Großer Basar** | Der erste Kauf jedes Spielers kostet 2 Gold weniger (nicht unter 0). Eine 2-Gold-Karte ist damit umsonst. | Teure Karte früher holen | `firstBuyDiscount` 2 |
| **Blutmond** | Jeder Sieger einer Front richtet +1 Durchbruch-Schaden an (auch an einer leeren Front). | Angreifen, Fronten besetzen | `breakthroughBonus` 1 |
| **Ruhige See** | Die Mitte gibt doppelt Gold (Serie 1–3: 4 statt 2 Gold). | Um die Mitte kämpfen | `centerGoldFactor` 2 |
| **Fahrende Gelehrte** | Jeder zieht am Ende der Runde 1 Karte mehr. | Breitere Hand in der nächsten Runde | `bonusCards` 1 |
| **Markttag** | Jeder erhält zu Rundenbeginn 1 Gold in den Rundenvorrat. | Mehr ausgeben | `playerEffects` Rundenbeginn: `gainGold` 1 (Vorrat) |
| **Schatzfund** | Jeder erhält zu Rundenbeginn 2 Gold in die Schatzkammer, **vor** den Zinsen. | Sparen, Zinsschwelle erreichen | `playerEffects` Rundenbeginn: `gainGold` 2 (Schatzkammer) |
| **Erntedank** | Jeder erhält am Rundenende 2 Gold in die Schatzkammer. | Planung für die nächste Runde | `playerEffects` Rundenende: `gainGold` 2 |
| **Heldenlied** | Jeder Anführer erhält zu Rundenbeginn 2 XP (der Aufstieg zählt sie schon in dieser Runde). | Anführer-Fähigkeit einsetzen | `playerEffects` Rundenbeginn: `gainLeaderXp` 2 |
| **Pilgerzug** | Jeder zieht am Ende der Runde 1 Karte mehr, jeder Anführer erhält am Rundenende 1 XP. | Vorbereitung auf die nächste Runde | `bonusCards` 1, `playerEffects` Rundenende: `gainLeaderXp` 1 |
| **Krönungsfest** | Jeder erhält zu Rundenbeginn 1 Gold in den Rundenvorrat, jeder Anführer 1 XP. | Kleiner Schub für alle | `playerEffects` Rundenbeginn: `gainGold` 1 (Vorrat), `gainLeaderXp` 1 |

## Hinweise

- Gebaut nur aus den fünf Wirkungen von W1b; Gold und Anführer-XP laufen über die bestehenden Effekt-Bausteine `gainGold` und `gainLeaderXp` (W-3). Einheiten-Buffs, Schilde oder Sonderregeln für einzelne Rassen gibt es bei Ereignissen noch nicht; dafür bräuchte es neue Bausteine (siehe F95).
- Blutmond und Ruhige See helfen dem, der die Gelegenheit nutzt (Sieger einer Front, Halter der Mitte); alle anderen Ereignisse geben allen Spielern dasselbe. Beide sind laut W-2 ausdrücklich erwünscht.
- Die Seher-Vorschau auf das Ereignis der nächsten Runde (W-4) folgt mit W1d, die Seher-Karten mit W2.
- Prüfung in den Tests (`packages/engine/src/worldEventContent.test.ts`): 10–12 Ereignisse, alle Entwurf, nur positive Wirkungen, Größenobergrenze wie oben, jedes Ereignis wirkt in Bot-Partien sichtbar, Partien mit allen Ereignissen laufen zu Ende und sind deterministisch.

## Messung W1e: Dominiert ein Ereignis?

4800 Partien mit GreedyBots, alle 24 Sitzordnungen der Anführer je 200-mal, Seed 1, einmal mit und einmal ohne Weltereignisse (gleiche Seeds). Aufruf:

```
npm run sim -- --games 4800 --world-events --leaders permutations --check
```

Rohdaten: `docs/sim/weltereignisse-2027-01-02/` (Konsolenausgaben `mit-ereignissen.txt` und `ohne-ereignisse.txt`, Kennzahlen je Ereignis und Anführer in `mit-ereignissen-je-ereignis.csv`). Die Partie-CSVs (je 2,3 MB) sind nicht eingecheckt; der Aufruf oben erzeugt sie in etwa 3 Minuten neu.

**Was gemessen wird** (je Ereignis):

- **Aufgedeckt:** in wie vielen Runden das Ereignis galt (über alle Partien).
- **Partieenden:** wie viele Partien in einer Runde mit diesem Ereignis endeten.
- **Endverhältnis:** wie oft eine Runde mit diesem Ereignis die Partie beendet, verglichen mit allen Runden (1,00 = so oft wie jede andere Runde). Ein Ereignis, das Partien entscheidet, läge deutlich über 1.
- **Siegquote je Anführer** in den Partien, die unter dem Ereignis enden, in Klammern seine Siegquote über alle Partien. Ein Ereignis, das einen Anführer bevorzugt, zeigt dort eine große Abweichung.

**Abnahme „kein Ereignis dominiert“** (Vorschlag, Frage F97): Jedes Ereignis kommt vor, kein Endverhältnis über 1,50 und keine Siegquote eines Anführers weicht um mehr als 15 Prozentpunkte ab (bewertet ab 30 Partieenden, darunter „unsicher“).

| Ereignis | Aufgedeckt | Partieenden | Endverhältnis | Schnitt Runden | Siegarten | brann (sonst) | ilyra (sonst) | vex (sonst) | morgra (sonst) |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| Handelskarawane | 5601 | 407 | 0.94 | 12.9 | allEliminated 22, lastPlayer 271, power 114 | 36.4 % (34.7 %) | 26.3 % (24.4 %) | 13.8 % (15.5 %) | 23.6 % (25.6 %) |
| Großer Basar | 5587 | 421 | 0.97 | 12.7 | allEliminated 22, lastPlayer 279, power 120 | 37.5 % (34.7 %) | 23.8 % (24.4 %) | 15.4 % (15.5 %) | 23.3 % (25.6 %) |
| Blutmond | 5599 | 478 | 1.10 | 13.2 | allEliminated 37, lastPlayer 336, power 105 | 34.3 % (34.7 %) | 23.2 % (24.4 %) | 15.9 % (15.5 %) | 26.6 % (25.6 %) |
| Ruhige See | 5612 | 435 | 1.00 | 13.1 | allEliminated 29, lastPlayer 296, power 110 | 34.7 % (34.7 %) | 26.9 % (24.4 %) | 14.0 % (15.5 %) | 24.4 % (25.6 %) |
| Fahrende Gelehrte | 5651 | 450 | 1.03 | 13.1 | allEliminated 35, lastPlayer 309, power 106 | 31.3 % (34.7 %) | 27.6 % (24.4 %) | 14.4 % (15.5 %) | 26.9 % (25.6 %) |
| Markttag | 5682 | 453 | 1.03 | 12.8 | allEliminated 38, lastPlayer 284, power 131 | 35.3 % (34.7 %) | 20.8 % (24.4 %) | 17.9 % (15.5 %) | 26.0 % (25.6 %) |
| Schatzfund | 5612 | 426 | 0.98 | 12.8 | allEliminated 27, lastPlayer 283, power 116 | 31.7 % (34.7 %) | 23.9 % (24.4 %) | 16.0 % (15.5 %) | 28.9 % (25.6 %) |
| Erntedank | 5626 | 405 | 0.93 | 12.8 | allEliminated 25, lastPlayer 270, power 110 | 39.3 % (34.7 %) | 18.0 % (24.4 %) | 17.8 % (15.5 %) | 24.9 % (25.6 %) |
| Heldenlied | 5641 | 418 | 0.96 | 12.8 | allEliminated 25, lastPlayer 272, power 121 | 37.1 % (34.7 %) | 26.1 % (24.4 %) | 13.9 % (15.5 %) | 23.0 % (25.6 %) |
| Pilgerzug | 5668 | 477 | 1.09 | 12.9 | allEliminated 29, lastPlayer 329, power 119 | 33.5 % (34.7 %) | 26.0 % (24.4 %) | 15.5 % (15.5 %) | 25.6 % (25.6 %) |
| Krönungsfest | 5618 | 430 | 0.99 | 12.8 | allEliminated 29, lastPlayer 299, power 102 | 31.2 % (34.7 %) | 25.3 % (24.4 %) | 15.3 % (15.5 %) | 28.1 % (25.6 %) |

**Ergebnis: bestanden.** Die Endverhältnisse liegen zwischen 0,93 (Erntedank) und 1,10 (Blutmond), die größte Abweichung einer Siegquote sind 6,4 Punkte (Erntedank: Ilyra 18,0 % statt 24,4 %, Brann 39,3 % statt 34,7 %), alle anderen liegen bei höchstens 4 Punkten. Bei etwa 400–480 Partien je Ereignis beträgt der Zufallsfehler einer Siegquote rund ±2 Punkte, die Unterschiede sind also klein. Blutmond (+1 Durchbruch) und Pilgerzug beenden etwas öfter eine Partie als der Schnitt, beides deutlich unter der Grenze.

**Mit und ohne Weltereignisse** (gleiche 4800 Seeds):

| | ohne Ereignisse | mit Ereignissen |
| --- | ---: | ---: |
| Runden (Schnitt) | 13,1 | 12,9 |
| Siegart letzter Spieler | 65,8 % | 67,3 % |
| Siegart Macht | 27,8 % | 26,1 % |
| Siegart alle ausgeschieden | 6,4 % | 6,6 % |
| Brann | 36,4 % | 34,7 % |
| Ilyra | 23,3 % | 24,4 % |
| Morgra | 25,0 % | 25,6 % |
| Vex | 15,6 % | 15,5 % |

Die Ereignisse machen die Partien im Schnitt um 0,2 Runden kürzer und das Feld der Anführer etwas enger (Brann −1,7 Punkte); die Rangfolge der Anführer bleibt gleich. Das bekannte Ungleichgewicht (Brann vorn, Vex hinten, F81) lösen die Ereignisse nicht.

**Bots:** Die Bots brauchen für die Ereignisse keine eigene Logik. Sie planen über den Planungsentwurf der Engine und sehen dort die Wirkungen: Der GreedyBot kauft mit der Handelskarawane bei 4 Gold eine 5-Gold-Karte (Test in `packages/engine/src/bots/worldEventBots.test.ts`); Gold, XP und Karten der Ereignisse nutzt er wie eigenes Gold. Eine gezielte Strategie (z. B. im Blutmond aggressiver aufstellen, bei Ruhiger See in die Mitte) haben sie nicht; mit stärkeren Bots könnte Blutmond mehr Wirkung zeigen.

**Grenzen:** Gemessen ist mit GreedyBots; Menschen nutzen einzelne Ereignisse vielleicht gezielter. Das Endverhältnis misst nur die letzte Runde; ein Ereignis, das eine Partie früh vorentscheidet (z. B. Großer Basar in Runde 1), würde so nicht auffallen. Da sich auch die Siegquoten der Anführer über die Partie kaum verschieben, gibt es dafür aber keinen Hinweis.
