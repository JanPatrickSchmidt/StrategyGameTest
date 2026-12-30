/**
 * Einheiten-Figuren (C2b): reine Logik ohne Babylon. Bestimmt aus der Sicht des Spielers, welche Einheit mit
 * welcher Form wo auf dem Brett steht. `scene.ts` zeichnet nur, was hier herauskommt.
 *
 * Formen nach Einheitenart (Lesbarkeit vor Schönheit, `docs/stil/visuelle-richtung.md`):
 * - `leader`: Anführer, hohe Figur mit Kopf, auf jedem Brett genau eine je Spieler.
 * - `melee`: Karten-Einheit mit Reichweite 1 (Nahkampf), gedrungener Block.
 * - `ranged`: Karten-Einheit mit Reichweite über 1 (Fernkampf), Kegel.
 * - `token`: beschworenes Token (R-1.4), kleine Kugel.
 *
 * C2c: Jede Figur trägt Sterne bzw. Anführer-Stufe und Lebenspunkte für die Anzeige über der Figur.
 * V3b (E-8): Karten-Einheiten tragen ihre Evolutionsform (Stufe und Ast) und eine bereite Evolution.
 */
import { type GameData, type PlayerIndex, type PlayerView, type Unit, type UnitId, type UnitLocation, unitBaseStats } from "@game/engine";
import { type BoardLayout, locationPosition, type WorldPoint } from "./boardLayout";
import { type FigureEvolution, evolutionTag, figureModelKey } from "./figureModel";

export type FigureShape = "leader" | "melee" | "ranged" | "token";

export interface UnitFigure {
  unitId: UnitId;
  owner: PlayerIndex;
  shape: FigureShape;
  /** G2a: Schlüssel der Figur im Figuren-Paket (`figureModel.ts`). */
  modelKey: string;
  kind: Unit["kind"];
  stars: 1 | 2 | 3;
  /** C2c: Lebenspunkte für die Anzeige (`unitDisplayHp`). */
  hp: number;
  /** C2c: Stufe des Anführers (nur bei `kind === "leader"`). */
  leaderLevel?: number;
  wounded: boolean;
  /** V3b (E-8): entwickelte Form (Stufe 2/3 mit Ast); fehlt = Grundform. */
  evolution?: FigureEvolution;
  /** V3b (E-4, E-8): am Rundenende erreichte Stufe, deren Astwahl bzw. Wirkung in der Planung folgt. */
  evolutionReady?: 2 | 3;
  zone: UnitLocation["zone"];
  position: WorldPoint;
}

/** Form einer Einheit; Karten-Einheiten nach Reichweite aus den Kartendaten. */
export function figureShape(data: GameData, unit: Pick<Unit, "kind" | "sourceId">): FigureShape {
  if (unit.kind === "leader") return "leader";
  if (unit.kind === "token") return "token";
  const card = data.cards.get(unit.sourceId);
  if (card && card.type === "unit" && card.stats.range > 1) return "ranged";
  return "melee";
}

/**
 * Alle sichtbaren Figuren nach Einheiten-ID sortiert. Einheiten in einer Zone, die gerade an keinem Kampf
 * teilnimmt (`locationPosition` liefert `null`), werden nicht gezeichnet.
 */
export function unitFigures(data: GameData, view: PlayerView, layout: BoardLayout): UnitFigure[] {
  const figures: UnitFigure[] = [];
  const units = Object.values(view.units).sort((a, b) => a.id - b.id);
  for (const unit of units) {
    const position = locationPosition(layout, unit.owner, unit.location);
    if (!position) continue;
    figures.push({
      unitId: unit.id,
      owner: unit.owner,
      shape: figureShape(data, unit),
      modelKey: figureModelKey(unit.kind, unit.sourceId),
      kind: unit.kind,
      stars: unit.stars,
      hp: unitDisplayHp(data, view, unit),
      ...(unit.kind === "leader" ? { leaderLevel: view.players[unit.owner]?.leader.level ?? 1 } : {}),
      wounded: unit.wounded,
      ...unitEvolutionDisplay(unit),
      zone: unit.location.zone,
      position,
    });
  }
  return figures;
}

/**
 * V3b (E-2, E-4, E-8): Evolutionsform und bereite Evolution einer Einheit für die Anzeige. Eine Form gibt es nur
 * für Karten-Einheiten ab Stufe 2 mit gewähltem Ast (Tokens und Anführer entwickeln sich nicht, E-1).
 */
export function unitEvolutionDisplay(unit: Pick<Unit, "kind" | "evolution">): { evolution?: FigureEvolution; evolutionReady?: 2 | 3 } {
  const evo = unit.evolution;
  if (unit.kind !== "card" || !evo) return {};
  return {
    ...(evo.stage >= 2 && evo.branch ? { evolution: { stage: evo.stage as 2 | 3, branch: evo.branch } } : {}),
    ...(evo.ready ? { evolutionReady: evo.ready } : {}),
  };
}

/**
 * Schlüssel der Mesh-Vorlage: gleiche Figur (seit G2a je Einheit, sonst Form), gleiche Sternstufe, gleiche
 * Evolutionsform (V3b), gleicher Besitzer und gleicher Verwundungszustand teilen eine Vorlage.
 */
export function figureSourceKey(
  figure: Pick<UnitFigure, "shape" | "owner" | "wounded"> & { modelKey?: string; stars?: 1 | 2 | 3; evolution?: FigureEvolution | undefined },
): string {
  const evo = figure.evolution ? `-e${evolutionTag(figure.evolution)}` : "";
  return `${figure.modelKey ?? figure.shape}-${figure.stars ?? 1}${evo}-${figure.owner}${figure.wounded ? "-w" : ""}`;
}

/** G2a: Schlüssel der Figur eines Kämpfers oder einer neuen Einheit der Wiedergabe (Form und Quelle bekannt). */
export function modelKeyForShape(shape: FigureShape, sourceId: string): string {
  return figureModelKey(shape === "leader" ? "leader" : shape === "token" ? "token" : "card", sourceId);
}

/**
 * C2c: Lebenspunkte einer Einheit außerhalb des Kampfes, so wie sie in den nächsten Kampf geht, bevor
 * Rundenwirkungen greifen: Grundwert aus den Daten mit Sternfaktor (R-15.2), Ersatzwerte beschworener Tokens,
 * Anführer-Stufe 3 (R-16.3) und dauerhafte Buffs. Seit P11 direkt aus `unitBaseStats` der Engine, auf der auch
 * `fighterForUnit` aufbaut; Vorkampf-Zauber und Rassen-Resonanz (erst zu Beginn der Kampfphase) zählen nicht mit.
 */
export function unitDisplayHp(data: GameData, view: PlayerView, unit: Unit): number {
  return unitBaseStats(data, unit, view.players[unit.owner]?.leader.level ?? 1).hp;
}

/** V3b (E-8): Markierung einer bereiten Evolution im Schild über der Figur. */
export const EVOLUTION_READY_MARK = "Evo↑";

/**
 * C2c: Text der Anzeige über einer Figur. Karten-Einheiten und Tokens zeigen ihre Sterne, Anführer (ohne Sterne,
 * R-15.3) ihre Stufe; dahinter die Lebenspunkte mit Herz. Verwundete sind mit „verw.“ markiert.
 * V3b (E-8): Entwickelte Einheiten zeigen Stufe und Ast („St.2A“), eine bereite Evolution „Evo↑“ (bei schon entwickelten nur „↑“).
 */
export function unitBadgeText(
  figure: Pick<UnitFigure, "kind" | "stars" | "hp" | "wounded" | "leaderLevel"> & { evolution?: FigureEvolution | undefined; evolutionReady?: 2 | 3 | undefined },
): string {
  const rank = figure.kind === "leader" ? `St.${figure.leaderLevel ?? 1}` : "★".repeat(figure.stars);
  const evolved = figure.kind !== "leader" ? figure.evolution : undefined;
  const ready = figure.kind !== "leader" && figure.evolutionReady !== undefined;
  // Bereit auf eine entwickelte Form folgt nur ein Pfeil („St.2A↑“), damit das Schild kurz bleibt.
  const evo = evolved ? ` St.${evolutionTag(evolved)}${ready ? "↑" : ""}` : ready ? ` ${EVOLUTION_READY_MARK}` : "";
  return `${rank}${evo} ${figure.hp}♥${figure.wounded ? " verw." : ""}`;
}
