import { describe, expect, it } from "vitest";
import { createRngState, loadGameData } from "@game/engine";
import {
  ARMY_TARGET,
  type ArmyUnit,
  type CalibrationOptions,
  type CalibrationResult,
  combineCalibrationResults,
  confidenceInterval,
  emptyCardBook,
  MIN_FIGHTS,
  recordPairing,
  runCalibrationSeeds,
  type Tally,
  calibrationCards,
  cardsCsv,
  DEFAULT_CALIBRATION_OPTIONS,
  DUEL_TARGET,
  duelsCsv,
  fightArmies,
  hasNonCombatAbility,
  parseCalibrationArgs,
  randomArmy,
  randomPlacement,
  RECOMMENDED_BUDGETS,
  runCalibration,
  averageByCost,
  runSwapTests,
  summarizeCalibration,
  swapPairing,
  swapsCsv,
  verdict,
  winRate,
} from "./calibration";

const data = loadGameData();

/** Zählwerk mit `fights` Kämpfen aus `fights / 2` Paarungen (beide Seiten je Paarung). */
function tally(fights: number, wins: number, draws = 0): Tally {
  return { fights, wins, draws, losses: fights - wins - draws, pairs: Math.ceil(fights / 2) };
}
const zone = data.config.arenas.frontZone;

function options(overrides: Partial<CalibrationOptions> = {}): CalibrationOptions {
  return { ...DEFAULT_CALIBRATION_OPTIONS, maxUnits: data.config.boardCapacity, battles: 40, duelRepeats: 2, swapRepeats: 2, ...overrides };
}

describe("Kampf-Kalibrierung (B0a)", () => {
  it("B-3: nutzt alle Einheitenkarten des Mini-Sets außer Tokens", () => {
    const cards = calibrationCards(data);
    expect(cards.length).toBeGreaterThan(10);
    expect(cards.every((c) => c.type === "unit" && c.pool !== "token")).toBe(true);
    const allUnits = [...data.cards.values()].filter((c) => c.type === "unit" && c.pool !== "token");
    expect(cards.map((c) => c.id).sort()).toEqual(allUnits.map((c) => c.id).sort());
  });

  it("B-1/B-3: zufällige Armeen haben genau den Goldwert und höchstens maxUnits Einheiten (★2 = dreifache Kosten)", () => {
    const cards = calibrationCards(data);
    const rng = createRngState(7);
    let sawStar2 = false;
    for (const budget of [3, 6, 10, 15]) {
      for (let i = 0; i < 200; i++) {
        const army = randomArmy(rng, cards, budget, 5, true);
        expect(army.reduce((s, u) => s + u.value, 0)).toBe(budget);
        expect(army.length).toBeLessThanOrEqual(5);
        for (const u of army) {
          const card = data.cards.get(u.cardId);
          expect(card?.type).toBe("unit");
          expect(u.value).toBe((card?.cost ?? 0) * (u.stars === 2 ? 3 : 1));
          if (u.stars === 2) sawStar2 = true;
        }
      }
    }
    expect(sawStar2).toBe(true);
    const noStar2 = randomArmy(createRngState(1), cards, 10, 5, false);
    expect(noStar2.every((u) => u.stars === 1)).toBe(true);
    expect(() => randomArmy(rng, cards, 100, 5, false)).toThrow(RangeError);
  });

  it("B-3: Aufstellungen sind verschiedene Felder der eigenen Frontzone (R-3.2)", () => {
    const cells = randomPlacement(createRngState(3), zone, 5);
    expect(new Set(cells.map((c) => `${c.col},${c.row}`)).size).toBe(5);
    for (const c of cells) {
      expect(c.row).toBeGreaterThanOrEqual(0);
      expect(c.row).toBeLessThan(zone.rows);
      expect(c.col).toBeLessThan(zone.cols);
    }
  });

  it("B-3: ein Kampf ist ein echter Frontkampf (R-9) – der Champion der Arena besiegt einen Rekruten von beiden Seiten", () => {
    const champion = { units: [{ cardId: "arena_champion", stars: 1 as const, value: 6 }], cells: [{ col: 2, row: 2 }] };
    const recruit = { units: [{ cardId: "recruit", stars: 1 as const, value: 1 }], cells: [{ col: 2, row: 2 }] };
    expect(fightArmies(data, createRngState(1), champion, recruit, "first")).toBe(1);
    expect(fightArmies(data, createRngState(1), champion, recruit, "second")).toBe(1);
    expect(fightArmies(data, createRngState(1), recruit, champion, "first")).toBe(0);
  });

  it("B-3: gleiche Optionen ergeben identische Ergebnisse, anderer Seed andere", () => {
    const a = runCalibration(data, options({ seed: 5 }));
    const b = runCalibration(data, options({ seed: 5 }));
    expect(cardsCsv(a)).toBe(cardsCsv(b));
    expect(duelsCsv(a)).toBe(duelsCsv(b));
    const c = runCalibration(data, options({ seed: 6 }));
    expect(cardsCsv(c)).not.toBe(cardsCsv(a));
  });

  it("B-3: jede Paarung wird mit getauschten Seiten gespielt; Siege und Niederlagen gleichen sich über alle Karten aus", () => {
    const result = runCalibration(data, options({ battles: 30, budgets: [6, 10] }));
    expect(result.armyFights).toBe(60);
    for (const row of result.cards) {
      const t = row.tally;
      expect(t.wins + t.draws + t.losses).toBe(t.fights);
      expect(t.fights).toBeLessThanOrEqual(120);
    }
    // Eine Karte zählt je Armee und Kampf einmal, also höchstens zweimal je Kampf (in beiden Armeen).
    expect(result.cards.some((r) => r.stars === 2 && r.tally.fights > 0)).toBe(true);
    expect(result.drawShare).toBeGreaterThanOrEqual(0);
    expect(result.drawShare).toBeLessThanOrEqual(1);
  });

  it("B-1/B-3: Zweikampf ★2 gegen ★1 mit dreifachen Kosten, sonst teuerste Karte darunter plus ★1-Auffüllung", () => {
    const result = runCalibration(data, options({ battles: 1, duelRepeats: 3 }));
    const cards = calibrationCards(data);
    for (const card of cards) {
      const rows = result.duels.filter((d) => d.cardId === card.id);
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) {
        expect(r.tally.fights).toBe(6);
        const opponent = data.cards.get(r.opponent);
        expect(opponent?.type).toBe("unit");
        const exact = cards.some((c) => c.cost === card.cost * 3);
        if (exact) {
          expect(opponent?.cost).toBe(card.cost * 3);
          expect(r.opponentName).toBe(opponent?.name);
        } else {
          expect(opponent?.cost).toBeLessThan(card.cost * 3);
          expect(r.opponentName).toContain(`+ ${card.cost * 3 - (opponent?.cost ?? 0)} Gold ★1`);
        }
      }
    }
    // Recruit (1 Gold) → ★1-Karten mit 3 Gold; Söldner (2 Gold) → 6 Gold.
    expect(result.duels.filter((d) => d.cardId === "recruit").every((d) => data.cards.get(d.opponent)?.cost === 3)).toBe(true);
    expect(result.duels.filter((d) => d.cardId === "mercenary").every((d) => data.cards.get(d.opponent)?.cost === 6)).toBe(true);
  });

  it("B-3: Bewertung nach Zielbereichen (45–55 % bzw. 50–65 %), Unentschieden zählen halb", () => {
    expect(winRate(tally(4, 1, 2))).toBe(0.5);
    expect(winRate(tally(0, 0))).toBeNull();
    // Viele Paarungen: der Vertrauensbereich ist eng (±0,7 Punkte), die Bewertung folgt der Quote.
    expect(verdict(tally(40000, 20000), ARMY_TARGET)).toBe("ok");
    expect(verdict(tally(40000, 22400), ARMY_TARGET)).toBe("zu stark");
    expect(verdict(tally(40000, 17600), ARMY_TARGET)).toBe("zu schwach");
    expect(verdict(tally(40000, 24000), DUEL_TARGET)).toBe("ok");
    expect(verdict(tally(40000, 19600), DUEL_TARGET)).toBe("zu schwach");
    expect(verdict(tally(10, 10), ARMY_TARGET)).toBe("zu wenig Daten");
  });

  it("B-3: Karten mit Wirkungen außerhalb des Kampfes werden gekennzeichnet", () => {
    const fence = data.cards.get("fence");
    const recruit = data.cards.get("recruit");
    if (fence?.type !== "unit" || recruit?.type !== "unit") throw new Error("Testdaten fehlen");
    expect(hasNonCombatAbility(fence)).toBe(true);
    expect(hasNonCombatAbility(recruit)).toBe(false);
    const result = runCalibration(data, options({ battles: 2 }));
    expect(result.cards.find((r) => r.cardId === "fence")?.nonCombatAbility).toBe(true);
  });

  it("B-3: CSV und Zusammenfassung haben je Karte und Sternstufe eine Zeile", () => {
    const result = runCalibration(data, options({ battles: 10 }));
    const lines = cardsCsv(result).trimEnd().split("\n");
    expect(lines[0]).toBe(
      "card,name,cost,stars,value,fights,mirror_fights,pairs,wins,draws,losses,win_rate_pct,ci95_low_pct,ci95_high_pct,verdict,non_combat_ability",
    );
    expect(lines).toHaveLength(1 + calibrationCards(data).length * 2);
    for (const line of lines.slice(1)) expect(line.split(",")).toHaveLength(16);
    const duelLines = duelsCsv(result).trimEnd().split("\n");
    expect(duelLines).toHaveLength(1 + result.duels.length);
    expect(duelLines[0]).toBe(
      "card,name,cost,opponent,opponent_name,fights,pairs,wins,draws,losses,win_rate_pct,ci95_low_pct,ci95_high_pct,verdict",
    );
    const summary = summarizeCalibration(result);
    expect(summary).toContain("Kampf-Kalibrierung: 10 Paarungen × 2 Seiten = 20 Kämpfe");
    expect(summary).toContain("Champion der Arena");
  });

  it("B0a: Befehlszeile liest Optionen und lehnt Unsinn ab", () => {
    const o = parseCalibrationArgs(["--battles", "50", "--seed", "3", "--budget", "6,10,15", "--no-star2", "--duel-repeats", "5", "--out", "x"], 5);
    expect(o).toMatchObject({ battles: 50, seed: 3, budgets: [6, 10, 15], allowStar2: false, duelRepeats: 5, out: "x", maxUnits: 5 });
    expect(parseCalibrationArgs([], 5)).toMatchObject({ battles: 2000, budgets: [10], allowStar2: true, maxUnits: 5 });
    expect(() => parseCalibrationArgs(["--battles", "0"], 5)).toThrow();
    expect(() => parseCalibrationArgs(["--budget", "6,x"], 5)).toThrow();
    expect(() => parseCalibrationArgs(["--frobnicate"], 5)).toThrow();
    expect(parseCalibrationArgs([], 5).sameUnitCount).toBe(false);
    expect(parseCalibrationArgs(["--same-count"], 5).sameUnitCount).toBe(true);
  });
});

describe("Kampf-Kalibrierung: Messaufbau (B0b)", () => {
  it("B-1/B-3: Armeen mit genau vorgegebener Einheitenzahl haben genau den Goldwert", () => {
    const cards = calibrationCards(data);
    const rng = createRngState(9);
    for (const [budget, count] of [[6, 1], [6, 3], [10, 5], [15, 2], [15, 5]] as const) {
      for (let i = 0; i < 100; i++) {
        const army = randomArmy(rng, cards, budget, 5, true, count);
        expect(army).toHaveLength(count);
        expect(army.reduce((s, u) => s + u.value, 0)).toBe(budget);
      }
    }
    // Ohne ★2 lassen sich 15 Gold nicht mit einer einzigen Einheit erreichen (teuerste Karte: 6 Gold).
    expect(() => randomArmy(rng, cards, 15, 5, false, 1)).toThrow(RangeError);
    expect(() => randomArmy(rng, cards, 10, 5, true, 6)).toThrow(RangeError);
  });

  it("B-3: mit gleicher Einheitenzahl kämpfen nur gleich große Armeen gegeneinander", () => {
    const result = runCalibration(data, options({ battles: 30, budgets: [6, 10, 15], sameUnitCount: true }));
    expect(result.unitDiff.map((r) => r.diff)).toEqual([0]);
    expect(result.unitDiff[0]?.tally.fights).toBe(2 * result.armyFights);
    expect(summarizeCalibration(result)).toContain("beide Armeen gleich viele");
  });

  it("B-3: Siegquote nach Einheiten-Differenz ist symmetrisch (jeder Kampf zählt aus beiden Sichten)", () => {
    const result = runCalibration(data, options({ battles: 60, budgets: [6, 10, 15] }));
    const total = result.unitDiff.reduce((s, r) => s + r.tally.fights, 0);
    expect(total).toBe(2 * result.armyFights);
    expect(result.unitDiff.length).toBeGreaterThan(1);
    for (const r of result.unitDiff) {
      const mirror = result.unitDiff.find((m) => m.diff === -r.diff);
      expect(mirror?.tally.fights).toBe(r.tally.fights);
      expect(mirror?.tally.wins).toBe(r.tally.losses);
      expect(mirror?.tally.draws).toBe(r.tally.draws);
    }
    expect(summarizeCalibration(result)).toContain("| Einheiten-Differenz | Kämpfe | Siegquote |");
  });
});

describe("Kampf-Kalibrierung: empfohlene Budgets (B0c4b)", () => {
  it("B-3 (B0c4b): `--budget empfohlen` misst mit 6/10/15/18/20 Gold", () => {
    expect(RECOMMENDED_BUDGETS).toEqual([6, 10, 15, 18, 20]);
    expect(parseCalibrationArgs(["--budget", "empfohlen"], 5).budgets).toEqual([6, 10, 15, 18, 20]);
    // Eigene Kopie: Änderungen an den Optionen ändern die Empfehlung nicht.
    const o = parseCalibrationArgs(["--budget", "empfohlen"], 5);
    o.budgets.push(99);
    expect(RECOMMENDED_BUDGETS).toHaveLength(5);
  });

  it("B-3 (B0c4b): mit 20 Gold und gleicher Einheitenzahl kämpft eine 15-Gold-★2 nie allein", () => {
    const cards = calibrationCards(data);
    const rng = createRngState(11);
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const army = randomArmy(rng, cards, 20, 5, true);
      const fiveStar2 = army.filter((u) => u.stars === 2 && u.value === 15);
      if (fiveStar2.length === 0) continue;
      seen++;
      expect(army.length).toBeGreaterThanOrEqual(2);
      const partner = randomArmy(rng, cards, 20, 5, true, army.length);
      expect(partner).toHaveLength(army.length);
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("B-3 (B0c4b): mit den empfohlenen Budgets haben ★2 der 5- und 6-Gold-Karten Kämpfe, mit 6/10/15 die 6-Gold-★2 keine", () => {
    const fightsOf = (budgets: number[], cardId: string): number =>
      runCalibration(data, options({ battles: 150, budgets, sameUnitCount: true })).cards.find(
        (r) => r.cardId === cardId && r.stars === 2,
      )?.tally.fights ?? 0;
    for (const cardId of ["archmage", "arena_champion"]) {
      expect(fightsOf([6, 10, 15], cardId)).toBe(0);
    }
    const recommended = runCalibration(data, options({ battles: 300, budgets: [...RECOMMENDED_BUDGETS], sameUnitCount: true }));
    const sixGoldStar2 = recommended.cards.filter((r) => r.cost === 6 && r.stars === 2);
    expect(sixGoldStar2.reduce((s, r) => s + r.tally.fights, 0)).toBeGreaterThan(0);
    const fiveGoldStar2 = recommended.cards.filter((r) => r.cost === 5 && r.stars === 2);
    expect(fiveGoldStar2.every((r) => r.tally.fights > 0)).toBe(true);
  });
});

describe("Kampf-Kalibrierung: Spiegel und Unsicherheit (P19)", () => {
  const unit = (cardId: string, stars: 1 | 2 = 1): ArmyUnit => {
    const card = data.cards.get(cardId);
    if (card?.type !== "unit") throw new Error(`Testkarte ${cardId} fehlt`);
    return { cardId, stars, value: card.cost * (stars === 2 ? 3 : 1) };
  };

  it("B-3: Kämpfe, in denen beide Armeen dieselbe Karte im selben Stern haben, zählen für diese Karte nicht", () => {
    // Bekannte Armeen: beide mit Rekrut ★1; A zusätzlich Schildknappe ★1 und Rekrut ★2, B Söldner ★1.
    const armyA = [unit("recruit"), unit("recruit"), unit("squire"), unit("recruit", 2)];
    const armyB = [unit("recruit"), unit("mercenary")];
    const placedA = { units: armyA, cells: randomPlacement(createRngState(4), zone, armyA.length) };
    const placedB = { units: armyB, cells: randomPlacement(createRngState(5), zone, armyB.length) };
    const rng = createRngState(11);
    const scores = (["first", "second"] as const).map((side) => fightArmies(data, rng, placedA, placedB, side));
    const book = emptyCardBook();
    recordPairing(book, armyA, armyB, scores);
    // Rekrut ★1 ist ein Spiegel: kein Kampf gezählt, beide Kämpfe als Spiegel vermerkt.
    expect(book.tallies.get("recruit#1")).toBeUndefined();
    expect(book.mirrors.get("recruit#1")).toBe(2);
    // Rekrut ★2 ist kein Spiegel (anderer Stern); Kopien zählen je Armee einmal.
    const sum = (t: Tally | undefined) => (t ? t.wins + t.draws / 2 : -1);
    const scoreA = scores.reduce<number>((s, x) => s + x, 0);
    for (const k of ["squire#1", "recruit#2"]) {
      expect(book.tallies.get(k)).toMatchObject({ fights: 2, pairs: 1 });
      expect(sum(book.tallies.get(k))).toBe(scoreA);
    }
    expect(book.tallies.get("mercenary#1")).toMatchObject({ fights: 2, pairs: 1 });
    expect(sum(book.tallies.get("mercenary#1"))).toBe(2 - scoreA);
    expect(book.mirrors.size).toBe(1);

    // Im ganzen Lauf: jede Karte zählt je Armee und Kampf einmal – entweder in der Quote oder als Spiegel.
    const result = runCalibration(data, options({ battles: 60, budgets: [3, 6], sameUnitCount: true }));
    expect(result.cards.some((r) => r.mirrorFights > 0)).toBe(true);
    for (const r of result.cards) {
      expect(r.mirrorFights % 2).toBe(0);
      expect(r.tally.fights).toBe(2 * r.tally.pairs);
    }
    expect(summarizeCalibration(result)).toContain("| Kämpfe | Spiegel | Siegquote | 95-%-Bereich |");
  });

  it("B-3: Vertrauensbereich und Bewertung – Quote im Ziel, aber Bereich zu breit → unsicher", () => {
    // 50 % aus 100 Kämpfen (50 Paarungen): Bereich etwa 36–64 %, reicht über beide Grenzen.
    const wide = tally(100, 50);
    const ci = confidenceInterval(wide);
    expect(ci?.low).toBeGreaterThan(0.35);
    expect(ci?.low).toBeLessThan(0.45);
    expect(ci?.high).toBeGreaterThan(0.55);
    expect(verdict(wide, ARMY_TARGET)).toBe("unsicher");
    // Gleiche Quote aus 10 000 Kämpfen: Bereich ±1,4 Punkte, ganz im Ziel → ok.
    expect(verdict(tally(10000, 5000), ARMY_TARGET)).toBe("ok");
    // Quote über dem Ziel, Bereich reicht ins Ziel → unsicher; ganz darüber → zu stark.
    expect(verdict(tally(1000, 570), ARMY_TARGET)).toBe("unsicher");
    expect(verdict(tally(10000, 5800), ARMY_TARGET)).toBe("zu stark");
    expect(verdict(tally(1000, 400), ARMY_TARGET)).toBe("zu schwach");
    // Bereich hängt an den Paarungen, nicht an den Kämpfen: doppelt so viele Paarungen → enger.
    const perFight = confidenceInterval({ ...tally(1000, 500), pairs: 1000 });
    const perPair = confidenceInterval(tally(1000, 500));
    expect((perFight?.high ?? 1) - (perFight?.low ?? 0)).toBeLessThan((perPair?.high ?? 0) - (perPair?.low ?? 1));
    // Unentschieden zählen halb; der Bereich bleibt in [0, 1].
    expect(confidenceInterval(tally(100, 0, 100))?.low).toBeLessThan(0.5);
    const all = confidenceInterval(tally(100, 100));
    expect(all?.high).toBeCloseTo(1, 12);
    expect(all?.low).toBeGreaterThan(0.9);
    expect(confidenceInterval(tally(0, 0))).toBeNull();
    // Unter MIN_FIGHTS keine Bewertung, auch bei scheinbar eindeutiger Quote.
    expect(verdict(tally(MIN_FIGHTS - 2, MIN_FIGHTS - 2), ARMY_TARGET)).toBe("zu wenig Daten");
    expect(verdict(tally(MIN_FIGHTS, MIN_FIGHTS), ARMY_TARGET)).toBe("zu stark");
  });

  it("B-3: mehrere Seeds werden zu einem Ergebnis mit summierten Zählwerken zusammengefasst", () => {
    const single: CalibrationResult[] = [1, 2, 3].map((seed) => runCalibration(data, options({ seed, battles: 20 })));
    const combined = runCalibrationSeeds(data, options({ battles: 20 }), [1, 2, 3]);
    expect(combined.seeds).toEqual([1, 2, 3]);
    expect(combined.armyFights).toBe(120);
    combined.cards.forEach((row, i) => {
      const fights = single.reduce((s, r) => s + (r.cards[i]?.tally.fights ?? 0), 0);
      const mirrors = single.reduce((s, r) => s + (r.cards[i]?.mirrorFights ?? 0), 0);
      expect(row.tally.fights).toBe(fights);
      expect(row.mirrorFights).toBe(mirrors);
    });
    combined.duels.forEach((row, i) => {
      expect(row.tally.pairs).toBe(single.reduce((s, r) => s + (r.duels[i]?.tally.pairs ?? 0), 0));
    });
    // Zusammenfassen verändert die Einzelergebnisse nicht.
    expect(cardsCsv(single[0] as CalibrationResult)).toBe(cardsCsv(runCalibration(data, options({ seed: 1, battles: 20 }))));
    expect(cardsCsv(combineCalibrationResults([single[0] as CalibrationResult]))).toBe(cardsCsv(single[0] as CalibrationResult));
    expect(summarizeCalibration(combined)).toContain("60 Paarungen × 2 Seiten = 120 Kämpfe");
    expect(summarizeCalibration(combined)).toContain("Seeds 1, 2, 3");
    expect(parseCalibrationArgs(["--seeds", "1-5"], 5).seeds).toEqual([1, 2, 3, 4, 5]);
    expect(parseCalibrationArgs(["--seeds", "2,7"], 5)).toMatchObject({ seeds: [2, 7], seed: 2 });
    expect(() => parseCalibrationArgs(["--seeds", "5-2"], 5)).toThrow();
  });
});

describe("Kampf-Kalibrierung: Tauschprobe (B0c3c2)", () => {
  const cards = calibrationCards(data);
  const card = (id: string): (typeof cards)[number] => {
    const c = cards.find((x) => x.id === id);
    if (!c) throw new Error(`Karte ${id} fehlt`);
    return c;
  };

  it("B-1: Tauschprobe – beide Armeen haben dieselbe Begleitung auf denselben Feldern, nur ★2 gegen ★1 mit dreifachen Kosten unterscheidet sich", () => {
    const rng = createRngState(11);
    for (let i = 0; i < 30; i++) {
      const { a, b } = swapPairing(rng, cards, zone, card("recruit"), card("ranger"), 7, 5, true);
      expect(a.cells).toBe(b.cells);
      expect(a.units).toHaveLength(b.units.length);
      expect(a.units.length).toBeLessThanOrEqual(5);
      expect(a.units.slice(0, -1)).toEqual(b.units.slice(0, -1));
      expect(a.units.at(-1)).toEqual({ cardId: "recruit", stars: 2, value: 3 });
      expect(b.units.at(-1)).toEqual({ cardId: "ranger", stars: 1, value: 3 });
      // Gleicher Goldwert: Begleitung 7 + 3 Gold je Armee.
      const value = (units: readonly ArmyUnit[]): number => units.reduce((s, u) => s + u.value, 0);
      expect(value(a.units)).toBe(10);
      expect(value(b.units)).toBe(10);
      expect(new Set(a.cells.map((c) => `${c.col},${c.row}`)).size).toBe(a.cells.length);
    }
  });

  it("B-1/F63: Tauschprobe nur gegen ★1-Karten mit genau dreifachen Kosten und nur mit Budgets, die Platz für Begleitung lassen", () => {
    const rows = runSwapTests(data, cards, options({ budgets: [6, 10], swapRepeats: 3 }));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(r.opponentCost).toBe(r.cost * 3);
      expect(data.cards.get(r.opponent)?.cost).toBe(r.cost * 3);
      expect(r.tally.fights).toBe(6);
      expect(r.tally.pairs).toBe(3);
    }
    // 1 Gold → alle 3-Gold-Karten; 2 Gold → alle 6-Gold-Karten; ab 3 Gold gibt es kein Gegenstück.
    const threeGold = cards.filter((c) => c.cost === 3).length;
    expect(rows.filter((r) => r.cardId === "recruit")).toHaveLength(threeGold);
    expect(rows.filter((r) => r.cardId === "mercenary").every((r) => r.opponentCost === 6)).toBe(true);
    expect(rows.some((r) => r.cost >= 3)).toBe(false);
    // Budget 6 lässt bei 2-Gold-Karten (★2 = 6 Gold) keinen Platz für Begleitung: mit nur Budget 6 fallen sie weg.
    expect(runSwapTests(data, cards, options({ budgets: [6], swapRepeats: 1 })).some((r) => r.cost === 2)).toBe(false);
    expect(runSwapTests(data, cards, options({ maxUnits: 1 }))).toEqual([]);
    expect(runSwapTests(data, cards, options({ swapRepeats: 0 })).every((r) => r.tally.fights === 0)).toBe(true);
  });

  it("B-1: Durchschnitt je Kostenstufe summiert alle Gegner mit genau dreifachen Kosten, aufgefüllte Gegner zählen nicht", () => {
    const row = (cost: number, opponentCost: number, t: Tally) => ({
      cardId: "x",
      name: "X",
      cost,
      opponent: "y",
      opponentName: "Y",
      opponentCost,
      tally: t,
    });
    const avg = averageByCost([row(1, 3, tally(10, 10)), row(1, 3, tally(10, 0)), row(2, 6, tally(4, 3)), row(3, 6, tally(10, 10))]);
    expect(avg.map((a) => a.cost)).toEqual([1, 2]);
    expect(winRate(avg[0]?.tally ?? tally(0, 0))).toBe(0.5);
    expect(avg[0]?.tally.pairs).toBe(10);
    expect(winRate(avg[1]?.tally ?? tally(0, 0))).toBe(0.75);
  });

  it("B-3: Tauschprobe ist deterministisch, verändert die übrigen Messungen nicht und erscheint in CSV, Zusammenfassung und Seed-Zusammenfassung", () => {
    const a = runCalibration(data, options({ seed: 4, budgets: [6, 10] }));
    const b = runCalibration(data, options({ seed: 4, budgets: [6, 10] }));
    expect(swapsCsv(a)).toBe(swapsCsv(b));
    const without = runCalibration(data, options({ seed: 4, budgets: [6, 10], swapRepeats: 0 }));
    expect(cardsCsv(without)).toBe(cardsCsv(a));
    expect(duelsCsv(without)).toBe(duelsCsv(a));
    const lines = swapsCsv(a).trimEnd().split("\n");
    expect(lines[0]).toBe(duelsCsv(a).split("\n")[0]);
    expect(lines).toHaveLength(1 + a.swaps.length);
    const summary = summarizeCalibration(a);
    expect(summary).toContain("Tauschprobe: gleiche Begleitung");
    expect(summary).toContain("| Zweikampf 1 Gold | 3 |");
    expect(summary).toContain("| Tauschprobe 1 Gold | 3 |");
    expect(summary).toContain("| Tauschprobe 2 Gold | 6 |");
    const combined = runCalibrationSeeds(data, options({ budgets: [6, 10] }), [1, 2]);
    const singles = [1, 2].map((seed) => runCalibration(data, options({ seed, budgets: [6, 10] })));
    combined.swaps.forEach((row, i) => {
      expect(row.tally.fights).toBe(singles.reduce((s, r) => s + (r.swaps[i]?.tally.fights ?? 0), 0));
    });
    expect(parseCalibrationArgs(["--swap-repeats", "7"], 5).swapRepeats).toBe(7);
    expect(parseCalibrationArgs([], 5).swapRepeats).toBe(100);
    expect(() => parseCalibrationArgs(["--swap-repeats", "-1"], 5)).toThrow();
  });
});
