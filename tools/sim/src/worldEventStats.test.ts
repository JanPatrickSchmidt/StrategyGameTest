import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { checkAcceptance } from "./acceptance";
import { DEFAULT_SIM_OPTIONS, parseArgs, runSimulation, type SimGame, type SimOptions, type SimResult, type SimRow, toCsv } from "./sim";
import { withWorldEvents } from "./variant";
import { checkWorldEventDominance, formatWorldEventStats, WORLD_EVENT_TARGETS, worldEventCsv, worldEventStats } from "./worldEventStats";

const DATA = loadGameData();
const ON = withWorldEvents(DATA, true);
const OPTIONS: SimOptions = { ...DEFAULT_SIM_OPTIONS, games: 8, seed: 21, leaders: { kind: "permutations" } };
const LEADERS = [...DATA.leaders.keys()];
const EVENT_IDS = [...DATA.events.keys()];

/**
 * Künstliches Simulationsergebnis: je Partie die Folge der Ereignisse und der Sieger (Platz 0 der Anführerliste
 * gewinnt, wenn `winner` fehlt). Jede Partie hat die vier Anführer in fester Reihenfolge.
 */
function fakeResult(games: { events: string[]; winner?: string; victory?: string }[]): SimResult {
  const rows: SimRow[] = [];
  const simGames: SimGame[] = games.map((g, game) => {
    const winner = g.winner ?? LEADERS[0];
    LEADERS.forEach((leader, player) => {
      rows.push({ game, seed: game, player, leader, branch: "", bot: "greedy", placement: leader === winner ? 1 : 2, winner: leader === winner, victory: g.victory ?? "lastPlayer", rounds: g.events.length, life: 0, power: 0, eliminated: false, buys: {} });
    });
    return { game, seed: game, rounds: g.events.length, victory: g.victory ?? "lastPlayer", phase: "gameOver", rejectedActions: 0, worldEvents: g.events };
  });
  return { rows, games: simGames, failures: [], buyColumns: [] };
}

/** `n` Partien, die je alle Ereignisse einmal in Datenreihenfolge zeigen und im Ereignis `last` enden. */
function cycleGames(n: number, last: (i: number) => string, winner?: (i: number) => string): { events: string[]; winner?: string }[] {
  return Array.from({ length: n }, (_, i) => {
    const end = last(i);
    const events = [...EVENT_IDS.filter((id) => id !== end), end];
    return winner ? { events, winner: winner(i) } : { events };
  });
}

describe("W1e: Simulation mit Weltereignissen", () => {
  it("W1e: --world-events schaltet features.worldEvents nur für den Lauf ein (Standard aus, Daten unverändert)", () => {
    expect(parseArgs([]).worldEvents).toBe(false);
    expect(parseArgs(["--world-events"]).worldEvents).toBe(true);
    expect(DATA.config.features.worldEvents).toBe(false);
    expect(ON.config.features.worldEvents).toBe(true);
    expect(DATA.config.features.worldEvents).toBe(false);
    expect(withWorldEvents(DATA, false)).toBe(DATA);
  });

  it("W-1/W1e: Simulation mit Weltereignissen läuft durch, besteht die Abnahmeprüfung und kennt das Ereignis jeder Runde", () => {
    const result = runSimulation(ON, OPTIONS);
    expect(result.failures).toEqual([]);
    expect(checkAcceptance(ON, result, OPTIONS.games).passed).toBe(true);
    for (const g of result.games) {
      expect(g.worldEvents).toHaveLength(g.rounds);
      for (const id of g.worldEvents ?? []) expect(DATA.events.has(id)).toBe(true);
      // W-1 (F93): dasselbe Ereignis nie zwei Runden hintereinander.
      (g.worldEvents ?? []).forEach((id, i, all) => expect(i === 0 || all[i - 1] !== id).toBe(true));
    }
  }, 60000);

  it("R-19/W1e: Simulation mit Weltereignissen ist deterministisch (gleiche CSV und gleiche Kennzahlen)", () => {
    const a = runSimulation(ON, OPTIONS);
    const b = runSimulation(ON, OPTIONS);
    expect(toCsv(a)).toBe(toCsv(b));
    expect(worldEventCsv(worldEventStats(ON, a))).toBe(worldEventCsv(worldEventStats(ON, b)));
  }, 60000);

  it("W1e: Schalter aus = keine Ereignisse in der Simulation, Kennzahlen melden „nicht aufgedeckt“", () => {
    const off = runSimulation(DATA, { ...OPTIONS, games: 2 });
    expect(off.games.every((g) => (g.worldEvents ?? []).length === 0)).toBe(true);
    const stats = worldEventStats(DATA, off);
    expect(stats.totalReveals).toBe(0);
    expect(checkWorldEventDominance(stats).passed).toBe(false);
  }, 60000);
});

describe("W1e: Kennzahlen je Ereignis und Abnahme „kein Ereignis dominiert“ (W-2)", () => {
  it("W-2/W1e: zählt Aufdecken, Partieenden, Endverhältnis, Siegarten und Siegquoten je Anführer", () => {
    const [a, b] = EVENT_IDS as [string, string];
    const result = fakeResult([
      { events: [a, b], winner: LEADERS[1], victory: "power" },
      { events: [b, a, b] },
      { events: [a, b, a, b] },
    ]);
    const stats = worldEventStats(DATA, result);
    expect(stats.totalReveals).toBe(9);
    expect(stats.overallEndRate).toBeCloseTo(3 / 9);
    const sa = stats.events.find((e) => e.eventId === a);
    const sb = stats.events.find((e) => e.eventId === b);
    expect(sa?.reveals).toBe(4);
    expect(sa?.endings).toBe(0);
    expect(sa?.endRatio).toBe(0);
    expect(sb?.reveals).toBe(5);
    expect(sb?.endings).toBe(3);
    expect(sb?.endRatio).toBeCloseTo((3 / 5) / (3 / 9));
    expect(sb?.averageRounds).toBeCloseTo(3);
    expect(sb?.victories).toEqual({ power: 1, lastPlayer: 2 });
    const l1 = sb?.leaders.find((l) => l.leader === LEADERS[1]);
    expect(l1).toEqual({ leader: LEADERS[1], seats: 3, wins: 1, winRate: 1 / 3, overallWinRate: 1 / 3 });
    expect(stats.events.map((e) => e.eventId)).toEqual(EVENT_IDS);
  });

  it("W-2/W1e: gleichmäßig verteilte Partieenden ohne Bevorzugung bestehen die Abnahme", () => {
    const n = EVENT_IDS.length * WORLD_EVENT_TARGETS.minSample * 4;
    const stats = worldEventStats(DATA, fakeResult(cycleGames(n, (i) => EVENT_IDS[i % EVENT_IDS.length] as string, (i) => LEADERS[Math.floor(i / EVENT_IDS.length) % LEADERS.length] as string)));
    const report = checkWorldEventDominance(stats);
    expect(report.findings).toEqual([]);
    expect(report.passed).toBe(true);
    expect(formatWorldEventStats(stats, report)).toContain("BESTANDEN");
  });

  it("W-2/W1e: ein Ereignis, das Partien überproportional beendet, fällt durch (Endverhältnis)", () => {
    const [dominant] = EVENT_IDS as [string];
    const n = EVENT_IDS.length * WORLD_EVENT_TARGETS.minSample * 4;
    // Jede zweite Partie endet im dominanten Ereignis, die übrigen verteilen sich auf alle.
    const stats = worldEventStats(DATA, fakeResult(cycleGames(n, (i) => (i % 2 === 0 ? dominant : (EVENT_IDS[i % EVENT_IDS.length] as string)))));
    const report = checkWorldEventDominance(stats);
    expect(report.passed).toBe(false);
    expect(report.findings.some((f) => f.kind === "fail" && f.eventId === dominant && f.message.includes("Endverhältnis"))).toBe(true);
  });

  it("W-2/W1e: ein Ereignis, das einen Anführer deutlich bevorzugt, fällt durch (Siegquote)", () => {
    const [favoring] = EVENT_IDS as [string];
    const n = EVENT_IDS.length * WORLD_EVENT_TARGETS.minSample * 4;
    const favored = LEADERS[2] as string;
    const stats = worldEventStats(
      DATA,
      fakeResult(cycleGames(n, (i) => EVENT_IDS[i % EVENT_IDS.length] as string, (i) => (i % EVENT_IDS.length === 0 ? favored : (LEADERS[Math.floor(i / EVENT_IDS.length) % LEADERS.length] as string)))),
    );
    const report = checkWorldEventDominance(stats);
    expect(report.passed).toBe(false);
    expect(report.findings.filter((f) => f.kind === "fail").every((f) => f.eventId === favoring)).toBe(true);
    expect(report.findings.some((f) => f.message.includes(favored))).toBe(true);
  });

  it("W-2/W1e: zu kleine Stichproben sind „unsicher“ statt durchgefallen, ein nie aufgedecktes Ereignis fällt durch", () => {
    const [missing] = EVENT_IDS as [string];
    const few = fakeResult([{ events: EVENT_IDS.filter((id) => id !== missing) }]);
    const report = checkWorldEventDominance(worldEventStats(DATA, few));
    expect(report.passed).toBe(false);
    expect(report.findings.filter((f) => f.kind === "fail").map((f) => f.eventId)).toEqual([missing]);
    expect(report.findings.filter((f) => f.kind === "uncertain")).toHaveLength(EVENT_IDS.length - 1);
  });

  it("W1e: CSV je Ereignis hat eine Zeile je Ereignis und Anführer", () => {
    const stats = worldEventStats(DATA, fakeResult(cycleGames(3, () => EVENT_IDS[0] as string)));
    const lines = worldEventCsv(stats).trim().split("\n");
    expect(lines[0]).toMatch(/^event,name,reveals,endings,end_rate,end_ratio/);
    expect(lines).toHaveLength(1 + EVENT_IDS.length * LEADERS.length);
  });
});
