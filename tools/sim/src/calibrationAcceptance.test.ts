import { describe, expect, it } from "vitest";
import { loadGameData } from "@game/engine";
import { calibrationCards, type CalibrationResult, type CardRow, DEFAULT_CALIBRATION_OPTIONS, type DuelRow, type Stars, type Tally } from "./calibration";
import { assessB0, B0_EXCEPTIONS, type CalibrationException, summarizeB0Acceptance } from "./calibrationAcceptance";

const data = loadGameData();

/** Zählwerk mit 20 000 Kämpfen (10 000 Paarungen, 95-%-Bereich etwa ±1 Punkt) und der Siegquote `rate`. */
function tally(rate: number, fights = 20000): Tally {
  const wins = Math.round(rate * fights);
  return { fights, wins, draws: 0, losses: fights - wins, pairs: fights / 2 };
}

function card(cardId: string, stars: Stars, rate: number): CardRow {
  return { cardId, name: cardId, cost: 1, stars, value: stars === 2 ? 3 : 1, tally: tally(rate), mirrorFights: 0, nonCombatAbility: false };
}

function swap(cardId: string, cost: number, rate: number): DuelRow {
  return { cardId, name: cardId, cost, opponent: "x", opponentName: "x", opponentCost: cost * 3, tally: tally(rate) };
}

function result(cards: CardRow[], swaps: DuelRow[] = [swap("a", 1, 0.56), swap("b", 2, 0.55)]): CalibrationResult {
  return {
    options: { ...DEFAULT_CALIBRATION_OPTIONS, maxUnits: 5 },
    seeds: [1],
    cards,
    duels: [],
    swaps,
    drawShare: 0,
    armyFights: 0,
    unitDiff: [],
  };
}

const strong: CalibrationException = {
  cardId: "x",
  stars: 1,
  direction: "zu stark",
  bound: 0.6,
  source: "F00",
  reason: "Testausnahme",
};

describe("Abnahme B0 (B0c5)", () => {
  it("B-3: Abnahme B0 – Karten im Ziel oder „unsicher“ bestehen ohne Ausnahme", () => {
    const a = assessB0(result([card("x", 1, 0.5), card("y", 1, 0.55)]), []);
    expect(a.cards.map((c) => [c.verdict, c.status])).toEqual([
      ["ok", "im Ziel"],
      ["unsicher", "im Ziel"],
    ]);
    expect(a.passed).toBe(true);
  });

  it("B-3: Abnahme B0 – Karte außerhalb des Ziels ohne begründete Ausnahme fällt durch, mit Ausnahme besteht", () => {
    const without = assessB0(result([card("x", 1, 0.58)]), []);
    expect(without.cards[0]?.status).toBe("offen");
    expect(without.passed).toBe(false);
    const withException = assessB0(result([card("x", 1, 0.58)]), [strong]);
    expect(withException.cards[0]?.status).toBe("Ausnahme");
    expect(withException.passed).toBe(true);
  });

  it("B-3: Abnahme B0 – Ausnahme gilt nur in ihrer Richtung, nur bis zu ihrer Grenze und nur für ihren Stern", () => {
    expect(assessB0(result([card("x", 1, 0.4)]), [strong]).cards[0]?.status).toBe("offen");
    expect(assessB0(result([card("x", 1, 0.63)]), [strong]).cards[0]?.status).toBe("offen");
    expect(assessB0(result([card("x", 2, 0.58)]), [strong]).cards[0]?.status).toBe("offen");
    const weak: CalibrationException = { ...strong, direction: "zu schwach", bound: 0.3 };
    expect(assessB0(result([card("x", 1, 0.35)]), [weak]).cards[0]?.status).toBe("Ausnahme");
    expect(assessB0(result([card("x", 1, 0.25)]), [weak]).cards[0]?.status).toBe("offen");
  });

  it("B-1/F67: Abnahme B0 – Ausnahme für ★2 billiger Karten gilt nur mit Tauschprobe der Karte im Ziel", () => {
    const e: CalibrationException = { ...strong, stars: 2, bound: 0.63, swapInTarget: true };
    const cards = [card("x", 2, 0.6)];
    const ok = assessB0(result(cards, [swap("x", 1, 0.58)]), [e]);
    expect(ok.cards[0]?.status).toBe("Ausnahme");
    expect(ok.cards[0]?.swapRate).toBeCloseTo(0.58, 5);
    const tooStrongSwap = assessB0(result(cards, [swap("x", 1, 0.75)]), [e]);
    expect(tooStrongSwap.cards[0]?.status).toBe("offen");
    expect(assessB0(result(cards, []), [e]).cards[0]?.status).toBe("offen");
  });

  it("B-1/F65: Abnahme B0 – die Tauschprobe je Kostenstufe muss im Ziel 50–65 % liegen", () => {
    const a = assessB0(result([card("y", 1, 0.5)], [swap("a", 1, 0.56), swap("b", 2, 0.4)]), []);
    expect(a.swaps.map((s) => [s.cost, s.passed])).toEqual([
      [1, true],
      [2, false],
    ]);
    expect(a.passed).toBe(false);
  });

  it("B-3: Abnahme B0 – nicht mehr gebrauchte und unbekannte Ausnahmen werden gemeldet", () => {
    const unused = assessB0(result([card("x", 1, 0.5)]), [strong]);
    expect(unused.unusedExceptions).toEqual([strong]);
    expect(unused.passed).toBe(true);
    const unknown = assessB0(result([card("y", 1, 0.5)]), [strong]);
    expect(unknown.unknownExceptions).toEqual([strong]);
    expect(unknown.passed).toBe(false);
    expect(summarizeB0Acceptance(unknown, result([card("y", 1, 0.5)]))).toContain("passt zu keiner gemessenen Karte");
  });

  it("B-3: jede Ausnahme in B0_EXCEPTIONS nennt eine Einheitenkarte des Mini-Sets, einen Bezug und eine Grenze außerhalb des Ziels", () => {
    const ids = new Set(calibrationCards(data).map((c) => c.id));
    const seen = new Set<string>();
    for (const e of B0_EXCEPTIONS) {
      expect(ids.has(e.cardId), e.cardId).toBe(true);
      expect(seen.has(`${e.cardId}#${e.stars}`), `doppelt: ${e.cardId}`).toBe(false);
      seen.add(`${e.cardId}#${e.stars}`);
      expect(e.source).toMatch(/^(F\d+|V\d+)$/);
      expect(e.reason.length).toBeGreaterThan(10);
      if (e.direction === "zu stark") expect(e.bound).toBeGreaterThan(0.55);
      else expect(e.bound).toBeLessThan(0.45);
    }
  });

  it("B-3: Zusammenfassung nennt das Ergebnis und die Ausnahmen mit Bezug", () => {
    const r = result([card("x", 1, 0.58), card("y", 1, 0.5)]);
    const text = summarizeB0Acceptance(assessB0(r, [strong]), r);
    expect(text).toContain("Abnahme B0 (B-1/B-3): BESTANDEN");
    expect(text).toContain("| x | 1 | 58.0 %");
    expect(text).toContain("F00");
    expect(text).not.toContain("| y | 1 |");
  });
});
