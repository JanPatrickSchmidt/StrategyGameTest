import { describe, expect, it } from "vitest";
import { type GameEvent, loadGameData, playerView } from "@game/engine";
import { buildBoardLayout, frontPairsFor } from "./boardLayout";
import { TILE_HEIGHT } from "./boardSurfaces";
import { combatReplays } from "./combatReplay";
import {
  burstParticles,
  directionBetween,
  DUST_TICKS,
  dustCount,
  HIT_HEIGHT,
  type Particle,
  PARTICLE_FLOOR,
  PARTICLE_STYLES,
  type Rgb,
} from "./combatParticles";
import {
  SHOT_ARC,
  SHOT_HEIGHT,
  type ShotFlight,
  shotParticles,
  shotPoint,
  SLASH_BOTTOM,
  SLASH_TICKS,
  SLASH_TOP,
  type SlashTrail,
  slashParticles,
  slashSide,
  TRAIL_EMBERS,
} from "./attackTrails";
import { arenaCellPosition } from "./replayAnimation";
import { combatEffects, effectParticles, hitDelay, LINE_TICKS, LUNGE_TICKS } from "./replayEffects";
import { GameSession, HUMAN } from "./session";
import { flashParticles, inkStreakParticles } from "./spellEffects";

const data = loadGameData();
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);
const base = { round: 1, phase: "combat" as const, arena: "center" };
const at = (col: number, row: number) => arenaCellPosition(layout, "center", { col, row })!;

/** 1 (Nahkampf) trifft 2; 3 (fern) schießt auf 2; 4 trifft 2 mit einer Fähigkeit; Schaden 0 am Ende. */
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

const brightness = (c: Rgb): number => c[0] + c[1] + c[2];
const slash = (extra: Partial<SlashTrail> = {}): SlashTrail => ({
  key: "s",
  origin: { x: 0, z: 0 },
  direction: { x: 1, z: 0 },
  reach: Math.sqrt(3),
  side: 1,
  age: 0.4,
  ...extra,
});
const shot = (age: number): ShotFlight => ({ key: "g", from: { x: 0, z: 0 }, to: { x: 6, z: 0 }, age });

describe("G4b: Hiebspur beim Nahkampf", () => {
  it("R-19.2, G4b: ein Nahkampfangriff zeigt eine Hiebspur vom Angreifer zum Ziel, Fernkampf und Fähigkeit nicht", () => {
    const fx = combatEffects(layout, replay, 3, 0);
    expect(fx.slashes).toHaveLength(1);
    const s = fx.slashes[0]!;
    expect(s.origin).toEqual(at(2, 3));
    const dir = directionBetween(at(2, 3), at(3, 3))!;
    expect(s.direction.x).toBeCloseTo(dir.x);
    expect(s.direction.z).toBeCloseTo(dir.z);
    expect(s.reach).toBeCloseTo(Math.hypot(at(3, 3).x - at(2, 3).x, at(3, 3).z - at(2, 3).z));
    expect(s.age).toBe(0);
    expect(combatEffects(layout, replay, 3 + SLASH_TICKS, 0).slashes).toEqual([]);
    // Die Spur ist am Scheitel des Ausfallschritts noch zu sehen.
    expect(SLASH_TICKS).toBeGreaterThan(LUNGE_TICKS / 2);
    for (const tick of [20, 21, 22, 40, 41, 42]) expect(combatEffects(layout, replay, tick, 0.5).slashes).toEqual([]);
  });

  it("G4b: der Bogen läuft schräg von oben nach unten durch und liegt vor dem Angreifer, zwischen ihm und dem Ziel", () => {
    const early = slashParticles(slash({ age: 0.1 }));
    const mid = slashParticles(slash({ age: 0.5 }));
    expect(early.length).toBeGreaterThan(0);
    expect(mid.length).toBeGreaterThan(early.length);
    for (const age of [0.05, 0.3, 0.5, 0.8, 0.95]) {
      for (const p of slashParticles(slash({ age }))) {
        expect(p.x).toBeGreaterThan(0);
        expect(p.x).toBeLessThan(Math.sqrt(3));
        expect(Math.abs(p.z)).toBeLessThan(0.6);
        expect(p.y).toBeGreaterThanOrEqual(SLASH_BOTTOM - 1e-9);
        expect(p.y).toBeLessThanOrEqual(SLASH_TOP + 1e-9);
      }
    }
    // Der Kopf (neuestes Teilchen) steht tiefer als der Anfang der Spur.
    expect(mid[mid.length - 1]!.y).toBeLessThan(mid[0]!.y);
    // Andere Schlagrichtung = gespiegelter Bogen.
    const mirrored = slashParticles(slash({ age: 0.5, side: -1 }));
    expect(mirrored.map((p) => p.z)).toEqual(mid.map((p) => expect.closeTo(-p.z, 9)));
    expect(slashSide("3:0")).toBe(slashSide("3:0"));
  });

  it("G4b: die Spur verblasst – Teilchen werden kleiner und grauer und sind am Ende weg", () => {
    const first = (age: number): Particle | undefined => slashParticles(slash({ age })).find(() => true);
    const fresh = slashParticles(slash({ age: 0 }))[0]!;
    const old = first(0.5)!;
    expect(old.size).toBeLessThan(fresh.size);
    expect(brightness(old.color)).toBeLessThan(brightness(fresh.color));
    expect(slashParticles(slash({ age: 1 }))).toEqual([]);
    expect(slashParticles(slash({ age: -0.1 }))).toEqual([]);
    expect(slashParticles(slash({ age: 0.4 }))).toEqual(slashParticles(slash({ age: 0.4 })));
  });
});

describe("G4b: Glutgeschoss beim Fernkampf", () => {
  it("G4b: der Kern fliegt in flachem Bogen vom Schützen auf Trefferhöhe zum Ziel, der Schweif liegt nur hinter ihm", () => {
    expect(shotPoint(shot(0), 0).y).toBeCloseTo(SHOT_HEIGHT);
    expect(shotPoint(shot(0), 1).y).toBeCloseTo(HIT_HEIGHT);
    expect(shotPoint(shot(0), 0.5).y).toBeGreaterThan(SHOT_HEIGHT);
    expect(shotPoint(shot(0), 0.5).y).toBeLessThanOrEqual(SHOT_HEIGHT + SHOT_ARC);
    expect(shotParticles(shot(0))).toHaveLength(1);
    const ps = shotParticles(shot(0.7));
    expect(ps).toHaveLength(1 + TRAIL_EMBERS);
    const head = ps[0]!;
    expect(head.x).toBeCloseTo(4.2);
    for (const p of ps.slice(1)) expect(p.x).toBeLessThan(head.x);
    expect(shotParticles(shot(1))).toEqual([]);
  });

  it("G4b: der Schweif kühlt ab und wird nach hinten kleiner (Glut statt leuchtender Kugel)", () => {
    const ps = shotParticles(shot(0.8));
    for (let i = 2; i < ps.length; i++) {
      expect(brightness(ps[i]!.color)).toBeLessThan(brightness(ps[i - 1]!.color));
    }
    expect(ps[ps.length - 1]!.size).toBeLessThan(ps[0]!.size);
    // Warm, nicht in der Spielerfarbe: Rot vor Blau, abgekühlt gedeckt.
    expect(PARTICLE_STYLES.ember.hot[0] - PARTICLE_STYLES.ember.hot[2]).toBeGreaterThan(0.4);
    expect(brightness(PARTICLE_STYLES.ember.cold)).toBeLessThan(1);
  });

  it("R-19.2, G4b, G4c: im Bild erscheinen Geschosse als Glutteilchen, Fähigkeiten als Tinte statt Glut", () => {
    const flying = combatEffects(layout, replay, 21, 0);
    expect(flying.lines.map((l) => l.kind)).toEqual(["shot"]);
    const ps = effectParticles(flying);
    expect(ps).toEqual(shotParticles(flying.lines[0]!));
    const ability = combatEffects(layout, replay, 41, 0);
    expect(ability.lines.map((l) => l.kind)).toEqual(["ability"]);
    // G4c: Fähigkeiten sind keine Glut mehr (vorher Kugel und Strahl als Meshes), sondern Tintenschliere und Wirken.
    expect(effectParticles(ability)).toEqual([...inkStreakParticles(ability.lines[0]!), ...ability.flashes.flatMap(flashParticles)]);
    expect(effectParticles(null)).toEqual([]);
  });
});

describe("G4b: Staub beim Aufprall", () => {
  it("R-19.2, G4b: Angriffstreffer wirbeln am Ziel Staub auf, zugleich mit den Funken; Fähigkeiten und Schaden 0 nicht", () => {
    const melee = hitDelay("attack", at(2, 3), at(3, 3));
    expect(combatEffects(layout, replay, 3, melee - 0.01).dust).toEqual([]);
    const fx = combatEffects(layout, replay, 3, melee);
    expect(fx.dust).toHaveLength(1);
    expect(fx.dust[0]!.position).toEqual(at(3, 3));
    expect(fx.dust[0]!.count).toBe(dustCount(2));
    expect(fx.dust[0]!.height).toBeLessThan(0.5);
    expect(combatEffects(layout, replay, 3 + melee + DUST_TICKS, 0).dust).toEqual([]);
    const ranged = combatEffects(layout, replay, 20 + LINE_TICKS, 0);
    expect(ranged.dust.map((d) => d.count)).toEqual([dustCount(3)]);
    expect(combatEffects(layout, replay, 40 + LINE_TICKS, 0).dust).toEqual([]);
    for (let f = 0; f < 20; f++) expect(combatEffects(layout, replay, 60, f).dust).toEqual([]);
    expect(dustCount(0)).toBe(0);
    expect(dustCount(100)).toBe(10);
  });

  it("G4b: Staub quillt flach am Boden auf, bevor er vergeht, und ist erdig statt leuchtend", () => {
    const dust = (age: number) => burstParticles({ key: "d", kind: "dust", position: { x: 0, z: 0 }, height: PARTICLE_FLOOR + 0.04, direction: null, count: 8, age });
    const size = (ps: Particle[]): number => ps.reduce((sum, p) => sum + p.size, 0) / ps.length;
    expect(size(dust(0.3))).toBeGreaterThan(size(dust(0)));
    for (const age of [0.1, 0.3, 0.6]) for (const p of dust(age)) expect(p.y).toBeLessThan(0.6);
    const c = PARTICLE_STYLES.dust.hot;
    expect(Math.max(...c) - Math.min(...c)).toBeLessThan(0.25);
    expect(brightness(c)).toBeLessThan(2);
  });

  it("G4b: Teilchen bleiben auf den Feldern liegen, nicht darin", () => {
    expect(PARTICLE_FLOOR).toBeGreaterThan(TILE_HEIGHT);
  });
});

describe("G4b: Angriffs-Effekte echter Bot-Runden", () => {
  it("R-19.2, G4b: jede Hiebspur gehört zu einem Nahkampfangriff, alle Teilchen haben endliche Werte über den Feldern", () => {
    let slashes = 0;
    let shots = 0;
    for (const seed of [3, 8]) {
      const session = new GameSession(data, { seed });
      for (let i = 0; i < 4 && session.status === "waitingForHuman"; i++) session.autopilot();
      const events = playerView(session.state, HUMAN).log;
      const rounds = [...new Set(events.filter((e) => e.type === "combat_started").map((e) => e.round))];
      for (const round of rounds) {
        const before = new Set(events.filter((e) => e.type === "player_eliminated" && e.round < round).map((e) => ("player" in e ? e.player : -1)));
        const roundLayout = buildBoardLayout(layout.config, frontPairsFor(([0, 1, 2, 3] as const).map((p) => before.has(p))), 4);
        for (const r of combatReplays(data, events, round)) {
          for (const t of r.ticks) {
            const fx = combatEffects(roundLayout, r, t.tick, 0);
            // Neue Hiebspur genau dann, wenn ein Ausfallschritt beginnt (Versatz im ersten Augenblick 0).
            const fresh = fx.slashes.filter((s) => s.age === 0).length;
            const freshLunges = [...fx.offsets.values()].filter((o) => Math.hypot(o.x, o.z) === 0).length;
            expect(fresh).toBe(freshLunges);
            slashes += fresh;
            shots += fx.lines.filter((l) => l.kind === "shot" && l.age === 0).length;
            for (const p of effectParticles(combatEffects(roundLayout, r, t.tick, 0.5))) {
              for (const v of [p.x, p.y, p.z, p.size]) expect(Number.isFinite(v)).toBe(true);
              expect(p.y).toBeGreaterThanOrEqual(PARTICLE_FLOOR - 1e-9);
            }
          }
        }
      }
    }
    expect(slashes).toBeGreaterThan(0);
    expect(shots).toBeGreaterThan(0);
  });
});
