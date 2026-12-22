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

/** G3d: Punkt im Raum (Welt-Koordinaten wie Babylon: y nach oben). */
export interface WorldPoint3 {
  x: number;
  y: number;
  z: number;
}

/** G3d: Kamera-Einstellung einer Ansicht (Ziel, Abstand, Neigung; der Blickwinkel `alpha` bleibt der des Sitzes). */
export interface ViewFraming {
  target: WorldPoint3;
  radius: number;
  beta: number;
}

/** G3d: Neigung der Ansicht „Eigene Arenen“ – etwas steiler als die Gesamtansicht (0,95). Flacher käme die Kamera auf breiten Brettern näher, die hinteren Felder würden aber schmaler und von Figuren verdeckt; steiler müsste sie weiter weg (bei 0,8 ein Siebtel weiter). */
export const OWN_ARENAS_BETA = 0.9;
/** G3d: Höhe, bis zu der Figuren samt Schild im Bild bleiben sollen (Weltmaß über dem Brett). */
export const OWN_ARENAS_FIGURE_HEIGHT = 2.6;
/** G3d: Zuschlag auf den Abstand, damit die Ansicht nicht am Rand klebt. */
export const OWN_ARENAS_MARGIN = 1.04;

/** G3d: Kennungen der Arenen, in denen der Spieler `viewer` steht: seine beiden Fronten und die Mitte. */
export function ownArenaIds(layout: BoardLayout, viewer: number): string[] {
  return layout.arenas
    .filter((a) => a.kind === "center" || (a.pair !== null && (a.pair.first === viewer || a.pair.second === viewer)))
    .map((a) => a.id);
}

/**
 * G3d: Punkte, die in der Ansicht „Eigene Arenen“ ganz im Bild liegen müssen: alle Feldecken der eigenen Arenen und
 * der eigenen Reserve-Plätze, jeweils am Boden und in Figurenhöhe.
 */
export function ownArenaPoints(layout: BoardLayout, viewer: number, reserve: readonly WorldPoint[]): WorldPoint3[] {
  const ids = new Set(ownArenaIds(layout, viewer));
  const centers: WorldPoint[] = [];
  for (const arena of layout.arenas) if (ids.has(arena.id)) for (const c of arena.cells) centers.push(c.position);
  centers.push(...reserve);
  const h = layout.config.hexSize;
  const points: WorldPoint3[] = [];
  for (const c of centers) {
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k + Math.PI / 6;
      const x = c.x + Math.cos(a) * h;
      const z = c.z + Math.sin(a) * h;
      points.push({ x, y: 0, z }, { x, y: OWN_ARENAS_FIGURE_HEIGHT, z });
    }
  }
  return points;
}

/**
 * G3d: kleinster Kameraabstand, bei dem alle `points` im Bild liegen, wenn die Kamera aus Richtung (`alpha`, `beta`)
 * auf `target` schaut (Babylon `ArcRotateCamera`, senkrechter Öffnungswinkel `view.fovY`, ohne Bildverschiebung).
 */
export function fitPoints(points: readonly WorldPoint3[], target: WorldPoint3, alpha: number, beta: number, view: Pick<FrameView, "fovY" | "aspect">): number {
  // Richtung vom Ziel zur Kamera wie bei Babylon: (cos α · sin β, cos β, sin α · sin β).
  const d = { x: Math.cos(alpha) * Math.sin(beta), y: Math.cos(beta), z: Math.sin(alpha) * Math.sin(beta) };
  // Bild-Oben: Hochachse ohne den Anteil in Blickrichtung; Bild-Rechts senkrecht zu beiden (Vorzeichen egal).
  const upLen = Math.hypot(-d.y * d.x, 1 - d.y * d.y, -d.y * d.z) || 1;
  const u = { x: (-d.y * d.x) / upLen, y: (1 - d.y * d.y) / upLen, z: (-d.y * d.z) / upLen };
  const r = { x: d.y * u.z - d.z * u.y, y: d.z * u.x - d.x * u.z, z: d.x * u.y - d.y * u.x };
  const tanV = Math.tan(view.fovY / 2);
  const tanH = tanV * Math.max(0.1, view.aspect);
  let need = 0;
  for (const p of points) {
    const q = { x: p.x - target.x, y: p.y - target.y, z: p.z - target.z };
    const along = q.x * d.x + q.y * d.y + q.z * d.z;
    const side = Math.abs(q.x * r.x + q.y * r.y + q.z * r.z);
    const up = Math.abs(q.x * u.x + q.y * u.y + q.z * u.z);
    // Tiefe vor der Kamera = Abstand − along; passt, wenn |side| ≤ Tiefe · tanH und |up| ≤ Tiefe · tanV.
    need = Math.max(need, along + side / tanH, along + up / tanV);
  }
  return need;
}

/**
 * G3d: Ansicht „Eigene Arenen“ beim Planen. Die Kamera schaut wie sonst aus der Ecke des Sitzes (`alpha`), etwas
 * steiler, und so nah, dass die beiden eigenen Fronten, die Mitte und die Reserve das Brett füllen. Das Ziel liegt
 * auf der Linie von der Brettmitte zur eigenen Ecke; gewählt wird die Stelle mit dem kleinsten nötigen Abstand
 * (dann steht die Ansicht mittig im Bild).
 */
export function ownArenasFraming(
  layout: BoardLayout,
  viewer: number,
  alpha: number,
  reserve: readonly WorldPoint[],
  view: Pick<FrameView, "fovY" | "aspect">,
  beta = OWN_ARENAS_BETA,
): ViewFraming {
  const points = ownArenaPoints(layout, viewer, reserve);
  const corner = layout.seatCorners[viewer] ?? { x: 0, z: 0 };
  const reach = Math.hypot(corner.x, corner.z);
  const dir = reach > 0 ? { x: corner.x / reach, z: corner.z / reach } : { x: 0, z: 0 };
  let best: ViewFraming | null = null;
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const s = (reach * i) / steps;
    const target = { x: dir.x * s, y: ARENA_FOCUS_HEIGHT, z: dir.z * s };
    const radius = fitPoints(points, target, alpha, beta, view);
    if (!best || radius < best.radius) best = { target, radius, beta };
  }
  const chosen = best ?? { target: { x: 0, y: ARENA_FOCUS_HEIGHT, z: 0 }, radius: layout.radius, beta };
  return { ...chosen, radius: chosen.radius * OWN_ARENAS_MARGIN };
}
