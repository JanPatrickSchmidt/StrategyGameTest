/**
 * Spielerfarben (C2, G1c): gedämpfte, klar unterscheidbare Farben je Sitzplatz (Platz 1–4). Rein, ohne Babylon,
 * damit Brett (`scene.ts`) und Spielerleiste (`playerTiles.ts`) dieselben Farben benutzen.
 */
export const PLAYER_COLORS: readonly string[] = ["#4f7fa8", "#a8513f", "#5f8a4f", "#b08a3a"];

/** Farbe des Spielers auf Sitzplatz `player` (wie auf dem Brett, auch für „Du“). */
export function playerColorHex(player: number): string {
  return PLAYER_COLORS[player % PLAYER_COLORS.length] ?? "#888888";
}
