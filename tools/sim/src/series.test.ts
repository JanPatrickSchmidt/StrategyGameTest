import { describe, expect, it } from "vitest";
import { loadGameData, playBotGame } from "@game/engine";
import { botSeed, createBot, leaderPermutations, leadersForGame, parseArgs, parseForcedBranches, type SimResult, type SimRow } from "./sim";
import {
  analyzeSeries,
  cardsCsv,
  leadersCsv,
  neighborsCsv,
  branchesCsv,
  parseSeriesArgs,
  roundsCsv,
  runSeries,
  seatsCsv,
  setupCount,
  setupsCsv,
  summarizeSeries,
  VICTORY_KINDS_WITH_TARGET,
  victoriesCsv,
  victoryKind,
  wilson,
} from "./series";

const data = loadGameData();
const players = data.config.players;
const leaderIds = [...data.leaders.keys()];
const buyColumns = ["silver", "recruit"];

/** Künstliche Partie: `winners` = Sitze auf Platz 1, `leaders` je Sitz, `buys` je Sitz. */
function game(index: number, opts: { leaders?: string[]; branches?: string[]; winners: number[]; victory?: string; rounds?: number; buys?: Record<string, number>[] }): SimRow[] {
  const leaders = opts.leaders ?? leaderIds.slice(0, players);
  return leaders.map((leader, player) => ({
    game: index,
    seed: index + 1,
    player,
    leader,
    branch: opts.branches?.[player] ?? "",
    bot: "greedy",
    placement: opts.winners.includes(player) ? 1 : 2 + player,
    winner: opts.winners.includes(player),
    victory: opts.victory ?? "lastPlayer",
    rounds: opts.rounds ?? 16,
    life: 0,
    power: 0,
    eliminated: !opts.winners.includes(player),
    buys: { silver: 0, recruit: 0, ...(opts.buys?.[player] ?? {}) },
  }));
}

function result(rows: SimRow[][]): SimResult {
  return { rows: rows.flat(), games: [], failures: [], buyColumns };
}

describe("Simulationsreihe (B1a)", () => {
  it("B1a: alle Sitzordnungen – 24 verschiedene, jeder Anführer auf jedem Sitz gleich oft", () => {
    const perms = leaderPermutations(leaderIds, players);
    expect(leaderIds).toHaveLength(4);
    expect(perms).toHaveLength(24);
    expect(setupCount(data)).toBe(24);
    expect(new Set(perms.map((p) => p.join(","))).size).toBe(24);
    for (const p of perms) expect([...p].sort()).toEqual([...leaderIds].sort());
    for (let seat = 0; seat < players; seat++) {
      for (const id of leaderIds) expect(perms.filter((p) => p[seat] === id)).toHaveLength(6);
    }
    expect(leaderPermutations(["a", "b", "c"], 2)).toEqual([["a", "b"], ["a", "c"], ["b", "a"], ["b", "c"], ["c", "a"], ["c", "b"]]);
    expect(() => leaderPermutations(["a"], 2)).toThrow(RangeError);
  });

  it("B1a: Modus `permutations` – Partie g bekommt die Sitzordnung g mod 24, auch über die Befehlszeile", () => {
    const perms = leaderPermutations(leaderIds, players);
    expect(leadersForGame(data, { kind: "permutations" }, 0, 1)).toEqual(perms[0]);
    expect(leadersForGame(data, { kind: "permutations" }, 5, 99)).toEqual(perms[5]);
    expect(leadersForGame(data, { kind: "permutations" }, 24 + 7, 1)).toEqual(perms[7]);
    expect(parseArgs(["--leaders", "permutations"]).leaders).toEqual({ kind: "permutations" });
  });

  it("B1a: runSeries spielt jede Sitzordnung gleich oft, ohne Fehler und deterministisch", () => {
    const options = { gamesPerSetup: 2, seed: 7, bots: ["greedy" as const] };
    const first = runSeries(data, options);
    expect(first.failures).toEqual([]);
    expect(first.games).toHaveLength(48);
    const report = analyzeSeries(data, first);
    expect(report.games).toBe(48);
    expect(report.setups).toHaveLength(24);
    for (const s of report.setups) expect(s.games).toBe(2);
    for (const l of report.leaders) expect(l.seats).toBe(48);
    const second = analyzeSeries(data, runSeries(data, options));
    expect(second).toEqual(report);
    expect(() => runSeries(data, { ...options, gamesPerSetup: 0 })).toThrow(RangeError);
  });

  it("B-3: Siegart nach Leben, Macht und Rundenlimit", () => {
    expect(victoryKind("lastPlayer")).toBe("life");
    expect(victoryKind("allEliminated")).toBe("life");
    expect(victoryKind("power")).toBe("power");
    expect(victoryKind("roundLimit")).toBe("roundLimit");
    expect(() => victoryKind("unbekannt")).toThrow();
  });

  it("B-3: geteilte Siege zählen anteilig, die Siegquoten aller Anführer ergeben zusammen 100 %", () => {
    const report = analyzeSeries(
      data,
      result([game(0, { winners: [0] }), game(1, { winners: [0, 1], victory: "allEliminated" }), game(2, { winners: [2], victory: "power" }), game(3, { winners: [3], victory: "roundLimit" })]),
    );
    const byId = new Map(report.leaders.map((l) => [l.id, l]));
    const a = byId.get(leaderIds[0] as string);
    const b = byId.get(leaderIds[1] as string);
    expect(a?.wins).toBeCloseTo(1.5);
    expect(a?.sharedWins).toBe(1);
    expect(b?.wins).toBeCloseTo(0.5);
    expect(a?.winsByKind.life).toBeCloseTo(1.5);
    expect(byId.get(leaderIds[2] as string)?.winsByKind.power).toBe(1);
    expect(report.leaders.reduce((sum, l) => sum + l.winRate, 0)).toBeCloseTo(1);
    expect(report.seats.reduce((sum, s) => sum + s.wins, 0)).toBeCloseTo(4);
    expect(report.victories.map((v) => [v.kind, v.games])).toEqual([
      ["life", 2],
      ["power", 1],
      ["roundLimit", 1],
    ]);
  });

  it("B-3: Bewertung der Ziele – Anführer über 35 %, Siegart unter 10 %, Runden außerhalb 15–20", () => {
    // 400 Partien: Anführer 0 gewinnt 300, alle per Leben, je 12 Runden.
    const games = Array.from({ length: 400 }, (_, i) => game(i, { winners: [i < 300 ? 0 : 1 + (i % 3)], rounds: 12 }));
    const report = analyzeSeries(data, result(games));
    const first = report.leaders.find((l) => l.id === leaderIds[0]);
    expect(first?.winRate).toBeCloseTo(0.75);
    expect(first?.verdict).toBe("verfehlt");
    expect(report.leaders.filter((l) => l.id !== leaderIds[0]).every((l) => l.verdict === "im Ziel")).toBe(true);
    expect(report.victories.find((v) => v.kind === "power")?.verdict).toBe("verfehlt");
    expect(report.victories.find((v) => v.kind === "life")?.verdict).toBe("im Ziel");
    expect(report.rounds).toMatchObject({ mean: 12, median: 12, min: 12, max: 12, verdict: "zu kurz", histogram: [[12, 400]] });
    expect(report.targetsMet).toBe(false);

    // Ausgeglichen: jeder Anführer 25 %, Siegarten je ein Drittel, 17 Runden im Mittel.
    const reasons = ["lastPlayer", "power", "roundLimit"];
    const fair = Array.from({ length: 1200 }, (_, i) => game(i, { winners: [i % 4], victory: reasons[i % 3] as string, rounds: 16 + (i % 3) }));
    const good = analyzeSeries(data, result(fair));
    expect(good.leaders.every((l) => l.verdict === "im Ziel")).toBe(true);
    expect(good.victories.filter((v) => v.kind !== "roundLimit").every((v) => v.verdict === "im Ziel")).toBe(true);
    expect(good.victories.find((v) => v.kind === "roundLimit")?.verdict).toBe("ohne Ziel");
    expect(good.rounds.verdict).toBe("im Ziel");
    expect(good.targetsMet).toBe(true);
    expect(analyzeSeries(data, result([game(0, { winners: [0], rounds: 21 })])).rounds.verdict).toBe("zu lang");
  });

  it("B-3, F73: Rundenlimit zählt nicht zum 10-%-Ziel der Siegarten, wird aber weiter angezeigt", () => {
    expect(VICTORY_KINDS_WITH_TARGET).toEqual(["life", "power"]);
    // 1200 Partien, je Anführer 25 %, 17 Runden im Mittel, Leben 80 %, Macht 20 %, keine am Rundenlimit.
    const noLimit = Array.from({ length: 1200 }, (_, i) => game(i, { winners: [i % 4], victory: i % 5 === 0 ? "power" : "lastPlayer", rounds: 16 + (i % 3) }));
    const report = analyzeSeries(data, result(noLimit));
    const limit = report.victories.find((v) => v.kind === "roundLimit");
    expect(limit).toMatchObject({ games: 0, share: 0, verdict: "ohne Ziel" });
    expect(report.victories.find((v) => v.kind === "life")?.verdict).toBe("im Ziel");
    expect(report.victories.find((v) => v.kind === "power")?.verdict).toBe("im Ziel");
    expect(report.targetsMet).toBe(true);
    // Weiter angezeigt: CSV-Zeile und Bericht enthalten das Rundenlimit mit „ohne Ziel“.
    expect(victoriesCsv(report)).toMatch(/roundLimit,Rundenlimit,0,.*ohne Ziel/);
    const text = summarizeSeries(report, { gamesPerSetup: 50, seed: 1, bots: ["greedy"] });
    expect(text).toMatch(/\| Rundenlimit \| 0 \| .*\| ohne Ziel \|/);
    expect(text).toContain("nur Leben und Macht");
    // Macht unter 10 % bleibt verfehlt.
    const fewPower = Array.from({ length: 1200 }, (_, i) => game(i, { winners: [i % 4], victory: i % 50 === 0 ? "power" : "lastPlayer", rounds: 17 }));
    const bad = analyzeSeries(data, result(fewPower));
    expect(bad.victories.find((v) => v.kind === "power")?.verdict).toBe("verfehlt");
    expect(bad.targetsMet).toBe(false);
  });

  it("B-3: Median der Runden bei gerader Anzahl Partien", () => {
    const report = analyzeSeries(data, result([game(0, { winners: [0], rounds: 10 }), game(1, { winners: [0], rounds: 13 })]));
    expect(report.rounds.median).toBe(11.5);
    expect(report.rounds.mean).toBe(11.5);
  });

  it("B1a: meistgekaufte Karten und Kaufquote je Karte (Anteil der Spieler-Partien mit mindestens einem Kauf)", () => {
    const report = analyzeSeries(
      data,
      result([
        game(0, { winners: [0], buys: [{ recruit: 3 }, { recruit: 1, silver: 1 }] }),
        game(1, { winners: [1], buys: [{ recruit: 1 }] }),
      ]),
    );
    expect(report.cards.map((c) => c.id)).toEqual(["recruit", "silver"]);
    const recruit = report.cards[0];
    expect(recruit?.buys).toBe(5);
    expect(recruit?.buyRate).toBeCloseTo(3 / 8);
    expect(recruit?.buysPerPlayerGame).toBeCloseTo(5 / 8);
    expect(recruit?.winnerBuyRate).toBeCloseTo(1 / 2);
    expect(recruit?.name).toBe(data.cards.get("recruit")?.name);
    expect(report.cards[1]?.buyRate).toBeCloseTo(1 / 8);
  });

  it("B1a: CSVs und Zusammenfassung enthalten alle Kennzahlen", () => {
    const report = analyzeSeries(data, runSeries(data, { gamesPerSetup: 1, seed: 3, bots: ["greedy"] }));
    const header = (text: string): string => text.split("\n")[0] as string;
    expect(header(leadersCsv(report))).toContain("win_rate_pct,ci95_low_pct,ci95_high_pct");
    expect(leadersCsv(report).trim().split("\n")).toHaveLength(1 + leaderIds.length);
    expect(victoriesCsv(report).trim().split("\n")).toHaveLength(4);
    expect(header(roundsCsv(report))).toBe("rounds,games,share_pct");
    expect(cardsCsv(report).trim().split("\n")).toHaveLength(1 + report.cards.length);
    expect(seatsCsv(report).trim().split("\n")).toHaveLength(1 + players);
    const setups = setupsCsv(report, leaderIds);
    expect(setups.trim().split("\n")).toHaveLength(25);
    expect(header(setups)).toBe(`setup,games,mean_rounds,${leaderIds.map((id) => `win_pct_${id}`).join(",")}`);
    const text = summarizeSeries(report, { gamesPerSetup: 1, seed: 3, bots: ["greedy"] });
    expect(text).toContain("24 Sitzordnungen × 1");
    for (const l of report.leaders) expect(text).toContain(l.name);
    for (const label of ["Leben", "Macht", "Rundenlimit", "Runden: Schnitt", "Meistgekaufte Karten", "Ziele B-3"]) expect(text).toContain(label);
  });

  it("B1b: Nachbarn – Siegquote je Anführer nach linkem (Spieler davor, R-2.2) und rechtem Nachbarn", () => {
    const [a, b, c, d] = leaderIds as [string, string, string, string];
    // Ring a → b → c → d → a: b hat links a und rechts c. Partie 1: b gewinnt; Partie 2: geteilter Sieg b und d.
    const report = analyzeSeries(data, result([game(0, { leaders: [a, b, c, d], winners: [1] }), game(1, { leaders: [a, b, c, d], winners: [1, 3] })]));
    expect(report.neighbors).toHaveLength(4);
    const nb = report.neighbors.find((n) => n.leader === b);
    expect(nb).toMatchObject({ left: a, right: c, seats: 2 });
    expect(nb?.wins).toBeCloseTo(1.5);
    expect(nb?.winRate).toBeCloseTo(0.75);
    expect(report.neighbors.find((n) => n.leader === a)).toMatchObject({ left: d, right: b, wins: 0 });
    expect(report.neighbors.find((n) => n.leader === d)?.wins).toBeCloseTo(0.5);
    const lines = neighborsCsv(report).trim().split("\n");
    expect(lines[0]).toBe("leader,left_neighbor,right_neighbor,seats,wins,win_rate_pct");
    expect(lines).toContain(`${b},${a},${c},2,1.50,75.0`);
  });

  it("B2b2b1, R-7.7: gewählte Äste – Anteil und Siegquote je Ast, „kein Ast“ nur wenn vorgekommen, CSV", () => {
    const [a, b, c, d] = leaderIds as [string, string, string, string];
    const la = data.leaders.get(a);
    const [x, y] = (la?.active.branches.map((br) => br.id) ?? []) as [string, string];
    const report = analyzeSeries(
      data,
      result([
        game(0, { leaders: [a, b, c, d], branches: [x], winners: [0] }),
        game(1, { leaders: [a, b, c, d], branches: [x], winners: [1] }),
        game(2, { leaders: [a, b, c, d], branches: [y], winners: [0, 2] }),
        game(3, { leaders: [a, b, c, d], branches: [""], winners: [3] }),
      ]),
    );
    const ofA = report.branches.filter((br) => br.leader === a);
    expect(ofA.map((br) => br.branch)).toEqual([...(la?.active.branches.map((br) => br.id) ?? []), ""]);
    expect(ofA.find((br) => br.branch === x)).toMatchObject({ seats: 2, share: 0.5, wins: 1, winRate: 0.5 });
    expect(ofA.find((br) => br.branch === y)?.wins).toBeCloseTo(0.5);
    expect(ofA.find((br) => br.branch === "")).toMatchObject({ seats: 1, name: "kein Ast", wins: 0 });
    // b hatte nie einen Ast → nur „kein Ast“ mit allen Plätzen, die Äste mit 0.
    expect(report.branches.find((br) => br.leader === b && br.branch === "")).toMatchObject({ seats: 4, share: 1 });
    expect(report.branches.filter((br) => br.leader === a).reduce((s, br) => s + br.wins, 0)).toBeCloseTo(report.leaders.find((l) => l.id === a)?.wins ?? -1);
    const lines = branchesCsv(report).trim().split("\n");
    expect(lines[0]).toBe("leader,branch,name,seats,share_pct,wins,win_rate_pct");
    expect(lines).toContain(`${a},${x},${la?.active.branches[0]?.name},2,50.0,1.00,50.0`);
    expect(summarizeSeries(report, { gamesPerSetup: 1, seed: 1, bots: ["greedy"] })).toContain("Gewählte Äste");
  });

  it("B1b: Nachbarn über alle 24 Sitzordnungen – jede Kombination gleich oft, Siege passen zur Anführer-Quote", () => {
    const report = analyzeSeries(data, runSeries(data, { gamesPerSetup: 1, seed: 5, bots: ["greedy"] }));
    // 4 Anführer × 3 linke × 2 rechte Nachbarn, jede Kombination in 4 der 24 Sitzordnungen.
    expect(report.neighbors).toHaveLength(24);
    for (const n of report.neighbors) {
      expect(n.seats).toBe(4);
      expect(new Set([n.leader, n.left, n.right]).size).toBe(3);
    }
    for (const l of report.leaders) {
      const sum = report.neighbors.filter((n) => n.leader === l.id).reduce((acc, n) => acc + n.wins, 0);
      expect(sum).toBeCloseTo(l.wins);
    }
    expect(summarizeSeries(report, { gamesPerSetup: 1, seed: 5, bots: ["greedy"] })).toContain("Nachbarn");
  });

  it("B1a: Befehlszeile der Reihe", () => {
    expect(parseSeriesArgs([])).toEqual({ gamesPerSetup: 2000, seed: 1, bots: ["greedy"], out: null, variant: { config: {}, breakthroughFactor: null } });
    expect(parseSeriesArgs(["--games-per-setup", "50", "--seed", "0", "--bots", "greedy,random,random,random", "--out", "x"])).toEqual({
      gamesPerSetup: 50,
      seed: 0,
      bots: ["greedy", "random", "random", "random"],
      out: "x",
      variant: { config: {}, breakthroughFactor: null },
    });
    expect(() => parseSeriesArgs(["--games-per-setup", "0"])).toThrow();
    expect(() => parseSeriesArgs(["--bots", "clever"])).toThrow();
    expect(() => parseSeriesArgs(["--games"])).toThrow();
  });

  it("B2b2: Befehlszeile `--branch` – mehrere Anführer, wiederholbar, falsche Angaben werden abgelehnt", () => {
    expect(parseSeriesArgs(["--branch", "brann:reach"]).forcedBranches).toEqual({ brann: "reach" });
    expect(parseSeriesArgs(["--branch", "brann:reach,ilyra:chain", "--branch", "vex:loot"]).forcedBranches).toEqual({ brann: "reach", ilyra: "chain", vex: "loot" });
    expect(parseSeriesArgs([]).forcedBranches).toBeUndefined();
    expect(() => parseSeriesArgs(["--branch", "brann"])).toThrow(/anfuehrer:ast/);
    expect(() => parseSeriesArgs(["--branch", "brann:reach,brann:might"])).toThrow(/zwei Äste/);
    expect(parseForcedBranches("brann:reach,brann:reach")).toEqual({ brann: "reach" });
    expect(() => runSeries(data, { gamesPerSetup: 1, seed: 1, bots: ["greedy"], forcedBranches: { brann: "wings" } })).toThrow(/keinen Ast wings/);
    expect(() => runSeries(data, { gamesPerSetup: 1, seed: 1, bots: ["greedy"], forcedBranches: { arthur: "reach" } })).toThrow(/unbekannter Anführer/);
    const options = { gamesPerSetup: 1, seed: 1, bots: ["greedy" as const], forcedBranches: { brann: "might" } };
    expect(summarizeSeries(analyzeSeries(data, result([])), options)).toContain("Erzwungene Äste (GreedyBots): brann:might.");
  });

  it("B2b2, R-7.7: erzwungene Astwahl – gleicher Seed + erzwungener Ast reproduzierbar, der Anführer spielt in jeder Partie den erzwungenen Ast", () => {
    // „Wucht“ wählt der Bot von sich aus selten (Bericht, Nachtrag B2b1); erzwungen muss Brann ihn in jeder Partie haben.
    const forcedBranches = { brann: "might", morgra: "soulbond" };
    let chosen = 0;
    for (let game = 0; game < 8; game++) {
      const seed = 100 + game;
      const leaders = leadersForGame(data, { kind: "permutations" }, game, seed);
      const state = playBotGame(data, { seed, leaders, bots: leaders.map((_, p) => createBot("greedy", botSeed(seed, p), forcedBranches)) });
      state.players.forEach((p, seat) => {
        const forced = forcedBranches[leaders[seat] as keyof typeof forcedBranches];
        if (forced === undefined || p.leader.branchId === null) return;
        chosen++;
        expect(p.leader.branchId).toBe(forced);
      });
    }
    expect(chosen).toBeGreaterThanOrEqual(8);

    const forced = { gamesPerSetup: 1, seed: 11, bots: ["greedy" as const], forcedBranches: { brann: "might" } };
    const first = runSeries(data, forced);
    expect(first.failures).toEqual([]);
    expect(runSeries(data, forced)).toEqual(first);
    // Die Vorgabe wirkt: ohne sie verläuft die Reihe anders.
    expect(runSeries(data, { ...forced, forcedBranches: {} }).rows).not.toEqual(first.rows);
  });

  it("B-3: Wilson-Bereich enthält die Quote und wird mit mehr Partien enger", () => {
    const small = wilson(25, 100);
    const large = wilson(250, 1000);
    expect(small && small.low < 0.25 && small.high > 0.25).toBe(true);
    expect(large && small && large.high - large.low < small.high - small.low).toBe(true);
    expect(wilson(0, 0)).toBeNull();
  });
});
