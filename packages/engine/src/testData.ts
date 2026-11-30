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
