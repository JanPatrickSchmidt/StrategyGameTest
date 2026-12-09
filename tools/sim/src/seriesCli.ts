/**
 * Befehlszeile der Simulationsreihe (B1a). Aufruf über `npm run series -- --games-per-setup 2000`.
 * Schreibt `partien.csv`, `anfuehrer.csv`, `siegarten.csv`, `runden.csv`, `karten.csv`, `sitze.csv`,
 * `aufstellungen.csv`, `nachbarn.csv`, `aeste.csv` (Vorgabe `sim-output/reihe-<seed>-<n>/`) und eine Zusammenfassung als Markdown auf stdout.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadGameData } from "@game/engine";
import { toCsv, validateForcedBranches } from "./sim";
import { applyVariant, describeVariant, isEmptyVariant, variantTag } from "./variant";
import { analyzeSeries, branchesCsv, cardsCsv, leadersCsv, neighborsCsv, parseSeriesArgs, roundsCsv, runSeries, seatsCsv, setupCount, setupsCsv, summarizeSeries, victoriesCsv } from "./series";

function main(argv: readonly string[]): number {
  let options;
  try {
    options = parseSeriesArgs(argv);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.stderr.write("Aufruf: npm run series -- [--games-per-setup 2000] [--seed 1] [--bots greedy|greedy,random,random,random] [--branch brann:reach[,ilyra:chain]] [--set powerToWin=7[,baseDamage.rampStartsAfterRound=15]] [--breakthrough-factor 0.5] [--card master_thief.stats.breakthrough=3[,vex.stats.hp=7]] [--out ordner]\n");
    return 2;
  }
  let data = loadGameData();
  try {
    data = applyVariant(data, options.variant);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  if (!isEmptyVariant(options.variant)) process.stderr.write(`Messvariante (nur im Speicher): ${describeVariant(options.variant)}\n`);
  try {
    validateForcedBranches(data, options.forcedBranches ?? {});
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  const total = setupCount(data) * options.gamesPerSetup;
  process.stderr.write(`Simulationsreihe: ${setupCount(data)} Sitzordnungen × ${options.gamesPerSetup} = ${total} Partien …\n`);
  const started = performance.now();
  let lastTenth = 0;
  const result = runSeries(data, options, (done) => {
    const tenth = Math.floor((10 * done) / total);
    if (tenth > lastTenth) {
      lastTenth = tenth;
      process.stderr.write(`  ${tenth * 10} % (${done} Partien, ${((performance.now() - started) / 1000).toFixed(0)} s)\n`);
    }
  });
  const seconds = (performance.now() - started) / 1000;
  const report = analyzeSeries(data, result);
  const branchTag = Object.entries(options.forcedBranches ?? {}).map(([l, b]) => `-${l}-${b}`).join("");
  const dir = resolve(options.out ?? `sim-output/reihe-${options.seed}-${options.gamesPerSetup}${branchTag}${variantTag(options.variant)}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "partien.csv"), toCsv(result));
  writeFileSync(resolve(dir, "anfuehrer.csv"), leadersCsv(report));
  writeFileSync(resolve(dir, "siegarten.csv"), victoriesCsv(report));
  writeFileSync(resolve(dir, "runden.csv"), roundsCsv(report));
  writeFileSync(resolve(dir, "karten.csv"), cardsCsv(report));
  writeFileSync(resolve(dir, "sitze.csv"), seatsCsv(report));
  writeFileSync(resolve(dir, "aufstellungen.csv"), setupsCsv(report, [...data.leaders.keys()]));
  writeFileSync(resolve(dir, "nachbarn.csv"), neighborsCsv(report));
  writeFileSync(resolve(dir, "aeste.csv"), branchesCsv(report));
  if (!isEmptyVariant(options.variant)) process.stdout.write(`Messvariante (nur im Speicher): ${describeVariant(options.variant)}\n\n`);
  process.stdout.write(`${summarizeSeries(report, options)}\n`);
  for (const f of result.failures) process.stderr.write(`FEHLER Partie ${f.game} (Seed ${f.seed}): ${f.message}\n`);
  process.stderr.write(`CSV geschrieben: ${dir}\nDauer: ${seconds.toFixed(1)} s\n`);
  return result.failures.length > 0 ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
