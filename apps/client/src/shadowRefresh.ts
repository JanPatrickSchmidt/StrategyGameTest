/**
 * G3e: Wann die Schattenkarte neu gezeichnet werden muss (rein, ohne Babylon).
 *
 * Die Schattenkarte hängt nur von den Schattenwerfern ab (Figuren und Obelisken), denn das Hauptlicht steht fest
 * (`boardLighting.ts`) und die Grenzen der Schattenkamera rechnet Babylon aus den Werfern. Beim Planen bewegt sich
 * meist nichts – dann reicht die Karte aus dem letzten Bild. Die Szene beschreibt in jedem Bild die Werfer als
 * Zahlenreihe (`casterSignature`); `ShadowRefreshGate` vergleicht sie mit dem letzten Bild und meldet, ob neu
 * gezeichnet werden muss.
 */

/** Ein Schattenwerfer, wie er die Schattenkarte beeinflusst. */
export interface ShadowCaster {
  /** Eindeutige Kennung des Meshes (neu, weg oder vertauscht ändert die Reihe). */
  id: number;
  /** Ob der Werfer gezeichnet wird (eingeschaltet und sichtbar). */
  visible: boolean;
  /** Deckkraft (ausblendende Figuren). */
  visibility: number;
  /** Weltmatrix (16 Zahlen, Lage, Drehung und Größe samt Eltern). */
  world: ArrayLike<number>;
}

/** Zahlenreihe aller Werfer in der gegebenen Reihenfolge; unsichtbare Werfer zählen nur mit Kennung. */
export function casterSignature(casters: Iterable<ShadowCaster>): number[] {
  const out: number[] = [];
  for (const c of casters) {
    out.push(c.id);
    if (!c.visible) {
      out.push(-1);
      continue;
    }
    out.push(c.visibility);
    for (let i = 0; i < 16; i += 1) out.push(c.world[i] ?? 0);
  }
  return out;
}

/** Kleinere Abweichungen gelten als „unverändert“ (Rundung der Matrizen). */
export const SIGNATURE_EPSILON = 1e-5;

export function signaturesEqual(a: readonly number[], b: readonly number[], epsilon = SIGNATURE_EPSILON): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > epsilon) return false;
  }
  return true;
}

/** `always` = in jedem Bild neu zeichnen (alter Stand, zum Vergleich), `onChange` = nur nach Bewegung. */
export type ShadowRefreshMode = "always" | "onChange";

/** Liest den Modus aus der Adresse (`?schatten=immer`); alles andere ist `onChange`. */
export function shadowRefreshModeFromQuery(search: string): ShadowRefreshMode {
  return new URLSearchParams(search).get("schatten") === "immer" ? "always" : "onChange";
}

export class ShadowRefreshGate {
  private last: number[] | null = null;
  private pending = 0;
  private forced = false;

  /**
   * @param mode Verhalten (siehe `ShadowRefreshMode`).
   * @param settleFrames Wie viele Bilder nach der letzten Änderung noch neu gezeichnet wird (Sicherheit, falls
   *   Babylon eine Änderung erst im Folgebild übernimmt).
   */
  constructor(
    readonly mode: ShadowRefreshMode = "onChange",
    readonly settleFrames = 1,
  ) {}

  /** Erzwingt das Neuzeichnen im nächsten Bild (z. B. nach dem Neuaufbau des Bretts). */
  invalidate(): void {
    this.forced = true;
  }

  /** Einmal je Bild mit der Reihe der Werfer aufrufen; `true` = Schattenkarte in diesem Bild neu zeichnen. */
  frame(signature: readonly number[]): boolean {
    if (this.mode === "always") {
      this.last = signature.slice();
      return true;
    }
    const changed = this.forced || this.last === null || !signaturesEqual(signature, this.last);
    this.forced = false;
    if (changed) {
      this.last = signature.slice();
      this.pending = this.settleFrames;
      return true;
    }
    if (this.pending > 0) {
      this.pending -= 1;
      return true;
    }
    return false;
  }
}
