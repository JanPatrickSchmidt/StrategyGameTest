import { describe, expect, it } from "vitest";
import type { PlanningAction } from "./actions";
import { GreedyBot } from "./bots/greedyBot";
import { RandomBot } from "./bots/randomBot";
import { playBotGame } from "./bots/runner";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import type { EvolutionData } from "./dataTypes";
import { auditPhase, EventAuditor, takeSnapshot } from "./eventAudit";
import { autoChooseEvolutions, chooseEvolution, evolutionChoiceOpen, markEvolutionsReady, unitEvolutionStage } from "./evolution";
import { advance, PlanningDraft, submitPlanning } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type GameEvent, type GameState, getPlayer, PLAYER_INDICES, type PlayerIndex, type Unit, type UnitId, type UnitLocation } from "./state";
import { playerView } from "./view";

/** Beispiel-Äste nur für Tests (echte Äste entwerfen Agenten in V2). */
const SAMPLE: EvolutionData = {
  draft: true,
  branches: {
    A: {
      name: "Raufbold",
      stages: {
        "2": { name: "Raufbold", stats: { attack: 1, hp: 2 } },
        "3": { name: "Kriegshäuptling", stats: { attack: 2, hp: 4 } },
      },
    },
    B: {
      name: "Wächter",
      stages: {
        "2": { name: "Wächter", stats: { hp: 3 } },
        "3": { name: "Bollwerk", stats: { hp: 6 } },
      },
    },
  },
};

type RawCard = Record<string, unknown>;

/** Spieldaten mit Beispiel-Ästen an allen Einheitenkarten außer Tokens (E-1) und Schalter an bzw. aus. */
function sampleData(enabled: boolean): GameData {
  const raw = structuredClone(rawGameData());
  for (const c of (raw.cards as { cards: RawCard[] }).cards) {
    if (c.type === "unit" && c.pool !== "token") c.evolution = structuredClone(SAMPLE);
  }
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).evolution = enabled;
  return parseGameData(raw);
}

const ON = sampleData(true);
const OFF = sampleData(false);
const reserve = (slot: number): UnitLocation => ({ zone: "reserve", slot });

function inPlanning(data: GameData): GameState {
  const state = createGame(data, defaultLeaders(data), 7);
  advance(state, data);
  return state;
}

/** Legt eine Karten-Einheit direkt auf einen Ort (Testaufbau). */
function placeUnit(state: GameState, player: PlayerIndex, location: UnitLocation, extra: Partial<Unit> = {}): UnitId {
  const id = state.nextUnitId++;
  const cardId = extra.sourceId ?? "recruit";
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId, owner: player };
  state.units[id] = { id, owner: player, kind: "card", sourceId: cardId, cardInstanceIds: [instance], stars: 1, xp: 0, wounded: false, restedInReserve: false, location, ...extra };
  return id;
}

function unitOf(state: GameState, id: UnitId): Unit {
  const u = state.units[id];
  if (!u) throw new Error(`Einheit ${id} fehlt`);
  return u;
}

function eventsOf<T extends GameEvent["type"]>(state: GameState, type: T, from = 0): Extract<GameEvent, { type: T }>[] {
  return state.log.slice(from).filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
}

/** Alle Spieler reichen ihre Planung ein (Spieler 0 `own`, die anderen leer) und die Runde läuft bis zur nächsten Planung. */
function playRound(state: GameState, data: GameData, own: Partial<Record<"play" | "buy" | "position", PlanningAction[]>> = {}): void {
  for (const p of PLAYER_INDICES) {
    if (getPlayer(state, p).eliminated) continue;
    expect(submitPlanning(state, p, p === 0 ? own : {})).toEqual({ ok: true });
  }
  advance(state, data);
}

/** Einheit in der Reserve (kämpft nicht), die mit `xp` XP in die Runde geht; nach der Runde ist ihre Evolution bereit. */
function readyUnit(data: GameData, xp: number, extra: Partial<Unit> = {}): { state: GameState; id: UnitId } {
  const state = inPlanning(data);
  const id = placeUnit(state, 0, reserve(0), { xp, ...extra });
  playRound(state, data);
  return { state, id };
}

describe("V1b Evolution: Bereitschaft am Rundenende (E-4)", () => {
  it("E-4: erreicht eine Einheit am Rundenende Stufe 2, ist die Evolution bereit (Ereignis evolution_ready), Stufe und Ast bleiben", () => {
    const { state, id } = readyUnit(ON, 3);
    expect(state.phase).toBe("planning");
    expect(unitOf(state, id).evolution).toEqual({ stage: 1, branch: null, ready: 2 });
    expect(evolutionChoiceOpen(unitOf(state, id))).toBe(true);
    const ready = eventsOf(state, "evolution_ready");
    expect(ready).toEqual([expect.objectContaining({ player: 0, unitId: id, stage: 2, phase: "cleanup" })]);
  });

  it("E-4: die Bereitschaft wird nach der Kampfauswertung geprüft – nach den XP des Rundenendes", () => {
    const { state } = readyUnit(ON, 3);
    const readyAt = state.log.findIndex((e) => e.type === "evolution_ready");
    const lastXp = state.log.map((e) => e.type).lastIndexOf("leader_xp_gained");
    const resolution = state.log.findIndex((e) => e.type === "phase_started" && e.phase === "combatResolution");
    expect(readyAt).toBeGreaterThan(resolution);
    expect(readyAt).toBeGreaterThan(lastXp);
  });

  it("E-2/E-4: unter der Schwelle wird nichts bereit, die Einheit bleibt ohne Evolutionszustand", () => {
    const { state, id } = readyUnit(ON, 2);
    expect(unitOf(state, id).evolution).toBeUndefined();
    expect(unitEvolutionStage(unitOf(state, id))).toBe(1);
    expect(eventsOf(state, "evolution_ready")).toEqual([]);
  });

  it("M5: Schalter aus – keine Bereitschaft, kein Ereignis, kein Evolutionszustand", () => {
    const { state, id } = readyUnit(OFF, 7, { stars: 2 });
    expect(unitOf(state, id).evolution).toBeUndefined();
    expect(eventsOf(state, "evolution_ready")).toEqual([]);
    expect(eventsOf(state, "unit_evolved")).toEqual([]);
  });

  it("E-1: Anführer und Tokens werden nie bereit, auch mit vielen XP", () => {
    const state = inPlanning(ON);
    const token = placeUnit(state, 0, reserve(1), { kind: "token", sourceId: "goblin_token", cardInstanceIds: [], xp: 9, stars: 2 });
    const leader = Object.values(state.units).find((u) => u.kind === "leader" && u.owner === 0);
    if (!leader) throw new Error("kein Anführer");
    leader.xp = 9;
    markEvolutionsReady(state, ON);
    expect(unitOf(state, token).evolution).toBeUndefined();
    expect(leader.evolution).toBeUndefined();
    expect(eventsOf(state, "evolution_ready")).toEqual([]);
  });

  it("E-2/E-4: Stufe 1 → 3 auf einmal (7 XP, ★2): bereit ist Stufe 3", () => {
    const { state, id } = readyUnit(ON, 7, { stars: 2 });
    expect(unitOf(state, id).evolution).toEqual({ stage: 1, branch: null, ready: 3 });
    expect(eventsOf(state, "evolution_ready")).toEqual([expect.objectContaining({ unitId: id, stage: 3 })]);
  });

  it("E-4: Stufe 3 folgt dem gewählten Ast – mit Ast wird sie am Rundenende sofort wirksam (R-1.9, F83)", () => {
    const { state, id } = readyUnit(ON, 7, { stars: 2, evolution: { stage: 2, branch: "B", ready: null } });
    expect(unitOf(state, id).evolution).toEqual({ stage: 3, branch: "B", ready: null });
    expect(eventsOf(state, "evolution_ready")).toEqual([]);
    expect(eventsOf(state, "unit_evolved")).toEqual([
      expect.objectContaining({ player: 0, unitId: id, stage: 3, branch: "B", name: "Bollwerk", auto: true, phase: "cleanup" }),
    ]);
  });

  it("E-2: Stufe 3 braucht ★2 – mit 7 XP und ★1 bleibt die Einheit auf Stufe 2", () => {
    const { state, id } = readyUnit(ON, 7, { evolution: { stage: 2, branch: "A", ready: null } });
    expect(unitOf(state, id).evolution).toEqual({ stage: 2, branch: "A", ready: null });
    expect(eventsOf(state, "unit_evolved")).toEqual([]);
  });
});

describe("V1b Evolution: Astwahl in der Planung (E-4)", () => {
  it("E-4: chooseEvolution wählt den Ast und entwickelt die Einheit beim Aufdecken (Ereignis unit_evolved, auto: false)", () => {
    const { state, id } = readyUnit(ON, 3);
    const from = state.log.length;
    playRound(state, ON, { play: [{ type: "chooseEvolution", unitId: id, branch: "B" }] });
    expect(unitOf(state, id).evolution).toEqual({ stage: 2, branch: "B", ready: null });
    expect(eventsOf(state, "unit_evolved", from)).toEqual([
      expect.objectContaining({ player: 0, unitId: id, stage: 2, branch: "B", name: "Wächter", auto: false, phase: "reveal" }),
    ]);
    expect(eventsOf(state, "action_rejected", from).filter((e) => e.player === 0)).toEqual([]);
  });

  it("E-4: ohne Wahl wird beim Aufdecken Ast A genommen, direkt nach dem Abschnitt play (vor position)", () => {
    const { state, id } = readyUnit(ON, 3);
    const other = placeUnit(state, 0, reserve(1));
    const from = state.log.length;
    playRound(state, ON, { position: [{ type: "moveUnit", unitId: other, to: reserve(2) }] });
    expect(unitOf(state, id).evolution).toEqual({ stage: 2, branch: "A", ready: null });
    const evolved = state.log.findIndex((e, i) => i >= from && e.type === "unit_evolved");
    const moved = state.log.findIndex((e, i) => i >= from && e.type === "unit_moved" && e.unitId === other);
    expect(evolved).toBeGreaterThan(-1);
    expect(moved).toBeGreaterThan(evolved);
    expect(state.log[evolved]).toEqual(expect.objectContaining({ unitId: id, stage: 2, branch: "A", name: "Raufbold", auto: true }));
  });

  it("E-4: bei bereiter Stufe 3 führt die Astwahl über Stufe 2 direkt zu Stufe 3 desselben Asts (ein Ereignis je Stufe)", () => {
    const { state, id } = readyUnit(ON, 7, { stars: 2 });
    const from = state.log.length;
    playRound(state, ON, { play: [{ type: "chooseEvolution", unitId: id, branch: "B" }] });
    expect(unitOf(state, id).evolution).toEqual({ stage: 3, branch: "B", ready: null });
    expect(eventsOf(state, "unit_evolved", from).map((e) => [e.stage, e.branch, e.name, e.auto])).toEqual([
      [2, "B", "Wächter", false],
      [3, "B", "Bollwerk", false],
    ]);
  });

  it("E-4: Ablehnungen – unbekannte Einheit, fremde Einheit, keine bereite Evolution, unbekannter Ast, falsche Form", () => {
    const { state, id } = readyUnit(ON, 3);
    const foreign = placeUnit(state, 1, reserve(0), { xp: 3, evolution: { stage: 1, branch: null, ready: 2 } });
    const notReady = placeUnit(state, 0, reserve(1), { xp: 1 });
    expect(chooseEvolution(state, ON, 0, 9999, "A")).toBe("unknownUnit");
    expect(chooseEvolution(state, ON, 0, foreign, "A")).toBe("notOwnUnit");
    expect(chooseEvolution(state, ON, 0, notReady, "A")).toBe("evolutionNotReady");
    expect(chooseEvolution(state, ON, 0, id, "C")).toBe("unknownBranch");
    expect(chooseEvolution(state, ON, 0, "x", "A")).toBe("malformed");
    expect(chooseEvolution(state, ON, 0, id, 1)).toBe("malformed");
    expect(unitOf(state, id).evolution).toEqual({ stage: 1, branch: null, ready: 2 });
  });

  it("E-4: der Ast wird nur beim Übergang 1 → 2 gewählt – eine zweite Wahl wird abgelehnt", () => {
    const { state, id } = readyUnit(ON, 3);
    expect(chooseEvolution(state, ON, 0, id, "B")).toBeNull();
    expect(chooseEvolution(state, ON, 0, id, "A")).toBe("evolutionNotReady");
    expect(unitOf(state, id).evolution).toEqual({ stage: 2, branch: "B", ready: null });
  });

  it("E-4: chooseEvolution gehört in den Abschnitt play; in buy wird sie abgelehnt und Ast A automatisch genommen", () => {
    const { state, id } = readyUnit(ON, 3);
    const from = state.log.length;
    playRound(state, ON, { buy: [{ type: "chooseEvolution", unitId: id, branch: "B" }] });
    expect(eventsOf(state, "action_rejected", from)).toEqual([expect.objectContaining({ player: 0, section: "buy", action: "chooseEvolution", reason: "wrongSection" })]);
    expect(unitOf(state, id).evolution).toEqual({ stage: 2, branch: "A", ready: null });
  });

  it("M5: Schalter aus – chooseEvolution wird wie eine unbekannte Aktion abgelehnt (wie vor V1b), auch im falschen Abschnitt", () => {
    const state = inPlanning(OFF);
    const id = placeUnit(state, 0, reserve(0), { xp: 3 });
    const from = state.log.length;
    playRound(state, OFF, { play: [{ type: "chooseEvolution", unitId: id, branch: "A" }], buy: [{ type: "chooseEvolution", unitId: id, branch: "A" }] });
    expect(eventsOf(state, "action_rejected", from).map((e) => e.reason)).toEqual(["unknownActionType", "unknownActionType"]);
    expect(unitOf(state, id).evolution).toBeUndefined();
  });

  it("E-4: autoChooseEvolutions betrifft nur Einheiten des Spielers, nach Einheiten-ID", () => {
    const state = inPlanning(ON);
    const a = placeUnit(state, 0, reserve(0), { xp: 3, evolution: { stage: 1, branch: null, ready: 2 } });
    const b = placeUnit(state, 0, reserve(1), { xp: 3, evolution: { stage: 1, branch: null, ready: 2 } });
    const foreign = placeUnit(state, 1, reserve(0), { xp: 3, evolution: { stage: 1, branch: null, ready: 2 } });
    const from = state.log.length;
    autoChooseEvolutions(state, ON, 0);
    expect(eventsOf(state, "unit_evolved", from).map((e) => e.unitId)).toEqual([a, b]);
    expect(unitOf(state, foreign).evolution).toEqual({ stage: 1, branch: null, ready: 2 });
  });

  it("E-4: der Planungsentwurf (Bots) nimmt nach play ebenfalls Ast A, wie das Aufdecken", () => {
    const { state, id } = readyUnit(ON, 3);
    const draft = new PlanningDraft(state, ON, 0);
    draft.enter("position");
    expect(unitOf(draft.state, id).evolution).toEqual({ stage: 2, branch: "A", ready: null });
    expect(unitOf(state, id).evolution).toEqual({ stage: 1, branch: null, ready: 2 });
    const draft2 = new PlanningDraft(state, ON, 0);
    expect(draft2.attempt({ type: "chooseEvolution", unitId: id, branch: "B" })).toBeNull();
    expect(draft2.planning.play).toEqual([{ type: "chooseEvolution", unitId: id, branch: "B" }]);
  });
});

describe("V1b Evolution: Sicht und Ereignisse (R-18, R-19)", () => {
  it("R-18: Stufe, Ast und bereite Evolution sind öffentlich; die gewählte Evolution bleibt bis zum Aufdecken privat", () => {
    const { state, id } = readyUnit(ON, 3);
    for (const viewer of PLAYER_INDICES) {
      expect(playerView(state, viewer).units[id]?.evolution).toEqual({ stage: 1, branch: null, ready: 2 });
      expect(eventsOf({ ...state, log: playerView(state, viewer).log }, "evolution_ready")).toHaveLength(1);
    }
    expect(submitPlanning(state, 0, { play: [{ type: "chooseEvolution", unitId: id, branch: "B" }] })).toEqual({ ok: true });
    expect(playerView(state, 1).players[0]).not.toHaveProperty("pendingPlanning");
    expect(JSON.stringify(playerView(state, 1))).not.toContain("chooseEvolution");
    for (const p of [1, 2, 3] as const) submitPlanning(state, p, {});
    advance(state, ON);
    for (const viewer of PLAYER_INDICES) {
      expect(playerView(state, viewer).units[id]?.evolution).toEqual({ stage: 2, branch: "B", ready: null });
      expect(playerView(state, viewer).log.filter((e) => e.type === "unit_evolved")).toHaveLength(1);
    }
  });

  it("R-19.1: Evolution ohne Ereignis wird von der Ereignis-Prüfung gemeldet, mit evolution_ready/unit_evolved nicht", () => {
    const state = inPlanning(ON);
    const id = placeUnit(state, 0, reserve(0), { xp: 7, stars: 2 });
    const before = takeSnapshot(state);
    markEvolutionsReady(state, ON);
    const events = state.log.filter((e) => e.type === "evolution_ready");
    expect(auditPhase(before, takeSnapshot(state), [], "cleanup")).toEqual([`cleanup: Einheit ${id} hat Evolution 1/-/3, aus Ereignissen 1/-/-`]);
    expect(auditPhase(before, takeSnapshot(state), events, "cleanup")).toEqual([]);
    const mid = takeSnapshot(state);
    const from = state.log.length;
    expect(chooseEvolution(state, ON, 0, id, "A")).toBeNull();
    expect(auditPhase(mid, takeSnapshot(state), [], "reveal")).toEqual([`reveal: Einheit ${id} hat Evolution 3/A/-, aus Ereignissen 1/-/3`]);
    expect(auditPhase(mid, takeSnapshot(state), state.log.slice(from), "reveal")).toEqual([]);
  });

  it("M5/R-19.1: Bot-Partien mit eingeschaltetem Schalter sind deterministisch, enthalten Evolutionen und jede Änderung hat ein Ereignis", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4]) {
      const run = (): { state: GameState; auditor: EventAuditor } => {
        const auditor = new EventAuditor();
        const bots = PLAYER_INDICES.map((p) => (p % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));
        const state = playBotGame(ON, { seed, bots, onGameCreated: auditor.start, onPhaseEnd: auditor.onPhaseEnd });
        return { state, auditor };
      };
      const first = run();
      const second = run();
      expect(first.state.result).not.toBeNull();
      expect(first.auditor.findings, `Seed ${seed}`).toEqual([]);
      expect(JSON.stringify(second.state.log)).toBe(JSON.stringify(first.state.log));
      for (const e of first.state.log) seen.add(e.type);
    }
    expect(seen.has("evolution_ready")).toBe(true);
    expect(seen.has("unit_evolved")).toBe(true);
  }, 60000);

  it("M5: Schalter aus – Bot-Partien liefern trotz Ästen in den Daten dasselbe Ereignisprotokoll wie ohne Äste", () => {
    const plain = loadGameData();
    for (const seed of [1, 2]) {
      const bots = (): (GreedyBot | RandomBot)[] => PLAYER_INDICES.map((p) => (p % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));
      const withBranches = playBotGame(OFF, { seed, bots: bots() });
      const without = playBotGame(plain, { seed, bots: bots() });
      expect(JSON.stringify(withBranches.log)).toBe(JSON.stringify(without.log));
      expect(Object.values(withBranches.units).some((u) => u.evolution !== undefined)).toBe(false);
    }
  }, 60000);
});
