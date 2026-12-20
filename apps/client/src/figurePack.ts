/**
 * Eingebautes Figuren-Paket aus dem Code (G2a): stilisierte Low-Poly-Figuren aus Grundformen für jede Einheit des
 * Mini-Sets, jedes Token und jeden Anführer. Nur Beschreibung (`figureModel.ts`), keine Darstellung.
 *
 * Aufbau einer Figur:
 * - **Volk** bestimmt Proportionen und Hautton: Mensch mittel, Elf hoch und schlank mit spitzen Ohren, Zwerg
 *   gedrungen und breit mit Bart, Goblin klein mit großem Kopf und großen Ohren.
 * - **Klasse** bestimmt die Grundausrüstung und damit die Silhouette: Krieger mit Helm und Waffe, Magier mit
 *   Spitzhut oder Kapuze und Robe, Schurke mit Kapuze und Klingen, Schamane mit Fell, Hörnern und Ritualstab.
 * - **Kennzeichen** je Einheit (z. B. Banner, Turmschild, Donnerbüchse, Reittier, Laterne) machen jede Figur
 *   unverwechselbar.
 * - **Spielerfarbe** nur als gezielter Akzent (Wappenrock, Schild, Umhang, Sockelrand).
 * Anführer sind größer, tragen einen Umhang in Spielerfarbe und ein eigenes Erkennungszeichen; Tokens sind klein.
 */
import { ball, box, cyl, type FigureModel, type FigurePack, type FigurePart, type FigureTone, moved, type Vec3 } from "./figureModel";

type Race = "human" | "elf" | "dwarf" | "goblin";

interface Proportions {
  height: number;
  width: number;
  head: number;
  skin: FigureTone;
}

const RACES: Readonly<Record<Race, Proportions>> = {
  human: { height: 1.42, width: 1, head: 0.32, skin: "skinHuman" },
  elf: { height: 1.58, width: 0.84, head: 0.3, skin: "skinElf" },
  dwarf: { height: 1.08, width: 1.34, head: 0.36, skin: "skinDwarf" },
  goblin: { height: 0.92, width: 0.86, head: 0.42, skin: "skinGoblin" },
};

/** Anker eines Körpers, an denen Ausrüstung befestigt wird. */
interface Body {
  race: Race;
  H: number;
  W: number;
  head: number;
  headY: number;
  /** Oberkante des Kopfes. */
  top: number;
  shoulderY: number;
  rightHand: Vec3;
  leftHand: Vec3;
  /** Vorderseite des Rumpfs (z). */
  chestZ: number;
  skin: FigureTone;
}

interface BodyOptions {
  /** Lange Robe statt Beinen. */
  robe?: boolean;
  /** Rumpffarbe. */
  cloth?: FigureTone;
  /** Ohne Beine (Reiter). */
  seated?: boolean;
  /** Wappenrock in Spielerfarbe (sonst nur ein schmaler Gürtel in Spielerfarbe). */
  tabard?: boolean;
  /** Arme angehoben (Hände vor dem Körper). */
  handsForward?: boolean;
  /** Schärpe in Spielerfarbe auf dem Rücken (G2c, Standard an). */
  backSash?: boolean;
  scale?: number;
}

function body(race: Race, opts: BodyOptions = {}): { parts: FigurePart[]; b: Body } {
  const r = RACES[race];
  const s = opts.scale ?? 1;
  const H = r.height * s;
  const W = r.width * s;
  const head = r.head * s;
  const cloth = opts.cloth ?? "cloth";
  const parts: FigurePart[] = [];
  const legH = 0.42 * H;
  if (opts.robe) {
    parts.push(cyl(0.62 * W, 0.5 * H, 0.4 * W, [0, 0.25 * H, 0], cloth, undefined, 7));
  } else if (!opts.seated) {
    parts.push(box(0.17 * W, legH, 0.2 * W, [0.11 * W, legH / 2, 0], "leather"));
    parts.push(box(0.17 * W, legH, 0.2 * W, [-0.11 * W, legH / 2, 0], "leather"));
    parts.push(box(0.19 * W, 0.07 * H, 0.27 * W, [0.11 * W, 0.035 * H, 0.03 * W], "dark"));
    parts.push(box(0.19 * W, 0.07 * H, 0.27 * W, [-0.11 * W, 0.035 * H, 0.03 * W], "dark"));
  }
  // Rumpf: unten schmaler als an den Schultern.
  const torsoH = 0.37 * H;
  const torsoY = legH + torsoH / 2 - 0.01 * H;
  parts.push(cyl(0.4 * W, torsoH, 0.54 * W, [0, torsoY, 0], cloth, undefined, 6));
  const chestZ = 0.24 * W;
  if (opts.tabard) parts.push(box(0.28 * W, 0.4 * H, 0.04, [0, legH + 0.03 * H, chestZ - 0.02], "accent"));
  parts.push(cyl(0.44 * W, 0.06 * H, 0.44 * W, [0, legH + 0.02 * H, 0], opts.tabard ? "leather" : "accent", undefined, 6));
  // G2c: Schärpe in Spielerfarbe quer über den Rücken – die eigenen Figuren sieht man im Spiel von hinten oben.
  if (opts.backSash !== false) parts.push(box(0.09 * W, 0.4 * H, 0.04, [0, legH + torsoH * 0.55, -0.25 * W], "accent", [0.12, 0, 0.75]));
  // Arme und Hände.
  const shoulderY = legH + torsoH - 0.03 * H;
  const armH = 0.34 * H;
  const fwd = opts.handsForward ? 0.6 : 0;
  for (const side of [1, -1]) {
    parts.push(box(0.13 * W, armH, 0.14 * W, [side * 0.33 * W, shoulderY - armH / 2, fwd * 0.08 * W], cloth, [-fwd, 0, 0]));
  }
  const handY = shoulderY - armH + 0.02 * H + fwd * 0.12 * H;
  const handZ = 0.05 * W + fwd * 0.2 * W;
  const rightHand: Vec3 = [0.34 * W, handY, handZ];
  const leftHand: Vec3 = [-0.34 * W, handY, handZ];
  parts.push(ball(0.12 * W, rightHand, r.skin, 4), ball(0.12 * W, leftHand, r.skin, 4));
  // Kopf.
  const headY = shoulderY + head * 0.55;
  parts.push(cyl(0.12 * W, 0.08 * H, 0.12 * W, [0, shoulderY + 0.02 * H, 0], r.skin, undefined, 5));
  parts.push(ball([head * 0.92, head, head * 0.95], [0, headY, 0.01], r.skin, 6));
  // Volksmerkmale.
  if (race === "elf" || race === "goblin") {
    const len = race === "goblin" ? head * 0.85 : head * 0.55;
    for (const side of [1, -1]) parts.push(cyl(head * 0.22, len, 0, [side * (head * 0.45 + len * 0.35), headY + head * 0.08, -0.02], r.skin, [0, 0, -side * 1.15], 4));
  }
  if (race === "goblin") parts.push(cyl(head * 0.22, head * 0.32, 0, [0, headY - head * 0.05, head * 0.5], r.skin, [Math.PI / 2, 0, 0], 4));
  if (race === "dwarf") parts.push(cyl(head * 0.78, head * 0.85, head * 0.12, [0, headY - head * 0.55, head * 0.3], "rust", [Math.PI + 0.25, 0, 0], 6));
  const top = headY + head / 2;
  return {
    parts,
    b: { race, H, W, head, headY, top, shoulderY, rightHand, leftHand, chestZ, skin: r.skin },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Ausrüstung

function hair(b: Body, tone: FigureTone = "hair"): FigurePart[] {
  return [ball([b.head * 0.98, b.head * 0.6, b.head], [0, b.headY + b.head * 0.22, -b.head * 0.06], tone, 5)];
}

function helmet(b: Body, opts: { horns?: boolean; crest?: boolean; nose?: boolean } = {}): FigurePart[] {
  const parts = [ball([b.head * 1.08, b.head * 0.75, b.head * 1.08], [0, b.headY + b.head * 0.2, 0], "metal", 6)];
  if (opts.nose !== false) parts.push(box(b.head * 0.1, b.head * 0.45, b.head * 0.1, [0, b.headY, b.head * 0.52], "metal"));
  if (opts.horns) {
    for (const side of [1, -1]) parts.push(cyl(b.head * 0.22, b.head * 0.7, 0, [side * b.head * 0.62, b.headY + b.head * 0.45, 0], "bone", [0, 0, -side * 0.9], 5));
  }
  if (opts.crest) parts.push(box(b.head * 0.12, b.head * 0.4, b.head * 1.1, [0, b.headY + b.head * 0.65, -b.head * 0.05], "accent"));
  return parts;
}

function hood(b: Body, tone: FigureTone = "clothDark", point = true): FigurePart[] {
  const parts = [ball([b.head * 1.2, b.head * 1.15, b.head * 1.18], [0, b.headY + b.head * 0.06, -b.head * 0.12], tone, 6)];
  if (point) parts.push(cyl(b.head * 0.6, b.head * 0.7, 0, [0, b.headY + b.head * 0.25, -b.head * 0.62], tone, [-1.9, 0, 0], 5));
  return parts;
}

function pointedHat(b: Body, height = 1.7, tone: FigureTone = "clothDark"): FigurePart[] {
  return [
    cyl(b.head * 1.9, b.head * 0.08, b.head * 1.9, [0, b.headY + b.head * 0.35, 0], tone, undefined, 8),
    cyl(b.head * 1.05, b.head * height, 0, [0, b.headY + b.head * (0.35 + height / 2), -b.head * 0.1], tone, [-0.18, 0, 0], 6),
  ];
}

function sword(hand: Vec3, length = 0.62, tone: FigureTone = "metal"): FigurePart[] {
  const [x, y, z] = hand;
  return [
    box(0.05, 0.16, 0.05, [x, y + 0.02, z + 0.02], "leather"),
    box(0.2, 0.04, 0.06, [x, y + 0.1, z + 0.02], "metal"),
    box(0.07, length, 0.025, [x, y + 0.12 + length / 2, z + 0.02], tone),
  ];
}

function spear(hand: Vec3, length: number): FigurePart[] {
  const [x, y, z] = hand;
  return [cyl(0.045, length, 0.045, [x, y + length * 0.3, z], "wood", undefined, 5), cyl(0.1, 0.2, 0, [x, y + length * 0.8 + 0.1, z], "metal", undefined, 4)];
}

function roundShield(hand: Vec3, d = 0.46): FigurePart[] {
  const [x, y, z] = hand;
  return [
    cyl(d, 0.06, d, [x - 0.04, y + 0.12, z + 0.12], "accent", [Math.PI / 2, 0, 0], 8),
    cyl(d * 1.06, 0.04, d * 1.06, [x - 0.04, y + 0.12, z + 0.08], "metal", [Math.PI / 2, 0, 0], 8),
    ball(d * 0.3, [x - 0.04, y + 0.12, z + 0.16], "metal", 4),
  ];
}

function dagger(hand: Vec3, angle = 0): FigurePart[] {
  const [x, y, z] = hand;
  return [box(0.04, 0.3, 0.02, [x, y + 0.1, z + 0.1], "silver", [0.9 + angle, 0, 0])];
}

function staff(hand: Vec3, length: number, headTone: FigureTone = "glow", headSize = 0.17): FigurePart[] {
  const [x, y, z] = hand;
  return [cyl(0.05, length, 0.04, [x, y + length * 0.32, z], "wood", undefined, 5), ball(headSize, [x, y + length * 0.82 + headSize * 0.3, z], headTone, 5)];
}

function cape(b: Body, tone: FigureTone = "accent", length = 0.62): FigurePart[] {
  // Nie bis unter den Fuß.
  const h = Math.min(length * b.H, b.shoulderY - 0.08);
  return [box(0.56 * b.W, h, 0.05, [0, b.shoulderY - h / 2 + 0.02, -0.22 * b.W], tone, [0.12, 0, 0]), box(0.6 * b.W, 0.07, 0.24 * b.W, [0, b.shoulderY + 0.01, -0.12 * b.W], tone)];
}

function fur(b: Body): FigurePart[] {
  return [ball([0.72 * b.W, 0.16 * b.H, 0.4 * b.W], [0, b.shoulderY, -0.02], "rust", 5)];
}

function pauldrons(b: Body, tone: FigureTone = "metal"): FigurePart[] {
  return [1, -1].map((side) => ball([0.24 * b.W, 0.14 * b.H, 0.26 * b.W], [side * 0.33 * b.W, b.shoulderY + 0.01, 0], tone, 5));
}

function scarf(b: Body, tone: FigureTone = "accent"): FigurePart[] {
  return [
    cyl(0.26 * b.W, 0.06 * b.H, 0.22 * b.W, [0, b.shoulderY + 0.02, 0.01], tone, undefined, 6),
    box(0.07, 0.3 * b.H, 0.03, [0.06, b.shoulderY - 0.12 * b.H, -0.2 * b.W], tone, [0.35, 0, 0.2]),
  ];
}

function model(key: string, ...groups: FigurePart[][]): FigureModel {
  return { key, parts: groups.flat() };
}

// ---------------------------------------------------------------------------------------------------------------
// Einheiten des Mini-Sets

function recruit(): FigureModel {
  const { parts, b } = body("human", { tabard: true });
  const [x, y, z] = b.rightHand;
  const length = 1.2 * b.H;
  // G2c: Wimpel in Spielerfarbe unter der Speerspitze unterscheidet den Rekruten vom Söldner.
  const pennant = [box(0.26, 0.15, 0.02, [x - 0.14, y + length * 0.72, z], "accent"), cyl(0.12, 0.15, 0, [x - 0.32, y + length * 0.72, z], "accent", [0, 0, -Math.PI / 2], 3)];
  return model("recruit", parts, hair(b), spear(b.rightHand, length), pennant, roundShield(b.leftHand, 0.36));
}

function squire(): FigureModel {
  const { parts, b } = body("human", { scale: 0.92 });
  const [x, y, z] = b.leftHand;
  return model(
    "squire",
    parts,
    hair(b),
    [ball([b.head * 1.05, b.head * 0.5, b.head * 1.05], [0, b.headY + b.head * 0.3, 0], "metal", 6)],
    // Großer Drachenschild vor dem Körper.
    [box(0.44, 0.66, 0.06, [x + 0.12, y + 0.2, z + 0.2], "accent"), box(0.48, 0.7, 0.04, [x + 0.12, y + 0.2, z + 0.16], "metal"), box(0.07, 0.6, 0.07, [x + 0.12, y + 0.2, z + 0.24], "gold")],
    sword(b.rightHand, 0.36),
  );
}

function apprentice(): FigureModel {
  const { parts, b } = body("human", { robe: true, cloth: "cloth", scale: 0.88, handsForward: true });
  const [x, y, z] = b.rightHand;
  return model(
    "apprentice",
    parts,
    // G2c: kleiner Spitzhut statt Kapuze – Zauberer-Silhouette, auch von oben vom Taschendieb zu unterscheiden.
    pointedHat(b, 1.15, "cloth"),
    // Aufgeschlagenes Buch mit leuchtender Seite.
    [box(0.32, 0.04, 0.24, [x - 0.3 * b.W, y + 0.02, z + 0.08], "leather", [-0.35, 0, 0]), box(0.28, 0.02, 0.2, [x - 0.3 * b.W, y + 0.05, z + 0.08], "glow", [-0.35, 0, 0])],
    [box(0.2 * b.W, 0.42 * b.H, 0.03, [0, 0.27 * b.H, 0.17 * b.W], "accent", [0.2, 0, 0])],
  );
}

function pickpocket(): FigureModel {
  const { parts, b } = body("human", { cloth: "clothDark", scale: 0.94 });
  return model("pickpocket", parts, hood(b, "leather"), scarf(b), dagger(b.rightHand), [ball([0.5, 0.54, 0.42], [-0.12, b.shoulderY - 0.1, -0.34 * b.W], "bone", 5), cyl(0.12, 0.1, 0.06, [-0.12, b.shoulderY + 0.14, -0.32 * b.W], "wood", undefined, 5)]);
}

function gravedigger(): FigureModel {
  const { parts, b } = body("human", { cloth: "clothDark" });
  const [x, y, z] = b.rightHand;
  const [lx, ly, lz] = b.leftHand;
  return model(
    "gravedigger",
    parts,
    // Breitkrempiger, zerdrückter Hut.
    [cyl(b.head * 2.0, b.head * 0.07, b.head * 2.0, [0, b.headY + b.head * 0.3, 0], "leather", [0.08, 0, 0], 7), cyl(b.head * 1.0, b.head * 0.55, b.head * 0.8, [0, b.headY + b.head * 0.58, 0], "leather", undefined, 6)],
    // Schaufel.
    [cyl(0.05, 1.25, 0.05, [x, y + 0.25, z], "wood", undefined, 5), box(0.24, 0.3, 0.04, [x, y - 0.35, z + 0.02], "metal")],
    // Laterne.
    [box(0.04, 0.12, 0.04, [lx, ly - 0.06, lz], "metal"), box(0.15, 0.18, 0.15, [lx, ly - 0.2, lz], "glow"), cyl(0.18, 0.05, 0.02, [lx, ly - 0.08, lz], "metal", undefined, 4)],
    [box(0.3 * b.W, 0.08 * b.H, 0.04, [0, b.shoulderY - 0.02, b.chestZ], "accent")],
  );
}

function sparkRider(): FigureModel {
  // Reittier: geduckter Kampfwolf mit vier Beinen, darauf der Goblin.
  const mountH = 0.44;
  const mount: FigurePart[] = [
    box(0.42, 0.34, 0.92, [0, mountH, -0.04], "leather"),
    box(0.3, 0.3, 0.32, [0, mountH + 0.12, 0.5], "leather", [-0.2, 0, 0]),
    box(0.2, 0.14, 0.22, [0, mountH + 0.02, 0.72], "dark"),
    cyl(0.1, 0.16, 0, [0.1, mountH + 0.34, 0.48], "leather", undefined, 4),
    cyl(0.1, 0.16, 0, [-0.1, mountH + 0.34, 0.48], "leather", undefined, 4),
    cyl(0.12, 0.32, 0.02, [0, mountH + 0.08, -0.62], "leather", [-1.0, 0, 0], 4),
    box(0.46, 0.08, 0.4, [0, mountH + 0.2, -0.04], "accent"),
  ];
  for (const [lx, lz] of [
    [0.15, 0.3],
    [-0.15, 0.3],
    [0.15, -0.38],
    [-0.15, -0.38],
  ] as const)
    mount.push(box(0.1, mountH - 0.12, 0.12, [lx, (mountH - 0.12) / 2, lz], "dark"));
  const rider = body("goblin", { seated: true, cloth: "clothDark", scale: 0.95 });
  const riderParts = moved(rider.parts, [0, mountH + 0.2 - 0.4 * rider.b.H, -0.08]);
  const hand: Vec3 = [rider.b.rightHand[0], rider.b.rightHand[1] + mountH + 0.2 - 0.4 * rider.b.H, rider.b.rightHand[2] - 0.08];
  // Lanze mit Funkenspitze, nach vorn geneigt.
  const lance: FigurePart[] = [cyl(0.045, 1.1, 0.03, [hand[0], hand[1] + 0.18, hand[2] + 0.3], "wood", [1.05, 0, 0], 5), ball(0.15, [hand[0], hand[1] + 0.42, hand[2] + 0.78], "glow", 4)];
  return model("spark_rider", mount, riderParts, lance);
}

function goblinSkirmisher(): FigureModel {
  const { parts, b } = body("goblin", { tabard: true });
  const [x, y, z] = b.rightHand;
  return model(
    "goblin_skirmisher",
    parts,
    [ball([b.head * 1.0, b.head * 0.5, b.head * 1.0], [0, b.headY + b.head * 0.28, 0], "leather", 5)],
    // Stachelkeule.
    [cyl(0.06, 0.4, 0.14, [x, y + 0.22, z + 0.04], "wood", undefined, 5), ball(0.18, [x, y + 0.44, z + 0.04], "wood", 4), cyl(0.06, 0.1, 0, [x + 0.1, y + 0.44, z + 0.04], "metal", [0, 0, -1.57], 4), cyl(0.06, 0.1, 0, [x - 0.1, y + 0.46, z + 0.04], "metal", [0, 0, 1.57], 4)],
    roundShield(b.leftHand, 0.3),
  );
}

function tinker(): FigureModel {
  const { parts, b } = body("goblin", { cloth: "leather" });
  const [x, y, z] = b.rightHand;
  return model(
    "tinker",
    parts,
    // Schutzbrille.
    [box(b.head * 0.85, b.head * 0.18, 0.06, [0, b.headY + b.head * 0.12, b.head * 0.46], "metal"), ball(b.head * 0.26, [b.head * 0.18, b.headY + b.head * 0.12, b.head * 0.5], "glow", 4), ball(b.head * 0.26, [-b.head * 0.18, b.headY + b.head * 0.12, b.head * 0.5], "glow", 4)],
    // Kessel auf dem Rücken mit Rohr.
    [cyl(0.4, 0.42, 0.34, [0, b.shoulderY - 0.06, -0.3], "metal", undefined, 8), cyl(0.07, 0.4, 0.07, [0.1, b.shoulderY + 0.3, -0.34], "metal", undefined, 5), ball(0.13, [0.1, b.shoulderY + 0.52, -0.34], "bone", 4), box(0.32, 0.06, 0.02, [0, b.shoulderY - 0.06, -0.12], "accent")],
    // Schraubenschlüssel.
    [box(0.05, 0.32, 0.04, [x, y + 0.14, z + 0.02], "metal"), box(0.14, 0.08, 0.04, [x, y + 0.32, z + 0.02], "metal")],
  );
}

function mercenary(): FigureModel {
  const { parts, b } = body("human", { tabard: true });
  const [x, y, z] = b.rightHand;
  return model(
    "mercenary",
    parts,
    // G2c: Helmbusch in Spielerfarbe unterscheidet den Söldner vom Rekruten.
    helmet(b, { nose: true, crest: true }),
    pauldrons(b, "leather"),
    // Zweihänder über der Schulter.
    [box(0.06, 0.2, 0.06, [x, y + 0.05, z + 0.05], "leather"), box(0.26, 0.05, 0.07, [x, y + 0.16, z], "metal"), box(0.09, 0.95, 0.03, [x - 0.05, y + 0.62, z - 0.2], "metal", [-0.45, 0, 0.1])],
  );
}

function curseWeaver(): FigureModel {
  const { parts, b } = body("human", { robe: true, cloth: "clothDark", handsForward: true });
  return model(
    "curse_weaver",
    parts,
    hood(b, "dark"),
    // Schwebende Fluchkugel zwischen den Händen, umkreist von Splittern.
    [ball(0.24, [0, b.rightHand[1] + 0.12, b.rightHand[2] + 0.18], "dark", 5), ball(0.12, [0, b.rightHand[1] + 0.12, b.rightHand[2] + 0.18], "glow", 4)],
    [box(0.05, 0.12, 0.05, [0.18, b.rightHand[1] + 0.3, b.rightHand[2] + 0.18], "bone", [0.4, 0, 0.6]), box(0.05, 0.12, 0.05, [-0.18, b.rightHand[1] + 0.26, b.rightHand[2] + 0.22], "bone", [-0.4, 0, -0.6])],
    [box(0.16 * b.W, 0.5 * b.H, 0.03, [0, 0.3 * b.H, 0.17 * b.W], "accent", [0.18, 0, 0])],
  );
}

function bountyHunter(): FigureModel {
  const { parts, b } = body("human", { cloth: "leather", handsForward: true });
  const [x, y, z] = b.rightHand;
  return model(
    "bounty_hunter",
    parts,
    // Breiter Hut.
    [cyl(b.head * 2.3, b.head * 0.07, b.head * 2.3, [0, b.headY + b.head * 0.3, 0], "clothDark", undefined, 8), cyl(b.head * 1.05, b.head * 0.5, b.head * 0.95, [0, b.headY + b.head * 0.55, 0], "clothDark", undefined, 7)],
    scarf(b),
    // Armbrust vor dem Körper.
    [box(0.07, 0.07, 0.62, [x - 0.2, y + 0.06, z + 0.22], "wood"), box(0.66, 0.05, 0.06, [x - 0.2, y + 0.08, z + 0.44], "wood"), box(0.03, 0.03, 0.5, [x - 0.2, y + 0.12, z + 0.3], "silver")],
    [box(0.38 * b.W, 0.06, 0.05, [0, b.shoulderY - 0.18, b.chestZ], "leather", [0, 0, 0.7])],
  );
}

function shieldwallVeteran(): FigureModel {
  const { parts, b } = body("dwarf", { cloth: "metal" });
  const [x, y, z] = b.rightHand;
  return model(
    "shieldwall_veteran",
    parts,
    helmet(b, { horns: false, nose: true }),
    pauldrons(b),
    // Turmschild in voller Breite vor dem Körper.
    [box(0.72, 0.74, 0.07, [-0.06, 0.44, 0.36], "accent"), box(0.78, 0.8, 0.05, [-0.06, 0.44, 0.31], "metal"), box(0.78, 0.07, 0.09, [-0.06, 0.6, 0.38], "metal"), box(0.78, 0.07, 0.09, [-0.06, 0.28, 0.38], "metal")],
    // Axt über dem Schildrand.
    [cyl(0.05, 0.6, 0.05, [x + 0.04, y + 0.25, z], "wood", undefined, 5), box(0.04, 0.24, 0.2, [x + 0.04, y + 0.5, z + 0.1], "metal")],
  );
}

function runesmith(): FigureModel {
  const { parts, b } = body("dwarf", { cloth: "leather", tabard: true });
  const [x, y, z] = b.rightHand;
  const [lx, ly, lz] = b.leftHand;
  return model(
    "runesmith",
    parts,
    hair(b, "rust"),
    // Lederschürze und großer Schmiedehammer.
    [cyl(0.06, 0.7, 0.06, [x, y + 0.24, z], "wood", undefined, 5), box(0.34, 0.2, 0.2, [x, y + 0.6, z], "metal")],
    // Leuchtender Runenstein.
    [box(0.2, 0.24, 0.12, [lx, ly + 0.08, lz + 0.06], "dark"), box(0.08, 0.14, 0.13, [lx, ly + 0.08, lz + 0.07], "glow")],
  );
}

function thunderGun(): FigureModel {
  const { parts, b } = body("dwarf", { cloth: "clothDark", handsForward: true });
  const [x, y, z] = b.rightHand;
  return model(
    "thunder_gun",
    parts,
    // Mütze mit Brille auf der Stirn.
    [ball([b.head * 1.02, b.head * 0.5, b.head * 1.02], [0, b.headY + b.head * 0.3, 0], "leather", 5), box(b.head * 0.9, b.head * 0.14, 0.05, [0, b.headY + b.head * 0.28, b.head * 0.48], "metal")],
    // Donnerbüchse: dicker Lauf mit Trichtermündung, unter dem Arm.
    [box(0.14, 0.16, 0.36, [x - 0.18, y + 0.02, z - 0.04], "wood"), cyl(0.13, 0.5, 0.11, [x - 0.18, y + 0.08, z + 0.32], "metal", [Math.PI / 2, 0, 0], 7), cyl(0.12, 0.12, 0.26, [x - 0.18, y + 0.08, z + 0.6], "metal", [Math.PI / 2, 0, 0], 7)],
    // Pulverfass am Gürtel in Spielerfarbe.
    [cyl(0.2, 0.22, 0.2, [-0.3 * b.W, 0.34, -0.1], "accent", undefined, 7)],
  );
}

function ranger(): FigureModel {
  const { parts, b } = body("elf", { cloth: "clothDark" });
  const [lx, ly, lz] = b.leftHand;
  return model(
    "ranger",
    parts,
    hood(b, "accentDark", false),
    // Langbogen, fast so hoch wie die Figur, aus drei Teilen gebogen.
    [box(0.05, 0.6, 0.04, [lx - 0.04, ly + 0.42, lz + 0.14], "wood", [0.18, 0, 0]), box(0.05, 0.6, 0.04, [lx - 0.04, ly - 0.14, lz + 0.14], "wood", [-0.18, 0, 0]), box(0.07, 0.18, 0.06, [lx - 0.04, ly + 0.14, lz + 0.2], "leather"), box(0.012, 1.1, 0.012, [lx - 0.04, ly + 0.14, lz + 0.02], "bone")],
    // Köcher mit Pfeilen.
    [cyl(0.16, 0.5, 0.18, [0.12, b.shoulderY - 0.08, -0.24 * b.W - 0.06], "leather", [0.35, 0, -0.3], 6), box(0.12, 0.1, 0.1, [0.2, b.shoulderY + 0.2, -0.3 * b.W - 0.1], "accent", [0.35, 0, -0.3])],
  );
}

function bladeDancer(): FigureModel {
  const { parts, b } = body("elf", { cloth: "cloth" });
  const [x, y, z] = b.rightHand;
  const [lx, ly, lz] = b.leftHand;
  return model(
    "blade_dancer",
    parts,
    hair(b, "bone"),
    [cyl(b.head * 0.25, b.head * 0.9, b.head * 0.1, [0, b.headY + b.head * 0.1, -b.head * 0.7], "bone", [-2.3, 0, 0], 5)],
    scarf(b),
    // Zwei lange, weit ausgestreckte Krummklingen.
    [box(0.6, 0.05, 0.03, [x + 0.3, y + 0.1, z + 0.08], "silver", [0, 0.3, 0.45]), box(0.6, 0.05, 0.03, [lx - 0.3, ly + 0.1, lz + 0.08], "silver", [0, -0.3, -0.45])],
  );
}

function moonPriestess(): FigureModel {
  const { parts, b } = body("elf", { robe: true, cloth: "cloth" });
  const [x, y, z] = b.rightHand;
  const top = y + 1.05;
  return model(
    "moon_priestess",
    parts,
    hood(b, "cloth", false),
    [cyl(b.head * 1.1, b.head * 0.08, b.head * 1.1, [0, b.headY + b.head * 0.62, -b.head * 0.1], "silver", [0.3, 0, 0], 8)],
    // Stab mit Mondsichel.
    [cyl(0.05, 1.25, 0.04, [x, y + 0.42, z], "silver", undefined, 5), box(0.06, 0.22, 0.05, [x + 0.1, top + 0.02, z], "glow", [0, 0, -0.6]), box(0.06, 0.22, 0.05, [x - 0.1, top + 0.02, z], "glow", [0, 0, 0.6]), box(0.06, 0.16, 0.05, [x + 0.14, top + 0.18, z], "glow", [0, 0, 0.3]), box(0.06, 0.16, 0.05, [x - 0.14, top + 0.18, z], "glow", [0, 0, -0.3])],
    [box(0.16 * b.W, 0.48 * b.H, 0.03, [0, 0.3 * b.H, 0.17 * b.W], "accent", [0.18, 0, 0])],
  );
}

function bannerBearer(): FigureModel {
  const { parts, b } = body("human", { tabard: true });
  const [x, y, z] = b.rightHand;
  const poleH = 2.05;
  return model(
    "banner_bearer",
    parts,
    helmet(b, { nose: false }),
    // Hohes Banner in Spielerfarbe.
    [cyl(0.05, poleH, 0.05, [x, poleH / 2 + 0.01, z - 0.05], "wood", undefined, 5), box(0.42, 0.04, 0.04, [x - 0.2, poleH - 0.08, z - 0.05], "wood"), box(0.4, 0.56, 0.025, [x - 0.2, poleH - 0.38, z - 0.05], "accent"), cyl(0.08, 0.12, 0, [x, poleH + 0.04, z - 0.05], "gold", undefined, 4), cyl(0.2, 0.18, 0, [x - 0.2, poleH - 0.72, z - 0.05], "accent", [Math.PI, 0, 0], 3)],
    sword(b.leftHand, 0.3),
  );
}

function arenaChampion(): FigureModel {
  const { parts, b } = body("human", { tabard: true, scale: 1.12, cloth: "leather" });
  const [x, y, z] = b.rightHand;
  return model(
    "arena_champion",
    parts,
    helmet(b, { horns: true, crest: true }),
    pauldrons(b, "metal"),
    // Doppelaxt.
    [cyl(0.06, 1.1, 0.06, [x, y + 0.35, z], "wood", undefined, 5), box(0.04, 0.36, 0.28, [x, y + 0.78, z + 0.15], "metal"), box(0.04, 0.36, 0.28, [x, y + 0.78, z - 0.15], "metal")],
    // Siegesgürtel in Gold.
    [cyl(0.47 * b.W, 0.08, 0.47 * b.W, [0, 0.43 * b.H, 0], "gold", undefined, 6)],
  );
}

function archmage(): FigureModel {
  const { parts, b } = body("human", { robe: true, cloth: "accentDark", scale: 1.06, backSash: false });
  return model(
    "archmage",
    parts,
    pointedHat(b, 2.0, "clothDark"),
    // Langer weißer Bart.
    [cyl(b.head * 0.7, b.head * 1.1, b.head * 0.05, [0, b.headY - b.head * 0.7, b.head * 0.32], "bone", [Math.PI + 0.15, 0, 0], 6)],
    staff(b.rightHand, 1.6, "glow", 0.26),
    [ball(0.1, [b.leftHand[0], b.leftHand[1] + 0.14, b.leftHand[2] + 0.04], "glow", 4)],
    [box(0.16 * b.W, 0.5 * b.H, 0.03, [0, 0.3 * b.H, 0.17 * b.W], "gold", [0.18, 0, 0])],
  );
}

function fence(): FigureModel {
  const { parts, b } = body("human", { cloth: "leather", scale: 1.0 });
  return model(
    "fence",
    parts,
    // Langer Mantel und Schiebermütze.
    [cyl(0.6 * b.W, 0.48 * b.H, 0.44 * b.W, [0, 0.3 * b.H, -0.02], "clothDark", undefined, 7)],
    [ball([b.head * 1.05, b.head * 0.42, b.head * 1.15], [0, b.headY + b.head * 0.3, 0.04], "clothDark", 5)],
    [box(0.3 * b.W, 0.06 * b.H, 0.04, [0, b.shoulderY - 0.02, b.chestZ + 0.02], "accent")],
    // Truhe neben ihm mit Goldbeschlag.
    [box(0.42, 0.3, 0.3, [-0.52, 0.15, 0.12], "wood"), box(0.44, 0.06, 0.32, [-0.52, 0.32, 0.12], "gold"), box(0.08, 0.1, 0.04, [-0.52, 0.22, 0.28], "gold")],
  );
}

function masterThief(): FigureModel {
  const { parts, b } = body("human", { cloth: "clothDark", scale: 1.04 });
  return model(
    "master_thief",
    parts,
    hood(b, "dark"),
    // Augenmaske.
    [box(b.head * 0.85, b.head * 0.18, 0.06, [0, b.headY + b.head * 0.08, b.head * 0.44], "accent")],
    cape(b, "accent", 0.72),
    dagger(b.rightHand, 0.2),
    dagger(b.leftHand, -0.2),
    [ball(0.14, [0.22 * b.W, 0.42 * b.H, 0.2 * b.W], "gold", 4)],
  );
}

function ancestorPole(): FigureModel {
  // Kein Körper: geschnitzter Totempfahl mit drei Gesichtern und ausgebreiteten Flügeln.
  const parts: FigurePart[] = [cyl(0.5, 0.18, 0.44, [0, 0.09, 0], "dark", undefined, 6), cyl(0.38, 1.9, 0.34, [0, 1.0, 0], "wood", undefined, 6)];
  const faces: [number, FigureTone][] = [
    [0.5, "bone"],
    [1.0, "accent"],
    [1.5, "bone"],
  ];
  for (const [y, tone] of faces) {
    parts.push(box(0.44, 0.34, 0.12, [0, y, 0.17], tone));
    parts.push(box(0.1, 0.06, 0.06, [0.1, y + 0.06, 0.24], "dark"), box(0.1, 0.06, 0.06, [-0.1, y + 0.06, 0.24], "dark"), box(0.22, 0.06, 0.06, [0, y - 0.08, 0.24], "dark"));
  }
  parts.push(box(0.5, 0.12, 0.1, [0.4, 1.78, 0], "accent", [0, 0, 0.3]), box(0.5, 0.12, 0.1, [-0.4, 1.78, 0], "accent", [0, 0, -0.3]));
  parts.push(cyl(0.2, 0.26, 0, [0, 2.05, 0.12], "bone", [1.3, 0, 0], 4), ball(0.24, [0, 2.0, 0], "wood", 5));
  return { key: "ancestor_pole", parts };
}

function soulShepherd(): FigureModel {
  const { parts, b } = body("human", { robe: true, cloth: "cloth", scale: 1.02 });
  const [x, y, z] = b.rightHand;
  const top = y + 1.05;
  return model(
    "soul_shepherd",
    parts,
    hood(b, "clothDark"),
    fur(b),
    // Hirtenstab mit Haken.
    [cyl(0.05, 1.3, 0.05, [x, y + 0.42, z], "wood", undefined, 5), box(0.05, 0.2, 0.05, [x - 0.08, top + 0.14, z], "wood", [0, 0, 0.9]), box(0.05, 0.16, 0.05, [x - 0.17, top + 0.06, z], "wood", [0, 0, -0.2])],
    // Seelenlichter, die um ihn kreisen.
    [ball(0.13, [-0.42, 1.0, 0.2], "spirit", 4), ball(0.1, [-0.32, 1.3, -0.24], "spirit", 4), ball(0.08, [0.4, 1.32, -0.2], "spirit", 4)],
    [box(0.16 * b.W, 0.48 * b.H, 0.03, [0, 0.3 * b.H, 0.17 * b.W], "accent", [0.18, 0, 0])],
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Tokens

function goblinToken(): FigureModel {
  const { parts, b } = body("goblin", { cloth: "leather", scale: 0.72 });
  return model("goblin_token", parts, [ball([b.head * 1.0, b.head * 0.45, b.head], [0, b.headY + b.head * 0.3, 0], "accent", 4)], dagger(b.rightHand));
}

function smallSpirit(): FigureModel {
  return model("small_spirit", [
    ball([0.36, 0.42, 0.36], [0, 0.62, 0], "spirit", 5),
    cyl(0.28, 0.42, 0, [0, 0.3, -0.06], "spirit", [Math.PI - 0.25, 0, 0], 5),
    ball(0.07, [0.08, 0.66, 0.16], "dark", 3),
    ball(0.07, [-0.08, 0.66, 0.16], "dark", 3),
    cyl(0.2, 0.04, 0.2, [0, 0.9, 0], "accent", undefined, 6),
  ]);
}

function spiritToken(): FigureModel {
  return model("spirit", [
    cyl(0.52, 0.8, 0.32, [0, 0.5, 0], "spirit", undefined, 6),
    cyl(0.4, 0.22, 0, [0, 0.13, -0.05], "spirit", [Math.PI, 0, 0], 6),
    ball(0.34, [0, 1.06, 0], "spirit", 5),
    box(0.06, 0.06, 0.04, [0.07, 1.08, 0.16], "dark"),
    box(0.06, 0.06, 0.04, [-0.07, 1.08, 0.16], "dark"),
    box(0.14, 0.4, 0.12, [0.3, 0.72, 0.08], "spirit", [-0.5, 0, -0.3]),
    box(0.14, 0.4, 0.12, [-0.3, 0.72, 0.08], "spirit", [-0.5, 0, 0.3]),
    cyl(0.36, 0.05, 0.36, [0, 0.82, 0], "accent", undefined, 6),
  ]);
}

// ---------------------------------------------------------------------------------------------------------------
// Anführer: größer, Umhang in Spielerfarbe, eigenes Erkennungszeichen.

const LEADER_SCALE = 1.3;

function leaderBrann(): FigureModel {
  const { parts, b } = body("dwarf", { cloth: "metal", tabard: true, scale: LEADER_SCALE });
  const [x, y, z] = b.rightHand;
  return model(
    "leader:brann",
    parts,
    cape(b),
    helmet(b, { horns: true, crest: false }),
    // Krone auf dem Helm.
    [cyl(b.head * 0.9, b.head * 0.22, b.head * 1.0, [0, b.headY + b.head * 0.55, 0], "gold", undefined, 6)],
    pauldrons(b, "gold"),
    // Kriegshammer und Rundschild.
    [cyl(0.07, 1.0, 0.07, [x, y + 0.3, z], "wood", undefined, 5), box(0.42, 0.24, 0.24, [x, y + 0.78, z], "metal"), box(0.12, 0.26, 0.26, [x, y + 0.78, z], "gold")],
    roundShield(b.leftHand, 0.56),
  );
}

function leaderIlyra(): FigureModel {
  const { parts, b } = body("elf", { robe: true, cloth: "cloth", scale: LEADER_SCALE * 0.94 });
  const [x, y, z] = b.rightHand;
  return model(
    "leader:ilyra",
    parts,
    cape(b, "accent", 0.8),
    hair(b, "bone"),
    // Diadem mit Blitzstein.
    [cyl(b.head * 1.0, b.head * 0.1, b.head * 1.0, [0, b.headY + b.head * 0.3, 0], "gold", [0.15, 0, 0], 8), box(b.head * 0.16, b.head * 0.3, 0.06, [0, b.headY + b.head * 0.42, b.head * 0.5], "glow")],
    // Langer Stab mit gezacktem Blitz.
    [cyl(0.06, 1.5, 0.05, [x, y + 0.45, z], "silver", undefined, 5), box(0.06, 0.3, 0.05, [x + 0.05, y + 1.3, z], "glow", [0, 0, 0.5]), box(0.06, 0.28, 0.05, [x - 0.03, y + 1.5, z], "glow", [0, 0, -0.5]), box(0.06, 0.24, 0.05, [x + 0.04, y + 1.68, z], "glow", [0, 0, 0.5])],
    [ball(0.16, [b.leftHand[0], b.leftHand[1] + 0.16, b.leftHand[2] + 0.06], "glow", 4)],
  );
}

function leaderVex(): FigureModel {
  const { parts, b } = body("goblin", { cloth: "clothDark", scale: LEADER_SCALE * 1.1 });
  return model(
    "leader:vex",
    parts,
    cape(b, "accent", 0.85),
    hood(b, "dark"),
    // Rote Augen im Schatten der Kapuze und eine Halskette aus Gold.
    [ball(0.07, [0.07, b.headY + 0.03, b.head * 0.5], "glow", 3), ball(0.07, [-0.07, b.headY + 0.03, b.head * 0.5], "glow", 3)],
    [cyl(0.34 * b.W, 0.05, 0.34 * b.W, [0, b.shoulderY + 0.02, 0.02], "gold", [0.3, 0, 0], 6)],
    // Zwei lange Klingen, eine nach vorn, eine rückwärts gehalten.
    [box(0.05, 0.62, 0.03, [b.rightHand[0], b.rightHand[1] + 0.24, b.rightHand[2] + 0.16], "silver", [0.7, 0, 0]), box(0.05, 0.62, 0.03, [b.leftHand[0], b.leftHand[1] - 0.12, b.leftHand[2] - 0.14], "silver", [2.4, 0, 0])],
  );
}

function leaderMorgra(): FigureModel {
  const { parts, b } = body("human", { robe: true, cloth: "leather", scale: LEADER_SCALE });
  const [x, y, z] = b.rightHand;
  const top = y + 1.4;
  return model(
    "leader:morgra",
    parts,
    cape(b, "accent", 0.78),
    fur(b),
    hair(b, "dark"),
    // Hirschschädel-Maske mit Geweih.
    [box(b.head * 0.7, b.head * 0.6, 0.08, [0, b.headY, b.head * 0.48], "bone")],
    [1, -1].flatMap((side) => [
      cyl(0.06, 0.5, 0.04, [side * 0.2, b.headY + b.head * 0.7, 0], "bone", [0, 0, -side * 0.5], 4),
      cyl(0.05, 0.24, 0.03, [side * 0.34, b.headY + b.head * 1.05, 0.04], "bone", [0, 0, -side * 1.2], 4),
      cyl(0.05, 0.22, 0.03, [side * 0.22, b.headY + b.head * 1.25, 0], "bone", [0, 0, side * 0.2], 4),
    ]),
    // Totemstab mit Schädel und Geisterlicht.
    [cyl(0.07, 1.7, 0.05, [x, y + 0.55, z], "wood", undefined, 5), ball(0.2, [x, top, z], "bone", 4), ball(0.16, [x, top + 0.24, z], "spirit", 4), box(0.04, 0.3, 0.02, [x + 0.08, top - 0.2, z], "accent")],
  );
}

// ---------------------------------------------------------------------------------------------------------------

const BUILDERS: Readonly<Record<string, () => FigureModel>> = {
  recruit,
  squire,
  apprentice,
  pickpocket,
  gravedigger,
  spark_rider: sparkRider,
  goblin_skirmisher: goblinSkirmisher,
  tinker,
  mercenary,
  curse_weaver: curseWeaver,
  bounty_hunter: bountyHunter,
  shieldwall_veteran: shieldwallVeteran,
  runesmith,
  thunder_gun: thunderGun,
  ranger,
  blade_dancer: bladeDancer,
  moon_priestess: moonPriestess,
  banner_bearer: bannerBearer,
  arena_champion: arenaChampion,
  archmage,
  fence,
  master_thief: masterThief,
  ancestor_pole: ancestorPole,
  soul_shepherd: soulShepherd,
  goblin_token: goblinToken,
  small_spirit: smallSpirit,
  spirit: spiritToken,
  "leader:brann": leaderBrann,
  "leader:ilyra": leaderIlyra,
  "leader:vex": leaderVex,
  "leader:morgra": leaderMorgra,
};

const cache = new Map<string, FigureModel>();

/** Das eingebaute Paket: alle Figuren aus dem Code. */
export const CODE_FIGURE_PACK: FigurePack = {
  name: "Code-Figuren (G2a)",
  model(key: string): FigureModel | undefined {
    const cached = cache.get(key);
    if (cached) return cached;
    const build = BUILDERS[key];
    if (!build) return undefined;
    const built = build();
    cache.set(key, built);
    return built;
  },
};

/** Alle Schlüssel des eingebauten Pakets (für Tests und die Übersicht). */
export const CODE_FIGURE_KEYS: readonly string[] = Object.keys(BUILDERS);
