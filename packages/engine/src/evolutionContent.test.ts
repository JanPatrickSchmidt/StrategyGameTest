import { describe, expect, it } from "vitest";
import { createCombat, type FighterInit, fighterFromData, stepCombat } from "./combat";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import { EVOLUTION_BRANCHES, type EvolutionBranch, type UnitCard } from "./dataTypes";
import { type DeferredEffect, effectHooks } from "./effects";
import { activeEvolutionStage } from "./evolution";
import { baseCombatValue, EVOLUTION_VALUE_BOUNDS, evolutionContentIssues, stageCombatGain } from "./evolutionContent";
import { frontArenaSize, frontToArena } from "./hex";
import { runFrontCombats } from "./fronts";
import { runRoundStartEffects } from "./aftermath";
import { advance } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type GameState, getPlayer, PLAYER_INDICES, type Unit, type UnitEvolution, type UnitId, type UnitLocation } from "./state";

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

/** Ein Frontkampf: die Einheit (mit Evolutionszustand) und ein Rekrut gegen drei gleiche Gegner (Standard Rekruten); liefert die Kampfereignisse. */
function fightFull(cardId: string, stars: 1 | 2, evolution: UnitEvolution | undefined, enemy = "recruit"): { events: string; deferred: DeferredEffect[] } {
  const zone = ON.config.arenas.frontZone;
  const inits: FighterInit[] = [
    fighterFromData(ON, { id: 1, team: 0, kind: "card", sourceId: cardId, stars, evolution, pos: frontToArena("first", { col: 1, row: 1 }, zone) }),
    fighterFromData(ON, { id: 2, team: 0, kind: "card", sourceId: "recruit", stars: 1, pos: frontToArena("first", { col: 2, row: 1 }, zone) }),
    ...[0, 1, 2].map((col, i) => fighterFromData(ON, { id: 3 + i, team: 1, kind: "card", sourceId: enemy, stars: 1, pos: frontToArena("second", { col, row: 1 }, zone) })),
  ];
  const { hooks, deferred } = effectHooks(ON);
  const sim = createCombat(ON.config, frontArenaSize(zone), inits, hooks);
  let steps = 0;
  while (stepCombat(sim)) steps++;
  expect(sim.ended).toBe(true);
  expect(steps).toBeLessThanOrEqual(ON.config.combat.maxTicks + 1);
  return { events: JSON.stringify(sim.events), deferred };
}

function fight(cardId: string, stars: 1 | 2, evolution: UnitEvolution | undefined, enemy = "recruit"): string {
  return fightFull(cardId, stars, evolution, enemy).events;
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

/** V2b: Königreich-Karten der Goblins und Menschen. */
const V2B_CARDS = ["spark_rider", "goblin_skirmisher", "tinker", "mercenary", "curse_weaver", "bounty_hunter"];

/** Partie in der Planung der ersten Runde mit eingeschalteter Evolution, alle Anführer in der Reserve (leere Fronten). */
function emptyBoardOn(seed = 5): GameState {
  const state = createGame(ON, defaultLeaders(ON), seed);
  advance(state, ON);
  for (const p of PLAYER_INDICES) (state.units[getPlayer(state, p).leader.unitId] as Unit).location = { zone: "reserve", slot: 0 };
  return state;
}

/** Legt eine Karten-Einheit mit Evolutionszustand auf die rechte Frontzone von Spieler 0 (Gegner: Spieler 1, leere Front). */
function placeEvolved(state: GameState, sourceId: string, evolution: UnitEvolution): UnitId {
  const id = state.nextUnitId++;
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId: sourceId, owner: 0 };
  const location: UnitLocation = { zone: "right", cell: { col: 2, row: 0 } };
  state.units[id] = { id, owner: 0, kind: "card", sourceId, cardInstanceIds: [instance], stars: 1, xp: 0, wounded: false, restedInReserve: false, location, evolution };
  return id;
}

describe("V2b Evolution: Äste der Goblins und Menschen (E-7, E-6)", () => {
  it("E-7/V2b: Funkenreiter, Goblin-Plänkler, Kesselflicker, Söldner, Fluchweber und Kopfgeldjäger haben Äste A und B, als Entwurf markiert", () => {
    for (const id of V2B_CARDS) {
      const card = data.cards.get(id);
      if (!card || card.type !== "unit") throw new Error(`${id} fehlt`);
      expect(card.evolution?.draft, id).toBe(true);
      expect(evolutionContentIssues(card), id).toEqual([]);
      const { A, B } = card.evolution?.branches ?? {};
      expect(A?.name, id).not.toBe(B?.name);
    }
  });

  it("E-6: Werte der V2b-Äste – Stufe 2 und 3 im Spielraum um +40 % bzw. +80 % auf Angriff + Leben", () => {
    for (const id of V2B_CARDS) {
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

  it("M5: Schalter aus – die V2b-Äste wirken nicht", () => {
    const evolution: UnitEvolution = { stage: 3, branch: "B", ready: null };
    for (const id of V2B_CARDS) expect(activeEvolutionStage(data, { kind: "card", sourceId: id, evolution })).toBeNull();
  });

  it("E-3/E-6: jede Stufe jedes Astes der V2b-Karten läuft im Kampf durch und verändert den Kampf", () => {
    // Gegner: drei Champions der Arena, damit auch hintere Einheiten (Fluchweber) getroffen werden.
    const enemy = "arena_champion";
    for (const id of V2B_CARDS) {
      const plain1 = fight(id, 1, undefined, enemy);
      const plain2 = fight(id, 2, undefined, enemy);
      for (const branch of EVOLUTION_BRANCHES as readonly EvolutionBranch[]) {
        expect(fight(id, 1, { stage: 2, branch, ready: null }, enemy), `${id} ${branch}2`).not.toBe(plain1);
        expect(fight(id, 2, { stage: 3, branch, ready: null }, enemy), `${id} ${branch}3`).not.toBe(plain2);
      }
    }
  });

  it("E-3: neue Kampf-Fähigkeiten der V2b-Äste lösen aus (Funkenflug, Goblins, Schild, Blutrausch, Fluchblitz)", () => {
    type Ev = { type: string; source?: number | null; summoner?: number | null; kind?: string };
    const byUnit1 = (events: string, type: string, extra: (e: Ev) => boolean = () => true) =>
      (JSON.parse(events) as Ev[]).some((e) => e.type === type && (e.source ?? e.summoner) === 1 && extra(e));
    const ability = (e: Ev) => e.kind === "ability";
    // Funkenreiter A: Sieg → 1 Schaden am nächsten Gegner.
    expect(byUnit1(fight("spark_rider", 1, { stage: 2, branch: "A", ready: null }), "combat_damage", ability)).toBe(true);
    expect(byUnit1(fight("spark_rider", 1, undefined), "combat_damage", ability)).toBe(false);
    // Goblin-Plänkler A: beim Tod ein Goblin (gegen starke Gegner, damit er stirbt).
    expect(byUnit1(fight("goblin_skirmisher", 1, { stage: 2, branch: "A", ready: null }, "arena_champion"), "combat_unit_summoned")).toBe(true);
    // Goblin-Plänkler B Stufe 3: Schild zu Kampfbeginn.
    expect(byUnit1(fight("goblin_skirmisher", 2, { stage: 3, branch: "B", ready: null }), "combat_shielded")).toBe(true);
    // Kesselflicker A: zwei Goblins statt einem.
    const summons = (events: string) => (JSON.parse(events) as Ev[]).filter((e) => e.type === "combat_unit_summoned" && e.summoner === 1).length;
    expect(summons(fight("tinker", 1, undefined))).toBe(1);
    expect(summons(fight("tinker", 1, { stage: 2, branch: "A", ready: null }))).toBe(2);
    expect(summons(fight("tinker", 2, { stage: 3, branch: "A", ready: null }))).toBe(3);
    // Kesselflicker B: Mana voll → Schild.
    expect(byUnit1(fight("tinker", 1, { stage: 2, branch: "B", ready: null }, "squire"), "combat_shielded")).toBe(true);
    // Söldner A: Sieg → Angriff +1; B: Schild für den benachbarten Rekruten.
    expect(byUnit1(fight("mercenary", 1, { stage: 2, branch: "A", ready: null }), "combat_buffed")).toBe(true);
    expect(byUnit1(fight("mercenary", 1, { stage: 2, branch: "B", ready: null }), "combat_shielded")).toBe(true);
    // Fluchweber A: Mana voll (Mana-Maximum −10) → Fluchblitz (Fähigkeitsschaden).
    expect(byUnit1(fight("curse_weaver", 1, { stage: 2, branch: "A", ready: null }, "squire"), "combat_damage", ability)).toBe(true);
    expect(byUnit1(fight("curse_weaver", 2, { stage: 3, branch: "A", ready: null }, "squire"), "combat_damage", ability)).toBe(true);
    // Kopfgeldjäger A: Sieg → Gold (nach dem Kampf vorgemerkt).
    const { deferred } = fightFull("bounty_hunter", 1, { stage: 2, branch: "A", ready: null });
    expect(deferred.some((d) => d.unit === 1 && d.trigger === "onKill" && d.effect.op === "gainGold")).toBe(true);
    // Kopfgeldjäger B: Verwunden beim Sieg.
    expect(byUnit1(fight("bounty_hunter", 1, { stage: 2, branch: "B", ready: null }), "combat_unit_wounded")).toBe(true);
  });

  it("E-3/R-10.3: Frontsieg-Äste stehlen Gold und verteilen Flüche (Raubreiter, Fluchzöllner, Seelenpfänder)", () => {
    const run = (sourceId: string, evolution: UnitEvolution) => {
      const state = emptyBoardOn();
      getPlayer(state, 1).treasury = 5;
      placeEvolved(state, sourceId, evolution);
      const start = state.log.length;
      runFrontCombats(state, ON);
      return {
        stolen: state.log.slice(start).filter((e) => e.type === "gold_stolen").reduce((s, e) => s + (e.type === "gold_stolen" ? e.amount : 0), 0),
        curses: state.log.slice(start).filter((e) => e.type === "curse_given").length,
      };
    };
    expect(run("spark_rider", { stage: 2, branch: "B", ready: null })).toEqual({ stolen: 1, curses: 0 });
    expect(run("spark_rider", { stage: 3, branch: "B", ready: null })).toEqual({ stolen: 2, curses: 0 });
    expect(run("curse_weaver", { stage: 2, branch: "B", ready: null })).toEqual({ stolen: 1, curses: 1 });
    expect(run("curse_weaver", { stage: 3, branch: "B", ready: null })).toEqual({ stolen: 1, curses: 2 });
    // Ohne gewählten Ast (nur bereit) wirkt nichts zusätzlich (E-3).
    expect(run("curse_weaver", { stage: 1, branch: null, ready: 2 })).toEqual({ stolen: 0, curses: 1 });
  });
});

/** V2c: Königreich-Karten der Zwerge und Elfen. */
const V2C_CARDS = ["shieldwall_veteran", "runesmith", "thunder_gun", "ranger", "blade_dancer", "moon_priestess"];

describe("V2c Evolution: Äste der Zwerge und Elfen (E-7, E-6)", () => {
  it("E-7/V2c: Schildwall-Veteran, Runenschmied, Donnerbüchse, Waldläuferin, Klingentänzerin und Mondpriesterin haben Äste A und B, als Entwurf markiert", () => {
    for (const id of V2C_CARDS) {
      const card = data.cards.get(id);
      if (!card || card.type !== "unit") throw new Error(`${id} fehlt`);
      expect(card.evolution?.draft, id).toBe(true);
      expect(evolutionContentIssues(card), id).toEqual([]);
      const { A, B } = card.evolution?.branches ?? {};
      expect(A?.name, id).not.toBe(B?.name);
    }
  });

  it("E-6: Werte der V2c-Äste – Stufe 2 und 3 im Spielraum um +40 % bzw. +80 % auf Angriff + Leben", () => {
    for (const id of V2C_CARDS) {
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

  it("M5: Schalter aus – die V2c-Äste wirken nicht", () => {
    const evolution: UnitEvolution = { stage: 3, branch: "A", ready: null };
    for (const id of V2C_CARDS) expect(activeEvolutionStage(data, { kind: "card", sourceId: id, evolution })).toBeNull();
  });

  it("E-3/E-6: jede Stufe jedes Astes der V2c-Karten läuft im Kampf durch und verändert den Kampf", () => {
    const enemy = "arena_champion";
    for (const id of V2C_CARDS) {
      const plain1 = fight(id, 1, undefined, enemy);
      const plain2 = fight(id, 2, undefined, enemy);
      for (const branch of EVOLUTION_BRANCHES as readonly EvolutionBranch[]) {
        expect(fight(id, 1, { stage: 2, branch, ready: null }, enemy), `${id} ${branch}2`).not.toBe(plain1);
        expect(fight(id, 2, { stage: 3, branch, ready: null }, enemy), `${id} ${branch}3`).not.toBe(plain2);
      }
    }
  });

  it("E-3: neue Kampf-Fähigkeiten der V2c-Äste lösen aus (Unverwundbar, Rache, Runen, Kanone, Betäubung, Pfeile, Schleier, Mondschild, Sternenfeuer)", () => {
    type Ev = { type: string; source?: number | null; summoner?: number | null; kind?: string; stat?: string; target?: number; unit?: number };
    const parse = (events: string) => JSON.parse(events) as Ev[];
    const byUnit1 = (events: string, type: string, extra: (e: Ev) => boolean = () => true) =>
      parse(events).some((e) => e.type === type && (e.source ?? e.summoner) === 1 && extra(e));
    const count = (events: string, type: string, extra: (e: Ev) => boolean = () => true) =>
      parse(events).filter((e) => e.type === type && (e.source ?? e.summoner) === 1 && extra(e)).length;
    const ability = (e: Ev) => e.kind === "ability";
    // Schildwall-Veteran A Stufe 3: Schild zu Kampfbeginn; B: Verbündeter (Rekrut) stirbt → Angriff.
    expect(byUnit1(fight("shieldwall_veteran", 2, { stage: 3, branch: "A", ready: null }), "combat_shielded")).toBe(true);
    expect(byUnit1(fight("shieldwall_veteran", 1, { stage: 2, branch: "B", ready: null }, "arena_champion"), "combat_buffed")).toBe(true);
    expect(byUnit1(fight("shieldwall_veteran", 1, undefined, "arena_champion"), "combat_buffed")).toBe(false);
    // Runenschmied A: Panzer für mehr Verbündete (auch sich selbst) als die Grundform; B: Angriff für Nachbarn.
    const armorBuffs = (events: string) => count(events, "combat_buffed");
    expect(armorBuffs(fight("runesmith", 1, { stage: 2, branch: "A", ready: null }))).toBeGreaterThan(armorBuffs(fight("runesmith", 1, undefined)));
    expect(byUnit1(fight("runesmith", 2, { stage: 3, branch: "A", ready: null }), "combat_shielded")).toBe(true);
    expect(armorBuffs(fight("runesmith", 1, { stage: 2, branch: "B", ready: null }))).toBeGreaterThan(armorBuffs(fight("runesmith", 1, undefined)));
    // Donnerbüchse A: mehr Fähigkeitsschaden; B: Betäubung.
    const abilityHits = (events: string) => count(events, "combat_damage", ability);
    // Kanonier: Bei einer Auslösung trifft die zusätzliche Salve dasselbe Ziel ein zweites Mal im selben Tick.
    const casts = (events: string) => parse(events).filter((e) => e.type === "combat_ability" && e.unit === 1).length;
    const doubleHit = (events: string) => {
      const seen = new Set<string>();
      for (const e of parse(events) as (Ev & { tick: number })[]) {
        if (e.type !== "combat_damage" || e.source !== 1 || e.kind !== "ability") continue;
        const key = `${e.tick}:${e.target}`;
        if (seen.has(key)) return true;
        seen.add(key);
      }
      return false;
    };
    expect(casts(fight("thunder_gun", 1, undefined, "shieldwall_veteran"))).toBeGreaterThan(0);
    expect(doubleHit(fight("thunder_gun", 1, undefined, "shieldwall_veteran"))).toBe(false);
    expect(doubleHit(fight("thunder_gun", 1, { stage: 2, branch: "A", ready: null }, "shieldwall_veteran"))).toBe(true);
    // Nur die Donnerbüchse kann betäuben; das Ereignis nennt die betäubte Einheit (ein Gegner, ID 3–5).
    const stunned = (events: string) => parse(events).filter((e) => e.type === "combat_unit_stunned").map((e) => e.unit ?? 0);
    expect(stunned(fight("thunder_gun", 1, undefined, "shieldwall_veteran"))).toEqual([]);
    expect(stunned(fight("thunder_gun", 1, { stage: 2, branch: "B", ready: null }, "shieldwall_veteran")).length).toBeGreaterThan(0);
    for (const u of stunned(fight("thunder_gun", 1, { stage: 2, branch: "B", ready: null }, "shieldwall_veteran"))) expect(u).toBeGreaterThanOrEqual(3);
    // Waldläuferin A: mehr Pfeile; B: gezielter Schuss.
    // Beide Äste treffen bei einer Auslösung ein Ziel zusätzlich zum Pfeilregen der Grundform (zweiter Treffer im selben Tick).
    expect(doubleHit(fight("ranger", 1, undefined, "shieldwall_veteran"))).toBe(false);
    expect(doubleHit(fight("ranger", 1, { stage: 2, branch: "A", ready: null }, "shieldwall_veteran"))).toBe(true);
    expect(doubleHit(fight("ranger", 1, { stage: 2, branch: "B", ready: null }, "shieldwall_veteran"))).toBe(true);
    // Klingentänzerin A: Schild zu Kampfbeginn (Stufe 3 auch nach einem Sieg); B: Verwunden beim Sieg.
    expect(byUnit1(fight("blade_dancer", 1, undefined), "combat_shielded")).toBe(false);
    expect(byUnit1(fight("blade_dancer", 1, { stage: 2, branch: "A", ready: null }), "combat_shielded")).toBe(true);
    expect(count(fight("blade_dancer", 2, { stage: 3, branch: "A", ready: null }), "combat_shielded")).toBeGreaterThanOrEqual(2);
    expect(byUnit1(fight("blade_dancer", 1, { stage: 2, branch: "B", ready: null }), "combat_unit_wounded")).toBe(true);
    expect(byUnit1(fight("blade_dancer", 2, { stage: 3, branch: "B", ready: null }), "combat_buffed")).toBe(true);
    // Mondpriesterin A: mehr Schilde; B: Sternenfeuer (Fähigkeitsschaden).
    const shields = (events: string) => count(events, "combat_shielded");
    expect(shields(fight("moon_priestess", 1, { stage: 2, branch: "A", ready: null }, "shieldwall_veteran"))).toBeGreaterThan(shields(fight("moon_priestess", 1, undefined, "shieldwall_veteran")));
    expect(byUnit1(fight("moon_priestess", 1, { stage: 2, branch: "B", ready: null }, "shieldwall_veteran"), "combat_damage", ability)).toBe(true);
    expect(byUnit1(fight("moon_priestess", 1, undefined, "shieldwall_veteran"), "combat_damage", ability)).toBe(false);
  });
});

/** V2d: Klassen-Pool-Karten (teurere Karten bekommen komplexere Effekte, B-2). */
const V2D_CARDS = ["banner_bearer", "arena_champion", "archmage", "fence", "master_thief", "ancestor_pole", "soul_shepherd"];

describe("V2d Evolution: Äste der Klassen-Pool-Karten (E-7, E-6, B-2)", () => {
  it("E-7/V2d: Bannerträger, Champion der Arena, Erzmagier, Hehler, Meisterdieb, Ahnenpfahl und Seelenhirte haben Äste A und B, als Entwurf markiert", () => {
    for (const id of V2D_CARDS) {
      const card = data.cards.get(id);
      if (!card || card.type !== "unit") throw new Error(`${id} fehlt`);
      expect(card.pool, id).toMatch(/^class:/);
      expect(card.evolution?.draft, id).toBe(true);
      expect(evolutionContentIssues(card), id).toEqual([]);
      const { A, B } = card.evolution?.branches ?? {};
      expect(A?.name, id).not.toBe(B?.name);
    }
  });

  it("E-1/E-7/V2d: alle Einheitenkarten außer Tokens haben Äste und halten die Leitplanken ein", () => {
    const units = unitCards(data);
    expect(units.length).toBeGreaterThan(20);
    expect(units.filter((c) => c.evolution === undefined).map((c) => c.id)).toEqual([]);
    expect(units.flatMap((c) => evolutionContentIssues(c))).toEqual([]);
    // Alle Klassen-Pool-Einheiten sind abgedeckt.
    const classUnits = units.filter((c) => c.pool.startsWith("class:")).map((c) => c.id).sort();
    expect(classUnits).toEqual([...V2D_CARDS].sort());
  });

  it("E-7: Stufennamen sind über alle Karten eindeutig (keine Verwechslung in der Übersicht)", () => {
    const names = unitCards(data).flatMap((c) =>
      EVOLUTION_BRANCHES.flatMap((b) => {
        const st = c.evolution?.branches[b].stages;
        return st ? [st["2"].name, st["3"].name] : [];
      }),
    );
    expect(names.length).toBe(new Set(names).size);
  });

  it("E-6: Werte der V2d-Äste – Stufe 2 und 3 im Spielraum um +40 % bzw. +80 % auf Angriff + Leben", () => {
    for (const id of V2D_CARDS) {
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

  it("M5: Schalter aus – die V2d-Äste wirken nicht", () => {
    const evolution: UnitEvolution = { stage: 3, branch: "B", ready: null };
    for (const id of V2D_CARDS) expect(activeEvolutionStage(data, { kind: "card", sourceId: id, evolution })).toBeNull();
  });

  it("E-3/E-6: jede Stufe jedes Astes der V2d-Karten läuft im Kampf durch und verändert den Kampf", () => {
    const enemy = "arena_champion";
    for (const id of V2D_CARDS) {
      const plain1 = fight(id, 1, undefined, enemy);
      const plain2 = fight(id, 2, undefined, enemy);
      for (const branch of EVOLUTION_BRANCHES as readonly EvolutionBranch[]) {
        expect(fight(id, 1, { stage: 2, branch, ready: null }, enemy), `${id} ${branch}2`).not.toBe(plain1);
        expect(fight(id, 2, { stage: 3, branch, ready: null }, enemy), `${id} ${branch}3`).not.toBe(plain2);
      }
    }
  });

  it("E-3: neue Kampf-Fähigkeiten der V2d-Äste lösen aus (Banner, Schlachtruf, Arena, Feuer, Zeit, Bestechung, Assassine, Pfahl, Seelen)", () => {
    type Ev = { type: string; source?: number | null; summoner?: number | null; kind?: string; stat?: string; unit?: number; target?: number };
    const parse = (events: string) => JSON.parse(events) as Ev[];
    const count = (events: string, type: string, extra: (e: Ev) => boolean = () => true) =>
      parse(events).filter((e) => e.type === type && (e.source ?? e.summoner) === 1 && extra(e)).length;
    const ability = (e: Ev) => e.kind === "ability";
    const stat = (s: string) => (e: Ev) => e.stat === s;
    const stunned = (events: string) => parse(events).filter((e) => e.type === "combat_unit_stunned").map((e) => e.unit ?? 0);
    // Bannerträger A: Schild für den benachbarten Rekruten, Stufe 3 für alle; B: Durchbruch für alle.
    expect(count(fight("banner_bearer", 1, undefined), "combat_shielded")).toBe(0);
    expect(count(fight("banner_bearer", 1, { stage: 2, branch: "A", ready: null }), "combat_shielded")).toBe(1);
    expect(count(fight("banner_bearer", 2, { stage: 3, branch: "A", ready: null }), "combat_shielded")).toBe(2);
    expect(count(fight("banner_bearer", 1, undefined), "combat_buffed", stat("breakthrough"))).toBe(0);
    expect(count(fight("banner_bearer", 1, { stage: 2, branch: "B", ready: null }), "combat_buffed", stat("breakthrough"))).toBe(2);
    // Champion A: Sieg → Heilung (Stufe 3 auch Schild); B: Sieg → Fähigkeitsschaden an den nächsten Gegnern.
    expect(count(fight("arena_champion", 1, { stage: 2, branch: "A", ready: null }, "squire"), "combat_healed")).toBeGreaterThan(0);
    expect(count(fight("arena_champion", 2, { stage: 3, branch: "A", ready: null }, "squire"), "combat_shielded")).toBeGreaterThan(0);
    expect(count(fight("arena_champion", 1, undefined), "combat_damage", ability)).toBe(0);
    expect(count(fight("arena_champion", 1, { stage: 2, branch: "B", ready: null }), "combat_damage", ability)).toBeGreaterThan(0);
    expect(count(fight("arena_champion", 2, { stage: 3, branch: "B", ready: null }), "combat_unit_wounded")).toBeGreaterThan(0);
    // Erzmagier A: mehr Fähigkeitsschaden; B: Betäubung (nur Gegner, ID 3–5).
    const casts = (events: string) => parse(events).filter((e) => e.type === "combat_ability" && e.unit === 1).length;
    // Feuerfürst: Bei einer Auslösung trifft die Zusatz-Salve ein Ziel der Grundfähigkeit ein zweites Mal im selben Tick.
    const doubleHit = (events: string) => {
      const seen = new Set<string>();
      for (const e of parse(events) as (Ev & { tick: number })[]) {
        if (e.type !== "combat_damage" || e.source !== 1 || e.kind !== "ability") continue;
        const key = `${e.tick}:${e.target}`;
        if (seen.has(key)) return true;
        seen.add(key);
      }
      return false;
    };
    expect(doubleHit(fight("archmage", 1, undefined, "shieldwall_veteran"))).toBe(false);
    expect(doubleHit(fight("archmage", 1, { stage: 2, branch: "A", ready: null }, "shieldwall_veteran"))).toBe(true);
    expect(stunned(fight("archmage", 1, undefined, "shieldwall_veteran"))).toEqual([]);
    const timeStun = stunned(fight("archmage", 1, { stage: 2, branch: "B", ready: null }, "shieldwall_veteran"));
    expect(timeStun.length).toBeGreaterThan(0);
    for (const u of timeStun) expect(u).toBeGreaterThanOrEqual(3);
    // Hehler B: betäubt zu Kampfbeginn den nächsten Gegner, Stufe 3 die zwei nächsten.
    expect(stunned(fight("fence", 1, undefined))).toEqual([]);
    expect(stunned(fight("fence", 1, { stage: 2, branch: "B", ready: null })).length).toBe(1);
    expect(stunned(fight("fence", 2, { stage: 3, branch: "B", ready: null })).length).toBe(2);
    // Meisterdieb B: Erstschlag (Stufe 3 zusätzlich Verwunden beim Sieg).
    expect(count(fight("master_thief", 2, { stage: 3, branch: "B", ready: null }), "combat_unit_wounded")).toBeGreaterThan(0);
    expect(count(fight("master_thief", 2, undefined), "combat_unit_wounded")).toBe(0);
    // Ahnenpfahl A: Schild im Abstand 2 (auch auf sich); B: Durchbruch im Abstand 2.
    expect(count(fight("ancestor_pole", 1, { stage: 2, branch: "A", ready: null }), "combat_shielded")).toBe(2);
    expect(count(fight("ancestor_pole", 1, { stage: 2, branch: "B", ready: null }), "combat_buffed", stat("breakthrough"))).toBe(2);
    expect(count(fight("ancestor_pole", 2, { stage: 3, branch: "B", ready: null }), "combat_buffed", stat("attack"))).toBeGreaterThan(count(fight("ancestor_pole", 2, undefined), "combat_buffed", stat("attack")));
    // Seelenhirte A: Verbündeter stirbt → Schild; B: Geister zu Kampfbeginn (1 bzw. 2).
    expect(count(fight("soul_shepherd", 1, { stage: 2, branch: "A", ready: null }, "arena_champion"), "combat_shielded")).toBeGreaterThan(0);
    expect(count(fight("soul_shepherd", 1, undefined, "arena_champion"), "combat_shielded")).toBe(0);
    expect(count(fight("soul_shepherd", 1, undefined), "combat_unit_summoned")).toBe(0);
    expect(count(fight("soul_shepherd", 1, { stage: 2, branch: "B", ready: null }), "combat_unit_summoned")).toBe(1);
    expect(count(fight("soul_shepherd", 2, { stage: 3, branch: "B", ready: null }), "combat_unit_summoned")).toBe(2);
  });

  it("E-3/R-17a.1/R-10.3: Wirtschafts-Äste – Schieber (Reserve), Goldene Hand und Diebeskönig (Frontsieg)", () => {
    const treasuryGain = (state: GameState, start: number) =>
      state.log.slice(start).reduce((s, e) => s + (e.type === "gold_gained" && e.player === 0 ? e.amount : 0), 0);
    // Hehler in der Reserve: Grundform 1 Gold in den Rundenvorrat, Schieber zusätzlich 1 Gold in die Schatzkammer.
    const reserve = (evolution: UnitEvolution | undefined) => {
      const state = emptyBoardOn();
      const id = placeEvolved(state, "fence", evolution ?? { stage: 1, branch: null, ready: null });
      (state.units[id] as Unit).location = { zone: "reserve", slot: 1 };
      const start = state.log.length;
      runRoundStartEffects(state, ON);
      return treasuryGain(state, start);
    };
    expect(reserve(undefined)).toBe(0);
    expect(reserve({ stage: 2, branch: "A", ready: null })).toBe(1);
    expect(reserve({ stage: 3, branch: "A", ready: null })).toBe(1);
    expect(reserve({ stage: 2, branch: "B", ready: null })).toBe(0);
    // Frontsieg an leerer Front: Gold und gestohlenes Gold.
    const front = (sourceId: string, evolution: UnitEvolution) => {
      const state = emptyBoardOn();
      getPlayer(state, 1).treasury = 5;
      placeEvolved(state, sourceId, evolution);
      const start = state.log.length;
      runFrontCombats(state, ON);
      const stolen = state.log.slice(start).reduce((s, e) => s + (e.type === "gold_stolen" ? e.amount : 0), 0);
      return { gained: treasuryGain(state, start), stolen };
    };
    expect(front("master_thief", { stage: 1, branch: null, ready: null })).toEqual({ gained: 0, stolen: 2 });
    expect(front("master_thief", { stage: 2, branch: "A", ready: null })).toEqual({ gained: 1, stolen: 2 });
    expect(front("master_thief", { stage: 3, branch: "A", ready: null })).toEqual({ gained: 1, stolen: 3 });
    expect(front("fence", { stage: 3, branch: "A", ready: null })).toEqual({ gained: 1, stolen: 0 });
  });
});
