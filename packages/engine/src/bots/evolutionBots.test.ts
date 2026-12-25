import { describe, expect, it } from "vitest";
import { type GameData, parseGameData, rawGameData } from "../data";
import type { EvolutionData } from "../dataTypes";
import { EventAuditor } from "../eventAudit";
import { createRngState } from "../rng";
import { advance, PlanningDraft } from "../round";
import { createGame, defaultLeaders } from "../setup";
import type { GameEvent, GameState, PlayerIndex, Unit, UnitId } from "../state";
import type { Bot } from "./bot";
import { candidateActions } from "./candidates";
import { evolutionBranchScore, GreedyBot } from "./greedyBot";
import { RandomBot } from "./randomBot";
import { playBotGame } from "./runner";

/** Beispiel-Äste nur für Tests (echte Äste entwerfen Agenten in V2). Ast B ist hier klar stärker. */
const SAMPLE: EvolutionData = {
  draft: true,
  branches: {
    A: {
      name: "Raufbold",
      stages: {
        "2": { name: "Raufbold", stats: { attack: 1 } },
        "3": { name: "Kriegshäuptling", stats: { attack: 1 } },
      },
    },
    B: {
      name: "Wächter",
      stages: {
        "2": { name: "Wächter", stats: { hp: 3 } },
        "3": { name: "Bollwerk", stats: { hp: 3, armor: 1 } },
      },
    },
  },
};

type RawCard = Record<string, unknown>;

/** Spieldaten mit Beispiel-Ästen an allen Karten-Einheiten; `enabled` = Schalter `features.evolution`. */
function sampleData(enabled: boolean, evolution: EvolutionData = SAMPLE): GameData {
  const raw = structuredClone(rawGameData());
  for (const c of (raw.cards as { cards: RawCard[] }).cards) {
    if (c.type === "unit" && c.pool !== "token") c.evolution = structuredClone(evolution);
  }
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).evolution = enabled;
  return parseGameData(raw);
}

const ON = sampleData(true);
const OFF = sampleData(false);
const PLAIN = parseGameData(structuredClone(rawGameData()));
const SEEDS = [1, 2, 3, 4, 5, 6];

/** Planung von Runde 1 mit einer eigenen Rekruten-Einheit von Spieler 0 in der Reserve, deren Evolution bereit ist. */
function readyUnitInPlanning(data: GameData): { state: GameState; unitId: UnitId } {
  const state = createGame(data, defaultLeaders(data), 7);
  advance(state, data);
  const id = state.nextUnitId++;
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId: "recruit", owner: 0 };
  const unit: Unit = {
    id, owner: 0, kind: "card", sourceId: "recruit", cardInstanceIds: [instance], stars: 1, xp: 3, wounded: false,
    restedInReserve: false, location: { zone: "reserve", slot: 0 }, evolution: { stage: 1, branch: null, ready: 2 },
  };
  state.units[id] = unit;
  return { state, unitId: id };
}

const greedy = (s: number): Bot => new GreedyBot(s);
const random = (s: number): Bot => new RandomBot(s);
const mixed = (s: number, p: number): Bot => (p % 2 === 0 ? new GreedyBot(s) : new RandomBot(s));

function game(data: GameData, seed: number, makeBot: (seed: number, player: number) => Bot, auditor?: EventAuditor): GameState {
  const bots = [0, 1, 2, 3].map((p) => makeBot(seed * 10 + p, p));
  return playBotGame(data, auditor ? { seed, bots, onGameCreated: auditor.start, onPhaseEnd: auditor.onPhaseEnd } : { seed, bots });
}

function ofType<T extends GameEvent["type"]>(state: GameState, type: T): Extract<GameEvent, { type: T }>[] {
  return state.log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
}

describe("V1e: Bots wählen Evolutionsäste (E-4)", () => {
  it("E-4/V1e: RandomBot-Kandidaten enthalten beide Äste einer bereiten Evolution", () => {
    const { state, unitId } = readyUnitInPlanning(ON);
    const draft = new PlanningDraft(state, ON, 0 as PlayerIndex);
    draft.enter("play");
    const choices = candidateActions(draft, ON, createRngState(1)).filter((a) => a.type === "chooseEvolution");
    expect(choices).toEqual([
      { type: "chooseEvolution", unitId, branch: "A" },
      { type: "chooseEvolution", unitId, branch: "B" },
    ]);
  });

  it("E-4/M5/V1e: Schalter aus = keine Evolutions-Kandidaten, auch mit Evolutionszustand", () => {
    const { state } = readyUnitInPlanning(OFF);
    const draft = new PlanningDraft(state, OFF, 0 as PlayerIndex);
    draft.enter("play");
    expect(candidateActions(draft, OFF, createRngState(1)).some((a) => a.type === "chooseEvolution")).toBe(false);
  });

  it("E-4/V1e: evolutionBranchScore zählt Stufe 2 und 3 (Angriff ×2, Leben ×1, Rüstung ×2, +2 je Schlüsselwort oder Fähigkeit)", () => {
    expect(evolutionBranchScore(SAMPLE, "A")).toBe(4);
    expect(evolutionBranchScore(SAMPLE, "B")).toBe(8);
    const withKeyword: EvolutionData = {
      ...SAMPLE,
      branches: { ...SAMPLE.branches, A: { name: "X", stages: { "2": { name: "X", keywords: ["firstStrike"] }, "3": { name: "Y" } } } },
    };
    expect(evolutionBranchScore(withKeyword, "A")).toBe(2);
  });

  it("E-4/V1e: GreedyBot wählt den Ast mit dem höheren Wert", () => {
    const { state, unitId } = readyUnitInPlanning(ON);
    const planning = new GreedyBot(3).plan(state, ON, 0);
    expect(planning.play).toContainEqual({ type: "chooseEvolution", unitId, branch: "B" });
  });

  it("E-4/V1e: GreedyBot wählt bei Gleichstand Ast A", () => {
    const tie: EvolutionData = { ...SAMPLE, branches: { A: SAMPLE.branches.A, B: { ...SAMPLE.branches.A, name: "Zwilling" } } };
    const data = sampleData(true, tie);
    const { state, unitId } = readyUnitInPlanning(data);
    const planning = new GreedyBot(3).plan(state, data, 0);
    expect(planning.play).toContainEqual({ type: "chooseEvolution", unitId, branch: "A" });
  });
});

describe("V1e: Abnahme V1 – Partien mit Evolution", () => {
  it("E-4/M5/V1e: GreedyBot-, RandomBot- und gemischte Partien mit eingeschaltetem Schalter laufen bis zum Spielende, ohne Ablehnung, Ereignisse erklären jede Änderung", () => {
    let evolved = 0;
    let chosen = 0;
    const branches = new Set<string>();
    for (const makeBot of [greedy, random, mixed]) {
      for (const seed of SEEDS) {
        const auditor = new EventAuditor();
        const state = game(ON, seed, makeBot, auditor);
        expect(state.result, `Seed ${seed}`).not.toBeNull();
        expect(ofType(state, "action_rejected"), `Seed ${seed}`).toEqual([]);
        expect(auditor.findings, `Seed ${seed}`).toEqual([]);
        for (const e of ofType(state, "unit_evolved")) {
          evolved++;
          if (!e.auto) chosen++;
          branches.add(e.branch);
        }
      }
    }
    expect(evolved).toBeGreaterThan(0);
    expect(chosen).toBeGreaterThan(0);
    expect([...branches].sort()).toEqual(["A", "B"]);
  }, 120000);

  it("E-4/V1e: GreedyBots entwickeln über ihre Wahl in Ast B (höherer Wert)", () => {
    const state = game(ON, 2, greedy);
    const manual = ofType(state, "unit_evolved").filter((e) => !e.auto && e.stage === 2);
    expect(manual.length).toBeGreaterThan(0);
    expect(manual.every((e) => e.branch === "B")).toBe(true);
  }, 60000);

  it("R-19/V1e: Determinismus mit Evolution – gleicher Seed und gleiche Bots ergeben dasselbe Ereignisprotokoll", () => {
    for (const seed of [1, 4]) {
      expect(game(ON, seed, mixed).log).toEqual(game(ON, seed, mixed).log);
    }
  }, 60000);

  it("M5/V1e: Schalter aus = identisches Ereignisprotokoll wie mit den Daten ohne Äste (GreedyBots, RandomBots, gemischt)", () => {
    for (const makeBot of [greedy, random, mixed]) {
      for (const seed of SEEDS) {
        const off = game(OFF, seed, makeBot);
        expect(off.log, `Seed ${seed}`).toEqual(game(PLAIN, seed, makeBot).log);
        expect(off.log.some((e) => e.type === "unit_evolved" || e.type === "evolution_ready")).toBe(false);
      }
    }
  }, 120000);
});
