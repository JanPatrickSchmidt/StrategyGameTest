/**
 * Partikel-Baukasten der Kampf-Effekte (G4a): reine Beschreibung ohne Babylon und ohne Zufall.
 *
 * Ein `ParticleBurst` ist ein Ausstoß kleiner Teilchen an einem Ort (z. B. Funken bei einem Treffer). Wo jedes
 * Teilchen zu einem Zeitpunkt ist, folgt allein aus dem Schlüssel des Ausstoßes, der Nummer des Teilchens und dem
 * Alter (0 = neu, 1 = vorbei): gleiche Wiedergabe = gleiches Bild, auch beim Vor- und Zurückspringen. Teilchen
 * fliegen auf einer Wurfbahn, prallen nicht ab, bleiben auf dem Boden liegen und kühlen ab (werden kleiner und
 * dunkler). Durchsichtigkeit gibt es bewusst nicht: Ausblenden über Größe und Farbe braucht kein Sortieren.
 *
 * Das Zeichnen übernimmt `combatParticleMeshes.ts`; neue Teilchenarten bekommen hier eine eigene `ParticleStyle`.
 */
import type { WorldPoint } from "./boardLayout";

/** Teilchenarten. G4a: Funken bei Treffern (warm) und Funken am Schild (kühl). */
export type ParticleKind = "spark" | "shieldSpark";

/** RGB-Farbe mit Werten von 0 bis 1. */
export type Rgb = readonly [number, number, number];

/** Aussehen und Flug einer Teilchenart. Weltmaß: Nachbarfelder liegen √3 auseinander. */
export interface ParticleStyle {
  /** Farbe beim Entstehen (heiß). */
  hot: Rgb;
  /** Farbe am Ende (abgekühlt). */
  cold: Rgb;
  /** Durchmesser beim Entstehen. */
  size: number;
  /** Waagerechte Strecke über die ganze Lebensdauer (Bereich, je Teilchen gewürfelt). */
  reach: readonly [number, number];
  /** Anfangsgeschwindigkeit nach oben (Weltmaß je Lebensdauer). */
  lift: readonly [number, number];
  /** Schwerkraft (Weltmaß je Lebensdauer²). */
  gravity: number;
  /** Streuung um die Flugrichtung in Bogenmaß (volle Runde, wenn der Ausstoß keine Richtung hat). */
  spread: number;
}

export const PARTICLE_STYLES: Record<ParticleKind, ParticleStyle> = {
  // Glühende Funken: hell gelblich, kühlen über Orange zu dunklem Rot ab (nach `docs/stil/visuelle-richtung.md`).
  spark: { hot: [1, 0.86, 0.55], cold: [0.42, 0.1, 0.04], size: 0.2, reach: [0.45, 1.3], lift: [0.6, 1.8], gravity: 3.2, spread: 1.7 },
  // Funken vom Schild: kalt-weiß bis stahlgrau, etwas kleiner und kürzer.
  shieldSpark: { hot: [0.9, 0.95, 1], cold: [0.25, 0.3, 0.38], size: 0.16, reach: [0.35, 0.95], lift: [0.5, 1.4], gravity: 3, spread: 2.2 },
};

/** Dauer eines Funken-Ausstoßes in Ticks (bei 1×: 20 Ticks je Sekunde). */
export const SPARK_TICKS = 10;
/** Höhe der Trefferstelle über dem Brett (etwa Brusthöhe einer Figur). */
export const HIT_HEIGHT = 0.75;
/** Höhe, auf der Teilchen liegen bleiben. */
export const PARTICLE_FLOOR = 0.06;
/** Höchstzahl der Teilchen eines Ausstoßes. */
export const MAX_BURST_PARTICLES = 14;

/** Ausstoß von Teilchen. `age` läuft von 0 (neu) bis unter 1 (vorbei). */
export interface ParticleBurst {
  key: string;
  kind: ParticleKind;
  position: WorldPoint;
  height: number;
  /** Flugrichtung auf dem Brett (Einheitsvektor), `null` = in alle Richtungen. */
  direction: WorldPoint | null;
  count: number;
  age: number;
}

/** Ein Teilchen zu einem Zeitpunkt. */
export interface Particle {
  x: number;
  y: number;
  z: number;
  size: number;
  color: Rgb;
}

/** Zahl der Funken eines Treffers: wächst mit dem Schaden, mindestens 4, höchstens `MAX_BURST_PARTICLES`. */
export function sparkCount(amount: number): number {
  if (!(amount > 0)) return 0;
  return Math.min(MAX_BURST_PARTICLES, 3 + Math.ceil(amount * 1.5));
}

/** Richtung von `from` nach `to` auf dem Brett als Einheitsvektor, `null` bei gleichem Ort. */
export function directionBetween(from: WorldPoint | null, to: WorldPoint): WorldPoint | null {
  if (!from) return null;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  return length < 1e-6 ? null : { x: dx / length, z: dz / length };
}

/** Feste Pseudozufallszahl in [0, 1) aus Schlüssel und Nummer (FNV-1a mit Nachmischen), ohne `Math.random`. */
export function particleHash(key: string, index: number, salt: number): number {
  let h = 0x811c9dc5 ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b);
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Teilchen eines Ausstoßes zu seinem Alter. Jedes Teilchen lebt 60–100 % der Dauer des Ausstoßes; abgelaufene
 * fehlen in der Liste. Die Wurfbahn ist y = Höhe + Auftrieb·t − Schwerkraft·t²/2 (t = eigenes Alter), unten
 * begrenzt durch `PARTICLE_FLOOR`; die waagerechte Strecke wird mit (2 − t)·t abgebremst (Luftwiderstand).
 */
export function burstParticles(burst: ParticleBurst): Particle[] {
  if (burst.age < 0 || burst.age >= 1) return [];
  const style = PARTICLE_STYLES[burst.kind];
  const base = burst.direction ? Math.atan2(burst.direction.z, burst.direction.x) : 0;
  const spread = burst.direction ? style.spread : 2 * Math.PI;
  const out: Particle[] = [];
  const count = Math.min(MAX_BURST_PARTICLES, Math.max(0, Math.floor(burst.count)));
  for (let i = 0; i < count; i++) {
    const r = (salt: number): number => particleHash(burst.key, i, salt);
    const life = 0.6 + 0.4 * r(5);
    const t = burst.age / life;
    if (t >= 1) continue;
    const angle = base + (r(1) - 0.5) * spread;
    const reach = lerp(style.reach[0], style.reach[1], r(2)) * (2 - t) * t;
    const lift = lerp(style.lift[0], style.lift[1], r(3));
    const y = Math.max(PARTICLE_FLOOR, burst.height + lift * t - (style.gravity * t * t) / 2);
    const cool = Math.min(1, t * 1.25);
    out.push({
      x: burst.position.x + Math.cos(angle) * reach,
      y,
      z: burst.position.z + Math.sin(angle) * reach,
      size: style.size * (0.6 + 0.8 * r(4)) * (1 - t * t),
      color: [lerp(style.hot[0], style.cold[0], cool), lerp(style.hot[1], style.cold[1], cool), lerp(style.hot[2], style.cold[2], cool)],
    });
  }
  return out;
}

/** Alle Teilchen mehrerer Ausstöße hintereinander. */
export function allParticles(bursts: readonly ParticleBurst[]): Particle[] {
  return bursts.flatMap(burstParticles);
}
