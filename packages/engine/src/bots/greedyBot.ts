/**
 * `GreedyBot` (E14b): einfache Heuristik auf Basis des Planungsentwurfs (`PlanningDraft`). Jede Aktion wird
 * über `draft.attempt` geprüft, abgelehnte Versuche verändern nichts; der Bot baut also keine Regeln nach.
 *
 * - `play`: verwundete Einheiten genesen, Einheiten der Hand (stärkste zuerst) auf das Brett – in die Front mit
 *   dem größten Rückstand, in die Mitte, wenn das Brett stark genug ist –, danach Zauber: Schaden und
 *   Verwunden auf das Feld mit den meisten Gegnern, Schutz auf die stärkste eigene Einheit; danach die Astwahl
 *   nach Wert für die aktuelle Lage (B2a4, Gleichstand über den Bot-Seed); zuletzt der Ast jeder bereiten
 *   Evolution nach `evolutionBranchScore` (V1e, E-4, Gleichstand Ast A, ohne Bot-Seed).
 * - `buy`: die teuerste bezahlbare Karte (bei gleichen Kosten Einheit vor Ressource vor Zauber, solange das Deck
 *   genug Zauber hat, sonst Zauber zuerst; bleibt Gleichstand, entscheidet der Bot-Seed, B2a1), danach nur noch
 *   Karten ab `minExtraBuyCost`.
 * - `position`: gesunde Einheiten aus der Reserve aufs Brett, Verwundete (ohne Gold zum Genesen) in die
 *   Reserve, Anführer in die Front mit dem größten Rückstand oder in die Mitte (B2a2), die Mitte besetzen, wenn
 *   eine Front Überschuss hat, Anführer-Fähigkeit nach Kategorie (Schattenschritt hinter angreifbare Gegner, B2a3).
 *
 * Der Bot nutzt nur öffentliche Informationen und die eigenen Karten (R-18). Zufall nur über den eigenen Seed.
 */
import { PLANNING_SECTIONS, type ActionTarget, type ArenaHex, type ArenaRef, type Planning, type PlanningAction } from "../actions";
import type { CardData, GameData } from "../data";
import { EVOLUTION_BRANCHES, type Effect, type EvolutionBranch, type EvolutionData, type LeaderData, type SpellCard, type UnitCard, type UnitStats } from "../dataTypes";
import { evolutionChoiceOpen, evolutionData, evolutionEnabled, evolutionStageData } from "../evolution";
import { unitBaseStats } from "../fronts";
import { neighbors } from "../hex";
import { branchChoiceOpen, leaderAbilityParams, type LeaderAbilityParams } from "../leader";
import { createRngState, shuffleInPlace, type RngState } from "../rng";
import { PlanningDraft } from "../round";
import { neighborsOf } from "../seating";
import {
  getCard,
  getPlayer,
  type CardInstanceId,
  type FrontZoneName,
  type GameState,
  type PlayerIndex,
  type Unit,
  type UnitId,
  type UnitLocation,
} from "../state";
import { ARENA_REFS, arenaSize, globalHexKey, isArenaHexFree, locationArenaHex, unitArenaHex } from "../targets";
import type { Bot } from "./bot";
import { allArenaHexes, ownCardPool, targetCandidates } from "./candidates";

export interface GreedyBotOptions {
  /** Nach dem ersten Kauf einer Runde werden nur noch Karten mit mindestens diesen Kosten gekauft. */
  minExtraBuyCost?: number;
  /** Lebenspunkte, ab denen der Bot Blutzoll (R-14.6) zahlt. */
  minLifeForBloodToll?: number;
  /** Ziel-Anteil Zauber im Deck: höchstens ein Zauber je so viele Karten; darunter gewinnt ein Zauber bei gleichen Kosten. */
  cardsPerSpell?: number;
  /**
   * B2b2: erzwungene Astwahl (R-7.7) für Messungen, Anführer-Id → Ast-Id (z. B. `{ brann: "reach" }`). Spielt der
   * Bot einen dieser Anführer, wählt er diesen Ast statt des besten nach `branchScore`; nur wenn die Engine den
   * Ast ablehnt, gilt die normale Reihenfolge. Andere Anführer wählen wie bisher.
   */
  forcedBranches?: Readonly<Record<string, string>>;
}

/** Bevorzugte Spalten einer Zeile: Mitte zuerst. */
const COLUMN_ORDER = [2, 1, 3, 0, 4];
/** Bevorzugte Mittelpositionen (R-3.4): Mitte zuerst. */
const CENTER_ORDER = [2, 1, 3, 0, 4];
const FRONT_ZONES: readonly FrontZoneName[] = ["left", "right"];

const TYPE_RANK: Record<CardData["type"], number> = { unit: 0, resource: 1, spell: 2, curse: 3 };

export class GreedyBot implements Bot {
  readonly name = "greedy";
  private readonly rng: RngState;
  private readonly minExtraBuyCost: number;
  private readonly minLifeForBloodToll: number;
  private readonly cardsPerSpell: number;
  private readonly forcedBranches: Readonly<Record<string, string>>;

  constructor(seed: number, options: GreedyBotOptions = {}) {
    this.rng = createRngState(seed);
    this.minExtraBuyCost = options.minExtraBuyCost ?? 3;
    this.minLifeForBloodToll = options.minLifeForBloodToll ?? 15;
    this.cardsPerSpell = options.cardsPerSpell ?? 8;
    this.forcedBranches = { ...(options.forcedBranches ?? {}) };
  }

  plan(state: GameState, data: GameData, player: PlayerIndex): Planning {
    const draft = new PlanningDraft(state, data, player);
    for (const section of PLANNING_SECTIONS) {
      draft.enter(section);
      if (section === "play") this.planPlay(draft, data);
      else if (section === "buy") this.planBuy(draft, data);
      else this.planPosition(draft, data);
    }
    return draft.planning;
  }

  // ---------------------------------------------------------------- play

  private planPlay(draft: PlanningDraft, data: GameData): void {
    for (const u of initialOwnUnits(draft)) {
      if (u.wounded && u.location.zone !== "reserve") draft.attempt({ type: "heal", unitId: u.id });
    }
    const hand = getPlayer(draft.state, draft.player).hand;
    const units = unitCards(draft.state, data, hand).sort((a, b) => cardStrength(b.card) - cardStrength(a.card));
    for (const { id, card } of units) this.playUnitCard(draft, data, id, card);
    const spells = spellCards(draft.state, data, getPlayer(draft.state, draft.player).hand).sort(
      (a, b) => b.card.cost - a.card.cost || a.id - b.id,
    );
    for (const { id, card } of spells) this.setSpell(draft, data, id, card);
    this.chooseBranch(draft, data);
    chooseEvolutions(draft, data);
  }

  /**
   * B2a4: Astwahl (R-7.7) nach dem Ausspielen der Einheiten, damit das neue Brett zählt. Jeder Ast wird mit
   * `branchScore` bewertet (Stufen ab der aktuellen bis 4 zusammen, weil die Wahl bleibt); der beste wird
   * gewählt. Gleichstand entscheidet der Bot-Seed (vorher mischen, dann stabil sortieren). Ein erzwungener Ast
   * (`forcedBranches`, B2b2) kommt nach vorn; gemischt wird trotzdem, damit der Bot-Seed gleich weiterläuft.
   */
  private chooseBranch(draft: PlanningDraft, data: GameData): void {
    const p = getPlayer(draft.state, draft.player);
    if (!branchChoiceOpen(p.leader)) return;
    const leader = data.leaders.get(p.leader.leaderId);
    if (!leader) return;
    const scored = shuffleInPlace(this.rng, [...leader.active.branches])
      .map((b) => ({ id: b.id, score: branchScore(draft, data, leader, b.id) }))
      .sort((a, b) => b.score - a.score);
    const forced = Object.hasOwn(this.forcedBranches, leader.id) ? this.forcedBranches[leader.id] : undefined;
    if (forced !== undefined) scored.sort((a, b) => Number(b.id === forced) - Number(a.id === forced));
    scored.some((b) => draft.attempt({ type: "chooseBranch", branchId: b.id }) === null);
  }

  private playUnitCard(draft: PlanningDraft, data: GameData, cardInstanceId: CardInstanceId, card: UnitCard): void {
    const locations = this.placementOrder(draft, data, card);
    const variants: Omit<Extract<PlanningAction, { type: "playUnit" }>, "to">[] = [{ type: "playUnit", cardInstanceId }];
    const alt = card.altCost;
    if (alt) {
      const life = getPlayer(draft.state, draft.player).life;
      const sacrificeCount = alt.sacrifice ?? 0;
      const bloodOk = (alt.bloodToll ?? 0) === 0 || life >= this.minLifeForBloodToll;
      if (bloodOk && sacrificeCount === 0) variants.push({ type: "playUnit", cardInstanceId, useAltCost: true });
      if (bloodOk && sacrificeCount > 0) {
        const cheap = initialOwnUnits(draft)
          .filter((u) => u.kind === "card" && unitStrength(draft.state, data, u) * 2 < cardStrength(card))
          .sort((a, b) => unitStrength(draft.state, data, a) - unitStrength(draft.state, data, b) || a.id - b.id);
        if (cheap.length >= sacrificeCount) {
          const sacrifice = cheap.slice(0, sacrificeCount).map((u) => u.id);
          variants.push({ type: "playUnit", cardInstanceId, useAltCost: true, sacrifice });
        }
      }
    }
    for (const variant of variants) {
      for (const to of locations) {
        if (draft.attempt({ ...variant, to }) === null) return;
      }
    }
  }

  /**
   * Orte für eine neue Einheit, beste zuerst: Mitte, wenn das Brett stark genug ist, sonst die Front mit dem
   * größten Rückstand; Nahkämpfer vorne (Zeile 2 grenzt an den Gegner, R-3.2), Fernkämpfer hinten. Die Reserve
   * nur, wenn dort oder auf dem Brett schon eine gleiche Karte liegt (Verschmelzen, R-7.8).
   */
  private placementOrder(draft: PlanningDraft, data: GameData, card: UnitCard): UnitLocation[] {
    const fronts = frontBalance(draft, data);
    const zonesByNeed = [...fronts].sort((a, b) => b.enemy - b.own - (a.enemy - a.own) || a.own - b.own).map((f) => f.zone);
    const result: UnitLocation[] = [];
    const center = centerLocations(data);
    if (boardStrongEnough(draft, data)) result.push(...center);
    const ranged = card.stats.range > 1;
    for (const zone of zonesByNeed) result.push(...frontCells(data, zone, ranged));
    if (!boardStrongEnough(draft, data)) result.push(...center);
    const sameCard = initialOwnUnits(draft).some((u) => u.kind === "card" && u.sourceId === card.id);
    if (sameCard) for (let slot = 0; slot < data.config.reserveSlots; slot++) result.push({ zone: "reserve", slot });
    return result;
  }

  private setSpell(draft: PlanningDraft, data: GameData, cardInstanceId: CardInstanceId, card: SpellCard): void {
    for (const target of this.spellTargets(draft, data, card)) {
      if (draft.attempt({ type: "setSpell", cardInstanceId, slot: card.slot, target }) === null) return;
    }
  }

  private spellTargets(draft: PlanningDraft, data: GameData, card: SpellCard): ActionTarget[] {
    const spec = card.target;
    const effects = card.effects;
    switch (spec.kind) {
      case "none":
        return [{ kind: "none" }];
      case "hex":
        return hexTargets(draft, data, effects);
      case "zone":
        return zoneTargets(draft, data, effects, 1);
      case "player":
        return opponentsByThreat(draft).map((p): ActionTarget => ({ kind: "player", player: p }));
      case "ownCards": {
        // Läutern o. Ä.: nur Flüche entfernen (R-14.8); ohne Flüche lohnt der Zauber nicht.
        const curses = ownCardPool(draft.state, draft.player, spec.from)
          .filter((id) => data.cards.get(getCard(draft.state, id).cardId)?.type === "curse")
          .slice(0, spec.max);
        return curses.length > 0 ? [{ kind: "ownCards", cardInstanceIds: curses }] : [];
      }
      case "moveUnits":
        return [];
    }
  }

  // ---------------------------------------------------------------- buy

  private planBuy(draft: PlanningDraft, data: GameData): void {
    const p = getPlayer(draft.state, draft.player);
    const owned = [...p.deck, ...p.hand, ...p.played, ...p.discard].map((id) => data.cards.get(getCard(draft.state, id).cardId));
    const hasCurses = owned.some((c) => c?.type === "curse");
    // Grobe Quote: gelegte Zauber und Karten in Einheiten zählen nicht mit.
    const spellCount = owned.filter((c) => c?.type === "spell").length;
    const wantSpell = spellCount < Math.floor(owned.length / this.cardsPerSpell);
    const rank = (c: CardData): number => (c.type === "spell" && wantSpell ? -1 : TYPE_RANK[c.type]);
    const candidates = [...Object.keys(draft.state.supply), ...Object.keys(p.classPool)]
      .filter((id, i, all) => all.indexOf(id) === i)
      .sort()
      .map((id) => data.cards.get(id))
      .filter((c): c is CardData => c !== undefined && c.type !== "curse" && c.buyable !== false)
      .filter((c) => c.type !== "spell" || c.target.kind !== "ownCards" || hasCurses);
    // B2a1: Gleichstand (gleiche Kosten und Art) zufällig über den Bot-Seed auflösen statt nach Alphabet;
    // vorher mischen, dann stabil sortieren.
    const ids = shuffleInPlace(this.rng, candidates).sort((a, b) => b.cost - a.cost || rank(a) - rank(b));
    let bought = 0;
    for (;;) {
      const minCost = bought === 0 ? 1 : this.minExtraBuyCost;
      const card = ids.find((c) => c.cost >= minCost && draft.attempt({ type: "buy", cardId: c.id }) === null);
      if (!card) return;
      bought += 1;
    }
  }

  // ---------------------------------------------------------------- position

  private planPosition(draft: PlanningDraft, data: GameData): void {
    for (const u of initialOwnUnits(draft)) {
      if (u.kind === "token") continue;
      if (u.location.zone === "reserve" && !u.wounded) {
        const card = u.kind === "card" ? data.cards.get(u.sourceId) : undefined;
        const ranged = card?.type === "unit" && card.stats.range > 1;
        const zones = [...frontBalance(draft, data)].sort((a, b) => b.enemy - b.own - (a.enemy - a.own)).map((f) => f.zone);
        const targets = zones.flatMap((z) => frontCells(data, z, ranged));
        targets.some((to) => draft.attempt({ type: "moveUnit", unitId: u.id, to }) === null);
      } else if (u.location.zone !== "reserve" && u.wounded && u.kind === "card") {
        for (let slot = 0; slot < data.config.reserveSlots; slot++) {
          if (draft.attempt({ type: "moveUnit", unitId: u.id, to: { zone: "reserve", slot } }) === null) break;
        }
      }
    }
    this.positionLeader(draft, data);
    this.occupyCenter(draft, data);
    this.setLeaderAbility(draft, data);
  }

  /**
   * B2a2: Anführer gezielt positionieren (R-7.2). Bedarf je Front = gegnerische Stärke minus eigene Stärke ohne
   * den Anführer. Der Anführer geht in die Front mit dem größten Bedarf; hat keine Front Rückstand, in die Mitte.
   * Er bleibt stehen, wenn seine Zone schon den größten Bedarf hat (keine unnötigen Züge). Verwundete oder
   * vernichtete Anführer und solche in der Reserve bleiben, wo sie sind.
   */
  private positionLeader(draft: PlanningDraft, data: GameData): void {
    const p = getPlayer(draft.state, draft.player);
    const leader = draft.state.units[p.leader.unitId];
    if (!leader || leader.kind !== "leader" || !fights(draft.state, leader)) return;
    const current = leader.location.zone;
    if (current === "reserve") return;
    const strength = unitStrength(draft.state, data, leader);
    const needs = frontBalance(draft, data).map((f) => ({ zone: f.zone, need: f.enemy - (f.own - (current === f.zone ? strength : 0)) }));
    const maxNeed = Math.max(...needs.map((n) => n.need));
    if (maxNeed > 0) {
      if (needs.some((n) => n.zone === current && n.need === maxNeed)) return;
      // Gleichstand zwischen beiden Fronten: Reihenfolge `left`, `right` (deterministisch).
      const target = needs.find((n) => n.need === maxNeed)?.zone;
      if (!target) return;
      const ranged = (data.leaders.get(leader.sourceId)?.stats.range ?? 1) > 1;
      frontCells(data, target, ranged).some((to) => draft.attempt({ type: "moveUnit", unitId: leader.id, to }) === null);
      return;
    }
    if (current === "center") return;
    centerLocations(data).some((to) => draft.attempt({ type: "moveUnit", unitId: leader.id, to }) === null);
  }

  /** Mitte besetzen (R-10.4), wenn das Brett stark genug ist: eine Einheit aus der Front mit dem größten Überschuss. */
  private occupyCenter(draft: PlanningDraft, data: GameData): void {
    const own = currentOwnUnits(draft);
    if (own.some((u) => u.location.zone === "center" && !u.wounded)) return;
    if (!boardStrongEnough(draft, data)) return;
    const fronts = frontBalance(draft, data).sort((a, b) => b.own - b.enemy - (a.own - a.enemy));
    const best = fronts[0];
    if (!best || best.own <= best.enemy) return;
    const movable = own
      .filter((u) => u.location.zone === best.zone && u.kind === "card" && !u.wounded && draft.initialUnitIds.has(u.id))
      .filter((u) => best.own - unitStrength(draft.state, data, u) >= best.enemy)
      .sort((a, b) => unitStrength(draft.state, data, b) - unitStrength(draft.state, data, a) || a.id - b.id);
    for (const u of movable) {
      if (centerLocations(data).some((to) => draft.attempt({ type: "moveUnit", unitId: u.id, to }) === null)) return;
    }
  }

  private setLeaderAbility(draft: PlanningDraft, data: GameData): void {
    const p = getPlayer(draft.state, draft.player);
    // R-14.5: vernichteter Anführer → keine Fähigkeit in dieser Planung.
    if (p.leaderAbility !== null || p.leader.returnsInRound !== undefined) return;
    const leader = data.leaders.get(p.leader.leaderId);
    if (!leader) return;
    const params = leaderAbilityParams(leader, p.leader.level, p.leader.branchId);
    const effects = params.effects;
    let targets: ActionTarget[];
    switch (leader.active.category) {
      case "damage":
        targets = hexTargets(draft, data, effects);
        break;
      case "buff":
        targets = zoneTargets(draft, data, effects, params.limits.zones ?? 1);
        break;
      case "summon":
        targets = summonHexTargets(draft, data);
        break;
      case "move":
        targets = shadowStepTargets(draft, data, params.limits.count ?? (params.target.kind === "moveUnits" ? params.target.count : 1));
        break;
      default:
        targets = targetCandidates(draft, data, params.target, this.rng);
    }
    targets.some((target) => draft.attempt({ type: "setLeaderAbility", target }) === null);
  }
}

// ------------------------------------------------------------------ Astwahl (B2a4)

/** Wert einer Bewegung per Schattenschritt in Stärkepunkten (wie `statStrength`). */
const BRANCH_MOVE_VALUE = 4;
/** Zusatzwert, wenn Schaden zugleich verwundet. */
const BRANCH_WOUND_VALUE = 4;
/** Wert eines verliehenen Schlüsselworts. */
const BRANCH_KEYWORD_VALUE = 2;
/** Wert eines Golds (Kartenstärke = Werte + Kosten, grob 2 Punkte je Gold). */
const BRANCH_GOLD_VALUE = 2;
/**
 * Wert, wenn ein beschworener Geist eine Resonanz-Stufe erreicht (R-17.1, `countsForResonance`). Menschen-Resonanz
 * bringt vor allem XP; in der Vorschau spielte Morgra mit 8 schlechter (17,9 % statt 21,7 %), daher 4.
 */
const BRANCH_RESONANCE_VALUE = 4;
/**
 * B2b2b1: Anteil, mit dem ein Gegner bei der Auflösung noch auf seinem Feld aus der Planung steht; der Rest
 * verteilt sich auf die Nachbarfelder. Kalibriert an der Ast-Messung B2b2a (Ilyra „Sturm“ 33,7 %).
 */
const BRANCH_ENEMY_STAYS = 0.3;
/** B2b2b1: typische Gegner-Leben, wenn kein Gegner kämpft (Mittel der Einheitenkarten ≈ 3,8). */
const BRANCH_DEFAULT_ENEMY_HP = 4;

/**
 * B2a4: Wert eines Asts für die aktuelle Lage in Stärkepunkten, summiert über die Stufen von der aktuellen
 * (mindestens 2) bis 4. Je Kategorie:
 * - `buff` (Brann): Summe der Gewinne je kämpfender eigener Einheit (`zoneBuffGain`, B2b2b1) in den besten
 *   `zones` Zonen.
 * - `damage` (Ilyra): Schaden je getroffenem Gegner, gedeckelt durch dessen Leben, plus Verwunden, gewichtet mit
 *   der Wahrscheinlichkeit, dass der Gegner dort steht (B2b2b1); bei `hexEnemies` die besten `hexes` Felder, bei
 *   `hexAndNeighborEnemies` das beste Feld samt Nachbarn.
 * - `summon` (Morgra): Anzahl × Stärke des Geists; zählt er für die Resonanz und erreicht damit eine Stufe, mehr.
 * - `move` (Vex): bewegbare Einheiten (wie der Schattenschritt sie wählt) × (Bewegung + Stärkungen), Gold bei
 *   Frontsieg, wenn überhaupt eine Einheit gesetzt wird.
 */
function branchScore(draft: PlanningDraft, data: GameData, leader: LeaderData, branchId: string): number {
  const current = getPlayer(draft.state, draft.player).leader.level;
  let total = 0;
  for (let level = Math.max(2, current); level <= 4; level++) {
    const params = leaderAbilityParams(leader, level as 2 | 3 | 4, branchId);
    total += branchLevelScore(draft, data, leader.active.category, params);
  }
  return total;
}

function branchLevelScore(draft: PlanningDraft, data: GameData, category: LeaderData["active"]["category"], params: LeaderAbilityParams): number {
  const effects = params.effects;
  switch (category) {
    case "buff": {
      const zoneValues = ARENA_REFS.map((a) =>
        currentOwnUnits(draft)
          .filter((u) => u.location.zone === a && fights(draft.state, u))
          .reduce((s, u) => s + zoneBuffGain(draft, data, u, effects), 0),
      ).sort((a, b) => b - a);
      return zoneValues.slice(0, params.limits.zones ?? 1).reduce((s, v) => s + v, 0);
    }
    case "damage":
      return damageScore(draft, data, effects, params.limits.hexes ?? 1);
    case "summon":
      return effects.reduce((sum, e) => sum + summonValue(draft, data, e), 0);
    case "move": {
      const count = params.limits.count ?? (params.target.kind === "moveUnits" ? params.target.count : 1);
      const first = shadowStepTargets(draft, data, count)[0];
      const n = first?.kind === "moveUnits" ? first.moves.length : 0;
      if (n === 0) return 0;
      const perUnit = BRANCH_MOVE_VALUE + effects.reduce((sum, e) => sum + buffValue(e), 0);
      const gold = effects.reduce(
        (sum, e) => sum + (e.op === "onFrontWinOfChosen" ? e.effects.reduce((g, x) => g + (x.op === "gainGold" && typeof x.amount === "number" ? x.amount : 0), 0) : 0),
        0,
      );
      return n * perUnit + gold * BRANCH_GOLD_VALUE;
    }
    default:
      return 0;
  }
}

/**
 * B2b2b1: Gewinn einer Kampf-Stärkung (Angriff/Leben) für eine Einheit. Modell: Kampfwert = wirksamer Angriff ×
 * Leben, wobei der Angriff nur bis zu den typischen Leben eines Gegners zählt (`typicalEnemyHp`); mehr Angriff
 * tötet nicht schneller. Damit verliert reiner Angriff gegen die kleinen Einheiten des Spiels an Wert, Leben
 * nicht (Messung B2b2a: Brann „Standhaft“/„Weite“ ≈ 36 %, „Wucht“ 22 %).
 */
function zoneBuffGain(draft: PlanningDraft, data: GameData, unit: Unit, effects: readonly Effect[]): number {
  const base = ownStats(draft.state, data, unit);
  let attack = base.attack;
  let hp = base.hp;
  for (const e of effects) {
    if (e.op !== "buff" || typeof e.amount !== "number") continue;
    if (e.stat === "attack") attack += e.amount;
    else if (e.stat === "hp") hp += e.amount;
  }
  const cap = typicalEnemyHp(draft, data);
  return Math.min(attack, cap) * hp - Math.min(base.attack, cap) * base.hp;
}

/** Durchschnittliche Leben der kämpfenden Gegner-Einheiten (öffentlich, R-18.1); ohne Gegner `BRANCH_DEFAULT_ENEMY_HP`. */
function typicalEnemyHp(draft: PlanningDraft, data: GameData): number {
  const hps = Object.values(draft.state.units)
    .filter((u) => u.owner !== draft.player && fights(draft.state, u))
    .map((u) => unitHp(draft.state, data, u));
  return hps.length === 0 ? BRANCH_DEFAULT_ENEMY_HP : hps.reduce((a, b) => a + b, 0) / hps.length;
}

/** Stärkepunkte einer Stärkung je Einheit: Angriff, Rüstung und Durchbruch doppelt, Leben einfach. */
function buffValue(e: Effect): number {
  if (e.op === "grantKeyword") return BRANCH_KEYWORD_VALUE;
  if (e.op !== "buff" || typeof e.amount !== "number") return 0;
  if (e.stat === "hp") return e.amount;
  if (e.stat === "attack" || e.stat === "armor" || e.stat === "breakthrough") return e.amount * 2;
  return 0;
}

function damageScore(draft: PlanningDraft, data: GameData, effects: readonly Effect[], maxHexes: number): number {
  // B2b2b1: Ziele werden in der Planung gewählt, die Gegner planen gleichzeitig (R-8.1) und können Einheiten
  // setzen oder bewegen. Ein Gegner steht deshalb nur mit `BRANCH_ENEMY_STAYS` auf seinem Feld, den Rest
  // verteilt die Bewertung gleichmäßig auf seine Nachbarfelder. Flächenschaden trifft so verlässlicher.
  const hexByKey = new Map<string, ArenaHex>();
  for (const hex of allArenaHexes(data.config)) hexByKey.set(globalHexKey(draft.state, draft.player, hex), hex);
  const presence = new Map<string, { hp: number; weight: number }[]>();
  const add = (key: string, hp: number, weight: number): void => {
    presence.set(key, [...(presence.get(key) ?? []), { hp, weight }]);
  };
  for (const u of Object.values(draft.state.units)) {
    if (u.owner === draft.player || !fights(draft.state, u)) continue;
    const at = unitArenaHex(data.config, u);
    if (!at) continue;
    const key = globalHexKey(draft.state, u.owner, at);
    const hex = hexByKey.get(key);
    const hp = unitHp(draft.state, data, u);
    const around = hex ? neighbors(hex.cell, arenaSize(data.config, hex.arena)) : [];
    if (!hex || around.length === 0) {
      add(key, hp, 1);
      continue;
    }
    add(key, hp, BRANCH_ENEMY_STAYS);
    for (const cell of around) add(globalHexKey(draft.state, draft.player, { arena: hex.arena, cell }), hp, (1 - BRANCH_ENEMY_STAYS) / around.length);
  }
  const hexes = allArenaHexes(data.config);
  let total = 0;
  for (const e of effects) {
    if (e.op !== "damage" || typeof e.amount !== "number") continue;
    const amount = e.amount;
    const onHex = (hex: ArenaHex): number =>
      (presence.get(globalHexKey(draft.state, draft.player, hex)) ?? []).reduce(
        (s, x) => s + x.weight * (Math.min(amount, x.hp) + (e.wound ? BRANCH_WOUND_VALUE : 0)),
        0,
      );
    if (e.target === "hexEnemies") {
      total += hexes
        .map(onHex)
        .sort((a, b) => b - a)
        .slice(0, maxHexes)
        .reduce((s, v) => s + v, 0);
    } else if (e.target === "hexAndNeighborEnemies") {
      total += Math.max(
        0,
        ...hexes.map((hex) => onHex(hex) + neighbors(hex.cell, arenaSize(data.config, hex.arena)).reduce((s, cell) => s + onHex({ arena: hex.arena, cell }), 0)),
      );
    }
  }
  return total;
}

function summonValue(draft: PlanningDraft, data: GameData, e: Effect): number {
  if (e.op !== "summon") return 0;
  const token = data.cards.get(e.token);
  if (token?.type !== "unit") return 0;
  const attack = e.statOverride?.attack ?? token.stats.attack;
  const hp = e.statOverride?.hp ?? token.stats.hp;
  let value = e.count * statStrength(attack, hp, e.statOverride?.armor ?? token.stats.armor ?? 0);
  if (e.countsForResonance && token.race !== null) {
    // R-17.1: verschiedene Karten-IDs der Rasse unter den kämpfenden Einheiten inklusive Anführer; der Geist zählt einmal.
    const ids = new Set<string>();
    for (const u of currentOwnUnits(draft)) {
      if (u.kind === "token" || !fights(draft.state, u)) continue;
      const race = u.kind === "leader" ? data.leaders.get(u.sourceId)?.race : data.cards.get(u.sourceId)?.type === "unit" ? (data.cards.get(u.sourceId) as UnitCard).race : undefined;
      if (race === token.race) ids.add(u.sourceId);
    }
    const levels = Object.keys(data.races.get(token.race)?.resonance ?? {}).map(Number);
    if (!ids.has(e.token) && levels.includes(ids.size + 1)) value += BRANCH_RESONANCE_VALUE;
  }
  return value;
}

/**
 * Leben einer Einheit für die Schadensbewertung, aus der Engine (`unitBaseStats`, P23): Sternfaktor mit
 * Abrundung (R-15.2), Token-Ersatzwerte, Anführer-Stufe 3 (R-8.1) und dauerhafte Buffs (R-16.3).
 */
function unitHp(state: GameState, data: GameData, unit: Unit): number {
  return ownStats(state, data, unit).hp;
}

/** Werte außerhalb des Kampfes laut Engine; öffentliche Information (R-18.1). */
function ownStats(state: GameState, data: GameData, unit: Unit): UnitStats {
  return unitBaseStats(data, unit, getPlayer(state, unit.owner).leader.level);
}

// ------------------------------------------------------------------ Evolution

/**
 * V1e (E-4): wählt für jede eigene Einheit mit bereiter Evolution den Ast mit dem höheren `evolutionBranchScore`,
 * bei Gleichstand Ast A. Nur mit eingeschaltetem Schalter; nutzt den Bot-Seed nicht, damit Partien mit
 * ausgeschaltetem Schalter exakt gleich bleiben.
 */
function chooseEvolutions(draft: PlanningDraft, data: GameData): void {
  if (!evolutionEnabled(data.config)) return;
  for (const u of initialOwnUnits(draft)) {
    if (!evolutionChoiceOpen(u)) continue;
    const evolution = evolutionData(data, u);
    if (!evolution) continue;
    const ranked = [...EVOLUTION_BRANCHES].sort((a, b) => evolutionBranchScore(evolution, b) - evolutionBranchScore(evolution, a));
    ranked.some((branch) => draft.attempt({ type: "chooseEvolution", unitId: u.id, branch }) === null);
  }
}

/**
 * V1e: grober Wert eines Evolutionsasts für den GreedyBot: Stufe 2 und 3 zusammen (die Wahl bleibt, E-4), je Stufe
 * die Wertzuschläge gewichtet wie `statStrength` plus 2 je zusätzlichem Schlüsselwort oder zusätzlicher Fähigkeit.
 */
export function evolutionBranchScore(evolution: EvolutionData, branch: EvolutionBranch): number {
  let total = 0;
  for (const stage of [2, 3] as const) {
    const d = evolutionStageData(evolution, branch, stage);
    const st = d.stats ?? {};
    total += statStrength(st.attack ?? 0, st.hp ?? 0, st.armor ?? 0);
    total += 2 * ((d.keywords?.length ?? 0) + (d.abilities?.length ?? 0));
  }
  return total;
}

// ------------------------------------------------------------------ Bewertung

/** Grobe Kampfstärke aus Angriff und Leben (ohne Fähigkeiten). */
function statStrength(attack: number, hp: number, armor: number): number {
  return attack * 2 + hp + armor * 2;
}

function cardStrength(card: UnitCard): number {
  const s = card.stats;
  return statStrength(s.attack, s.hp, s.armor ?? 0) + card.cost;
}

/**
 * Grobe Kampfstärke einer Einheit (P23): Werte laut Engine (`unitBaseStats`), gewichtet mit `statStrength`.
 * Der Bot rechnet keinen eigenen Sternfaktor oder Anführer-Zuschlag nach.
 */
export function unitStrength(state: GameState, data: GameData, unit: Unit): number {
  const s = ownStats(state, data, unit);
  return statStrength(s.attack, s.hp, s.armor ?? 0);
}

/** Für Tests (P23): Leben, mit denen der GreedyBot eine Einheit bewertet. */
export function botUnitHp(state: GameState, data: GameData, unit: Unit): number {
  return unitHp(state, data, unit);
}

function fights(state: GameState, unit: Unit): boolean {
  return !unit.wounded && unit.location.zone !== "reserve" && !getPlayer(state, unit.owner).eliminated;
}

function initialOwnUnits(draft: PlanningDraft): Unit[] {
  return currentOwnUnits(draft).filter((u) => draft.initialUnitIds.has(u.id));
}

function currentOwnUnits(draft: PlanningDraft): Unit[] {
  return Object.values(draft.state.units)
    .filter((u) => u.owner === draft.player)
    .sort((a, b) => a.id - b.id);
}

function zoneStrength(state: GameState, data: GameData, player: PlayerIndex, zone: UnitLocation["zone"]): number {
  return Object.values(state.units)
    .filter((u) => u.owner === player && u.location.zone === zone && fights(state, u))
    .reduce((sum, u) => sum + unitStrength(state, data, u), 0);
}

interface FrontBalance {
  zone: FrontZoneName;
  own: number;
  enemy: number;
}

/** Eigene Stärke je Front gegen die Stärke der gegenüberliegenden Zone des Nachbarn (R-2.3). */
function frontBalance(draft: PlanningDraft, data: GameData): FrontBalance[] {
  const n = neighborsOf(draft.state, draft.player);
  return FRONT_ZONES.map((zone) => {
    const own = zoneStrength(draft.state, data, draft.player, zone);
    if (!n) return { zone, own, enemy: 0 };
    const enemy = zone === "right" ? zoneStrength(draft.state, data, n.right, "left") : zoneStrength(draft.state, data, n.left, "right");
    return { zone, own, enemy };
  });
}

/** Stark genug für die Mitte: beide Fronten mindestens gleichauf und die eigene Gesamtstärke über dem Schnitt der Gegner. */
function boardStrongEnough(draft: PlanningDraft, data: GameData): boolean {
  const { state, player } = draft;
  if (frontBalance(draft, data).some((f) => f.own < f.enemy || f.own === 0)) return false;
  const total = (p: PlayerIndex): number =>
    Object.values(state.units)
      .filter((u) => u.owner === p && fights(state, u))
      .reduce((sum, u) => sum + unitStrength(state, data, u), 0);
  const others = state.players.filter((p) => p.index !== player && !p.eliminated);
  if (others.length === 0) return true;
  const avg = others.reduce((sum, p) => sum + total(p.index), 0) / others.length;
  return total(player) > avg;
}

function opponentsByThreat(draft: PlanningDraft): PlayerIndex[] {
  return draft.state.players
    .filter((p) => p.index !== draft.player && !p.eliminated)
    .sort((a, b) => b.power - a.power || b.life - a.life || a.index - b.index)
    .map((p) => p.index);
}

function unitCards(state: GameState, data: GameData, ids: readonly CardInstanceId[]): { id: CardInstanceId; card: UnitCard }[] {
  const result: { id: CardInstanceId; card: UnitCard }[] = [];
  for (const id of ids) {
    const card = data.cards.get(getCard(state, id).cardId);
    if (card?.type === "unit") result.push({ id, card });
  }
  return result;
}

function spellCards(state: GameState, data: GameData, ids: readonly CardInstanceId[]): { id: CardInstanceId; card: SpellCard }[] {
  const result: { id: CardInstanceId; card: SpellCard }[] = [];
  for (const id of ids) {
    const card = data.cards.get(getCard(state, id).cardId);
    if (card?.type === "spell") result.push({ id, card });
  }
  return result;
}

// ------------------------------------------------------------------ Orte und Ziele

/** Felder einer eigenen Frontzone: Nahkämpfer ab Zeile 2 (vorne), Fernkämpfer ab Zeile 0 (hinten). */
function frontCells(data: GameData, zone: FrontZoneName, ranged: boolean): UnitLocation[] {
  const { rows, cols } = data.config.arenas.frontZone;
  const rowOrder = Array.from({ length: rows }, (_, i) => (ranged ? i : rows - 1 - i));
  const colOrder = [...COLUMN_ORDER.filter((c) => c < cols), ...Array.from({ length: cols }, (_, i) => i).filter((c) => !COLUMN_ORDER.includes(c))];
  return rowOrder.flatMap((row) => colOrder.map((col): UnitLocation => ({ zone, cell: { col, row } })));
}

function centerLocations(data: GameData): UnitLocation[] {
  const slots = data.config.arenas.centerStartSlots;
  const order = [...CENTER_ORDER.filter((p) => p < slots), ...Array.from({ length: slots }, (_, i) => i).filter((p) => !CENTER_ORDER.includes(p))];
  return order.map((position): UnitLocation => ({ zone: "center", position }));
}

/** Kämpfende Einheiten je Feld (spielerunabhängiger Schlüssel, R-8.2), getrennt nach eigen und gegnerisch. */
function hexOccupancy(draft: PlanningDraft, data: GameData): { enemy: Map<string, number>; own: Map<string, Unit> } {
  const enemy = new Map<string, number>();
  const own = new Map<string, Unit>();
  for (const u of Object.values(draft.state.units)) {
    if (!fights(draft.state, u)) continue;
    const hex = unitArenaHex(data.config, u);
    if (!hex) continue;
    const key = globalHexKey(draft.state, u.owner, hex);
    if (u.owner === draft.player) own.set(key, u);
    else enemy.set(key, (enemy.get(key) ?? 0) + 1);
  }
  return { enemy, own };
}

function hasOp(effects: readonly Effect[], ...ops: string[]): boolean {
  return effects.some((e) => ops.includes(e.op));
}

/**
 * Feldziele: Schaden, Verwunden und Vernichten auf das Feld mit den meisten Gegnern (Nachbarfelder zählen schwächer), nur
 * wenn dort ein Gegner steht; Schutz und Schlüsselwörter auf das Feld der stärksten eigenen Einheit.
 */
function hexTargets(draft: PlanningDraft, data: GameData, effects: readonly Effect[]): ActionTarget[] {
  const { enemy, own } = hexOccupancy(draft, data);
  const hexes = allArenaHexes(data.config);
  if (hasOp(effects, "damage", "wound", "destroy")) {
    const scored = hexes
      .map((hex) => {
        const size = arenaSize(data.config, hex.arena);
        const onHex = enemy.get(globalHexKey(draft.state, draft.player, hex)) ?? 0;
        const around = neighbors(hex.cell, size).reduce(
          (sum, cell) => sum + (enemy.get(globalHexKey(draft.state, draft.player, { arena: hex.arena, cell })) ?? 0),
          0,
        );
        return { hex, score: onHex * 10 + around };
      })
      .filter((s) => s.score >= 10)
      .sort((a, b) => b.score - a.score);
    return scored.map(({ hex }): ActionTarget => ({ kind: "hex", arena: hex.arena, cell: hex.cell }));
  }
  const allies = hexes
    .map((hex) => ({ hex, unit: own.get(globalHexKey(draft.state, draft.player, hex)) }))
    .filter((h): h is { hex: ArenaHex; unit: Unit } => h.unit !== undefined)
    .sort((a, b) => unitStrength(draft.state, data, b.unit) - unitStrength(draft.state, data, a.unit) || a.unit.id - b.unit.id);
  return allies.map(({ hex }): ActionTarget => ({ kind: "hex", arena: hex.arena, cell: hex.cell }));
}

/** Zonenziele: Beschwören in die Front mit dem größten Rückstand, Stärkungen in die Zonen mit den meisten eigenen Einheiten. */
function zoneTargets(draft: PlanningDraft, data: GameData, effects: readonly Effect[], maxZones: number): ActionTarget[] {
  if (hasOp(effects, "summon")) {
    const zones = frontBalance(draft, data)
      .sort((a, b) => b.enemy - b.own - (a.enemy - a.own))
      .map((f): ArenaRef => f.zone);
    return [...zones, "center" as ArenaRef].map((a): ActionTarget => ({ kind: "zone", arenas: [a] }));
  }
  const count = (a: ArenaRef): number =>
    currentOwnUnits(draft).filter((u) => u.location.zone === a && fights(draft.state, u)).length;
  const ranked = [...ARENA_REFS].filter((a) => count(a) > 0).sort((a, b) => count(b) - count(a));
  const result: ActionTarget[] = [];
  for (let n = Math.min(maxZones, ranked.length); n >= 1; n--) result.push({ kind: "zone", arenas: ranked.slice(0, n) });
  return result;
}

/** Morgra (R-16.6, `mustBeFree`): freies eigenes Feld vorne in der schwächeren Front. */
function summonHexTargets(draft: PlanningDraft, data: GameData): ActionTarget[] {
  const zones = frontBalance(draft, data)
    .sort((a, b) => b.enemy - b.own - (a.enemy - a.own))
    .map((f) => f.zone);
  const result: ActionTarget[] = [];
  for (const zone of zones) {
    for (const loc of frontCells(data, zone, false)) {
      const hex = locationArenaHex(data.config, draft.player, loc);
      if (hex) result.push({ kind: "hex", arena: hex.arena, cell: hex.cell });
    }
  }
  return result;
}

/**
 * Vex' Schattenschritt (R-16.6, B2a3): eigene Nahkämpfer einer Front auf ein freies Feld der gegnerischen Hälfte
 * derselben Frontarena setzen, und zwar **hinter einen angreifbaren Gegner** – ein Feld, das an einen kämpfenden
 * Gegner grenzt und von der eigenen Hälfte aus gesehen hinter ihm liegt; die Einheit greift ihn also sofort an
 * (R-9.4). Unter solchen Feldern zählt zuerst „hinter einem Gegner“, dann „grenzt an einen Fernkämpfer“ (die hinten
 * stehen und im Nahkampf schwach sind), dann der schwächste angrenzende Gegner; bei Gleichstand das kleinste
 * `(row, col)`.
 * Bewegt werden Nahkämpfer, die keine Schurken sind (Schurken springen ohnehin, R-9.4), stärkste zuerst; erst
 * danach andere Einheiten. Beim Ast „Doppelt“ (`limits.count`) so viele Einheiten auf verschiedene Felder.
 * Ohne Gegner in der Arena (leere Front, R-10.2) geht die Einheit auf die hinterste gegnerische Reihe – dort
 * zählen nur die Buffs der Äste. Die Mitte bleibt außen vor. Liefert Ziele, beste zuerst: alle Bewegungen,
 * dann schrittweise weniger.
 */
function shadowStepTargets(draft: PlanningDraft, data: GameData, maxCount = 1): ActionTarget[] {
  const { state, player } = draft;
  const zoneRows = data.config.arenas.frontZone.rows;
  const { cols } = data.config.arenas.frontZone;
  const enemies = enemyFrontUnits(draft, data);
  // Nur Einheiten vom Beginn der Planung: neu ausgespielte haben im Entwurf noch keine endgültige ID.
  const candidates = initialOwnUnits(draft)
    .filter((u) => u.kind !== "token" && fights(state, u) && (u.location.zone === "left" || u.location.zone === "right"))
    .map((u) => ({ unit: u, rank: shadowStepRank(data, u), strength: unitStrength(state, data, u) }))
    .sort((a, b) => a.rank - b.rank || b.strength - a.strength || a.unit.id - b.unit.id)
    .map((c) => c.unit);
  const taken = new Set<string>();
  const moves: { unitId: UnitId; to: ArenaHex }[] = [];
  for (const u of candidates) {
    if (moves.length >= maxCount) break;
    const arena = u.location.zone as FrontZoneName;
    const size = arenaSize(data.config, arena);
    // Gegnerische Hälfte: in der rechten Arena die Zeilen ab `zoneRows`, in der linken die davor (R-3.2).
    const enemyHalf = (row: number): boolean => (arena === "right" ? row >= zoneRows : row < zoneRows);
    const behind = (hexRow: number, enemyRow: number): boolean => (arena === "right" ? hexRow > enemyRow : hexRow < enemyRow);
    const free = (cell: { col: number; row: number }): boolean => {
      const hex: ArenaHex = { arena, cell };
      return !taken.has(`${arena}:${cell.col},${cell.row}`) && isArenaHexFree(state, data.config, player, hex, u.id);
    };
    const inArena = enemies.filter((e) => e.hex.arena === arena);
    let best: { cell: { col: number; row: number }; score: number } | undefined;
    if (inArena.length > 0) {
      // Je freiem Feld der gegnerischen Hälfte: liegt es hinter einem angrenzenden Gegner, grenzt es an einen
      // Fernkämpfer, wie stark ist der schwächste angrenzende Gegner? Felder ohne angrenzenden Gegner zählen nicht.
      for (let row = 0; row < size.rows; row++) {
        for (let col = 0; col < size.cols; col++) {
          const cell = { col, row };
          if (!enemyHalf(row) || !free(cell)) continue;
          const adjacent = inArena.filter((e) => neighbors(e.hex.cell, size).some((n) => n.col === col && n.row === row));
          if (adjacent.length === 0) continue;
          const score =
            (adjacent.some((e) => behind(row, e.hex.cell.row)) ? 1000 : 0) +
            (adjacent.some((e) => e.ranged) ? 500 : 0) -
            Math.min(...adjacent.map((e) => e.strength));
          if (!best || score > best.score) best = { cell, score };
        }
      }
    } else {
      const backRow = arena === "right" ? size.rows - 1 : 0;
      const cell = COLUMN_ORDER.filter((c) => c < cols).map((col) => ({ col, row: backRow })).find(free);
      if (cell) best = { cell, score: 0 };
    }
    if (!best) continue;
    taken.add(`${arena}:${best.cell.col},${best.cell.row}`);
    moves.push({ unitId: u.id, to: { arena, cell: best.cell } });
  }
  const result: ActionTarget[] = [];
  for (let n = moves.length; n >= 1; n--) result.push({ kind: "moveUnits", moves: moves.slice(0, n) });
  for (const m of moves.slice(1)) result.push({ kind: "moveUnits", moves: [m] });
  return result;
}

/** Reihenfolge für den Schattenschritt: Nahkämpfer ohne Schurken (0), Schurken im Nahkampf (1), Fernkämpfer (2). */
function shadowStepRank(data: GameData, unit: Unit): number {
  let source: { class: string; stats: { range: number } } | undefined;
  if (unit.kind === "leader") source = data.leaders.get(unit.sourceId);
  else {
    const card = data.cards.get(unit.sourceId);
    if (card?.type === "unit") source = card;
  }
  if (!source) return 3;
  if (source.stats.range > 1) return 2;
  return source.class === "rogue" ? 1 : 0;
}

/** Kämpfende gegnerische Einheiten in den eigenen Frontarenen, mit Feld aus eigener Sicht. */
function enemyFrontUnits(draft: PlanningDraft, data: GameData): { hex: ArenaHex; ranged: boolean; strength: number }[] {
  const { state, player } = draft;
  const keyToHex = new Map<string, ArenaHex>();
  for (const hex of allArenaHexes(data.config)) if (hex.arena !== "center") keyToHex.set(globalHexKey(state, player, hex), hex);
  const result: { hex: ArenaHex; ranged: boolean; strength: number }[] = [];
  for (const u of Object.values(state.units).sort((a, b) => a.id - b.id)) {
    if (u.owner === player || !fights(state, u)) continue;
    const at = unitArenaHex(data.config, u);
    if (!at || at.arena === "center") continue;
    const hex = keyToHex.get(globalHexKey(state, u.owner, at));
    if (!hex) continue;
    result.push({ hex, ranged: shadowStepRank(data, u) === 2, strength: unitStrength(state, data, u) });
  }
  return result;
}
