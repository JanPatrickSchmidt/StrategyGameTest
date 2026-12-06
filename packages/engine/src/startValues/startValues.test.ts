import { describe, expect, it } from "vitest";
import currentCards from "../../data/cards.json";
import currentConfig from "../../data/config.json";
import currentLeaders from "../../data/leaders.json";
import startCards from "./cards.json";
import startConfig from "./config.json";
import startLeaders from "./leaders.json";
import { type GuardViolation, checkStartValues, collectNumbers, numberAt, type StartValueOverride, withinFiftyPercent } from "./startValueGuard";
import { CARD_START_OVERRIDES, CONFIG_START_OVERRIDES, LEADER_START_OVERRIDES, TUNING_CONFIG_PATHS } from "./tuning";

type DataSet = { cards: unknown; config: unknown; leaders: unknown };

/** Alle Prüfungen des Wächters für einen Datenstand (Karten über `cards`, Anführer als Liste, [TUNING]-Werte in `config`). */
function guard(now: DataSet): GuardViolation[] {
  return [
    ...checkStartValues(startCards.cards, now.cards, { overrides: CARD_START_OVERRIDES, label: "Karte" }),
    ...checkStartValues(startLeaders, now.leaders, { overrides: LEADER_START_OVERRIDES, label: "Anführer" }),
    ...checkStartValues(startConfig, now.config, {
      paths: TUNING_CONFIG_PATHS.map((t) => t.path),
      overrides: CONFIG_START_OVERRIDES,
      label: "[TUNING]",
    }),
  ];
}

const current: DataSet = { cards: currentCards.cards, config: currentConfig, leaders: currentLeaders };

/** Ein Schritt im Pfad: Listen über `id` oder Index, Objekte über den Schlüssel. */
function step(node: unknown, key: string): unknown {
  if (Array.isArray(node)) {
    return node.find((e: unknown, index: number) => (typeof e === "object" && e !== null && "id" in e ? e.id === key : String(index) === key));
  }
  return typeof node === "object" && node !== null ? (node as Record<string, unknown>)[key] : undefined;
}

/** Kopie der aktuellen Daten, in der die Zahl an `path` (Pfad wie `collectNumbers`) durch `change` ersetzt ist. */
function withChange(part: keyof DataSet, path: string, change: (value: number) => number): DataSet {
  const copy: DataSet = structuredClone(current);
  const keys = path.split(".");
  const last = keys.pop();
  const parent = keys.reduce<unknown>(step, copy[part]);
  if (last === undefined || typeof parent !== "object" || parent === null || Array.isArray(parent)) throw new Error(`Pfad ${path} nicht gefunden`);
  const record = parent as Record<string, unknown>;
  const value = record[last];
  if (typeof value !== "number") throw new Error(`Pfad ${path}: keine Zahl`);
  record[last] = change(value);
  return copy;
}

describe("B-3: ±50-%-Wächter gegen die eingefrorenen Startwerte (P22)", () => {
  it("B-3: alle Zahlen in Karten, Anführern und [TUNING]-Werten bleiben innerhalb ±50 % der eingefrorenen Startwerte", () => {
    expect(guard(current).map((v) => v.message)).toEqual([]);
  });

  it("B-3: der Wächter deckt alle Karten, alle Anführer mit Grundfähigkeit und allen Ästen/Stufen und alle [TUNING]-Werte ab", () => {
    const cardPaths = collectNumbers(startCards.cards).map((l) => l.path);
    const leaderPaths = collectNumbers(startLeaders).map((l) => l.path);
    // Jede Karte der ersten Fassung ist mit mindestens einer Zahl vertreten (Kosten), Einheiten mit allen Kartenwerten.
    for (const card of startCards.cards) {
      expect(cardPaths, card.id).toContain(`${card.id}.cost`);
      if (card.type === "unit") for (const stat of ["attack", "hp", "breakthrough", "range"]) expect(cardPaths).toContain(`${card.id}.stats.${stat}`);
    }
    expect(cardPaths).toContain("goblin_skirmisher.stats.attack");
    expect(cardPaths).toContain("goblin_token.cost");
    expect(cardPaths).toContain("archmage.abilities.0.effects.0.amount");
    // Anführer: alle vier, Grundwerte, Grundfähigkeit, Ast-Zahlen inklusive zones/hexes/count.
    for (const id of ["brann", "ilyra", "morgra", "vex"]) {
      expect(leaderPaths.some((p) => p.startsWith(`${id}.stats.`)), id).toBe(true);
      expect(leaderPaths.some((p) => p.startsWith(`${id}.active.branches.`)), id).toBe(true);
    }
    expect(leaderPaths).toContain("brann.active.base.effects.0.amount");
    expect(leaderPaths).toContain("brann.active.branches.reach.levels.4.zones");
    expect(leaderPaths).toContain("brann.active.branches.might.levels.2.effects.0.amount");
    expect(leaderPaths).toContain("ilyra.active.branches.chain.levels.2.hexes");
    expect(leaderPaths.some((p) => /\.levels\.\d\.count$/.test(p))).toBe(true);
    // [TUNING]: jeder Pfad gibt es in der ersten Fassung und heute.
    for (const { path, rule } of TUNING_CONFIG_PATHS) {
      expect(numberAt(startConfig, path), `${rule} ${path}`).toBeTypeOf("number");
      expect(numberAt(currentConfig, path), `${rule} ${path}`).toBeTypeOf("number");
    }
  });

  it("B-3: die eingefrorenen Daten sind die erste Fassung (Stichproben aus Commit 795d394)", () => {
    expect(numberAt(startCards.cards, "arena_champion.stats.attack")).toBe(6);
    expect(numberAt(startCards.cards, "arena_champion.stats.hp")).toBe(12);
    expect(numberAt(startCards.cards, "archmage.stats.hp")).toBe(8);
    expect(numberAt(startCards.cards, "archmage.abilities.0.effects.0.amount")).toBe(6);
    expect(numberAt(startCards.cards, "moon_priestess.abilities.0.effects.0.amount")).toBe(6);
    expect(numberAt(startConfig, "combat.defaultManaMax")).toBe(100);
    expect(numberAt(startConfig, "starMultiplier.2")).toBe(1.8);
    expect(numberAt(startLeaders, "brann.active.branches.steadfast.levels.4.effects.1.amount")).toBe(10);
  });

  it("B-3: Ausnahmen nur mit Jans Freigabe – F66 manaMax 100 → 30 gilt als neuer Startwert", () => {
    const overrides: StartValueOverride[] = [...CONFIG_START_OVERRIDES, ...CARD_START_OVERRIDES, ...LEADER_START_OVERRIDES];
    for (const o of overrides) expect(o.reason).toMatch(/Jan/);
    expect(CONFIG_START_OVERRIDES).toEqual([expect.objectContaining({ path: "combat.defaultManaMax", start: 30 })]);
    // Ohne Ausnahme fiele manaMax 30 (Start 100) auf.
    expect(checkStartValues(startConfig, currentConfig, { paths: ["combat.defaultManaMax"] })).toHaveLength(1);
    // Auch nach der Ausnahme bleibt manaMax auf ±50 % von 30 begrenzt.
    const doubled = withChange("config", "combat.defaultManaMax", (v) => v * 3);
    expect(guard(doubled).map((v) => v.path)).toEqual(["combat.defaultManaMax"]);
  });

  it("B-3: Probe – Goblin-Plänkler Angriff verdoppelt fällt mit Karte, Feld, Start und jetzt auf", () => {
    const violations = guard(withChange("cards", "goblin_skirmisher.stats.attack", (v) => v * 2));
    expect(violations).toHaveLength(1);
    expect(violations[0]?.message).toMatch(/^Karte: goblin_skirmisher\.stats\.attack: Start \d+, jetzt \d+ – außerhalb ±50 %/);
  });

  it("B-3: Probe – Ilyra Ast-Schaden verdoppelt fällt auf", () => {
    const violations = guard(withChange("leaders", "ilyra.active.branches.chain.levels.3.effects.0.amount", (v) => v * 2));
    expect(violations.map((v) => v.message)).toEqual([
      "Anführer: ilyra.active.branches.chain.levels.3.effects.0.amount: Start 5, jetzt 10 – außerhalb ±50 % (erlaubt 2.5 bis 7.5)",
    ]);
  });

  it("B-3: Probe – Machtsieg verdoppelt (R-13.3) und Sternfaktor halbiert (R-15.2) fallen auf", () => {
    expect(guard(withChange("config", "powerToWin", (v) => v * 2)).map((v) => v.message)).toEqual([
      "[TUNING]: powerToWin: Start 5, jetzt 10 – außerhalb ±50 % (erlaubt 2.5 bis 7.5)",
    ]);
    expect(guard(withChange("config", "starMultiplier.3", () => 1.5)).map((v) => v.path)).toEqual(["starMultiplier.3"]);
  });

  it("B-3: Probe – entfernte Zahl und Startwert 0 fallen auf, neue Zahlen ohne Startwert nicht", () => {
    const removed = structuredClone(current);
    removed.cards = (currentCards.cards as readonly { id: string }[]).filter((c) => c.id !== "fence");
    expect(guard(removed).some((v) => v.message.startsWith("Karte: fence.cost: Zahl fehlt"))).toBe(true);
    // Ahnenpfahl hat Angriff 0: jede Änderung liegt außerhalb ±50 %.
    expect(guard(withChange("cards", "ancestor_pole.stats.attack", (v) => v + 1)).map((v) => v.path)).toEqual(["ancestor_pole.stats.attack"]);
    const added = structuredClone(current);
    added.cards = [...currentCards.cards, { id: "new_card", cost: 99 }];
    expect(guard(added)).toEqual([]);
  });

  it("B-3: Grenzen – genau ±50 % sind erlaubt, darüber nicht", () => {
    expect(withinFiftyPercent(4, 2)).toBe(true);
    expect(withinFiftyPercent(4, 6)).toBe(true);
    expect(withinFiftyPercent(4, 1)).toBe(false);
    expect(withinFiftyPercent(4, 7)).toBe(false);
    expect(withinFiftyPercent(1.8, 2.7)).toBe(true);
    expect(withinFiftyPercent(0.3, 0.46)).toBe(false);
    expect(withinFiftyPercent(0, 0)).toBe(true);
    expect(withinFiftyPercent(-2, -3)).toBe(true);
    expect(withinFiftyPercent(-2, -4)).toBe(false);
  });
});
