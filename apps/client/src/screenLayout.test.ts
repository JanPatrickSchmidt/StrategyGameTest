import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// G1b: Bildschirm-Gerüst der Partie-Seite (apps/client/index.html). Die Sichtbarkeit ohne Scrollen bei 1280 × 720
// prüft `npm run screenshots` im Browser; hier wird der Aufbau der Seite geprüft.
const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(here, "../index.html"), "utf8");
const mainCode = readFileSync(resolve(here, "main.ts"), "utf8");

/** Inhalt des Elements mit der Kennung `id` (bis zum passenden schließenden Tag gleichen Namens, ohne Verschachtelung gleicher Tags). */
function section(id: string): string {
  const open = new RegExp(`<(\\w+)[^>]*\\bid="${id}"[^>]*>`).exec(html);
  if (!open) throw new Error(`#${id} fehlt`);
  const tag = open[1] ?? "";
  const start = open.index + open[0].length;
  let depth = 1;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, "g");
  re.lastIndex = start;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[1] === "/" ? -1 : 1;
    if (depth === 0) return html.slice(start, m.index);
  }
  throw new Error(`#${id} nicht geschlossen`);
}

describe("G1b: Bildschirm-Gerüst", () => {
  it("G1b: alle Element-Kennungen, die main.ts benutzt, stehen genau einmal in index.html", () => {
    const ids = [...mainCode.matchAll(/element<[^>]+>\("([\w-]+)"\)/g)].map((m) => m[1] ?? "");
    expect(ids.length).toBeGreaterThan(15);
    for (const id of ids) expect(html.split(`id="${id}"`).length - 1, id).toBe(1);
  });

  it("G1b: das Spiel füllt das Fenster (Raster über die volle Höhe, kein Seiten-Scrollen)", () => {
    expect(html).toMatch(/body \{ overflow: hidden; \}/);
    expect(html).toMatch(/main#game \{[^}]*height: 100vh;[^}]*display: grid;/);
    expect(html).toContain('grid-template-areas: "top top" "board side" "bottom side"');
  });

  it("G1b: oben die Rundenleiste mit Runde/Phase, Meldung und Menü für Seed, Neue Partie und Autopilot", () => {
    const top = section("topbar");
    for (const id of ["score-header", "message", "menu", "help"]) expect(top, id).toContain(`id="${id}"`);
    const menu = section("menu");
    for (const id of ["seed", "new-game", "pass", "autopilot", "to-end"]) expect(menu, id).toContain(`id="${id}"`);
  });

  it("G1b: Anleitung steht einklappbar unter „Hilfe“, der Zustands-Text unter „Details“", () => {
    expect(section("help")).toContain("Die echte Engine läuft im Browser");
    expect(html).toMatch(/<details id="details"[^>]*>\s*<summary>Details/);
    expect(section("details")).toContain('id="state"');
  });

  it("G1b: Brett in der Mitte (mit Wiedergabe-Leiste), Spielerleiste rechts, Planung unten", () => {
    const board = section("board-area");
    expect(board).toContain('id="board"');
    expect(board).toContain('id="replay"');
    const side = section("side");
    // G1h: Das Ergebnis am Partieende liegt seit G1h als Einblendung im Brettbereich (eigener Test in resultOverlay.test.ts).
    expect(board).toContain('id="result"');
    for (const id of ["scoreboard", "cards"]) expect(side, id).toContain(`id="${id}"`);
    expect(section("bottom")).toContain('id="planning"');
  });

  it("G1b: „Planung bestätigen“ bleibt am unteren Rand der Planung sichtbar (sticky)", () => {
    expect(html).toMatch(/#planning \.confirm-row \{[^}]*position: sticky; bottom: 0;/);
    expect(readFileSync(resolve(here, "planningPanel.ts"), "utf8")).toContain('className: "row confirm-row" }, confirm');
  });

  it("V3e/E-8: Die Schrittleiste bleibt oben in der Planung sichtbar (sticky), auch wenn die Astwahl die Planung scrollen lässt", () => {
    expect(html).toMatch(/#planning \.steps \{[^}]*position: sticky; top: -8px;[^}]*background: var\(--panel\)/);
  });
});
