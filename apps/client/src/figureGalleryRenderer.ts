/**
 * Figuren-Übersicht (G2b): nimmt einzelne Figuren mit Babylon auf. Eine Szene mit derselben Beleuchtung wie das
 * Brett (`scene.ts`), ein Hexfeld als Standfläche und eine orthografische Kamera, damit alle Figuren im selben
 * Maßstab erscheinen. Die Seite (`figureGalleryPage.ts`) liest nach jedem `render` das Bild aus der Leinwand.
 */
import {
  ArcRotateCamera,
  Camera,
  Color3,
  Color4,
  DirectionalLight,
  type AbstractEngine,
  HemisphericLight,
  type Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { GALLERY_VIEWS, type GalleryEntry, galleryHalfExtent, type GalleryTile } from "./figureGallery";
import { type FigurePack, figureVariant, resolveFigureModel } from "./figureModel";
import { buildFigureMesh } from "./figureMesh";
import { playerColorHex } from "./playerColors";

const STONE = new Color3(0.42, 0.39, 0.35);
const EDGE = new Color3(0.11, 0.1, 0.09);
const TILE_HEIGHT = 0.12;
/** Neigung Verwundeter wie auf dem Brett (`scene.ts`). */
export const WOUNDED_TILT = 0.45;

export interface GalleryRenderer {
  scene: Scene;
  camera: ArcRotateCamera;
  /** Stellt eine Figur in der Fassung `tile` auf und zeichnet die Szene einmal. */
  render(entry: Pick<GalleryEntry, "key" | "shape" | "group">, tile: GalleryTile): Mesh;
  /** Neuer gemeinsamer Bildausschnitt (je Zusammenstellung). */
  setFrame(frame: { height: number; radius: number }): void;
  dispose(): void;
}

/**
 * `frame`: Höhe und Radius der größten Fassung (`galleryFrame`); daraus der gemeinsame Bildausschnitt.
 * `aspect`: Breite/Höhe der Leinwand.
 */
export function createGalleryRenderer(engine: AbstractEngine, packs: readonly FigurePack[], frame: { height: number; radius: number }, aspect = 1): GalleryRenderer {
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.13, 0.12, 0.11, 1);

  const camera = new ArcRotateCamera("galleryCamera", Math.PI / 2, 1.2, 20, Vector3.Zero(), scene);
  camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
  camera.minZ = 0.1;
  camera.maxZ = 100;
  function setFrame(next: { height: number; radius: number }): void {
    frame = next;
    const half = galleryHalfExtent(frame);
    camera.orthoTop = half;
    camera.orthoBottom = -half;
    camera.orthoLeft = -half * aspect;
    camera.orthoRight = half * aspect;
  }
  setFrame(frame);

  const fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
  fill.intensity = 0.5;
  fill.diffuse = new Color3(0.62, 0.7, 0.85);
  fill.groundColor = new Color3(0.18, 0.16, 0.14);
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, 0.35), scene);
  sun.intensity = 0.95;
  sun.diffuse = new Color3(1, 0.84, 0.64);

  // Hexfeld wie auf dem Brett (Umkreisradius 1).
  const tile = MeshBuilder.CreateCylinder("tile", { diameter: 2, height: TILE_HEIGHT, tessellation: 6 }, scene);
  tile.position.y = -TILE_HEIGHT / 2;
  const tileMat = new StandardMaterial("tileMat", scene);
  tileMat.diffuseColor = STONE;
  tileMat.specularColor = new Color3(0.06, 0.06, 0.06);
  tile.material = tileMat;

  let current: Mesh | undefined;

  return {
    scene,
    camera,
    render(entry, shot) {
      current?.material?.dispose();
      current?.dispose();
      const model = figureVariant(resolveFigureModel(packs, entry.key, entry.shape), { stars: shot.stars, leader: entry.group === "leader" });
      const mesh = buildFigureMesh(scene, `gallery-${entry.key}`, model, { accent: playerColorHex(shot.player), wounded: shot.wounded });
      mesh.renderOutline = true;
      mesh.outlineColor = EDGE;
      mesh.outlineWidth = 0.02;
      mesh.rotation.z = shot.wounded ? WOUNDED_TILT : 0;
      current = mesh;
      const view = GALLERY_VIEWS[shot.view];
      // Bildmitte: halbe Höhe der größten Figur; der Ausschnitt (`galleryHalfExtent`) lässt Platz für den Sockel.
      // Ziel zuerst setzen, danach die Winkel (das Setzen des Ziels rechnet die Winkel neu aus).
      camera.target = new Vector3(0, frame.height * 0.5, 0);
      camera.alpha = view.alpha;
      camera.beta = view.beta;
      camera.radius = 20;
      scene.render();
      return mesh;
    },
    setFrame,
    dispose() {
      scene.dispose();
    },
  };
}
