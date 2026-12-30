/**
 * Figuren-Übersicht (G2b): reine Logik ohne Babylon und ohne Seite. Bestimmt, welche Figuren die Übersicht
 * (`figuren.html`) in welcher Reihenfolge zeigt, welche Fassungen je Zusammenstellung nebeneinander stehen und aus
 * welchem Blickwinkel sie aufgenommen werden. Gezeichnet wird in `figureGalleryPage.ts`.
 */
import type { GameData } from "@game/engine";
import { type FigureEvolution, figureModelKey, figureRadius, figureHeight, figureVariant, type FigurePack, resolveFigureModel } from "./figureModel";
import { PLAYER_COLORS } from "./playerColors";
import type { FigureShape } from "./unitFigures";

export type GalleryGroup = "leader" | "unit" | "token";

export interface GalleryEntry {
  /** Schlüssel im Figuren-Paket. */
  key: string;
  /** Name aus den Daten (Karte oder Anführer). */
  name: string;
  group: GalleryGroup;
  shape: FigureShape;
  /** Volk (Name aus `races.json`) oder „ohne Volk“. */
  raceName: string;
  /** Klasse (Name aus `classes.json`). */
  className: string;
  /** Kosten der Karte (nicht bei Anführern und Tokens). */
  cost?: number;
  /** V3b (E-3, E-8): Namen der Evolutionsformen je Stufe und Ast, z. B. `{ "2A": "Vorkämpfer" }`; fehlt = keine Äste. */
  evolutionNames?: Readonly<Record<string, string>>;
}

/** Blickwinkel der Aufnahmen (Babylon `ArcRotateCamera`: alpha um die Hochachse, beta von oben gemessen). */
export type GalleryView = "front" | "gameOwn" | "gameEnemy";

/**
 * Die Figur schaut nach +z. Eine `ArcRotateCamera` mit alpha = π/2 steht auf +z, also vor der Figur.
 * Spielkamera: Gesamtansicht mit beta = 0,95 (`scene.ts`). Die Figuren schauen zur Brettmitte; die Kamera steht
 * hinter dem eigenen Sitz. Eigene Figuren sieht man darum von hinten oben, die Figuren des Gegenübers von vorn
 * oben (die Gegner links und rechts von der Seite).
 */
export const GALLERY_VIEWS: Readonly<Record<GalleryView, { alpha: number; beta: number; label: string }>> = {
  front: { alpha: Math.PI / 2 - 0.35, beta: 1.32, label: "von vorn" },
  gameOwn: { alpha: -Math.PI / 2, beta: 0.95, label: "Spielkamera, eigene Figur (von hinten oben)" },
  gameEnemy: { alpha: Math.PI / 2, beta: 0.95, label: "Spielkamera, Figur des Gegenübers (von vorn oben)" },
};

/** Namen der Spielerfarben (Sitzplatz 1–4, `playerColors.ts`). */
export const PLAYER_COLOR_NAMES: readonly string[] = ["Blau", "Rot", "Grün", "Ocker"];

/** Zusammenstellungen der Seite: was je Figur nebeneinander steht. */
export type GalleryMode = "overview" | "colors" | "stars" | "wounded" | "views" | "evolution";

export const GALLERY_MODES: readonly { mode: GalleryMode; label: string }[] = [
  { mode: "overview", label: "Übersicht" },
  { mode: "colors", label: "Vier Spielerfarben" },
  { mode: "stars", label: "Sternstufen" },
  { mode: "wounded", label: "Verwundet" },
  { mode: "views", label: "Blickwinkel" },
  { mode: "evolution", label: "Evolution" },
];

/** V3b (E-8): die gezeigten Evolutionsformen in der Reihenfolge der Zusammenstellung „Evolution“. */
export const GALLERY_EVOLUTIONS: readonly FigureEvolution[] = [
  { stage: 2, branch: "A" },
  { stage: 3, branch: "A" },
  { stage: 2, branch: "B" },
  { stage: 3, branch: "B" },
];

/** Eine Aufnahme einer Figur. */
export interface GalleryTile {
  player: number;
  stars: 1 | 2 | 3;
  wounded: boolean;
  view: GalleryView;
  caption: string;
  /** V3b (E-8): Evolutionsform; fehlt = Grundform. */
  evolution?: FigureEvolution;
}

const CLASS_ORDER = ["warrior", "mage", "rogue", "shaman"];

/**
 * Alle Figuren, die das Spiel braucht: zuerst die Anführer, dann die Karten-Einheiten nach Klasse und Kosten,
 * zuletzt die Tokens.
 */
export function galleryEntries(data: GameData): GalleryEntry[] {
  const raceName = (id: string | null): string => (id ? (data.races.get(id)?.name ?? id) : "ohne Volk");
  const className = (id: string): string => data.classes.get(id)?.name ?? id;
  const classRank = (id: string): number => {
    const i = CLASS_ORDER.indexOf(id);
    return i < 0 ? CLASS_ORDER.length : i;
  };

  const leaders: GalleryEntry[] = [...data.leaders.values()].map((leader) => ({
    key: figureModelKey("leader", leader.id),
    name: leader.name,
    group: "leader",
    shape: "leader",
    raceName: raceName(leader.race),
    className: className(leader.class),
  }));

  const units: (GalleryEntry & { classId: string })[] = [];
  const tokens: GalleryEntry[] = [];
  for (const card of data.cards.values()) {
    if (card.type !== "unit") continue;
    if (card.pool === "token") {
      tokens.push({ key: figureModelKey("token", card.id), name: card.name, group: "token", shape: "token", raceName: raceName(card.race), className: className(card.class) });
      continue;
    }
    units.push({
      key: figureModelKey("card", card.id),
      name: card.name,
      group: "unit",
      shape: card.stats.range > 1 ? "ranged" : "melee",
      raceName: raceName(card.race),
      className: className(card.class),
      cost: card.cost,
      classId: card.class,
      ...(card.evolution
        ? {
            evolutionNames: {
              "2A": card.evolution.branches.A.stages["2"].name,
              "3A": card.evolution.branches.A.stages["3"].name,
              "2B": card.evolution.branches.B.stages["2"].name,
              "3B": card.evolution.branches.B.stages["3"].name,
            },
          }
        : {}),
    });
  }
  units.sort((a, b) => classRank(a.classId) - classRank(b.classId) || (a.cost ?? 0) - (b.cost ?? 0) || a.name.localeCompare(b.name, "de"));
  return [...leaders, ...units.map(({ classId: _classId, ...entry }) => entry), ...tokens];
}

/** Anführer und Tokens verschmelzen nicht (R-15.3) und haben darum nur eine Stufe. */
export function hasStars(entry: Pick<GalleryEntry, "group">): boolean {
  return entry.group === "unit";
}

/** Die Aufnahmen einer Figur in einer Zusammenstellung; `player` ist die gewählte Spielerfarbe. */
export function galleryTiles(entry: Pick<GalleryEntry, "group" | "evolutionNames">, mode: GalleryMode, player: number): GalleryTile[] {
  const base: GalleryTile = { player, stars: 1, wounded: false, view: "front", caption: "" };
  switch (mode) {
    case "overview":
      return [{ ...base }];
    case "colors":
      return PLAYER_COLORS.map((_, p) => ({ ...base, player: p, caption: PLAYER_COLOR_NAMES[p] ?? `Platz ${p + 1}` }));
    case "stars":
      if (!hasStars(entry)) return [{ ...base, caption: "verschmilzt nicht (R-15.3)" }];
      return ([1, 2, 3] as const).map((stars) => ({ ...base, stars, caption: "★".repeat(stars) }));
    case "wounded":
      return [
        { ...base, caption: "gesund" },
        { ...base, wounded: true, caption: "verwundet" },
      ];
    case "views":
      return (["front", "gameOwn", "gameEnemy"] as const).map((view) => ({
        ...base,
        view,
        caption: view === "front" ? "vorn" : view === "gameOwn" ? "eigene (Spielkamera)" : "Gegenüber (Spielkamera)",
      }));
    case "evolution": {
      // E-1: Tokens und Anführer entwickeln sich nicht.
      const names = entry.evolutionNames;
      if (entry.group !== "unit" || !names) return [{ ...base, caption: entry.group === "leader" ? "Anführer: keine Evolution" : "entwickelt sich nicht (E-1)" }];
      return [
        { ...base, caption: "Grundform" },
        ...GALLERY_EVOLUTIONS.map((evolution) => {
          const tag = `${evolution.stage}${evolution.branch}`;
          return { ...base, evolution, caption: `St.${tag} ${names[tag] ?? ""}`.trim() };
        }),
      ];
    }
  }
}

/** Beschriftung einer Figur: Name und darunter Volk · Klasse · Art (bei Karten mit Kosten). */
export function entryLabel(entry: GalleryEntry): { title: string; detail: string } {
  const kind = entry.group === "leader" ? "Anführer" : entry.group === "token" ? "Token" : entry.shape === "ranged" ? "Fernkampf" : "Nahkampf";
  const parts = [entry.raceName, entry.className, kind];
  if (entry.cost !== undefined) parts.push(`Kosten ${entry.cost}`);
  return { title: entry.name, detail: parts.join(" · ") };
}

/** Sternstufen, die eine Zusammenstellung zeigt (für den gemeinsamen Bildausschnitt). */
export function modeStars(mode: GalleryMode): readonly (1 | 2 | 3)[] {
  return mode === "stars" ? [1, 2, 3] : [1];
}

/** V3b: Evolutionsformen, die eine Zusammenstellung zeigt (`undefined` = Grundform), für den Bildausschnitt. */
export function modeEvolutions(mode: GalleryMode): readonly (FigureEvolution | undefined)[] {
  return mode === "evolution" ? [undefined, ...GALLERY_EVOLUTIONS] : [undefined];
}

/**
 * Gemeinsamer Bildausschnitt aller Aufnahmen einer Zusammenstellung: Höhe und Radius der größten gezeigten Fassung
 * (bei „Sternstufen“ ★3, sonst ★1 bzw. Anführer). Alle Figuren einer Zusammenstellung erscheinen im selben Maßstab,
 * damit Größenunterschiede (Volk, Sternstufe, Anführer) sichtbar bleiben.
 */
export function galleryFrame(
  packs: readonly FigurePack[],
  entries: readonly Pick<GalleryEntry, "key" | "shape" | "group">[],
  stars: readonly (1 | 2 | 3)[] = [1, 2, 3],
  evolutions: readonly (FigureEvolution | undefined)[] = [undefined],
): { height: number; radius: number } {
  let height = 0;
  let radius = 0;
  for (const entry of entries) {
    const model = resolveFigureModel(packs, entry.key, entry.shape);
    const variants =
      entry.group === "leader"
        ? [figureVariant(model, { stars: 1, leader: true })]
        : stars.flatMap((s) => (entry.group === "unit" ? evolutions : [undefined]).map((evolution) => figureVariant(model, { stars: s, leader: false, evolution })));
    for (const v of variants) {
      height = Math.max(height, figureHeight(v));
      radius = Math.max(radius, figureRadius(v));
    }
  }
  return { height, radius };
}

/**
 * Halbe Höhe des orthografischen Bildausschnitts, damit eine Figur mit `frame` in jedem Blickwinkel ganz ins Bild
 * passt: senkrecht gesehen die Höhe, schräg von oben zusätzlich die Tiefe (Durchmesser) mal cos(beta); dazu 8 % Rand.
 */
export function galleryHalfExtent(frame: { height: number; radius: number }): number {
  let extent = 0;
  for (const view of Object.values(GALLERY_VIEWS)) extent = Math.max(extent, frame.height * Math.sin(view.beta) + 2 * frame.radius * Math.cos(view.beta));
  return Math.max(extent, 2 * frame.radius) * 0.5 * 1.08;
}
