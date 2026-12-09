/**
 * Befehlszeile der Berichtsdiagramme (B3a). Aufruf über
 * `npm run charts -- --current docs/sim/reihe-2026-12-09 --history "B1b=docs/sim/reihe-2026-12-04,…" --out ordner`.
 * Liest die CSVs der Simulationsreihe und schreibt SVG-Bilddateien.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildCharts, parseChartsArgs } from "./charts";

function main(argv: readonly string[]): number {
  let options;
  try {
    options = parseChartsArgs(argv);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.stderr.write('Aufruf: npm run charts -- --current ordner [--history "B1b=ordner,B2a5=ordner"] [--out ordner]\n');
    return 2;
  }
  let files;
  try {
    files = buildCharts(options, (dir, file) => readFileSync(resolve(dir, file), "utf8"));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
  const out = resolve(options.out);
  mkdirSync(out, { recursive: true });
  for (const f of files) {
    writeFileSync(resolve(out, f.file), f.svg);
    process.stdout.write(`${resolve(out, f.file)}\n`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
