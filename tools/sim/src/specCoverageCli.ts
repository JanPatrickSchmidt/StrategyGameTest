/**
 * Befehlszeile des Spec-Abgleichs (E16b, P28). Aufruf über `npm run check:spec [-- --table datei.md]`.
 * Liest die Spec-Dateien aus `SPEC_DOCUMENTS` (`regeln-prototyp.md`, `erweiterungen.md`) und alle `*.test.ts`
 * im Repository, meldet Regeln ohne Test getrennt nach Datei. Regeln unter „noch nicht umgesetzt“ zählen nicht
 * als Lücke. Exit-Code ist immer 0 (Bericht, keine Abnahmeprüfung), außer bei Lesefehlern.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { coverage, coverageTable, formatCoverage, formatSummary } from "./specCoverage";
import { loadRepoSources } from "./specSources";

function main(argv: readonly string[]): number {
  const { specs, tests, others } = loadRepoSources(resolve("."));
  const reports = specs.map(({ document, markdown }) => ({
    document,
    report: coverage(markdown, tests, others, { prefixes: document.prefixes, notYetImplemented: document.notYetImplemented }),
  }));
  for (const { document, report } of reports) {
    process.stdout.write(`${document.name}\n${formatCoverage(report)}\n`);
    for (const entry of report.pending) {
      process.stdout.write(`  noch nicht umgesetzt: ${entry.rule.id} ${entry.rule.title} (${document.notYetImplemented.get(entry.rule.id) ?? "?"})\n`);
    }
  }
  process.stdout.write(`${reports.map(({ document, report }) => formatSummary(document.name, report)).join(", ")}\n`);
  const tableIndex = argv.indexOf("--table");
  if (tableIndex >= 0) {
    const target = argv[tableIndex + 1];
    if (target === undefined) {
      process.stderr.write("Aufruf: npm run check:spec [-- --table datei.md]\n");
      return 2;
    }
    const out = resolve(target);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${reports.map(({ document, report }) => `## ${document.name}\n\n${coverageTable(report)}`).join("\n\n")}\n`);
    process.stderr.write(`Tabelle geschrieben: ${out}\n`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
