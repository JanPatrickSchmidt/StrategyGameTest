/**
 * Evolution: Grundlagen (V1a, Spec erweiterungen.md E-1, E-2, E-3).
 *
 * Alles hier ist hinter dem Schalter `config.features.evolution` (Standard aus). Dieser Teil enthält nur reine
 * Abfragen: ob der Schalter an ist, welche Einheiten sich entwickeln können und welche Stufe eine Einheit nach ihren
 * XP und Sternen erreicht hat (V1a). Bereitschaft am Rundenende und Astwahl (E-4) kamen mit V1b, die Werte der
 * erreichten Stufe im Kampf und in allen Anzeigen (E-3, E-6) mit V1c, Verschmelzen (E-5) mit V1d.
 */
import type { RejectionReason } from "./actions";
import type { ConfigData, GameData } from "./data";
import { type Ability, EVOLUTION_BRANCHES, type EvolutionBranch, type EvolutionData, type EvolutionStageData, type Keyword, type UnitStats } from "./dataTypes";
import { addStatBonuses } from "./resonance";
import { emit, type GameState, type PlayerIndex, type Unit, type UnitEvolution } from "./state";

export type EvolutionStage = 1 | 2 | 3;

/** Schalter `features.evolution` (M5): aus = das Spiel verhält sich exakt wie ohne Evolution. */
export function evolutionEnabled(config: ConfigData): boolean {
  return config.features.evolution;
}

/**
 * E-1, E-3: Evolutionsdaten einer Einheit oder `null`. Nur Karten-Einheiten mit `evolution` in den Kartendaten;
 * Anführer (eigene Stufen, R-16) und Tokens nie. Unabhängig vom Schalter.
 */
export function evolutionData(data: GameData, unit: Pick<Unit, "kind" | "sourceId">): EvolutionData | null {
  if (unit.kind !== "card") return null;
  const card = data.cards.get(unit.sourceId);
  if (!card || card.type !== "unit" || card.pool === "token") return null;
  return card.evolution ?? null;
}

/** E-1: Kann sich die Einheit in dieser Partie entwickeln? Schalter an und Evolutionsdaten vorhanden. */
export function canEvolve(data: GameData, unit: Pick<Unit, "kind" | "sourceId">): boolean {
  return evolutionEnabled(data.config) && evolutionData(data, unit) !== null;
}

/**
 * E-2: höchste Stufe, die eine Einheit mit `xp` XP und `stars` Sternen erreicht hat. Stufe 2 ab `stage2Xp` XP,
 * Stufe 3 ab `stage3Xp` XP **und** mindestens `stage3MinStars` Sternen. Stufen gehen nie verloren: `current` ist die
 * bisherige Stufe und die Untergrenze des Ergebnisses. Sind beide Schwellen zugleich erreicht (z. B. nach
 * Verschmelzen), ist das Ergebnis direkt 3; wann und wie das wirkt, regeln E-4/E-5 (V1b, V1d).
 */
export function reachedEvolutionStage(
  config: ConfigData,
  xp: number,
  stars: 1 | 2 | 3,
  current: EvolutionStage = 1,
): EvolutionStage {
  const { stage2Xp, stage3Xp, stage3MinStars } = config.evolution;
  let reached: EvolutionStage = 1;
  if (xp >= stage2Xp) reached = 2;
  if (reached === 2 && xp >= stage3Xp && stars >= stage3MinStars) reached = 3;
  return reached > current ? reached : current;
}

/** E-3: Daten der Stufe `stage` (2 oder 3) im Ast `branch`; Stufe 1 ist die Grundform und hat keine. */
export function evolutionStageData(evolution: EvolutionData, branch: EvolutionBranch, stage: 2 | 3): EvolutionStageData {
  return evolution.branches[branch].stages[stage === 2 ? "2" : "3"];
}

/** E-2, E-4: aktuelle Evolutionsstufe einer Einheit (ohne Evolutionszustand Stufe 1). */
export function unitEvolutionStage(unit: Pick<Unit, "evolution">): EvolutionStage {
  return unit.evolution?.stage ?? 1;
}

/** E-4: Steht für die Einheit eine Astwahl an? Bereite Evolution und noch kein Ast (nur beim Übergang 1 → 2). */
export function evolutionChoiceOpen(unit: Pick<Unit, "evolution">): boolean {
  return unit.evolution !== undefined && unit.evolution.ready !== null && unit.evolution.branch === null;
}

/** E-3, E-4: der für die Werte nötige Teil des Evolutionszustands (Stufe und Ast). */
export type EvolutionForm = Pick<UnitEvolution, "stage" | "branch">;

/**
 * E-3, E-6 (V1c): Daten der wirksamen Evolutionsstufe einer Einheit oder `null`. Wirksam ist eine Stufe erst, wenn
 * sie erreicht **und** ein Ast gewählt ist (eine nur „bereite“ Evolution wirkt noch nicht, E-4). Stufe 3 ersetzt
 * Stufe 2 (F82 a). Nur bei eingeschaltetem Schalter und nur für Karten-Einheiten mit Ästen (E-1).
 */
export function activeEvolutionStage(
  data: GameData,
  unit: Pick<Unit, "kind" | "sourceId"> & { evolution?: EvolutionForm | undefined },
): EvolutionStageData | null {
  const evo = unit.evolution;
  if (!evo || evo.stage < 2 || evo.branch === null || !evolutionEnabled(data.config)) return null;
  const evolution = evolutionData(data, unit);
  if (!evolution) return null;
  return evolutionStageData(evolution, evo.branch, evo.stage as 2 | 3);
}

/**
 * E-6 (V1c, F82 b): ★1-Werte der Karte plus Wertzuschläge der Stufe (ganzzahlig, auch negativ, mit denselben
 * Untergrenzen wie andere Zuschläge: Leben, Reichweite und Intervalle mindestens 1, sonst mindestens 0). Angriff,
 * Leben und Durchbruch skaliert danach der Sternfaktor (`unitStats`), die Evolution wirkt also zusätzlich zu ihm.
 */
export function evolvedBaseStats(config: ConfigData, base: UnitStats, stage: EvolutionStageData | null): UnitStats {
  if (!stage?.stats) return base;
  return addStatBonuses(config, base, stage.stats);
}

/** E-3 (V1c): Schlüsselwörter der Karte plus die der Stufe, ohne Doppelte, in der Reihenfolge des ersten Auftretens. */
export function evolvedKeywords(base: readonly Keyword[], stage: EvolutionStageData | null): readonly Keyword[] {
  if (!stage?.keywords?.length) return base;
  return [...new Set([...base, ...stage.keywords])];
}

/** E-3 (V1c): Fähigkeiten der Karte plus die der Stufe (danach, in Datenreihenfolge). */
export function evolvedAbilities(base: readonly Ability[], stage: EvolutionStageData | null): readonly Ability[] {
  if (!stage?.abilities?.length) return base;
  return [...base, ...stage.abilities];
}

function unitsById(state: GameState): Unit[] {
  return Object.values(state.units).sort((a, b) => a.id - b.id);
}

/** Entwickelt die Einheit Stufe für Stufe bis `target` im Ast `branch`, ein Ereignis je Stufe (E-4). */
function evolveTo(state: GameState, evolution: EvolutionData, unit: Unit, evo: UnitEvolution, branch: EvolutionBranch, target: 2 | 3, auto: boolean): void {
  evo.branch = branch;
  while (evo.stage < target) {
    const stage = (evo.stage + 1) as 2 | 3;
    evo.stage = stage;
    if (evo.ready !== null && stage >= evo.ready) evo.ready = null;
    emit(state, {
      type: "unit_evolved",
      player: unit.owner,
      unitId: unit.id,
      stage,
      branch,
      name: evolutionStageData(evolution, branch, stage).name,
      auto,
    });
  }
}

/**
 * E-4: Rundenende (R-12, nach der Kampfauswertung). Jede Einheit, die nach ihren XP und Sternen eine neue Stufe
 * erreicht (E-2), bekommt eine bereite Evolution (Ereignis `evolution_ready`); den Ast wählt der Spieler in der
 * nächsten Planung. Hat die Einheit schon einen Ast (Stufe 2 → 3), gibt es nichts zu wählen: Stufe 3 folgt dem Ast
 * und wird sofort wirksam (R-1.9, so früh wie möglich; F83). Nur bei eingeschaltetem Schalter, nach Einheiten-ID.
 */
export function markEvolutionsReady(state: GameState, data: GameData): void {
  if (!evolutionEnabled(data.config)) return;
  for (const unit of unitsById(state)) checkEvolution(state, data, unit);
}

/**
 * E-2, E-4, E-5: prüft, ob die Einheit nach ihren XP und Sternen eine neue Stufe erreicht hat. Ohne Ast wird die
 * Evolution „bereit“ (Ereignis `evolution_ready`, Astwahl folgt), mit Ast geht sie sofort weiter (`unit_evolved`
 * mit `auto: true`, F83 a). Gemeinsam für das Rundenende (E-4) und direkt nach dem Verschmelzen (E-5).
 */
function checkEvolution(state: GameState, data: GameData, unit: Unit): void {
  const evolution = evolutionData(data, unit);
  if (!evolution) return;
  const current = unitEvolutionStage(unit);
  const reached = reachedEvolutionStage(data.config, unit.xp, unit.stars, current);
  const evo: UnitEvolution = unit.evolution ?? { stage: 1, branch: null, ready: null };
  if (reached <= current || reached <= (evo.ready ?? current)) return;
  const target = reached as 2 | 3;
  unit.evolution = evo;
  if (evo.branch !== null) {
    evolveTo(state, evolution, unit, evo, evo.branch, target, true);
    return;
  }
  evo.ready = target;
  emit(state, { type: "evolution_ready", player: unit.owner, unitId: unit.id, stage: target });
}

/** E-5: höchste Stufe zuerst, dann meiste XP, dann kleinste ID. */
function byStageThenXpThenId(a: Unit, b: Unit): number {
  return unitEvolutionStage(b) - unitEvolutionStage(a) || b.xp - a.xp || a.id - b.id;
}

/**
 * E-5 (V1d): Evolutionszustand des Ergebnisses beim Verschmelzen von `merged` (Werte vor dem Verschmelzen). Das
 * Ergebnis übernimmt Stufe, Ast und eine bereite Evolution der beteiligten Einheit mit der höchsten Stufe, bei
 * Gleichstand der mit den meisten XP, dann der kleinsten ID (F84). `undefined` = kein Evolutionszustand (Stufe 1,
 * nichts bereit) sowie immer bei ausgeschaltetem Schalter oder ohne Äste.
 */
export function mergedEvolution(data: GameData, merged: readonly Unit[]): UnitEvolution | undefined {
  if (!evolutionEnabled(data.config)) return undefined;
  const first = merged[0];
  if (!first || !evolutionData(data, first)) return undefined;
  const winner = [...merged].sort(byStageThenXpThenId)[0];
  if (!winner?.evolution) return undefined;
  return { ...winner.evolution };
}

/**
 * E-5 (V1d): direkt nach dem Verschmelzen (Ereignis `units_merged` schon gesendet) prüfen, ob die verschmolzene
 * Einheit mit den addierten XP und dem neuen Stern eine weitere Stufe erreicht (R-1.9, so früh wie möglich).
 */
export function checkEvolutionAfterMerge(state: GameState, data: GameData, unit: Unit): void {
  if (!evolutionEnabled(data.config)) return;
  checkEvolution(state, data, unit);
}

/**
 * E-4: Aktion `chooseEvolution(unitId, branch)` in der Planung: wählt den Ast einer bereiten Evolution (nur beim
 * Übergang von Stufe 1 zu 2) und entwickelt die Einheit sofort, bei bereiter Stufe 3 gleich weiter im selben Ast.
 */
export function chooseEvolution(state: GameState, data: GameData, player: PlayerIndex, unitId: unknown, branch: unknown): RejectionReason | null {
  if (typeof unitId !== "number") return "malformed";
  const unit = state.units[unitId];
  if (!unit) return "unknownUnit";
  if (unit.owner !== player) return "notOwnUnit";
  const evolution = evolutionData(data, unit);
  const evo = unit.evolution;
  if (!evolution || !evo || evo.ready === null || evo.branch !== null) return "evolutionNotReady";
  if (typeof branch !== "string") return "malformed";
  if (!(EVOLUTION_BRANCHES as readonly string[]).includes(branch)) return "unknownBranch";
  evolveTo(state, evolution, unit, evo, branch as EvolutionBranch, evo.ready, false);
  return null;
}

/**
 * E-4: Ohne Wahl wird beim Aufdecken Ast A genommen – so früh wie möglich (R-1.9), direkt nach dem Abschnitt
 * `play`, wie die automatische Astwahl des Anführers (R-7.7). Nur Einheiten des Spielers, nach Einheiten-ID.
 */
export function autoChooseEvolutions(state: GameState, data: GameData, player: PlayerIndex): void {
  if (!evolutionEnabled(data.config)) return;
  for (const unit of unitsById(state)) {
    if (unit.owner !== player || !evolutionChoiceOpen(unit)) continue;
    const evolution = evolutionData(data, unit);
    const evo = unit.evolution;
    if (!evolution || !evo || evo.ready === null) continue;
    evolveTo(state, evolution, unit, evo, "A", evo.ready, true);
  }
}
