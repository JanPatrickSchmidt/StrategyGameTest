# Weltereignisse: Übersicht (Entwurf)

Stand: 2027-01-01 (W1c). Alle Ereignisse sind **Entwürfe der Agenten** (in den Daten `"draft": true`) und warten auf Jans Überarbeitung. Die Weltereignisse sind weiter **ausgeschaltet** (`features.worldEvents: false`). Messungen in Partien (Siegquote je Ereignis, „kein Ereignis dominiert“) folgen mit W1e; dann kommt auch der Schalter für die Simulation (`--world-events`).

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
