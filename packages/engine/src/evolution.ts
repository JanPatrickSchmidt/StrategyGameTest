/**
 * Evolution: Grundlagen (V1a, Spec erweiterungen.md E-1, E-2, E-3).
 *
 * Alles hier ist hinter dem Schalter `config.features.evolution` (Standard aus). Dieser Teil enthält nur reine
 * Abfragen: ob der Schalter an ist, welche Einheiten sich entwickeln können und welche Stufe eine Einheit nach ihren
 * XP und Sternen erreicht hat. Bereitschaft am Rundenende, Astwahl, Werte und Verschmelzen folgen in V1b bis V1d.
 */
import type { ConfigData, GameData } from "./data";
import type { EvolutionBranch, EvolutionData, EvolutionStageData } from "./dataTypes";
import type { Unit } from "./state";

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
