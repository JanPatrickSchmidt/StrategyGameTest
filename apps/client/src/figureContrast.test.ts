import { describe, expect, it } from "vitest";
import { accentAreaBehindOrAbove, figureMaterialLuminance, hexLuminance } from "./figureContrast";
import { type FigureModel, type FigurePart, figureHeight, figureVariant } from "./figureModel";
import { FIGURE_TONES } from "./figureMesh";
import { CODE_FIGURE_KEYS, CODE_FIGURE_PACK } from "./figurePack";

function model(key: string): FigureModel {
  const m = CODE_FIGURE_PACK.model(key);
  if (!m) throw new Error(`kein Modell für ${key}`);
  return m;
}

describe("G2c Erkennbarkeit der Figuren", () => {
  it("G2c: keine Figur ist zu dunkel für das dunkle Brett (mittlere Materialhelligkeit ≥ 0,38; vor G2c bis 0,24)", () => {
    for (const key of CODE_FIGURE_KEYS) expect(figureMaterialLuminance(model(key)), key).toBeGreaterThanOrEqual(0.38);
    // Auch der dunkelste Ton bleibt vom schwarzen Grund unterscheidbar.
    expect(hexLuminance(FIGURE_TONES.dark)).toBeGreaterThan(0.2);
    expect(hexLuminance(FIGURE_TONES.clothDark)).toBeGreaterThan(0.35);
  });

  it("G2c: jede Figur zeigt die Spielerfarbe auch von hinten oder oben (eigene Figuren aus der Spielkamera)", () => {
    for (const key of CODE_FIGURE_KEYS) {
      const m = model(key);
      expect(accentAreaBehindOrAbove(m, figureHeight(m) * 0.6), key).toBeGreaterThan(0.05);
    }
  });

  it("G2c, R-15.1: größere Figuren auf dem Brett – auch der Sockel einer ★3-Figur passt in ihr Hexfeld", () => {
    const inner = Math.sqrt(3) / 2;
    for (const key of CODE_FIGURE_KEYS) {
      for (const variant of [figureVariant(model(key), { stars: 3, leader: false }), figureVariant(model(key), { stars: 1, leader: true })]) {
        const base = variant.parts.filter((p) => p.at[1] < 0.15 && p.shape === "cylinder" && p.size[1] <= 0.08);
        expect(base.length, key).toBeGreaterThan(0);
        for (const p of base) expect(Math.max(p.size[0], p.size[2]) / 2 + Math.hypot(p.at[0], p.at[2]), key).toBeLessThan(inner);
      }
      // ★1 ist größer als die Beschreibung (aus der Spielkamera sonst zu klein).
      expect(figureHeight(figureVariant(model(key), { stars: 1, leader: false })), key).toBeGreaterThan(figureHeight(model(key)) * 1.2);
    }
  });

  it("G2c: ähnliche Paare haben eigene Kennzeichen (Rekrut/Söldner, Lehrling/Taschendieb)", () => {
    const recruit = model("recruit");
    const mercenary = model("mercenary");
    const h = (m: FigureModel) => figureHeight(m);
    // Aufrechter Kegel über dem Kopf (Spitzhut), nicht die nach hinten fallende Kapuzenspitze.
    const hat = (m: FigureModel) => m.parts.some((p: FigurePart) => p.shape === "cylinder" && p.size[2] === 0 && Math.abs(p.rot?.[0] ?? 0) < 0.5 && p.at[1] > h(m) * 0.8);
    // Rekrut: Wimpel in Spielerfarbe seitlich am Speer, hoch über dem Kopf.
    expect(recruit.parts.some((p) => p.tone === "accent" && p.at[1] > h(recruit) * 0.6 && Math.abs(p.at[0]) > 0.15)).toBe(true);
    // Söldner: Helmbusch in Spielerfarbe mittig auf dem Kopf.
    expect(mercenary.parts.some((p) => p.tone === "accent" && p.at[1] > 1.2 && Math.abs(p.at[0]) < 0.01)).toBe(true);
    // Lehrling: Spitzhut (Kegel über dem Kopf); Taschendieb: heller Beutesack auf dem Rücken.
    const apprentice = model("apprentice");
    expect(hat(apprentice)).toBe(true);
    const pickpocket = model("pickpocket");
    expect(pickpocket.parts.some((p) => p.tone === "bone" && p.at[2] < -0.2 && p.size[0] >= 0.45)).toBe(true);
    expect(hat(pickpocket)).toBe(false);
  });
});
