import { describe, expect, it } from "vitest";
import { badgeFontPx, badgeFullFontPx, EFFECT_TEXT_MAX_WIDEN, effectTextWiden } from "./effectTextSize";
import { effectStepTexts } from "./roundAnimation";

/** Grundschild eines Wiedergabe-Texts wie in `scene.ts` (384 Bildpunkte breit, Seitenverhältnis 3,5). */
const PIXELS = 384;
const HEIGHT = Math.round(PIXELS / 3.5);
/** Grobe Textbreite fetter Systemschrift (ohne Canvas): etwa 0,6 Schriftgröße je Zeichen. */
const width = (text: string, fontPx: number): number => text.length * 0.6 * fontPx;

/** Schriftgröße eines Wiedergabe-Texts so, wie `scene.ts` sein Schild anlegt und beschriftet. */
function effectFontPx(text: string): number {
  const full = badgeFullFontPx(HEIGHT);
  const widen = effectTextWiden(width(text, full), PIXELS);
  const pixelWidth = Math.ceil(PIXELS * widen);
  const pixelHeight = Math.round(pixelWidth / (3.5 * widen));
  return badgeFontPx(width(text, badgeFullFontPx(pixelHeight)), pixelWidth, pixelHeight);
}

describe("V3e: Größe der Evolutionstexte in der Wiedergabe", () => {
  it("E-8: „Evolution: Name“ und „Evolution bereit“ sind mindestens so groß wie Schadenszahlen", () => {
    const damage = effectStepTexts({ unit: 1, owner: 0, arena: null, kind: "damage", amount: 4, absorbed: 0, hpLoss: 4, hp: 2 })[0]!.text;
    const evolved = effectStepTexts({ unit: 1, owner: 0, arena: null, kind: "evolve", stage: 2, branch: "B", name: "Bannerknappe", auto: false })[0]!.text;
    const ready = effectStepTexts({ unit: 1, owner: 0, arena: null, kind: "evolutionReady", stage: 2 })[0]!.text;
    expect(evolved).toBe("Evolution: Bannerknappe");
    expect(ready).toBe("Evolution bereit");
    expect(effectFontPx(evolved)).toBeGreaterThanOrEqual(effectFontPx(damage));
    expect(effectFontPx(ready)).toBeGreaterThanOrEqual(effectFontPx(damage));
    // Vorher (ohne Verbreitern) war der lange Text deutlich kleiner.
    expect(badgeFontPx(width(evolved, badgeFullFontPx(HEIGHT)), PIXELS, HEIGHT)).toBeLessThan(effectFontPx(damage) * 0.5);
  });

  it("E-8: Kurze Texte behalten ihr Schild, lange werden höchstens um den Höchstfaktor breiter", () => {
    expect(effectTextWiden(width("−4", 68), PIXELS)).toBe(1);
    expect(effectTextWiden(width("+1 XP", 68), PIXELS)).toBe(1);
    const widen = effectTextWiden(width("Evolution: Bannerknappe", 68), PIXELS);
    expect(widen).toBeGreaterThan(2);
    expect(widen).toBeLessThanOrEqual(EFFECT_TEXT_MAX_WIDEN);
    expect(effectTextWiden(width("x".repeat(200), 68), PIXELS)).toBe(EFFECT_TEXT_MAX_WIDEN);
  });

  it("E-8: Schriftgröße auf dem Schild – volle Größe, wenn der Text passt, sonst so verkleinert, dass er passt", () => {
    expect(badgeFontPx(100, 384, 110)).toBe(badgeFullFontPx(110));
    const shrunk = badgeFontPx(1000, 384, 110);
    expect(shrunk).toBeLessThan(badgeFullFontPx(110));
    expect((1000 * shrunk) / badgeFullFontPx(110)).toBeLessThanOrEqual(384 * 0.94);
  });
});
