import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type GameState, getPlayer, loadGameData, type RejectionReason } from "@game/engine";
import { addBuy } from "./buyOffer";
import { gameEndSummary } from "./gameEnd";
import { addWithdraw } from "./planExtras";
import { PlanBuilder, type PlannedEntry, reasonText } from "./planner";
import { plannedGroups, plannedItemText, removalIndex, stepTabs } from "./planSteps";
import { ruleHelp, ruleIdsIn, stripRuleIds } from "./ruleHelp";
import { GameSession, HUMAN } from "./session";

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

describe("G1f: Planungsschritte", () => {
  it("G1f, R-5: Schrittleiste „1 Ausspielen · 2 Kaufen · 3 Aufstellen“ in der Reihenfolge der Ausführung, ohne Planung alle Zähler 0", () => {
    const builder = setup();
    const tabs = stepTabs(builder.step, builder.entries());
    expect(tabs.map((t) => t.label)).toEqual(["1 Ausspielen", "2 Kaufen", "3 Aufstellen"]);
    expect(tabs.map((t) => t.count)).toEqual([0, 0, 0]);
    expect(tabs.map((t) => t.current)).toEqual([true, false, false]);
    expect(tabs[0]?.title).toBe("Schritt 1 von 3: Ausspielen – noch nichts geplant");
  });

  it("G1f, R-5, R-7.6, R-11.2: Zähler je Schritt zählen die dort geplanten Aktionen; der aktuelle Schritt ist markiert", () => {
    const builder = setup({ roundGold: 10, treasury: 4 });
    expect(addWithdraw(builder, 2)).toBeNull(); // Schritt Ausspielen
    expect(addBuy(builder, "silver")).toBeNull(); // wechselt in den Schritt Kaufen
    expect(addBuy(builder, "silver")).toBeNull();
    const tabs = stepTabs(builder.step, builder.entries());
    expect(tabs.map((t) => [t.step, t.count, t.current])).toEqual([
      ["play", 1, false],
      ["buy", 2, true],
      ["position", 0, false],
    ]);
    expect(tabs[1]?.title).toBe("Schritt 2 von 3: Kaufen – 2 Aktionen geplant");
    expect(tabs[0]?.title).toBe("Schritt 1 von 3: Ausspielen – 1 Aktion geplant");
  });

  it("G1f: kompakte Liste „Geplant“ – nach Schritten gruppiert, gleiche Käufe zusammengefasst („×2“), leere Schritte fehlen", () => {
    const builder = setup({ roundGold: 10, treasury: 4 });
    addWithdraw(builder, 2);
    addBuy(builder, "silver");
    addBuy(builder, "silver");
    const groups = plannedGroups(data, builder.preview(), builder.entries());
    expect(groups.map((g) => `${g.number} ${g.name}`)).toEqual(["1 Ausspielen", "2 Kaufen"]);
    const buy = groups[1]?.items ?? [];
    expect(buy).toHaveLength(1);
    expect(buy[0] && plannedItemText(buy[0])).toBe(`${data.cards.get("silver")?.name} kaufen ×2`);
    expect(groups[0]?.items[0] && plannedItemText(groups[0].items[0])).toBe("2 Gold aus der Schatzkammer entnehmen");
  });

  it("G1f: Entfernen eines zusammengefassten Eintrags streicht genau eine Aktion (die zuletzt geplante)", () => {
    const builder = setup();
    addBuy(builder, "silver");
    addBuy(builder, "silver");
    const item = plannedGroups(data, builder.preview(), builder.entries())[0]?.items[0];
    if (!item) throw new Error("Eintrag fehlt");
    expect(removalIndex(item)).toBe(1);
    builder.remove(item.section, removalIndex(item));
    const after = plannedGroups(data, builder.preview(), builder.entries())[0]?.items[0];
    expect(after && plannedItemText(after)).toBe(`${data.cards.get("silver")?.name} kaufen`);
  });

  it("G1f, R-11.3, R-11.4: abgelehnte Aktionen stehen einzeln mit Grund, ohne Regel-Kennung", () => {
    const builder = setup();
    const before = builder.preview();
    const entries: PlannedEntry[] = [
      { section: "buy", index: 0, action: { type: "buy", cardId: "silver" }, rejection: null },
      { section: "buy", index: 1, action: { type: "buy", cardId: "silver" }, rejection: "pileEmpty" },
    ];
    const items = plannedGroups(data, before, entries)[0]?.items ?? [];
    expect(items.map((i) => [i.count, i.rejected])).toEqual([
      [1, null],
      [1, "Stapel ist leer"],
    ]);
    const tabs = stepTabs("play", entries);
    expect(tabs[1]).toMatchObject({ count: 2, rejected: 1 });
    expect(tabs[1]?.title).toBe("Schritt 2 von 3: Kaufen – 2 Aktionen geplant, davon 1 abgelehnt");
  });
});

describe("G1f: Regel-Kennungen in die Hilfe", () => {
  it("G1f: Kennungen werden aus angezeigten Texten entfernt, der Rest bleibt lesbar", () => {
    expect(stripRuleIds("Kapazität erreicht (R-3.6)")).toBe("Kapazität erreicht");
    expect(stripRuleIds("Nicht möglich: Stapel ist leer (R-11.4).")).toBe("Nicht möglich: Stapel ist leer.");
    expect(stripRuleIds("Kaufen (R-11.3, R-11.4) jetzt")).toBe("Kaufen jetzt");
    expect(stripRuleIds("Rundenvorrat (Rest geht in die Schatzkammer, R-12.5). Entnahme jederzeit (R-7.6).")).toBe(
      "Rundenvorrat (Rest geht in die Schatzkammer). Entnahme jederzeit.",
    );
    expect(stripRuleIds("Zeile 1 (R-4.5)\nZeile 2")).toBe("Zeile 1\nZeile 2");
    expect(stripRuleIds("ohne Kennung: 3 Gold")).toBe("ohne Kennung: 3 Gold");
    expect(ruleIdsIn("a (R-11.3, R-11.4) b R-11.3")).toEqual(["R-11.3", "R-11.4"]);
  });

  it("G1f: jede Regel-Kennung aus Ablehnungsgründen und Partieende-Texten steht in der Hilfe, jede Hilfe-Kennung gibt es in der Spec", () => {
    const reasons: RejectionReason[] = ["capacityExceeded", "pileEmpty", "pileLimitReached", "notEnoughGold", "cellOccupied"];
    const texts = reasons.map((r) => reasonText(r));
    // Partieende-Texte (R-13.x) über eine zu Ende gespielte Partie.
    const session = new GameSession(data, { seed: 1 });
    session.autopilotToEnd();
    const summary = gameEndSummary(data, session.view());
    expect(summary).not.toBeNull();
    if (summary) texts.push(summary.reasonText);
    // Feste Texte der Planung, die eine Kennung nennen.
    texts.push("R-6.4 R-7.6 R-12.5 R-14.5 R-13.2 R-13.3 R-13.4 R-13.5");
    const help = ruleHelp(data);
    const helpIds = new Set(help.map((r) => r.id));
    for (const text of texts) for (const id of ruleIdsIn(text)) expect(helpIds, `${id} fehlt in der Hilfe`).toContain(id);
    const spec = readFileSync(resolve(here, "../../../docs/spec/regeln-prototyp.md"), "utf8");
    for (const id of helpIds) expect(spec, `${id} fehlt in der Spec`).toMatch(new RegExp(`\\*\\*${id.replace(".", "\\.")}[ *]`));
    expect(help.every((r) => r.text.length > 0 && !/R-\d/.test(r.text))).toBe(true);
    expect(help.find((r) => r.id === "R-13.3")?.text).toContain(`${data.config.powerToWin} Machtpunkte`);
  });

  it("R-11.3: Hilfetext zu gleichzeitigen Käufen – alle bekommen ihre Kopien, fehlende werden erzeugt, nichts wird aufgeteilt", () => {
    const text = ruleHelp(data).find((r) => r.id === "R-11.3")?.text ?? "";
    expect(text).toContain("bekommen trotzdem alle ihre Kopien");
    expect(text).toContain("Fehlende Kopien werden erzeugt");
    expect(text).toContain("Stapel steht danach auf 0");
    expect(text).not.toMatch(/aufgeteilt/i);
  });

  it("G2a: Hilfe-Text der Spielseite beschreibt Figuren je Einheit statt der alten Formen und verweist auf die Figuren-Übersicht", () => {
    const html = readFileSync(resolve(here, "../index.html"), "utf8");
    const hint = html.match(/<p class="hint">Die echte Engine[\s\S]*?<\/p>/)?.[0] ?? "";
    expect(hint).not.toBe("");
    for (const old of ["Block", "Kegel", "Kugel"]) expect(hint, `alte Form „${old}“`).not.toContain(old);
    expect(hint).toContain("eigene Figur");
    expect(hint).toContain("Spielerfarbe als Akzent");
    expect(hint).toContain("grau und schräg = verwundet");
    expect(hint).toContain('href="figuren.html"');
  });

  it("G1f: Planung und Spielseite zeigen keine Regel- oder Aufgaben-Kennungen mehr in festen Texten; die Hilfe hat die Regel-Liste", () => {
    const panel = readFileSync(resolve(here, "planningPanel.ts"), "utf8");
    // Nur Zeichenketten prüfen (Kommentare dürfen Kennungen nennen).
    const strings = panel.match(/(["`])(?:(?!\1)[^\\]|\\.)*\1/g) ?? [];
    expect(strings.filter((s) => /R-\d/.test(s))).toEqual([]);
    const html = readFileSync(resolve(here, "../index.html"), "utf8");
    const help = /<div id="help-body"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
    expect(help).toContain('<dl id="help-rules">');
    expect(help).not.toMatch(/R-\d/);
    expect(help).not.toMatch(/\((?:C|G)\d[a-z0-9]*\)/);
  });
});
