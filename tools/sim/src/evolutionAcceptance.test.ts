import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { type GameData, loadGameData, type UnitCard } from "@game/engine";
import { calibrationCards, type Tally } from "./calibration";
import {
  assessEvolution,
  EVOLUTION_EXCEPTIONS,
  type EvolutionException,
  exceptionMatches,
  parseEvolutionCsv,
  summarizeEvolutionAcceptance,
} from "./evolutionAcceptance";
import {
  DEFAULT_EVOLUTION_CALIBRATION_OPTIONS,
  type EvolutionCalibrationResult,
  evolutionCsv,
  type EvolutionProbeRow,
  EVOLUTION_TARGETS,
  poolEvolutionResults,
} from "./evolutionCalibration";

const data = loadGameData();
const units = calibrationCards(data);

/** Zählwerk mit 2000 Kämpfen und der Siegquote `rate`. */
function tally(rate: number, fights = 2000): Tally {
  const wins = Math.round(rate * fights);
  return { fights, wins, draws: 0, losses: fights - wins, pairs: fights / 2 };
}

function stageRow(cardId: string, stage: 2 | 3, branch: "A" | "B", rate: number, nonCombat = false): EvolutionProbeRow {
  const stars = stage === 3 ? 2 : 1;
  return {
    cardId,
    name: cardId,
    cost: 1,
    kind: "stage",
    form: { stars, stage, branch },
    versus: { stars, stage: 1, branch: null },
    label: `${cardId} ${stage}${branch}`,
    tally: tally(rate),
    target: stage === 3 ? EVOLUTION_TARGETS.stage3 : EVOLUTION_TARGETS.stage2,
    nonCombat,
  };
}

function branchRow(cardId: string, stage: 2 | 3, rate: number, nonCombat = false): EvolutionProbeRow {
  const stars = stage === 3 ? 2 : 1;
  return {
    cardId,
    name: cardId,
    cost: 1,
    kind: "branches",
    form: { stars, stage, branch: "A" },
    versus: { stars, stage, branch: "B" },
    label: `${cardId} A/B`,
    tally: tally(rate),
    target: EVOLUTION_TARGETS.branches,
    nonCombat,
  };
}

/** Alle sechs Proben je Einheitenkarte im Ziel; `override` ersetzt einzelne Zeilen. */
function fullResult(override: (row: EvolutionProbeRow) => EvolutionProbeRow = (r) => r): EvolutionCalibrationResult {
  const rows: EvolutionProbeRow[] = [];
  for (const card of units) {
    rows.push(
      stageRow(card.id, 2, "A", 0.88),
      stageRow(card.id, 2, "B", 0.88),
      stageRow(card.id, 3, "A", 0.97),
      stageRow(card.id, 3, "B", 0.97),
      branchRow(card.id, 2, 0.5),
      branchRow(card.id, 3, 0.5),
    );
  }
  return { options: { ...DEFAULT_EVOLUTION_CALIBRATION_OPTIONS, maxUnits: 5 }, rows: rows.map(override), fights: 0 };
}

function setRate(cardId: string, match: (r: EvolutionProbeRow) => boolean, rate: number, nonCombat = false) {
  return (r: EvolutionProbeRow): EvolutionProbeRow => (r.cardId === cardId && match(r) ? { ...r, tally: tally(rate), nonCombat } : r);
}

const isBranches3 = (r: EvolutionProbeRow) => r.kind === "branches" && r.form.stage === 3;

const strong: EvolutionException = {
  cardId: "recruit",
  kind: "branches",
  stage: 3,
  direction: "zu stark",
  bound: 0.7,
  source: "F00",
  reason: "Test",
};

describe("V2e3: Abnahme V2 der Evolutions-Inhalte", () => {
  it("E-7/B-3: Proben im Ziel oder „unsicher“ bestehen ohne Ausnahme", () => {
    const ok = assessEvolution(data, fullResult(), []);
    expect(ok.passed).toBe(true);
    expect(ok.probes.every((p) => p.status === "im Ziel")).toBe(true);
    const unsure = assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.6)), []);
    expect(unsure.probes.find((p) => p.row.cardId === "recruit" && isBranches3(p.row))?.verdict).toBe("unsicher");
    expect(unsure.passed).toBe(true);
  });

  it("E-7/B-3: Probe außerhalb des Ziels ohne begründete Ausnahme fällt durch, mit Ausnahme besteht", () => {
    const result = fullResult(setRate("recruit", isBranches3, 0.67));
    const without = assessEvolution(data, result, []);
    expect(without.passed).toBe(false);
    const open = without.probes.filter((p) => p.status === "offen");
    expect(open).toHaveLength(1);
    expect(open[0]?.problem).toContain("keine begründete Ausnahme");
    const withException = assessEvolution(data, result, [strong]);
    expect(withException.passed).toBe(true);
    expect(withException.probes.find((p) => p.status === "Ausnahme")?.exception).toBe(strong);
  });

  it("E-7/B-3: Ausnahme gilt nur in ihrer Richtung, nur bis zu ihrer Grenze und nur für ihre Probe", () => {
    expect(assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.3)), [strong]).passed).toBe(false);
    const beyond = assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.75)), [strong]);
    expect(beyond.passed).toBe(false);
    expect(beyond.probes.find((p) => p.status === "offen")?.problem).toContain("Grenze");
    const otherStage = assessEvolution(data, fullResult(setRate("recruit", (r) => r.kind === "branches" && r.form.stage === 2, 0.67)), [strong]);
    expect(otherStage.passed).toBe(false);
    // Stufen-Proben unterscheiden den Ast.
    const stageException: EvolutionException = { ...strong, kind: "stage", stage: 2, branch: "A", bound: 0.99 };
    expect(exceptionMatches(stageException, stageRow("recruit", 2, "A", 0.97))).toBe(true);
    expect(exceptionMatches(stageException, stageRow("recruit", 2, "B", 0.97))).toBe(false);
    expect(exceptionMatches(stageException, branchRow("recruit", 2, 0.5))).toBe(false);
  });

  it("E-6/E-7: Ausnahme mit Wirkung außerhalb des Kampfes gilt nur, wenn die Probe eine solche Wirkung hat", () => {
    const goldException: EvolutionException = { ...strong, nonCombat: true };
    const noGold = assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.67, false)), [goldException]);
    expect(noGold.passed).toBe(false);
    expect(noGold.probes.find((p) => p.status === "offen")?.problem).toContain("außerhalb des Kampfes");
    expect(assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.67, true)), [goldException]).passed).toBe(true);
  });

  it("B-3: nicht mehr gebrauchte und unbekannte Ausnahmen werden gemeldet; unbekannte lassen die Abnahme scheitern", () => {
    const unused = assessEvolution(data, fullResult(), [strong]);
    expect(unused.unusedExceptions).toEqual([strong]);
    expect(unused.passed).toBe(true);
    const unknown = assessEvolution(data, fullResult(), [{ ...strong, cardId: "gibt_es_nicht" }]);
    expect(unknown.unknownExceptions).toHaveLength(1);
    expect(unknown.passed).toBe(false);
  });

  it("E-7: jede Einheitenkarte außer Tokens braucht zwei Äste und eine Messung", () => {
    const recruit = data.cards.get("recruit") as UnitCard;
    const { evolution: _dropped, ...withoutBranches } = recruit;
    const cards = new Map(data.cards);
    cards.set("recruit", withoutBranches as UnitCard);
    const stripped: GameData = { ...data, cards };
    const noBranches = assessEvolution(stripped, fullResult(), []);
    expect(noBranches.passed).toBe(false);
    expect(noBranches.contentIssues.some((i) => i.startsWith("recruit"))).toBe(true);
    const partial = fullResult();
    const missing = assessEvolution(data, { ...partial, rows: partial.rows.filter((r) => r.cardId !== "recruit") }, []);
    expect(missing.unmeasuredCards).toEqual(["recruit"]);
    expect(missing.passed).toBe(false);
  });

  it("B-3: jede Ausnahme in EVOLUTION_EXCEPTIONS nennt eine Einheitenkarte mit Ästen, einen Bezug und eine Grenze außerhalb des Ziels", () => {
    expect(EVOLUTION_EXCEPTIONS.length).toBeGreaterThan(0);
    for (const e of EVOLUTION_EXCEPTIONS) {
      const card = units.find((c) => c.id === e.cardId);
      expect(card?.evolution, e.cardId).toBeDefined();
      expect(e.source).toMatch(/^F\d+$/);
      expect(e.reason.length).toBeGreaterThan(20);
      expect(e.kind === "stage" ? e.branch !== undefined : e.branch === undefined, e.cardId).toBe(true);
      const target = e.kind === "branches" ? EVOLUTION_TARGETS.branches : e.stage === 3 ? EVOLUTION_TARGETS.stage3 : EVOLUTION_TARGETS.stage2;
      if (e.direction === "zu stark") expect(e.bound).toBeGreaterThan(target.max);
      else expect(e.bound).toBeLessThan(target.min);
    }
  });

  it("V2e3/E-7: die Gesamtmessung V2e2d (Seeds 1–5 addiert) besteht mit den begründeten Ausnahmen, ohne sie nicht", () => {
    const csv = readFileSync(resolve(__dirname, "../../../docs/sim/evolution-2026-12-29/evolution.csv"), "utf8");
    const rows = parseEvolutionCsv(csv);
    expect(rows).toHaveLength(units.length * 6);
    const measured: EvolutionCalibrationResult = { options: { ...DEFAULT_EVOLUTION_CALIBRATION_OPTIONS, maxUnits: 5 }, rows, fights: 0 };
    const acceptance = assessEvolution(data, measured);
    expect(acceptance.contentIssues).toEqual([]);
    expect(acceptance.probes.filter((p) => p.status === "offen").map((p) => p.problem)).toEqual([]);
    expect(acceptance.unusedExceptions).toEqual([]);
    expect(acceptance.passed).toBe(true);
    expect(acceptance.probes.filter((p) => p.status === "Ausnahme")).toHaveLength(EVOLUTION_EXCEPTIONS.length);
    const without = assessEvolution(data, measured, []);
    expect(without.probes.filter((p) => p.status === "offen")).toHaveLength(EVOLUTION_EXCEPTIONS.length);
  });

  it("V2e3: eine CSV der Kalibrierung lässt sich verlustfrei zurücklesen", () => {
    const result = fullResult(setRate("recruit", isBranches3, 0.67, true));
    const pooled = poolEvolutionResults([result]);
    const back = parseEvolutionCsv(evolutionCsv(pooled));
    expect(back).toEqual(pooled.rows);
  });

  it("V2e3: Zusammenfassung nennt das Ergebnis, die Ausnahmen mit Bezug und offene Proben", () => {
    const passed = summarizeEvolutionAcceptance(assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.67)), [strong]));
    expect(passed).toContain("bestanden");
    expect(passed).toContain("F00");
    expect(passed).toContain("zwei Äste");
    const failed = summarizeEvolutionAcceptance(assessEvolution(data, fullResult(setRate("recruit", isBranches3, 0.67)), []));
    expect(failed).toContain("nicht bestanden");
    expect(failed).toContain("keine begründete Ausnahme");
  });
});
