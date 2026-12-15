/**
 * Diagramme für Berichte (B3a): liest die CSVs der Simulationsreihe (`npm run series`) und erzeugt
 * SVG-Bilddateien ohne zusätzliche Abhängigkeit. Reine Funktionen (Text rein, Text raus); das Lesen und
 * Schreiben von Dateien übernimmt `chartsCli.ts`.
 */

export type CsvRow = Readonly<Record<string, string>>;

/** Liest eine CSV mit Kopfzeile (Kommas, Anführungszeichen wie in `series.ts` geschrieben). */
export function parseCsv(text: string): CsvRow[] {
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let quoted = false;
  let i = 0;
  const endField = (): void => {
    record.push(field);
    field = "";
  };
  const endRecord = (): void => {
    endField();
    if (!(record.length === 1 && record[0] === "")) records.push(record);
    record = [];
  };
  while (i < text.length) {
    const ch = text[i] as string;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") endField();
    else if (ch === "\n") endRecord();
    else if (ch !== "\r") field += ch;
    i += 1;
  }
  if (field !== "" || record.length > 0) endRecord();
  const [header, ...rows] = records;
  if (!header) return [];
  return rows.map((r) => Object.fromEntries(header.map((h, k) => [h, r[k] ?? ""])));
}

function column(row: CsvRow, name: string): string {
  const value = row[name];
  if (value === undefined) throw new Error(`Spalte fehlt in der CSV: ${name}`);
  return value;
}

function num(row: CsvRow, name: string): number {
  const text = column(row, name);
  const value = Number(text);
  if (text.trim() === "" || !Number.isFinite(value)) throw new Error(`Keine Zahl in Spalte ${name}: "${text}"`);
  return value;
}

function optNum(row: CsvRow, name: string): number | null {
  const text = column(row, name);
  return text.trim() === "" ? null : num(row, name);
}

/** Deutsche Zahl mit fester Nachkommastelle, z. B. 29,8. */
export function formatDe(value: number, digits = 1): string {
  return value.toFixed(digits).replace(".", ",");
}

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Gerundeter Wert für SVG-Koordinaten (stabil, kurz). */
function r(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** Achsenende und Teilstrich-Abstand: 1, 2, 2,5 oder 5 × 10^n, höchstens etwa 6 Teilstriche. */
export function niceAxis(max: number): { max: number; step: number } {
  if (!(max > 0)) return { max: 1, step: 0.2 };
  const rough = max / 5;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 10 * pow;
  return { max: Math.ceil(max / step - 1e-9) * step, step };
}

export interface RefLine {
  readonly value: number;
  readonly label: string;
  readonly color?: string;
}

export interface Band {
  readonly from: number;
  readonly to: number;
  readonly label: string;
}

export interface Series {
  readonly name: string;
  readonly color: string;
  readonly values: readonly (number | null)[];
  /** Eigene Farbe je Kategorie (nur Balken), sonst `color`. */
  readonly colors?: readonly string[];
  /** Untere und obere Grenze (z. B. 95-%-Bereich) je Wert, nur für Balken. */
  readonly low?: readonly (number | null)[];
  readonly high?: readonly (number | null)[];
}

export interface ChartSpec {
  readonly title: string;
  readonly subtitle?: string;
  readonly categories: readonly string[];
  readonly series: readonly Series[];
  readonly valueLabel: string;
  /** Werte als Prozent beschriften („29,8 %“). */
  readonly percent?: boolean;
  readonly digits?: number;
  readonly valueMax?: number;
  readonly refLines?: readonly RefLine[];
  readonly band?: Band;
  /** Wert an jeden Balken oder Punkt schreiben. */
  readonly valueLabels?: boolean;
}

const FONT = 'font-family="Segoe UI, Helvetica, Arial, sans-serif"';
const TEXT = "#222";
const MUTED = "#666";
const GRID = "#ddd";
const REF = "#c0392b";
const BAND = "#2e86de";
/** Weißer Rand um Beschriftungen, damit sie über Balken und Linien lesbar bleiben. */
const HALO = 'stroke="#fff" stroke-width="3" paint-order="stroke"';

function valueText(spec: ChartSpec, value: number): string {
  return `${formatDe(value, spec.digits ?? 1)}${spec.percent ? " %" : ""}`;
}

function axisMax(spec: ChartSpec): number {
  const values: number[] = [];
  for (const s of spec.series) for (const v of [...s.values, ...(s.high ?? [])]) if (v !== null) values.push(v);
  for (const l of spec.refLines ?? []) values.push(l.value);
  if (spec.band) values.push(spec.band.to);
  return spec.valueMax ?? niceAxis(Math.max(0, ...values) * 1.08).max;
}

function header(width: number, height: number, spec: ChartSpec): string[] {
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" ${FONT}>`,
    `<rect width="${width}" height="${height}" fill="#fff"/>`,
    `<text x="16" y="26" font-size="17" font-weight="bold" fill="${TEXT}">${escapeXml(spec.title)}</text>`,
  ];
  if (spec.subtitle) out.push(`<text x="16" y="46" font-size="12" fill="${MUTED}">${escapeXml(spec.subtitle)}</text>`);
  return out;
}

function legend(series: readonly Series[], x: number, y: number): string[] {
  if (series.length < 2) return [];
  const out: string[] = [];
  let cx = x;
  for (const s of series) {
    out.push(`<rect x="${r(cx)}" y="${r(y - 10)}" width="12" height="12" fill="${s.color}"/>`);
    out.push(`<text x="${r(cx + 17)}" y="${r(y)}" font-size="12" fill="${TEXT}">${escapeXml(s.name)}</text>`);
    cx += 30 + 7 * s.name.length;
  }
  return out;
}

/** Waagerechte Hilfslinien, Bereich und Bezugslinien für eine senkrechte Werteachse. */
function valueAxisY(spec: ChartSpec, max: number, left: number, right: number, top: number, bottom: number): string[] {
  const y = (v: number): number => bottom - ((bottom - top) * v) / max;
  const out: string[] = [];
  if (spec.band) {
    const from = Math.max(0, spec.band.from);
    const to = Math.min(max, spec.band.to);
    if (to > from) {
      out.push(`<rect class="band" x="${r(left)}" y="${r(y(to))}" width="${r(right - left)}" height="${r(y(from) - y(to))}" fill="${BAND}" fill-opacity="0.12"/>`);
      out.push(`<text x="${r(right - 4)}" y="${r(y(to) + 14)}" font-size="11" text-anchor="end" fill="${BAND}">${escapeXml(spec.band.label)}</text>`);
    }
  }
  const { step } = niceAxis(max);
  for (let v = 0; v <= max + 1e-9; v += step) {
    out.push(`<line x1="${r(left)}" y1="${r(y(v))}" x2="${r(right)}" y2="${r(y(v))}" stroke="${GRID}"/>`);
    out.push(`<text x="${r(left - 6)}" y="${r(y(v) + 4)}" font-size="11" text-anchor="end" fill="${MUTED}">${formatDe(v, step < 1 ? 1 : 0)}${spec.percent ? " %" : ""}</text>`);
  }
  out.push(`<text transform="translate(16 ${r((top + bottom) / 2)}) rotate(-90)" font-size="12" text-anchor="middle" fill="${MUTED}">${escapeXml(spec.valueLabel)}</text>`);
  return out;
}

/** Bezugslinien über einer senkrechten Werteachse; nach den Balken oder Linien gezeichnet, damit sie sichtbar bleiben. */
function refLinesY(spec: ChartSpec, max: number, left: number, right: number, top: number, bottom: number): string[] {
  const y = (v: number): number => bottom - ((bottom - top) * v) / max;
  const out: string[] = [];
  for (const l of spec.refLines ?? []) {
    if (l.value > max) continue;
    const color = l.color ?? REF;
    out.push(`<line class="ref" x1="${r(left)}" y1="${r(y(l.value))}" x2="${r(right)}" y2="${r(y(l.value))}" stroke="${color}" stroke-dasharray="6 4" stroke-width="1.5"/>`);
    out.push(`<text x="${r(left + 4)}" y="${r(y(l.value) - 4)}" font-size="11" fill="${color}" ${HALO}>${escapeXml(l.label)}</text>`);
  }
  return out;
}

/** Senkrechte (gruppierte) Balken mit optionalen Fehlerbalken, Bezugslinien und Zielbereich. */
export function barChartSvg(spec: ChartSpec, width = 720, height = 420): string {
  const top = spec.subtitle ? 78 : 60;
  const left = 70;
  const right = width - 20;
  const bottom = height - 50;
  const max = axisMax(spec);
  const y = (v: number): number => bottom - ((bottom - top) * Math.min(v, max)) / max;
  const out = header(width, height, spec);
  out.push(...legend(spec.series, left, top - 12));
  out.push(...valueAxisY(spec, max, left, right, top, bottom));
  const groupWidth = (right - left) / Math.max(1, spec.categories.length);
  const barWidth = Math.min(60, (groupWidth * 0.75) / Math.max(1, spec.series.length));
  spec.categories.forEach((category, c) => {
    const groupLeft = left + c * groupWidth + (groupWidth - barWidth * spec.series.length) / 2;
    spec.series.forEach((s, k) => {
      const value = s.values[c];
      if (value === null || value === undefined) return;
      const x = groupLeft + k * barWidth;
      out.push(`<rect class="bar" data-value="${value}" x="${r(x + 1)}" y="${r(y(value))}" width="${r(barWidth - 2)}" height="${r(bottom - y(value))}" fill="${s.colors?.[c] ?? s.color}"/>`);
      const low = s.low?.[c];
      const high = s.high?.[c];
      let labelY = y(value) - 5;
      if (low !== null && low !== undefined && high !== null && high !== undefined) {
        const cx = x + barWidth / 2;
        out.push(`<path class="ci" d="M${r(cx)} ${r(y(low))}V${r(y(high))}M${r(cx - 5)} ${r(y(low))}H${r(cx + 5)}M${r(cx - 5)} ${r(y(high))}H${r(cx + 5)}" stroke="${TEXT}" stroke-width="1.2" fill="none"/>`);
        labelY = Math.min(labelY, y(high) - 5);
      }
      if (spec.valueLabels) out.push(`<text x="${r(x + barWidth / 2)}" y="${r(labelY)}" font-size="11" text-anchor="middle" fill="${TEXT}">${valueText(spec, value)}</text>`);
    });
    out.push(`<text x="${r(left + c * groupWidth + groupWidth / 2)}" y="${r(bottom + 18)}" font-size="12" text-anchor="middle" fill="${TEXT}">${escapeXml(category)}</text>`);
  });
  out.push(...refLinesY(spec, max, left, right, top, bottom));
  out.push(`<line x1="${left}" y1="${r(bottom)}" x2="${right}" y2="${r(bottom)}" stroke="${MUTED}"/>`);
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}

/** Waagerechte Balken (z. B. für viele Karten), Kategorien von oben nach unten. */
export function hbarChartSvg(spec: ChartSpec, width = 760): string {
  const rowHeight = 8 + 12 * Math.max(1, spec.series.length);
  const top = spec.subtitle ? 84 : 66;
  const height = top + rowHeight * spec.categories.length + 40;
  const longest = Math.max(4, ...spec.categories.map((c) => c.length));
  const left = 20 + Math.min(220, 7 * longest);
  const right = width - 70;
  const bottom = height - 34;
  const max = axisMax(spec);
  const x = (v: number): number => left + ((right - left) * Math.min(v, max)) / max;
  const out = header(width, height, spec);
  out.push(...legend(spec.series, left, top - 14));
  const { step } = niceAxis(max);
  for (let v = 0; v <= max + 1e-9; v += step) {
    out.push(`<line x1="${r(x(v))}" y1="${top}" x2="${r(x(v))}" y2="${r(bottom)}" stroke="${GRID}"/>`);
    out.push(`<text x="${r(x(v))}" y="${r(bottom + 15)}" font-size="11" text-anchor="middle" fill="${MUTED}">${formatDe(v, step < 1 ? 1 : 0)}${spec.percent ? " %" : ""}</text>`);
  }
  out.push(`<text x="${r((left + right) / 2)}" y="${r(bottom + 30)}" font-size="12" text-anchor="middle" fill="${MUTED}">${escapeXml(spec.valueLabel)}</text>`);
  spec.categories.forEach((category, c) => {
    const rowTop = top + c * rowHeight + 4;
    out.push(`<text x="${r(left - 6)}" y="${r(rowTop + (rowHeight - 8) / 2 + 4)}" font-size="12" text-anchor="end" fill="${TEXT}">${escapeXml(category)}</text>`);
    spec.series.forEach((s, k) => {
      const value = s.values[c];
      if (value === null || value === undefined) return;
      const barTop = rowTop + 12 * k;
      out.push(`<rect class="bar" data-value="${value}" x="${left}" y="${r(barTop)}" width="${r(x(value) - left)}" height="10" fill="${s.color}"/>`);
      if (spec.valueLabels) out.push(`<text x="${r(x(value) + 4)}" y="${r(barTop + 9)}" font-size="10" fill="${TEXT}">${valueText(spec, value)}</text>`);
    });
  });
  for (const l of spec.refLines ?? []) {
    if (l.value > max) continue;
    out.push(`<line class="ref" x1="${r(x(l.value))}" y1="${top}" x2="${r(x(l.value))}" y2="${r(bottom)}" stroke="${l.color ?? REF}" stroke-dasharray="6 4" stroke-width="1.5"/>`);
  }
  out.push(`<line x1="${left}" y1="${top}" x2="${left}" y2="${r(bottom)}" stroke="${MUTED}"/>`);
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}

/** Linien über Kategorien (z. B. Messungen nacheinander); fehlende Werte unterbrechen die Linie. */
export function lineChartSvg(spec: ChartSpec, width = 720, height = 420): string {
  const top = spec.subtitle ? 78 : 60;
  const left = 70;
  const right = width - 30;
  const bottom = height - 50;
  const max = axisMax(spec);
  const y = (v: number): number => bottom - ((bottom - top) * Math.min(v, max)) / max;
  const n = spec.categories.length;
  const x = (i: number): number => (n <= 1 ? (left + right) / 2 : left + 30 + ((right - left - 60) * i) / (n - 1));
  const out = header(width, height, spec);
  out.push(...legend(spec.series, left, top - 12));
  out.push(...valueAxisY(spec, max, left, right, top, bottom));
  spec.categories.forEach((category, i) => {
    out.push(`<text x="${r(x(i))}" y="${r(bottom + 18)}" font-size="12" text-anchor="middle" fill="${TEXT}">${escapeXml(category)}</text>`);
  });
  const endLabels: { x: number; y: number; text: string; color: string }[] = [];
  for (const s of spec.series) {
    let d = "";
    let pen = false;
    s.values.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${r(x(i))} ${r(y(v))}`;
      pen = true;
    });
    if (d) out.push(`<path class="line" d="${d}" stroke="${s.color}" stroke-width="2.5" fill="none"/>`);
    s.values.forEach((v, i) => {
      if (v === null) return;
      out.push(`<circle class="point" data-value="${v}" cx="${r(x(i))}" cy="${r(y(v))}" r="4" fill="${s.color}"/>`);
    });
    const lastIndex = s.values.length - 1;
    const last = s.values[lastIndex];
    if (spec.valueLabels && last !== null && last !== undefined) endLabels.push({ x: x(lastIndex) + 8, y: y(last) + 4, text: valueText(spec, last), color: s.color });
  }
  // Endbeschriftungen nicht übereinander: von oben nach unten mindestens 12 px Abstand.
  endLabels.sort((a, b) => a.y - b.y);
  let previous = -Infinity;
  for (const label of endLabels) {
    const labelY = Math.max(label.y, previous + 12);
    previous = labelY;
    out.push(`<text x="${r(label.x)}" y="${r(labelY)}" font-size="11" fill="${label.color}">${label.text}</text>`);
  }
  out.push(...refLinesY(spec, max, left, right, top, bottom));
  out.push(`<line x1="${left}" y1="${r(bottom)}" x2="${right}" y2="${r(bottom)}" stroke="${MUTED}"/>`);
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}

// ---------------------------------------------------------------------------------------------
// Diagramme aus den CSVs der Simulationsreihe

/** Feste Farben je Anführer (gut unterscheidbar, auch bei Rot-Grün-Schwäche). */
export const LEADER_COLORS: Readonly<Record<string, string>> = {
  brann: "#4e79a7",
  ilyra: "#f28e2b",
  vex: "#59a14f",
  morgra: "#b07aa1",
};
const FALLBACK_COLORS = ["#4e79a7", "#f28e2b", "#59a14f", "#b07aa1", "#e15759", "#76b7b2"];

function leaderColor(id: string, index: number): string {
  return LEADER_COLORS[id] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length] ?? "#888";
}

const FAIR = { value: 25, label: "fair 25 %", color: BAND } as const;
const LIMIT = { value: 35, label: "Grenze 35 % (B-3)" } as const;
const ROUND_TARGET: Band = { from: 15, to: 20, label: "Ziel 15–20 Runden (B-3)" };

/** Ø Rundenzahl aus `runden.csv` (nach Partien gewichtet). */
export function meanRounds(rounds: readonly CsvRow[]): number {
  let games = 0;
  let sum = 0;
  for (const row of rounds) {
    const n = num(row, "games");
    games += n;
    sum += n * num(row, "rounds");
  }
  return games > 0 ? sum / games : 0;
}

function totalGames(rounds: readonly CsvRow[]): number {
  return rounds.reduce((s, row) => s + num(row, "games"), 0);
}

/** Siegquote je Anführer mit 95-%-Bereich (`anfuehrer.csv`). */
export function leaderWinRateChart(leaders: readonly CsvRow[], subtitle?: string): string {
  return barChartSvg({
    title: "Siegquote je Anführer",
    ...(subtitle ? { subtitle } : {}),
    categories: leaders.map((l) => column(l, "name")),
    series: [
      {
        name: "Siegquote",
        color: "#888",
        colors: leaders.map((l, i) => leaderColor(column(l, "leader"), i)),
        values: leaders.map((l) => num(l, "win_rate_pct")),
        low: leaders.map((l) => optNum(l, "ci95_low_pct")),
        high: leaders.map((l) => optNum(l, "ci95_high_pct")),
      },
    ],
    valueLabel: "Siegquote",
    percent: true,
    valueMax: 50,
    refLines: [FAIR, LIMIT],
    valueLabels: true,
  });
}

export interface Stage {
  readonly label: string;
  readonly leaders: readonly CsvRow[];
  readonly rounds: readonly CsvRow[];
  readonly victories: readonly CsvRow[];
}

/** Siegquote je Anführer über mehrere Messungen (je ein `anfuehrer.csv`). */
export function winRateHistoryChart(stages: readonly Stage[], subtitle?: string): string {
  const ids: string[] = [];
  const names = new Map<string, string>();
  for (const s of stages) {
    for (const l of s.leaders) {
      const id = column(l, "leader");
      if (!names.has(id)) {
        ids.push(id);
        names.set(id, column(l, "name"));
      }
    }
  }
  return lineChartSvg({
    title: "Siegquote je Anführer im Verlauf des Balancings",
    ...(subtitle ? { subtitle } : {}),
    categories: stages.map((s) => s.label),
    series: ids.map((id, i) => ({
      name: names.get(id) ?? id,
      color: leaderColor(id, i),
      values: stages.map((s) => {
        const row = s.leaders.find((l) => column(l, "leader") === id);
        return row ? num(row, "win_rate_pct") : null;
      }),
    })),
    valueLabel: "Siegquote",
    percent: true,
    valueMax: 50,
    refLines: [FAIR, LIMIT],
    valueLabels: true,
  });
}

/** Ø Rundenzahl und Machtsieg-Anteil über mehrere Messungen. */
export function roundsHistoryChart(stages: readonly Stage[], subtitle?: string): string {
  return lineChartSvg({
    title: "Ø Rundenzahl im Verlauf des Balancings",
    ...(subtitle ? { subtitle } : {}),
    categories: stages.map((s) => s.label),
    series: [{ name: "Ø Runden", color: "#4e79a7", values: stages.map((s) => meanRounds(s.rounds)) }],
    valueLabel: "Runden je Partie",
    valueMax: 25,
    band: ROUND_TARGET,
    valueLabels: true,
  });
}

/** Verteilung der Rundenzahl (`runden.csv`) mit Zielbereich. */
export function roundsHistogramChart(rounds: readonly CsvRow[], subtitle?: string): string {
  const byRound = new Map(rounds.map((row) => [num(row, "rounds"), num(row, "share_pct")]));
  const last = Math.max(20, ...byRound.keys());
  const first = Math.min(1, ...byRound.keys());
  const categories: string[] = [];
  const values: number[] = [];
  for (let k = first; k <= last; k += 1) {
    categories.push(String(k));
    values.push(byRound.get(k) ?? 0);
  }
  const mean = meanRounds(rounds);
  return barChartSvg({
    title: "Wie viele Runden dauert eine Partie?",
    subtitle: subtitle ?? `${totalGames(rounds)} Partien, Ø ${formatDe(mean)} Runden; blau: Ziel 15–20`,
    categories,
    series: [{ name: "Anteil der Partien", color: "#4e79a7", values }],
    valueLabel: "Anteil der Partien",
    percent: true,
  }).replace("</svg>", `${roundTargetOverlay(categories.length, first)}</svg>`);
}

/** Zielbereich 15–20 als senkrechtes Band über dem Histogramm (gleiche Geometrie wie `barChartSvg`). */
function roundTargetOverlay(count: number, first: number, width = 720, height = 420): string {
  const left = 70;
  const right = width - 20;
  const top = 78;
  const bottom = height - 50;
  const groupWidth = (right - left) / Math.max(1, count);
  const from = left + (ROUND_TARGET.from - first) * groupWidth;
  const to = left + (ROUND_TARGET.to - first + 1) * groupWidth;
  return `<rect class="band" x="${r(from)}" y="${top}" width="${r(to - from)}" height="${r(bottom - top)}" fill="${BAND}" fill-opacity="0.12"/>\n<text x="${r((from + to) / 2)}" y="${top + 14}" font-size="11" text-anchor="middle" fill="${BAND}">${escapeXml(ROUND_TARGET.label)}</text>\n`;
}

/** Anteil der Siegarten (`siegarten.csv`) mit Mindestanteil 10 % für Leben und Macht (F73; Rundenlimit nur angezeigt). */
export function victoryKindsChart(victories: readonly CsvRow[], subtitle?: string): string {
  return barChartSvg({
    title: "Wie werden Partien gewonnen?",
    ...(subtitle ? { subtitle } : {}),
    categories: victories.map((v) => column(v, "label")),
    series: [
      {
        name: "Anteil",
        color: "#76b7b2",
        values: victories.map((v) => num(v, "share_pct")),
        low: victories.map((v) => optNum(v, "ci95_low_pct")),
        high: victories.map((v) => optNum(v, "ci95_high_pct")),
      },
    ],
    valueLabel: "Anteil der Partien",
    percent: true,
    valueMax: 100,
    refLines: [{ value: 10, label: "mindestens 10 % für Leben und Macht (B-3, F73)" }],
    valueLabels: true,
  });
}

/** Kaufquote je Karte (`karten.csv`): Anteil der Spieler, die die Karte kaufen, alle und Sieger. */
export function cardBuyChart(cards: readonly CsvRow[], subtitle?: string): string {
  const sorted = [...cards].sort((a, b) => num(b, "buy_rate_pct") - num(a, "buy_rate_pct") || column(a, "name").localeCompare(column(b, "name"), "de"));
  return hbarChartSvg({
    title: "Kaufquote je Karte",
    subtitle: subtitle ?? "Anteil der Spieler, die die Karte mindestens einmal kaufen",
    categories: sorted.map((c) => `${column(c, "name")} (${column(c, "cost")})`),
    series: [
      { name: "alle Spieler", color: "#9c9c9c", values: sorted.map((c) => num(c, "buy_rate_pct")) },
      { name: "Sieger", color: "#4e79a7", values: sorted.map((c) => num(c, "winner_buy_rate_pct")) },
    ],
    valueLabel: "Kaufquote (Kosten in Klammern)",
    percent: true,
    valueLabels: true,
  });
}

/** Siegquote je Anführer über die 24 Sitzordnungen (`aufstellungen.csv`): kleinster, mittlerer, größter Wert. */
export function setupSpreadChart(setups: readonly CsvRow[], leaders: readonly CsvRow[], subtitle?: string): string {
  const ids = leaders.map((l) => column(l, "leader"));
  const stats = ids.map((id) => {
    const values = setups.map((s) => num(s, `win_pct_${id}`));
    return { min: Math.min(...values), max: Math.max(...values), mean: values.reduce((a, b) => a + b, 0) / Math.max(1, values.length) };
  });
  return barChartSvg({
    title: "Einfluss der Sitzordnung",
    subtitle: subtitle ?? `Siegquote je Anführer in ${setups.length} Sitzordnungen: Balken = Mittel, Strich = kleinster bis größter Wert`,
    categories: leaders.map((l) => column(l, "name")),
    series: [
      {
        name: "Siegquote",
        color: "#bab0ac",
        values: stats.map((s) => s.mean),
        low: stats.map((s) => s.min),
        high: stats.map((s) => s.max),
      },
    ],
    valueLabel: "Siegquote",
    percent: true,
    valueMax: 80,
    refLines: [FAIR, LIMIT],
  }).replace("</svg>", `${spreadLabels(stats)}</svg>`);
}

function spreadLabels(stats: readonly { min: number; max: number }[], width = 720, height = 420): string {
  const left = 70;
  const right = width - 20;
  const top = 78;
  const bottom = height - 50;
  const groupWidth = (right - left) / Math.max(1, stats.length);
  const y = (v: number): number => bottom - ((bottom - top) * Math.min(v, 80)) / 80;
  return stats
    .map((s, i) => {
      const cx = left + i * groupWidth + groupWidth / 2 + 10;
      return `<text x="${r(cx)}" y="${r(y(s.max) + 4)}" font-size="11" fill="${TEXT}">${formatDe(s.max)} %</text>\n<text x="${r(cx)}" y="${r(y(s.min) + 4)}" font-size="11" fill="${TEXT}">${formatDe(s.min)} %</text>\n`;
    })
    .join("");
}

// ---------------------------------------------------------------------------------------------
// Befehlszeile

export interface ChartsOptions {
  /** Ordner der aktuellen Reihe (CSVs aus `npm run series`). */
  readonly current: string;
  /** Messungen für die Verlaufsdiagramme in zeitlicher Reihenfolge, je Bezeichnung und Ordner. */
  readonly history: readonly { readonly label: string; readonly dir: string }[];
  readonly out: string;
}

/** `--current ordner --history "B1b=ordner,B2a5=ordner" --out ordner`. */
export function parseChartsArgs(argv: readonly string[]): ChartsOptions {
  let current: string | undefined;
  let out: string | undefined;
  const history: { label: string; dir: string }[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (flag === "--current" || flag === "--out" || flag === "--history") {
      if (value === undefined || value.startsWith("--")) throw new Error(`${flag} braucht einen Wert`);
      i += 1;
      if (flag === "--current") current = value;
      else if (flag === "--out") out = value;
      else {
        for (const part of value.split(",")) {
          const eq = part.indexOf("=");
          if (eq <= 0 || eq === part.length - 1) throw new Error(`--history erwartet bezeichnung=ordner, nicht "${part}"`);
          history.push({ label: part.slice(0, eq).trim(), dir: part.slice(eq + 1).trim() });
        }
      }
    } else throw new Error(`Unbekannte Option: ${flag}`);
  }
  if (!current) throw new Error("--current fehlt (Ordner mit den CSVs einer Reihe)");
  return { current, history, out: out ?? "sim-output/diagramme" };
}

export interface ChartFile {
  readonly file: string;
  readonly svg: string;
}

/** Alle Diagramme aus einer Reihe und ihrem Verlauf. `read(dir, file)` liefert den CSV-Text. */
export function buildCharts(options: ChartsOptions, read: (dir: string, file: string) => string): ChartFile[] {
  const load = (dir: string, file: string): CsvRow[] => parseCsv(read(dir, file));
  const leaders = load(options.current, "anfuehrer.csv");
  const rounds = load(options.current, "runden.csv");
  const games = totalGames(rounds);
  const note = `${games} Partien GreedyBots, alle Sitzordnungen gleich oft`;
  const files: ChartFile[] = [
    { file: "siegquoten.svg", svg: leaderWinRateChart(leaders, `${note}; Strich = 95-%-Bereich`) },
    { file: "runden.svg", svg: roundsHistogramChart(rounds) },
    { file: "siegarten.svg", svg: victoryKindsChart(load(options.current, "siegarten.csv"), note) },
    { file: "karten.svg", svg: cardBuyChart(load(options.current, "karten.csv")) },
    { file: "sitzordnungen.svg", svg: setupSpreadChart(load(options.current, "aufstellungen.csv"), leaders) },
  ];
  if (options.history.length > 0) {
    const stages: Stage[] = options.history.map((h) => ({
      label: h.label,
      leaders: load(h.dir, "anfuehrer.csv"),
      rounds: load(h.dir, "runden.csv"),
      victories: load(h.dir, "siegarten.csv"),
    }));
    files.push({ file: "verlauf-siegquoten.svg", svg: winRateHistoryChart(stages, "je Messung der Simulationsreihe (GreedyBots, alle Sitzordnungen)") });
    files.push({ file: "verlauf-runden.svg", svg: roundsHistoryChart(stages, "je Messung der Simulationsreihe; blau: Ziel 15–20") });
  }
  return files;
}
