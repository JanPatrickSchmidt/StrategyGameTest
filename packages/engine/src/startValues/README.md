# Eingefrorene Startwerte (±50-%-Wächter, B-3)

Die drei JSON-Dateien in diesem Ordner sind die **erste Fassung** der Spieldaten, byte-gleich aus Commit `795d394`
(`git show 795d394:packages/engine/data/cards.json` usw.; `leaders.json` ist dort ebenfalls die erste Fassung).
Sie dienen nur dem Test `startValues.test.ts` und werden **nie geändert** und nicht über `index.ts` exportiert.

- `startValueGuard.ts` sammelt alle Zahlen (Pfade über `id` bzw. Index, z. B. `goblin_skirmisher.stats.attack`,
  `ilyra.active.branches.chain.levels.3.effects.0.amount`) und meldet jede Zahl außerhalb ±50 % ihres Startwerts.
- Geprüft werden alle Zahlen aller Karten und Anführer (Kartenwerte, Kosten, Fähigkeiten, Zauber, Grundfähigkeit,
  alle Äste und Stufen inkl. `zones`/`hexes`/`count`) und **alle** Zahlen in `config.json`.
- **Einteilung (P24, B-3, F78):** Nur diese Zahlen dürfen höchstens ±50 % vom Startwert abweichen:
  - Karten (`isTunableCardPath`): `stats.attack`, `stats.hp`, `stats.breakthrough` und `amount` eines Effekts
    (`abilities[].effects[]`, Zauber `effects[]`).
  - Anführer (`isTunableLeaderPath`): `stats.attack`, `stats.hp`, `stats.breakthrough` und `amount`/`count` eines Effekts
    (Fähigkeit, Grundfähigkeit, Äste, Stufen).
  - `config.json`: nur die [TUNING]-Werte der Spec (Liste `TUNING_CONFIG_PATHS` in `tuning.ts`; neue [TUNING]-Markierungen
    dort ergänzen).

  Jede andere Zahl ist Kartentext oder Regel und muss **gleich dem Startwert** bleiben: Kosten, `altCost`, Reichweite,
  Panzer, Gold, Stapelgrößen, Zielanzahl, Ticks, `statOverride`, Wirkungsbereiche (`zones`, `hexes`, Stufen-`count`) und
  alle Regelwerte in `config.json` (z. B. `pileSizeByCost`, `combat.manaPerHitTaken`). Meldung dann
  „nicht freigegeben (B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe)“.
- Bereichsfreigaben (B2d2) von Jan über `CONFIG_RANGE_RELEASES` in `tuning.ts`: erlaubt sind der Startwert und jeder Wert
  im Bereich, z. B. `startingLife` (R-4.3) 30 oder 45–60 (F76/F74). Gilt statt ±50 % bzw. statt „unverändert“.
- Zahlen der ersten Fassung dürfen nicht verschwinden.
- **Kartentext ohne Zahlen und Struktur (P26):** `checkTextAndStructure` sammelt mit `collectLeaves` alle Blätter
  (Zahlen, Text, Wahrheitswerte, `null`; Listen ohne Objekte wie `keywords` als Ganzes; leere Objekte/Listen als Blatt):
  - Jeder Wert, der keine Zahl ist (`keywords`, `race`, `class`, `pool`, `trigger`, `op`, `stat`, `target`, `duration`,
    `condition`, Namen usw.), bleibt gleich dem Startwert. Meldung „Text geändert“.
  - Die Menge der Pfade bleibt gleich: kein Feld, Effekt, Ast oder Fähigkeit kommt hinzu („Feld hinzugefügt“, auch für
    neue Zahlen in bestehenden Karten) oder fällt weg („Feld entfernt“; fehlende Zahlen meldet weiter „Zahl fehlt“).
  - Gilt für jede Karte und jeden Anführer der ersten Fassung (`id`) und für ganz `config.json`. Neue Karten oder Anführer
    mit neuer `id` prüft der Wächter nicht; neue Inhalte kommen über eigene Backlog-Aufgaben (z. B. V2).
  - Ausnahmen nur mit Jans Freigabe über `CARD_TEXT_OVERRIDES`, `LEADER_TEXT_OVERRIDES`, `CONFIG_TEXT_OVERRIDES` in
    `tuning.ts` (Pfad, Zustand nach der Freigabe, `undefined` = Pfad entfällt, Begründung).
- Ausnahmen (für freigegebene und feste Zahlen) nur mit Jans Freigabe über `CONFIG_START_OVERRIDES`, `CARD_START_OVERRIDES`, `LEADER_START_OVERRIDES`
  in `tuning.ts`, mit Begründung. Der Wert dort gilt danach als Startwert (z. B. F66: `defaultManaMax` 100 → 30).
