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
import { emit, type GameState, type PlayerIndex, type Unit, type WorldEventState } from "./state";

export function worldEventsEnabled(config: ConfigData): boolean {
  return config.features.worldEvents;
}

/** W-1: legt beim Aufbau den gemischten Ereignis-Stapel an (nur mit Schalter). */
export function setupWorldEvents(state: GameState, data: GameData): void {
  if (!worldEventsEnabled(data.config)) return;
  const deck = [...data.events.keys()];
  if (deck.length === 0) throw new RangeError("features.worldEvents ist an, aber es gibt keine Weltereignisse (W-1)");
  shuffleInPlace(state.rng, deck);
  state.worldEvents = { deck, current: null, discard: [], previewedBy: [] };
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
  events.previewedBy = [];
  emit(state, { type: "world_event_revealed", eventId: next });
  refillIfEmpty(state, events);
}

/** W-4 (W1d): ist die Einheit ein Seher? Markierung `seer: true` an der Karte (Karten-Einheiten und Tokens, nie Anführer). */
export function isSeerUnit(unit: Readonly<Unit>, data: GameData): boolean {
  if (unit.kind === "leader") return false;
  const card = data.cards.get(unit.sourceId);
  return card?.type === "unit" && card.seer === true;
}

/** W-4 (W1d): aktive Spieler mit mindestens einer Seher-Einheit auf dem Brett oder in der Reserve (aufsteigend). */
export function playersWithSeer(state: Readonly<GameState>, data: GameData): PlayerIndex[] {
  const seers = new Set<PlayerIndex>();
  for (const unit of Object.values(state.units)) if (isSeerUnit(unit, data)) seers.add(unit.owner);
  return state.players.filter((p) => !p.eliminated && seers.has(p.index)).map((p) => p.index);
}

/** W-4 (W1d): Ereignis der nächsten Runde (oberstes des Stapels), `null` wenn es noch nicht feststeht oder ohne Schalter. */
export function nextWorldEvent(state: Readonly<GameState>): string | null {
  return state.worldEvents?.deck[0] ?? null;
}

/**
 * W-4 (W1d): Jeder aktive Spieler, der jetzt eine Seher-Einheit auf dem Brett oder in der Reserve hat und das Ereignis
 * der nächsten Runde in dieser Runde noch nicht gesehen hat, sieht es jetzt als privates Ereignis (R-18, R-19.3).
 * Die Engine ruft das direkt nach dem Aufdecken und am Ende jeder weiteren Phase bis zu den Nachkampf-Zaubern auf,
 * damit ein Seher so früh wie möglich wirkt (R-1.9, F96). Das Wissen bleibt für die Runde, auch wenn der Seher fällt.
 * Ohne Schalter, ohne laufendes Ereignis oder ohne feststehendes nächstes Ereignis passiert nichts.
 */
export function previewWorldEvent(state: GameState, data: GameData): void {
  const events = state.worldEvents;
  if (!events || events.current === null) return;
  const next = nextWorldEvent(state);
  if (next === null) return;
  for (const p of playersWithSeer(state, data)) {
    if (events.previewedBy.includes(p)) continue;
    events.previewedBy.push(p);
    events.previewedBy.sort((a, b) => a - b);
    emit(state, { type: "world_event_preview", player: p, eventId: next }, [p]);
  }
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
