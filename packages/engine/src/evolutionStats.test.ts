import { describe, expect, it } from "vitest";
import { runRoundStartEffects } from "./aftermath";
import { fighterFromData } from "./combat";
import { type GameData, parseGameData, rawGameData } from "./data";
import type { EvolutionData } from "./dataTypes";
import { activeEvolutionStage, chooseEvolution } from "./evolution";
import { fighterForUnit, unitBaseStats } from "./fronts";
import { unitStats } from "./merge";
import { advance, submitPlanning } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type GameState, getPlayer, PLAYER_INDICES, type PlayerIndex, type Unit, type UnitEvolution, type UnitId, type UnitLocation } from "./state";

/** Beispiel-Äste nur für Tests (echte Äste entwerfen Agenten in V2). */
const SAMPLE: EvolutionData = {
  draft: true,
  branches: {
    A: {
      name: "Raufbold",
      stages: {
        "2": { name: "Raufbold", stats: { attack: 1, hp: 2 }, keywords: ["firstStrike"] },
        "3": { name: "Kriegshäuptling", stats: { attack: 2, hp: 4, breakthrough: 1 }, keywords: ["firstStrike", "woundOnKill"] },
      },
    },
    B: {
      name: "Hehler",
      stages: {
        "2": {
          name: "Hehler",
          stats: { hp: 3, attackInterval: -100, armor: -5 },
          abilities: [{ trigger: "onRoundStart", condition: { kind: "inReserve" }, effects: [{ op: "gainGold", amount: 1, when: "now", to: "pool" }] }],
        },
        "3": { name: "Bollwerk", stats: { hp: 6, armor: 2, range: 1 } },
      },
    },
  },
};

type RawCard = Record<string, unknown>;

/** Spieldaten mit Beispiel-Ästen an allen Einheitenkarten außer Tokens und Schalter an bzw. aus. */
function sampleData(enabled: boolean): GameData {
  const raw = structuredClone(rawGameData());
  for (const c of (raw.cards as { cards: RawCard[] }).cards) {
    if (c.type === "unit" && c.pool !== "token") c.evolution = structuredClone(SAMPLE);
  }
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).evolution = enabled;
  return parseGameData(raw);
}

const ON = sampleData(true);
const OFF = sampleData(false);
const reserve = (slot: number): UnitLocation => ({ zone: "reserve", slot });
const ORIGIN = { col: 0, row: 0 };

function inPlanning(data: GameData): GameState {
  const state = createGame(data, defaultLeaders(data), 7);
  advance(state, data);
  return state;
}

/** Legt eine Karten-Einheit direkt in die Reserve (Testaufbau). Standard: Rekrut 2/2, Durchbruch 1, Reichweite 1. */
function placeUnit(state: GameState, player: PlayerIndex, location: UnitLocation, extra: Partial<Unit> = {}): UnitId {
  const id = state.nextUnitId++;
  const cardId = extra.sourceId ?? "recruit";
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId, owner: player };
  state.units[id] = { id, owner: player, kind: "card", sourceId: cardId, cardInstanceIds: [instance], stars: 1, xp: 0, wounded: false, restedInReserve: false, location, ...extra };
  return id;
}

function unitOf(state: GameState, id: UnitId): Unit {
  const u = state.units[id];
  if (!u) throw new Error(`Einheit ${id} fehlt`);
  return u;
}

const evo = (stage: 1 | 2 | 3, branch: "A" | "B" | null, ready: 2 | 3 | null = null): UnitEvolution => ({ stage, branch, ready });
const recruit = (stars: 1 | 2 | 3, evolution?: UnitEvolution) => ({ kind: "card" as const, sourceId: "recruit", stars, evolution });

describe("V1c Evolution: Werte im Kampf und in den Anzeigen (E-3, E-6)", () => {
  it("E-6: Stufe 2 legt ihre Zuschläge auf die ★1-Werte (Rekrut 2/2 → Raufbold 3/4), übrige Werte bleiben", () => {
    expect(unitStats(ON, recruit(1, evo(2, "A")))).toEqual({ attack: 3, hp: 4, breakthrough: 1, range: 1 });
    expect(unitStats(ON, recruit(1))).toEqual({ attack: 2, hp: 2, breakthrough: 1, range: 1 });
  });

  it("E-6, R-15.2: Evolutionen wirken zusätzlich zum Sternfaktor – Zuschlag vor dem Faktor (★2: (2+1)×2 / (2+2)×2)", () => {
    const factor = ON.config.starMultiplier;
    expect(unitStats(ON, recruit(2, evo(2, "A")))).toEqual({
      attack: Math.floor(3 * factor[2] + 1e-9),
      hp: Math.floor(4 * factor[2] + 1e-9),
      breakthrough: Math.floor(1 * factor[2] + 1e-9),
      range: 1,
    });
    expect(unitStats(ON, recruit(3, evo(3, "A")))).toEqual({
      attack: Math.floor(4 * factor[3] + 1e-9),
      hp: Math.floor(6 * factor[3] + 1e-9),
      breakthrough: Math.floor(2 * factor[3] + 1e-9),
      range: 1,
    });
  });

  it("E-3, F82 a: Stufe 3 ersetzt Stufe 2 – nur die Zuschläge der erreichten Stufe zählen", () => {
    expect(unitStats(ON, recruit(2, evo(3, "B")))).toMatchObject({ hp: Math.floor((2 + 6) * ON.config.starMultiplier[2] + 1e-9), armor: 2 });
    expect(unitStats(ON, recruit(2, evo(3, "B"))).attackInterval).toBeUndefined();
  });

  it("E-6: negative Zuschläge haben Untergrenzen wie andere Zuschläge (Intervall mindestens 1, Rüstung mindestens 0)", () => {
    const stats = unitStats(ON, recruit(1, evo(2, "B")));
    expect(stats.attackInterval).toBe(1);
    expect(stats.armor).toBe(0);
    expect(stats.hp).toBe(5);
  });

  it("E-4, E-6: eine nur bereite Evolution (Stufe erreicht, noch kein Ast) wirkt noch nicht", () => {
    expect(activeEvolutionStage(ON, recruit(1, evo(1, null, 2)))).toBeNull();
    expect(unitStats(ON, recruit(1, evo(1, null, 2)))).toEqual(unitStats(ON, recruit(1)));
  });

  it("M5: Schalter aus – ein (künstlich gesetzter) Evolutionszustand ändert keine Werte, Schlüsselwörter oder Fähigkeiten", () => {
    expect(activeEvolutionStage(OFF, recruit(1, evo(3, "A")))).toBeNull();
    expect(unitStats(OFF, recruit(2, evo(3, "A")))).toEqual(unitStats(OFF, recruit(2)));
    const init = fighterFromData(OFF, { id: 1, team: 0, ...recruit(1, evo(2, "B")), pos: ORIGIN });
    expect(init.keywords).toEqual([]);
    expect(init.abilities).toEqual([]);
  });

  it("E-3: Schlüsselwörter der Stufe kommen zu denen der Karte hinzu (ohne Doppelte), Fähigkeiten dahinter", () => {
    const a3 = fighterFromData(ON, { id: 1, team: 0, ...recruit(2, evo(3, "A")), pos: ORIGIN });
    expect(a3.keywords).toEqual(["firstStrike", "woundOnKill"]);
    const b2 = fighterFromData(ON, { id: 1, team: 0, ...recruit(1, evo(2, "B")), pos: ORIGIN });
    expect(b2.abilities).toEqual(SAMPLE.branches.B.stages["2"].abilities);
    // Lehrling hat schon eine Fähigkeit: die der Stufe kommt dahinter.
    const apprentice = fighterFromData(ON, { id: 1, team: 0, kind: "card", sourceId: "apprentice", stars: 1, evolution: evo(2, "B"), pos: ORIGIN });
    const card = ON.cards.get("apprentice");
    if (!card || card.type !== "unit") throw new Error("Lehrling fehlt");
    expect(apprentice.abilities).toEqual([...(card.abilities ?? []), ...(SAMPLE.branches.B.stages["2"].abilities ?? [])]);
    expect(apprentice.hasManaAbility).toBe(true);
  });

  it("E-3, E-6: Kampfwerte (fighterForUnit) und Anzeige-Werte (unitBaseStats) zeigen dieselbe entwickelte Einheit", () => {
    const state = inPlanning(ON);
    const id = placeUnit(state, 0, reserve(0), { stars: 2, xp: 3, evolution: evo(2, "A") });
    const unit = unitOf(state, id);
    const shown = unitBaseStats(ON, unit, 1);
    const fighter = fighterForUnit(state, ON, unit, ORIGIN);
    expect(shown).toEqual(unitStats(ON, recruit(2, evo(2, "A"))));
    expect(fighter.stats.attack).toBe(shown.attack);
    expect(fighter.stats.hp).toBe(shown.hp);
    expect(fighter.keywords).toContain("firstStrike");
  });

  it("E-4, E-6: nach chooseEvolution wirken die neuen Werte sofort (Anzeige in derselben Planung)", () => {
    const state = inPlanning(ON);
    const id = placeUnit(state, 0, reserve(0), { xp: 3, evolution: evo(1, null, 2) });
    expect(unitBaseStats(ON, unitOf(state, id), 1).hp).toBe(2);
    expect(chooseEvolution(state, ON, 0, id, "A")).toBeNull();
    expect(unitBaseStats(ON, unitOf(state, id), 1)).toMatchObject({ attack: 3, hp: 4 });
  });

  it("E-3: Fähigkeiten der Stufe wirken auch außerhalb des Kampfes (onRoundStart in der Reserve gibt Gold)", () => {
    const withAbility = inPlanning(ON);
    const without = inPlanning(ON);
    placeUnit(withAbility, 0, reserve(0), { xp: 3, evolution: evo(2, "B") });
    placeUnit(without, 0, reserve(0), { xp: 3, evolution: evo(2, "A") });
    const from = withAbility.log.length;
    runRoundStartEffects(withAbility, ON);
    runRoundStartEffects(without, ON);
    const gained = withAbility.log.slice(from).filter((e) => e.type === "round_gold_gained" && e.player === 0);
    expect(gained.length).toBe(1);
    expect(withAbility.players[0]?.roundGold).toBe((without.players[0]?.roundGold ?? 0) + 1);
  });

  it("E-1: Tokens und Anführer bleiben unberührt, auch mit Evolutionszustand", () => {
    const token = fighterFromData(ON, { id: 1, team: 0, kind: "token", sourceId: "goblin_token", stars: 1, evolution: evo(2, "A"), pos: ORIGIN });
    const plain = fighterFromData(ON, { id: 1, team: 0, kind: "token", sourceId: "goblin_token", stars: 1, pos: ORIGIN });
    expect(token).toEqual(plain);
    const leaderId = defaultLeaders(ON)[0];
    if (leaderId === undefined) throw new Error("kein Anführer");
    const leader = fighterFromData(ON, { id: 1, team: 0, kind: "leader", sourceId: leaderId, stars: 1, evolution: evo(2, "A"), pos: ORIGIN });
    const leaderPlain = fighterFromData(ON, { id: 1, team: 0, kind: "leader", sourceId: leaderId, stars: 1, pos: ORIGIN });
    expect(leader).toEqual(leaderPlain);
  });

  it("E-6, R-9.1: in der Runde kämpft die Einheit mit den entwickelten Werten (combat_started meldet das höhere Leben)", () => {
    const run = (data: GameData, evolution: UnitEvolution | undefined): number | undefined => {
      const state = inPlanning(data);
      const id = placeUnit(state, 0, { zone: "left", cell: { col: 0, row: 0 } }, { xp: 3, ...(evolution ? { evolution } : {}) });
      // Gegner auf beiden Fronten, damit keine Front leer bleibt (R-10.2: leere Front ohne Simulation).
      for (const p of [1, 2, 3] as const) {
        placeUnit(state, p, { zone: "left", cell: { col: 0, row: 0 } });
        placeUnit(state, p, { zone: "right", cell: { col: 0, row: 0 } });
      }
      for (const p of PLAYER_INDICES) {
        if (!getPlayer(state, p).eliminated) expect(submitPlanning(state, p, {})).toEqual({ ok: true });
      }
      advance(state, data);
      for (const e of state.log) {
        if (e.type !== "combat_started") continue;
        const f = e.fighters.find((x) => x.unitId === id);
        if (f) return f.maxHp;
      }
      return undefined;
    };
    expect(run(ON, undefined)).toBe(2);
    expect(run(ON, evo(2, "A"))).toBe(4);
    expect(run(OFF, evo(2, "A"))).toBe(2);
  });
});
