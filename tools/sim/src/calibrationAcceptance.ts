/**
 * Abnahme der Kampf-Kalibrierung B0 (B0c5, Spec B-1/B-3): „alle Karten im Zielbereich oder begründete Ausnahme“.
 *
 * - Karte je Sternstufe: im Ziel, wenn die Bewertung „ok“ oder „unsicher“ ist (der 95-%-Bereich berührt das Ziel 45–55 %).
 *   „zu stark“/„zu schwach“ ist nur mit einer begründeten Ausnahme in derselben Richtung erlaubt, und nur bis zu deren
 *   Grenze (`bound`). So fällt eine Karte bei einer späteren Messung wieder auf, wenn sie sich weiter entfernt.
 * - Ausnahmen mit `swapInTarget` (F67) gelten nur, solange die Tauschprobe dieser Karte (★2 gegen ★1 mit dreifachen
 *   Kosten, Durchschnitt über alle Gegner) im Ziel 50–65 % liegt.
 * - B-1 (F65): die Tauschprobe je Kostenstufe (1 und 2 Gold) muss „ok“ oder „unsicher“ sein.
 * - „zu wenig Daten“ besteht nicht.
 *
 * Rein; Ein-/Ausgabe in `calibrationCli.ts`.
 */
import {
  averageByCost,
  ARMY_TARGET,
  type CalibrationResult,
  confidenceInterval,
  DUEL_TARGET,
  type DuelRow,
  emptyTally,
  type Stars,
  type Tally,
  verdict,
  type Verdict,
  winRate,
} from "./calibration";

export interface CalibrationException {
  cardId: string;
  stars: Stars;
  /** Richtung, in der die Karte außerhalb des Ziels liegen darf. */
  direction: "zu stark" | "zu schwach";
  /** Grenze der Siegquote, bis zu der die Ausnahme gilt (zu stark: höchstens, zu schwach: mindestens). */
  bound: number;
  /** Frage an Jan bzw. Vorschlag im Bericht, auf der die Ausnahme beruht. */
  source: string;
  /** Begründung in einem Satz. */
  reason: string;
  /** Gilt nur, wenn die Tauschprobe dieser Karte im Ziel 50–65 % liegt (F67). */
  swapInTarget?: boolean;
}

/**
 * Begründete Ausnahmen für die Abnahme B0 (Stand B0c5, 2026-12-03). Bezug: Messung
 * `npm run calibrate -- --battles 12000 --budget empfohlen --same-count --seeds 1-5`; Begründungen im Kalibrierungsbericht,
 * Abschnitt „B0c5“. Die Grenzen lassen etwa 3 Prozentpunkte Spielraum über dem gemessenen Wert, damit kleine
 * Änderungen anderer Karten die Abnahme nicht kippen, eine deutliche Verschlechterung aber auffällt.
 */
export const B0_EXCEPTIONS: readonly CalibrationException[] = [
  {
    cardId: "apprentice",
    stars: 1,
    direction: "zu schwach",
    bound: 0.4,
    source: "F68",
    reason: "Zauberschaden schon bei −50 %; mehr Leben oder Angriff hebt ★2 über das Ziel der Tauschprobe.",
  },
  {
    cardId: "pickpocket",
    stars: 1,
    direction: "zu schwach",
    bound: 0.4,
    source: "F68",
    reason: "Angriff 1 und Leben 3 an beiden ±50-%-Grenzen; Angriff 2 bringt ★2 auf 72 % (Tauschprobe 74 %).",
  },
  {
    cardId: "gravedigger",
    stars: 2,
    direction: "zu stark",
    bound: 0.63,
    source: "F67",
    reason: "B-1 geht vor: ★2 soll etwas stärker sein als ★1 mit dreifachen Kosten; Tauschprobe im Ziel.",
    swapInTarget: true,
  },
  {
    cardId: "goblin_skirmisher",
    stars: 2,
    direction: "zu stark",
    bound: 0.63,
    source: "F67",
    reason: "B-1 geht vor: jede Abschwächung drückt die Tauschprobe gegen Erzmagier/Champion unter 50 %.",
    swapInTarget: true,
  },
  {
    cardId: "mercenary",
    stars: 2,
    direction: "zu stark",
    bound: 0.63,
    source: "F67",
    reason: "B-1 geht vor: jede Abschwächung drückt die Tauschprobe gegen Erzmagier/Champion unter 50 %.",
    swapInTarget: true,
  },
  {
    cardId: "banner_bearer",
    stars: 1,
    direction: "zu stark",
    bound: 0.72,
    source: "F64",
    reason: "Stärke steckt in der Aura (+1 Angriff für alle Verbündeten), Leben schon bei −50 %; Angriff 1 macht ★2 zu schwach.",
  },
  {
    cardId: "fence",
    stars: 1,
    direction: "zu schwach",
    bound: 0.25,
    source: "V8",
    reason: "Wert liegt außerhalb des Kampfes (1 Gold je Runde in der Reserve); im Kampf nur 1/3.",
  },
  {
    cardId: "fence",
    stars: 2,
    direction: "zu schwach",
    bound: 0.11,
    source: "V8",
    reason: "Wert liegt außerhalb des Kampfes; ★2 kostet 9 Gold und bringt im Kampf nur 2/6.",
  },
  {
    cardId: "ranger",
    stars: 2,
    direction: "zu stark",
    bound: 0.6,
    source: "F70",
    reason: "Knapp über dem Ziel; Angriff und Zauberschaden an der −50-%-Grenze, Leben 2 macht beide Sterne zu schwach.",
  },
  {
    cardId: "tinker",
    stars: 2,
    direction: "zu schwach",
    bound: 0.36,
    source: "F69",
    reason: "Beschwörung wächst mit dem Stern nicht mit (★2 ruft weiter einen ★1-Goblin); jede Änderung hebt ★1 über 55 %.",
  },
  {
    cardId: "ancestor_pole",
    stars: 2,
    direction: "zu schwach",
    bound: 0.19,
    source: "F69",
    reason: "Buff je Rasse wächst mit dem Stern nicht mit (Angriff 0); jede Änderung hebt ★1 über 55 %.",
  },
  {
    cardId: "soul_shepherd",
    stars: 1,
    direction: "zu stark",
    bound: 0.6,
    source: "F70",
    reason: "Knapp über dem Ziel; Fähigkeit wirkt nur außerhalb des Kampfes, Leben 5 macht ★2 zu schwach (36 %).",
  },
];

export type CardStatus = "im Ziel" | "Ausnahme" | "offen";

export interface CardAcceptanceRow {
  cardId: string;
  name: string;
  stars: Stars;
  rate: number | null;
  verdict: Verdict;
  status: CardStatus;
  exception: CalibrationException | undefined;
  /** Begründung, warum eine Karte offen ist (leer, wenn nicht offen). */
  problem: string;
  /** Tauschprobe dieser ★2-Karte (Durchschnitt über alle Gegner mit genau dreifachen Kosten), falls gemessen. */
  swapRate: number | null;
}

export interface SwapAcceptanceRow {
  cost: number;
  rate: number | null;
  verdict: Verdict;
  passed: boolean;
}

export interface B0Acceptance {
  cards: CardAcceptanceRow[];
  swaps: SwapAcceptanceRow[];
  /** Ausnahmen, deren Karte inzwischen im Ziel liegt (Hinweis, kein Fehler). */
  unusedExceptions: CalibrationException[];
  /** Ausnahmen ohne passende Messzeile (z. B. Karte umbenannt). */
  unknownExceptions: CalibrationException[];
  passed: boolean;
}

function swapTallyOf(rows: readonly DuelRow[], cardId: string): Tally | null {
  const own = rows.filter((r) => r.cardId === cardId && r.opponentCost === r.cost * 3);
  if (own.length === 0) return null;
  const t = emptyTally();
  for (const r of own) {
    t.fights += r.tally.fights;
    t.wins += r.tally.wins;
    t.draws += r.tally.draws;
    t.losses += r.tally.losses;
    t.pairs += r.tally.pairs;
  }
  return t;
}

const inOrNearTarget = (v: Verdict): boolean => v === "ok" || v === "unsicher";

/** Prüft eine Messung gegen die Abnahme B0 (B-1/B-3) mit den gegebenen Ausnahmen. */
export function assessB0(result: CalibrationResult, exceptions: readonly CalibrationException[] = B0_EXCEPTIONS): B0Acceptance {
  const used = new Set<CalibrationException>();
  const cards: CardAcceptanceRow[] = result.cards.map((r) => {
    const v = verdict(r.tally, ARMY_TARGET);
    const rate = winRate(r.tally);
    const exception = exceptions.find((e) => e.cardId === r.cardId && e.stars === r.stars);
    const swapTally = r.stars === 2 ? swapTallyOf(result.swaps, r.cardId) : null;
    const swapRate = swapTally === null ? null : winRate(swapTally);
    const row: CardAcceptanceRow = { cardId: r.cardId, name: r.name, stars: r.stars, rate, verdict: v, status: "offen", exception, problem: "", swapRate };
    if (exception) used.add(exception);
    if (inOrNearTarget(v)) {
      row.status = "im Ziel";
      return row;
    }
    if (v === "zu wenig Daten" || rate === null) {
      row.problem = "zu wenig Daten";
      return row;
    }
    if (!exception) {
      row.problem = `${v}, keine begründete Ausnahme`;
      return row;
    }
    if (exception.direction !== v) {
      row.problem = `${v}, Ausnahme gilt nur für „${exception.direction}“`;
      return row;
    }
    const beyond = exception.direction === "zu stark" ? rate > exception.bound : rate < exception.bound;
    if (beyond) {
      row.problem = `${v} über die Grenze der Ausnahme (${(exception.bound * 100).toFixed(0)} %) hinaus`;
      return row;
    }
    if (exception.swapInTarget) {
      if (swapTally === null) {
        row.problem = "Ausnahme verlangt eine Tauschprobe, aber es gibt keine";
        return row;
      }
      if (!inOrNearTarget(verdict(swapTally, DUEL_TARGET))) {
        row.problem = `Tauschprobe ${verdict(swapTally, DUEL_TARGET)}, Ausnahme gilt nur mit Tauschprobe im Ziel`;
        return row;
      }
    }
    row.status = "Ausnahme";
    return row;
  });
  const swaps: SwapAcceptanceRow[] = averageByCost(result.swaps).map((s) => {
    const v = verdict(s.tally, DUEL_TARGET);
    return { cost: s.cost, rate: winRate(s.tally), verdict: v, passed: inOrNearTarget(v) };
  });
  const byKey = new Map(cards.map((c) => [`${c.cardId}#${c.stars}`, c]));
  const unusedExceptions = exceptions.filter((e) => used.has(e) && byKey.get(`${e.cardId}#${e.stars}`)?.status === "im Ziel");
  const unknownExceptions = exceptions.filter((e) => !used.has(e));
  const passed = cards.every((c) => c.status !== "offen") && swaps.every((s) => s.passed) && unknownExceptions.length === 0;
  return { cards, swaps, unusedExceptions, unknownExceptions, passed };
}

function pct(rate: number | null): string {
  return rate === null ? "–" : `${(rate * 100).toFixed(1)} %`;
}

/** Abschnitt „Abnahme B0“ als Markdown (Konsole der Kalibrierung). */
export function summarizeB0Acceptance(a: B0Acceptance, result: CalibrationResult): string {
  const out: string[] = [];
  out.push(`Abnahme B0 (B-1/B-3): ${a.passed ? "BESTANDEN" : "NICHT BESTANDEN"}`);
  out.push("Gilt für die Bezugsmessung `--battles 12000 --budget empfohlen --same-count --seeds 1-5`; andere Messungen nur als Hinweis.");
  out.push("");
  const notInTarget = a.cards.filter((c) => c.status !== "im Ziel");
  const inTarget = a.cards.length - notInTarget.length;
  out.push(`Im Ziel (ok oder unsicher): ${inTarget} von ${a.cards.length} Karten-Sternstufen; Ausnahmen: ${a.cards.filter((c) => c.status === "Ausnahme").length}; offen: ${a.cards.filter((c) => c.status === "offen").length}.`);
  if (notInTarget.length > 0) {
    out.push("");
    out.push("| Karte | ★ | Siegquote | 95-%-Bereich | Bewertung | Status | Grenze | Tauschprobe | Bezug | Begründung bzw. Problem |");
    out.push("| --- | ---: | ---: | ---: | --- | --- | ---: | ---: | --- | --- |");
    for (const c of notInTarget) {
      const row = result.cards.find((r) => r.cardId === c.cardId && r.stars === c.stars);
      const ci = row ? confidenceInterval(row.tally) : null;
      const ciText = ci ? `${(ci.low * 100).toFixed(1)}–${(ci.high * 100).toFixed(1)} %` : "–";
      const e = c.exception;
      out.push(
        `| ${c.name} | ${c.stars} | ${pct(c.rate)} | ${ciText} | ${c.verdict} | ${c.status} | ${e ? `${e.direction === "zu stark" ? "≤" : "≥"} ${(e.bound * 100).toFixed(0)} %` : "–"} | ${pct(c.swapRate)} | ${e?.source ?? "–"} | ${c.status === "offen" ? c.problem : (e?.reason ?? "")} |`,
      );
    }
  }
  out.push("");
  out.push("| Tauschprobe (B-1, F65) | Siegquote ★2 | Bewertung (50–65 %) | bestanden |");
  out.push("| --- | ---: | --- | --- |");
  for (const s of a.swaps) out.push(`| ${s.cost} Gold | ${pct(s.rate)} | ${s.verdict} | ${s.passed ? "ja" : "nein"} |`);
  for (const e of a.unusedExceptions) out.push(`Hinweis: Ausnahme ${e.cardId} ★${e.stars} (${e.source}) wird nicht mehr gebraucht, die Karte liegt im Ziel.`);
  for (const e of a.unknownExceptions) out.push(`Fehler: Ausnahme ${e.cardId} ★${e.stars} (${e.source}) passt zu keiner gemessenen Karte.`);
  return out.join("\n");
}
