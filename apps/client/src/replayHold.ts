/**
 * G1g1: Ergebnis erst nach der Wiedergabe. Solange die Kämpfe einer Runde auf dem Brett abgespielt werden, zeigen
 * Spielerleiste, Zustands-Text, Kartenübersicht, Ergebnis-Tafel und Meldung noch den Stand vor der Runde. Erst wenn
 * die Wiedergabe endet (oder übersprungen wird), stellt der Client sie auf die neue Runde – mit der Notiz, die die
 * aufgelöste Runde erzeugt hat (z. B. gekaufte Karten). Das Brett selbst hält seine Sicht schon seit C4c1 zurück.
 */
import type { PlayerView } from "@game/engine";

export class ReplayHold {
  private held: { view: PlayerView; note: string } | null = null;

  /** Hält die Sicht `before` (Stand vor der Runde) fest, bis `release` gerufen wird. */
  hold(before: PlayerView): void {
    this.held = { view: before, note: "" };
  }

  /** Läuft gerade eine Wiedergabe, deren Ergebnis zurückgehalten wird? */
  get holding(): boolean {
    return this.held !== null;
  }

  /** Sicht für Leiste, Tafel und Texte: während der Wiedergabe der alte Stand, sonst `current`. */
  shownView(current: PlayerView): PlayerView {
    return this.held?.view ?? current;
  }

  /** Merkt sich eine Notiz, die erst nach der Wiedergabe erscheinen soll (die letzte gewinnt, leere bleiben weg). */
  deferNote(note: string): void {
    if (this.held && note) this.held.note = note;
  }

  /** Beendet das Zurückhalten und gibt die aufgeschobene Notiz zurück (`""` = keine). */
  release(): string {
    const note = this.held?.note ?? "";
    this.held = null;
    return note;
  }
}

/** G1g1: Meldung in der Rundenleiste, solange die Kämpfe der Runde `round` abgespielt werden. */
export function replayingMessage(round: number): string {
  return `Runde ${round}: Die Kämpfe werden abgespielt …`;
}
