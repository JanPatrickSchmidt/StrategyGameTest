/**
 * Weltereignisse im Rundenablauf (W-2, W-3, W1b): Spieler-Effekte und Bonuskarten des laufenden Ereignisses.
 * Die übrigen Rundenwirkungen fragen ihre Stellen selbst ab (`economy.ts` Kaufrabatt, `resolution.ts` Durchbruch
 * und Gold der Mitte). Ohne Schalter bzw. ohne laufendes Ereignis passiert hier nichts.
 */
import type { GameData } from "./data";
import type { WorldEventEffectTime } from "./dataTypes";
import { applyStateEffect } from "./aftermath";
import { priorityForRound } from "./marks";
import { emit, type GameState, getPlayer } from "./state";
import { currentWorldEvent, worldEventBonusCards, worldEventModifiers } from "./worldEvents";

/**
 * W1b `playerEffects`: wendet die Effekte des laufenden Ereignisses mit Zeitpunkt `when` auf jeden aktiven Spieler an
 * (Prioritätsreihenfolge R-1.7). Zu Rundenbeginn geht Gold laut `to` (Standard: Rundenvorrat), am Rundenende in die
 * Schatzkammer (R-10.3); Anführer-XP zählen für den nächsten Aufstieg (R-6.6).
 */
export function applyWorldEventPlayerEffects(state: GameState, data: GameData, when: WorldEventEffectTime): void {
  const event = currentWorldEvent(state, data);
  if (event === null) return;
  const effects = worldEventModifiers(state, data, "playerEffects")
    .filter((m) => m.when === when)
    .flatMap((m) => m.effects);
  if (effects.length === 0) return;
  emit(state, { type: "world_event_effects_applied", eventId: event.id, when });
  for (const player of priorityForRound(state.round)) {
    if (getPlayer(state, player).eliminated) continue;
    for (const effect of effects) {
      applyStateEffect(state, data, effect, { player, unitId: null, frontOpponent: null, duringPlanning: when === "roundStart" });
    }
  }
}

/** W1b `bonusCards`: jeder aktive Spieler zieht beim Nachziehen dieser Runde (R-12.6) zusätzliche Karten. */
export function addWorldEventBonusCards(state: GameState, data: GameData): void {
  const event = currentWorldEvent(state, data);
  const bonus = worldEventBonusCards(state, data);
  if (event === null || bonus <= 0) return;
  emit(state, { type: "world_event_bonus_cards", eventId: event.id, amount: bonus });
  for (const p of state.players) {
    if (!p.eliminated) p.nextRound.cards += bonus;
  }
}
