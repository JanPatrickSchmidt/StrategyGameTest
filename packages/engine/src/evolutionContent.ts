/**
 * Inhalts-Prüfung der Evolutions-Äste (V2a, Spec E-6/E-7): Leitplanken für die von Agenten entworfenen Äste.
 *
 * - E-7: Äste sind als Entwurf markiert (`draft: true`), die beiden Äste haben verschiedene Namen und führen in
 *   verschiedene Richtungen (Schlüsselwörter/Fähigkeiten der Stufe 2 unterscheiden sich).
 * - E-6 (Richtwerte): Stufe 2 ungefähr +40 % auf die Werte plus **genau ein** neues Schlüsselwort oder eine neue Fähigkeit;
 *   Stufe 3 ungefähr +80 % plus eine stärkere oder größere Fähigkeit.
 *
 * Gemessen werden die Werte als Summe aus Angriff und Leben der ★1-Grundform („Kampfwert“). Die Richtwerte sind
 * Leitplanken mit Spielraum (`EVOLUTION_VALUE_BOUNDS`); ob die Äste im Kampf passen, prüft die Kalibrierung.
 * Rein: liest nur die Kartendaten.
 */
import type { EvolutionStageData, UnitCard } from "./dataTypes";
import { EVOLUTION_BRANCHES } from "./dataTypes";

/** Spielraum um die Richtwerte aus E-6 (+40 % bzw. +80 % auf Angriff + Leben der Grundform). */
export const EVOLUTION_VALUE_BOUNDS = {
  "2": { min: 0.25, max: 0.75 },
  "3": { min: 0.55, max: 1.25 },
} as const;

/** Angriff + Leben der ★1-Grundform. */
export function baseCombatValue(card: UnitCard): number {
  return card.stats.attack + card.stats.hp;
}

/** Zuschlag einer Stufe auf Angriff + Leben (★1-Werte). */
export function stageCombatGain(stage: EvolutionStageData): number {
  return (stage.stats?.attack ?? 0) + (stage.stats?.hp ?? 0);
}

/** Anzahl neuer Schlüsselwörter und Fähigkeiten einer Stufe. */
function extras(stage: EvolutionStageData): number {
  return (stage.keywords?.length ?? 0) + (stage.abilities?.length ?? 0);
}

function extrasKey(stage: EvolutionStageData): string {
  return JSON.stringify({ k: stage.keywords ?? [], a: stage.abilities ?? [] });
}

/** Verstöße gegen die Leitplanken (leer = in Ordnung). Karten ohne Äste liefern einen Verstoß. */
export function evolutionContentIssues(card: UnitCard): string[] {
  const evo = card.evolution;
  const issues: string[] = [];
  const at = (where: string, message: string) => issues.push(`${card.id}${where}: ${message}`);
  if (!evo) {
    at("", "keine Äste (E-7)");
    return issues;
  }
  if (evo.draft !== true) at("", "nicht als Entwurf markiert (E-7: draft true)");
  const base = baseCombatValue(card);
  for (const branch of EVOLUTION_BRANCHES) {
    const b = evo.branches[branch];
    const s2 = b.stages["2"];
    const s3 = b.stages["3"];
    if (b.name.trim() === "") at(` Ast ${branch}`, "ohne Namen");
    if (s2.name.trim() === "" || s3.name.trim() === "") at(` Ast ${branch}`, "Stufe ohne Namen");
    if (s2.name === s3.name) at(` Ast ${branch}`, "Stufe 2 und 3 heißen gleich");
    for (const [key, stage] of [["2", s2], ["3", s3]] as const) {
      const ratio = base > 0 ? stageCombatGain(stage) / base : 0;
      const bounds = EVOLUTION_VALUE_BOUNDS[key];
      if (ratio < bounds.min || ratio > bounds.max) {
        at(` Ast ${branch} Stufe ${key}`, `Angriff+Leben +${Math.round(ratio * 100)} % außerhalb ${bounds.min * 100}–${bounds.max * 100} % (E-6)`);
      }
      for (const kw of stage.keywords ?? []) {
        if ((card.keywords ?? []).includes(kw)) at(` Ast ${branch} Stufe ${key}`, `Schlüsselwort ${kw} hat die Karte schon`);
      }
    }
    if (extras(s2) !== 1) at(` Ast ${branch} Stufe 2`, `${extras(s2)} neue Schlüsselwörter/Fähigkeiten, erwartet genau eine (E-6)`);
    if (extras(s3) < 1) at(` Ast ${branch} Stufe 3`, "keine Schlüsselwörter/Fähigkeiten (E-6)");
    if (stageCombatGain(s3) < stageCombatGain(s2)) at(` Ast ${branch} Stufe 3`, "schwächere Werte als Stufe 2");
    if (extrasKey(s3) === extrasKey(s2)) at(` Ast ${branch} Stufe 3`, "Fähigkeit nicht stärker als in Stufe 2 (E-6)");
  }
  const { A, B } = evo.branches;
  if (A.name === B.name) at("", "beide Äste heißen gleich (E-7)");
  if (extrasKey(A.stages["2"]) === extrasKey(B.stages["2"])) at("", "beide Äste bringen in Stufe 2 dasselbe (E-7: verschiedene Richtungen)");
  return issues;
}
