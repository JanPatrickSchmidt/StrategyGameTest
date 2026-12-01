import { describe, expect, it } from "vitest";
import { loadGameData } from "./data";
import { withAbilityAmount, withUnitStats } from "./testData";

const data = loadGameData();

describe("P21: feste Testwerte für Regeltests", () => {
  it("P21: withUnitStats setzt nur die genannten Werte und lässt die echten Spieldaten unverändert", () => {
    const original = data.cards.get("recruit");
    if (original?.type !== "unit") throw new Error("recruit fehlt");
    const before = { ...original.stats };
    const test = withUnitStats(data, { recruit: { hp: before.hp + 7 } });
    const changed = test.cards.get("recruit");
    if (changed?.type !== "unit") throw new Error("recruit fehlt");
    expect(changed.stats).toEqual({ ...before, hp: before.hp + 7 });
    expect(original.stats).toEqual(before);
    expect(data.cards.get("recruit")).toBe(original);
    expect(test.cards.get("squire")).toBe(data.cards.get("squire"));
    expect(test.config).toBe(data.config);
  });

  it("P21: withUnitStats lehnt unbekannte Karten und Zauber ab", () => {
    expect(() => withUnitStats(data, { no_such_card: { hp: 1 } })).toThrow(/keine Einheitenkarte/);
    expect(() => withUnitStats(data, { fireball: { hp: 1 } })).toThrow(/keine Einheitenkarte/);
  });

  it("B0c3c3b: withAbilityAmount setzt nur die Zahl des gewählten Effekts und lässt die echten Spieldaten unverändert", () => {
    const original = data.cards.get("apprentice");
    if (original?.type !== "unit" || !original.abilities) throw new Error("apprentice fehlt");
    const test = withAbilityAmount(data, "apprentice", 7);
    const changed = test.cards.get("apprentice");
    if (changed?.type !== "unit" || !changed.abilities) throw new Error("apprentice fehlt");
    expect(changed.abilities[0]?.effects[0]).toEqual({ ...original.abilities[0]?.effects[0], amount: 7 });
    expect(changed.stats).toEqual(original.stats);
    expect(original.abilities[0]?.effects[0]).not.toMatchObject({ amount: 7 });
    expect(test.cards.get("recruit")).toBe(data.cards.get("recruit"));
  });

  it("B0c3c3b: withAbilityAmount lehnt Karten ohne passenden Effekt ab", () => {
    expect(() => withAbilityAmount(data, "recruit", 1)).toThrow(/keinen Effekt/);
    expect(() => withAbilityAmount(data, "fireball", 1)).toThrow(/keine Einheitenkarte/);
  });
});
