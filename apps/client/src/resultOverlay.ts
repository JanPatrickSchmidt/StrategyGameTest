/**
 * G1h: Partieende als Einblendung über dem Brett. Rein, ohne DOM: aus der Zusammenfassung des Spielendes (C6b,
 * `gameEnd.ts`) entsteht das, was die Einblendung zeigt (Überschrift, eigene Platzierung, Siegart, Zeilen der
 * Platzierungstafel), und `ResultOverlayControl` merkt sich, ob der Spieler die Einblendung geschlossen hat, um das
 * Brett im Endzustand anzusehen. Die Platzierung selbst rechnet weiter die Engine (R-13.2–R-13.5).
 */
import type { PlayerIndex } from "@game/engine";
import { outcomeText, placementText, type GameEndSummary } from "./gameEnd";

/** Stimmung der Einblendung aus Sicht des Betrachters: gewonnen, geteilter Sieg oder nicht gewonnen. */
export type ResultMood = "win" | "sharedWin" | "loss";

export interface ResultOverlayRow {
  player: PlayerIndex;
  isViewer: boolean;
  /** Platz als Zahl für die Medaille (1–3 hervorgehoben). */
  placement: number;
  cells: string[];
}

export interface ResultOverlayModel {
  mood: ResultMood;
  /** „Du gewinnst!“ usw. (C6b). */
  headline: string;
  /** „Du belegst Platz 2.“ bzw. „Du bist in Runde 7 ausgeschieden (Platz 4).“ */
  subline: string;
  /** Siegart, Regel-Kennungen bleiben hier stehen; der Client entfernt sie beim Anzeigen (G1f). */
  reason: string;
  columns: string[];
  rows: ResultOverlayRow[];
  /** Beschriftung des Knopfs für die nächste Partie. */
  newGameLabel: string;
}

export const RESULT_OVERLAY_COLUMNS = ["Platz", "Spieler", "Anführer", "Leben", "Macht", "Verlauf"];

/** Seed der nächsten Partie aus der Einblendung: der nächste, damit nicht dieselbe Partie noch einmal beginnt. */
export function nextSeed(seed: number): number {
  return Number.isSafeInteger(seed) && seed >= 0 && seed < Number.MAX_SAFE_INTEGER ? seed + 1 : 1;
}

export function resultMood(summary: GameEndSummary, viewer: PlayerIndex): ResultMood {
  if (!summary.winners.includes(viewer)) return "loss";
  return summary.winners.length > 1 ? "sharedWin" : "win";
}

function viewerLine(summary: GameEndSummary): string {
  const own = summary.rows.find((r) => r.isViewer);
  if (!own) return "";
  if (own.eliminatedRound !== null) return `Du bist in Runde ${own.eliminatedRound} ausgeschieden (${placementText(own)}).`;
  return `Du belegst ${placementText(own)}.`;
}

export function resultOverlayModel(summary: GameEndSummary, viewer: PlayerIndex, powerToWin: number, seed: number): ResultOverlayModel {
  return {
    mood: resultMood(summary, viewer),
    headline: summary.headline,
    subline: viewerLine(summary),
    reason: summary.reasonText,
    columns: RESULT_OVERLAY_COLUMNS,
    rows: summary.rows.map((row) => ({
      player: row.player,
      isViewer: row.isViewer,
      placement: row.placement,
      cells: [placementText(row), row.name, row.leader, `${row.life}♥`, `${row.power}/${powerToWin}`, outcomeText(row)],
    })),
    newGameLabel: `Neue Partie (Seed ${nextSeed(seed)})`,
  };
}

/** Was die Einblendung gerade zeigt: nichts (Partie läuft), offen oder geschlossen mit Knopf zum Wiederöffnen. */
export type ResultOverlayState = "hidden" | "open" | "closed";

/**
 * Merkt sich je Partie, ob die Einblendung geschlossen wurde. Eine neue Partie (anderes `owner`-Objekt) beginnt
 * wieder offen; solange kein Ergebnis gezeigt wird (Partie läuft oder letzte Wiedergabe läuft noch, G1g1), ist sie
 * ausgeblendet.
 */
export class ResultOverlayControl {
  private owner: unknown = null;
  private dismissed = false;

  state(owner: unknown, hasResult: boolean): ResultOverlayState {
    if (owner !== this.owner) {
      this.owner = owner;
      this.dismissed = false;
    }
    if (!hasResult) return "hidden";
    return this.dismissed ? "closed" : "open";
  }

  /** „Brett ansehen“: Einblendung schließen, das Brett im Endzustand bleibt sichtbar. */
  dismiss(): void {
    this.dismissed = true;
  }

  /** „Ergebnis anzeigen“: wieder öffnen. */
  reopen(): void {
    this.dismissed = false;
  }
}
