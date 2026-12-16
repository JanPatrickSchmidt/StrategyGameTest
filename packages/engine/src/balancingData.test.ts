import { describe, expect, it } from "vitest";
import { loadGameData } from "./data";

const data = loadGameData();

function statsOf(id: string): { attack: number; hp: number; breakthrough: number } {
  const card = data.cards.get(id);
  if (card?.type !== "unit") throw new Error(`Einheit ${id} erwartet`);
  return { attack: card.stats.attack, hp: card.stats.hp, breakthrough: card.stats.breakthrough };
}

describe("B-3: Kartenwerte nach der Kampf-Kalibrierung", () => {
  it("B-3: B0c2/B0c3c1 – Champion der Arena 5/6, Bannerträger Leben 3, Schildwall-Veteran Angriff 1 / Leben 6 (V2–V5)", () => {
    // B0c2: Champion 6/12 → 5/9, Bannerträger Leben 6 → 4, Veteran Leben 8 → 6.
    // B0c3c1: Champion Leben 9 → 6, Bannerträger Leben 4 → 3, Veteran Angriff 2 → 1.
    // Champion seit B2c2 Durchbruch 2 (siehe unten).
    expect(statsOf("arena_champion")).toMatchObject({ attack: 5, hp: 6 });
    expect(statsOf("banner_bearer")).toEqual({ attack: 2, hp: 3, breakthrough: 1 });
    expect(statsOf("shieldwall_veteran")).toEqual({ attack: 1, hp: 6, breakthrough: 0 });
  });

  it("B-3: B0c3a – Rekrut Leben 2, Schildknappe Leben 3 (V5, ★2 zu stark)", () => {
    expect(statsOf("recruit")).toEqual({ attack: 2, hp: 2, breakthrough: 1 });
    expect(statsOf("squire")).toEqual({ attack: 1, hp: 3, breakthrough: 0 });
  });

  it("B-3: B0c3b – Lehrling, Waldläuferin, Klingentänzerin, Donnerbüchse, Kopfgeldjäger, Seelenhirte schwächer (V5)", () => {
    expect(statsOf("apprentice")).toEqual({ attack: 1, hp: 2, breakthrough: 0 });
    // Waldläuferin seit B0c3c3b 2/3, Klingentänzerin seit B0c3c3c Leben 3 (siehe unten).
    expect(statsOf("blade_dancer").attack).toBe(3);
    expect(statsOf("thunder_gun").attack).toBe(3);
    // Kopfgeldjäger seit B2c2 Durchbruch 2 (siehe unten).
    expect(statsOf("bounty_hunter")).toMatchObject({ attack: 5, hp: 4 });
    expect(statsOf("soul_shepherd")).toEqual({ attack: 3, hp: 6, breakthrough: 1 });
  });

  it("B-3: B0c3c3a – Donnerbüchse Leben 3 (★1 sicher zu stark)", () => {
    // B0c3b: Donnerbüchse Leben 5 → 4; B0c3c3a: Erzmagier Leben 8 → 6, Donnerbüchse Leben 4 → 3.
    expect(statsOf("thunder_gun")).toEqual({ attack: 3, hp: 3, breakthrough: 1 });
  });

  it("F66: manaMax 30, Erzmagier Leben 5 und Zauberschaden 3, Waldläuferin Zauberschaden 1 (Mana-Fähigkeiten wirken)", () => {
    // F66 (Jan, 2026-12-01): Standard-manaMax 100 → 30; danach Erzmagier Leben 6 → 5, Schaden 6 → 3; Waldläuferin Schaden 2 → 1.
    expect(data.config.combat.defaultManaMax).toBe(30);
    // Erzmagier seit B0c4e Leben 4, Zauberschaden 4 (siehe unten).
    const damageOf = (id: string): unknown => {
      const card = data.cards.get(id);
      return card?.type === "unit" ? card.abilities?.[0]?.effects[0] : undefined;
    };
    expect(damageOf("ranger")).toMatchObject({ op: "damage", amount: 1 });
  });

  it("B-3: B0c3c3b – ★2 der 1-Gold-Karten und Waldläuferin ★2 schwächer: Taschendieb 1/3, Totengräber Leben 2, Lehrling Schaden 1, Waldläuferin 2/3", () => {
    // Taschendieb 2/2 → 1/3, Totengräber Leben 3 → 2, Lehrling Zauberschaden 2 → 1, Waldläuferin Angriff 3 → 2 und Leben 2 → 3.
    expect(statsOf("pickpocket")).toEqual({ attack: 1, hp: 3, breakthrough: 2 });
    // Totengräber seit B0c4c wieder Leben 3 (siehe unten).
    expect(statsOf("ranger")).toEqual({ attack: 2, hp: 3, breakthrough: 1 });
    const apprentice = data.cards.get("apprentice");
    expect(apprentice?.type === "unit" ? apprentice.abilities?.[0]?.effects[0] : undefined).toMatchObject({ op: "damage", amount: 1 });
  });

  it("B-3: B0c3c3c – Klingentänzerin Leben 3, Donnerbüchse Zauberschaden 2 (★1 sicher zu stark)", () => {
    // B0c3b: Klingentänzerin Angriff 4 → 3; B0c3c3c: Klingentänzerin Leben 4 → 3, Donnerbüchse Zauberschaden 3 → 2.
    // Klingentänzerin seit B2c2 Durchbruch 2 (siehe unten).
    expect(statsOf("blade_dancer")).toMatchObject({ attack: 3, hp: 3 });
    const thunderGun = data.cards.get("thunder_gun");
    expect(thunderGun?.type === "unit" ? thunderGun.abilities?.[0]?.effects[0] : undefined).toMatchObject({
      op: "damage",
      amount: 2,
      target: "currentTargetAndNeighbors",
    });
  });

  it("B-3: B0c4a – Mondpriesterin Leben 7, Schild 3 (★2 zu schwach, ★1 knapp zu stark)", () => {
    // B0c4a: Mondpriesterin Leben 6 → 7 (★2 überlebt zwei Treffer des Seelenhirten ★2), Schild 6 → 3 (gleicht ★1 aus).
    expect(statsOf("moon_priestess")).toEqual({ attack: 2, hp: 7, breakthrough: 0 });
    const priestess = data.cards.get("moon_priestess");
    expect(priestess?.type === "unit" ? priestess.abilities?.[0]?.effects[0] : undefined).toMatchObject({
      op: "shield",
      amount: 3,
      target: "weakestAlly",
    });
  });

  it("B-3: B0c4c – Funkenreiter Angriff 4, Totengräber Leben 3 (★1 zu schwach)", () => {
    // B0c4c: Funkenreiter Angriff 3 → 4 (★1 40,7 → 45,4 %), Totengräber Leben 2 → 3 (Startwert, ★1 43,4 → 48,8 %;
    // ★2 59,7 % in Armeen und 63,2 % in der Tauschprobe, nach F67 hingenommen).
    // Funkenreiter seit B2c2 Durchbruch 2 (siehe unten).
    expect(statsOf("spark_rider")).toMatchObject({ attack: 4, hp: 2 });
    expect(statsOf("gravedigger")).toEqual({ attack: 1, hp: 3, breakthrough: 0 });
    const gravedigger = data.cards.get("gravedigger");
    expect(gravedigger?.type === "unit" ? gravedigger.abilities?.[0]?.effects[0] : undefined).toMatchObject({
      op: "gainMana",
      amount: 10,
      target: "allAllies",
    });
  });

  it("B-3: B0c4d – Runenschmied 3/4 (★2 zu schwach); Kesselflicker und Ahnenpfahl unverändert (★2-Ausnahme, F69)", () => {
    // B0c4d: Runenschmied Angriff 2 → 3, Leben 6 → 4 (★1 51,9 → 50,2 %, ★2 42,8 → 44,4 %).
    // Kesselflicker (nur Leben ist innerhalb ±50 % frei) und Ahnenpfahl (Angriff 0) bleiben auf den Startwerten:
    // ihre Fähigkeit wächst mit dem Stern nicht mit, jede Wertänderung schiebt ★1 über 55 % (F69).
    expect(statsOf("runesmith")).toEqual({ attack: 3, hp: 4, breakthrough: 0 });
    const runesmith = data.cards.get("runesmith");
    expect(runesmith?.type === "unit" ? runesmith.abilities?.[0]?.effects[0] : undefined).toMatchObject({
      op: "buff",
      stat: "armor",
      amount: 1,
      target: "adjacentAllies",
    });
    expect(statsOf("tinker")).toEqual({ attack: 1, hp: 4, breakthrough: 0 });
    expect(statsOf("ancestor_pole")).toEqual({ attack: 0, hp: 10, breakthrough: 0 });
  });

  it("B-3: B0c4e – Erzmagier Leben 4, Zauberschaden 4 (★1 knapp zu stark); Seelenhirte und Waldläuferin unverändert (F70)", () => {
    // B0c4e: Erzmagier Leben 5 → 4 (−50 % vom Startwert 8), Zauberschaden 3 → 4 (Startwert 6): ★1 57,3 → 49,7 %,
    // ★2 50,9 → 48,0 %. Leben allein (★2 43,2 %) oder Angriff 2 (★1/★2 43,2/16,0 %) schwächen ★2 zu stark.
    // Seelenhirte ★1 (56,1 %) und Waldläuferin ★2 (56,9 %): jede erlaubte Änderung macht den anderen Stern zu schwach (F70).
    expect(statsOf("archmage")).toEqual({ attack: 3, hp: 4, breakthrough: 1 });
    const archmage = data.cards.get("archmage");
    expect(archmage?.type === "unit" ? archmage.abilities?.[0]?.effects[0] : undefined).toMatchObject({
      op: "damage",
      amount: 4,
      target: "currentTargetAndNeighbors",
    });
    expect(statsOf("soul_shepherd")).toEqual({ attack: 3, hp: 6, breakthrough: 1 });
    expect(statsOf("ranger")).toEqual({ attack: 2, hp: 3, breakthrough: 1 });
  });

  it("B-3: B2d1/F79 – Brann „Standhaft“ Stufe 2/3/4: +2/+2, +2/+3, +3/+5 auf Angriff/Leben (Angriff nie unter Sammelruf +2)", () => {
    // Startwerte +2/+4, +3/+6, +3/+10; B2b1 hatte +1/+2, +2/+3, +2/+5. Jan (F79): Stufe 2 wieder +2 Angriff.
    // Die ±50-%-Grenze prüft `startValues.test.ts`.
    expect(steadfastAmounts()).toEqual({ "2": [2, 2], "3": [2, 3], "4": [3, 5] });
  });

  it("B-3: B2b3 – Vex Leben 7 (Vex 19,1 % Siegquote, fair 25 %); Angriff 4 und Durchbruch 3 unverändert", () => {
    // Startwert Leben 6; die ±50-%-Grenze prüft `startValues.test.ts`.
    const vex = data.leaders.get("vex");
    if (!vex) throw new Error("Vex erwartet");
    expect(vex.stats).toMatchObject({ attack: 4, hp: 7, breakthrough: 3 });
  });

  it("B-3: B2c2 – Durchbruch gezielt gesenkt (Funkenreiter, Goblin-Plänkler, Kopfgeldjäger, Klingentänzerin, Champion, Meisterdieb), Taschendieb und Vex unverändert", () => {
    // Startwerte 3, 2, 4, 3, 3, 5 → 2, 1, 2, 2, 2, 3 (−33 bis −50 %); Rundenzahl 8,9 → 9,3 (24 × 100, Bericht Nachtrag B2c2).
    // Taschendieb 2 → 1 hätte Vex auf 18 % gedrückt, deshalb bleibt er bei 2.
    expect(statsOf("spark_rider")).toEqual({ attack: 4, hp: 2, breakthrough: 2 });
    expect(statsOf("goblin_skirmisher")).toEqual({ attack: 2, hp: 4, breakthrough: 1 });
    expect(statsOf("bounty_hunter")).toEqual({ attack: 5, hp: 4, breakthrough: 2 });
    expect(statsOf("blade_dancer")).toEqual({ attack: 3, hp: 3, breakthrough: 2 });
    expect(statsOf("arena_champion")).toEqual({ attack: 5, hp: 6, breakthrough: 2 });
    expect(statsOf("master_thief")).toEqual({ attack: 4, hp: 5, breakthrough: 3 });
    expect(statsOf("pickpocket").breakthrough).toBe(2);
    expect(data.leaders.get("vex")?.stats.breakthrough).toBe(3);
  });

  it("B-3: B2c2 – Grundschaden-Anstieg erst nach Runde 15 (R-10.5 [TUNING], Startwert 10)", () => {
    expect(data.config.baseDamage).toEqual({ base: 1, rampStartsAfterRound: 15, perRound: 1 });
  });

  it("R-4.3, R-13.3, B-3: B2d4 – Startleben 45 (F76/F74, Bereich 45–60) und Machtsieg 7 ([TUNING], Startwert 5, +40 %) nach F80 (a)", () => {
    // Mit 45 Leben und Machtsieg 5 enden die Partien überwiegend über Macht (B2d2); Machtsieg 7 ist der höchste Wert nach ±50 %.
    expect(data.config.startingLife).toBe(45);
    expect(data.config.powerToWin).toBe(7);
  });

});

function steadfastAmounts(): Record<string, number[]> {
  const branch = data.leaders.get("brann")?.active.branches.find((b) => b.id === "steadfast");
  if (!branch) throw new Error("Brann „Standhaft“ erwartet");
  return Object.fromEntries(
    Object.entries(branch.levels).map(([level, l]) => [level, l.effects.map((e) => ("amount" in e && typeof e.amount === "number" ? e.amount : Number.NaN))]),
  );
}
