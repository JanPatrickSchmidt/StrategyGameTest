/**
 * Erkennbarkeit der Figuren (G2c): einfache Kennzahlen aus der Figuren-Beschreibung, damit Figuren sich vom dunklen
 * Brett abheben und die Spielerfarbe auch von hinten oben (Blick auf die eigenen Figuren) zu sehen ist.
 *
 * Rein rechnerisch, ohne Babylon-Szene: Helligkeit je Ton aus `FIGURE_TONES`, Gewicht je Form ≈ ihre Oberfläche.
 */
import { type FigureModel, type FigurePart, type FigureTone, partCorners } from "./figureModel";
import { FIGURE_TONES } from "./figureMesh";

/** Relative Helligkeit (sRGB-Gewichte, ohne Gamma) einer Hex-Farbe, 0 … 1. */
export function hexLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Ungefähre Oberfläche einer Form (für die Gewichtung). */
export function partArea(p: FigurePart): number {
  const [a, b, c] = p.size;
  if (p.shape === "cylinder") return Math.PI * ((a + c) / 2) * b + (Math.PI / 4) * (a * a + c * c);
  if (p.shape === "sphere") return (Math.PI * (a * b + a * c + b * c)) / 3;
  return 2 * (a * b + a * c + b * c);
}

function isAccent(tone: FigureTone): boolean {
  return tone === "accent" || tone === "accentDark";
}

/**
 * Mittlere Helligkeit der Materialtöne einer Figur, gewichtet nach Oberfläche; die Spielerfarbe zählt nicht mit,
 * weil sie je Spieler wechselt.
 */
export function figureMaterialLuminance(model: Pick<FigureModel, "parts">): number {
  let sum = 0;
  let weight = 0;
  for (const p of model.parts) {
    if (isAccent(p.tone)) continue;
    const w = partArea(p);
    sum += w * hexLuminance(FIGURE_TONES[p.tone as Exclude<FigureTone, "accent" | "accentDark">]);
    weight += w;
  }
  return weight === 0 ? 0 : sum / weight;
}

/**
 * Oberfläche der Teile in Spielerfarbe, die bis auf die Rückseite reichen (z < −0,05) oder oben liegen (über
 * `minY`) – also von hinten oben zu sehen sind. Der Sockelrand zählt nicht (Teile unter 0,15).
 */
export function accentAreaBehindOrAbove(model: Pick<FigureModel, "parts">, minY: number): number {
  let accent = 0;
  for (const p of model.parts) {
    if (!isAccent(p.tone) || p.at[1] < 0.15) continue;
    const corners = partCorners(p);
    if (corners.some((c) => c[2] < -0.05) || corners.some((c) => c[1] > minY)) accent += partArea(p);
  }
  return accent;
}
