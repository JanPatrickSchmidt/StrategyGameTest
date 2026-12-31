/**
 * V3e (E-8): Schriftgröße der Texte über den Figuren in der Wiedergabe, als reine Rechnung ohne DOM.
 *
 * Ein Textschild hat eine feste Höhe; die Schrift ist so groß wie möglich (`BADGE_FONT_SHARE` der Höhe) und wird
 * nur verkleinert, wenn der Text sonst nicht auf das Schild passt. Kurze Texte wie „−4“ passen immer, lange wie
 * „Evolution: Bannerknappe“ wurden bisher stark verkleinert (Befund a der Abnahme V3d). Seit V3e wird das Schild
 * eines Wiedergabe-Texts stattdessen so weit verbreitert (`effectTextWiden`), dass die Schrift so groß bleibt wie
 * bei einer Schadenszahl – höchstens um `EFFECT_TEXT_MAX_WIDEN`.
 */

/** Anteil der Schildhöhe, den die Schrift höchstens einnimmt. */
export const BADGE_FONT_SHARE = 0.62;
/** Anteil der Schildbreite, den der Text höchstens einnimmt. */
export const BADGE_FIT_SHARE = 0.94;
/** Höchstens so viel breiter als das Grundschild wird ein Wiedergabe-Text. */
export const EFFECT_TEXT_MAX_WIDEN = 4;

/** Volle Schriftgröße (in Bildpunkten der Textur) für ein Schild dieser Höhe. */
export function badgeFullFontPx(pixelHeight: number): number {
  return Math.round(pixelHeight * BADGE_FONT_SHARE);
}

/**
 * Schriftgröße auf dem Schild: volle Größe, außer der Text (bei voller Größe `widthAtFullFont` breit) passt sonst
 * nicht auf die Breite `pixelWidth`; dann so weit verkleinert, dass er passt.
 */
export function badgeFontPx(widthAtFullFont: number, pixelWidth: number, pixelHeight: number): number {
  const full = badgeFullFontPx(pixelHeight);
  if (widthAtFullFont <= pixelWidth * BADGE_FIT_SHARE) return full;
  return Math.floor((full * pixelWidth * BADGE_FIT_SHARE) / widthAtFullFont);
}

/**
 * Faktor, um den das Schild eines Wiedergabe-Texts breiter wird (Breite, Texturbreite und Seitenverhältnis; die
 * Höhe bleibt), damit der Text in voller Schriftgröße passt: 1 für kurze Texte, höchstens `EFFECT_TEXT_MAX_WIDEN`.
 */
export function effectTextWiden(widthAtFullFont: number, pixelWidth: number): number {
  const needed = widthAtFullFont / (pixelWidth * BADGE_FIT_SHARE);
  return Math.min(EFFECT_TEXT_MAX_WIDEN, Math.max(1, Math.ceil(needed * 100) / 100));
}
