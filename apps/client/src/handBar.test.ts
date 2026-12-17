import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type CardData, loadGameData } from "@game/engine";
import { CARD_TYPE_NAMES, goldView, handCardBlocked, handCardViews } from "./handBar";
import { handCards, ownEntry, type PlanBuilder } from "./planner";
import { GameSession } from "./session";

const data = loadGameData();
const here = dirname(fileURLToPath(import.meta.url));

function start(seed = 1): PlanBuilder {
  return new GameSession(data, { seed }).planner();
}

function cardOf(type: CardData["type"], pred: (c: CardData) => boolean = () => true): CardData {
  const card = [...data.cards.values()].find((c) => c.type === type && pred(c));
  if (!card) throw new Error(`keine Karte vom Typ ${type}`);
  return card;
}

describe("G1d: Hand und Gold unten", () => {
  it("G1d: jede Handkarte zeigt Name, Kosten und Typ, Einheiten zusätzlich Angriff und Leben", () => {
    const builder = start();
    const view = builder.preview();
    const hand = handCards(data, view);
    expect(hand.length).toBeGreaterThan(0);
    const cards = handCardViews(builder, view, hand, null);
    expect(cards.map((c) => c.instanceId)).toEqual(hand.map((c) => c.instanceId));
    for (const [i, card] of cards.entries()) {
      const entry = hand[i];
      if (!entry) throw new Error("Hand passt nicht");
      expect(card.name).toBe(entry.card.name);
      expect(card.cost).toBe(builder.goldCost(entry.card));
      expect(card.type.startsWith(CARD_TYPE_NAMES[entry.card.type])).toBe(true);
      if (entry.card.type === "unit") expect(card.stats).toBe(`⚔ ${entry.card.stats.attack} ♥ ${entry.card.stats.hp}`);
      else expect(card.stats).toBeNull();
    }
  });

  it("G1d: die gewählte Karte ist als „chosen“ markiert, alle anderen nicht", () => {
    const builder = start();
    const view = builder.preview();
    const hand = handCards(data, view);
    const first = hand[0];
    if (!first) throw new Error("leere Hand");
    const cards = handCardViews(builder, view, hand, first.instanceId);
    expect(cards.filter((c) => c.state === "chosen").map((c) => c.instanceId)).toEqual([first.instanceId]);
  });

  it("G1d, R-6.4: Ressourcen sind auf der Hand gesperrt (werden automatisch ausgespielt), Flüche ebenso", () => {
    const builder = start();
    const view = builder.preview();
    expect(handCardBlocked(builder, view, cardOf("resource"))).toBe("wird automatisch ausgespielt");
    expect(handCardBlocked(builder, view, cardOf("curse"))).toBe("nicht ausspielbar");
  });

  it("G1d, R-7.1, R-7.6: Einheit gesperrt, wenn Rundenvorrat und Schatzkammer zusammen nicht reichen", () => {
    const builder = start();
    const view = builder.preview();
    const own = ownEntry(view);
    const available = own.roundGold + own.treasury;
    const expensive = cardOf("unit", (c) => c.type === "unit" && !c.altCost && builder.goldCost(c) > available);
    const cheap = cardOf("unit", (c) => c.type === "unit" && !c.altCost && builder.goldCost(c) <= available);
    expect(handCardBlocked(builder, view, expensive)).toBe("Gold reicht nicht");
    expect(handCardBlocked(builder, view, cheap)).toBeNull();
  });

  it("G1d, R-14.6: Einheiten mit alternativen Kosten bleiben wählbar, auch wenn das Gold nicht reicht", () => {
    const builder = start();
    const view = builder.preview();
    const alt = cardOf("unit", (c) => c.type === "unit" && c.altCost !== undefined);
    expect(handCardBlocked(builder, view, alt)).toBeNull();
  });

  it("G1d, R-6.2, R-7.6: Gold-Anzeige nennt Rundenvorrat und Schatzkammer des Betrachters", () => {
    const view = start().preview();
    const own = ownEntry(view);
    expect(goldView(view)).toEqual({ round: own.roundGold, treasury: own.treasury });
  });

  it("G1d: Leiste unten mit Hand, Gold und „Planung bestätigen“ als einzigem primären Knopf der Planung", () => {
    const panel = readFileSync(resolve(here, "planningPanel.ts"), "utf8");
    expect(panel).toContain('el("div", { className: "hand-dock" }, row, goldBox, el("div", { className: "row confirm-row" }, confirm))');
    expect(panel.match(/className: "primary"/g)?.length).toBe(1);
    const html = readFileSync(resolve(here, "../index.html"), "utf8");
    expect(html).toMatch(/#planning \.hand-dock \{[^}]*position: sticky; bottom: 0;/);
    expect(html).not.toContain('id="autopilot" class="primary"');
    expect(readFileSync(resolve(here, "main.ts"), "utf8")).not.toContain('autopilot.classList.toggle("primary"');
  });

  it("G1d: Bedienung bleibt – Klick auf eine Handkarte wählt sie wie bisher (Einheit → Feld, Zauber → Ziel)", () => {
    const panel = readFileSync(resolve(here, "planningPanel.ts"), "utf8");
    expect(panel).toContain("this.clickHandCard(builder, entry.instanceId, isSpell");
    expect(panel).toContain('this.selection = chosen ? null : { kind: "card", cardInstanceId: instanceId }');
    expect(panel).toContain("this.spellCard = chosen ? null : instanceId");
  });
});
