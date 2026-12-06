# Eingefrorene Startwerte (±50-%-Wächter, B-3)

Die drei JSON-Dateien in diesem Ordner sind die **erste Fassung** der Spieldaten, byte-gleich aus Commit `795d394`
(`git show 795d394:packages/engine/data/cards.json` usw.; `leaders.json` ist dort ebenfalls die erste Fassung).
Sie dienen nur dem Test `startValues.test.ts` und werden **nie geändert** und nicht über `index.ts` exportiert.

- `startValueGuard.ts` sammelt alle Zahlen (Pfade über `id` bzw. Index, z. B. `goblin_skirmisher.stats.attack`,
  `ilyra.active.branches.chain.levels.3.effects.0.amount`) und meldet jede Zahl außerhalb ±50 % ihres Startwerts.
- Geprüft werden alle Zahlen aller Karten und Anführer (Kartenwerte, Kosten, Fähigkeiten, Zauber, Grundfähigkeit,
  alle Äste und Stufen inkl. `zones`/`hexes`/`count`) und die [TUNING]-Werte der Spec in `config.json`
  (Liste `TUNING_CONFIG_PATHS` in `tuning.ts`; neue [TUNING]-Markierungen dort ergänzen).
- Zahlen der ersten Fassung dürfen nicht verschwinden; neue Zahlen ohne Startwert (neue Inhalte) prüft der Wächter nicht.
- Ausnahmen nur mit Jans Freigabe über `CONFIG_START_OVERRIDES`, `CARD_START_OVERRIDES`, `LEADER_START_OVERRIDES`
  in `tuning.ts`, mit Begründung. Der Wert dort gilt danach als Startwert (z. B. F66: `defaultManaMax` 100 → 30).
