/**
 * G3a: Licht und Schatten des Bretts als reine Beschreibung (ohne Babylon), damit sich Richtung, Farben und
 * Stärken prüfen lassen. `scene.ts` setzt sie in Babylon-Lichter und einen Schattenerzeuger um.
 *
 * Nach `docs/stil/visuelle-richtung.md`: Dämmerung statt Mittagssonne, warmes Hauptlicht mit weichen Schatten,
 * kühles Gegenlicht, das die Umrisse der Figuren von hinten absetzt; Lesbarkeit geht vor.
 *
 * Die Lichter drehen mit dem Sitz des Betrachters mit (die Kamera schaut aus seiner Ecke): Das Hauptlicht kommt
 * schräg von der Seite der Kamera, so sieht der Spieler die beleuchteten Seiten der Figuren und die Schatten fallen
 * vom Betrachter weg und zur Seite; das Gegenlicht kommt von schräg gegenüber.
 */

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Gerichtetes Licht: `direction` zeigt vom Licht zur Szene (wie bei Babylons `DirectionalLight`), Länge 1. */
export interface DirectionalSpec {
  readonly direction: Vec3;
  readonly color: Rgb;
  readonly intensity: number;
}

/** Himmelslicht von oben (Babylons `HemisphericLight`) für die Grundhelligkeit im Schatten. */
export interface FillSpec {
  readonly sky: Rgb;
  readonly ground: Rgb;
  readonly intensity: number;
}

export interface ShadowSpec {
  /** Kantenlänge der Schattenkarte in Bildpunkten (Zweierpotenz). */
  readonly mapSize: number;
  /** Babylons `darkness`: 0 = schwarzer Schatten, 1 = kein Schatten. */
  readonly darkness: number;
  /** Tiefenversatz gegen Streifen („Schattenakne“). */
  readonly bias: number;
  readonly normalBias: number;
}

export interface BoardLighting {
  readonly key: DirectionalSpec;
  readonly rim: DirectionalSpec;
  readonly fill: FillSpec;
  readonly shadow: ShadowSpec;
  /** Hintergrund hinter dem Brett (Dämmerung). */
  readonly clearColor: Rgb;
}

/** Höhenwinkel des Hauptlichts über dem Boden: tief genug für lange Dämmerungsschatten, hoch genug für Lesbarkeit. */
export const KEY_ELEVATION = (36 * Math.PI) / 180;
/** Um so viel ist das Hauptlicht seitlich gegen die Blickrichtung der Kamera gedreht. */
export const KEY_SIDE_OFFSET = (55 * Math.PI) / 180;
/** Höhenwinkel des Gegenlichts. */
export const RIM_ELEVATION = (28 * Math.PI) / 180;
/** Seitliche Drehung des Gegenlichts (von schräg gegenüber der Kamera, auf der anderen Seite als das Hauptlicht). */
export const RIM_SIDE_OFFSET = (-35 * Math.PI) / 180;

const KEY_COLOR: Rgb = { r: 1, g: 0.8, b: 0.58 };
const RIM_COLOR: Rgb = { r: 0.55, g: 0.68, b: 0.95 };
const FILL_SKY: Rgb = { r: 0.55, g: 0.6, b: 0.72 };
const FILL_GROUND: Rgb = { r: 0.2, g: 0.17, b: 0.14 };
const CLEAR: Rgb = { r: 0.1, g: 0.1, b: 0.11 };

/** Richtung vom Licht zur Szene für ein Licht, das unter `elevation` aus der waagrechten Richtung `azimuth` kommt. */
export function directionFrom(azimuth: number, elevation: number): Vec3 {
  const c = Math.cos(elevation);
  return { x: -Math.cos(azimuth) * c, y: -Math.sin(elevation), z: -Math.sin(azimuth) * c };
}

/**
 * Licht für einen Betrachter, dessen Kamera aus der waagrechten Richtung `viewerAngle` auf die Brettmitte schaut
 * (Babylons `alpha` der `ArcRotateCamera`, siehe `seatAngle`).
 */
export function boardLighting(viewerAngle: number): BoardLighting {
  return {
    key: { direction: directionFrom(viewerAngle + KEY_SIDE_OFFSET, KEY_ELEVATION), color: KEY_COLOR, intensity: 1.15 },
    rim: { direction: directionFrom(viewerAngle + Math.PI + RIM_SIDE_OFFSET, RIM_ELEVATION), color: RIM_COLOR, intensity: 0.45 },
    fill: { sky: FILL_SKY, ground: FILL_GROUND, intensity: 0.42 },
    shadow: { mapSize: 2048, darkness: 0.45, bias: 0.0015, normalBias: 0.02 },
    clearColor: CLEAR,
  };
}

/** Helligkeit (Luminanz nach Rec. 709) einer Farbe. */
export function luminance(c: Rgb): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/**
 * Grobe Helligkeit einer waagrechten Fläche (z. B. ein Hexfeld) unter dem Licht, mit und ohne Schatten des
 * Hauptlichts. Lambert-Anteile wie in Babylons `StandardMaterial`; Babylon dunkelt im Schatten nur bis `darkness`
 * ab, nicht ganz.
 */
export function horizontalBrightness(lighting: BoardLighting, inShadow: boolean): number {
  const up = (d: Vec3): number => Math.max(0, -d.y);
  const key = luminance(lighting.key.color) * lighting.key.intensity * up(lighting.key.direction);
  const rim = luminance(lighting.rim.color) * lighting.rim.intensity * up(lighting.rim.direction);
  const fill = luminance(lighting.fill.sky) * lighting.fill.intensity;
  return fill + rim + key * (inShadow ? lighting.shadow.darkness : 1);
}
