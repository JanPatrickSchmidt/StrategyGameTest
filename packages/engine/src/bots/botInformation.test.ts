import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadGameData } from "../data";
import { unitBaseStats } from "../fronts";
import { advance, submitPlanning } from "../round";
import { createGame, defaultLeaders } from "../setup";
import { getPlayer, PLAYER_INDICES, type GameState, type PlayerIndex, type Unit, type UnitId, type UnitLocation } from "../state";
import type { Bot } from "./bot";
import { botUnitHp, GreedyBot, unitStrength } from "./greedyBot";
import { RandomBot } from "./randomBot";

const data = loadGameData();

function newState(seed = 7): GameState {
  const state = createGame(data, defaultLeaders(data), seed);
  advance(state, data);
  return state;
}

function placeUnit(state: GameState, player: PlayerIndex, sourceId: string, stars: 1 | 2 | 3): UnitId {
  const id = state.nextUnitId++;
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId: sourceId, owner: player };
  const location: UnitLocation = { zone: "reserve", slot: 5 };
  state.units[id] = { id, owner: player, kind: "card", sourceId, cardInstanceIds: [instance], stars, xp: 0, wounded: false, restedInReserve: false, location };
  return id;
}

/** Einheitenkarte (ohne Token), deren Leben mit dem ★3-Faktor keine ganze Zahl ergeben. */
function cardWithFractionalStar3Hp(): string {
  const factor = data.config.starMultiplier["3"];
  const card = [...data.cards.values()].find((c) => c.type === "unit" && !Number.isInteger(c.stats.hp * factor));
  if (!card) throw new Error("Keine Einheitenkarte mit gebrochenem ★3-Leben – Test braucht eine solche Karte");
  return card.id;
}

describe("P23: GreedyBot bewertet Einheiten mit den Werten der Engine", () => {
  it("R-15.2: GreedyBot bewertet eine ★3-Einheit mit den Leben laut unitBaseStats (abgerundet)", () => {
    const state = newState();
    const cardId = cardWithFractionalStar3Hp();
    const unit = state.units[placeUnit(state, 0, cardId, 3)] as Unit;
    const expected = unitBaseStats(data, unit, getPlayer(state, 0).leader.level).hp;
    expect(botUnitHp(state, data, unit)).toBe(expected);
    expect(Number.isInteger(botUnitHp(state, data, unit))).toBe(true);
  });

  it("R-16.3: dauerhafte Buffs zählen in Leben und Stärke des GreedyBots mit", () => {
    const state = newState();
    const unit = state.units[placeUnit(state, 0, cardWithFractionalStar3Hp(), 1)] as Unit;
    const hpBefore = botUnitHp(state, data, unit);
    const strengthBefore = unitStrength(state, data, unit);
    unit.permanentBuffs = { attack: 2, hp: 3 };
    expect(botUnitHp(state, data, unit)).toBe(hpBefore + 3);
    // Gewichte von statStrength: Angriff doppelt, Leben einfach.
    expect(unitStrength(state, data, unit)).toBe(strengthBefore + 2 * 2 + 3);
  });

  it("R-8.1: Anführer auf Stufe 3 – Leben und Stärke laut unitBaseStats (Zuschlag abgerundet, nicht die ganze Stärke × Faktor)", () => {
    const state = newState();
    const player = getPlayer(state, 0);
    const leader = state.units[player.leader.unitId] as Unit;
    player.leader.level = 3;
    const stats = unitBaseStats(data, leader, 3);
    expect(botUnitHp(state, data, leader)).toBe(stats.hp);
    expect(unitStrength(state, data, leader)).toBe(stats.attack * 2 + stats.hp + (stats.armor ?? 0) * 2);
    expect(Number.isInteger(unitStrength(state, data, leader))).toBe(true);
  });

  it("P23: kein eigener Sternfaktor oder Anführer-Zuschlag mehr in bots/ (grep)", () => {
    const dir = dirname(fileURLToPath(import.meta.url));
    const sources = readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    for (const file of sources) {
      const text = readFileSync(join(dir, file), "utf8");
      expect(text, file).not.toMatch(/starMultiplier|level3StatBonus/);
    }
  });
});

// ------------------------------------------------------------------ verdeckte Informationen

/**
 * Kopie des Zustands aus Sicht von `viewer`: Die Karten in Hand und Deck jedes Gegners werden um eine Stelle
 * rotiert (gleiche Anzahl, andere Inhalte), eingereichte fremde Planungen werden entfernt.
 * Gibt zurück, ob sich dabei verdeckte Informationen tatsächlich geändert haben.
 */
function withHiddenInfoChanged(state: GameState, viewer: PlayerIndex): { copy: GameState; changed: boolean } {
  const copy = structuredClone(state);
  let changed = false;
  for (const p of PLAYER_INDICES) {
    if (p === viewer) continue;
    const player = getPlayer(copy, p);
    const ids = [...player.hand, ...player.deck];
    const cardIds = ids.map((id) => copy.cards[id]?.cardId as string);
    const rotated = [...cardIds.slice(1), ...cardIds.slice(0, 1)];
    ids.forEach((id, i) => {
      const card = copy.cards[id];
      if (card && card.cardId !== rotated[i]) {
        card.cardId = rotated[i] as string;
        changed = true;
      }
    });
    player.deck.reverse();
    if (copy.pendingPlanning[p] !== null && copy.pendingPlanning[p] !== undefined) {
      copy.pendingPlanning[p] = null;
      changed = true;
    }
  }
  return { copy, changed };
}

type BotFactory = (seed: number) => Bot;

/**
 * Spielt echte Partien mit `factory`-Bots und vergleicht bei jeder Planung die Planung auf dem echten Zustand
 * mit der Planung auf dem Zustand mit geänderten fremden verdeckten Informationen (jeweils frischer Bot mit
 * demselben Seed). Gibt die Zahl der Vergleiche mit tatsächlich geänderten Informationen zurück.
 */
function compareHiddenInfo(factory: BotFactory, seeds: readonly number[], maxRounds: number): { compared: number; withPending: number } {
  let compared = 0;
  let withPending = 0;
  for (const seed of seeds) {
    const state = createGame(data, defaultLeaders(data), seed);
    const bots = PLAYER_INDICES.map((p) => factory(seed * 4 + p + 1));
    for (let round = 0; round < maxRounds; round++) {
      const result = advance(state, data);
      if (result.waitingFor === "nothing") break;
      for (const player of [...result.players].sort((a, b) => a - b)) {
        const probeSeed = seed * 1000 + round * 4 + player;
        const { copy, changed } = withHiddenInfoChanged(state, player);
        if (changed) {
          const original = factory(probeSeed).plan(structuredClone(state), data, player);
          const altered = factory(probeSeed).plan(copy, data, player);
          expect(JSON.stringify(altered), `Seed ${seed}, Runde ${round + 1}, Spieler ${player}`).toBe(JSON.stringify(original));
          compared++;
          if (PLAYER_INDICES.some((p) => p !== player && state.pendingPlanning[p])) withPending++;
        }
        const submitted = submitPlanning(state, player, (bots[player] as Bot).plan(state, data, player));
        if (!submitted.ok) throw new Error(`Planung abgelehnt: ${submitted.reason}`);
      }
    }
  }
  return { compared, withPending };
}

describe("P23: Bots nutzen keine fremden verdeckten Informationen (R-18.3)", () => {
  it("R-18.3: fremde Hand, fremdes Deck und eingereichte fremde Planungen ändern die Planung des GreedyBots nicht", () => {
    const { compared, withPending } = compareHiddenInfo((s) => new GreedyBot(s), [1, 2, 3, 4], 8);
    expect(compared).toBeGreaterThan(50);
    expect(withPending).toBeGreaterThan(20);
  });

  it("R-18.3: fremde Hand, fremdes Deck und eingereichte fremde Planungen ändern die Planung des RandomBots nicht", () => {
    const { compared, withPending } = compareHiddenInfo((s) => new RandomBot(s), [5, 6, 7], 8);
    expect(compared).toBeGreaterThan(40);
    expect(withPending).toBeGreaterThan(15);
  });
});
