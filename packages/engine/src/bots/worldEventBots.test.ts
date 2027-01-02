import { describe, expect, it } from "vitest";
import { type GameData, parseGameData, rawGameData } from "../data";
import { advance } from "../round";
import { createGame, defaultLeaders } from "../setup";
import { type GameState, getPlayer, PLAYER_INDICES, type Unit } from "../state";
import { GreedyBot } from "./greedyBot";
import { playBotGame } from "./runner";
import { RandomBot } from "./randomBot";

/** Echte Weltereignisse (W1c) mit eingeschaltetem Schalter. */
function worldEventData(): GameData {
  const raw = structuredClone(rawGameData());
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = true;
  return parseGameData(raw);
}

const DATA = worldEventData();

/** Planung der ersten Runde mit dem Ereignis `eventId`, leerer Hand und `treasury` Gold für Spieler 0. */
function planningWith(eventId: string, treasury: number): GameState {
  const state = createGame(DATA, defaultLeaders(DATA), 31);
  const w = state.worldEvents;
  if (!w) throw new Error("Schalter ist aus");
  w.deck = [eventId, ...w.deck.filter((id) => id !== eventId)];
  advance(state, DATA);
  for (const p of PLAYER_INDICES) {
    const player = getPlayer(state, p);
    (state.units[player.leader.unitId] as Unit).location = { zone: "reserve", slot: 0 };
    player.discard.push(...player.hand);
    player.hand = [];
    player.roundGold = 0;
    player.treasury = 0;
  }
  getPlayer(state, 0).treasury = treasury;
  return state;
}

function maxAffordable(state: GameState, gold: number): number {
  const p = getPlayer(state, 0);
  return Math.max(
    ...[...Object.keys(state.supply), ...Object.keys(p.classPool)]
      .map((id) => DATA.cards.get(id))
      .filter((c) => c !== undefined && c.type !== "curse" && c.buyable !== false && c.cost <= gold)
      .map((c) => c?.cost ?? 0),
  );
}

describe("W1e: Bots mit Weltereignissen", () => {
  it("W-2/W1e: GreedyBot nutzt den Kaufrabatt der Handelskarawane für eine teurere Karte", () => {
    const withEvent = planningWith("caravan", 4);
    expect(withEvent.worldEvents?.current).toBe("caravan");
    const plan = new GreedyBot(1).plan(withEvent, DATA, 0);
    const buys = plan.buy.filter((a) => a.type === "buy");
    expect(buys.length).toBeGreaterThanOrEqual(1);
    const first = buys[0];
    const cost = first?.type === "buy" ? (DATA.cards.get(first.cardId)?.cost ?? 0) : 0;
    expect(maxAffordable(withEvent, 5)).toBeGreaterThan(maxAffordable(withEvent, 4));
    expect(cost).toBe(maxAffordable(withEvent, 5));
    const without = planningWith("heroSong", 4);
    const other = new GreedyBot(1).plan(without, DATA, 0).buy.find((a) => a.type === "buy");
    expect(other?.type === "buy" ? DATA.cards.get(other.cardId)?.cost : -1).toBe(maxAffordable(without, 4));
  });

  it("W-1/W1e: Bot-Partien mit allen Weltereignissen laufen ohne abgelehnte Aktionen zu Ende", () => {
    for (const seed of [3, 4]) {
      const bots = PLAYER_INDICES.map((p) => (p % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));
      const state = playBotGame(DATA, { seed, bots, leaders: defaultLeaders(DATA) });
      expect(state.phase).toBe("gameOver");
      expect(state.log.filter((e) => e.type === "action_rejected")).toEqual([]);
      expect(state.log.filter((e) => e.type === "world_event_revealed")).toHaveLength(state.result?.round ?? -1);
    }
  }, 60000);
});
