import { describe, expect, it } from "vitest";
import { type GameData, loadGameData, parseGameData, rawGameData } from "@game/engine";
import { checkAcceptance } from "./acceptance";
import { DEFAULT_SIM_OPTIONS, parseArgs, runSimulation, type SimOptions, summarize, toCsv } from "./sim";
import { withEvolution } from "./variant";

/** Spieldaten mit Beispiel-Ästen an allen Karten-Einheiten (echte Äste folgen in V2), Schalter aus. */
function sampleData(): GameData {
  const raw = structuredClone(rawGameData());
  for (const c of (raw.cards as { cards: Record<string, unknown>[] }).cards) {
    if (c.type !== "unit" || c.pool === "token") continue;
    c.evolution = {
      draft: true,
      branches: {
        A: { name: "A", stages: { "2": { name: "A2", stats: { attack: 1 } }, "3": { name: "A3", stats: { attack: 2 } } } },
        B: { name: "B", stages: { "2": { name: "B2", stats: { hp: 2 } }, "3": { name: "B3", stats: { hp: 3, armor: 1 } } } },
      },
    };
  }
  return parseGameData(raw);
}

const SAMPLE = sampleData();
const OPTIONS: SimOptions = { ...DEFAULT_SIM_OPTIONS, games: 8, seed: 11, bots: ["greedy", "random", "greedy", "random"] };

describe("V1e: Simulation mit Evolution", () => {
  it("M5/V1e: --evolution schaltet features.evolution nur für den Lauf ein (Standard aus)", () => {
    expect(parseArgs([]).evolution).toBe(false);
    expect(parseArgs(["--evolution"]).evolution).toBe(true);
    const data = loadGameData();
    expect(data.config.features.evolution).toBe(false);
    expect(withEvolution(data, true).config.features.evolution).toBe(true);
    expect(data.config.features.evolution).toBe(false);
    expect(withEvolution(data, false)).toBe(data);
  });

  it("E-4/M5/V1e: Simulation mit eingeschaltetem Schalter läuft ohne Fehler durch, besteht die Abnahmeprüfung und enthält Evolutionen", () => {
    const result = runSimulation(withEvolution(SAMPLE, true), OPTIONS);
    expect(result.failures).toEqual([]);
    expect(result.games).toHaveLength(OPTIONS.games);
    expect(result.games.every((g) => g.phase === "gameOver" && g.rejectedActions === 0)).toBe(true);
    expect(result.games.reduce((s, g) => s + (g.evolutions ?? 0), 0)).toBeGreaterThan(0);
    expect(summarize(result)).toContain("Evolutionen (unit_evolved):");
    expect(checkAcceptance(withEvolution(SAMPLE, true), result, OPTIONS.games).passed).toBe(true);
  }, 60000);

  it("R-19/V1e: Simulation mit Evolution ist deterministisch (gleiche Optionen = gleiche CSV)", () => {
    const data = withEvolution(SAMPLE, true);
    expect(toCsv(runSimulation(data, OPTIONS))).toBe(toCsv(runSimulation(data, OPTIONS)));
  }, 60000);

  it("M5/V1e: Schalter aus = gleiche CSV wie mit den Daten ohne Äste, keine Evolutionen", () => {
    const off = runSimulation(SAMPLE, OPTIONS);
    expect(toCsv(off)).toBe(toCsv(runSimulation(loadGameData(), OPTIONS)));
    expect(off.games.every((g) => g.evolutions === 0)).toBe(true);
    expect(summarize(off)).not.toContain("Evolutionen");
  }, 60000);

  it("E-7/V2a: Simulation mit den echten Ästen (Schalter an) läuft durch, besteht die Abnahmeprüfung und enthält Evolutionen", () => {
    const data = withEvolution(loadGameData(), true);
    const result = runSimulation(data, OPTIONS);
    expect(result.failures).toEqual([]);
    expect(result.games.every((g) => g.phase === "gameOver" && g.rejectedActions === 0)).toBe(true);
    expect(result.games.reduce((s, g) => s + (g.evolutions ?? 0), 0)).toBeGreaterThan(0);
    expect(checkAcceptance(data, result, OPTIONS.games).passed).toBe(true);
  }, 60000);
});
