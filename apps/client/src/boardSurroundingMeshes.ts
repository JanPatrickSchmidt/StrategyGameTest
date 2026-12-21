/**
 * G3c: Babylon-Umsetzung der Umgebung aus `boardSurroundings.ts` – Gelände mit unregelmäßigem Rand und Abbruch,
 * Felsen, Geröll und Ascheflächen aus Grundformen, Obelisken der Spieler und Reserve-Platten. Wird von `scene.ts`
 * benutzt; die Lage und Maße kommen ausschließlich aus der reinen Beschreibung.
 */

import { type Material, Mesh, MeshBuilder, type Scene, TransformNode, VertexData } from "@babylonjs/core";
import type { WorldPoint } from "./boardLayout";
import { CLIFF_DEPTH, CLIFF_OUTSET, type Debris, distanceFromCenter, GROUND_TOP, OBELISK, obeliskParts } from "./boardSurroundings";

/** Wiederholung der Erd-Textur: alle `EARTH_TILE` Welteinheiten einmal (wie bisher etwa alle 4 Hexgrößen). */
export const EARTH_TILE = 4;

/** Gelände als flache Fläche innerhalb des Rands (Fächer um die Mitte), Textur in Weltmaß. */
export function createGroundMesh(scene: Scene, name: string, outline: readonly WorldPoint[]): Mesh {
  const positions: number[] = [0, GROUND_TOP, 0];
  const normals: number[] = [0, 1, 0];
  const uvs: number[] = [0, 0];
  for (const p of outline) {
    positions.push(p.x, GROUND_TOP, p.z);
    normals.push(0, 1, 0);
    uvs.push(p.x / EARTH_TILE, p.z / EARTH_TILE);
  }
  const indices: number[] = [];
  const n = outline.length;
  // Babylon zeigt Dreiecke mit Uhrzeigersinn (von vorn gesehen) als Vorderseite; von oben auf x/z ist das 0, i+1, i.
  for (let i = 0; i < n; i++) indices.push(0, 1 + ((i + 1) % n), 1 + i);
  return meshFrom(scene, name, positions, normals, uvs, indices);
}

/** Abbruch am Rand: schräg nach außen und unten abfallendes Band unter dem Rand des Geländes. */
export function createCliffMesh(scene: Scene, name: string, outline: readonly WorldPoint[]): Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const n = outline.length;
  let along = 0;
  for (let i = 0; i <= n; i++) {
    const p = outline[i % n]!;
    if (i > 0) {
      const q = outline[i - 1]!;
      along += Math.hypot(p.x - q.x, p.z - q.z);
    }
    const d = distanceFromCenter(p);
    const out = 1 + CLIFF_OUTSET / d;
    positions.push(p.x, GROUND_TOP, p.z, p.x * out, GROUND_TOP - CLIFF_DEPTH, p.z * out);
    uvs.push(along / EARTH_TILE, 0, along / EARTH_TILE, CLIFF_DEPTH / EARTH_TILE);
  }
  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, c, b, d);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  return meshFrom(scene, name, positions, normals, uvs, indices);
}

function meshFrom(scene: Scene, name: string, positions: number[], normals: number[], uvs: number[], indices: number[]): Mesh {
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.uvs = uvs;
  data.indices = indices;
  data.applyToMesh(mesh);
  return mesh;
}

/**
 * Vorlage eines Felsens (Grundform 0–2): Vielflächner, auf x/z −1…1 und y −0,2…1 gebracht (leicht im Boden), flach
 * schattiert. Eine Instanz wird mit `size` gestreckt.
 */
export function createRockSource(scene: Scene, name: string, shape: number): Mesh {
  // 2 = Dodekaeder, 3 = Ikosaeder, 4 = Rhombenkuboktaeder-ähnlich (Babylon-Typen), alle eckig wie gebrochener Stein.
  const type = [2, 3, 4][shape % 3]!;
  const mesh = MeshBuilder.CreatePolyhedron(name, { type, size: 1, flat: true }, scene);
  mesh.refreshBoundingInfo();
  const box = mesh.getBoundingInfo().boundingBox;
  const min = box.minimum;
  const max = box.maximum;
  const positions = mesh.getVerticesData("position")!;
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = ((positions[i]! - min.x) / (max.x - min.x)) * 2 - 1;
    positions[i + 1] = ((positions[i + 1]! - min.y) / (max.y - min.y)) * 1.2 - 0.2;
    positions[i + 2] = ((positions[i + 2]! - min.z) / (max.z - min.z)) * 2 - 1;
  }
  mesh.updateVerticesData("position", positions);
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, mesh.getIndices()!, normals);
  mesh.updateVerticesData("normal", normals);
  mesh.refreshBoundingInfo();
  return mesh;
}

/** Setzt eine Felsen-, Geröll- oder Aschen-Instanz an ihren Ort. */
export function placeDebris(mesh: TransformNode, piece: Debris): void {
  if (piece.kind === "ash") {
    mesh.position.set(piece.at.x, GROUND_TOP + 0.006, piece.at.z);
    mesh.rotation.set(Math.PI / 2, piece.turn, 0);
    mesh.scaling.set(piece.size.x, piece.size.z, 1);
    return;
  }
  mesh.position.set(piece.at.x, GROUND_TOP, piece.at.z);
  mesh.rotation.set(piece.tilt, piece.turn, piece.tilt * 0.5);
  mesh.scaling.set(piece.size.x, piece.size.y, piece.size.z);
}

/** Ein Obelisk aus Sockel und Schaft (Stein), Farbband und Spitze (Spielerfarbe); `setLife` passt die Höhe an. */
export interface ObeliskMeshes {
  readonly root: TransformNode;
  readonly parts: readonly Mesh[];
  setLife(life: number, startLife: number): void;
  setBandMaterial(material: Material): void;
}

/** Vierkant mit Breite (Kante) unten und oben; Babylon nimmt bei 4 Seiten den Umkreis-Durchmesser. */
function squareBlock(scene: Scene, name: string, bottomWidth: number, topWidth: number): Mesh {
  const mesh = MeshBuilder.CreateCylinder(
    name,
    { height: 1, diameterBottom: bottomWidth * Math.SQRT2, diameterTop: topWidth * Math.SQRT2, tessellation: 4 },
    scene,
  );
  mesh.convertToFlatShadedMesh();
  return mesh;
}

export function createObelisk(scene: Scene, name: string, stone: Material, band: Material, turn: number): ObeliskMeshes {
  const root = new TransformNode(name, scene);
  root.rotation.y = turn;
  const plinth = squareBlock(scene, `${name}-plinth`, OBELISK.plinthWidth, OBELISK.plinthWidth * 0.9);
  const shaft = squareBlock(scene, `${name}-shaft`, OBELISK.shaftBottom, OBELISK.shaftTop);
  // Das Band sitzt eine Spur außen auf dem Schaft, damit es nicht mit ihm flimmert.
  const bandMesh = squareBlock(scene, `${name}-band`, OBELISK.shaftTop * 1.08, OBELISK.shaftTop * 1.08);
  const cap = squareBlock(scene, `${name}-cap`, OBELISK.shaftTop, 0.02);
  plinth.material = stone;
  shaft.material = stone;
  bandMesh.material = band;
  cap.material = band;
  const parts = [plinth, shaft, bandMesh, cap];
  for (const part of parts) {
    part.parent = root;
    part.isPickable = false;
  }
  const fit = (mesh: Mesh, span: { bottom: number; top: number }): void => {
    const h = Math.max(0.001, span.top - span.bottom);
    mesh.scaling.y = h;
    mesh.position.y = span.bottom + h / 2;
  };
  return {
    root,
    parts,
    setLife(life: number, startLife: number): void {
      const p = obeliskParts(life, startLife);
      fit(plinth, p.plinth);
      fit(shaft, p.shaft);
      fit(bandMesh, p.band);
      fit(cap, p.cap);
    },
    setBandMaterial(material: Material): void {
      bandMesh.material = material;
      cap.material = material;
    },
  };
}
