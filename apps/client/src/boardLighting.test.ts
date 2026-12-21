import { describe, expect, it } from "vitest";
import { seatAngle } from "./boardLayout";
import { type BoardLighting, boardLighting, horizontalBrightness, luminance, type Vec3 } from "./boardLighting";

const length = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
/** Höhenwinkel, unter dem das Licht von oben einfällt (Grad). */
const elevationDeg = (d: Vec3): number => (Math.asin(-d.y / length(d)) * 180) / Math.PI;
/** Waagrechte Richtung zur Lichtquelle (von der Szene aus) im Skalarprodukt mit der Richtung zur Kamera. */
function towardsCamera(d: Vec3, viewerAngle: number): number {
  const h = Math.hypot(d.x, d.z);
  return (-d.x / h) * Math.cos(viewerAngle) + (-d.z / h) * Math.sin(viewerAngle);
}

const seats = [0, 1, 2, 3].map((s) => ({ seat: s, angle: seatAngle(s), light: boardLighting(seatAngle(s)) }));

describe("G3a: Licht des Bretts", () => {
  it("G3a: warmes Hauptlicht, kühles Gegenlicht, Himmelslicht kühler als der Boden", () => {
    const l = boardLighting(seatAngle(0));
    expect(l.key.color.r).toBeGreaterThan(l.key.color.b + 0.3);
    expect(l.rim.color.b).toBeGreaterThan(l.rim.color.r + 0.3);
    expect(l.fill.sky.b).toBeGreaterThan(l.fill.sky.r);
    expect(luminance(l.fill.ground)).toBeLessThan(luminance(l.fill.sky));
  });

  it("G3a: Hauptlicht ist das stärkste Licht, Gegenlicht und Himmelslicht schwächer", () => {
    const l = boardLighting(seatAngle(0));
    expect(l.rim.intensity).toBeLessThan(l.key.intensity * 0.5);
    expect(l.fill.intensity).toBeLessThan(l.key.intensity * 0.5);
  });

  it("G3a: Dämmerung – Hauptlicht fällt schräg ein (30–45°), Gegenlicht flacher", () => {
    for (const { light } of seats) {
      expect(length(light.key.direction)).toBeCloseTo(1, 9);
      expect(length(light.rim.direction)).toBeCloseTo(1, 9);
      const key = elevationDeg(light.key.direction);
      expect(key).toBeGreaterThanOrEqual(30);
      expect(key).toBeLessThanOrEqual(45);
      expect(elevationDeg(light.rim.direction)).toBeLessThan(key);
      expect(elevationDeg(light.rim.direction)).toBeGreaterThan(10);
    }
  });

  it("G3a: Hauptlicht kommt von der Seite der Kamera, Gegenlicht von gegenüber – für jeden Sitz", () => {
    for (const { angle, light } of seats) {
      // Hauptlicht schräg von vorn: beleuchtete Seiten zum Betrachter, Schatten fallen vom Betrachter weg.
      const key = towardsCamera(light.key.direction, angle);
      expect(key).toBeGreaterThan(0.3);
      expect(key).toBeLessThan(0.9); // nicht genau aus der Kamera, sonst sieht man keine Schatten
      expect(towardsCamera(light.rim.direction, angle)).toBeLessThan(-0.5);
    }
  });

  it("G3a: Licht dreht mit dem Sitz des Betrachters mit (jeder Spieler sieht dasselbe Bild)", () => {
    const rotate = (v: Vec3, by: number): Vec3 => ({
      x: v.x * Math.cos(by) - v.z * Math.sin(by),
      y: v.y,
      z: v.x * Math.sin(by) + v.z * Math.cos(by),
    });
    const base = seats[0]!;
    for (const { angle, light } of seats) {
      const turned = rotate(base.light.key.direction, angle - base.angle);
      expect(light.key.direction.x).toBeCloseTo(turned.x, 9);
      expect(light.key.direction.y).toBeCloseTo(turned.y, 9);
      expect(light.key.direction.z).toBeCloseTo(turned.z, 9);
    }
  });

  it("G3a: weiche, lesbare Schatten – Felder im Schatten behalten mindestens 45 % ihrer Helligkeit", () => {
    const l: BoardLighting = boardLighting(seatAngle(0));
    expect(l.shadow.darkness).toBeGreaterThan(0.25);
    expect(l.shadow.darkness).toBeLessThan(0.7);
    const lit = horizontalBrightness(l, false);
    const shaded = horizontalBrightness(l, true);
    expect(shaded / lit).toBeGreaterThanOrEqual(0.45);
    // … aber der Schatten ist deutlich zu sehen.
    expect(shaded / lit).toBeLessThanOrEqual(0.8);
    // Felder werden nicht überstrahlt (StandardMaterial schneidet über 1 ab).
    expect(lit).toBeLessThan(1.1);
  });

  it("G3a: Schattenkarte als Zweierpotenz und höchstens 2048 Bildpunkte (Bildrate)", () => {
    const { mapSize } = boardLighting(seatAngle(0)).shadow;
    expect(Math.log2(mapSize) % 1).toBe(0);
    expect(mapSize).toBeLessThanOrEqual(2048);
  });

  it("G3a: Hintergrund dunkel und kühl wie in der Dämmerung", () => {
    const c = boardLighting(seatAngle(0)).clearColor;
    expect(luminance(c)).toBeLessThan(0.15);
    expect(c.b).toBeGreaterThanOrEqual(c.r);
  });
});
