import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type PlayerView } from "@game/engine";
import { roundReplay } from "./effectReplay";
import { evolutionChoices, evolutionRoundNote, setEvolution, withClientEvolution } from "./evolutionChoice";
import { GameSession, HUMAN } from "./session";
import { unitBadgeText, unitEvolutionDisplay } from "./unitFigures";
import { loadGameData } from "@game/engine";

/**
 * V3d: Abnahme V3 (E-8) – die Evolution in einer echten Partie gegen die Bots, so wie die Seite sie mit
 * `?evolution=an` spielt (Seed 1, Autopilot für den Menschen bis zur ersten eigenen Astwahl).
 */
const data = withClientEvolution(loadGameData(), true);
const SEED = 1;
const here = dirname(fileURLToPath(import.meta.url));

interface Played {
  session: GameSession;
  /** Runde, in der der Mensch zum ersten Mal einen Ast wählen kann. */
  choiceRound: number;
  /** Sicht nach der Runde davor (mit der Meldung „Evolution bereit“). */
  before: PlayerView;
}

function playToFirstChoice(): Played {
  const session = new GameSession(data, { seed: SEED });
  let before = session.view();
  for (let guard = 0; guard < data.config.maxRounds; guard++) {
    const builder = session.planner();
    if (evolutionChoices(data, builder.startView(), builder.entries()).length > 0) return { session, choiceRound: session.view().round, before };
    before = session.view();
    const result = session.autopilot();
    if (!result.ok || session.status !== "waitingForHuman") break;
  }
  throw new Error("Keine eigene Astwahl in der Partie");
}

describe("V3d: Abnahme V3 – Evolution in einer Partie gegen die Bots (E-8)", () => {
  it("E-8: Bots entwickeln Einheiten vor der ersten eigenen Astwahl; die Wiedergabe zeigt das vor den Kämpfen", () => {
    const { session, choiceRound } = playToFirstChoice();
    const log = session.view().log;
    const evolved = log.filter((e) => e.type === "unit_evolved" && e.round < choiceRound);
    expect(evolved.length).toBeGreaterThan(0);
    const first = evolved[0];
    if (!first) throw new Error("unreachable");
    const replay = roundReplay(data, log, first.round);
    expect(replay.preCombat.some((g) => g.source.kind === "evolution" && g.steps.some((s) => s.kind === "evolve"))).toBe(true);
  });

  it("E-4/E-8: Die Meldung nach der Runde nennt die bereite Evolution; die Planung bietet beide Äste an", () => {
    const { session, choiceRound, before } = playToFirstChoice();
    expect(evolutionRoundNote(data, session.view(), choiceRound - 1)).toMatch(/^Evolution bereit: .+ \(Stufe 2\)/);
    expect(before.round).toBe(choiceRound - 1);
    const builder = session.planner();
    const [choice] = evolutionChoices(data, builder.startView(), builder.entries());
    expect(choice?.options.map((o) => o.branch)).toEqual(["A", "B"]);
    expect(choice?.chosen).toBeNull();
    // Das Schild über der Figur zeigt die bereite Evolution.
    const unit = session.view().units[choice?.unitId ?? -1];
    expect(unit && unitBadgeText({ kind: "card", stars: unit.stars, hp: 1, wounded: false, ...unitEvolutionDisplay(unit) })).toContain("Evo↑");
  });

  it("E-4/E-8: Ast B gewählt und bestätigt – die Einheit steht danach als Stufe 2 Ast B da (Schild „St.2B“)", () => {
    const { session } = playToFirstChoice();
    const builder = session.planner();
    const [choice] = evolutionChoices(data, builder.startView(), builder.entries());
    if (!choice) throw new Error("Keine Astwahl");
    expect(setEvolution(builder, choice.unitId, "B")).toBeNull();
    expect(evolutionChoices(data, builder.startView(), builder.entries())[0]?.chosen).toBe("B");
    expect(session.submitHuman(builder.planning()).ok).toBe(true);
    const view = session.view();
    const evolvedEvent = view.log.find((e) => e.type === "unit_evolved" && e.player === HUMAN && e.unitId === choice.unitId);
    expect(evolvedEvent).toMatchObject({ stage: 2, branch: "B", auto: false, name: choice.options[1]?.formName });
    const unit = view.units[choice.unitId];
    // Die Einheit kann im Kampf gefallen sein (R-10); dann bleibt der Nachweis über das Ereignis.
    if (unit) {
      expect(unitEvolutionDisplay(unit).evolution).toEqual({ stage: 2, branch: "B" });
      expect(unitBadgeText({ kind: "card", stars: unit.stars, hp: 1, wounded: false, ...unitEvolutionDisplay(unit) })).toContain("St.2B");
    }
  });

  it("M5: Die Hilfe der Seite beschreibt Evolution und die aktuelle Wiedergabe (eigener Abschnitt, keine veralteten Effekte)", () => {
    const html = readFileSync(resolve(here, "../index.html"), "utf8");
    const help = /<div id="help-body"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
    expect(help).toContain("<h3>Evolution</h3>");
    for (const term of ["Evo↑", "St.2A", "3 XP", "Ast A", "Figuren-Übersicht", "Evolution bereit"]) expect(help).toContain(term);
    // Seit G4 gibt es keine goldenen Strahlen und kein Ausblenden besiegter Figuren mehr.
    expect(help).not.toMatch(/blitzen golden|blenden aus|Strahl zu/);
  });
});
