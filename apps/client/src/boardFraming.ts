/**
 * G1g2: Bildausschnitt und Schriftgröße auf dem 3D-Brett (rein, ohne Babylon).
 *
 * - `arenaBounds` umschließt eine Arena samt Figuren mit einer Kugel.
 * - `fitSphere` rechnet den Kameraabstand, bei dem diese Kugel ganz im Bild liegt, und die Verschiebung im Bild
 *   (`screenOffsetY`, Einheit wie Babylons `ArcRotateCamera.targetScreenOffset`), damit die Arena mitten im
 *   sichtbaren Teil steht – also über der Wiedergabe-Leiste, die den unteren Rand des Bretts verdeckt.
 * - `labelScale` vergrößert Beschriftungen so weit, dass sie auf dem Bildschirm eine Mindesthöhe in Bildpunkten haben.
 */
import type { BoardLayout, WorldPoint } from "./boardLayout";

/** Was die Kamera sieht: senkrechter Blickwinkel, Seitenverhältnis, Höhe des Bretts und verdeckter Teil unten. */
export interface FrameView {
  /** Senkrechter Öffnungswinkel der Kamera im Bogenmaß (Babylon: `camera.fov`). */
  fovY: number;
  /** Breite durch Höhe des Bretts. */
  aspect: number;
  /** Höhe des Bretts in CSS-Bildpunkten. */
  heightPx: number;
  /** Vom unteren Rand verdeckte CSS-Bildpunkte (Wiedergabe-Leiste), 0 = nichts verdeckt. */
  occludedBottomPx: number;
}

export interface Framing {
  /** Kameraabstand zum Ziel. */
  radius: number;
  /** Verschiebung des Ziels im Bild nach oben (Kamera-Raum, Babylon `targetScreenOffset.y`). */
  screenOffsetY: number;
}

/** Höhe des Kugelmittelpunkts über dem Brett: etwa halbe Höhe der Figuren mit Schild. */
export const ARENA_FOCUS_HEIGHT = 1;
/** Zuschlag auf den Abstand, damit die Arena nicht am Rand klebt. */
export const FRAME_MARGIN = 1.08;
/** Höchstens dieser Anteil des Bretts darf als verdeckt gelten (sonst bleibt kein Bild übrig). */
const MAX_OCCLUDED = 0.45;

/**
 * Kugel um eine Arena: Mittelpunkt über dem Arena-Mittelpunkt, Radius bis zur äußersten Feldecke (Feldradius
 * `hexSize`) und bis zur Höhe der Figuren samt Schildern.
 */
export function arenaBounds(layout: BoardLayout, arenaId: string): { center: WorldPoint; height: number; radius: number } | null {
  const arena = layout.arenas.find((a) => a.id === arenaId);
  if (!arena) return null;
  let reach = 0;
  for (const c of arena.cells) reach = Math.max(reach, Math.hypot(c.position.x - arena.center.x, c.position.z - arena.center.z));
  const flat = reach + layout.config.hexSize;
  // Figuren mit Schild reichen etwa 3,5 hoch; vom Mittelpunkt in 1 Höhe also 2,5 nach oben.
  return { center: { ...arena.center }, height: ARENA_FOCUS_HEIGHT, radius: Math.hypot(flat, 2.5) };
}

/**
 * Abstand und Bildverschiebung, damit eine Kugel vom Radius `sphereRadius` ganz und mittig im sichtbaren Teil des
 * Bretts liegt (über einem verdeckten unteren Rand). Unabhängig von der Neigung der Kamera.
 */
export function fitSphere(sphereRadius: number, view: FrameView, margin = FRAME_MARGIN): Framing {
  const occluded = view.heightPx > 0 ? Math.min(MAX_OCCLUDED, Math.max(0, view.occludedBottomPx / view.heightPx)) : 0;
  // Sichtbarer Bereich in Bildschirmkoordinaten (−1 unten … 1 oben): von −1 + 2·occluded bis 1.
  const visibleHalf = 1 - occluded;
  const centerNdc = occluded;
  const t = Math.tan(view.fovY / 2);
  // Kugel im Abstand d erscheint unter dem halben Winkel asin(R/d); passt, wenn tan dieses Winkels ≤ Halbbreite.
  const fit = (halfTan: number): number => sphereRadius * Math.sqrt(1 + 1 / (halfTan * halfTan));
  const distance = Math.max(fit(t * visibleHalf), fit(t * Math.max(0.1, view.aspect))) * margin;
  return { radius: distance, screenOffsetY: centerNdc * distance * t };
}

/**
 * Vergrößerung einer Beschriftung der Welthöhe `worldHeight` im Abstand `distance`, damit sie mindestens `minPx`
 * CSS-Bildpunkte hoch erscheint; nie kleiner als 1 (Grundgröße) und nie größer als `maxScale`.
 */
export function labelScale(distance: number, view: Pick<FrameView, "fovY" | "heightPx">, worldHeight: number, minPx: number, maxScale: number): number {
  if (view.heightPx <= 0 || worldHeight <= 0) return 1;
  const worldPerPx = (2 * distance * Math.tan(view.fovY / 2)) / view.heightPx;
  const needed = (minPx * worldPerPx) / worldHeight;
  return Math.min(maxScale, Math.max(1, needed));
}

/**
 * G1g2: Gesamtansicht während der Wiedergabe – Abstand `radius` so weit vergrößern und das Bild so weit nach oben
 * schieben, dass das Brett über dem verdeckten unteren Rand denselben Ausschnitt zeigt wie sonst das ganze Bild.
 */
export function shiftForOcclusion(radius: number, view: FrameView): Framing {
  const occluded = view.heightPx > 0 ? Math.min(MAX_OCCLUDED, Math.max(0, view.occludedBottomPx / view.heightPx)) : 0;
  const distance = radius / (1 - occluded);
  return { radius: distance, screenOffsetY: occluded * distance * Math.tan(view.fovY / 2) };
}
