import { describe, expect, it } from "vitest";
import { type EvolutionData, fighterFromData, type GameData, loadGameData, type UnitCard } from "@game/engine";
import { emptyTally, type Tally } from "./calibration";
import {
  DEFAULT_EVOLUTION_CALIBRATION_OPTIONS,
  EVOLUTION_TARGETS,
  type EvolutionCalibrationOptions,
  type EvolutionCalibrationResult,
  evolutionAverages,
  evolutionCalibrationCards,
  evolutionCsv,
  evolutionProbes,
  evolutionSeedOutliers,
  type EvolutionProbeRow,
  evolutionVerdict,
  formUnit,
  parseEvolutionCalibrationArgs,
  poolEvolutionResults,
  runEvolutionCalibration,
  stage3Stars,
  summarizeEvolutionCalibration,
  summarizeEvolutionSeeds,
} from "./evolutionCalibration";
import { withEvolution } from "./variant";

const data = loadGameData();

function options(partial: Partial<EvolutionCalibrationOptions> = {}): EvolutionCalibrationOptions {
  return { ...DEFAULT_EVOLUTION_CALIBRATION_OPTIONS, maxUnits: data.config.boardCapacity, repeats: 20, ...partial };
}

function unitCard(id: string): UnitCard {
  const card = data.cards.get(id);
  if (card?.type !== "unit") throw new Error(id);
  return card;
}

/** Kopie der Spieldaten, in der der Rekrut die angegebenen Äste hat. */
function withRecruitEvolution(evolution: EvolutionData): GameData {
  const cards = new Map(data.cards);
  cards.set("recruit", { ...unitCard("recruit"), evolution });
  return { ...data, cards };
}

function branches(a: number, b: number): EvolutionData {
  const stage = (attack: number) => ({ name: `+${attack}`, stats: { attack, hp: attack } });
  return {
    draft: true,
    branches: {
      A: { name: "A", stages: { "2": stage(a), "3": stage(a + 1) } },
      B: { name: "B", stages: { "2": stage(b), "3": stage(b + 1) } },
    },
  };
}

function tally(rate: number, pairs = 1000): Tally {
  const fights = pairs * 2;
  const wins = Math.round(rate * fights);
  return { fights, wins, draws: 0, losses: fights - wins, pairs };
}

describe("Evolutions-Kalibrierung (V2e1, E-6)", () => {
  it("V2e1/E-2: je Karte sechs Proben, Stufe 3 im Stern von stage3MinStars (★2)", () => {
    const probes = evolutionProbes(data);
    expect(probes.map((p) => `${p.kind}:${p.form.stars}/${p.form.stage}${p.form.branch}-${p.versus.stage}${p.versus.branch ?? "-"}`)).toEqual([
      "stage:1/2A-1-",
      "stage:1/2B-1-",
      "stage:2/3A-1-",
      "stage:2/3B-1-",
      "branches:1/2A-2B",
      "branches:2/3A-3B",
    ]);
    // Die Vergleichsseite hat immer denselben Stern wie die gemessene Seite.
    for (const p of probes) expect(p.versus.stars).toBe(p.form.stars);
    expect(stage3Stars(data)).toBe(2);
    const tooHigh = { ...data, config: { ...data.config, evolution: { ...data.config.evolution, stage3MinStars: 3 } } };
    expect(() => stage3Stars(tooHigh)).toThrow(RangeError);
  });

  it("V2e1: alle Einheitenkarten mit Ästen außer Tokens, Filter nach ID, unbekannte ID abgelehnt", () => {
    const cards = evolutionCalibrationCards(data);
    expect(cards.length).toBeGreaterThan(20);
    expect(cards.every((c) => c.evolution !== undefined && c.pool !== "token")).toBe(true);
    expect(evolutionCalibrationCards(data, ["mercenary"]).map((c) => c.id)).toEqual(["mercenary"]);
    expect(() => evolutionCalibrationCards(data, ["fireball"])).toThrow(RangeError);
  });

  it("E-3/E-6: die Form trägt Stufe und Ast in den Kampf, die Werte wachsen nur mit eingeschaltetem Schalter", () => {
    const card = unitCard("mercenary");
    const base = formUnit(card, { stars: 1, stage: 1, branch: null });
    expect(base.evolution).toBeUndefined();
    const evolved = formUnit(card, { stars: 2, stage: 3, branch: "A" });
    expect(evolved).toEqual({ cardId: "mercenary", stars: 2, value: card.cost * 3, evolution: { stage: 3, branch: "A" } });
    const fighter = (d: GameData, form: typeof evolved) =>
      fighterFromData(d, { id: 1, team: 0, kind: "card", sourceId: card.id, stars: form.stars, pos: { col: 0, row: 0 }, evolution: form.evolution });
    const on = withEvolution(data, true);
    const plain = fighter(on, formUnit(card, { stars: 2, stage: 1, branch: null }));
    const strong = fighter(on, evolved);
    expect(strong.stats.attack).toBeGreaterThan(plain.stats.attack);
    expect(strong.abilities?.length ?? 0).toBeGreaterThan(plain.abilities?.length ?? 0);
    // Schalter aus: dieselbe Form wirkt nicht (E-1, M5).
    expect(fighter(withEvolution(data, false), evolved).stats).toEqual(plain.stats);
  });

  it("V2e1: eine viel stärkere Stufe gewinnt die Stufen-Probe fast immer, der stärkere Ast die Ast-Probe", () => {
    const test = withRecruitEvolution(branches(10, 0));
    const result = runEvolutionCalibration(test, options({ cardIds: ["recruit"], repeats: 30 }));
    const rate = (kind: string, stage: number, branch: string) => {
      const row = result.rows.find((r) => r.kind === kind && r.form.stage === stage && r.form.branch === branch);
      if (!row) throw new Error(`${kind} ${stage} ${branch}`);
      return (row.tally.wins + row.tally.draws / 2) / row.tally.fights;
    };
    expect(rate("stage", 2, "A")).toBeGreaterThan(0.9);
    expect(rate("stage", 3, "A")).toBeGreaterThan(0.9);
    expect(rate("branches", 2, "A")).toBeGreaterThan(0.9);
    expect(rate("branches", 3, "A")).toBeGreaterThan(0.9);
    // Umgekehrt: Ast A schwächer als Ast B.
    const reversed = runEvolutionCalibration(withRecruitEvolution(branches(0, 10)), options({ cardIds: ["recruit"], repeats: 30 }));
    const branchRow = reversed.rows.find((r) => r.kind === "branches" && r.form.stage === 2) as EvolutionProbeRow;
    expect(branchRow.tally.wins).toBeLessThan(branchRow.tally.fights * 0.1);
    expect(result.fights).toBe(6 * 30 * 2);
  });

  it("V2e1: deterministisch, unabhängig vom Kartenfilter, und die Spieldaten bleiben unverändert (Schalter aus)", () => {
    expect(data.config.features.evolution).toBe(false);
    const a = runEvolutionCalibration(data, options({ cardIds: ["recruit", "mercenary"] }));
    const b = runEvolutionCalibration(data, options({ cardIds: ["recruit", "mercenary"] }));
    expect(b.rows).toEqual(a.rows);
    const single = runEvolutionCalibration(data, options({ cardIds: ["mercenary"] }));
    expect(single.rows).toEqual(a.rows.filter((r) => r.cardId === "mercenary"));
    expect(data.config.features.evolution).toBe(false);
    const other = runEvolutionCalibration(data, options({ cardIds: ["mercenary"], seed: 2 }));
    expect(other.rows.map((r) => r.tally)).not.toEqual(single.rows.map((r) => r.tally));
  });

  it("V2e1: Wirkungen außerhalb des Kampfes werden gekennzeichnet (Langfinger, Ast B des Taschendiebs)", () => {
    const result = runEvolutionCalibration(data, options({ cardIds: ["pickpocket"], repeats: 2 }));
    const flagged = result.rows.filter((r) => r.nonCombat).map((r) => `${r.kind}:${r.form.stage}${r.form.branch}`);
    expect(flagged).toEqual(["stage:2B", "stage:3B", "branches:2A", "branches:3A"]);
  });

  it("V2e1: Bewertung nach Zielbereich je Probenart (Vorschlag F90) und Summe über alle Karten", () => {
    expect(EVOLUTION_TARGETS.branches).toEqual({ min: 0.4, max: 0.6 });
    const row = (kind: "stage" | "branches", stage: 2 | 3, rate: number): EvolutionProbeRow => ({
      cardId: "x",
      name: "x",
      cost: 1,
      kind,
      form: { stars: stage === 3 ? 2 : 1, stage, branch: "A" },
      versus: { stars: stage === 3 ? 2 : 1, stage: kind === "stage" ? 1 : stage, branch: kind === "stage" ? null : "B" },
      label: "x",
      tally: tally(rate),
      target: kind === "branches" ? EVOLUTION_TARGETS.branches : stage === 3 ? EVOLUTION_TARGETS.stage3 : EVOLUTION_TARGETS.stage2,
      nonCombat: false,
    });
    expect(evolutionVerdict(row("branches", 2, 0.5))).toBe("ok");
    expect(evolutionVerdict(row("branches", 2, 0.75))).toBe("zu stark");
    expect(evolutionVerdict(row("branches", 3, 0.2))).toBe("zu schwach");
    expect(evolutionVerdict(row("stage", 2, 0.85))).toBe("ok");
    expect(evolutionVerdict(row("stage", 2, 0.6))).toBe("zu schwach");
    expect(evolutionVerdict({ ...row("stage", 2, 0.85), tally: emptyTally() })).toBe("zu wenig Daten");
    const averages = evolutionAverages([row("stage", 2, 0.8), row("stage", 2, 0.9), row("branches", 3, 0.5)]);
    expect(averages.map((a) => `${a.kind}${a.stage}:${a.tally.fights}`)).toEqual(["stage2:4000", "branches3:2000"]);
    expect((averages[0] as { tally: Tally }).tally.wins).toBe(1600 + 1800);
  });

  it("V2e1: CSV mit einer Zeile je Probe und Zusammenfassung mit Zielbereichen", () => {
    const result = runEvolutionCalibration(data, options({ cardIds: ["recruit"], repeats: 2 }));
    const lines = evolutionCsv(result).trim().split("\n");
    expect(lines[0]).toMatch(/^card,name,cost,probe,stars,stage,branch,/);
    expect(lines).toHaveLength(1 + 6);
    expect(lines[1]).toMatch(/^recruit,Rekrut,1,stage,1,2,A,1,,Vorkämpfer,4,2,/);
    const text = summarizeEvolutionCalibration(result);
    expect(text).toContain("F90");
    expect(text).toContain("Ast A gegen Ast B, Stufe 2");
    expect(text).toContain("von 6 Proben");
  });

  it("V2e1: Befehlszeile", () => {
    const o = parseEvolutionCalibrationArgs(["--repeats", "50", "--seed", "3", "--escort", "0,6", "--cards", "recruit, mercenary", "--max-units", "4", "--out", "x"], 5);
    expect(o).toMatchObject({ repeats: 50, seed: 3, escorts: [0, 6], cardIds: ["recruit", "mercenary"], maxUnits: 4, out: "x" });
    const d = parseEvolutionCalibrationArgs([], 5);
    expect(d).toMatchObject({ repeats: 200, seed: 1, escorts: [0, 4, 8], cardIds: [], maxUnits: 5, out: undefined });
    expect(() => parseEvolutionCalibrationArgs(["--repeats", "0"], 5)).toThrow();
    expect(() => parseEvolutionCalibrationArgs(["--cards", ""], 5)).toThrow();
    expect(() => parseEvolutionCalibrationArgs(["--wat"], 5)).toThrow("Unbekannte Option");
  });
});

/** V2e2a: nach der ersten Messung angepasste Karten (Startkarten, Goblins und Menschen). */
const V2E2A_TUNED = ["squire", "pickpocket", "spark_rider", "goblin_skirmisher", "tinker", "curse_weaver", "bounty_hunter"];

describe("Evolutions-Kalibrierung nach dem Anpassen (V2e2a, E-6, E-7)", () => {
  it("V2e2a/E-7: Äste der angepassten Startkarten, Goblins und Menschen ohne Ausreißer (Seed 1, 200 Paarungen); Ausnahme nur Taschendieb Stufe 3 mit Gold-Ast", () => {
    const result = runEvolutionCalibration(data, options({ cardIds: V2E2A_TUNED, repeats: 200 }));
    expect(result.rows).toHaveLength(V2E2A_TUNED.length * 6);
    const outliers = result.rows
      .filter((r) => evolutionVerdict(r) === "zu stark" || evolutionVerdict(r) === "zu schwach")
      .map((r) => `${r.cardId} ${r.kind} ${r.form.stage}${r.form.branch ?? ""}`);
    // Diebesfürst (Ast B) stiehlt und erhält Gold beim Frontsieg; im Kampf darf er schwächer bleiben (V2e2).
    expect(outliers).toEqual(["pickpocket branches 3A"]);
    const exception = result.rows.find((r) => r.cardId === "pickpocket" && r.kind === "branches" && r.form.stage === 3);
    expect(exception?.nonCombat).toBe(true);
    const rate = (r: EvolutionProbeRow) => r.tally.wins / r.tally.fights;
    expect(rate(exception as EvolutionProbeRow)).toBeLessThan(0.75);
  });
});

/** V2e2b: nach der ersten Messung angepasste Karten der Zwerge und Elfen (Donnerbüchse und Waldläuferin waren schon im Ziel). */
const V2E2B_CARDS = ["shieldwall_veteran", "runesmith", "thunder_gun", "ranger", "blade_dancer", "moon_priestess"];

describe("Evolutions-Kalibrierung nach dem Anpassen (V2e2b, E-6, E-7)", () => {
  it("V2e2b/E-7: Äste der Zwerge und Elfen ohne Ausreißer (Seed 1, 200 Paarungen), Ast A gegen Ast B in beiden Stufen zwischen 40 und 60 %", () => {
    const result = runEvolutionCalibration(data, options({ cardIds: V2E2B_CARDS, repeats: 200 }));
    expect(result.rows).toHaveLength(V2E2B_CARDS.length * 6);
    const outliers = result.rows
      .filter((r) => evolutionVerdict(r) === "zu stark" || evolutionVerdict(r) === "zu schwach")
      .map((r) => `${r.cardId} ${r.kind} ${r.form.stage}${r.form.branch ?? ""}`);
    expect(outliers).toEqual([]);
    const rate = (r: EvolutionProbeRow) => r.tally.wins / r.tally.fights;
    for (const row of result.rows.filter((r) => r.kind === "branches")) {
      expect(rate(row), `${row.cardId} Stufe ${row.form.stage}`).toBeGreaterThanOrEqual(0.4);
      expect(rate(row), `${row.cardId} Stufe ${row.form.stage}`).toBeLessThanOrEqual(0.6);
    }
  });
});

/** V2e2c: Klassen-Pool-Karten (alle sieben, auch der schon fast passende Champion der Arena). */
const V2E2C_CARDS = ["banner_bearer", "arena_champion", "archmage", "fence", "master_thief", "ancestor_pole", "soul_shepherd"];

describe("Evolutions-Kalibrierung nach dem Anpassen (V2e2c, E-6, E-7)", () => {
  it("V2e2c/E-7: Äste der Klassen-Pool-Karten ohne Ausreißer (Seed 1, 200 Paarungen); Ausnahme nur Meisterdieb Stufe 2 mit Gold-Ast, Ast A gegen Ast B sonst zwischen 40 und 60 %", () => {
    const result = runEvolutionCalibration(data, options({ cardIds: V2E2C_CARDS, repeats: 200 }));
    expect(result.rows).toHaveLength(V2E2C_CARDS.length * 6);
    const outliers = result.rows
      .filter((r) => evolutionVerdict(r) === "zu stark" || evolutionVerdict(r) === "zu schwach")
      .map((r) => `${r.cardId} ${r.kind} ${r.form.stage}${r.form.branch ?? ""}`);
    // Goldene Hand (Ast A) erhält beim Frontsieg Gold; im Kampf darf sie schwächer bleiben (V2e2). Näher an 50 % kommt
    // sie mit ganzzahligen Zuschlägen nicht: ein Lebenspunkt mehr kippt die Probe auf über 60 % (Bericht V2e2c).
    expect(outliers).toEqual(["master_thief branches 2A"]);
    const rate = (r: EvolutionProbeRow) => r.tally.wins / r.tally.fights;
    for (const row of result.rows.filter((r) => r.kind === "branches" && r.cardId === "master_thief")) {
      expect(row.nonCombat).toBe(true);
      expect(rate(row), `master_thief Stufe ${row.form.stage}`).toBeGreaterThanOrEqual(0.15);
      expect(rate(row), `master_thief Stufe ${row.form.stage}`).toBeLessThanOrEqual(0.5);
    }
    for (const row of result.rows.filter((r) => r.kind === "branches" && r.cardId !== "master_thief")) {
      expect(rate(row), `${row.cardId} Stufe ${row.form.stage}`).toBeGreaterThanOrEqual(0.4);
      expect(rate(row), `${row.cardId} Stufe ${row.form.stage}`).toBeLessThanOrEqual(0.6);
    }
  });
});

describe("Evolutions-Kalibrierung über mehrere Seeds (V2e2d)", () => {
  const cardIds = ["recruit", "mercenary"];
  const runs = [1, 2, 3].map((seed) => runEvolutionCalibration(data, options({ cardIds, repeats: 10, seed })));

  it("V2e2d: --seeds wird gelesen, ohne --seeds bleibt die Liste leer", () => {
    expect(parseEvolutionCalibrationArgs(["--seeds", "1,2,5"], 5).seeds).toEqual([1, 2, 5]);
    expect(parseEvolutionCalibrationArgs([], 5).seeds).toEqual([]);
    expect(() => parseEvolutionCalibrationArgs(["--seeds", "1,x"], 5)).toThrow();
  });

  it("V2e2d: Zusammenfassen addiert die Zählwerke je Probe über alle Seeds", () => {
    const pooled = poolEvolutionResults(runs);
    expect(pooled.rows).toHaveLength(runs[0]?.rows.length ?? -1);
    expect(pooled.fights).toBe(runs.reduce((sum, r) => sum + r.fights, 0));
    pooled.rows.forEach((row, i) => {
      const parts = runs.map((r) => r.rows[i]?.tally as Tally);
      expect(row.tally.fights).toBe(parts.reduce((sum, t) => sum + t.fights, 0));
      expect(row.tally.wins).toBe(parts.reduce((sum, t) => sum + t.wins, 0));
      expect(row.tally.pairs).toBe(parts.reduce((sum, t) => sum + t.pairs, 0));
      expect(row.tally.wins + row.tally.draws + row.tally.losses).toBe(row.tally.fights);
    });
    // Ein Seed allein ergibt dieselben Zählwerke.
    expect(poolEvolutionResults([runs[0] as EvolutionCalibrationResult]).rows.map((r) => r.tally)).toEqual(runs[0]?.rows.map((r) => r.tally));
  });

  it("V2e2d: Läufe mit verschiedenen Karten lassen sich nicht zusammenfassen", () => {
    const other = runEvolutionCalibration(data, options({ cardIds: ["recruit"], repeats: 2 }));
    expect(() => poolEvolutionResults([runs[0] as EvolutionCalibrationResult, other])).toThrow();
    expect(() => poolEvolutionResults([])).toThrow();
  });

  it("V2e2d: Ausreißer je Seed nennen die Seeds, in denen die Probe allein zu stark oder zu schwach ist", () => {
    const withFirst = (r: EvolutionCalibrationResult, wins: number): EvolutionCalibrationResult => ({
      ...r,
      rows: r.rows.map((row, i) => (i === 0 ? { ...row, tally: { ...emptyTally(), fights: 400, wins, losses: 400 - wins, pairs: 200 } } : row)),
    });
    // Erste Probe: Stufe 2 gegen Grundform (Ziel 75–95 %); 400 von 400 Kämpfen ist zu stark, 340 von 400 im Ziel.
    expect(runs[0]?.rows[0]?.kind).toBe("stage");
    const changed = [withFirst(runs[0] as EvolutionCalibrationResult, 400), withFirst(runs[1] as EvolutionCalibrationResult, 340), withFirst(runs[2] as EvolutionCalibrationResult, 400)];
    expect(changed.map((r) => evolutionVerdict(r.rows[0] as EvolutionProbeRow))).toEqual(["zu stark", "ok", "zu stark"]);
    const outliers = evolutionSeedOutliers(changed);
    expect(outliers[0]?.row.label).toBe(runs[0]?.rows[0]?.label);
    expect(outliers[0]?.seeds).toEqual([1, 3]);
  });

  it("V2e2d: Zusammenfassung über Seeds hat eine Spalte je Seed und eine Zeile je Probe", () => {
    const text = summarizeEvolutionSeeds(runs);
    expect(text).toContain("über 3 Seeds (1, 2, 3)");
    expect(text).toContain("| Seed 1 | Seed 2 | Seed 3 | zusammen |");
    const probeLines = text.split("\n").filter((l) => l.startsWith("| Rekrut |") || l.startsWith("| Söldner |"));
    expect(probeLines).toHaveLength(runs[0]?.rows.length ?? -1);
    expect(text).toContain(`Proben je Seed: ${runs[0]?.rows.length}.`);
  });
});
