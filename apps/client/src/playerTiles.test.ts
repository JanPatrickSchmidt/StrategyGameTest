import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadGameData, type PlayerView } from "@game/engine";
import { GameSession, HUMAN } from "./session";
import { PLAYER_COLORS, playerColorHex } from "./playerColors";
import { frontHint, playerTiles } from "./playerTiles";
import { centerText, lifeText, powerText, scoreboard, streakText } from "./scoreboard";

const data = loadGameData();
const here = dirname(fileURLToPath(import.meta.url));

function tilesFor(view: PlayerView) {
  return playerTiles(data, scoreboard(data, view), view.viewer, view.result !== null);
}

function withEliminated(view: PlayerView, seats: number[]): PlayerView {
  return { ...view, players: view.players.map((p) => (seats.includes(p.index) ? { ...p, eliminated: true } : p)) };
}

function playedSession(seed: number, rounds: number): GameSession {
  const session = new GameSession(data, { seed });
  for (let i = 0; i < rounds && session.status === "waitingForHuman"; i++) session.autopilot();
  return session;
}

describe("G1c: Spielerleiste mit Kacheln", () => {
  it("G1c: je Spieler eine Kachel in Sitzreihenfolge, Farbe wie auf dem Brett – auch „Du“ in Blau, nicht Gold", () => {
    const tiles = tilesFor(new GameSession(data, { seed: 1 }).view());
    expect(tiles.map((t) => t.name)).toEqual(["Du", "Bot 2", "Bot 3", "Bot 4"]);
    expect(tiles.map((t) => t.color)).toEqual([...PLAYER_COLORS]);
    const own = tiles.find((t) => t.isViewer);
    expect(own?.player).toBe(HUMAN);
    expect(own?.color).toBe(playerColorHex(HUMAN));
    expect(own?.color).toBe("#4f7fa8");
    expect(new Set(tiles.map((t) => t.color)).size).toBe(4);
  });

  it("G1c: das Brett benutzt dieselben Spielerfarben (scene.ts liest sie aus playerColors.ts)", () => {
    const sceneCode = readFileSync(resolve(here, "scene.ts"), "utf8");
    expect(sceneCode).toContain('from "./playerColors"');
    expect(sceneCode).not.toMatch(/#4f7fa8/);
  });

  it("G1c, R-18.1: Kachel zeigt Anführer und Stufe, Leben, Macht und Serie aus der Übersicht", () => {
    const view = playedSession(3, 5).view();
    const board = scoreboard(data, view);
    const tiles = tilesFor(view);
    for (const row of board.rows) {
      const tile = tiles[row.player];
      expect(tile?.leader).toBe(`${row.leader} · Stufe ${row.level}`);
      expect(tile?.life).toBe(lifeText(row));
      expect(tile?.power).toBe(powerText(row, board.powerToWin));
      expect(tile?.streak).toBe(streakText(data, row));
      expect(tile?.eliminated).toBe(row.eliminated);
    }
  });

  it("G1c, R-10.4: Einzelheiten beim Überfahren nennen Ast, Mitte, Schatzkammer, Karten, Fronten und Status", () => {
    const view = playedSession(3, 5).view();
    const board = scoreboard(data, view);
    const tiles = tilesFor(view);
    for (const row of board.rows) {
      const details = new Map(tiles[row.player]?.details ?? []);
      expect([...details.keys()]).toEqual(["Ast", "Mitte", "Schatzkammer", "Karten", "Fronten", "Status"]);
      expect(details.get("Mitte")).toBe(centerText(data, row));
      expect(details.get("Schatzkammer")).toBe(`${row.treasury} Gold`);
      expect(details.get("Karten")).toBe(`Deck ${row.deckSize} · Hand ${row.handSize} · Ablage ${row.discardSize}`);
      expect(details.get("Ast")).toBe(row.branch ?? "noch keiner");
    }
  });

  it("G1c, R-2.3: Front-Hinweis – eigene Kachel nennt beide Gegner, Gegner-Kacheln ihre Front aus deiner Sicht", () => {
    const tiles = tilesFor(new GameSession(data, { seed: 1 }).view());
    // 4 Spieler im Ring: Du (Sitz 0) links gegen Bot 4, rechts gegen Bot 2; Bot 3 gegenüber.
    expect(tiles.map((t) => t.front)).toEqual([
      "Fronten: links Bot 4 · rechts Bot 2",
      "an deiner rechten Front",
      "nicht an deiner Front",
      "an deiner linken Front",
    ]);
  });

  it("G1c, R-2.5: nach dem Ausscheiden rückt der Nachbar an deine Front, Ausgeschiedene zeigen ihren Status", () => {
    const tiles = tilesFor(withEliminated(new GameSession(data, { seed: 1 }).view(), [1]));
    expect(tiles[1]?.front).toBe("raus");
    expect(tiles[1]?.eliminated).toBe(true);
    expect(tiles[2]?.front).toBe("an deiner rechten Front");
    expect(tiles[3]?.front).toBe("an deiner linken Front");
  });

  it("G1c, R-2.4: bei zwei Spielern steht der letzte Gegner an beiden Fronten", () => {
    const tiles = tilesFor(withEliminated(new GameSession(data, { seed: 1 }).view(), [1, 3]));
    expect(tiles[2]?.front).toBe("an deinen beiden Fronten");
  });

  it("G1c: ohne eigene Gegner (selbst ausgeschieden) zeigen Gegner-Kacheln ihre eigenen Fronten", () => {
    const view = withEliminated(new GameSession(data, { seed: 1 }).view(), [0]);
    const board = scoreboard(data, view);
    const viewerRow = board.rows[0];
    expect(frontHint(board.rows[1]!, viewerRow, view.viewer, false)).toBe("Fronten: links Bot 4 · rechts Bot 3");
    expect(tilesFor(view)[0]?.front).toBe("raus");
  });

  it("G1c, R-13.2: am Partieende zeigt jede Kachel die Platzierung statt einer Front", () => {
    const session = new GameSession(data, { seed: 2 });
    for (let i = 0; i < 60 && session.status === "waitingForHuman"; i++) session.autopilot();
    const view = session.view();
    expect(view.result).not.toBeNull();
    for (const tile of tilesFor(view)) expect(tile.front).toMatch(/Platz \d/);
  });

  it("G1c: die Seite zeigt Kacheln statt Tabelle (#scoreboard ist ein Container, Farbe über --player-color)", () => {
    const html = readFileSync(resolve(here, "../index.html"), "utf8");
    const mainCode = readFileSync(resolve(here, "main.ts"), "utf8");
    expect(html).toMatch(/<div id="scoreboard"[^>]*>/);
    expect(html).not.toContain('<table id="scoreboard"');
    expect(html).toMatch(/\.player-tile[^{]*\{[^}]*--player-color/);
    expect(html).toMatch(/\.player-tile:hover \.tile-details/);
    expect(mainCode).toContain("playerTiles(");
    expect(mainCode).toContain('setProperty("--player-color"');
  });
});
