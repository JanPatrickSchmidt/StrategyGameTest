/**
 * Evolutions-Kalibrierung (V2e1, Spec erweiterungen.md E-6, balancing.md B-3): misst die Äste jeder Einheitenkarte
 * auf Stufe 2 und 3 im Kampf, mit derselben Frontarena und denselben Zählwerken wie die Kampf-Kalibrierung (B0).
 *
 * Gemessen wird als Tauschprobe (wie B0c3c2): Beide Armeen haben dieselbe zufällige ★1-Begleitung auf denselben
 * Feldern; der einzige Unterschied ist ein Platz, auf dem dieselbe Karte in zwei Formen steht. Jede Paarung wird
 * mit getauschten Seiten zweimal gespielt. Begleitbudget je Wiederholung: der Reihe nach jedes Budget aus `escorts`
 * (0 = Zweikampf der beiden Formen allein).
 *
 * Proben je Karte mit Ästen:
 * - **Stufe** (`stage`): Stufe 2 eines Astes gegen die Grundform im selben Stern (★1), Stufe 3 eines Astes gegen die
 *   Grundform ★2 (Stufe 3 braucht `stage3MinStars`, heute ★2). Frage: Bringt die Stufe spürbar, aber nicht
 *   übermäßig viel? Richtwerte E-6: +40 % bzw. +80 % auf die Werte.
 * - **Äste** (`branches`): Ast A gegen Ast B in derselben Stufe und demselben Stern (Stufe 2 ★1, Stufe 3 ★2). Frage:
 *   Sind beide Äste ungefähr gleich stark (E-7: verschiedene Richtungen, keine klar bessere Wahl)?
 *
 * Zielbereiche (`EVOLUTION_TARGETS`) sind ein Vorschlag der Agenten (F90), bis Jan entscheidet. Wirkungen außerhalb des Kampfes (Gold,
 * Flüche) misst die Probe nicht; solche Stufen werden gekennzeichnet.
 * Rein und deterministisch: gleiche Optionen = gleiche Ergebnisse. Ein-/Ausgabe nur in `evolutionCalibrationCli.ts`.
 */
import {
  COMBAT_TRIGGERS,
  createRngState,
  type EvolutionBranch,
  evolutionStageData,
  type GameData,
  type RngState,
  type UnitCard,
} from "@game/engine";
import {
  type ArmyUnit,
  calibrationCards,
  confidenceInterval,
  emptyTally,
  fightArmies,
  type PlacedArmy,
  randomArmy,
  randomPlacement,
  type Score,
  type Stars,
  type Tally,
  verdict,
  type Verdict,
  winRate,
} from "./calibration";
import { withEvolution } from "./variant";

/** Eine Form einer Karte in der Probe: Stern, Evolutionsstufe und Ast (Stufe 1 = Grundform ohne Ast). */
export interface EvolutionProbeForm {
  stars: Stars;
  stage: 1 | 2 | 3;
  branch: EvolutionBranch | null;
}

export type EvolutionProbeKind = "stage" | "branches";

export interface EvolutionCalibrationOptions {
  /** Wiederholungen je Probe (jede mit beiden Seiten). */
  repeats: number;
  seed: number;
  /** Begleitbudgets in Gold, der Reihe nach je Wiederholung (0 = ohne Begleitung). */
  escorts: number[];
  /** Höchstzahl Einheiten je Armee (Begleitung höchstens `maxUnits − 1`). */
  maxUnits: number;
  /** Nur diese Karten (IDs); leer = alle Einheitenkarten mit Ästen. */
  cardIds: string[];
}

export const DEFAULT_EVOLUTION_CALIBRATION_OPTIONS: Omit<EvolutionCalibrationOptions, "maxUnits"> = {
  repeats: 200,
  seed: 1,
  escorts: [0, 4, 8],
  cardIds: [],
};

/**
 * Zielbereiche (Vorschlag F90, bis Jan entscheidet). Die Tauschprobe ist sehr empfindlich: Sonst gleiche Armeen
 * entscheidet schon ein kleiner Vorteil des einen Platzes. Mit den Richtwerten von E-6 (+40 %/+80 %, von
 * `evolutionContentIssues` geprüft) gewann Stufe 2 in der ersten Messung (V2e1, Seed 1, 200 Paarungen je Probe) im
 * Schnitt 86,8 %, Stufe 3 97,6 %. Ein Absolutwert wie „55–75 %“ würde also den Richtwert selbst verwerfen. Deshalb
 * prüfen die Stufen-Ziele nur Ausreißer um diesen Schnitt (etwa ±10 Punkte: Stufe 2 75–95 %, Stufe 3 ab 85 %); die
 * eigentliche Frage nach E-7 ist das Gleichgewicht der Äste (Ast A gegen Ast B 40–60 %).
 */
export const EVOLUTION_TARGETS: Readonly<Record<"stage2" | "stage3" | "branches", { min: number; max: number }>> = {
  stage2: { min: 0.75, max: 0.95 },
  stage3: { min: 0.85, max: 1 },
  branches: { min: 0.4, max: 0.6 },
};

export interface EvolutionProbeRow {
  cardId: string;
  name: string;
  cost: number;
  kind: EvolutionProbeKind;
  /** Form der gemessenen Seite (bei Ästen: Ast A). */
  form: EvolutionProbeForm;
  /** Form der Vergleichsseite (Grundform bzw. Ast B). */
  versus: EvolutionProbeForm;
  /** Name der gemessenen Stufe (bei Ästen: „A-Name / B-Name“). */
  label: string;
  /** Aus Sicht von `form`. */
  tally: Tally;
  target: { min: number; max: number };
  /** Eine der beiden Formen hat in dieser Stufe eine Fähigkeit, die (auch) außerhalb des Kampfes wirkt. */
  nonCombat: boolean;
}

export interface EvolutionCalibrationResult {
  options: EvolutionCalibrationOptions;
  rows: EvolutionProbeRow[];
  fights: number;
}

/** Karten der Evolutions-Kalibrierung: Einheitenkarten außer Tokens mit Ästen, wie B0 sortiert. */
export function evolutionCalibrationCards(data: GameData, cardIds: readonly string[] = []): UnitCard[] {
  const cards = calibrationCards(data).filter((c) => c.evolution !== undefined);
  if (cardIds.length === 0) return cards;
  for (const id of cardIds) {
    if (!cards.some((c) => c.id === id)) throw new RangeError(`Keine Einheitenkarte mit Ästen: ${id}`);
  }
  return cards.filter((c) => cardIds.includes(c.id));
}

/** Stufe 3 braucht mindestens `stage3MinStars` (E-2); gemessen wird im kleinsten erlaubten Stern (höchstens ★2). */
export function stage3Stars(data: GameData): Stars {
  const min = data.config.evolution.stage3MinStars;
  if (min > 2) throw new RangeError(`Stufe 3 ab ★${min} lässt sich mit ★1/★2 nicht messen`);
  return min <= 1 ? 1 : 2;
}

/** Die Proben einer Karte in fester Reihenfolge: Stufe 2 A, B; Stufe 3 A, B; Äste Stufe 2, Stufe 3. */
export function evolutionProbes(data: GameData): { kind: EvolutionProbeKind; form: EvolutionProbeForm; versus: EvolutionProbeForm }[] {
  const s3 = stage3Stars(data);
  const base = (stars: Stars): EvolutionProbeForm => ({ stars, stage: 1, branch: null });
  const evo = (stars: Stars, stage: 2 | 3, branch: EvolutionBranch): EvolutionProbeForm => ({ stars, stage, branch });
  return [
    { kind: "stage", form: evo(1, 2, "A"), versus: base(1) },
    { kind: "stage", form: evo(1, 2, "B"), versus: base(1) },
    { kind: "stage", form: evo(s3, 3, "A"), versus: base(s3) },
    { kind: "stage", form: evo(s3, 3, "B"), versus: base(s3) },
    { kind: "branches", form: evo(1, 2, "A"), versus: evo(1, 2, "B") },
    { kind: "branches", form: evo(s3, 3, "A"), versus: evo(s3, 3, "B") },
  ];
}

/** Armee-Eintrag einer Karte in einer Form (Goldwert wie B0: ★2 = dreifache Kosten). */
export function formUnit(card: UnitCard, form: EvolutionProbeForm): ArmyUnit {
  const unit: ArmyUnit = { cardId: card.id, stars: form.stars, value: card.cost * (form.stars === 2 ? 3 : 1) };
  if (form.stage > 1) unit.evolution = { stage: form.stage, branch: form.branch };
  return unit;
}

function stageName(card: UnitCard, form: EvolutionProbeForm): string {
  if (form.stage === 1 || form.branch === null || !card.evolution) return card.name;
  return evolutionStageData(card.evolution, form.branch, form.stage).name;
}

function stageHasNonCombat(card: UnitCard, form: EvolutionProbeForm): boolean {
  if (form.stage === 1 || form.branch === null || !card.evolution) return false;
  const stage = evolutionStageData(card.evolution, form.branch, form.stage);
  return (stage.abilities ?? []).some((a) => !COMBAT_TRIGGERS.includes(a.trigger));
}

function targetFor(kind: EvolutionProbeKind, form: EvolutionProbeForm): { min: number; max: number } {
  if (kind === "branches") return EVOLUTION_TARGETS.branches;
  return form.stage === 3 ? EVOLUTION_TARGETS.stage3 : EVOLUTION_TARGETS.stage2;
}

/**
 * Eine Paarung: gleiche ★1-Begleitung (ohne Evolution) auf gleichen Feldern, Armee A mit `card` in `form`,
 * Armee B mit `card` in `versus`.
 */
export function evolutionPairing(
  rng: RngState,
  data: GameData,
  escortCards: readonly UnitCard[],
  card: UnitCard,
  form: EvolutionProbeForm,
  versus: EvolutionProbeForm,
  escortBudget: number,
  maxUnits: number,
): { a: PlacedArmy; b: PlacedArmy } {
  const escort = escortBudget > 0 && maxUnits > 1 ? randomArmy(rng, escortCards, escortBudget, maxUnits - 1, false) : [];
  const cells = randomPlacement(rng, data.config.arenas.frontZone, escort.length + 1);
  return {
    a: { units: [...escort, formUnit(card, form)], cells },
    b: { units: [...escort, formUnit(card, versus)], cells },
  };
}

function addScore(t: Tally, score: Score): void {
  t.fights += 1;
  if (score === 1) t.wins += 1;
  else if (score === 0.5) t.draws += 1;
  else t.losses += 1;
}

/**
 * Führt alle Proben aus. Der Schalter `features.evolution` wird nur im Speicher eingeschaltet (`withEvolution`).
 * Jede Probe hat ihren eigenen Zufallsstrom (Seed, Karte, Probe), Ergebnisse hängen also nicht von `cardIds` ab.
 */
export function runEvolutionCalibration(source: GameData, options: EvolutionCalibrationOptions): EvolutionCalibrationResult {
  const data = withEvolution(source, true);
  const escortCards = calibrationCards(data);
  const cards = evolutionCalibrationCards(data, options.cardIds);
  const allCards = evolutionCalibrationCards(data);
  const probes = evolutionProbes(data);
  const escorts = options.escorts.length > 0 ? options.escorts : [0];
  const rows: EvolutionProbeRow[] = [];
  let fights = 0;
  for (const card of cards) {
    const cardIndex = allCards.findIndex((c) => c.id === card.id);
    probes.forEach((probe, probeIndex) => {
      const rng = createRngState(options.seed * 7919 + cardIndex * 101 + probeIndex + 3_000_017);
      const tally = emptyTally();
      for (let r = 0; r < options.repeats; r++) {
        const escortBudget = escorts[r % escorts.length] as number;
        const { a, b } = evolutionPairing(rng, data, escortCards, card, probe.form, probe.versus, escortBudget, options.maxUnits);
        for (const aSide of ["first", "second"] as const) addScore(tally, fightArmies(data, rng, a, b, aSide));
        tally.pairs += 1;
        fights += 2;
      }
      const label =
        probe.kind === "branches" ? `${stageName(card, probe.form)} / ${stageName(card, probe.versus)}` : stageName(card, probe.form);
      rows.push({
        cardId: card.id,
        name: card.name,
        cost: card.cost,
        kind: probe.kind,
        form: probe.form,
        versus: probe.versus,
        label,
        tally,
        target: targetFor(probe.kind, probe.form),
        nonCombat: stageHasNonCombat(card, probe.form) || stageHasNonCombat(card, probe.versus),
      });
    });
  }
  return { options, rows, fights };
}

/** Bewertung einer Zeile nach ihrem Zielbereich (wie B0: „ok“ nur, wenn der ganze 95-%-Bereich im Ziel liegt). */
export function evolutionVerdict(row: EvolutionProbeRow): Verdict {
  return verdict(row.tally, row.target);
}

/** Summe der Zählwerke je Probenart und Stufe (z. B. „Stufe 2 über alle Karten“). */
export function evolutionAverages(rows: readonly EvolutionProbeRow[]): { kind: EvolutionProbeKind; stage: 2 | 3; tally: Tally; target: { min: number; max: number } }[] {
  const out: { kind: EvolutionProbeKind; stage: 2 | 3; tally: Tally; target: { min: number; max: number } }[] = [];
  for (const kind of ["stage", "branches"] as const) {
    for (const stage of [2, 3] as const) {
      const matching = rows.filter((r) => r.kind === kind && r.form.stage === stage);
      if (matching.length === 0) continue;
      const tally = emptyTally();
      for (const r of matching) {
        tally.fights += r.tally.fights;
        tally.wins += r.tally.wins;
        tally.draws += r.tally.draws;
        tally.losses += r.tally.losses;
        tally.pairs += r.tally.pairs;
      }
      out.push({ kind, stage, tally, target: targetFor(kind, { stars: 1, stage, branch: "A" }) });
    }
  }
  return out;
}

function pct(rate: number | null): string {
  return rate === null ? "" : (rate * 100).toFixed(1);
}

function ciPct(t: Tally): [string, string] {
  const ci = confidenceInterval(t);
  return ci === null ? ["", ""] : [pct(ci.low), pct(ci.high)];
}

function formText(form: EvolutionProbeForm): string {
  return form.stage === 1 ? `★${form.stars} Grundform` : `★${form.stars} Stufe ${form.stage} ${form.branch ?? ""}`;
}

function csvText(text: string): string {
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function targetText(target: { min: number; max: number }): string {
  return `${Math.round(target.min * 100)}–${Math.round(target.max * 100)} %`;
}

/** CSV je Karte und Probe. */
export function evolutionCsv(result: EvolutionCalibrationResult): string {
  const lines = [
    "card,name,cost,probe,stars,stage,branch,versus_stage,versus_branch,label,fights,pairs,wins,draws,losses,win_rate_pct,ci95_low_pct,ci95_high_pct,target_min_pct,target_max_pct,verdict,non_combat",
  ];
  for (const r of result.rows) {
    lines.push(
      [
        r.cardId,
        csvText(r.name),
        r.cost,
        r.kind,
        r.form.stars,
        r.form.stage,
        r.form.branch ?? "",
        r.versus.stage,
        r.versus.branch ?? "",
        csvText(r.label),
        r.tally.fights,
        r.tally.pairs,
        r.tally.wins,
        r.tally.draws,
        r.tally.losses,
        pct(winRate(r.tally)),
        ...ciPct(r.tally),
        Math.round(r.target.min * 100),
        Math.round(r.target.max * 100),
        evolutionVerdict(r),
        r.nonCombat ? "yes" : "no",
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

/** Zusammenfassung als Markdown (Konsole und Grundlage des Berichts). */
export function summarizeEvolutionCalibration(result: EvolutionCalibrationResult): string {
  const o = result.options;
  const out: string[] = [];
  out.push(
    `Evolutions-Kalibrierung: ${o.repeats} Paarungen je Probe × 2 Seiten, ${result.fights} Kämpfe, Begleitung ${o.escorts.join("/")} Gold (★1), ` +
      `höchstens ${o.maxUnits} Einheiten, Seed ${o.seed}. Zielbereiche (Vorschlag F90): Stufe 2 gegen Grundform ${targetText(EVOLUTION_TARGETS.stage2)}, ` +
      `Stufe 3 gegen Grundform ★2 ${targetText(EVOLUTION_TARGETS.stage3)}, Ast A gegen Ast B ${targetText(EVOLUTION_TARGETS.branches)}.`,
  );
  out.push("„unsicher“ = der 95-%-Bereich reicht über eine Zielgrenze; * = Wirkung auch außerhalb des Kampfes (nicht gemessen).");
  out.push("");
  out.push("| Karte | Kosten | Probe | Stufe | gegen | Kämpfe | Siegquote | 95-%-Bereich | Ziel | Bewertung |");
  out.push("| --- | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | --- |");
  for (const r of result.rows) {
    const [low, high] = ciPct(r.tally);
    out.push(
      `| ${r.name} | ${r.cost} | ${r.kind === "stage" ? "Stufe" : "Äste"} | ${r.label}${r.nonCombat ? " *" : ""} (${formText(r.form)}) | ${formText(r.versus)} | ` +
        `${r.tally.fights} | ${pct(winRate(r.tally))} % | ${low === "" ? "" : `${low}–${high} %`} | ${targetText(r.target)} | ${evolutionVerdict(r)} |`,
    );
  }
  out.push("");
  out.push("| Über alle Karten | Kämpfe | Siegquote | 95-%-Bereich | Ziel | Bewertung |");
  out.push("| --- | ---: | ---: | ---: | ---: | --- |");
  for (const a of evolutionAverages(result.rows)) {
    const [low, high] = ciPct(a.tally);
    const label = a.kind === "stage" ? `Stufe ${a.stage} gegen Grundform` : `Ast A gegen Ast B, Stufe ${a.stage}`;
    out.push(
      `| ${label} | ${a.tally.fights} | ${pct(winRate(a.tally))} % | ${low === "" ? "" : `${low}–${high} %`} | ${targetText(a.target)} | ${verdict(a.tally, a.target)} |`,
    );
  }
  const counts = new Map<Verdict, number>();
  for (const r of result.rows) counts.set(evolutionVerdict(r), (counts.get(evolutionVerdict(r)) ?? 0) + 1);
  out.push("");
  out.push(`Bewertungen: ${[...counts].map(([v, n]) => `${v} ${n}`).join(", ")} (von ${result.rows.length} Proben).`);
  return out.join("\n");
}

/** Schlüssel einer Probe über Seeds hinweg (Karte, Probenart, beide Formen). */
function probeKey(r: EvolutionProbeRow): string {
  return `${r.cardId}|${r.kind}|${formText(r.form)}|${formText(r.versus)}`;
}

function isOutlier(v: Verdict): boolean {
  return v === "zu stark" || v === "zu schwach";
}

/**
 * Mehrere Seeds zusammenfassen (V2e2d): Zählwerke je Probe werden addiert (gleiche Karten und Proben in allen
 * Ergebnissen vorausgesetzt). Das Ergebnis trägt die Optionen des ersten Laufs und die Summe der Kämpfe.
 */
export function poolEvolutionResults(results: readonly EvolutionCalibrationResult[]): EvolutionCalibrationResult {
  const first = results[0];
  if (first === undefined) throw new Error("poolEvolutionResults braucht mindestens ein Ergebnis");
  const keys = first.rows.map(probeKey);
  for (const result of results) {
    if (result.rows.length !== keys.length || result.rows.some((r, i) => probeKey(r) !== keys[i])) {
      throw new Error("Die Läufe haben verschiedene Proben (gleiche --cards verwenden)");
    }
  }
  const rows = first.rows.map((row, i) => {
    const tally = emptyTally();
    for (const result of results) {
      const t = (result.rows[i] as EvolutionProbeRow).tally;
      tally.fights += t.fights;
      tally.wins += t.wins;
      tally.draws += t.draws;
      tally.losses += t.losses;
      tally.pairs += t.pairs;
    }
    return { ...row, tally };
  });
  return { options: first.options, rows, fights: results.reduce((sum, r) => sum + r.fights, 0) };
}

/** Zeilen, die in mindestens einem Seed „zu stark“ oder „zu schwach“ sind, mit der Zahl dieser Seeds. */
export function evolutionSeedOutliers(results: readonly EvolutionCalibrationResult[]): { row: EvolutionProbeRow; seeds: number[] }[] {
  const pooled = poolEvolutionResults(results);
  const out: { row: EvolutionProbeRow; seeds: number[] }[] = [];
  pooled.rows.forEach((row, i) => {
    const seeds = results.filter((r) => isOutlier(evolutionVerdict(r.rows[i] as EvolutionProbeRow))).map((r) => r.options.seed);
    if (seeds.length > 0) out.push({ row, seeds });
  });
  return out;
}

/** Zusammenfassung über mehrere Seeds als Markdown: je Probe die Siegquote je Seed, zusammen und die Bewertung. */
export function summarizeEvolutionSeeds(results: readonly EvolutionCalibrationResult[]): string {
  const pooled = poolEvolutionResults(results);
  const o = pooled.options;
  const seeds = results.map((r) => r.options.seed);
  const out: string[] = [];
  out.push(
    `Evolutions-Kalibrierung über ${results.length} Seeds (${seeds.join(", ")}): je Seed ${o.repeats} Paarungen je Probe × 2 Seiten, ` +
      `zusammen ${pooled.fights} Kämpfe, Begleitung ${o.escorts.join("/")} Gold (★1), höchstens ${o.maxUnits} Einheiten. ` +
      `Zielbereiche (Vorschlag F90): Stufe 2 gegen Grundform ${targetText(EVOLUTION_TARGETS.stage2)}, Stufe 3 gegen Grundform ★2 ` +
      `${targetText(EVOLUTION_TARGETS.stage3)}, Ast A gegen Ast B ${targetText(EVOLUTION_TARGETS.branches)}.`,
  );
  out.push(
    "„zusammen“ = alle Seeds addiert, Bewertung danach; „Ausreißer“ = Seeds, in denen die Probe allein „zu stark“ oder „zu schwach“ ist; " +
      "* = Wirkung auch außerhalb des Kampfes (nicht gemessen).",
  );
  out.push("");
  out.push(`| Karte | Probe | Stufe | gegen | ${seeds.map((s) => `Seed ${s}`).join(" | ")} | zusammen | 95-%-Bereich | Ziel | Bewertung | Ausreißer |`);
  out.push(`| --- | --- | --- | --- | ${seeds.map(() => "---:").join(" | ")} | ---: | ---: | ---: | --- | --- |`);
  pooled.rows.forEach((row, i) => {
    const perSeed = results.map((r) => `${pct(winRate((r.rows[i] as EvolutionProbeRow).tally))} %`);
    const outlierSeeds = results.filter((r) => isOutlier(evolutionVerdict(r.rows[i] as EvolutionProbeRow))).map((r) => r.options.seed);
    const [low, high] = ciPct(row.tally);
    out.push(
      `| ${row.name} | ${row.kind === "stage" ? "Stufe" : "Äste"} | ${row.label}${row.nonCombat ? " *" : ""} (${formText(row.form)}) | ${formText(row.versus)} | ` +
        `${perSeed.join(" | ")} | ${pct(winRate(row.tally))} % | ${low === "" ? "" : `${low}–${high} %`} | ${targetText(row.target)} | ` +
        `${evolutionVerdict(row)} | ${outlierSeeds.length === 0 ? "–" : outlierSeeds.join(", ")} |`,
    );
  });
  out.push("");
  out.push(`| Über alle Karten | ${seeds.map((s) => `Seed ${s}`).join(" | ")} | zusammen | Ziel |`);
  out.push(`| --- | ${seeds.map(() => "---:").join(" | ")} | ---: | ---: |`);
  const perSeedAverages = results.map((r) => evolutionAverages(r.rows));
  evolutionAverages(pooled.rows).forEach((a, j) => {
    const label = a.kind === "stage" ? `Stufe ${a.stage} gegen Grundform` : `Ast A gegen Ast B, Stufe ${a.stage}`;
    const perSeed = perSeedAverages.map((avg) => `${pct(winRate((avg[j] as { tally: Tally }).tally))} %`);
    out.push(`| ${label} | ${perSeed.join(" | ")} | ${pct(winRate(a.tally))} % | ${targetText(a.target)} |`);
  });
  out.push("");
  out.push(`| Bewertungen | ${seeds.map((s) => `Seed ${s}`).join(" | ")} | zusammen |`);
  out.push(`| --- | ${seeds.map(() => "---:").join(" | ")} | ---: |`);
  const verdicts: Verdict[] = ["ok", "unsicher", "zu stark", "zu schwach", "zu wenig Daten"];
  for (const v of verdicts) {
    const counts = results.map((r) => r.rows.filter((row) => evolutionVerdict(row) === v).length);
    const pooledCount = pooled.rows.filter((row) => evolutionVerdict(row) === v).length;
    if (pooledCount === 0 && counts.every((n) => n === 0)) continue;
    out.push(`| ${v} | ${counts.join(" | ")} | ${pooledCount} |`);
  }
  out.push("");
  out.push(`Proben je Seed: ${pooled.rows.length}.`);
  return out.join("\n");
}

export interface EvolutionCalibrationCliOptions extends EvolutionCalibrationOptions {
  out: string | undefined;
  /** Mehrere Seeds (V2e2d); leer = nur `seed`. */
  seeds: number[];
}

/** Befehlszeile: `--repeats N --seed S --seeds 1,2,3 --escort 0,4,8 --max-units N --cards id,id --out ordner`. */
export function parseEvolutionCalibrationArgs(argv: readonly string[], boardCapacity: number): EvolutionCalibrationCliOptions {
  const options: EvolutionCalibrationCliOptions = {
    ...DEFAULT_EVOLUTION_CALIBRATION_OPTIONS,
    escorts: [...DEFAULT_EVOLUTION_CALIBRATION_OPTIONS.escorts],
    cardIds: [],
    maxUnits: boardCapacity,
    out: undefined,
    seeds: [],
  };
  const intArg = (name: string, value: string | undefined, min: number): number => {
    const n = Number(value);
    if (value === undefined || !Number.isInteger(n) || n < min) throw new Error(`${name} braucht eine ganze Zahl ≥ ${min}`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--repeats":
        options.repeats = intArg(arg, argv[++i], 1);
        break;
      case "--seed":
        options.seed = intArg(arg, argv[++i], 0);
        break;
      case "--seeds":
        options.seeds = (argv[++i] ?? "").split(",").map((part) => intArg(arg, part, 0));
        break;
      case "--escort":
        options.escorts = (argv[++i] ?? "").split(",").map((part) => intArg(arg, part, 0));
        break;
      case "--max-units":
        options.maxUnits = intArg(arg, argv[++i], 1);
        break;
      case "--cards": {
        const value = argv[++i];
        if (value === undefined || value.trim() === "") throw new Error("--cards braucht Karten-IDs");
        options.cardIds = value.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
        break;
      }
      case "--out":
        options.out = argv[++i];
        if (options.out === undefined) throw new Error("--out braucht einen Ordner");
        break;
      default:
        throw new Error(`Unbekannte Option: ${arg}`);
    }
  }
  return options;
}
