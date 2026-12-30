// G4e: Tempo und Überspringen der Kampfwiedergabe mit Effekten auf der echten Partie-Seite (docs/play/index.html)
// prüfen. Spielt mehrere Runden gegen die Bots, wechselt das Tempo (0,5×, 1×, 2×, 4×), klickt „Kampf überspringen“
// und „Alle überspringen“ zu wechselnden Zeitpunkten und liest danach über `window.__boardProbe.effects()`, was die
// Szene noch zeichnet (Teilchen, schwebende Texte, Figuren der Wiedergabe). Nach dem Ende der Wiedergabe muss alles 0
// sein; Seitenfehler zählen als Fehlschlag. Exit-Code 1 bei Fehlschlag.
// Aufruf: node tools/screenshots/ueberspringen.mjs [--seed 1] [--runden 6] [--bild ordner] [--evolution]
// V3c: `--evolution` spielt mit `?evolution=an` (Evolutionsgruppen in der Wiedergabe; bei Seed 1 ab Runde 7).
// Voraussetzung: Playwright mit Chromium (nicht Teil von `npm ci`), gebaute Seite (`npm run build:play`).
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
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
const rounds = Number.parseInt(option("runden", "6"), 10);
const imageDir = option("bild", null);
const evolution = args.includes("--evolution");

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
const url = `http://127.0.0.1:${server.address().port}/index.html?seed=${seed}${evolution ? "&evolution=an" : ""}`;

const browser = await playwright.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(e.message));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];

/** Zwei Bilder abwarten, damit die Szene den Klick verarbeitet hat. */
const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const stats = () => page.evaluate(() => window.__boardProbe?.effects() ?? null);
const replayVisible = () => page.locator("#replay").isVisible();

const menuClick = async (selector) => {
  if (!(await page.locator(selector).isVisible())) await page.click("#menu > summary");
  await page.click(selector);
};

/** Höchststand der gezeichneten Teilchen und Texte über `ms` Millisekunden (zeigt, dass Effekte laufen). */
async function sample(ms) {
  return page.evaluate(async (duration) => {
    let particles = 0;
    let texts = 0;
    const start = performance.now();
    await new Promise((resolve) => {
      const tick = (now) => {
        const s = window.__boardProbe?.effects();
        if (s) {
          particles = Math.max(particles, s.particles);
          texts = Math.max(texts, s.texts);
        }
        if (now - start < duration && s?.replaying) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    return { particles, texts };
  }, ms);
}

function expectEmpty(label, s) {
  const ok = s && !s.replaying && s.particles === 0 && s.texts === 0 && s.replayFigures === 0;
  if (!ok) failures.push(`${label}: nach dem Ende noch ${JSON.stringify(s)}`);
  return ok;
}

const SPEEDS = ["0.5", "1", "2", "4"];
// Wartezeiten vor den Klicks (ms), wechselnd, damit mitten in Treffern, Toden und Wirkungsgruppen geklickt wird.
const WAITS = [180, 420, 90, 650, 300, 520, 140, 380];

console.log(`Tempo und Überspringen, Seed ${seed}, ${rounds} Runden`);
await page.goto(url);
await page.waitForSelector("#planning button");
await wait(2000);
let k = 0;
let maxParticles = 0;
let maxTexts = 0;
for (let round = 1; round <= rounds; round++) {
  const speed = SPEEDS[(round - 1) % SPEEDS.length];
  const mode = round % 2 === 1 ? "Kampf überspringen" : "Alle überspringen";
  await menuClick("#autopilot");
  await page.waitForSelector("#replay:not([hidden])", { timeout: 10000 }).catch(() => {});
  if (!(await replayVisible())) {
    console.log(`Runde ${round}: keine Wiedergabe (Partie zu Ende?)`);
    break;
  }
  await page.selectOption("#replay-speed", speed);
  let clicks = 0;
  if (mode === "Kampf überspringen") {
    while ((await replayVisible()) && clicks < 60) {
      const seen = await sample(WAITS[k++ % WAITS.length]);
      maxParticles = Math.max(maxParticles, seen.particles);
      maxTexts = Math.max(maxTexts, seen.texts);
      if (!(await replayVisible())) break;
      await page.click("#replay-skip").catch(() => {});
      clicks++;
      await settle();
    }
  } else {
    // Erst einen Kampf anlaufen lassen (zwei Klicks „Kampf überspringen“ für die Vorkampf-Gruppen), dann alles.
    for (let i = 0; i < 3 && (await replayVisible()); i++) {
      const seen = await sample(WAITS[k++ % WAITS.length]);
      maxParticles = Math.max(maxParticles, seen.particles);
      maxTexts = Math.max(maxTexts, seen.texts);
      if (i < 2) await page.click("#replay-skip").catch(() => {});
      clicks++;
    }
    if (await replayVisible()) await page.click("#replay-skip-all");
    clicks++;
  }
  await settle();
  await wait(300);
  const after = await stats();
  const ok = expectEmpty(`Runde ${round}`, after);
  console.log(`Runde ${round}: Tempo ${speed}×, ${mode}, ${clicks} Klicks → danach ${JSON.stringify(after)} ${ok ? "ok" : "FEHLER"}`);
  if (imageDir && round === 2) {
    await mkdir(imageDir, { recursive: true });
    await page.screenshot({ path: join(imageDir, "nach-alle-ueberspringen.jpg"), type: "jpeg", quality: 82 });
  }
  await wait(500);
}

console.log(`Höchststand während der Wiedergabe: ${maxParticles} Teilchen, ${maxTexts} Texte`);
if (maxParticles === 0) failures.push("Während der Wiedergabe wurden keine Teilchen gezeichnet (Messung greift nicht?)");
for (const e of pageErrors) failures.push(`Seitenfehler: ${e}`);
await browser.close();
server.close();
if (failures.length > 0) {
  console.log("FEHLGESCHLAGEN:");
  for (const f of failures) console.log(`- ${f}`);
  process.exit(1);
}
console.log("Alles in Ordnung: keine Reste nach dem Überspringen, keine Seitenfehler.");
