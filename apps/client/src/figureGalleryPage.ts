/**
 * Figuren-Übersicht (G2b), Einstieg der Seite `figuren.html`: zeichnet jede Figur mit einer unsichtbaren Leinwand
 * und zeigt die Bilder mit Namen. Zusammenstellung und Farbe lassen sich oben wählen und stehen in der Adresse
 * (`?zeigen=stars&farbe=2`), damit Bildschirmfotos jede Fassung direkt öffnen können. Ist alles gezeichnet, trägt
 * `<body>` das Attribut `data-ready`.
 */
import { Engine } from "@babylonjs/core";
import { loadGameData } from "@game/engine";
import { entryLabel, GALLERY_MODES, type GalleryEntry, galleryEntries, galleryFrame, type GalleryMode, modeEvolutions, modeStars, type GalleryGroup, galleryTiles, PLAYER_COLOR_NAMES } from "./figureGallery";
import { createGalleryRenderer } from "./figureGalleryRenderer";
import type { FigurePack } from "./figureModel";
import { CODE_FIGURE_PACK } from "./figurePack";
import { PLAYER_COLORS } from "./playerColors";

const PACKS: readonly FigurePack[] = [CODE_FIGURE_PACK];
const GROUP_TITLES: Readonly<Record<GalleryGroup, string>> = { leader: "Anführer", unit: "Karten-Einheiten", token: "Tokens" };

const data = loadGameData();
const entries = galleryEntries(data);

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
const renderer = createGalleryRenderer(engine, PACKS, galleryFrame(PACKS, entries, [1]));

const params = new URLSearchParams(location.search);
let mode: GalleryMode = GALLERY_MODES.some((m) => m.mode === params.get("zeigen")) ? (params.get("zeigen") as GalleryMode) : "overview";
let color = Math.min(PLAYER_COLORS.length - 1, Math.max(0, Number.parseInt(params.get("farbe") ?? "0", 10) || 0));

const gallery = document.getElementById("gallery") as HTMLElement;
const status = document.getElementById("status") as HTMLElement;
const modeBox = document.getElementById("modes") as HTMLElement;
const colorBox = document.getElementById("colors") as HTMLElement;

function pressed(box: HTMLElement, active: string): void {
  for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.value === active));
}

for (const m of GALLERY_MODES) {
  const b = document.createElement("button");
  b.textContent = m.label;
  b.dataset.value = m.mode;
  b.addEventListener("click", () => {
    mode = m.mode;
    void draw();
  });
  modeBox.append(b);
}
PLAYER_COLORS.forEach((hex, p) => {
  const b = document.createElement("button");
  const sw = document.createElement("span");
  sw.className = "swatch";
  sw.style.background = hex;
  b.append(sw, PLAYER_COLOR_NAMES[p] ?? `Platz ${p + 1}`);
  b.dataset.value = String(p);
  b.addEventListener("click", () => {
    color = p;
    void draw();
  });
  colorBox.append(b);
});

const nextFrame = (): Promise<void> => new Promise((resolve) => requestAnimationFrame(() => resolve()));

let drawing = 0;

async function draw(): Promise<void> {
  const run = ++drawing;
  document.body.removeAttribute("data-ready");
  pressed(modeBox, mode);
  pressed(colorBox, String(color));
  colorBox.style.visibility = mode === "colors" ? "hidden" : "visible";
  history.replaceState(null, "", `?zeigen=${mode}&farbe=${color}`);
  gallery.replaceChildren();
  const perFigure = Math.max(...entries.map((e) => galleryTiles(e, mode, color).length));
  gallery.style.setProperty("--card-width", `${perFigure <= 1 ? 170 : perFigure * 125}px`);
  // Figuren mit nur einer Fassung (Anführer, Tokens bei „Sternstufen“) nicht größer zeichnen als die anderen.
  gallery.style.setProperty("--shot-max", perFigure <= 1 ? "100%" : "160px");

  const jobs: { entry: GalleryEntry; img: HTMLImageElement; tile: ReturnType<typeof galleryTiles>[number] }[] = [];
  for (const group of ["leader", "unit", "token"] as const) {
    const h2 = document.createElement("h2");
    h2.textContent = GROUP_TITLES[group];
    const grid = document.createElement("div");
    grid.className = "grid";
    for (const entry of entries.filter((e) => e.group === group)) {
      const card = document.createElement("div");
      card.className = "figure";
      card.dataset.key = entry.key;
      const shots = document.createElement("div");
      shots.className = "shots";
      for (const tile of galleryTiles(entry, mode, color)) {
        const shot = document.createElement("div");
        shot.className = "shot";
        const img = document.createElement("img");
        img.alt = `${entry.name}${tile.caption ? ` (${tile.caption})` : ""}`;
        shot.append(img);
        if (tile.caption) {
          const cap = document.createElement("div");
          cap.className = "caption";
          cap.textContent = tile.caption;
          shot.append(cap);
        }
        shots.append(shot);
        jobs.push({ entry, img, tile });
      }
      const label = entryLabel(entry);
      const name = document.createElement("div");
      name.className = "name";
      name.textContent = label.title;
      const detail = document.createElement("div");
      detail.className = "detail";
      detail.textContent = label.detail;
      card.append(shots, name, detail);
      grid.append(card);
    }
    gallery.append(h2, grid);
  }

  renderer.setFrame(galleryFrame(PACKS, entries, modeStars(mode), modeEvolutions(mode)));
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    if (!job) continue;
    renderer.render(job.entry, job.tile);
    // Beim ersten Bild sind die Shader noch nicht fertig: warten und neu zeichnen, sonst bleibt das Bild leer.
    while (!renderer.scene.isReady(true)) {
      await nextFrame();
      if (run !== drawing) return;
      renderer.scene.render();
    }
    job.img.src = canvas.toDataURL("image/png");
    if (i % 8 === 7) {
      status.textContent = `Figuren werden gezeichnet … ${i + 1} / ${jobs.length}`;
      await nextFrame();
      if (run !== drawing) return;
    }
  }
  status.textContent = `${entries.length} Figuren, ${jobs.length} Bilder`;
  document.body.dataset.ready = "1";
}

void draw();
