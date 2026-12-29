/**
 * Befehlszeile der Evolutions-Kalibrierung (V2e1). Aufruf über `npm run calibrate:evolution -- --repeats 200`.
 * Schreibt `evolution.csv` (Vorgabe `sim-output/evolution-<seed>/`) und eine Zusammenfassung als Markdown auf stdout.
 * Mit `--seeds 1,2,3` (V2e2d): je Seed `seed-<n>/evolution.csv` und `seed-<n>/zusammenfassung.md`, alle Seeds addiert
 * in `evolution.csv`, Vergleich der Seeds auf stdout (Vorgabe `sim-output/evolution-seeds-1-2-3/`).
 * Danach die Abnahme V2 (V2e3, `evolutionAcceptance.ts`) auf die Messung (bei mehreren Seeds: alle addiert), auch als
 * `abnahme.md` im Ausgabeordner.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadGameData } from "@game/engine";
import { assessEvolution, summarizeEvolutionAcceptance } from "./evolutionAcceptance";
import {
  type EvolutionCalibrationResult,
  evolutionCsv,
  parseEvolutionCalibrationArgs,
  poolEvolutionResults,
  runEvolutionCalibration,
  summarizeEvolutionCalibration,
  summarizeEvolutionSeeds,
} from "./evolutionCalibration";

function main(argv: readonly string[]): number {
  const data = loadGameData();
  let options;
  try {
    options = parseEvolutionCalibrationArgs(argv, data.config.boardCapacity);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.stderr.write("Aufruf: npm run calibrate:evolution -- [--repeats 200] [--seed 1 | --seeds 1,2,3] [--escort 0,4,8] [--max-units 5] [--cards id,id] [--out ordner]\n");
    return 2;
  }
  const started = performance.now();
  const seeds = options.seeds.length > 0 ? options.seeds : [options.seed];
  const results: EvolutionCalibrationResult[] = [];
  try {
    for (const seed of seeds) results.push(runEvolutionCalibration(data, { ...options, seed }));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  const seconds = (performance.now() - started) / 1000;
  if (options.seeds.length === 0) {
    const result = results[0] as EvolutionCalibrationResult;
    const dir = resolve(options.out ?? `sim-output/evolution-${options.seed}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, "evolution.csv"), evolutionCsv(result));
    const acceptance = summarizeEvolutionAcceptance(assessEvolution(data, result));
    writeFileSync(resolve(dir, "abnahme.md"), `${acceptance}\n`);
    process.stdout.write(`${summarizeEvolutionCalibration(result)}\n\n${acceptance}\n`);
    process.stderr.write(`CSV geschrieben: ${dir}\nDauer: ${seconds.toFixed(1)} s\n`);
    return 0;
  }
  const dir = resolve(options.out ?? `sim-output/evolution-seeds-${seeds.join("-")}`);
  for (const result of results) {
    const seedDir = resolve(dir, `seed-${result.options.seed}`);
    mkdirSync(seedDir, { recursive: true });
    writeFileSync(resolve(seedDir, "evolution.csv"), evolutionCsv(result));
    writeFileSync(resolve(seedDir, "zusammenfassung.md"), `${summarizeEvolutionCalibration(result)}\n`);
  }
  const pooled = poolEvolutionResults(results);
  writeFileSync(resolve(dir, "evolution.csv"), evolutionCsv(pooled));
  const acceptance = summarizeEvolutionAcceptance(assessEvolution(data, pooled));
  writeFileSync(resolve(dir, "abnahme.md"), `${acceptance}\n`);
  process.stdout.write(`${summarizeEvolutionSeeds(results)}\n\n${acceptance}\n`);
  process.stderr.write(`CSV geschrieben: ${dir}\nDauer: ${seconds.toFixed(1)} s\n`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
