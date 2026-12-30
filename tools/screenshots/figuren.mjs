// G2b: Bildschirmfotos der Figuren-Übersicht (docs/play/figuren.html), eine ganze Seite je Zusammenstellung.
// Aufruf: node tools/screenshots/figuren.mjs <ausgabeordner> [breite]
// Voraussetzung wie bei oberflaeche.mjs: Playwright mit Chromium, gebaute Seite (`npm run build:play`).
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require("playwright");
} catch {
  playwright = createRequire("/opt/npm-tools/node_modules/")("playwright");
}

const outDir = process.argv[2] ?? "screenshots";
const width = Number.parseInt(process.argv[3] ?? "1600", 10);
const root = normalize(join(import.meta.dirname, "../../docs/play"));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };

const server = createServer(async (req, res) => {
  const path = normalize(join(root, decodeURIComponent(new URL(req.url, "http://x").pathname)));
  try {
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://127.0.0.1:${server.address().port}/figuren.html`;

const shots = [
  { file: "01-uebersicht", query: "zeigen=overview&farbe=0" },
  { file: "02-spielerfarben", query: "zeigen=colors&farbe=0" },
  { file: "03-sternstufen", query: "zeigen=stars&farbe=0" },
  { file: "04-verwundet", query: "zeigen=wounded&farbe=1" },
  { file: "05-blickwinkel", query: "zeigen=views&farbe=2" },
  { file: "06-evolution", query: "zeigen=evolution&farbe=0" },
];

await mkdir(outDir, { recursive: true });
const browser = await playwright.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
for (const shot of shots) {
  await page.goto(`${base}?${shot.query}`);
  await page.waitForSelector("body[data-ready]", { timeout: 180_000 });
  const file = join(outDir, `${shot.file}.jpg`);
  await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 82 });
  console.log(file);
}
await browser.close();
server.close();
if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
