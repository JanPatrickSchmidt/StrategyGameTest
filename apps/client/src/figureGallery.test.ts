import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NullEngine } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import {
  entryLabel,
  GALLERY_EVOLUTIONS,
  GALLERY_MODES,
  GALLERY_VIEWS,
  galleryEntries,
  galleryFrame,
  galleryHalfExtent,
  galleryTiles,
  hasStars,
  modeEvolutions,
  modeStars,
  PLAYER_COLOR_NAMES,
} from "./figureGallery";
import { createGalleryRenderer, WOUNDED_TILT } from "./figureGalleryRenderer";
import { figureHeight, figureVariant } from "./figureModel";
import { CODE_FIGURE_KEYS, CODE_FIGURE_PACK } from "./figurePack";
import { PLAYER_COLORS } from "./playerColors";

const data = loadGameData();
const entries = galleryEntries(data);
const here = dirname(fileURLToPath(import.meta.url));

describe("G2b Figuren-Übersicht", () => {
  it("G2b: jede Figur des Pakets steht genau einmal in der Übersicht, mit Namen aus den Daten", () => {
    expect(entries.length).toBe(31);
    expect(entries.map((e) => e.key).sort()).toEqual([...CODE_FIGURE_KEYS].sort());
    expect(entries.filter((e) => e.group === "leader").length).toBe(4);
    expect(entries.filter((e) => e.group === "unit").length).toBe(24);
    expect(entries.filter((e) => e.group === "token").length).toBe(3);
    // Reihenfolge: Anführer, Einheiten, Tokens.
    const order = entries.map((e) => e.group);
    expect(order.indexOf("unit")).toBe(4);
    expect(order.lastIndexOf("unit")).toBe(27);
    for (const e of entries) {
      const label = entryLabel(e);
      expect(label.title.length, e.key).toBeGreaterThan(1);
      expect(label.detail, e.key).not.toContain("undefined");
      // Jede Figur ist im Code-Paket beschrieben (keine Ersatzfigur).
      expect(CODE_FIGURE_PACK.model(e.key), e.key).toBeDefined();
    }
    const brann = entries.find((e) => e.key === "leader:brann");
    expect(brann?.name).toBe(data.leaders.get("brann")?.name);
    expect(entryLabel(entries.find((e) => e.key === "archmage") ?? entries[0]!).detail).toContain("Fernkampf");
    // Namen sind eindeutig genug zum Wiederfinden (Token „Goblin“ ≠ Anführer „Vex“).
    expect(new Set(entries.map((e) => `${e.name}|${e.group}`)).size).toBe(31);
  });

  it("G2b: Zusammenstellungen zeigen vier Spielerfarben, Sternstufen, verwundet und Blickwinkel (R-15.3)", () => {
    const unit = { group: "unit" as const };
    const leader = { group: "leader" as const };
    const token = { group: "token" as const };
    expect(GALLERY_MODES.map((m) => m.mode)).toEqual(["overview", "colors", "stars", "wounded", "views", "evolution"]);
    expect(galleryTiles(unit, "overview", 2)).toEqual([{ player: 2, stars: 1, wounded: false, view: "front", caption: "" }]);
    const colors = galleryTiles(unit, "colors", 0);
    expect(colors.map((t) => t.player)).toEqual([0, 1, 2, 3]);
    expect(colors.length).toBe(PLAYER_COLORS.length);
    expect(colors.map((t) => t.caption)).toEqual(PLAYER_COLOR_NAMES);
    expect(galleryTiles(unit, "stars", 1).map((t) => t.stars)).toEqual([1, 2, 3]);
    // R-15.3: Anführer und Tokens verschmelzen nicht, also nur eine Fassung.
    expect(hasStars(leader)).toBe(false);
    expect(hasStars(token)).toBe(false);
    expect(galleryTiles(leader, "stars", 1)).toHaveLength(1);
    expect(galleryTiles(token, "stars", 1)[0]?.caption).toContain("R-15.3");
    expect(galleryTiles(unit, "wounded", 3).map((t) => [t.wounded, t.player])).toEqual([
      [false, 3],
      [true, 3],
    ]);
    expect(galleryTiles(unit, "views", 0).map((t) => t.view)).toEqual(["front", "gameOwn", "gameEnemy"]);
    expect(modeStars("stars")).toEqual([1, 2, 3]);
    expect(modeStars("colors")).toEqual([1]);
  });

  it("G2b: Spielkamera wie auf dem Brett – eigene Figuren von hinten oben, das Gegenüber von vorn oben", () => {
    // Figur schaut nach +z; ArcRotateCamera steht in Richtung (cos α · sin β, cos β, sin α · sin β).
    const dir = (v: keyof typeof GALLERY_VIEWS) => ({ z: Math.sin(GALLERY_VIEWS[v].alpha), up: Math.cos(GALLERY_VIEWS[v].beta) });
    expect(dir("front").z).toBeGreaterThan(0.9);
    expect(dir("gameEnemy").z).toBeCloseTo(1, 6);
    expect(dir("gameOwn").z).toBeCloseTo(-1, 6);
    expect(GALLERY_VIEWS.gameOwn.beta).toBe(0.95);
    expect(GALLERY_VIEWS.gameEnemy.beta).toBe(0.95);
    expect(dir("front").up).toBeLessThan(dir("gameOwn").up);
  });

  it("G2b: gemeinsamer Maßstab – der Bildausschnitt fasst die größte Fassung in jedem Blickwinkel", () => {
    const one = galleryFrame([CODE_FIGURE_PACK], entries, [1]);
    const all = galleryFrame([CODE_FIGURE_PACK], entries, [1, 2, 3]);
    expect(all.height).toBeGreaterThan(one.height);
    for (const e of entries) {
      const model = CODE_FIGURE_PACK.model(e.key);
      if (!model) throw new Error(e.key);
      const v = figureVariant(model, { stars: e.group === "unit" ? 3 : 1, leader: e.group === "leader" });
      expect(figureHeight(v), e.key).toBeLessThanOrEqual(all.height + 1e-9);
    }
    const half = galleryHalfExtent(all);
    expect(2 * half).toBeGreaterThan(all.height);
    expect(2 * half).toBeGreaterThan(2 * all.radius);
    // Nicht unnötig groß, damit die Figuren das Bild füllen.
    expect(2 * half).toBeLessThan(all.height + 2 * all.radius);
  });

  it("G2b: der Aufnahme-Baustein stellt jede Figur in jeder Fassung mit Babylon auf (NullEngine)", () => {
    const engine = new NullEngine();
    const renderer = createGalleryRenderer(engine, [CODE_FIGURE_PACK], galleryFrame([CODE_FIGURE_PACK], entries, [1]));
    for (const mode of GALLERY_MODES) {
      renderer.setFrame(galleryFrame([CODE_FIGURE_PACK], entries, modeStars(mode.mode), modeEvolutions(mode.mode)));
      for (const e of entries) {
        for (const tile of galleryTiles(e, mode.mode, 1)) {
          const mesh = renderer.render(e, tile);
          expect(mesh.getTotalVertices(), e.key).toBeGreaterThan(50);
          expect(mesh.rotation.z).toBe(tile.wounded ? WOUNDED_TILT : 0);
          expect(renderer.camera.alpha).toBe(GALLERY_VIEWS[tile.view].alpha);
          expect(renderer.camera.beta).toBe(GALLERY_VIEWS[tile.view].beta);
        }
      }
    }
    // Alte Figuren werden weggeräumt: Standfläche plus genau eine Figur.
    expect(renderer.scene.meshes.length).toBe(2);
    renderer.dispose();
    engine.dispose();
  });

  it("V3b, E-1, E-8: Zusammenstellung „Evolution“ – Grundform und vier Formen mit Namen aus den Daten; Anführer und Tokens ohne", () => {
    const recruit = entries.find((e) => e.key === "recruit")!;
    const card = data.cards.get("recruit");
    if (card?.type !== "unit" || !card.evolution) throw new Error("recruit ohne Äste");
    const tiles = galleryTiles(recruit, "evolution", 1);
    expect(tiles.map((t) => t.evolution)).toEqual([undefined, ...GALLERY_EVOLUTIONS]);
    expect(tiles.map((t) => t.caption)).toEqual([
      "Grundform",
      `St.2A ${card.evolution.branches.A.stages["2"].name}`,
      `St.3A ${card.evolution.branches.A.stages["3"].name}`,
      `St.2B ${card.evolution.branches.B.stages["2"].name}`,
      `St.3B ${card.evolution.branches.B.stages["3"].name}`,
    ]);
    for (const e of entries) {
      if (e.group === "unit") expect(galleryTiles(e, "evolution", 0), e.key).toHaveLength(5);
      else {
        expect(e.evolutionNames, e.key).toBeUndefined();
        const only = galleryTiles(e, "evolution", 0);
        expect(only, e.key).toHaveLength(1);
        expect(only[0]?.evolution, e.key).toBeUndefined();
      }
    }
    // Der Bildausschnitt fasst auch die größte Evolutionsform (Stufe 3).
    const plain = galleryFrame([CODE_FIGURE_PACK], entries, [1]);
    const evolved = galleryFrame([CODE_FIGURE_PACK], entries, modeStars("evolution"), modeEvolutions("evolution"));
    expect(evolved.height).toBeGreaterThan(plain.height);
    for (const e of entries.filter((x) => x.group === "unit"))
      for (const evolution of GALLERY_EVOLUTIONS)
        expect(figureHeight(figureVariant(CODE_FIGURE_PACK.model(e.key)!, { stars: 1, leader: false, evolution }))).toBeLessThanOrEqual(evolved.height + 1e-9);
  });

  it("G2b: die Seite figuren.html liegt neben der Partie und wird mit gebaut", () => {
    const source = readFileSync(resolve(here, "../figuren.html"), "utf8");
    expect(source).toContain("Figuren-Übersicht");
    expect(source).toContain("./src/figureGalleryPage.ts");
    expect(readFileSync(resolve(here, "../vite.config.ts"), "utf8")).toContain("figuren.html");
    const built = resolve(here, "../../../docs/play/figuren.html");
    expect(existsSync(built)).toBe(true);
    expect(readFileSync(built, "utf8")).toContain("Figuren-Übersicht");
  });
});
