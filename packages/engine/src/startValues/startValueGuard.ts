/**
 * ±50-%-Wächter (B-3, Spec `balancing.md` und `regeln-prototyp.md` Abschnitt „[TUNING]“).
 *
 * Vergleicht jede Zahl der aktuellen Daten mit der eingefrorenen ersten Fassung in diesem Ordner
 * (`cards.json`, `config.json`, `leaders.json`, unverändert aus Commit `795d394`, siehe `README.md`).
 * Nur für Tests gedacht; nicht über `index.ts` exportiert.
 */

/** Eine Zahl mit lesbarem Pfad, z. B. `goblin_skirmisher.stats.attack`. */
export type NumberLeaf = { path: string; value: number };

/** Ausnahme mit Bezug auf Jans Freigabe: ersetzt den Startwert eines Pfades (z. B. F66: `defaultManaMax` 100 → 30). */
export type StartValueOverride = { path: string; start: number; reason: string };

/**
 * Von Jan freigegebener Bereich für eine Zahl (B2d2, z. B. F76/F74: Startleben 45–60). Gilt statt ±50 % bzw. statt
 * „unverändert“: erlaubt sind der eingefrorene Startwert (bis die Daten umgestellt sind) und jeder Wert von `min` bis `max`.
 */
export type RangeRelease = { path: string; min: number; max: number; rule: string; reason: string };

/** Liegt `now` im freigegebenen Bereich (Grenzen eingeschlossen) oder ist es noch der Startwert? */
export function withinRelease(release: RangeRelease, start: number, now: number): boolean {
  if (Math.abs(now - start) <= EPSILON) return true;
  return now >= release.min - EPSILON && now <= release.max + EPSILON;
}

/** Ein Verstoß gegen den Wächter mit klarer Meldung (Pfad, Start, jetzt). */
export type GuardViolation = { path: string; start: number; now: number | undefined; message: string };

const EPSILON = 1e-9;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function keyOfElement(element: unknown, index: number): string {
  return isRecord(element) && typeof element.id === "string" ? element.id : String(index);
}

/**
 * Sammelt alle Zahlen eines JSON-Werts mit Pfad. Array-Elemente mit `id` werden über die `id` benannt
 * (Karten, Anführer, Äste), alle anderen über ihren Index. Felder mit `_` am Anfang (Kommentare) zählen nicht.
 */
export function collectNumbers(value: unknown, prefix = ""): NumberLeaf[] {
  if (typeof value === "number") return [{ path: prefix, value }];
  const join = (key: string): string => (prefix ? `${prefix}.${key}` : key);
  if (Array.isArray(value)) return value.flatMap((element, index) => collectNumbers(element, join(keyOfElement(element, index))));
  if (isRecord(value)) {
    return Object.entries(value)
      .filter(([key]) => !key.startsWith("_"))
      .flatMap(([key, child]) => collectNumbers(child, join(key)));
  }
  return [];
}

/** Liest die Zahl an einem Pfad aus `collectNumbers` (undefined, wenn es den Pfad nicht gibt). */
export function numberAt(value: unknown, path: string): number | undefined {
  return collectNumbers(value).find((leaf) => leaf.path === path)?.value;
}

/** Liegt `now` innerhalb ±50 % von `start`? Bei Startwert 0 muss der Wert 0 bleiben. */
export function withinFiftyPercent(start: number, now: number): boolean {
  const low = Math.min(start * 0.5, start * 1.5);
  const high = Math.max(start * 0.5, start * 1.5);
  return now >= low - EPSILON && now <= high + EPSILON;
}

/**
 * Einteilung nach B-3: Agenten dürfen nur Kartenwerte (Angriff, Leben, Durchbruch) und Effektzahlen ändern.
 * Karten: `<id>.stats.attack|hp|breakthrough` und `amount` eines Effekts (Fähigkeiten und Zauber).
 * Anführer: dieselben Grundwerte und `amount`/`count` eines Effekts (Grundfähigkeit, Äste, Stufen).
 * Alles andere (Kosten, alternative Kosten, Reichweite, Panzer, Wirkungsbereiche `zones`/`hexes`, Stufen-`count`,
 * Dauer in Ticks, Zielauswahl usw.) ist Kartentext oder Regel und muss gleich dem Startwert bleiben.
 */
const STAT_PATH = /^[^.]+\.stats\.(attack|hp|breakthrough)$/;
const CARD_EFFECT_PATH = /\.effects\.\d+\.amount$/;
const LEADER_EFFECT_PATH = /\.effects\.\d+\.(amount|count)$/;

/** Darf ein Agent diese Kartenzahl ändern (±50 %)? Pfad wie `collectNumbers` über `cards`. */
export function isTunableCardPath(path: string): boolean {
  return STAT_PATH.test(path) || CARD_EFFECT_PATH.test(path);
}

/** Darf ein Agent diese Anführerzahl ändern (±50 %)? Pfad wie `collectNumbers` über die Anführerliste. */
export function isTunableLeaderPath(path: string): boolean {
  return STAT_PATH.test(path) || LEADER_EFFECT_PATH.test(path);
}

/**
 * Prüft die Zahlen `paths` (oder alle Zahlen der Startfassung, wenn `paths` fehlt) gegen ±50 % der Startwerte.
 * Mit `tunable` müssen alle nicht freigegebenen Pfade gleich dem Startwert bleiben (P24).
 * Jede Zahl der Startfassung muss es noch geben; neue Zahlen ohne Startwert (z. B. neue Inhalte) prüft der Wächter nicht.
 */
export function checkStartValues(
  start: unknown,
  now: unknown,
  options: {
    paths?: readonly string[];
    overrides?: readonly StartValueOverride[];
    label?: string;
    /** Welche Pfade ±50 % abweichen dürfen; alle anderen müssen gleich dem Startwert bleiben. Fehlt es, gilt ±50 % für alle. */
    tunable?: (path: string) => boolean;
    /** Von Jan freigegebene Bereiche; sie gelten vor `tunable` und vor ±50 % (B2d2). */
    ranges?: readonly RangeRelease[];
  } = {},
): GuardViolation[] {
  const label = options.label ? `${options.label}: ` : "";
  const startLeaves = new Map(collectNumbers(start).map((leaf) => [leaf.path, leaf.value]));
  const nowLeaves = new Map(collectNumbers(now).map((leaf) => [leaf.path, leaf.value]));
  const overrides = new Map((options.overrides ?? []).map((o) => [o.path, o]));
  const ranges = new Map((options.ranges ?? []).map((r) => [r.path, r]));
  const violations: GuardViolation[] = [];

  const paths = options.paths ?? [...startLeaves.keys()];
  for (const path of paths) {
    const frozen = startLeaves.get(path);
    if (frozen === undefined) {
      violations.push({ path, start: Number.NaN, now: nowLeaves.get(path), message: `${label}${path}: kein Startwert in der eingefrorenen Fassung` });
      continue;
    }
    const override = overrides.get(path);
    const startValue = override ? override.start : frozen;
    const current = nowLeaves.get(path);
    const range = ranges.get(path);
    if (current === undefined) {
      violations.push({ path, start: startValue, now: undefined, message: `${label}${path}: Zahl fehlt (Start ${startValue})` });
    } else if (range) {
      if (!withinRelease(range, startValue, current)) {
        violations.push({
          path,
          start: startValue,
          now: current,
          message: `${label}${path}: Start ${startValue}, jetzt ${current} – außerhalb des freigegebenen Bereichs ${range.min} bis ${range.max} (${range.rule}, ${range.reason})`,
        });
      }
    } else if (options.tunable && !options.tunable(path)) {
      if (Math.abs(current - startValue) > EPSILON) {
        const source = override ? ` (Startwert nach Freigabe: ${override.reason})` : "";
        violations.push({
          path,
          start: startValue,
          now: current,
          message: `${label}${path}: Start ${startValue}, jetzt ${current} – nicht freigegeben (B-3: Kartentext oder Regel, Änderung nur mit Jans Freigabe)${source}`,
        });
      }
    } else if (!withinFiftyPercent(startValue, current)) {
      const source = override ? ` (Startwert nach Freigabe: ${override.reason})` : "";
      violations.push({
        path,
        start: startValue,
        now: current,
        message: `${label}${path}: Start ${startValue}, jetzt ${current} – außerhalb ±50 % (erlaubt ${startValue * 0.5} bis ${startValue * 1.5})${source}`,
      });
    }
  }
  for (const path of ranges.keys()) {
    if (!startLeaves.has(path)) {
      violations.push({ path, start: Number.NaN, now: nowLeaves.get(path), message: `${label}${path}: Bereichsfreigabe ohne Startwert` });
    }
  }
  for (const path of overrides.keys()) {
    if (!startLeaves.has(path)) {
      violations.push({ path, start: Number.NaN, now: nowLeaves.get(path), message: `${label}${path}: Ausnahme ohne Startwert` });
    }
  }
  return violations;
}

/**
 * P26: Kartentext ohne Zahlen. Ein Blatt ist eine Zahl, eine Zeichenkette, ein Wahrheitswert, `null` oder eine Liste
 * ohne Objekte darin (z. B. `keywords`), die als Ganzes verglichen wird. Leere Objekte zählen auch als Blatt.
 */
export type LeafValue = number | string | boolean | null | readonly LeafValue[] | Record<string, never>;
export type Leaf = { path: string; value: LeafValue };

/**
 * Ausnahme mit Bezug auf Jans Freigabe für den Text- und Struktur-Wächter: ersetzt den Startzustand eines Pfades.
 * `start: undefined` heißt „den Pfad gibt es ab der Freigabe nicht (mehr)“, z. B. für eine freigegebene entfernte Fähigkeit;
 * ein Wert erlaubt einen neuen Pfad bzw. einen neuen Text.
 */
export type StructureOverride = { path: string; start: LeafValue | undefined; reason: string };

function isPrimitive(value: unknown): value is number | string | boolean | null {
  return value === null || typeof value === "number" || typeof value === "string" || typeof value === "boolean";
}

/** Sammelt alle Blätter (Zahlen und Nicht-Zahlen) mit Pfad, benannt wie `collectNumbers`. */
export function collectLeaves(value: unknown, prefix = ""): Leaf[] {
  const join = (key: string): string => (prefix ? `${prefix}.${key}` : key);
  if (isPrimitive(value)) return [{ path: prefix, value }];
  if (Array.isArray(value)) {
    if (value.every(isPrimitive)) return [{ path: prefix, value: value as readonly LeafValue[] }];
    return value.flatMap((element, index) => collectLeaves(element, join(keyOfElement(element, index))));
  }
  if (isRecord(value)) {
    const entries = Object.entries(value).filter(([key]) => !key.startsWith("_"));
    if (entries.length === 0) return [{ path: prefix, value: {} }];
    return entries.flatMap(([key, child]) => collectLeaves(child, join(key)));
  }
  return [];
}

function show(value: LeafValue | undefined): string {
  return value === undefined ? "(fehlt)" : JSON.stringify(value);
}

function sameLeaf(a: LeafValue, b: LeafValue): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Die `id`s der obersten Liste (Karten, Anführer); leer, wenn der Wert keine Liste mit `id`s ist. */
function topLevelIds(value: unknown): Set<string> {
  if (!Array.isArray(value)) return new Set();
  return new Set(value.filter(isRecord).flatMap((e) => (typeof e.id === "string" ? [e.id] : [])));
}

/**
 * Prüft Kartentext und Struktur gegen die eingefrorene Fassung (P26):
 * - Jedes Blatt, das keine Zahl ist (Text, Wahrheitswert, `null`, Listen wie `keywords`), bleibt gleich dem Startwert.
 * - Die Menge der Pfade (Zahlen und Nicht-Zahlen) bleibt gleich: kein Feld, Effekt oder Ast kommt hinzu oder fällt weg.
 *   Wird aus einer Zahl etwas anderes (oder umgekehrt), fällt das ebenfalls auf.
 * - Zahlenwerte selbst und fehlende Zahlen meldet `checkStartValues`.
 * Mit `onlyStartIds` (Karten, Anführer) gelten neue Einträge mit neuer `id` nicht als Änderung: neue Inhalte kommen über
 * eigene Backlog-Aufgaben. Ausnahmen nur über `overrides` mit Jans Freigabe.
 * Mit `agentContentFields` (V2a) zählen diese Felder eines bestehenden Eintrags nicht, solange es sie in der eingefrorenen
 * Fassung dieses Eintrags nicht gibt: Inhalte, die laut Spec die Agenten selbst entwerfen (Evolutions-Äste, E-7). Ein Feld,
 * das es schon in der Startfassung gibt, bleibt geprüft.
 */
export function checkTextAndStructure(
  start: unknown,
  now: unknown,
  options: { overrides?: readonly StructureOverride[]; label?: string; onlyStartIds?: boolean; agentContentFields?: readonly string[] } = {},
): GuardViolation[] {
  const label = options.label ? `${options.label}: ` : "";
  let current = now;
  if (options.onlyStartIds && Array.isArray(now)) {
    const ids = topLevelIds(start);
    current = now.filter((e: unknown) => !(isRecord(e) && typeof e.id === "string" && !ids.has(e.id)));
  }
  const contentFields = options.agentContentFields ?? [];
  if (contentFields.length > 0 && Array.isArray(current) && Array.isArray(start)) {
    const startById = new Map<string, Record<string, unknown>>();
    for (const e of start) if (isRecord(e) && typeof e.id === "string") startById.set(e.id, e);
    current = current.map((e: unknown) => {
      if (!isRecord(e) || typeof e.id !== "string") return e;
      const frozen = startById.get(e.id);
      const copy: Record<string, unknown> = { ...e };
      for (const field of contentFields) if (!(frozen && field in frozen)) delete copy[field];
      return copy;
    });
  }
  const startLeaves = new Map<string, LeafValue | undefined>(collectLeaves(start).map((l) => [l.path, l.value]));
  const nowLeaves = new Map(collectLeaves(current).map((l) => [l.path, l.value]));
  const overrides = new Map((options.overrides ?? []).map((o) => [o.path, o]));
  for (const o of overrides.values()) startLeaves.set(o.path, o.start);

  const violations: GuardViolation[] = [];
  const nanOr = (v: LeafValue | undefined): number => (typeof v === "number" ? v : Number.NaN);
  const note = (path: string): string => {
    const o = overrides.get(path);
    return o ? ` (Startzustand nach Freigabe: ${o.reason})` : "";
  };
  const textRule = "nicht freigegeben (B-3: Kartentext, Änderung nur mit Jans Freigabe)";

  for (const [path, startValue] of startLeaves) {
    if (startValue === undefined) continue;
    const nowValue = nowLeaves.get(path);
    if (nowValue === undefined && typeof startValue === "number" && !overrides.has(path)) {
      // Fehlende Zahl meldet checkStartValues („Zahl fehlt“).
    } else if (nowValue === undefined) {
      violations.push({
        path,
        start: nanOr(startValue),
        now: undefined,
        message: `${label}${path}: Start ${show(startValue)}, jetzt ${show(undefined)} – Feld entfernt, ${textRule}${note(path)}`,
      });
    } else if (typeof startValue === "number" && typeof nowValue === "number") {
      // Zahlenwert: prüft checkStartValues.
    } else if (!sameLeaf(startValue, nowValue)) {
      violations.push({
        path,
        start: nanOr(startValue),
        now: typeof nowValue === "number" ? nowValue : undefined,
        message: `${label}${path}: Start ${show(startValue)}, jetzt ${show(nowValue)} – Text geändert, ${textRule}${note(path)}`,
      });
    }
  }
  for (const [path, nowValue] of nowLeaves) {
    if (startLeaves.get(path) !== undefined) continue;
    violations.push({
      path,
      start: Number.NaN,
      now: typeof nowValue === "number" ? nowValue : undefined,
      message: `${label}${path}: Start ${show(undefined)}, jetzt ${show(nowValue)} – Feld hinzugefügt, ${textRule}${note(path)}`,
    });
  }
  for (const o of overrides.values()) {
    const frozen = collectLeaves(start).some((l) => l.path === o.path);
    if (!frozen && o.start === undefined) {
      violations.push({ path: o.path, start: Number.NaN, now: undefined, message: `${label}${o.path}: Ausnahme ohne Wirkung (Pfad gibt es in der Startfassung nicht)` });
    }
  }
  return violations;
}
