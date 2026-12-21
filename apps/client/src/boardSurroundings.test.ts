import { NullEngine, Scene, StandardMaterial, TransformNode, VertexBuffer } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { buildBoardLayout, frontPairsFor, locationPosition, seatPillarPosition } from "./boardLayout";
import { deltaE, earthTexture, meanColor, type Rgb, STONE, stoneTexture } from "./boardSurfaces";
import { textureFromImage } from "./boardSurfaceMeshes";
import {
  ASH_COLOR,
  distanceFromCenter,
  GROUND_RADIUS_FACTOR,
  groundOutline,
  hazeAmount,
  hazeRange,
  insideOutline,
  keepOuts,
  MAX_BOULDER_HEIGHT,
  OBELISK,
  OBELISK_STONE,
  obeliskParts,
  obeliskShaftHeight,
  RESERVE_STONE,
  ROCK_TONES,
  SEAT_LABEL_HALF_HEIGHT,
  SEAT_LABEL_Y,
  surroundingDebris,
} from "./boardSurroundings";
import { createCliffMesh, createGroundMesh, createObelisk, createRockSource } from "./boardSurroundingMeshes";
import type { PlayerIndex } from "@game/engine";

const data = loadGameData();
const config = { ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 };
const startLife = data.config.startingLife;
const layouts = [
  [false, false, false, false],
  [false, true, false, false],
  [false, true, false, true],
].map((eliminated) => buildBoardLayout(config, frontPairsFor(eliminated), 4));
const full = layouts[0]!;
const R = full.radius;

function luminance(c: Rgb): number {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

describe("G3c: Umgebung um die Arenen", () => {
  it("G3c: Gelände-Rand ist unregelmäßig statt rund, deterministisch, und alles Lesbare liegt weit innen", () => {
    const outline = groundOutline(R);
    expect(groundOutline(R)).toEqual(outline);
    expect(groundOutline(R, 9)).not.toEqual(outline);
    const radii = outline.map(distanceFromCenter);
    const mean = R * GROUND_RADIUS_FACTOR;
    expect(Math.min(...radii)).toBeGreaterThan(mean * 0.85);
    expect(Math.max(...radii)).toBeLessThan(mean * 1.15);
    // kein Kreis: der Radius schwankt sichtbar
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(mean * 0.08);
    for (const keep of keepOuts(full)) {
      expect(insideOutline(outline, keep.at)).toBe(true);
      expect(distanceFromCenter(keep.at)).toBeLessThan(Math.min(...radii) - 0.4 * R);
    }
  });

  it("G3c: Felsen, Geröll und Asche – deterministisch, auf dem Gelände, nie auf Feldern, Säulen, Reserve oder Schildern", () => {
    for (const layout of layouts) {
      const outline = groundOutline(layout.radius);
      const debris = surroundingDebris(layout, outline);
      expect(surroundingDebris(layout, outline)).toEqual(debris);
      const count = (kind: string): number => debris.filter((d) => d.kind === kind).length;
      expect(count("boulder")).toBeGreaterThanOrEqual(20);
      expect(count("rubble")).toBeGreaterThanOrEqual(40);
      expect(count("ash")).toBeGreaterThanOrEqual(8);
      const blocked = keepOuts(layout);
      expect(blocked.filter((k) => k.what === "pillar")).toHaveLength(4);
      for (const piece of debris) {
        const reach = Math.max(piece.size.x, piece.size.z);
        expect(insideOutline(outline, piece.at)).toBe(true);
        for (const k of blocked) expect(Math.hypot(piece.at.x - k.at.x, piece.at.z - k.at.z)).toBeGreaterThanOrEqual(k.radius + reach - 1e-9);
        if (piece.kind !== "ash") expect(piece.size.y).toBeLessThanOrEqual(MAX_BOULDER_HEIGHT);
        expect(piece.tone).toBeLessThan(ROCK_TONES.length);
      }
    }
  });

  it("G3c: freizuhaltende Stellen decken jedes Feld, jede Säule und jeden Reserve-Platz ab", () => {
    const blocked = keepOuts(full);
    const covered = (x: number, z: number): boolean => blocked.some((k) => Math.hypot(x - k.at.x, z - k.at.z) < k.radius);
    for (const arena of full.arenas) for (const cell of arena.cells) expect(covered(cell.position.x, cell.position.z)).toBe(true);
    for (let seat = 0; seat < 4; seat++) {
      const pillar = seatPillarPosition(full, seat)!;
      expect(covered(pillar.x, pillar.z)).toBe(true);
      for (let slot = 0; slot < config.reserveSlots; slot++) {
        const pos = locationPosition(full, seat as PlayerIndex, { zone: "reserve", slot })!;
        expect(covered(pos.x, pos.z)).toBe(true);
      }
    }
  });

  it("G3c: Obelisk – Höhe = Leben bleibt ablesbar, Farbband oben am Schaft, Spitze unter dem Sitz-Schild", () => {
    expect(obeliskShaftHeight(0, startLife)).toBeCloseTo(OBELISK.shaftMin);
    expect(obeliskShaftHeight(-5, startLife)).toBeCloseTo(OBELISK.shaftMin);
    expect(obeliskShaftHeight(startLife, startLife)).toBeCloseTo(OBELISK.shaftMin + OBELISK.shaftPerStartLife);
    // gleichmäßig: jeder Lebenspunkt gleich viel Höhe, mehr Leben = höher
    const step = obeliskShaftHeight(1, startLife) - obeliskShaftHeight(0, startLife);
    for (let life = 1; life <= startLife; life++) {
      expect(obeliskShaftHeight(life, startLife) - obeliskShaftHeight(life - 1, startLife)).toBeCloseTo(step);
    }
    // halbes Leben = halber Weg zwischen leer und voll (wie die alte Säule)
    expect(obeliskShaftHeight(startLife / 2, startLife)).toBeCloseTo(OBELISK.shaftMin + OBELISK.shaftPerStartLife / 2);
    for (const life of [0, 1, 7, startLife / 2, startLife]) {
      const p = obeliskParts(life, startLife);
      expect(p.shaft.bottom).toBeCloseTo(p.plinth.top);
      expect(p.band.top).toBeCloseTo(p.shaft.top);
      expect(p.band.bottom).toBeGreaterThanOrEqual(p.shaft.bottom);
      expect(p.cap.bottom).toBeCloseTo(p.shaft.top);
    }
    const top = obeliskParts(startLife, startLife).cap.top;
    expect(top).toBeLessThan(SEAT_LABEL_Y - SEAT_LABEL_HALF_HEIGHT);
  });

  it("G3c: Dunst nur am Rand – Brett, Säulen und Figuren bleiben bei jeder Kameraentfernung klar", () => {
    const outline = groundOutline(R);
    const nearest = Math.min(...outline.map(distanceFromCenter));
    for (const cameraDistance of [12, 20, R * 1.75, 60, 80]) {
      const range = hazeRange(cameraDistance, R);
      // Alles innerhalb des Brett-Radius ist höchstens `cameraDistance + R` von der Kamera entfernt (Dreiecksungleichung).
      expect(hazeAmount(cameraDistance + R, range)).toBe(0);
      for (const keep of keepOuts(full)) expect(distanceFromCenter(keep.at)).toBeLessThanOrEqual(R);
      // gegenüberliegender Geländerand: leichter, aber sichtbarer Dunst
      const far = hazeAmount(cameraDistance + nearest, range);
      expect(far).toBeGreaterThan(0.25);
      expect(far).toBeLessThan(0.8);
    }
    expect(hazeAmount(5, { start: 10, end: 20 })).toBe(0);
    expect(hazeAmount(15, { start: 10, end: 20 })).toBeCloseTo(0.5);
    expect(hazeAmount(25, { start: 10, end: 20 })).toBe(1);
  });

  it("G3c: Farben – Reserve-Platten unterscheidbar von freien Feldern, Felsen dunkler, Asche zwischen Erde und Stein, Obelisk heller", () => {
    expect(deltaE(RESERVE_STONE, STONE)).toBeGreaterThanOrEqual(10);
    expect(luminance(RESERVE_STONE)).toBeLessThan(luminance(STONE));
    for (const tone of ROCK_TONES) expect(luminance(tone)).toBeLessThan(luminance(STONE));
    const earth = meanColor(earthTexture());
    expect(luminance(ASH_COLOR)).toBeGreaterThan(luminance(earth));
    expect(luminance(ASH_COLOR)).toBeLessThan(luminance(STONE));
    // Asche ist grau: weniger warm als die Erde
    expect(ASH_COLOR.r - ASH_COLOR.b).toBeLessThan(earth.r - earth.b);
    expect(luminance(OBELISK_STONE)).toBeGreaterThan(luminance(STONE));
  });

  it("G3c: Babylon-Bau – Gelände nach oben, Abbruch nach außen, Felsen-Vorlage normiert, Obelisk folgt dem Leben", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const outline = groundOutline(R);

    const ground = createGroundMesh(scene, "ground", outline);
    expect(ground.getTotalVertices()).toBe(outline.length + 1);
    const gn = ground.getVerticesData(VertexBuffer.NormalKind)!;
    for (let i = 0; i < gn.length; i += 3) expect(gn[i + 1]).toBeCloseTo(1);

    const cliff = createCliffMesh(scene, "cliff", outline);
    const cp = cliff.getVerticesData(VertexBuffer.PositionKind)!;
    const cn = cliff.getVerticesData(VertexBuffer.NormalKind)!;
    let outward = 0;
    for (let i = 0; i < cp.length; i += 3) if (cp[i]! * cn[i]! + cp[i + 2]! * cn[i + 2]! > 0) outward++;
    expect(outward).toBe(cp.length / 3);

    for (let shape = 0; shape < 3; shape++) {
      const rock = createRockSource(scene, `rock${shape}`, shape);
      const box = rock.getBoundingInfo().boundingBox;
      expect(box.minimum.x).toBeCloseTo(-1);
      expect(box.maximum.x).toBeCloseTo(1);
      expect(box.maximum.y).toBeCloseTo(1);
      expect(box.minimum.y).toBeCloseTo(-0.2);
    }

    // Obelisk: Teile auf den Höhen aus `obeliskParts`; das Brett entsorgen lässt gemeinsamen Stein und Textur stehen.
    const stoneTex = textureFromImage(scene, "stoneTex", stoneTexture(), false);
    const stone = new StandardMaterial("stone", scene);
    stone.diffuseTexture = stoneTex;
    const band = new StandardMaterial("band", scene);
    const board = new TransformNode("board", scene);
    const obelisk = createObelisk(scene, "player0", stone, band, 0);
    obelisk.root.parent = board;
    for (const life of [0, 12, startLife]) {
      obelisk.setLife(life, startLife);
      const p = obeliskParts(life, startLife);
      const [plinth, shaft, bandMesh, cap] = obelisk.parts;
      for (const [mesh, span] of [
        [plinth!, p.plinth],
        [shaft!, p.shaft],
        [bandMesh!, p.band],
        [cap!, p.cap],
      ] as const) {
        mesh.computeWorldMatrix(true);
        mesh.refreshBoundingInfo();
        const box = mesh.getBoundingInfo().boundingBox;
        expect(box.minimumWorld.y).toBeCloseTo(span.bottom, 3);
        expect(box.maximumWorld.y).toBeCloseTo(span.top, 3);
      }
    }
    expect(obelisk.parts[2]!.material).toBe(band);
    expect(obelisk.parts[3]!.material).toBe(band);
    board.dispose(false, false);
    expect(obelisk.parts.every((m) => m.isDisposed())).toBe(true);
    expect(scene.materials).toContain(stone);
    expect(scene.textures).toContain(stoneTex);
    engine.dispose();
  });
});
