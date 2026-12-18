/**
 * Planungsschritte (G1f): Schrittleiste „1 Ausspielen · 2 Kaufen · 3 Aufstellen“ mit der Zahl der geplanten
 * Aktionen je Schritt und eine kompakte Liste „Geplant“, nach Schritten gruppiert. Die Reihenfolge der Schritte
 * ist die der Ausführung (R-5); gewechselt werden darf frei bis zum Bestätigen. Rein, ohne DOM:
 * `planningPanel.ts` zeichnet nur, was hier berechnet wird.
 */
import { type GameData, PLANNING_SECTIONS, type PlanningSection, type PlayerView } from "@game/engine";
import { describeAction, type PlannedEntry, reasonText, STEP_NAMES } from "./planner";
import { stripRuleIds } from "./ruleHelp";

export interface StepTab {
  step: PlanningSection;
  /** 1, 2, 3 in der Reihenfolge der Ausführung (R-5). */
  number: number;
  name: string;
  /** Geplante Aktionen in diesem Schritt (auch abgelehnte). */
  count: number;
  /** Davon abgelehnt (werden nicht eingereicht). */
  rejected: number;
  current: boolean;
  /** Beschriftung des Knopfs, z. B. „1 Ausspielen“. */
  label: string;
  /** Tooltip, z. B. „Schritt 1 von 3: Ausspielen – 2 Aktionen geplant“. */
  title: string;
}

function countText(count: number): string {
  return count === 0 ? "noch nichts geplant" : count === 1 ? "1 Aktion geplant" : `${count} Aktionen geplant`;
}

/** G1f: die drei Schritte mit Nummer, Zähler und Markierung des aktuellen Schritts. */
export function stepTabs(current: PlanningSection, entries: readonly PlannedEntry[]): StepTab[] {
  return PLANNING_SECTIONS.map((step, i) => {
    const own = entries.filter((e) => e.section === step);
    const rejected = own.filter((e) => e.rejection !== null).length;
    const name = STEP_NAMES[step];
    const number = i + 1;
    const extra = rejected > 0 ? `, davon ${rejected} abgelehnt` : "";
    return {
      step,
      number,
      name,
      count: own.length,
      rejected,
      current: step === current,
      label: `${number} ${name}`,
      title: `Schritt ${number} von ${PLANNING_SECTIONS.length}: ${name} – ${countText(own.length)}${extra}`,
    };
  });
}

/** Ein Eintrag der kompakten Liste; gleiche angenommene Aktionen (z. B. zwei gleiche Käufe) sind zusammengefasst. */
export interface PlannedItem {
  section: PlanningSection;
  /** Indizes der zusammengefassten Aktionen im Schritt; „entfernen“ nimmt die letzte. */
  indices: number[];
  /** Kurztext, z. B. „Silber kaufen“ (ohne Regel-Kennungen). */
  text: string;
  /** Anzahl gleicher Aktionen (Anzeige „×2“ ab 2). */
  count: number;
  /** Ablehnungsgrund in der Sprache der Oberfläche, sonst `null`. */
  rejected: string | null;
}

export interface PlannedGroup {
  step: PlanningSection;
  number: number;
  name: string;
  items: PlannedItem[];
}

/** G1f: kompakte Liste „Geplant“, nach Schritten gruppiert (nur Schritte mit Aktionen). */
export function plannedGroups(data: GameData, before: PlayerView, entries: readonly PlannedEntry[]): PlannedGroup[] {
  const groups: PlannedGroup[] = [];
  for (const [i, step] of PLANNING_SECTIONS.entries()) {
    const items: PlannedItem[] = [];
    for (const entry of entries.filter((e) => e.section === step)) {
      const text = stripRuleIds(describeAction(data, before, entry.action));
      const rejected = entry.rejection ? stripRuleIds(reasonText(entry.rejection)) : null;
      const same = rejected === null ? items.find((it) => it.rejected === null && it.text === text) : undefined;
      if (same) {
        same.indices.push(entry.index);
        same.count += 1;
      } else items.push({ section: step, indices: [entry.index], text, count: 1, rejected });
    }
    if (items.length > 0) groups.push({ step, number: i + 1, name: STEP_NAMES[step], items });
  }
  return groups;
}

/** Index, der beim Entfernen eines (zusammengefassten) Eintrags gestrichen wird: die zuletzt geplante gleiche Aktion. */
export function removalIndex(item: PlannedItem): number {
  return Math.max(...item.indices);
}

/** Anzeige eines Eintrags, z. B. „Silber kaufen ×2“. */
export function plannedItemText(item: PlannedItem): string {
  return item.count > 1 ? `${item.text} ×${item.count}` : item.text;
}
