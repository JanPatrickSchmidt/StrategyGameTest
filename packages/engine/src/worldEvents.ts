/**
 * Weltereignisse (Spec `docs/spec/erweiterungen.md` W-1, W1a; Schalter `features.worldEvents`, Standard aus).
 *
 * Ablauf (W-1): Beim Aufbau wird der Ereignis-Stapel aus allen Ereignissen der Daten gemischt. Zu jedem Rundenbeginn,
 * vor allen anderen Wirkungen des Rundenbeginns, wird das oberste Ereignis aufgedeckt; es gilt für alle bis zum Ende des
 * Aufräumens und kommt dann auf den Ablagestapel der Ereignisse. Ist der Stapel leer, werden die abgelegten Ereignisse
 * neu gemischt – sofort nach dem Aufdecken, damit das Ereignis der nächsten Runde schon feststeht (für die Vorschau der
 * Seher, W-4), und vorsorglich noch einmal vor dem Aufdecken (nur nötig, wenn es weniger als zwei Ereignisse gibt).
 * Das laufende Ereignis wird dabei nicht mitgemischt (Auslegung F93).
 *
 * Mit ausgeschaltetem Schalter passiert nichts: kein Zustand, kein Ereignis, kein Zufall.
 */
import type { ConfigData, GameData } from "./data";
import type { WorldEventData, WorldEventModifier, WorldEventModifierKind } from "./dataTypes";
import { shuffleInPlace } from "./rng";
import { emit, type GameState, type WorldEventState } from "./state";

export function worldEventsEnabled(config: ConfigData): boolean {
  return config.features.worldEvents;
}

/** W-1: legt beim Aufbau den gemischten Ereignis-Stapel an (nur mit Schalter). */
export function setupWorldEvents(state: GameState, data: GameData): void {
  if (!worldEventsEnabled(data.config)) return;
  const deck = [...data.events.keys()];
  if (deck.length === 0) throw new RangeError("features.worldEvents ist an, aber es gibt keine Weltereignisse (W-1)");
  shuffleInPlace(state.rng, deck);
  state.worldEvents = { deck, current: null, discard: [] };
  emit(state, { type: "world_events_shuffled", size: deck.length, reshuffle: false });
}

/** W-1: Stapel leer → abgelegte Ereignisse neu mischen (das laufende Ereignis bleibt draußen). */
function refillIfEmpty(state: GameState, events: WorldEventState): void {
  if (events.deck.length > 0 || events.discard.length === 0) return;
  events.deck = events.discard;
  events.discard = [];
  shuffleInPlace(state.rng, events.deck);
  emit(state, { type: "world_events_shuffled", size: events.deck.length, reshuffle: true });
}

/** W-1: deckt zu Rundenbeginn das Ereignis der Runde auf. Ohne Schalter (kein Stapel) passiert nichts. */
export function revealWorldEvent(state: GameState): void {
  const events = state.worldEvents;
  if (!events) return;
  if (events.current !== null) endWorldEvent(state);
  refillIfEmpty(state, events);
  const next = events.deck.shift();
  if (next === undefined) return;
  events.current = next;
  emit(state, { type: "world_event_revealed", eventId: next });
  refillIfEmpty(state, events);
}

/** W-1: das Ereignis der Runde endet (Ende des Aufräumens) und kommt auf den Ablagestapel. */
export function endWorldEvent(state: GameState): void {
  const events = state.worldEvents;
  if (!events || events.current === null) return;
  const ended = events.current;
  events.current = null;
  events.discard.push(ended);
  emit(state, { type: "world_event_ended", eventId: ended });
}

/** W-1: Ereignis, das gerade gilt (`null` = keines, auch ohne Schalter). */
export function currentWorldEvent(state: Readonly<GameState>, data: GameData): WorldEventData | null {
  const id = state.worldEvents?.current ?? null;
  return id === null ? null : (data.events.get(id) ?? null);
}

/** W1b: Rundenwirkungen des laufenden Ereignisses einer Art (leer ohne Ereignis, also auch ohne Schalter). */
export function worldEventModifiers<K extends WorldEventModifierKind>(
  state: Readonly<GameState>,
  data: GameData,
  kind: K,
): Extract<WorldEventModifier, { kind: K }>[] {
  const modifiers = currentWorldEvent(state, data)?.modifiers ?? [];
  return modifiers.filter((m): m is Extract<WorldEventModifier, { kind: K }> => m.kind === kind);
}

/** W1b `firstBuyDiscount`: Rabatt auf den ersten Kauf jedes Spielers in dieser Runde (mehrere Einträge addieren sich). */
export function worldEventFirstBuyDiscount(state: Readonly<GameState>, data: GameData): number {
  return worldEventModifiers(state, data, "firstBuyDiscount").reduce((sum, m) => sum + m.amount, 0);
}

/** W1b `breakthroughBonus`: zusätzlicher Durchbruch-Schaden jedes Front-Siegers in dieser Runde. */
export function worldEventBreakthroughBonus(state: Readonly<GameState>, data: GameData): number {
  return worldEventModifiers(state, data, "breakthroughBonus").reduce((sum, m) => sum + m.amount, 0);
}

/** W1b `centerGoldFactor`: Faktor für das Gold der Mitte in dieser Runde (1 = unverändert, mehrere multiplizieren sich). */
export function worldEventCenterGoldFactor(state: Readonly<GameState>, data: GameData): number {
  return worldEventModifiers(state, data, "centerGoldFactor").reduce((product, m) => product * m.factor, 1);
}

/** W1b `bonusCards`: zusätzliche Karten beim Nachziehen am Ende dieser Runde. */
export function worldEventBonusCards(state: Readonly<GameState>, data: GameData): number {
  return worldEventModifiers(state, data, "bonusCards").reduce((sum, m) => sum + m.amount, 0);
}
