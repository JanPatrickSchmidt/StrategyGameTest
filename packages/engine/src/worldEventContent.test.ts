import { describe, expect, it } from "vitest";
import { GreedyBot } from "./bots/greedyBot";
import { RandomBot } from "./bots/randomBot";
import { playBotGame } from "./bots/runner";
import { type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import type { WorldEventData, WorldEventModifier } from "./dataTypes";
import { EventAuditor } from "./eventAudit";
import { type GameEvent, PLAYER_INDICES } from "./state";
import { validateGameData } from "./validate";

/** W1c: die echten Inhalte aus `data/events.json`. */
const REAL = loadGameData();
const REAL_EVENTS: readonly WorldEventData[] = [...REAL.events.values()];

/** Echte Daten mit eingeschaltetem Schalter, optional nur mit einem Teil der Ereignisse. */
function dataWithEvents(ids?: readonly string[]): GameData {
  const raw = structuredClone(rawGameData());
  const events = (raw.events as { events: WorldEventData[] }).events;
  if (ids) (raw.events as { events: WorldEventData[] }).events = events.filter((e) => ids.includes(e.id));
  ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = true;
  return parseGameData(raw);
}

const bots = (seed: number): (GreedyBot | RandomBot)[] =>
  PLAYER_INDICES.map((p) => (p % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));

/** Sichtbares Zeichen einer Wirkung im Protokoll (W1b), um zu prüfen, dass jedes Ereignis in Partien wirkt. */
function showsModifier(log: readonly GameEvent[], m: WorldEventModifier, centerGold: number): boolean {
  switch (m.kind) {
    case "firstBuyDiscount":
      return log.some((e) => e.type === "purchase_paid" && (e.discount ?? 0) > 0);
    case "breakthroughBonus":
      return log.some((e) => e.type === "breakthrough_damage" && (e.eventBonus ?? 0) > 0);
    case "centerGoldFactor":
      return log.some((e) => e.type === "center_held" && e.gold === centerGold * m.factor);
    case "bonusCards":
      return log.some((e) => e.type === "world_event_bonus_cards");
    case "playerEffects":
      return log.some((e) => e.type === "world_event_effects_applied" && e.when === m.when);
  }
}

describe("Weltereignisse: Inhalte (W1c)", () => {
  it("W-3: events.json enthält 10 bis 12 Ereignisse mit eindeutiger ID und eigenem Namen und ist gültig", () => {
    expect(validateGameData(rawGameData())).toEqual([]);
    expect(REAL_EVENTS.length).toBeGreaterThanOrEqual(10);
    expect(REAL_EVENTS.length).toBeLessThanOrEqual(12);
    expect(new Set(REAL_EVENTS.map((e) => e.id)).size).toBe(REAL_EVENTS.length);
    expect(new Set(REAL_EVENTS.map((e) => e.name)).size).toBe(REAL_EVENTS.length);
  });

  it("W-3: alle Ereignisse sind Entwürfe der Agenten und mit eingeschaltetem Schalter gültig", () => {
    for (const e of REAL_EVENTS) expect(e.draft, e.id).toBe(true);
    const raw = structuredClone(rawGameData());
    ((raw.config as Record<string, unknown>).features as Record<string, unknown>).worldEvents = true;
    expect(validateGameData(raw)).toEqual([]);
  });

  it("W-2: jedes Ereignis ist eine Gelegenheit – mindestens eine Wirkung, nur positive Zahlen, kein reiner Nachteil", () => {
    for (const e of REAL_EVENTS) {
      expect(e.modifiers?.length ?? 0, e.id).toBeGreaterThan(0);
      for (const m of e.modifiers ?? []) {
        if (m.kind === "centerGoldFactor") expect(m.factor, e.id).toBeGreaterThanOrEqual(2);
        else if (m.kind === "playerEffects") {
          expect(m.effects.length, e.id).toBeGreaterThan(0);
          for (const effect of m.effects) {
            expect(["gainGold", "gainLeaderXp"], e.id).toContain(effect.op);
            if (effect.op === "gainGold" || effect.op === "gainLeaderXp") expect(effect.amount, e.id).toBeGreaterThan(0);
          }
        } else expect(m.amount, e.id).toBeGreaterThan(0);
      }
    }
  });

  it("W-2: kein Ereignis ist ein Riese – höchstens 2 Gold, 2 Anführer-XP, 1 Karte, +1 Durchbruch bzw. doppeltes Gold der Mitte", () => {
    for (const e of REAL_EVENTS) {
      let gold = 0;
      let xp = 0;
      for (const m of e.modifiers ?? []) {
        if (m.kind === "firstBuyDiscount") gold += m.amount;
        if (m.kind === "breakthroughBonus") expect(m.amount, e.id).toBe(1);
        if (m.kind === "centerGoldFactor") expect(m.factor, e.id).toBe(2);
        if (m.kind === "bonusCards") expect(m.amount, e.id).toBe(1);
        if (m.kind === "playerEffects")
          for (const effect of m.effects) {
            if (effect.op === "gainGold" && typeof effect.amount === "number") gold += effect.amount;
            if (effect.op === "gainLeaderXp" && typeof effect.amount === "number") xp += effect.amount;
          }
      }
      expect(gold, e.id).toBeLessThanOrEqual(2);
      expect(xp, e.id).toBeLessThanOrEqual(2);
    }
  });

  it("W-2/W-3: jedes Ereignis wirkt in Bot-Partien sichtbar im Protokoll (je Ereignis allein im Stapel)", () => {
    const centerGold = REAL.config.center.rewards.find((r) => r.streak === 1)?.gold ?? 0;
    expect(centerGold).toBeGreaterThan(0);
    for (const event of REAL_EVENTS) {
      const data = dataWithEvents([event.id]);
      const logs = [1, 2, 3].map((seed) => playBotGame(data, { seed, bots: bots(seed) }).log);
      for (const m of event.modifiers ?? []) {
        expect(logs.some((log) => showsModifier(log, m, centerGold)), `${event.id}: ${m.kind}`).toBe(true);
      }
    }
  });

  it("W-1/R-19.1: mit allen Inhalten laufen Bot-Partien zu Ende, die Ereignis-Prüfung findet nichts, jedes Ereignis kommt vor", () => {
    const data = dataWithEvents();
    const seen = new Set<string>();
    for (const seed of [1, 2, 3]) {
      const auditor = new EventAuditor();
      const state = playBotGame(data, { seed, bots: bots(seed), onGameCreated: auditor.start, onPhaseEnd: auditor.onPhaseEnd });
      expect(state.result).not.toBeNull();
      expect(auditor.findings).toEqual([]);
      for (const e of state.log) if (e.type === "world_event_revealed") seen.add(e.eventId);
    }
    expect([...seen].sort()).toEqual(REAL_EVENTS.map((e) => e.id).sort());
  });

  it("W-1: deterministisch mit allen Inhalten – gleicher Seed, gleiches Protokoll", () => {
    const data = dataWithEvents();
    const a = playBotGame(data, { seed: 7, bots: bots(7) });
    const b = playBotGame(data, { seed: 7, bots: bots(7) });
    expect(JSON.stringify(b.log)).toBe(JSON.stringify(a.log));
  });

  it("M5/W-1: echte Daten – der Schalter bleibt aus, Inhalte ändern Partien ohne Schalter nicht", () => {
    expect(REAL.config.features.worldEvents).toBe(false);
    const state = playBotGame(REAL, { seed: 1, bots: bots(1) });
    expect(state.worldEvents).toBeUndefined();
    expect(state.log.some((e) => e.type.startsWith("world_event"))).toBe(false);
  });
});
