import { describe, expect, it } from "vitest";
import { baseDamage, loadGameData } from "@game/engine";
import { analyzeSeries, parseSeriesArgs, runSeries } from "./series";
import { applyVariant, describeVariant, EMPTY_VARIANT, parseCardOverrides, parseConfigOverrides, scaleBreakthrough, variantTag } from "./variant";

const data = loadGameData();

function unitBreakthrough(d: typeof data, id: string): number {
  const card = d.cards.get(id);
  if (!card || !("stats" in card)) throw new Error(`keine Einheit: ${id}`);
  return card.stats.breakthrough;
}

describe("Messvarianten der Simulationsreihe (B2c1)", () => {
  it("B2c1: --set und --breakthrough-factor werden gelesen, mehrere --set sammeln sich", () => {
    const options = parseSeriesArgs(["--set", "powerToWin=7", "--set", "baseDamage.rampStartsAfterRound=15,baseDamage.perRound=1", "--breakthrough-factor", "0.5"]);
    expect(options.variant.config).toEqual({ powerToWin: 7, "baseDamage.rampStartsAfterRound": 15, "baseDamage.perRound": 1 });
    expect(options.variant.breakthroughFactor).toBe(0.5);
    expect(describeVariant(options.variant)).toBe("powerToWin=7, baseDamage.rampStartsAfterRound=15, baseDamage.perRound=1, Durchbruch ×0.5");
    expect(variantTag(options.variant)).toBe("-powerToWin7-baseDamage_rampStartsAfterRound15-baseDamage_perRound1-bt0.5");
    expect(parseSeriesArgs([]).variant).toEqual(EMPTY_VARIANT);
    expect(() => parseConfigOverrides("powerToWin")).toThrow(/pfad=zahl/);
    expect(() => parseSeriesArgs(["--breakthrough-factor", "0"])).toThrow(/> 0/);
  });

  it("B2c1: eine Variante ändert nur die Kopie, die geladenen Daten bleiben unverändert", () => {
    const before = JSON.stringify({ config: data.config, cards: [...data.cards], leaders: [...data.leaders] });
    const variant = applyVariant(data, { config: { powerToWin: 7 }, breakthroughFactor: 0.5 });
    expect(variant.config.powerToWin).toBe(7);
    expect(data.config.powerToWin).not.toBe(7);
    expect(JSON.stringify({ config: data.config, cards: [...data.cards], leaders: [...data.leaders] })).toBe(before);
    expect(applyVariant(data, EMPTY_VARIANT)).toBe(data);
  });

  it("B2c1: unbekannter oder nicht-numerischer Pfad in --set ist ein Fehler", () => {
    expect(() => applyVariant(data, { config: { doesNotExist: 1 }, breakthroughFactor: null })).toThrow(/keine Zahl/);
    expect(() => applyVariant(data, { config: { baseDamage: 1 }, breakthroughFactor: null })).toThrow(/keine Zahl/);
    expect(() => applyVariant(data, { config: { "center.rewards.9.gold": 1 }, breakthroughFactor: null })).toThrow(/keine Zahl/);
  });

  it("R-10.5: Grundschaden folgt der Variante (Anstieg erst nach Runde 15)", () => {
    const variant = applyVariant(data, { config: { "baseDamage.rampStartsAfterRound": 15 }, breakthroughFactor: null });
    const b = data.config.baseDamage.base;
    expect(baseDamage(variant.config, 15)).toBe(b);
    expect(baseDamage(variant.config, 16)).toBe(b + data.config.baseDamage.perRound);
  });

  it("R-10.1: Durchbruch-Faktor skaliert alle Einheiten und Anführer gerundet, 0 bleibt 0, mindestens 1", () => {
    expect([0, 1, 2, 3, 4, 5].map((v) => scaleBreakthrough(v, 0.5))).toEqual([0, 1, 1, 2, 2, 3]);
    expect(scaleBreakthrough(1, 0.1)).toBe(1);
    const variant = applyVariant(data, { config: {}, breakthroughFactor: 0.5 });
    for (const [id, card] of data.cards) {
      if (!("stats" in card)) continue;
      expect(unitBreakthrough(variant, id)).toBe(scaleBreakthrough(card.stats.breakthrough, 0.5));
    }
    for (const [id, leader] of data.leaders) {
      expect(variant.leaders.get(id)?.stats.breakthrough).toBe(scaleBreakthrough(leader.stats.breakthrough, 0.5));
    }
  });

  it("R-13.3: unerreichbarer Machtsieg in der Variante – die Reihe hat keine Machtsiege mehr", () => {
    const options = { gamesPerSetup: 1, seed: 1, bots: ["greedy" as const] };
    const variant = applyVariant(data, { config: { powerToWin: 999 }, breakthroughFactor: null });
    const report = analyzeSeries(variant, runSeries(variant, options));
    expect(report.games).toBe(24);
    expect(report.victories.find((v) => v.kind === "power")?.games ?? 0).toBe(0);
  });

  it("B2c2: --card setzt Einzelwerte von Karten und Anführern nur in der Kopie, mehrere --card sammeln sich", () => {
    const options = parseSeriesArgs(["--card", "master_thief.stats.breakthrough=3", "--card", "vex.stats.hp=8,spark_rider.stats.breakthrough=2"]);
    expect(options.variant.cards).toEqual({ "master_thief.stats.breakthrough": 3, "vex.stats.hp": 8, "spark_rider.stats.breakthrough": 2 });
    expect(describeVariant(options.variant)).toBe("master_thief.stats.breakthrough=3, vex.stats.hp=8, spark_rider.stats.breakthrough=2");
    expect(variantTag(options.variant)).toBe("-master_thief_breakthrough3-vex_hp8-spark_rider_breakthrough2");
    const before = JSON.stringify({ cards: [...data.cards], leaders: [...data.leaders] });
    const variant = applyVariant(data, options.variant);
    expect(unitBreakthrough(variant, "master_thief")).toBe(3);
    expect(unitBreakthrough(variant, "spark_rider")).toBe(2);
    expect(variant.leaders.get("vex")?.stats.hp).toBe(8);
    expect(unitBreakthrough(variant, "bounty_hunter")).toBe(unitBreakthrough(data, "bounty_hunter"));
    expect(JSON.stringify({ cards: [...data.cards], leaders: [...data.leaders] })).toBe(before);
  });

  it("B2c2: Einzelwert gewinnt gegen den Durchbruch-Faktor", () => {
    const variant = applyVariant(data, { config: {}, breakthroughFactor: 0.5, cards: { "master_thief.stats.breakthrough": 4 } });
    expect(unitBreakthrough(variant, "master_thief")).toBe(4);
    expect(unitBreakthrough(variant, "bounty_hunter")).toBe(scaleBreakthrough(unitBreakthrough(data, "bounty_hunter"), 0.5));
  });

  it("B2c2: unbekannte ID, unbekannter Pfad oder falsche Schreibweise in --card ist ein Fehler", () => {
    expect(() => parseCardOverrides("master_thief=3")).toThrow(/id.pfad=zahl/);
    expect(() => applyVariant(data, { config: {}, breakthroughFactor: null, cards: { "nobody.stats.hp": 1 } })).toThrow(/unbekannte Karte/);
    expect(() => applyVariant(data, { config: {}, breakthroughFactor: null, cards: { "master_thief.stats.speed": 1 } })).toThrow(/keine Zahl in Karte master_thief/);
    expect(() => applyVariant(data, { config: {}, breakthroughFactor: null, cards: { "vex.stats": 1 } })).toThrow(/keine Zahl in Anführer vex/);
  });
});
