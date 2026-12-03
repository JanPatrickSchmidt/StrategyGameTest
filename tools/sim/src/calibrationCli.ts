/**
 * Befehlszeile der Kampf-Kalibrierung (B0). Aufruf über `npm run calibrate -- --battles 2000 --budget 6,10,15`.
 * Schreibt `karten.csv`, `zweikampf.csv`, `tauschprobe.csv` (Vorgabe `sim-output/kalibrierung-<seed>-<budget>/`) und eine
 * Zusammenfassung als Markdown samt Abnahme B0 (`calibrationAcceptance.ts`, B0c5) auf stdout.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadGameData } from "@game/engine";
import { assessB0, summarizeB0Acceptance } from "./calibrationAcceptance";
import { cardsCsv, duelsCsv, parseCalibrationArgs, runCalibrationSeeds, summarizeCalibration, swapsCsv } from "./calibration";

function main(argv: readonly string[]): number {
  const data = loadGameData();
  let options;
  try {
    options = parseCalibrationArgs(argv, data.config.boardCapacity);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.stderr.write(
      "Aufruf: npm run calibrate -- [--battles 2000] [--seed 1 | --seeds 1-5] [--budget 10 | 6,10,15 | empfohlen] [--max-units 5] [--no-star2] [--same-count] [--duel-repeats 40] [--swap-repeats 100] [--out ordner]\n",
    );
    return 2;
  }
  const started = performance.now();
  const seeds = options.seeds ?? [options.seed];
  const result = runCalibrationSeeds(data, options, seeds);
  const seconds = (performance.now() - started) / 1000;
  const suffix = options.sameUnitCount ? "-gleichzahl" : "";
  const dir = resolve(options.out ?? `sim-output/kalibrierung-${seeds.length > 1 ? `${seeds[0]}bis${seeds[seeds.length - 1]}` : options.seed}-${options.budgets.join("-")}${suffix}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "karten.csv"), cardsCsv(result));
  writeFileSync(resolve(dir, "zweikampf.csv"), duelsCsv(result));
  writeFileSync(resolve(dir, "tauschprobe.csv"), swapsCsv(result));
  process.stdout.write(`${summarizeCalibration(result)}\n\n${summarizeB0Acceptance(assessB0(result), result)}\n`);
  process.stderr.write(`CSV geschrieben: ${dir}\nDauer: ${seconds.toFixed(1)} s\n`);
  return 0;
}

process.exitCode = main(process.argv.slice(2));
