import { describe, expect, it } from "vitest";
import { type GameEvent, loadGameData, playerView } from "@game/engine";
import { buildBoardLayout, frontPairsFor } from "./boardLayout";
import { combatReplays } from "./combatReplay";
import { type Particle, PARTICLE_FLOOR, PARTICLE_STYLES, type Rgb } from "./combatParticles";
import { roundReplay, roundSegments } from "./effectReplay";
import { arenaCellPosition } from "./replayAnimation";
import { BLOOM_TICKS, combatEffects, effectParticles, HEAL_TICKS, LINE_TICKS } from "./replayEffects";
import { HIT_AT, roundFrame } from "./roundAnimation";
import { GameSession, HUMAN } from "./session";
import {
  flashParticles,
  INK_HEIGHT,
  INK_TRAIL,
  type InkStreak,
  inkPoint,
  inkStreakParticles,
  MAX_SPELL_PARTICLES,
  type SpellFlash,
  type SpellFlashKind,
} from "./spellEffects";

const data = loadGameData();
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);
const base = { round: 1, phase: "combat" as const, arena: "center" };
const at = (col: number, row: number) => arenaCellPosition(layout, "center", { col, row })!;

/** 4 wirkt bei Tick 40 eine Fähigkeit auf 2; bei Tick 60 ohne Ziel: heilt 1, gibt 3 Schild, beschwört 9. */
function log(): GameEvent[] {
  return [
    {
      ...base,
      type: "combat_started",
      players: [0, 1],
      fighters: [
        { unitId: 1, player: 0, sourceId: "recruit", cell: { col: 2, row: 3 }, hp: 1, maxHp: 3, shield: 0 },
        { unitId: 2, player: 1, sourceId: "recruit", cell: { col: 3, row: 3 }, hp: 9, maxHp: 9, shield: 0 },
        { unitId: 3, player: 0, sourceId: "recruit", cell: { col: 6, row: 6 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 4, player: 0, sourceId: "recruit", cell: { col: 0, row: 0 }, hp: 3, maxHp: 3, shield: 0 },
      ],
    },
    { ...base, type: "combat_ability", tick: 40, unit: 4, target: 2 },
    { ...base, type: "combat_damage", tick: 40, source: 4, target: 2, kind: "ability", amount: 2, absorbed: 0, hpLoss: 2, hp: 7 },
    { ...base, type: "combat_ability", tick: 60, unit: 4, target: null },
    { ...base, type: "combat_healed", tick: 60, source: 4, target: 1, amount: 2, hp: 3 },
    { ...base, type: "combat_healed", tick: 61, source: 4, target: 1, amount: 0, hp: 3 },
    { ...base, type: "combat_shielded", tick: 60, source: 4, target: 3, amount: 4, shield: 4 },
    { ...base, type: "combat_unit_summoned", tick: 60, unit: 9, team: 0, sourceId: "recruit", cell: { col: 1, row: 0 }, summoner: 4, hp: 1, maxHp: 1, shield: 0 },
    { ...base, type: "combat_ended", tick: 100, winner: 0, survivors: [1, 2, 3, 4, 9] },
  ] as GameEvent[];
}
const replay = combatReplays(data, log())[0]!;

const brightness = (c: Rgb): number => c[0] + c[1] + c[2];
const streak = (age: number): InkStreak => ({ key: "i", from: { x: 0, z: 0 }, to: { x: 6, z: 0 }, age });
const flash = (kind: SpellFlashKind, age: number): SpellFlash => ({ key: `f-${kind}`, kind, position: { x: 0, z: 0 }, age });
const meanSize = (ps: Particle[]): number => ps.reduce((s, p) => s + p.size, 0) / Math.max(1, ps.length);

describe("G4c: Tintenschliere statt Strahl und Kugel", () => {
  it("G4c: die Schliere beginnt am Wirker, endet am Ziel auf Trefferhöhe und windet sich seitlich", () => {
    const s = streak(0.5);
    expect(inkPoint(s, 0, 0, 0.3)).toEqual({ x: 0, y: INK_HEIGHT, z: 0 });
    const end = inkPoint(s, 1, 0, 0.3);
    expect(end.x).toBeCloseTo(6);
    expect(end.z).toBeCloseTo(0);
    // Unterwegs seitlich ausgelenkt, die beiden Fäden gegenphasig.
    const a = inkPoint(s, 0.4, 0, 0.3);
    const b = inkPoint(s, 0.4, 1, 0.3);
    expect(Math.abs(a.z)).toBeGreaterThan(0.02);
    expect(a.z).toBeCloseTo(-b.z);
  });

  it("G4c: Kopf beim Anteil age, dahinter nur bereits geflogene Strecke; vorbei bei age 1", () => {
    expect(inkStreakParticles(streak(0))).toHaveLength(2);
    const ps = inkStreakParticles(streak(0.9));
    expect(ps).toHaveLength(2 * (INK_TRAIL + 1));
    for (const p of ps) expect(p.x).toBeLessThanOrEqual(6 * 0.9 + 0.1);
    expect(inkStreakParticles(streak(1))).toEqual([]);
    expect(inkStreakParticles(streak(0.6))).toEqual(inkStreakParticles(streak(0.6)));
  });

  it("G4c: die Tinte zerläuft nach hinten – wird dunkler, erst breiter, am Ende klein; gedeckt statt Neon", () => {
    const ps = inkStreakParticles(streak(0.9)).slice(0, INK_TRAIL + 1);
    for (let i = 1; i < ps.length; i++) expect(brightness(ps[i]!.color)).toBeLessThan(brightness(ps[i - 1]!.color));
    expect(ps[3]!.size).toBeGreaterThan(ps[0]!.size);
    expect(ps[ps.length - 1]!.size).toBeLessThan(ps[0]!.size);
    const ink = PARTICLE_STYLES.ink;
    // Bläulich-violett (Blau vor Grün), frisch nicht grell, zerlaufen dunkles Tintenblau.
    expect(ink.hot[2]).toBeGreaterThan(ink.hot[1] + 0.2);
    expect(Math.max(...ink.hot)).toBeLessThan(0.95);
    expect(brightness(ink.cold)).toBeLessThan(brightness(ink.hot) * 0.5);
    expect(ink.cold[2]).toBeGreaterThan(ink.cold[0]);
  });
});

describe("G4c: Wirken, Schild, Beschwörung, Heilung, Tintenblüte", () => {
  const kinds: SpellFlashKind[] = ["ability", "shield", "summon", "heal", "bloom"];

  it("G4c: jede Art zeigt Teilchen, höchstens MAX_SPELL_PARTICLES, und ist bei age 1 vorbei", () => {
    for (const kind of kinds) {
      for (const age of [0.05, 0.3, 0.6, 0.9]) {
        const ps = flashParticles(flash(kind, age));
        expect(ps.length, `${kind} ${age}`).toBeGreaterThan(0);
        expect(ps.length).toBeLessThanOrEqual(MAX_SPELL_PARTICLES);
        for (const p of ps) {
          for (const v of [p.x, p.y, p.z, p.size]) expect(Number.isFinite(v)).toBe(true);
          expect(p.y).toBeGreaterThanOrEqual(PARTICLE_FLOOR - 1e-9);
          expect(Math.hypot(p.x, p.z)).toBeLessThan(1.2);
        }
      }
      expect(flashParticles(flash(kind, 1))).toEqual([]);
      expect(flashParticles(flash(kind, -0.1))).toEqual([]);
    }
  });

  it("G4c: Wirken steigt um den Wirker auf (statt goldenem Ring), in Tinte", () => {
    const early = flashParticles(flash("ability", 0.1));
    const late = flashParticles(flash("ability", 0.7));
    const height = (ps: Particle[]): number => Math.max(...ps.map((p) => p.y));
    expect(height(late)).toBeGreaterThan(height(early) + 0.4);
    for (const p of late) expect(p.color[2]).toBeGreaterThan(p.color[1]);
  });

  it("G4c: Schild – kühle Punkte auf zwei Ringen um die Figur, die verblassen", () => {
    const ps = flashParticles(flash("shield", 0.3));
    const heights = new Set(ps.map((p) => Math.round(p.y * 4)));
    expect(heights.size).toBeGreaterThanOrEqual(2);
    for (const p of ps) {
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(0.4);
      expect(p.color[2]).toBeGreaterThanOrEqual(p.color[0]);
    }
    expect(meanSize(flashParticles(flash("shield", 0.9)))).toBeLessThan(meanSize(ps));
  });

  it("G4c: Heilung – grünliche Pünktchen steigen auf; zurückhaltend klein", () => {
    const early = flashParticles(flash("heal", 0.35));
    const late = flashParticles(flash("heal", 0.8));
    const mean = (ps: Particle[]): number => ps.reduce((s, p) => s + p.y, 0) / ps.length;
    expect(mean(late)).toBeGreaterThan(mean(early));
    for (const p of early) expect(p.color[1]).toBeGreaterThan(p.color[2]);
    expect(PARTICLE_STYLES.heal.size).toBeLessThan(PARTICLE_STYLES.spark.size);
  });

  it("G4c: Beschwörung – Tintenspirale vom Boden zieht sich zusammen, dazu Staub", () => {
    const early = flashParticles(flash("summon", 0.1));
    const late = flashParticles(flash("summon", 0.7));
    const ink = (ps: Particle[]) => ps.filter((p) => p.color[2] > p.color[1]);
    const spread = (ps: Particle[]): number => Math.max(...ps.map((p) => Math.hypot(p.x, p.z)));
    expect(spread(ink(late))).toBeLessThan(spread(ink(early)));
    expect(Math.max(...ink(late).map((p) => p.y))).toBeGreaterThan(Math.max(...ink(early).map((p) => p.y)));
    expect(early.length).toBeGreaterThan(ink(early).length);
  });

  it("G4c: Tintenblüte – Tinte zerläuft ringförmig nach außen und sinkt", () => {
    const early = flashParticles(flash("bloom", 0.1));
    const late = flashParticles(flash("bloom", 0.6));
    const r = (ps: Particle[]): number => ps.reduce((s, p) => s + Math.hypot(p.x, p.z), 0) / ps.length;
    const y = (ps: Particle[]): number => ps.reduce((s, p) => s + p.y, 0) / ps.length;
    expect(r(late)).toBeGreaterThan(r(early));
    expect(y(late)).toBeLessThan(y(early));
  });
});

describe("G4c: Zauber in der Kampfwiedergabe", () => {
  it("R-19.2, G4c: Fähigkeit mit Ziel – Tintenschliere, dann Tintenblüte am Ziel, wenn sie ankommt", () => {
    const flying = combatEffects(layout, replay, 41, 0);
    expect(flying.lines.map((l) => l.kind)).toEqual(["ability"]);
    expect(flying.spells).toEqual([]);
    const ps = effectParticles(flying);
    expect(ps).toEqual([...inkStreakParticles(flying.lines[0]!), ...flying.flashes.flatMap(flashParticles)]);
    // Keine Glut mehr bei Fähigkeiten (Rot nie deutlich über Blau).
    for (const p of ps) expect(p.color[0]).toBeLessThan(p.color[2] + 0.1);
    const arrived = combatEffects(layout, replay, 40 + LINE_TICKS, 0);
    expect(arrived.spells.map((s) => [s.kind, s.position])).toEqual([["bloom", at(3, 3)]]);
    expect(combatEffects(layout, replay, 40 + LINE_TICKS + BLOOM_TICKS, 0).spells).toEqual([]);
  });

  it("R-19.2, G4c: Heilung zeigt aufsteigende Pünktchen am Geheilten (nicht bei 0), Schild und Beschwörung als Teilchen", () => {
    const fx = combatEffects(layout, replay, 60, 0.5);
    expect(fx.spells.map((s) => [s.kind, s.position])).toEqual([["heal", at(2, 3)]]);
    expect(fx.flashes.map((f) => f.kind)).toEqual(["ability", "shield", "summon"]);
    const ps = effectParticles(fx);
    expect(ps).toEqual([...fx.flashes.flatMap(flashParticles), ...fx.spells.flatMap(flashParticles)]);
    expect(combatEffects(layout, replay, 61, 0.5).spells.map((s) => s.key)).toEqual(["60:1:heal"]);
    expect(combatEffects(layout, replay, 60 + HEAL_TICKS, 0).spells).toEqual([]);
  });
});

/** Vorkampf: Anführer-Fähigkeit von Spieler 1 trifft 6 (kämpft); Nachkampf-Zauber gibt 6 Schild. */
function groupLog(): GameEvent[] {
  const R = 3;
  const ARENA = "front:0-1";
  const ev = (phase: string, payload: Record<string, unknown>): GameEvent => ({ round: R, phase, ...payload }) as GameEvent;
  return [
    ev("leaderAbilities", { type: "leader_ability_resolved", player: 1, leaderId: "ilyra", category: "damage", level: 2, branchId: null }),
    ev("leaderAbilities", { type: "unit_damaged", player: 0, unitId: 6, amount: 2, absorbed: 0, hpLoss: 1, hp: 2, cardId: "ilyra" }),
    ev("combat", {
      type: "combat_started",
      arena: ARENA,
      players: [0, 1],
      fighters: [{ unitId: 6, player: 0, sourceId: "recruit", cell: { col: 1, row: 2 }, hp: 2, maxHp: 3, shield: 0 }],
    }),
    ev("combat", { type: "combat_ended", arena: ARENA, tick: 1, winner: 0, survivors: [6] }),
    ev("postCombatSpells", { type: "spell_resolved", player: 0, cardInstanceId: 43, cardId: "rune_shield", slot: 2, tempo: 1 }),
    ev("postCombatSpells", { type: "unit_shielded", player: 0, unitId: 6, amount: 2, shield: 2, cardId: "rune_shield" }),
  ];
}

describe("G4c: Anführer-Fähigkeiten und Wirkungen vor und nach dem Kampf", () => {
  const segments = roundSegments(roundReplay(data, groupLog(), 3));
  const frame = (index: number, fraction: number) => roundFrame(layout, segments, { index, tick: 0, fraction, clock: null }, () => null);

  it("R-19.2, G4c: Anführer-Fähigkeit – Wirken und Tintenschliere als Teilchen, Tintenblüte am Ziel ab dem Treffer", () => {
    expect(segments.map((s) => s.kind)).toEqual(["effects", "combat", "effects"]);
    const flying = frame(0, 0.2);
    expect(flying.effects.lines.map((l) => l.kind)).toEqual(["ability"]);
    expect(flying.effects.spells).toEqual([]);
    const ps = effectParticles(flying.effects);
    expect(ps.length).toBeGreaterThan(0);
    expect(ps).toEqual([...inkStreakParticles(flying.effects.lines[0]!), ...flying.effects.flashes.flatMap(flashParticles)]);
    const hit = frame(0, HIT_AT + 0.05);
    expect(hit.effects.spells.map((s) => s.kind)).toEqual(["bloom"]);
    expect(hit.effects.spells[0]!.position).toEqual(flying.effects.lines[0]!.to);
  });

  it("R-19.2, G4c: Nachkampf-Schild zeigt Schutzpunkte statt Ring", () => {
    const fx = frame(2, 0.5).effects;
    expect(fx.flashes.map((f) => f.kind)).toContain("shield");
    const shield = fx.flashes.find((f) => f.kind === "shield")!;
    const ward = flashParticles(shield);
    expect(ward.length).toBeGreaterThan(0);
    const ps = effectParticles(fx);
    for (const p of ward) expect(ps).toContainEqual(p);
  });
});

describe("G4c: Zauber-Effekte echter Bot-Runden", () => {
  it("R-19.2, G4c: jede Fähigkeit mit Ziel bekommt eine Tintenblüte; alle Teilchen endlich und über den Feldern", () => {
    let abilities = 0;
    let blooms = 0;
    for (const seed of [3, 8, 21]) {
      const session = new GameSession(data, { seed });
      for (let i = 0; i < 5 && session.status === "waitingForHuman"; i++) session.autopilot();
      const events = playerView(session.state, HUMAN).log;
      const rounds = [...new Set(events.filter((e) => e.type === "combat_started").map((e) => e.round))];
      for (const round of rounds) {
        const before = new Set(events.filter((e) => e.type === "player_eliminated" && e.round < round).map((e) => ("player" in e ? e.player : -1)));
        const roundLayout = buildBoardLayout(layout.config, frontPairsFor(([0, 1, 2, 3] as const).map((p) => before.has(p))), 4);
        for (const r of combatReplays(data, events, round)) {
          for (const t of r.ticks) {
            abilities += combatEffects(roundLayout, r, t.tick, 0).lines.filter((l) => l.kind === "ability" && l.age === 0).length;
            blooms += combatEffects(roundLayout, r, t.tick + LINE_TICKS, 0).spells.filter((s) => s.kind === "bloom" && s.age === 0).length;
            for (const p of effectParticles(combatEffects(roundLayout, r, t.tick, 0.5))) {
              for (const v of [p.x, p.y, p.z, p.size]) expect(Number.isFinite(v)).toBe(true);
              expect(p.y).toBeGreaterThanOrEqual(PARTICLE_FLOOR - 1e-9);
            }
          }
        }
      }
    }
    expect(abilities).toBeGreaterThan(0);
    expect(blooms).toBe(abilities);
  });
});
