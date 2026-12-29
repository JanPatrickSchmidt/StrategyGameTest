/**
 * Abnahme V2 der Evolutions-Inhalte (V2e3, Spec erweiterungen.md E-6/E-7, balancing.md B-3).
 *
 * Bestanden, wenn
 * - jede Einheitenkarte des Mini-Sets außer Tokens zwei Äste hat und die Inhalts-Prüfung (`evolutionContentIssues`,
 *   E-6/E-7) keinen Verstoß meldet,
 * - jede Probe der Evolutions-Kalibrierung (Vorschlag: alle Seeds addiert, `poolEvolutionResults`) „ok“ oder
 *   „unsicher“ ist oder eine begründete Ausnahme in derselben Richtung hat, und zwar nur bis zu deren Grenze
 *   (`bound`), damit eine Probe bei einer späteren Messung wieder auffällt, wenn sie sich weiter entfernt,
 * - Ausnahmen mit `nonCombat` nur für Proben gelten, in denen eine Form eine Wirkung außerhalb des Kampfes hat,
 * - jede Ausnahme eine passende Messzeile hat. „zu wenig Daten“ besteht nicht.
 *
 * Rein; Ein-/Ausgabe in `evolutionCalibrationCli.ts`.
 */
import { evolutionContentIssues, type EvolutionBranch, type GameData } from "@game/engine";
import { calibrationCards, confidenceInterval, type Stars, type Tally, type Verdict, winRate } from "./calibration";
import {
  type EvolutionCalibrationResult,
  type EvolutionProbeKind,
  type EvolutionProbeRow,
  evolutionVerdict,
  EVOLUTION_TARGETS,
} from "./evolutionCalibration";

export interface EvolutionException {
  cardId: string;
  kind: EvolutionProbeKind;
  /** Evolutionsstufe der gemessenen Form (2 oder 3). */
  stage: 2 | 3;
  /** Nur bei Stufen-Proben: Ast der gemessenen Form. Bei Ast-Proben ist die gemessene Seite immer Ast A. */
  branch?: EvolutionBranch;
  /** Richtung, in der die Probe außerhalb des Ziels liegen darf (aus Sicht der gemessenen Form). */
  direction: "zu stark" | "zu schwach";
  /** Grenze der Siegquote, bis zu der die Ausnahme gilt (zu stark: höchstens, zu schwach: mindestens). */
  bound: number;
  /** Gilt nur, wenn eine der beiden Formen eine Wirkung außerhalb des Kampfes hat (Gold, Flüche …). */
  nonCombat?: boolean;
  /** Frage an Jan bzw. Abschnitt im Bericht, auf dem die Ausnahme beruht. */
  source: string;
  /** Begründung in einem Satz. */
  reason: string;
}

/**
 * Begründete Ausnahmen für die Abnahme V2 (Stand V2e3, 2026-12-29). Bezug: Gesamtmessung V2e2d
 * `npm run calibrate:evolution -- --repeats 200 --seeds 1,2,3,4,5` (alle Seeds addiert, `docs/sim/evolution-2026-12-29/`).
 * Die Grenzen lassen etwa 3 Prozentpunkte Spielraum über dem gemessenen Wert (wie `B0_EXCEPTIONS`).
 * Begründungen im Bericht `docs/berichte/evolutionen.md`, Abschnitt „Abnahme V2e3“.
 */
export const EVOLUTION_EXCEPTIONS: readonly EvolutionException[] = [
  {
    cardId: "pickpocket",
    kind: "branches",
    stage: 3,
    direction: "zu stark",
    bound: 0.705,
    nonCombat: true,
    source: "F91",
    reason: "Ast B (Diebesfürst) bringt Gold außerhalb des Kampfes; im Kampf darf er schwächer sein als Ast A (gemessen 67,4 %).",
  },
  {
    cardId: "spark_rider",
    kind: "branches",
    stage: 3,
    direction: "zu stark",
    bound: 0.685,
    nonCombat: true,
    source: "F91",
    reason: "Ast B (Beutefürst) bringt Gold außerhalb des Kampfes; im Kampf darf er schwächer sein als Ast A (gemessen 65,3 %).",
  },
  {
    cardId: "master_thief",
    kind: "branches",
    stage: 2,
    direction: "zu schwach",
    bound: 0.19,
    nonCombat: true,
    source: "F91",
    reason: "Ast A (Goldene Hand) bringt Gold außerhalb des Kampfes; im Kampf darf er schwächer sein als Ast B (gemessen 22,4 %).",
  },
  {
    cardId: "soul_shepherd",
    kind: "stage",
    stage: 2,
    branch: "A",
    direction: "zu stark",
    bound: 0.99,
    source: "F91",
    reason:
      "Zuschlag +3 ist schon die kleinste ganze Zahl in der E-6-Leitplanke (≥ 25 % von 9); Schild 1 statt 2 senkt die Stufe auf 94 %, " +
      "kippt aber Ast A gegen B auf 35 % (gemessen 97,2 %).",
  },
];

export type EvolutionProbeStatus = "im Ziel" | "Ausnahme" | "offen";

export interface EvolutionAcceptanceRow {
  row: EvolutionProbeRow;
  rate: number | null;
  verdict: Verdict;
  status: EvolutionProbeStatus;
  exception: EvolutionException | undefined;
  /** Begründung, warum eine Probe offen ist (leer, wenn nicht offen). */
  problem: string;
}

export interface EvolutionAcceptance {
  /** Verstöße der Inhalts-Prüfung (E-6/E-7), auch Karten ohne Äste. */
  contentIssues: string[];
  /** Einheitenkarten außer Tokens ohne Messzeile (z. B. mit `--cards` nur teilweise gemessen). */
  unmeasuredCards: string[];
  probes: EvolutionAcceptanceRow[];
  /** Ausnahmen, deren Probe inzwischen im Ziel liegt (Hinweis, kein Fehler). */
  unusedExceptions: EvolutionException[];
  /** Ausnahmen ohne passende Messzeile. */
  unknownExceptions: EvolutionException[];
  passed: boolean;
}

/** Passt eine Ausnahme zu einer Messzeile? */
export function exceptionMatches(e: EvolutionException, row: EvolutionProbeRow): boolean {
  if (e.cardId !== row.cardId || e.kind !== row.kind || e.stage !== row.form.stage) return false;
  return e.kind === "branches" || e.branch === row.form.branch;
}

const inOrNearTarget = (v: Verdict): boolean => v === "ok" || v === "unsicher";

/** Prüft Kartendaten und eine (vorzugsweise über Seeds addierte) Messung gegen die Abnahme V2. */
export function assessEvolution(
  data: GameData,
  result: EvolutionCalibrationResult,
  exceptions: readonly EvolutionException[] = EVOLUTION_EXCEPTIONS,
): EvolutionAcceptance {
  const units = calibrationCards(data);
  const contentIssues = units.flatMap((card) => evolutionContentIssues(card));
  const measured = new Set(result.rows.map((r) => r.cardId));
  const unmeasuredCards = units.filter((c) => !measured.has(c.id)).map((c) => c.id);
  const used = new Set<EvolutionException>();
  const probes: EvolutionAcceptanceRow[] = result.rows.map((row) => {
    const v = evolutionVerdict(row);
    const rate = winRate(row.tally);
    const exception = exceptions.find((e) => exceptionMatches(e, row));
    if (exception) used.add(exception);
    const out: EvolutionAcceptanceRow = { row, rate, verdict: v, status: "offen", exception, problem: "" };
    if (inOrNearTarget(v)) {
      out.status = "im Ziel";
      return out;
    }
    if (v === "zu wenig Daten" || rate === null) {
      out.problem = "zu wenig Daten";
      return out;
    }
    if (!exception) {
      out.problem = `${v}, keine begründete Ausnahme`;
      return out;
    }
    if (exception.direction !== v) {
      out.problem = `${v}, Ausnahme gilt nur für „${exception.direction}“`;
      return out;
    }
    if (exception.direction === "zu stark" ? rate > exception.bound : rate < exception.bound) {
      out.problem = `${v} über die Grenze der Ausnahme (${(exception.bound * 100).toFixed(1)} %) hinaus`;
      return out;
    }
    if (exception.nonCombat && !row.nonCombat) {
      out.problem = "Ausnahme verlangt eine Wirkung außerhalb des Kampfes, die Probe hat keine";
      return out;
    }
    out.status = "Ausnahme";
    return out;
  });
  const unusedExceptions = exceptions.filter((e) => used.has(e) && probes.some((p) => p.exception === e && p.status === "im Ziel"));
  const unknownExceptions = exceptions.filter((e) => !used.has(e));
  const passed =
    contentIssues.length === 0 &&
    unmeasuredCards.length === 0 &&
    probes.every((p) => p.status !== "offen") &&
    unknownExceptions.length === 0;
  return { contentIssues, unmeasuredCards, probes, unusedExceptions, unknownExceptions, passed };
}

function pct(rate: number | null): string {
  return rate === null ? "–" : `${(rate * 100).toFixed(1)} %`;
}

function ciText(t: Tally): string {
  const ci = confidenceInterval(t);
  return ci === null ? "–" : `${(ci.low * 100).toFixed(1)}–${(ci.high * 100).toFixed(1)} %`;
}

function probeText(row: EvolutionProbeRow): string {
  return row.kind === "branches"
    ? `Ast A gegen Ast B, Stufe ${row.form.stage} (${row.label})`
    : `Stufe ${row.form.stage} Ast ${row.form.branch ?? ""} gegen Grundform (${row.label})`;
}

/** Zusammenfassung der Abnahme als Markdown. */
export function summarizeEvolutionAcceptance(acceptance: EvolutionAcceptance): string {
  const out: string[] = [];
  const counts = { "im Ziel": 0, Ausnahme: 0, offen: 0 };
  for (const p of acceptance.probes) counts[p.status] += 1;
  out.push(`## Abnahme V2 (V2e3): ${acceptance.passed ? "bestanden" : "nicht bestanden"}`);
  out.push("");
  out.push(
    `Proben: ${acceptance.probes.length} (im Ziel oder „unsicher“ ${counts["im Ziel"]}, begründete Ausnahme ${counts.Ausnahme}, offen ${counts.offen}). ` +
      `Ziele (Vorschlag F90): Stufe 2 ${Math.round(EVOLUTION_TARGETS.stage2.min * 100)}–${Math.round(EVOLUTION_TARGETS.stage2.max * 100)} %, ` +
      `Stufe 3 ab ${Math.round(EVOLUTION_TARGETS.stage3.min * 100)} %, Äste ${Math.round(EVOLUTION_TARGETS.branches.min * 100)}–${Math.round(EVOLUTION_TARGETS.branches.max * 100)} %.`,
  );
  out.push(
    acceptance.contentIssues.length === 0
      ? "Inhalts-Prüfung (E-6/E-7): jede Einheitenkarte außer Tokens hat zwei Äste, keine Verstöße."
      : `Inhalts-Prüfung (E-6/E-7): ${acceptance.contentIssues.length} Verstöße: ${acceptance.contentIssues.join("; ")}`,
  );
  if (acceptance.unmeasuredCards.length > 0) out.push(`Nicht gemessen: ${acceptance.unmeasuredCards.join(", ")}.`);
  const listed = acceptance.probes.filter((p) => p.status !== "im Ziel");
  if (listed.length > 0) {
    out.push("");
    out.push("| Karte | Probe | Siegquote | 95-%-Bereich | Bewertung | Status | Grenze | Bezug | Begründung bzw. Problem |");
    out.push("| --- | --- | ---: | ---: | --- | --- | ---: | --- | --- |");
    for (const p of listed) {
      const e = p.exception;
      out.push(
        `| ${p.row.name} | ${probeText(p.row)}${p.row.nonCombat ? " *" : ""} | ${pct(p.rate)} | ${ciText(p.row.tally)} | ${p.verdict} | ${p.status} | ` +
          `${e ? pct(e.bound) : "–"} | ${e?.source ?? "–"} | ${p.status === "offen" ? p.problem : (e?.reason ?? "")} |`,
      );
    }
  }
  for (const e of acceptance.unusedExceptions) out.push(`Hinweis: Ausnahme ${e.cardId} (${e.kind}, Stufe ${e.stage}) wird nicht mehr gebraucht.`);
  for (const e of acceptance.unknownExceptions) out.push(`Fehler: Ausnahme ${e.cardId} (${e.kind}, Stufe ${e.stage}) hat keine Messzeile.`);
  return out.join("\n");
}

/** Liest eine CSV von `evolutionCsv` zurück (z. B. eine eingecheckte Messung), damit sie erneut geprüft werden kann. */
export function parseEvolutionCsv(csv: string): EvolutionProbeRow[] {
  const lines = csv.trim().split("\n");
  const header = splitCsvLine(lines[0] ?? "");
  const col = (name: string): number => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`Spalte fehlt: ${name}`);
    return i;
  };
  const num = (cells: string[], name: string): number => Number(cells[col(name)]);
  const branch = (text: string | undefined): EvolutionBranch | null => (text === "A" || text === "B" ? text : null);
  const stage = (n: number): 1 | 2 | 3 => {
    if (n !== 1 && n !== 2 && n !== 3) throw new Error(`Unbekannte Stufe: ${n}`);
    return n;
  };
  const stars = (n: number): Stars => {
    if (n !== 1 && n !== 2) throw new Error(`Unbekannter Stern: ${n}`);
    return n;
  };
  return lines.slice(1).map((line) => {
    const c = splitCsvLine(line);
    const kind = c[col("probe")];
    if (kind !== "stage" && kind !== "branches") throw new Error(`Unbekannte Probe: ${kind}`);
    const formStars = stars(num(c, "stars"));
    const form = { stars: formStars, stage: stage(num(c, "stage")), branch: branch(c[col("branch")]) };
    const versusStage = stage(num(c, "versus_stage"));
    const versus = { stars: formStars, stage: versusStage, branch: branch(c[col("versus_branch")]) };
    return {
      cardId: c[col("card")] ?? "",
      name: c[col("name")] ?? "",
      cost: num(c, "cost"),
      kind,
      form,
      versus,
      label: c[col("label")] ?? "",
      tally: { fights: num(c, "fights"), pairs: num(c, "pairs"), wins: num(c, "wins"), draws: num(c, "draws"), losses: num(c, "losses") },
      target: { min: num(c, "target_min_pct") / 100, max: num(c, "target_max_pct") / 100 },
      nonCombat: c[col("non_combat")] === "yes",
    };
  });
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      cells.push(cur);
      cur = "";
    } else cur += ch;
  }
  cells.push(cur);
  return cells;
}
