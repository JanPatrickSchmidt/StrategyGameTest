/**
 * Kampf-Kalibrierung (B0, Spec B-1/B-3): Armeen gleichen Goldwerts aus dem Mini-Set kämpfen in der
 * Frontarena gegeneinander, über viele zufällige Aufstellungen und Seeds.
 *
 * - Armeen: zufällig gewählte Einheitenkarten (ohne Tokens) bis genau zum Goldbudget, höchstens
 *   `maxUnits` Einheiten; eine ★2-Einheit kostet das Dreifache der Karte (drei Kopien, R-15.1).
 * - Jede Paarung wird zweimal gespielt, mit getauschten Seiten (gespiegelte Aufstellung, R-3.2), damit
 *   weder Seite noch Feld einen Vorteil bringen. Kämpfer-IDs (Handlungsreihenfolge, R-9.3) werden gemischt.
 * - Ausgewertet wird je Karte und Sternstufe: Anteil der Kämpfe, die eine Armee mit dieser Karte gewinnt
 *   (Unentschieden zählt halb). Ziel nach B-3: 45–55 %. Spiegel-Kämpfe (beide Armeen haben die Karte im selben
 *   Stern) zählen für diese Karte nicht (P19): Sie liefern immer genau einen Sieg und eine Niederlage und ziehen
 *   die Quote Richtung 50 %. Ihre Zahl wird je Karte ausgegeben.
 * - Unsicherheit (P19): je Karte ein 95-%-Vertrauensbereich (Wilson) über die Paarungen. Bewertet wird nur
 *   dann „zu stark“/„zu schwach“, wenn der ganze Bereich außerhalb des Ziels liegt, „ok“ nur, wenn er ganz
 *   im Ziel liegt, sonst „unsicher“.
 * - Zweikampf ★2 gegen dreifache Kosten: die ★2-Einheit einer Karte mit Kosten k gegen jede ★1-Karte mit
 *   Kosten 3·k; gibt es keine, gegen die teuersten ★1-Karten unter 3·k, aufgefüllt mit zufälligen ★1-Karten
 *   bis 3·k Gold. Ziel nach B-3: 50–65 %.
 * - Tauschprobe ★2 gegen dreifache Kosten (B0c3c2): dieselbe Frage im Armee-Kontext. Beide Armeen haben
 *   dieselbe zufällige Begleitung auf denselben Feldern; der einzige Unterschied ist ein Platz mit der ★2-Einheit
 *   (Kosten k) bzw. einer ★1-Karte mit genau 3·k Gold. Nur für Karten, zu denen es eine solche ★1-Karte gibt (F63).
 *   Gemessen wird, ob der Tausch die Armee stärker macht; Ziel wie beim Zweikampf 50–65 %.
 *
 * Nicht berücksichtigt: Rassen-Resonanz (R-17), Anführer, Zauber und Wirkungen außerhalb des Kampfes
 * (z. B. Gold bei Frontsieg); Karten mit solchen Wirkungen werden gekennzeichnet.
 * Rein und deterministisch: gleiche Optionen = gleiche Ergebnisse. Ein-/Ausgabe nur in `calibrationCli.ts`.
 */
import {
  COMBAT_TRIGGERS,
  createCombat,
  createRngState,
  effectHooks,
  type FighterInit,
  fighterFromData,
  frontArenaSize,
  frontToArena,
  type GameData,
  type GridSize,
  nextInt,
  type EvolutionForm,
  type OffsetCoord,
  type RngState,
  shuffleInPlace,
  stepCombat,
  type UnitCard,
} from "@game/engine";

export type Stars = 1 | 2;

/** Eine Einheit einer Armee: Karte, Stern, Goldwert (★2 = dreifache Kosten). */
export interface ArmyUnit {
  cardId: string;
  stars: Stars;
  value: number;
  /** V2e: Stufe und Ast der Evolution (nur für die Evolutions-Kalibrierung; wirkt nur mit `features.evolution`). */
  evolution?: EvolutionForm;
}

export interface CalibrationOptions {
  /** Anzahl Armee-Paarungen; jede wird zweimal gespielt (Seiten getauscht). */
  battles: number;
  seed: number;
  /** Goldwerte der Armeen; Paarung i nutzt `budgets[i % budgets.length]` für beide Armeen. */
  budgets: number[];
  /** Höchstzahl Einheiten je Armee (Vorgabe: `boardCapacity`). */
  maxUnits: number;
  /** Erlaubt ★2-Einheiten (dreifache Kosten) in den Armeen. */
  allowStar2: boolean;
  /** Wiederholungen je Paarung im Zweikampf ★2 gegen dreifache Kosten (je Gegner, je Seite). */
  duelRepeats: number;
  /** Wiederholungen je Paarung in der Tauschprobe ★2 gegen dreifache Kosten (je Gegner; jede mit beiden Seiten). */
  swapRepeats: number;
  /**
   * Beide Armeen einer Paarung haben gleich viele Einheiten (B0b): Armee B wird mit genau der Einheitenzahl
   * von Armee A gezogen. Ohne diese Option entscheidet die Einheitenzahl einen Großteil der Kämpfe.
   */
  sameUnitCount: boolean;
}

/**
 * Empfohlene Budgets für die Messung (B0c4b): 18 und 20 Gold geben ★2-Einheiten der 5- und 6-Gold-Karten (15 bzw.
 * 18 Gold) Begleitung bzw. überhaupt Daten; mit höchstens 15 Gold zählen für 5-Gold-★2 nur Zweikämpfe mit festem Ausgang.
 * Auf der Befehlszeile: `--budget empfohlen`.
 */
export const RECOMMENDED_BUDGETS: readonly number[] = [6, 10, 15, 18, 20];

export const DEFAULT_CALIBRATION_OPTIONS: Omit<CalibrationOptions, "maxUnits"> = {
  battles: 2000,
  seed: 1,
  budgets: [10],
  allowStar2: true,
  duelRepeats: 40,
  swapRepeats: 100,
  sameUnitCount: false,
};

/** Kartenwahl: alle Einheitenkarten außer Tokens (Startkarten, Königreich, Klassen-Pools). */
export function calibrationCards(data: GameData): UnitCard[] {
  const cards: UnitCard[] = [];
  for (const card of data.cards.values()) {
    if (card.type === "unit" && card.pool !== "token") cards.push(card);
  }
  return cards.sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id));
}

/** Hat die Karte Fähigkeiten, die nicht im Kampf wirken (dann misst die Kalibrierung nur einen Teil)? */
export function hasNonCombatAbility(card: UnitCard): boolean {
  return (card.abilities ?? []).some((a) => !COMBAT_TRIGGERS.includes(a.trigger));
}

interface Entry {
  cardId: string;
  stars: Stars;
  value: number;
}

/**
 * Zufällige Armee mit genau `budget` Gold und höchstens `maxUnits` Einheiten. Gewählt wird gleichverteilt
 * unter allen Einträgen, nach denen das Restbudget noch genau erreichbar ist.
 */
export function randomArmy(
  rng: RngState,
  cards: readonly UnitCard[],
  budget: number,
  maxUnits: number,
  allowStar2: boolean,
  exactUnits?: number,
): ArmyUnit[] {
  const entries: Entry[] = [];
  for (const card of cards) {
    entries.push({ cardId: card.id, stars: 1, value: card.cost });
    if (allowStar2) entries.push({ cardId: card.id, stars: 2, value: card.cost * 3 });
  }
  // reachable[n][v]: Lässt sich der Goldwert v mit höchstens n Einheiten (bzw. genau n bei `exactUnits`) erreichen?
  const exact = exactUnits !== undefined;
  const slots = exactUnits ?? maxUnits;
  if (exact && (slots > maxUnits || slots < 0)) throw new RangeError(`${slots} Einheiten liegen über ${maxUnits}`);
  const values = [...new Set(entries.map((e) => e.value))];
  const reachable: boolean[][] = [Array.from({ length: budget + 1 }, (_, v) => v === 0)];
  for (let n = 1; n <= slots; n++) {
    const prev = reachable[n - 1] as boolean[];
    reachable.push(prev.map((ok, v) => (!exact && ok) || values.some((x) => x <= v && prev[v - x] === true)));
  }
  if (reachable[slots]?.[budget] !== true) {
    const how = exact ? `genau ${slots}` : `höchstens ${slots}`;
    throw new RangeError(`Budget ${budget} ist mit ${how} Einheiten nicht erreichbar`);
  }
  const army: ArmyUnit[] = [];
  let remaining = budget;
  while (remaining > 0 || (exact && army.length < slots)) {
    const slotsAfter = slots - army.length - 1;
    const feasible = entries.filter((e) => e.value <= remaining && reachable[slotsAfter]?.[remaining - e.value] === true);
    if (feasible.length === 0) throw new RangeError(`Keine Armee mit ${budget} Gold möglich`);
    const pick = feasible[nextInt(rng, feasible.length)] as Entry;
    army.push({ cardId: pick.cardId, stars: pick.stars, value: pick.value });
    remaining -= pick.value;
  }
  return army;
}

/** Zufällige, verschiedene Felder der eigenen Frontzone (Koordinaten der Frontzone, R-3.2). */
export function randomPlacement(rng: RngState, zone: GridSize, count: number): OffsetCoord[] {
  const cells: OffsetCoord[] = [];
  for (let row = 0; row < zone.rows; row++) {
    for (let col = 0; col < zone.cols; col++) cells.push({ col, row });
  }
  if (count > cells.length) throw new RangeError(`${count} Einheiten passen nicht in die Frontzone`);
  return shuffleInPlace(rng, cells).slice(0, count);
}

export interface PlacedArmy {
  units: readonly ArmyUnit[];
  /** Frontzonen-Feld je Einheit. */
  cells: readonly OffsetCoord[];
}

/** Ergebnis eines Kampfs aus Sicht der ersten Armee: 1 Sieg, 0,5 Unentschieden, 0 Niederlage. */
export type Score = 0 | 0.5 | 1;

/**
 * Ein Frontkampf (R-9) mit allen Kampf-Fähigkeiten (E10a). `firstSide` = Seite der Armee `a` (R-3.2).
 * Die Kämpfer-IDs werden über `rng` gemischt.
 */
export function fightArmies(
  data: GameData,
  rng: RngState,
  a: PlacedArmy,
  b: PlacedArmy,
  aSide: "first" | "second",
): Score {
  const zone = data.config.arenas.frontZone;
  const bSide = aSide === "first" ? "second" : "first";
  const placed = [
    ...a.units.map((u, i) => ({ unit: u, team: 0, pos: frontToArena(aSide, a.cells[i] as OffsetCoord, zone) })),
    ...b.units.map((u, i) => ({ unit: u, team: 1, pos: frontToArena(bSide, b.cells[i] as OffsetCoord, zone) })),
  ];
  const ids = shuffleInPlace(
    rng,
    placed.map((_, i) => i + 1),
  );
  const inits: FighterInit[] = placed.map((p, i) =>
    fighterFromData(data, {
      id: ids[i] as number,
      team: p.team,
      kind: "card",
      sourceId: p.unit.cardId,
      stars: p.unit.stars,
      pos: p.pos,
      evolution: p.unit.evolution,
    }),
  );
  const sim = createCombat(data.config, frontArenaSize(zone), inits, effectHooks(data).hooks);
  while (stepCombat(sim)) {
    // bis zum Kampfende (R-9.7)
  }
  if (sim.winner === null) return 0.5;
  return sim.winner === 0 ? 1 : 0;
}

/** Zählwerk je Karte und Sternstufe. */
export interface Tally {
  fights: number;
  wins: number;
  draws: number;
  losses: number;
  /**
   * Unabhängige Beobachtungen für den Vertrauensbereich: Paarungen bzw. Zweikampf-Wiederholungen. Beide Kämpfe
   * einer Paarung (Seiten getauscht) nutzen dieselben Armeen und gehen meist gleich aus, zählen also als eine.
   */
  pairs: number;
}

export function emptyTally(): Tally {
  return { fights: 0, wins: 0, draws: 0, losses: 0, pairs: 0 };
}

function mergeTally(into: Tally, from: Tally): void {
  into.fights += from.fights;
  into.wins += from.wins;
  into.draws += from.draws;
  into.losses += from.losses;
  into.pairs += from.pairs;
}

function addScore(t: Tally, score: Score): void {
  t.fights += 1;
  if (score === 1) t.wins += 1;
  else if (score === 0.5) t.draws += 1;
  else t.losses += 1;
}

/** Siegquote mit halben Unentschieden; `null` ohne Kämpfe. */
export function winRate(t: Tally): number | null {
  return t.fights === 0 ? null : (t.wins + t.draws / 2) / t.fights;
}

export interface CardRow {
  cardId: string;
  name: string;
  cost: number;
  stars: Stars;
  /** Goldwert dieser Sternstufe (★2 = dreifache Kosten). */
  value: number;
  /** Kämpfe, in denen eine Armee mit dieser Karte in dieser Sternstufe kämpfte (aus deren Sicht), ohne Spiegel. */
  tally: Tally;
  /** Ausgelassene Spiegel-Kämpfe: beide Armeen hatten diese Karte in dieser Sternstufe (P19). */
  mirrorFights: number;
  nonCombatAbility: boolean;
}

export interface DuelRow {
  cardId: string;
  name: string;
  cost: number;
  /** Gegner: Karten-ID der ★1-Hauptkarte (genau 3·k Gold oder teuerste darunter, dann mit ★1-Auffüllung). */
  opponent: string;
  opponentName: string;
  /** Kosten der ★1-Hauptkarte des Gegners (gleich 3·k, wenn es eine passende Karte gibt). */
  opponentCost: number;
  /** Aus Sicht der ★2-Einheit. */
  tally: Tally;
}

export interface CalibrationResult {
  options: CalibrationOptions;
  /** Seeds der zusammengefassten Läufe (ein Lauf: `[options.seed]`). */
  seeds: number[];
  cards: CardRow[];
  duels: DuelRow[];
  /** Tauschprobe ★2 gegen ★1 mit genau dreifachen Kosten in sonst gleichen Armeen (B0c3c2). */
  swaps: DuelRow[];
  /** Anteil Unentschieden aller Armee-Kämpfe. */
  drawShare: number;
  armyFights: number;
  /** Siegquote nach Einheiten-Differenz (eigene minus gegnerische Einheiten), aus Sicht beider Armeen. */
  unitDiff: UnitDiffRow[];
}

export interface UnitDiffRow {
  diff: number;
  tally: Tally;
}

const key = (cardId: string, stars: Stars): string => `${cardId}#${stars}`;

/** Zählwerke je Karte und Sternstufe (Schlüssel `cardId#stars`) samt ausgelassener Spiegel-Kämpfe. */
export interface CardBook {
  tallies: Map<string, Tally>;
  mirrors: Map<string, number>;
}

export function emptyCardBook(): CardBook {
  return { tallies: new Map(), mirrors: new Map() };
}

/**
 * Trägt eine Paarung (beide Seiten, `scores` aus Sicht von Armee A) ins Zählwerk ein. Je Armee zählt eine
 * Karte (mit Stern) einmal pro Kampf, auch bei mehreren Kopien. Haben beide Armeen sie im selben Stern
 * (Spiegel), zählen die Kämpfe für diese Karte nicht, sondern als Spiegel (P19).
 */
export function recordPairing(
  book: CardBook,
  unitsA: readonly ArmyUnit[],
  unitsB: readonly ArmyUnit[],
  scores: readonly Score[],
): void {
  const keysA = new Set(unitsA.map((u) => key(u.cardId, u.stars)));
  const keysB = new Set(unitsB.map((u) => key(u.cardId, u.stars)));
  const tallyByKey = (k: string): Tally => {
    let t = book.tallies.get(k);
    if (!t) {
      t = emptyTally();
      book.tallies.set(k, t);
    }
    return t;
  };
  for (const [keys, other, flip] of [
    [keysA, keysB, false],
    [keysB, keysA, true],
  ] as const) {
    for (const k of keys) {
      if (other.has(k)) {
        if (!flip) book.mirrors.set(k, (book.mirrors.get(k) ?? 0) + scores.length);
        continue;
      }
      const t = tallyByKey(k);
      t.pairs += 1;
      for (const score of scores) addScore(t, flip ? flipScore(score) : score);
    }
  }
}

function flipScore(score: Score): Score {
  return score === 1 ? 0 : score === 0 ? 1 : 0.5;
}

/** Führt die Kalibrierung aus (Armee-Kämpfe und Zweikämpfe ★2 gegen dreifache Kosten). */
export function runCalibration(data: GameData, options: CalibrationOptions): CalibrationResult {
  const cards = calibrationCards(data);
  const zone = data.config.arenas.frontZone;
  const rng = createRngState(options.seed);
  const book = emptyCardBook();
  let draws = 0;
  let fights = 0;
  const diffTallies = new Map<number, Tally>();
  const addDiff = (diff: number, scores: readonly Score[]): void => {
    let t = diffTallies.get(diff);
    if (!t) {
      t = emptyTally();
      diffTallies.set(diff, t);
    }
    for (const score of scores) addScore(t, score);
    t.pairs += 1;
  };
  for (let i = 0; i < options.battles; i++) {
    const budget = options.budgets[i % options.budgets.length] as number;
    const unitsA = randomArmy(rng, cards, budget, options.maxUnits, options.allowStar2);
    const unitsB = options.sameUnitCount
      ? randomArmy(rng, cards, budget, options.maxUnits, options.allowStar2, unitsA.length)
      : randomArmy(rng, cards, budget, options.maxUnits, options.allowStar2);
    const a: PlacedArmy = { units: unitsA, cells: randomPlacement(rng, zone, unitsA.length) };
    const b: PlacedArmy = { units: unitsB, cells: randomPlacement(rng, zone, unitsB.length) };
    const scores = (["first", "second"] as const).map((aSide) => fightArmies(data, rng, a, b, aSide));
    fights += scores.length;
    draws += scores.filter((s) => s === 0.5).length;
    addDiff(unitsA.length - unitsB.length, scores);
    addDiff(unitsB.length - unitsA.length, scores.map(flipScore));
    recordPairing(book, unitsA, unitsB, scores);
  }

  const cardRows: CardRow[] = [];
  for (const card of cards) {
    for (const stars of options.allowStar2 ? ([1, 2] as const) : ([1] as const)) {
      cardRows.push({
        cardId: card.id,
        name: card.name,
        cost: card.cost,
        stars,
        value: card.cost * (stars === 2 ? 3 : 1),
        tally: book.tallies.get(key(card.id, stars)) ?? emptyTally(),
        mirrorFights: book.mirrors.get(key(card.id, stars)) ?? 0,
        nonCombatAbility: hasNonCombatAbility(card),
      });
    }
  }

  return {
    options,
    seeds: [options.seed],
    cards: cardRows,
    duels: runDuels(data, cards, options),
    swaps: runSwapTests(data, cards, options),
    drawShare: fights === 0 ? 0 : draws / fights,
    armyFights: fights,
    unitDiff: [...diffTallies.entries()].sort(([a], [b]) => a - b).map(([diff, tally]) => ({ diff, tally })),
  };
}

/** Optionen für mehrere Seeds: dieselben Optionen, je Seed ein Lauf. */
export function runCalibrationSeeds(data: GameData, options: CalibrationOptions, seeds: readonly number[]): CalibrationResult {
  if (seeds.length === 0) throw new RangeError("Mindestens ein Seed nötig");
  return combineCalibrationResults(seeds.map((seed) => runCalibration(data, { ...options, seed })));
}

/**
 * Fasst Läufe mit gleichen Optionen und verschiedenen Seeds zusammen (Summe aller Zählwerke, P19), damit der
 * Vertrauensbereich über alle Paarungen gilt.
 */
export function combineCalibrationResults(results: readonly CalibrationResult[]): CalibrationResult {
  const [first, ...rest] = results;
  if (first === undefined) throw new RangeError("Keine Ergebnisse zum Zusammenfassen");
  const copy = (t: Tally): Tally => ({ ...t });
  const combined: CalibrationResult = {
    options: first.options,
    seeds: [...first.seeds],
    cards: first.cards.map((r) => ({ ...r, tally: copy(r.tally) })),
    duels: first.duels.map((r) => ({ ...r, tally: copy(r.tally) })),
    swaps: first.swaps.map((r) => ({ ...r, tally: copy(r.tally) })),
    drawShare: first.drawShare * first.armyFights,
    armyFights: first.armyFights,
    unitDiff: first.unitDiff.map((r) => ({ ...r, tally: copy(r.tally) })),
  };
  for (const r of rest) {
    combined.seeds.push(...r.seeds);
    combined.drawShare += r.drawShare * r.armyFights;
    combined.armyFights += r.armyFights;
    r.cards.forEach((row, i) => {
      const target = combined.cards[i];
      if (target?.cardId !== row.cardId || target.stars !== row.stars) throw new Error("Läufe passen nicht zusammen");
      mergeTally(target.tally, row.tally);
      target.mirrorFights += row.mirrorFights;
    });
    for (const [rows, into] of [
      [r.duels, combined.duels],
      [r.swaps, combined.swaps],
    ] as const) {
      if (rows.length !== into.length) throw new Error("Läufe passen nicht zusammen");
      rows.forEach((row, i) => {
        const target = into[i];
        if (target?.cardId !== row.cardId || target.opponent !== row.opponent) throw new Error("Läufe passen nicht zusammen");
        mergeTally(target.tally, row.tally);
      });
    }
    for (const row of r.unitDiff) {
      const target = combined.unitDiff.find((d) => d.diff === row.diff);
      if (target) mergeTally(target.tally, row.tally);
      else combined.unitDiff.push({ diff: row.diff, tally: copy(row.tally) });
    }
  }
  combined.unitDiff.sort((a, b) => a.diff - b.diff);
  combined.drawShare = combined.armyFights === 0 ? 0 : combined.drawShare / combined.armyFights;
  return combined;
}

/** Zweikämpfe ★2 (Kosten k) gegen ★1 mit Kosten 3·k (B-1, B-3). */
export function runDuels(data: GameData, cards: readonly UnitCard[], options: CalibrationOptions): DuelRow[] {
  const zone = data.config.arenas.frontZone;
  const rng = createRngState(options.seed + 1_000_003);
  const rows: DuelRow[] = [];
  for (const card of cards) {
    const target = card.cost * 3;
    const star2: ArmyUnit = { cardId: card.id, stars: 2, value: target };
    const exact = cards.filter((c) => c.cost === target);
    const below = cards.filter((c) => c.cost < target);
    const bestBelow = Math.max(...below.map((c) => c.cost));
    // Ohne Karte mit genau 3·k: die teuersten ★1-Karten unter 3·k, aufgefüllt mit zufälligen ★1-Karten bis 3·k.
    const opponents = exact.length > 0 ? exact : below.filter((c) => c.cost === bestBelow);
    const matchups: { opponent: string; opponentName: string; opponentCost: number; army: () => ArmyUnit[] }[] = opponents.map((o) => {
      const filler = target - o.cost;
      const main: ArmyUnit = { cardId: o.id, stars: 1, value: o.cost };
      return {
        opponent: o.id,
        opponentName: filler === 0 ? o.name : `${o.name} + ${filler} Gold ★1`,
        opponentCost: o.cost,
        army: () => (filler === 0 ? [main] : [main, ...randomArmy(rng, cards, filler, options.maxUnits - 1, false)]),
      };
    });
    for (const m of matchups) {
      const tally = emptyTally();
      for (let r = 0; r < options.duelRepeats; r++) {
        const enemy = m.army();
        const a: PlacedArmy = { units: [star2], cells: randomPlacement(rng, zone, 1) };
        const b: PlacedArmy = { units: enemy, cells: randomPlacement(rng, zone, enemy.length) };
        for (const aSide of ["first", "second"] as const) addScore(tally, fightArmies(data, rng, a, b, aSide));
        tally.pairs += 1;
      }
      rows.push({
        cardId: card.id,
        name: card.name,
        cost: card.cost,
        opponent: m.opponent,
        opponentName: m.opponentName,
        opponentCost: m.opponentCost,
        tally,
      });
    }
  }
  return rows;
}

/**
 * Eine Paarung der Tauschprobe (B0c3c2, B-1): gleiche zufällige Begleitung mit `escortBudget` Gold und höchstens
 * `maxUnits − 1` Einheiten, gleiche Felder; Armee A hat zusätzlich `star2` als ★2, Armee B `opponent` als ★1.
 */
export function swapPairing(
  rng: RngState,
  cards: readonly UnitCard[],
  zone: GridSize,
  star2: UnitCard,
  opponent: UnitCard,
  escortBudget: number,
  maxUnits: number,
  allowStar2: boolean,
): { a: PlacedArmy; b: PlacedArmy } {
  const escort = escortBudget > 0 ? randomArmy(rng, cards, escortBudget, maxUnits - 1, allowStar2) : [];
  const cells = randomPlacement(rng, zone, escort.length + 1);
  return {
    a: { units: [...escort, { cardId: star2.id, stars: 2, value: star2.cost * 3 }], cells },
    b: { units: [...escort, { cardId: opponent.id, stars: 1, value: opponent.cost }], cells },
  };
}

/**
 * Tauschprobe ★2 (Kosten k) gegen ★1 mit genau 3·k Gold im Armee-Kontext (B0c3c2, B-1, B-3). Begleitbudget je
 * Wiederholung: der Reihe nach jedes Budget aus `budgets`, das größer als 3·k ist, minus 3·k. Karten ohne
 * ★1-Gegenstück mit genau 3·k Gold (F63) und Budgets ohne Platz für Begleitung fallen weg.
 */
export function runSwapTests(data: GameData, cards: readonly UnitCard[], options: CalibrationOptions): DuelRow[] {
  const zone = data.config.arenas.frontZone;
  const rng = createRngState(options.seed + 2_000_003);
  const rows: DuelRow[] = [];
  if (options.maxUnits < 2) return rows;
  for (const card of cards) {
    const target = card.cost * 3;
    const escortBudgets = options.budgets.filter((b) => b > target).map((b) => b - target);
    if (escortBudgets.length === 0) continue;
    for (const opponent of cards.filter((c) => c.cost === target)) {
      const tally = emptyTally();
      for (let r = 0; r < options.swapRepeats; r++) {
        const escortBudget = escortBudgets[r % escortBudgets.length] as number;
        const { a, b } = swapPairing(rng, cards, zone, card, opponent, escortBudget, options.maxUnits, options.allowStar2);
        for (const aSide of ["first", "second"] as const) addScore(tally, fightArmies(data, rng, a, b, aSide));
        tally.pairs += 1;
      }
      rows.push({
        cardId: card.id,
        name: card.name,
        cost: card.cost,
        opponent: opponent.id,
        opponentName: opponent.name,
        opponentCost: opponent.cost,
        tally,
      });
    }
  }
  return rows;
}

/**
 * Durchschnitt je Kostenstufe k über alle Gegner mit genau 3·k Gold (B-1, F63): Zählwerke aller Zeilen dieser
 * Stufe summiert. Zeilen mit aufgefüllten Gegnern (keine Karte mit 3·k Gold) zählen nicht.
 */
export function averageByCost(rows: readonly DuelRow[]): { cost: number; tally: Tally }[] {
  const byCost = new Map<number, Tally>();
  for (const r of rows) {
    if (r.opponentCost !== r.cost * 3) continue;
    let t = byCost.get(r.cost);
    if (!t) {
      t = emptyTally();
      byCost.set(r.cost, t);
    }
    mergeTally(t, r.tally);
  }
  return [...byCost].sort((a, b) => a[0] - b[0]).map(([cost, tally]) => ({ cost, tally }));
}

/** B-3: Zielbereiche. */
export const ARMY_TARGET = { min: 0.45, max: 0.55 } as const;
export const DUEL_TARGET = { min: 0.5, max: 0.65 } as const;

export type Verdict = "ok" | "zu stark" | "zu schwach" | "unsicher" | "zu wenig Daten";

/**
 * Mindestzahl Kämpfe, ab der eine Siegquote überhaupt bewertet wird. Der Vertrauensbereich übernimmt die
 * eigentliche Prüfung; unter 30 Kämpfen (15 Paarungen) ist die Wilson-Näherung aber selbst unzuverlässig
 * (der Bereich ist dann über ±20 Punkte breit, bei Quoten nahe 0 oder 100 % trotzdem scheinbar eng).
 */
export const MIN_FIGHTS = 30;

/** z-Wert für einen zweiseitigen 95-%-Bereich. */
const Z95 = 1.959964;

/**
 * 95-%-Vertrauensbereich der Siegquote (Wilson-Intervall, P19). Als Stichprobengröße zählen die Paarungen
 * (`pairs`), nicht die Kämpfe: Beide Seiten einer Paarung hängen voneinander ab, so ist der Bereich eher zu
 * breit als zu eng. Unentschieden zählen halb. `null` ohne Kämpfe.
 */
export function confidenceInterval(t: Tally): { low: number; high: number } | null {
  const p = winRate(t);
  const n = t.pairs > 0 ? t.pairs : t.fights;
  if (p === null || n === 0) return null;
  const z2 = Z95 * Z95;
  const center = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z95 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { low: Math.max(0, center - half), high: Math.min(1, center + half) };
}

/**
 * Bewertung nach Zielbereich (B-3) mit Unsicherheit (P19): „zu stark“/„zu schwach“ nur, wenn der ganze
 * Vertrauensbereich über bzw. unter dem Ziel liegt, „ok“ nur, wenn er ganz im Ziel liegt, sonst „unsicher“.
 */
export function verdict(t: Tally, target: { min: number; max: number }): Verdict {
  const ci = confidenceInterval(t);
  if (ci === null || t.fights < MIN_FIGHTS) return "zu wenig Daten";
  if (ci.low > target.max) return "zu stark";
  if (ci.high < target.min) return "zu schwach";
  if (ci.low >= target.min && ci.high <= target.max) return "ok";
  return "unsicher";
}

function ciPct(t: Tally): [string, string] {
  const ci = confidenceInterval(t);
  return ci === null ? ["", ""] : [pct(ci.low), pct(ci.high)];
}

function ciText(t: Tally): string {
  const [low, high] = ciPct(t);
  return low === "" ? "" : `${low}–${high} %`;
}

function pct(rate: number | null): string {
  return rate === null ? "" : (rate * 100).toFixed(1);
}

/** CSV je Karte und Sternstufe. */
export function cardsCsv(result: CalibrationResult): string {
  const lines = [
    "card,name,cost,stars,value,fights,mirror_fights,pairs,wins,draws,losses,win_rate_pct,ci95_low_pct,ci95_high_pct,verdict,non_combat_ability",
  ];
  for (const r of result.cards) {
    lines.push(
      [
        r.cardId,
        csvText(r.name),
        r.cost,
        r.stars,
        r.value,
        r.tally.fights,
        r.mirrorFights,
        r.tally.pairs,
        r.tally.wins,
        r.tally.draws,
        r.tally.losses,
        pct(winRate(r.tally)),
        ...ciPct(r.tally),
        verdict(r.tally, ARMY_TARGET),
        r.nonCombatAbility ? "yes" : "no",
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

/** CSV der Zweikämpfe ★2 gegen dreifache Kosten. */
export function duelsCsv(result: CalibrationResult): string {
  return matchupCsv(result.duels);
}

/** CSV der Tauschprobe ★2 gegen dreifache Kosten (B0c3c2); gleiche Spalten wie die Zweikämpfe. */
export function swapsCsv(result: CalibrationResult): string {
  return matchupCsv(result.swaps);
}

function matchupCsv(rows: readonly DuelRow[]): string {
  const lines = ["card,name,cost,opponent,opponent_name,fights,pairs,wins,draws,losses,win_rate_pct,ci95_low_pct,ci95_high_pct,verdict"];
  for (const r of rows) {
    lines.push(
      [
        r.cardId,
        csvText(r.name),
        r.cost,
        r.opponent,
        csvText(r.opponentName),
        r.tally.fights,
        r.tally.pairs,
        r.tally.wins,
        r.tally.draws,
        r.tally.losses,
        pct(winRate(r.tally)),
        ...ciPct(r.tally),
        verdict(r.tally, DUEL_TARGET),
      ].join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}

function csvText(text: string): string {
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Kurze Zusammenfassung als Markdown-Tabellen (für die Konsole und als Grundlage des Berichts). */
export function summarizeCalibration(result: CalibrationResult): string {
  const o = result.options;
  const out: string[] = [];
  const seeds = result.seeds.length > 1 ? `Seeds ${result.seeds.join(", ")}` : `Seed ${o.seed}`;
  out.push(
    `Kampf-Kalibrierung: ${o.battles * result.seeds.length} Paarungen × 2 Seiten = ${result.armyFights} Kämpfe, Budget ${o.budgets.join("/")} Gold, ` +
      `höchstens ${o.maxUnits} Einheiten${o.sameUnitCount ? " (beide Armeen gleich viele)" : ""}, ` +
      `★2 ${o.allowStar2 ? "erlaubt" : "aus"}, ${seeds}. ` +
      `Unentschieden: ${(result.drawShare * 100).toFixed(1)} %.`,
  );
  out.push(
    "Spiegel = ausgelassene Kämpfe, in denen beide Armeen die Karte im selben Stern hatten. 95-%-Bereich über die Paarungen; " +
      "„unsicher“ = der Bereich reicht über eine Zielgrenze.",
  );
  out.push("");
  out.push("| Karte | Kosten | ★ | Kämpfe | Spiegel | Siegquote | 95-%-Bereich | Bewertung (45–55 %) |");
  out.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |");
  for (const r of result.cards) {
    const note = r.nonCombatAbility ? " (Wirkung auch außerhalb des Kampfes)" : "";
    out.push(
      `| ${r.name} | ${r.cost} | ${r.stars} | ${r.tally.fights} | ${r.mirrorFights} | ${pct(winRate(r.tally))} % | ${ciText(r.tally)} | ${verdict(r.tally, ARMY_TARGET)}${note} |`,
    );
  }
  out.push("");
  out.push("| Einheiten-Differenz | Kämpfe | Siegquote |");
  out.push("| ---: | ---: | ---: |");
  for (const r of result.unitDiff) {
    out.push(`| ${r.diff > 0 ? "+" : ""}${r.diff} | ${r.tally.fights} | ${pct(winRate(r.tally))} % |`);
  }
  out.push("");
  out.push("| ★2-Einheit | Kosten ×3 | Gegner | Kämpfe | Siegquote ★2 | 95-%-Bereich | Bewertung (50–65 %) |");
  out.push("| --- | ---: | --- | ---: | ---: | ---: | --- |");
  for (const r of result.duels) {
    out.push(
      `| ${r.name} | ${r.cost * 3} | ${r.opponentName} | ${r.tally.fights} | ${pct(winRate(r.tally))} % | ${ciText(r.tally)} | ${verdict(r.tally, DUEL_TARGET)} |`,
    );
  }
  if (result.swaps.length > 0) {
    out.push("");
    out.push("Tauschprobe: gleiche Begleitung auf gleichen Feldern, nur ★2-Einheit gegen ★1-Karte mit genau dreifachen Kosten.");
    out.push("");
    out.push("| ★2-Einheit | Kosten ×3 | statt ★1 | Kämpfe | Siegquote ★2 | 95-%-Bereich | Bewertung (50–65 %) |");
    out.push("| --- | ---: | --- | ---: | ---: | ---: | --- |");
    for (const r of result.swaps) {
      out.push(
        `| ${r.name} | ${r.cost * 3} | ${r.opponentName} | ${r.tally.fights} | ${pct(winRate(r.tally))} % | ${ciText(r.tally)} | ${verdict(r.tally, DUEL_TARGET)} |`,
      );
    }
  }
  const duelAvg = averageByCost(result.duels);
  const swapAvg = averageByCost(result.swaps);
  if (duelAvg.length + swapAvg.length > 0) {
    out.push("");
    out.push("| Ø ★2 gegen ★1 mit dreifachen Kosten | Kosten ×3 | Kämpfe | Siegquote ★2 | 95-%-Bereich | Bewertung (50–65 %) |");
    out.push("| --- | ---: | ---: | ---: | ---: | --- |");
    for (const [label, rows] of [
      ["Zweikampf", duelAvg],
      ["Tauschprobe", swapAvg],
    ] as const) {
      for (const r of rows) {
        out.push(
          `| ${label} ${r.cost} Gold | ${r.cost * 3} | ${r.tally.fights} | ${pct(winRate(r.tally))} % | ${ciText(r.tally)} | ${verdict(r.tally, DUEL_TARGET)} |`,
        );
      }
    }
  }
  return out.join("\n");
}

/**
 * Befehlszeilen-Optionen: `--battles`, `--seed`, `--seeds`, `--budget`, `--max-units`, `--no-star2`, `--same-count`,
 * `--duel-repeats`, `--swap-repeats`, `--out`.
 */
export interface CalibrationCliOptions extends CalibrationOptions {
  /** Ordner für die CSVs. */
  out: string | undefined;
  /** Mehrere Seeds (`--seeds 1-5` oder `1,3,7`), zusammengefasst; ohne Angabe nur `seed`. */
  seeds: number[] | undefined;
}

export function parseCalibrationArgs(argv: readonly string[], boardCapacity: number): CalibrationCliOptions {
  const options: CalibrationCliOptions = { ...DEFAULT_CALIBRATION_OPTIONS, maxUnits: boardCapacity, out: undefined, seeds: undefined };
  const intArg = (name: string, value: string | undefined, min: number): number => {
    const n = Number(value);
    if (value === undefined || !Number.isInteger(n) || n < min) {
      throw new Error(`${name} braucht eine ganze Zahl ≥ ${min}`);
    }
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case "--battles":
        options.battles = intArg(arg, argv[++i], 1);
        break;
      case "--seed":
        options.seed = intArg(arg, argv[++i], 0);
        break;
      case "--seeds": {
        const value = argv[++i] ?? "";
        const range = /^(\d+)-(\d+)$/.exec(value);
        if (range) {
          const from = intArg(arg, range[1], 0);
          const to = intArg(arg, range[2], from);
          options.seeds = Array.from({ length: to - from + 1 }, (_, k) => from + k);
        } else {
          options.seeds = value.split(",").map((part) => intArg(arg, part, 0));
        }
        options.seed = options.seeds[0] as number;
        break;
      }
      case "--budget": {
        const value = argv[++i];
        if (value === "empfohlen") {
          options.budgets = [...RECOMMENDED_BUDGETS];
          break;
        }
        options.budgets = (value ?? "").split(",").map((part) => intArg(arg, part, 1));
        break;
      }
      case "--max-units":
        options.maxUnits = intArg(arg, argv[++i], 1);
        break;
      case "--duel-repeats":
        options.duelRepeats = intArg(arg, argv[++i], 1);
        break;
      case "--swap-repeats":
        options.swapRepeats = intArg(arg, argv[++i], 0);
        break;
      case "--no-star2":
        options.allowStar2 = false;
        break;
      case "--same-count":
        options.sameUnitCount = true;
        break;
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
