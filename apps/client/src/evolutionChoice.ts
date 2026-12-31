/**
 * Evolution im Client (V3a, Spec erweiterungen.md E-4, E-8): Schalter und Astwahl als reine Logik ohne DOM.
 *
 * - Schalter: Die Partie-Seite spielt mit Evolution, wenn die Adresse `?evolution=an` enthält (Standard aus, wie
 *   `features.evolution` in `config.json`, M5). Die Spieldaten werden nur im Speicher umgeschaltet.
 * - Astwahl (E-4, E-8): Für jede eigene Einheit mit bereiter Evolution ohne Ast eine Vorschau beider Formen mit
 *   Name, Werten bei den aktuellen Sternen, neuen Schlüsselwörtern und Fähigkeiten. Gewählt wird mit der Aktion
 *   `chooseEvolution` im Schritt Ausspielen; eine schon geplante Wahl derselben Einheit wird ersetzt.
 *
 * Das Aussehen der Figur nach der Evolution kommt aus V3b, die Animation und die Meldung nach der Runde
 * (`evolutionRoundNote`) aus V3c.
 */
import {
  EVOLUTION_BRANCHES,
  type EvolutionBranch,
  evolutionChoiceOpen,
  evolutionData,
  evolutionEnabled,
  evolutionStageData,
  type GameData,
  type PlayerView,
  type RejectionReason,
  type Stat,
  type Unit,
  type UnitId,
  unitStats,
  type UnitStats,
} from "@game/engine";
import { abilityText, KEYWORD_NAMES, STAT_NAMES } from "./cardRules";
import type { PlanBuilder, PlannedEntry } from "./planner";
import { stripRuleIds } from "./ruleHelp";

/** Name des Adress-Parameters für den Schalter (`?evolution=an`). */
export const EVOLUTION_QUERY_KEY = "evolution";

const ON_VALUES = new Set(["an", "ein", "ja", "1", "true", "on"]);

/** M5, E-8: Ist der Schalter Evolution laut Adresse an? Fehlt der Parameter oder ist er unbekannt: aus. */
export function evolutionFromQuery(search: string): boolean {
  const raw = new URLSearchParams(search).get(EVOLUTION_QUERY_KEY);
  return raw !== null && ON_VALUES.has(raw.trim().toLowerCase());
}

/** M5: Spieldaten mit ein- bzw. ausgeschaltetem Schalter Evolution, nur im Speicher (die übergebenen bleiben gleich). */
export function withClientEvolution(data: GameData, enabled: boolean): GameData {
  if (data.config.features.evolution === enabled) return data;
  return { ...data, config: { ...data.config, features: { ...data.config.features, evolution: enabled } } };
}

/** Werte, die in der Vorschau verglichen werden (in dieser Reihenfolge). */
const PREVIEW_STATS: readonly Stat[] = ["attack", "hp", "breakthrough", "range", "attackInterval", "moveInterval"];

/** Eine Form in der Vorschau der Astwahl (E-8). */
export interface EvolutionFormPreview {
  branch: EvolutionBranch;
  /** Name des Asts, z. B. „Vorkämpfer“. */
  branchName: string;
  /** Stufe, die mit der Wahl wirksam wird (2, oder 3, wenn beide Schwellen erreicht sind). */
  stage: 2 | 3;
  /** Name der Form auf dieser Stufe. */
  formName: string;
  /** Kampfwerte bei den aktuellen Sternen mit dieser Form. */
  stats: UnitStats;
  /** Geänderte Werte als Text, z. B. „Angriff 2 → 3“. */
  changes: string[];
  /** Neue Schlüsselwörter dieser Form (Namen). */
  keywords: string[];
  /** Neue Fähigkeiten dieser Form als Regeltext (ohne Regel-Kennungen). */
  abilities: string[];
  /** Ausblick auf Stufe 3 im selben Ast (nur bei Stufe 2), z. B. „Klingenmeister“. */
  nextFormName: string | null;
}

/** Eine anstehende oder schon geplante Astwahl (E-4). */
export interface EvolutionChoice {
  unitId: UnitId;
  /** Kartenname der Einheit. */
  unitName: string;
  stars: 1 | 2 | 3;
  /** Kampfwerte der Grundform bei den aktuellen Sternen. */
  current: UnitStats;
  /** Ast A und Ast B, in dieser Reihenfolge. */
  options: EvolutionFormPreview[];
  /** In dieser Planung angenommene Wahl oder `null` (ohne Wahl gilt beim Aufdecken Ast A, E-4). */
  chosen: EvolutionBranch | null;
}

function statsChanges(before: UnitStats, after: UnitStats): string[] {
  return PREVIEW_STATS.filter((s) => before[s] !== after[s]).map((s) => `${STAT_NAMES[s]} ${before[s]} → ${after[s]}`);
}

function formPreview(data: GameData, unit: Unit, branch: EvolutionBranch, stage: 2 | 3, current: UnitStats): EvolutionFormPreview | null {
  const evolution = evolutionData(data, unit);
  if (!evolution) return null;
  const form = evolutionStageData(evolution, branch, stage);
  const stats = unitStats(data, { kind: unit.kind, sourceId: unit.sourceId, stars: unit.stars, evolution: { stage, branch } });
  const card = data.cards.get(unit.sourceId);
  const baseKeywords = new Set(card?.type === "unit" ? card.keywords ?? [] : []);
  return {
    branch,
    branchName: evolution.branches[branch].name,
    stage,
    formName: form.name,
    stats,
    changes: statsChanges(current, stats),
    keywords: (form.keywords ?? []).filter((k) => !baseKeywords.has(k)).map((k) => KEYWORD_NAMES[k]),
    abilities: (form.abilities ?? []).map((a) => stripRuleIds(abilityText(data, a))),
    nextFormName: stage === 2 ? evolutionStageData(evolution, branch, 3).name : null,
  };
}

function acceptedChoices(entries: readonly PlannedEntry[]): Map<UnitId, EvolutionBranch> {
  const chosen = new Map<UnitId, EvolutionBranch>();
  for (const entry of entries) {
    if (entry.action.type !== "chooseEvolution" || entry.rejection !== null) continue;
    if ((EVOLUTION_BRANCHES as readonly string[]).includes(entry.action.branch)) chosen.set(entry.action.unitId, entry.action.branch as EvolutionBranch);
  }
  return chosen;
}

/**
 * E-4, E-8: Astwahlen des Betrachters in dieser Planung, nach Einheiten-ID. `start` ist die Sicht zu Beginn der
 * Planung (`PlanBuilder.startView()`; die Vorschau des Entwurfs hat ohne Wahl schon Ast A genommen), `entries` die
 * geplanten Aktionen. Enthalten sind alle eigenen Einheiten mit bereiter Evolution ohne Ast, mit der in dieser
 * Planung angenommenen Wahl (sonst `null`). Bei ausgeschaltetem Schalter leer.
 */
export function evolutionChoices(data: GameData, start: PlayerView, entries: readonly PlannedEntry[]): EvolutionChoice[] {
  if (!evolutionEnabled(data.config)) return [];
  const chosen = acceptedChoices(entries);
  const result: EvolutionChoice[] = [];
  const units = Object.values(start.units).sort((a, b) => a.id - b.id);
  for (const unit of units) {
    if (unit.owner !== start.viewer || unit.kind !== "card" || !unit.evolution || !evolutionChoiceOpen(unit)) continue;
    const planned = chosen.get(unit.id) ?? null;
    const stage = unit.evolution.ready as 2 | 3;
    const current = unitStats(data, { kind: unit.kind, sourceId: unit.sourceId, stars: unit.stars });
    const options = EVOLUTION_BRANCHES.map((b) => formPreview(data, unit, b, stage, current)).filter((o): o is EvolutionFormPreview => o !== null);
    if (options.length === 0) continue;
    result.push({ unitId: unit.id, unitName: data.cards.get(unit.sourceId)?.name ?? unit.sourceId, stars: unit.stars, current, options, chosen: planned });
  }
  return result;
}

/**
 * V3e (E-4, E-8): Sicht für das Brett beim Planen. Die Vorschau des Entwurfs (`preview()`) nimmt die Regel „ohne
 * Wahl gilt beim Aufdecken Ast A“ schon vorweg, die Figur stünde dann stillschweigend als Ast A da. Für eigene
 * Einheiten mit offener Astwahl ohne angenommene Wahl in dieser Planung gilt deshalb auf dem Brett der
 * Evolutionszustand vom Beginn der Planung: die Figur zeigt „Evo↑“ und ihre Grundform (mit deren Leben). Ist ein
 * Ast gewählt, zeigt das Brett die gewählte Form wie die Vorschau. Alles andere bleibt die Vorschau des Entwurfs.
 */
export function planningBoardView(builder: Pick<PlanBuilder, "preview" | "startView" | "entries">): PlayerView {
  const preview = builder.preview();
  const start = builder.startView();
  const chosen = acceptedChoices(builder.entries());
  let units: PlayerView["units"] | null = null;
  for (const before of Object.values(start.units)) {
    if (before.owner !== start.viewer || !evolutionChoiceOpen(before) || chosen.has(before.id)) continue;
    const after = preview.units[before.id];
    if (!after || !after.evolution || !before.evolution) continue;
    units ??= { ...preview.units };
    units[before.id] = { ...after, evolution: { ...before.evolution } };
  }
  return units ? { ...preview, units } : preview;
}

/**
 * E-4: Ast für eine Einheit wählen (Schritt Ausspielen). Eine schon geplante Wahl derselben Einheit wird ersetzt;
 * lehnt die Engine ab, bleibt die Planung unverändert. Der Schritt springt wie bei der Astwahl des Anführers auf
 * Ausspielen.
 */
export function setEvolution(builder: PlanBuilder, unitId: UnitId, branch: EvolutionBranch): RejectionReason | null {
  const previous = builder.entries().find((e) => e.action.type === "chooseEvolution" && e.action.unitId === unitId);
  if (previous) builder.remove(previous.section, previous.index);
  if (builder.step !== "play") builder.setStep("play");
  const reason = builder.add({ type: "chooseEvolution", unitId, branch });
  if (reason && previous) {
    builder.setStep(previous.section);
    builder.add(previous.action);
    builder.setStep("play");
  }
  return reason;
}

/** Kurztext einer Form für Knöpfe und Meldungen, z. B. „Ast A: Vorkämpfer (Stufe 2)“. */
export function formLabel(option: EvolutionFormPreview): string {
  return `Ast ${option.branch}: ${option.formName} (Stufe ${option.stage})`;
}

/** Überschrift einer Astwahl, z. B. „Rekrut ★1 kann sich entwickeln“. */
export function choiceTitle(choice: EvolutionChoice): string {
  return `${choice.unitName} ${"★".repeat(choice.stars)} kann sich entwickeln`;
}

/** Hinweis unter einer Astwahl: was ohne Wahl gilt bzw. was gewählt ist. */
export function choiceHint(choice: EvolutionChoice): string {
  const picked = choice.options.find((o) => o.branch === choice.chosen);
  if (picked) return `Gewählt: ${picked.formName}. Wirkt ab dieser Runde.`;
  const first = choice.options[0];
  return `Ohne Wahl gilt beim Aufdecken ${first ? `Ast A (${first.formName})` : "Ast A"}.`;
}

/** Zeilen der Vorschau einer Form: Werte, neue Schlüsselwörter, Fähigkeiten, Ausblick auf Stufe 3. */
export function formLines(option: EvolutionFormPreview): string[] {
  const lines = [`Angriff ${option.stats.attack} · Leben ${option.stats.hp}`];
  if (option.changes.length > 0) lines.push(option.changes.join(", "));
  if (option.keywords.length > 0) lines.push(`Neu: ${option.keywords.join(", ")}`);
  for (const ability of option.abilities) lines.push(ability);
  if (option.nextFormName) lines.push(`Später (Stufe 3): ${option.nextFormName}`);
  return lines;
}

/**
 * V3c (E-4, E-8): Meldung nach der Runde zu den eigenen Evolutionen am Rundenende, z. B. „Evolution bereit:
 * Schildknappe (Stufe 2) – Ast wählen im Schritt Ausspielen.“ bzw. „Entwickelt: Bollwerk (Stufe 3).“ für Stufe 3
 * im schon gewählten Ast. Leer, wenn es in Runde `round` keine gab. Nur aus dem Protokoll der Sicht (R-19.2).
 */
export function evolutionRoundNote(data: GameData, view: PlayerView, round: number): string {
  const ready: string[] = [];
  const evolved: string[] = [];
  for (const e of view.log) {
    if (e.round !== round || e.phase !== "cleanup" || !("player" in e) || e.player !== view.viewer) continue;
    if (e.type === "evolution_ready") {
      const unit = view.units[e.unitId];
      const name = unit ? (data.cards.get(unit.sourceId)?.name ?? unit.sourceId) : `Einheit ${e.unitId}`;
      ready.push(`${name} (Stufe ${e.stage})`);
    } else if (e.type === "unit_evolved") evolved.push(`${e.name} (Stufe ${e.stage})`);
  }
  const parts: string[] = [];
  if (ready.length > 0) parts.push(`Evolution bereit: ${ready.join(", ")} – Ast wählen im Schritt Ausspielen.`);
  if (evolved.length > 0) parts.push(`Entwickelt: ${evolved.join(", ")}.`);
  return parts.join(" ");
}
