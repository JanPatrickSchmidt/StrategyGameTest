/**
 * Liest Spec und Quelldateien des Repositorys für den Spec-Abgleich (E16b, E16c4, P28).
 * Nur für Werkzeuge und Tests in `tools/sim`, nicht für die Engine (Datei-Ein-/Ausgabe).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import type { SourceFile } from "./specCoverage";

const SKIP = new Set(["node_modules", "dist", ".git", "sim-output", "docs"]);
// Die Tests des Abgleichs selbst enthalten Beispiel-Kennungen in Testnamen und würden das Ergebnis verfälschen.
const SELF = new Set(["specCoverage.test.ts", "specCoverage.ts", "specCoverageCli.ts", "specSources.ts", "specAcceptance.test.ts"]);

function walk(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || SELF.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (entry.isFile() && entry.name.endsWith(".ts")) out.push(path);
  }
}

/** Eine Spec-Datei mit Regel-Kennungen, die der Abgleich prüft (P28). */
export interface SpecDocument {
  /** Pfad relativ zum Repository. */
  readonly path: string;
  /** Kurzname für die Ausgabe. */
  readonly name: string;
  /** Präfixe der Kennungen, die diese Datei definiert. */
  readonly prefixes: readonly string[];
  /** Regeln, deren Backlog-Aufgabe noch offen ist: Kennung → Aufgabe. Zählen nicht als Lücke. */
  readonly notYetImplemented: ReadonlyMap<string, string>;
}

/**
 * Regeln aus `erweiterungen.md`, deren Aufgabe in `docs/BACKLOG.md` noch offen ist (P28).
 * Sobald eine Aufgabe erledigt ist und ihre Regeln Tests haben, hier streichen; der Abgleich meldet
 * Einträge, die schon Tests haben.
 */
export const EXTENSIONS_NOT_YET_IMPLEMENTED: ReadonlyMap<string, string> = new Map([
  ["E-8", "V3"],
  ["W-1", "W1"],
  ["W-2", "W1"],
  ["W-3", "W1"],
  ["W-4", "W1"],
  ["W-5", "W2"],
  ["F-1", "F1"],
  ["F-2", "F1"],
  ["F-3", "F1"],
]);

/** Alle Spec-Dateien des Abgleichs, in Ausgabe-Reihenfolge. */
export const SPEC_DOCUMENTS: readonly SpecDocument[] = [
  { path: "docs/spec/regeln-prototyp.md", name: "regeln-prototyp.md", prefixes: ["R"], notYetImplemented: new Map() },
  { path: "docs/spec/erweiterungen.md", name: "erweiterungen.md", prefixes: ["E", "W", "F"], notYetImplemented: EXTENSIONS_NOT_YET_IMPLEMENTED },
];

export interface LoadedSpec {
  readonly document: SpecDocument;
  readonly markdown: string;
}

export interface RepoSources {
  /** Inhalt von `docs/spec/regeln-prototyp.md`. */
  readonly spec: string;
  /** Alle Spec-Dateien aus `SPEC_DOCUMENTS` mit Inhalt (P28). */
  readonly specs: readonly LoadedSpec[];
  readonly tests: readonly SourceFile[];
  readonly others: readonly SourceFile[];
}

/** Spec-Dateien aus `SPEC_DOCUMENTS`, alle `*.test.ts` und übrigen `*.ts` unterhalb von `root`, sortiert. */
export function loadRepoSources(root: string): RepoSources {
  const specs = SPEC_DOCUMENTS.map((document) => ({ document, markdown: readFileSync(join(root, document.path), "utf8") }));
  const spec = specs[0]?.markdown ?? "";
  const files: string[] = [];
  walk(root, files);
  const load = (path: string): SourceFile => ({ path: relative(root, path), content: readFileSync(path, "utf8") });
  const tests = files.filter((path) => path.endsWith(".test.ts")).sort().map(load);
  const others = files.filter((path) => !path.endsWith(".test.ts")).sort().map(load);
  return { spec, specs, tests, others };
}
