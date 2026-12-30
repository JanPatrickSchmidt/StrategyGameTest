/**
 * Evolutions-Effekte (V3c, E-8): reine Beschreibung ohne Babylon und ohne Zufall; das Ergebnis sind Teilchen
 * (`Particle`), die `combatParticleMeshes.ts` zusammen mit allen anderen Teilchen in einem Mesh zeichnet.
 *
 * - Formwechsel (`evolutionParticles`): `age` läuft über die ganze Evolutionsgruppe. Bis zum Formwechsel
 *   (`EVOLUTION_HIT`, gleich `HIT_AT` der Rundenwiedergabe) zieht sich ein Ring aus goldenen Lichtpunkten um die
 *   Figur zusammen und steigt dabei an ihr hoch (das Licht sammelt sich); danach stieben die Punkte schräg nach oben
 *   auseinander und verglühen, am Fuß bleibt kurz ein heller Ring.
 * - Bereit (`evolutionReadyParticles`): wenige goldene Funkel steigen langsam an der Figur auf und blinken.
 *
 * Gleiche Eingabe = gleiches Bild (fester Pseudozufall `particleHash` aus dem Schlüssel). Höchstens
 * `MAX_SPELL_PARTICLES` Teilchen je Wirkung (die Obergrenze setzt `flashParticles`).
 */
import { coolColor, type Particle, PARTICLE_FLOOR, PARTICLE_STYLES, particleHash } from "./combatParticles";
import type { SpellFlash } from "./spellEffects";

/** Anteil der Gruppe, an dem die Figur ihre Form wechselt (wie `HIT_AT` in `roundAnimation.ts`). */
export const EVOLUTION_HIT = 0.35;
/** Lichtpunkte im Ring, der sich sammelt und danach auseinanderstiebt. */
export const EVOLUTION_MOTES = 14;
/** Höhe, bis zu der das gesammelte Licht an der Figur hochsteigt (über dem Brett). */
export const EVOLUTION_TOP = 1.5;

function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Formwechsel einer Evolution: Licht sammelt sich bis `EVOLUTION_HIT`, danach stiebt es auseinander. */
export function evolutionParticles(flash: SpellFlash): Particle[] {
  if (flash.age < 0 || flash.age >= 1) return [];
  const style = PARTICLE_STYLES.glow;
  const out: Particle[] = [];
  const { x, z } = flash.position;
  if (flash.age < EVOLUTION_HIT) {
    const t = flash.age / EVOLUTION_HIT;
    const radius = 0.85 - 0.6 * ease(t);
    for (let i = 0; i < EVOLUTION_MOTES; i++) {
      const r = (salt: number): number => particleHash(flash.key, i, salt);
      const angle = (2 * Math.PI * i) / EVOLUTION_MOTES + t * 2.4 * Math.PI;
      const height = PARTICLE_FLOOR + (0.2 + 0.8 * r(1)) * EVOLUTION_TOP * ease(t * 1.2);
      out.push({
        x: x + Math.cos(angle) * radius,
        y: height,
        z: z + Math.sin(angle) * radius,
        size: style.size * (0.6 + 0.8 * t) * (0.8 + 0.4 * r(2)),
        color: coolColor("glow", 0.25 * (1 - t)),
      });
    }
    return out;
  }
  const t = (flash.age - EVOLUTION_HIT) / (1 - EVOLUTION_HIT);
  for (let i = 0; i < EVOLUTION_MOTES; i++) {
    const r = (salt: number): number => particleHash(flash.key, i, salt);
    const angle = (2 * Math.PI * i) / EVOLUTION_MOTES + r(3) * 0.4;
    const reach = (0.5 + 0.7 * r(4)) * ease(t * 1.5);
    out.push({
      x: x + Math.cos(angle) * (0.25 + reach),
      y: PARTICLE_FLOOR + (0.4 + 0.9 * r(5)) * EVOLUTION_TOP * (0.6 + 0.4 * t) + 0.6 * t,
      z: z + Math.sin(angle) * (0.25 + reach),
      size: style.size * (1.3 - t) * (0.8 + 0.4 * r(6)),
      color: coolColor("glow", t),
    });
  }
  // Heller Ring am Fuß, der sich weitet und verglimmt.
  const ringFade = 1 - ease(t * 1.6);
  if (ringFade > 0) {
    for (let i = 0; i < 10; i++) {
      const angle = (2 * Math.PI * i) / 10;
      const radius = 0.35 + 0.55 * ease(t * 1.6);
      out.push({ x: x + Math.cos(angle) * radius, y: PARTICLE_FLOOR + 0.04, z: z + Math.sin(angle) * radius, size: style.size * ringFade, color: coolColor("glow", t * 0.6) });
    }
  }
  return out;
}

/** Bereite Evolution: wenige goldene Funkel steigen langsam an der Figur auf und blinken. */
export function evolutionReadyParticles(flash: SpellFlash): Particle[] {
  if (flash.age < 0 || flash.age >= 1) return [];
  const style = PARTICLE_STYLES.glow;
  const out: Particle[] = [];
  for (let i = 0; i < 8; i++) {
    const r = (salt: number): number => particleHash(flash.key, i, salt);
    const delay = 0.4 * r(1);
    const t = (flash.age - delay) / (1 - delay);
    if (t < 0 || t >= 1) continue;
    const angle = 2 * Math.PI * r(2) + t * 1.5;
    const radius = 0.3 + 0.25 * r(3);
    const twinkle = 0.6 + 0.4 * Math.sin((t * 6 + r(4)) * Math.PI);
    out.push({
      x: flash.position.x + Math.cos(angle) * radius,
      y: PARTICLE_FLOOR + 0.3 + 0.5 * r(5) + 0.8 * t,
      z: flash.position.z + Math.sin(angle) * radius,
      size: style.size * 0.8 * twinkle * Math.sin(Math.PI * t),
      color: coolColor("glow", t * 0.7),
    });
  }
  return out;
}
