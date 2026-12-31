// G3e: Bildrate der Partie-Seite (docs/play/index.html) messen – Bilder je Sekunde beim Planen (Ansicht „Eigene
// Arenen“ und Gesamtansicht) und in der Kampfwiedergabe, in Runde 1 und in einer späteren Runde mit mehr Figuren.
// Aufruf: node tools/screenshots/bildrate.mjs [--seed 1] [--sekunden 4] [--groesse 1280x720] [--runde 5]
//                                             [--schatten bedarf|immer] [--grafik software|gpu] [--csv datei.csv]
//                                             [--evolution] [--seite ordner]
// Voraussetzung: Playwright mit Chromium (nicht Teil von `npm ci`, siehe docs/ENTSCHEIDUNGEN.md), gebaute Seite
// (`npm run build:play`). Gezählt werden `requestAnimationFrame`-Rückrufe; die Seite zeichnet in jedem davon ein Bild.
// `--grafik software` (Standard) nutzt SwiftShader wie die Bildschirmfoto-Werkzeuge: Das ist die Agenten-Umgebung
// ohne Grafikkarte und viel langsamer als ein normaler Desktop – die Werte dienen dem Vergleich vorher/nachher.
// `--grafik gpu` startet Chromium mit Hardware-Grafik (auf einem Rechner mit Grafikkarte und Bildschirm).
// V3d: `--evolution` spielt mit `?evolution=an` (Erweiterung Evolution); `--seite ordner` misst eine andere gebaute
// Seite statt docs/play (z. B. einen älteren Stand aus `git archive <commit> docs/play`, für vorher/nachher).
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = createRequire("/opt/npm-tools/node_modules/")("playwright");
}

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const seed = Number.parseInt(option("seed", "1"), 10);
const seconds = Number.parseFloat(option("sekunden", "4"));
const [width, height] = option("groesse", "1280x720").split("x").map((n) => Number.parseInt(n, 10));
const laterRound = Number.parseInt(option("runde", "5"), 10);
const shadowMode = option("schatten", "bedarf");
const graphics = option("grafik", "software");
const csvFile = option("csv", null);
const evolution = args.includes("--evolution");
const pageDir = option("seite", null);

const root = pageDir ? normalize(pageDir) : normalize(join(import.meta.dirname, "../../docs/play"));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  const file = path.endsWith("/") ? join(path, "index.html") : path;
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, resolve));
const url = `http://127.0.0.1:${server.address().port}/index.html?seed=${seed}&schatten=${shadowMode}${evolution ? "&evolution=an" : ""}`;

const launchArgs =
  graphics === "gpu"
    ? ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=default"]
    : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await playwright.chromium.launch({ headless: graphics !== "gpu", args: launchArgs });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.warn("Seitenfehler:", e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Zählt Bilder über `ms` Millisekunden; liefert Bilder je Sekunde, längste Pause und Schatten-Neuzeichnungen. */
async function measure(ms) {
  return page.evaluate(async (duration) => {
    const probe = window.__boardProbe;
    const shadowStart = probe?.shadowRenders() ?? null;
    const gaps = [];
    let frames = 0;
    let last = performance.now();
    const start = last;
    await new Promise((resolve) => {
      const tick = (now) => {
        frames += 1;
        gaps.push(now - last);
        last = now;
        if (now - start < duration) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    const elapsed = (last - start) / 1000;
    gaps.sort((a, b) => a - b);
    const shadowEnd = probe?.shadowRenders() ?? null;
    return {
      fps: frames / elapsed,
      p95ms: gaps[Math.floor(gaps.length * 0.95)] ?? 0,
      shadowRenders: shadowStart === null || shadowEnd === null ? null : shadowEnd - shadowStart,
      frames,
    };
  }, ms);
}

const rows = [];
async function record(label) {
  const r = await measure(seconds * 1000);
  const shadow = r.shadowRenders === null ? "–" : `${r.shadowRenders} von ${r.frames} Bildern`;
  console.log(`${label.padEnd(36)} ${r.fps.toFixed(1).padStart(5)} Bilder/s  95 %-Bildzeit ${r.p95ms.toFixed(0).padStart(4)} ms  Schatten neu: ${shadow}`);
  rows.push({ label, ...r });
}

const menuClick = async (selector) => {
  if (!(await page.locator(selector).isVisible())) await page.click("#menu > summary");
  await page.click(selector);
};

/** Autopilot plant und löst die Runde auf; misst die Wiedergabe (oder überspringt sie). */
async function resolveRound(label) {
  await menuClick("#autopilot");
  await page.waitForSelector("#replay:not([hidden])", { timeout: 10000 }).catch(() => {});
  if (label) {
    await page.selectOption("#replay-speed", "0.5").catch(() => {});
    await wait(500);
    await record(label);
  }
  if (await page.locator("#replay-skip-all").isVisible()) await page.click("#replay-skip-all");
  await wait(800);
}

console.log(`Bildrate ${width} × ${height}, Seed ${seed}, Grafik ${graphics}, Schatten ${shadowMode}, Evolution ${evolution ? "an" : "aus"}, je ${seconds} s${pageDir ? `, Seite ${pageDir}` : ""}`);
await page.goto(url);
await page.waitForSelector("#planning button");
await wait(2500);
await page.locator("#board").hover();
await record("Runde 1 Planen (eigene Arenen)");
await page.keyboard.press("v");
await wait(1500);
await record("Runde 1 Planen (Gesamtansicht)");
await page.keyboard.press("v");
await wait(1500);
await resolveRound("Runde 1 Wiedergabe");
for (let round = 2; round < laterRound; round += 1) await resolveRound(null);
await wait(1500);
await page.locator("#board").hover();
await record(`Runde ${laterRound} Planen (eigene Arenen)`);
await page.keyboard.press("v");
await wait(1500);
await record(`Runde ${laterRound} Planen (Gesamtansicht)`);
await page.keyboard.press("v");
await wait(1500);
await resolveRound(`Runde ${laterRound} Wiedergabe`);

if (csvFile) {
  const header = "messung;bilder_je_s;bildzeit_p95_ms;schatten_neu;bilder";
  const lines = rows.map((r) => [r.label, r.fps.toFixed(2), r.p95ms.toFixed(1), r.shadowRenders ?? "", r.frames].join(";"));
  await writeFile(csvFile, [header, ...lines].join("\n") + "\n");
  console.log(`CSV: ${csvFile}`);
}
await browser.close();
server.close();
