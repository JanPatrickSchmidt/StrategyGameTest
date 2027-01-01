/**
 * Rundenmaschine (E5, R-5).
 *
 * Ablauf: `createGame` → `advance` → Planung einreichen (`submitPlanning`, eine pro Spieler mit den
 * Abschnitten `play`, `buy`, `position`) → `advance` → … `advance` arbeitet alle automatischen Phasen
 * ab und hält an, sobald Planungen fehlen (der einzige Wartepunkt einer Runde) oder die Partie vorbei ist.
 *
 * Wirtschaft (E6) steht in `economy.ts`. Die Inhalte weiterer Phasen folgen in späteren Aufgaben (E7 Planung, E8/E9 Kampf,
 * E10/E11 Effekte und Zauber, E12 Auswertung und Sieg). Hier steht nur das Gerüst mit
 * Phasenreihenfolge, Eingaben und Ablehnungen.
 */
import {
  emptyPlanning,
  isPlanningActionType,
  type Planning,
  type PlanningAction,
  PLANNING_SECTIONS,
  type PlanningSection,
  type RejectionReason,
  SECTION_ACTIONS,
} from "./actions";
import type { GameData } from "./data";
import { healUnit, markReserveRest, moveUnit, playUnit, recoverInReserve } from "./board";
import { drawEndOfRound } from "./deck";
import { returnDestroyedLeaders } from "./destroy";
import { resolveLeaderAbilities, returnShadowSteppedUnits } from "./leaderAbilities";
import { autoChooseBranch, chooseBranch, grantRoundXp, levelUpLeaders, resetLeaderAbilities, setLeaderAbility } from "./leader";
import { runCombatPhase } from "./center";
import { runCombatResolution } from "./resolution";
import { runRoundStartEffects } from "./aftermath";
import { applyRoundStartMarks } from "./marks";
import { applyRoundResonance, bonusInterestFor, countRoundResonance, payBonusInterest } from "./resonanceRound";
import { mergeUnits, resolveMergedUnit } from "./merge";
import { autoChooseEvolutions, chooseEvolution, evolutionEnabled, markEvolutionsReady } from "./evolution";
import { discardSetSpells, resolvePostCombatSpells, resolvePreCombatSpells, setSpell } from "./spells";
import { clearRoundEffects } from "./preCombat";
import { endWorldEvent, previewWorldEvent, revealWorldEvent } from "./worldEvents";
import { addWorldEventBonusCards, applyWorldEventPlayerEffects } from "./worldEventRound";
import {
  buyCard,
  depositRoundGold,
  finishPurchases,
  payInterest,
  playResources,
  type PurchaseSession,
  startPurchases,
  withdraw,
} from "./economy";
import { checkEndOfRoundVictory, checkPowerVictory } from "./victory";
import { cloneState, emit, type GameState, getPlayer, type Phase, PLAYER_INDICES, type PlayerIndex, type UnitId } from "./state";

/** R-5: Reihenfolge der Phasen einer Runde. */
export const ROUND_PHASES: readonly Phase[] = [
  "roundStart",
  "planning",
  "reveal",
  "leaderAbilities",
  "preCombatSpells",
  "combat",
  "combatResolution",
  "postCombatSpells",
  "cleanup",
  "victoryCheck",
];

/** R-1.7: Prioritätsreihenfolge in Runde r: (r-1) mod 4, … aufsteigend zyklisch. */
export function priorityOrder(round: number): PlayerIndex[] {
  if (!Number.isInteger(round) || round < 1) throw new RangeError(`Runde muss ≥ 1 sein, war ${round}`);
  const n = PLAYER_INDICES.length;
  const start = (round - 1) % n;
  return PLAYER_INDICES.map((_, i) => ((start + i) % n) as PlayerIndex);
}

/** Aktive (nicht ausgeschiedene) Spieler in Prioritätsreihenfolge der laufenden Runde. */
export function activePlayersInPriority(state: GameState): PlayerIndex[] {
  return priorityOrder(state.round).filter((p) => !getPlayer(state, p).eliminated);
}

export type SubmitResult = { ok: true } | { ok: false; reason: RejectionReason };

export type AdvanceResult =
  | { waitingFor: "planning"; players: PlayerIndex[] }
  | { waitingFor: "nothing"; gameOver: true };

export interface AdvanceOptions {
  /** R-7.9: Wer bis jetzt keine Planung eingereicht hat, plant leere Abschnitte. */
  timeout?: boolean;
  /**
   * Beobachter für Werkzeuge und Tests (E16c3, R-19.1): wird am Ende jeder Phase aufgerufen, direkt bevor die
   * nächste beginnt, mit dem Zustand am Phasenende. Darf den Zustand nicht verändern.
   */
  onPhaseEnd?: (state: Readonly<GameState>, phase: Phase) => void;
}

function checkSubmission(state: GameState, player: number): RejectionReason | null {
  if (!PLAYER_INDICES.includes(player as PlayerIndex)) return "unknownPlayer";
  const p = getPlayer(state, player as PlayerIndex);
  if (state.phase !== "planning") return "wrongPhase";
  if (p.eliminated) return "playerEliminated";
  const pending = state.pendingPlanning[player];
  if (pending !== null && pending !== undefined) return "alreadySubmitted";
  return null;
}

function reject(state: GameState, player: number, reason: RejectionReason): SubmitResult {
  // Unbekannte Spieler bekommen kein Ereignis, weil es keinen Spieler gibt, dem es gehört.
  if (PLAYER_INDICES.includes(player as PlayerIndex)) {
    emit(state, { type: "submission_rejected", player: player as PlayerIndex, reason }, [player as PlayerIndex]);
  }
  return { ok: false, reason };
}

/**
 * Prüft die Form einer Planung: ein Objekt mit den Abschnitten `play`, `buy` und `position`, jeweils
 * eine Liste (fehlender Abschnitt = leer). Weitere Felder sind nicht erlaubt. Den Inhalt der Aktionen
 * prüft erst das Ausführen beim Aufdecken.
 */
function normalizePlanning(planning: unknown): Planning | null {
  if (typeof planning !== "object" || planning === null || Array.isArray(planning)) return null;
  const raw = planning as Record<string, unknown>;
  if (Object.keys(raw).some((k) => !(PLANNING_SECTIONS as readonly string[]).includes(k))) return null;
  const result = emptyPlanning();
  for (const section of PLANNING_SECTIONS) {
    const list = raw[section];
    if (list === undefined) continue;
    if (!Array.isArray(list)) return null;
    result[section] = list.map((a) => structuredCopy(a as PlanningAction));
  }
  return result;
}

/**
 * R-5: reicht die eine Planung eines Spielers für diese Runde ein (genau einmal).
 * Die Abschnitte werden erst beim Aufdecken (R-8.1) ausgeführt; bis dahin bleibt der Inhalt privat (R-18.2).
 */
export function submitPlanning(state: GameState, player: number, planning: Partial<Planning>): SubmitResult {
  const problem = checkSubmission(state, player);
  if (problem) return reject(state, player, problem);
  const normalized = normalizePlanning(planning);
  if (!normalized) return reject(state, player, "malformed");
  state.pendingPlanning[player] = normalized;
  const actionCount = PLANNING_SECTIONS.reduce((n, section) => n + normalized[section].length, 0);
  emit(state, { type: "planning_submitted", player: player as PlayerIndex });
  emit(state, { type: "planning_received", player: player as PlayerIndex, actionCount }, [player as PlayerIndex]);
  return { ok: true };
}

function missingPlanning(state: GameState): PlayerIndex[] {
  return activePlayersInPriority(state).filter((p) => state.pendingPlanning[p] === null || state.pendingPlanning[p] === undefined);
}

function enterPhase(state: GameState, phase: Phase): void {
  state.phase = phase;
  emit(state, { type: "phase_started", phase });
}

/**
 * Arbeitet Phasen ab, bis Eingaben fehlen oder die Partie vorbei ist (R-5).
 */
export function advance(state: GameState, data: GameData, options: AdvanceOptions = {}): AdvanceResult {
  let timeout = options.timeout === true;
  const finish = (): void => {
    // W-4 (W1d): neue Seher (ausgespielt, beschworen, zurückgekehrt) sehen das nächste Ereignis am Ende der Phase.
    // Nach dem Aufräumen ist das Ereignis der Runde vorbei, dann passiert nichts mehr.
    previewWorldEvent(state, data);
    options.onPhaseEnd?.(state, state.phase);
  };
  for (;;) {
    switch (state.phase) {
      case "setup":
        finish();
        enterPhase(state, "roundStart");
        break;
      case "roundStart":
        runRoundStart(state, data);
        state.pendingPlanning = PLAYER_INDICES.map(() => null);
        finish();
        enterPhase(state, "planning");
        break;
      case "planning": {
        const missing = missingPlanning(state);
        if (missing.length > 0) {
          if (!timeout) return { waitingFor: "planning", players: missing };
          for (const p of missing) {
            state.pendingPlanning[p] = emptyPlanning();
            emit(state, { type: "submission_timeout", player: p });
          }
        }
        timeout = false;
        finish();
        enterPhase(state, "reveal");
        break;
      }
      case "reveal":
        runReveal(state, data);
        finish();
        enterPhase(state, "leaderAbilities");
        break;
      case "leaderAbilities":
        // R-8.2 (E11c): Anführer-Fähigkeiten nach Kategorien.
        resolveLeaderAbilities(state, data);
        finish();
        enterPhase(state, "preCombatSpells");
        break;
      case "preCombatSpells":
        // R-8.3 (E11b1): Vorkampf-Zauber nach Tempo und Prioritätsreihenfolge.
        resolvePreCombatSpells(state, data);
        finish();
        enterPhase(state, "combat");
        break;
      case "combat":
        // R-6.5: wer jetzt in der Reserve steht, verbringt den Kampf dort.
        markReserveRest(state);
        // R-9: alle Frontkämpfe (E8b) und der Mittelkampf (E9) auf demselben Ausgangszustand.
        runCombatPhase(state, data);
        finish();
        enterPhase(state, "combatResolution");
        break;
      case "combatResolution":
        // R-10 (E12a): Durchbruch, Grundschaden, Beute.
        runCombatResolution(state, data);
        // R-13.3 (E12e): Machtsieg sofort am Ende der Kampfauswertung.
        if (checkPowerVictory(state, data)) {
          finish();
          enterPhase(state, "gameOver");
          break;
        }
        finish();
        enterPhase(state, "postCombatSpells");
        break;
      case "postCombatSpells":
        // R-8.4 (E11a): Nachkampf-Zauber nach Tempo und Prioritätsreihenfolge.
        resolvePostCombatSpells(state, data);
        finish();
        enterPhase(state, "cleanup");
        break;
      case "cleanup":
        runCleanup(state, data);
        finish();
        enterPhase(state, "victoryCheck");
        break;
      case "victoryCheck":
        // R-13.4, R-13.5 (E12e): letzter Spieler, alle ausgeschieden, Rundenlimit.
        if (checkEndOfRoundVictory(state, data)) {
          finish();
          enterPhase(state, "gameOver");
          break;
        }
        finish();
        state.round += 1;
        state.phase = "roundStart";
        emit(state, { type: "round_started" });
        emit(state, { type: "phase_started", phase: "roundStart" });
        break;
      case "gameOver":
        return { waitingFor: "nothing", gameOver: true };
    }
  }
}

/**
 * R-6: Rundenbeginn in der Reihenfolge R-17.4 Resonanz-Gold und -XP, R-17a.1 „pro Runde“-Effekte, R-6.1 Zinsen (danach Bonuszinsen R-17.4), R-6.5 Genesung durch Reserve, R-6.6 Anführer-Aufstieg,
 * R-6.4 Ressourcen. Davor deckt W-1 das Weltereignis der Runde auf (nur mit `features.worldEvents`).
 * R-6.2: Der Rundenvorrat beginnt bei 0; das stellt die Einzahlung am Rundenende sicher (R-12.5).
 * R-6.3: Zu Rundenbeginn wird nicht gezogen; die Hand stammt aus R-4.6 bzw. R-12.6.
 */
function runRoundStart(state: GameState, data: GameData): void {
  // W-1 (W1a): Ereignis der Runde vor allen anderen Wirkungen des Rundenbeginns (nur mit `features.worldEvents`).
  revealWorldEvent(state);
  // W-4 (W1d): Seher sehen das Ereignis der nächsten Runde so früh wie möglich (R-1.9), direkt nach dem Aufdecken.
  previewWorldEvent(state, data);
  // W-2 (W1b): Spieler-Effekte „Rundenbeginn“ des Ereignisses so früh wie möglich (R-1.9), direkt nach dem Aufdecken.
  applyWorldEventPlayerEffects(state, data, "roundStart");
  // R-17.4: Resonanz nach dem Brett am Ende der Vorrunde zählen (vor Genesung und Aufstieg), Gold und
  // Anführer-XP sofort, vor allen anderen Gold-Effekten des Rundenbeginns (F35).
  const resonance = countRoundResonance(state, data);
  applyRoundResonance(state, data, resonance);
  // R-6.1/R-17a.1: „pro Runde“-Effekte vor den Zinsen (F31), Gold in den Rundenvorrat bzw. die Schatzkammer.
  runRoundStartEffects(state, data);
  // R-17a.2: Markierungen „nächste Runde“ (Gold) direkt danach, ebenfalls vor den Zinsen (F32).
  applyRoundStartMarks(state);
  // R-17.4: Bonuszinsen auf derselben Grundlage wie die normalen Zinsen, ausgezahlt danach.
  const bonusInterest = bonusInterestFor(state, resonance);
  payInterest(state, data.config);
  payBonusInterest(state, bonusInterest);
  recoverInReserve(state);
  // R-14.5 (E16c2b): vernichtete Anführer kehren zur übernächsten Planung zurück (nach Resonanz und Genesung).
  returnDestroyedLeaders(state, data);
  levelUpLeaders(state, data.config);
  playResources(state, data);
}

/**
 * R-8.1: alle Planungen werden gleichzeitig wirksam. Jeder Spieler wird in Prioritätsreihenfolge
 * vollständig abgearbeitet, Abschnitt für Abschnitt: `play` (R-7), `buy` (R-11.1, Gold sofort),
 * `position` (R-7b). Die Käufe werden danach gleichzeitig verteilt (R-11.3).
 */
function runReveal(state: GameState, data: GameData): void {
  const order = activePlayersInPriority(state);
  for (const p of order) {
    emit(state, { type: "planning_revealed", player: p, planning: structuredCopy(state.pendingPlanning[p] ?? emptyPlanning()) }, [p]);
  }
  const purchases = startPurchases(state);
  for (const p of order) {
    const planning = state.pendingPlanning[p] ?? emptyPlanning();
    // P29: welche Einheit in dieser Planung in welche verschmolzen ist (nur für die Astwahl, F89).
    const mergedInto = new Map<UnitId, UnitId>();
    for (const section of PLANNING_SECTIONS) {
      planning[section].forEach((action, index) => {
        const reason = executePlanningAction(state, data, purchases, p, section, action, mergedInto);
        if (reason) {
          const type = (action as { type?: unknown } | null)?.type;
          const name = typeof type === "string" ? type : String(type);
          emit(state, { type: "action_rejected", player: p, section, index, action: name, reason }, [p]);
        }
        // R-7.8: Verschmelzen nach jeder Aktion, also schon beim Ausspielen.
        mergeUnits(state, p, data, mergedInto);
      });
      // R-7.7: ohne Wahl der erste Ast, direkt nach dem Ausspielen; E-4: ebenso Ast A für bereite Evolutionen.
      if (section === "play") {
        autoChooseBranch(state, data, p);
        autoChooseEvolutions(state, data, p);
      }
    }
  }
  finishPurchases(purchases, state);
  state.pendingPlanning = PLAYER_INDICES.map(() => null);
}

/**
 * Planungsentwurf für Bots und Werkzeuge (E14): führt die Aktionen **eines** Spielers auf einer Kopie des
 * Zustands genau so aus wie das Aufdecken (R-8.1): Abschnitt für Abschnitt (`play`, `buy`, `position`, R-5),
 * Verschmelzen nach jeder Aktion (R-7.8), automatische Astwahl nach `play` (R-7.7). Angenommene Aktionen
 * landen in `planning`, abgelehnte nicht. Der Originalzustand bleibt unverändert, der Entwurf erzeugt
 * keine Ereignisse im Spiel.
 *
 * Planungen anderer Spieler kennt der Entwurf nicht; beim echten Aufdecken kann eine Aktion daher noch
 * scheitern, z. B. wenn sich Zustände durch frühere Spieler ändern. Heute betrifft die Ausführung anderer
 * Spieler die eigene Planung nicht (Käufe richten sich nach dem Stand zu Rundenbeginn, R-11.3).
 */
export class PlanningDraft {
  /** Arbeitskopie nach den bisher angenommenen Aktionen (ohne Ereignisprotokoll der Partie). */
  readonly state: GameState;
  readonly planning: Planning = emptyPlanning();
  /**
   * Einheiten, die es zu Beginn der Planung schon gab. Nur sie dürfen Bots in Aktionen nennen: IDs neu
   * ausgespielter Einheiten vergibt erst das Aufdecken, und Spieler mit früherer Priorität (R-1.7)
   * bekommen ihre IDs zuerst – die ID aus dem Entwurf wäre dann eine andere.
   */
  readonly initialUnitIds: ReadonlySet<UnitId>;
  private readonly purchases: PurchaseSession;
  /** P29: wie beim Aufdecken – welche Einheit in diesem Entwurf in welche verschmolzen ist (F89). */
  private readonly mergedInto = new Map<UnitId, UnitId>();
  private sectionIndex = 0;

  constructor(
    source: GameState,
    private readonly data: GameData,
    readonly player: PlayerIndex,
  ) {
    if (source.phase !== "planning") throw new RangeError(`Planungsentwurf nur in der Planungsphase, nicht in ${source.phase}`);
    if (getPlayer(source, player).eliminated) throw new RangeError(`Spieler ${player} ist ausgeschieden`);
    this.state = cloneState({ ...source, log: [] });
    this.initialUnitIds = new Set(Object.values(source.units).map((u) => u.id));
    this.purchases = startPurchases(this.state);
  }

  /** Aktueller Abschnitt; frühere Abschnitte sind abgeschlossen. */
  get section(): PlanningSection {
    return PLANNING_SECTIONS[this.sectionIndex] as PlanningSection;
  }

  /** Schließt Abschnitte ab, bis `section` erreicht ist (wie beim Aufdecken: nach `play` die Astwahl). */
  enter(section: PlanningSection): void {
    const target = PLANNING_SECTIONS.indexOf(section);
    if (target < this.sectionIndex) throw new RangeError(`Abschnitt ${section} ist schon abgeschlossen`);
    while (this.sectionIndex < target) {
      if (this.section === "play") {
        autoChooseBranch(this.state, this.data, this.player);
        autoChooseEvolutions(this.state, this.data, this.player);
      }
      this.sectionIndex += 1;
    }
  }

  /** Versucht eine Aktion im aktuellen Abschnitt. `null` = angenommen und übernommen, sonst der Ablehnungsgrund. */
  attempt(action: PlanningAction): RejectionReason | null {
    const reason = executePlanningAction(this.state, this.data, this.purchases, this.player, this.section, action, this.mergedInto);
    if (reason) return reason;
    mergeUnits(this.state, this.player, this.data, this.mergedInto);
    this.planning[this.section].push(structuredCopy(action));
    return null;
  }
}

/** Führt eine Planungsaktion aus. Gibt bei Ablehnung den Grund zurück (R-7). */
function executePlanningAction(
  state: GameState,
  data: GameData,
  purchases: PurchaseSession,
  player: PlayerIndex,
  section: PlanningSection,
  action: PlanningAction,
  mergedInto: ReadonlyMap<UnitId, UnitId>,
): RejectionReason | null {
  if (typeof action !== "object" || action === null) return "malformed";
  if (!isPlanningActionType((action as { type?: unknown }).type)) return "unknownActionType";
  // M5: ohne Schalter gibt es die Aktion nicht (Verhalten exakt wie vor V1b).
  if (action.type === "chooseEvolution" && !evolutionEnabled(data.config)) return "unknownActionType";
  if (!SECTION_ACTIONS[section].includes(action.type)) return "wrongSection";
  switch (action.type) {
    case "buy":
      return buyCard(purchases, state, data, player, action.cardId);
    case "withdraw":
      return withdraw(state, player, action.amount);
    case "playUnit":
      return playUnit(state, data, player, action.cardInstanceId, action.to, action.useAltCost, action.sacrifice);
    case "moveUnit":
      return moveUnit(state, data, player, action.unitId, action.to);
    case "heal":
      return healUnit(state, data, player, action.unitId);
    case "setSpell":
      return setSpell(state, data, player, action.cardInstanceId, action.slot, action.target);
    case "setLeaderAbility":
      return setLeaderAbility(state, data, player, action.target);
    case "chooseBranch":
      return chooseBranch(state, data, player, action.branchId);
    case "chooseEvolution":
      // P29 (E-4, E-5, R-1.9, F89): eine in dieser Planung weggeschmolzene Einheit steht für ihre Ergebnis-Einheit.
      return chooseEvolution(state, data, player, resolveMergedUnit(state, mergedInto, action.unitId), action.branch);
  }
}

/**
 * R-12 Rundenende: R-12.1 (Hand und ausgespielte Ressourcen), R-12.2 (Tokens), R-12.3 (Anführer-XP),
 * R-12.4 (Schilde, Kampf-Buffs und Schlüsselwörter aus Vorkampf-Zaubern), R-12.5 (Gold in die Schatzkammer),
 * R-12.6 (Nachziehen), E-4 (bereite Evolutionen, nach den Anführer-XP); danach kehren Einheiten nach einem Schattenschritt zurück (R-16.6).
 * Noch liegende Zauber gehen auf den Ablagestapel (R-8.6), die gewählte Anführer-Fähigkeit verfällt (R-16.4).
 */
function runCleanup(state: GameState, data: GameData): void {
  discardSetSpells(state);
  resetLeaderAbilities(state);
  clearRoundEffects(state);
  for (const p of state.players) {
    if (p.eliminated) continue;
    if (p.hand.length > 0 || p.played.length > 0) {
      const cards = [...p.hand, ...p.played];
      p.hand = [];
      p.played = [];
      p.discard.push(...cards);
      emit(state, { type: "hand_discarded", player: p.index, cardInstanceIds: [...cards] });
    }
  }
  for (const unit of Object.values(state.units)) {
    if (unit.kind !== "token") continue;
    delete state.units[unit.id];
    emit(state, { type: "token_removed", player: unit.owner, unitId: unit.id });
  }
  grantRoundXp(state, data.config);
  // E-4 (V1b): neue Evolutionsstufen nach Kampfauswertung und Nachkampf-Zaubern werden bereit.
  markEvolutionsReady(state, data);
  // W-2 (W1b): Spieler-Effekte „Rundenende“ des Ereignisses (Gold in die Schatzkammer) und Bonuskarten vor dem Nachziehen.
  applyWorldEventPlayerEffects(state, data, "roundEnd");
  addWorldEventBonusCards(state, data);
  depositRoundGold(state);
  drawEndOfRound(state, data.config);
  // R-16.6 (E11c4): nach dem Aufräumen zurück auf das Ausgangsfeld.
  returnShadowSteppedUnits(state, data);
  // W-1 (W1a): das Ereignis der Runde gilt bis zum Ende des Aufräumens.
  endWorldEvent(state);
}

function structuredCopy<T>(value: T): T {
  if (value === undefined) return null as T;
  return JSON.parse(JSON.stringify(value)) as T;
}
