# Datenformat

Die Engine liest alle Spielinhalte und Zahlen aus diesen Dateien. Code enthält keine Karten und keine Balancing-Zahlen.

| Datei | Inhalt |
| --- | --- |
| `config.json` | Startwerte (Spec R-3 bis R-16) |
| `races.json` | Rassen und ihre Resonanz-Boni (R-17) |
| `classes.json` | Klassen und ihr Kampfverhalten (R-9.4) |
| `cards.json` | Alle Karten inkl. Tokens |
| `leaders.json` | Anführer mit Kampfwerten, Mana-Fähigkeit, aktiver Fähigkeit und Ästen (R-16) |

## Konfiguration (Auszug)

- `center.rewards` (R-10.4, E12b): Liste `{ streak, gold, cards, power }`. Der Halter der Mitte (Ergebnis des Mittelkampfs dieser Runde) erhöht `centerStreak` um 1, alle anderen Spieler (ohne Halter alle) setzen ihre Serie auf 0 (Ereignis `center_streak_reset`). Es gilt der Eintrag mit der größten `streak` ≤ der neuen Serienlänge (der längste gilt für alle längeren Serien; Reihenfolge der Liste egal). `gold` geht sofort in die Schatzkammer (R-10.3, `gold_gained`), `cards` erhöht `nextRound.cards` (Bonuskarten beim Nachziehen am Rundenende, R-12.6), `power` gibt sofort Machtpunkte (`power_gained`). Ausgewertet in `src/resolution.ts` direkt nach dem Front-Schaden (E12a); Ereignis `center_held` mit Serie und Belohnung.
- `streakGold` (R-10.6, E12c): Liste `{ minStreak, gold }`. Nach Front-Schaden und Mitte bestimmt `src/resolution.ts` für jeden aktiven Spieler den Ausgang der Runde aus seinen Frontkämpfen (mehr Siege als Niederlagen = gewonnen, umgekehrt verloren, sonst neutral; Unentschieden, Fronten ohne Kampf und die Mitte zählen nicht) und schreibt `winStreak`/`lossStreak` fort (neutral: beide unverändert). Ereignis `round_outcome` mit `outcome` (`won` | `lost` | `neutral`), `wins`, `losses` und den Serien danach. Danach zahlt die laufende Serie das `gold` des Eintrags mit dem größten `minStreak` ≤ Serie (Sieges- und Niederlagenserie gleich, auch in einer neutralen Runde, F49) sofort in die Schatzkammer: Ereignis `streak_gold` (`kind`: `win` | `loss`, `streak`, `amount`), dann `gold_gained`.
- `leader.xpPerSurvivedFight` (R-10.8, E12c): XP für einen Anführer, der in dieser Runde an einem Kampf teilgenommen und überlebt hat (steht in `participants` und `survivors` eines Front- oder Mittel-Ergebnisses, also auch leere Front und unbestrittene Mitte). Vergeben am Ende der Kampfauswertung (nach `round_outcome`) mit dem Ereignis `leader_xp_gained`; der Aufstieg folgt zu Rundenbeginn (R-6.6).
- `leaderStart` (R-4.4): Startfeld des Anführers beim Aufbau, z. B. `{ "zone": "left", "cell": { "col": 2, "row": 1 } }`. `zone` ist `left` oder `right` (nur Frontzonen haben Felder); `cell` sind Offset-Koordinaten der Frontzone und müssen innerhalb von `arenas.frontZone` liegen (Spalte 0 bis `cols − 1`, Zeile 0 bis `rows − 1`). Gilt für alle Spieler.

## Karten

Pflichtfelder: `id`, `name`, `type` (`resource` | `unit` | `spell` | `curse`), `cost`, `pool`.

- `pool`: `starter` (nur Startdeck), `basic` (immer im Königreich), `kingdom`, `class:<classId>` (privater Klassen-Pool), `token` (nie im Deck).
- `pileSize`: optional; sonst aus `config.pileSizeByCost` bzw. `config.classPoolPileSize`.
- `buyable`: Standard `true`.
- Ressourcen: `gold`.
- Einheiten: `race` (oder `null`), `class`, `stats` (`attack`, `hp`, `breakthrough`, `range`, optional `armor`, `attackInterval`, `moveInterval`, `manaMax`), optional `keywords`, `abilities`, `altCost`, `starterFor`.
- `altCost` (R-14.6): Ersatz für `cost`, gewählt mit `useAltCost` beim Ausspielen. Felder (alle optional, Teile werden zusammen bezahlt): `gold` (Gold statt `cost`, Standard 0), `bloodToll` (Leben; danach muss mindestens 1 Leben bleiben), `sacrifice` (Zahl eigener Karten-Einheiten, die der Spieler in der Aktion unter `sacrifice` angibt; Brett oder Reserve, nicht Anführer, nicht Tokens; ihre Karten gehen auf den Ablagestapel).
- Zauber: `slot` (`pre` | `post`), `tempo`, `target`, `effects`, optional `condition`.

### Evolution (`evolution`, Spec E-3, V1a)

Optional an Einheitenkarten, nie an Tokens (E-1, die Validierung lehnt das ab). Wirkt nur, wenn `config.features.evolution` `true` ist (Standard `false`). Schwellen in `config.evolution`: `stage2Xp` (Stufe 2, [TUNING], Start 3), `stage3Xp` (Stufe 3, [TUNING], Start 7), `stage3MinStars` (Stufe 3 erst ab diesem Stern, Regel, 2). Abfragen in `src/evolution.ts` (`canEvolve`, `reachedEvolutionStage`, `evolutionStageData`).

```json
"evolution": {
  "draft": true,
  "branches": {
    "A": { "name": "Raufbold", "stages": {
      "2": { "name": "Raufbold", "stats": { "attack": 1, "hp": 2 }, "keywords": ["firstStrike"] },
      "3": { "name": "Kriegshäuptling", "stats": { "attack": 2, "hp": 4, "breakthrough": 1 }, "keywords": ["firstStrike"] } } },
    "B": { "name": "Plünderer", "stages": { "2": { … }, "3": { … } } }
  }
}
```

- `draft`: optional, `true` = von Agenten entworfen (E-7), Jan überarbeitet noch.
- `branches.A`, `branches.B`: Pflicht, je `name` und `stages` mit Stufe `"2"` und `"3"` (Stufe 1 ist die Grundform der Karte).
- Jede Stufe: `name` (Pflicht), optional `stats`, `keywords`, `abilities` (Format wie bei der Karte). Jede Stufe beschreibt ihre **gesamte** Änderung gegenüber der Grundform; Stufe 3 ersetzt Stufe 2 (F82 a).
- `stats`: ganzzahlige Zuschläge auf die ★1-Werte der Karte (alle Werte aus `stats`, auch negativ, z. B. `attackInterval: -2` = schneller). `attack`, `hp` und `breakthrough` skalieren danach mit dem Sternfaktor wie die Grundwerte (E-6, F82 b). Wirksam im Kampf ab V1c.
- `keywords`, `abilities`: kommen zu denen der Karte hinzu.

## Fähigkeiten

```json
{ "trigger": "onManaFull", "condition": { "kind": "inReserve" }, "effects": [ … ] }
```

### Auslöser (`trigger`)
| Auslöser | Wann |
| --- | --- |
| `onCombatStart` | R-9.0, vor Tick 1 |
| `onManaFull` | R-9.3 Schritt 3 |
| `onDeath` | diese Einheit stirbt |
| `onAllyDeath` | eine verbündete Einheit in derselben Arena stirbt |
| `onKill` | diese Einheit besiegt eine gegnerische Einheit |
| `onFrontWin` | die Seite dieser Einheit gewinnt ihren Frontkampf (Einheit hat teilgenommen) |
| `onRoundStart` | R-17a.1 |

**Auswertung im Kampf** (`src/effects.ts`, `effectHooks`): `onCombatStart` (vor Tick 1, aufsteigende ID; im Kampfbeginn erzeugte Tokens haben keinen eigenen Kampfbeginn), `onManaFull`, `onDeath`, `onKill` (nur gegnerisches Opfer), `onAllyDeath` (lebende Verbündete derselben Arena). Beim Tod gilt die Reihenfolge: sterbende Einheit, Bezwinger, Verbündete nach ID (F30). Im Kampf wirken `damage` (Fähigkeitsschaden, durch Schild und Panzer), `heal`, `shield`, `buff` (alle Dauern sofort; `permanent` wird zusätzlich vorgemerkt), `stun`, `gainMana` (nur Einheiten mit Mana-Fähigkeit), `summon` mit `adjacentFree` und `grantKeyword`. Alle anderen Bausteine werden als `DeferredEffect` vorgemerkt (berechnete Werte schon beim Auslösen) und nach allen Kämpfen der Runde angewendet. Fähigkeiten mit `condition` lösen im Kampf nicht aus. Ereignisse (P15, R-19.2): `combat_unit_stunned` trägt neben `ticks` das Ende `untilTick` (letzter Tick, in dem die Einheit aussetzt; die längere Betäubung gilt, gezählt ab ihrem nächsten Zug, `Fighter.lastTurnTick` + verbleibende Züge); `combat_buffed` mit `stat: hp` trägt zusätzlich die neuen `hp` und `maxHp`.

**Auswertung außerhalb des Kampfes** (`src/aftermath.ts`, E10b1, F31): Nach allen Kämpfen der Runde wirken die vorgemerkten Effekte (Fronten in Paarungsreihenfolge, dann die Mitte): `gainGold` immer in die Schatzkammer (R-10.3), `gainLeaderXp` auf den eigenen Anführer (Aufstieg zu Rundenbeginn, R-6.6), `buff` mit `duration: permanent` als `unit.permanentBuffs` (fester Zuschlag nach dem Sternfaktor, beim Verschmelzen addiert, nicht für Tokens), `giveCurse`, `stealGold`. Danach `onFrontWin`: alle Einheiten der Siegerseite, die teilgenommen haben (auch gestorbene, auch bei leerer Front); Sieger in Prioritätsreihenfolge (R-1.7), Einheiten nach ID; `frontOpponent` = Verlierer dieser Front. `onRoundStart` (R-17a.1) zu Rundenbeginn vor den Zinsen, Spieler in Prioritätsreihenfolge, Einheiten nach ID; `gainGold` mit `to: pool` geht dann in den Rundenvorrat, mit `to: treasury` in die Schatzkammer. Bedingungen: `inReserve` = Einheit steht in der Reserve (auch verwundet), `wonFrontThisRound` gilt bei `onFrontWin`. Berechnete Werte (`distinctOwnRaces`, `selfAttackTimes`) gibt es außerhalb des Kampfes nicht (Wert 0). Neue Ereignisse: `ability_triggered` (bei `onFrontWin` und `onRoundStart`), `deferred_effects_applied` (P14b: vor den vorgemerkten Effekten einer Auslösung, mit auslösender Einheit bzw. `null` bei Kampf-Tokens, `sourceId`, Auslöser und Arena des Kampfes), `unit_buffed_permanently`, `curse_given`, `gold_stolen`. `targetPlayer` ist der beim Legen eines Zaubers gewählte Spieler (E11a).

**Auflösung von Zaubern** (`src/spells.ts`, E11a): Nachkampf-Zauber (`slot: post`, R-8.4) lösen nach der Kampfauswertung auf: `tempo` aufsteigend, bei gleichem Tempo in Prioritätsreihenfolge (R-1.7), bei einem Spieler in der Reihenfolge des Legens. Vor der Wirkung wird geprüft: Ziel-Spieler ausgeschieden → `spell_fizzled` mit `noValidTarget`; `condition` nicht erfüllt → `spell_fizzled` mit `conditionNotMet` (F37). `wonFrontThisRound` gilt bei Zaubern, wenn der Spieler in dieser Runde mindestens eine Front gewonnen hat (auch eine leere Front). Sonst `spell_resolved`, dann die Effekte: `trash` (R-14.8, schon gezogene Karten werden übersprungen), `giveCurse`, `gainGold` (immer in die Schatzkammer), `startManaPercent` mit `when: nextRound` (Markierung). Danach geht der Zauber sofort auf den Ablagestapel (`spell_discarded`, R-8.6), auch wenn er verpufft ist. **Vorkampf-Zauber** (`slot: pre`, R-8.3, E11b1, `src/preCombat.ts`) lösen in der Phase `preCombatSpells` in derselben Reihenfolge auf und gehen danach ebenfalls sofort auf den Ablagestapel. Ziele zum Zeitpunkt der Auflösung: `hexAlly` = die eigene, nicht verwundete Einheit auf dem gewählten Feld (Reserve hat kein Feld); `zoneAllies` = alle eigenen, nicht verwundeten Einheiten der gewählten Zone(n), inkl. Anführer und Tokens. Hat kein Effekt eine gültige Einheit, verpufft der Zauber (`noValidTarget`, R-8.5, F38). Wirkungen: `shield` (Ereignis `unit_shielded`, Schilde addieren sich), `buff` mit `duration: combat` oder `round` (`unit_buffed`, fester Zuschlag nach dauerhaften Buffs, vor der Resonanz), `grantKeyword` (`unit_keyword_granted`). Sie liegen als `unit.roundEffects` an der Einheit, wirken über `fighterForUnit` in allen Kämpfen der Runde (auch bei leerer Front, z. B. Durchbruch-Buffs) und verfallen beim Aufräumen (R-12.4, R-14.3, Ereignis `unit_round_effects_cleared`). **Verwunden** (`src/wounds.ts`, E11b2, R-14.4, F39): `wound` mit `target: hexEnemies` (Frostlanze) verwundet sofort alle gegnerischen, nicht verwundeten Einheiten auf dem gewählten Feld (aus Sicht des Zaubernden: Frontarena `right` = Zone `left` des rechten Nachbarn, `left` = Zone `right` des linken Nachbarn, Mitte = alle anderen Spieler); sie nehmen in dieser Runde an keinem Kampf teil. Einheiten mit `unwoundable` (aus Karte, Vorkampf-Zauber oder Resonanz, gezählt nach dem aktuellen Brett) sind kein gültiges Ziel; bleibt keins, verpufft der Zauber (`noValidTarget`). Im Kampf: Wird eine Einheit durch `damage` mit `wound: true` oder von einem Bezwinger mit `woundOnKill` besiegt (Angriff oder Fähigkeit), ist sie nach dem Kampf verwundet, außer sie hat `unwoundable`. Die Simulation meldet das direkt nach `combat_unit_died` mit `combat_unit_wounded` (`cause`: `woundEffect` oder `woundOnKill`) und sammelt die Einheiten in `wounded` des Kampf- bzw. Front-/Mitte-Ergebnisses (ohne Tokens). Gesetzt wird `unit.wounded` nach allen Kämpfen der Runde, direkt nach den Kampf-Folgen (Ereignis `unit_wounded`, mit `cardId` vor dem Kampf bzw. `arena` nach dem Kampf). Tokens werden nicht verwundet, sie verschwinden wie sonst (R-1.4). **Vernichten** (`src/destroy.ts`, E16c2a, R-14.5): `destroy` mit `target: hexEnemies` in einem Vorkampf-Zauber vernichtet sofort alle gegnerischen Karten-Einheiten und Tokens auf dem gewählten Feld, die in dieser Runde kämpfen würden (nicht verwundet, nicht vor dem Kampf besiegt; Feldsicht wie bei der Frostlanze). Die Einheit wird aus dem Spielzustand entfernt, ihre Karteninstanzen (nach dem Verschmelzen alle drei) gehen ans Ende des Ablagestapels ihres Besitzers, Tokens verschwinden ohne Karte. Feld und Kapazitätsplatz sind sofort frei, sie kämpft in dieser Runde nicht. Ereignis `unit_destroyed` (`kind`, `sourceId`, `cardInstanceIds`, `from`, `cardId`). Bleibt kein Ziel, verpufft der Zauber (`noValidTarget`). **Anführer** (E16c2b, F55) werden ebenso vernichtet: Er verlässt das Brett, `unit_destroyed` meldet `returnsInRound` (Runde der Vernichtung + 2), gespeichert in `player.leader.returnsInRound`. Bis dahin: keine Anführer-Fähigkeit (`setLeaderAbility` → `leaderUnavailable`, auch `none`), keine Anführer-XP (Rundenende, Kampf, `gainLeaderXp`), Bewegen geht nicht (`unknownUnit`); Astwahl und Aufstieg mit schon gesammelten XP bleiben möglich. Zu Beginn der Rückkehr-Runde (nach Resonanz, Zinsen und Genesung, vor dem Aufstieg) steht er mit derselben Einheiten-ID unverwundet und ohne Wirkungen der Vorrunde wieder auf dem Brett: Startfeld (R-4.4), sonst erstes freies Feld derselben Zone nach `(row, col)`, dann der anderen Frontzone, dann der erste freie Reserveplatz (Ereignis `leader_returned`); der Spieler kann ihn in derselben Planung versetzen. `destroy` in Kampf-Fähigkeiten und Anführer-Fähigkeiten wird noch nicht ausgewertet. Bisher nutzt keine Karte `destroy`. **Schaden vor dem Kampf** (E11b3, R-14.2, R-9.5, F40): `damage` mit `target: hexEnemies` trifft die gegnerischen Einheiten auf dem gewählten Feld, `hexNeighborEnemies` die gegnerischen Einheiten auf den Nachbarfeldern innerhalb der Arena (ohne die gewählten Felder selbst; Feuerball: 5 bzw. 2). Gültig sind nur Einheiten, die in dieser Runde kämpfen würden (nicht verwundet, nicht schon vor dem Kampf besiegt); hat kein Effekt ein Ziel, verpufft der Zauber. Der Schaden wirkt wie Fähigkeitsschaden: zuerst wird der Schild aus Vorkampf-Zaubern verbraucht, der Rest abzüglich Panzer (mindestens 1) geht von den Lebenspunkten ab; Panzer und Lebenspunkte sind die Kampfwerte beim Auflösen (inkl. Buffs und Resonanz). Ereignis `unit_damaged` (`amount`, `absorbed`, `hpLoss`, `hp`). Der Verlust liegt als `roundEffects.damage` an der Einheit, die Kämpfer starten mit `hp − damage` (`FighterInit.damageTaken`, Heilung höchstens bis zum normalen Maximum) und er verfällt beim Aufräumen. Sinken die Lebenspunkte auf 0 oder darunter, ist die Einheit besiegt (`unit_defeated`, `roundEffects.defeated`): Sie nimmt an keinem Kampf dieser Runde teil, bleibt aber auf ihrem Feld, ist nicht verwundet und steht nächste Runde wieder normal bereit; für die Resonanz zählt sie weiter mit (R-17.1 nimmt nur verwundete aus). Ein besiegtes Token verschwindet beim Aufräumen (R-12.2). Hat der Schaden `wound: true`, ist die besiegte Einheit zusätzlich verwundet (außer `unwoundable`, keine Tokens). **Beschwören vor dem Kampf** (E11b4, R-8.3, F41): `summon` mit `where: zoneFree` (Geistertrommel) setzt in jede gewählte eigene Zone bis zu `count` Tokens (`summon.token`) auf freie Felder; Frontzone nach kleinstem `(row, col)` in Zonen-Koordinaten, Mittelzone nach Position. Frei = keine eigene Einheit auf dem Ort (verwundete und vor dem Kampf besiegte Einheiten belegen ihr Feld). Fehlen Felder, entstehen weniger Tokens; hat keine gewählte Zone ein freies Feld, verpufft der Zauber (`noValidTarget`). Eine leere Zone ist ein gültiges Ziel. Ereignis `unit_summoned` (`sourceId`, `location`, `cardId`). Die Tokens sind Einheiten des Spielzustands (`kind: token`): Sie zählen nicht gegen die Kapazität (R-3.6) und nicht für die Resonanz (R-17.1), sind Ziel späterer Vorkampf-Zauber (z. B. Kriegsruf, gegnerischer Feuerball), kämpfen in allen Kämpfen der Runde mit, bekommen keine XP und werden beim Aufräumen entfernt (R-12.2, `token_removed`). **Resonanz-Zeitpunkt** (F33c, F41): Die Resonanz der Kämpfe wird zu Beginn der Kampfphase nach dem aktuellen Brett gezählt, also nach Anführer-Fähigkeiten und Vorkampf-Zaubern (von der Frostlanze Verwundete zählen nicht mehr, vor dem Kampf Besiegte schon).

**Markierungen „nächste Runde“** (`src/marks.ts`, E10b2, R-17a.2, F32): `gainGold` mit `when: nextRound` (bzw. `when: roundStart`, wenn außerhalb des Rundenbeginns ausgelöst) und `startManaPercent` mit `when: nextRound` werden als Markierung `player.roundMarks` gespeichert (Ereignis `round_mark_set`). Gold wirkt beim Rundenbeginn der nächsten Runde direkt nach den Effekten „pro Runde“ und vor den Zinsen (`to: pool` in den Rundenvorrat, `to: treasury` in die Schatzkammer). Start-Mana wirkt in allen Kämpfen der nächsten Runde (Prozent von `manaMax`, abgerundet, mehrere Markierungen addieren sich, Ziele `ownClassUnits` mit `class` sowie `allAllies`) und wird nach der Kampfphase gelöscht. Ereignisse `round_mark_applied` (mit betroffenen Einheiten) und `round_mark_cleared`; abgelaufene Markierungen werden zu Rundenbeginn gelöscht.

**Rassen-Resonanz im Kampf** (`src/resonance.ts`, E10c1, R-17.1, R-17.2, F33): Gezählt werden die verschiedenen Karten- bzw. Anführer-IDs einer Rasse unter den nicht verwundeten Einheiten eines Spielers in `left`, `right` und `center` (ohne Tokens, ohne Reserve). Es gilt nur die höchste erreichte Schwelle aus `races.json` (Schlüssel `"2"`, `"4"`, …). Zu Beginn der Kampfphase meldet das Ereignis `resonance_active` je Spieler und Rasse Anzahl, Stufe und betroffene Teilnehmer. In allen Kämpfen der Runde wirken auf alle Einheiten dieser Rasse des Spielers (auch Tokens und im Kampf erzeugte Tokens): `buff` mit `target: raceUnits` (fester Zuschlag nach dauerhaften Buffs), `startManaPercent` (ohne `when` bzw. `when: now`; zusammen mit Start-Mana-Markierungen addiert und einmal abgerundet) und `grantKeyword` (z. B. `unwoundable`). **Kostenbonus** (E10c2, R-17.3, F34): `costModifier` mit `appliesTo: raceCards` ändert beim Ausspielen einer Einheitenkarte dieser Rasse den Goldanteil der Kosten (normal oder alternativ), nie unter 0; Leben und Opfer bleiben unverändert. Gezählt wird nach dem Brett zum Zeitpunkt der Aktion, also nach früheren Aktionen derselben Planung, vor dem Entfernen der Opfer und ohne die neue Einheit. `unit_played` meldet die tatsächliche Änderung in `costModifier` (z. B. −1, sonst 0). **Rundenwirkungen** (`src/resonanceRound.ts`, E10c3, R-17.4, F35): Zu Rundenbeginn, bevor sich etwas ändert, wird nach dem Brett am Ende der Vorrunde gezählt (vor Genesung durch Reserve und Anführer-Aufstieg). Je Spieler (Prioritätsreihenfolge) und Rasse mit Rundenwirkung zuerst das Ereignis `resonance_round`, dann `gainGold` mit `when: roundStart` (nach `to`, Zwerge: Schatzkammer) und `gainLeaderXp` (eigener Anführer, der Aufstieg desselben Rundenbeginns zählt die XP schon). Danach Effekte „pro Runde“, Markierungen, Zinsen. `bonusInterest` (Zwerge 4): `amount` Gold je volle `perGold` Gold in der Schatzkammer, berechnet auf derselben Grundlage wie die Zinsen, ausgezahlt direkt danach, nicht durch `interestMax` gedeckelt (Ereignis `bonus_interest_paid`). **Einheiten-XP und Bonus-XP** (`src/unitXp.ts`, E10c4, R-10.7, R-17.5, F36): Direkt nach allen Kämpfen der Runde (nach den Kampf-Folgen) erhält jede überlebende Karten-Einheit `config.unitXpPerSurvivedFight` XP; „überlebt“ heißt: steht in `survivors` des Kampfergebnisses (auch bei Unentschieden, leerer Front und unbestrittener Mitte). Anführer und Tokens erhalten keine Einheiten-XP. `bonusXp` mit `target: raceUnits` (Menschen 2/4) gibt Einheiten dieser Rasse zusätzlich `amount` XP, nach der Resonanz zu Beginn der Kampfphase. Ereignis `unit_xp_gained` (mit `bonus` = Resonanzanteil und `arena`).

### Bedingungen (`condition.kind`)
`inReserve`, `wonFrontThisRound`.

### Effekt-Bausteine (`op`)
| op | Parameter | Bedeutung |
| --- | --- | --- |
| `damage` | `amount`, `target`, optional `wound` | Schaden (R-9.5); `wound: true` → besiegte Ziele sind verwundet |
| `heal` | `amount`, `target` | Lebenspunkte zurück, höchstens bis Maximum |
| `shield` | `amount`, `target` | Schild (R-14.3) |
| `buff` | `stat`, `amount`, `duration` (`combat` \| `round` \| `permanent`), `target` | Wert erhöhen |
| `stun` | `ticks`, `target` | Betäubung |
| `gainMana` | `amount`, `target` | Mana |
| `startManaPercent` | `amount`, `target`, optional `class`, `when` | Start-Mana in Prozent von `manaMax` |
| `summon` | `token`, `count`, `where`, optional `statOverride`, `countsForResonance` | Token erzeugen |
| `move` | `target` | gewählte Einheiten auf gewählte freie Felder setzen |
| `wound` | `target` | verwunden (R-14.4) |
| `destroy` | `target` | vernichten (R-14.5): Einheit verlässt das Brett, Karteninstanzen auf den Ablagestapel |
| `gainGold` | `amount`, `when` (`now` \| `nextRound` \| `roundStart`), optional `to` (`pool` \| `treasury`, Standard `pool`) | Gold |
| `stealGold` | `amount`, `from` | Gold aus fremder Schatzkammer sofort in die eigene Schatzkammer (R-10.3) |
| `giveCurse` | `to` | Fluch auf den Ablagestapel (R-14.7) |
| `trash` | `from` | Karten dauerhaft entfernen (R-14.8) |
| `gainLeaderXp` | `amount` | XP für den eigenen Anführer |
| `grantKeyword` | `keyword`, optional `duration`, `target` | Schlüsselwort verleihen (ohne `duration` bei Resonanz: gilt für die Runde) |
| `costModifier` | `amount`, `appliesTo` | Kosten ändern (R-17.3) |
| `returnOnDeath` | `hp`, `limit`, `target` | Wiederkehr (Untote) |
| `onFrontWinOfChosen` | `effects` | verzögerter Auslöser für die gewählten Einheiten |
| `bonusInterest` | `perGold`, `amount` | zusätzliche Zinsen (R-17.4) |
| `bonusXp` | `amount`, `target` | zusätzliche XP beim Überleben eines Kampfes (R-17.5) |

Erlaubte Werte weiterer Parameter:
- `summon.where`: `adjacentFree`, `zoneFree`, `targetHexThenAdjacentFree`; `summon.token` muss eine Karte mit `pool: "token"` sein.
- `trash.from`: `chosenOwnCards` (die bei `ownCards` gewählten Karten, R-14.8)
- `costModifier.appliesTo`: `raceCards`
- `returnOnDeath.limit`: `firstRaceUnitPerCombat`, `oncePerUnitPerCombat`
- `giveCurse.to`, `stealGold.from`: Spieler-Ziele (siehe unten)
- `startManaPercent.when`: `now` \| `nextRound`; `startManaPercent.class`: Klassen-ID
- `buff.stat`, `statOverride`-Schlüssel: `attack`, `hp`, `breakthrough`, `range`, `armor`, `attackInterval`, `moveInterval`, `manaMax`

`amount` ist eine Zahl oder ein berechneter Wert: `{ "kind": "distinctOwnRaces" }`, `{ "kind": "selfAttackTimes", "factor": n }`. Feste Zahlen bei `damage` und `shield` sind ★1-Werte und skalieren im Kampf mit dem Stern der auslösenden Einheit (R-15.2, abgerundet, mindestens der ★1-Wert; Anführer und Tokens ★1); berechnete Werte skalieren nicht noch einmal (`selfAttackTimes` nutzt schon den skalierten Angriff).

### Ziele (`target`)
Als Text: `self`, `currentTarget`, `currentTargetAndNeighbors`, `weakestAlly` (wenigste aktuelle LP), `adjacentAllies`, `allAllies`, `alliesInArena`, `zoneAllies`, `raceUnits`, `ownClassUnits`, `hexEnemies`, `hexNeighborEnemies`, `hexAndNeighborEnemies`, `hexAlly`, `chosenUnits`.
Als Objekt: `{ "kind": "nearestEnemies", "count": n }`, `{ "kind": "alliesInRange", "range": r }`.
Spieler: `frontOpponent`, `frontOpponentTreasury`, `targetPlayer`.

Im Kampf (F30): Ziele werden vor dem Anwenden festgelegt und nach ID aufsteigend abgearbeitet. „Verbündete“ (`weakestAlly`, `allAllies`, `alliesInArena`, `alliesInRange`) schließen die Einheit selbst ein, `adjacentAllies` nicht. `currentTargetAndNeighbors` = aktuelles Ziel plus dessen gegnerische Nachbarn. `nearestEnemies`: Hex-Abstand, dann wenigste Lebenspunkte, dann kleinste ID. `distinctOwnRaces`: verschiedene Rassen der lebenden eigenen Kämpfer der Arena (inkl. Anführer und Tokens). `selfAttackTimes`: aktueller Angriff × `factor`. Feld-, Zonen- und gewählte Ziele gibt es nur bei Zaubern und Anführer-Fähigkeiten (E11).

### Ziel-Angaben bei Zaubern und Anführer-Fähigkeiten
`{ "kind": "hex" | "zone" | "player" | "ownCards" | "moveUnits" | "none", … }`. Parameter: `hex`: `arenas`, optional `mustBeFree`; `zone`: `arenas`; `player`: `allowed` (`neighbors`); `ownCards`: `max`, `from` (Liste aus `deck` \| `discard`, mindestens ein Eintrag; R-14.8: nie Hand oder ausgespielte Karten); `moveUnits`: `count`, `destination` (`ownFreeHex` \| `participatingFreeHex`, R-16.6). `arenas`: `participating` (eigene Fronten und Mitte, R-14.2) oder `own` (nur eigene Zonen).

### Schlüsselwörter
`firstStrike` (R-9.3), `unwoundable`, `woundOnKill`.

## Anführer

`active.category` bestimmt die Reihenfolge in R-8.2. **Auflösung** (`src/leaderAbilities.ts`, E11c1, F42): In der Phase `leaderAbilities` (nach dem Aufdecken, vor den Vorkampf-Zaubern) lösen die gewählten Fähigkeiten nach Kategorien aus: `summon`/`move` → `buff` → `damage`; innerhalb einer Kategorie werden alle Ziele festgelegt, bevor etwas wirkt, Ereignisse in Prioritätsreihenfolge (R-1.7). Stufe und Ast sind die der Planung. Ausgeschiedene Spieler und `{ kind: "none" }` lösen nichts aus. Ereignisse `leader_ability_resolved` (`leaderId`, `category`, `level`, `branchId`) und `leader_ability_fizzled` (`noValidTarget`, wenn kein Effekt eine gültige Einheit hat). `buff` mit `target: zoneAllies` (Brann) trifft wie bei Vorkampf-Zaubern alle eigenen, nicht verwundeten Einheiten der gewählten Zone(n) inkl. Anführer und Tokens, liegt als `unit.roundEffects` an (Ereignis `unit_buffed` mit `cardId` = Anführer-ID) und verfällt beim Aufräumen. `damage` (Ilyra, E11c2, F43) trifft nur gegnerische Einheiten, die in dieser Runde kämpfen würden: `hexEnemies` auf den gewählten Feldern („Kette“: bis zu `hexes` Felder), `hexAndNeighborEnemies` auf dem gewählten Feld und seinen Nachbarfeldern innerhalb der Arena („Sturm“). Gleichzeitig (R-8.2): Erst werden für alle `damage`-Fähigkeiten Ziele und Kampfwerte (Leben, Panzer, inkl. der Buffs aus der Kategorie `buff`) bestimmt, dann wird der Schaden in Prioritätsreihenfolge angewendet; ein Treffer trifft auch eine Einheit, die ein anderer Treffer desselben Schritts schon besiegt hat (`unit_defeated` nur einmal). Der Schaden wirkt wie beim Feuerball (Schild, dann Panzer, mindestens 1; `unit_damaged` mit `cardId` = Anführer-ID; `roundEffects.damage`/`defeated`). Wird eine Einheit besiegt und traf sie in diesem Schritt ein Schaden mit `wound: true` („Wucht“), ist sie verwundet (außer `unwoundable`, keine Tokens). `summon` (Morgra, E11c3, F44) mit `where: targetHexThenAdjacentFree`: bis zu `count` Tokens, zuerst auf das gewählte Feld, dann auf die freien Nachbarfelder in eigenen Zonen derselben Arena (Frontzone nach kleinstem `(row, col)` in Zonen-Koordinaten, Mitte nur im eigenen Startbereich nach Position); frei = keine eigene Einheit (auch verwundete belegen ihr Feld). Ist das gewählte Feld bei der Auflösung besetzt, kommen die Tokens nur auf Nachbarfelder; fehlen Felder, entstehen weniger, ohne freies Feld verpufft die Fähigkeit (`noValidTarget`). `statOverride` ersetzt die Grundwerte des Tokens (Feld `unit.statOverride`, vor Buffs und Resonanz), `countsForResonance` (Seelenband) lässt das Token für die Resonanz zählen wie eine Karten-Einheit (verschiedene IDs, zwei Geister zählen einmal). Ereignis `unit_summoned` mit `cardId` = Anführer-ID und den optionalen Angaben. **Feldkonflikt (R-8.2):** Felder werden für alle Fähigkeiten der Kategorie zuerst geplant (spielerunabhängige Kennung `globalHexKey`); will mehr als eine Fähigkeit dasselbe Feld belegen, scheitern dort alle (`leader_ability_hex_conflict`), ohne Ersatzfeld; bleibt keins, verpufft die Fähigkeit mit `hexConflict`. Mit `arenas: own` können zwei Beschwörungen nicht kollidieren, wohl aber eine Beschwörung und Vex' Schattenschritt. `move` (Vex, E11c4a, R-16.6, F45) mit `target: chosenUnits` und Ziel `moveUnits`/`participatingFreeHex`: Jede gewählte Einheit, die auf dem Brett steht und in dieser Runde kämpft, wird auf das gewählte Arena-Feld gesetzt (auch gegnerische Hälfte und jedes Feld der Mitte), wenn dort bei der Auflösung keine Einheit irgendeines Spielers steht; sonst `leader_ability_move_blocked` (`hexOccupied` bzw. `unitUnavailable`). Summon und move werden gemeinsam geplant, der Feldkonflikt gilt über beide. Die Einheit behält `location` (Ausgangsfeld) und bekommt `unit.shadowStep.hex`; sie kämpft in dieser Runde von dort (`unitArenaHex`, `roundArena`), zählt für Zonen-Ziele in dieser Arena, ihr Ausgangsfeld ist frei (`isArenaHexFree` prüft Einheiten aller Spieler auf dem Feld der gemeinsamen Arena, auch für Geistertrommel und Morgra). Ereignis `unit_shadow_stepped`. `buff`/`grantKeyword` mit `target: chosenUnits` treffen alle gültigen gewählten Einheiten, auch wenn ihre Bewegung scheitert (R-1.9). Am Ende des Aufräumens kehrt sie zurück (`unit_returned`; Ausgangsfeld von anderer eigener Einheit belegt: nächstes freies Feld der Zone, sonst Reserve). `onFrontWinOfChosen` (Beute, E11c4b, F46) merkt bei der Auflösung einen Auslöser für die gültigen gewählten Einheiten vor (auch bei gescheiterter Bewegung, Ereignis `leader_trigger_armed`, Feld `player.chosenFrontWinTrigger`). Gewinnt der Spieler eine Front, an der mindestens eine davon teilnimmt (auch gestorben, auch leere Front; nicht die Mitte), wirken die inneren Effekte einmal je Front direkt nach den `onFrontWin`-Effekten dieser Front (`leader_trigger_fired`; `gainGold` sofort in die Schatzkammer, R-10.3). Der Auslöser verfällt mit der Fähigkeit beim Aufräumen. `base` gilt auf Stufe 1, `branches[].levels` ab Stufe 2. Zusätzliche Parameter einer Stufe:
- `zones` (Brann): Anzahl wählbarer Zonen
- `hexes` (Ilyra): Anzahl wählbarer Felder
- `count` (Vex): Anzahl bewegbarer Einheiten

Alle drei sind Höchstwerte (mindestens 1, F23). Ohne Angabe gilt 1 bzw. `target.count`.

## Ziele in der Planung

Spieler geben Ziele von Zaubern (`setSpell`, R-7.3) und Anführer-Fähigkeiten (`setLeaderAbility`, R-7.4) als `ActionTarget` an (`src/actions.ts`), geprüft in `src/targets.ts`:

| Ziel-Angabe (`kind`) | Eingabe |
| --- | --- |
| `none` | `{ "kind": "none" }` (bei Zaubern auch weglassen) |
| `hex` | `{ "kind": "hex", "arena", "cell" }` oder mehrere als `{ "kind": "hexes", "hexes": [{ "arena", "cell" }] }` |
| `zone` | `{ "kind": "zone", "arenas": ["left", …] }` |
| `player` | `{ "kind": "player", "player": 0–3 }`, `allowed: neighbors` = linker oder rechter Nachbar im aktiven Ring (R-2.2) |
| `ownCards` | `{ "kind": "ownCards", "cardInstanceIds": [...] }` |
| `moveUnits` | `{ "kind": "moveUnits", "moves": [{ "unitId", "to": { "arena", "cell" } }] }` |

`arena` ist `left`, `right` (die Frontarena der eigenen linken bzw. rechten Zone) oder `center`. `cell` steht in **Arena-Koordinaten**: Frontarena 5 × 6 nach R-3.2 (in `right` ist der Spieler der erste und belegt die Zeilen 0–2, in `left` der zweite mit den Zeilen 3–5), Mittelarena 7 × 7 nach R-3.4. `arenas: own` bzw. `destination: ownFreeHex` erlaubt nur eigene Felder (in der Mitte der eigene Startbereich, F24), `participating` jedes Feld dieser Arenen. `mustBeFree` und Bewegungsziele prüfen beim Planen nur eigene Einheiten.

## Validierung

`loadGameData()` prüft alle Dateien beim Laden (`src/validate.ts`) und wirft bei Fehlern einen `GameDataError` mit allen Fundstellen. Geprüft werden: Pflichtfelder und Datentypen, unbekannte Felder (Tippfehler; Felder mit `_` am Anfang sind Kommentare), jeder `op`, jedes `target`, jeder Auslöser, jede Bedingung, jedes Schlüsselwort, doppelte IDs, alle Verweise auf Rassen, Klassen und Tokens sowie, dass `leaderStart` innerhalb der Frontzone liegt. Wer einen neuen Baustein oder Wert einführt, ergänzt ihn in `src/dataTypes.ts`, in `src/validate.ts` und in dieser Datei.

## ±50-%-Wächter (B-3)

Jede Zahl in `cards.json`, `leaders.json` und `config.json` wird vom Test `packages/engine/src/startValues/startValues.test.ts` gegen die eingefrorene erste Fassung geprüft. Agenten dürfen nur Angriff, Leben, Durchbruch und Effektzahlen (`amount`, bei Anführern auch `count` eines Effekts) sowie die [TUNING]-Werte in `config.json` ändern, höchstens ±50 %. Alle anderen Zahlen (Kosten, alternative Kosten, Reichweite, Panzer, Wirkungsbereiche, Regelwerte in `config.json`) sind Kartentext oder Regel und müssen gleich bleiben (P24, F78). Seit P26 prüft der Wächter auch den Kartentext ohne Zahlen: Jeder Wert, der keine Zahl ist (z. B. `keywords`, `race`, `class`, `pool`, `trigger`, `op`, `stat`, `target`, `duration`, `condition`, Namen), bleibt gleich der eingefrorenen Fassung, und bei jeder Karte und jedem Anführer der ersten Fassung sowie in `config.json` kommt kein Feld, Effekt, Ast oder Fähigkeit hinzu oder fällt weg. Neue Karten oder Anführer mit neuer `id` prüft er nicht; sie kommen über eigene Backlog-Aufgaben. Einzelheiten, [TUNING]-Liste und Ausnahmen (nur mit Jans Freigabe): `packages/engine/src/startValues/README.md`.
