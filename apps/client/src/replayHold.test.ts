import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { GameSession } from "./session";
import { ReplayHold, replayingMessage } from "./replayHold";
import { scoreboard } from "./scoreboard";
import { gameEndSummary } from "./gameEnd";
import { formatState } from "./stateText";

const data = loadGameData();

describe("G1g1: Ergebnis erst nach der Wiedergabe", () => {
  it("G1g1: kein Ergebnis vor Ende der Wiedergabe – Tafel, Leben, Macht und Spielende bleiben bis zum Ende auf dem alten Stand", () => {
    const session = new GameSession(data, { seed: 1 });
    const hold = new ReplayHold();
    let rounds = 0;
    let changedLife = false;
    while (session.status === "waitingForHuman") {
      const before = session.view();
      const boardBefore = scoreboard(data, before);
      hold.hold(before);
      expect(session.autopilot().ok).toBe(true);
      rounds++;
      // Während der Wiedergabe: alles wie vor der Runde, auch wenn die Partie gerade geendet hat.
      const during = hold.shownView(session.view());
      expect(during.round).toBe(before.round);
      expect(scoreboard(data, during)).toEqual(boardBefore);
      expect(gameEndSummary(data, during)).toBeNull();
      expect(formatState(data, during)).toBe(formatState(data, before));
      // Nach der Wiedergabe: die neue Runde.
      hold.release();
      const after = hold.shownView(session.view());
      expect(after).toEqual(session.view());
      if (session.status === "waitingForHuman") expect(after.round).toBe(before.round + 1);
      if (after.players.some((p, i) => p.life !== before.players[i]?.life)) changedLife = true;
    }
    // Die Partie endet, und mindestens einmal hätte die Tafel vorab Lebensverluste verraten.
    expect(gameEndSummary(data, session.view())).not.toBeNull();
    expect(rounds).toBeGreaterThan(1);
    expect(changedLife).toBe(true);
  });

  it("G1g1: Notizen der Runde (z. B. Käufe) erscheinen erst nach der Wiedergabe; ohne Zurückhalten nichts aufgeschoben", () => {
    const session = new GameSession(data, { seed: 2 });
    const hold = new ReplayHold();
    hold.deferNote("vorher");
    expect(hold.holding).toBe(false);
    expect(hold.release()).toBe("");
    hold.hold(session.view());
    expect(hold.holding).toBe(true);
    hold.deferNote("Gekauft: Kupfer");
    hold.deferNote("");
    expect(hold.release()).toBe("Gekauft: Kupfer");
    expect(hold.holding).toBe(false);
    expect(hold.release()).toBe("");
  });

  it("G1g1: Meldung während der Wiedergabe nennt die abgespielte Runde, nicht die nächste", () => {
    expect(replayingMessage(3)).toBe("Runde 3: Die Kämpfe werden abgespielt …");
  });
});
