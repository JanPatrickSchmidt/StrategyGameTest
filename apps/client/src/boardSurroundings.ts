/**
 * G3c: Umgebung um die Arenen als reine Beschreibung (ohne Babylon): Gelände-Rand statt runder Scheibe, Felsen,
 * Geröll und Ascheflächen aus Grundformen, Lebens-Säulen der Spieler als Stein-Obelisken mit Farbband, Reserve-Plätze
 * als Steinplatten und leichter Dunst am Rand. `scene.ts` setzt das mit `boardSurroundingMeshes.ts` in Babylon um.
 *
 * Alles ist deterministisch: Zufall nur über `seededRandom` (kein `Math.random`), gleicher Seed und gleiches Brett =
 * gleiche Umgebung. Die Umgebung hält Abstand zu allem, was man lesen oder anklicken muss: Hexfelder, Säulen,
 * Reserve-Plätze und Arena-Schilder.
 *
 * Nach `docs/stil/visuelle-richtung.md`: gedeckter, abgenutzter Untergrund; Lesbarkeit geht vor.
 */

import { type BoardLayout, locationPosition, seatPillarPosition, type WorldPoint } from "./boardLayout";
import { mixRgb, type Rgb, seededRandom, STONE } from "./boardSurfaces";
import type { PlayerIndex } from "@game/engine";

// ---------------------------------------------------------------------------------------------------------------
// Gelände-Rand
// ---------------------------------------------------------------------------------------------------------------

/** Höhe der Bodenoberfläche (wie die bisherige Bodenscheibe: Oberkante knapp unter den Feldern). */
export const GROUND_TOP = -0.02;
/** Mittlerer Radius des Geländes im Verhältnis zum Brett-Radius (die alte Scheibe hatte 2,0). */
export const GROUND_RADIUS_FACTOR = 2;
/** So weit weicht der Rand höchstens vom mittleren Radius ab (Anteil). */
export const GROUND_EDGE_WOBBLE = 0.13;
/** Punkte auf dem Rand. */
export const GROUND_EDGE_POINTS = 96;
/** So tief fällt der Abbruch am Rand ab, und so weit springt sein Fuß nach außen. */
export const CLIFF_DEPTH = 1.8;
export const CLIFF_OUTSET = 0.9;

/** Rand des Geländes als geschlossener Linienzug (gegen den Uhrzeigersinn ab Osten), ohne doppelten Endpunkt. */
export function groundOutline(boardRadius: number, seed = 3, points = GROUND_EDGE_POINTS): WorldPoint[] {
  const rand = seededRandom(seed);
  // Drei Wellen verschiedener Länge mit festen Phasen ergeben einen unregelmäßigen, aber weichen Rand.
  const waves = [
    { k: 3, amp: 0.06, phase: rand() * Math.PI * 2 },
    { k: 7, amp: 0.04, phase: rand() * Math.PI * 2 },
    { k: 13, amp: 0.02, phase: rand() * Math.PI * 2 },
  ];
  const mean = boardRadius * GROUND_RADIUS_FACTOR;
  const result: WorldPoint[] = [];
  for (let i = 0; i < points; i++) {
    const angle = (i / points) * Math.PI * 2;
    let f = 1;
    for (const w of waves) f += w.amp * Math.sin(w.k * angle + w.phase);
    // feines Zittern je Punkt, damit der Rand wie gebrochenes Gelände aussieht
    f += (rand() - 0.5) * 0.02;
    result.push({ x: Math.cos(angle) * mean * f, z: Math.sin(angle) * mean * f });
  }
  return result;
}

/** Abstand eines Punkts von der Brettmitte. */
export function distanceFromCenter(p: WorldPoint): number {
  return Math.hypot(p.x, p.z);
}

/** Liegt `p` innerhalb des Linienzugs? (Strahlverfahren) */
export function insideOutline(outline: readonly WorldPoint[], p: WorldPoint): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!;
    const b = outline[j]!;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

// ---------------------------------------------------------------------------------------------------------------
// Freizuhaltende Stellen
// ---------------------------------------------------------------------------------------------------------------

/** Kreis, den die Umgebung nicht berühren darf. */
export interface KeepOut {
  readonly at: WorldPoint;
  readonly radius: number;
  readonly what: "cell" | "pillar" | "reserve" | "plate";
}

/** Abstand der Arena-Schilder von der Mitte ihrer Frontarena (wie in `scene.ts`). */
export const PLATE_OUTWARD = 6.2;

/**
 * Was frei bleiben muss: jedes Hexfeld (mit Fuge), jede Säule, jeder Reserve-Platz und der Fuß jedes Arena-Schilds.
 */
export function keepOuts(layout: BoardLayout): KeepOut[] {
  const h = layout.config.hexSize;
  const result: KeepOut[] = [];
  for (const arena of layout.arenas) {
    for (const cell of arena.cells) result.push({ at: cell.position, radius: 1.35 * h, what: "cell" });
    if (arena.kind === "front") {
      result.push({
        at: {
          x: arena.center.x + Math.cos(arena.rotation) * PLATE_OUTWARD,
          z: arena.center.z + Math.sin(arena.rotation) * PLATE_OUTWARD,
        },
        radius: 2.5 * h,
        what: "plate",
      });
    }
  }
  for (let seat = 0; seat < layout.seatCorners.length; seat++) {
    const pillar = seatPillarPosition(layout, seat);
    if (pillar) result.push({ at: pillar, radius: 2.2 * h, what: "pillar" });
    for (let slot = 0; slot < layout.config.reserveSlots; slot++) {
      const pos = locationPosition(layout, seat as PlayerIndex, { zone: "reserve", slot });
      if (pos) result.push({ at: pos, radius: 1.6 * h, what: "reserve" });
    }
  }
  return result;
}

function clear(p: WorldPoint, radius: number, blocked: readonly KeepOut[]): boolean {
  return blocked.every((k) => Math.hypot(p.x - k.at.x, p.z - k.at.z) >= k.radius + radius);
}

// ---------------------------------------------------------------------------------------------------------------
// Felsen, Geröll, Ascheflächen
// ---------------------------------------------------------------------------------------------------------------

/** Farbtöne der Felsen: dunkler, etwas wärmer bzw. kühler als die Felder, damit sie nicht wie Felder wirken. */
export const ROCK_TONES: readonly Rgb[] = [
  mixRgb(STONE, { r: 0.18, g: 0.16, b: 0.14 }, 0.45),
  mixRgb(STONE, { r: 0.22, g: 0.19, b: 0.15 }, 0.55),
  mixRgb(STONE, { r: 0.16, g: 0.17, b: 0.18 }, 0.5),
];
/** Farbe der Ascheflächen (grau, heller als die Erde, dunkler als die Felder). */
export const ASH_COLOR: Rgb = { r: 0.25, g: 0.245, b: 0.24 };

export type DebrisKind = "boulder" | "rubble" | "ash";

/** Ein Stück Umgebung: Grundform an einem Ort, verzerrt und gedreht. */
export interface Debris {
  readonly kind: DebrisKind;
  readonly at: WorldPoint;
  /** Ausdehnung (halbe Breite, Höhe, halbe Tiefe). */
  readonly size: { readonly x: number; readonly y: number; readonly z: number };
  /** Drehung um die Hochachse und leichte Neigung (Bogenmaß). */
  readonly turn: number;
  readonly tilt: number;
  /** Index in `ROCK_TONES` (Asche: 0). */
  readonly tone: number;
  /** Welche Grundform (0–2), damit nicht alle Felsen gleich aussehen. */
  readonly shape: number;
}

/** Bereich der Felsen, Geröll und Asche (Anteile des Brett-Radius). */
export const BOULDER_RING = { inner: 1.2, outer: 1.95 } as const;
export const RUBBLE_RING = { inner: 0.95, outer: 1.95 } as const;
export const ASH_RING = { inner: 0.9, outer: 1.8 } as const;
/** Höchste Felsenhöhe; niedrig genug, dass Felsen weder Felder noch Schilder verdecken. */
export const MAX_BOULDER_HEIGHT = 1.7;

/** Kreisringfläche: Punkt mit gleichmäßiger Dichte zwischen `inner` und `outer`. */
function pointInRing(rand: () => number, inner: number, outer: number): WorldPoint {
  const angle = rand() * Math.PI * 2;
  const r = Math.sqrt(inner * inner + rand() * (outer * outer - inner * inner));
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
}

/**
 * Felsen in Gruppen, Geröll und Ascheflächen um die Arenen. Nichts davon berührt `keepOuts`, alles liegt innerhalb
 * des Geländes (`outline`).
 */
export function surroundingDebris(layout: BoardLayout, outline: readonly WorldPoint[], seed = 4): Debris[] {
  const rand = seededRandom(seed);
  const R = layout.radius;
  const blocked: KeepOut[] = keepOuts(layout);
  const result: Debris[] = [];
  const fitsGround = (p: WorldPoint, r: number): boolean =>
    insideOutline(outline, { x: p.x * (1 + r / distanceFromCenter(p)), z: p.z * (1 + r / distanceFromCenter(p)) });

  const place = (kind: DebrisKind, at: WorldPoint, size: Debris["size"], tone: number, tilt: number): boolean => {
    const radius = Math.max(size.x, size.z);
    if (!clear(at, radius, blocked) || !fitsGround(at, radius)) return false;
    const piece: Debris = { kind, at, size, turn: rand() * Math.PI * 2, tilt, tone, shape: Math.floor(rand() * 3) };
    result.push(piece);
    // Felsen und Geröll stapeln sich nicht ineinander; Asche liegt flach und darf darunter liegen.
    if (kind !== "ash") blocked.push({ at, radius: radius * 0.85, what: "cell" });
    return true;
  };

  // Felsgruppen: ein großer Fels mit zwei bis vier kleineren daneben.
  let groups = 0;
  for (let attempt = 0; attempt < 400 && groups < 14; attempt++) {
    const at = pointInRing(rand, BOULDER_RING.inner * R, BOULDER_RING.outer * R);
    const width = 0.9 + rand() * 1.1;
    const height = Math.min(MAX_BOULDER_HEIGHT, 0.7 + rand() * 1.0);
    const tone = Math.floor(rand() * ROCK_TONES.length);
    if (!place("boulder", at, { x: width, y: height, z: width * (0.7 + rand() * 0.4) }, tone, (rand() - 0.5) * 0.3)) continue;
    groups++;
    const extra = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < extra; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = width * (1.3 + rand() * 0.8);
      const w = 0.35 + rand() * 0.5;
      place(
        "boulder",
        { x: at.x + Math.cos(angle) * dist, z: at.z + Math.sin(angle) * dist },
        { x: w, y: Math.min(MAX_BOULDER_HEIGHT, w * (0.8 + rand() * 0.7)), z: w * (0.7 + rand() * 0.5) },
        Math.floor(rand() * ROCK_TONES.length),
        (rand() - 0.5) * 0.5,
      );
    }
  }

  // Geröll: viele kleine Steine, auch näher an den Arenen.
  let rubble = 0;
  for (let attempt = 0; attempt < 900 && rubble < 90; attempt++) {
    const at = pointInRing(rand, RUBBLE_RING.inner * R, RUBBLE_RING.outer * R);
    const w = 0.12 + rand() * 0.22;
    if (place("rubble", at, { x: w, y: w * (0.6 + rand() * 0.6), z: w * (0.7 + rand() * 0.5) }, Math.floor(rand() * ROCK_TONES.length), rand() * 0.8)) rubble++;
  }

  // Ascheflächen: flache, unregelmäßige Flecken auf dem Boden.
  let ash = 0;
  for (let attempt = 0; attempt < 400 && ash < 16; attempt++) {
    const at = pointInRing(rand, ASH_RING.inner * R, ASH_RING.outer * R);
    const w = 0.9 + rand() * 1.3;
    if (place("ash", at, { x: w, y: 0, z: w * (0.5 + rand() * 0.4) }, 0, 0)) ash++;
  }
  return result;
}

// ---------------------------------------------------------------------------------------------------------------
// Obelisken (Lebens-Säulen) und Reserve-Platten
// ---------------------------------------------------------------------------------------------------------------

/** Maße der Obelisken: Sockel, Schaft (Höhe = Leben), Farbband oben am Schaft, Spitze (wie das Band in Spielerfarbe). */
export const OBELISK = {
  plinthWidth: 2.0,
  plinthHeight: 0.28,
  shaftBottom: 1.25,
  shaftTop: 0.95,
  /** Schafthöhe bei 0 Leben und zusätzlich bei vollem Startleben. */
  shaftMin: 0.15,
  shaftPerStartLife: 2.4,
  bandHeight: 0.6,
  capHeight: 0.42,
} as const;

/** Mitte des Sitz-Schilds über dem Boden bei Grundgröße (aus `scene.ts`); seine Unterkante liegt 0,69 tiefer. */
export const SEAT_LABEL_Y = 4.1;
export const SEAT_LABEL_HALF_HEIGHT = 5.5 / 4 / 2;

/** Schafthöhe des Obelisken: wächst gleichmäßig mit dem Leben (wie die alte Säule), nie negativ. */
export function obeliskShaftHeight(life: number, startLife: number): number {
  return OBELISK.shaftMin + (OBELISK.shaftPerStartLife * Math.max(0, life)) / Math.max(1, startLife);
}

/** Höhen der Teile eines Obelisken bei `life` Leben (Unterkante, Oberkante; Boden = 0). */
export function obeliskParts(life: number, startLife: number): {
  plinth: { bottom: number; top: number };
  shaft: { bottom: number; top: number };
  band: { bottom: number; top: number };
  cap: { bottom: number; top: number };
} {
  const plinthTop = OBELISK.plinthHeight;
  const shaftTop = plinthTop + obeliskShaftHeight(life, startLife);
  // Das Farbband liegt oben am Schaft und wandert mit ihm; bei sehr wenig Leben deckt es den ganzen Schaft.
  const bandBottom = Math.max(plinthTop, shaftTop - OBELISK.bandHeight);
  return {
    plinth: { bottom: 0, top: plinthTop },
    shaft: { bottom: plinthTop, top: shaftTop },
    band: { bottom: bandBottom, top: shaftTop },
    cap: { bottom: shaftTop, top: shaftTop + OBELISK.capHeight },
  };
}

/** Farbe des Obelisken-Steins (etwas heller als Felsen, damit die Säulen vor dem Gelände stehen). */
export const OBELISK_STONE: Rgb = mixRgb(STONE, { r: 0.62, g: 0.6, b: 0.56 }, 0.35);
/** Farbe der Reserve-Platten: dunkler als freie Felder, damit Reserve und Arena nicht verwechselt werden. */
export const RESERVE_STONE: Rgb = mixRgb(STONE, { r: 0.2, g: 0.18, b: 0.16 }, 0.5);
/** Reserve-Platte: Hexplatte wie ein Feld, etwas kleiner. Figuren stehen auf ihr wie auf einem Feld. */
export const RESERVE_PLATE_SCALE = 0.8;

// ---------------------------------------------------------------------------------------------------------------
// Dunst am Rand
// ---------------------------------------------------------------------------------------------------------------

/**
 * Linearer Dunst nach Entfernung zur Kamera: beginnt hinter dem Brett (alles innerhalb des Brett-Radius bleibt klar,
 * gleich wo die Kamera steht) und wird zum fernen Geländerand hin dichter. Der Dunst hat die Hintergrundfarbe, so
 * verläuft der Rand ins Dunkel. Nur Boden, Abbruch, Felsen, Geröll und Asche bekommen Dunst; Felder, Figuren,
 * Säulen und Schilder nicht.
 */
export function hazeRange(cameraDistance: number, boardRadius: number): { start: number; end: number } {
  return { start: cameraDistance + 1.05 * boardRadius, end: cameraDistance + 3.0 * boardRadius };
}

/** Anteil Dunst (0–1) in der Entfernung `distance` bei linearem Dunst. */
export function hazeAmount(distance: number, range: { start: number; end: number }): number {
  if (distance <= range.start) return 0;
  if (distance >= range.end) return 1;
  return (distance - range.start) / (range.end - range.start);
}
