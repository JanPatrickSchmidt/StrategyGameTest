import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  compareRuleIds,
  coverage,
  coverageTable,
  formatCoverage,
  formatSummary,
  hasFindings,
  leafRules,
  parseSpecRules,
  parseTestTitles,
  ruleIdsIn,
} from "./specCoverage";

const SPEC = [
  "# Regel-Spezifikation",
  "",
  "Fließtext nennt R-99.1, definiert sie aber nicht.",
  "## R-1 Grundbegriffe",
  "- **R-1.1 Spieler:** genau 4.",
  "- **R-1.2** Die Spieler sitzen im Ring.",
  "## R-5 Rundenablauf",
  "1. **Rundenbeginn (R-6)**",
  "## R-9 Kampf",
  "### R-9.1 Teilnehmer",
  "### R-9.10 Später",
  "## R-17a Zeitpunkte",
  "- **R-17a.1 Pro Runde:** …",
  "## R-18 Sicht",
  "- **R-18.2 Privat:** …",
  "- **R-18.2a Deck:** …",
].join("\n");

describe("E16b: Spec-Abgleich – Regeln lesen", () => {
  it("E16b: Überschriften und fette Kennungen am Anfang eines Aufzählungspunkts definieren Regeln, Fließtext nicht", () => {
    const ids = parseSpecRules(SPEC).map((rule) => rule.id);
    expect(ids).toEqual(["R-1", "R-1.1", "R-1.2", "R-5", "R-9", "R-9.1", "R-9.10", "R-17a", "R-17a.1", "R-18", "R-18.2", "R-18.2a"]);
  });

  it("E16b: Titel aus dem fetten Namen, sonst aus dem Regeltext; Abschnitt und Zeile stimmen", () => {
    const rules = parseSpecRules(SPEC);
    expect(rules.find((rule) => rule.id === "R-1.1")).toMatchObject({ title: "Spieler", section: "R-1 Grundbegriffe", line: 5 });
    expect(rules.find((rule) => rule.id === "R-1.2")?.title).toBe("Die Spieler sitzen im Ring.");
    expect(rules.find((rule) => rule.id === "R-9.1")).toMatchObject({ title: "Teilnehmer", section: "R-9 Kampf" });
  });

  it("E16b: nur Blätter zählen – R-9 hat Unterregeln, R-5 nicht; R-18.2 und R-18.2a sind beide Blätter", () => {
    const leaves = leafRules(parseSpecRules(SPEC)).map((rule) => rule.id);
    expect(leaves).toEqual(["R-1.1", "R-1.2", "R-5", "R-9.1", "R-9.10", "R-17a.1", "R-18.2", "R-18.2a"]);
  });

  it("E16b: Kennungen werden ganz gelesen (R-9.10 ist nicht R-9.1, ein Satzpunkt gehört nicht dazu)", () => {
    expect(ruleIdsIn("R-9.10 und R-9.1. Dazu R-17a.1/R-18.2a, nochmal R-9.1")).toEqual(["R-9.10", "R-9.1", "R-17a.1", "R-18.2a"]);
  });

  it("E16b: natürliche Sortierung der Kennungen", () => {
    const ids = ["R-10.1", "R-2.5", "R-17a.1", "R-17.5", "R-7.10", "R-7.9", "R-18.2a", "R-18.2"];
    expect([...ids].sort(compareRuleIds)).toEqual(["R-2.5", "R-7.9", "R-7.10", "R-10.1", "R-17.5", "R-17a.1", "R-18.2", "R-18.2a"]);
  });
});

describe("E16b: Spec-Abgleich – Testnamen lesen", () => {
  it("E16b: it und test mit allen Anführungszeichen, auch .each und .only, mit Zeilennummer und describe-Namen", () => {
    const source = [
      'describe("R-9.1: Teilnehmer", () => {',
      "  it('R-1.1: vier Spieler', () => {});",
      "  it.each([[1, 2]])(`R-9.10: Stufe ${level}`, () => {});",
      '  test.only("ohne Kennung", () => {});',
      "});",
      'it.concurrent("R-5: außerhalb", () => {});',
    ].join("\n");
    const titles = parseTestTitles("a.test.ts", source);
    expect(titles.map((title) => [title.line, ruleIdsIn(title.title), title.describes])).toEqual([
      [2, ["R-1.1"], ["R-9.1: Teilnehmer"]],
      [3, ["R-9.10"], ["R-9.1: Teilnehmer"]],
      [4, [], ["R-9.1: Teilnehmer"]],
      [6, ["R-5"], []],
    ]);
  });

  it("P10: it.todo, it.skip, test.skipIf und Tests in einem describe.skip zählen nicht", () => {
    const source = [
      'it.todo("R-1.1: kommt noch");',
      'it.skip("R-1.2: ausgesetzt", () => {});',
      'test.skipIf(true)("R-5: nur manchmal", () => {});',
      'describe.skip("R-9.1: ganzer Block aus", () => {',
      '  it("R-9.10: darin", () => {});',
      "});",
      'it("R-17a.1: zählt", () => {});',
    ].join("\n");
    expect(parseTestTitles("a.test.ts", source).map((title) => title.title)).toEqual(["R-17a.1: zählt"]);
  });

  it("P10: auskommentierte Tests zählen nicht, weder Zeilen- noch Blockkommentar, auch nicht in Strings verpackt", () => {
    const source = [
      '// it("R-1.1: Zeilenkommentar", () => {});',
      "/*",
      'it("R-1.2: Blockkommentar", () => {});',
      "*/",
      'const text = \'it("R-5: nur ein String", () => {})\';',
      "const url = 'http://x' ; it(\"R-9.1: nach einem // im String\", () => {});",
      'it("R-9.10: echt", () => { /* R-17a.1 */ });',
    ].join("\n");
    expect(parseTestTitles("a.test.ts", source).map((title) => title.title)).toEqual(["R-9.1: nach einem // im String", "R-9.10: echt"]);
  });

  it("P10: ein describe-Name zählt nur für die gezählten Tests darin, ein leerer oder nur übersprungener Block gar nicht", () => {
    const tests = [
      {
        path: "x.test.ts",
        content: [
          'describe("R-1.1: leer", () => {});',
          'describe("R-1.2: nur übersprungen", () => {',
          '  it.skip("ohne Kennung", () => {});',
          "});",
          'describe("R-9.1: mit Test", () => {',
          '  describe("innen", () => {',
          '    it("ohne Kennung", () => {});',
          "  });",
          "});",
          'it("R-5: danach", () => {});',
        ].join("\n"),
      },
    ];
    const report = coverage(SPEC, tests);
    expect(report.covered.map((entry) => entry.rule.id)).toEqual(["R-5", "R-9.1"]);
    expect(report.covered.find((entry) => entry.rule.id === "R-5")?.tests[0]?.describes).toEqual([]);
  });

  it("P10: Methodenaufrufe wie /re/.test(…) sind keine Tests", () => {
    expect(parseTestTitles("a.test.ts", 'const ok = /x/.test("R-1.1: kein Test");')).toEqual([]);
  });
});

describe("E16b: Spec-Abgleich – Abdeckung", () => {
  it("E16b: Regel mit Kennung in einem Testnamen gilt als getestet, Erwähnung nur im Kommentar nicht", () => {
    const tests = [
      { path: "x.test.ts", content: 'it("R-1.1/R-9.10: zwei auf einmal", () => {\n  // R-1.2: nur erwähnt\n});\nit("R-42.1: veraltet", () => {});' },
    ];
    const others = [{ path: "x.ts", content: "/** R-5 Rundenablauf */" }];
    const report = coverage(SPEC, tests, others);
    expect(report.covered.map((entry) => entry.rule.id)).toEqual(["R-1.1", "R-9.10"]);
    expect(report.uncovered.map((entry) => entry.rule.id)).toEqual(["R-1.2", "R-5", "R-9.1", "R-17a.1", "R-18.2", "R-18.2a"]);
    expect(report.uncovered.find((entry) => entry.rule.id === "R-1.2")?.mentionedIn).toEqual(["x.test.ts"]);
    expect(report.uncovered.find((entry) => entry.rule.id === "R-5")?.mentionedIn).toEqual(["x.ts"]);
    expect(report.unknownIds.map((unknown) => unknown.id)).toEqual(["R-42.1"]);
  });

  it("E16b: Tabelle enthält jede Blatt-Regel mit Testzahl und erstem Fundort", () => {
    const report = coverage(SPEC, [{ path: "x.test.ts", content: 'it("R-1.1: a", () => {});\nit("R-1.1: b", () => {});' }]);
    const table = coverageTable(report).split("\n");
    expect(table).toHaveLength(2 + 8);
    expect(table[2]).toBe("| R-1.1 | Spieler | 2 | `x.test.ts`:1 |");
    expect(table[3]).toBe("| R-1.2 | Die Spieler sitzen im Ring. | 0 | – |");
  });

  it("E16b: die echte Spec wird gelesen – mehr als 100 Blatt-Regeln, darunter R-5, R-7b und R-18.2a", () => {
    const spec = readFileSync(resolve(__dirname, "../../../docs/spec/regeln-prototyp.md"), "utf8");
    const leaves = leafRules(parseSpecRules(spec)).map((rule) => rule.id);
    expect(leaves.length).toBeGreaterThan(100);
    expect(leaves).toEqual(expect.arrayContaining(["R-1.1", "R-5", "R-7b", "R-9.4", "R-17a.2", "R-18.2a", "R-19.3"]));
    expect(leaves).not.toContain("R-9");
  });
});

describe("P28: Spec-Abgleich für erweiterungen.md (E-, W-, F-Regeln)", () => {
  const EXT = [
    "# Erweiterungen",
    "",
    "## Evolution",
    "Fließtext nennt E-9 und W-7, definiert sie aber nicht (siehe auch R-12).",
    "- **E-1 Wer:** Alle Einheitenkarten.",
    "- **E-2 Stufen:** Stufe 2 ab 3 XP, Verweis auf **E-9** im Text.",
    "## Weltereignisse",
    "- **W-1 Ablauf:** Zu jedem Rundenbeginn …",
    "## Fusion",
    "- **F-1** Höchste Stufe eines neuen Astes.",
  ].join("\n");
  const PREFIXES = ["E", "W", "F"];
  const testFile = (titles: readonly string[]) => ({
    path: "a.test.ts",
    content: titles.map((title) => `it("${title}", () => {});`).join("\n"),
  });

  it("P28: fette Kennungen am Anfang eines Aufzählungspunkts definieren E-, W- und F-Regeln, Erwähnungen im Fließtext nicht", () => {
    expect(parseSpecRules(EXT, PREFIXES).map((rule) => rule.id)).toEqual(["E-1", "E-2", "W-1", "F-1"]);
    expect(parseSpecRules(EXT, PREFIXES).find((rule) => rule.id === "E-2")).toMatchObject({ title: "Stufen", line: 6 });
    // Ohne passende Präfixe findet der Abgleich in dieser Datei nichts.
    expect(parseSpecRules(EXT)).toEqual([]);
  });

  it("P28: eine E-Regel ohne Test wird als Lücke gemeldet", () => {
    const report = coverage(EXT, [testFile(["E-1: alle Einheiten", "W-1 und F-1 belegt"])], [], { prefixes: PREFIXES });
    expect(report.uncovered.map((entry) => entry.rule.id)).toEqual(["E-2"]);
    expect(formatCoverage(report)).toContain("ohne Test: E-2 Stufen");
    expect(formatSummary("erweiterungen.md", report)).toBe("erweiterungen.md: 3/4");
  });

  it("P28: eine Regel aus der Liste „noch nicht umgesetzt“ ohne Test ist keine Lücke", () => {
    const notYetImplemented = new Map([
      ["W-1", "W1"],
      ["F-1", "F1"],
    ]);
    const report = coverage(EXT, [testFile(["E-1: alle Einheiten", "E-2: Stufen"])], [], { prefixes: PREFIXES, notYetImplemented });
    expect(report.uncovered).toEqual([]);
    expect(report.pending.map((entry) => entry.rule.id)).toEqual(["W-1", "F-1"]);
    expect(report.stalePending).toEqual([]);
    expect(hasFindings(report)).toBe(false);
    expect(formatSummary("erweiterungen.md", report)).toBe("erweiterungen.md: 2/2 (2 noch nicht umgesetzt)");
  });

  it("P28: eine Regel aus der Liste „noch nicht umgesetzt“, die schon einen Test hat, wird gemeldet", () => {
    const notYetImplemented = new Map([["W-1", "W1"]]);
    const report = coverage(EXT, [testFile(["E-1 E-2 F-1", "W-1: Ereignis wird aufgedeckt"])], [], { prefixes: PREFIXES, notYetImplemented });
    expect(report.stalePending.map((entry) => entry.rule.id)).toEqual(["W-1"]);
    expect(report.pending).toEqual([]);
    expect(hasFindings(report)).toBe(true);
    expect(formatCoverage(report)).toContain("W-1 (aus der Liste streichen)");
  });

  it("P28: Einträge in „noch nicht umgesetzt“, die die Spec nicht definiert, werden gemeldet", () => {
    const report = coverage(EXT, [testFile(["E-1 E-2 W-1 F-1"])], [], { prefixes: PREFIXES, notYetImplemented: new Map([["W-9", "W1"]]) });
    expect(report.unknownPending).toEqual(["W-9"]);
    expect(hasFindings(report)).toBe(true);
  });

  it("P28: Kennungen in Testnamen werden nur mit den Präfixen der Datei gelesen, nicht mitten in Wörtern", () => {
    expect(ruleIdsIn("E-4/E-5: Astwahl (R-1.9), F-2 und W-1", PREFIXES)).toEqual(["E-4", "E-5", "F-2", "W-1"]);
    expect(ruleIdsIn("TYPE-1 und ZE-3 und E16c4 sind keine Kennungen", PREFIXES)).toEqual([]);
    expect(ruleIdsIn("E-4/E-5: Astwahl (R-1.9)")).toEqual(["R-1.9"]);
    const report = coverage(EXT, [testFile(["E-1 E-2 W-1 F-1", "E-9: gibt es nicht"])], [], { prefixes: PREFIXES });
    expect(report.unknownIds.map((entry) => entry.id)).toEqual(["E-9"]);
  });

  it("P28: Sortierung über Präfixe hinweg (E vor F vor R vor W), innerhalb natürlich", () => {
    expect(["W-1", "R-2", "F-3", "E-10", "E-2"].sort(compareRuleIds)).toEqual(["E-2", "E-10", "F-3", "R-2", "W-1"]);
  });
});
