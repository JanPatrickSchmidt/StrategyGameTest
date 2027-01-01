import { describe, expect, it } from "vitest";
import { GreedyBot } from "./bots/greedyBot";
import { RandomBot } from "./bots/randomBot";
import { playBotGame } from "./bots/runner";
import { CENTER_ARENA_ID } from "./center";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import type { WorldEventData } from "./dataTypes";
import { resolvePurchases } from "./economy";
import { EventAuditor } from "./eventAudit";
import { resolveCenterHold, resolveFrontDamage } from "./resolution";
import { advance } from "./round";
import { createGame, defaultLeaders } from "./setup";
import { type FrontResult, type GameEvent, type GameState, getPlayer, PLAYER_INDICES, type PlayerIndex } from "./state";
import { validateGameData } from "./validate";
import { worldEventBreakthroughBonus, worldEventCenterGoldFactor, worldEventFirstBuyDiscount } from "./worldEvents";

/** Test-Ereignisse mit je einer Wirkung (echte Inhalte siehe `worldEventContent.test.ts`, W1c) und ein Ereignis ohne Wirkung. */
const EVENTS: WorldEventData[] = [
  { id: "caravan", name: "Handelskarawane", modifiers: [{ kind: "firstBuyDiscount", amount: 1 }] },
  { id: "bloodMoon", name: "Blutmond", modifiers: [{ kind: "breakthroughBonus", amount: 1 }] },
  { id: "calmSea", name: "Ruhige See", modifiers: [{ kind: "centerGoldFactor", factor: 2 }] },
  { id: "library", name: "Offene Bibliothek", modifiers: [{ kind: "bonusCards", amount: 2 }] },
  { id: "tribute", name: "Tribut", modifiers: [{ kind: "playerEffects", when: "roundStart", effects: [{ op: "gainGold", amount: 2, when: "now" }, { op: "gainLeaderXp", amount: 1 }] }] },
  { id: "harvest", name: "Ernte", modifiers: [{ kind: "playerEffects", when: "roundEnd", effects: [{ op: "gainGold", amount: 3, when: "now" }] }] },
  { id: "quiet", name: "Stille" },
];

function eventData(events: readonly WorldEventData[] = EVENTS, enabled = true): GameData {
  const raw = structuredClone(rawGameData());
  raw.events = { events: structuredClone(events) };
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = enabled;
  return parseGameData(raw);
}

const DATA = eventData();
const BASE = loadGameData();

/** Partie, deren Ereignis-Stapel mit `order` beginnt; angehalten in der Planung der ersten Runde. */
function gameWith(order: readonly string[], seed = 7, data = DATA): GameState {
  const state = createGame(data, defaultLeaders(data), seed);
  const w = state.worldEvents;
  if (!w) throw new Error("Schalter ist aus");
  w.deck = [...order, ...w.deck.filter((id) => !order.includes(id))];
  advance(state, data);
  return state;
}

/** Vergleichspartie ohne Schalter in der Planung der ersten Runde. */
function baseGame(seed = 7): GameState {
  const state = createGame(BASE, defaultLeaders(BASE), seed);
  advance(state, BASE);
  return state;
}

function eventsOf<T extends GameEvent["type"]>(state: GameState, type: T): Extract<GameEvent, { type: T }>[] {
  return state.log.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
}

function frontResult(state: GameState, first: PlayerIndex, second: PlayerIndex, over: Partial<FrontResult>): FrontResult {
  return {
    round: state.round,
    arena: `front:${first}-${second}`,
    first,
    second,
    outcome: "combat",
    winner: null,
    ticks: 10,
    participants: [],
    survivors: [],
    winnerBreakthrough: 0,
    wounded: [],
    ...over,
  };
}

const bots = (seed: number): (GreedyBot | RandomBot)[] =>
  PLAYER_INDICES.map((p) => (p % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));

describe("Weltereignisse: Wirkungen (W1b)", () => {
  it("W-2: firstBuyDiscount – der erste Kauf jedes Spielers kostet weniger, weitere Käufe den vollen Preis", () => {
    const state = gameWith(["caravan"]);
    for (const p of PLAYER_INDICES) getPlayer(state, p).roundGold = 20;
    const cost = BASE.cards.get("silver")?.cost ?? 0;
    resolvePurchases(state, DATA, [0, 1], [["silver", "silver"], ["silver"]]);
    const paid = eventsOf(state, "purchase_paid").map((e) => [e.player, e.paidFromRoundGold + e.paidFromTreasury, e.discount]);
    expect(paid).toEqual([
      [0, cost - 1, 1],
      [0, cost, undefined],
      [1, cost - 1, 1],
    ]);
    expect(getPlayer(state, 0).roundGold).toBe(20 - (2 * cost - 1));
  });

  it("W-2: firstBuyDiscount macht eine Karte nie billiger als 0 und gilt nicht ohne das Ereignis", () => {
    const big = eventData([{ id: "bigCaravan", name: "Große Karawane", modifiers: [{ kind: "firstBuyDiscount", amount: 5 }] }, ...EVENTS]);
    const state = gameWith(["bigCaravan"], 7, big);
    const p = getPlayer(state, 0);
    p.roundGold = 3;
    p.treasury = 0;
    resolvePurchases(state, big, [0], [["silver", "silver"]]);
    // Silber kostet 3: der erste Kauf ist umsonst (Rabatt 3, nicht 5), der zweite zahlt voll.
    expect(eventsOf(state, "purchase_paid").map((e) => [e.cardId, e.paidFromRoundGold, e.discount])).toEqual([
      ["silver", 0, 3],
      ["silver", 3, undefined],
    ]);
    const quiet = gameWith(["quiet"]);
    expect(worldEventFirstBuyDiscount(quiet, DATA)).toBe(0);
  });

  it("W-2/R-1.9: firstBuyDiscount – eine Karte für 0 Gold verbraucht den Rabatt nicht (F94)", () => {
    const raw = structuredClone(rawGameData());
    raw.events = { events: structuredClone(EVENTS) };
    ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = true;
    const cards = (raw.cards as { cards: Record<string, unknown>[] }).cards;
    const free = cards.find((c) => c.id === "purify");
    if (free) free.cost = 0;
    const data = parseGameData(raw);
    const state = gameWith(["caravan"], 7, data);
    getPlayer(state, 0).roundGold = 10;
    resolvePurchases(state, data, [0], [["purify", "silver", "silver"]]);
    expect(eventsOf(state, "purchase_paid").map((e) => [e.cardId, e.paidFromRoundGold + e.paidFromTreasury, e.discount])).toEqual([
      ["purify", 0, undefined],
      ["silver", 2, 1],
      ["silver", 3, undefined],
    ]);
  });

  it("W-2: breakthroughBonus – jeder Front-Sieger richtet zusätzlichen Durchbruch-Schaden an", () => {
    const state = gameWith(["bloodMoon"]);
    const before = [getPlayer(state, 1).life, getPlayer(state, 2).life];
    state.frontResults = [
      frontResult(state, 0, 1, { winner: 0, winnerBreakthrough: 2 }),
      frontResult(state, 2, 3, { winner: 3, winnerBreakthrough: 0, outcome: "emptyFront" }),
      frontResult(state, 1, 2, { winner: null }),
    ];
    resolveFrontDamage(state, DATA);
    const damage = eventsOf(state, "breakthrough_damage");
    expect(damage.map((e) => [e.loser, e.breakthrough, e.eventBonus, e.amount])).toEqual([
      [1, 2, 1, 2 + 1 + 1],
      [2, 0, 1, 0 + 1 + 1],
    ]);
    expect([getPlayer(state, 1).life, getPlayer(state, 2).life]).toEqual([before[0]! - 4, before[1]! - 2]);
    expect(worldEventBreakthroughBonus(gameWith(["quiet"]), DATA)).toBe(0);
  });

  it("W-2: centerGoldFactor – das Gold der Mitte wird in der Runde vervielfacht", () => {
    const state = gameWith(["calmSea"]);
    const treasury = getPlayer(state, 2).treasury;
    state.centerResult = {
      round: state.round,
      arena: CENTER_ARENA_ID,
      players: [2],
      outcome: "uncontested",
      holder: 2,
      ticks: 0,
      participants: [],
      survivors: [],
      wounded: [],
    };
    resolveCenterHold(state, DATA);
    const reward = DATA.config.center.rewards.find((r) => r.streak === 1)?.gold ?? 0;
    expect(eventsOf(state, "center_held")).toEqual([expect.objectContaining({ player: 2, gold: reward * 2 })]);
    expect(getPlayer(state, 2).treasury).toBe(treasury + reward * 2);
    expect(worldEventCenterGoldFactor(gameWith(["quiet"]), DATA)).toBe(1);
  });

  it("W-2: bonusCards – jeder Spieler zieht am Ende der Runde zusätzliche Karten", () => {
    const state = gameWith(["library", "quiet"]);
    const base = baseGame();
    advance(state, DATA, { timeout: true });
    advance(base, BASE, { timeout: true });
    expect(eventsOf(state, "world_event_bonus_cards")).toEqual([expect.objectContaining({ round: 1, phase: "cleanup", eventId: "library", amount: 2 })]);
    const drawn = (g: GameState, p: PlayerIndex): number =>
      eventsOf(g, "cards_drawn_count").filter((e) => e.round === 1 && e.phase === "cleanup" && e.player === p).reduce((sum, e) => sum + e.count, 0);
    for (const p of PLAYER_INDICES) expect(drawn(state, p)).toBe(drawn(base, p) + 2);
  });

  it("W-2/R-1.9: playerEffects roundStart – Gold in den Rundenvorrat und Anführer-XP direkt nach dem Aufdecken", () => {
    const state = gameWith(["tribute"]);
    const base = baseGame();
    const roundStart = state.log.filter((e) => e.round === 1 && e.phase === "roundStart" && e.type !== "phase_started");
    expect(roundStart.slice(0, 2).map((e) => e.type)).toEqual(["world_event_revealed", "world_event_effects_applied"]);
    expect(roundStart[1]).toEqual(expect.objectContaining({ eventId: "tribute", when: "roundStart" }));
    for (const p of PLAYER_INDICES) {
      expect(getPlayer(state, p).roundGold).toBe(getPlayer(base, p).roundGold + 2);
      expect(getPlayer(state, p).treasury).toBe(getPlayer(base, p).treasury);
      expect(getPlayer(state, p).leader.xp).toBe(getPlayer(base, p).leader.xp + 1);
    }
    expect(eventsOf(state, "round_gold_gained").filter((e) => e.amount === 2)).toHaveLength(4);
  });

  it("W-2: playerEffects roundEnd – Gold am Rundenende in die Schatzkammer", () => {
    const state = gameWith(["harvest", "quiet"]);
    const base = baseGame();
    advance(state, DATA, { timeout: true });
    advance(base, BASE, { timeout: true });
    const gained = eventsOf(state, "gold_gained").filter((e) => e.round === 1 && e.phase === "cleanup");
    expect(gained.map((e) => [e.player, e.amount])).toHaveLength(4);
    expect(gained.every((e) => e.amount === 3)).toBe(true);
    expect(eventsOf(state, "world_event_effects_applied")).toEqual([expect.objectContaining({ phase: "cleanup", when: "roundEnd" })]);
    // Runde 1 ohne Kämpfe: die einzige Abweichung der Schatzkammer in Runde 2 ist das Ernte-Gold (Zinsen kommen danach obendrauf).
    for (const p of PLAYER_INDICES) expect(getPlayer(state, p).treasury).toBeGreaterThanOrEqual(getPlayer(base, p).treasury + 3);
  });

  it("W-2: jede Wirkung gilt nur in der Runde ihres Ereignisses", () => {
    const state = gameWith(["tribute", "quiet", "caravan"]);
    advance(state, DATA, { timeout: true });
    expect(state.round).toBe(2);
    expect(state.worldEvents?.current).toBe("quiet");
    expect(eventsOf(state, "world_event_effects_applied").map((e) => e.round)).toEqual([1]);
    expect(eventsOf(state, "round_gold_gained").filter((e) => e.round === 2)).toEqual([]);
    expect(worldEventFirstBuyDiscount(state, DATA)).toBe(0);
    advance(state, DATA, { timeout: true });
    expect(state.worldEvents?.current).toBe("caravan");
    expect(worldEventFirstBuyDiscount(state, DATA)).toBe(1);
  });

  it("W-2/R-19.1: Bot-Partien mit allen Wirkungen – Ereignis-Prüfung ohne Befunde, deterministisch", () => {
    for (const seed of [1, 2]) {
      const auditor = new EventAuditor();
      const state = playBotGame(DATA, { seed, bots: bots(seed), onGameCreated: auditor.start, onPhaseEnd: auditor.onPhaseEnd });
      expect(state.result).not.toBeNull();
      expect(auditor.findings).toEqual([]);
      const again = playBotGame(DATA, { seed, bots: bots(seed) });
      expect(JSON.stringify(again.log)).toBe(JSON.stringify(state.log));
    }
  });

  it("M5/W-2: Schalter aus – Ereignisse mit Wirkungen in den Daten ändern nichts", () => {
    const off = eventData(EVENTS, false);
    const a = playBotGame(BASE, { seed: 3, bots: bots(3) });
    const b = playBotGame(off, { seed: 3, bots: bots(3) });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

describe("Weltereignisse: Datenformat der Wirkungen (W1b)", () => {
  const issues = (modifiers: unknown): string[] => {
    const raw = structuredClone(rawGameData());
    raw.events = { events: [{ id: "x", name: "X", modifiers }] };
    ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = true;
    return validateGameData(raw).map((i) => i.path);
  };

  it("W-3: alle Wirkungen der Test-Ereignisse sind gültig", () => {
    const raw = structuredClone(rawGameData());
    raw.events = { events: structuredClone(EVENTS) };
    expect(validateGameData(raw)).toEqual([]);
  });

  it("W-3: unbekannte Arten, fehlende oder zu kleine Zahlen werden gemeldet", () => {
    expect(issues([{ kind: "doubleEverything" }])).toEqual(["events.events[0].modifiers[0].kind"]);
    expect(issues([{ kind: "firstBuyDiscount" }])).toEqual(["events.events[0].modifiers[0].amount"]);
    expect(issues([{ kind: "firstBuyDiscount", amount: 0 }])).toEqual(["events.events[0].modifiers[0].amount"]);
    expect(issues([{ kind: "centerGoldFactor", factor: 1 }])).toEqual(["events.events[0].modifiers[0].factor"]);
    expect(issues([{ kind: "bonusCards", amount: 1, extra: true }])).toEqual(["events.events[0].modifiers[0].extra"]);
  });

  it("W-3: playerEffects erlauben nur gainGold (jetzt) und gainLeaderXp mit festen Zahlen", () => {
    const at = "events.events[0].modifiers[0]";
    expect(issues([{ kind: "playerEffects", when: "roundStart", effects: [{ op: "damage", amount: 1, target: "self" }] }])).toEqual([`${at}.effects[0].op`]);
    expect(issues([{ kind: "playerEffects", when: "roundEnd", effects: [{ op: "gainGold", amount: 1, when: "nextRound" }] }])).toEqual([`${at}.effects[0].when`]);
    expect(issues([{ kind: "playerEffects", when: "roundEnd", effects: [{ op: "gainLeaderXp", amount: { kind: "distinctOwnRaces" } }] }])).toEqual([`${at}.effects[0].amount`]);
    expect(issues([{ kind: "playerEffects", when: "noon", effects: [{ op: "gainLeaderXp", amount: 1 }] }])).toEqual([`${at}.when`]);
    expect(issues([{ kind: "playerEffects", when: "roundStart", effects: [] }])).toEqual([`${at}.effects`]);
  });
});
