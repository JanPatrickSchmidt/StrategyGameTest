import type { RangeRelease, StartValueOverride, StructureOverride } from "./startValueGuard";

/**
 * Die mit [TUNING] markierten Werte der Spec und ihr Pfad in `config.json`.
 * Nur diese Konfigurationswerte dürfen Agenten ändern (±50 %); alles andere in `config.json` ist eine Regel.
 * Neue [TUNING]-Markierungen in der Spec hier ergänzen.
 */
export const TUNING_CONFIG_PATHS: readonly { path: string; rule: string }[] = [
  { path: "reserveSlots", rule: "R-3.5" },
  { path: "boardCapacity", rule: "R-3.6" },
  { path: "interestPer", rule: "R-6.1" },
  { path: "interestMax", rule: "R-6.1" },
  { path: "spellSlots.pre", rule: "R-7.3" },
  { path: "spellSlots.post", rule: "R-7.3" },
  { path: "combat.defaultManaMax", rule: "R-9.2" },
  { path: "combat.maxTicks", rule: "R-9.3" },
  { path: "emptyFrontLoot", rule: "R-10.2" },
  { path: "center.rewards.0.gold", rule: "R-10.4" },
  { path: "center.rewards.1.gold", rule: "R-10.4" },
  { path: "center.rewards.1.cards", rule: "R-10.4" },
  { path: "center.rewards.2.gold", rule: "R-10.4" },
  { path: "center.rewards.2.cards", rule: "R-10.4" },
  { path: "center.rewards.2.power", rule: "R-10.4" },
  { path: "baseDamage.base", rule: "R-10.5" },
  { path: "baseDamage.rampStartsAfterRound", rule: "R-10.5" },
  { path: "baseDamage.perRound", rule: "R-10.5" },
  { path: "streakGold.0.minStreak", rule: "R-10.6" },
  { path: "streakGold.0.gold", rule: "R-10.6" },
  { path: "streakGold.1.minStreak", rule: "R-10.6" },
  { path: "streakGold.1.gold", rule: "R-10.6" },
  { path: "streakGold.2.minStreak", rule: "R-10.6" },
  { path: "streakGold.2.gold", rule: "R-10.6" },
  { path: "handSize", rule: "R-12.6" },
  { path: "powerToWin", rule: "R-13.3" },
  { path: "maxRounds", rule: "R-13.5" },
  { path: "starMultiplier.1", rule: "R-15.2" },
  { path: "starMultiplier.2", rule: "R-15.2" },
  { path: "starMultiplier.3", rule: "R-15.2" },
  { path: "leader.levelThresholds.2", rule: "R-16.1" },
  { path: "leader.levelThresholds.3", rule: "R-16.1" },
  { path: "leader.levelThresholds.4", rule: "R-16.1" },
  { path: "leader.level3StatBonus", rule: "R-16.3" },
];

const TUNING_PATH_SET: ReadonlySet<string> = new Set(TUNING_CONFIG_PATHS.map((t) => t.path));

/** Ist der Pfad in `config.json` ein [TUNING]-Wert (±50 %)? Alle anderen Zahlen dort sind Regeln und bleiben gleich (P24). */
export function isTuningConfigPath(path: string): boolean {
  return TUNING_PATH_SET.has(path);
}

/**
 * Ausnahmen vom ±50-%-Wächter, nur mit Jans Freigabe. Der angegebene Wert gilt ab dann als Startwert
 * (weitere Änderungen bleiben bei freigegebenen Zahlen auf ±50 % davon begrenzt, bei Regelwerten ganz fest).
 * Gilt für [TUNING]-Werte und für Regelwerte in `config.json`. `manaPerAttack`/`manaPerHitTaken` sind seit F66
 * unverändert; würden sie geändert, bräuchten sie hier eine Ausnahme mit Bezug auf F66 bzw. Jans Freigabe.
 */
export const CONFIG_START_OVERRIDES: readonly StartValueOverride[] = [
  {
    path: "combat.defaultManaMax",
    start: 30,
    reason: "F66 (Jan, 2026-12-01): Mana-Regel freigegeben, Standard-manaMax 100 → 30, siehe docs/ENTSCHEIDUNGEN.md",
  },
];

/** Ausnahmen für Karten (Pfad wie `collectNumbers` über `cards`, z. B. `archmage.stats.hp`). Zurzeit keine. */
export const CARD_START_OVERRIDES: readonly StartValueOverride[] = [];

/** Ausnahmen für Anführer (Pfad z. B. `brann.active.branches.steadfast.levels.2.effects.0.amount`). Zurzeit keine. */
export const LEADER_START_OVERRIDES: readonly StartValueOverride[] = [];

/**
 * Von Jan freigegebene Bereiche für Zahlen in `config.json` (gelten statt ±50 % bzw. statt „Regelwert bleibt gleich“).
 * Erlaubt sind der eingefrorene Startwert und jeder Wert im Bereich (Grenzen eingeschlossen).
 */
export const CONFIG_RANGE_RELEASES: readonly RangeRelease[] = [
  {
    path: "startingLife",
    min: 45,
    max: 60,
    rule: "R-4.3",
    reason: "F76/F74 (Jan, 2026-12-15): Startleben erhöhen, Bereich 45–60, siehe docs/ENTSCHEIDUNGEN.md",
  },
];

/**
 * Ausnahmen vom Text- und Struktur-Wächter (P26), nur mit Jans Freigabe: Kartentext ohne Zahlen (z. B. `keywords`,
 * `trigger`, `target`, `race`) und hinzugefügte oder entfernte Felder, Effekte und Fähigkeiten. Pfad wie `collectLeaves`,
 * `start` ist der Zustand nach der Freigabe (`undefined` = Pfad gibt es nicht mehr). Zurzeit keine.
 */
export const CARD_TEXT_OVERRIDES: readonly StructureOverride[] = [];

/** Wie `CARD_TEXT_OVERRIDES`, für Anführer (Pfad z. B. `vex.active.branches.double.name`). Zurzeit keine. */
/**
 * Felder an bestehenden Karten, die laut Spec die Agenten selbst entwerfen (V2a): Die Evolutions-Äste (`evolution`) entwerfen
 * die Agenten nach `docs/spec/erweiterungen.md` E-7 selbst und markieren sie mit `"draft": true`; Jan überarbeitet sie später.
 * Der Text- und Struktur-Wächter (P26) prüft diese Felder deshalb nicht, solange die eingefrorene Fassung sie nicht enthält.
 * Alle übrigen Felder der Karte bleiben geprüft; die Äste prüft `evolutionContentIssues` (`src/evolutionContent.ts`).
 */
export const CARD_AGENT_CONTENT_FIELDS: readonly { field: string; reason: string }[] = [
  { field: "evolution", reason: "Jan, Spec erweiterungen.md E-7: Agenten entwerfen die Äste selbst (draft: true)" },
];

export const LEADER_TEXT_OVERRIDES: readonly StructureOverride[] = [];

/**
 * Wie `CARD_TEXT_OVERRIDES`, für `config.json` (Nicht-Zahlen-Werte und die Menge der Pfade).
 *
 * Erweiterungen (M5): Jan verlangt im Backlog (M5) und in `docs/spec/erweiterungen.md` für jedes System einen Schalter
 * `features.<name>` in `config.json` (Standard `false`) und legt dort die Startwerte fest. Diese Felder gibt es in der
 * eingefrorenen Fassung nicht; sie werden hier mit den Startwerten der Spec eingetragen. Die [TUNING]-Werte darunter
 * (E-2) prüft `EXTENSION_TUNING_START` (±50 %).
 */
export const CONFIG_TEXT_OVERRIDES: readonly StructureOverride[] = [
  { path: "features.evolution", start: false, reason: "Jan, Backlog M5 und Spec erweiterungen.md (E): erweiterungen.md): Schalter Evolution, Standard aus (V1a)" },
  { path: "evolution.stage2Xp", start: 3, reason: "Jan, Spec erweiterungen.md E-2: Stufe 2 ab 3 XP [TUNING] (V1a)" },
  { path: "evolution.stage3Xp", start: 7, reason: "Jan, Spec erweiterungen.md E-2: Stufe 3 ab 7 XP [TUNING] (V1a)" },
  { path: "evolution.stage3MinStars", start: 2, reason: "Jan, Spec erweiterungen.md E-2: Stufe 3 erst ab ★2, Regelwert (V1a)" },
  { path: "features.worldEvents", start: false, reason: "Jan, Backlog M5 und Spec erweiterungen.md (W): Schalter Weltereignisse, Standard aus (W1a)" },
];

/**
 * Startwerte der [TUNING]-Zahlen aus den Erweiterungen (nicht in der eingefrorenen Fassung): Agenten dürfen sie wie die
 * übrigen [TUNING]-Werte höchstens ±50 % ändern. Alle anderen Zahlen der Erweiterungen in `CONFIG_TEXT_OVERRIDES`
 * sind Regelwerte und bleiben gleich.
 */
export const EXTENSION_TUNING_START: readonly { path: string; start: number; rule: string }[] = [
  { path: "evolution.stage2Xp", start: 3, rule: "E-2" },
  { path: "evolution.stage3Xp", start: 7, rule: "E-2" },
];
