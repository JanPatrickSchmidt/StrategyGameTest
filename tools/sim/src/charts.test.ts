import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { barChartSvg, buildCharts, cardBuyChart, formatDe, hbarChartSvg, leaderWinRateChart, lineChartSvg, meanRounds, niceAxis, parseChartsArgs, parseCsv, roundsHistogramChart, setupSpreadChart, victoryKindsChart } from "./charts";

const root = resolve(__dirname, "../../..");
const reihe = "docs/sim/reihe-2026-12-09";
const read = (dir: string, file: string): string => readFileSync(resolve(root, dir, file), "utf8");

/** Balken mit Wert und Länge (senkrecht: Höhe, waagerecht: Breite). */
function bars(svg: string, length: "height" | "width" = "height"): { value: number; height: number }[] {
  return [...svg.matchAll(/<rect class="bar" data-value="([^"]+)"[^>]*>/g)].map((m) => ({ value: Number(m[1]), height: Number(new RegExp(` ${length}="([^"]+)"`).exec(m[0])?.[1]) }));
}

/** Grobe Prüfung auf wohlgeformtes XML: jedes geöffnete Element wird geschlossen. */
function balanced(svg: string): boolean {
  const stack: string[] = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    const [, close, name, self] = m;
    if (self) continue;
    if (close) {
      if (stack.pop() !== name) return false;
    } else stack.push(name as string);
  }
  return stack.length === 0;
}

describe("Berichtsdiagramme (B3a)", () => {
  it("B3a: CSV mit Anführungszeichen, Kommas und Zeilenende wird gelesen", () => {
    const rows = parseCsv('variante,befehl,wert\r\n"a, b","--card ""x""",1.5\nc,,2\n');
    expect(rows).toEqual([
      { variante: "a, b", befehl: '--card "x"', wert: "1.5" },
      { variante: "c", befehl: "", wert: "2" },
    ]);
    expect(parseCsv("")).toEqual([]);
  });

  it("B3a: Zahlen deutsch, Achsen mit runden Teilstrichen", () => {
    expect(formatDe(29.83)).toBe("29,8");
    expect(formatDe(9.3, 2)).toBe("9,30");
    expect(niceAxis(54)).toEqual({ max: 60, step: 20 });
    expect(niceAxis(9.4)).toEqual({ max: 10, step: 2 });
    expect(niceAxis(0)).toEqual({ max: 1, step: 0.2 });
  });

  it("B3a: Balkenhöhe ist proportional zum Wert, Fehlerbalken und Bezugslinien werden gezeichnet", () => {
    const svg = barChartSvg({
      title: "Test <&>",
      categories: ["A", "B"],
      series: [{ name: "x", color: "#000", values: [15, 30], low: [10, 25], high: [20, 35] }],
      valueLabel: "Wert",
      percent: true,
      valueMax: 50,
      refLines: [{ value: 35, label: "Grenze" }],
      valueLabels: true,
    });
    const [a, b] = bars(svg);
    expect(a?.value).toBe(15);
    expect(b?.height).toBeCloseTo(2 * (a?.height ?? 0), 0);
    expect(svg.match(/class="ci"/g)).toHaveLength(2);
    expect(svg).toContain('class="ref"');
    expect(svg).toContain("Test &lt;&amp;&gt;");
    expect(svg).toContain("30,0 %");
    expect(balanced(svg)).toBe(true);
  });

  it("B3a: waagerechte Balken und Linien, fehlende Werte unterbrechen die Linie", () => {
    const h = hbarChartSvg({ title: "h", categories: ["eins", "zwei"], series: [{ name: "x", color: "#000", values: [10, 40] }], valueLabel: "v", valueMax: 40 });
    const [one, two] = bars(h, "width");
    expect((two?.height ?? 0) / (one?.height ?? 1)).toBeCloseTo(4, 1);
    expect(balanced(h)).toBe(true);
    const l = lineChartSvg({ title: "l", categories: ["1", "2", "3"], series: [{ name: "x", color: "#000", values: [1, null, 3] }], valueLabel: "v" });
    expect(l.match(/class="point"/g)).toHaveLength(2);
    const path = /class="line" d="([^"]+)"/.exec(l)?.[1] ?? "";
    expect(path.match(/M/g)).toHaveLength(2);
    expect(balanced(l)).toBe(true);
  });

  it("B3a: Ø Rundenzahl ist nach Partien gewichtet", () => {
    expect(meanRounds(parseCsv("rounds,games,share_pct\n8,1,25\n10,3,75\n"))).toBe(9.5);
    expect(meanRounds(parseCsv(read(reihe, "runden.csv")))).toBeCloseTo(9.3, 1);
  });

  it("B3a: Diagramme aus der Reihe B2c3 enthalten Anführer, Werte, Ziele aus B-3 und Karten", () => {
    const leaders = parseCsv(read(reihe, "anfuehrer.csv"));
    const win = leaderWinRateChart(leaders);
    for (const name of ["Hauptmann Brann", "Ilyra", "Vex", "Morgra"]) expect(win).toContain(name);
    expect(win).toContain("29,8 %");
    expect(win).toContain("Grenze 35 %");
    expect(bars(win)).toHaveLength(4);
    expect(roundsHistogramChart(parseCsv(read(reihe, "runden.csv")))).toContain("Ziel 15–20");
    expect(victoryKindsChart(parseCsv(read(reihe, "siegarten.csv")))).toContain("Macht");
    const cards = cardBuyChart(parseCsv(read(reihe, "karten.csv")));
    expect(bars(cards)).toHaveLength(2 * 31);
    expect(cards).toContain("Kopfgeldjäger (5)");
    const spread = setupSpreadChart(parseCsv(read(reihe, "aufstellungen.csv")), leaders);
    expect(spread).toMatch(/\d+,\d %/);
    for (const svg of [win, cards, spread]) expect(balanced(svg)).toBe(true);
  });

  it("B3a: fehlende Spalte bricht mit klarer Meldung ab", () => {
    expect(() => leaderWinRateChart(parseCsv("leader,name\nbrann,Brann\n"))).toThrow(/Spalte fehlt in der CSV: win_rate_pct/);
  });

  it("B3a: Befehlszeile und alle Diagramme mit Verlauf, gleiche Eingabe = gleiche Bilder", () => {
    const options = parseChartsArgs(["--current", reihe, "--history", "B1b=docs/sim/reihe-2026-12-04,B2c3=docs/sim/reihe-2026-12-09", "--out", "x"]);
    expect(options.history).toEqual([
      { label: "B1b", dir: "docs/sim/reihe-2026-12-04" },
      { label: "B2c3", dir: "docs/sim/reihe-2026-12-09" },
    ]);
    expect(parseChartsArgs(["--current", "a"]).out).toBe("sim-output/diagramme");
    expect(() => parseChartsArgs([])).toThrow(/--current fehlt/);
    expect(() => parseChartsArgs(["--current", "a", "--history", "kaputt"])).toThrow(/bezeichnung=ordner/);
    expect(() => parseChartsArgs(["--foo"])).toThrow(/Unbekannte Option/);
    const files = buildCharts(options, read);
    expect(files.map((f) => f.file)).toEqual(["siegquoten.svg", "runden.svg", "siegarten.svg", "karten.svg", "sitzordnungen.svg", "verlauf-siegquoten.svg", "verlauf-runden.svg"]);
    const history = files.find((f) => f.file === "verlauf-siegquoten.svg")?.svg ?? "";
    expect(history.match(/class="point"/g)).toHaveLength(8);
    expect(history).toContain("B1b");
    expect(buildCharts(options, read)).toEqual(files);
  });
});
