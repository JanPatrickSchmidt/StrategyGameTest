/**
 * Spielerleiste (G1c): je Spieler eine Kachel in seiner Spielerfarbe (wie auf dem Brett, auch „Du“) mit Anführer
 * und Stufe, Leben, Macht, Serie und Front-Hinweis; Einzelheiten (Mitte, Karten, Schatzkammer, Fronten, Ast,
 * Status) erscheinen beim Überfahren. Rein, ohne DOM: alles kommt aus der Übersicht (`scoreboard.ts`, R-18.1).
 */
import type { GameData, PlayerIndex } from "@game/engine";
import { playerColorHex } from "./playerColors";
import {
  centerText,
  lifeText,
  opponentsText,
  powerText,
  statusText,
  streakText,
  type ScoreRow,
  type Scoreboard,
} from "./scoreboard";
import { playerName } from "./stateText";

export interface PlayerTile {
  player: PlayerIndex;
  /** „Du“ bzw. „Bot 2“. */
  name: string;
  /** Spielerfarbe als Hex-Wert, gleich wie auf dem Brett. */
  color: string;
  isViewer: boolean;
  eliminated: boolean;
  /** „Brann · Stufe 2“. */
  leader: string;
  /** „27♥ (−3)“. */
  life: string;
  /** „2/7 (+1)“. */
  power: string;
  /** „Siege 3 (+2 Gold)“ bzw. „keine“. */
  streak: string;
  /** R-2.3: Front-Hinweis aus Sicht des Betrachters, z. B. „an deiner linken Front“. */
  front: string;
  /** Einzelheiten für das Überfahren: Beschriftung und Text. */
  details: [string, string][];
}

/**
 * R-2.3: Front-Hinweis aus Sicht von `viewer`. Für die eigene Kachel die beiden Gegner, für einen Gegner, an
 * welcher eigenen Front er diese Runde steht. Ausgeschiedene Spieler und Partieende: Status statt Front.
 */
export function frontHint(row: ScoreRow, viewerRow: ScoreRow | undefined, viewer: PlayerIndex, gameOver: boolean): string {
  if (gameOver || row.eliminated) return statusText(row, gameOver);
  if (row.isViewer || !viewerRow || viewerRow.eliminated) {
    const text = opponentsText(row, viewer);
    return text === "–" ? "keine Front" : `Fronten: ${text}`;
  }
  const left = viewerRow.leftOpponent === row.player;
  const right = viewerRow.rightOpponent === row.player;
  if (left && right) return "an deinen beiden Fronten";
  if (left) return "an deiner linken Front";
  if (right) return "an deiner rechten Front";
  return "nicht an deiner Front";
}

/** G1c: Kacheln aller Spieler in Sitzreihenfolge aus der Übersicht. */
export function playerTiles(data: GameData, board: Scoreboard, viewer: PlayerIndex, gameOver: boolean): PlayerTile[] {
  const viewerRow = board.rows.find((r) => r.player === viewer);
  return board.rows.map((row) => ({
    player: row.player,
    name: playerName(row.player, viewer),
    color: playerColorHex(row.player),
    isViewer: row.isViewer,
    eliminated: row.eliminated,
    leader: `${row.leader} · Stufe ${row.level}`,
    life: lifeText(row),
    power: powerText(row, board.powerToWin),
    streak: streakText(data, row),
    front: frontHint(row, viewerRow, viewer, gameOver),
    details: [
      ["Ast", row.branch ?? "noch keiner"],
      ["Mitte", centerText(data, row)],
      ["Schatzkammer", `${row.treasury} Gold`],
      ["Karten", `Deck ${row.deckSize} · Hand ${row.handSize} · Ablage ${row.discardSize}`],
      ["Fronten", opponentsText(row, viewer)],
      ["Status", statusText(row, gameOver)],
    ],
  }));
}
