import { ArcRotateCamera, Matrix, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { buildBoardLayout, frontPairsFor, seatAngle } from "./boardLayout";
import { ARENA_FOCUS_HEIGHT, arenaBounds, fitSphere, labelScale, shiftForOcclusion } from "./boardFraming";

const data = loadGameData();
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);

/**
 * Bretter etwa wie auf der Partie-Seite bei 1280 × 720 und 1920 × 1080 (Brett-Bereich ohne Leisten), dazu ein
 * schmales Hochformat; unten jeweils die Wiedergabe-Leiste.
 */
const BOARDS = [
  { name: "1280 × 720", width: 925, height: 340, occluded: 52 },
  { name: "1920 × 1080", width: 1460, height: 640, occluded: 52 },
  { name: "Hochformat", width: 420, height: 600, occluded: 90 },
];

/** Bildschirmpunkte (x nach rechts, y nach unten) der Ecken einer Arena samt Figurenhöhe aus Sicht des Sitzes 0. */
function projectArena(board: (typeof BOARDS)[number], arenaId: string): { points: { x: number; y: number }[]; center: { x: number; y: number } } {
  const engine = new NullEngine({ renderWidth: board.width, renderHeight: board.height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 });
  const scene = new Scene(engine);
  const camera = new ArcRotateCamera("camera", seatAngle(0), 0.7, 40, Vector3.Zero(), scene);
  const bounds = arenaBounds(layout, arenaId)!;
  const framing = fitSphere(bounds.radius, { fovY: camera.fov, aspect: board.width / board.height, heightPx: board.height, occludedBottomPx: board.occluded });
  camera.setTarget(new Vector3(bounds.center.x, bounds.height, bounds.center.z), false, true, true);
  camera.alpha = seatAngle(0);
  camera.beta = 0.7;
  camera.radius = framing.radius;
  camera.targetScreenOffset.y = framing.screenOffsetY;
  const transform = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true));
  const viewport = camera.viewport.toGlobal(board.width, board.height);
  const project = (x: number, y: number, z: number): { x: number; y: number } => {
    const p = Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), transform, viewport);
    return { x: p.x, y: p.y };
  };
  const arena = layout.arenas.find((a) => a.id === arenaId)!;
  const points: { x: number; y: number }[] = [];
  for (const cell of arena.cells) {
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 3) * k;
      const x = cell.position.x + Math.cos(a);
      const z = cell.position.z + Math.sin(a);
      // Feldecke am Boden und Oberkante einer Figur samt Schild darüber.
      points.push(project(x, 0, z), project(x, 3.5, z));
    }
  }
  const center = project(arena.center.x, ARENA_FOCUS_HEIGHT, arena.center.z);
  engine.dispose();
  return { points, center };
}

describe("G1g2: Kamera in der Wiedergabe", () => {
  it("G1g2: die laufende Arena liegt ganz im sichtbaren Teil des Bretts (über der Wiedergabe-Leiste), für jede Arena und Brettgröße", () => {
    for (const board of BOARDS) {
      for (const arena of layout.arenas) {
        const { points } = projectArena(board, arena.id);
        for (const p of points) {
          expect(p.x, `${board.name} ${arena.id} x`).toBeGreaterThanOrEqual(0);
          expect(p.x, `${board.name} ${arena.id} x`).toBeLessThanOrEqual(board.width);
          expect(p.y, `${board.name} ${arena.id} y`).toBeGreaterThanOrEqual(0);
          expect(p.y, `${board.name} ${arena.id} y`).toBeLessThanOrEqual(board.height - board.occluded);
        }
      }
    }
  });

  it("G1g2: die Arena steht mittig im sichtbaren Teil und füllt ihn gut aus (nicht winzig)", () => {
    for (const board of BOARDS) {
      const visible = board.height - board.occluded;
      for (const arena of layout.arenas) {
        const { points, center } = projectArena(board, arena.id);
        expect(Math.abs(center.x - board.width / 2), `${board.name} ${arena.id}`).toBeLessThan(board.width * 0.02);
        expect(Math.abs(center.y - visible / 2), `${board.name} ${arena.id}`).toBeLessThan(visible * 0.12);
        const xs = points.map((p) => p.x);
        const ys = points.map((p) => p.y);
        const spanX = (Math.max(...xs) - Math.min(...xs)) / board.width;
        const spanY = (Math.max(...ys) - Math.min(...ys)) / visible;
        expect(Math.max(spanX, spanY), `${board.name} ${arena.id}`).toBeGreaterThan(0.5);
      }
    }
  });

  it("G1g2: ohne verdeckten Rand keine Verschiebung im Bild; mehr Verdeckung rückt die Kamera weiter weg", () => {
    const view = { fovY: 0.8, aspect: 2.7, heightPx: 340, occludedBottomPx: 0 };
    const free = fitSphere(6, view);
    expect(free.screenOffsetY).toBe(0);
    const covered = fitSphere(6, { ...view, occludedBottomPx: 60 });
    expect(covered.screenOffsetY).toBeGreaterThan(0);
    expect(covered.radius).toBeGreaterThan(free.radius);
    // Verdeckung wird begrenzt, damit immer ein Bild bleibt.
    expect(Number.isFinite(fitSphere(6, { ...view, occludedBottomPx: 5000 }).radius)).toBe(true);
    expect(arenaBounds(layout, "front:9-9")).toBeNull();
  });

  it("G1g2: Gesamtansicht während der Wiedergabe: ohne Leiste unverändert, mit Leiste weiter weg und nach oben verschoben", () => {
    const view = { fovY: 0.8, aspect: 2.7, heightPx: 340, occludedBottomPx: 0 };
    expect(shiftForOcclusion(38, view)).toEqual({ radius: 38, screenOffsetY: 0 });
    const shifted = shiftForOcclusion(38, { ...view, occludedBottomPx: 51 });
    expect(shifted.radius).toBeCloseTo(38 / 0.85, 6);
    expect(shifted.screenOffsetY).toBeCloseTo(0.15 * shifted.radius * Math.tan(0.4), 6);
  });
});

describe("G1g2: Beschriftungen auf dem Brett", () => {
  const view = { fovY: 0.8, heightPx: 340 };
  const pxOf = (distance: number, worldHeight: number, scale: number): number =>
    (worldHeight * scale * view.heightPx) / (2 * distance * Math.tan(view.fovY / 2));

  it("G1g2: Schilde erreichen auf dem Bildschirm die Mindesthöhe, solange die Höchstgröße reicht", () => {
    for (const distance of [18, 24, 30]) {
      const scale = labelScale(distance, view, 1.7 / 3, 20, 3);
      expect(pxOf(distance, 1.7 / 3, scale)).toBeGreaterThanOrEqual(19.99);
    }
  });

  it("G1g2: Schilde werden nie kleiner als ihre Grundgröße und nie größer als die Höchstgröße", () => {
    expect(labelScale(2, view, 1.7 / 3, 20, 3)).toBe(1);
    expect(labelScale(500, view, 1.7 / 3, 20, 3)).toBe(3);
    expect(labelScale(20, { fovY: 0.8, heightPx: 0 }, 1.7 / 3, 20, 3)).toBe(1);
  });

  it("G1g2: auf einem höheren Brett (1920 × 1080) braucht es weniger Vergrößerung als bei 1280 × 720", () => {
    expect(labelScale(30, { fovY: 0.8, heightPx: 640 }, 0.5, 20, 3)).toBeLessThan(labelScale(30, { fovY: 0.8, heightPx: 340 }, 0.5, 20, 3));
  });
});
