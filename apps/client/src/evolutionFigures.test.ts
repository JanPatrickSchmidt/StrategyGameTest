import { NullEngine, Scene } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { loadGameData, type PlayerView, type Unit } from "@game/engine";
import { buildBoardLayout, frontPairsFor, type LayoutConfig } from "./boardLayout";
import { withClientEvolution } from "./evolutionChoice";
import { buildFigureMesh } from "./figureMesh";
import {
  EVOLUTION_SCALE,
  evolvedModel,
  type FigureEvolution,
  type FigureModel,
  figureBottom,
  figureHeight,
  figureRadius,
  figureVariant,
  headTop,
} from "./figureModel";
import { CODE_FIGURE_PACK } from "./figurePack";
import { GameSession } from "./session";
import { EVOLUTION_READY_MARK, figureSourceKey, unitBadgeText, unitEvolutionDisplay, unitFigures } from "./unitFigures";

const data = loadGameData();
const ON = withClientEvolution(data, true);

const FORMS: readonly FigureEvolution[] = [
  { stage: 2, branch: "A" },
  { stage: 2, branch: "B" },
  { stage: 3, branch: "A" },
  { stage: 3, branch: "B" },
];

/** Alle Karten-Einheiten mit Evolutions-Ästen (E-3). */
const evolvingCards = [...data.cards.values()].filter((c) => c.type === "unit" && c.evolution !== undefined).map((c) => c.id);

function model(key: string): FigureModel {
  const m = CODE_FIGURE_PACK.model(key);
  if (!m) throw new Error(`kein Modell für ${key}`);
  return m;
}

/** Fingerabdruck der Silhouette: Formen je Ton und gerundete Maße (wie in `figureModel.test.ts`). */
function signature(m: FigureModel): string {
  const counts = new Map<string, number>();
  for (const p of m.parts) counts.set(`${p.shape}:${p.tone}`, (counts.get(`${p.shape}:${p.tone}`) ?? 0) + 1);
  const parts = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k}=${n}`);
  return `${parts.join(",")}|h${figureHeight(m).toFixed(2)}|r${figureRadius(m).toFixed(2)}`;
}

function cardUnit(extra: Partial<Unit> = {}): Unit {
  return {
    id: 7,
    owner: 0,
    kind: "card",
    sourceId: "recruit",
    cardInstanceIds: [],
    stars: 1,
    xp: 0,
    wounded: false,
    location: { zone: "reserve", slot: 0 },
    restedInReserve: false,
    ...extra,
  };
}

describe("V3b Figur nach der Evolution (E-8)", () => {
  it("E-8: jede Karten-Einheit mit Ästen hat vier sichtbar verschiedene Evolutionsformen neben der Grundform", () => {
    expect(evolvingCards.length).toBe(24);
    for (const id of evolvingCards) {
      const base = model(id);
      const sigs = new Set([signature(base), ...FORMS.map((f) => signature(evolvedModel(base, f)))]);
      expect(sigs.size, id).toBe(5);
      const keys = new Set([base.key, ...FORMS.map((f) => evolvedModel(base, f).key)]);
      expect(keys.size, id).toBe(5);
    }
  });

  it("E-8: Größe – Stufe 2 ist größer als die Grundform, Stufe 3 größer als Stufe 2, bei jeder Sternstufe", () => {
    expect(EVOLUTION_SCALE[2]).toBeGreaterThan(1);
    expect(EVOLUTION_SCALE[3]).toBeGreaterThan(EVOLUTION_SCALE[2]);
    for (const id of evolvingCards) {
      const base = model(id);
      for (const stars of [1, 2, 3] as const) {
        const h1 = figureHeight(figureVariant(base, { stars, leader: false }));
        for (const branch of ["A", "B"] as const) {
          const h2 = figureHeight(figureVariant(base, { stars, leader: false, evolution: { stage: 2, branch } }));
          const h3 = figureHeight(figureVariant(base, { stars, leader: false, evolution: { stage: 3, branch } }));
          expect(h2, `${id} ★${stars} ${branch}`).toBeGreaterThan(h1);
          expect(h3, `${id} ★${stars} ${branch}`).toBeGreaterThan(h2);
        }
      }
    }
  });

  it("E-8: Silhouette und Farbakzente – Ast A mit Zackenkrone (Rost, Stufe 3 Gold), Ast B mit Heiligenschein (Geisterblau, Stufe 3 leuchtend)", () => {
    for (const id of evolvingCards) {
      const base = model(id);
      const tones = (f: FigureEvolution) => evolvedModel(base, f).parts.slice(base.parts.length).map((p) => p.tone);
      const a2 = tones({ stage: 2, branch: "A" });
      const b2 = tones({ stage: 2, branch: "B" });
      const a3 = tones({ stage: 3, branch: "A" });
      const b3 = tones({ stage: 3, branch: "B" });
      expect(a2.filter((t) => t === "rust").length, id).toBeGreaterThanOrEqual(3);
      expect(a2.includes("spirit"), id).toBe(false);
      expect(b2.filter((t) => t === "spirit").length, id).toBeGreaterThanOrEqual(8);
      expect(b2.includes("rust"), id).toBe(false);
      expect(a3.filter((t) => t === "gold").length, id).toBeGreaterThanOrEqual(5);
      expect(a3.includes("glow"), id).toBe(true);
      expect(b3.filter((t) => t === "glow").length, id).toBeGreaterThanOrEqual(10);
      // Stufe 3 hat mehr Zusätze als Stufe 2.
      expect(a3.length, id).toBeGreaterThan(a2.length);
      expect(b3.length, id).toBeGreaterThan(b2.length);
      // Krone bzw. Schein liegen über dem Kopf der Grundform.
      const top = headTop(base);
      for (const f of FORMS) {
        const extra = evolvedModel(base, f).parts.slice(base.parts.length);
        expect(extra.some((p) => p.at[1] / EVOLUTION_SCALE[f.stage] > top), `${id} ${f.stage}${f.branch}`).toBe(true);
      }
    }
  });

  it("E-8: entwickelte Figuren stehen auf dem Fuß und bleiben auf ihrem Feld, die Grundform bleibt erkennbar", () => {
    for (const id of evolvingCards) {
      const base = model(id);
      for (const f of FORMS) {
        const evolved = evolvedModel(base, f);
        expect(figureBottom(evolved), id).toBeGreaterThanOrEqual(-1e-9);
        // Die Teile der Grundform stehen unverändert (nur vergrößert) am Anfang der Liste.
        expect(evolved.parts.slice(0, base.parts.length).map((p) => p.tone)).toEqual(base.parts.map((p) => p.tone));
        // Zusätze verbreitern die Figur nicht über die Vergrößerung hinaus; Krone und Schein bleiben niedrig.
        for (const stars of [1, 3] as const) {
          const plain = figureVariant(base, { stars, leader: false });
          const shown = figureVariant(base, { stars, leader: false, evolution: f });
          expect(figureRadius(shown), `${id} ★${stars} ${f.stage}${f.branch}`).toBeLessThanOrEqual(figureRadius(plain) * EVOLUTION_SCALE[f.stage] + 0.05);
          expect(figureHeight(shown), `${id} ★${stars}`).toBeLessThan(Math.max(figureHeight(plain), (headTop(base) + 0.55) * 1.55) * EVOLUTION_SCALE[f.stage] + 0.1);
        }
      }
    }
  });

  it("E-1, E-8: ohne Evolution bleibt die Figur gleich; Anführer und Tokens ignorieren eine Evolutionsangabe", () => {
    const recruit = model("recruit");
    expect(evolvedModel(recruit, undefined)).toBe(recruit);
    expect(figureVariant(recruit, { stars: 2, leader: false })).toEqual(figureVariant(recruit, { stars: 2, leader: false, evolution: undefined }));
    const leader = model("leader:brann");
    expect(figureVariant(leader, { stars: 1, leader: true, evolution: { stage: 3, branch: "A" } })).toEqual(figureVariant(leader, { stars: 1, leader: true }));
    expect(unitEvolutionDisplay({ kind: "leader", evolution: { stage: 2, branch: "A", ready: null } })).toEqual({});
    expect(unitEvolutionDisplay({ kind: "token", evolution: { stage: 2, branch: "A", ready: null } })).toEqual({});
  });

  it("E-4, E-8: Anzeige-Zustand aus der Einheit – Form erst mit gewähltem Ast, bereite Evolution getrennt", () => {
    expect(unitEvolutionDisplay(cardUnit())).toEqual({});
    expect(unitEvolutionDisplay(cardUnit({ evolution: { stage: 1, branch: null, ready: 2 } }))).toEqual({ evolutionReady: 2 });
    expect(unitEvolutionDisplay(cardUnit({ evolution: { stage: 2, branch: "B", ready: null } }))).toEqual({ evolution: { stage: 2, branch: "B" } });
    expect(unitEvolutionDisplay(cardUnit({ evolution: { stage: 2, branch: "A", ready: 3 } }))).toEqual({ evolution: { stage: 2, branch: "A" }, evolutionReady: 3 });
  });

  it("E-8: Symbol für Stufe und Ast im Schild über der Figur, Markierung „Evolution bereit“", () => {
    expect(unitBadgeText({ kind: "card", stars: 2, hp: 9, wounded: false, evolution: { stage: 2, branch: "A" } })).toBe("★★ St.2A 9♥");
    expect(unitBadgeText({ kind: "card", stars: 1, hp: 4, wounded: false, evolution: { stage: 3, branch: "B" } })).toBe("★ St.3B 4♥");
    expect(unitBadgeText({ kind: "card", stars: 1, hp: 3, wounded: false, evolutionReady: 2 })).toBe(`★ ${EVOLUTION_READY_MARK} 3♥`);
    expect(unitBadgeText({ kind: "card", stars: 1, hp: 5, wounded: true, evolution: { stage: 2, branch: "B" }, evolutionReady: 3 })).toBe("★ St.2B↑ 5♥ verw.");
    // Anführer zeigen weiter nur ihre Stufe.
    expect(unitBadgeText({ kind: "leader", stars: 1, hp: 12, wounded: false, leaderLevel: 2, evolution: { stage: 2, branch: "A" } })).toBe("St.2 12♥");
    // Ohne Evolution unverändert (C2c).
    expect(unitBadgeText({ kind: "card", stars: 2, hp: 9, wounded: false })).toBe("★★ 9♥");
  });

  it("E-8: Mesh-Vorlagen trennen Evolutionsformen (Schlüssel je Stufe und Ast)", () => {
    const keys = new Set<string>();
    for (const evolution of [undefined, ...FORMS]) keys.add(figureSourceKey({ shape: "melee", modelKey: "recruit", stars: 2, owner: 1, wounded: false, evolution }));
    expect(keys.size).toBe(5);
    expect(figureSourceKey({ shape: "melee", modelKey: "recruit", stars: 2, owner: 1, wounded: false })).toBe("recruit-2-1");
    expect(figureSourceKey({ shape: "melee", modelKey: "recruit", stars: 2, owner: 1, wounded: true, evolution: { stage: 3, branch: "B" } })).toBe("recruit-2-e3B-1-w");
  });

  it("E-8: entwickelte Figuren werden mit Babylon gebaut, Höhenabschätzung passt zum Mesh", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    for (const id of ["recruit", "ranger", "thunder_gun", "squire"]) {
      for (const f of FORMS) {
        const variant = figureVariant(model(id), { stars: 2, leader: false, evolution: f });
        const mesh = buildFigureMesh(scene, `e-${id}-${f.stage}${f.branch}`, variant, { accent: "#4f7fa8", wounded: false });
        mesh.refreshBoundingInfo();
        const box = mesh.getBoundingInfo().boundingBox;
        expect(box.minimumWorld.y).toBeGreaterThanOrEqual(-0.01);
        expect(figureHeight(variant) + 0.02).toBeGreaterThanOrEqual(box.maximumWorld.y);
        expect(figureHeight(variant) - box.maximumWorld.y).toBeLessThan(0.25);
        mesh.dispose();
      }
    }
    scene.dispose();
    engine.dispose();
  });

  it("E-8: in einer Partie mit Evolution tragen die Figuren Stufe und Ast ihrer Einheit", () => {
    const layoutConfig: LayoutConfig = {
      frontZone: ON.config.arenas.frontZone,
      centerArena: ON.config.arenas.centerArena,
      centerStartSlots: ON.config.arenas.centerStartSlots,
      reserveSlots: ON.config.reserveSlots,
      hexSize: 1,
    };
    const layoutFor = (view: PlayerView) => buildBoardLayout(layoutConfig, frontPairsFor(view.players.map((p) => p.eliminated)), view.players.length);
    const session = new GameSession(ON, { seed: 1 });
    let evolved = 0;
    let ready = 0;
    for (let round = 0; round < 14 && session.status === "waitingForHuman"; round++) {
      const view = session.view();
      for (const f of unitFigures(ON, view, layoutFor(view))) {
        const unit = view.units[f.unitId] as Unit;
        expect(f.evolution).toEqual(unitEvolutionDisplay(unit).evolution);
        expect(f.evolutionReady).toEqual(unitEvolutionDisplay(unit).evolutionReady);
        if (f.evolution) {
          evolved++;
          expect(unitBadgeText(f)).toContain(`St.${f.evolution.stage}${f.evolution.branch}`);
          expect(figureSourceKey(f)).toContain(`-e${f.evolution.stage}${f.evolution.branch}`);
        }
        if (f.evolutionReady) ready++;
      }
      session.autopilot();
    }
    expect(ready).toBeGreaterThan(0);
    expect(evolved).toBeGreaterThan(0);
  });
});
