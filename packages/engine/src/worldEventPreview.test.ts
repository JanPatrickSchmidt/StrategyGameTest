import { describe, expect, it } from "vitest";
import { GreedyBot } from "./bots/greedyBot";
import { playBotGame } from "./bots/runner";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import { EventAuditor } from "./eventAudit";
import { advance, submitPlanning } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type GameEvent, type GameState, PLAYER_INDICES, type PlayerIndex, type UnitId, type UnitLocation } from "./state";
import { validateGameData } from "./validate";
import { playerView } from "./view";
import { isSeerUnit, nextWorldEvent, playersWithSeer } from "./worldEvents";

/** Testkarte „Seher“ (die echten Seher-Karten folgen mit W2): eine einfache Einheit mit `seer: true`, nicht kaufbar. */
const SEER_ID = "testSeer";

const SAMPLE_EVENTS = [
  { id: "caravan", name: "Handelskarawane", draft: true },
  { id: "bloodMoon", name: "Blutmond", draft: true },
  { id: "calmSea", name: "Ruhige See", draft: true },
];

function seerData(enabled: boolean, events: readonly { id: string; name: string }[] = SAMPLE_EVENTS): GameData {
  const raw = structuredClone(rawGameData());
  raw.events = { events: structuredClone(events) };
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = enabled;
  const cards = (raw.cards as { cards: Record<string, unknown>[] }).cards;
  const recruit = cards.find((c) => c.id === "recruit");
  if (!recruit) throw new Error("Testdaten: recruit fehlt");
  const seer = structuredClone(recruit);
  seer.id = SEER_ID;
  seer.name = "Test-Seher";
  seer.cost = 0;
  seer.pool = "starter";
  seer.buyable = false;
  seer.seer = true;
  delete seer.starterFor;
  delete seer.evolution;
  cards.push(seer);
  return parseGameData(raw);
}

const ON = seerData(true);
const OFF = seerData(false);

function placeUnit(state: GameState, player: PlayerIndex, sourceId: string, location: UnitLocation): UnitId {
  const id = state.nextUnitId++;
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId: sourceId, owner: player };
  state.units[id] = {
    id,
    owner: player,
    kind: "card",
    sourceId,
    cardInstanceIds: [instance],
    stars: 1,
    xp: 0,
    wounded: false,
    restedInReserve: false,
    location,
  };
  return id;
}

function previews(log: readonly GameEvent[]): Extract<GameEvent, { type: "world_event_preview" }>[] {
  return log.filter((e): e is Extract<GameEvent, { type: "world_event_preview" }> => e.type === "world_event_preview");
}

function revealed(log: readonly GameEvent[], round: number): string | undefined {
  return log.find((e): e is Extract<GameEvent, { type: "world_event_revealed" }> => e.type === "world_event_revealed" && e.round === round)?.eventId;
}

/** Spiel mit Seher von Spieler 1 in der Reserve, bis zur ersten Planung. */
function gameWithReserveSeer(data: GameData = ON, seed = 4): GameState {
  const state = createGame(data, defaultLeaders(data), seed);
  placeUnit(state, 1, SEER_ID, { zone: "reserve", slot: 0 });
  advance(state, data);
  return state;
}

describe("Weltereignisse: Vorschau für Seher (W1d)", () => {
  it("W-4: Markierung `seer` im Datenformat – validiert, nur Wahrheitswert, die echten Karten haben noch keinen Seher", () => {
    const raw = structuredClone(rawGameData());
    const cards = (raw.cards as { cards: Record<string, unknown>[] }).cards;
    const unit = cards.find((c) => c.type === "unit");
    if (!unit) throw new Error("keine Einheit");
    unit.seer = true;
    expect(validateGameData(raw)).toEqual([]);
    unit.seer = "ja";
    expect(validateGameData(raw).length).toBeGreaterThan(0);
    const real = loadGameData();
    expect([...real.cards.values()].filter((c) => c.type === "unit" && c.seer === true)).toEqual([]);
  });

  it("W-4: Seher ist nur eine Einheit mit markierter Karte, nie ein Anführer", () => {
    const state = createGame(ON, defaultLeaders(ON), 4);
    const seer = placeUnit(state, 0, SEER_ID, { zone: "reserve", slot: 0 });
    const plain = placeUnit(state, 0, "recruit", { zone: "reserve", slot: 1 });
    const leader = Object.values(state.units).find((u) => u.kind === "leader");
    expect(isSeerUnit(state.units[seer]!, ON)).toBe(true);
    expect(isSeerUnit(state.units[plain]!, ON)).toBe(false);
    expect(leader && isSeerUnit(leader, ON)).toBe(false);
    expect(playersWithSeer(state, ON)).toEqual([0]);
  });

  it("W-4: Seher in der Reserve – sein Besitzer sieht direkt nach dem Aufdecken das Ereignis der nächsten Runde als privates Ereignis", () => {
    const state = gameWithReserveSeer();
    const all = previews(state.log);
    expect(all).toHaveLength(1);
    const preview = all[0]!;
    expect(preview).toMatchObject({ player: 1, round: 1, phase: "roundStart", visibleTo: [1] });
    expect(preview.eventId).toBe(nextWorldEvent(state));
    // direkt nach dem Aufdecken, vor allen anderen Wirkungen des Rundenbeginns (R-1.9)
    const revealIndex = state.log.findIndex((e) => e.type === "world_event_revealed");
    expect(state.log.indexOf(preview)).toBe(revealIndex + 1);
    // die Vorschau stimmt: genau dieses Ereignis wird in Runde 2 aufgedeckt
    advance(state, ON, { timeout: true });
    while (state.round < 2 || state.phase === "roundStart") advance(state, ON, { timeout: true });
    expect(revealed(state.log, 2)).toBe(preview.eventId);
  });

  it("W-4 / R-18.3: nur der Seher-Besitzer sieht das nächste Ereignis in seiner Sicht und im Protokoll", () => {
    const state = gameWithReserveSeer();
    const next = nextWorldEvent(state);
    expect(next).not.toBeNull();
    for (const p of PLAYER_INDICES) {
      const view = playerView(state, p);
      if (p === 1) {
        expect(view.worldEvents?.next).toBe(next);
        expect(previews(view.log)).toHaveLength(1);
      } else {
        expect(view.worldEvents?.next).toBeUndefined();
        expect(previews(view.log)).toEqual([]);
        expect(JSON.stringify(view)).not.toContain("world_event_preview");
      }
    }
  });

  it("W-4: Seher auf dem Brett wirkt ebenso, mehrere Seher eines Spielers geben nur eine Vorschau", () => {
    const state = createGame(ON, defaultLeaders(ON), 6);
    placeUnit(state, 2, SEER_ID, { zone: "center", position: 0 });
    placeUnit(state, 2, SEER_ID, { zone: "reserve", slot: 0 });
    placeUnit(state, 3, SEER_ID, { zone: "reserve", slot: 0 });
    advance(state, ON);
    expect(previews(state.log).map((e) => e.player)).toEqual([2, 3]);
    expect(state.worldEvents?.previewedBy).toEqual([2, 3]);
  });

  it("W-4: ohne Seher bleibt das kommende Ereignis verborgen – keine Vorschau, keine Angabe in der Sicht", () => {
    const state = createGame(ON, defaultLeaders(ON), 4);
    advance(state, ON);
    expect(previews(state.log)).toEqual([]);
    for (const p of PLAYER_INDICES) expect(playerView(state, p).worldEvents?.next).toBeUndefined();
  });

  it("W-4 / R-1.9: ein in der Planung ausgespielter Seher sieht das nächste Ereignis noch in derselben Runde (Ende des Aufdeckens)", () => {
    const state = createGame(ON, defaultLeaders(ON), 4);
    const instance = state.nextCardInstanceId++;
    state.cards[instance] = { id: instance, cardId: SEER_ID, owner: 0 };
    state.players[0]!.hand.push(instance);
    advance(state, ON);
    expect(previews(state.log)).toEqual([]);
    const result = submitPlanning(state, 0, { play: [{ type: "playUnit", cardInstanceId: instance, to: { zone: "reserve", slot: 0 } }] });
    expect(result).toMatchObject({ ok: true });
    for (const p of [1, 2, 3] as const) submitPlanning(state, p, {});
    advance(state, ON, { onPhaseEnd: (s, phase) => {
      if (phase === "reveal") expect(previews(s.log).map((e) => [e.player, e.phase])).toEqual([[0, "reveal"]]);
    } });
    const round1 = previews(state.log).filter((e) => e.round === 1);
    expect(round1).toHaveLength(1);
    expect(round1[0]?.eventId).toBe(revealed(state.log, 2));
    // in Runde 2 steht der Seher schon zu Rundenbeginn
    expect(previews(state.log).filter((e) => e.round === 2).map((e) => [e.player, e.phase])).toEqual([[0, "roundStart"]]);
  });

  it("W-4: das Wissen bleibt für die Runde, auch wenn der Seher fällt; in der nächsten Runde nur mit Seher", () => {
    const state = gameWithReserveSeer();
    const next = nextWorldEvent(state);
    for (const unit of Object.values(state.units)) if (unit.sourceId === SEER_ID) delete state.units[unit.id];
    const seenDuringRound: (string | undefined)[] = [];
    advance(state, ON, {
      timeout: true,
      onPhaseEnd: (s, phase) => {
        if (s.round === 1 && phase !== "cleanup" && phase !== "victoryCheck") seenDuringRound.push(playerView(s, 1).worldEvents?.next);
      },
    });
    expect(seenDuringRound.length).toBeGreaterThan(0);
    expect(new Set(seenDuringRound)).toEqual(new Set([next]));
    expect(state.round).toBe(2);
    expect(state.worldEvents?.previewedBy).toEqual([]);
    expect(playerView(state, 1).worldEvents?.next).toBeUndefined();
    expect(previews(state.log)).toHaveLength(1);
  });

  it("W-4: jede Runde eine neue Vorschau, solange der Seher steht; nach dem Aufräumen keine", () => {
    const state = gameWithReserveSeer();
    while (state.round <= 4 && state.result === null) advance(state, ON, { timeout: true });
    const byRound = previews(state.log).filter((e) => e.player === 1);
    expect(byRound.map((e) => e.round)).toEqual([1, 2, 3, 4, 5]);
    for (const e of byRound.slice(0, 4)) {
      expect(e.phase).toBe("roundStart");
      expect(revealed(state.log, e.round + 1)).toBe(e.eventId);
    }
    expect(previews(state.log).some((e) => e.phase === "cleanup" || e.phase === "victoryCheck")).toBe(false);
  });

  it("W-4: steht das nächste Ereignis noch nicht fest (nur ein Ereignis im Spiel), gibt es keine Vorschau", () => {
    const single = seerData(true, [{ id: "caravan", name: "Handelskarawane" }]);
    const state = gameWithReserveSeer(single);
    expect(nextWorldEvent(state)).toBeNull();
    expect(previews(state.log)).toEqual([]);
    expect(playerView(state, 1).worldEvents?.next).toBeUndefined();
  });

  it("W-4 / R-19.1: Ereignis-Prüfung ohne Befund mit Seher über ganze Runden", () => {
    const state = gameWithReserveSeer();
    const auditor = new EventAuditor();
    auditor.start(state);
    while (state.round <= 5 && state.result === null) advance(state, ON, { timeout: true, onPhaseEnd: auditor.onPhaseEnd });
    expect(previews(state.log).length).toBeGreaterThan(0);
    expect(auditor.findings).toEqual([]);
  });

  it("W-4: Schalter aus – Seher ohne Wirkung, kein Ereignis, keine Angabe in der Sicht", () => {
    const state = gameWithReserveSeer(OFF);
    while (state.round <= 2 && state.result === null) advance(state, OFF, { timeout: true });
    expect(state.log.some((e) => e.type.startsWith("world_event"))).toBe(false);
    expect(playerView(state, 1).worldEvents).toBeUndefined();
  });

  it("W-4: deterministisch – gleicher Seed, gleiche Vorschau", () => {
    const a = gameWithReserveSeer(ON, 9);
    const b = gameWithReserveSeer(ON, 9);
    expect(JSON.stringify(a.log)).toBe(JSON.stringify(b.log));
    const game = (seed: number): GameState => playBotGame(ON, { seed, bots: PLAYER_INDICES.map((p) => new GreedyBot(seed * 10 + p)) });
    expect(JSON.stringify(game(3).log)).toBe(JSON.stringify(game(3).log));
  });
});
