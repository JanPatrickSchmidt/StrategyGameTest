import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type GameState, getPlayer, loadGameData } from "@game/engine";
import { addBuy, buyOptions } from "./buyOffer";
import { cardRulesText } from "./cardRules";
import { PlanBuilder } from "./planner";
import { GameSession, HUMAN } from "./session";
import { shopBlockedText, shopCardView, shopSections, shopToggleText } from "./shopBar";

const data = loadGameData();
const here = dirname(fileURLToPath(import.meta.url));

function setup(options: { roundGold?: number; treasury?: number; edit?: (state: GameState) => void } = {}): PlanBuilder {
  const session = new GameSession(data, { seed: 3 });
  const state = structuredClone(session.state);
  const p = getPlayer(state, HUMAN);
  p.roundGold = options.roundGold ?? 10;
  p.treasury = options.treasury ?? 0;
  options.edit?.(state);
  return new PlanBuilder(state, data, HUMAN);
}

function view(builder: PlanBuilder, cardId: string) {
  const option = buyOptions(data, builder).find((o) => o.cardId === cardId);
  if (!option) throw new Error(`${cardId} fehlt im Angebot`);
  return shopCardView(data, option);
}

describe("G1e: Kaufleiste zum Einblenden", () => {
  it("G1e, R-4.5: Basis, Königreich und Klassen-Pool stehen in getrennten Abschnitten mit allen Karten des Angebots", () => {
    const builder = setup();
    const options = buyOptions(data, builder);
    const sections = shopSections(data, options);
    expect(sections.map((s) => s.group)).toEqual(["basic", "kingdom", "class"]);
    expect(sections[0]?.title).toBe("Basis");
    expect(sections[1]?.title).toBe("Königreich");
    expect(sections[2]?.title).toMatch(/^Klassen-Pool \(.+\)$/);
    expect(sections.flatMap((s) => s.cards.map((c) => c.cardId))).toEqual(options.map((o) => o.cardId));
    expect(sections[1]?.cards).toHaveLength(16);
  });

  it("G1e: kompakte Karte mit Name, Kosten, Typ und Stapel; Einheiten mit Angriff und Leben", () => {
    const builder = setup();
    expect(view(builder, "silver")).toMatchObject({ name: "Silber", cost: 3, type: "Ressource", stats: null, pile: "Stapel 20", bought: 0, state: "ready", blocked: null });
    const unit = buyOptions(data, builder).find((o) => o.card.type === "unit");
    if (!unit || unit.card.type !== "unit") throw new Error("keine Einheit im Angebot");
    const card = shopCardView(data, unit);
    expect(card.type).toBe("Einheit");
    expect(card.stats).toBe(`⚔ ${unit.card.stats.attack} ♥ ${unit.card.stats.hp}`);
  });

  it("G1e: voller Kartentext beim Überfahren (Name, Kosten, Regeltext, Hinweis zum Kaufen)", () => {
    const builder = setup();
    const option = buyOptions(data, builder).find((o) => o.group === "kingdom");
    if (!option) throw new Error("kein Königreich");
    const card = shopCardView(data, option);
    expect(card.fullText.split("\n")[0]).toBe(`${option.card.name} – ${option.cost} Gold`);
    expect(card.fullText).toContain(cardRulesText(data, option.card));
    expect(card.fullText).toContain("Anklicken: kaufen");
  });

  it("G1e, R-11.2: geplante Käufe erscheinen auf der Karte und im Text", () => {
    const builder = setup({ roundGold: 10 });
    expect(addBuy(builder, "silver")).toBeNull();
    const silver = view(builder, "silver");
    expect(silver.bought).toBe(1);
    expect(silver.fullText).toContain("In dieser Planung gekauft: 1");
  });

  it("G1e, R-11.1: zu wenig Gold sperrt die Karte und nennt den Grund", () => {
    const builder = setup({ roundGold: 2, treasury: 0 });
    const silver = view(builder, "silver");
    expect(silver.state).toBe("blocked");
    expect(silver.blocked).toBe(shopBlockedText("notEnoughGold"));
    expect(silver.fullText).toContain("Nicht möglich:");
  });

  it("G1e, R-11.4: leerer Stapel – „Stapel leer“ auf der Karte, voller Grund mit Regel im Text", () => {
    const builder = setup({ edit: (s) => (s.supply["silver"] = 0) });
    const silver = view(builder, "silver");
    expect(silver).toMatchObject({ pile: "Stapel leer", state: "blocked", blocked: "Stapel leer" });
    expect(silver.fullText).toContain("R-11.4");
  });

  it("G1e, R-11.3: ausgeschöpfter Stapel – „Stapel ausgeschöpft“", () => {
    const builder = setup({ roundGold: 100, edit: (s) => (s.supply["gold_bar"] = 1) });
    expect(addBuy(builder, "gold_bar")).toBeNull();
    const bar = view(builder, "gold_bar");
    expect(bar).toMatchObject({ bought: 1, state: "blocked", blocked: "Stapel ausgeschöpft" });
    expect(bar.fullText).toContain("R-11.3");
  });

  it("G1e: Knopf zum Ein- und Ausblenden nennt die Zahl der geplanten Käufe", () => {
    expect(shopToggleText(false, 0)).toBe("Kaufleiste öffnen");
    expect(shopToggleText(true, 0)).toBe("Kaufleiste schließen");
    expect(shopToggleText(false, 2)).toBe("Kaufleiste öffnen (2 gekauft)");
  });

  it("G1e: Leiste liegt über dem Brett, ist anfangs ausgeblendet und wird von der Planung gefüllt", () => {
    const html = readFileSync(resolve(here, "../index.html"), "utf8");
    const board = html.slice(html.indexOf('<section id="board-area"'), html.indexOf("</section>", html.indexOf('<section id="board-area"')));
    expect(board).toMatch(/<div id="shop"[^>]*\bhidden\b/);
    expect(html).toMatch(/#board-area #shop \{[^}]*position: absolute;[^}]*top: 8px;/);
    const main = readFileSync(resolve(here, "main.ts"), "utf8");
    expect(main).toContain('element<HTMLDivElement>("shop")');
    const panel = readFileSync(resolve(here, "planningPanel.ts"), "utf8");
    // „Kaufen“ blendet ein, die anderen Schritte aus; Esc schließt.
    expect(panel).toContain('this.shopOpen = step === "buy";');
    expect(main).toMatch(/Escape[^\n]*toggleShop\(false\)/);
  });
});
