import { describe, expect, it } from "vitest";
import { type GameData, type GameState, loadGameData, type PlayerIndex, type Unit, type UnitId } from "@game/engine";
import {
  choiceHint,
  choiceTitle,
  evolutionChoices,
  evolutionFromQuery,
  formLabel,
  formLines,
  planningBoardView,
  setEvolution,
  withClientEvolution,
} from "./evolutionChoice";
import { describeAction, PlanBuilder } from "./planner";
import { GameSession, HUMAN } from "./session";
import { unitBadgeText, unitDisplayHp, unitEvolutionDisplay } from "./unitFigures";

const base = loadGameData();
const ON = withClientEvolution(base, true);

/** Legt eine eigene Karten-Einheit in die Reserve (Testaufbau wie in `evolutionRound.test.ts`). */
function placeUnit(state: GameState, player: PlayerIndex, extra: Partial<Unit> = {}): UnitId {
  const id = state.nextUnitId++;
  const cardId = extra.sourceId ?? "recruit";
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId, owner: player };
  const used = new Set(Object.values(state.units).flatMap((u) => (u.owner === player && u.location.zone === "reserve" ? [u.location.slot] : [])));
  let slot = 0;
  while (used.has(slot)) slot++;
  state.units[id] = {
    id,
    owner: player,
    kind: "card",
    sourceId: cardId,
    cardInstanceIds: [instance],
    stars: 1,
    xp: 0,
    wounded: false,
    restedInReserve: false,
    location: { zone: "reserve", slot },
    ...extra,
  };
  return id;
}

/** Planung des Menschen in Runde 1 mit einem Rekruten, dessen Evolution bereit ist. */
function setup(data: GameData = ON, extra: Partial<Unit> = {}): { builder: PlanBuilder; unitId: UnitId; state: GameState } {
  const session = new GameSession(data, { seed: 5 });
  const state = structuredClone(session.state);
  const unitId = placeUnit(state, HUMAN, { xp: 3, evolution: { stage: 1, branch: null, ready: 2 }, ...extra });
  return { builder: new PlanBuilder(state, data, HUMAN), unitId, state };
}

describe("V3a: Evolution im Client – Schalter und Astwahl", () => {
  it("M5/E-8: Schalter über die Adresse `?evolution=an`, Standard aus; Daten nur im Speicher umgeschaltet", () => {
    expect(evolutionFromQuery("")).toBe(false);
    expect(evolutionFromQuery("?seed=3")).toBe(false);
    expect(evolutionFromQuery("?evolution=aus")).toBe(false);
    expect(evolutionFromQuery("?evolution=an")).toBe(true);
    expect(evolutionFromQuery("?seed=2&evolution=AN")).toBe(true);
    expect(evolutionFromQuery("?evolution=1")).toBe(true);
    expect(base.config.features.evolution).toBe(false);
    expect(ON.config.features.evolution).toBe(true);
    expect(withClientEvolution(base, false)).toBe(base);
    expect(withClientEvolution(ON, true)).toBe(ON);
  });

  it("E-8: Vorschau beider Formen mit Werten bei den aktuellen Sternen, neuen Schlüsselwörtern und Fähigkeiten", () => {
    const { builder, unitId } = setup();
    const choices = evolutionChoices(ON, builder.startView(), builder.entries());
    expect(choices).toHaveLength(1);
    const choice = choices[0]!;
    expect(choice).toMatchObject({ unitId, unitName: "Rekrut", stars: 1, chosen: null });
    expect(choice.current).toMatchObject({ attack: 2, hp: 2 });
    expect(choiceTitle(choice)).toBe("Rekrut ★ kann sich entwickeln");
    const [a, b] = choice.options;
    // Rekrut Ast A Stufe 2: Angriff +1, Leben +1, Erstschlag; Ast B: Leben +2 und Schild zu Kampfbeginn.
    expect(a).toMatchObject({ branch: "A", branchName: "Vorkämpfer", stage: 2, formName: "Vorkämpfer", nextFormName: "Klingenmeister" });
    expect(a!.stats).toMatchObject({ attack: 3, hp: 3 });
    expect(a!.changes).toEqual(["Angriff 2 → 3", "Leben 2 → 3"]);
    expect(a!.keywords).toHaveLength(1);
    expect(a!.abilities).toEqual([]);
    expect(b).toMatchObject({ branch: "B", branchName: "Wachposten", stage: 2, formName: "Wachposten", nextFormName: "Torwächter" });
    expect(b!.stats).toMatchObject({ attack: 2, hp: 4 });
    expect(b!.changes).toEqual(["Leben 2 → 4"]);
    expect(b!.keywords).toEqual([]);
    expect(b!.abilities).toHaveLength(1);
    expect(b!.abilities[0]).toMatch(/Schild/);
    expect(b!.abilities[0]).not.toMatch(/R-\d/);
    expect(formLabel(a!)).toBe("Ast A: Vorkämpfer (Stufe 2)");
    expect(formLines(b!)).toEqual(["Angriff 2 · Leben 4", "Leben 2 → 4", b!.abilities[0], "Später (Stufe 3): Torwächter"]);
    expect(choiceHint(choice)).toBe("Ohne Wahl gilt beim Aufdecken Ast A (Vorkämpfer).");
  });

  it("E-8/E-6: Werte der Vorschau mit Sternfaktor (★2) und direkt Stufe 3, wenn beide Schwellen erreicht sind", () => {
    const { builder } = setup(ON, { stars: 2, xp: 7, evolution: { stage: 1, branch: null, ready: 3 } });
    const choice = evolutionChoices(ON, builder.startView(), builder.entries())[0]!;
    expect(choice.current.attack).toBeGreaterThan(2);
    const a = choice.options[0]!;
    expect(a).toMatchObject({ stage: 3, formName: "Klingenmeister", nextFormName: null });
    expect(a.stats.attack).toBeGreaterThan(choice.current.attack);
    expect(formLines(a).some((l) => l.startsWith("Später"))).toBe(false);
  });

  it("E-4: Ast wählen plant `chooseEvolution` im Schritt Ausspielen; erneute Wahl ersetzt die alte, Vorschau zeigt die Form", () => {
    const { builder, unitId } = setup();
    builder.setStep("buy");
    expect(setEvolution(builder, unitId, "B")).toBeNull();
    expect(builder.step).toBe("play");
    let evolutions = builder.entries().filter((e) => e.action.type === "chooseEvolution");
    expect(evolutions.map((e) => e.action)).toEqual([{ type: "chooseEvolution", unitId, branch: "B" }]);
    expect(builder.preview().units[unitId]?.evolution).toEqual({ stage: 2, branch: "B", ready: null });
    // Die gewählte Einheit bleibt in der Liste, damit man die Wahl ändern kann.
    let choice = evolutionChoices(ON, builder.startView(), builder.entries())[0]!;
    expect(choice).toMatchObject({ unitId, chosen: "B" });
    expect(choiceHint(choice)).toBe("Gewählt: Wachposten. Wirkt ab dieser Runde.");
    expect(setEvolution(builder, unitId, "A")).toBeNull();
    evolutions = builder.entries().filter((e) => e.action.type === "chooseEvolution");
    expect(evolutions.map((e) => e.action)).toEqual([{ type: "chooseEvolution", unitId, branch: "A" }]);
    choice = evolutionChoices(ON, builder.startView(), builder.entries())[0]!;
    expect(choice.chosen).toBe("A");
    expect(builder.planning().play).toEqual([{ type: "chooseEvolution", unitId, branch: "A" }]);
    expect(describeAction(ON, builder.preview(), { type: "chooseEvolution", unitId, branch: "A" })).toBe("Evolution: Rekrut ★ → Ast A");
  });

  it("E-4: Die eingereichte Wahl entwickelt die Einheit in der Engine (Ereignis `unit_evolved`, nicht automatisch)", () => {
    const session = new GameSession(ON, { seed: 5 });
    const state = session.state;
    const unitId = placeUnit(state, HUMAN, { xp: 3, evolution: { stage: 1, branch: null, ready: 2 } });
    const builder = session.planner();
    expect(setEvolution(builder, unitId, "B")).toBeNull();
    const from = state.log.length;
    expect(session.submitHuman(builder.planning()).ok).toBe(true);
    expect(state.units[unitId]?.evolution).toMatchObject({ stage: 2, branch: "B" });
    expect(state.log.slice(from).filter((e) => e.type === "unit_evolved" && e.player === HUMAN)).toMatchObject([
      { type: "unit_evolved", player: HUMAN, unitId, stage: 2, branch: "B", name: "Wachposten", auto: false },
    ]);
  });

  it("E-4: Eine abgelehnte Wahl ändert die Planung nicht (Einheit ohne bereite Evolution)", () => {
    const { state } = setup();
    const other = placeUnit(state, HUMAN);
    const fresh = new PlanBuilder(state, ON, HUMAN);
    expect(setEvolution(fresh, other, "A")).toBe("evolutionNotReady");
    expect(fresh.entries()).toEqual([]);
  });

  it("E-1/M5: Ohne Schalter, ohne bereite Evolution und für fremde Einheiten keine Astwahl", () => {
    const off = setup(base);
    expect(evolutionChoices(base, off.builder.preview(), off.builder.entries())).toEqual([]);
    const session = new GameSession(ON, { seed: 5 });
    const state = structuredClone(session.state);
    placeUnit(state, HUMAN, { xp: 2 });
    placeUnit(state, 1, { xp: 3, evolution: { stage: 1, branch: null, ready: 2 } });
    placeUnit(state, HUMAN, { xp: 3, evolution: { stage: 2, branch: "A", ready: null } });
    const builder = new PlanBuilder(state, ON, HUMAN);
    expect(evolutionChoices(ON, builder.startView(), builder.entries())).toEqual([]);
  });
});

describe("V3e: Brett beim Planen mit offener Astwahl", () => {
  function badge(view: ReturnType<typeof planningBoardView>, unitId: UnitId): string {
    const unit = view.units[unitId]!;
    return unitBadgeText({ kind: "card", stars: unit.stars, hp: unitDisplayHp(ON, view, unit), wounded: false, ...unitEvolutionDisplay(unit) });
  }

  it("E-4/E-8: Ohne Wahl zeigt die eigene Figur „Evo↑“ und die Grundform statt stillschweigend Ast A", () => {
    const { builder, unitId } = setup();
    // Der Entwurf nimmt Ast A vorweg (Regel E-4) …
    expect(builder.preview().units[unitId]?.evolution).toEqual({ stage: 2, branch: "A", ready: null });
    // … das Brett zeigt aber den Zustand vom Beginn der Planung.
    const board = planningBoardView(builder);
    expect(board.units[unitId]?.evolution).toEqual({ stage: 1, branch: null, ready: 2 });
    expect(badge(board, unitId)).toContain("Evo↑");
    expect(badge(board, unitId)).not.toContain("St.2");
    expect(unitDisplayHp(ON, board, board.units[unitId]!)).toBe(unitDisplayHp(ON, builder.startView(), builder.startView().units[unitId]!));
    // Die Vorschau selbst bleibt unverändert (Hand, Gold und Regeln rechnen weiter mit dem Entwurf).
    expect(builder.preview().units[unitId]?.evolution?.branch).toBe("A");
  });

  it("E-4/E-8: Mit gewählter Form zeigt das Brett genau diese Form (Ast B, dann Ast A)", () => {
    const { builder, unitId } = setup();
    expect(setEvolution(builder, unitId, "B")).toBeNull();
    expect(planningBoardView(builder).units[unitId]?.evolution).toEqual({ stage: 2, branch: "B", ready: null });
    expect(badge(planningBoardView(builder), unitId)).toContain("St.2B");
    expect(setEvolution(builder, unitId, "A")).toBeNull();
    expect(badge(planningBoardView(builder), unitId)).toContain("St.2A");
  });
});
