import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadGameData, type PlayerIndex } from "@game/engine";
import { GameSession, HUMAN } from "./session";
import { gameEndSummary, type GameEndSummary, type PlacementRow } from "./gameEnd";
import { ReplayHold } from "./replayHold";
import { nextSeed, RESULT_OVERLAY_COLUMNS, ResultOverlayControl, resultMood, resultOverlayModel } from "./resultOverlay";

const data = loadGameData();
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, "../index.html"), "utf8");

function row(player: PlayerIndex, placement: number, extra: Partial<PlacementRow> = {}): PlacementRow {
  return {
    player,
    name: player === HUMAN ? "Du" : `Bot ${player + 1}`,
    isViewer: player === HUMAN,
    leader: "Brann",
    placement,
    shared: false,
    life: 10,
    power: 2,
    eliminatedRound: null,
    ...extra,
  };
}

function summary(winners: PlayerIndex[], rows: PlacementRow[]): GameEndSummary {
  return { reason: "power", round: 12, winners, headline: "Überschrift", reasonText: "Machtsieg (R-13.3).", rows };
}

/** Ausschnitt eines Elements mit `id` bis zu seinem schließenden Tag (gleicher Tagname, verschachtelt gezählt). */
function section(id: string): string {
  const start = html.indexOf(`id="${id}"`);
  expect(start, id).toBeGreaterThan(0);
  const open = html.lastIndexOf("<", start);
  const tag = /^<(\w+)/.exec(html.slice(open))?.[1] ?? "";
  let depth = 0;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = open;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(open, m.index + m[0].length);
  }
  throw new Error(`kein Ende für ${id}`);
}

describe("G1h: Partieende als Einblendung über dem Brett", () => {
  it("G1h: Ergebnis-Einblendung liegt im Brettbereich (nicht mehr in der Spielerleiste) mit Neue Partie und Brett ansehen", () => {
    const board = section("board-area");
    for (const id of ["result", "result-headline", "result-subline", "result-reason", "result-table", "result-new-game", "result-close", "result-reopen"]) {
      expect(board, id).toContain(`id="${id}"`);
    }
    expect(section("side")).not.toContain('id="result"');
    // Über dem Brett und über der Kaufleiste (z-index 5), mittig als Karte.
    expect(html).toMatch(/#board-area #result \{[^}]*position: absolute;[^}]*z-index: 6;/);
  });

  it("R-13.2–R-13.5, C6b: Zeilen der Tafel nach Platz mit Spieler, Anführer, Leben, Macht und Verlauf", () => {
    const s = summary([HUMAN], [row(0, 1, { power: 7 }), row(2, 2), row(1, 3, { eliminatedRound: 9 }), row(3, 4, { eliminatedRound: 5 })]);
    const model = resultOverlayModel(s, HUMAN, 7, 41);
    expect(model.columns).toEqual(RESULT_OVERLAY_COLUMNS);
    expect(model.rows.map((r) => r.placement)).toEqual([1, 2, 3, 4]);
    expect(model.rows[0]?.cells).toEqual(["Platz 1", "Du", "Brann", "10♥", "7/7", "bis zum Ende im Spiel"]);
    expect(model.rows[3]?.cells[5]).toBe("ausgeschieden in Runde 5");
    expect(model.rows[0]?.isViewer).toBe(true);
    expect(model.subline).toBe("Du belegst Platz 1.");
    expect(model.reason).toBe("Machtsieg (R-13.3).");
  });

  it("G1h: Stimmung und eigene Zeile – Sieg, geteilter Sieg (R-13.2), ausgeschieden", () => {
    const win = summary([HUMAN], [row(0, 1), row(1, 2), row(2, 3), row(3, 4)]);
    expect(resultMood(win, HUMAN)).toBe("win");
    const shared = summary([HUMAN, 2], [row(0, 1, { shared: true }), row(2, 1, { shared: true }), row(1, 3), row(3, 4)]);
    expect(resultMood(shared, HUMAN)).toBe("sharedWin");
    expect(resultOverlayModel(shared, HUMAN, 7, 1).subline).toBe("Du belegst Platz 1 (geteilt).");
    const lost = summary([2], [row(2, 1), row(1, 2), row(3, 3), row(0, 4, { eliminatedRound: 6 })]);
    expect(resultMood(lost, HUMAN)).toBe("loss");
    expect(resultOverlayModel(lost, HUMAN, 7, 1).subline).toBe("Du bist in Runde 6 ausgeschieden (Platz 4).");
  });

  it("G1h: Neue Partie aus der Einblendung nimmt den nächsten Seed", () => {
    expect(nextSeed(1)).toBe(2);
    expect(nextSeed(0)).toBe(1);
    expect(nextSeed(-3)).toBe(1);
    expect(nextSeed(Number.NaN)).toBe(1);
    expect(resultOverlayModel(summary([HUMAN], [row(0, 1)]), HUMAN, 7, 41).newGameLabel).toBe("Neue Partie (Seed 42)");
  });

  it("G1h: Einblendung offen am Ende, schließbar zum Ansehen des Bretts, wieder zu öffnen, neue Partie beginnt offen", () => {
    const control = new ResultOverlayControl();
    const a = {};
    expect(control.state(a, false)).toBe("hidden");
    expect(control.state(a, true)).toBe("open");
    control.dismiss();
    expect(control.state(a, true)).toBe("closed");
    control.reopen();
    expect(control.state(a, true)).toBe("open");
    control.dismiss();
    const b = {};
    expect(control.state(b, false)).toBe("hidden");
    expect(control.state(b, true)).toBe("open");
  });

  it("G1h, G1g1: in einer echten Partie erscheint die Einblendung erst nach der Wiedergabe der letzten Runde", () => {
    const session = new GameSession(data, { seed: 3 });
    const hold = new ReplayHold();
    const control = new ResultOverlayControl();
    while (session.status === "waitingForHuman") {
      const before = session.view();
      session.autopilot();
      hold.hold(before);
      // Während der Wiedergabe: kein Ergebnis, also keine Einblendung.
      expect(control.state(session, gameEndSummary(data, hold.shownView(session.view())) !== null)).toBe("hidden");
      hold.release();
    }
    const end = gameEndSummary(data, hold.shownView(session.view()));
    expect(end).not.toBeNull();
    expect(control.state(session, end !== null)).toBe("open");
    if (!end) return;
    const model = resultOverlayModel(end, HUMAN, data.config.powerToWin, session.options.seed);
    expect(model.rows).toHaveLength(4);
    expect(model.rows.filter((r) => r.isViewer)).toHaveLength(1);
    expect(model.mood).toBe(resultMood(end, HUMAN));
  });
});
