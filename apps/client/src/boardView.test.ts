import { ArcRotateCamera, Matrix, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { buildBoardLayout, frontPairsFor, locationPosition, seatAngle, type BoardLayout } from "./boardLayout";
import { OWN_ARENAS_BETA, ownArenaIds, ownArenaPoints, ownArenasFraming, type ViewFraming } from "./boardFraming";

const data = loadGameData();
const config = { ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 };
const full = buildBoardLayout(config, frontPairsFor([false, false, false, false]), 4);
/** Brett, nachdem Sitz 2 ausgeschieden ist (drei Fronten, R-2.5). */
const three = buildBoardLayout(config, frontPairsFor([false, false, true, false]), 4);

/** Brett-Bereich der Partie-Seite (ohne Leisten), wie in `boardFraming.test.ts`. */
const BOARDS = [
  { name: "1280 × 720", width: 925, height: 340 },
  { name: "1920 × 1080", width: 1460, height: 640 },
  { name: "Hochformat", width: 420, height: 600 },
];

function reserveOf(layout: BoardLayout, viewer: number) {
  return Array.from({ length: config.reserveSlots }, (_, slot) => locationPosition(layout, viewer as 0, { zone: "reserve", slot })!);
}

/** Projektion wie die Kamera der Partie-Seite (Babylon, NullEngine). */
function projector(board: (typeof BOARDS)[number], viewer: number, framing: ViewFraming) {
  const engine = new NullEngine({ renderWidth: board.width, renderHeight: board.height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 });
  const scene = new Scene(engine);
  const camera = new ArcRotateCamera("camera", seatAngle(viewer), framing.beta, framing.radius, Vector3.Zero(), scene);
  camera.setTarget(new Vector3(framing.target.x, framing.target.y, framing.target.z), false, true, true);
  camera.alpha = seatAngle(viewer);
  camera.beta = framing.beta;
  camera.radius = framing.radius;
  const transform = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true));
  const viewport = camera.viewport.toGlobal(board.width, board.height);
  const fov = camera.fov;
  engine.dispose();
  return {
    fov,
    project: (x: number, y: number, z: number) => {
      const p = Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), transform, viewport);
      return { x: p.x, y: p.y };
    },
  };
}

const FOV = new ArcRotateCamera("c", 0, 0, 1, Vector3.Zero(), new Scene(new NullEngine())).fov;

/** Gesamtansicht vor G3d: Brettmitte, Abstand 1,75 × Brettradius, Neigung 0,95. */
function overview(layout: BoardLayout): ViewFraming {
  return { target: { x: 0, y: 0, z: 0 }, radius: layout.radius * 1.75, beta: 0.95 };
}

function median(values: number[]): number {
  const s = values.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Breite jedes Hexfelds der eigenen Arenen auf dem Bildschirm (Bildpunkte, Ecke zu Ecke waagrecht). */
function hexSizes(board: (typeof BOARDS)[number], layout: BoardLayout, viewer: number, framing: ViewFraming): number[] {
  const { project } = projector(board, viewer, framing);
  const ids = new Set(ownArenaIds(layout, viewer));
  const sizes: number[] = [];
  for (const arena of layout.arenas) {
    if (!ids.has(arena.id)) continue;
    for (const cell of arena.cells) {
      const xs: number[] = [];
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        xs.push(project(cell.position.x + Math.cos(a), 0, cell.position.z + Math.sin(a)).x);
      }
      sizes.push(Math.max(...xs) - Math.min(...xs));
    }
  }
  return sizes;
}

describe("G3d: Ansicht „Eigene Arenen“ beim Planen", () => {
  it("G3d: zählt die beiden eigenen Fronten und die Mitte, keine fremde Front", () => {
    for (let viewer = 0; viewer < 4; viewer++) {
      const ids = ownArenaIds(full, viewer);
      expect(ids).toHaveLength(3);
      expect(ids).toContain("center");
      for (const id of ids.filter((i) => i !== "center")) {
        const arena = full.arenas.find((a) => a.id === id)!;
        expect([arena.pair!.first, arena.pair!.second]).toContain(viewer);
      }
    }
  });

  it("G3d: nach einem Ausscheiden zählen die neuen eigenen Fronten (R-2.5)", () => {
    const ids = ownArenaIds(three, 1);
    expect(ids).toContain("center");
    expect(ids.filter((i) => i !== "center")).toHaveLength(2);
    expect(ownArenaIds(three, 2)).toEqual(["center"]);
  });

  it("G3d: eigene Fronten, Mitte und Reserve liegen samt Figurenhöhe ganz im Bild, für jeden Sitz, jede Brettgröße und nach einem Ausscheiden", () => {
    for (const board of BOARDS) {
      for (const [layout, viewer] of [0, 1, 2, 3].flatMap((v) => [[full, v], [three, v]] as const)) {
        const reserve = reserveOf(layout, viewer);
        const framing = ownArenasFraming(layout, viewer, seatAngle(viewer), reserve, { fovY: FOV, aspect: board.width / board.height });
        const { project } = projector(board, viewer, framing);
        for (const p of ownArenaPoints(layout, viewer, reserve)) {
          const s = project(p.x, p.y, p.z);
          expect(s.x, `${board.name} Sitz ${viewer}`).toBeGreaterThanOrEqual(-0.5);
          expect(s.x, `${board.name} Sitz ${viewer}`).toBeLessThanOrEqual(board.width + 0.5);
          expect(s.y, `${board.name} Sitz ${viewer}`).toBeGreaterThanOrEqual(-0.5);
          expect(s.y, `${board.name} Sitz ${viewer}`).toBeLessThanOrEqual(board.height + 0.5);
        }
      }
    }
  });

  it("G3d: die Ansicht füllt das Brett (kein breiter leerer Rand) und steht mittig", () => {
    for (const board of BOARDS) {
      const reserve = reserveOf(full, 0);
      const framing = ownArenasFraming(full, 0, seatAngle(0), reserve, { fovY: FOV, aspect: board.width / board.height });
      const { project } = projector(board, 0, framing);
      const pts = ownArenaPoints(full, 0, reserve).map((p) => project(p.x, p.y, p.z));
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const fillX = (Math.max(...xs) - Math.min(...xs)) / board.width;
      const fillY = (Math.max(...ys) - Math.min(...ys)) / board.height;
      // Eine Richtung stößt an den Rand (bis auf den Zuschlag), die andere bleibt höchstens dort, wo das Seitenverhältnis es verlangt.
      expect(Math.max(fillX, fillY), board.name).toBeGreaterThan(0.9);
      // Waagrecht mittig (die Ansicht ist zur Blickachse symmetrisch).
      expect(Math.abs((Math.max(...xs) + Math.min(...xs)) / 2 - board.width / 2), board.name).toBeLessThan(board.width * 0.02);
    }
  });

  it("G3d: Hexfeld bei 1280 × 720 deutlich größer als in der Gesamtansicht (heute etwa 25 Bildpunkte)", () => {
    const board = BOARDS[0]!;
    const before = hexSizes(board, full, 0, overview(full));
    const framing = ownArenasFraming(full, 0, seatAngle(0), reserveOf(full, 0), { fovY: FOV, aspect: board.width / board.height });
    const after = hexSizes(board, full, 0, framing);
    // Gemessen (2026-12-22): vorher Median 21 Bildpunkte, nachher 41; das kleinste (hinterste) Feld 26 statt 16.
    expect(median(before)).toBeLessThan(30);
    expect(median(after)).toBeGreaterThan(median(before) * 1.8);
    expect(median(after)).toBeGreaterThan(35);
    expect(Math.min(...after)).toBeGreaterThan(Math.min(...before) * 1.4);
    expect(OWN_ARENAS_BETA).toBeLessThan(0.95);
  });
});
