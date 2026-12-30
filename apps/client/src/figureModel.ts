/**
 * Figuren-Beschreibung (G2a): reine Daten ohne Babylon. Eine Figur ist eine Liste einfacher Grundformen (Quader,
 * Zylinder/Kegel, Kugel/Ellipsoid) mit Größe, Lage, Drehung und einem **Farbton** (`FigureTone`). Welche Farbe ein
 * Ton hat, entscheidet erst die Darstellung (`figureMesh.ts`) – der Ton `accent` ist die Spielerfarbe.
 *
 * Koordinaten: Fuß der Figur auf y = 0, Mitte auf x = z = 0, die Figur schaut nach +z, ihre rechte Hand ist +x.
 * Einheit wie das Brett (Hexfeld mit Umkreisradius 1).
 *
 * Austauschbar: Figuren kommen aus einem `FigurePack` (Schlüssel → Modell). Das eingebaute Paket aus dem Code
 * (`figurePack.ts`) lässt sich später durch eigene Modell-Pakete ersetzen oder ergänzen (`resolveFigureModel`);
 * fehlt ein Modell, gibt es eine schlichte Ersatzfigur je Einheitenart.
 */
import type { FigureShape } from "./unitFigures";

export type PartShape = "box" | "cylinder" | "sphere";

/** Farbtöne der Figuren. `accent`/`accentDark` = Spielerfarbe, alles andere gedeckte Materialfarben. */
export type FigureTone =
  | "accent"
  | "accentDark"
  | "skinHuman"
  | "skinElf"
  | "skinDwarf"
  | "skinGoblin"
  | "hair"
  | "rust"
  | "cloth"
  | "clothDark"
  | "leather"
  | "metal"
  | "silver"
  | "gold"
  | "wood"
  | "bone"
  | "dark"
  | "glow"
  | "spirit";

export type Vec3 = readonly [number, number, number];

export interface FigurePart {
  shape: PartShape;
  /**
   * Größe: Quader Breite (x), Höhe (y), Tiefe (z); Zylinder Durchmesser unten, Höhe, Durchmesser oben (0 = Kegel);
   * Kugel Durchmesser in x, y, z (Ellipsoid).
   */
  size: Vec3;
  /** Mittelpunkt der Form. */
  at: Vec3;
  /** Drehung um x, y, z (Bogenmaß, in dieser Reihenfolge wie bei Babylon). */
  rot?: Vec3;
  tone: FigureTone;
  /** Kanten des Zylinders bzw. Segmente der Kugel (niedrig = kantiger Low-Poly-Stil). */
  sides?: number;
}

export interface FigureModel {
  /** Schlüssel im Paket (Karten-ID, `leader:<id>` oder `fallback:<Form>`). */
  key: string;
  parts: readonly FigurePart[];
}

/** Ein austauschbares Paket von Figuren. */
export interface FigurePack {
  name: string;
  model(key: string): FigureModel | undefined;
}

/** Schlüssel einer Figur: Anführer `leader:<id>`, Karten-Einheiten und Tokens ihre Karten-ID. */
export function figureModelKey(kind: "leader" | "card" | "token", sourceId: string): string {
  return kind === "leader" ? `leader:${sourceId}` : sourceId;
}

// ---------------------------------------------------------------------------------------------------------------
// Bausteine für die Beschreibung

export function box(w: number, h: number, d: number, at: Vec3, tone: FigureTone, rot?: Vec3): FigurePart {
  return { shape: "box", size: [w, h, d], at, tone, ...(rot ? { rot } : {}) };
}

export function cyl(bottom: number, h: number, top: number, at: Vec3, tone: FigureTone, rot?: Vec3, sides = 7): FigurePart {
  return { shape: "cylinder", size: [bottom, h, top], at, tone, sides, ...(rot ? { rot } : {}) };
}

export function ball(d: number | Vec3, at: Vec3, tone: FigureTone, sides = 5, rot?: Vec3): FigurePart {
  const size: Vec3 = typeof d === "number" ? [d, d, d] : d;
  return { shape: "sphere", size, at, tone, sides, ...(rot ? { rot } : {}) };
}

/** Verschiebt Formen. */
export function moved(parts: readonly FigurePart[], by: Vec3): FigurePart[] {
  return parts.map((p) => ({ ...p, at: [p.at[0] + by[0], p.at[1] + by[1], p.at[2] + by[2]] as Vec3 }));
}

/** Vergrößert Formen um den Ursprung (Fuß der Figur). */
export function scaled(parts: readonly FigurePart[], s: number): FigurePart[] {
  return parts.map((p) => ({
    ...p,
    size: [p.size[0] * s, p.size[1] * s, p.size[2] * s] as Vec3,
    at: [p.at[0] * s, p.at[1] * s, p.at[2] * s] as Vec3,
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Maße

/**
 * Dreht einen Punkt wie Babylon (`rotation` = Rollen um z, dann Nicken um x, dann Gieren um y; linkshändiges
 * Koordinatensystem).
 */
export function rotatePoint(v: Vec3, rot: Vec3 | undefined): Vec3 {
  if (!rot) return v;
  let [x, y, z] = v;
  const [rx, ry, rz] = rot;
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x, y, z];
}

/** Ecken des umschließenden Quaders einer Form nach Drehung und Verschiebung (sichere Abschätzung). */
export function partCorners(p: FigurePart): Vec3[] {
  const [sx, sy, sz] = p.size;
  const hx = (p.shape === "cylinder" ? Math.max(sx, sz) : sx) / 2;
  const hz = (p.shape === "cylinder" ? Math.max(sx, sz) : sz) / 2;
  const hy = sy / 2;
  const corners: Vec3[] = [];
  for (const cx of [-hx, hx])
    for (const cy of [-hy, hy])
      for (const cz of [-hz, hz]) {
        const r = rotatePoint([cx, cy, cz], p.rot);
        corners.push([r[0] + p.at[0], r[1] + p.at[1], r[2] + p.at[2]]);
      }
  return corners;
}

/** Höhe der Figur: höchster Punkt über dem Fuß. */
export function figureHeight(model: Pick<FigureModel, "parts">): number {
  let top = 0;
  for (const p of model.parts) for (const c of partCorners(p)) top = Math.max(top, c[1]);
  return top;
}

/** Tiefster Punkt der Figur (soll nicht unter dem Fuß liegen). */
export function figureBottom(model: Pick<FigureModel, "parts">): number {
  let bottom = Infinity;
  for (const p of model.parts) for (const c of partCorners(p)) bottom = Math.min(bottom, c[1]);
  return bottom;
}

/** Größter Abstand eines Punkts von der Mittelachse (für die Prüfung, dass die Figur auf ihr Feld passt). */
export function figureRadius(model: Pick<FigureModel, "parts">): number {
  let r = 0;
  for (const p of model.parts) for (const c of partCorners(p)) r = Math.max(r, Math.hypot(c[0], c[2]));
  return r;
}

// ---------------------------------------------------------------------------------------------------------------
// Sternstufen, Anführer-Sockel, Ersatzfiguren

/** Größe je Sternstufe (R-15.1): ★2 und ★3 sind sichtbar größer. Seit G2c insgesamt größer (aus der Spielkamera zu klein). */
export const STAR_SCALE: Readonly<Record<1 | 2 | 3, number>> = { 1: 1.25, 2: 1.4, 3: 1.55 };
/** Größe der Anführer auf dem Brett (ihre Beschreibung ist schon größer als die der Karten-Einheiten). */
export const LEADER_BOARD_SCALE = 1.25;

/** Sockel unter jeder Figur: Rand in Spielerfarbe (seit G2c breiter), damit der Besitzer auch aus der Ferne erkennbar ist. */
function plinth(diameter: number): FigurePart[] {
  return [cyl(diameter, 0.07, diameter * 0.96, [0, 0.035, 0], "accent", undefined, 12), cyl(diameter * 0.68, 0.08, diameter * 0.66, [0, 0.045, 0], "dark", undefined, 12)];
}

// ---------------------------------------------------------------------------------------------------------------
// Evolutionsformen (V3b, Spec erweiterungen.md E-8)

/** E-2, E-8: entwickelte Form einer Karten-Einheit (Stufe 2 oder 3 mit gewähltem Ast). Stufe 1 = keine Angabe. */
export interface FigureEvolution {
  stage: 2 | 3;
  branch: "A" | "B";
}

/** E-8: Größe der entwickelten Figur gegenüber der Grundform (zusätzlich zur Sternstufe). */
export const EVOLUTION_SCALE: Readonly<Record<2 | 3, number>> = { 2: 1.08, 3: 1.16 };

/** V3c: gleiche Evolutionsform (beide Grundform oder gleiche Stufe und gleicher Ast)? */
export function sameEvolution(a: FigureEvolution | undefined, b: FigureEvolution | undefined): boolean {
  return a?.stage === b?.stage && a?.branch === b?.branch;
}

/** Kurzzeichen einer Evolutionsform für Schlüssel und Schild, z. B. „2A“. */
export function evolutionTag(evolution: FigureEvolution): string {
  return `${evolution.stage}${evolution.branch}`;
}

/** Ring aus kleinen Kugeln (Heiligenschein, Aura). */
function beadRing(count: number, radius: number, y: number, bead: number, tone: FigureTone): FigurePart[] {
  const parts: FigurePart[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    parts.push(ball(bead, [Math.cos(a) * radius, y, Math.sin(a) * radius], tone, 4));
  }
  return parts;
}

/** Oberkante einer Form. */
function partTop(p: FigurePart): number {
  return Math.max(...partCorners(p).map((c) => c[1]));
}

/**
 * E-8: Oberkante des Kopfes samt Helm oder Hut, ohne hoch aufragende Speere, Stäbe und Banner: höchster Kopf
 * (Kugel in Hautfarbe), dazu Teile nahe der Mittelachse, die höchstens wenig darüber hinausragen. Ohne Kopf
 * (Geister, Totempfahl) die ganze Höhe.
 */
export function headTop(model: Pick<FigureModel, "parts">): number {
  const heads = model.parts.filter((p) => p.shape === "sphere" && p.tone.startsWith("skin"));
  if (heads.length === 0) return figureHeight(model);
  const head = Math.max(...heads.map(partTop));
  let top = head;
  for (const p of model.parts) {
    if (Math.hypot(p.at[0], p.at[2]) > 0.22) continue;
    const t = partTop(p);
    if (t <= head + 0.45) top = Math.max(top, t);
  }
  return top;
}

/**
 * E-8: Zusätze einer Evolutionsform in den Koordinaten der Grundform (werden mit ihr vergrößert). Die Grundform
 * bleibt erkennbar; die Zusätze geben jedem Ast eine eigene Silhouette und Farbe, Stufe 3 mehr und Gold:
 * - Ast A: Zackenkrone über dem Kopf und Schulterdornen (warm: Rost, auf Stufe 3 Gold mit leuchtender Spitze).
 * - Ast B: schwebender Heiligenschein und Rückenschild (kühl: Geisterblau, auf Stufe 3 leuchtend mit Kristall
 *   über dem Kopf und Aura-Splittern am Fuß).
 */
export function evolutionParts(model: Pick<FigureModel, "parts">, evolution: FigureEvolution): FigurePart[] {
  const h = headTop(model);
  const shoulder = Math.min(0.32, Math.max(0.2, figureRadius(model) * 0.6));
  const parts: FigurePart[] = [];
  if (evolution.branch === "A") {
    const tone: FigureTone = evolution.stage === 3 ? "gold" : "rust";
    const spikes = evolution.stage === 3 ? 5 : 3;
    for (let i = 0; i < spikes; i++) {
      const x = (i - (spikes - 1) / 2) * 0.09;
      const tall = 0.18 + (i === (spikes - 1) / 2 ? 0.1 : 0) + (evolution.stage === 3 ? 0.04 : 0);
      parts.push(cyl(0.08, tall, 0, [x, h + 0.02 + tall / 2, 0], tone, [0, 0, -x * 1.6], 4));
    }
    const thorn = evolution.stage === 3 ? 0.3 : 0.22;
    for (const side of [-1, 1]) parts.push(cyl(0.1, thorn, 0, [side * shoulder, h * 0.72, 0], evolution.stage === 3 ? "gold" : "metal", [0, 0, -side * 0.9], 4));
    if (evolution.stage === 3) parts.push(ball(0.09, [0, h + 0.4, 0], "glow", 5));
    return parts;
  }
  const haloY = h + 0.13;
  parts.push(...beadRing(evolution.stage === 3 ? 10 : 8, evolution.stage === 3 ? 0.24 : 0.2, haloY, 0.075, evolution.stage === 3 ? "glow" : "spirit"));
  parts.push(box(evolution.stage === 3 ? 0.46 : 0.38, h * 0.42, 0.05, [0, h * 0.58, -shoulder * 0.9], evolution.stage === 3 ? "silver" : "spirit", [-0.15, 0, 0]));
  if (evolution.stage === 3) {
    parts.push(cyl(0.12, 0.16, 0, [0, haloY + 0.16, 0], "spirit", undefined, 4), cyl(0.12, 0.1, 0, [0, haloY + 0.04, 0], "spirit", [Math.PI, 0, 0], 4));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      parts.push(cyl(0.07, 0.16, 0, [Math.cos(a) * 0.36, 0.08, Math.sin(a) * 0.36], "spirit", undefined, 3));
    }
  }
  return parts;
}

/** E-8: Grundform mit den Zusätzen einer Evolutionsform, vergrößert um `EVOLUTION_SCALE` (ohne Sockel). */
export function evolvedModel(model: FigureModel, evolution: FigureEvolution | undefined): FigureModel {
  if (!evolution) return model;
  return { key: `${model.key}@${evolutionTag(evolution)}`, parts: scaled([...model.parts, ...evolutionParts(model, evolution)], EVOLUTION_SCALE[evolution.stage]) };
}

/**
 * Darstellbare Fassung einer Figur: vergrößert nach Sternstufe, auf einem Sockel; ★2 mit Silberring, ★3 mit
 * Goldring und Goldspitzen; Anführer (ohne Sterne, R-15.3) auf breitem Sockel mit Goldrand.
 * V3b (E-8): Karten-Einheiten mit Evolutionsform tragen deren Zusätze und sind größer (`evolvedModel`).
 */
export function figureVariant(source: FigureModel, opts: { stars: 1 | 2 | 3; leader: boolean; evolution?: FigureEvolution }): FigureModel {
  const model = opts.leader ? source : evolvedModel(source, opts.evolution);
  const s = opts.leader ? LEADER_BOARD_SCALE : STAR_SCALE[opts.stars];
  const parts: FigurePart[] = [];
  if (opts.leader) {
    parts.push(cyl(1.18, 0.05, 1.14, [0, 0.025, 0], "gold", undefined, 6), ...plinth(1.04).map((p) => ({ ...p, at: [p.at[0], p.at[1] + 0.04, p.at[2]] as Vec3 })));
    parts.push(...moved(scaled(model.parts, s), [0, 0.08, 0]));
    return { key: `${model.key}#leader`, parts };
  }
  const base = 0.84 * s;
  if (opts.stars >= 2) parts.push(cyl(base + 0.14, 0.05, base + 0.12, [0, 0.025, 0], opts.stars === 3 ? "gold" : "silver", undefined, 12));
  if (opts.stars === 3) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const r = base / 2 + 0.05;
      parts.push(cyl(0.09, 0.14, 0, [Math.cos(a) * r, 0.09, Math.sin(a) * r], "gold", undefined, 4));
    }
  }
  const lift = opts.stars >= 2 ? 0.04 : 0;
  parts.push(...plinth(base).map((p) => ({ ...p, at: [p.at[0], p.at[1] + lift, p.at[2]] as Vec3 })));
  parts.push(...moved(scaled(model.parts, s), [0, 0.06 + lift, 0]));
  return { key: `${model.key}#${opts.stars}`, parts };
}

/** Schlichte Ersatzfiguren je Einheitenart (wie vor G2), falls ein Paket kein Modell kennt. */
export function fallbackModel(shape: FigureShape): FigureModel {
  switch (shape) {
    case "leader":
      return { key: "fallback:leader", parts: [cyl(1.0, 1.5, 0.55, [0, 0.75, 0], "accent", undefined, 8), ball(0.62, [0, 1.78, 0], "accent", 8)] };
    case "melee":
      return { key: "fallback:melee", parts: [box(0.85, 0.95, 0.85, [0, 0.475, 0], "accent")] };
    case "ranged":
      return { key: "fallback:ranged", parts: [cyl(0.95, 1.3, 0, [0, 0.65, 0], "accent", undefined, 12)] };
    case "token":
      return { key: "fallback:token", parts: [ball(0.6, [0, 0.3, 0], "accent", 8)] };
  }
}

/** Modell aus den Paketen (vorne hat Vorrang), sonst die Ersatzfigur der Einheitenart. */
export function resolveFigureModel(packs: readonly FigurePack[], key: string, shape: FigureShape): FigureModel {
  for (const pack of packs) {
    const model = pack.model(key);
    if (model) return model;
  }
  return fallbackModel(shape);
}

/**
 * Blickrichtung (Drehung um y) einer Figur auf Sitz `seatAngle` (`boardLayout.seatAngle`): zur Brettmitte hin.
 * Der Sitz liegt außen in Richtung (cos a, sin a); +z der Figur zeigt nach der Drehung θ in Richtung (sin θ, cos θ).
 */
export function facingAngle(seatAngle: number): number {
  return Math.atan2(-Math.cos(seatAngle), -Math.sin(seatAngle));
}
