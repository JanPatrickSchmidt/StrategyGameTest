import { ArcRotateCamera, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { angleDelta, glideCamera } from "./cameraGlide";

function makeCamera(alpha: number): { camera: ArcRotateCamera; dispose: () => void } {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const camera = new ArcRotateCamera("camera", alpha, 0.95, 40, Vector3.Zero(), scene);
  return { camera, dispose: () => engine.dispose() };
}

describe("glideCamera", () => {
  it("C4d: die Kamera behält beim Gleiten zur Arena und zurück ihren Blickwinkel (alpha)", () => {
    const { camera, dispose } = makeCamera(0.8);
    const arena = { target: new Vector3(14, 0, -9), radius: 18, beta: 0.7 };
    let settled = false;
    for (let i = 0; i < 400 && !settled; i++) settled = glideCamera(camera, arena, 16);
    expect(settled).toBe(true);
    expect(camera.alpha).toBeCloseTo(0.8, 9);
    expect(camera.radius).toBeCloseTo(18, 1);
    expect(camera.beta).toBeCloseTo(0.7, 2);
    expect(Vector3.Distance(camera.target, arena.target)).toBeLessThan(0.05);
    const overview = { target: Vector3.Zero(), radius: 35, beta: 0.95 };
    settled = false;
    for (let i = 0; i < 400 && !settled; i++) settled = glideCamera(camera, overview, 16);
    expect(settled).toBe(true);
    expect(camera.alpha).toBeCloseTo(0.8, 9);
    dispose();
  });

  it("C4d: ohne Neigung im Ziel bleibt die Neigung, ein großer Zeitschritt landet direkt am Ziel", () => {
    const { camera, dispose } = makeCamera(-2.1);
    camera.beta = 0.5;
    const settled = glideCamera(camera, { target: new Vector3(3, 0, 4), radius: 20 }, 100_000);
    expect(settled).toBe(true);
    expect(camera.beta).toBeCloseTo(0.5, 9);
    expect(camera.alpha).toBeCloseTo(-2.1, 9);
    dispose();
  });

  it("G1g2: die Bildverschiebung gleitet mit zum Ziel und zurück auf 0 in der Übersicht", () => {
    const { camera, dispose } = makeCamera(0.3);
    let settled = false;
    for (let i = 0; i < 400 && !settled; i++) settled = glideCamera(camera, { target: new Vector3(5, 1, 2), radius: 20, beta: 0.7, screenOffsetY: 1.5 }, 16);
    expect(settled).toBe(true);
    expect(camera.targetScreenOffset.y).toBeCloseTo(1.5, 1);
    settled = false;
    for (let i = 0; i < 400 && !settled; i++) settled = glideCamera(camera, { target: Vector3.Zero(), radius: 35, beta: 0.95 }, 16);
    expect(settled).toBe(true);
    expect(Math.abs(camera.targetScreenOffset.y)).toBeLessThan(0.02);
    expect(camera.alpha).toBeCloseTo(0.3, 9);
    dispose();
  });

  it("G3d: mit Blickwinkel im Ziel dreht die Kamera auf kürzestem Weg zurück in die eigene Ecke", () => {
    const { camera, dispose } = makeCamera(3.0);
    const goal = { target: new Vector3(4, 1, -4), radius: 16, beta: 0.9, alpha: -3.0 };
    let settled = false;
    let steps = 0;
    for (; steps < 400 && !settled; steps++) {
      settled = glideCamera(camera, goal, 16);
      // Kürzester Weg über ±π: die Kamera bleibt nahe π und läuft nicht über 0 zurück.
      expect(Math.abs(Math.cos(camera.alpha) + 1)).toBeLessThan(0.02);
    }
    expect(settled).toBe(true);
    expect(Math.abs(angleDelta(camera.alpha, -3.0))).toBeLessThan(0.005);
    expect(camera.radius).toBeCloseTo(16, 1);
    expect(angleDelta(0.1, -0.1)).toBeCloseTo(-0.2, 9);
    expect(angleDelta(3.0, -3.0)).toBeCloseTo(2 * Math.PI - 6, 9);
    dispose();
  });
});
