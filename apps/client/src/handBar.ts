/**
 * Hand und Gold unten (G1d): Handkarten als kleine Karten mit Name, Kosten, Typ und – bei Einheiten – Angriff
 * und Leben; gewählte und gesperrte Karten sind klar markiert. Daneben groß der Rundenvorrat und die
 * Schatzkammer (R-6.2, R-7.6). Rein, ohne DOM: `planningPanel.ts` zeichnet nur, was hier berechnet wird.
 */
import type { CardData, PlayerView } from "@game/engine";
import { type CardEntry, ownEntry, type PlanBuilder } from "./planner";

/** Kurzname des Kartentyps auf der kleinen Karte. */
export const CARD_TYPE_NAMES: Record<CardData["type"], string> = {
  unit: "Einheit",
  spell: "Zauber",
  resource: "Ressource",
  curse: "Fluch",
};

export type HandCardState = "ready" | "chosen" | "blocked";

export interface HandCardView {
  instanceId: number;
  name: string;
  /** Goldkosten beim Ausspielen (wie die Engine sie berechnet, z. B. nach Resonanz-Rabatt R-17.3), als Zahl für die Münze auf der Karte. */
  cost: number;
  /** „Einheit“, „Zauber (vor dem Kampf)“ … */
  type: string;
  /** Nur Einheiten: Angriff und Leben, z. B. „⚔ 3 ♥ 5“. */
  stats: string | null;
  state: HandCardState;
  /** Grund der Sperre in der Sprache der Oberfläche, sonst `null`. */
  blocked: string | null;
}

/** Zauber-Slot im Typ der Karte (R-7.3). */
const SLOT_NAMES = { pre: "vor dem Kampf", post: "nach dem Kampf" } as const;

function typeText(card: CardData): string {
  return card.type === "spell" ? `${CARD_TYPE_NAMES.spell} (${SLOT_NAMES[card.slot]})` : CARD_TYPE_NAMES[card.type];
}

/**
 * Warum eine Handkarte gerade nicht ausgespielt werden kann, sonst `null`. Ressourcen werden automatisch
 * ausgespielt (R-6.4), Flüche gar nicht; Einheiten und Zauber sind gesperrt, wenn Rundenvorrat und Schatzkammer
 * zusammen nicht reichen (R-7.1, R-7.3, R-7.6) und es keine alternativen Kosten gibt (R-14.6). Alles Weitere (z. B. belegter
 * Zauber-Slot) prüft die Engine beim Planen und meldet es wie bisher.
 */
export function handCardBlocked(builder: PlanBuilder, view: PlayerView, card: CardData): string | null {
  if (card.type === "resource") return "wird automatisch ausgespielt";
  if (card.type === "curse") return "nicht ausspielbar";
  if (card.type === "unit" && card.altCost) return null;
  const own = ownEntry(view);
  return builder.goldCost(card) > own.roundGold + own.treasury ? "Gold reicht nicht" : null;
}

/** G1d: kleine Karten der Hand; `chosen` = Kennung der gerade gewählten Karte (Einheit oder Zauber). */
export function handCardViews(builder: PlanBuilder, view: PlayerView, hand: readonly CardEntry[], chosen: number | null): HandCardView[] {
  return hand.map(({ instanceId, card }) => {
    const blocked = handCardBlocked(builder, view, card);
    return {
      instanceId,
      name: card.name,
      cost: builder.goldCost(card),
      type: typeText(card),
      stats: card.type === "unit" ? `⚔ ${card.stats.attack} ♥ ${card.stats.hp}` : null,
      state: instanceId === chosen ? "chosen" : blocked ? "blocked" : "ready",
      blocked,
    };
  });
}

export interface GoldView {
  /** Rundenvorrat (R-6.2); übriges Gold geht am Rundenende in die Schatzkammer (R-12.5). */
  round: number;
  /** Schatzkammer (R-7.6). */
  treasury: number;
}

/** G1d: Gold für die große Anzeige neben der Hand. */
export function goldView(view: PlayerView): GoldView {
  const own = ownEntry(view);
  return { round: own.roundGold, treasury: own.treasury };
}
