/**
 * Angriffs-Effekte (G4b): Hiebspur beim Nahkampf und Glut-Geschoss beim Fernkampf. Reine Beschreibung ohne Babylon
 * und ohne Zufall; das Ergebnis sind Teilchen (`Particle`), die `combatParticleMeshes.ts` mit den Funken zusammen in
 * einem Mesh zeichnet.
 *
 * - Hiebspur: ein kurzer Bogen kleiner, heller Teilchen vor dem Angreifer, quer zur Angriffsrichtung und schräg von
 *   oben nach unten. Der Kopf des Bogens läuft in der ersten Hälfte des Hiebs durch, jedes Stück der Spur
 *   verblasst danach (wird kleiner und grauer).
 * - Glut-Geschoss: ein glühender Kern fliegt in flachem Bogen vom Schützen zum Ziel, dahinter ein Schweif aus Glut,
 *   der abkühlt, kleiner wird und leicht absinkt. Ersetzt die leuchtende Kugel der Geschosse.
 *
 * Gleiche Eingabe = gleiches Bild (fester Pseudozufall `particleHash` aus dem Schlüssel).
 */
import type { WorldPoint } from "./boardLayout";
import { coolColor, HIT_HEIGHT, type Particle, PARTICLE_STYLES, particleHash } from "./combatParticles";

/** Dauer einer Hiebspur in Ticks (der Ausfallschritt dauert 4, sein Scheitel liegt bei 2). */
export const SLASH_TICKS = 6;
/** Teilchen einer Hiebspur. */
export const SLASH_POINTS = 12;
/** Anteil der Dauer, in dem der Kopf der Hiebspur den Bogen durchläuft; danach verblasst nur noch. */
export const SLASH_SWEEP = 0.55;
/** Halbmesser des Bogens der Hiebspur. */
export const SLASH_RADIUS = 0.5;
/** Halber Öffnungswinkel des Bogens in Bogenmaß. */
export const SLASH_HALF_ANGLE = 1.1;
/** Höhe am Anfang und am Ende des Hiebs (schräg von oben nach unten). */
export const SLASH_TOP = 1.15;
export const SLASH_BOTTOM = 0.5;

/** Starthöhe eines Geschosses über dem Brett; es endet auf Trefferhöhe (`HIT_HEIGHT`). */
export const SHOT_HEIGHT = 0.9;
/** Größte zusätzliche Höhe des flachen Flugbogens. */
export const SHOT_ARC = 0.25;
/** Glutteilchen im Schweif hinter dem Kern. */
export const TRAIL_EMBERS = 10;
/** Abstand der Schweif-Teilchen als Anteil der Flugstrecke. */
export const TRAIL_SPACING = 0.045;

/** Hiebspur eines Nahkampfangriffs. `age` läuft von 0 (neu) bis unter 1 (vorbei). */
export interface SlashTrail {
  key: string;
  /** Feld des Angreifers. */
  origin: WorldPoint;
  /** Angriffsrichtung auf dem Brett (Einheitsvektor). */
  direction: WorldPoint;
  /** Abstand zum Ziel. */
  reach: number;
  /** Schlagrichtung: 1 = von rechts nach links, −1 = umgekehrt (je Angriff fest gewürfelt). */
  side: 1 | -1;
  age: number;
}

/** Glutgeschoss: dieselben Angaben wie eine Geschoss-Linie aus `replayEffects.ts`. */
export interface ShotFlight {
  key: string;
  from: WorldPoint;
  to: WorldPoint;
  age: number;
}

/** Schlagrichtung eines Angriffs aus seinem Schlüssel (fest, damit Hiebe nicht alle gleich aussehen). */
export function slashSide(key: string): 1 | -1 {
  return particleHash(key, 0, 7) < 0.5 ? 1 : -1;
}

/**
 * Teilchen einer Hiebspur. Mittelpunkt des Bogens: auf halbem Weg zum Ziel. Teilchen k (0 … SLASH_POINTS−1) liegt
 * beim Bogenanteil u = k/(n−1), erscheint, wenn der Kopf es erreicht (age = u·SLASH_SWEEP), und verblasst über den
 * Rest der Dauer.
 */
export function slashParticles(slash: SlashTrail): Particle[] {
  if (slash.age < 0 || slash.age >= 1) return [];
  const style = PARTICLE_STYLES.slash;
  const f = slash.direction;
  const s = { x: -f.z, z: f.x };
  const cx = slash.origin.x + f.x * slash.reach * 0.5;
  const cz = slash.origin.z + f.z * slash.reach * 0.5;
  const fade = 1 - SLASH_SWEEP;
  const out: Particle[] = [];
  for (let k = 0; k < SLASH_POINTS; k++) {
    const u = k / (SLASH_POINTS - 1);
    const pointAge = (slash.age - u * SLASH_SWEEP) / fade;
    if (pointAge < 0 || pointAge >= 1) continue;
    const theta = (u * 2 - 1) * SLASH_HALF_ANGLE * slash.side;
    const forward = SLASH_RADIUS * (Math.cos(theta) - 0.6);
    const across = SLASH_RADIUS * Math.sin(theta);
    out.push({
      x: cx + f.x * forward + s.x * across,
      y: SLASH_TOP + (SLASH_BOTTOM - SLASH_TOP) * u,
      z: cz + f.z * forward + s.z * across,
      size: style.size * (1 - pointAge * pointAge),
      color: coolColor("slash", pointAge),
    });
  }
  return out;
}

/** Ort eines Geschosses beim Anteil `a` der Flugstrecke (0 = Schütze, 1 = Ziel): flacher Bogen. */
export function shotPoint(shot: ShotFlight, a: number): { x: number; y: number; z: number } {
  return {
    x: shot.from.x + (shot.to.x - shot.from.x) * a,
    y: SHOT_HEIGHT + (HIT_HEIGHT - SHOT_HEIGHT) * a + SHOT_ARC * Math.sin(Math.PI * a),
    z: shot.from.z + (shot.to.z - shot.from.z) * a,
  };
}

/** Teilchen eines Glutgeschosses: der Kern am Anteil `age`, dahinter der Schweif (nur bereits geflogene Strecke). */
export function shotParticles(shot: ShotFlight): Particle[] {
  if (shot.age < 0 || shot.age >= 1) return [];
  const style = PARTICLE_STYLES.ember;
  const out: Particle[] = [{ ...shotPoint(shot, shot.age), size: style.size, color: coolColor("ember", 0) }];
  for (let i = 1; i <= TRAIL_EMBERS; i++) {
    const a = shot.age - i * TRAIL_SPACING;
    if (a < 0) break;
    const p = shotPoint(shot, a);
    const share = i / (TRAIL_EMBERS + 1);
    const jitter = (salt: number): number => (particleHash(shot.key, i, salt) - 0.5) * 0.08 * share;
    out.push({
      x: p.x + jitter(1),
      y: p.y - 0.12 * share * share + jitter(2),
      z: p.z + jitter(3),
      size: style.size * (1 - share) * (0.8 + 0.4 * particleHash(shot.key, i, 4)),
      color: coolColor("ember", share * 1.1),
    });
  }
  return out;
}
