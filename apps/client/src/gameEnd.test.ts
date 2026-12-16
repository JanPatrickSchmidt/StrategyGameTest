import { describe, expect, it } from "vitest";
import { advance, createGame, defaultLeaders, loadGameData, playerView, submitPlanning, type PlayerView } from "@game/engine";
import { GameSession, HUMAN } from "./session";
import { eliminationRounds, type GameEndSummary, gameEndMessage, gameEndSummary, headlineText, outcomeText, placementText, resultReveal } from "./gameEnd";

const data = loadGameData();

const finishedCache = new Map<number, GameSession>();

function finished(seed: number): GameSession {
  const cached = finishedCache.get(seed);
  if (cached) return cached;
  const session = new GameSession(data, { seed });
  session.autopilotToEnd();
  finishedCache.set(seed, session);
  return session;
}

/** Seeds, in denen ein Szenario gesucht wird (P21: kein von Hand gewählter Seed, der mit jedem Tuning wandert). */
const SEED_RANGE = { from: 1, to: 60 } as const;

/**
 * Erster Seed im festen Bereich, dessen Partie (Autopilot bis zum Ende) das Szenario zeigt. Schlägt mit klarer
 * Meldung fehl, wenn keiner passt – dann hat das Balancing die Bot-Partien so verändert, dass das Szenario nicht
 * mehr vorkommt, und der Bereich oder das Szenario muss überprüft werden.
 */
function findFinished(scenario: string, matches: (summary: GameEndSummary, session: GameSession) => boolean): { seed: number; session: GameSession; summary: GameEndSummary } {
  for (let seed = SEED_RANGE.from; seed <= SEED_RANGE.to; seed++) {
    const session = finished(seed);
    const summary = gameEndSummary(data, session.view());
    if (summary && matches(summary, session)) return { seed, session, summary };
  }
  throw new Error(`Kein Seed von ${SEED_RANGE.from} bis ${SEED_RANGE.to} zeigt das Szenario: ${scenario}`);
}

const viewerRow = (summary: GameEndSummary) => summary.rows.find((r) => r.isViewer);

describe("C6b: Spielende", () => {
  it("C6b: während der Partie gibt es kein Ergebnis", () => {
    expect(gameEndSummary(data, new GameSession(data, { seed: 1 }).view())).toBeNull();
  });

  it("R-13.3: Machtsieg – Sieger, Siegart und Platzierung aller vier Spieler (gesuchter Seed)", () => {
    const { session, summary } = findFinished(
      "Machtsieg des Menschen ohne geteilte Plätze",
      (s) => s.reason === "power" && s.winners.length === 1 && s.winners[0] === HUMAN && s.rows.every((r) => !r.shared),
    );
    const view = session.view();
    expect(summary.reason).toBe("power");
    expect(summary.winners).toEqual([HUMAN]);
    expect(summary.headline).toBe("Du gewinnst!");
    expect(summary.reasonText).toContain(`${data.config.powerToWin} Machtpunkte`);
    expect(summary.reasonText).toContain("R-13.3");
    expect(summary.rows.map((r) => r.placement)).toEqual([1, 2, 3, 4]);
    expect(summary.rows[0]?.isViewer).toBe(true);
    expect(summary.rows[0]?.power).toBeGreaterThanOrEqual(data.config.powerToWin);
    // Platzierung genau aus der Engine; jeder Spieler kommt einmal vor.
    for (const row of summary.rows) expect(row.placement).toBe(view.players[row.player]?.placement);
    expect(new Set(summary.rows.map((r) => r.player)).size).toBe(4);
    expect(gameEndMessage(summary)).toBe("Die Partie ist beendet: Du gewinnst! Du belegst Platz 1.");
  });

  it("R-13.1: Runde des Ausscheidens je Spieler aus player_eliminated", () => {
    const { session } = findFinished("mindestens ein Spieler scheidet aus", (s) => s.rows.some((r) => r.eliminatedRound !== null));
    const view = session.view();
    const rounds = eliminationRounds(view.log);
    const summary = gameEndSummary(data, view);
    for (const row of summary?.rows ?? []) {
      const event = view.log.find((e) => e.type === "player_eliminated" && e.player === row.player);
      expect(row.eliminatedRound).toBe(event?.round ?? null);
      expect(rounds.get(row.player) ?? null).toBe(row.eliminatedRound);
      expect(outcomeText(row)).toBe(event ? `ausgeschieden in Runde ${event.round}` : "bis zum Ende im Spiel");
    }
    // Wer ausscheidet, ist schlechter platziert als wer im Spiel bleibt (R-13.2).
    const out = summary?.rows.filter((r) => r.eliminatedRound !== null) ?? [];
    const inGame = summary?.rows.filter((r) => r.eliminatedRound === null) ?? [];
    expect(out.length).toBeGreaterThan(0);
    for (const o of out) for (const i of inGame) expect(o.placement).toBeGreaterThan(i.placement);
  });

  it("R-13.4: letzter Spieler gewinnt; der Mensch ist vorher ausgeschieden, die Bots spielen zu Ende (gesuchter Seed)", () => {
    // B2a4: welcher Bot gewinnt, wandert mit dem Bot-Verhalten; geprüft wird jeder einzelne Bot-Sieger.
    const { session, summary } = findFinished(
      "ein Bot gewinnt als letzter Spieler, der Mensch schied vor der letzten Runde aus",
      (s) => s.reason === "lastPlayer" && s.winners.length === 1 && s.winners[0] !== HUMAN && (viewerRow(s)?.eliminatedRound ?? s.round) < s.round,
    );
    const winnerIndex = summary.winners[0] ?? -1;
    const botName = `Bot ${winnerIndex + 1}`;
    expect(session.status).toBe("gameOver");
    expect(summary.reason).toBe("lastPlayer");
    expect(summary.winners).toEqual([winnerIndex]);
    expect(summary.headline).toBe(`${botName} gewinnt.`);
    expect(summary.reasonText).toContain("R-13.4");
    const winner = summary.rows[0];
    expect(winner?.player).toBe(winnerIndex);
    expect(winner?.eliminatedRound).toBeNull();
    const own = summary.rows.find((r) => r.isViewer);
    expect(own?.eliminatedRound).not.toBeNull();
    expect((own?.eliminatedRound ?? 99) < summary.round).toBe(true);
    expect(gameEndMessage(summary)).toBe(
      `Du bist in Runde ${own?.eliminatedRound} ausgeschieden (Platz ${own?.placement}). Die Bots haben die Partie bis Runde ${summary.round} zu Ende gespielt: ${botName} gewinnt.`,
    );
  });

  it("C6b: scheidet der Mensch aus, endet die Sitzung von selbst ohne weitere Planung", () => {
    const session = new GameSession(data, { seed: 3 });
    // Der Mensch lässt jede Runde aus, bis er nicht mehr gefragt wird.
    for (let i = 0; i < data.config.maxRounds && session.status === "waitingForHuman"; i++) session.pass();
    expect(session.status).toBe("gameOver");
    const view = session.view();
    expect(view.result).not.toBeNull();
    const summary = gameEndSummary(data, view);
    expect(summary?.rows.find((r) => r.isViewer)?.eliminatedRound).not.toBeNull();
  });

  it("R-13.2: geteilte Plätze bei gleichzeitigem Ausscheiden werden als geteilt angezeigt", () => {
    // Gleichzeitiges Ausscheiden ist in Bot-Partien selten und hängt am Balancing (P21). Deshalb hergestellt:
    // Bot 3 und Bot 4 beginnen mit 0 Leben und scheiden in der Kampfauswertung von Runde 1 gemeinsam aus
    // (gleiches Leben vorher, gleiche Macht → geteilter Platz, R-13.2); die übrigen spielen per Autopilot zu Ende.
    const session = new GameSession(data, { seed: 1 });
    for (const player of [2, 3]) {
      const p = session.state.players[player];
      if (!p) throw new Error(`Spieler ${player} fehlt`);
      p.life = 0;
    }
    session.autopilotToEnd();
    const summary = gameEndSummary(data, session.view());
    if (!summary) throw new Error("kein Ergebnis");
    expect(summary.rows.filter((r) => r.player >= 2).map((r) => r.eliminatedRound)).toEqual([1, 1]);
    const shared = summary.rows.filter((r) => r.shared);
    expect(shared.length).toBe(2);
    expect(shared[0]?.placement).toBe(shared[1]?.placement);
    expect(shared[0]?.eliminatedRound).toBe(shared[1]?.eliminatedRound);
    expect(placementText(shared[0] ?? summary.rows[0]!)).toBe(`Platz ${shared[0]?.placement} (geteilt)`);
    // Sortierung: nach Platz, bei gleichem Platz nach Sitz.
    expect(shared[0]!.player).toBeLessThan(shared[1]!.player);
    // Nach einem geteilten Platz wird der nächste übersprungen (F50 b); hier ist der geteilte Platz der letzte.
    expect(summary.rows.map((r) => r.placement)).toEqual([1, 2, 3, 3]);
  });

  it("R-13.2: alle übrigen scheiden gleichzeitig aus – zwei Spieler teilen sich Platz 1", () => {
    // Alle Spieler planen nichts (R-7.9); nur die Anführer kämpfen, bis alle gleichzeitig ausscheiden.
    // Das Szenario braucht den Grundschaden-Anstieg nach Runde 10 (Startwert R-10.5; seit B2c2 in den Daten 15),
    // und die Startleben 30 (Startwert R-4.3; seit B2d4 in den Daten 45),
    // damit Bot 3 und Bot 4 in derselben Runde ausscheiden. Geprüft wird hier R-13.2, nicht die Zahl.
    const rampData = {
      ...data,
      config: { ...data.config, startingLife: 30, baseDamage: { ...data.config.baseDamage, rampStartsAfterRound: 10 } },
    };
    const state = createGame(rampData, defaultLeaders(rampData), 1);
    for (let i = 0; i < rampData.config.maxRounds + 2; i++) {
      const step = advance(state, rampData);
      if (step.waitingFor === "nothing") break;
      for (const p of step.players) submitPlanning(state, p, { play: [], buy: [], position: [] });
    }
    const summary = gameEndSummary(rampData, playerView(state, HUMAN));
    if (!summary) throw new Error("kein Ergebnis");
    expect(summary.reason).toBe("allEliminated");
    expect(summary.winners).toEqual([2, 3]);
    expect(summary.headline).toBe("Bot 3 und Bot 4 teilen sich Platz 1.");
    expect(summary.reasonText).toContain("R-13.2");
    expect(summary.rows.slice(0, 2).map((r) => [r.player, r.placement, r.shared])).toEqual([
      [2, 1, true],
      [3, 1, true],
    ]);
    expect(summary.rows.every((r) => r.eliminatedRound !== null)).toBe(true);
    // Der Mensch schied eine Runde vor dem Ende aus (Runde 12, Platz 3).
    expect(gameEndMessage(summary)).toBe(
      "Du bist in Runde 12 ausgeschieden (Platz 3). Die Bots haben die Partie bis Runde 13 zu Ende gespielt: Bot 3 und Bot 4 teilen sich Platz 1.",
    );
  });

  it("C6b: scheidet der Mensch in der letzten Runde aus, entfällt der Hinweis aufs Zu-Ende-Spielen", () => {
    const { summary } = findFinished(
      "ein Bot gewinnt allein, der Mensch ist ausgeschieden",
      (s) => s.winners.length === 1 && s.winners[0] !== HUMAN && viewerRow(s)?.eliminatedRound != null,
    );
    const lastRound = { ...summary, round: summary.rows.find((r) => r.isViewer)?.eliminatedRound ?? 0 };
    expect(gameEndMessage(lastRound)).toMatch(new RegExp(`^Die Partie ist beendet: Bot ${(summary.winners[0] ?? -1) + 1} gewinnt\\. Du belegst Platz \\d\\.$`));
  });

  it("R-13.5: Rundenlimit – Platzierung nach Leben, dann Machtpunkten, Text nennt die Regel", () => {
    // Ein echtes Rundenlimit kommt mit den Bots in 30 Runden nicht vor; Ergebnis wie von der Engine gesetzt.
    const running = new GameSession(data, { seed: 2 });
    for (let i = 0; i < 3; i++) running.autopilot();
    const base = running.view();
    const placements = [2, 1, 3, 3];
    const view: PlayerView = {
      ...base,
      result: { reason: "roundLimit", round: data.config.maxRounds, winners: [1] },
      players: base.players.map((p) => ({ ...p, placement: placements[p.index] ?? null })),
    };
    const summary = gameEndSummary(data, view);
    if (!summary) throw new Error("kein Ergebnis");
    expect(summary.headline).toBe("Bot 2 gewinnt.");
    expect(summary.reasonText).toBe(
      `Rundenlimit: Partie nach Runde ${data.config.maxRounds} beendet, Platzierung nach Leben, dann Machtpunkten (R-13.5).`,
    );
    expect(summary.rows.map((r) => [r.player, r.placement, r.shared])).toEqual([
      [1, 1, false],
      [0, 2, false],
      [2, 3, true],
      [3, 3, true],
    ]);
    expect(summary.rows.every((r) => r.eliminatedRound === null)).toBe(true);
    expect(gameEndMessage(summary)).toBe("Die Partie ist beendet: Bot 2 gewinnt. Du belegst Platz 2.");
  });

  it("C6b: Überschrift für mehrere Sieger nennt den Betrachter zuerst", () => {
    expect(headlineText([2, 0], 0)).toBe("Du und Bot 3 teilen sich Platz 1.");
    expect(headlineText([1, 2, 3], 0)).toBe("Bot 2, Bot 3 und Bot 4 teilen sich Platz 1.");
    expect(headlineText([], 0)).toBe("Kein Sieger.");
  });
});

describe("C6c: Ergebnis in den Sichtbereich rücken", () => {
  it("R-13.1, R-19.2: beim Übergang zum Spielende erst nach der Wiedergabe der letzten Runde, ohne Wiedergabe sofort", () => {
    expect(resultReveal(false, true, true)).toBe("afterReplay");
    expect(resultReveal(false, true, false)).toBe("now");
  });

  it("C6c: während der Partie und bei schon angezeigtem Ergebnis wird nicht gescrollt", () => {
    expect(resultReveal(false, false, true)).toBe("none");
    expect(resultReveal(false, false, false)).toBe("none");
    expect(resultReveal(true, true, false)).toBe("none");
    expect(resultReveal(true, true, true)).toBe("none");
  });

  it("R-13.4: Abnahme C6 – jede Partie lässt sich bis zum Ende spielen und hat ein vollständiges Ergebnis (Seeds 1–20)", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const session = finished(seed);
      expect(session.status).toBe("gameOver");
      const summary = gameEndSummary(data, session.view());
      expect(summary).not.toBeNull();
      if (!summary) continue;
      expect(summary.rows.map((r) => r.player).sort()).toEqual([0, 1, 2, 3]);
      expect(summary.winners.length).toBeGreaterThan(0);
      for (const winner of summary.winners) expect(summary.rows.find((r) => r.player === winner)?.placement).toBe(1);
      expect(gameEndMessage(summary)).toContain(summary.headline);
    }
  });
});
