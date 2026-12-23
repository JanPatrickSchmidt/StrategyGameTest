/**
 * Tod und Durchbruch (G4d): reine Beschreibung ohne Babylon und ohne Zufall.
 *
 * - Sterben (`deathPose`): Die Figur sinkt in ihr Feld, sackt zusammen (wird flacher und etwas breiter) und kippt
 *   leicht zur Seite; erst in der zweiten Hälfte blendet sie aus. Ersetzt das bloße Ausblenden.
 * - Zerfallen (`deathRemains`): Beim Sterben lösen sich Ascheflocken von der Figur – von den Füßen bis zum Kopf
 *   nacheinander, anfangs noch glimmend, dann grau – und am Boden quillt Staub auf.
 * - Durchbruch (`breakthroughParticles`): Ein großer Glutkern fliegt in hohem Bogen von der Front zur Säule des
 *   Verlierers, dahinter ein langer, abkühlender Schweif; am Aufschlag sprühen Funken (`breakthroughImpact`).
 *
 * Die Teilchen zeichnet `combatParticleMeshes.ts` zusammen mit allen anderen in einem Mesh. Gleiche Eingabe =
 * gleiches Bild (fester Pseudozufall `particleHash` aus dem Schlüssel).
 */
import type { WorldPoint } from "./boardLayout";
import { coolColor, type Particle, PARTICLE_FLOOR, PARTICLE_STYLES, type ParticleBurst, particleHash } from "./combatParticles";

/** So tief sinkt eine sterbende Figur in ihr Feld (Weltmaß; Figuren sind etwa 1,2 bis 1,9 hoch). */
export const DEATH_SINK = 0.45;
/** Größte Neigung einer sterbenden Figur zur Seite (Bogenmaß). */
export const DEATH_TILT = 0.32;
/** So viel flacher wird eine sterbende Figur am Ende (Anteil der Höhe). */
export const DEATH_SQUASH = 0.45;
/** Ab diesem Anteil des Sterbens blendet die Figur aus (vorher bleibt sie ganz sichtbar). */
export const DEATH_FADE_FROM = 0.5;

/** Dauer der Ascheflocken einer gestorbenen Figur in Ticks (bei 1×: 20 Ticks je Sekunde). */
export const ASH_TICKS = 24;
/** Dauer des Staubs beim Zusammensinken in Ticks. */
export const REMAINS_DUST_TICKS = 16;
/** Höhen, an denen sich nacheinander Asche löst (Füße, Körper, Kopf), mit Verzögerung je Stufe in Ticks. */
export const ASH_LAYERS: readonly { height: number; delay: number }[] = [
  { height: 0.35, delay: 0 },
  { height: 0.7, delay: 2 },
  { height: 1.05, delay: 4 },
];
/** Ascheflocken je Höhe. */
export const ASH_PER_LAYER = 6;
/** Staubteilchen beim Zusammensinken. */
export const REMAINS_DUST = 8;

/** Haltung einer sterbenden Figur. */
export interface DeathPose {
  /** Absenkung unter die Standhöhe. */
  sink: number;
  /** Neigung zur Seite in Bogenmaß (Vorzeichen je Figur fest). */
  tilt: number;
  /** Höhenfaktor (1 = unverändert). */
  scaleY: number;
  /** Breitenfaktor (1 = unverändert). */
  scaleXZ: number;
  /** Sichtbarkeit (1 = ganz, 0 = weg). */
  visibility: number;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function ease(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Haltung einer Figur beim Anteil `dying` ihres Sterbens (0 = lebt, 1 = vorbei). Sinkt beschleunigt ein, kippt in
 * der ersten Hälfte, sackt zusammen und blendet ab `DEATH_FADE_FROM` aus. `key` legt die Kipprichtung fest.
 */
export function deathPose(dying: number, key: string): DeathPose {
  const d = clamp01(dying);
  if (d <= 0) return { sink: 0, tilt: 0, scaleY: 1, scaleXZ: 1, visibility: 1 };
  const e = ease(d);
  const side = particleHash(key, 0, 11) < 0.5 ? 1 : -1;
  return {
    sink: DEATH_SINK * e * e,
    tilt: side * DEATH_TILT * ease(d * 2),
    scaleY: 1 - DEATH_SQUASH * e,
    scaleXZ: 1 + 0.12 * e,
    visibility: d < DEATH_FADE_FROM ? 1 : 1 - (d - DEATH_FADE_FROM) / (1 - DEATH_FADE_FROM),
  };
}

/** Ein Ausstoß beim Sterben mit Verzögerung (Ticks nach dem Tod) und eigener Dauer in Ticks. */
export interface TimedBurst {
  burst: Omit<ParticleBurst, "age">;
  delay: number;
  ticks: number;
}

/** Asche und Staub einer Figur, die bei `position` stirbt (Schlüssel eindeutig je Tod). */
export function deathRemains(key: string, position: WorldPoint): TimedBurst[] {
  const out: TimedBurst[] = ASH_LAYERS.map((layer, i) => ({
    burst: { key: `${key}:ash${i}`, kind: "ash", position, height: layer.height, direction: null, count: ASH_PER_LAYER },
    delay: layer.delay,
    ticks: ASH_TICKS,
  }));
  out.push({
    burst: { key: `${key}:dust`, kind: "dust", position, height: PARTICLE_FLOOR + 0.04, direction: null, count: REMAINS_DUST },
    delay: 1,
    ticks: REMAINS_DUST_TICKS,
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Durchbruch
// ---------------------------------------------------------------------------------------------------------------

/** Starthöhe des Durchbruch-Geschosses über der Front. */
export const BREAKTHROUGH_START_HEIGHT = 0.8;
/** Höhe des Aufschlags an der Säule (über dem Sockel, unter jeder Schafthöhe). */
export const BREAKTHROUGH_HIT_HEIGHT = 0.6;
/** Größte zusätzliche Höhe des Flugbogens (deutlich höher als ein Geschoss im Kampf). */
export const BREAKTHROUGH_ARC = 1.8;
/** Abstand des Aufschlags von der Säulenmitte zur Front hin (vor dem Schaft, der unten 1,25 breit ist). */
export const BREAKTHROUGH_STANDOFF = 0.75;
/** Glutteilchen im Schweif. */
export const BREAKTHROUGH_TRAIL = 16;
/** Abstand der Schweif-Teilchen als Anteil der Flugstrecke. */
export const BREAKTHROUGH_SPACING = 0.028;
/** Funken beim Aufschlag. */
export const BREAKTHROUGH_SPARKS = 14;

/** Flug eines Durchbruchs: von der Front (`from`) zum Aufschlag an der Säule (`to`). */
export interface BreakthroughFlight {
  key: string;
  from: WorldPoint;
  to: WorldPoint;
  age: number;
}

/** Aufschlagstelle an der Säule bei `pillar`, wenn der Durchbruch von `from` kommt: vor dem Schaft, zur Front hin. */
export function breakthroughTarget(from: WorldPoint, pillar: WorldPoint): WorldPoint {
  const dx = from.x - pillar.x;
  const dz = from.z - pillar.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return { ...pillar };
  const d = Math.min(BREAKTHROUGH_STANDOFF, length);
  return { x: pillar.x + (dx / length) * d, z: pillar.z + (dz / length) * d };
}

/** Ort des Durchbruch-Geschosses beim Anteil `a` der Strecke: hoher Bogen. */
export function breakthroughPoint(flight: BreakthroughFlight, a: number): { x: number; y: number; z: number } {
  return {
    x: flight.from.x + (flight.to.x - flight.from.x) * a,
    y: BREAKTHROUGH_START_HEIGHT + (BREAKTHROUGH_HIT_HEIGHT - BREAKTHROUGH_START_HEIGHT) * a + BREAKTHROUGH_ARC * Math.sin(Math.PI * a),
    z: flight.from.z + (flight.to.z - flight.from.z) * a,
  };
}

/**
 * Teilchen eines Durchbruchs: großer Glutkern mit zwei kleineren Begleitern, dahinter ein langer Schweif, der
 * abkühlt, kleiner wird und absinkt (nur über die schon geflogene Strecke).
 */
export function breakthroughParticles(flight: BreakthroughFlight): Particle[] {
  if (flight.age < 0 || flight.age >= 1) return [];
  const size = PARTICLE_STYLES.ember.size;
  const head = breakthroughPoint(flight, flight.age);
  const out: Particle[] = [{ ...head, size: size * 1.8, color: coolColor("ember", 0) }];
  for (let k = 0; k < 2; k++) {
    const angle = flight.age * 18 + k * Math.PI;
    out.push({ x: head.x + Math.cos(angle) * 0.12, y: head.y + Math.sin(angle) * 0.12, z: head.z + Math.sin(angle) * 0.06, size: size * 0.9, color: coolColor("ember", 0.15) });
  }
  for (let i = 1; i <= BREAKTHROUGH_TRAIL; i++) {
    const a = flight.age - i * BREAKTHROUGH_SPACING;
    if (a < 0) break;
    const p = breakthroughPoint(flight, a);
    const share = i / (BREAKTHROUGH_TRAIL + 1);
    const jitter = (salt: number): number => (particleHash(flight.key, i, salt) - 0.5) * 0.14 * share;
    out.push({
      x: p.x + jitter(1),
      y: p.y - 0.25 * share * share + jitter(2),
      z: p.z + jitter(3),
      size: size * 1.4 * (1 - share) * (0.8 + 0.4 * particleHash(flight.key, i, 4)),
      color: coolColor("ember", share * 1.1),
    });
  }
  return out;
}

/** Funken beim Aufschlag eines Durchbruchs an der Säule; sie sprühen zur Front zurück (`from` = Front). */
export function breakthroughImpact(key: string, from: WorldPoint, target: WorldPoint, age: number): ParticleBurst {
  const dx = from.x - target.x;
  const dz = from.z - target.z;
  const length = Math.hypot(dx, dz);
  return {
    key: `${key}:impact`,
    kind: "spark",
    position: target,
    height: BREAKTHROUGH_HIT_HEIGHT,
    direction: length < 1e-6 ? null : { x: dx / length, z: dz / length },
    count: BREAKTHROUGH_SPARKS,
    age,
  };
}
