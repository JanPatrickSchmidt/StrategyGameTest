/**
 * G3d: Umschalter der Ansicht beim Planen (rein, ohne DOM): Beschriftung des Knopfs und Tastenkürzel.
 * Der Knopf nennt die Ansicht, zu der er wechselt.
 */
export type ViewMode = "own" | "overview";

/** Taste zum Umschalten (klein oder groß geschrieben). */
export const VIEW_TOGGLE_KEY = "v";

export function nextViewMode(mode: ViewMode): ViewMode {
  return mode === "own" ? "overview" : "own";
}

/** Beschriftung und Hinweis des Knopfs, solange `mode` gilt. */
export function viewToggleText(mode: ViewMode): { label: string; title: string } {
  return mode === "own"
    ? { label: "Gesamtansicht (V)", title: "Ganzes Brett zeigen (Taste V)" }
    : { label: "Eigene Arenen (V)", title: "Eigene Fronten, Mitte und Reserve groß zeigen (Taste V)" };
}

/** Was von einem Tastendruck zählt (Ausschnitt aus `KeyboardEvent`). */
export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** Tag-Name des fokussierten Elements (z. B. `INPUT`), leer ohne Fokus. */
  targetTag: string;
  /** Ob das fokussierte Element bearbeitbar ist (`contenteditable`). */
  targetEditable: boolean;
}

/** Ob der Tastendruck die Ansicht umschalten soll: V ohne Strg/Alt/Befehl, nicht beim Tippen in ein Eingabefeld. */
export function isViewToggleKey(press: KeyPress): boolean {
  if (press.ctrlKey || press.metaKey || press.altKey) return false;
  if (press.targetEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(press.targetTag.toUpperCase())) return false;
  return press.key.toLowerCase() === VIEW_TOGGLE_KEY;
}
