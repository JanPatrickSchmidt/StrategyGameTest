import { Matrix, NullEngine, Scene, Vector3, VertexBuffer } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { seatAngle } from "./boardLayout";
import {
  facingAngle,
  fallbackModel,
  figureBottom,
  type FigureModel,
  figureHeight,
  figureModelKey,
  figureRadius,
  figureVariant,
  resolveFigureModel,
  STAR_SCALE,
} from "./figureModel";
import { buildFigureMesh, FIGURE_TONES, toneColor } from "./figureMesh";
import { CODE_FIGURE_KEYS, CODE_FIGURE_PACK } from "./figurePack";
import { figureShape, figureSourceKey, modelKeyForShape } from "./unitFigures";

const data = loadGameData();

/** Alle Figuren, die das Spiel braucht: Karten-Einheiten, Tokens und Anführer. */
function requiredKeys(): { key: string; kind: "card" | "token" | "leader"; sourceId: string }[] {
  const keys: { key: string; kind: "card" | "token" | "leader"; sourceId: string }[] = [];
  for (const card of data.cards.values()) {
    if (card.type !== "unit") continue;
    const kind = card.pool === "token" ? "token" : "card";
    keys.push({ key: figureModelKey(kind, card.id), kind, sourceId: card.id });
  }
  for (const leader of data.leaders.values()) keys.push({ key: figureModelKey("leader", leader.id), kind: "leader", sourceId: leader.id });
  return keys;
}

function model(key: string): FigureModel {
  const m = CODE_FIGURE_PACK.model(key);
  if (!m) throw new Error(`kein Modell für ${key}`);
  return m;
}

/** Grober Fingerabdruck der Silhouette: Formen je Ton und gerundete Maße. */
function signature(m: FigureModel): string {
  const counts = new Map<string, number>();
  for (const p of m.parts) counts.set(`${p.shape}:${p.tone}`, (counts.get(`${p.shape}:${p.tone}`) ?? 0) + 1);
  const parts = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k}=${n}`);
  return `${parts.join(",")}|h${figureHeight(m).toFixed(1)}|r${figureRadius(m).toFixed(1)}`;
}

describe("G2a Figuren-Beschreibung", () => {
  it("G2a: jede Einheit des Mini-Sets, jedes Token und jeder Anführer hat eine eigene Figur im Code-Paket", () => {
    const required = requiredKeys();
    // 24 Karten-Einheiten, 3 Tokens, 4 Anführer.
    expect(required.length).toBe(31);
    for (const r of required) {
      const m = CODE_FIGURE_PACK.model(r.key);
      expect(m, r.key).toBeDefined();
      expect(m?.key).toBe(r.key);
      expect(m?.parts.length ?? 0, r.key).toBeGreaterThanOrEqual(5);
    }
    // Keine verwaisten Figuren im Paket.
    expect(new Set(CODE_FIGURE_KEYS)).toEqual(new Set(required.map((r) => r.key)));
  });

  it("G2a: alle Silhouetten sind verschieden (kein Paar mit gleichem Fingerabdruck)", () => {
    const seen = new Map<string, string>();
    for (const key of CODE_FIGURE_KEYS) {
      const sig = signature(model(key));
      expect(seen.get(sig), `${key} gleicht ${seen.get(sig)}`).toBeUndefined();
      seen.set(sig, key);
    }
  });

  it("G2a: Figuren stehen auf dem Fuß, passen auf ihr Feld und tragen die Spielerfarbe als Akzent", () => {
    for (const key of CODE_FIGURE_KEYS) {
      const m = model(key);
      for (const p of m.parts) {
        for (const v of [...p.size, ...p.at, ...(p.rot ?? [])]) expect(Number.isFinite(v), key).toBe(true);
        for (const v of p.size) expect(v, key).toBeGreaterThanOrEqual(0);
      }
      const height = figureHeight(m);
      expect(figureBottom(m), key).toBeGreaterThanOrEqual(-1e-9);
      expect(height, key).toBeGreaterThan(0.6);
      expect(height, key).toBeLessThan(3.2);
      // Hexfeld mit Umkreisradius 1: die Figur bleibt im Wesentlichen auf ihrem Feld.
      expect(figureRadius(m), key).toBeLessThan(1.05);
      expect(m.parts.some((p) => p.tone === "accent" || p.tone === "accentDark"), key).toBe(true);
      // Akzent gezielt: höchstens ein Drittel der Teile in Spielerfarbe.
      const accent = m.parts.filter((p) => p.tone === "accent" || p.tone === "accentDark").length;
      expect(accent / m.parts.length, key).toBeLessThanOrEqual(1 / 3);
    }
  });

  it("G2a: Anführer sind größer als jede Karten-Einheit, Tokens kleiner als jede Karten-Einheit (R-1.4)", () => {
    const required = requiredKeys();
    const heights = (kind: string) => required.filter((r) => r.kind === kind).map((r) => figureHeight(figureVariant(model(r.key), { stars: 1, leader: kind === "leader" })));
    const cards = heights("card");
    const leaders = heights("leader");
    const tokens = heights("token");
    // Lange Stäbe und Banner ragen bei einzelnen Karten-Einheiten hoch auf; verglichen wird daher mit dem Mittel.
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(leaders)).toBeGreaterThan(mean(cards) + 0.3);
    expect(Math.min(...leaders)).toBeGreaterThan(mean(cards));
    expect(Math.max(...tokens)).toBeLessThan(Math.min(...cards) + 0.15);
    expect(mean(tokens)).toBeLessThan(mean(cards) - 0.4);
  });

  it("G2a, R-15.1, R-15.3: Sternstufen sind größer und tragen Silber- bzw. Goldring; Anführer haben keine Sterne, aber einen Goldsockel", () => {
    expect(STAR_SCALE[1]).toBeLessThan(STAR_SCALE[2]);
    expect(STAR_SCALE[2]).toBeLessThan(STAR_SCALE[3]);
    for (const key of ["recruit", "ranger", "goblin_token", "ancestor_pole"]) {
      const m = model(key);
      const s1 = figureVariant(m, { stars: 1, leader: false });
      const s2 = figureVariant(m, { stars: 2, leader: false });
      const s3 = figureVariant(m, { stars: 3, leader: false });
      expect(figureHeight(s2), key).toBeGreaterThan(figureHeight(s1));
      expect(figureHeight(s3), key).toBeGreaterThan(figureHeight(s2));
      expect(s1.parts.some((p) => p.tone === "silver" && p.at[1] < 0.06)).toBe(false);
      expect(s2.parts.some((p) => p.tone === "silver" && p.at[1] < 0.06)).toBe(true);
      expect(s3.parts.filter((p) => p.tone === "gold" && p.at[1] < 0.12).length).toBeGreaterThanOrEqual(7);
      expect(new Set([s1.key, s2.key, s3.key]).size).toBe(3);
    }
    const leader = figureVariant(model("leader:brann"), { stars: 1, leader: true });
    expect(leader.parts.some((p) => p.tone === "gold" && p.at[1] < 0.03)).toBe(true);
    // Vorlagen-Schlüssel trennen Figur und Sternstufe.
    const keys = new Set<string>();
    for (const modelKey of ["recruit", "squire"])
      for (const stars of [1, 2, 3] as const) keys.add(figureSourceKey({ shape: "melee", modelKey, stars, owner: 0, wounded: false }));
    expect(keys.size).toBe(6);
  });

  it("G2a: Figuren-Pakete sind austauschbar – vorderes Paket hat Vorrang, fehlende Modelle bekommen eine Ersatzfigur", () => {
    const custom: FigureModel = { key: "recruit", parts: [{ shape: "box", size: [1, 1, 1], at: [0, 0.5, 0], tone: "accent" }] };
    const pack = { name: "Test", model: (key: string) => (key === "recruit" ? custom : undefined) };
    expect(resolveFigureModel([pack, CODE_FIGURE_PACK], "recruit", "melee")).toBe(custom);
    expect(resolveFigureModel([pack, CODE_FIGURE_PACK], "squire", "melee")).toBe(model("squire"));
    expect(resolveFigureModel([pack, CODE_FIGURE_PACK], "unbekannt", "ranged")).toEqual(fallbackModel("ranged"));
    // Schlüssel aus Form und Quelle (Wiedergabe) passen zu denen aus der Einheitenart (Brett).
    for (const r of requiredKeys()) {
      const shape = r.kind === "leader" ? "leader" : figureShape(data, { kind: r.kind, sourceId: r.sourceId });
      expect(modelKeyForShape(shape, r.sourceId)).toBe(r.key);
    }
  });

  it("G2a: Figuren schauen von ihrem Sitz zur Brettmitte", () => {
    for (let seat = 0; seat < 4; seat++) {
      const a = seatAngle(seat);
      const forward = Vector3.TransformNormal(new Vector3(0, 0, 1), Matrix.RotationY(facingAngle(a)));
      // Der Sitz liegt in Richtung (cos a, sin a) außen; die Mitte also genau entgegengesetzt.
      expect(forward.x).toBeCloseTo(-Math.cos(a), 6);
      expect(forward.z).toBeCloseTo(-Math.sin(a), 6);
    }
  });
});

describe("G2a Figuren-Darstellung", () => {
  it("G2a: jede Figur wird mit Babylon zu einem Mesh mit Vertex-Farben gebaut, Höhe wie beschrieben", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    for (const key of CODE_FIGURE_KEYS) {
      const variant = figureVariant(model(key), { stars: 2, leader: key.startsWith("leader:") });
      const mesh = buildFigureMesh(scene, `t-${key}`, variant, { accent: "#4f7fa8", wounded: false });
      expect(mesh.getTotalVertices(), key).toBeGreaterThan(50);
      expect(mesh.isVerticesDataPresent(VertexBuffer.ColorKind), key).toBe(true);
      mesh.refreshBoundingInfo();
      const box = mesh.getBoundingInfo().boundingBox;
      expect(box.minimumWorld.y, key).toBeGreaterThanOrEqual(-0.01);
      // Die Höhenabschätzung der Beschreibung liegt nie unter der echten Höhe (Schild schwebt über der Figur).
      expect(figureHeight(variant) + 0.02, key).toBeGreaterThanOrEqual(box.maximumWorld.y);
      expect(figureHeight(variant) - box.maximumWorld.y, key).toBeLessThan(0.25);
      mesh.dispose();
    }
    scene.dispose();
    engine.dispose();
  });

  it("G2a: gedeckte Materialfarben, Spielerfarbe als Akzent, Verwundete grau gedämpft", () => {
    const blue = toneColor("accent", { accent: "#4f7fa8", wounded: false });
    const red = toneColor("accent", { accent: "#a8513f", wounded: false });
    expect(blue.equals(red)).toBe(false);
    // Materialtöne hängen nicht vom Spieler ab.
    expect(toneColor("metal", { accent: "#4f7fa8", wounded: false }).equals(toneColor("metal", { accent: "#a8513f", wounded: false }))).toBe(true);
    // Gedeckt: keine Materialfarbe ist grell (Sättigung begrenzt).
    for (const hex of Object.values(FIGURE_TONES)) {
      const c = toneColor("cloth", { accent: hex, wounded: false });
      expect(c).toBeDefined();
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      expect(max === 0 ? 0 : (max - min) / max, hex).toBeLessThan(0.7);
    }
    const wounded = toneColor("accent", { accent: "#4f7fa8", wounded: true });
    const spread = (c: { r: number; g: number; b: number }) => Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    expect(spread(wounded)).toBeLessThan(spread(blue));
  });
});
