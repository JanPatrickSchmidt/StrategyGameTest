import { NullEngine, Scene, VertexBuffer, VertexData } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { createBevelledTile, textureFromImage } from "./boardSurfaceMeshes";
import {
  bevelledHexGeometry,
  centerFreeColor,
  deltaE,
  earthTexture,
  hexEdgeDistance,
  meanColor,
  type Rgb,
  shownTileColor,
  STONE,
  stoneTexture,
  TILE_BEVEL,
  TILE_HEIGHT,
  TILE_RADIUS,
  tileTurn,
  TOP_EDGE,
  zoneColor,
} from "./boardSurfaces";

const stone = stoneTexture();
const earth = earthTexture();
const topFace = (u: number, v: number): boolean => hexEdgeDistance(u, v) < TOP_EDGE;

function luminance(c: Rgb): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

function pixel(img: { width: number; data: Uint8Array }, px: number, py: number): Rgb {
  const i = (py * img.width + px) * 4;
  return { r: img.data[i]! / 255, g: img.data[i + 1]! / 255, b: img.data[i + 2]! / 255 };
}

describe("G3b: Hexfelder und Untergrund aus Code-Texturen", () => {
  it("G3b: Textur-Erzeuger ist deterministisch – gleicher Seed gleiche Bildpunkte, anderer Seed anderes Bild", () => {
    expect(stoneTexture(1).data).toEqual(stone.data);
    expect(earthTexture(2).data).toEqual(earth.data);
    expect(stoneTexture(5).data).not.toEqual(stone.data);
    expect(earthTexture(7).data).not.toEqual(earth.data);
    expect(stone.data.length).toBe(stone.width * stone.height * 4);
    expect(stone.data.filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true);
  });

  it("G3b: abgenutzter Stein – farblos, Oberseite hell mit Körnung, Kante und Fase dunkler", () => {
    const top = meanColor(stone, topFace);
    expect(luminance(top)).toBeGreaterThan(0.78);
    expect(luminance(top)).toBeLessThan(0.92);
    // farblos: die Kanäle weichen im Mittel kaum voneinander ab (Zonenfarbe kommt aus dem Material)
    expect(Math.abs(top.r - top.b)).toBeLessThan(0.02);
    // Körnung: die Oberseite ist nicht glatt, aber auch nicht unruhig
    const lums: number[] = [];
    for (let py = 0; py < stone.height; py += 2) {
      for (let px = 0; px < stone.width; px += 2) {
        if (topFace((px + 0.5) / stone.width, (py + 0.5) / stone.height)) lums.push(luminance(pixel(stone, px, py)));
      }
    }
    const mean = lums.reduce((a, b) => a + b, 0) / lums.length;
    const sd = Math.sqrt(lums.reduce((a, b) => a + (b - mean) ** 2, 0) / lums.length);
    expect(sd).toBeGreaterThan(0.02);
    expect(sd).toBeLessThan(0.08);
    // abgenutzte Kante: der äußere Ring der Oberseite ist dunkler als die Mitte, die Fase noch dunkler
    const middle = luminance(meanColor(stone, (u, v) => hexEdgeDistance(u, v) < 0.5));
    const rim = luminance(meanColor(stone, (u, v) => hexEdgeDistance(u, v) > TOP_EDGE - 0.08 && hexEdgeDistance(u, v) < TOP_EDGE));
    const bevel = luminance(meanColor(stone, (u, v) => hexEdgeDistance(u, v) >= TOP_EDGE && hexEdgeDistance(u, v) < 1));
    expect(rim).toBeLessThan(middle - 0.04);
    expect(bevel).toBeLessThan(rim);
    // Risse: einige deutlich dunklere Bildpunkte in der Fläche
    const dark = lums.filter((l) => l < mean - 0.12).length / lums.length;
    expect(dark).toBeGreaterThan(0.002);
    expect(dark).toBeLessThan(0.08);
  });

  it("G3b: erdiger Boden – dunkel, warm, kachelbar und dunkler als jedes Feld", () => {
    const m = meanColor(earth);
    expect(m.r).toBeGreaterThan(m.b); // warm (Erde), nicht grau-blau
    expect(luminance(m)).toBeGreaterThan(0.08);
    expect(luminance(m)).toBeLessThan(0.25);
    // kachelbar: gegenüberliegende Ränder passen aneinander (kleiner Sprung wie zwischen Nachbarn im Bild)
    const n = earth.width;
    let seam = 0;
    let inside = 0;
    for (let i = 0; i < n; i++) {
      seam += deltaE(pixel(earth, n - 1, i), pixel(earth, 0, i)) + deltaE(pixel(earth, i, n - 1), pixel(earth, i, 0));
      inside += deltaE(pixel(earth, n / 2 - 1, i), pixel(earth, n / 2, i)) + deltaE(pixel(earth, i, n / 2 - 1), pixel(earth, i, n / 2));
    }
    expect(seam).toBeLessThan(inside * 1.5);
    // die Arenen stehen hell vor dem Boden
    for (const c of [STONE, zoneColor(0), zoneColor(1), zoneColor(2), zoneColor(3)]) {
      expect(luminance(shownTileColor(c, stone))).toBeGreaterThan(luminance(m) * 1.6);
    }
  });

  it("G3b: Zonenfarben und freie Felder bleiben klar unterscheidbar (Farbabstand ΔE ≥ 10)", () => {
    const fields: [string, Rgb][] = [
      ["frei", STONE],
      ...[0, 1, 2, 3].map((p): [string, Rgb] => [`Zone ${p + 1}`, zoneColor(p)]),
    ];
    const shown = fields.map(([name, c]): [string, Rgb] => [name, shownTileColor(c, stone)]);
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) {
        expect(deltaE(shown[i]![1], shown[j]![1]), `${shown[i]![0]} gegen ${shown[j]![0]}`).toBeGreaterThanOrEqual(10);
      }
    }
    // Die Körnung überdeckt die Zonenfarbe nicht: fast jeder Bildpunkt der Oberseite liegt näher an der eigenen
    // mittleren Feldfarbe als an der eines anderen Feldes.
    for (const [name, material] of fields) {
      const own = shownTileColor(material, stone);
      let total = 0;
      let right = 0;
      for (let py = 0; py < stone.height; py += 3) {
        for (let px = 0; px < stone.width; px += 3) {
          if (!topFace((px + 0.5) / stone.width, (py + 0.5) / stone.height)) continue;
          const t = pixel(stone, px, py);
          const c = { r: material.r * t.r, g: material.g * t.g, b: material.b * t.b };
          const dOwn = deltaE(c, own);
          total++;
          if (shown.every(([other, o]) => other === name || deltaE(c, o) > dOwn)) right++;
        }
      }
      expect(right / total, name).toBeGreaterThan(0.9);
    }
  });

  it("G3b, R-10.4: Halter der Mitte bleibt erkennbar – gehaltene freie Felder heben sich vom Stein und voneinander ab", () => {
    const free = shownTileColor(centerFreeColor(null), stone);
    expect(centerFreeColor(null)).toEqual(STONE);
    for (let p = 0; p < 4; p++) {
      const held = shownTileColor(centerFreeColor(p), stone);
      expect(deltaE(held, free), `Halter ${p + 1}`).toBeGreaterThanOrEqual(8);
      for (let q = p + 1; q < 4; q++) {
        expect(deltaE(held, shownTileColor(centerFreeColor(q), stone)), `Halter ${p + 1}/${q + 1}`).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("G3b: Feld mit Fase – flache Oberseite kleiner als der Fuß, schräge Fase, Ecken auf der x-Achse", () => {
    const g = bevelledHexGeometry();
    const vertices = g.positions.length / 3;
    expect(g.normals.length).toBe(g.positions.length);
    expect(g.uvs.length).toBe(vertices * 2);
    expect(g.indices.length).toBe((6 + 6 * 2 + 6 * 2) * 3);
    let maxTopRadius = 0;
    let maxRadius = 0;
    let bevelFaces = 0;
    for (let i = 0; i < vertices; i++) {
      const [x, y, z] = [g.positions[i * 3]!, g.positions[i * 3 + 1]!, g.positions[i * 3 + 2]!];
      const [nx, ny, nz] = [g.normals[i * 3]!, g.normals[i * 3 + 1]!, g.normals[i * 3 + 2]!];
      expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 6);
      const r = Math.hypot(x, z);
      maxRadius = Math.max(maxRadius, r);
      if (ny === 1) {
        expect(y).toBeCloseTo(TILE_HEIGHT / 2, 9);
        maxTopRadius = Math.max(maxTopRadius, r);
      }
      if (ny > 0 && ny < 1) {
        bevelFaces++;
        expect(nx * x + nz * z).toBeGreaterThan(0); // Fase zeigt nach außen
      }
      expect(y).toBeGreaterThanOrEqual(-TILE_HEIGHT / 2 - 1e-9);
      expect(y).toBeLessThanOrEqual(TILE_HEIGHT / 2 + 1e-9);
    }
    expect(maxTopRadius).toBeCloseTo(TILE_RADIUS - TILE_BEVEL, 9);
    expect(maxRadius).toBeCloseTo(TILE_RADIUS, 9);
    expect(bevelFaces).toBe(6 * 4);
    // Ecke auf +x (wie der bisherige Babylon-Zylinder), damit die Drehung der Felder gleich bleibt
    expect(g.positions[3]).toBeCloseTo(TILE_RADIUS - TILE_BEVEL, 9);
    expect(g.positions[5]).toBeCloseTo(0, 9);
    // Textur liegt von oben auf: Mitte des Feldes = Mitte der Textur, Oberkante der Fase bei TOP_EDGE
    expect(hexEdgeDistance(g.uvs[0]!, g.uvs[1]!)).toBeCloseTo(0, 9);
    expect(hexEdgeDistance(g.uvs[2]!, g.uvs[3]!)).toBeGreaterThan(TOP_EDGE - 1e-9);
  });

  it("G3b: Dreiecke zeigen nach außen – Babylon errechnet dieselben Normalen, Mesh baut mit NullEngine", () => {
    const g = bevelledHexGeometry();
    const computed: number[] = [];
    VertexData.ComputeNormals(g.positions, g.indices, computed);
    for (let i = 0; i < g.normals.length; i++) expect(computed[i]!).toBeCloseTo(g.normals[i]!, 6);

    const engine = new NullEngine();
    const scene = new Scene(engine);
    const tile = createBevelledTile(scene, "tile");
    expect(tile.getTotalVertices()).toBe(g.positions.length / 3);
    expect(tile.getVerticesData(VertexBuffer.UVKind)?.length).toBe(g.uvs.length);
    const texture = textureFromImage(scene, "stoneTex", stoneTexture(1, 16), false);
    expect(texture.getSize().width).toBe(16);
    scene.dispose();
    engine.dispose();
  });

  it("G3b: Felder sind unterschiedlich gedreht (Sechstel-Schritte, fest je Feldnummer)", () => {
    const turns = Array.from({ length: 120 }, (_, i) => tileTurn(i));
    for (const t of turns) {
      expect(Number.isInteger(t)).toBe(true);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(6);
    }
    expect(new Set(turns).size).toBe(6);
    expect(Array.from({ length: 120 }, (_, i) => tileTurn(i))).toEqual(turns);
  });
});
