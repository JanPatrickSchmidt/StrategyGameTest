/**
 * Kaufleiste zum Einblenden (G1e): das Kaufangebot (R-4.5, R-11) als ein- und ausblendbare Leiste über dem Brett.
 * Kompakte Karten (Name, Kosten als Münze, Typ, bei Einheiten ⚔/♥, Stapelstand, gekauft), der volle Kartentext
 * erscheint beim Überfahren. Basis, Königreich und Klassen-Pool stehen in getrennten Abschnitten.
 * Rein, ohne DOM: `planningPanel.ts` zeichnet nur, was hier berechnet wird. Ob ein Kauf möglich ist, entscheidet
 * weiter allein die Engine (`buyOptions` → `PlanBuilder.probe`).
 */
import type { GameData, RejectionReason } from "@game/engine";
import { type BuyOption, type PileGroup, pileGroupName } from "./buyOffer";
import { cardRulesText } from "./cardRules";
import { CARD_TYPE_NAMES } from "./handBar";
import { reasonText } from "./planner";

export type ShopCardState = "ready" | "blocked";

export interface ShopCardView {
  cardId: string;
  name: string;
  /** Kosten in Gold (Münze auf der Karte). */
  cost: number;
  /** „Einheit“, „Zauber“, „Ressource“. */
  type: string;
  /** Nur Einheiten: Angriff und Leben, z. B. „⚔ 3 ♥ 5“. */
  stats: string | null;
  /** Stapelstand zu Rundenbeginn (R-4.5), z. B. „Stapel 20“, leer: „Stapel leer“. */
  pile: string;
  /** In dieser Planung schon gekauft (0 = keine Anzeige). */
  bought: number;
  state: ShopCardState;
  /** Kurzer Sperrgrund in der Sprache der Oberfläche, sonst `null`. */
  blocked: string | null;
  /** Voller Kartentext für das Überfahren (Tooltip und Infozeile der Leiste). */
  fullText: string;
}

export interface ShopSection {
  group: PileGroup;
  /** Überschrift, z. B. „Basis“, „Königreich“, „Klassen-Pool (Krieger)“. */
  title: string;
  cards: ShopCardView[];
}

/** Kurze Sperrgründe für die kompakte Karte; der volle Grund (mit Regel-Kennung) steht im Text beim Überfahren. */
const SHORT_REASONS: Partial<Record<RejectionReason, string>> = {
  pileEmpty: "Stapel leer",
  pileLimitReached: "Stapel ausgeschöpft",
};

/** Kurzer Sperrgrund auf der kompakten Karte (R-11.1 Gold, R-11.3/11.4 Stapel), sonst `null`. */
export function shopBlockedText(reason: RejectionReason | null): string | null {
  return reason ? (SHORT_REASONS[reason] ?? reasonText(reason)) : null;
}

/** G1e: kompakte Karte des Kaufangebots. */
export function shopCardView(data: GameData, option: BuyOption): ShopCardView {
  const card = option.card;
  const blocked = shopBlockedText(option.blocked);
  const lines = [`${card.name} – ${option.cost} Gold`, cardRulesText(data, card)];
  if (option.bought > 0) lines.push(`In dieser Planung gekauft: ${option.bought}`);
  lines.push(option.blocked ? `Nicht möglich: ${reasonText(option.blocked)}` : "Anklicken: kaufen (kommt beim Aufdecken auf den Ablagestapel)");
  return {
    cardId: option.cardId,
    name: card.name,
    cost: option.cost,
    type: CARD_TYPE_NAMES[card.type],
    stats: card.type === "unit" ? `⚔ ${card.stats.attack} ♥ ${card.stats.hp}` : null,
    pile: option.pileAtStart > 0 ? `Stapel ${option.pileAtStart}` : "Stapel leer",
    bought: option.bought,
    state: blocked ? "blocked" : "ready",
    blocked,
    fullText: lines.filter((l) => l.length > 0).join("\n"),
  };
}

/** G1e: Abschnitte der Leiste in der Reihenfolge Basis, Königreich, Klassen-Pool; leere Gruppen fallen weg. */
export function shopSections(data: GameData, options: readonly BuyOption[]): ShopSection[] {
  const sections: ShopSection[] = [];
  for (const group of ["basic", "kingdom", "class"] as const) {
    const inGroup = options.filter((o) => o.group === group);
    if (inGroup.length === 0) continue;
    sections.push({ group, title: pileGroupName(data, group, options), cards: inGroup.map((o) => shopCardView(data, o)) });
  }
  return sections;
}

/** G1e: Beschriftung des Knopfs zum Ein- und Ausblenden, mit Anzahl der geplanten Käufe. */
export function shopToggleText(open: boolean, boughtTotal: number): string {
  const count = boughtTotal > 0 ? ` (${boughtTotal} gekauft)` : "";
  return open ? `Kaufleiste schließen${count}` : `Kaufleiste öffnen${count}`;
}
