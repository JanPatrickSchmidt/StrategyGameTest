/**
 * Kennzahlen je Weltereignis und Abnahme W1 „kein Ereignis dominiert“ (W1e, Spec `erweiterungen.md` W-2:
 * „Kein Ereignis darf allein eine Partie entscheiden“). Grundlage ist eine Simulation mit `--world-events`.
 *
 * Gemessen wird je Ereignis:
 * - Aufdecken: in wie vielen Runden (über alle Partien) das Ereignis galt.
 * - Partieenden: wie viele Partien in einer Runde mit dem Ereignis endeten, und die Endquote je Aufdecken im
 *   Verhältnis zur Endquote aller Runden („Endverhältnis“; 1,0 = das Ereignis beendet Partien so oft wie jede
 *   andere Runde). Ein Ereignis, das Partien überproportional beendet, entscheidet sie.
 * - Siegart und Schnitt Runden der Partien, die unter dem Ereignis enden.
 * - Siegquote je Anführer in diesen Partien, verglichen mit seiner Siegquote über alle Partien. Ein Ereignis,
 *   das einen Anführer deutlich bevorzugt, verschiebt das Gleichgewicht.
 *
 * Die Zielwerte sind ein Vorschlag der Agenten (Frage F97). Rein: Ausgabe in `cli.ts`.
 */
import type { GameData } from "@game/engine";
import type { SimResult } from "./sim";

export interface WorldEventTargets {
  /** Höchstes Endverhältnis (Endquote des Ereignisses / Endquote aller Runden). */
  maxEndRatio: number;
  /** Höchste Abweichung der Siegquote eines Anführers in Partien, die unter dem Ereignis enden (Anteil, 0,15 = 15 Punkte). */
  maxLeaderDeviation: number;
  /** Mindestzahl Partieenden bzw. Plätze, ab der ein Wert bewertet wird; darunter „unsicher“. */
  minSample: number;
}

/** W1e: Zielwerte für „kein Ereignis dominiert“ (Vorschlag, F97). */
export const WORLD_EVENT_TARGETS: WorldEventTargets = { maxEndRatio: 1.5, maxLeaderDeviation: 0.15, minSample: 30 };

export interface WorldEventLeaderStat {
  leader: string;
  /** Plätze des Anführers in Partien, die unter dem Ereignis enden. */
  seats: number;
  wins: number;
  /** Siegquote in diesen Partien (0–1). */
  winRate: number;
  /** Siegquote des Anführers über alle Partien (0–1). */
  overallWinRate: number;
}

export interface WorldEventStat {
  eventId: string;
  name: string;
  reveals: number;
  endings: number;
  /** Partieenden je Aufdecken (0–1). */
  endRate: number;
  /** Endquote / Endquote aller Runden; 0 ohne Aufdecken. */
  endRatio: number;
  /** Schnitt Runden der Partien, die unter dem Ereignis enden (0 ohne solche Partien). */
  averageRounds: number;
  /** Siegart → Anzahl Partien, die unter dem Ereignis enden. */
  victories: Record<string, number>;
  leaders: WorldEventLeaderStat[];
}

export interface WorldEventStats {
  games: number;
  totalReveals: number;
  /** Partieenden je Runde über alle Runden (Partien / Runden). */
  overallEndRate: number;
  events: WorldEventStat[];
}

/** W1e: Kennzahlen je Ereignis aus einer Simulation mit eingeschalteten Weltereignissen (Reihenfolge wie `events.json`). */
export function worldEventStats(data: GameData, result: SimResult): WorldEventStats {
  const overall = new Map<string, { seats: number; wins: number }>();
  for (const r of result.rows) {
    const s = overall.get(r.leader) ?? { seats: 0, wins: 0 };
    s.seats++;
    if (r.winner) s.wins++;
    overall.set(r.leader, s);
  }
  const rowsByGame = new Map<number, typeof result.rows>();
  for (const r of result.rows) rowsByGame.set(r.game, [...(rowsByGame.get(r.game) ?? []), r]);

  const reveals = new Map<string, number>();
  interface Ending {
    count: number;
    rounds: number;
    victories: Record<string, number>;
    leaders: Map<string, { seats: number; wins: number }>;
  }
  const endings = new Map<string, Ending>();
  let totalReveals = 0;
  for (const g of result.games) {
    const sequence = g.worldEvents ?? [];
    for (const id of sequence) reveals.set(id, (reveals.get(id) ?? 0) + 1);
    totalReveals += sequence.length;
    const last = sequence[sequence.length - 1];
    if (last === undefined) continue;
    const e: Ending = endings.get(last) ?? { count: 0, rounds: 0, victories: {}, leaders: new Map() };
    e.count++;
    e.rounds += g.rounds;
    e.victories[g.victory] = (e.victories[g.victory] ?? 0) + 1;
    for (const r of rowsByGame.get(g.game) ?? []) {
      const l = e.leaders.get(r.leader) ?? { seats: 0, wins: 0 };
      l.seats++;
      if (r.winner) l.wins++;
      e.leaders.set(r.leader, l);
    }
    endings.set(last, e);
  }
  const endedGames = [...endings.values()].reduce((sum, e) => sum + e.count, 0);
  const overallEndRate = totalReveals === 0 ? 0 : endedGames / totalReveals;
  const leaderIds = [...data.leaders.keys()].filter((id) => overall.has(id));
  const events = [...data.events.values()].map((event): WorldEventStat => {
    const n = reveals.get(event.id) ?? 0;
    const e = endings.get(event.id);
    const count = e?.count ?? 0;
    const endRate = n === 0 ? 0 : count / n;
    return {
      eventId: event.id,
      name: event.name,
      reveals: n,
      endings: count,
      endRate,
      endRatio: overallEndRate === 0 ? 0 : endRate / overallEndRate,
      averageRounds: count === 0 ? 0 : (e?.rounds ?? 0) / count,
      victories: { ...(e?.victories ?? {}) },
      leaders: leaderIds.map((leader) => {
        const l = e?.leaders.get(leader) ?? { seats: 0, wins: 0 };
        const o = overall.get(leader) ?? { seats: 0, wins: 0 };
        return { leader, seats: l.seats, wins: l.wins, winRate: l.seats === 0 ? 0 : l.wins / l.seats, overallWinRate: o.seats === 0 ? 0 : o.wins / o.seats };
      }),
    };
  });
  return { games: result.games.length, totalReveals, overallEndRate, events };
}

export interface WorldEventFinding {
  eventId: string;
  /** `fail` = Ziel verfehlt, `uncertain` = zu wenige Daten für eine Bewertung. */
  kind: "fail" | "uncertain";
  message: string;
}

export interface WorldEventAcceptance {
  passed: boolean;
  findings: WorldEventFinding[];
}

function pct(x: number): string {
  return `${(100 * x).toFixed(1)} %`;
}

/**
 * W1e: Abnahme „kein Ereignis dominiert“ (W-2). Nicht bestanden, wenn ein Ereignis nie aufgedeckt wird, sein
 * Endverhältnis über `maxEndRatio` liegt oder ein Anführer in Partien, die unter ihm enden, um mehr als
 * `maxLeaderDeviation` von seiner Siegquote abweicht. Zu kleine Stichproben sind „unsicher“ (kein Fehlschlag).
 */
export function checkWorldEventDominance(stats: WorldEventStats, targets: WorldEventTargets = WORLD_EVENT_TARGETS): WorldEventAcceptance {
  const findings: WorldEventFinding[] = [];
  if (stats.totalReveals === 0) findings.push({ eventId: "-", kind: "fail", message: "keine Weltereignisse aufgedeckt (Schalter --world-events an?)" });
  for (const e of stats.events) {
    if (e.reveals === 0) {
      findings.push({ eventId: e.eventId, kind: "fail", message: `${e.name}: nie aufgedeckt` });
      continue;
    }
    if (e.endings < targets.minSample) {
      findings.push({ eventId: e.eventId, kind: "uncertain", message: `${e.name}: nur ${e.endings} Partieenden (mindestens ${targets.minSample} für eine Bewertung)` });
      continue;
    }
    if (e.endRatio > targets.maxEndRatio) {
      findings.push({ eventId: e.eventId, kind: "fail", message: `${e.name}: beendet Partien zu oft (Endverhältnis ${e.endRatio.toFixed(2)}, höchstens ${targets.maxEndRatio.toFixed(2)})` });
    }
    for (const l of e.leaders) {
      if (l.seats < targets.minSample) continue;
      const deviation = l.winRate - l.overallWinRate;
      if (Math.abs(deviation) > targets.maxLeaderDeviation) {
        findings.push({
          eventId: e.eventId,
          kind: "fail",
          message: `${e.name}: ${l.leader} gewinnt ${pct(l.winRate)} der Partien, die unter dem Ereignis enden, sonst ${pct(l.overallWinRate)} (Abweichung ${deviation > 0 ? "+" : ""}${(100 * deviation).toFixed(1)} Punkte, höchstens ${(100 * targets.maxLeaderDeviation).toFixed(0)})`,
        });
      }
    }
  }
  return { passed: !findings.some((f) => f.kind === "fail"), findings };
}

/** W1e: Tabelle je Ereignis für die Konsole (und `abnahme.md`). */
export function formatWorldEventStats(stats: WorldEventStats, acceptance: WorldEventAcceptance, targets: WorldEventTargets = WORLD_EVENT_TARGETS): string {
  const leaders = stats.events[0]?.leaders.map((l) => l.leader) ?? [];
  const lines = [
    `Weltereignisse: ${stats.totalReveals} Runden mit Ereignis in ${stats.games} Partien, Endquote aller Runden ${pct(stats.overallEndRate)}`,
    `| Ereignis | Aufgedeckt | Partieenden | Endverhältnis | Schnitt Runden | Siegarten | ${leaders.map((l) => `${l} (sonst)`).join(" | ")} |`,
    `| --- | ---: | ---: | ---: | ---: | --- | ${leaders.map(() => "---:").join(" | ")} |`,
  ];
  for (const e of stats.events) {
    const victories = Object.entries(e.victories).sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k} ${n}`).join(", ") || "–";
    const perLeader = e.leaders.map((l) => (l.seats === 0 ? "–" : `${pct(l.winRate)} (${pct(l.overallWinRate)})`));
    lines.push(`| ${e.name} | ${e.reveals} | ${e.endings} | ${e.endRatio.toFixed(2)} | ${e.averageRounds.toFixed(1)} | ${victories} | ${perLeader.join(" | ")} |`);
  }
  lines.push(
    `Abnahme W1 „kein Ereignis dominiert“: ${acceptance.passed ? "BESTANDEN" : "NICHT BESTANDEN"} (Endverhältnis höchstens ${targets.maxEndRatio.toFixed(2)}, Anführer höchstens ±${(100 * targets.maxLeaderDeviation).toFixed(0)} Punkte, ab ${targets.minSample} Partien bewertet)`,
  );
  for (const f of acceptance.findings) lines.push(`  ${f.kind === "fail" ? "NICHT IM ZIEL" : "unsicher"}: ${f.message}`);
  return lines.join("\n");
}

/** W1e: CSV je Ereignis (eine Zeile je Ereignis und Anführer). */
export function worldEventCsv(stats: WorldEventStats): string {
  const lines = ["event,name,reveals,endings,end_rate,end_ratio,average_rounds,victories,leader,leader_seats,leader_wins,leader_win_rate,leader_overall_win_rate"];
  const q = (text: string): string => (/[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
  for (const e of stats.events) {
    const victories = Object.entries(e.victories).sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k}:${n}`).join(" ");
    for (const l of e.leaders) {
      lines.push([e.eventId, q(e.name), e.reveals, e.endings, e.endRate.toFixed(4), e.endRatio.toFixed(4), e.averageRounds.toFixed(2), q(victories), l.leader, l.seats, l.wins, l.winRate.toFixed(4), l.overallWinRate.toFixed(4)].join(","));
    }
  }
  return `${lines.join("\n")}\n`;
}
