import { describe, expect, it } from "vitest";
import { loadGameData } from "./data";

const data = loadGameData();

/**
 * Startwerte des Mini-Sets für Karten, deren Werte die Kampf-Kalibrierung (B0c) geändert hat.
 * B-3 erlaubt Agenten höchstens ±50 % Abweichung vom Startwert; Änderungen stehen in `docs/ENTSCHEIDUNGEN.md`.
 */
const startValues: Record<string, { attack: number; hp: number; breakthrough: number }> = {
  arena_champion: { attack: 6, hp: 12, breakthrough: 3 },
  banner_bearer: { attack: 2, hp: 6, breakthrough: 1 },
  shieldwall_veteran: { attack: 2, hp: 8, breakthrough: 0 },
  recruit: { attack: 2, hp: 3, breakthrough: 1 },
  squire: { attack: 1, hp: 5, breakthrough: 0 },
  apprentice: { attack: 1, hp: 3, breakthrough: 0 },
  pickpocket: { attack: 2, hp: 2, breakthrough: 2 },
  gravedigger: { attack: 1, hp: 3, breakthrough: 0 },
  spark_rider: { attack: 3, hp: 2, breakthrough: 3 },
  ranger: { attack: 3, hp: 3, breakthrough: 1 },
  blade_dancer: { attack: 4, hp: 4, breakthrough: 3 },
  thunder_gun: { attack: 3, hp: 5, breakthrough: 1 },
  bounty_hunter: { attack: 5, hp: 5, breakthrough: 4 },
  soul_shepherd: { attack: 3, hp: 7, breakthrough: 1 },
  archmage: { attack: 3, hp: 8, breakthrough: 1 },
  moon_priestess: { attack: 2, hp: 6, breakthrough: 0 },
  runesmith: { attack: 2, hp: 6, breakthrough: 0 },
};

function statsOf(id: string): { attack: number; hp: number; breakthrough: number } {
  const card = data.cards.get(id);
  if (card?.type !== "unit") throw new Error(`Einheit ${id} erwartet`);
  return { attack: card.stats.attack, hp: card.stats.hp, breakthrough: card.stats.breakthrough };
}

describe("B-3: Kartenwerte nach der Kampf-Kalibrierung", () => {
  it("B-3: geänderte Kartenwerte bleiben innerhalb ±50 % der Startwerte", () => {
    for (const [id, start] of Object.entries(startValues)) {
      const now = statsOf(id);
      for (const stat of ["attack", "hp", "breakthrough"] as const) {
        expect(now[stat], `${id}.${stat}`).toBeGreaterThanOrEqual(Math.ceil(start[stat] * 0.5));
        expect(now[stat], `${id}.${stat}`).toBeLessThanOrEqual(Math.floor(start[stat] * 1.5));
      }
    }
  });

  it("B-3: B0c2/B0c3c1 – Champion der Arena 5/6, Bannerträger Leben 3, Schildwall-Veteran Angriff 1 / Leben 6 (V2–V5)", () => {
    // B0c2: Champion 6/12 → 5/9, Bannerträger Leben 6 → 4, Veteran Leben 8 → 6.
    // B0c3c1: Champion Leben 9 → 6, Bannerträger Leben 4 → 3, Veteran Angriff 2 → 1.
    expect(statsOf("arena_champion")).toEqual({ attack: 5, hp: 6, breakthrough: 3 });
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
    expect(statsOf("bounty_hunter")).toEqual({ attack: 5, hp: 4, breakthrough: 4 });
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
    expect(statsOf("blade_dancer")).toEqual({ attack: 3, hp: 3, breakthrough: 3 });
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
    expect(statsOf("spark_rider")).toEqual({ attack: 4, hp: 2, breakthrough: 3 });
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

  it("B-3: geänderte Fähigkeitszahlen bleiben innerhalb ±50 % der Startwerte", () => {
    // Startwerte des Mini-Sets: Lehrling 2, Waldläuferin 2, Erzmagier 6, Donnerbüchse 3 Zauberschaden, Mondpriesterin 6 Schild.
    const startAmounts: Record<string, number> = { apprentice: 2, ranger: 2, archmage: 6, thunder_gun: 3, moon_priestess: 6 };
    for (const [id, start] of Object.entries(startAmounts)) {
      const card = data.cards.get(id);
      const effect = card?.type === "unit" ? card.abilities?.[0]?.effects[0] : undefined;
      const amount = effect && "amount" in effect ? effect.amount : undefined;
      if (typeof amount !== "number") throw new Error(`${id}: Fähigkeitszahl erwartet`);
      expect(amount, id).toBeGreaterThanOrEqual(Math.ceil(start * 0.5));
      expect(amount, id).toBeLessThanOrEqual(Math.floor(start * 1.5));
    }
  });

  it("B-3: B2b1 – Brann „Standhaft“ Stufe 2/3/4: +1/+2, +2/+3, +2/+5 auf Angriff/Leben (Brann 45,8 % Siegquote)", () => {
    expect(steadfastAmounts()).toEqual({ "2": [1, 2], "3": [2, 3], "4": [2, 5] });
  });

  it("B-3: geänderte Anführer-Zahlen bleiben innerhalb ±50 % der Startwerte", () => {
    // Startwerte des Mini-Sets: Brann „Standhaft“ +2/+4, +3/+6, +3/+10 auf Angriff/Leben.
    const start: Record<string, number[]> = { "2": [2, 4], "3": [3, 6], "4": [3, 10] };
    const now = steadfastAmounts();
    for (const [level, amounts] of Object.entries(start)) {
      amounts.forEach((a, i) => {
        const value = now[level]?.[i];
        expect(value, `Standhaft ${level}/${i}`).toBeGreaterThanOrEqual(Math.ceil(a * 0.5));
        expect(value, `Standhaft ${level}/${i}`).toBeLessThanOrEqual(Math.floor(a * 1.5));
      });
    }
  });
});

function steadfastAmounts(): Record<string, number[]> {
  const branch = data.leaders.get("brann")?.active.branches.find((b) => b.id === "steadfast");
  if (!branch) throw new Error("Brann „Standhaft“ erwartet");
  return Object.fromEntries(
    Object.entries(branch.levels).map(([level, l]) => [level, l.effects.map((e) => ("amount" in e && typeof e.amount === "number" ? e.amount : Number.NaN))]),
  );
}
