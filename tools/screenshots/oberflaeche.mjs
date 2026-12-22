// G1a: Bildschirmfotos der Partie-Seite (docs/play/index.html) in allen Phasen einer Partie.
// Aufruf: node tools/screenshots/oberflaeche.mjs <ausgabeordner> [seed]
// Voraussetzung: Playwright mit Chromium ist installiert (nicht Teil von `npm ci`, siehe docs/ENTSCHEIDUNGEN.md),
// die Seite ist gebaut (`npm run build:play`). Das Skript startet einen kleinen Webserver auf docs/play.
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
const seed = Number.parseInt(process.argv[3] ?? "1", 10);
const root = normalize(join(import.meta.dirname, "../../docs/play"));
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
const url = `http://127.0.0.1:${server.address().port}/index.html?seed=${seed}`;

const sizes = [
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1920x1080", width: 1920, height: 1080 },
];

await mkdir(outDir, { recursive: true });
const browser = await playwright.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const shots = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

for (const size of sizes) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.warn("Seitenfehler:", e.message));
  await page.goto(url);
  await page.waitForSelector("#planning button");
  await wait(1500);
  const shot = async (name, { full = false, scrollTo = null } = {}) => {
    if (scrollTo) await page.locator(scrollTo).first().scrollIntoViewIfNeeded();
    else if (!full) await page.evaluate(() => window.scrollTo(0, 0));
    await wait(400);
    const file = join(outDir, `${size.name}-${name}.jpg`);
    await page.screenshot({ path: file, fullPage: full, type: "jpeg", quality: 80 });
    shots.push(file);
  };
  // G1b: Seed, Neue Partie und Autopilot stehen im Menü der Rundenleiste; vor dem Klick das Menü öffnen.
  const menuClick = async (selector) => {
    if (!(await page.locator(selector).isVisible())) await page.click("#menu > summary");
    await page.click(selector);
  };
  // G1b: Prüfung „alles ohne Scrollen sichtbar“ – liegt jedes Element ganz im Fenster und ist die Seite nicht länger?
  const visibility = async (label) => {
    const report = await page.evaluate(() => {
      const ids = { Brett: "#board", Hand: "#planning .row.hand", Gold: "#planning .gold", Gegnerinfos: "#scoreboard", "Planung bestätigen": "#planning .confirm-row button" };
      const out = {};
      for (const [name, sel] of Object.entries(ids)) {
        const el = document.querySelector(sel);
        const r = el?.getBoundingClientRect();
        out[name] = !!r && r.width > 0 && r.height > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      }
      out["kein Seiten-Scrollen"] = document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth;
      return out;
    });
    const text = Object.entries(report).map(([k, v]) => `${k} ${v ? "ja" : "NEIN"}`).join(", ");
    console.log(`${size.name} ${label}: ${text}`);
  };
  const step = (label) => page.locator("#planning .steps button", { hasText: label }).click();

  // Phase 1: Planen, Schritt Ausspielen (Startansicht, ganze Seite, Brett und Planung).
  await visibility("Start");
  await shot("01-start");
  await shot("02-ganze-seite", { full: true });
  await shot("03-brett", { scrollTo: "#board" });
  // G3d: Gesamtansicht (Taste V) und zurück zur Ansicht „Eigene Arenen“; ältere Stände ohne Umschalter zeigen zweimal dasselbe.
  await page.locator("#board").scrollIntoViewIfNeeded();
  await page.keyboard.press("v");
  await wait(1200);
  await shot("03b-brett-gesamtansicht", { scrollTo: "#board" });
  await page.keyboard.press("v");
  await wait(1200);
  await shot("04-planen-ausspielen", { scrollTo: "#planning" });
  // Einheitenkarte gewählt: das Brett hebt die erlaubten Felder hervor.
  const handUnit = page.locator("#planning .row.hand button").first();
  if (await handUnit.count()) await handUnit.click();
  await shot("04b-ausspielen-karte-gewaehlt", { scrollTo: "#board" });
  await shot("04c-ausspielen-karte-gewaehlt-planung", { scrollTo: "#planning" });
  // G1f: gewählte Karte ausspielen – Zähler am Schritt 1 und Eintrag in „Geplant“.
  const playButton = page.locator('#planning .plan-main button:text-is("Ausspielen")');
  if (await playButton.count()) await playButton.first().click();
  await shot("04d-ausspielen-geplant");
  // Schritt Kaufen.
  await step("Kaufen");
  await shot("05-planen-kaufen", { scrollTo: "#planning" });
  // G1e: Kaufleiste über dem Brett – offen mit Überfahren einer Karte (voller Text), dann geschlossen.
  const shopCard = page.locator("#shop .shop-card:not(:disabled)").first();
  if (await shopCard.count()) await shopCard.hover();
  await shot("05a-kaufleiste-offen-ueberfahren");
  await visibility("Kaufleiste offen");
  // G1f: eine Karte kaufen – Zähler am Schritt 2 und Eintrag in „Geplant“.
  if (await shopCard.count()) await shopCard.click();
  await shot("05c-kaufleiste-gekauft");
  if (await page.locator("#shop .shop-close").isVisible()) await page.click("#shop .shop-close");
  await shot("05b-kaufleiste-geschlossen");
  if (await page.locator("#planning .shop-toggle").isVisible()) await page.click("#planning .shop-toggle");
  // Schritt Aufstellen.
  await step("Aufstellen");
  await shot("06-planen-aufstellen", { scrollTo: "#planning" });
  await shot("07-aufstellen-brett", { scrollTo: "#board" });
  // Phase 2: Runde auflösen (Autopilot plant für den Menschen), Kampfwiedergabe.
  await menuClick("#autopilot");
  await page.waitForSelector("#replay:not([hidden])", { timeout: 10000 }).catch(() => {});
  // G1g2: langsam abspielen, damit die Kamera im (kurzen) ersten Kampf ankommt, bevor das Bild entsteht.
  await page.selectOption("#replay-speed", "0.5").catch(() => {});
  await wait(1500);
  await shot("08-kampf-oben");
  await page
    .waitForFunction(() => /^Kampf /.test(document.getElementById("replay-status")?.textContent ?? ""), null, { timeout: 15000 })
    .catch(() => {});
  await wait(800);
  await shot("09-kampf-brett", { scrollTo: "#board" });
  await page.selectOption("#replay-speed", "1").catch(() => {});
  await wait(4000);
  await shot("10-kampf-spaeter", { scrollTo: "#board" });
  if (await page.locator("#replay-skip-all").isVisible()) await page.click("#replay-skip-all");
  await wait(1500);
  // Zweite Runde: Planung nach dem ersten Kampf (Übersichtstafel mit Änderungen).
  await visibility("Runde 2");
  await shot("11-runde-2-oben");
  // G1f: Hilfe mit den Regeln zum Nachschlagen.
  await page.click("#help > summary");
  await page.evaluate(() => document.getElementById("help-rules")?.scrollIntoView({ block: "end" }));
  await shot("11b-hilfe-regeln");
  await page.click("#help > summary");
  // Phase 3: Partieende.
  await menuClick("#to-end");
  await page.waitForSelector("#result:not([hidden])", { timeout: 120000 });
  if (await page.locator("#replay-skip-all").isVisible()) await page.click("#replay-skip-all");
  await wait(2000);
  await shot("12-partieende");
  await shot("13-partieende-ganze-seite", { full: true });
  // G1h: Einblendung schließen und das Brett im Endzustand zeigen, danach wieder öffnen.
  await page.click("#result-close");
  await wait(800);
  await shot("12b-partieende-brett");
  await page.click("#result-reopen");
  await page.close();
}

await browser.close();
server.close();
console.log(shots.join("\n"));
