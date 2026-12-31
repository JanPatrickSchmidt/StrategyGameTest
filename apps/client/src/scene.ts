/**
 * Babylon.js-Szene (C2a): 3D-Brett mit allen Arenen der Partie als Hexfelder. Die Aufteilung kommt aus
 * `boardLayout.ts` (reine Geometrie, getestet); hier wird sie nur gezeichnet.
 *
 * - Mittelarena in der Mitte, je aktive Front-Paarung eine Frontarena an der Kante zwischen zwei Sitzen.
 * - Felder der Zonen in einer gedämpften Mischung aus Stein und Spielerfarbe, freie Felder in Stein,
 *   dunkle Hex-Kanten darunter. Hält ein Spieler die Mitte, nehmen die freien Felder der Mitte seine Farbe an.
 *   Seit G3b Felder mit Fase und abgenutzter Stein-Textur, Boden mit Erd-Textur (`boardSurfaces.ts`).
 * - An jeder Sitz-Ecke eine Säule (Höhe = Leben), daneben die Reserve-Plätze und eine Beschriftung. Seit G3c ist
 *   die Säule ein Stein-Obelisk mit Farbband und Spitze in Spielerfarbe (grau = ausgeschieden), die Reserve-Plätze
 *   sind Steinplatten.
 * - Umgebung (G3c, `boardSurroundings.ts`): Gelände mit unregelmäßigem Rand und Abbruch statt runder Scheibe,
 *   Felsgruppen, Geröll und Ascheflächen um die Arenen (nie auf Feldern, Säulen, Reserve oder Schildern), leichter
 *   Dunst in Hintergrundfarbe nur auf der Umgebung, der mit der Kamera wandert, sodass das Brett immer klar bleibt.
 * - Kamera schräg von oben aus der Ecke des Betrachters.
 *
 * - Einheiten (C2b, seit G2a als Low-Poly-Figuren je Einheit aus `figurePack.ts`, gebaut von `figureMesh.ts`) auf
 *   ihren Feldern bzw. Reserve-Plätzen, Blick zur Brettmitte, Spielerfarbe als Akzent und am Sockel, Sternstufen
 *   größer mit Silber-/Goldring, Anführer auf Goldsockel; verwundete Einheiten grau gedämpft und geneigt. Nach jeder Runde werden die Figuren abgeglichen:
 *   neue entstehen, verschwundene werden entfernt, bewegte versetzt.
 *
 * - Lebens- und Sternanzeige (C2c): über jeder Figur ein kleines Schild mit Sternen (Anführer: Stufe) und
 *   Lebenspunkten (`unitBadgeText`), immer zur Kamera gedreht und über dem Brett gezeichnet, damit es nicht
 *   von Figuren verdeckt wird; an jeder Sitz-Ecke Name und Lebenspunkte des Spielers (`seatLabelText`).
 * - Bedienung (C3b): `setMarkers` hebt freie Zielorte als leuchtende Felder hervor und markiert die gewählte
 *   Einheit mit einem Ring. Klick auf eine Figur oder ein Feld und Ziehen einer eigenen Figur werden über
 *   `BoardInputHandlers` gemeldet; welcher eigene Ort getroffen wurde, bestimmt `nearestLocation`. Während eine
 *   Figur gezogen wird, dreht sich die Kamera nicht.
 * - Kampfwiedergabe (C4c1): `playReplay` spielt die Kämpfe einer Runde aus einem `ReplayPlayer` ab. Solange sie
 *   läuft, zeigt das Brett nur die Kämpfer aus `roundFighters` (laufender Kampf weich animiert, Gestorbene blenden
 *   aus, gespielte Kämpfe im Endbild, kommende in der Startaufstellung) mit Lebenspunkten und Schild; die Kamera
 *   gleitet zur laufenden Arena. Neue Sichten aus `update` werden bis zum Ende der Wiedergabe zurückgehalten, damit
 *   Brett, Säulen und Arenen zur Runde passen, die gerade abgespielt wird.
 * - Wirkungen (C4c2a) aus `combatEffects`: Ausfallschritt der Nahkämpfer, Geschosse der Fernkämpfer, Strahl und
 *   Ring bei Fähigkeiten, Ringe bei Beschwörung und Schild, aufsteigende Zahlen für Schaden (Schild-Anteil eigens),
 *   Heilung, Schild, Buffs, Schlüsselwörter, Betäubung und Verwundung.
 * - Ganze Runde (C4c2b): `playReplay` bekommt einen `RoundReplayPlayer`; was zu sehen ist, liefert `roundFrame`
 *   (Vorkampf-Gruppen auf der Startaufstellung, Kämpfe, Nachkampf-Gruppen auf dem Endbild). Ring am Wirker
 *   (Anführer-Figur oder Säule), Strahl zu den Zielen, Zahlen; Einheiten ohne Kampf zeigt die Brett-Figur, die beim
 *   Besiegen ausblendet; Durchbruch fliegt zur Säule des Verlierers, die dann auf das neue Leben schrumpft.
 * Farbwelt nach `docs/stil/visuelle-richtung.md`: gedeckter Untergrund, dunkle Hex-Linien, gedämpfte
 * Spielerfarben, warmes Hauptlicht mit kühlem Gegenlicht.
 * - Licht und Schatten (G3a) aus `boardLighting.ts`: Dämmerung, warmes Hauptlicht schräg von der Seite der Kamera mit
 *   weichen Schatten (PCF) von Figuren und Säulen auf Felder und Boden, kühles Gegenlicht von gegenüber, schwaches
 *   Himmelslicht; Schilder und Wirkungen werfen keine Schatten.
 * - Funken (G4a) aus `combatParticles.ts`: Treffer im Kampf sprühen Funken, gezeichnet mit einem Mesh und Thin
 *   Instances (`combatParticleMeshes.ts`). G4b: im selben Mesh Hiebspuren, Glutgeschosse mit Schweif und Staub
 *   (`attackTrails.ts`, `effectParticles`). G4c: Strahl, Kugel und Ringe der Fähigkeiten, Beschwörungen und Schilde
 *   ersetzt durch Tintenschlieren, Schutzpunkte, Heil-Pünktchen und Tintenblüten im selben Mesh (`spellEffects.ts`).
 * - Tod (G4d): Sterbende Figuren der Wiedergabe sinken ein, sacken zusammen und kippen (`deathPose`), dazu Asche,
 *   Staub und Durchbruch-Glut im selben Teilchen-Mesh (`deathEffects.ts`).
 */
import {
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  Engine,
  HemisphericLight,
  type InstancedMesh,
  Matrix,
  Mesh,
  MeshBuilder,
  PointerEventTypes,
  type RawTexture,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import type { GameData, PlayerIndex, PlayerView, UnitId, UnitLocation } from "@game/engine";
import type { RoundReplayPlayer } from "./effectReplay";
import { fighterBadgeText } from "./replayAnimation";
import { type CombatEffects, effectParticles, type EffectTone } from "./replayEffects";
import { EVOLUTION_LIFT, EVOLUTION_PULSE_SCALE, roundFrame } from "./roundAnimation";
import {
  type BoardLayout,
  buildBoardLayout,
  frontPairsFor,
  type LayoutConfig,
  locationPosition,
  seatAngle,
  seatPillarPosition,
  type WorldPoint,
} from "./boardLayout";
import { nearestLocation } from "./boardInput";
import { arenaBounds, type FrameView, fitSphere, labelScale, ownArenasFraming, shiftForOcclusion } from "./boardFraming";
import { type CameraGoal, glideCamera } from "./cameraGlide";
import type { ViewMode } from "./viewToggle";
import { playerName, seatLabelText } from "./stateText";
import { type FigureShape, figureSourceKey, modelKeyForShape, unitBadgeText, unitFigures } from "./unitFigures";
import { facingAngle, type FigureEvolution, figureHeight, sameEvolution, type FigurePack, figureVariant, resolveFigureModel } from "./figureModel";
import { buildFigureMesh } from "./figureMesh";
import { CODE_FIGURE_PACK } from "./figurePack";

import { playerColorHex } from "./playerColors";
import { boardLighting, type Rgb, type Vec3 } from "./boardLighting";
import type { ShadowRefreshMode } from "./shadowRefresh";
import { attachShadowRefresh } from "./shadowRefreshMeshes";
import { createParticleRenderer } from "./combatParticleMeshes";
import { deathPose } from "./deathEffects";
import {
  centerFreeColor,
  earthTexture,
  EDGE as SURFACE_EDGE,
  GROUND_TINT,
  STONE as SURFACE_STONE,
  stoneTexture,
  TILE_HEIGHT,
  tileTurn,
  zoneColor,
} from "./boardSurfaces";
import { createBevelledTile, textureFromImage } from "./boardSurfaceMeshes";
import { badgeFontPx, badgeFullFontPx, effectTextWiden } from "./effectTextSize";
import {
  ASH_COLOR,
  groundOutline,
  hazeRange,
  OBELISK_STONE,
  RESERVE_PLATE_SCALE,
  RESERVE_STONE,
  ROCK_TONES,
  SEAT_LABEL_Y,
  surroundingDebris,
} from "./boardSurroundings";
import {
  createCliffMesh,
  createGroundMesh,
  createObelisk,
  createRockSource,
  type ObeliskMeshes,
  placeDebris,
} from "./boardSurroundingMeshes";

/** Gedämpfte, klar unterscheidbare Spielerfarben (Platz 1–4); seit G1c in `playerColors.ts`. */
export { PLAYER_COLORS } from "./playerColors";

// G3b: Farben, Form und Texturen der Felder und des Bodens aus `boardSurfaces.ts`.
const STONE = toColor3(SURFACE_STONE);
const EDGE = toColor3(SURFACE_EDGE);
const GREY = new Color3(0.3, 0.3, 0.3);

/**
 * G3d: Ansicht beim Planen: `own` = eigene zwei Fronten, Mitte und Reserve füllen das Brett (Start), `overview` =
 * ganzes Brett.
 */
export type BoardViewMode = ViewMode;

export interface BoardScene {
  update(view: PlayerView): void;
  /** G3d: Ansicht beim Planen wechseln; die Kamera gleitet dorthin (auch zurück in die eigene Ecke, falls gedreht). */
  setViewMode(mode: BoardViewMode): void;
  /** G3d: gewählte Ansicht beim Planen. */
  viewMode(): BoardViewMode;
  /** C3b: freie Zielorte des Betrachters hervorheben und die gewählte Einheit markieren. */
  setMarkers(targets: readonly UnitLocation[], selectedUnit: UnitId | null): void;
  /**
   * C4c1/C4c2b: spielt die Runde aus `player` ab (die Zeit treibt die Szene voran). `onProgress` wird in jedem Bild
   * gerufen, zuletzt mit `finished = true`. Eine laufende Wiedergabe wird vorher beendet.
   */
  playReplay(player: RoundReplayPlayer, onProgress: (finished: boolean) => void): void;
  /** C4c1: beendet die Wiedergabe sofort und zeigt die zurückgehaltene Sicht. */
  stopReplay(): void;
  /** G3e: Zähler für die Bildraten-Messung (gezeichnete Bilder, davon mit neu gezeichneter Schattenkarte). */
  renderStats(): { frames: number; shadowRenders: number };
  /**
   * G4e: was die Wiedergabe gerade zeichnet (Teilchen, schwebende Texte, Figuren der Wiedergabe) – für die Prüfung
   * „keine Reste nach dem Überspringen“ (`tools/screenshots/ueberspringen.mjs`).
   */
  effectStats(): { particles: number; texts: number; replayFigures: number; replaying: boolean };
  dispose(): void;
}

/** C3b: Eingaben auf dem Brett. Orte sind immer Orte des Betrachters (`null` = kein eigener Ort getroffen). */
export interface BoardInputHandlers {
  canDrag(unitId: UnitId): boolean;
  onUnitClick(unitId: UnitId): void;
  onLocationClick(location: UnitLocation | null): void;
  onUnitDrop(unitId: UnitId, location: UnitLocation | null): void;
}

/** Ab so vielen Bildpunkten Bewegung gilt ein Druck als Ziehen statt Klick. */
const DRAG_THRESHOLD_PX = 6;
const ACCENT = Color3.FromHexString("#e0b04a");

export interface BoardSceneOptions {
  /** Spieldaten (für die Form der Einheiten nach Kartenwerten). */
  data: GameData;
  layout: Omit<LayoutConfig, "hexSize">;
  startLife: number;
  players: number;
  /** Sitz des Betrachters; die Kamera schaut aus seiner Ecke. */
  viewer: PlayerIndex;
  /** C3b: Bedienung auf dem Brett (ohne = nur Anzeige). */
  input?: BoardInputHandlers;
  /** G1g2: wie viele CSS-Bildpunkte am unteren Rand des Bretts während der Wiedergabe verdeckt sind (Leiste). */
  occludedBottomPx?: () => number;
  /** G3e: Schattenkarte nur nach Bewegung neu zeichnen (Standard) oder in jedem Bild (zum Vergleich). */
  shadowRefresh?: ShadowRefreshMode;
}

function playerColor(player: number): Color3 {
  return Color3.FromHexString(playerColorHex(player));
}

function toColor3(c: Rgb): Color3 {
  return new Color3(c.r, c.g, c.b);
}

function toVector3(v: Vec3): Vector3 {
  return new Vector3(v.x, v.y, v.z);
}

function material(scene: Scene, name: string, color: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.specularColor = new Color3(0.06, 0.06, 0.06);
  return m;
}

/** Schlichte, immer zur Kamera gedrehte Textfläche. */
function makeLabel(scene: Scene, name: string, text: string, color: string, width = 4): Mesh {
  const texture = new DynamicTexture(`${name}Tex`, { width: 512, height: 128 }, scene, true);
  texture.hasAlpha = true;
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = "rgba(20,18,16,0.72)";
  ctx.fillRect(0, 16, 512, 96);
  texture.drawText(text, null, 88, "600 64px system-ui, sans-serif", color, null, true, true);
  const mat = new StandardMaterial(`${name}Mat`, scene);
  mat.diffuseTexture = texture;
  mat.emissiveColor = new Color3(1, 1, 1);
  mat.disableLighting = true;
  mat.useAlphaFromDiffuseTexture = true;
  mat.backFaceCulling = false;
  const plane = MeshBuilder.CreatePlane(name, { width, height: width / 4 }, scene);
  plane.material = mat;
  plane.billboardMode = TransformNode.BILLBOARDMODE_ALL;
  return plane;
}

/** Schrift der Textschilde. */
function badgeFont(px: number): string {
  return `700 ${px}px system-ui, sans-serif`;
}

let measureContext: CanvasRenderingContext2D | null = null;

/** V3e: Breite eines Texts in der Schrift der Textschilde (in Bildpunkten), ohne Schild. */
function measureBadgeText(text: string, fontPx: number): number {
  measureContext ??= document.createElement("canvas").getContext("2d");
  if (!measureContext) return 0;
  measureContext.font = badgeFont(fontPx);
  return measureContext.measureText(text).width;
}

/** Textschild, dessen Text sich nach jeder Runde ändern kann (C2c). Zeichnet nur neu, wenn sich etwas ändert. */
interface TextBadge {
  mesh: Mesh;
  setText(text: string, textColor: string, background: string): void;
  dispose(): void;
}

function makeTextBadge(scene: Scene, name: string, width: number, pixelWidth: number, aspect = 4, bottomAnchored = false): TextBadge {
  const pixelHeight = Math.round(pixelWidth / aspect);
  const texture = new DynamicTexture(`${name}Tex`, { width: pixelWidth, height: pixelHeight }, scene, true);
  texture.hasAlpha = true;
  const mat = new StandardMaterial(`${name}Mat`, scene);
  mat.diffuseTexture = texture;
  mat.emissiveColor = new Color3(1, 1, 1);
  mat.disableLighting = true;
  mat.useAlphaFromDiffuseTexture = true;
  mat.backFaceCulling = false;
  const plane = MeshBuilder.CreatePlane(name, { width, height: width / aspect }, scene);
  if (bottomAnchored) {
    // G1g2: Ursprung an der Unterkante, damit ein vergrößertes Schild nach oben wächst und die Figur frei lässt.
    plane.position.y = width / aspect / 2;
    plane.bakeCurrentTransformIntoVertices();
  }
  plane.material = mat;
  plane.billboardMode = TransformNode.BILLBOARDMODE_ALL;
  plane.isPickable = false;
  let last = "";
  return {
    mesh: plane,
    setText(text: string, textColor: string, background: string): void {
      const key = `${text}|${textColor}|${background}`;
      if (key === last) return;
      last = key;
      const ctx = texture.getContext();
      ctx.clearRect(0, 0, pixelWidth, pixelHeight);
      ctx.fillStyle = background;
      ctx.fillRect(0, pixelHeight * 0.1, pixelWidth, pixelHeight * 0.8);
      // Schrift so groß wie möglich, aber verkleinert, falls der Text sonst nicht auf das Schild passt.
      ctx.font = badgeFont(badgeFullFontPx(pixelHeight));
      const fontPx = badgeFontPx(ctx.measureText(text).width, pixelWidth, pixelHeight);
      texture.drawText(text, null, Math.round(pixelHeight * 0.5 + fontPx * 0.36), badgeFont(fontPx), textColor, null, true, true);
    },
    dispose(): void {
      plane.dispose(false, true);
    },
  };
}

/** Grundbreite des Anzeigeschilds über einer Figur (C2c); Seitenverhältnis 3 : 1. */
const BADGE_WIDTH = 1.7;
const BADGE_ASPECT = 3;
/**
 * G1g2: Die Schilde wachsen so weit, dass sie auf dem Bildschirm mindestens `BADGE_MIN_PX` hoch sind (vorher etwa
 * 8 Bildpunkte in der Gesamtansicht), höchstens bis `BADGE_MAX_SCALE`, und schrumpfen beim Heranzoomen nicht unter
 * ihre Grundgröße.
 */
const BADGE_MIN_PX = 20;
const BADGE_MAX_SCALE = 3;
/** G1g2: Texte der Wiedergabe („−4“, „+1 XP“), Grundbreite und Seitenverhältnis wie in `drawEffects`. */
const EFFECT_TEXT_WIDTH = 2.2;
const EFFECT_TEXT_ASPECT = 3.5;
const EFFECT_TEXT_MIN_PX = 24;
const EFFECT_TEXT_MAX_SCALE = 3.4;
/** Texturbreite und -höhe eines Wiedergabe-Texts mit Grundbreite. */
const EFFECT_TEXT_PIXELS = 384;
const EFFECT_TEXT_PIXEL_HEIGHT = Math.round(EFFECT_TEXT_PIXELS / EFFECT_TEXT_ASPECT);
/** G1g2: Namensschilder der Arenen und Sitze (Breite 5,5, Seitenverhältnis 4 : 1). */
const PLATE_WIDTH = 5.5;
const PLATE_MIN_PX = 22;
const PLATE_MAX_SCALE = 1.6;
/** G1g2: so weit hebt sich die Mitte eines um `scale` vergrößerten Sitz-Schilds (Unterkante bleibt). */
function seatLabelRise(scale: number): number {
  return ((PLATE_WIDTH / 4) * (scale - 1)) / 2;
}

/** G2a: typische Schildhöhe je Einheitenart für aufsteigende Texte (Wirkungen kennen nur die Form). */
const EFFECT_ANCHOR_HEIGHT: Record<FigureShape, number> = { leader: 2.7, melee: 2.0, ranged: 2.1, token: 1.5 };
/** G2a: Abstand der Schild-Mitte (bei Grundgröße) über dem höchsten Punkt der Figur. */
const BADGE_GAP = 0.45;
/** G1g2: Schilde hängen an ihrer Unterkante; so weit liegt sie unter der Mitte bei Grundgröße. */
const BADGE_HALF_HEIGHT = BADGE_WIDTH / BADGE_ASPECT / 2;

/** Dunkler Hintergrund des Schilds mit einem Hauch Spielerfarbe, damit man den Besitzer auch am Schild erkennt. */
function badgeBackground(owner: number): string {
  const c = Color3.Lerp(new Color3(0.08, 0.07, 0.06), playerColor(owner), 0.45);
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},0.88)`;
}

/** Höhe der Figuren über dem Brett (Oberkante der Felder). */
const FIGURE_BASE = TILE_HEIGHT + 0.02;

/** G2a: Figuren-Pakete; vorne hat Vorrang (eigene Modell-Pakete kommen später davor). */
const FIGURE_PACKS: readonly FigurePack[] = [CODE_FIGURE_PACK];

/** G2a: was eine Mesh-Vorlage braucht. */
interface FigureSourceSpec {
  shape: FigureShape;
  modelKey: string;
  owner: PlayerIndex;
  wounded: boolean;
  stars: 1 | 2 | 3;
  /** V3b (E-8): Evolutionsform der Figur; fehlt = Grundform. */
  evolution?: FigureEvolution | undefined;
}

export function createBoardScene(canvas: HTMLCanvasElement, options: BoardSceneOptions): BoardScene {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
  const scene = new Scene(engine);
  const layoutConfig: LayoutConfig = { ...options.layout, hexSize: 1 };

  const camera = new ArcRotateCamera("camera", seatAngle(options.viewer), 0.95, 40, Vector3.Zero(), scene);
  camera.lowerRadiusLimit = 12;
  camera.upperRadiusLimit = 80;
  camera.lowerBetaLimit = 0.15;
  camera.upperBetaLimit = 1.35;
  camera.wheelPrecision = 8;
  camera.pinchPrecision = 20;
  camera.attachControl(canvas, true);

  // G3a: Dämmerungslicht aus `boardLighting.ts` – warmes Hauptlicht mit weichen Schatten von der Seite der Kamera,
  // kühles Gegenlicht von gegenüber, schwaches kühles Himmelslicht für die Grundhelligkeit im Schatten.
  const lighting = boardLighting(seatAngle(options.viewer));
  scene.clearColor = new Color4(lighting.clearColor.r, lighting.clearColor.g, lighting.clearColor.b, 1);
  const fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
  fill.intensity = lighting.fill.intensity;
  fill.diffuse = toColor3(lighting.fill.sky);
  fill.groundColor = toColor3(lighting.fill.ground);
  fill.specular = Color3.Black();
  const sun = new DirectionalLight("sun", toVector3(lighting.key.direction), scene);
  sun.intensity = lighting.key.intensity;
  sun.diffuse = toColor3(lighting.key.color);
  // Ursprung der Schattenkamera weit vor dem Brett in Lichtrichtung; die Grenzen rechnet Babylon aus den Werfern.
  sun.position = toVector3(lighting.key.direction).scale(-60);
  sun.autoCalcShadowZBounds = true;
  const rim = new DirectionalLight("rim", toVector3(lighting.rim.direction), scene);
  rim.intensity = lighting.rim.intensity;
  rim.diffuse = toColor3(lighting.rim.color);
  rim.specular = toColor3(lighting.rim.color).scale(0.5);

  const shadows = new ShadowGenerator(lighting.shadow.mapSize, sun);
  shadows.usePercentageCloserFiltering = true;
  shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
  shadows.darkness = lighting.shadow.darkness;
  shadows.bias = lighting.shadow.bias;
  shadows.normalBias = lighting.shadow.normalBias;
  shadows.transparencyShadow = false;
  // Schatten werfen nur Figuren und Säulen (markiert mit `castsShadow`); Schilder, Felder und Wirkungen nicht.
  const shadowMap = shadows.getShadowMap();
  const castsShadow = (mesh: AbstractMesh): boolean => (mesh.metadata as { castsShadow?: boolean } | null)?.castsShadow === true;
  if (shadowMap) shadowMap.renderListPredicate = castsShadow;

  // G3c: Dunst am Rand – nur Materialien der Umgebung (`hazed`) bekommen ihn; alle anderen (Felder, Figuren,
  // Säulen, Schilder, Wirkungen) bleiben klar. Neue Materialien sind daher zunächst ohne Dunst.
  const hazed = new Set<StandardMaterial>();
  scene.onNewMaterialAddedObservable.add((m) => {
    m.fogEnabled = false;
  });
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = new Color3(lighting.clearColor.r, lighting.clearColor.g, lighting.clearColor.b);
  function hazedMaterial(name: string, color: Color3, texture: RawTexture | null): StandardMaterial {
    const m = material(scene, name, color);
    if (texture) m.diffuseTexture = texture;
    m.specularColor = new Color3(0.02, 0.02, 0.02);
    m.fogEnabled = true;
    hazed.add(m);
    return m;
  }

  // G3b: erdiger Boden aus einer erzeugten, kachelbaren Textur. G3c: Gelände mit unregelmäßigem Rand und Abbruch
  // statt runder Scheibe (`buildBoard` baut es nach der Brettgröße).
  const earthTex = textureFromImage(scene, "earthTex", earthTexture(), true);
  const groundMat = hazedMaterial("groundMat", toColor3(GROUND_TINT), earthTex);
  groundMat.backFaceCulling = false;
  const cliffMat = hazedMaterial("cliffMat", toColor3(GROUND_TINT).scale(0.55), earthTex);
  cliffMat.backFaceCulling = false;
  const rockMats = ROCK_TONES.map((tone, i) => hazedMaterial(`rockMat${i}`, toColor3(tone), null));
  const ashMat = hazedMaterial("ashMat", toColor3(ASH_COLOR), null);
  ashMat.backFaceCulling = false;
  /** Gelände, Abbruch und Vorlagen der Umgebung; beim Neuaufbau des Bretts ersetzt. */
  const terrain: Mesh[] = [];

  // G3b: abgenutzter Stein (farblose Textur) auf allen Feldern; die Farbe der Zone kommt aus dem Material.
  const stoneTex = textureFromImage(scene, "stoneTex", stoneTexture(), false);
  function tileMaterial(name: string, color: Color3): StandardMaterial {
    const m = material(scene, name, color);
    m.diffuseTexture = stoneTex;
    return m;
  }
  const stoneMat = tileMaterial("stoneMat", STONE);
  const edgeMat = material(scene, "edgeMat", EDGE);
  const zoneMats = Array.from({ length: options.players }, (_, p) => tileMaterial(`zone${p}Mat`, toColor3(zoneColor(p))));
  const centerFreeMat = tileMaterial("centerFreeMat", STONE.clone());
  // G3c: Reserve-Plätze als Steinplatten (Hexplatte wie ein Feld, dunklerer Stein).
  const reserveMat = tileMaterial("reserveMat", toColor3(RESERVE_STONE));
  // G3c: Obelisken aus hellerem Stein; das Farbband trägt die Spielerfarbe.
  const obeliskMat = tileMaterial("obeliskMat", toColor3(OBELISK_STONE));

  // Vorlagen für Instanzen: spitz oben in der Arena-Ebene (Ecke auf +x). G3b: Feld mit Fase statt glatter Scheibe.
  const tile = createBevelledTile(scene, "tile");
  tile.isVisible = false;
  tile.receiveShadows = true;
  const edgeTile = MeshBuilder.CreateCylinder("edgeTile", { diameter: 2, height: TILE_HEIGHT * 0.6, tessellation: 6 }, scene);
  edgeTile.material = edgeMat;
  edgeTile.isVisible = false;
  edgeTile.receiveShadows = true;
  const tileSources = new Map<StandardMaterial, Mesh>();
  function tileSource(mat: StandardMaterial): Mesh {
    let source = tileSources.get(mat);
    if (!source) {
      source = tile.clone(`tile-${mat.name}`);
      source.material = mat;
      source.isVisible = false;
      source.receiveShadows = true;
      tileSources.set(mat, source);
    }
    return source;
  }

  // Figuren: eine unsichtbare Vorlage je Figur, Sternstufe, Besitzer und Verwundung, jede Einheit eine Instanz davon.
  const figureSources = new Map<string, { mesh: Mesh; height: number }>();
  function figureSource(figure: FigureSourceSpec): { mesh: Mesh; height: number } {
    const key = figureSourceKey(figure);
    let source = figureSources.get(key);
    if (!source) {
      const model = figureVariant(resolveFigureModel(FIGURE_PACKS, figure.modelKey, figure.shape), { stars: figure.stars, leader: figure.shape === "leader", evolution: figure.evolution });
      const mesh = buildFigureMesh(scene, `figure-${key}`, model, { accent: playerColorHex(figure.owner), wounded: figure.wounded });
      mesh.renderOutline = true;
      mesh.outlineColor = EDGE;
      mesh.outlineWidth = 0.02;
      mesh.isVisible = false;
      mesh.receiveShadows = true;
      source = { mesh, height: figureHeight(model) };
      figureSources.set(key, source);
    }
    return source;
  }
  /** G2a: Höhe der Schild-Mitte (Grundgröße) über dem Fuß. */
  function badgeHeight(figure: FigureSourceSpec): number {
    return figureSource(figure).height + BADGE_GAP;
  }

  /** Brett-Figur einer Einheit; V3c: mit allem, was eine Wiedergabe-Figur derselben Einheit in neuer Form braucht. */
  interface BoardFigure {
    mesh: InstancedMesh;
    key: string;
    badge: TextBadge;
    stars: 1 | 2 | 3;
    evolution?: FigureEvolution | undefined;
    shape: FigureShape;
    modelKey: string;
    owner: PlayerIndex;
    wounded: boolean;
    badgeText: string;
  }
  const figures = new Map<UnitId, BoardFigure>();

  function updateFigures(view: PlayerView, built: BoardLayout): void {
    const current = unitFigures(options.data, view, built);
    const seen = new Set<UnitId>();
    for (const figure of current) {
      seen.add(figure.unitId);
      const key = figureSourceKey(figure);
      let entry = figures.get(figure.unitId);
      if (entry && entry.key !== key) {
        entry.mesh.dispose();
        entry.badge.dispose();
        entry = undefined;
      }
      if (!entry) {
        const badge = makeTextBadge(scene, `badge${figure.unitId}`, BADGE_WIDTH, 256, BADGE_ASPECT, true);
        // Eigene Zeichengruppe: Schilde liegen immer über Brett und Figuren und bleiben lesbar.
        badge.mesh.renderingGroupId = 1;
        const instance = figureSource(figure).mesh.createInstance(`unit${figure.unitId}`);
        instance.metadata = { unitId: figure.unitId, castsShadow: true };
        entry = {
          mesh: instance,
          key,
          badge,
          stars: figure.stars,
          evolution: figure.evolution,
          shape: figure.shape,
          modelKey: figure.modelKey,
          owner: figure.owner,
          wounded: figure.wounded,
          badgeText: "",
        };
        figures.set(figure.unitId, entry);
      }
      entry.badgeText = unitBadgeText(figure);
      entry.badge.setText(entry.badgeText, figure.wounded ? "#c9c2b6" : "#fbf3e2", badgeBackground(figure.owner));
      entry.badge.mesh.position.set(figure.position.x, FIGURE_BASE + badgeHeight(figure) - BADGE_HALF_HEIGHT, figure.position.z);
      const mesh = entry.mesh;
      mesh.position.set(figure.position.x, FIGURE_BASE, figure.position.z);
      // Verwundete liegen leicht schräg, damit man sie auch ohne Farbe erkennt.
      mesh.rotation.z = figure.wounded ? 0.45 : 0;
      // G2a: Figuren schauen zur Brettmitte.
      mesh.rotation.y = facingAngle(seatAngle(figure.owner));
    }
    for (const [id, entry] of figures) {
      if (seen.has(id)) continue;
      entry.mesh.dispose();
      entry.badge.dispose();
      figures.delete(id);
    }
  }

  let boardRoot: TransformNode | null = null;
  let boardKey = "";
  let layout: BoardLayout | null = null;
  const pillars: { obelisk: ObeliskMeshes; material: StandardMaterial }[] = [];
  /** C2c: Beschriftung je Sitz mit Name und Lebenspunkten, wird in `update` neu beschrieben. */
  const seatLabels = new Map<number, TextBadge>();
  /** G1g2: Namensschilder der Arenen mit ihrer Grundhöhe (wachsen mit der Entfernung nach oben). */
  const plates: { mesh: Mesh; baseY: number }[] = [];
  /** Meshes mit eigenem Material oder eigener Textur, die beim Neuaufbau samt Material entsorgt werden. */
  const ownedMeshes: Mesh[] = [];
  /** G3c: eigene Materialien (Farbbänder der Obelisken), deren Meshes mit dem Brett entsorgt werden. */
  const ownedMaterials: StandardMaterial[] = [];

  function buildBoard(view: PlayerView): void {
    // Gemeinsame Materialien der Felder bleiben erhalten; nur Beschriftungen und Säulen haben eigene.
    for (const own of ownedMeshes) own.dispose(false, true);
    ownedMeshes.length = 0;
    for (const m of ownedMaterials) m.dispose();
    ownedMaterials.length = 0;
    for (const t of terrain) t.dispose();
    terrain.length = 0;
    for (const label of seatLabels.values()) label.dispose();
    seatLabels.clear();
    plates.length = 0;
    boardRoot?.dispose(false, false);
    pillars.length = 0;
    const root = new TransformNode("board", scene);
    boardRoot = root;
    const pairs = frontPairsFor(view.players.map((p) => p.eliminated));
    const built = buildBoardLayout(layoutConfig, pairs, options.players);
    layout = built;
    buildSurroundings(built);

    let n = 0;
    for (const arena of built.arenas) {
      const rotationY = Math.PI / 6 - arena.rotation;
      for (const cell of arena.cells) {
        const mat =
          cell.owner === null ? (arena.kind === "center" ? centerFreeMat : stoneMat) : (zoneMats[cell.owner] ?? stoneMat);
        const t = tileSource(mat).createInstance(`cell${n}`);
        t.parent = root;
        t.position.set(cell.position.x, TILE_HEIGHT / 2 + 0.02, cell.position.z);
        // G3b: dieselbe Textur je Feld in Sechstel-Schritten gedreht, damit nicht jedes Feld gleich aussieht.
        t.rotation.y = rotationY + (tileTurn(n) * Math.PI) / 3;
        const e = edgeTile.createInstance(`edge${n}`);
        e.parent = root;
        e.position.set(cell.position.x, TILE_HEIGHT * 0.3, cell.position.z);
        e.rotation.y = rotationY;
        n++;
      }
      const label =
        arena.kind === "center"
          ? "Mitte"
          : `${playerName(arena.pair!.first, view.viewer)} – ${playerName(arena.pair!.second, view.viewer)}`;
      const outward = arena.kind === "center" ? 0 : 6.2;
      const plate = makeLabel(scene, `label-${arena.id}`, label, "#ece6dc", PLATE_WIDTH);
      plate.parent = root;
      ownedMeshes.push(plate);
      plate.position.set(
        arena.center.x + Math.cos(arena.rotation) * outward,
        arena.kind === "center" ? 2.2 : 1.4,
        arena.center.z + Math.sin(arena.rotation) * outward,
      );
      plates.push({ mesh: plate, baseY: plate.position.y });
    }

    for (let p = 0; p < options.players; p++) {
      const corner = built.seatCorners[p];
      if (!corner) continue;
      // G3c: Lebens-Säule als Stein-Obelisk mit Farbband in Spielerfarbe (Höhe = Leben, Band grau = ausgeschieden).
      const mat = material(scene, `player${p}Mat`, playerColor(p));
      const obelisk = createObelisk(scene, `player${p}`, obeliskMat, mat, Math.PI / 4 - seatAngle(p));
      obelisk.root.parent = root;
      const pillarAt = seatPillarPosition(built, p) ?? corner;
      obelisk.root.position.set(pillarAt.x, 0, pillarAt.z);
      for (const part of obelisk.parts) {
        part.metadata = { castsShadow: true };
        part.receiveShadows = true;
      }
      obelisk.setLife(options.startLife, options.startLife);
      pillars.push({ obelisk, material: mat });
      // Die Teile hängen am Brett (`root`) und gehen mit ihm; Stein-Material und Textur sind gemeinsam und bleiben.
      ownedMaterials.push(mat);
      for (let slot = 0; slot < options.layout.reserveSlots; slot++) {
        const pos = locationPosition(built, p as PlayerIndex, { zone: "reserve", slot });
        if (!pos) continue;
        const r = tileSource(reserveMat).createInstance(`reserve${p}-${slot}`);
        r.parent = root;
        r.scaling.set(RESERVE_PLATE_SCALE, 1, RESERVE_PLATE_SCALE);
        r.position.set(pos.x, TILE_HEIGHT / 2 + 0.02, pos.z);
        r.rotation.y = Math.PI / 6 - seatAngle(p) + (tileTurn(slot + 7 * p) * Math.PI) / 3;
      }
      const label = makeTextBadge(scene, `seat${p}`, PLATE_WIDTH, 512);
      label.mesh.parent = root;
      label.mesh.position.set(pillarAt.x, SEAT_LABEL_Y, pillarAt.z);
      seatLabels.set(p, label);
    }
    // G3d: beim ersten Aufbau steht die Kamera sofort in der gewählten Ansicht, später (Ausscheiden) gleitet sie hin.
    if (firstBuild) {
      firstBuild = false;
      jumpCamera(planningGoal());
    } else if (!replay) cameraGoal = planningGoal();
  }

  /** G3c: Gelände mit Rand und Abbruch, Felsen, Geröll und Ascheflächen um die Arenen (`boardSurroundings.ts`). */
  function buildSurroundings(built: BoardLayout): void {
    boardRadius = built.radius;
    const outline = groundOutline(built.radius);
    const ground = createGroundMesh(scene, "ground", outline);
    ground.material = groundMat;
    ground.receiveShadows = true;
    ground.isPickable = false;
    const cliff = createCliffMesh(scene, "cliff", outline);
    cliff.material = cliffMat;
    cliff.isPickable = false;
    terrain.push(ground, cliff);
    const sources = new Map<string, Mesh>();
    const sourceFor = (kind: "rock" | "ash", shape: number, tone: number): Mesh => {
      const key = `${kind}-${shape}-${tone}`;
      let source = sources.get(key);
      if (!source) {
        if (kind === "ash") {
          source = MeshBuilder.CreateDisc(key, { radius: 1, tessellation: 9 }, scene);
          source.material = ashMat;
        } else {
          source = createRockSource(scene, key, shape);
          source.material = rockMats[tone] ?? rockMats[0]!;
        }
        source.isVisible = false;
        source.isPickable = false;
        source.receiveShadows = true;
        sources.set(key, source);
        terrain.push(source);
      }
      return source;
    };
    for (const [i, piece] of surroundingDebris(built, outline).entries()) {
      const instance = sourceFor(piece.kind === "ash" ? "ash" : "rock", piece.shape, piece.tone).createInstance(`debris${i}`);
      instance.isPickable = false;
      placeDebris(instance, piece);
    }
  }

  /** G3c: Dunst folgt der Kamera, damit das Brett aus jeder Entfernung klar bleibt und nur der Rand verschwimmt. */
  let boardRadius = 0;
  scene.onBeforeRenderObservable.add(() => {
    if (boardRadius <= 0) return;
    const range = hazeRange(camera.position.length(), boardRadius);
    scene.fogStart = range.start;
    scene.fogEnd = range.end;
  });

  // C4c1: Kampfwiedergabe. Eigene Figuren (Klone statt Instanzen, damit jede einzeln ausblenden kann).
  interface Replay {
    player: RoundReplayPlayer;
    onProgress: (finished: boolean) => void;
    /** Zurückgehaltene Sicht aus `update`, die nach der Wiedergabe gezeigt wird. */
    pendingView: PlayerView | null;
    focusIndex: number | null;
  }
  let replay: Replay | null = null;
  const replayFigures = new Map<string, { mesh: Mesh; badge: TextBadge; shapeKey: string; badgeHeight: number }>();
  /** Ziel, zu dem die Kamera weich gleitet (danach bleibt sie frei bedienbar). */
  let cameraGoal: CameraGoal | null = null;
  /** Blickwinkel während eines Kampfs: steiler als die Gesamtansicht, damit Nachbararenen nicht ins Bild ragen. */
  const FOCUS_BETA = 0.7;
  /** Größter Zeitschritt je Bild, damit nach einem verdeckten Tab nicht ganze Kämpfe übersprungen werden. */
  const MAX_FRAME_MS = 100;

  function setBoardFiguresVisible(visible: boolean): void {
    for (const entry of figures.values()) {
      entry.mesh.isVisible = visible;
      entry.mesh.isPickable = visible;
      // Brett-Figuren sind Instanzen: `visibility` wirkt dort nicht (C4d), ausgeblendet wird über die Größe.
      entry.mesh.scaling.setAll(1);
      entry.badge.mesh.isVisible = visible;
      entry.badge.mesh.visibility = 1;
    }
    for (const m of markers) m.isVisible = visible;
    if (!visible) selectionRing.isVisible = false;
  }

  function clearReplayFigures(): void {
    for (const entry of replayFigures.values()) {
      entry.mesh.dispose(false, false);
      entry.badge.dispose();
    }
    replayFigures.clear();
  }

  /** G3d: gewählte Ansicht beim Planen und ob das Brett noch nie aufgebaut wurde. */
  let viewMode: BoardViewMode = "own";
  let firstBuild = true;
  /** G3d: ob die Spielerin die Kamera seit dem letzten Umschalten bzw. der letzten Wiedergabe selbst bewegt hat. */
  let userMovedCamera = false;

  /** G3d: Plätze der eigenen Reserve (gehören zur Ansicht „Eigene Arenen“, damit Ziehen von dort möglich bleibt). */
  function ownReserve(built: BoardLayout): WorldPoint[] {
    const slots: WorldPoint[] = [];
    for (let slot = 0; slot < options.layout.reserveSlots; slot++) {
      const pos = locationPosition(built, options.viewer, { zone: "reserve", slot });
      if (pos) slots.push(pos);
    }
    return slots;
  }

  /** G3d: Kameraziel der gewählten Ansicht beim Planen, mit dem Blickwinkel aus der eigenen Ecke. */
  function planningGoal(): CameraGoal {
    const alpha = seatAngle(options.viewer);
    if (viewMode === "overview" || !layout) return { ...overview(), alpha };
    const view = frameView();
    const framing = ownArenasFraming(layout, options.viewer, alpha, ownReserve(layout), view);
    return {
      target: new Vector3(framing.target.x, framing.target.y, framing.target.z),
      radius: framing.radius,
      beta: framing.beta,
      screenOffsetY: 0,
      alpha,
    };
  }

  /** G3d: Kamera ohne Fahrt auf ein Ziel setzen (Start der Partie). */
  function jumpCamera(goal: CameraGoal): void {
    glideCamera(camera, goal, Number.POSITIVE_INFINITY);
    cameraGoal = null;
  }

  function overview(): CameraGoal {
    // G1g2: während der Wiedergabe über der Leiste (ohne Leiste bleibt alles wie bisher).
    const framing = shiftForOcclusion((layout?.radius ?? 20) * 1.75, frameView());
    return { target: Vector3.Zero(), radius: framing.radius, beta: 0.95, screenOffsetY: framing.screenOffsetY };
  }

  /** G1g2: was die Kamera gerade sieht (Blickwinkel, Größe des Bretts, verdeckter Rand während der Wiedergabe). */
  function frameView(): FrameView {
    const heightPx = canvas.clientHeight || engine.getRenderHeight();
    const widthPx = canvas.clientWidth || engine.getRenderWidth();
    return {
      fovY: camera.fov,
      aspect: heightPx > 0 ? widthPx / heightPx : 1,
      heightPx,
      occludedBottomPx: replay ? (options.occludedBottomPx?.() ?? 0) : 0,
    };
  }

  /** G1g2: Kameraziel für eine Arena – ganz im Bild und mittig über der Wiedergabe-Leiste. */
  function arenaGoal(arenaId: string): CameraGoal | null {
    if (!layout) return null;
    const bounds = arenaBounds(layout, arenaId);
    if (!bounds) return null;
    const framing = fitSphere(bounds.radius, frameView());
    return {
      target: new Vector3(bounds.center.x, bounds.height, bounds.center.z),
      radius: framing.radius,
      beta: FOCUS_BETA,
      screenOffsetY: framing.screenOffsetY,
    };
  }

  /** G1g2: Arena, auf die die Kamera gerade schaut (dann sind Namensschilder der übrigen Arenen und Sitze aus). */
  let focusedArena: string | null = null;

  /** G1g2: Größe der Beschriftungen nach Kameraabstand und Bretthöhe; Schilder fremder Orte beim Heranfahren aus. */
  /** G1g2: Abstand der Kamera zu einem Punkt des Bretts (Beschriftungen hängen am Brett im Ursprung). */
  function distanceTo(x: number, y: number, z: number): number {
    const c = camera.position;
    return Math.hypot(c.x - x, c.y - y, c.z - z);
  }

  /**
   * G1g2: Größe jeder Beschriftung nach ihrem eigenen Abstand zur Kamera und der Bretthöhe (nahe und ferne Schilder
   * erscheinen etwa gleich groß); Schilder der Arenen und Sitze beim Heranfahren an eine Arena aus.
   */
  function scaleLabels(): void {
    const view = frameView();
    const badgeHeight = BADGE_WIDTH / BADGE_ASPECT;
    for (const entry of [...figures.values(), ...replayFigures.values()]) {
      const m = entry.badge.mesh;
      m.scaling.setAll(labelScale(distanceTo(m.position.x, m.position.y, m.position.z), view, badgeHeight, BADGE_MIN_PX, BADGE_MAX_SCALE));
    }
    // G3d: In der Ansicht „Eigene Arenen“ beim Planen sind Arena- und Sitz-Schilder aus: sie stünden am Bildrand
    // abgeschnitten bzw. das eigene Sitz-Schild genau vor der Reserve. Leben und Fronten stehen in der Spielerleiste.
    const showPlates = focusedArena === null && (replay !== null || viewMode === "overview");
    for (const p of plates) {
      const scale = labelScale(distanceTo(p.mesh.position.x, p.baseY, p.mesh.position.z), view, PLATE_WIDTH / 4, PLATE_MIN_PX, PLATE_MAX_SCALE);
      p.mesh.scaling.setAll(scale);
      p.mesh.position.y = p.baseY + ((PLATE_WIDTH / 4) * (scale - 1)) / 2;
      p.mesh.isVisible = showPlates;
    }
    for (const label of seatLabels.values()) {
      const scale = seatLabelScale(label.mesh.position.x, label.mesh.position.z, view);
      label.mesh.scaling.setAll(scale);
      // Unterkante bleibt, das Schild wächst nach oben (Texte an der Säule rücken in `drawEffects` mit).
      label.mesh.position.y = SEAT_LABEL_Y + seatLabelRise(scale);
      label.mesh.isVisible = showPlates;
    }
  }

  function seatLabelScale(x: number, z: number, view: FrameView): number {
    return labelScale(distanceTo(x, SEAT_LABEL_Y, z), view, PLATE_WIDTH / 4, PLATE_MIN_PX, PLATE_MAX_SCALE);
  }

  function drawReplay(active: Replay): void {
    if (!layout) return;
    const position = active.player.position();
    const frame = roundFrame(layout, active.player.segments, { ...position, clock: active.player.clock() }, (unit) => {
      const entry = figures.get(unit);
      return entry ? { x: entry.mesh.position.x, z: entry.mesh.position.z } : null;
    }, active.player.placements);
    const fighters = frame.fighters;
    const effects = frame.effects;
    // C4c2b: Einheiten ohne Kampf (z. B. vor dem Kampf besiegt) als Brett-Figur, ausblendend.
    setBoardFiguresVisible(false);
    /** V3c: Brett-Figuren, die gerade ihre Form wechseln; sie stehen als Wiedergabe-Figur in der neuen Form da. */
    const evolvingBoardUnits: { unit: UnitId; opacity: number; entry: BoardFigure; evolution: FigureEvolution | undefined }[] = [];
    for (const b of frame.boardUnits) {
      const entry = figures.get(b.unit);
      if (!entry) continue;
      const evolution = frame.evolutions.get(b.unit) ?? entry.evolution;
      if (frame.evolutionPulse.has(b.unit) || !sameEvolution(evolution, entry.evolution)) {
        evolvingBoardUnits.push({ unit: b.unit, opacity: b.opacity, entry, evolution });
        continue;
      }
      entry.mesh.isVisible = true;
      entry.mesh.scaling.setAll(Math.max(0.01, b.opacity));
      entry.badge.mesh.isVisible = true;
      entry.badge.mesh.visibility = b.opacity;
    }
    // C4c2b: Säulen zeigen das Leben nach schon gezeigtem Durchbruch-Schaden.
    // C4d: auch die Beschriftung an der Säule nennt dieses Leben (vorher blieb sie bis zum Ende beim alten Wert).
    for (const [p, life] of frame.seatLife) setSeat({ index: p, life: Math.max(0, life), eliminated: false });
    const seen = new Set<string>();
    for (const f of fighters) {
      const offset = f.active ? effects.offsets.get(f.unitId) : undefined;
      if (offset) f.position = { x: f.position.x + offset.x, z: f.position.z + offset.z };
      const key = `${f.arena}:${f.unitId}`;
      seen.add(key);
      const boardEntry = figures.get(f.unitId);
      // V3c: Form nach den schon gezeigten Evolutionen dieser Runde, sonst wie vor der Runde.
      const spec: FigureSourceSpec = {
        shape: f.shape,
        modelKey: modelKeyForShape(f.shape, f.sourceId),
        owner: f.player,
        wounded: false,
        stars: boardEntry?.stars ?? 1,
        evolution: frame.evolutions.get(f.unitId) ?? boardEntry?.evolution,
      };
      const shapeKey = figureSourceKey(spec);
      let entry = replayFigures.get(key);
      if (entry && entry.shapeKey !== shapeKey) {
        entry.mesh.dispose(false, false);
        entry.badge.dispose();
        entry = undefined;
      }
      if (!entry) {
        const mesh = figureSource(spec).mesh.clone(`replay-${key}`);
        mesh.isVisible = true;
        mesh.isPickable = false;
        mesh.metadata = { castsShadow: true };
        mesh.rotation.y = facingAngle(seatAngle(f.player));
        const badge = makeTextBadge(scene, `replayBadge-${key}`, BADGE_WIDTH, 256, BADGE_ASPECT, true);
        badge.mesh.renderingGroupId = 1;
        entry = { mesh, badge, shapeKey, badgeHeight: badgeHeight(spec) };
        replayFigures.set(key, entry);
      }
      // G4d: Sterbende sinken ins Feld, sacken zusammen, kippen zur Seite und blenden erst dann aus.
      const pose = deathPose(f.dying ?? 0, key);
      // V3c: beim Formwechsel schwillt die Figur an und hebt sich leicht.
      const pulse = frame.evolutionPulse.get(f.unitId) ?? 0;
      const grow = 1 + EVOLUTION_PULSE_SCALE * pulse;
      entry.mesh.position.set(f.position.x, FIGURE_BASE - pose.sink + EVOLUTION_LIFT * pulse, f.position.z);
      entry.mesh.scaling.set(pose.scaleXZ * grow, pose.scaleY * grow, pose.scaleXZ * grow);
      entry.mesh.visibility = f.dying === undefined ? f.opacity : pose.visibility;
      // Betäubte Figuren kippen leicht hin und her.
      entry.mesh.rotation.z = f.dying !== undefined ? pose.tilt : f.stunned ? 0.18 * Math.sin(performance.now() / 90) : 0;
      entry.badge.setText(fighterBadgeText(f), "#fbf3e2", badgeBackground(f.player));
      entry.badge.mesh.position.set(f.position.x, FIGURE_BASE + entry.badgeHeight - BADGE_HALF_HEIGHT, f.position.z);
      entry.badge.mesh.visibility = f.opacity;
    }
    // P16: in dieser Runde neue Einheiten ohne Kampf an ihrem Ort aus den Ereignissen (auch verdeckt geplante Gegner).
    for (const b of frame.newUnits) {
      const key = `board:${b.unit}`;
      seen.add(key);
      const spec: FigureSourceSpec = { shape: b.shape, modelKey: modelKeyForShape(b.shape, b.sourceId), owner: b.owner, wounded: false, stars: b.stars };
      const shapeKey = figureSourceKey(spec);
      let entry = replayFigures.get(key);
      if (entry && entry.shapeKey !== shapeKey) {
        entry.mesh.dispose(false, false);
        entry.badge.dispose();
        entry = undefined;
      }
      if (!entry) {
        const mesh = figureSource(spec).mesh.clone(`replay-${key}`);
        mesh.isVisible = true;
        mesh.isPickable = false;
        mesh.metadata = { castsShadow: true };
        mesh.rotation.y = facingAngle(seatAngle(b.owner));
        const badge = makeTextBadge(scene, `replayBadge-${key}`, BADGE_WIDTH, 256, BADGE_ASPECT, true);
        badge.mesh.renderingGroupId = 1;
        entry = { mesh, badge, shapeKey, badgeHeight: badgeHeight(spec) };
        replayFigures.set(key, entry);
      }
      entry.mesh.position.set(b.position.x, FIGURE_BASE, b.position.z);
      entry.mesh.visibility = b.opacity;
      entry.mesh.rotation.z = 0;
      entry.badge.setText(fighterBadgeText({ hp: b.hp, shield: b.shield, stunned: false }), "#fbf3e2", badgeBackground(b.owner));
      entry.badge.mesh.position.set(b.position.x, FIGURE_BASE + entry.badgeHeight - BADGE_HALF_HEIGHT, b.position.z);
      entry.badge.mesh.visibility = b.opacity;
    }
    // V3c: Brett-Figuren ohne Kampf, die sich gerade entwickeln (z. B. in der Reserve), in alter bzw. neuer Form.
    for (const b of evolvingBoardUnits) {
      const key = `evolve:${b.unit}`;
      seen.add(key);
      const spec: FigureSourceSpec = { shape: b.entry.shape, modelKey: b.entry.modelKey, owner: b.entry.owner, wounded: b.entry.wounded, stars: b.entry.stars, evolution: b.evolution };
      const shapeKey = figureSourceKey(spec);
      let entry = replayFigures.get(key);
      if (entry && entry.shapeKey !== shapeKey) {
        entry.mesh.dispose(false, false);
        entry.badge.dispose();
        entry = undefined;
      }
      if (!entry) {
        const mesh = figureSource(spec).mesh.clone(`replay-${key}`);
        mesh.isVisible = true;
        mesh.isPickable = false;
        mesh.metadata = { castsShadow: true };
        mesh.rotation.copyFrom(b.entry.mesh.rotation);
        const badge = makeTextBadge(scene, `replayBadge-${key}`, BADGE_WIDTH, 256, BADGE_ASPECT, true);
        badge.mesh.renderingGroupId = 1;
        entry = { mesh, badge, shapeKey, badgeHeight: badgeHeight(spec) };
        replayFigures.set(key, entry);
      }
      const pulse = frame.evolutionPulse.get(b.unit) ?? 0;
      const at = b.entry.mesh.position;
      entry.mesh.position.set(at.x, FIGURE_BASE + EVOLUTION_LIFT * pulse, at.z);
      entry.mesh.scaling.setAll(Math.max(0.01, b.opacity) * (1 + EVOLUTION_PULSE_SCALE * pulse));
      entry.mesh.visibility = 1;
      entry.badge.setText(b.entry.badgeText, "#fbf3e2", badgeBackground(b.entry.owner));
      entry.badge.mesh.position.set(at.x, FIGURE_BASE + entry.badgeHeight - BADGE_HALF_HEIGHT, at.z);
      entry.badge.mesh.visibility = b.opacity;
    }
    for (const [key, entry] of replayFigures) {
      if (seen.has(key)) continue;
      entry.mesh.dispose(false, false);
      entry.badge.dispose();
      replayFigures.delete(key);
    }
    drawEffects(effects, `${position.index ?? "-"}`);
    if (position.index !== active.focusIndex) {
      active.focusIndex = position.index;
      const goal = frame.focusArena === null ? null : arenaGoal(frame.focusArena);
      focusedArena = goal ? frame.focusArena : null;
      cameraGoal = goal ?? overview();
    }
  }

  // C4c2a: Wirkungen des laufenden Kampfs. Texte je Wirkung (Schlüssel aus Kampf und Ereignis), werden entsorgt,
  // sobald die Wirkung abgelaufen ist; alles andere sind Teilchen (G4a–G4d).
  const TONE_COLORS: Record<EffectTone, string> = {
    damage: "#ff7a66",
    shield: "#9fd0ff",
    heal: "#8ee69a",
    buff: "#f2c75c",
    status: "#efe6d8",
  };
  const effectTexts = new Map<string, TextBadge>();
  // G4a: alle Teilchen (Funken) eines Bildes in einem Mesh mit Thin Instances.
  const particles = createParticleRenderer(scene);

  function drawEffects(effects: CombatEffects | null, prefix: string): void {
    const seenTexts = new Set<string>();
    const view = frameView();
    for (const t of effects?.texts ?? []) {
      const distance = distanceTo(t.position.x, t.height ?? FIGURE_BASE + EFFECT_ANCHOR_HEIGHT[t.shape], t.position.z);
      const scale = labelScale(distance, view, BADGE_WIDTH / BADGE_ASPECT, BADGE_MIN_PX, BADGE_MAX_SCALE);
      const textScale = labelScale(distance, view, EFFECT_TEXT_WIDTH / EFFECT_TEXT_ASPECT, EFFECT_TEXT_MIN_PX, EFFECT_TEXT_MAX_SCALE);
      const key = `${prefix}:${t.key}`;
      seenTexts.add(key);
      let badge = effectTexts.get(key);
      if (!badge) {
        // V3e: lange Texte („Evolution: Bannerknappe“) bekommen ein breiteres Schild statt kleinerer Schrift.
        const widen = effectTextWiden(measureBadgeText(t.text, badgeFullFontPx(EFFECT_TEXT_PIXEL_HEIGHT)), EFFECT_TEXT_PIXELS);
        badge = makeTextBadge(scene, `fxText-${key}`, EFFECT_TEXT_WIDTH * widen, Math.ceil(EFFECT_TEXT_PIXELS * widen), EFFECT_TEXT_ASPECT * widen);
        badge.mesh.renderingGroupId = 1;
        badge.setText(t.text, TONE_COLORS[t.tone], "rgba(20,18,16,0.6)");
        effectTexts.set(key, badge);
      }
      // Über dem Schild der Figur beginnen, aufsteigen, am Ende ausblenden.
      // G1g2: über der Oberkante des (vergrößerten) Schilds der Figur, Text hängt an seiner Mitte.
      const base = t.height !== undefined ? t.height + 2 * seatLabelRise(seatLabelScale(t.position.x, t.position.z, view)) : FIGURE_BASE + EFFECT_ANCHOR_HEIGHT[t.shape] - BADGE_HALF_HEIGHT + 2 * BADGE_HALF_HEIGHT * scale + 0.4 * textScale;
      badge.mesh.position.set(t.position.x, base + (t.age * 1.4 + t.stack * 0.62) * textScale, t.position.z);
      badge.mesh.scaling.setAll(textScale);
      badge.mesh.visibility = 1 - t.age * t.age;
    }
    // G4b: Geschosse sind Glut mit Schweif; G4c: Fähigkeiten als Tintenschlieren, Wirken, Schild, Beschwörung und
    // Heilung als Teilchen (`spellEffects.ts`) – alles in einem Mesh, keine Kugeln, Strahlen oder Ringe mehr.
    particles.update(effectParticles(effects));
    for (const [key, badge] of effectTexts) {
      if (seenTexts.has(key)) continue;
      badge.dispose();
      effectTexts.delete(key);
    }
  }

  function endReplay(): void {
    const ended = replay;
    if (!ended) return;
    replay = null;
    clearReplayFigures();
    drawEffects(null, "");
    focusedArena = null;
    // G3d: nach der Wiedergabe zurück in die beim Planen gewählte Ansicht.
    cameraGoal = planningGoal();
    userMovedCamera = false;
    setBoardFiguresVisible(true);
    const view = ended.pendingView ?? lastView;
    if (view) board.update(view);
    ended.onProgress(true);
  }

  scene.onBeforeRenderObservable.add(() => {
    const dt = Math.min(MAX_FRAME_MS, engine.getDeltaTime());
    if (replay) {
      const active = replay;
      active.player.advance(dt);
      if (active.player.finished) endReplay();
      else {
        drawReplay(active);
        active.onProgress(false);
      }
    }
    if (cameraGoal) {
      // C4d: Blickwinkel (alpha) bleibt beim Gleiten erhalten, die Kamera schaut weiter aus der eigenen Ecke.
      if (glideCamera(camera, cameraGoal, dt)) cameraGoal = null;
    }
    scaleLabels();
    // Auswahlring folgt der Figur (auch während sie gezogen wird) und pulsiert leicht.
    const chosen = selectedUnit === null || replay ? undefined : figures.get(selectedUnit);
    selectionRing.isVisible = chosen !== undefined;
    if (chosen) {
      selectionRing.position.set(chosen.mesh.position.x, FIGURE_BASE + 0.03, chosen.mesh.position.z);
      selectionRing.scaling.setAll(1 + 0.06 * Math.sin(performance.now() / 180));
    }
  });

  // C3b: Zielmarkierungen (leuchtende Felder) und Auswahlring.
  const markerMat = material(scene, "markerMat", ACCENT);
  markerMat.emissiveColor = ACCENT.scale(0.7);
  markerMat.alpha = 0.55;
  const markerSource = MeshBuilder.CreateCylinder("marker", { diameter: 2 * 0.72, height: 0.05, tessellation: 6 }, scene);
  markerSource.material = markerMat;
  markerSource.isPickable = false;
  markerSource.isVisible = false;
  const markers: InstancedMesh[] = [];
  const selectionRing = MeshBuilder.CreateTorus("selectionRing", { diameter: 1.35, thickness: 0.12, tessellation: 32 }, scene);
  const ringMat = material(scene, "ringMat", ACCENT);
  ringMat.emissiveColor = ACCENT;
  selectionRing.material = ringMat;
  selectionRing.isPickable = false;
  selectionRing.isVisible = false;
  let selectedUnit: UnitId | null = null;
  let markerTargets: readonly UnitLocation[] = [];

  function drawMarkers(): void {
    for (const m of markers) m.dispose();
    markers.length = 0;
    if (!layout) return;
    for (const [i, loc] of markerTargets.entries()) {
      const pos = locationPosition(layout, options.viewer, loc);
      if (!pos) continue;
      const m = markerSource.createInstance(`marker${i}`);
      m.isPickable = false;
      m.position.set(pos.x, TILE_HEIGHT + 0.05, pos.z);
      // Felder der Frontarenen und der Mitte haben die Drehung ihrer Arena; Reserve-Plätze sind rund genug.
      const arena = loc.zone === "center" ? layout.arenas.find((a) => a.kind === "center") : undefined;
      m.rotation.y = Math.PI / 6 - (arena?.rotation ?? frontRotationFor(loc) ?? 0);
      markers.push(m);
    }
  }

  function frontRotationFor(loc: UnitLocation): number | undefined {
    if (!layout || (loc.zone !== "left" && loc.zone !== "right")) return undefined;
    const viewer = options.viewer;
    return layout.arenas.find((a) => a.pair && (loc.zone === "right" ? a.pair.first : a.pair.second) === viewer)?.rotation;
  }

  /** Punkt auf Höhe der Figurenfüße unter dem Mauszeiger, `null`, wenn der Strahl die Ebene nicht trifft. */
  function groundPoint(x: number, y: number): WorldPoint | null {
    const ray = scene.createPickingRay(x, y, Matrix.Identity(), camera);
    if (Math.abs(ray.direction.y) < 1e-6) return null;
    const t = (FIGURE_BASE - ray.origin.y) / ray.direction.y;
    if (t < 0) return null;
    return { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
  }

  function locationAt(x: number, y: number): UnitLocation | null {
    const point = groundPoint(x, y);
    return point && layout ? nearestLocation(options.data, layout, options.viewer, point, layoutConfig.hexSize) : null;
  }

  function unitAt(x: number, y: number): UnitId | null {
    const hit = scene.pick(x, y, (m) => typeof (m.metadata as { unitId?: unknown } | null)?.unitId === "number");
    const id = (hit?.pickedMesh?.metadata as { unitId?: number } | null)?.unitId;
    return hit?.hit && typeof id === "number" ? id : null;
  }

  const input = options.input;
  if (input) {
    let down: { x: number; y: number } | null = null;
    let drag: { unitId: UnitId; moved: boolean } | null = null;
    scene.onPointerObservable.add((info) => {
      const x = scene.pointerX;
      const y = scene.pointerY;
      if (info.type === PointerEventTypes.POINTERDOWN) {
        if (info.event.button !== 0) return;
        down = { x, y };
        const unitId = unitAt(x, y);
        if (unitId !== null && input.canDrag(unitId)) {
          drag = { unitId, moved: false };
          camera.detachControl();
        }
      } else if (info.type === PointerEventTypes.POINTERMOVE) {
        if (!drag || !down) return;
        if (!drag.moved && Math.hypot(x - down.x, y - down.y) < DRAG_THRESHOLD_PX) return;
        drag.moved = true;
        const point = groundPoint(x, y);
        const figure = figures.get(drag.unitId);
        if (point && figure) {
          figure.mesh.position.set(point.x, FIGURE_BASE + 0.4, point.z);
          figure.badge.mesh.position.set(point.x, FIGURE_BASE + 0.4 + 1.8, point.z);
        }
      } else if (info.type === PointerEventTypes.POINTERUP) {
        const start = down;
        const current = drag;
        down = null;
        drag = null;
        if (current) {
          camera.attachControl(canvas, true);
          if (current.moved) input.onUnitDrop(current.unitId, locationAt(x, y));
          else input.onUnitClick(current.unitId);
          return;
        }
        if (!start || Math.hypot(x - start.x, y - start.y) >= DRAG_THRESHOLD_PX) return; // Kamera wurde gedreht
        const unitId = unitAt(x, y);
        if (unitId !== null) input.onUnitClick(unitId);
        else input.onLocationClick(locationAt(x, y));
      }
    });
  }

  // G3d: Die Zeichenfläche muss der Größe des Bretts auf der Seite folgen, nicht nur der Fenstergröße. Sonst bleibt
  // die Zeichenfläche nach dem Aufbau der Seite in der Größe vom Start (z. B. 924 × 609 statt 924 × 389), das Bild
  // wird verzerrt und der Bildausschnitt stimmt nicht. Hat die Spielerin die Kamera noch nicht selbst bewegt, folgt
  // auch der Ausschnitt der neuen Größe.
  let lastSize = "";
  const onResize = (): void => {
    engine.resize();
    const size = `${engine.getRenderWidth()}x${engine.getRenderHeight()}`;
    if (size === lastSize) return;
    lastSize = size;
    if (!replay && !userMovedCamera && layout) cameraGoal = planningGoal();
  };
  window.addEventListener("resize", onResize);
  const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => onResize());
  resizeObserver?.observe(canvas);
  // G3d: eigene Kamerabewegung (Drehen, Zoomen) merken; dann bleibt der Ausschnitt bei Größenänderungen, wie er ist.
  canvas.addEventListener("pointerdown", () => (userMovedCamera = true));
  canvas.addEventListener("wheel", () => (userMovedCamera = true), { passive: true });
  // G3e: Die Schattenkarte wird nur neu gezeichnet, wenn sich ein Werfer bewegt, erscheint, verschwindet oder
  // ausblendet (`shadowRefresh.ts`); beim ruhigen Planen spart das in jedem Bild einen Zeichendurchgang. Als letzter
  // Beobachter angehängt, damit Wiedergabe, Ziehen und Kamera dieses Bildes schon eingerechnet sind.
  const shadowRefresh = attachShadowRefresh(scene, shadowMap, castsShadow, options.shadowRefresh ?? "onChange");
  engine.runRenderLoop(() => scene.render());

  /** Zuletzt gezeigte Sicht (stellt nach einer Wiedergabe ohne neue Sicht die Säulen wieder her). */
  let lastView: PlayerView | null = null;

  function setPillarLife(player: number, life: number): void {
    const pillar = pillars[player];
    if (!pillar) return;
    pillar.obelisk.setLife(life, options.startLife);
  }

  /** Säule (Höhe, Farbe) und Beschriftung eines Sitzes. */
  function setSeat(entry: Pick<PlayerView["players"][number], "index" | "life" | "eliminated">): void {
    const pillar = pillars[entry.index];
    if (!pillar) return;
    setPillarLife(entry.index, entry.life);
    pillar.material.diffuseColor = entry.eliminated ? GREY : playerColor(entry.index);
    seatLabels.get(entry.index)?.setText(
      seatLabelText(entry, options.viewer),
      entry.eliminated ? "#b8b2a8" : Color3.Lerp(playerColor(entry.index), Color3.White(), 0.45).toHexString(),
      "rgba(20,18,16,0.8)",
    );
  }

  const board: BoardScene = {
    update(view: PlayerView): void {
      if (replay) {
        replay.pendingView = view;
        return;
      }
      lastView = view;
      const key = view.players.map((p) => (p.eliminated ? "x" : "o")).join("");
      if (key !== boardKey || !layout) {
        boardKey = key;
        buildBoard(view);
        shadowRefresh.invalidate();
      }
      for (const entry of view.players) setSeat(entry);
      if (layout) updateFigures(view, layout);
      drawMarkers();
      const holder = view.centerResult?.holder ?? null;
      centerFreeMat.diffuseColor = toColor3(centerFreeColor(holder));
    },
    setViewMode(mode: BoardViewMode): void {
      viewMode = mode;
      userMovedCamera = false;
      if (!replay) cameraGoal = planningGoal();
    },
    viewMode(): BoardViewMode {
      return viewMode;
    },
    setMarkers(targets: readonly UnitLocation[], unit: UnitId | null): void {
      markerTargets = targets.slice();
      selectedUnit = unit;
      drawMarkers();
      if (replay) setBoardFiguresVisible(false);
    },
    playReplay(player: RoundReplayPlayer, onProgress: (finished: boolean) => void): void {
      endReplay();
      replay = { player, onProgress, pendingView: null, focusIndex: null };
      setBoardFiguresVisible(false);
      drawReplay(replay);
    },
    stopReplay(): void {
      endReplay();
    },
    renderStats(): { frames: number; shadowRenders: number } {
      return shadowRefresh.stats();
    },
    effectStats(): { particles: number; texts: number; replayFigures: number; replaying: boolean } {
      return { particles: particles.count(), texts: effectTexts.size, replayFigures: replayFigures.size, replaying: replay !== null };
    },
    dispose(): void {
      window.removeEventListener("resize", onResize);
      resizeObserver?.disconnect();
      engine.dispose();
    },
  };
  return board;
}
