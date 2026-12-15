/**
 * Simulationsreihe (B1a): spielt alle Sitzordnungen der Anführer gleich oft mit GreedyBots und wertet die
 * Kennzahlen für B1/B2 aus (B-3 „Partie-Simulationen“): Siegquote je Anführer, Siegart, Rundenzahl,
 * meistgekaufte Karten, Kaufquote je Karte, dazu Sitzordnungen und Sitzplätze.
 * Rein und deterministisch; Ein-/Ausgabe nur in `seriesCli.ts`.
 */
import type { GameData } from "@game/engine";
import { type BotKind, leaderPermutations, parseForcedBranches, runSimulation, type SimResult, type SimRow } from "./sim";
import { type DataVariant, parseBreakthroughFactor, parseCardOverrides, parseConfigOverrides } from "./variant";

/** Ziele aus `docs/spec/balancing.md` B-3 (Partie-Simulationen). */
export const SERIES_TARGETS = {
  /** Kein Anführer über 35 % Siegquote in 4er-Partien. */
  leaderMaxWinRate: 0.35,
  /** Keine Siegart unter 10 % Anteil – gilt nur für die Siegarten in `VICTORY_KINDS_WITH_TARGET` (F73). */
  victoryMinShare: 0.1,
  /** Partien im Mittel 15 bis 20 Runden. */
  roundsMin: 15,
  roundsMax: 20,
} as const;

export interface SeriesOptions {
  /** Partien je Sitzordnung; Gesamtzahl = Sitzordnungen × diese Zahl. */
  gamesPerSetup: number;
  /** Seed der ersten Partie; Partie g hat den Seed `seed + g`. */
  seed: number;
  bots: BotKind[];
  /** B2b2: erzwungene Astwahl der GreedyBots, Anführer-Id → Ast-Id; fehlt = normale Astwahl. */
  forcedBranches?: Readonly<Record<string, string>>;
}

export const DEFAULT_SERIES_OPTIONS: SeriesOptions = { gamesPerSetup: 2000, seed: 1, bots: ["greedy"] };

/** Anzahl der Sitzordnungen (bei 4 Anführern und 4 Spielern 24). */
export function setupCount(data: GameData): number {
  return leaderPermutations([...data.leaders.keys()], data.config.players).length;
}

/** Spielt die Reihe: jede Sitzordnung genau `gamesPerSetup`-mal (Partie g → Sitzordnung g mod Anzahl). */
export function runSeries(data: GameData, options: SeriesOptions, onGame?: (done: number, total: number) => void): SimResult {
  if (!Number.isInteger(options.gamesPerSetup) || options.gamesPerSetup < 1) {
    throw new RangeError(`--games-per-setup muss eine positive ganze Zahl sein, erhalten: ${options.gamesPerSetup}`);
  }
  const games = setupCount(data) * options.gamesPerSetup;
  return runSimulation(data, { games, seed: options.seed, bots: options.bots, rotateBots: true, leaders: { kind: "permutations" }, forcedBranches: options.forcedBranches ?? {} }, onGame);
}

/** Siegart nach B-3: Leben (letzter Spieler oder alle gleichzeitig ausgeschieden), Macht, Rundenlimit. */
export type VictoryKind = "life" | "power" | "roundLimit";
export const VICTORY_KINDS: readonly VictoryKind[] = ["life", "power", "roundLimit"];
/**
 * Siegarten mit Mindestanteil nach B-3 (F73, Jan 2026-12-15): nur Leben und Macht. Das Rundenlimit wird
 * weiter gezählt und angezeigt, aber nicht bewertet (keine Partie am Rundenlimit ist in Ordnung).
 */
export const VICTORY_KINDS_WITH_TARGET: readonly VictoryKind[] = ["life", "power"];
export const VICTORY_LABELS: Record<VictoryKind, string> = { life: "Leben", power: "Macht", roundLimit: "Rundenlimit" };

export function victoryKind(reason: string): VictoryKind {
  switch (reason) {
    case "lastPlayer":
    case "allEliminated":
      return "life";
    case "power":
      return "power";
    case "roundLimit":
      return "roundLimit";
    default:
      throw new Error(`Unbekannte Siegart: ${reason}`);
  }
}

export type Interval = { low: number; high: number };

/** z-Wert für einen zweiseitigen 95-%-Bereich. */
const Z95 = 1.959964;

/** 95-%-Vertrauensbereich (Wilson) für einen Anteil `successes / n`; `successes` darf gebrochen sein. */
export function wilson(successes: number, n: number): Interval | null {
  if (n <= 0) return null;
  const p = successes / n;
  const z2 = Z95 * Z95;
  const center = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z95 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { low: Math.max(0, center - half), high: Math.min(1, center + half) };
}

export type TargetVerdict = "im Ziel" | "unsicher" | "verfehlt" | "ohne Ziel";

/** „verfehlt“ nur, wenn der ganze Bereich auf der falschen Seite liegt; „im Ziel“ nur ganz auf der richtigen. */
function verdictBelow(ci: Interval | null, max: number): TargetVerdict {
  if (ci === null) return "unsicher";
  if (ci.low > max) return "verfehlt";
  return ci.high <= max ? "im Ziel" : "unsicher";
}

function verdictAbove(ci: Interval | null, min: number): TargetVerdict {
  if (ci === null) return "unsicher";
  if (ci.high < min) return "verfehlt";
  return ci.low >= min ? "im Ziel" : "unsicher";
}

export interface LeaderStat {
  id: string;
  name: string;
  seats: number;
  /** Siege; geteilte Siege zählen anteilig (1/Anzahl Sieger), damit die Quoten zusammen 100 % ergeben. */
  wins: number;
  /** Partien mit geteiltem Platz 1 (alle gleichzeitig ausgeschieden), an denen der Anführer beteiligt war. */
  sharedWins: number;
  winRate: number;
  ci: Interval | null;
  avgPlacement: number;
  /** Anteil der Partien, in denen der Anführer ausgeschieden ist. */
  eliminatedRate: number;
  /** Siege nach Siegart (anteilig). */
  winsByKind: Record<VictoryKind, number>;
  verdict: TargetVerdict;
}

export interface VictoryStat {
  kind: VictoryKind;
  games: number;
  share: number;
  ci: Interval | null;
  verdict: TargetVerdict;
}

export interface RoundStat {
  mean: number;
  median: number;
  min: number;
  max: number;
  /** Runden → Anzahl Partien, aufsteigend. */
  histogram: [number, number][];
  verdict: "im Ziel" | "zu kurz" | "zu lang";
}

export interface CardStat {
  id: string;
  name: string;
  cost: number;
  buys: number;
  /** Käufe je Partie und Spieler. */
  buysPerPlayerGame: number;
  /** Kaufquote: Anteil der Spieler-Partien, in denen die Karte mindestens einmal gekauft wurde. */
  buyRate: number;
  /** Kaufquote nur bei Siegern (Platz 1). */
  winnerBuyRate: number;
}

export interface SeatStat {
  seat: number;
  seats: number;
  wins: number;
  winRate: number;
}

export interface SetupStat {
  leaders: string[];
  games: number;
  /** Siege je Anführer-ID (anteilig). */
  wins: Record<string, number>;
  meanRounds: number;
}

/**
 * Siegquote eines Anführers nach seinen Nachbarn zu Beginn der Partie (R-2.2, R-2.3): `left` ist der Spieler davor
 * im Ring (gegen ihn kämpft die eigene Zone `left`, in der der Anführer startet, R-4.4), `right` der Spieler danach.
 */
export interface NeighborStat {
  leader: string;
  left: string;
  right: string;
  seats: number;
  /** Siege (anteilig). */
  wins: number;
  winRate: number;
}

/** B2b2b1: wie oft ein Anführer am Partieende welchen Ast hatte und wie oft er damit gewann. */
export interface BranchStat {
  leader: string;
  /** Ast-Kennung; leer = kein Ast gewählt (Stufe 2 nicht erreicht). */
  branch: string;
  name: string;
  seats: number;
  /** Anteil an allen Plätzen dieses Anführers. */
  share: number;
  wins: number;
  winRate: number;
}

export interface SeriesReport {
  games: number;
  failures: number;
  players: number;
  leaders: LeaderStat[];
  victories: VictoryStat[];
  rounds: RoundStat;
  /** Nach Käufen absteigend (meistgekauft zuerst), bei Gleichstand Datenreihenfolge. */
  cards: CardStat[];
  seats: SeatStat[];
  setups: SetupStat[];
  /** Nach Anführer, linkem und rechtem Nachbarn sortiert (B1b). */
  neighbors: NeighborStat[];
  /** Je Anführer in Datenreihenfolge seiner Äste, danach „kein Ast“ (nur wenn vorgekommen). */
  branches: BranchStat[];
  /** Alle Ziele aus B-3 sicher erreicht. */
  targetsMet: boolean;
}

function groupByGame(rows: readonly SimRow[]): SimRow[][] {
  const games = new Map<number, SimRow[]>();
  for (const r of rows) {
    const list = games.get(r.game);
    if (list) list.push(r);
    else games.set(r.game, [r]);
  }
  return [...games.values()];
}

function zeroKinds(): Record<VictoryKind, number> {
  return { life: 0, power: 0, roundLimit: 0 };
}

export function analyzeSeries(data: GameData, result: SimResult): SeriesReport {
  const games = groupByGame(result.rows);
  const gameCount = games.length;
  const players = data.config.players;

  const leaderAcc = new Map<string, { seats: number; wins: number; shared: number; placement: number; eliminated: number; byKind: Record<VictoryKind, number> }>();
  for (const id of data.leaders.keys()) leaderAcc.set(id, { seats: 0, wins: 0, shared: 0, placement: 0, eliminated: 0, byKind: zeroKinds() });
  const kindCount = zeroKinds();
  const rounds: number[] = [];
  const seatAcc = Array.from({ length: players }, () => ({ seats: 0, wins: 0 }));
  const setupAcc = new Map<string, SetupStat & { roundSum: number }>();
  const neighborAcc = new Map<string, NeighborStat>();
  const cardAcc = new Map(result.buyColumns.map((id) => [id, { buys: 0, bought: 0, winnerBought: 0 }]));
  const branchAcc = new Map<string, { seats: number; wins: number }>();
  let winnerRows = 0;

  for (const rows of games) {
    const first = rows[0] as SimRow;
    const kind = victoryKind(first.victory);
    kindCount[kind]++;
    rounds.push(first.rounds);
    const winners = rows.filter((r) => r.winner);
    const share = winners.length > 0 ? 1 / winners.length : 0;
    const ordered = [...rows].sort((a, b) => a.player - b.player);
    const key = ordered.map((r) => r.leader).join(",");
    const setup = setupAcc.get(key) ?? { leaders: ordered.map((r) => r.leader), games: 0, wins: {}, meanRounds: 0, roundSum: 0 };
    setup.games++;
    setup.roundSum += first.rounds;
    setupAcc.set(key, setup);
    for (const r of ordered) {
      const n = ordered.length;
      const left = (ordered[(r.player - 1 + n) % n] as SimRow).leader;
      const right = (ordered[(r.player + 1) % n] as SimRow).leader;
      const nKey = `${r.leader},${left},${right}`;
      const nb = neighborAcc.get(nKey) ?? { leader: r.leader, left, right, seats: 0, wins: 0, winRate: 0 };
      nb.seats++;
      if (r.winner) nb.wins += share;
      neighborAcc.set(nKey, nb);
    }
    for (const r of rows) {
      const acc = leaderAcc.get(r.leader);
      if (!acc) throw new Error(`Unbekannter Anführer in der Reihe: ${r.leader}`);
      acc.seats++;
      const bKey = `${r.leader}:${r.branch}`;
      const bAcc = branchAcc.get(bKey) ?? { seats: 0, wins: 0 };
      bAcc.seats++;
      if (r.winner) bAcc.wins += share;
      branchAcc.set(bKey, bAcc);
      acc.placement += r.placement;
      if (r.eliminated) acc.eliminated++;
      const seat = seatAcc[r.player];
      if (seat) seat.seats++;
      if (r.winner) {
        acc.wins += share;
        acc.byKind[kind] += share;
        if (winners.length > 1) acc.shared++;
        if (seat) seat.wins += share;
        setup.wins[r.leader] = (setup.wins[r.leader] ?? 0) + share;
        winnerRows++;
      }
      for (const [id, n] of Object.entries(r.buys)) {
        const c = cardAcc.get(id);
        if (!c || n <= 0) continue;
        c.buys += n;
        c.bought++;
        if (r.winner) c.winnerBought++;
      }
    }
  }

  const leaders: LeaderStat[] = [...leaderAcc].map(([id, a]) => {
    const ci = wilson(a.wins, a.seats);
    return {
      id,
      name: data.leaders.get(id)?.name ?? id,
      seats: a.seats,
      wins: a.wins,
      sharedWins: a.shared,
      winRate: a.seats > 0 ? a.wins / a.seats : 0,
      ci,
      avgPlacement: a.seats > 0 ? a.placement / a.seats : 0,
      eliminatedRate: a.seats > 0 ? a.eliminated / a.seats : 0,
      winsByKind: a.byKind,
      verdict: verdictBelow(ci, SERIES_TARGETS.leaderMaxWinRate),
    };
  });

  const victories: VictoryStat[] = VICTORY_KINDS.map((kind) => {
    const ci = wilson(kindCount[kind], gameCount);
    return { kind, games: kindCount[kind], share: gameCount > 0 ? kindCount[kind] / gameCount : 0, ci, verdict: VICTORY_KINDS_WITH_TARGET.includes(kind) ? verdictAbove(ci, SERIES_TARGETS.victoryMinShare) : "ohne Ziel" };
  });

  const sorted = [...rounds].sort((a, b) => a - b);
  const mean = gameCount > 0 ? rounds.reduce((a, b) => a + b, 0) / gameCount : 0;
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length === 0 ? 0 : sorted.length % 2 === 1 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
  const histogram = new Map<number, number>();
  for (const r of sorted) histogram.set(r, (histogram.get(r) ?? 0) + 1);
  const roundStat: RoundStat = {
    mean,
    median,
    min: sorted[0] ?? 0,
    max: sorted[sorted.length - 1] ?? 0,
    histogram: [...histogram],
    verdict: mean < SERIES_TARGETS.roundsMin ? "zu kurz" : mean > SERIES_TARGETS.roundsMax ? "zu lang" : "im Ziel",
  };

  const playerGames = gameCount * players;
  const cards: CardStat[] = result.buyColumns
    .map((id) => {
      const c = cardAcc.get(id) ?? { buys: 0, bought: 0, winnerBought: 0 };
      const card = data.cards.get(id);
      return {
        id,
        name: card?.name ?? id,
        cost: card?.cost ?? 0,
        buys: c.buys,
        buysPerPlayerGame: playerGames > 0 ? c.buys / playerGames : 0,
        buyRate: playerGames > 0 ? c.bought / playerGames : 0,
        winnerBuyRate: winnerRows > 0 ? c.winnerBought / winnerRows : 0,
      };
    })
    .map((c, index) => ({ c, index }))
    .sort((a, b) => b.c.buys - a.c.buys || a.index - b.index)
    .map(({ c }) => c);

  const seats: SeatStat[] = seatAcc.map((s, seat) => ({ seat, seats: s.seats, wins: s.wins, winRate: s.seats > 0 ? s.wins / s.seats : 0 }));
  const setups: SetupStat[] = [...setupAcc.values()]
    .map(({ roundSum, ...s }) => ({ ...s, meanRounds: s.games > 0 ? roundSum / s.games : 0 }))
    .sort((a, b) => a.leaders.join(",").localeCompare(b.leaders.join(",")));

  const neighbors: NeighborStat[] = [...neighborAcc.values()]
    .map((nb) => ({ ...nb, winRate: nb.seats > 0 ? nb.wins / nb.seats : 0 }))
    .sort((a, b) => a.leader.localeCompare(b.leader) || a.left.localeCompare(b.left) || a.right.localeCompare(b.right));

  const branches: BranchStat[] = [];
  for (const [id, leader] of data.leaders) {
    const seatsOf = leaderAcc.get(id)?.seats ?? 0;
    const entries: [string, string][] = [...leader.active.branches.map((b): [string, string] => [b.id, b.name])];
    if (branchAcc.has(`${id}:`)) entries.push(["", "kein Ast"]);
    for (const [branch, name] of entries) {
      const b = branchAcc.get(`${id}:${branch}`) ?? { seats: 0, wins: 0 };
      branches.push({ leader: id, branch, name, seats: b.seats, share: seatsOf > 0 ? b.seats / seatsOf : 0, wins: b.wins, winRate: b.seats > 0 ? b.wins / b.seats : 0 });
    }
  }

  const targetsMet =
    gameCount > 0 && leaders.every((l) => l.verdict === "im Ziel") && victories.every((v) => v.verdict === "im Ziel" || v.verdict === "ohne Ziel") && roundStat.verdict === "im Ziel";

  return { games: gameCount, failures: result.failures.length, players, leaders, victories, rounds: roundStat, cards, seats, setups, neighbors, branches, targetsMet };
}

// ---------- Ausgabe ----------

function pct(x: number): string {
  return (x * 100).toFixed(1);
}

function ciCsv(ci: Interval | null): [string, string] {
  return ci === null ? ["", ""] : [pct(ci.low), pct(ci.high)];
}

function ciText(ci: Interval | null): string {
  return ci === null ? "–" : `${pct(ci.low)}–${pct(ci.high)} %`;
}

function csv(rows: (string | number)[][]): string {
  return `${rows.map((r) => r.map((v) => (/[",\n\r]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))).join(",")).join("\n")}\n`;
}

export function leadersCsv(report: SeriesReport): string {
  return csv([
    ["leader", "name", "seats", "wins", "win_rate_pct", "ci95_low_pct", "ci95_high_pct", "shared_wins", "wins_life", "wins_power", "wins_round_limit", "avg_placement", "eliminated_pct", "verdict"],
    ...report.leaders.map((l) => [
      l.id,
      l.name,
      l.seats,
      l.wins.toFixed(2),
      pct(l.winRate),
      ...ciCsv(l.ci),
      l.sharedWins,
      l.winsByKind.life.toFixed(2),
      l.winsByKind.power.toFixed(2),
      l.winsByKind.roundLimit.toFixed(2),
      l.avgPlacement.toFixed(3),
      pct(l.eliminatedRate),
      l.verdict,
    ]),
  ]);
}

export function victoriesCsv(report: SeriesReport): string {
  return csv([
    ["kind", "label", "games", "share_pct", "ci95_low_pct", "ci95_high_pct", "verdict"],
    ...report.victories.map((v) => [v.kind, VICTORY_LABELS[v.kind], v.games, pct(v.share), ...ciCsv(v.ci), v.verdict]),
  ]);
}

export function roundsCsv(report: SeriesReport): string {
  return csv([["rounds", "games", "share_pct"], ...report.rounds.histogram.map(([r, n]) => [r, n, pct(report.games > 0 ? n / report.games : 0)])]);
}

export function cardsCsv(report: SeriesReport): string {
  return csv([
    ["rank", "card", "name", "cost", "buys", "buys_per_player_game", "buy_rate_pct", "winner_buy_rate_pct"],
    ...report.cards.map((c, i) => [i + 1, c.id, c.name, c.cost, c.buys, c.buysPerPlayerGame.toFixed(3), pct(c.buyRate), pct(c.winnerBuyRate)]),
  ]);
}

export function seatsCsv(report: SeriesReport): string {
  return csv([["seat", "seats", "wins", "win_rate_pct"], ...report.seats.map((s) => [s.seat, s.seats, s.wins.toFixed(2), pct(s.winRate)])]);
}

export function setupsCsv(report: SeriesReport, leaderIds: readonly string[]): string {
  return csv([
    ["setup", "games", "mean_rounds", ...leaderIds.map((id) => `win_pct_${id}`)],
    ...report.setups.map((s) => [s.leaders.join(" "), s.games, s.meanRounds.toFixed(2), ...leaderIds.map((id) => pct(s.games > 0 ? (s.wins[id] ?? 0) / s.games : 0))]),
  ]);
}

export function neighborsCsv(report: SeriesReport): string {
  return csv([
    ["leader", "left_neighbor", "right_neighbor", "seats", "wins", "win_rate_pct"],
    ...report.neighbors.map((n) => [n.leader, n.left, n.right, n.seats, n.wins.toFixed(2), pct(n.winRate)]),
  ]);
}

export function branchesCsv(report: SeriesReport): string {
  return csv([
    ["leader", "branch", "name", "seats", "share_pct", "wins", "win_rate_pct"],
    ...report.branches.map((b) => [b.leader, b.branch, b.name, b.seats, pct(b.share), b.wins.toFixed(2), pct(b.winRate)]),
  ]);
}

/** Zusammenfassung als Markdown (für die Konsole und zum Einfügen in Berichte). */
export function summarizeSeries(report: SeriesReport, options: SeriesOptions, topCards = 10): string {
  const out: string[] = [];
  const t = SERIES_TARGETS;
  out.push(
    `Simulationsreihe: ${report.games} Partien (${report.setups.length} Sitzordnungen × ${options.gamesPerSetup}), Bots ${options.bots.join(",")}, Seeds ${options.seed}–${options.seed + report.games + report.failures - 1}, ${report.failures} mit Fehler.`,
  );
  const forced = Object.entries(options.forcedBranches ?? {});
  if (forced.length > 0) out.push(`Erzwungene Äste (GreedyBots): ${forced.map(([l, b]) => `${l}:${b}`).join(", ")}.`);
  out.push("Geteilte Siege zählen anteilig. 95-%-Bereich nach Wilson; „unsicher“ = der Bereich reicht über die Zielgrenze.");
  out.push("");
  out.push(`| Anführer | Siegquote | 95-%-Bereich | Ø Platz | ausgeschieden | Siege Leben/Macht/Limit | Bewertung (≤ ${pct(t.leaderMaxWinRate)} %) |`);
  out.push("| --- | ---: | ---: | ---: | ---: | ---: | --- |");
  for (const l of report.leaders) {
    out.push(
      `| ${l.name} | ${pct(l.winRate)} % | ${ciText(l.ci)} | ${l.avgPlacement.toFixed(2)} | ${pct(l.eliminatedRate)} % | ${l.winsByKind.life.toFixed(0)}/${l.winsByKind.power.toFixed(0)}/${l.winsByKind.roundLimit.toFixed(0)} | ${l.verdict} |`,
    );
  }
  out.push("");
  out.push(`| Siegart | Partien | Anteil | 95-%-Bereich | Bewertung (≥ ${pct(t.victoryMinShare)} %, nur ${VICTORY_KINDS_WITH_TARGET.map((k) => VICTORY_LABELS[k]).join(" und ")}) |`);
  out.push("| --- | ---: | ---: | ---: | --- |");
  for (const v of report.victories) out.push(`| ${VICTORY_LABELS[v.kind]} | ${v.games} | ${pct(v.share)} % | ${ciText(v.ci)} | ${v.verdict} |`);
  out.push("");
  const r = report.rounds;
  out.push(`Runden: Schnitt ${r.mean.toFixed(1)}, Median ${r.median}, min ${r.min}, max ${r.max} – ${r.verdict} (Ziel ${t.roundsMin}–${t.roundsMax}).`);
  out.push(`Verteilung: ${r.histogram.map(([n, c]) => `${n}: ${c}`).join(", ")}`);
  out.push("");
  out.push(`Sitzplätze (Siegquote): ${report.seats.map((s) => `Sitz ${s.seat} ${pct(s.winRate)} %`).join(", ")}`);
  out.push("");
  const leaderName = (id: string): string => report.leaders.find((l) => l.id === id)?.name ?? id;
  out.push("Nachbarn (Siegquote je Anführer nach linkem/rechtem Nachbarn; der Anführer startet in der Front zum linken Nachbarn):");
  out.push("");
  out.push("| Anführer | links | rechts | Plätze | Siegquote |");
  out.push("| --- | --- | --- | ---: | ---: |");
  for (const n of report.neighbors) out.push(`| ${leaderName(n.leader)} | ${leaderName(n.left)} | ${leaderName(n.right)} | ${n.seats} | ${pct(n.winRate)} % |`);
  out.push("");
  out.push("Gewählte Äste (Stand am Partieende; Siegquote mit diesem Ast ist keine Ast-Stärke, weil der Bot je nach Lage wählt – dafür `--branch`):");
  out.push("");
  out.push("| Anführer | Ast | Anteil | Siegquote mit Ast |");
  out.push("| --- | --- | ---: | ---: |");
  for (const b of report.branches) out.push(`| ${leaderName(b.leader)} | ${b.name} | ${pct(b.share)} % | ${b.seats > 0 ? `${pct(b.winRate)} %` : "–"} |`);
  out.push("");
  out.push(`Meistgekaufte Karten (Top ${Math.min(topCards, report.cards.length)}; Kaufquote = Anteil der Spieler-Partien mit mindestens einem Kauf):`);
  out.push("");
  out.push("| # | Karte | Kosten | Käufe je Spieler-Partie | Kaufquote | Kaufquote Sieger |");
  out.push("| ---: | --- | ---: | ---: | ---: | ---: |");
  report.cards.slice(0, topCards).forEach((c, i) => {
    out.push(`| ${i + 1} | ${c.name} | ${c.cost} | ${c.buysPerPlayerGame.toFixed(2)} | ${pct(c.buyRate)} % | ${pct(c.winnerBuyRate)} % |`);
  });
  const never = report.cards.filter((c) => c.buys === 0);
  if (never.length > 0) out.push(`\nNie gekauft: ${never.map((c) => c.name).join(", ")}`);
  out.push("");
  out.push(`Ziele B-3 (Partie-Simulationen): ${report.targetsMet ? "ERREICHT" : "NICHT ERREICHT"}`);
  return out.join("\n");
}

export interface SeriesCliOptions extends SeriesOptions {
  out: string | null;
  /** B2c1: Messvariante (nur im Speicher, `--set`, `--breakthrough-factor`). */
  variant: DataVariant;
}

/**
 * Befehlszeile: `--games-per-setup N --seed S --bots greedy[,…] --branch anfuehrer:ast[,…] --out ORDNER`,
 * dazu Messvarianten (B2c1) `--set pfad=wert[,…]` und `--breakthrough-factor f` sowie (B2c2) `--card id.pfad=wert[,…]`.
 */
export function parseSeriesArgs(args: readonly string[]): SeriesCliOptions {
  const options: SeriesCliOptions = {
    ...DEFAULT_SERIES_OPTIONS,
    bots: [...DEFAULT_SERIES_OPTIONS.bots],
    out: null,
    variant: { config: {}, breakthroughFactor: null },
  };
  const value = (i: number, flag: string): string => {
    const v = args[i + 1];
    if (v === undefined || v.startsWith("--")) throw new Error(`${flag} braucht einen Wert`);
    return v;
  };
  const positive = (text: string, flag: string): number => {
    if (!/^\d+$/.test(text) || Number(text) < 1) throw new Error(`${flag} braucht eine ganze Zahl ≥ 1, erhalten: ${text}`);
    return Number(text);
  };
  for (let i = 0; i < args.length; i++) {
    const flag = args[i] as string;
    switch (flag) {
      case "--games-per-setup":
        options.gamesPerSetup = positive(value(i, flag), flag);
        i++;
        break;
      case "--seed": {
        const text = value(i, flag);
        if (!/^\d+$/.test(text)) throw new Error(`${flag} braucht eine ganze Zahl ≥ 0, erhalten: ${text}`);
        options.seed = Number(text);
        i++;
        break;
      }
      case "--bots": {
        const kinds = value(i, flag).split(",").map((s) => s.trim());
        for (const k of kinds) if (k !== "greedy" && k !== "random") throw new Error(`Unbekannter Bot: ${k} (erlaubt: greedy, random)`);
        options.bots = kinds as BotKind[];
        i++;
        break;
      }
      case "--branch":
        options.forcedBranches = parseForcedBranches(value(i, flag), { ...(options.forcedBranches ?? {}) });
        i++;
        break;
      case "--set":
        options.variant = { ...options.variant, config: parseConfigOverrides(value(i, flag), { ...options.variant.config }) };
        i++;
        break;
      case "--card":
        options.variant = { ...options.variant, cards: parseCardOverrides(value(i, flag), { ...(options.variant.cards ?? {}) }) };
        i++;
        break;
      case "--breakthrough-factor":
        options.variant = { ...options.variant, breakthroughFactor: parseBreakthroughFactor(value(i, flag)) };
        i++;
        break;
      case "--out":
        options.out = value(i, flag);
        i++;
        break;
      default:
        throw new Error(`Unbekannte Option: ${flag}`);
    }
  }
  return options;
}
