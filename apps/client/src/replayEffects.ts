/**
 * Wirkungen der Kampfwiedergabe (C4c2a): reine Logik ohne Babylon und ohne Spielzustand.
 *
 * R-19.2: Grundlage sind nur die Schritte einer `CombatReplay` (also das Ereignisprotokoll) und die
 * Brett-Geometrie. Für einen Augenblick (`tick` + `fraction`) des laufenden Kampfs entstehen daraus
 * - Ausfallschritte: Nahkämpfer springen beim Angriff kurz auf ihr Ziel zu (Versatz je Einheit),
 * - Linien: Geschosse von Fernkämpfern und Fähigkeiten mit Ziel fliegen vom Wirker zum Ziel,
 * - Blitze: Ring um den Wirker einer Fähigkeit, um eine beschworene Figur und um eine Figur, die Schild erhält,
 * - Funken (G4a): jeder Treffer sprüht Funken vom Angreifer weg (`combatParticles.ts`),
 * - Hiebspuren (G4b): ein kurzer Bogen vor jedem Nahkämpfer, der zuschlägt (`attackTrails.ts`),
 * - Staub (G4b): ein Angriffstreffer wirbelt am Ziel Staub vom Boden auf; Geschosse zeichnet `effectParticles` als
 *   Glut mit Schweif (`attackTrails.ts`),
 * - Zauber (G4c): Fähigkeiten mit Ziel als Tintenschliere, Wirken, Schild und Beschwörung als Teilchen statt Kugel,
 *   Strahl und Ring; Heilung mit aufsteigenden Pünktchen und eine Tintenblüte, wo eine Schliere ankommt
 *   (`spellEffects.ts`, `CombatEffects.spells`),
 * - Tod (G4d): wer stirbt, zerfällt zu Ascheflocken, am Boden quillt Staub (`deathEffects.ts`, `CombatEffects.remains`);
 *   das Einsinken der Figur selbst beschreibt `deathPose`; Durchbrüche fliegen als Glut zur Säule (Linienart
 *   `breakthrough`, gesetzt in `roundAnimation.ts`),
 * - aufsteigende Zahlen: Schaden (Lebensverlust und Schild-Anteil getrennt), Heilung, Schild, Buffs,
 *   Schlüsselwörter, Betäubung, Verwundung.
 * Jede Wirkung stammt aus genau einem Schritt und beginnt im Tick ihres Ereignisses. `scene.ts` zeichnet nur,
 * was hier herauskommt.
 */
import type { Stat, UnitId } from "@game/engine";
import { KEYWORD_NAMES, STAT_NAMES } from "./cardRules";
import type { BoardLayout, WorldPoint } from "./boardLayout";
import { BASE_TICKS_PER_SECOND, type CombatReplay, END_PAUSE_MS, type ReplayStep, replayFrameAt } from "./combatReplay";
import { arenaCellPosition } from "./replayAnimation";
import {
  allParticles,
  directionBetween,
  DUST_TICKS,
  dustCount,
  HIT_HEIGHT,
  type Particle,
  PARTICLE_FLOOR,
  type ParticleBurst,
  SPARK_TICKS,
  sparkCount,
} from "./combatParticles";
import { SLASH_TICKS, type SlashTrail, shotParticles, slashParticles, slashSide } from "./attackTrails";
import type { FigureShape } from "./unitFigures";
import { flashParticles, inkStreakParticles, type SpellFlash } from "./spellEffects";
import { breakthroughParticles, deathRemains } from "./deathEffects";

/** Dauer eines Ausfallschritts in Ticks (bei 1×: 20 Ticks je Sekunde). */
export const LUNGE_TICKS = 4;
/** Größte Auslenkung eines Ausfallschritts als Anteil der Strecke zum Ziel. */
export const LUNGE_SHARE = 0.35;
/** Flugzeit eines Geschosses bzw. eines Fähigkeitsstrahls in Ticks. */
export const LINE_TICKS = 4;
/** Dauer eines Blitzes (Fähigkeit, Beschwörung, Schild) in Ticks. */
export const FLASH_TICKS = 10;
/** So lange steigt eine Zahl auf und blendet aus, in Ticks. */
export const FLOAT_TICKS = 18;
/** G4c: Dauer der aufsteigenden Heil-Pünktchen in Ticks. */
export const HEAL_TICKS = 16;
/** G4c: Dauer einer Tintenblüte am Ziel einer Fähigkeit in Ticks. */
export const BLOOM_TICKS = 10;
/** Ab diesem Abstand (Weltmaß, Nachbarfelder liegen √3 auseinander) ist ein Angriff ein Fernangriff mit Geschoss. */
export const RANGED_DISTANCE = 2.2;

export type EffectTone = "damage" | "shield" | "heal" | "buff" | "status";

/** Aufsteigende Zahl bzw. kurzer Text über einer Figur. `age` läuft von 0 (neu) bis unter 1 (ausgeblendet). */
export interface FloatingText {
  key: string;
  position: WorldPoint;
  text: string;
  tone: EffectTone;
  age: number;
  /** Laufende Nummer der Texte derselben Figur im selben Tick (0, 1, …), damit sie nicht übereinanderliegen. */
  stack: number;
  /** Form der getroffenen Figur (für die Höhe über ihrem Schild). */
  shape: FigureShape;
  /** C4c2b: feste Starthöhe über dem Brett statt über dem Schild einer Figur (z. B. an der Säule eines Sitzes). */
  height?: number;
}

/** Geschoss bzw. Strahl vom Wirker zum Ziel. */
export interface EffectLine {
  key: string;
  /** G4d: `breakthrough` = großer Glutkern in hohem Bogen von der Front zur Säule. */
  kind: "shot" | "ability" | "breakthrough";
  from: WorldPoint;
  to: WorldPoint;
  player: number;
  age: number;
}

/** Ring um eine Figur. */
export interface EffectFlash {
  key: string;
  /** V3c: `evolve` = Licht beim Formwechsel einer Evolution, `evolutionReady` = Glitzern bei bereiter Evolution. */
  kind: "ability" | "summon" | "shield" | "evolve" | "evolutionReady";
  position: WorldPoint;
  player: number;
  age: number;
}

export interface CombatEffects {
  /** Versatz der Figur durch einen Ausfallschritt (nur Einheiten, die gerade zuschlagen). */
  offsets: Map<UnitId, WorldPoint>;
  texts: FloatingText[];
  lines: EffectLine[];
  flashes: EffectFlash[];
  /** G4a: Teilchen-Ausstöße (Funken bei Treffern). */
  bursts: ParticleBurst[];
  /** G4b: Hiebspuren der Nahkämpfer. */
  slashes: SlashTrail[];
  /** G4b: Staub am Boden beim Aufprall eines Angriffs. */
  dust: ParticleBurst[];
  /** G4c: Heilung und Tintenblüte am Ziel einer Fähigkeit. */
  spells: SpellFlash[];
  /** G4d: Asche und Staub gestorbener Figuren, Funken beim Aufschlag eines Durchbruchs. */
  remains: ParticleBurst[];
}

/** Leere Wirkungen (nichts zu zeichnen). */
export function emptyCombatEffects(): CombatEffects {
  return { offsets: new Map(), texts: [], lines: [], flashes: [], bursts: [], slashes: [], dust: [], spells: [], remains: [] };
}

/**
 * G4b: alle Teilchen eines Bildes – Funken, Staub, Hiebspuren und Glutgeschosse (statt leuchtender Kugeln).
 * G4c: dazu Tintenschlieren der Fähigkeiten, Wirken, Schild und Beschwörung (`flashes`) sowie Heilung und
 * Tintenblüten (`spells`). G4d: Asche, Staub und Aufschlag-Funken (`remains`), Durchbruch-Glut.
 */
export function effectParticles(effects: CombatEffects | null): Particle[] {
  if (!effects) return [];
  return [
    ...allParticles(effects.bursts),
    ...allParticles(effects.dust),
    ...effects.slashes.flatMap(slashParticles),
    ...effects.lines.filter((l) => l.kind === "shot").flatMap(shotParticles),
    ...effects.lines.filter((l) => l.kind === "ability").flatMap(inkStreakParticles),
    ...effects.flashes.flatMap(flashParticles),
    ...effects.spells.flatMap(flashParticles),
    ...effects.lines.filter((l) => l.kind === "breakthrough").flatMap(breakthroughParticles),
    ...allParticles(effects.remains),
  ];
}

/** Text eines Buffs, z. B. „+2 Angriff“. */
export function buffText(stat: Stat, amount: number): string {
  return `${amount >= 0 ? "+" : "−"}${Math.abs(amount)} ${STAT_NAMES[stat] ?? stat}`;
}

export function keywordText(keyword: string): string {
  return (KEYWORD_NAMES as Record<string, string>)[keyword] ?? keyword;
}

/** Vorberechnete Wirkung mit fester Weltposition aus dem Bild ihres Ticks. */
type Timed =
  | { tick: number; key: string; type: "lunge"; unit: UnitId; offset: WorldPoint }
  | { tick: number; key: string; type: "line"; line: Omit<EffectLine, "age" | "key"> }
  | { tick: number; key: string; type: "flash"; flash: Omit<EffectFlash, "age" | "key"> }
  | { tick: number; key: string; type: "text"; text: Omit<FloatingText, "age" | "key"> }
  | { tick: number; key: string; type: "burst"; burst: Omit<ParticleBurst, "age" | "key">; delay: number }
  | { tick: number; key: string; type: "dust"; burst: Omit<ParticleBurst, "age" | "key">; delay: number }
  | { tick: number; key: string; type: "slash"; slash: Omit<SlashTrail, "age" | "key"> }
  | { tick: number; key: string; type: "spell"; spell: Omit<SpellFlash, "age" | "key">; delay: number }
  | { tick: number; key: string; type: "remains"; burst: Omit<ParticleBurst, "age">; delay: number; ticks: number };

function duration(t: Timed): number {
  switch (t.type) {
    case "lunge":
      return LUNGE_TICKS;
    case "line":
      return LINE_TICKS;
    case "flash":
      return FLASH_TICKS;
    case "text":
      return FLOAT_TICKS;
    case "burst":
      return SPARK_TICKS;
    case "dust":
      return DUST_TICKS;
    case "slash":
      return SLASH_TICKS;
    case "spell":
      return t.spell.kind === "heal" ? HEAL_TICKS : BLOOM_TICKS;
    case "remains":
      return t.ticks;
  }
}

/**
 * G4a: Verzögerung der Funken nach dem Schadensereignis in Ticks: beim Nahkampf zum Scheitelpunkt des
 * Ausfallschritts, bei Geschossen und Fähigkeits-Strahlen, wenn der Kopf ankommt; sonst sofort.
 */
export function hitDelay(damageKind: "attack" | "ability", from: WorldPoint | null, to: WorldPoint): number {
  if (!from) return 0;
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  if (distance < 1e-6) return 0;
  if (damageKind === "ability" || distance > RANGED_DISTANCE) return LINE_TICKS;
  return LUNGE_TICKS / 2;
}

/** Texte, die ein Schritt über seinem Ziel erzeugt (ohne Position). */
export function stepTexts(step: ReplayStep): { target: UnitId; text: string; tone: EffectTone }[] {
  switch (step.kind) {
    case "damage": {
      const out: { target: UnitId; text: string; tone: EffectTone }[] = [];
      if (step.hpLoss > 0) out.push({ target: step.target, text: `−${step.hpLoss}`, tone: "damage" });
      if (step.absorbed > 0) out.push({ target: step.target, text: `−${step.absorbed} Schild`, tone: "shield" });
      return out;
    }
    case "heal":
      return step.amount > 0 ? [{ target: step.target, text: `+${step.amount}`, tone: "heal" }] : [];
    case "shield":
      return step.amount > 0 ? [{ target: step.target, text: `+${step.amount} Schild`, tone: "shield" }] : [];
    case "buff":
      return step.amount !== 0 ? [{ target: step.target, text: buffText(step.stat, step.amount), tone: "buff" }] : [];
    case "keyword":
      return [{ target: step.target, text: keywordText(step.keyword), tone: "buff" }];
    case "stun":
      return [{ target: step.unit, text: "betäubt", tone: "status" }];
    case "wound":
      return [{ target: step.unit, text: "verwundet", tone: "status" }];
    default:
      return [];
  }
}

const timedCache = new WeakMap<CombatReplay, WeakMap<BoardLayout, Timed[]>>();

function timedEffects(layout: BoardLayout, replay: CombatReplay): Timed[] {
  let perLayout = timedCache.get(replay);
  if (!perLayout) {
    perLayout = new WeakMap();
    timedCache.set(replay, perLayout);
  }
  const cached = perLayout.get(layout);
  if (cached) return cached;
  const result: Timed[] = [];
  for (const t of replay.ticks) {
    const frame = new Map(replayFrameAt(replay, t.tick).map((f) => [f.unitId, f] as const));
    const where = (unit: UnitId | null): WorldPoint | null => {
      const f = unit === null ? undefined : frame.get(unit);
      return f ? arenaCellPosition(layout, replay.arena, f.cell) : null;
    };
    const playerOf = (unit: UnitId): number => frame.get(unit)?.player ?? 0;
    const stacks = new Map<UnitId, number>();
    for (const [i, step] of t.steps.entries()) {
      const key = `${t.tick}:${i}`;
      if (step.kind === "attack") {
        const from = where(step.unit);
        const to = where(step.target);
        if (!from || !to) continue;
        const distance = Math.hypot(to.x - from.x, to.z - from.z);
        if (distance > RANGED_DISTANCE) {
          result.push({ tick: t.tick, key, type: "line", line: { kind: "shot", from, to, player: playerOf(step.unit) } });
        } else if (distance > 0) {
          result.push({
            tick: t.tick,
            key,
            type: "lunge",
            unit: step.unit,
            offset: { x: (to.x - from.x) * LUNGE_SHARE, z: (to.z - from.z) * LUNGE_SHARE },
          });
          // G4b: Hiebspur vor dem Angreifer, quer zur Angriffsrichtung.
          const direction = { x: (to.x - from.x) / distance, z: (to.z - from.z) / distance };
          result.push({ tick: t.tick, key: `${key}:slash`, type: "slash", slash: { origin: from, direction, reach: distance, side: slashSide(key) } });
        }
        continue;
      }
      if (step.kind === "ability") {
        const from = where(step.unit);
        if (!from) continue;
        result.push({ tick: t.tick, key, type: "flash", flash: { kind: "ability", position: from, player: playerOf(step.unit) } });
        const to = step.target === null || step.target === step.unit ? null : where(step.target);
        if (to) {
          result.push({ tick: t.tick, key: `${key}:line`, type: "line", line: { kind: "ability", from, to, player: playerOf(step.unit) } });
          // G4c: Tintenblüte, wenn die Schliere ankommt.
          result.push({ tick: t.tick, key: `${key}:bloom`, type: "spell", spell: { kind: "bloom", position: to }, delay: LINE_TICKS });
        }
        continue;
      }
      if (step.kind === "summon") {
        const position = arenaCellPosition(layout, replay.arena, step.cell);
        if (position) result.push({ tick: t.tick, key, type: "flash", flash: { kind: "summon", position, player: playerOf(step.unit) } });
        continue;
      }
      if (step.kind === "damage" && step.amount > 0) {
        // G4a: Funken vom Angreifer weg; kühl, wenn der Schild alles abfängt.
        const to = where(step.target);
        if (to) {
          const kind = step.hpLoss > 0 ? "spark" : "shieldSpark";
          const from = where(step.source);
          const direction = directionBetween(from, to);
          const delay = hitDelay(step.damageKind, from, to);
          result.push({ tick: t.tick, key: `${key}:sparks`, type: "burst", burst: { kind, position: to, height: HIT_HEIGHT, direction, count: sparkCount(step.amount) }, delay });
          // G4b: Staub am Boden, wenn ein Angriff (nicht eine Fähigkeit) aufschlägt.
          if (step.damageKind === "attack") {
            result.push({ tick: t.tick, key: `${key}:dust`, type: "dust", burst: { kind: "dust", position: to, height: PARTICLE_FLOOR + 0.04, direction, count: dustCount(step.amount) }, delay });
          }
        }
      }
      if (step.kind === "death") {
        // G4d: Die Figur zerfällt zu Asche, am Boden quillt Staub (Ort aus dem Bild vor dem Tod).
        const position = where(step.unit);
        if (position) {
          for (const r of deathRemains(`${key}:death`, position)) {
            result.push({ tick: t.tick, key: r.burst.key, type: "remains", burst: r.burst, delay: r.delay, ticks: r.ticks });
          }
        }
        continue;
      }
      if (step.kind === "heal" && step.amount > 0) {
        // G4c: Heilung mit aufsteigenden Pünktchen.
        const position = where(step.target);
        if (position) result.push({ tick: t.tick, key: `${key}:heal`, type: "spell", spell: { kind: "heal", position }, delay: 0 });
      }
      if (step.kind === "shield" && step.amount > 0) {
        const position = where(step.target);
        if (position) result.push({ tick: t.tick, key: `${key}:flash`, type: "flash", flash: { kind: "shield", position, player: playerOf(step.target) } });
      }
      for (const [j, text] of stepTexts(step).entries()) {
        const position = where(text.target);
        if (!position) continue;
        const stack = stacks.get(text.target) ?? 0;
        stacks.set(text.target, stack + 1);
        const shape = frame.get(text.target)?.shape ?? "token";
        result.push({ tick: t.tick, key: `${key}:${j}`, type: "text", text: { position, text: text.text, tone: text.tone, stack, shape } });
      }
    }
  }
  perLayout.set(layout, result);
  return result;
}

/**
 * G4e: Uhr (in Ticks), bei der der Abschnitt eines Kampfs samt Pause nach `endTick` endet (`END_PAUSE_MS`). Bis
 * dahin ist jede Wirkung des Kampfs abgelaufen.
 */
export function combatEffectHorizon(replay: CombatReplay): number {
  return replay.endTick + (END_PAUSE_MS * BASE_TICKS_PER_SECOND) / 1000;
}

/**
 * Wirkungen des laufenden Kampfs bei `tick` + `fraction` (wie `ReplayPlayer.position()`). Eine Wirkung aus
 * Tick `e` ist sichtbar, solange 0 ≤ (tick + fraction − e) < ihre Dauer; `age` ist dieser Anteil (0 bis unter 1).
 */
export function combatEffects(layout: BoardLayout, replay: CombatReplay, tick: number, fraction: number): CombatEffects {
  const elapsed = tick + fraction;
  const effects = emptyCombatEffects();
  const horizon = combatEffectHorizon(replay);
  for (const t of timedEffects(layout, replay)) {
    if (t.tick > elapsed) break;
    const start = t.type === "burst" || t.type === "dust" || t.type === "spell" || t.type === "remains" ? t.tick + t.delay : t.tick;
    if (start > elapsed) continue;
    // G4e: Was über das Ende der Pause nach dem Kampf hinaus liefe (z. B. Asche des zuletzt Gefallenen), läuft
    // schneller ab, damit beim Wechsel zum nächsten Abschnitt nichts abrupt verschwindet.
    const span = Math.min(duration(t), horizon - start);
    if (span <= 0) continue;
    const age = (elapsed - start) / span;
    if (age >= 1) continue;
    switch (t.type) {
      case "lunge": {
        const swing = Math.sin(Math.PI * age);
        effects.offsets.set(t.unit, { x: t.offset.x * swing, z: t.offset.z * swing });
        break;
      }
      case "line":
        effects.lines.push({ ...t.line, key: t.key, age });
        break;
      case "flash":
        effects.flashes.push({ ...t.flash, key: t.key, age });
        break;
      case "text":
        effects.texts.push({ ...t.text, key: t.key, age });
        break;
      case "burst":
        effects.bursts.push({ ...t.burst, key: t.key, age });
        break;
      case "dust":
        effects.dust.push({ ...t.burst, key: t.key, age });
        break;
      case "slash":
        effects.slashes.push({ ...t.slash, key: t.key, age });
        break;
      case "spell":
        effects.spells.push({ ...t.spell, key: t.key, age });
        break;
      case "remains":
        effects.remains.push({ ...t.burst, age });
        break;
    }
  }
  return effects;
}
