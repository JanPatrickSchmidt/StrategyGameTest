import { describe, expect, it } from "vitest";
import { loadGameData } from "./data";
import { withUnitStats } from "./testData";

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
});
