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
