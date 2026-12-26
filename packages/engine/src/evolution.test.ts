import { describe, expect, it } from "vitest";
import { type CardData, type ConfigData, type GameData, loadGameData, parseGameData, rawGameData } from "./data";
import type { EvolutionData } from "./dataTypes";
import { canEvolve, evolutionData, evolutionEnabled, evolutionStageData, reachedEvolutionStage } from "./evolution";
import { validateGameData } from "./validate";

/** Beispiel-Äste nur für Tests (echte Äste entwerfen Agenten in V2). */
const SAMPLE: EvolutionData = {
  draft: true,
  branches: {
    A: {
      name: "Raufbold",
      stages: {
        "2": { name: "Raufbold", stats: { attack: 1, hp: 2 }, keywords: ["firstStrike"] },
        "3": { name: "Kriegshäuptling", stats: { attack: 2, hp: 4, breakthrough: 1 }, keywords: ["firstStrike"] },
      },
    },
    B: {
      name: "Plünderer",
      stages: {
        "2": { name: "Plünderer", stats: { hp: 1, moveInterval: -1 } },
        "3": {
          name: "Beutekönig",
          stats: { attack: 1, attackInterval: -2 },
          abilities: [{ trigger: "onKill", effects: [{ op: "gainGold", amount: 1, when: "now", to: "treasury" }] }],
        },
      },
    },
  },
};

type RawCard = Record<string, unknown>;

function rawWith(mutate: (cards: RawCard[], config: Record<string, unknown>) => void): ReturnType<typeof rawGameData> {
  const raw = structuredClone(rawGameData());
  mutate((raw.cards as { cards: RawCard[] }).cards, raw.config as Record<string, unknown>);
  return raw;
}

function card(cards: RawCard[], id: string): RawCard {
  const found = cards.find((c) => c.id === id);
  if (!found) throw new Error(`Testkarte fehlt: ${id}`);
  return found;
}

/** Spieldaten mit Beispiel-Ästen am Goblin-Plänkler und eingeschaltetem bzw. ausgeschaltetem Schalter. */
function sampleData(enabled: boolean): GameData {
  return parseGameData(
    rawWith((cards, config) => {
      card(cards, "goblin_skirmisher").evolution = structuredClone(SAMPLE);
      (config.features as Record<string, unknown>).evolution = enabled;
    }),
  );
}

function withEvolutionConfig(config: ConfigData, evolution: Partial<ConfigData["evolution"]>): ConfigData {
  return { ...config, evolution: { ...config.evolution, ...evolution } };
}

const data = loadGameData();
const config = data.config;

describe("V1a Evolution: Schalter und Startwerte (M5, E-2)", () => {
  it("M5: Schalter features.evolution steht in config.json und ist standardmäßig aus", () => {
    expect(config.features.evolution).toBe(false);
    expect(evolutionEnabled(config)).toBe(false);
  });

  it("E-2: Startwerte – Stufe 2 ab 3 XP, Stufe 3 ab 7 XP und ★2", () => {
    expect(config.evolution).toEqual({ stage2Xp: 3, stage3Xp: 7, stage3MinStars: 2 });
  });

  it("M5: Schalter aus – keine Einheit kann sich entwickeln, auch nicht mit Evolutionsdaten", () => {
    const off = sampleData(false);
    expect(canEvolve(off, { kind: "card", sourceId: "goblin_skirmisher" })).toBe(false);
    expect(evolutionData(off, { kind: "card", sourceId: "goblin_skirmisher" })).not.toBeNull();
  });

  it("E-7: Äste in den heutigen Kartendaten sind von Agenten entworfen und als Entwurf markiert (Inhalte seit V2a)", () => {
    const withEvolution = [...data.cards.values()].filter((c) => c.type === "unit" && c.evolution !== undefined);
    expect(withEvolution.length).toBeGreaterThan(0);
    for (const c of withEvolution) expect(c.type === "unit" && c.evolution?.draft, c.id).toBe(true);
  });
});

describe("V1a Evolution: wer sich entwickelt (E-1)", () => {
  const on = sampleData(true);

  it("E-1: Karten-Einheit mit Ästen kann sich bei eingeschaltetem Schalter entwickeln", () => {
    expect(canEvolve(on, { kind: "card", sourceId: "goblin_skirmisher" })).toBe(true);
  });

  it("E-1: Karten-Einheit ohne Äste in den Daten entwickelt sich nicht", () => {
    // Seit V2b hat auch der Söldner Äste; die Testkopie entfernt sie wieder.
    const noBranches = parseGameData(
      rawWith((cards, config) => {
        delete card(cards, "mercenary").evolution;
        (config.features as Record<string, unknown>).evolution = true;
      }),
    );
    expect(canEvolve(noBranches, { kind: "card", sourceId: "mercenary" })).toBe(false);
  });

  it("E-1: Anführer entwickeln sich nicht über dieses System (eigene Stufen, R-16)", () => {
    expect(canEvolve(on, { kind: "leader", sourceId: "goblin_skirmisher" })).toBe(false);
    expect(evolutionData(on, { kind: "leader", sourceId: "goblin_skirmisher" })).toBeNull();
  });

  it("E-1: Tokens entwickeln sich nicht", () => {
    expect(canEvolve(on, { kind: "token", sourceId: "goblin_token" })).toBe(false);
  });

  it("E-1: Tokens mit Evolutionsdaten werden beim Laden abgelehnt", () => {
    const issues = validateGameData(
      rawWith((cards) => {
        card(cards, "goblin_token").evolution = structuredClone(SAMPLE);
      }),
    );
    expect(issues.map((i) => [i.path, i.message])).toEqual([["cards.cards[" + tokenIndex() + "].evolution", "Tokens haben keine Evolution (E-1)"]]);
  });
});

function tokenIndex(): number {
  return (rawGameData().cards as { cards: RawCard[] }).cards.findIndex((c) => c.id === "goblin_token");
}

describe("V1a Evolution: Stufen nach XP und Sternen (E-2)", () => {
  it("E-2: unter 3 XP bleibt die Einheit auf Stufe 1", () => {
    expect(reachedEvolutionStage(config, 0, 1)).toBe(1);
    expect(reachedEvolutionStage(config, 2, 3)).toBe(1);
  });

  it("E-2: ab 3 XP Stufe 2, auch mit ★1", () => {
    expect(reachedEvolutionStage(config, 3, 1)).toBe(2);
    expect(reachedEvolutionStage(config, 6, 2)).toBe(2);
  });

  it("E-2: Stufe 3 ab 7 XP nur mit mindestens ★2", () => {
    expect(reachedEvolutionStage(config, 7, 1)).toBe(2);
    expect(reachedEvolutionStage(config, 20, 1)).toBe(2);
    expect(reachedEvolutionStage(config, 7, 2)).toBe(3);
    expect(reachedEvolutionStage(config, 7, 3)).toBe(3);
  });

  it("E-2: Stufen gehen nicht verloren (bisherige Stufe ist Untergrenze)", () => {
    expect(reachedEvolutionStage(config, 0, 1, 2)).toBe(2);
    expect(reachedEvolutionStage(config, 3, 1, 3)).toBe(3);
  });

  it("E-2: beide Schwellen zugleich erreicht – direkt Stufe 3 (z. B. nach Verschmelzen)", () => {
    expect(reachedEvolutionStage(config, 9, 2, 1)).toBe(3);
  });

  it("E-2 [TUNING]: Schwellen kommen aus config.json", () => {
    const tuned = withEvolutionConfig(config, { stage2Xp: 4, stage3Xp: 9 });
    expect(reachedEvolutionStage(tuned, 3, 2)).toBe(1);
    expect(reachedEvolutionStage(tuned, 4, 2)).toBe(2);
    expect(reachedEvolutionStage(tuned, 8, 2)).toBe(2);
    expect(reachedEvolutionStage(tuned, 9, 2)).toBe(3);
  });
});

describe("V1a Evolution: Datenformat der Äste (E-3)", () => {
  it("E-3: Äste A und B mit Stufe 2 und 3 werden geladen und sind abrufbar", () => {
    const on = sampleData(true);
    const evolution = evolutionData(on, { kind: "card", sourceId: "goblin_skirmisher" });
    expect(evolution?.draft).toBe(true);
    if (!evolution) throw new Error("Äste fehlen");
    expect(evolutionStageData(evolution, "A", 2).name).toBe("Raufbold");
    expect(evolutionStageData(evolution, "A", 3).stats).toEqual({ attack: 2, hp: 4, breakthrough: 1 });
    expect(evolutionStageData(evolution, "B", 3).abilities?.[0]?.trigger).toBe("onKill");
  });

  it("E-3: fehlender Ast B wird abgelehnt", () => {
    const issues = validateGameData(
      rawWith((cards) => {
        const evolution = structuredClone(SAMPLE) as unknown as { branches: Record<string, unknown> };
        delete evolution.branches.B;
        card(cards, "goblin_skirmisher").evolution = evolution;
      }),
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]?.path).toMatch(/evolution\.branches\.B$/);
    expect(issues[0]?.message).toBe("Pflichtfeld fehlt");
  });

  it("E-3: fehlende Stufe 3, fehlender Name, unbekannter Wert, Kommazahl und unbekanntes Schlüsselwort werden abgelehnt", () => {
    const issues = validateGameData(
      rawWith((cards) => {
        const evolution = structuredClone(SAMPLE) as unknown as {
          branches: Record<string, { stages: Record<string, Record<string, unknown>> }>;
        };
        const a = evolution.branches.A;
        const b = evolution.branches.B;
        if (!a || !b) throw new Error("Testaufbau");
        delete a.stages["3"];
        const a2 = a.stages["2"];
        const b2 = b.stages["2"];
        const b3 = b.stages["3"];
        if (!a2 || !b2 || !b3) throw new Error("Testaufbau");
        delete a2.name;
        b2.stats = { speed: 1, attack: 1.5 };
        b3.keywords = ["flying"];
        card(cards, "goblin_skirmisher").evolution = evolution;
      }),
    );
    const paths = issues.map((i) => i.path.replace(/^cards\.cards\[\d+\]\./, "")).sort();
    expect(paths).toEqual([
      "evolution.branches.A.stages.2.name",
      "evolution.branches.A.stages.3",
      "evolution.branches.B.stages.2.stats.attack",
      "evolution.branches.B.stages.2.stats.speed",
      "evolution.branches.B.stages.3.keywords[0]",
    ]);
  });

  it("E-3: negative Zuschläge sind erlaubt (z. B. schnellerer Angriff)", () => {
    const on = sampleData(true);
    const goblin = on.cards.get("goblin_skirmisher") as Extract<CardData, { type: "unit" }>;
    expect(goblin.evolution?.branches.B.stages["3"].stats?.attackInterval).toBe(-2);
  });

  it("M5: fehlender Schalter oder fehlende Evolutions-Schwellen in config.json werden abgelehnt", () => {
    const issues = validateGameData(
      rawWith((_cards, cfg) => {
        delete cfg.features;
        delete (cfg.evolution as Record<string, unknown>).stage3Xp;
      }),
    );
    expect(issues.map((i) => i.path).sort()).toEqual(["config.evolution.stage3Xp", "config.features"]);
  });
});
