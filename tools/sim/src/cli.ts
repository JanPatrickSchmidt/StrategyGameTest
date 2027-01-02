/**
 * Befehlszeile des Simulations-Werkzeugs (E15). Aufruf über `npm run sim -- --games 100`.
 * Schreibt die CSV (Vorgabe `sim-output/sim-<seed>-<games>.csv`) und eine Zusammenfassung auf stderr.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { loadGameData } from "@game/engine";
import { checkAcceptance, formatAcceptance } from "./acceptance";
import { parseArgs, runSimulation, summarize, toCsv } from "./sim";
import { withEvolution, withWorldEvents } from "./variant";
import { checkWorldEventDominance, formatWorldEventStats, worldEventCsv, worldEventStats } from "./worldEventStats";

function main(argv: readonly string[]): number {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.stderr.write("Aufruf: npm run sim -- --games 100 [--seed 1] [--bots greedy|random|greedy,random,random,random] [--leaders random|rotate|permutations|brann,ilyra,vex,morgra] [--no-rotate-bots] [--check] [--evolution] [--world-events] [--out datei.csv|-]\n");
    return 2;
  }
  const data = withWorldEvents(withEvolution(loadGameData(), options.evolution), options.worldEvents);
  const started = performance.now();
  const result = runSimulation(data, options);
  const seconds = (performance.now() - started) / 1000;
  const csv = toCsv(result);
  const defaultOut = `sim-output/sim-${options.seed}-${options.games}${options.worldEvents ? "-ereignisse" : ""}.csv`;
  if (options.out === "-") {
    process.stdout.write(csv);
  } else {
    const out = resolve(options.out ?? defaultOut);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, csv);
    process.stderr.write(`CSV geschrieben: ${out}\n`);
  }
  process.stderr.write(`${summarize(result)}\nDauer: ${seconds.toFixed(1)} s\n`);
  let worldEventsPassed = true;
  if (options.worldEvents) {
    const stats = worldEventStats(data, result);
    const dominance = checkWorldEventDominance(stats);
    worldEventsPassed = dominance.passed;
    const out = resolve((options.out === null || options.out === "-" ? defaultOut : options.out).replace(/\.csv$/, "") + "-je-ereignis.csv");
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, worldEventCsv(stats));
    process.stderr.write(`${formatWorldEventStats(stats, dominance)}\nCSV je Ereignis geschrieben: ${out}\n`);
  }
  if (options.check) {
    const report = checkAcceptance(data, result, options.games);
    process.stderr.write(`${formatAcceptance(report, data.config.maxRounds)}\n`);
    if (!report.passed || !worldEventsPassed) return 1;
  }
  return result.failures.length > 0 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
