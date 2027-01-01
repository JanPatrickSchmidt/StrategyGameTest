import { describe, expect, it } from "vitest";
import { GreedyBot } from "./bots/greedyBot";
import { RandomBot } from "./bots/randomBot";
import { playBotGame } from "./bots/runner";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import { EventAuditor } from "./eventAudit";
import { advance } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type GameEvent, type GameState, PLAYER_INDICES } from "./state";
import { validateGameData } from "./validate";
import { playerView } from "./view";
import { currentWorldEvent, worldEventsEnabled } from "./worldEvents";

/** Beispiel-Ereignisse nur für Tests (die echten Inhalte aus W1c prüft `worldEventContent.test.ts`). */
const SAMPLE_EVENTS = [
  { id: "caravan", name: "Handelskarawane", draft: true },
  { id: "bloodMoon", name: "Blutmond", draft: true },
  { id: "calmSea", name: "Ruhige See", draft: true },
];

function sampleData(enabled: boolean, events: readonly { id: string; name: string; draft?: boolean }[] = SAMPLE_EVENTS): GameData {
  const raw = structuredClone(rawGameData());
  raw.events = { events: structuredClone(events) };
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = enabled;
  return parseGameData(raw);
}

const ON = sampleData(true);
const OFF = sampleData(false);

const bots = (seed: number): (GreedyBot | RandomBot)[] =>
  PLAYER_INDICES.map((p) => (p % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));

/** Spielt `rounds` Runden mit leeren Planungen (Zeitüberschreitung) und gibt den Zustand zurück. */
function playRounds(data: GameData, rounds: number, seed = 3): GameState {
  const state = createGame(data, defaultLeaders(data), seed);
  advance(state, data);
  while (state.round <= rounds && state.result === null) advance(state, data, { timeout: true });
  return state;
}

function revealedPerRound(log: readonly GameEvent[]): Map<number, string> {
  const result = new Map<number, string>();
  for (const e of log) if (e.type === "world_event_revealed") result.set(e.round, e.eventId);
  return result;
}

function eventsOfPhase(log: readonly GameEvent[], round: number, phase: GameEvent["phase"]): GameEvent[] {
  return log.filter((e) => e.round === round && e.phase === phase);
}

describe("Weltereignisse: Ablauf (W1a)", () => {
  it("M5/W-1: echte Daten – Schalter aus, events.json wird geladen und validiert", () => {
    const data = loadGameData();
    expect(worldEventsEnabled(data.config)).toBe(false);
    expect(data.events).toBeInstanceOf(Map);
    expect(validateGameData(rawGameData())).toEqual([]);
  });

  it("M5/W-1: Schalter aus – kein Stapel, kein Ereignis, Protokoll und Zustand wie ohne Ereignisse in den Daten", () => {
    const base = loadGameData();
    for (const seed of [1, 2]) {
      const withoutEvents = playBotGame(base, { seed, bots: bots(seed) });
      const withEvents = playBotGame(OFF, { seed, bots: bots(seed) });
      expect(withEvents.worldEvents).toBeUndefined();
      expect(withEvents.log.some((e) => e.type.startsWith("world_event"))).toBe(false);
      expect(JSON.stringify(withEvents)).toBe(JSON.stringify(withoutEvents));
    }
  });

  it("W-1: der Aufbau mischt alle Ereignisse in einen verdeckten Stapel, Decks und Starthände bleiben wie ohne Schalter", () => {
    const on = createGame(ON, defaultLeaders(ON), 5);
    const off = createGame(OFF, defaultLeaders(OFF), 5);
    expect(on.worldEvents?.current).toBeNull();
    expect(on.worldEvents?.discard).toEqual([]);
    expect([...(on.worldEvents?.deck ?? [])].sort()).toEqual(SAMPLE_EVENTS.map((e) => e.id).sort());
    expect(on.log.filter((e) => e.type === "world_events_shuffled")).toEqual([
      expect.objectContaining({ type: "world_events_shuffled", size: 3, reshuffle: false }),
    ]);
    expect(on.players.map((p) => [p.deck, p.hand])).toEqual(off.players.map((p) => [p.deck, p.hand]));
  });

  it("W-1: das Ereignis der Runde wird zu Rundenbeginn vor allen anderen Wirkungen des Rundenbeginns aufgedeckt", () => {
    const state = createGame(ON, defaultLeaders(ON), 5);
    const top = state.worldEvents?.deck[0];
    advance(state, ON);
    const roundStart = eventsOfPhase(state.log, 1, "roundStart").filter((e) => e.type !== "phase_started");
    expect(roundStart[0]).toEqual(expect.objectContaining({ type: "world_event_revealed", eventId: top }));
    expect(state.phase).toBe("planning");
    expect(state.worldEvents?.current).toBe(top);
    expect(currentWorldEvent(state, ON)?.name).toBe(SAMPLE_EVENTS.find((e) => e.id === top)?.name);
  });

  it("W-1: das Ereignis gilt für alle bis zum Aufräumen und kommt danach auf den Ablagestapel", () => {
    const state = createGame(ON, defaultLeaders(ON), 5);
    let current: string | null = null;
    const seen: [string, string | null][] = [];
    advance(state, ON, {
      onPhaseEnd: (s, phase) => {
        if (s.round === 1) seen.push([phase, s.worldEvents?.current ?? null]);
        if (phase === "roundStart") current = s.worldEvents?.current ?? null;
      },
    });
    advance(state, ON, {
      timeout: true,
      onPhaseEnd: (s, phase) => {
        if (s.round === 1) seen.push([phase, s.worldEvents?.current ?? null]);
      },
    });
    expect(current).not.toBeNull();
    for (const [phase, id] of seen) {
      if (phase === "cleanup" || phase === "victoryCheck") expect(id).toBeNull();
      else if (phase !== "setup") expect(id).toBe(current);
    }
    const cleanup = eventsOfPhase(state.log, 1, "cleanup");
    expect(cleanup.at(-1)).toEqual(expect.objectContaining({ type: "world_event_ended", eventId: current }));
    expect(state.worldEvents?.discard).toContain(current);
    // Runde 2 deckt ein neues Ereignis auf.
    expect(revealedPerRound(state.log).get(2)).toBeDefined();
  });

  it("W-1: ist der Stapel leer, werden die abgelegten Ereignisse neu gemischt; das laufende Ereignis bleibt draußen", () => {
    const state = playRounds(ON, 12);
    const perRound = revealedPerRound(state.log);
    expect(perRound.size).toBeGreaterThanOrEqual(12);
    for (let r = 1; r < 12; r++) expect(perRound.get(r + 1)).not.toBe(perRound.get(r));
    // Die ersten drei Runden zeigen jedes Ereignis genau einmal.
    expect([1, 2, 3].map((r) => perRound.get(r)).sort()).toEqual(SAMPLE_EVENTS.map((e) => e.id).sort());
    const reshuffles = state.log.filter((e) => e.type === "world_events_shuffled" && e.reshuffle);
    expect(reshuffles.length).toBeGreaterThanOrEqual(4);
    // Neu gemischt wird direkt nach dem Aufdecken des letzten Ereignisses, mit den beiden anderen.
    const first = reshuffles[0] as GameEvent;
    expect(first).toEqual(expect.objectContaining({ round: 3, phase: "roundStart", size: 2 }));
    // Jedes Ereignis ist zu jeder Zeit genau einmal im Stapel, laufend oder abgelegt.
    const w = state.worldEvents;
    expect([...(w?.deck ?? []), ...(w?.discard ?? []), ...(w?.current ? [w.current] : [])].sort()).toEqual(SAMPLE_EVENTS.map((e) => e.id).sort());
  });

  it("W-1: mit nur einem Ereignis gilt es jede Runde (neu gemischt vor dem Aufdecken)", () => {
    const single = sampleData(true, [{ id: "feast", name: "Festmahl" }]);
    const state = playRounds(single, 4);
    const perRound = revealedPerRound(state.log);
    for (const r of [1, 2, 3, 4]) expect(perRound.get(r)).toBe("feast");
  });

  it("W-1/R-18.3: die Sicht nennt das laufende Ereignis, die Stapelgröße und die Ablage, aber nicht die Reihenfolge", () => {
    const state = playRounds(ON, 1);
    advance(state, ON);
    for (const viewer of PLAYER_INDICES) {
      const view = playerView(state, viewer);
      expect(view.worldEvents).toEqual({
        current: state.worldEvents?.current,
        deckSize: state.worldEvents?.deck.length,
        discard: state.worldEvents?.discard,
      });
      expect(Object.keys(view.worldEvents ?? {})).not.toContain("deck");
    }
    expect(playerView(createGame(OFF, defaultLeaders(OFF), 1), 0).worldEvents).toBeUndefined();
  });

  it("W-1/R-19.1: jede Änderung am Ereignis-Stapel hat ein Ereignis (Ereignis-Prüfung über ganze Bot-Partien)", () => {
    for (const seed of [1, 2, 3]) {
      const auditor = new EventAuditor();
      const state = playBotGame(ON, { seed, bots: bots(seed), onGameCreated: auditor.start, onPhaseEnd: auditor.onPhaseEnd });
      expect(state.result).not.toBeNull();
      expect(auditor.findings).toEqual([]);
      expect(revealedPerRound(state.log).size).toBe(state.round);
    }
  });

  it("W-1: deterministisch – gleicher Seed, gleiches Protokoll; anderer Seed, andere Reihenfolge möglich", () => {
    const a = playBotGame(ON, { seed: 4, bots: bots(4) });
    const b = playBotGame(ON, { seed: 4, bots: bots(4) });
    expect(JSON.stringify(b.log)).toBe(JSON.stringify(a.log));
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => createGame(ON, defaultLeaders(ON), seed).worldEvents?.deck.join(",")));
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe("Weltereignisse: Datenformat (W1a)", () => {
  const withEvents = (events: unknown, enabled = true): ReturnType<typeof validateGameData> => {
    const raw = structuredClone(rawGameData());
    raw.events = events;
    ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = enabled;
    return validateGameData(raw);
  };

  it("W-1: Schalter an ohne Ereignisse wird abgelehnt, Schalter aus mit leerer Liste ist gültig", () => {
    expect(withEvents({ events: [] })).toEqual([expect.objectContaining({ path: "events.events" })]);
    expect(withEvents(undefined)).toEqual([expect.objectContaining({ path: "events" })]);
    expect(withEvents({ events: [] }, false)).toEqual([]);
    expect(withEvents(undefined, false)).toEqual([]);
  });

  it("W-1: Ereignisse brauchen id und name, doppelte IDs und unbekannte Felder werden gemeldet", () => {
    expect(withEvents({ events: SAMPLE_EVENTS })).toEqual([]);
    const issues = withEvents({
      events: [{ id: "a", name: "A" }, { id: "a", name: "B" }, { id: "b" }, { id: "c", name: "C", typo: 1 }],
    });
    expect(issues.map((i) => i.path).sort()).toEqual(["events.events", "events.events[2].name", "events.events[3].typo"].sort());
    expect(withEvents([])).toEqual([expect.objectContaining({ path: "events" })]);
  });
});
