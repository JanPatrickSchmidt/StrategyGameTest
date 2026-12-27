import { describe, expect, it } from "vitest";
import type { PlanningAction } from "./actions";
import { type GameData, parseGameData, rawGameData } from "./data";
import type { EvolutionData } from "./dataTypes";
import { chooseEvolution, mergedEvolution } from "./evolution";
import { auditPhase, takeSnapshot } from "./eventAudit";
import { mergeUnits, resolveMergedUnit } from "./merge";
import { advance, PlanningDraft, submitPlanning } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type CardInstanceId, type GameEvent, type GameState, getPlayer, PLAYER_INDICES, type PlayerIndex, type Unit, type UnitEvolution, type UnitId, type UnitLocation } from "./state";

/** Beispiel-Äste nur für Tests (echte Äste entwerfen Agenten in V2). */
const SAMPLE: EvolutionData = {
  draft: true,
  branches: {
    A: {
      name: "Raufbold",
      stages: {
        "2": { name: "Raufbold", stats: { attack: 1 } },
        "3": { name: "Kriegshäuptling", stats: { attack: 2 } },
      },
    },
    B: {
      name: "Wächter",
      stages: {
        "2": { name: "Wächter", stats: { hp: 2 } },
        "3": { name: "Bollwerk", stats: { hp: 4 } },
      },
    },
  },
};

type RawCard = Record<string, unknown>;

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
const evo = (stage: 1 | 2 | 3, branch: "A" | "B" | null, ready: 2 | 3 | null = null): UnitEvolution => ({ stage, branch, ready });

function inPlanning(data: GameData): GameState {
  const state = createGame(data, defaultLeaders(data), 7);
  advance(state, data);
  return state;
}

/** Legt eine Karten-Einheit (Standard: Rekrut ★1) direkt in die Reserve (Testaufbau, ohne Verschmelzen). */
function placeUnit(state: GameState, player: PlayerIndex, location: UnitLocation, extra: Partial<Unit> = {}): UnitId {
  const id = state.nextUnitId++;
  const cardId = extra.sourceId ?? "recruit";
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId, owner: player };
  state.units[id] = { id, owner: player, kind: "card", sourceId: cardId, cardInstanceIds: [instance], stars: 1, xp: 0, wounded: false, restedInReserve: false, location, ...extra };
  return id;
}

/** Drei Rekruten ★1 in der Reserve mit den angegebenen Zusatzwerten. */
function triple(data: GameData, extras: [Partial<Unit>, Partial<Unit>, Partial<Unit>]): { state: GameState; ids: [UnitId, UnitId, UnitId] } {
  const state = inPlanning(data);
  const ids = extras.map((extra, slot) => placeUnit(state, 0, reserve(slot), extra)) as [UnitId, UnitId, UnitId];
  return { state, ids };
}

function unitOf(state: GameState, id: UnitId): Unit {
  const u = state.units[id];
  if (!u) throw new Error(`Einheit ${id} fehlt`);
  return u;
}

function eventsOf<T extends GameEvent["type"]>(state: GameState, type: T, from: number): Extract<GameEvent, { type: T }>[] {
  return state.log.slice(from).filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
}

function playRound(state: GameState, data: GameData, own: Partial<Record<"play" | "buy" | "position", PlanningAction[]>> = {}): void {
  for (const p of PLAYER_INDICES) {
    if (getPlayer(state, p).eliminated) continue;
    expect(submitPlanning(state, p, p === 0 ? own : {})).toEqual({ ok: true });
  }
  advance(state, data);
}

describe("V1d Evolution: Verschmelzen (E-5)", () => {
  it("E-5: das Ergebnis übernimmt Stufe und Ast der Einheit mit der höchsten Stufe, auch wenn eine andere die meisten XP hat", () => {
    const { state, ids } = triple(ON, [{ xp: 1, evolution: evo(2, "B") }, { xp: 2 }, {}]);
    const from = state.log.length;
    expect(mergeUnits(state, 0, ON)).toEqual([ids[1]]);
    const merged = unitOf(state, ids[1]);
    expect(merged.stars).toBe(2);
    expect(merged.xp).toBe(3);
    expect(merged.evolution).toEqual(evo(2, "B"));
    expect(eventsOf(state, "units_merged", from)).toEqual([expect.objectContaining({ unitId: ids[1], evolution: evo(2, "B") })]);
    expect(eventsOf(state, "unit_evolved", from)).toEqual([]);
    expect(eventsOf(state, "evolution_ready", from)).toEqual([]);
  });

  it("E-5: bei gleicher Stufe zählen die meisten XP", () => {
    const { state, ids } = triple(ON, [{ xp: 1, evolution: evo(2, "A") }, { xp: 2, evolution: evo(2, "B") }, {}]);
    mergeUnits(state, 0, ON);
    expect(unitOf(state, ids[1]).evolution).toEqual(evo(2, "B"));
  });

  it("E-5: bei gleicher Stufe und gleichen XP entscheidet die kleinste ID", () => {
    const { state, ids } = triple(ON, [{ xp: 1, evolution: evo(2, "A") }, { xp: 1, evolution: evo(2, "B") }, { xp: 1 }]);
    mergeUnits(state, 0, ON);
    expect(unitOf(state, ids[0]).evolution).toEqual(evo(2, "A"));
    expect(state.units[ids[1]]).toBeUndefined();
  });

  it("E-5: mergedEvolution wählt nach Stufe, XP, ID und liefert ohne Evolutionszustand undefined", () => {
    const { state, ids } = triple(ON, [{ xp: 5 }, { xp: 0, evolution: evo(3, "A") }, { xp: 9, evolution: evo(2, "B") }]);
    const units = ids.map((id) => unitOf(state, id));
    expect(mergedEvolution(ON, units)).toEqual(evo(3, "A"));
    expect(mergedEvolution(ON, [unitOf(state, ids[0])])).toBeUndefined();
    expect(mergedEvolution(OFF, units)).toBeUndefined();
  });

  it("E-5: mit Ast geht die verschmolzene Einheit sofort eine Stufe weiter, wenn XP und Stern reichen (nach units_merged)", () => {
    const { state, ids } = triple(ON, [{ xp: 3, evolution: evo(2, "B") }, { xp: 2 }, { xp: 2 }]);
    const from = state.log.length;
    mergeUnits(state, 0, ON);
    expect(unitOf(state, ids[0]).evolution).toEqual(evo(3, "B"));
    const types = state.log.slice(from).map((e) => e.type);
    expect(types.indexOf("unit_evolved")).toBeGreaterThan(types.indexOf("units_merged"));
    expect(eventsOf(state, "units_merged", from)[0]?.evolution).toEqual(evo(2, "B"));
    expect(eventsOf(state, "unit_evolved", from)).toEqual([
      expect.objectContaining({ unitId: ids[0], stage: 3, branch: "B", name: "Bollwerk", auto: true }),
    ]);
  });

  it("E-5: ohne Ast wird eine neu erreichte Stufe bereit (evolution_ready) und lässt sich in derselben Planung wählen", () => {
    const { state, ids } = triple(ON, [{ xp: 1 }, { xp: 1 }, { xp: 1 }]);
    const from = state.log.length;
    mergeUnits(state, 0, ON);
    expect(unitOf(state, ids[0]).evolution).toEqual(evo(1, null, 2));
    expect(eventsOf(state, "units_merged", from)[0]).not.toHaveProperty("evolution");
    expect(eventsOf(state, "evolution_ready", from)).toEqual([expect.objectContaining({ unitId: ids[0], stage: 2 })]);
    expect(chooseEvolution(state, ON, 0, ids[0], "B")).toBeNull();
    expect(unitOf(state, ids[0]).evolution).toEqual(evo(2, "B"));
  });

  it("E-5: ohne Ast und mit 7 XP auf ★2 ist direkt Stufe 3 bereit", () => {
    const { state, ids } = triple(ON, [{ xp: 3, evolution: evo(1, null, 2) }, { xp: 2 }, { xp: 2 }]);
    const from = state.log.length;
    mergeUnits(state, 0, ON);
    expect(unitOf(state, ids[0]).evolution).toEqual(evo(1, null, 3));
    expect(eventsOf(state, "evolution_ready", from)).toEqual([expect.objectContaining({ unitId: ids[0], stage: 3 })]);
  });

  it("E-5: eine schon bereite Evolution bleibt erhalten und wird nicht erneut gemeldet", () => {
    const { state, ids } = triple(ON, [{ xp: 3, evolution: evo(1, null, 2) }, {}, {}]);
    const from = state.log.length;
    mergeUnits(state, 0, ON);
    expect(unitOf(state, ids[0]).evolution).toEqual(evo(1, null, 2));
    expect(eventsOf(state, "evolution_ready", from)).toEqual([]);
  });

  it("E-5: die Ereignis-Prüfung (R-19) rechnet den übernommenen Evolutionszustand und die Folgestufe nach", () => {
    const { state } = triple(ON, [{ xp: 1, evolution: evo(2, "A") }, { xp: 4 }, { xp: 2 }]);
    const before = takeSnapshot(state);
    const from = state.log.length;
    mergeUnits(state, 0, ON);
    expect(auditPhase(before, takeSnapshot(state), state.log.slice(from), "planning")).toEqual([]);
  });

  it("E-5: in der Planung verschmilzt die Engine mit Evolution (Astwahl, dann Verschmelzen nach der Aktion)", () => {
    const state = inPlanning(ON);
    const id = placeUnit(state, 0, reserve(0), { xp: 3 });
    playRound(state, ON);
    expect(unitOf(state, id).evolution).toEqual(evo(1, null, 2));
    placeUnit(state, 0, reserve(1));
    placeUnit(state, 0, reserve(2));
    const from = state.log.length;
    playRound(state, ON, { play: [{ type: "chooseEvolution", unitId: id, branch: "B" }] });
    expect(eventsOf(state, "units_merged", from)).toEqual([expect.objectContaining({ unitId: id, stars: 2, evolution: evo(2, "B") })]);
    expect(unitOf(state, id).evolution?.branch).toBe("B");
    expect(unitOf(state, id).stars).toBe(2);
  });

  it("M5/E-5: mit Schalter aus verschmilzt alles wie bisher – kein Evolutionsfeld, keine Evolutions-Ereignisse", () => {
    const run = (withData: boolean) => {
      const { state } = triple(OFF, [{ xp: 3 }, { xp: 2 }, { xp: 2 }]);
      const from = state.log.length;
      mergeUnits(state, 0, withData ? OFF : undefined);
      return { state, events: state.log.slice(from) };
    };
    const withData = run(true);
    const without = run(false);
    expect(withData.events).toEqual(without.events);
    expect(withData.events.map((e) => e.type)).toEqual(["units_merged"]);
    expect(withData.events[0]).not.toHaveProperty("evolution");
    expect(Object.values(withData.state.units).every((u) => u.evolution === undefined)).toBe(true);
  });
});

describe("P29 Evolution: Astwahl für eine in derselben Planung verschmolzene Einheit (E-4, E-5, R-1.9, F89)", () => {
  const front = (col: number, row: number): UnitLocation => ({ zone: "right", cell: { col, row } });

  function addToHand(state: GameState, player: PlayerIndex, cardId: string): CardInstanceId {
    const id = state.nextCardInstanceId++;
    state.cards[id] = { id, cardId, owner: player };
    getPlayer(state, player).hand.push(id);
    return id;
  }

  /** X (3 XP) und Y (4 XP) sind Söldner ★1, beide bereit; eine dritte Kopie liegt auf der Hand. */
  function setup(yEvolution: UnitEvolution = evo(1, null, 2)): { state: GameState; x: UnitId; y: UnitId; card: CardInstanceId } {
    const state = inPlanning(ON);
    getPlayer(state, 0).roundGold = 10;
    const x = placeUnit(state, 0, reserve(0), { sourceId: "mercenary", xp: 3, evolution: evo(1, null, 2) });
    const y = placeUnit(state, 0, reserve(1), { sourceId: "mercenary", xp: 4, evolution: yEvolution });
    const card = addToHand(state, 0, "mercenary");
    return { state, x, y, card };
  }

  const playThenChoose = (card: CardInstanceId, x: UnitId): PlanningAction[] => [
    { type: "playUnit", cardInstanceId: card, to: front(0, 0) },
    { type: "chooseEvolution", unitId: x, branch: "B" },
  ];

  it("E-4/E-5: Astwahl für eine in derselben Planung verschmolzene Einheit gilt für das Ergebnis", () => {
    const { state, x, y, card } = setup();
    const from = state.log.length;
    playRound(state, ON, { play: playThenChoose(card, x) });
    expect(state.units[x]).toBeUndefined();
    expect(eventsOf(state, "units_merged", from)).toEqual([expect.objectContaining({ unitId: y, mergedUnitIds: expect.arrayContaining([x, y]) })]);
    expect(eventsOf(state, "action_rejected", from).filter((e) => e.player === 0)).toEqual([]);
    expect(unitOf(state, y).evolution).toEqual(evo(3, "B"));
    expect(eventsOf(state, "unit_evolved", from).filter((e) => e.unitId === y)).toEqual([
      expect.objectContaining({ stage: 2, branch: "B", auto: false }),
      expect.objectContaining({ stage: 3, branch: "B", auto: false }),
    ]);
  });

  it("E-4/E-5: hat die Ergebnis-Einheit schon einen Ast, wird die Wahl weiter abgelehnt (evolutionNotReady)", () => {
    const { state, x, y, card } = setup(evo(2, "A"));
    const from = state.log.length;
    playRound(state, ON, { play: playThenChoose(card, x) });
    expect(eventsOf(state, "action_rejected", from).filter((e) => e.player === 0)).toEqual([
      expect.objectContaining({ section: "play", index: 1, action: "chooseEvolution", reason: "evolutionNotReady" }),
    ]);
    expect(unitOf(state, y).evolution).toEqual(evo(3, "A"));
  });

  it("E-4/E-5: der Planungsentwurf (Bots) nimmt die Wahl in derselben Lage an, wie das Aufdecken", () => {
    const { state, x, y, card } = setup();
    const draft = new PlanningDraft(state, ON, 0);
    const [play, choose] = playThenChoose(card, x) as [PlanningAction, PlanningAction];
    expect(draft.attempt(play)).toBeNull();
    expect(draft.state.units[x]).toBeUndefined();
    expect(draft.attempt(choose)).toBeNull();
    expect(unitOf(draft.state, y).evolution).toEqual(evo(3, "B"));
    expect(draft.planning.play).toEqual([play, choose]);
    // Gegenprobe im Entwurf: Ergebnis mit Ast lehnt ab.
    const other = setup(evo(2, "A"));
    const draft2 = new PlanningDraft(other.state, ON, 0);
    const [play2, choose2] = playThenChoose(other.card, other.x) as [PlanningAction, PlanningAction];
    expect(draft2.attempt(play2)).toBeNull();
    expect(draft2.attempt(choose2)).toBe("evolutionNotReady");
  });

  it("E-5: resolveMergedUnit folgt Ketten von Verschmelzungen und lässt bestehende oder unbekannte IDs unverändert", () => {
    const { state, ids } = triple(ON, [{}, {}, {}]);
    const [a, b, c] = ids;
    const missing = 9999;
    const map = new Map<UnitId, UnitId>([[missing, missing + 1], [missing + 1, a]]);
    expect(resolveMergedUnit(state, map, missing)).toBe(a);
    expect(resolveMergedUnit(state, map, b)).toBe(b);
    expect(resolveMergedUnit(state, map, 12345)).toBe(12345);
    expect(resolveMergedUnit(state, new Map([[missing, missing]]), missing)).toBe(missing);
    expect(resolveMergedUnit(state, map, "x")).toBe("x");
    const into = new Map<UnitId, UnitId>();
    mergeUnits(state, 0, ON, into);
    expect([...into.entries()].sort()).toEqual([[b, a], [c, a]]);
  });

  it("E-4/E-5: mit Schalter aus bleibt die Wahl eine unbekannte Aktion (Verhalten wie vor V1b)", () => {
    const state = inPlanning(OFF);
    getPlayer(state, 0).roundGold = 10;
    const x = placeUnit(state, 0, reserve(0), { sourceId: "mercenary", xp: 3 });
    placeUnit(state, 0, reserve(1), { sourceId: "mercenary", xp: 4 });
    const card = addToHand(state, 0, "mercenary");
    const from = state.log.length;
    playRound(state, OFF, { play: playThenChoose(card, x) });
    expect(eventsOf(state, "action_rejected", from).filter((e) => e.player === 0)).toEqual([
      expect.objectContaining({ index: 1, reason: "unknownActionType" }),
    ]);
  });
});
