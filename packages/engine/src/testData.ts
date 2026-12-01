/**
 * Nur für Tests (P21): Spieldaten mit festen Testwerten für einzelne Einheitenkarten.
 *
 * Regeltests, die mit festen Zahlen rechnen (z. B. „5 Schaden, Panzer 1 → 4 LP Verlust“), sollen nicht bei
 * jedem Balancing-Schritt neue Erwartungen brauchen. Sie setzen die Werte der Karten, die sie benutzen,
 * hier ausdrücklich. Die echten Kartenwerte prüft allein `balancingData.test.ts`.
 *
 * Wird nicht über `index.ts` exportiert.
 */
import type { CardData, GameData, UnitStats } from "./data";

export function withUnitStats(data: GameData, overrides: Readonly<Record<string, Partial<UnitStats>>>): GameData {
  const cards = new Map<string, CardData>(data.cards);
  for (const [id, stats] of Object.entries(overrides)) {
    const card = data.cards.get(id);
    if (!card || card.type !== "unit") throw new Error(`withUnitStats: ${id} ist keine Einheitenkarte`);
    cards.set(id, { ...card, stats: { ...card.stats, ...stats } });
  }
  return { ...data, cards };
}

/**
 * Nur für Tests (B0c3c3b): feste Zahl für den Effekt `effectIndex` der Fähigkeit `abilityIndex` einer Einheitenkarte
 * (z. B. Fähigkeitsschaden des Lehrlings). Der Effekt muss eine Zahl als `amount` haben.
 */
export function withAbilityAmount(data: GameData, cardId: string, amount: number, abilityIndex = 0, effectIndex = 0): GameData {
  const card = data.cards.get(cardId);
  if (!card || card.type !== "unit") throw new Error(`withAbilityAmount: ${cardId} ist keine Einheitenkarte`);
  const abilities = card.abilities ?? [];
  const ability = abilities[abilityIndex];
  const effect = ability?.effects[effectIndex];
  if (!ability || !effect || !("amount" in effect) || typeof effect.amount !== "number") {
    throw new Error(`withAbilityAmount: ${cardId} hat an Stelle ${abilityIndex}/${effectIndex} keinen Effekt mit fester Zahl`);
  }
  const effects = ability.effects.map((e, i) => (i === effectIndex ? { ...effect, amount } : e));
  const newAbilities = abilities.map((a, i) => (i === abilityIndex ? { ...ability, effects } : a));
  const cards = new Map<string, CardData>(data.cards);
  cards.set(cardId, { ...card, abilities: newAbilities });
  return { ...data, cards };
}
