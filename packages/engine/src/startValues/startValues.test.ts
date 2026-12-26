import { describe, expect, it } from "vitest";
import currentCards from "../../data/cards.json";
import currentConfig from "../../data/config.json";
import currentLeaders from "../../data/leaders.json";
import startCards from "./cards.json";
import startConfig from "./config.json";
import startLeaders from "./leaders.json";
import {
  type GuardViolation,
  checkStartValues,
  checkTextAndStructure,
  collectLeaves,
  collectNumbers,
  isTunableCardPath,
  isTunableLeaderPath,
  numberAt,
  type StartValueOverride,
  withinFiftyPercent,
} from "./startValueGuard";
import {
  CARD_AGENT_CONTENT_FIELDS,
  CARD_START_OVERRIDES,
  CARD_TEXT_OVERRIDES,
  CONFIG_RANGE_RELEASES,
  CONFIG_START_OVERRIDES,
  CONFIG_TEXT_OVERRIDES,
  EXTENSION_TUNING_START,
  isTuningConfigPath,
  LEADER_START_OVERRIDES,
  LEADER_TEXT_OVERRIDES,
  TUNING_CONFIG_PATHS,
} from "./tuning";

const cardContentFields = CARD_AGENT_CONTENT_FIELDS.map((f) => f.field);

type DataSet = { cards: unknown; config: unknown; leaders: unknown };

const ruleConfigPaths = collectNumbers(startConfig)
  .map((l) => l.path)
  .filter((p) => !isTuningConfigPath(p));

/**
 * Alle Prüfungen des Wächters für einen Datenstand: Karten über `cards`, Anführer als Liste, [TUNING]-Werte in `config`
 * (±50 %) und alle übrigen Zahlen in `config` (Regelwerte, unverändert). Bei Karten und Anführern dürfen nur
 * freigegebene Felder abweichen (P24).
 */
function guard(now: DataSet): GuardViolation[] {
  return [
    ...checkStartValues(startCards.cards, now.cards, { overrides: CARD_START_OVERRIDES, label: "Karte", tunable: isTunableCardPath }),
    ...checkStartValues(startLeaders, now.leaders, { overrides: LEADER_START_OVERRIDES, label: "Anführer", tunable: isTunableLeaderPath }),
    ...checkStartValues(startConfig, now.config, {
      paths: TUNING_CONFIG_PATHS.map((t) => t.path),
      overrides: CONFIG_START_OVERRIDES.filter((o) => isTuningConfigPath(o.path)),
      label: "[TUNING]",
    }),
    ...checkStartValues(startConfig, now.config, {
      paths: ruleConfigPaths,
      overrides: CONFIG_START_OVERRIDES.filter((o) => !isTuningConfigPath(o.path)),
      label: "Regelwert",
      tunable: () => false,
      ranges: CONFIG_RANGE_RELEASES,
    }),
    // P26: Kartentext ohne Zahlen und die Menge der Pfade bleiben gleich (neue Karten/Anführer mit neuer id ausgenommen).
    ...checkTextAndStructure(startCards.cards, now.cards, { overrides: CARD_TEXT_OVERRIDES, label: "Karte", onlyStartIds: true, agentContentFields: cardContentFields }),
    ...checkTextAndStructure(startLeaders, now.leaders, { overrides: LEADER_TEXT_OVERRIDES, label: "Anführer", onlyStartIds: true }),
    ...checkTextAndStructure(startConfig, now.config, { overrides: CONFIG_TEXT_OVERRIDES, label: "Konfiguration" }),
    // V1a: Zahlen der Erweiterungen (M5) gegen die Startwerte der Spec; [TUNING] ±50 %, Regelwerte fest.
    ...checkStartValues(extensionStartConfig, now.config, {
      label: "Erweiterung",
      tunable: (path) => EXTENSION_TUNING_START.some((t) => t.path === path),
    }),
  ];
}

/** Startfassung der Erweiterungs-Zahlen in `config.json`, gebaut aus `CONFIG_TEXT_OVERRIDES` (V1a). */
const extensionStartConfig: Record<string, unknown> = {};
for (const o of CONFIG_TEXT_OVERRIDES) {
  if (typeof o.start !== "number") continue;
  const keys = o.path.split(".");
  let node = extensionStartConfig;
  for (const key of keys.slice(0, -1)) {
    node[key] ??= {};
    node = node[key] as Record<string, unknown>;
  }
  node[keys[keys.length - 1] as string] = o.start;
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

/** Kopie der aktuellen Daten, in der `edit` das Objekt an `path` (Pfad wie `collectLeaves`, Listen über id/Index) ändert. */
function withEdit(part: keyof DataSet, path: string, edit: (target: Record<string, unknown>) => void): DataSet {
  const copy: DataSet = structuredClone(current);
  const target = path.split(".").reduce<unknown>(step, copy[part]);
  if (typeof target !== "object" || target === null || Array.isArray(target)) throw new Error(`Pfad ${path} nicht gefunden`);
  edit(target as Record<string, unknown>);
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

  it("B-3: Probe – Machtsieg 10, doppelter Startwert (R-13.3), und Sternfaktor halbiert (R-15.2) fallen auf", () => {
    expect(guard(withChange("config", "powerToWin", () => 10)).map((v) => v.message)).toEqual([
      "[TUNING]: powerToWin: Start 5, jetzt 10 – außerhalb ±50 % (erlaubt 2.5 bis 7.5)",
    ]);
    expect(guard(withChange("config", "starMultiplier.3", () => 1.5)).map((v) => v.path)).toEqual(["starMultiplier.3"]);
  });

  it("B-3: Probe – entfernte Zahl, Startwert 0 und neue Zahl in einer bestehenden Karte fallen auf, eine neue Karte nicht (P26)", () => {
    const removed = structuredClone(current);
    removed.cards = (currentCards.cards as readonly { id: string }[]).filter((c) => c.id !== "fence");
    expect(guard(removed).some((v) => v.message.startsWith("Karte: fence.cost: Zahl fehlt"))).toBe(true);
    // Ahnenpfahl hat Angriff 0: jede Änderung liegt außerhalb ±50 %.
    expect(guard(withChange("cards", "ancestor_pole.stats.attack", (v) => v + 1)).map((v) => v.path)).toEqual(["ancestor_pole.stats.attack"]);
    const added = structuredClone(current);
    added.cards = [...currentCards.cards, { id: "new_card", cost: 99 }];
    expect(guard(added)).toEqual([]);
    // P26: eine neue Zahl in einer bestehenden Karte fällt dagegen auf.
    const extra = withEdit("cards", "recruit.stats", (stats) => {
      stats.armor = 1;
    });
    expect(guard(extra).map((v) => v.message)).toEqual([
      "Karte: recruit.stats.armor: Start (fehlt), jetzt 1 – Feld hinzugefügt, nicht freigegeben (B-3: Kartentext, Änderung nur mit Jans Freigabe)",
    ]);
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

describe("B-3: nur freigegebene Zahlen dürfen sich ändern (P24)", () => {
  const notAllowed = /– nicht freigegeben \(B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe\)$/;

  it("B-3: Einteilung – Angriff, Leben, Durchbruch und Effektzahlen frei, Kosten, Reichweite, Panzer und Wirkungsbereiche fest", () => {
    for (const p of ["recruit.stats.attack", "recruit.stats.hp", "recruit.stats.breakthrough", "archmage.abilities.0.effects.0.amount", "purify.effects.0.amount"]) {
      expect(isTunableCardPath(p), p).toBe(true);
    }
    for (const p of ["archmage.cost", "spark_rider.altCost.bloodToll", "ranger.stats.range", "shieldwall_veteran.stats.armor", "silver.gold", "silver.pileSize", "purify.target.max", "tinker.abilities.0.effects.0.count", "ranger.abilities.0.effects.0.target.count"]) {
      expect(isTunableCardPath(p), p).toBe(false);
    }
    for (const p of ["vex.stats.hp", "brann.active.base.effects.0.amount", "brann.active.branches.steadfast.levels.2.effects.1.amount", "morgra.active.branches.horde.levels.2.effects.0.count"]) {
      expect(isTunableLeaderPath(p), p).toBe(true);
    }
    for (const p of ["ilyra.stats.range", "brann.active.branches.reach.levels.4.zones", "ilyra.active.branches.chain.levels.2.hexes", "brann.abilities.0.effects.0.ticks", "vex.active.branches.double.levels.2.count", "vex.active.target.count"]) {
      expect(isTunableLeaderPath(p), p).toBe(false);
    }
    expect(isTuningConfigPath("powerToWin")).toBe(true);
    expect(isTuningConfigPath("combat.manaPerHitTaken")).toBe(false);
    expect(isTuningConfigPath("pileSizeByCost.0.copies")).toBe(false);
  });

  it("B-3: der heutige Datenstand ändert nur freigegebene Felder (Regelwerte in config.json sind alle geprüft)", () => {
    expect(ruleConfigPaths).toContain("startingLife");
    expect(ruleConfigPaths).toContain("combat.manaPerAttack");
    expect(ruleConfigPaths).toContain("classPoolPileSize");
    expect(ruleConfigPaths).not.toContain("powerToWin");
    expect(guard(current)).toEqual([]);
  });

  it("B-3: Probe – Kosten einer Karte +1 fallen auf", () => {
    expect(guard(withChange("cards", "archmage.cost", (v) => v + 1)).map((v) => v.message)).toEqual([
      expect.stringMatching(/^Karte: archmage\.cost: Start 6, jetzt 7 /),
    ]);
    expect(guard(withChange("cards", "archmage.cost", (v) => v + 1))[0]?.message).toMatch(notAllowed);
    expect(guard(withChange("cards", "spark_rider.altCost.bloodToll", (v) => v + 1)).map((v) => v.path)).toEqual(["spark_rider.altCost.bloodToll"]);
  });

  it("B-3: Probe – Reichweite einer Karte +1 fällt auf", () => {
    const violations = guard(withChange("cards", "archmage.stats.range", (v) => v + 1));
    expect(violations.map((v) => v.path)).toEqual(["archmage.stats.range"]);
    expect(violations[0]?.message).toMatch(notAllowed);
  });

  it("B-3: Probe – Panzer einer Karte +1 fällt auf", () => {
    const violations = guard(withChange("cards", "shieldwall_veteran.stats.armor", (v) => v + 1));
    expect(violations.map((v) => v.message)).toEqual([
      "Karte: shieldwall_veteran.stats.armor: Start 1, jetzt 2 – nicht freigegeben (B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe)",
    ]);
  });

  it("B-3: Probe – Reichweite eines Anführers +1 und ein Wirkungsbereich +1 fallen auf", () => {
    expect(guard(withChange("leaders", "ilyra.stats.range", (v) => v + 1)).map((v) => v.message)).toEqual([
      "Anführer: ilyra.stats.range: Start 3, jetzt 4 – nicht freigegeben (B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe)",
    ]);
    expect(guard(withChange("leaders", "brann.active.branches.reach.levels.4.zones", (v) => v + 1)).map((v) => v.path)).toEqual([
      "brann.active.branches.reach.levels.4.zones",
    ]);
  });

  it("B-3: Probe – pileSizeByCost geändert fällt auf (R-4.5)", () => {
    expect(guard(withChange("config", "pileSizeByCost.0.copies", (v) => v + 2)).map((v) => v.message)).toEqual([
      "Regelwert: pileSizeByCost.0.copies: Start 12, jetzt 14 – nicht freigegeben (B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe)",
    ]);
    expect(guard(withChange("config", "classPoolPileSize", (v) => v + 2)).map((v) => v.path)).toEqual(["classPoolPileSize"]);
  });

  it("B-3: Probe – combat.manaPerHitTaken geändert fällt auf (R-9.2)", () => {
    expect(guard(withChange("config", "combat.manaPerHitTaken", () => 7)).map((v) => v.message)).toEqual([
      "Regelwert: combat.manaPerHitTaken: Start 5, jetzt 7 – nicht freigegeben (B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe)",
    ]);
  });

  it("B-3: Probe – freigegebene Felder bleiben auf ±50 % begrenzt, kleine Änderungen dort sind erlaubt", () => {
    expect(guard(withChange("cards", "archmage.stats.attack", (v) => v + 1))).toEqual([]);
    expect(guard(withChange("leaders", "vex.stats.hp", () => 6))).toEqual([]);
    expect(guard(withChange("leaders", "vex.stats.hp", () => 10)).map((v) => v.path)).toEqual(["vex.stats.hp"]);
  });
});

describe("B-3: Zahlen der Erweiterungen (M5, V1a)", () => {
  it("E-2, B-3: Evolutions-Schwellen sind [TUNING] mit Startwert 3 bzw. 7 und stehen im Wächter", () => {
    expect(EXTENSION_TUNING_START.map((t) => [t.path, t.start])).toEqual([
      ["evolution.stage2Xp", 3],
      ["evolution.stage3Xp", 7],
    ]);
    expect(guard(current)).toEqual([]);
  });

  it("E-2, B-3: Probe – Stufe-2-Schwelle 4 ist erlaubt, 5 (über +50 %) fällt auf", () => {
    const ok = withEdit("config", "evolution", (e) => {
      e.stage2Xp = 4;
    });
    expect(guard(ok)).toEqual([]);
    const tooHigh = withEdit("config", "evolution", (e) => {
      e.stage2Xp = 5;
    });
    expect(guard(tooHigh).map((v) => v.path)).toEqual(["evolution.stage2Xp"]);
  });

  it("E-2, B-3: Probe – Stufe 3 ab ★3 statt ★2 ist eine Regeländerung und fällt auf", () => {
    const changed = withEdit("config", "evolution", (e) => {
      e.stage3MinStars = 3;
    });
    expect(guard(changed).map((v) => v.message).join("\n")).toContain("nicht freigegeben");
  });
});

describe("B-3: von Jan freigegebene Bereiche (B2d2, F76/F74)", () => {
  it("R-4.3, B2d2: Startleben ist ein Regelwert mit Bereichsfreigabe 45–60 (Jan, F76/F74)", () => {
    expect(CONFIG_RANGE_RELEASES).toEqual([expect.objectContaining({ path: "startingLife", min: 45, max: 60, rule: "R-4.3" })]);
    for (const r of CONFIG_RANGE_RELEASES) expect(r.reason).toMatch(/Jan/);
    expect(ruleConfigPaths).toContain("startingLife");
    expect(numberAt(startConfig, "startingLife")).toBe(30);
  });

  it("R-4.3, B2d2: Startleben 45 und 60 (Grenzen) und 50/55 sind erlaubt, der Startwert 30 auch", () => {
    for (const life of [45, 50, 55, 60]) expect(guard(withChange("config", "startingLife", () => life)), String(life)).toEqual([]);
    expect(guard(withChange("config", "startingLife", () => 30))).toEqual([]);
  });

  it("R-4.3, B2d2: Startleben 44 und 61 werden abgelehnt, ebenso 40 (innerhalb ±50 %, aber außerhalb des Bereichs)", () => {
    for (const life of [44, 61, 40, 31]) {
      expect(guard(withChange("config", "startingLife", () => life)).map((v) => v.message), String(life)).toEqual([
        `Regelwert: startingLife: Start 30, jetzt ${life} – außerhalb des freigegebenen Bereichs 45 bis 60 (R-4.3, F76/F74 (Jan, 2026-12-15): Startleben erhöhen, Bereich 45–60, siehe docs/ENTSCHEIDUNGEN.md)`,
      ]);
    }
  });

  it("B2d2: eine Bereichsfreigabe gilt nur für ihren Pfad – andere Regelwerte bleiben fest, Bereich ohne Startwert fällt auf", () => {
    expect(guard(withChange("config", "classPoolPileSize", (v) => v + 1)).map((v) => v.path)).toEqual(["classPoolPileSize"]);
    const release = { path: "gibt_es_nicht", min: 1, max: 2, rule: "R-0", reason: "Probe" };
    expect(checkStartValues(startConfig, currentConfig, { paths: [], ranges: [release] }).map((v) => v.message)).toEqual([
      "gibt_es_nicht: Bereichsfreigabe ohne Startwert",
    ]);
  });
});

describe("B-3: Kartentext ohne Zahlen und Struktur bleiben unverändert (P26)", () => {
  const textRule = "nicht freigegeben (B-3: Kartentext, Änderung nur mit Jans Freigabe)";

  it("B-3: der heutige Datenstand besteht den Text- und Struktur-Wächter (Karten, Anführer, config.json)", () => {
    expect(checkTextAndStructure(startCards.cards, currentCards.cards, { overrides: CARD_TEXT_OVERRIDES, onlyStartIds: true, agentContentFields: cardContentFields })).toEqual([]);
    expect(checkTextAndStructure(startLeaders, currentLeaders, { overrides: LEADER_TEXT_OVERRIDES, onlyStartIds: true })).toEqual([]);
    expect(checkTextAndStructure(startConfig, currentConfig, { overrides: CONFIG_TEXT_OVERRIDES })).toEqual([]);
    expect(guard(current)).toEqual([]);
  });

  it("B-3: Blätter umfassen Text, null, Wahrheitswerte und Listen wie keywords als Ganzes; Kommentare zählen nicht", () => {
    const leaves = new Map(collectLeaves(startCards.cards).map((l) => [l.path, l.value]));
    expect(leaves.get("mercenary.race")).toBe("human");
    expect(leaves.get("recruit.race")).toBeNull();
    expect(leaves.get("blade_dancer.keywords")).toEqual(["firstStrike"]);
    expect(leaves.get("goblin_skirmisher.abilities.0.trigger")).toBe("onDeath");
    expect(leaves.get("archmage.abilities.0.effects.0.amount")).toBe(6);
    expect(collectLeaves(startConfig).some((l) => l.path.startsWith("_"))).toBe(false);
    expect(collectLeaves({ a: [], b: {} })).toEqual([
      { path: "a", value: [] },
      { path: "b", value: {} },
    ]);
  });

  it("B-3: Ausnahmen für Text und Struktur nur mit Jans Freigabe (zurzeit keine)", () => {
    for (const o of [...CARD_TEXT_OVERRIDES, ...LEADER_TEXT_OVERRIDES, ...CONFIG_TEXT_OVERRIDES]) expect(o.reason).toMatch(/Jan/);
    const changed = withEdit("cards", "shieldwall_veteran", (card) => {
      card.keywords = ["firstStrike"];
    });
    const released = [{ path: "shieldwall_veteran.keywords", start: ["firstStrike"], reason: "Probe (Jan)" }];
    expect(checkTextAndStructure(startCards.cards, changed.cards, { overrides: released, onlyStartIds: true, agentContentFields: cardContentFields })).toEqual([]);
    expect(checkTextAndStructure(startCards.cards, changed.cards, { overrides: [], onlyStartIds: true, agentContentFields: cardContentFields })).toHaveLength(1);
  });

  it("E-7/V2a, B-3: Evolutions-Äste an bestehenden Karten prüft der Text-Wächter nicht (Agenten entwerfen sie), alles andere schon", () => {
    for (const f of CARD_AGENT_CONTENT_FIELDS) expect(f.reason).toMatch(/Jan.*E-7/);
    expect(cardContentFields).toEqual(["evolution"]);
    const evolution = { draft: true, branches: { A: { name: "X", stages: { "2": { name: "X" }, "3": { name: "Y" } } } } };
    const withBranches = withEdit("cards", "mercenary", (card) => {
      card.evolution = structuredClone(evolution);
    });
    expect(guard(withBranches)).toEqual([]);
    // Ohne die Ausnahme fiele das neue Feld auf (die Prüfung selbst bleibt scharf).
    expect(checkTextAndStructure(startCards.cards, withBranches.cards, { overrides: CARD_TEXT_OVERRIDES, onlyStartIds: true }).length).toBeGreaterThan(0);
    // Eine gleichzeitige Änderung des Kartentexts fällt weiter auf.
    const both = withEdit("cards", "mercenary", (card) => {
      card.evolution = structuredClone(evolution);
      card.race = "dwarf";
    });
    expect(guard(both).map((v) => v.path)).toEqual(["mercenary.race"]);
    // Ein Feld, das es in der Startfassung schon gibt, bleibt geprüft, auch wenn es als Inhaltsfeld genannt ist.
    const keywordsAsContent = withEdit("cards", "blade_dancer", (card) => {
      card.keywords = [];
    });
    expect(checkTextAndStructure(startCards.cards, keywordsAsContent.cards, { onlyStartIds: true, agentContentFields: [...cardContentFields, "keywords"] })).toHaveLength(1);
  });

  it("B-3: Probe – Schlüsselwort ergänzt (Schildwall-Veteran firstStrike) fällt auf", () => {
    const violations = guard(
      withEdit("cards", "shieldwall_veteran", (card) => {
        card.keywords = ["firstStrike"];
      }),
    );
    expect(violations.map((v) => v.message)).toEqual([
      `Karte: shieldwall_veteran.keywords: Start (fehlt), jetzt ["firstStrike"] – Feld hinzugefügt, ${textRule}`,
    ]);
    // Auch ein weiteres Schlüsselwort in einer bestehenden Liste fällt auf.
    const more = withEdit("cards", "blade_dancer", (card) => {
      card.keywords = ["firstStrike", "taunt"];
    });
    expect(guard(more).map((v) => v.message)).toEqual([
      `Karte: blade_dancer.keywords: Start ["firstStrike"], jetzt ["firstStrike","taunt"] – Text geändert, ${textRule}`,
    ]);
  });

  it("B-3: Probe – Auslöser einer Fähigkeit geändert fällt auf", () => {
    const violations = guard(
      withEdit("cards", "goblin_skirmisher.abilities.0", (ability) => {
        ability.trigger = "onKill";
      }),
    );
    expect(violations.map((v) => v.message)).toEqual([
      `Karte: goblin_skirmisher.abilities.0.trigger: Start "onDeath", jetzt "onKill" – Text geändert, ${textRule}`,
    ]);
  });

  it("B-3: Probe – stat eines Buffs geändert fällt auf", () => {
    const violations = guard(
      withEdit("cards", "runesmith.abilities.0.effects.0", (effect) => {
        effect.stat = "attack";
      }),
    );
    expect(violations.map((v) => v.message)).toEqual([
      `Karte: runesmith.abilities.0.effects.0.stat: Start "armor", jetzt "attack" – Text geändert, ${textRule}`,
    ]);
  });

  it("B-3: Probe – Ziel eines Effekts geändert fällt auf", () => {
    const violations = guard(
      withEdit("cards", "apprentice.abilities.0.effects.0", (effect) => {
        effect.target = "weakestEnemy";
      }),
    );
    expect(violations.map((v) => v.message)).toEqual([
      `Karte: apprentice.abilities.0.effects.0.target: Start "currentTarget", jetzt "weakestEnemy" – Text geändert, ${textRule}`,
    ]);
  });

  it("B-3: Probe – Rasse einer Karte geändert fällt auf (auch von null auf eine Rasse)", () => {
    expect(
      guard(
        withEdit("cards", "mercenary", (card) => {
          card.race = "elf";
        }),
      ).map((v) => v.message),
    ).toEqual([`Karte: mercenary.race: Start "human", jetzt "elf" – Text geändert, ${textRule}`]);
    expect(
      guard(
        withEdit("cards", "recruit", (card) => {
          card.race = "dwarf";
        }),
      ).map((v) => v.path),
    ).toEqual(["recruit.race"]);
  });

  it("B-3: Probe – zusätzlicher Effekt auf einer bestehenden Karte fällt auf (Text und Zahl)", () => {
    const violations = guard(
      withEdit("cards", "goblin_skirmisher.abilities.0", (ability) => {
        (ability.effects as unknown[]).push({ op: "gainGold", amount: 1 });
      }),
    );
    expect(violations.map((v) => v.message)).toEqual([
      `Karte: goblin_skirmisher.abilities.0.effects.1.op: Start (fehlt), jetzt "gainGold" – Feld hinzugefügt, ${textRule}`,
      `Karte: goblin_skirmisher.abilities.0.effects.1.amount: Start (fehlt), jetzt 1 – Feld hinzugefügt, ${textRule}`,
    ]);
  });

  it("B-3: Probe – entfernte Fähigkeit fällt auf (Text über P26, Zahl über „Zahl fehlt“)", () => {
    const violations = guard(
      withEdit("cards", "archmage", (card) => {
        delete card.abilities;
      }),
    );
    const messages = violations.map((v) => v.message);
    expect(messages).toContain("Karte: archmage.abilities.0.effects.0.amount: Zahl fehlt (Start 6)");
    expect(messages).toContain(`Karte: archmage.abilities.0.trigger: Start "onManaFull", jetzt (fehlt) – Feld entfernt, ${textRule}`);
    expect(violations.every((v) => v.path.startsWith("archmage.abilities.0."))).toBe(true);
  });

  it("B-3: Probe – geänderter Text in einem Anführer-Ast fällt auf", () => {
    const violations = guard(
      withEdit("leaders", "brann.active.branches.reach", (branch) => {
        branch.name = "Ferne";
      }),
    );
    expect(violations.map((v) => v.message)).toEqual([`Anführer: brann.active.branches.reach.name: Start "Weite", jetzt "Ferne" – Text geändert, ${textRule}`]);
    const target = guard(
      withEdit("leaders", "brann.active.branches.might.levels.2.effects.0", (effect) => {
        effect.target = "allAllies";
      }),
    );
    expect(target.map((v) => v.path)).toEqual(["brann.active.branches.might.levels.2.effects.0.target"]);
  });

  it("B-3: Probe – Text und neue Felder in config.json fallen auf, eine neue Karte und ein neuer Anführer nicht", () => {
    expect(
      guard(
        withEdit("config", "leaderStart", (start) => {
          start.zone = "right";
        }),
      ).map((v) => v.message),
    ).toEqual([`Konfiguration: leaderStart.zone: Start "left", jetzt "right" – Text geändert, ${textRule}`]);
    expect(
      guard(
        withEdit("config", "combat", (combat) => {
          combat.manaPerKill = 3;
        }),
      ).map((v) => v.path),
    ).toEqual(["combat.manaPerKill"]);
    const added = structuredClone(current);
    added.cards = [...currentCards.cards, { id: "new_card", type: "unit", race: "elf", keywords: ["taunt"], cost: 3 }];
    added.leaders = [...currentLeaders, { id: "new_leader", name: "Neu", stats: { hp: 10 } }];
    expect(guard(added)).toEqual([]);
  });
});
