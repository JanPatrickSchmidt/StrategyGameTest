/**
 * Kamerafahrt des 3D-Bretts (C4c1, Befund aus C4d): Die Kamera gleitet weich zu einem Ziel (Arena der laufenden
 * Wiedergabe bzw. Übersicht), ohne ihren Blickwinkel um die Hochachse (`alpha`) zu verändern.
 *
 * Hintergrund: `ArcRotateCamera.target = …` behält die Kameraposition und rechnet daraus `alpha`, `beta` und
 * `radius` neu aus. Wandert das Ziel Bild für Bild, dreht sich dadurch die Blickrichtung mit; nach einer Runde
 * schaute die Kamera nicht mehr aus der eigenen Ecke. Deshalb wird das Ziel mit `setTarget(…, cloneAlphaBetaRadius)`
 * gesetzt.
 */
import { type ArcRotateCamera, Vector3 } from "@babylonjs/core";

export interface CameraGoal {
  readonly target: Vector3;
  readonly radius: number;
  readonly beta?: number;
  /** G1g2: Verschiebung des Ziels im Bild nach oben (`targetScreenOffset.y`); ohne Angabe 0. */
  readonly screenOffsetY?: number;
  /**
   * G3d: Blickwinkel um die Hochachse, zu dem die Kamera mitdreht (auf kürzestem Weg). Ohne Angabe bleibt `alpha`
   * unverändert (Wiedergabe, C4d); gesetzt nur beim Umschalten der Ansicht, das eine gedrehte Kamera zurück in die
   * eigene Ecke bringt.
   */
  readonly alpha?: number;
}

/** G3d: kleinster Winkelunterschied von `from` nach `to` (−π … π). */
export function angleDelta(from: number, to: number): number {
  const full = Math.PI * 2;
  let d = (to - from) % full;
  if (d > Math.PI) d -= full;
  if (d < -Math.PI) d += full;
  return d;
}

/** Zeitkonstante der Fahrt in Millisekunden. */
const GLIDE_MS = 220;

/**
 * Bewegt die Kamera um `dt` Millisekunden auf `goal` zu (Ziel, Abstand, Neigung). `alpha` bleibt unverändert,
 * außer das Ziel nennt einen Blickwinkel (G3d).
 * Liefert `true`, wenn das Ziel erreicht ist.
 */
export function glideCamera(camera: ArcRotateCamera, goal: CameraGoal, dt: number): boolean {
  const k = 1 - Math.exp(-dt / GLIDE_MS);
  const alpha = camera.alpha;
  camera.setTarget(Vector3.Lerp(camera.target, goal.target, k), false, true, true);
  const turn = goal.alpha === undefined ? 0 : angleDelta(alpha, goal.alpha);
  camera.alpha = alpha + turn * k;
  camera.radius += (goal.radius - camera.radius) * k;
  const beta = goal.beta ?? camera.beta;
  camera.beta += (beta - camera.beta) * k;
  const offset = goal.screenOffsetY ?? 0;
  camera.targetScreenOffset.y += (offset - camera.targetScreenOffset.y) * k;
  const settled =
    Math.abs(camera.radius - goal.radius) < 0.05 && Math.abs(camera.beta - beta) < 0.005 && Math.abs(camera.targetScreenOffset.y - offset) < 0.02;
  const turned = goal.alpha === undefined || Math.abs(angleDelta(camera.alpha, goal.alpha)) < 0.005;
  return settled && turned && Vector3.Distance(camera.target, goal.target) < 0.05;
}
