import { describe, expect, it } from "vitest";
import { type GameEvent, loadGameData } from "@game/engine";
import { buildBoardLayout, frontPairsFor, seatPillarPosition, type WorldPoint } from "./boardLayout";
import { combatReplays } from "./combatReplay";
import { burstParticles, PARTICLE_STYLES } from "./combatParticles";
import {
  ASH_LAYERS,
  ASH_PER_LAYER,
  ASH_TICKS,
  BREAKTHROUGH_ARC,
  BREAKTHROUGH_HIT_HEIGHT,
  BREAKTHROUGH_SPARKS,
  BREAKTHROUGH_STANDOFF,
  BREAKTHROUGH_TRAIL,
  breakthroughImpact,
  breakthroughParticles,
  breakthroughPoint,
  breakthroughTarget,
  DEATH_FADE_FROM,
  DEATH_SINK,
  DEATH_TILT,
  deathPose,
  deathRemains,
  REMAINS_DUST,
} from "./deathEffects";
import { roundReplay, roundSegments } from "./effectReplay";
import { activeFighters, arenaCellPosition, DEATH_FADE_TICKS, roundFighters } from "./replayAnimation";
import { combatEffects, effectParticles, emptyCombatEffects } from "./replayEffects";
import { HIT_AT, LINE_END, type Locate, roundFrame } from "./roundAnimation";

const data = loadGameData();
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);
const base = { round: 1, phase: "combat" as const, arena: "center" };

/** Mitte: 1 besiegt 2 in Tick 10; 3 besiegt 4 im letzten Tick (20 = Ende). */
function log(): GameEvent[] {
  return [
    {
      ...base,
      type: "combat_started",
      players: [0, 1],
      fighters: [
        { unitId: 1, player: 0, sourceId: "recruit", cell: { col: 2, row: 3 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 2, player: 1, sourceId: "recruit", cell: { col: 3, row: 3 }, hp: 2, maxHp: 2, shield: 0 },
        { unitId: 3, player: 0, sourceId: "recruit", cell: { col: 5, row: 5 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 4, player: 1, sourceId: "recruit", cell: { col: 6, row: 5 }, hp: 1, maxHp: 1, shield: 0 },
      ],
    },
    { ...base, type: "combat_attack", tick: 10, unit: 1, target: 2 },
    { ...base, type: "combat_damage", tick: 10, source: 1, target: 2, kind: "attack", amount: 3, absorbed: 0, hpLoss: 2, hp: -1 },
    { ...base, type: "combat_unit_died", tick: 10, unit: 2, killer: 1 },
    { ...base, type: "combat_attack", tick: 20, unit: 3, target: 4 },
    { ...base, type: "combat_damage", tick: 20, source: 3, target: 4, kind: "attack", amount: 2, absorbed: 0, hpLoss: 1, hp: -1 },
    { ...base, type: "combat_unit_died", tick: 20, unit: 4, killer: 3 },
    { ...base, type: "combat_ended", tick: 20, winner: 0, survivors: [1, 3] },
  ] as GameEvent[];
}
const replay = combatReplays(data, log())[0]!;

/** Runde 3 von Hand (wie in `roundAnimation.test.ts`): Ilyra besiegt 5 vor dem Kampf, danach Kampf und Durchbruch gegen 1. */
function effectReplayHandLog(): GameEvent[] {
  const ev = (phase: string, payload: Record<string, unknown>): GameEvent => ({ round: 3, phase, ...payload }) as GameEvent;
  const arena = "front:0-1";
  return [
    ev("leaderAbilities", { type: "leader_ability_resolved", player: 1, leaderId: "ilyra", category: "damage", level: 2, branchId: null }),
    ev("leaderAbilities", { type: "unit_damaged", player: 0, unitId: 5, amount: 3, absorbed: 0, hpLoss: 3, hp: 0, cardId: "ilyra" }),
    ev("leaderAbilities", { type: "unit_defeated", player: 0, unitId: 5, cardId: "ilyra" }),
    ev("combat", {
      type: "combat_started",
      arena,
      players: [0, 1],
      fighters: [
        { unitId: 6, player: 0, sourceId: "recruit", cell: { col: 1, row: 2 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 30, player: 1, sourceId: "recruit", cell: { col: 2, row: 2 }, hp: 1, maxHp: 1, shield: 0 },
      ],
    }),
    ev("combat", { type: "combat_attack", arena, tick: 2, unit: 6, target: 30 }),
    ev("combat", { type: "combat_damage", arena, tick: 2, source: 6, target: 30, kind: "attack", amount: 2, absorbed: 0, hpLoss: 1, hp: -1 }),
    ev("combat", { type: "combat_unit_died", arena, tick: 2, unit: 30, killer: 6 }),
    ev("combat", { type: "combat_ended", arena, tick: 2, winner: 0, survivors: [6] }),
    ev("combatResolution", { type: "breakthrough_damage", arena, winner: 0, loser: 1, breakthrough: 2, baseDamage: 1, amount: 3, life: 17 }),
  ];
}
const cell = (col: number, row: number): WorldPoint => arenaCellPosition(layout, "center", { col, row })!;

describe("G4d: Sterben – Einsinken statt nur Ausblenden", () => {
  it("G4d: eine lebende Figur bleibt unverändert, eine sterbende sinkt immer tiefer, sackt zusammen und ist am Ende weg", () => {
    expect(deathPose(0, "a")).toEqual({ sink: 0, tilt: 0, scaleY: 1, scaleXZ: 1, visibility: 1 });
    let previous = deathPose(0, "a");
    for (let d = 0.1; d <= 1.0001; d += 0.1) {
      const pose = deathPose(d, "a");
      expect(pose.sink).toBeGreaterThan(previous.sink);
      expect(pose.scaleY).toBeLessThan(previous.scaleY);
      expect(pose.visibility).toBeLessThanOrEqual(previous.visibility);
      expect(Math.abs(pose.tilt)).toBeLessThanOrEqual(DEATH_TILT + 1e-9);
      previous = pose;
    }
    expect(deathPose(1, "a").sink).toBeCloseTo(DEATH_SINK);
    expect(deathPose(1, "a").visibility).toBe(0);
  });

  it("G4d: die Figur bleibt beim Einsinken zunächst ganz sichtbar und blendet erst ab der Hälfte aus", () => {
    expect(deathPose(DEATH_FADE_FROM - 0.01, "a").visibility).toBe(1);
    expect(deathPose(DEATH_FADE_FROM - 0.01, "a").sink).toBeGreaterThan(0.05);
    expect(deathPose((1 + DEATH_FADE_FROM) / 2, "a").visibility).toBeCloseTo(0.5);
  });

  it("G4d: die Kipprichtung ist je Figur fest (gleicher Schlüssel = gleiche Seite), es gibt beide Seiten", () => {
    expect(deathPose(0.4, "front:0-1:7").tilt).toBe(deathPose(0.4, "front:0-1:7").tilt);
    const sides = new Set(Array.from({ length: 20 }, (_, i) => Math.sign(deathPose(0.6, `center:${i}`).tilt)));
    expect(sides).toEqual(new Set([1, -1]));
  });

  it("G4d: die Wiedergabe meldet `dying` nur für sterbende Figuren, passend zum Ausblenden", () => {
    const victim = (tick: number, fraction = 0) => activeFighters(layout, replay, tick, fraction).find((f) => f.unitId === 2);
    expect(victim(8)?.dying).toBeUndefined();
    expect(victim(9)?.dying).toBeUndefined();
    expect(victim(10)?.dying).toBeCloseTo(1 / DEATH_FADE_TICKS);
    expect(victim(9 + DEATH_FADE_TICKS / 2)?.dying).toBeCloseTo(0.5);
    expect(victim(9 + DEATH_FADE_TICKS)).toBeUndefined();
    expect(activeFighters(layout, replay, 12, 0).find((f) => f.unitId === 1)?.dying).toBeUndefined();
  });

  it("G4d: wer im letzten Tick fällt, sinkt in der Pause nach dem Ende mit der Uhr des Kampfs weiter ein und verschwindet", () => {
    const last = (clock: number | null) => roundFighters(layout, [replay], { index: 0, tick: 20, fraction: 0, clock }).find((f) => f.unitId === 4);
    // Ohne Uhr bliebe die Figur beim Ende stehen (Abspielposition hält bei `endTick`).
    expect(last(null)?.dying).toBeCloseTo(1 / DEATH_FADE_TICKS);
    expect(last(20 + DEATH_FADE_TICKS / 2 - 1)?.dying).toBeCloseTo(0.5);
    expect(last(20 + DEATH_FADE_TICKS)).toBeUndefined();
    // Überlebende stehen weiter an ihrem Feld.
    const survivor = roundFighters(layout, [replay], { index: 0, tick: 20, fraction: 0, clock: 30 }).find((f) => f.unitId === 3);
    expect(survivor?.position).toEqual(cell(5, 5));
  });
});

describe("G4d: Zerfallen – Asche und Staub", () => {
  it("G4d: Asche löst sich nacheinander von den Füßen bis zum Kopf, dazu Staub am Boden; höchstens 26 Teilchen je Tod", () => {
    const remains = deathRemains("k", { x: 1, z: 2 });
    const ash = remains.filter((r) => r.burst.kind === "ash");
    expect(ash.map((r) => r.burst.height)).toEqual(ASH_LAYERS.map((l) => l.height));
    for (let i = 1; i < ash.length; i++) {
      expect(ash[i]!.burst.height).toBeGreaterThan(ash[i - 1]!.burst.height);
      expect(ash[i]!.delay).toBeGreaterThan(ash[i - 1]!.delay);
    }
    expect(remains.filter((r) => r.burst.kind === "dust")).toHaveLength(1);
    expect(remains.reduce((n, r) => n + r.burst.count, 0)).toBe(ASH_LAYERS.length * ASH_PER_LAYER + REMAINS_DUST);
    expect(remains.reduce((n, r) => n + r.burst.count, 0)).toBeLessThanOrEqual(26);
    expect(new Set(remains.map((r) => r.burst.key)).size).toBe(remains.length);
  });

  it("G4d: Ascheflocken steigen auf, treiben auseinander und kühlen von Glut zu Aschgrau ab", () => {
    const flake = { key: "a", kind: "ash" as const, position: { x: 0, z: 0 }, height: 0.7, direction: null, count: 6 };
    const early = burstParticles({ ...flake, age: 0.05 });
    const later = burstParticles({ ...flake, age: 0.5 });
    expect(early).toHaveLength(6);
    const meanY = (ps: { y: number }[]) => ps.reduce((s, p) => s + p.y, 0) / ps.length;
    const meanR = (ps: { x: number; z: number }[]) => ps.reduce((s, p) => s + Math.hypot(p.x, p.z), 0) / ps.length;
    expect(meanY(later)).toBeGreaterThan(meanY(early));
    expect(meanR(later)).toBeGreaterThan(meanR(early));
    // Glut: Rot über Blau; Asche am Ende fast grau.
    const { hot, cold } = PARTICLE_STYLES.ash;
    expect(hot[0] - hot[2]).toBeGreaterThan(0.4);
    expect(Math.max(...cold) - Math.min(...cold)).toBeLessThan(0.08);
  });

  it("G4d: der Tod im Kampf zerfällt am Feld des Gestorbenen, ab dem Tick des Todes, und ist nach der Asche-Dauer vorbei", () => {
    expect(combatEffects(layout, replay, 9, 0.9).remains).toEqual([]);
    const fx = combatEffects(layout, replay, 10, 0.5);
    expect(fx.remains.length).toBeGreaterThan(0);
    expect(fx.remains.every((b) => b.position.x === cell(3, 3).x && b.position.z === cell(3, 3).z)).toBe(true);
    expect(fx.remains.map((b) => b.kind)).toContain("ash");
    const lastDelay = Math.max(...ASH_LAYERS.map((l) => l.delay));
    expect(combatEffects(layout, replay, 10 + lastDelay + ASH_TICKS, 0).remains.filter((b) => b.key.startsWith("10:"))).toEqual([]);
    // Gleiche Abspielstelle = gleiches Bild.
    expect(effectParticles(combatEffects(layout, replay, 12, 0.25))).toEqual(effectParticles(combatEffects(layout, replay, 12, 0.25)));
  });

  it("G4d: Asche und Staub werden mit allen anderen Teilchen gezeichnet", () => {
    const fx = emptyCombatEffects();
    expect(effectParticles(fx)).toEqual([]);
    fx.remains.push(...deathRemains("k", { x: 0, z: 0 }).map((r) => ({ ...r.burst, age: 0.1 })));
    expect(effectParticles(fx).length).toBeGreaterThan(0);
  });
});

describe("G4d: Durchbruch zur Säule mit Glut", () => {
  const from: WorldPoint = { x: 0, z: 0 };
  const pillar: WorldPoint = { x: 10, z: 0 };

  it("G4d: der Aufschlag liegt vor dem Schaft der Säule, zur Front hin", () => {
    const target = breakthroughTarget(from, pillar);
    expect(Math.hypot(target.x - pillar.x, target.z - pillar.z)).toBeCloseTo(BREAKTHROUGH_STANDOFF);
    expect(target.x).toBeLessThan(pillar.x);
    expect(target.z).toBeCloseTo(0);
    expect(breakthroughTarget(pillar, pillar)).toEqual(pillar);
  });

  it("G4d: die Glut fliegt in hohem Bogen von der Front zum Aufschlag, mit großem Kern und langem, abkühlendem Schweif", () => {
    const flight = { key: "b", from, to: breakthroughTarget(from, pillar), age: 0 };
    expect(breakthroughPoint(flight, 1).y).toBeCloseTo(BREAKTHROUGH_HIT_HEIGHT);
    expect(breakthroughPoint(flight, 0.5).y).toBeGreaterThan(BREAKTHROUGH_HIT_HEIGHT + BREAKTHROUGH_ARC * 0.8);
    const mid = breakthroughParticles({ ...flight, age: 0.6 });
    expect(mid).toHaveLength(3 + BREAKTHROUGH_TRAIL);
    expect(mid[0]!.size).toBeGreaterThan(PARTICLE_STYLES.ember.size * 1.5);
    expect(mid[mid.length - 1]!.size).toBeLessThan(mid[0]!.size / 4);
    // Schweif kühlt ab: das letzte Teilchen ist dunkler als der Kern.
    expect(mid[mid.length - 1]!.color[1]).toBeLessThan(mid[0]!.color[1]);
    expect(breakthroughParticles({ ...flight, age: 0 })).toHaveLength(3);
    expect(breakthroughParticles({ ...flight, age: 1 })).toEqual([]);
  });

  it("G4d: beim Aufschlag sprühen Funken zur Front zurück", () => {
    const target = breakthroughTarget(from, pillar);
    const impact = breakthroughImpact("k", from, target, 0.2);
    expect(impact).toMatchObject({ kind: "spark", count: BREAKTHROUGH_SPARKS, height: BREAKTHROUGH_HIT_HEIGHT, position: target });
    expect(impact.direction?.x).toBeCloseTo(-1);
  });

  it("R-10.1, G4d: in der Rundenwiedergabe fliegt der Durchbruch als Glut zur Säule des Verlierers, die Funken folgen dem Aufschlag", () => {
    const s = roundSegments(roundReplay(data, effectReplayHandLog(), 3));
    const index = s.findIndex((x) => x.kind === "effects" && x.group.source.kind === "breakthrough");
    expect(index).toBeGreaterThan(0);
    const locate: Locate = () => null;
    const cursor = (fraction: number) => ({ index, tick: 0, fraction, clock: null });
    const front = layout.arenas.find((a) => a.id === "front:0-1")!.center;
    const target = breakthroughTarget(front, seatPillarPosition(layout, 1)!);
    const flying = roundFrame(layout, s, cursor(0.2), locate);
    expect(flying.effects.lines).toMatchObject([{ kind: "breakthrough", from: front, to: target }]);
    expect(flying.effects.remains).toEqual([]);
    expect(effectParticles(flying.effects).length).toBeGreaterThan(3);
    const landed = roundFrame(layout, s, cursor(LINE_END + 0.05), locate);
    expect(landed.effects.lines).toEqual([]);
    expect(landed.effects.remains).toMatchObject([{ kind: "spark", position: target }]);
  });

  it("R-8.2, G4d: wer vor dem Kampf besiegt wird, zerfällt ab dem Treffer an seinem Platz zu Asche", () => {
    const s = roundSegments(roundReplay(data, effectReplayHandLog(), 3));
    const point: WorldPoint = { x: 40, z: 40 };
    const locate: Locate = (unit) => (unit === 5 ? point : null);
    const cursor = (fraction: number) => ({ index: 0, tick: 0, fraction, clock: null });
    expect(roundFrame(layout, s, cursor(HIT_AT - 0.01), locate).effects.remains).toEqual([]);
    const crumbling = roundFrame(layout, s, cursor(HIT_AT + 0.1), locate).effects.remains;
    expect(crumbling.map((b) => b.kind)).toContain("ash");
    expect(crumbling.every((b) => b.position === point)).toBe(true);
  });
});
