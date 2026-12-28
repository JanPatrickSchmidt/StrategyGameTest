/**
 * Befehlszeile der Evolutions-Kalibrierung (V2e1). Aufruf über `npm run calibrate:evolution -- --repeats 200`.
 * Schreibt `evolution.csv` (Vorgabe `sim-output/evolution-<seed>/`) und eine Zusammenfassung als Markdown auf stdout.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadGameData } from "@game/engine";
import { evolutionCsv, parseEvolutionCalibrationArgs, runEvolutionCalibration, summarizeEvolutionCalibration } from "./evolutionCalibration";

function main(argv: readonly string[]): number {
  const data = loadGameData();
  let options;
  try {
    options = parseEvolutionCalibrationArgs(argv, data.config.boardCapacity);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.stderr.write("Aufruf: npm run calibrate:evolution -- [--repeats 200] [--seed 1] [--escort 0,4,8] [--max-units 5] [--cards id,id] [--out ordner]\n");
    return 2;
  }
  const started = performance.now();
  let result;
  try {
    result = runEvolutionCalibration(data, options);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  const seconds = (performance.now() - started) / 1000;
  const dir = resolve(options.out ?? `sim-output/evolution-${options.seed}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "evolution.csv"), evolutionCsv(result));
  process.stdout.write(`${summarizeEvolutionCalibration(result)}\n`);
  process.stderr.write(`CSV geschrieben: ${dir}\nDauer: ${seconds.toFixed(1)} s\n`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
