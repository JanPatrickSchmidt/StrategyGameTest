import { describe, expect, it } from "vitest";
import { createCombat, type FighterInit, fighterFromData, stepCombat } from "./combat";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import { EVOLUTION_BRANCHES, type EvolutionBranch, type UnitCard } from "./dataTypes";
import { effectHooks } from "./effects";
import { activeEvolutionStage } from "./evolution";
import { baseCombatValue, EVOLUTION_VALUE_BOUNDS, evolutionContentIssues, stageCombatGain } from "./evolutionContent";
import { frontArenaSize, frontToArena } from "./hex";
import type { UnitEvolution } from "./state";

const data = loadGameData();

/** Dieselben Daten mit eingeschaltetem Schalter `features.evolution`. */
function dataWithEvolution(): GameData {
  const raw = structuredClone(rawGameData());
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).evolution = true;
  return parseGameData(raw);
}
const ON = dataWithEvolution();

function unitCards(d: GameData): UnitCard[] {
  return [...d.cards.values()].filter((c): c is UnitCard => c.type === "unit" && c.pool !== "token");
}

/** Karten, deren Äste schon entworfen sind (V2a: die fünf Startkarten; die übrigen folgen in V2b–V2d). */
const V2A_CARDS = ["recruit", "squire", "apprentice", "pickpocket", "gravedigger"];

describe("V2a Evolution: Äste der Startkarten (E-7) und Leitplanken (E-6)", () => {
  it("E-7/V2a: die fünf Startkarten haben Äste A und B, als Entwurf markiert", () => {
    for (const id of V2A_CARDS) {
      const card = data.cards.get(id);
      if (!card || card.type !== "unit") throw new Error(`${id} fehlt`);
      expect(card.evolution?.draft, id).toBe(true);
      for (const branch of EVOLUTION_BRANCHES) expect(card.evolution?.branches[branch].stages["3"].name, id).toBeTruthy();
    }
  });

  it("E-1: Tokens haben weiterhin keine Äste", () => {
    for (const c of data.cards.values()) if (c.type === "unit" && c.pool === "token") expect(c.evolution, c.id).toBeUndefined();
  });

  it("E-6/E-7: alle entworfenen Äste halten die Leitplanken ein (Werte ~+40 %/+80 %, genau eine neue Fähigkeit in Stufe 2, verschiedene Richtungen)", () => {
    const withBranches = unitCards(data).filter((c) => c.evolution !== undefined);
    expect(withBranches.map((c) => c.id)).toEqual(expect.arrayContaining(V2A_CARDS));
    expect(withBranches.flatMap((c) => evolutionContentIssues(c))).toEqual([]);
  });

  it("E-6: Werte der Startkarten-Äste – Stufe 2 und 3 im Spielraum um +40 % bzw. +80 % auf Angriff + Leben", () => {
    for (const id of V2A_CARDS) {
      const card = data.cards.get(id) as UnitCard;
      for (const branch of EVOLUTION_BRANCHES) {
        const stages = card.evolution?.branches[branch].stages;
        if (!stages) throw new Error(id);
        const r2 = stageCombatGain(stages["2"]) / baseCombatValue(card);
        const r3 = stageCombatGain(stages["3"]) / baseCombatValue(card);
        expect(r2, `${id} ${branch}2`).toBeGreaterThanOrEqual(EVOLUTION_VALUE_BOUNDS["2"].min);
        expect(r2, `${id} ${branch}2`).toBeLessThanOrEqual(EVOLUTION_VALUE_BOUNDS["2"].max);
        expect(r3, `${id} ${branch}3`).toBeGreaterThanOrEqual(EVOLUTION_VALUE_BOUNDS["3"].min);
        expect(r3, `${id} ${branch}3`).toBeLessThanOrEqual(EVOLUTION_VALUE_BOUNDS["3"].max);
      }
    }
  });

  it("E-6/E-7: die Inhalts-Prüfung meldet Verstöße (Probe)", () => {
    const recruit = data.cards.get("recruit") as UnitCard;
    const evo = structuredClone(recruit.evolution);
    if (!evo) throw new Error("Rekrut ohne Äste");
    expect(evolutionContentIssues({ ...recruit, evolution: undefined })).toEqual(["recruit: keine Äste (E-7)"]);
    const broken = structuredClone(evo);
    broken.draft = false;
    broken.branches.B = structuredClone(broken.branches.A);
    broken.branches.A.stages["2"].stats = { attack: 5 };
    broken.branches.A.stages["2"].keywords = [];
    const issues = evolutionContentIssues({ ...recruit, evolution: broken });
    expect(issues).toEqual(
      expect.arrayContaining([
        "recruit: nicht als Entwurf markiert (E-7: draft true)",
        "recruit Ast A Stufe 2: Angriff+Leben +125 % außerhalb 25–75 % (E-6)",
        "recruit Ast A Stufe 2: 0 neue Schlüsselwörter/Fähigkeiten, erwartet genau eine (E-6)",
        "recruit: beide Äste heißen gleich (E-7)",
      ]),
    );
  });

  it("M5: Schalter aus – die Startkarten-Äste wirken nicht", () => {
    const evolution: UnitEvolution = { stage: 3, branch: "A", ready: null };
    for (const id of V2A_CARDS) expect(activeEvolutionStage(data, { kind: "card", sourceId: id, evolution })).toBeNull();
  });

  /** Ein Frontkampf: die Einheit (mit Evolutionszustand) und ein Rekrut gegen drei gleiche Gegner (Standard Rekruten); liefert die Kampfereignisse. */
  function fight(cardId: string, stars: 1 | 2, evolution: UnitEvolution | undefined, enemy = "recruit"): string {
    const zone = ON.config.arenas.frontZone;
    const inits: FighterInit[] = [
      fighterFromData(ON, { id: 1, team: 0, kind: "card", sourceId: cardId, stars, evolution, pos: frontToArena("first", { col: 1, row: 1 }, zone) }),
      fighterFromData(ON, { id: 2, team: 0, kind: "card", sourceId: "recruit", stars: 1, pos: frontToArena("first", { col: 2, row: 1 }, zone) }),
      ...[0, 1, 2].map((col, i) => fighterFromData(ON, { id: 3 + i, team: 1, kind: "card", sourceId: enemy, stars: 1, pos: frontToArena("second", { col, row: 1 }, zone) })),
    ];
    const sim = createCombat(ON.config, frontArenaSize(zone), inits, effectHooks(ON).hooks);
    let steps = 0;
    while (stepCombat(sim)) steps++;
    expect(sim.ended).toBe(true);
    expect(steps).toBeLessThanOrEqual(ON.config.combat.maxTicks + 1);
    return JSON.stringify(sim.events);
  }

  it("E-3/E-6: jede Stufe jedes Astes der Startkarten läuft im Kampf durch und verändert den Kampf", () => {
    for (const id of V2A_CARDS) {
      const plain1 = fight(id, 1, undefined);
      const plain2 = fight(id, 2, undefined);
      for (const branch of EVOLUTION_BRANCHES as readonly EvolutionBranch[]) {
        expect(fight(id, 1, { stage: 2, branch, ready: null }), `${id} ${branch}2`).not.toBe(plain1);
        expect(fight(id, 2, { stage: 3, branch, ready: null }), `${id} ${branch}3`).not.toBe(plain2);
      }
    }
  });

  it("E-3: neue Fähigkeiten der Startkarten-Äste lösen im Kampf aus (Schild, Stärkung, Heilung, Beschwörung)", () => {
    const has = (events: string, type: string) =>
      (JSON.parse(events) as { type: string; source?: number | null; summoner?: number | null }[]).some((e) => e.type === type && (e.source ?? e.summoner) === 1);
    expect(has(fight("recruit", 1, { stage: 2, branch: "B", ready: null }), "combat_shielded")).toBe(true);
    expect(has(fight("squire", 1, { stage: 2, branch: "B", ready: null }), "combat_buffed")).toBe(true);
    expect(has(fight("gravedigger", 1, { stage: 2, branch: "A", ready: null }, "arena_champion"), "combat_unit_summoned")).toBe(true);
    expect(has(fight("gravedigger", 1, { stage: 2, branch: "B", ready: null }), "combat_shielded")).toBe(true);
    // Der Heilschüler heilt erst, wenn sein Mana voll ist und jemand verletzt ist.
    expect(has(fight("apprentice", 1, { stage: 2, branch: "B", ready: null }, "squire"), "combat_healed")).toBe(true);
  });
});
