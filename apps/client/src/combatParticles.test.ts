import { describe, expect, it } from "vitest";
import { ArcRotateCamera, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { type GameEvent, loadGameData } from "@game/engine";
import { buildBoardLayout, frontPairsFor } from "./boardLayout";
import { combatReplays } from "./combatReplay";
import { createParticleRenderer } from "./combatParticleMeshes";
import {
  allParticles,
  burstParticles,
  directionBetween,
  HIT_HEIGHT,
  MAX_BURST_PARTICLES,
  PARTICLE_FLOOR,
  PARTICLE_STYLES,
  type ParticleBurst,
  particleHash,
  SPARK_TICKS,
  sparkCount,
} from "./combatParticles";
import { arenaCellPosition } from "./replayAnimation";
import { combatEffects, hitDelay, LINE_TICKS, LUNGE_TICKS } from "./replayEffects";

const data = loadGameData();
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);
const base = { round: 1, phase: "combat" as const, arena: "center" };
const at = (col: number, row: number) => arenaCellPosition(layout, "center", { col, row })!;

/** 1 (Nahkampf) trifft 2 auf Leben; 3 (fern) trifft nur den Schild von 2; 4 trifft mit Fähigkeit; 0-Schaden ohne Funken. */
function log(): GameEvent[] {
  return [
    {
      ...base,
      type: "combat_started",
      players: [0, 1],
      fighters: [
        { unitId: 1, player: 0, sourceId: "recruit", cell: { col: 2, row: 3 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 2, player: 1, sourceId: "recruit", cell: { col: 3, row: 3 }, hp: 9, maxHp: 9, shield: 3 },
        { unitId: 3, player: 0, sourceId: "recruit", cell: { col: 6, row: 6 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 4, player: 0, sourceId: "recruit", cell: { col: 0, row: 0 }, hp: 3, maxHp: 3, shield: 0 },
      ],
    },
    { ...base, type: "combat_attack", tick: 3, unit: 1, target: 2 },
    { ...base, type: "combat_damage", tick: 3, source: 1, target: 2, kind: "attack", amount: 2, absorbed: 0, hpLoss: 2, hp: 7 },
    { ...base, type: "combat_attack", tick: 20, unit: 3, target: 2 },
    { ...base, type: "combat_damage", tick: 20, source: 3, target: 2, kind: "attack", amount: 3, absorbed: 3, hpLoss: 0, hp: 7 },
    { ...base, type: "combat_ability", tick: 40, unit: 4, target: 2 },
    { ...base, type: "combat_damage", tick: 40, source: 4, target: 2, kind: "ability", amount: 12, absorbed: 0, hpLoss: 7, hp: 0 },
    { ...base, type: "combat_attack", tick: 60, unit: 1, target: 2 },
    { ...base, type: "combat_damage", tick: 60, source: 1, target: 2, kind: "attack", amount: 0, absorbed: 0, hpLoss: 0, hp: 0 },
    { ...base, type: "combat_ended", tick: 100, winner: 0, survivors: [1, 3, 4] },
  ] as GameEvent[];
}
const replay = combatReplays(data, log())[0]!;

function burst(extra: Partial<ParticleBurst> = {}): ParticleBurst {
  return { key: "k", kind: "spark", position: { x: 1, z: 2 }, height: HIT_HEIGHT, direction: { x: 1, z: 0 }, count: 10, age: 0.3, ...extra };
}

describe("G4a: Partikel-Baukasten", () => {
  it("G4a: Teilchen sind deterministisch – gleicher Schlüssel und gleiches Alter ergeben dasselbe Bild, anderer Schlüssel ein anderes", () => {
    expect(burstParticles(burst())).toEqual(burstParticles(burst()));
    expect(burstParticles(burst({ key: "j" }))).not.toEqual(burstParticles(burst()));
    for (let i = 0; i < 200; i++) {
      const h = particleHash("x", i, i % 7);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
    // Ungefähr gleichverteilt (kein festsitzender Wert).
    const mean = Array.from({ length: 1000 }, (_, i) => particleHash("m", i, 0)).reduce((a, b) => a + b, 0) / 1000;
    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });

  it("G4a: Funken entstehen an der Trefferstelle, fliegen vom Angreifer weg, fallen nicht unter den Boden und sind am Ende weg", () => {
    const start = burstParticles(burst({ age: 0 }));
    expect(start).toHaveLength(10);
    for (const p of start) {
      expect(p.x).toBeCloseTo(1);
      expect(p.z).toBeCloseTo(2);
      expect(p.y).toBeCloseTo(HIT_HEIGHT);
    }
    const mid = burstParticles(burst({ age: 0.4, count: MAX_BURST_PARTICLES }));
    const ahead = mid.filter((p) => p.x > 1).length;
    expect(ahead).toBeGreaterThan(mid.length * 0.8);
    for (let age = 0; age < 1; age += 0.05) {
      for (const p of burstParticles(burst({ age, direction: null }))) expect(p.y).toBeGreaterThanOrEqual(PARTICLE_FLOOR);
    }
    expect(burstParticles(burst({ age: 1 }))).toEqual([]);
    expect(burstParticles(burst({ age: -0.1 }))).toEqual([]);
    // Ohne Richtung streuen sie in alle Richtungen.
    const round = burstParticles(burst({ age: 0.4, direction: null, count: MAX_BURST_PARTICLES }));
    expect(round.some((p) => p.x < 1)).toBe(true);
    expect(round.some((p) => p.x > 1)).toBe(true);
  });

  it("G4a: Funken kühlen ab – sie werden kleiner und dunkler, Schild-Funken sind kühler als Treffer-Funken", () => {
    const brightness = (c: readonly number[]) => c[0]! + c[1]! + c[2]!;
    const early = burstParticles(burst({ age: 0.05, count: 1 }))[0]!;
    const late = burstParticles(burst({ age: 0.5, count: 1 }))[0]!;
    expect(late.size).toBeLessThan(early.size);
    expect(brightness(late.color)).toBeLessThan(brightness(early.color));
    const warm = PARTICLE_STYLES.spark.hot;
    const cool = PARTICLE_STYLES.shieldSpark.hot;
    expect(warm[0] - warm[2]).toBeGreaterThan(0.3);
    expect(cool[2]).toBeGreaterThanOrEqual(cool[0]);
    // Keine grellen Neonfarben: abgekühlt gedeckt.
    expect(brightness(PARTICLE_STYLES.spark.cold)).toBeLessThan(1);
  });

  it("G4a: Menge wächst mit dem Schaden und ist begrenzt; kein Schaden, keine Funken", () => {
    expect(sparkCount(0)).toBe(0);
    expect(sparkCount(1)).toBeGreaterThanOrEqual(4);
    expect(sparkCount(3)).toBeGreaterThan(sparkCount(1));
    expect(sparkCount(100)).toBe(MAX_BURST_PARTICLES);
    expect(directionBetween(null, { x: 0, z: 0 })).toBeNull();
    expect(directionBetween({ x: 0, z: 0 }, { x: 0, z: 0 })).toBeNull();
    const d = directionBetween({ x: 0, z: 0 }, { x: 3, z: 4 })!;
    expect(d.x).toBeCloseTo(0.6);
    expect(d.z).toBeCloseTo(0.8);
  });
});

describe("G4a: Treffer-Funken in der Kampfwiedergabe", () => {
  it("R-19.2, G4a: Nahkampftreffer sprüht warme Funken im Scheitel des Ausfallschritts vom Angreifer weg", () => {
    const delay = hitDelay("attack", at(2, 3), at(3, 3));
    expect(delay).toBe(LUNGE_TICKS / 2);
    expect(combatEffects(layout, replay, 3, delay - 0.01).bursts).toEqual([]);
    const fx = combatEffects(layout, replay, 3, delay);
    expect(fx.bursts).toHaveLength(1);
    const b = fx.bursts[0]!;
    expect(b.kind).toBe("spark");
    expect(b.position).toEqual(at(3, 3));
    expect(b.count).toBe(sparkCount(2));
    expect(b.age).toBe(0);
    const dir = directionBetween(at(2, 3), at(3, 3))!;
    expect(b.direction!.x).toBeCloseTo(dir.x);
    expect(b.direction!.z).toBeCloseTo(dir.z);
    expect(combatEffects(layout, replay, 3 + delay + SPARK_TICKS, 0).bursts).toEqual([]);
  });

  it("R-19.2, G4a: Fernschuss nur auf den Schild sprüht kühle Funken, wenn das Geschoss ankommt", () => {
    expect(hitDelay("attack", at(6, 6), at(3, 3))).toBe(LINE_TICKS);
    expect(combatEffects(layout, replay, 20 + LINE_TICKS - 1, 0).bursts).toEqual([]);
    const fx = combatEffects(layout, replay, 20 + LINE_TICKS, 0.5);
    expect(fx.bursts.map((b) => b.kind)).toEqual(["shieldSpark"]);
    expect(fx.bursts[0]!.age).toBeCloseTo(0.5 / SPARK_TICKS);
  });

  it("R-19.2, G4a: Fähigkeit trifft nach dem Strahl mit der größten Funkenmenge; Schaden 0 sprüht nichts", () => {
    const fx = combatEffects(layout, replay, 40 + LINE_TICKS, 0);
    expect(fx.bursts.map((b) => [b.kind, b.count])).toEqual([["spark", MAX_BURST_PARTICLES]]);
    for (let f = 0; f < 20; f++) expect(combatEffects(layout, replay, 60, f).bursts).toEqual([]);
    expect(hitDelay("ability", null, at(0, 0))).toBe(0);
  });

  it("G4a: Babylon-Zeichner zeigt genau die Teilchen eines Bildes als Thin Instances ohne Schatten und leert sich danach", () => {
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 });
    const scene = new Scene(engine);
    new ArcRotateCamera("camera", 0, 1, 10, Vector3.Zero(), scene);
    const renderer = createParticleRenderer(scene);
    const fx = combatEffects(layout, replay, 40 + LINE_TICKS, 2);
    const ps = allParticles(fx.bursts);
    expect(ps.length).toBeGreaterThan(0);
    renderer.update(ps);
    expect(renderer.count()).toBe(ps.length);
    expect(renderer.mesh.thinInstanceCount).toBe(ps.length);
    expect(renderer.mesh.isVisible).toBe(true);
    expect((renderer.mesh.metadata as { castsShadow?: boolean }).castsShadow).toBe(false);
    // Viele Teilchen auf einmal (Puffer wächst).
    const many = Array.from({ length: 300 }, (_, i) => ({ x: i, y: 1, z: 0, size: 0.1, color: [1, 0.5, 0.2] as const }));
    renderer.update(many);
    expect(renderer.mesh.thinInstanceCount).toBe(300);
    scene.render();
    renderer.update([]);
    expect(renderer.count()).toBe(0);
    expect(renderer.mesh.isVisible).toBe(false);
    renderer.dispose();
    scene.dispose();
    engine.dispose();
  });
});
