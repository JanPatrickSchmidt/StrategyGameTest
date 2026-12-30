/**
 * Zauber-Effekte (G4c): Tintenschlieren für Fähigkeiten, zurückhaltende Wirkungen für Heilung, Schild und
 * Beschwörung. Reine Beschreibung ohne Babylon und ohne Zufall; das Ergebnis sind Teilchen (`Particle`), die
 * `combatParticleMeshes.ts` zusammen mit Funken, Staub und Glut in einem Mesh zeichnet.
 *
 * - Tintenschliere (`inkStreakParticles`): ersetzt Kugel und Strahl einer Fähigkeit mit Ziel. Zwei dunkle,
 *   leicht violette Schlieren winden sich vom Wirker zum Ziel; hinter dem Kopf zerläuft die Tinte (wird erst
 *   breiter, dann kleiner und dunkler), wie ein Tropfen in Wasser.
 * - Wirken (`flashParticles`, Art `ability`): drei Tintenfäden schrauben sich um den Wirker nach oben (statt des
 *   aufsteigenden goldenen Rings). Gilt auch für Anführer-Fähigkeiten und Wirkungen vor und nach dem Kampf.
 * - Schild (`shield`): kühle, helle Punkte auf zwei gegenläufig kreisenden Ringen, die sich leicht zusammenziehen.
 * - Beschwörung (`summon`): eine Tintenspirale steigt vom Boden auf und zieht sich zur Figur zusammen, dazu etwas
 *   Staub.
 * - Heilung (`heal`): wenige grün-goldene Pünktchen steigen langsam an der Figur auf.
 * - Tintenblüte (`bloom`): wo eine Tintenschliere ankommt, zerläuft die Tinte kurz in einem Ring um das Ziel.
 *
 * Gleiche Eingabe = gleiches Bild (fester Pseudozufall `particleHash` aus dem Schlüssel).
 */
import type { WorldPoint } from "./boardLayout";
import { burstParticles, coolColor, HIT_HEIGHT, type Particle, PARTICLE_FLOOR, PARTICLE_STYLES, particleHash } from "./combatParticles";
import { evolutionParticles, evolutionReadyParticles } from "./evolutionEffects";

/** Arten der Zauber-Wirkungen an einem Ort. */
export type SpellFlashKind = "ability" | "summon" | "shield" | "heal" | "bloom" | "evolve" | "evolutionReady";

/** Zauber-Wirkung an einem Ort. `age` läuft von 0 (neu) bis unter 1 (vorbei). */
export interface SpellFlash {
  key: string;
  kind: SpellFlashKind;
  position: WorldPoint;
  age: number;
}

/** Fähigkeit mit Ziel: Weg vom Wirker zum Ziel. `age` = Anteil der Strecke, die der Kopf geflogen ist. */
export interface InkStreak {
  key: string;
  from: WorldPoint;
  to: WorldPoint;
  age: number;
}

/** Starthöhe einer Tintenschliere über dem Brett; sie endet auf Trefferhöhe (`HIT_HEIGHT`). */
export const INK_HEIGHT = 0.9;
/** Größte seitliche Auslenkung der Schliere (Weltmaß). */
export const INK_WAVE = 0.22;
/** Teilchen je Schliere hinter dem Kopf. */
export const INK_TRAIL = 12;
/** Abstand der Schweif-Teilchen als Anteil der Strecke. */
export const INK_SPACING = 0.045;
/** Höchstzahl der Teilchen einer einzelnen Zauber-Wirkung (Obergrenze für die Bildrate). */
export const MAX_SPELL_PARTICLES = 28;

function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Ort einer Schliere beim Anteil `u` der Strecke; `strand` 0 oder 1 (gegenphasig), `phase` je Fähigkeit fest. */
export function inkPoint(streak: InkStreak, u: number, strand: 0 | 1, phase: number): { x: number; y: number; z: number } {
  const dx = streak.to.x - streak.from.x;
  const dz = streak.to.z - streak.from.z;
  const length = Math.hypot(dx, dz);
  const sx = length < 1e-6 ? 0 : -dz / length;
  const sz = length < 1e-6 ? 0 : dx / length;
  const envelope = Math.sin(Math.PI * u);
  const wave = INK_WAVE * envelope * Math.sin(2 * Math.PI * (u * 1.5 + phase) + strand * Math.PI);
  return {
    x: streak.from.x + dx * u + sx * wave,
    y: INK_HEIGHT + (HIT_HEIGHT - INK_HEIGHT) * u + 0.15 * envelope,
    z: streak.from.z + dz * u + sz * wave,
  };
}

/**
 * Teilchen einer Tintenschliere: zwei gegenphasige Fäden, Kopf beim Anteil `age`, dahinter nur bereits geflogene
 * Strecke. Der zweite Faden ist dünner. Schweif-Teilchen zerlaufen: erst etwas breiter, dann kleiner und dunkler,
 * und sinken leicht.
 */
export function inkStreakParticles(streak: InkStreak): Particle[] {
  if (streak.age < 0 || streak.age >= 1) return [];
  const style = PARTICLE_STYLES.ink;
  const phase = particleHash(streak.key, 0, 11);
  const out: Particle[] = [];
  for (const strand of [0, 1] as const) {
    const thickness = strand === 0 ? 1 : 0.7;
    for (let i = 0; i <= INK_TRAIL; i++) {
      const u = streak.age - i * INK_SPACING;
      if (u < 0) break;
      const p = inkPoint(streak, u, strand, phase);
      const share = i / (INK_TRAIL + 1);
      const jitter = (salt: number): number => (particleHash(streak.key, i + strand * 31, salt) - 0.5) * 0.1 * share;
      out.push({
        x: p.x + jitter(1),
        y: p.y - 0.1 * share * share + jitter(2),
        z: p.z + jitter(3),
        size: style.size * thickness * (1 + 0.9 * share) * (1 - share * share),
        color: coolColor("ink", 0.15 + share),
      });
    }
  }
  return out;
}

/** Wirken: drei Tintenfäden schrauben sich um den Ort nach oben und ziehen sich dabei etwas zusammen. */
function castParticles(flash: SpellFlash): Particle[] {
  const style = PARTICLE_STYLES.ink;
  const out: Particle[] = [];
  for (let w = 0; w < 3; w++) {
    const start = (2 * Math.PI * w) / 3 + particleHash(flash.key, w, 12) * 0.6;
    for (let k = 0; k < 6; k++) {
      const t = flash.age - k * 0.05;
      if (t < 0) break;
      const angle = start + t * 2.4 * Math.PI;
      const radius = 0.5 * (1 - 0.45 * t);
      const fade = 1 - t * t;
      out.push({
        x: flash.position.x + Math.cos(angle) * radius,
        y: PARTICLE_FLOOR + 0.15 + 1.1 * ease(t),
        z: flash.position.z + Math.sin(angle) * radius,
        size: style.size * fade * (1 - k / 7),
        color: coolColor("ink", 0.1 + k * 0.12 + t * 0.4),
      });
    }
  }
  return out;
}

/** Schild: helle, kühle Punkte auf zwei gegenläufig kreisenden Ringen; erscheinen schnell, ziehen sich zusammen. */
function wardParticles(flash: SpellFlash): Particle[] {
  const style = PARTICLE_STYLES.ward;
  const out: Particle[] = [];
  const grow = Math.min(1, flash.age * 5);
  const fade = 1 - flash.age * flash.age;
  const radius = 0.62 - 0.12 * ease(flash.age);
  for (let ring = 0; ring < 2; ring++) {
    const turn = (ring === 0 ? 1 : -1) * flash.age * 1.6 * Math.PI;
    const height = ring === 0 ? 0.45 : 0.95;
    for (let i = 0; i < 7; i++) {
      const angle = (2 * Math.PI * i) / 7 + ring * 0.45 + turn;
      out.push({
        x: flash.position.x + Math.cos(angle) * radius,
        y: height + 0.04 * Math.sin(angle * 2 + flash.age * 6),
        z: flash.position.z + Math.sin(angle) * radius,
        size: style.size * grow * fade,
        color: coolColor("ward", flash.age),
      });
    }
  }
  return out;
}

/** Heilung: wenige Pünktchen steigen langsam an der Figur auf, jedes mit eigener Lebensdauer. */
function healParticles(flash: SpellFlash): Particle[] {
  const style = PARTICLE_STYLES.heal;
  const out: Particle[] = [];
  for (let i = 0; i < 8; i++) {
    const r = (salt: number): number => particleHash(flash.key, i, salt);
    const delay = 0.3 * r(1);
    const t = (flash.age - delay) / (1 - delay);
    if (t < 0 || t >= 1) continue;
    const angle = 2 * Math.PI * r(2) + t * 1.2;
    const radius = 0.25 + 0.25 * r(3);
    out.push({
      x: flash.position.x + Math.cos(angle) * radius,
      y: 0.3 + 0.35 * r(4) + 0.9 * t,
      z: flash.position.z + Math.sin(angle) * radius,
      size: style.size * (0.7 + 0.6 * r(5)) * Math.sin(Math.PI * t),
      color: coolColor("heal", t),
    });
  }
  return out;
}

/** Beschwörung: Tintenspirale steigt vom Boden auf und zieht sich zur Figur zusammen; dazu flach etwas Staub. */
function summonParticles(flash: SpellFlash): Particle[] {
  const style = PARTICLE_STYLES.ink;
  const out: Particle[] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const share = i / (n - 1);
    const angle = i * 0.95 + flash.age * 3 * Math.PI;
    const radius = 0.15 + 0.5 * (1 - ease(flash.age)) * (1 - 0.4 * share);
    out.push({
      x: flash.position.x + Math.cos(angle) * radius,
      y: PARTICLE_FLOOR + share * 1.1 * ease(flash.age * 1.6),
      z: flash.position.z + Math.sin(angle) * radius,
      size: style.size * (1 - 0.5 * share) * (1 - flash.age * flash.age),
      color: coolColor("ink", 0.1 + 0.5 * share + 0.4 * flash.age),
    });
  }
  out.push(
    ...burstParticles({ key: `${flash.key}:dust`, kind: "dust", position: flash.position, height: PARTICLE_FLOOR + 0.04, direction: null, count: 6, age: flash.age }),
  );
  return out;
}

/** Tintenblüte am Ziel: Tinte zerläuft ringförmig um die Trefferstelle, dreht sich etwas und sinkt. */
function bloomParticles(flash: SpellFlash): Particle[] {
  const style = PARTICLE_STYLES.ink;
  const out: Particle[] = [];
  for (let i = 0; i < 9; i++) {
    const r = (salt: number): number => particleHash(flash.key, i, salt);
    const angle = (2 * Math.PI * i) / 9 + r(1) * 0.5 + flash.age * 0.8;
    const radius = 0.12 + (0.4 + 0.2 * r(2)) * ease(flash.age * 1.4);
    out.push({
      x: flash.position.x + Math.cos(angle) * radius,
      y: HIT_HEIGHT + 0.15 * (r(3) - 0.5) - 0.3 * flash.age,
      z: flash.position.z + Math.sin(angle) * radius,
      size: style.size * (0.8 + 0.6 * flash.age) * (1 - flash.age * flash.age),
      color: coolColor("ink", 0.2 + 0.8 * flash.age),
    });
  }
  return out;
}

/** Teilchen einer Zauber-Wirkung an einem Ort (höchstens `MAX_SPELL_PARTICLES`). */
export function flashParticles(flash: SpellFlash): Particle[] {
  if (flash.age < 0 || flash.age >= 1) return [];
  let out: Particle[];
  switch (flash.kind) {
    case "ability":
      out = castParticles(flash);
      break;
    case "shield":
      out = wardParticles(flash);
      break;
    case "heal":
      out = healParticles(flash);
      break;
    case "summon":
      out = summonParticles(flash);
      break;
    case "bloom":
      out = bloomParticles(flash);
      break;
    case "evolve":
      out = evolutionParticles(flash);
      break;
    case "evolutionReady":
      out = evolutionReadyParticles(flash);
      break;
  }
  return out.slice(0, MAX_SPELL_PARTICLES);
}
