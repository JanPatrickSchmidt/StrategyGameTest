import { describe, expect, it } from "vitest";
import { type GameEvent, loadGameData, type UnitId } from "@game/engine";
import { buildBoardLayout, frontPairsFor, type WorldPoint } from "./boardLayout";
import { RoundReplayPlayer, roundReplay, roundSegments, type ReplaySegment } from "./effectReplay";
import { evolutionRoundNote, withClientEvolution } from "./evolutionChoice";
import { EVOLUTION_HIT, EVOLUTION_MOTES, evolutionParticles, evolutionReadyParticles } from "./evolutionEffects";
import { sameEvolution } from "./figureModel";
import { effectParticles } from "./replayEffects";
import { effectGroupTitle, evolutionPulse, FLASH_END, HIT_AT, type Locate, type RoundCursor, roundFrame, roundStatusText } from "./roundAnimation";
import { flashParticles, MAX_SPELL_PARTICLES } from "./spellEffects";
import { GameSession, HUMAN } from "./session";

const data = loadGameData();
const ON = withClientEvolution(data, true);
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);
const R = 4;
const ev = (phase: string, payload: Record<string, unknown>): GameEvent => ({ round: R, phase, ...payload }) as GameEvent;
const ARENA = "front:0-1";
const RESERVE_POINT: WorldPoint = { x: 30, z: -30 };
/** Einheit 9 kämpft nicht (Reserve) und steht als Brett-Figur an `RESERVE_POINT`. */
const locate: Locate = (unit) => (unit === 9 ? RESERVE_POINT : null);
const at = (index: number, fraction: number): RoundCursor => ({ index, tick: 0, fraction, clock: null });

/**
 * Runde von Hand: Beim Aufdecken wählt Spieler 0 für Einheit 6 (kämpft) Ast B und Spieler 1 für Einheit 9 (Reserve)
 * Ast A; Kampf an der Front 0–1; am Rundenende wird Einheit 7 bereit und Einheit 6 erreicht Stufe 3 im Ast B.
 * Gold und Anführer-XP des Rundenendes gehören zu keiner Wirkung.
 */
function handLog(): GameEvent[] {
  return [
    ev("reveal", { type: "phase_started" }),
    ev("reveal", { type: "unit_evolved", player: 0, unitId: 6, stage: 2, branch: "B", name: "Hüter", auto: false }),
    ev("reveal", { type: "unit_evolved", player: 1, unitId: 9, stage: 2, branch: "A", name: "Vorkämpfer", auto: false }),
    ev("combat", {
      type: "combat_started",
      arena: ARENA,
      players: [0, 1],
      fighters: [
        { unitId: 6, player: 0, sourceId: "recruit", cell: { col: 1, row: 2 }, hp: 4, maxHp: 4, shield: 0 },
        { unitId: 7, player: 0, sourceId: "squire", cell: { col: 2, row: 0 }, hp: 3, maxHp: 3, shield: 0 },
        { unitId: 30, player: 1, sourceId: "recruit", cell: { col: 3, row: 3 }, hp: 1, maxHp: 1, shield: 0 },
      ],
    }),
    ev("combat", { type: "combat_attack", arena: ARENA, tick: 2, unit: 6, target: 30 }),
    ev("combat", { type: "combat_damage", arena: ARENA, tick: 2, source: 6, target: 30, kind: "attack", amount: 2, absorbed: 0, hpLoss: 1, hp: -1 }),
    ev("combat", { type: "combat_unit_died", arena: ARENA, tick: 2, unit: 30, killer: 6 }),
    ev("combat", { type: "combat_ended", arena: ARENA, tick: 2, winner: 0, survivors: [6, 7] }),
    ev("cleanup", { type: "phase_started" }),
    ev("cleanup", { type: "leader_xp_gained", player: 0, amount: 1, xp: 3 }),
    ev("cleanup", { type: "evolution_ready", player: 0, unitId: 7, stage: 2 }),
    ev("cleanup", { type: "unit_evolved", player: 0, unitId: 6, stage: 3, branch: "B", name: "Erzhüter", auto: true }),
    ev("cleanup", { type: "gold_gained", player: 0, amount: 2, treasury: 5 }),
  ];
}

const segments = (): ReplaySegment[] => roundSegments(roundReplay(data, handLog(), R));
const effectIndex = (segs: readonly ReplaySegment[], kind: "reveal" | "cleanup", player: number): number =>
  segs.findIndex((s) => s.kind === "effects" && s.group.source.kind === "evolution" && s.group.source.when === kind && s.group.source.player === player);

describe("V3c: Evolutionen in der Wiedergabe der Runde (E-4, E-8)", () => {
  it("E-8: Evolutionen beim Aufdecken stehen vor den Kämpfen, je Spieler eine Gruppe; Rundenende danach", () => {
    const replay = roundReplay(data, handLog(), R);
    expect(replay.preCombat.map((g) => g.source)).toEqual([
      { kind: "evolution", player: 0, when: "reveal" },
      { kind: "evolution", player: 1, when: "reveal" },
    ]);
    expect(replay.preCombat[0]?.steps).toEqual([{ unit: 6, owner: 0, arena: ARENA, kind: "evolve", stage: 2, branch: "B", name: "Hüter", auto: false }]);
    expect(replay.preCombat[1]?.steps).toEqual([{ unit: 9, owner: 1, arena: null, kind: "evolve", stage: 2, branch: "A", name: "Vorkämpfer", auto: false }]);
    const last = replay.postCombat[replay.postCombat.length - 1];
    expect(last?.source).toEqual({ kind: "evolution", player: 0, when: "cleanup" });
    // Gold und Anführer-XP des Rundenendes gehören nicht dazu.
    expect(last?.steps).toEqual([
      { unit: 7, owner: 0, arena: ARENA, kind: "evolutionReady", stage: 2 },
      { unit: 6, owner: 0, arena: ARENA, kind: "evolve", stage: 3, branch: "B", name: "Erzhüter", auto: true },
    ]);
  });

  it("E-8: ohne Evolutionen ändert sich an der Wiedergabe nichts (keine leeren Gruppen)", () => {
    const log = handLog().filter((e) => e.type !== "unit_evolved" && e.type !== "evolution_ready");
    const replay = roundReplay(data, log, R);
    expect(replay.preCombat).toEqual([]);
    expect(replay.postCombat.some((g) => g.source.kind === "evolution")).toBe(false);
  });

  it("E-8: Formwechsel erst ab dem Treffer der Gruppe; danach kämpft die Figur in der neuen Form", () => {
    const segs = segments();
    const k = effectIndex(segs, "reveal", 0);
    expect(roundFrame(layout, segs, at(k, HIT_AT - 0.01), locate).evolutions.has(6)).toBe(false);
    expect(roundFrame(layout, segs, at(k, HIT_AT), locate).evolutions.get(6)).toEqual({ stage: 2, branch: "B" });
    const combat = segs.findIndex((s) => s.kind === "combat");
    const inCombat = roundFrame(layout, segs, { index: combat, tick: 1, fraction: 0, clock: 1 }, locate);
    expect(inCombat.evolutions.get(6)).toEqual({ stage: 2, branch: "B" });
    expect(inCombat.evolutions.get(9)).toEqual({ stage: 2, branch: "A" });
    expect(inCombat.evolutionPulse.size).toBe(0);
    // Rundenende: Stufe 3 im Ast B ab dem Treffer der letzten Gruppe.
    const end = effectIndex(segs, "cleanup", 0);
    expect(roundFrame(layout, segs, at(end, 0.1), locate).evolutions.get(6)).toEqual({ stage: 2, branch: "B" });
    expect(roundFrame(layout, segs, at(end, 0.5), locate).evolutions.get(6)).toEqual({ stage: 3, branch: "B" });
    // Bereite Evolution ändert die Form nicht.
    expect(roundFrame(layout, segs, at(end, 0.9), locate).evolutions.has(7)).toBe(false);
  });

  it("E-8: Aufleuchten – die Figur schwillt bis zum Formwechsel an und klingt danach ab", () => {
    expect(evolutionPulse(0)).toBe(0);
    expect(evolutionPulse(HIT_AT)).toBeCloseTo(1);
    expect(evolutionPulse(HIT_AT / 2)).toBeGreaterThan(0);
    expect(evolutionPulse((HIT_AT + FLASH_END) / 2)).toBeGreaterThan(0);
    expect(evolutionPulse(FLASH_END)).toBe(0);
    expect(evolutionPulse(1)).toBe(0);
    const segs = segments();
    const k = effectIndex(segs, "reveal", 0);
    const frame = roundFrame(layout, segs, at(k, 0.3), locate);
    expect(frame.evolutionPulse.get(6)).toBeCloseTo(evolutionPulse(0.3));
    expect(frame.evolutionPulse.has(7)).toBe(false);
  });

  it("E-8: Licht und Text an der Figur, ohne Ring am Wirker und ohne Strahl", () => {
    const segs = segments();
    const k = effectIndex(segs, "reveal", 0);
    const before = roundFrame(layout, segs, at(k, 0.2), locate);
    expect(before.effects.flashes.map((f) => f.kind)).toEqual(["evolve"]);
    expect(before.effects.lines).toEqual([]);
    expect(before.effects.texts).toEqual([]);
    const after = roundFrame(layout, segs, at(k, 0.5), locate);
    const figure = after.fighters.find((f) => f.unitId === 6);
    expect(after.effects.flashes[0]?.position).toEqual(figure?.position);
    expect(after.effects.texts.map((t) => [t.text, t.tone])).toEqual([["Evolution: Hüter", "buff"]]);
    expect(effectParticles(after.effects).length).toBeGreaterThan(0);
    // Rundenende: Glitzern und „Evolution bereit“ für 7, Formwechsel für 6.
    const end = roundFrame(layout, segs, at(effectIndex(segs, "cleanup", 0), 0.5), locate);
    expect(end.effects.flashes.map((f) => f.kind).sort()).toEqual(["evolutionReady", "evolve"]);
    expect(end.effects.texts.map((t) => t.text).sort()).toEqual(["Evolution bereit", "Evolution: Erzhüter"]);
  });

  it("E-8: eine Einheit ohne Kampf (Reserve) entwickelt sich als Brett-Figur an ihrem Platz", () => {
    const segs = segments();
    const k = effectIndex(segs, "reveal", 1);
    const frame = roundFrame(layout, segs, at(k, 0.5), locate);
    expect(frame.boardUnits).toEqual([{ unit: 9, opacity: 1 }]);
    expect(frame.evolutions.get(9)).toEqual({ stage: 2, branch: "A" });
    expect(frame.evolutionPulse.get(9)).toBeGreaterThan(0);
    expect(frame.effects.flashes[0]?.position).toEqual(RESERVE_POINT);
  });

  it("E-8: die Kamera fährt an die Arena, in der alle Einheiten der Evolutionsgruppe kämpfen", () => {
    const segs = segments();
    expect(roundFrame(layout, segs, at(effectIndex(segs, "reveal", 0), 0.5), locate).focusArena).toBe(ARENA);
    // Einheit in der Reserve: Gesamtansicht.
    expect(roundFrame(layout, segs, at(effectIndex(segs, "reveal", 1), 0.5), locate).focusArena).toBeNull();
    expect(roundFrame(layout, segs, at(effectIndex(segs, "cleanup", 0), 0.5), locate).focusArena).toBe(ARENA);
  });

  it("E-8: Statuszeile und Titel nennen die neue Form bzw. die bereiten Einheiten", () => {
    const segs = segments();
    expect(roundStatusText(data, segs, at(0, 0.2), HUMAN)).toBe("Vor den Kämpfen 1 von 2: Evolution: Hüter (Du)");
    const end = segs[effectIndex(segs, "cleanup", 0)];
    if (!end || end.kind !== "effects") throw new Error("keine Gruppe am Rundenende");
    expect(effectGroupTitle(data, end.group, HUMAN)).toBe("Evolution: Erzhüter · Evolution bereit: 1 Einheit (Du)");
  });

  it("E-8: Tempo und Überspringen gelten auch für Evolutionsgruppen", () => {
    const player = new RoundReplayPlayer(roundReplay(data, handLog(), R));
    player.setSpeed(2);
    player.advance(400);
    expect(player.position()).toEqual({ index: 0, tick: 0, fraction: 0.8 });
    player.skipCurrent();
    expect(player.position().index).toBe(1);
    player.skipAll();
    expect(player.finished).toBe(true);
    expect(roundFrame(layout, player.segments, { ...player.position(), clock: null }, locate).evolutions.size).toBe(0);
  });

  it("E-8: Teilchen des Formwechsels – Licht sammelt sich, stiebt nach dem Treffer auseinander, begrenzt und fest", () => {
    expect(EVOLUTION_HIT).toBe(HIT_AT);
    const flash = { key: "evo", kind: "evolve" as const, position: { x: 0, z: 0 }, age: 0 };
    const radius = (age: number): number => {
      const ps = evolutionParticles({ ...flash, age }).slice(0, EVOLUTION_MOTES);
      return ps.reduce((sum, p) => sum + Math.hypot(p.x, p.z), 0) / ps.length;
    };
    expect(radius(0.3)).toBeLessThan(radius(0.02));
    expect(radius(0.9)).toBeGreaterThan(radius(0.4));
    for (const age of [0, 0.2, 0.34, 0.35, 0.6, 0.99]) {
      const ps = flashParticles({ ...flash, age });
      expect(ps.length).toBeGreaterThan(0);
      expect(ps.length).toBeLessThanOrEqual(MAX_SPELL_PARTICLES);
      expect(evolutionParticles({ ...flash, age })).toEqual(evolutionParticles({ ...flash, age }));
    }
    expect(evolutionParticles({ ...flash, age: 1 })).toEqual([]);
    const ready = { ...flash, kind: "evolutionReady" as const };
    expect(evolutionReadyParticles({ ...ready, age: 0.6 }).length).toBeGreaterThan(0);
    expect(flashParticles({ ...ready, age: 0.6 }).length).toBeLessThanOrEqual(MAX_SPELL_PARTICLES);
    expect(evolutionReadyParticles({ ...ready, age: 1 })).toEqual([]);
  });

  it("E-8: gleiche Form erkennen (Brett-Figur muss nur bei anderer Form ersetzt werden)", () => {
    expect(sameEvolution(undefined, undefined)).toBe(true);
    expect(sameEvolution({ stage: 2, branch: "A" }, { stage: 2, branch: "A" })).toBe(true);
    expect(sameEvolution({ stage: 2, branch: "A" }, { stage: 2, branch: "B" })).toBe(false);
    expect(sameEvolution({ stage: 2, branch: "A" }, undefined)).toBe(false);
  });

  it("E-4: Meldung nach der Runde nennt eigene bereite Evolutionen und Stufe 3 im gewählten Ast", () => {
    const view = {
      viewer: 0,
      units: { 7: { sourceId: "squire" } },
      log: handLog(),
    } as unknown as Parameters<typeof evolutionRoundNote>[1];
    const squire = data.cards.get("squire")?.name ?? "squire";
    expect(evolutionRoundNote(data, view, R)).toBe(`Evolution bereit: ${squire} (Stufe 2) – Ast wählen im Schritt Ausspielen. Entwickelt: Erzhüter (Stufe 3).`);
    expect(evolutionRoundNote(data, { ...view, viewer: 1 }, R)).toBe("");
    expect(evolutionRoundNote(data, view, R + 1)).toBe("");
  });

  it("E-8: echte Partie mit Evolution – jedes Evolutions-Ereignis erscheint genau einmal in der Wiedergabe", () => {
    const session = new GameSession(ON, { seed: 1 });
    let evolves = 0;
    let readies = 0;
    let notes = 0;
    for (let i = 0; i < 14 && session.status === "waitingForHuman"; i++) {
      const round = session.view().round;
      session.autopilot();
      const view = session.view();
      const expected = view.log.filter((e) => e.round === round && (e.phase === "reveal" || e.phase === "cleanup") && (e.type === "unit_evolved" || e.type === "evolution_ready"));
      const replay = roundReplay(ON, view.log, round);
      const steps = [...replay.preCombat, ...replay.postCombat]
        .filter((g) => g.source.kind === "evolution")
        .flatMap((g) => g.steps)
        .filter((s) => s.kind === "evolve" || s.kind === "evolutionReady");
      expect(steps.length).toBe(expected.length);
      evolves += steps.filter((s) => s.kind === "evolve").length;
      readies += steps.filter((s) => s.kind === "evolutionReady").length;
      if (evolutionRoundNote(ON, view, round) !== "") notes++;
      // Am Ende der Wiedergabe zeigt jede entwickelte Einheit die Form, die sie nach der Runde hat.
      const segs = roundSegments(replay);
      const last = roundFrame(layout, segs, at(segs.length - 1, 1), () => null);
      for (const [unit, form] of last.evolutions) {
        const after = view.units[unit as UnitId]?.evolution;
        if (after) expect(form).toEqual({ stage: after.stage, branch: after.branch });
      }
    }
    expect(evolves).toBeGreaterThan(0);
    expect(readies).toBeGreaterThan(0);
    expect(notes).toBeGreaterThan(0);
  });
});
