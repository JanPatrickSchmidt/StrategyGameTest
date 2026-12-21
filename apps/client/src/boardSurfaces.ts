/**
 * G3b: Oberflächen des Bretts als reine Beschreibung (ohne Babylon): Textur-Erzeuger für abgenutzten Stein und
 * erdigen Boden, Farben der Felder (Stein, Zonen, Mitte), Farbabstand und die Form eines Hexfelds mit Fase.
 * `scene.ts` und `figureGalleryRenderer.ts` setzen das in Babylon-Texturen und -Meshes um.
 *
 * Die Texturen sind deterministisch: Zufall nur über einen eigenen Seed-Generator (kein `Math.random`), gleicher
 * Seed = gleiche Bildpunkte. Die Stein-Textur ist farblos (Grautöne um Weiß); die Farbe des Feldes kommt wie bisher
 * aus dem Material (Babylon multipliziert Textur und Materialfarbe). So bleiben Zonenfarben und die Farbe der
 * gehaltenen Mitte unverändert steuerbar.
 *
 * Nach `docs/stil/visuelle-richtung.md`: gedeckter, abgenutzter Untergrund; Lesbarkeit geht vor.
 */

import { playerColorHex } from "./playerColors";

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/** Bild im RGBA-Format (je Bildpunkt 4 Bytes, Zeile für Zeile). */
export interface TextureImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

// ---------------------------------------------------------------------------------------------------------------
// Farben der Felder
// ---------------------------------------------------------------------------------------------------------------

/** Grundfarbe der Steinfelder (Materialfarbe; die Textur dunkelt sie leicht ab). */
export const STONE: Rgb = { r: 0.47, g: 0.44, b: 0.4 };
/** Farbe der Fugen unter den Feldern. */
export const EDGE: Rgb = { r: 0.11, g: 0.1, b: 0.09 };
/** Anteil der Spielerfarbe an den Zonenfeldern. */
export const ZONE_TINT = 0.42;
/** Anteil der Farbe des Halters an den freien Feldern der Mitte (R-10). */
export const CENTER_HELD_TINT = 0.3;
/** Farbe des Bodens (Materialfarbe; die Erd-Textur bringt die Töne mit, daher neutral). */
export const GROUND_TINT: Rgb = { r: 1, g: 1, b: 1 };

export function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

export function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}

export function scaleRgb(c: Rgb, f: number): Rgb {
  return { r: c.r * f, g: c.g * f, b: c.b * f };
}

/** Materialfarbe der Zonenfelder eines Spielers. */
export function zoneColor(player: number): Rgb {
  return mixRgb(STONE, hexToRgb(playerColorHex(player)), ZONE_TINT);
}

/** Materialfarbe der freien Felder der Mitte: Stein, oder mit der Farbe des Halters getönt. */
export function centerFreeColor(holder: number | null): Rgb {
  return holder === null ? STONE : mixRgb(STONE, hexToRgb(playerColorHex(holder)), CENTER_HELD_TINT);
}

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Farbe im CIE-Lab-Raum (Weißpunkt D65); Eingabe als sRGB 0–1. */
export function toLab(c: Rgb): { l: number; a: number; b: number } {
  const r = srgbToLinear(c.r);
  const g = srgbToLinear(c.g);
  const b = srgbToLinear(c.b);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

/** Farbabstand ΔE (CIE76). Ab etwa 10 sind zwei Flächen nebeneinander klar verschieden. */
export function deltaE(a: Rgb, b: Rgb): number {
  const p = toLab(a);
  const q = toLab(b);
  return Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b);
}

// ---------------------------------------------------------------------------------------------------------------
// Zufall und Rauschen
// ---------------------------------------------------------------------------------------------------------------

/** Kleiner Seed-Generator (mulberry32): gleiche Zahlenfolge für gleichen Seed. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Wertrauschen auf einem Gitter mit `period` Zellen je Richtung (kachelbar): Ergebnis 0–1. */
function valueNoise(x: number, y: number, period: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = smooth(x - x0);
  const ty = smooth(y - y0);
  const w = (v: number): number => ((v % period) + period) % period;
  const a = hash2(w(x0), w(y0), seed);
  const b = hash2(w(x0 + 1), w(y0), seed);
  const c = hash2(w(x0), w(y0 + 1), seed);
  const d = hash2(w(x0 + 1), w(y0 + 1), seed);
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}

/** Mehrere Lagen Wertrauschen (fBm), kachelbar über das ganze Bild (u, v in 0–1): Ergebnis etwa 0–1. */
function fbm(u: number, v: number, baseCells: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let cells = baseCells;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(u * cells, v * cells, cells, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    cells *= 2;
  }
  return sum / norm;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// ---------------------------------------------------------------------------------------------------------------
// Hexfeld: Form und Lage der Textur
// ---------------------------------------------------------------------------------------------------------------

/** Außenradius eines Feldes (Ecke bis Mitte) bei Hexgröße 1; die Fuge dazwischen bleibt sichtbar. */
export const TILE_RADIUS = 0.9;
/** Höhe eines Feldes. */
export const TILE_HEIGHT = 0.12;
/** So viel kleiner (Radius) ist die Oberseite als der Fuß der Fase. */
export const TILE_BEVEL = 0.1;
/** So weit fällt die Fase nach unten ab. */
export const TILE_BEVEL_DROP = 0.05;

/**
 * Lage im Hexfeld für eine Texturkoordinate: 0 in der Mitte, 1 an der Außenkante (Fuß der Fase). Die Textur liegt
 * von oben auf dem Feld (u nach +x, v nach +z, Feld füllt 0–1), Ecken auf der x-Achse wie bei `bevelledHexGeometry`.
 */
export function hexEdgeDistance(u: number, v: number): number {
  const x = (u - 0.5) * 2;
  const z = (v - 0.5) * 2;
  const apothem = Math.cos(Math.PI / 6);
  let d = 0;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    d = Math.max(d, Math.abs(x * Math.cos(a) + z * Math.sin(a)));
  }
  return d / apothem;
}

/** Lage der Oberkante der Fase in `hexEdgeDistance`. */
export const TOP_EDGE = (TILE_RADIUS - TILE_BEVEL) / TILE_RADIUS;

export interface MeshGeometry {
  readonly positions: number[];
  readonly normals: number[];
  readonly uvs: number[];
  readonly indices: number[];
}

/**
 * Hexfeld mit Fase: flache Oberseite (Radius `radius - bevel`), schräge Fase nach außen bis `radius`, darunter senkrechte
 * Seiten bis zum Boden des Feldes. Flach schattiert (eigene Ecken je Fläche). Ecken liegen auf der x-Achse (wie bei
 * Babylons Zylinder mit 6 Seiten). Mittelpunkt in der Mitte der Höhe. Die Dreiecke sind so gedreht, dass Babylons
 * `VertexData.ComputeNormals` dieselben Normalen ergibt (Vorderseite außen).
 */
export function bevelledHexGeometry(
  radius = TILE_RADIUS,
  height = TILE_HEIGHT,
  bevel = TILE_BEVEL,
  bevelDrop = TILE_BEVEL_DROP,
): MeshGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const top = height / 2;
  const shoulder = top - bevelDrop;
  const bottom = -height / 2;
  const inner = radius - bevel;
  const corner = (r: number, k: number, y: number): [number, number, number] => {
    const a = (k * Math.PI) / 3;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const addVertex = (p: [number, number, number], n: [number, number, number]): number => {
    positions.push(p[0], p[1], p[2]);
    normals.push(n[0], n[1], n[2]);
    uvs.push(p[0] / (2 * radius) + 0.5, p[2] / (2 * radius) + 0.5);
    return positions.length / 3 - 1;
  };
  const addTriangle = (i1: number, i2: number, i3: number, n: [number, number, number]): void => {
    const p = (i: number): [number, number, number] => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
    const [a, b, c] = [p(i1), p(i2), p(i3)];
    const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const w = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const cross = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const dot = cross[0]! * n[0] + cross[1]! * n[1] + cross[2]! * n[2];
    if (dot >= 0) indices.push(i1, i2, i3);
    else indices.push(i1, i3, i2);
  };
  const normalize = (v: [number, number, number]): [number, number, number] => {
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  };

  // Oberseite
  const up: [number, number, number] = [0, 1, 0];
  const center = addVertex([0, top, 0], up);
  const ring: number[] = [];
  for (let k = 0; k < 6; k++) ring.push(addVertex(corner(inner, k, top), up));
  for (let k = 0; k < 6; k++) addTriangle(center, ring[k]!, ring[(k + 1) % 6]!, up);

  // Fase und Seiten: je Kante eine Fläche
  for (let k = 0; k < 6; k++) {
    const mid = ((k + 0.5) * Math.PI) / 3;
    const out: [number, number] = [Math.cos(mid), Math.sin(mid)];
    // Normale der Fase: nach außen geneigt um den Winkel aus Breite (Abstand der Kanten) und Abfall.
    const run = bevel * Math.cos(Math.PI / 6);
    const bevelNormal = normalize([out[0] * bevelDrop, run, out[1] * bevelDrop]);
    const a = addVertex(corner(inner, k, top), bevelNormal);
    const b = addVertex(corner(inner, k + 1, top), bevelNormal);
    const c = addVertex(corner(radius, k + 1, shoulder), bevelNormal);
    const d = addVertex(corner(radius, k, shoulder), bevelNormal);
    addTriangle(a, b, c, bevelNormal);
    addTriangle(a, c, d, bevelNormal);

    const sideNormal: [number, number, number] = [out[0], 0, out[1]];
    const e = addVertex(corner(radius, k, shoulder), sideNormal);
    const f = addVertex(corner(radius, k + 1, shoulder), sideNormal);
    const g = addVertex(corner(radius, k + 1, bottom), sideNormal);
    const h = addVertex(corner(radius, k, bottom), sideNormal);
    addTriangle(e, f, g, sideNormal);
    addTriangle(e, g, h, sideNormal);
  }
  return { positions, normals, uvs, indices };
}

/** Drehung eines Feldes in Sechstel-Schritten (0–5), aus seiner Nummer: dieselbe Textur sieht je Feld anders aus. */
export function tileTurn(index: number): number {
  return Math.floor(hash2(index, 17, 4242) * 6);
}

// ---------------------------------------------------------------------------------------------------------------
// Texturen
// ---------------------------------------------------------------------------------------------------------------

/** Kantenlänge der erzeugten Texturen in Bildpunkten. */
export const TEXTURE_SIZE = 256;

/** Risse als Liste von Bildpunkten (Zufallswege von der Kante nach innen). */
function crackMask(size: number, rand: () => number, count: number): Float32Array {
  const mask = new Float32Array(size * size);
  for (let c = 0; c < count; c++) {
    // Start nahe der Oberkante der Fase, Richtung grob zur Mitte
    const start = rand() * Math.PI * 2;
    const r0 = TOP_EDGE * 0.48;
    let x = 0.5 + Math.cos(start) * r0;
    let y = 0.5 + Math.sin(start) * r0;
    let dir = start + Math.PI + (rand() - 0.5) * 1.2;
    const length = 0.12 + rand() * 0.22;
    const steps = Math.round(length * size);
    for (let s = 0; s < steps; s++) {
      dir += (rand() - 0.5) * 0.7;
      x += (Math.cos(dir) / size) * 1;
      y += (Math.sin(dir) / size) * 1;
      const strength = 1 - s / steps; // Riss läuft nach innen aus
      const px = Math.round(x * size);
      const py = Math.round(y * size);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const qx = px + ox;
          const qy = py + oy;
          if (qx < 0 || qy < 0 || qx >= size || qy >= size) continue;
          const weight = ox === 0 && oy === 0 ? 1 : 0.35;
          const i = qy * size + qx;
          mask[i] = Math.max(mask[i]!, strength * weight);
        }
      }
      // gelegentlich eine Abzweigung
      if (rand() < 0.015) dir += (rand() - 0.5) * 1.6;
    }
  }
  return mask;
}

/**
 * Abgenutzter Stein für die Oberseite eines Hexfelds (farblos, Grautöne): feine Körnung, größere Flecken,
 * dunklere, ausgebrochene Kanten, eine dunklere Fase und einige Risse. Helligkeit in der Fläche im Mittel etwa 0,85 (Oberseite ohne Fase).
 */
export function stoneTexture(seed = 1, size = TEXTURE_SIZE): TextureImage {
  const data = new Uint8Array(size * size * 4);
  const rand = seededRandom(seed);
  const cracks = crackMask(size, rand, 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size;
      const v = (py + 0.5) / size;
      const grain = fbm(u, v, 48, 2, seed + 11); // feine Körnung
      const blotch = fbm(u, v, 6, 3, seed + 23); // große Flecken
      const chip = fbm(u, v, 20, 2, seed + 37); // Ausbrüche an der Kante
      let value = 0.89 + (blotch - 0.5) * 0.2 + (grain - 0.5) * 0.16;
      const d = hexEdgeDistance(u, v);
      // Kante der Oberseite: abgerieben und dunkler, mit unregelmäßigen Ausbrüchen
      const wearStart = TOP_EDGE - 0.14 - chip * 0.1;
      if (d > wearStart) value -= Math.min(1, (d - wearStart) / 0.14) * 0.12;
      if (d > TOP_EDGE - 0.04 && chip > 0.58) value -= 0.12;
      // Fase und Seiten: dunkler
      if (d >= TOP_EDGE) value = 0.62 + (grain - 0.5) * 0.12 + (blotch - 0.5) * 0.08;
      value -= cracks[py * size + px]! * 0.3;
      // ein Hauch Wärme und Kälte im Stein, sonst farblos
      const warm = (blotch - 0.5) * 0.04;
      const i = (py * size + px) * 4;
      data[i] = Math.round(clamp01(value + warm) * 255);
      data[i + 1] = Math.round(clamp01(value) * 255);
      data[i + 2] = Math.round(clamp01(value - warm) * 255);
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

const EARTH_DARK: Rgb = { r: 0.12, g: 0.105, b: 0.09 };
const EARTH_LIGHT: Rgb = { r: 0.26, g: 0.225, b: 0.18 };
const ASH: Rgb = { r: 0.24, g: 0.235, b: 0.225 };
const PEBBLE: Rgb = { r: 0.36, g: 0.33, b: 0.29 };

/**
 * Erdiger Boden (farbig, kachelbar in beide Richtungen): dunkle und hellere Erde, graue Ascheflecken,
 * kleine helle Steinchen. Gedeckt und dunkler als die Felder, damit die Arenen davor stehen.
 */
export function earthTexture(seed = 2, size = TEXTURE_SIZE): TextureImage {
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = (px + 0.5) / size;
      const v = (py + 0.5) / size;
      const soil = fbm(u, v, 4, 4, seed + 5);
      const ash = fbm(u, v, 3, 3, seed + 9);
      const grain = fbm(u, v, 64, 1, seed + 13);
      let c = mixRgb(EARTH_DARK, EARTH_LIGHT, clamp01((soil - 0.3) * 1.6));
      c = mixRgb(c, ASH, clamp01((ash - 0.6) * 4) * 0.6);
      c = scaleRgb(c, 0.94 + grain * 0.12);
      const pebble = valueNoise(u * 96, v * 96, 96, seed + 17);
      if (pebble > 0.9) c = mixRgb(c, PEBBLE, clamp01((pebble - 0.9) * 10));
      const i = (py * size + px) * 4;
      data[i] = Math.round(clamp01(c.r) * 255);
      data[i + 1] = Math.round(clamp01(c.g) * 255);
      data[i + 2] = Math.round(clamp01(c.b) * 255);
      data[i + 3] = 255;
    }
  }
  return { width: size, height: size, data };
}

/** Mittlere Farbe (0–1) aller Bildpunkte, für die `include(u, v)` gilt (ohne Angabe: alle). */
export function meanColor(img: TextureImage, include?: (u: number, v: number) => boolean): Rgb {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let py = 0; py < img.height; py++) {
    for (let px = 0; px < img.width; px++) {
      if (include && !include((px + 0.5) / img.width, (py + 0.5) / img.height)) continue;
      const i = (py * img.width + px) * 4;
      r += img.data[i]!;
      g += img.data[i + 1]!;
      b += img.data[i + 2]!;
      n++;
    }
  }
  return n === 0 ? { r: 0, g: 0, b: 0 } : { r: r / n / 255, g: g / n / 255, b: b / n / 255 };
}

/** Wie das Feld im Mittel aussieht: Materialfarbe mal mittlere Farbe der Oberseite der Stein-Textur. */
export function shownTileColor(material: Rgb, stone: TextureImage): Rgb {
  const m = meanColor(stone, (u, v) => hexEdgeDistance(u, v) < TOP_EDGE);
  return { r: material.r * m.r, g: material.g * m.g, b: material.b * m.b };
}
