// V3d: Bildschirmfotos der Evolution in einer Partie (docs/play/index.html?evolution=an) für die Abnahme V3.
// Aufruf: node tools/screenshots/evolution.mjs <ausgabeordner> [--seed 1] [--groesse 1920x1080] [--runden 10]
// Voraussetzung: Playwright mit Chromium (nicht Teil von `npm ci`, siehe docs/ENTSCHEIDUNGEN.md), gebaute Seite
// (`npm run build:play`). Das Skript spielt mit dem Autopiloten, bis eine Evolution in der Wiedergabe läuft (Bildfolge),
// die Meldung „Evolution bereit“ erscheint (Bild), wählt im Schritt Ausspielen Ast B (Bilder vor und nach der Wahl),
// bestätigt die Planung (Bildfolge der eigenen Evolution) und spielt bis Runde `--runden` weiter (Brett mit
// entwickelten Figuren, eigene Arenen und Gesamtansicht); zuletzt die Hilfe, Abschnitt Evolution.
// Die Agenten-Umgebung zeichnet ohne Grafikkarte (SwiftShader) nur wenige Bilder je Sekunde; die Bildfolgen der
// Animation treffen deshalb nicht jeden Augenblick. Exit-Code 1, wenn ein Schritt nicht erreicht wird oder die Seite
// Fehler meldet.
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

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const outDir = args[0] && !args[0].startsWith("--") ? args[0] : "screenshots-evolution";
const seed = Number.parseInt(option("seed", "1"), 10);
const [width, height] = option("groesse", "1920x1080").split("x").map((n) => Number.parseInt(n, 10));
const lastRound = Number.parseInt(option("runden", "10"), 10);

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
const url = `http://127.0.0.1:${server.address().port}/index.html?seed=${seed}&evolution=an`;

await mkdir(outDir, { recursive: true });
const browser = await playwright.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const shots = [];
const prefix = `${width}x${height}`;

async function shot(name) {
  const file = join(outDir, `${prefix}-${name}.jpg`);
  await page.screenshot({ path: file, type: "jpeg", quality: 82 });
  shots.push(file);
  return file;
}

const menuClick = async (selector) => {
  if (!(await page.locator(selector).isVisible())) await page.click("#menu > summary");
  await page.click(selector);
};
const text = (selector) => page.locator(selector).textContent().then((t) => (t ?? "").trim()).catch(() => "");
const round = async () => Number.parseInt(/Runde (\d+)/.exec(await text("#score-header"))?.[1] ?? /Runde (\d+)/.exec(await text("#message"))?.[1] ?? "0", 10);
const replayVisible = () => page.locator("#replay").isVisible();
const skipAll = async () => {
  if (await replayVisible()) await page.click("#replay-skip-all").catch(() => {});
  await page.waitForSelector("#replay", { state: "hidden", timeout: 15000 }).catch(() => {});
  await wait(600);
};

/**
 * Hält die Uhr der Seite an, sobald die Wiedergabe startet (Playwright-Uhr: `requestAnimationFrame`, `performance.now`),
 * und lässt sie schrittweise laufen. So zeigt jedes Bild einen festen Augenblick, auch wenn die Software-Darstellung
 * nur wenige Bilder je Sekunde schafft. Abschnitte ohne `pattern` in der Statuszeile werden übersprungen; im ersten
 * passenden Abschnitt entstehen bis zu `max` Bilder im Abstand von `stepMs` Spielzeit (Tempo 0,5×, eine
 * Wirkungsgruppe dauert dann 2 s). Liefert Statuszeile und höchste Teilchenzahl oder `null`.
 */
async function captureEvolution(name, pattern = /Evolution/, max = 8, stepMs = 250) {
  await page.waitForSelector("#replay:not([hidden])", { timeout: 15000 }).catch(() => {});
  if (!(await replayVisible())) return null;
  await page.selectOption("#replay-speed", "0.5").catch(() => {});
  // Etwas Vorlauf, damit der Haltepunkt sicher nicht vor der Uhr der Seite liegt.
  await page.clock.pauseAt(Math.max(Date.now(), await page.evaluate(() => Date.now())) + 300);
  let found = null;
  try {
    for (let guard = 0; guard < 400 && (await replayVisible()); guard++) {
      const status = await text("#replay-status");
      if (pattern.test(status)) {
        let particles = 0;
        for (let i = 0; i < max && (await replayVisible()); i++) {
          if (!pattern.test(await text("#replay-status"))) break;
          particles = Math.max(particles, (await page.evaluate(() => window.__boardProbe?.effects().particles ?? 0)) ?? 0);
          await shot(`${name}-${String(i + 1).padStart(2, "0")}`);
          await page.clock.runFor(stepMs);
        }
        found = { status, particles };
        break;
      }
      if (status !== "" && !/Evolution/.test(status)) await page.click("#replay-skip").catch(() => {});
      await page.clock.runFor(50);
    }
  } finally {
    await page.clock.resume();
  }
  return found;
}

console.log(`Evolution in der Partie, Seed ${seed}, ${width} × ${height}`);
await page.clock.install();
await page.goto(url);
await page.waitForSelector("#planning button");
await wait(2500);
await page.click("#menu > summary");
await wait(300);
if (!(await page.locator("#evolution-toggle").isChecked())) failures.push("Haken „Evolution“ im Menü ist nicht gesetzt");
await shot("01-menue-evolution");
await page.click("#menu > summary");

// 1. Bis zur ersten Evolution in der Wiedergabe (bei Seed 1: Bot 2 in Runde 4).
let botEvolution = null;
while (!botEvolution && (await round()) <= lastRound) {
  await menuClick("#autopilot");
  botEvolution = await captureEvolution(`02-evolution-bot-r${await round()}`, /Evolution: /);
  await skipAll();
}
if (botEvolution) console.log(`Evolution in der Wiedergabe: „${botEvolution.status}“, bis zu ${botEvolution.particles} Teilchen`);
else failures.push("Keine Evolution in der Wiedergabe gefunden");

// 2. Bis zur eigenen Astwahl; die Meldung nach der Runde davor nennt die bereite Evolution.
let choice = (await page.locator("#planning .evolution-choice").count()) > 0;
let readyShown = null;
while (!choice && (await round()) <= lastRound) {
  await menuClick("#autopilot");
  readyShown = (await captureEvolution(`02b-evolution-bereit-r${await round()}`, /Evolution bereit.*\(Du\)/, 4)) ?? readyShown;
  await skipAll();
  choice = (await page.locator("#planning .evolution-choice").count()) > 0;
}
if (readyShown) console.log(`Glitzern am Rundenende: „${readyShown.status}“, bis zu ${readyShown.particles} Teilchen`);
const note = await text("#message");
console.log(`Meldung: ${note}`);
if (!/Evolution bereit/.test(note)) failures.push(`Meldung nennt keine bereite Evolution: „${note}“`);
await shot(`03-meldung-bereit-r${await round()}`);
if (!choice) failures.push("Keine eigene Astwahl erreicht");
else {
  await page.locator("#planning .evolution-choice").scrollIntoViewIfNeeded();
  await shot("04-astwahl");
  const forms = page.locator("#planning .evolution-choice .evolution-form");
  console.log(`Astwahl: ${await text("#planning .evolution-choice .evolution-title")} – ${await forms.count()} Formen`);
  await forms.nth(1).click();
  await wait(1200);
  if ((await page.locator("#planning .evolution-form.chosen").count()) !== 1) failures.push("Wahl von Ast B nicht hervorgehoben");
  await shot("05-astwahl-ast-b");
  // 3. Planung bestätigen (nur mit der Astwahl; der Autopilot würde seine eigene Planung einreichen).
  await page.click("#planning .confirm-row button");
  const own = await captureEvolution(`06-evolution-eigen-r${await round()}`);
  if (own) console.log(`Eigene Evolution: „${own.status}“, bis zu ${own.particles} Teilchen`);
  else failures.push("Eigene Evolution nicht in der Wiedergabe gefunden");
  await skipAll();
}

// 4. Weiter bis `lastRound`; Brett mit entwickelten Figuren.
while ((await round()) < lastRound && (await page.locator("#planning button").count()) > 0) {
  await menuClick("#autopilot");
  await page.waitForSelector("#replay:not([hidden])", { timeout: 15000 }).catch(() => {});
  await skipAll();
  if (await page.locator("#result:not([hidden])").count()) break;
}
await wait(1500);
await shot(`07-brett-eigene-arenen-r${await round()}`);
await page.locator("#board").hover();
await page.keyboard.press("v");
await wait(2000);
await shot(`08-brett-gesamtansicht-r${await round()}`);
await page.keyboard.press("v");
await wait(2000);

// 5. Hilfe, Abschnitt Evolution.
await page.click("#help > summary");
await page.evaluate(() => [...document.querySelectorAll("#help-body h3")].find((h) => h.textContent === "Evolution")?.scrollIntoView({ block: "start" }));
await wait(400);
await shot("10-hilfe-evolution");
await page.click("#help > summary");

for (const e of pageErrors) failures.push(`Seitenfehler: ${e}`);
await browser.close();
server.close();
console.log(shots.join("\n"));
if (failures.length > 0) {
  console.log("FEHLGESCHLAGEN:");
  for (const f of failures) console.log(`- ${f}`);
  process.exit(1);
}
console.log("Alles in Ordnung: Evolution in der Wiedergabe, Meldung, Astwahl und eigene Evolution erreicht, keine Seitenfehler.");
