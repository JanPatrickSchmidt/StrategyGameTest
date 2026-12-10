import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { formatDe, parseCsv } from "./charts";

const root = resolve(__dirname, "../../..");
const reportPath = resolve(root, "docs/berichte/balancing-2026-12-10.md");
const imageDir = "bilder/balancing-2026-12-09";
const seriesDir = resolve(root, "docs/sim/reihe-2026-12-09");
const report = readFileSync(reportPath, "utf8");

/** Ziele aller Markdown-Links und -Bilder, die keine Webadresse sind. */
function relativeTargets(markdown: string): string[] {
  return [...markdown.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)].map((m) => m[1] as string).filter((target) => !/^[a-z]+:/i.test(target));
}

describe("Balancing-Bericht für Jan (B3b)", () => {
  it("B3b: der Bericht bindet jedes Diagramm aus B3a als Bild ein", () => {
    const images = readdirSync(resolve(dirname(reportPath), imageDir)).filter((f) => f.endsWith(".svg"));
    expect(images.length).toBe(7);
    for (const image of images) expect(report).toContain(`](${imageDir}/${image})`);
  });

  it("B3b: alle relativen Links und Bilder zeigen auf vorhandene Dateien oder Ordner", () => {
    const targets = relativeTargets(report);
    expect(targets.length).toBeGreaterThan(15);
    const missing = targets.filter((target) => !existsSync(resolve(dirname(reportPath), target)));
    expect(missing).toEqual([]);
  });

  it("B3b: jede CSV der Abschlussmessung ist im Bericht verlinkt", () => {
    for (const file of readdirSync(seriesDir).filter((f) => f.endsWith(".csv"))) {
      expect(report).toContain(`](../sim/reihe-2026-12-09/${file})`);
    }
  });

  it("B3b: Siegquoten und 95-%-Bereiche im Bericht stimmen mit anfuehrer.csv überein", () => {
    const rows = parseCsv(readFileSync(resolve(seriesDir, "anfuehrer.csv"), "utf8"));
    expect(rows.length).toBe(4);
    for (const row of rows) {
      const rate = formatDe(Number(row.win_rate_pct), 1);
      const range = `${formatDe(Number(row.ci95_low_pct), 1)}–${formatDe(Number(row.ci95_high_pct), 1)} %`;
      expect(report).toContain(`| ${row.name} | ${rate} % | ${range} |`);
    }
  });

  it("B3b: Siegarten und Ø Rundenzahl im Bericht stimmen mit den CSVs überein", () => {
    const kinds = parseCsv(readFileSync(resolve(seriesDir, "siegarten.csv"), "utf8"));
    for (const kind of kinds.filter((k) => k.kind !== "roundLimit")) {
      expect(report).toContain(`${kind.label} ${formatDe(Number(kind.share_pct), 1)} %`);
    }
    const rounds = parseCsv(readFileSync(resolve(seriesDir, "runden.csv"), "utf8"));
    const games = rounds.reduce((sum, r) => sum + Number(r.games), 0);
    const mean = rounds.reduce((sum, r) => sum + Number(r.rounds) * Number(r.games), 0) / games;
    expect(games).toBe(12000);
    expect(report).toContain(`**${formatDe(mean, 1)} Runden**`);
  });
});
