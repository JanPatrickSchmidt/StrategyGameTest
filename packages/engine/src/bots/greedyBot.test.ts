import { describe, expect, it } from "vitest";
import type { Planning, PlanningAction } from "../actions";
import { loadGameData } from "../data";
import { frontArenaSize, neighbors } from "../hex";
import { advance, submitPlanning } from "../round";
import { createGame, defaultLeaders } from "../setup";
import { getPlayer, PLAYER_INDICES, type CardInstanceId, type GameState, type PlayerIndex, type Unit, type UnitId, type UnitLocation } from "../state";
import { unitArenaHex } from "../targets";
import { withLeaderBranchAmounts } from "../testData";
import type { Bot } from "./bot";
import { GreedyBot } from "./greedyBot";
import { RandomBot } from "./randomBot";
import { playBotGame } from "./runner";

const data = loadGameData();
const config = data.config;

const front = (zone: "left" | "right", col: number, row: number): UnitLocation => ({ zone, cell: { col, row } });

/** Partie in der Planung der ersten Runde: alle Anführer in der Reserve, alle Hände leer. */
function emptyBoard(seed = 31): GameState {
  const state = createGame(data, defaultLeaders(data), seed);
  advance(state, data);
  for (const p of PLAYER_INDICES) {
    const player = getPlayer(state, p);
    (state.units[player.leader.unitId] as Unit).location = { zone: "reserve", slot: 0 };
    player.discard.push(...player.hand);
    player.hand = [];
    player.roundGold = 0;
    player.treasury = 0;
  }
  return state;
}

function placeUnit(state: GameState, player: PlayerIndex, location: UnitLocation, sourceId: string): UnitId {
  const id = state.nextUnitId++;
  const instance = state.nextCardInstanceId++;
  state.cards[instance] = { id: instance, cardId: sourceId, owner: player };
  state.units[id] = { id, owner: player, kind: "card", sourceId, cardInstanceIds: [instance], stars: 1, xp: 0, wounded: false, restedInReserve: false, location };
  return id;
}

function giveCard(state: GameState, player: PlayerIndex, cardId: string): CardInstanceId {
  const id = state.nextCardInstanceId++;
  state.cards[id] = { id, cardId, owner: player };
  getPlayer(state, player).hand.push(id);
  return id;
}

function actionsOf<T extends PlanningAction["type"]>(planning: Planning, type: T): Extract<PlanningAction, { type: T }>[] {
  return [...planning.play, ...planning.buy, ...planning.position].filter((a): a is Extract<PlanningAction, { type: T }> => a.type === type);
}

function greedyBots(seed: number): GreedyBot[] {
  return PLAYER_INDICES.map((p) => new GreedyBot(seed * 4 + p + 1));
}

describe("GreedyBot: Heuristik (E14b)", () => {
  it("R-3.2: stellt Nahkämpfer vorne (Zeile 2, grenzt an den Gegner) und Fernkämpfer hinten (Zeile 0) auf", () => {
    const state = emptyBoard();
    const recruit = giveCard(state, 0, "recruit");
    const apprentice = giveCard(state, 0, "apprentice");
    getPlayer(state, 0).treasury = 10;
    const planning = new GreedyBot(1).plan(state, data, 0);
    const plays = actionsOf(planning, "playUnit");
    const rowOf = (card: CardInstanceId): number | undefined => {
      const to = plays.find((a) => a.cardInstanceId === card)?.to;
      return to && (to.zone === "left" || to.zone === "right") ? to.cell.row : undefined;
    };
    expect(rowOf(recruit)).toBe(2);
    expect(rowOf(apprentice)).toBe(0);
  });

  it("R-3.6: füllt das Brett mit den stärksten Einheiten der Hand, bis die Kapazität erreicht ist", () => {
    const state = emptyBoard();
    for (let i = 0; i < config.boardCapacity; i++) placeUnit(state, 0, front(i % 2 === 0 ? "left" : "right", i, 0), "squire");
    getPlayer(state, 0).treasury = 20;
    const veteran = giveCard(state, 0, "shieldwall_veteran");
    const planning = new GreedyBot(1).plan(state, data, 0);
    // Brett voll: die Karte bleibt auf der Hand (keine gleiche Karte zum Verschmelzen, also keine Reserve).
    expect(actionsOf(planning, "playUnit").some((a) => a.cardInstanceId === veteran)).toBe(false);

    const open = emptyBoard();
    getPlayer(open, 0).treasury = 4;
    const strong = giveCard(open, 0, "shieldwall_veteran");
    const weak = giveCard(open, 0, "recruit");
    const plays = actionsOf(new GreedyBot(1).plan(open, data, 0), "playUnit").map((a) => a.cardInstanceId);
    expect(plays).toEqual([strong, weak]);
  });

  it("R-14.2: Feuerball auf das Feld mit den meisten Gegnern (Nachbarfelder zählen mit)", () => {
    const state = emptyBoard();
    // Rechter Nachbar von Spieler 0 ist Spieler 1; seine linke Zone steht Spieler 0s rechter Zone gegenüber (R-2.3).
    const middle = placeUnit(state, 1, front("left", 2, 2), "recruit");
    placeUnit(state, 1, front("left", 1, 2), "recruit");
    placeUnit(state, 1, front("left", 3, 2), "recruit");
    placeUnit(state, 3, front("right", 0, 0), "recruit");
    const fireball = giveCard(state, 0, "fireball");
    getPlayer(state, 0).treasury = 10;
    const spells = actionsOf(new GreedyBot(1).plan(state, data, 0), "setSpell");
    const expected = unitArenaHex(config, state.units[middle] as Unit);
    expect(spells).toEqual([{ type: "setSpell", cardInstanceId: fireball, slot: "pre", target: { kind: "hex", arena: "right", cell: expected?.cell } }]);
  });

  it("R-14.2: ohne Gegner auf dem Brett bleibt ein Schadenszauber auf der Hand", () => {
    const state = emptyBoard();
    giveCard(state, 0, "fireball");
    getPlayer(state, 0).treasury = 10;
    expect(actionsOf(new GreedyBot(1).plan(state, data, 0), "setSpell")).toEqual([]);
  });

  it("R-14.2: Schutzrune auf die stärkste eigene Einheit", () => {
    const state = emptyBoard();
    placeUnit(state, 0, front("left", 0, 2), "recruit");
    const veteran = placeUnit(state, 0, front("right", 3, 1), "shieldwall_veteran");
    const rune = giveCard(state, 0, "rune_shield");
    getPlayer(state, 0).treasury = 10;
    const spells = actionsOf(new GreedyBot(1).plan(state, data, 0), "setSpell");
    const at = unitArenaHex(config, state.units[veteran] as Unit);
    expect(spells).toEqual([{ type: "setSpell", cardInstanceId: rune, slot: "pre", target: { kind: "hex", arena: at?.arena, cell: at?.cell } }]);
  });

  it("R-10.4: besetzt die Mitte, wenn das Brett stark genug ist", () => {
    const state = emptyBoard();
    for (const [zone, col] of [["left", 1], ["left", 2], ["right", 1], ["right", 2]] as const) placeUnit(state, 0, front(zone, col, 2), "recruit");
    const moves = actionsOf(new GreedyBot(1).plan(state, data, 0), "moveUnit");
    expect(moves.filter((m) => m.to.zone === "center")).toHaveLength(1);
  });

  it("R-10.4: lässt die Mitte frei, wenn eine Front schwächer ist als der Gegner", () => {
    const state = emptyBoard();
    for (const [zone, col] of [["left", 1], ["left", 2], ["right", 1], ["right", 2]] as const) placeUnit(state, 0, front(zone, col, 2), "recruit");
    for (const col of [0, 1, 2]) placeUnit(state, 1, front("left", col, 2), "shieldwall_veteran");
    const moves = actionsOf(new GreedyBot(1).plan(state, data, 0), "moveUnit");
    expect(moves.filter((m) => m.to.zone === "center")).toEqual([]);
  });

  it("R-11.2: kauft die teuerste bezahlbare Karte", () => {
    const state = emptyBoard();
    getPlayer(state, 0).treasury = 5;
    const buys = actionsOf(new GreedyBot(1).plan(state, data, 0), "buy");
    const p = getPlayer(state, 0);
    const affordable = [...Object.keys(state.supply), ...Object.keys(p.classPool)]
      .map((id) => data.cards.get(id))
      .filter((c) => c !== undefined && c.type !== "curse" && c.buyable !== false && c.cost <= 5)
      .map((c) => c?.cost ?? 0);
    expect(buys).toHaveLength(1);
    expect(data.cards.get(buys[0]?.cardId ?? "")?.cost).toBe(Math.max(...affordable));
  });

  /** Teuerste bezahlbare Einheiten, die bei 5 Gold gleichauf liegen (gleiche Kosten, gleiche Art). */
  function tiedTopUnits(state: GameState, gold: number): string[] {
    const p = getPlayer(state, 0);
    const units = [...new Set([...Object.keys(state.supply), ...Object.keys(p.classPool)])]
      .map((id) => data.cards.get(id))
      .filter((c) => c !== undefined && c.type === "unit" && c.buyable !== false && c.cost <= gold);
    const top = Math.max(...units.map((c) => c?.cost ?? 0));
    return units.filter((c) => c?.cost === top).map((c) => c?.id ?? "");
  }

  it("B2a1, R-11.2: löst Gleichstand beim Kauf über den Bot-Seed auf, nicht nach Alphabet", () => {
    const state = emptyBoard();
    getPlayer(state, 0).treasury = 5;
    const tied = tiedTopUnits(state, 5);
    expect(tied.length).toBeGreaterThan(1);
    const bought = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const buys = actionsOf(new GreedyBot(seed).plan(structuredClone(state), data, 0), "buy");
      expect(buys).toHaveLength(1);
      const id = buys[0]?.cardId ?? "";
      expect(tied).toContain(id);
      bought.add(id);
    }
    // Verschiedene Seeds wählen verschiedene gleichwertige Karten, nicht immer die alphabetisch erste.
    expect(bought.size).toBeGreaterThan(1);
  });

  it("B2a1: Kauf bei Gleichstand ist mit gleichem Seed reproduzierbar", () => {
    const state = emptyBoard();
    getPlayer(state, 0).treasury = 5;
    const first = actionsOf(new GreedyBot(7).plan(structuredClone(state), data, 0), "buy");
    const second = actionsOf(new GreedyBot(7).plan(structuredClone(state), data, 0), "buy");
    expect(second).toEqual(first);
  });

  /** Anführer von Spieler 0 auf ein Feld setzen (Leben 30, keine Hand, kein Gold: der Bot macht nur Positionszüge). */
  function leaderAt(state: GameState, location: UnitLocation): UnitId {
    const id = getPlayer(state, 0).leader.unitId;
    (state.units[id] as Unit).location = location;
    return id;
  }

  function leaderMoves(state: GameState, leaderId: UnitId): UnitLocation[] {
    return actionsOf(new GreedyBot(1).plan(state, data, 0), "moveUnit")
      .filter((a) => a.unitId === leaderId)
      .map((a) => a.to);
  }

  it("B2a2, R-7.2: der Anführer wechselt in die Front mit dem größten Rückstand", () => {
    const state = emptyBoard();
    const leader = leaderAt(state, front("left", 2, 1));
    // Spieler 1 (rechter Nachbar) steht mit seiner linken Zone Spieler 0s rechter Front gegenüber (R-2.3).
    placeUnit(state, 1, front("left", 2, 2), "shieldwall_veteran");
    placeUnit(state, 1, front("left", 1, 2), "recruit");
    const moves = leaderMoves(state, leader);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.zone).toBe("right");
  });

  it("B2a2: der Anführer bleibt, wenn seine Front ohne ihn den größten Rückstand hätte", () => {
    const state = emptyBoard();
    const leader = leaderAt(state, front("left", 2, 1));
    // Spieler 3 (linker Nachbar) steht mit seiner rechten Zone Spieler 0s linker Front gegenüber.
    placeUnit(state, 3, front("right", 2, 0), "shieldwall_veteran");
    placeUnit(state, 1, front("left", 2, 2), "recruit");
    expect(leaderMoves(state, leader)).toEqual([]);
  });

  it("B2a2, R-10.4: ohne Rückstand an beiden Fronten geht der Anführer in die Mitte", () => {
    const state = emptyBoard();
    const leader = leaderAt(state, front("left", 2, 1));
    placeUnit(state, 0, front("left", 1, 2), "shieldwall_veteran");
    placeUnit(state, 0, front("right", 1, 2), "shieldwall_veteran");
    placeUnit(state, 1, front("left", 2, 2), "recruit");
    placeUnit(state, 3, front("right", 2, 0), "recruit");
    const moves = leaderMoves(state, leader);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.zone).toBe("center");
  });

  it("B2a2, R-7.2: aus der Mitte kehrt der Anführer an eine Front mit Rückstand zurück", () => {
    const state = emptyBoard();
    const leader = leaderAt(state, { zone: "center", position: 2 });
    placeUnit(state, 3, front("right", 2, 0), "shieldwall_veteran");
    const moves = leaderMoves(state, leader);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.zone).toBe("left");
  });

  it("B2a2, R-9.1: ein verwundeter Anführer wird nicht umgestellt", () => {
    const state = emptyBoard();
    const leader = leaderAt(state, front("left", 2, 1));
    (state.units[leader] as Unit).wounded = true;
    placeUnit(state, 1, front("left", 2, 2), "shieldwall_veteran");
    expect(leaderMoves(state, leader)).toEqual([]);
  });

  // Spieler 2 ist Vex; sein rechter Nachbar ist Spieler 3, dessen linke Zone in Spieler 2s rechter Frontarena liegt
  // (Spieler 2: Zeilen 0–2, Spieler 3: Zeilen 3–5, R-3.2).
  function shadowMoves(state: GameState): { unitId: UnitId; to: { arena: string; cell: { col: number; row: number } } }[] {
    const abilities = actionsOf(new GreedyBot(1).plan(state, data, 2), "setLeaderAbility");
    expect(abilities).toHaveLength(1);
    const target = abilities[0]?.target;
    if (target?.kind !== "moveUnits") throw new Error("kein Schattenschritt");
    return target.moves;
  }

  const isNeighbor = (a: { col: number; row: number }, b: { col: number; row: number }): boolean =>
    neighbors(a, frontArenaSize(config.arenas.frontZone)).some((n) => n.col === b.col && n.row === b.row);

  it("B2a3, R-16.6: Schattenschritt setzt einen Nahkämpfer hinter einen angreifbaren Gegner, am liebsten neben einen Fernkämpfer", () => {
    const state = emptyBoard();
    const recruit = placeUnit(state, 2, front("right", 2, 2), "recruit");
    const enemyRecruit = placeUnit(state, 3, front("left", 2, 2), "recruit");
    const enemyApprentice = placeUnit(state, 3, front("left", 2, 0), "apprentice");
    const moves = shadowMoves(state);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.unitId).toBe(recruit);
    const to = moves[0]?.to;
    expect(to?.arena).toBe("right");
    const front1 = unitArenaHex(config, state.units[enemyRecruit] as Unit);
    const back = unitArenaHex(config, state.units[enemyApprentice] as Unit);
    if (!to || !front1 || !back) throw new Error("Feld fehlt");
    // Hinter dem vorderen Gegner (weiter weg von der eigenen Hälfte) und neben dem Fernkämpfer.
    expect(to.cell.row).toBeGreaterThan(front1.cell.row);
    expect(isNeighbor(to.cell, front1.cell)).toBe(true);
    expect(isNeighbor(to.cell, back.cell)).toBe(true);
  });

  it("B2a3, R-9.4: Schattenschritt bewegt lieber einen Nicht-Schurken, weil Schurken ohnehin springen", () => {
    const state = emptyBoard();
    placeUnit(state, 2, front("right", 1, 2), "master_thief");
    const recruit = placeUnit(state, 2, front("right", 2, 2), "recruit");
    placeUnit(state, 3, front("left", 2, 2), "recruit");
    const moves = shadowMoves(state);
    expect(moves.map((m) => m.unitId)).toEqual([recruit]);
  });

  it("B2a3, R-16.6, F23: beim Ast „Doppelt“ gehen zwei Einheiten auf verschiedene Felder neben Gegnern", () => {
    const state = emptyBoard();
    getPlayer(state, 2).leader.level = 2;
    getPlayer(state, 2).leader.branchId = "double";
    const a = placeUnit(state, 2, front("right", 2, 2), "recruit");
    const b = placeUnit(state, 2, front("right", 1, 2), "squire");
    placeUnit(state, 2, front("right", 3, 2), "squire");
    const enemies = [placeUnit(state, 3, front("left", 2, 2), "recruit"), placeUnit(state, 3, front("left", 1, 1), "apprentice")];
    const moves = shadowMoves(state);
    expect(moves).toHaveLength(2);
    expect(moves[0]?.unitId).toBe(a);
    expect([a, b]).toContain(moves[1]?.unitId);
    expect(moves[0]?.to).not.toEqual(moves[1]?.to);
    const enemyCells = enemies.map((e) => unitArenaHex(config, state.units[e] as Unit)?.cell);
    for (const m of moves) {
      expect(m.to.arena).toBe("right");
      expect(m.to.cell.row).toBeGreaterThanOrEqual(config.arenas.frontZone.rows);
      expect(enemyCells.some((c) => c !== undefined && isNeighbor(m.to.cell, c))).toBe(true);
    }
  });

  it("B2a3, R-10.2: ohne Gegner in der Arena geht die Einheit auf die hinterste gegnerische Reihe", () => {
    const state = emptyBoard();
    placeUnit(state, 2, front("right", 2, 2), "recruit");
    const moves = shadowMoves(state);
    expect(moves).toHaveLength(1);
    expect(moves[0]?.to).toEqual({ arena: "right", cell: { col: 2, row: 2 * config.arenas.frontZone.rows - 1 } });
  });

  it("B2a3, R-16.6: der Schattenschritt wird aufgelöst und die Einheit kämpft vom Zielfeld aus", () => {
    const state = emptyBoard();
    const recruit = placeUnit(state, 2, front("right", 2, 2), "recruit");
    placeUnit(state, 3, front("left", 2, 2), "recruit");
    placeUnit(state, 3, front("left", 2, 0), "apprentice");
    const moves = shadowMoves(structuredClone(state));
    for (const p of PLAYER_INDICES) submitPlanning(state, p, new GreedyBot(1).plan(state, data, p));
    advance(state, data);
    expect(moves[0]?.unitId).toBe(recruit);
    expect(state.log.some((e) => e.type === "leader_ability_move_blocked" && e.player === 2)).toBe(false);
    const stepped = state.log.filter((e) => e.type === "unit_shadow_stepped" && e.player === 2);
    expect(stepped).toHaveLength(1);
    expect(stepped[0]).toMatchObject({ unitId: recruit, to: moves[0]?.to });
  });

  it("R-7.4, R-14.2: Ilyras Blitzschlag zielt auf ein Feld mit einem Gegner", () => {
    const state = emptyBoard();
    // Spieler 1 (Ilyra): rechter Nachbar ist Spieler 2.
    const enemy = placeUnit(state, 2, front("left", 2, 2), "recruit");
    const planning = new GreedyBot(1).plan(state, data, 1);
    const at = unitArenaHex(config, state.units[enemy] as Unit);
    expect(actionsOf(planning, "setLeaderAbility")).toEqual([{ type: "setLeaderAbility", target: { kind: "hex", arena: "right", cell: at?.cell } }]);
  });

  it("B2b2b1, R-7.7: Brann wählt „Standhaft“ gegen kleine Gegner, „Wucht“ mit zähen Einheiten in einer Zone gegen zähe Gegner, „Weite“ dasselbe über drei Zonen verteilt", () => {
    // Astwerte festgehalten (Stand B2b1), damit der Test nicht vom Balancing abhängt.
    const testData = withLeaderBranchAmounts(
      withLeaderBranchAmounts(withLeaderBranchAmounts(data, "brann", "steadfast", { "2": [1, 2], "3": [2, 3], "4": [2, 5] }), "brann", "might", {
        "2": [4],
        "3": [5],
        "4": [6],
      }),
      "brann",
      "reach",
      { "2": [2], "3": [3], "4": [3] },
    );
    const choice = (state: GameState): string | undefined => actionsOf(new GreedyBot(1).plan(state, testData, 0), "chooseBranch")[0]?.branchId;

    // Rekruten (2/2) gegen Rekruten: mehr als 2 Angriff tötet nicht schneller, Leben schon.
    const small = emptyBoard();
    getPlayer(small, 0).leader.level = 2;
    for (const col of [1, 2, 3]) placeUnit(small, 0, front("left", col, 2), "recruit");
    placeUnit(small, 1, front("right", 2, 2), "recruit");
    expect(choice(small)).toBe("steadfast");

    // Schildwall-Veteranen (1/6) gegen einen Ahnenpfahl (10 Leben): jeder Angriffspunkt zählt voll.
    const tough = emptyBoard();
    getPlayer(tough, 0).leader.level = 2;
    for (const col of [1, 2, 3]) placeUnit(tough, 0, front("left", col, 2), "shieldwall_veteran");
    placeUnit(tough, 1, front("right", 2, 2), "ancestor_pole");
    expect(choice(tough)).toBe("might");

    const spread = emptyBoard();
    getPlayer(spread, 0).leader.level = 2;
    placeUnit(spread, 0, front("left", 2, 2), "shieldwall_veteran");
    placeUnit(spread, 0, front("right", 2, 2), "shieldwall_veteran");
    placeUnit(spread, 0, { zone: "center", position: 1 }, "shieldwall_veteran");
    placeUnit(spread, 1, front("right", 2, 2), "ancestor_pole");
    expect(choice(spread)).toBe("reach");
  });

  it("B2b2b1, R-7.7, R-8.1: Ilyra rechnet damit, dass Gegner sich bis zum Aufdecken bewegen – „Sturm“ gegen verstreute Gegner, „Wucht“ nur gegen einen sehr zähen", () => {
    const testData = withLeaderBranchAmounts(
      withLeaderBranchAmounts(withLeaderBranchAmounts(data, "ilyra", "chain", { "2": [4], "3": [5], "4": [6] }), "ilyra", "storm", {
        "2": [3],
        "3": [4],
        "4": [5],
      }),
      "ilyra",
      "might",
      { "2": [8], "3": [10], "4": [14] },
    );
    const choice = (state: GameState): string | undefined => actionsOf(new GreedyBot(1).plan(state, testData, 1), "chooseBranch")[0]?.branchId;
    // Drei verstreute Rekruten: früher „Kette“ (drei Einzelfelder), jetzt trifft die Fläche verlässlicher.
    const spread = emptyBoard();
    getPlayer(spread, 1).leader.level = 2;
    for (const col of [0, 2, 4]) placeUnit(spread, 2, front("left", col, 2), "recruit");
    expect(choice(spread)).toBe("storm");

    // Ein einzelner Rekrut: ebenfalls die Fläche.
    const single = emptyBoard();
    getPlayer(single, 1).leader.level = 2;
    placeUnit(single, 2, front("left", 2, 2), "recruit");
    expect(choice(single)).toBe("storm");

    // Ein ★3-Ahnenpfahl (32 Leben) nimmt den vollen Schaden von „Wucht“ samt Verwunden.
    const tank = emptyBoard();
    getPlayer(tank, 1).leader.level = 2;
    const pole = placeUnit(tank, 2, front("left", 2, 2), "ancestor_pole");
    (tank.units[pole] as Unit).stars = 3;
    expect(choice(tank)).toBe("might");
  });

  it("B2b2, R-7.7: erzwungener Ast – GreedyBot wählt den erzwungenen Ast seines Anführers, andere Anführer wählen wie bisher", () => {
    const testData = withLeaderBranchAmounts(data, "brann", "steadfast", { "2": [2, 4], "3": [3, 6], "4": [3, 10] });
    const concentrated = emptyBoard();
    getPlayer(concentrated, 0).leader.level = 2;
    for (const col of [1, 2, 3]) placeUnit(concentrated, 0, front("left", col, 2), "recruit");
    // Mit Vorgabe jeder der drei Äste, unabhängig von der Bewertung.
    for (const branchId of ["reach", "might", "steadfast"]) {
      for (const seed of [1, 2, 3]) {
        const bot = new GreedyBot(seed, { forcedBranches: { brann: branchId } });
        expect(actionsOf(bot.plan(concentrated, testData, 0), "chooseBranch")).toEqual([{ type: "chooseBranch", branchId }]);
      }
    }
    // Eine Vorgabe für Brann ändert Ilyras Wahl nicht (beide haben einen Ast „might“).
    const spread = emptyBoard();
    getPlayer(spread, 1).leader.level = 2;
    for (const col of [0, 2, 4]) placeUnit(spread, 2, front("left", col, 2), "recruit");
    const forcedBrann = new GreedyBot(1, { forcedBranches: { brann: "might" } });
    const unforced = actionsOf(new GreedyBot(1).plan(spread, data, 1), "chooseBranch");
    expect(unforced).toHaveLength(1);
    expect(actionsOf(forcedBrann.plan(spread, data, 1), "chooseBranch")).toEqual(unforced);
    // Gleicher Seed + gleiche Vorgabe = gleiche Planung.
    const a = new GreedyBot(7, { forcedBranches: { brann: "reach" } }).plan(concentrated, testData, 0);
    const b = new GreedyBot(7, { forcedBranches: { brann: "reach" } }).plan(concentrated, testData, 0);
    expect(a).toEqual(b);
  });

  it("B2a4, R-7.7, R-16.6: Vex wählt „Doppelt“ mit drei bewegbaren Einheiten und „Hinterhalt“ mit einer", () => {
    const many = emptyBoard();
    getPlayer(many, 2).leader.level = 2;
    for (const col of [1, 2, 3]) placeUnit(many, 2, front("right", col, 2), "recruit");
    placeUnit(many, 3, front("left", 2, 2), "recruit");
    expect(actionsOf(new GreedyBot(1).plan(many, data, 2), "chooseBranch")).toEqual([{ type: "chooseBranch", branchId: "double" }]);

    const one = emptyBoard();
    getPlayer(one, 2).leader.level = 2;
    placeUnit(one, 2, front("right", 2, 2), "recruit");
    placeUnit(one, 3, front("left", 2, 2), "recruit");
    expect(actionsOf(new GreedyBot(1).plan(one, data, 2), "chooseBranch")).toEqual([{ type: "chooseBranch", branchId: "ambush" }]);
  });

  it("B2a4, R-7.7: Morgra wählt ohne Resonanz-Aussicht „Schar“", () => {
    const state = emptyBoard();
    getPlayer(state, 3).leader.level = 2;
    placeUnit(state, 3, front("left", 2, 2), "recruit");
    expect(actionsOf(new GreedyBot(1).plan(state, data, 3), "chooseBranch")).toEqual([{ type: "chooseBranch", branchId: "horde" }]);
  });

  it("B2a4, R-1.8: bei Gleichstand entscheidet der Bot-Seed – reproduzierbar, aber nicht immer der erste Ast", () => {
    // Vex ohne Einheiten: alle Äste sind gleich viel wert.
    const state = emptyBoard();
    getPlayer(state, 2).leader.level = 2;
    const chosen = (seed: number): string | undefined => actionsOf(new GreedyBot(seed).plan(state, data, 2), "chooseBranch")[0]?.branchId;
    const seen = new Set<string | undefined>();
    for (let seed = 1; seed <= 20; seed++) {
      expect(chosen(seed)).toBe(chosen(seed));
      seen.add(chosen(seed));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect([...seen].every((b) => ["double", "ambush", "loot"].includes(b ?? ""))).toBe(true);
  });

  it("B2a4, R-7.7: keine Astwahl auf Stufe 1 oder wenn der Ast schon gewählt ist", () => {
    const state = emptyBoard();
    expect(actionsOf(new GreedyBot(1).plan(state, data, 0), "chooseBranch")).toEqual([]);
    getPlayer(state, 0).leader.level = 2;
    getPlayer(state, 0).leader.branchId = "might";
    expect(actionsOf(new GreedyBot(1).plan(state, data, 0), "chooseBranch")).toEqual([]);
  });

  it("R-8.1: der Entwurf verändert den Originalzustand nicht", () => {
    const state = createGame(data, undefined, 3);
    advance(state, data);
    const before = JSON.stringify(state);
    new GreedyBot(9).plan(state, data, 0);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("GreedyBot: ganze Partien (E14b, Abnahme E14)", () => {
  it("E14: vier GreedyBots spielen vollständige Partien bis zum Spielende ohne abgelehnte Aktionen (R-13)", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const state = playBotGame(data, { seed, bots: greedyBots(seed) });
      expect(state.phase).toBe("gameOver");
      expect(state.result).not.toBeNull();
      expect(state.round).toBeLessThanOrEqual(config.maxRounds);
      expect(state.log.filter((e) => e.type === "action_rejected" || e.type === "submission_rejected")).toEqual([]);
    }
  });

  it("E14: gemischte Tische (GreedyBot und RandomBot) spielen vollständige Partien ohne abgelehnte Aktionen", () => {
    for (const seed of [1, 2, 3, 4]) {
      const bots: Bot[] = PLAYER_INDICES.map((p) => ((p + seed) % 2 === 0 ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));
      const state = playBotGame(data, { seed, bots });
      expect(state.phase).toBe("gameOver");
      expect(state.log.filter((e) => e.type === "action_rejected" || e.type === "submission_rejected")).toEqual([]);
    }
  });

  it("E14: GreedyBot nutzt Einheiten, Käufe, Zauber, Mitte und Anführer-Fähigkeit", () => {
    const types = new Set<string>();
    let center = false;
    for (const seed of [1, 2, 3]) {
      const state = playBotGame(data, { seed, bots: greedyBots(seed) });
      for (const e of state.log) {
        types.add(e.type);
        if (e.type === "center_held") center = true;
      }
    }
    for (const t of ["unit_played", "purchase_paid", "spell_resolved", "leader_ability_resolved"]) expect(types).toContain(t);
    expect(center).toBe(true);
  });

  it("B2a4, R-7.7: in ganzen Partien wählen GreedyBots ihren Ast selbst (keine automatische Wahl)", () => {
    let own = 0;
    for (const seed of [1, 2, 3, 4]) {
      const state = playBotGame(data, { seed, bots: greedyBots(seed) });
      for (const e of state.log) {
        if (e.type !== "branch_chosen") continue;
        expect(e.auto).toBe(false);
        own += 1;
      }
    }
    expect(own).toBeGreaterThan(0);
  });

  it("E14: ein GreedyBot gewinnt gegen drei RandomBots klar häufiger als ein Viertel der Partien", () => {
    const games = 40;
    let wins = 0;
    for (let seed = 1; seed <= games; seed++) {
      const greedy = (seed % 4) as PlayerIndex;
      const bots: Bot[] = PLAYER_INDICES.map((p) => (p === greedy ? new GreedyBot(seed * 10 + p) : new RandomBot(seed * 10 + p)));
      const state = playBotGame(data, { seed, bots });
      const winners = state.result?.winners ?? [];
      if (winners.includes(greedy)) wins += 1 / winners.length;
    }
    expect(wins / games).toBeGreaterThanOrEqual(0.4);
  });

  it("R-1.8: gleicher Seed und gleiche Bot-Seeds ergeben dasselbe Ereignisprotokoll", () => {
    const a = playBotGame(data, { seed: 7, bots: greedyBots(7) });
    const b = playBotGame(data, { seed: 7, bots: greedyBots(7) });
    expect(JSON.stringify(a.log)).toBe(JSON.stringify(b.log));
  });

  it("R-5: die Planung eines GreedyBots wird beim Einreichen angenommen", () => {
    const state = createGame(data, undefined, 12);
    advance(state, data);
    for (const p of PLAYER_INDICES) expect(submitPlanning(state, p, new GreedyBot(p).plan(state, data, p))).toEqual({ ok: true });
  });
});
