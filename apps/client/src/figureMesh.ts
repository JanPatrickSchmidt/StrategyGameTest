/**
 * Darstellung der Figuren (G2a): baut aus einer Figuren-Beschreibung (`figureModel.ts`) ein Babylon-Mesh.
 * Alle Teile werden zu einem Mesh mit Vertex-Farben verschmolzen und flach schattiert (kantiger Low-Poly-Stil);
 * so bleibt es bei einem Mesh und einem Material je Figur und Spieler, und Instanzen funktionieren wie bisher.
 *
 * Farben nach `docs/stil/visuelle-richtung.md`: gedeckte, erdige Materialtöne; nur `accent` (Spielerfarbe) und
 * `glow` (Magie) dürfen kräftiger sein.
 */
import { Color3, Mesh, MeshBuilder, type Scene, StandardMaterial, VertexBuffer } from "@babylonjs/core";
import type { FigureModel, FigurePart, FigureTone } from "./figureModel";

/** Gedeckte Materialfarben (ohne Spielerfarbe). */
export const FIGURE_TONES: Readonly<Record<Exclude<FigureTone, "accent" | "accentDark">, string>> = {
  skinHuman: "#b48a6c",
  skinElf: "#c9b49a",
  skinDwarf: "#a87458",
  skinGoblin: "#71834a",
  hair: "#3b2a1e",
  rust: "#8a4a2a",
  cloth: "#7a6f5e",
  clothDark: "#4a433c",
  leather: "#664831",
  metal: "#7b7f82",
  silver: "#b9bcbc",
  gold: "#c49a48",
  wood: "#6b4e33",
  bone: "#d2c6a8",
  dark: "#242120",
  glow: "#f2c66b",
  spirit: "#a9c6c9",
};

export interface FigureColors {
  /** Spielerfarbe (Hex). */
  accent: string;
  /** Verwundet: alle Farben grau gedämpft. */
  wounded: boolean;
}

const GREY = new Color3(0.32, 0.31, 0.3);

/** Farbe eines Tons für einen Spieler. */
export function toneColor(tone: FigureTone, colors: FigureColors): Color3 {
  let c: Color3;
  if (tone === "accent") c = Color3.FromHexString(colors.accent).scale(1.2);
  else if (tone === "accentDark") c = Color3.FromHexString(colors.accent).scale(0.8);
  else c = Color3.FromHexString(FIGURE_TONES[tone]);
  if (colors.wounded) c = Color3.Lerp(c, GREY, 0.65);
  return c;
}

function partMesh(scene: Scene, name: string, part: FigurePart): Mesh {
  const [a, b, c] = part.size;
  let mesh: Mesh;
  switch (part.shape) {
    case "box":
      mesh = MeshBuilder.CreateBox(name, { width: a, height: b, depth: c }, scene);
      break;
    case "cylinder":
      mesh = MeshBuilder.CreateCylinder(name, { diameterBottom: a, height: b, diameterTop: c, tessellation: Math.max(3, part.sides ?? 7) }, scene);
      break;
    case "sphere":
      mesh = MeshBuilder.CreateSphere(name, { diameterX: a, diameterY: b, diameterZ: c, segments: Math.max(2, part.sides ?? 5) }, scene);
      break;
  }
  const [rx, ry, rz] = part.rot ?? [0, 0, 0];
  mesh.rotation.set(rx, ry, rz);
  mesh.position.set(part.at[0], part.at[1], part.at[2]);
  mesh.bakeCurrentTransformIntoVertices();
  return mesh;
}

/** Baut die Figur als ein Mesh mit Vertex-Farben und eigenem Material; Fuß auf y = 0. */
export function buildFigureMesh(scene: Scene, name: string, model: FigureModel, colors: FigureColors): Mesh {
  const meshes = model.parts.map((part, i) => {
    const mesh = partMesh(scene, `${name}-p${i}`, part);
    const color = toneColor(part.tone, colors);
    const count = mesh.getTotalVertices();
    const data = new Array<number>(count * 4);
    for (let v = 0; v < count; v++) {
      data[v * 4] = color.r;
      data[v * 4 + 1] = color.g;
      data[v * 4 + 2] = color.b;
      data[v * 4 + 3] = 1;
    }
    mesh.setVerticesData(VertexBuffer.ColorKind, data);
    return mesh;
  });
  const merged = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true, true);
  if (!merged) throw new Error(`Figur ${model.key} konnte nicht gebaut werden`);
  merged.name = name;
  merged.convertToFlatShadedMesh();
  const mat = new StandardMaterial(`${name}Mat`, scene);
  mat.diffuseColor = new Color3(1, 1, 1);
  mat.specularColor = new Color3(0.08, 0.08, 0.08);
  mat.emissiveColor = new Color3(0.13, 0.12, 0.11);
  merged.material = mat;
  merged.useVertexColors = true;
  return merged;
}
