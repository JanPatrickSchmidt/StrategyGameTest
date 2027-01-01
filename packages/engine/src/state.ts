/**
 * Zustandsmodell einer Partie (E4).
 * Der Zustand ist ein reines, JSON-serialisierbares Objekt. Alle Zustandsänderungen
 * laufen über Engine-Funktionen, die zusätzlich Ereignisse (R-19) ins Protokoll schreiben.
 */
import type { ActionTarget, ArenaHex, Planning, PlanningSection, RejectionReason } from "./actions";
import type { OffsetCoord } from "./hex";
import type { RngState } from "./rng";
import type { CombatEvent } from "./combat";
import type { Effect, EvolutionBranch, GoldDestination, Keyword, LeaderCategory, Stat, Trigger, UnitTarget } from "./dataTypes";

/** R-1.1: genau 4 Spieler, Index 0–3. */
export type PlayerIndex = 0 | 1 | 2 | 3;
export const PLAYER_INDICES: readonly PlayerIndex[] = [0, 1, 2, 3];

export type CardInstanceId = number;
export type UnitId = number;

/** R-5: Phasen einer Runde, plus Aufbau und Spielende. */
export const PHASES = [
  "setup",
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
  "gameOver",
] as const;
export type Phase = (typeof PHASES)[number];

/** R-1.2: ein einzelnes Kartenexemplar mit eigener ID. */
export interface CardInstance {
  id: CardInstanceId;
  cardId: string;
  owner: PlayerIndex;
}

/** R-1.6 Zonen. Frontzonen haben Felder, Mitte und Reserve haben Positionen. */
export type FrontZoneName = "left" | "right";
export type UnitLocation =
  | { zone: FrontZoneName; cell: OffsetCoord }
  | { zone: "center"; position: number }
  | { zone: "reserve"; slot: number };

export type UnitKind = "leader" | "card" | "token";

/** R-1.3 / R-1.4 / R-1.5: Einheit auf dem Brett oder in der Reserve. */
export interface Unit {
  id: UnitId;
  owner: PlayerIndex;
  kind: UnitKind;
  /** Karten-ID (Karten-Einheit, Token) bzw. Anführer-ID (Anführer). */
  sourceId: string;
  /** Karteninstanzen dieser Einheit (leer bei Anführer und Tokens, bis zu 3 nach Verschmelzen). */
  cardInstanceIds: CardInstanceId[];
  stars: 1 | 2 | 3;
  xp: number;
  wounded: boolean;
  location: UnitLocation;
  /**
   * R-6.5: stand die Einheit während des Kampfes der laufenden Runde in der Reserve? Wird zu Beginn der
   * Kampfphase gesetzt, bei jedem späteren Ortswechsel gelöscht und zu Rundenbeginn ausgewertet und zurückgesetzt.
   */
  restedInReserve: boolean;
  /**
   * Dauerhafte Buffs aus Effekten mit `duration: "permanent"` (z. B. Champion der Arena), als fester Zuschlag
   * auf die Kampfwerte nach dem Sternfaktor. Fehlt = keine.
   */
  permanentBuffs?: Partial<Record<Stat, number>>;
  /**
   * R-8.3, R-12.4, R-14.3: Wirkungen aus Vorkampf-Zaubern für alle Kämpfe dieser Runde (Schild, Buffs mit
   * `duration: combat`/`round`, Schlüsselwörter). Verfallen beim Aufräumen. Fehlt = keine.
   */
  roundEffects?: UnitRoundEffects;
  /**
   * Tokens aus Morgras Beschwörung (E11c3): ersetzt die Grundwerte des Tokens (vor Buffs und Resonanz). Fehlt =
   * Werte der Token-Karte.
   */
  statOverride?: Partial<Record<Stat, number>>;
  /** Seelenband (E11c3, R-17.1): dieses Token zählt für die Rassen-Resonanz wie eine Karten-Einheit. */
  countsForResonance?: boolean;
  /**
   * R-16.6 (Vex, E11c4): Die Einheit wurde in dieser Runde vom Schattenschritt auf ein Arena-Feld gesetzt (aus
   * Sicht ihres Besitzers, Arena-Koordinaten, auch gegnerische Hälfte oder beliebiges Feld der Mitte). Sie kämpft
   * in dieser Runde von dort aus; `location` bleibt ihr Ausgangsfeld. Nach dem Aufräumen kehrt sie zurück und das
   * Feld wird gelöscht. Fehlt = steht auf `location`.
   */
  shadowStep?: { hex: ArenaHex };
  /**
   * E-4 (V1b, `features.evolution`): Evolutionszustand. Wird erst gesetzt, wenn die Einheit am Rundenende eine
   * neue Stufe erreicht; fehlt = Stufe 1 ohne Ast und ohne bereite Evolution. Bei ausgeschaltetem Schalter nie gesetzt.
   */
  evolution?: UnitEvolution;
}

/** E-2, E-4: Stufe, gewählter Ast und bereite Evolution einer Einheit. */
export interface UnitEvolution {
  stage: 1 | 2 | 3;
  /** E-4: Ast, gewählt beim Übergang von Stufe 1 zu 2; `null` = noch keiner. */
  branch: EvolutionBranch | null;
  /** E-4: am Rundenende erreichte Stufe, die in der nächsten Planung wirksam wird; `null` = keine bereit. */
  ready: 2 | 3 | null;
}

export interface UnitRoundEffects {
  shield: number;
  buffs: Partial<Record<Stat, number>>;
  keywords: Keyword[];
  /** R-14.2 (E11b3): Lebenspunkte, die die Einheit vor dem Kampf verloren hat; gilt in allen Kämpfen der Runde. */
  damage?: number;
  /** R-14.2 (E11b3): vor dem Kampf besiegt – nimmt in dieser Runde an keinem Kampf teil. */
  defeated?: boolean;
}

export interface LeaderState {
  leaderId: string;
  unitId: UnitId;
  xp: number;
  level: 1 | 2 | 3 | 4;
  branchId: string | null;
  /**
   * R-14.5 (E16c2b): Der Anführer wurde vernichtet und ist nicht auf dem Brett. Er kehrt zu Beginn dieser Runde
   * zurück (Runde der Vernichtung + 2, also zur übernächsten Planung). Bis dahin keine Anführer-Fähigkeit und
   * keine Anführer-XP. Fehlt = Anführer ist verfügbar.
   */
  returnsInRound?: number;
}

/** Boni, die in der nächsten Runde fällig werden (R-6.2, R-6.3, R-10.3/4/6). */
export interface NextRoundBonus {
  /** R-10.4: Bonuskarten beim Nachziehen am Rundenende (R-12.6). */
  cards: number;
}

/**
 * R-17a.2: Markierung für einen Effekt „nächste Runde“. `round` = Runde, in der sie wirkt; danach wird sie
 * gelöscht. `gold` wirkt beim Rundenbeginn, `startMana` beim Kampfbeginn (in allen Kämpfen dieser Runde).
 */
export type RoundMark =
  | { kind: "gold"; round: number; amount: number; to: GoldDestination }
  | { kind: "startMana"; round: number; percent: number; target: UnitTarget; classId: string | null };

/** R-7.3: gelegter Zauber; die Karte hat die Hand verlassen und liegt bis zur Auflösung im Slot (R-8.6). */
export interface SetSpell {
  cardInstanceId: CardInstanceId;
  cardId: string;
  /** Geprüftes Ziel; mehrere Felder stehen immer als `hexes`. */
  target: ActionTarget;
  /**
   * Nur in fremden Sichten (R-18.2a, P8): Anzahl der gewählten eigenen Karten (Läutern), deren Instanzen dort
   * entfernt sind. Im Zustand selbst nie gesetzt.
   */
  hiddenCards?: number;
}

export type SpellSlot = "pre" | "post";

export interface PlayerState {
  index: PlayerIndex;
  life: number;
  power: number;
  treasury: number;
  /** R-6.2: Gold-Vorrat der laufenden Runde. */
  roundGold: number;
  /** Deck, oberste Karte zuerst. */
  deck: CardInstanceId[];
  hand: CardInstanceId[];
  /** R-6.4: in dieser Runde ausgespielte Ressourcen; gehen beim Aufräumen auf den Ablagestapel (R-12.1). */
  played: CardInstanceId[];
  discard: CardInstanceId[];
  /** R-7.3: gelegte Zauber der laufenden Runde je Slot. */
  spells: Record<SpellSlot, SetSpell[]>;
  /**
   * R-7.4: gewählte Anführer-Fähigkeit der laufenden Runde (geprüftes Ziel, `{ kind: "none" }` = bewusst
   * keine). `null` = noch nicht gewählt. Wird beim Rundenende zurückgesetzt.
   */
  leaderAbility: ActionTarget | null;
  /**
   * E11c4b (Vex' „Beute“): verzögerter Auslöser `onFrontWinOfChosen` der in dieser Runde aufgelösten
   * Anführer-Fähigkeit. Gewinnt der Spieler eine Front, an der eine der Einheiten `unitIds` teilnimmt, wirken
   * `effects` einmal je gewonnener Front. Verfällt mit der Fähigkeit beim Aufräumen. Fehlt = keiner.
   */
  chosenFrontWinTrigger?: ChosenFrontWinTrigger;
  leader: LeaderState;
  /** Eigene Stapel des Klassen-Pools (R-4.5): Karten-ID → verbleibende Kopien. */
  classPool: Record<string, number>;
  winStreak: number;
  lossStreak: number;
  centerStreak: number;
  nextRound: NextRoundBonus;
  /** R-17a.2: offene Markierungen „nächste Runde“ in der Reihenfolge ihres Entstehens. */
  roundMarks: RoundMark[];
  eliminated: boolean;
  /** Platzierung, sobald feststehend (1 = beste). */
  placement: number | null;
}

/** E11c4b: vorgemerkter Auslöser `onFrontWinOfChosen` einer Anführer-Fähigkeit (Vex' „Beute“). */
export interface ChosenFrontWinTrigger {
  leaderId: string;
  /** Gewählte Einheiten, die bei der Auflösung gültig waren (auch bei gescheiterter Bewegung, F45c, F46). */
  unitIds: UnitId[];
  effects: Effect[];
}

/** R-19.1: jede Zustandsänderung erzeugt ein Ereignis. */
interface EventBase {
  round: number;
  phase: Phase;
  /** Fehlt = öffentlich. Sonst nur für diese Spieler sichtbar (R-19.3). */
  visibleTo?: PlayerIndex[];
}

export type GameEventPayload =
  /** Öffentlich; ohne Seed (R-18.3, E13), der Seed steht nur in `GameState.seed`. */
  | { type: "game_created"; leaders: string[] }
  | { type: "phase_started"; phase: Phase }
  | { type: "round_started" }
  /** Öffentlich nur, dass eingereicht wurde; der Inhalt bleibt bis zum Aufdecken privat (R-18.2). */
  | { type: "planning_submitted"; player: PlayerIndex }
  /** R-18.2: Eingangsbestätigung mit Aktionszahl, nur für den Besitzer sichtbar. */
  | { type: "planning_received"; player: PlayerIndex; actionCount: number }
  /** R-7.9: keine Planung eingereicht → leere Abschnitte. */
  | { type: "submission_timeout"; player: PlayerIndex }
  | { type: "submission_rejected"; player: PlayerIndex; reason: RejectionReason }
  /**
   * R-8.1: die Planung wird wirksam. Nur für den Besitzer sichtbar (R-18.2): Sie nennt auch abgelehnte
   * Aktionen und damit Handkarten. Öffentlich werden Brett, Zauber und Anführer-Fähigkeit über die Einzelereignisse.
   */
  | { type: "planning_revealed"; player: PlayerIndex; planning: Planning }
  /** R-7: ungültige Aktion wird übersprungen. `index` = Position im Abschnitt `section`. Nur für den Besitzer sichtbar (R-18.2, F52). */
  | {
      type: "action_rejected";
      player: PlayerIndex;
      section: PlanningSection;
      index: number;
      action: string;
      reason: RejectionReason;
    }
  /** R-12.1: Handkarten auf den Ablagestapel (Ablagestapel ist öffentlich, R-18.1). */
  | { type: "hand_discarded"; player: PlayerIndex; cardInstanceIds: CardInstanceId[] }
  /** R-12.2 */
  | { type: "token_removed"; player: PlayerIndex; unitId: UnitId }
  | { type: "supply_created"; piles: Record<string, number> }
  | { type: "class_pool_created"; player: PlayerIndex; piles: Record<string, number> }
  | { type: "cards_created"; player: PlayerIndex; cardInstanceIds: CardInstanceId[] }
  | { type: "unit_placed"; player: PlayerIndex; unitId: UnitId; sourceId: string; kind: UnitKind; location: UnitLocation }
  | { type: "deck_shuffled"; player: PlayerIndex; size: number }
  /** R-12.6: Deck und Ablagestapel zusammen gemischt; `size` = Größe des neuen Decks. */
  | { type: "discard_reshuffled"; player: PlayerIndex; size: number }
  /** R-12.3: Anführer-XP am Rundenende. */
  | { type: "leader_xp_gained"; player: PlayerIndex; amount: number; xp: number }
  /** R-6.6: Anführer steigt eine Stufe auf (bei mehreren Stufen ein Ereignis je Stufe). */
  | { type: "leader_leveled_up"; player: PlayerIndex; level: 2 | 3 | 4; xp: number }
  /**
   * R-14.8: Karten dauerhaft aus dem Spiel entfernt. Öffentlich; fremde Sichten (`eventsFor`, `playerView`)
   * nennen Karten aus dem Deck nicht, sondern nur ihre Anzahl in `hiddenFromDeck` (R-18.2a, P8).
   */
  | {
      type: "cards_trashed";
      player: PlayerIndex;
      cards: { cardInstanceId: CardInstanceId; cardId: string; from: "deck" | "discard" }[];
      /** Nur in fremden Sichten gesetzt: Anzahl der Karten aus dem Deck, die dort aus `cards` entfernt sind. */
      hiddenFromDeck?: number;
    }
  /** Privat: welche Karten gezogen wurden. */
  | { type: "cards_drawn"; player: PlayerIndex; cardInstanceIds: CardInstanceId[] }
  /** Öffentlich: wie viele Karten gezogen wurden (R-18.1 Handgröße). */
  | { type: "cards_drawn_count"; player: PlayerIndex; count: number }
  | { type: "draw_stopped"; player: PlayerIndex; missing: number }
  /** R-6.1: Zinsen in die Schatzkammer. */
  | { type: "interest_paid"; player: PlayerIndex; amount: number; treasury: number }
  /** R-6.4 privat: welche Ressourcen ausgespielt wurden und wie viel Gold sie bringen. */
  | { type: "resources_played"; player: PlayerIndex; cardInstanceIds: CardInstanceId[]; gold: number }
  /** R-6.4 öffentlich: wie viele Karten die Hand dadurch verlassen (R-18.1 Handgröße). */
  | { type: "resources_played_count"; player: PlayerIndex; count: number }
  /** R-7.6: Entnahme aus der Schatzkammer in den Rundenvorrat. */
  | { type: "gold_withdrawn"; player: PlayerIndex; amount: number; treasury: number }
  /** R-10.3: Gold-Gewinn nach der Planung, vollständig in die Schatzkammer. */
  | { type: "gold_gained"; player: PlayerIndex; amount: number; treasury: number }
  /** Gold-Gewinn während der Planung in den Rundenvorrat (R-10.3, letzter Satz). */
  | { type: "round_gold_gained"; player: PlayerIndex; amount: number }
  /** R-11.1: Kauf im Abschnitt `buy`; das Gold wird sofort abgezogen, die Karte folgt beim Verteilen. */
  | {
      type: "purchase_paid";
      player: PlayerIndex;
      cardId: string;
      source: "supply" | "classPool";
      paidFromRoundGold: number;
      paidFromTreasury: number;
      /** W1b: Rabatt des Weltereignisses auf diesen Kauf (nur vorhanden, wenn > 0). */
      discount?: number;
    }
  /** R-11.3: Verteilen beim Aufdecken; die neue Karteninstanz liegt auf dem Ablagestapel. */
  | { type: "card_bought"; player: PlayerIndex; cardId: string; cardInstanceId: CardInstanceId; source: "supply" | "classPool" }
  /** R-11.3: Stapelstand nach den gleichzeitigen Käufen; `created` = zusätzlich erzeugte Kopien. */
  | { type: "pile_changed"; pile: string; owner: PlayerIndex | null; remaining: number; created: number }
  /** R-12.5: übriges Gold des Rundenvorrats in die Schatzkammer. */
  | { type: "gold_deposited"; player: PlayerIndex; amount: number; treasury: number }
  /** R-7.1: Karte verlässt die Hand und wird zur Einheit. */
  | {
      type: "unit_played";
      player: PlayerIndex;
      unitId: UnitId;
      cardInstanceId: CardInstanceId;
      sourceId: string;
      location: UnitLocation;
      paidFromRoundGold: number;
      paidFromTreasury: number;
      /** R-14.6: mit alternativen Kosten bezahlt (Leben und Opfer stehen in eigenen Ereignissen davor). */
      altCost: boolean;
      /** R-17.3: tatsächliche Änderung der Goldkosten durch die Resonanz (z. B. −1, 0 wenn keine). */
      costModifier: number;
    }
  /** R-14.6 `bloodToll`: Leben als Kosten bezahlt. */
  | { type: "life_paid"; player: PlayerIndex; amount: number; life: number; cardInstanceId: CardInstanceId }
  /** R-14.6 `sacrifice`: eigene Karten-Einheit geopfert, ihre Karteninstanzen gehen auf den Ablagestapel. */
  | { type: "unit_sacrificed"; player: PlayerIndex; unitId: UnitId; cardInstanceIds: CardInstanceId[]; from: UnitLocation }
  /**
   * R-14.5 (E16c2a): Einheit vernichtet – sie verlässt das Brett (bzw. die Reserve), ihre Karteninstanzen gehen auf
   * den Ablagestapel ihres Besitzers (leer bei Tokens, die einfach verschwinden). `cardId` = auslösende Karte.
   */
  | {
      type: "unit_destroyed";
      player: PlayerIndex;
      unitId: UnitId;
      kind: UnitKind;
      sourceId: string;
      cardInstanceIds: CardInstanceId[];
      from: UnitLocation;
      cardId: string;
      /** Nur bei Anführern (E16c2b): Runde, zu deren Beginn er zurückkehrt. */
      returnsInRound?: number;
    }
  /** R-6.5: verwundete Einheit ist nach einer ganzen Runde in der Reserve genesen. */
  | { type: "unit_recovered"; player: PlayerIndex; unitId: UnitId }
  /** R-7.2 */
  | { type: "unit_moved"; player: PlayerIndex; unitId: UnitId; from: UnitLocation; to: UnitLocation }
  /** R-7.3: Zauber gelegt, Kosten bezahlt, Ziel festgelegt (öffentlich ab dem Aufdecken, R-8.1). */
  | {
      type: "spell_set";
      player: PlayerIndex;
      cardInstanceId: CardInstanceId;
      cardId: string;
      slot: SpellSlot;
      target: ActionTarget;
      paidFromRoundGold: number;
      paidFromTreasury: number;
      /**
       * Nur in fremden Sichten gesetzt (R-18.2a, P8): bei Ziel `ownCards` sind die gewählten Karten dort
       * entfernt, es bleibt nur ihre Anzahl. Standard bis zur Antwort auf F58: verborgen.
       */
      hiddenCards?: number;
    }
  /** R-8.3/R-8.4: Zauber wird aufgelöst; danach folgen die Ereignisse seiner Effekte. */
  | { type: "spell_resolved"; player: PlayerIndex; cardInstanceId: CardInstanceId; cardId: string; slot: SpellSlot; tempo: number }
  /**
   * R-8.5: Zauber verpufft ohne Wirkung (Kosten bleiben bezahlt). `noValidTarget` = Ziel ungültig geworden
   * (z. B. Ziel-Spieler ausgeschieden), `conditionNotMet` = Bedingung der Karte nicht erfüllt (F37).
   */
  | { type: "spell_fizzled"; player: PlayerIndex; cardInstanceId: CardInstanceId; cardId: string; slot: SpellSlot; reason: "noValidTarget" | "conditionNotMet" }
  /** R-8.3, R-14.3 (E11b1): Vorkampf-Zauber gibt einer Einheit Schild für die Kämpfe dieser Runde. */
  | { type: "unit_shielded"; player: PlayerIndex; unitId: UnitId; amount: number; shield: number; cardId: string }
  /** R-8.3 (E11b1): Buff für die Kämpfe dieser Runde (`duration` aus den Daten). */
  | { type: "unit_buffed"; player: PlayerIndex; unitId: UnitId; stat: Stat; amount: number; duration: "combat" | "round"; cardId: string }
  /** R-8.3 (E11b1): Schlüsselwort für die Kämpfe dieser Runde. */
  | { type: "unit_keyword_granted"; player: PlayerIndex; unitId: UnitId; keyword: Keyword; cardId: string }
  /**
   * R-14.4: Einheit ist verwundet – vor dem Kampf durch einen Zauber (`cardId`, z. B. Frostlanze) oder nach
   * dem Kampf, weil ein Effekt mit `wound` bzw. ein Bezwinger mit `woundOnKill` sie besiegt hat (`arena`).
   */
  | { type: "unit_wounded"; player: PlayerIndex; unitId: UnitId; cardId: string | null; arena: string | null }
  /**
   * R-14.2, R-9.5 (E11b3): Schaden vor dem Kampf (Feuerball). `absorbed` = vom Schild aufgefangen,
   * `hpLoss` nach Panzer, `hp` = verbleibende Lebenspunkte für die Kämpfe dieser Runde.
   */
  | { type: "unit_damaged"; player: PlayerIndex; unitId: UnitId; amount: number; absorbed: number; hpLoss: number; hp: number; cardId: string }
  /** R-14.2 (E11b3): vor dem Kampf besiegt, nimmt in dieser Runde an keinem Kampf teil (bleibt auf dem Brett). */
  | { type: "unit_defeated"; player: PlayerIndex; unitId: UnitId; cardId: string }
  /**
   * R-8.3 (E11b4): Token vor dem Kampf beschworen (Geistertrommel; Morgras Beschwörung, E11c3, mit den optionalen
   * Angaben `statOverride` und `countsForResonance`).
   */
  | {
      type: "unit_summoned";
      player: PlayerIndex;
      unitId: UnitId;
      sourceId: string;
      location: UnitLocation;
      cardId: string;
      statOverride?: Partial<Record<Stat, number>>;
      countsForResonance?: boolean;
    }
  /** R-12.4, R-14.3: Schild, Buffs und Schlüsselwörter aus Vorkampf-Zaubern verfallen beim Aufräumen. */
  | { type: "unit_round_effects_cleared"; player: PlayerIndex; unitId: UnitId }
  /** R-8.6: Zauber verlässt den Slot und geht auf den Ablagestapel. */
  | { type: "spell_discarded"; player: PlayerIndex; cardInstanceId: CardInstanceId; slot: SpellSlot }
  /** R-7.4: Anführer-Fähigkeit gewählt (`{ kind: "none" }` = keine). */
  | { type: "leader_ability_set"; player: PlayerIndex; target: ActionTarget }
  /** R-8.2 (E11c): gewählte Anführer-Fähigkeit löst aus; `branchId` ist auf Stufe 1 `null`. */
  | {
      type: "leader_ability_resolved";
      player: PlayerIndex;
      leaderId: string;
      category: LeaderCategory;
      level: 1 | 2 | 3 | 4;
      branchId: string | null;
    }
  /** R-8.2, analog R-8.5 (F42): Anführer-Fähigkeit ohne gültiges Ziel verpufft. */
  | { type: "leader_ability_fizzled"; player: PlayerIndex; leaderId: string; category: LeaderCategory; reason: "noValidTarget" | "hexConflict" }
  /**
   * R-8.2 (E11c3): Zwei Fähigkeiten derselben Kategorie wollten dasselbe freie Feld belegen; auf diesem Feld
   * scheitern beide. Ein Ereignis je betroffener Fähigkeit, `hex` aus Sicht ihres Spielers.
   */
  | { type: "leader_ability_hex_conflict"; player: PlayerIndex; leaderId: string; hex: ArenaHex }
  /**
   * R-8.2, R-16.6 (E11c4): eine gewählte Bewegung des Schattenschritts findet nicht statt – `hexOccupied`: auf dem
   * Zielfeld steht bei der Auflösung schon eine Einheit (gleich welches Spielers); `unitUnavailable`: die Einheit
   * kämpft in dieser Runde nicht (verwundet, vor dem Kampf besiegt), steht in der Reserve oder gibt es nicht mehr.
   */
  | { type: "leader_ability_move_blocked"; player: PlayerIndex; leaderId: string; unitId: UnitId; hex: ArenaHex; reason: "hexOccupied" | "unitUnavailable" }
  /** R-16.6 (E11c4): Schattenschritt – die Einheit kämpft in dieser Runde von `to` aus (Arena-Feld aus Sicht des Besitzers). */
  | { type: "unit_shadow_stepped"; player: PlayerIndex; unitId: UnitId; from: UnitLocation; to: ArenaHex; cardId: string }
  /** R-16.6 (E11c4): nach dem Aufräumen zurück auf das Ausgangsfeld (belegt: nächstes freies Feld der Zone, sonst Reserve). */
  /** R-14.5 (E16c2b): vernichteter Anführer kehrt zu Rundenbeginn aufs Brett zurück (gleiche Einheiten-ID). */
  | { type: "leader_returned"; player: PlayerIndex; unitId: UnitId; leaderId: string; location: UnitLocation }
  | { type: "unit_returned"; player: PlayerIndex; unitId: UnitId; from: ArenaHex; to: UnitLocation }
  /** E11c4b: Auslöser `onFrontWinOfChosen` vorgemerkt (Vex' „Beute“) für die gewählten Einheiten. */
  | { type: "leader_trigger_armed"; player: PlayerIndex; leaderId: string; trigger: "onFrontWinOfChosen"; unitIds: UnitId[] }
  /** E11c4b: Auslöser `onFrontWinOfChosen` ausgelöst – der Spieler gewann die Front `arena` mit den Einheiten `unitIds`. */
  | { type: "leader_trigger_fired"; player: PlayerIndex; leaderId: string; trigger: "onFrontWinOfChosen"; arena: string; unitIds: UnitId[] }
  /** R-16.4/R-19.1: die gewählte Anführer-Fähigkeit verfällt beim Aufräumen (mit ihr ein vorgemerkter Auslöser). */
  | { type: "leader_ability_cleared"; player: PlayerIndex }
  /** R-7.7: Ast gewählt; `auto` = ohne Wahl der erste Ast. */
  | { type: "branch_chosen"; player: PlayerIndex; branchId: string; auto: boolean }
  /** E-4 (V1b): Einheit hat am Rundenende eine neue Evolutionsstufe erreicht; die Astwahl folgt in der nächsten Planung. */
  | { type: "evolution_ready"; player: PlayerIndex; unitId: UnitId; stage: 2 | 3 }
  /**
   * E-4 (V1b): Einheit entwickelt sich auf `stage` im Ast `branch` (für die Animation, E-8). `auto` = ohne Wahl beim
   * Aufdecken Ast A bzw. Stufe 3 im schon gewählten Ast. Ein Ereignis je Stufe.
   */
  | { type: "unit_evolved"; player: PlayerIndex; unitId: UnitId; stage: 2 | 3; branch: EvolutionBranch; name: string; auto: boolean }
  /**
   * R-15.1: drei gleiche Einheiten verschmolzen. `unitId` ist die verbleibende Einheit (die mit den meisten XP,
   * F25), `mergedUnitIds` alle drei beteiligten Einheiten einschließlich `unitId`.
   */
  | {
      type: "units_merged";
      player: PlayerIndex;
      unitId: UnitId;
      mergedUnitIds: UnitId[];
      sourceId: string;
      stars: 2 | 3;
      xp: number;
      wounded: boolean;
      location: UnitLocation;
      /** E-5 (V1d): übernommener Evolutionszustand; fehlt ohne Evolutionszustand (immer bei Schalter aus). */
      evolution?: UnitEvolution;
    }
  /**
   * R-9.1: simulierter Kampf beginnt; `cell` = Startfeld in Arena-Koordinaten (R-3.2). `hp`, `maxHp` und
   * `shield` sind die Startwerte des Kämpfers (C4a, R-19.2: die Kampfwiedergabe braucht keinen Spielzustand).
   */
  | {
      type: "combat_started";
      arena: string;
      players: PlayerIndex[];
      fighters: { unitId: UnitId; player: PlayerIndex; sourceId: string; cell: OffsetCoord; hp: number; maxHp: number; shield: number }[];
    }
  /** R-9.3 bis R-9.7: Ereignisse der Tick-Simulation mit Arena-Kennung. */
  | (CombatEvent & { arena: string })
  /** R-9.1, R-9.7: Ergebnis einer Front-Paarung (auch ohne Simulation). */
  | {
      type: "front_resolved";
      arena: string;
      first: PlayerIndex;
      second: PlayerIndex;
      outcome: FrontResult["outcome"];
      winner: PlayerIndex | null;
      survivors: UnitId[];
      winnerBreakthrough: number;
    }
  /** R-10.1, R-10.2, R-10.5: Verlierer einer Front verliert Durchbruch des Siegers + Grundschaden. */
  | {
      type: "breakthrough_damage";
      arena: string;
      winner: PlayerIndex;
      loser: PlayerIndex;
      breakthrough: number;
      baseDamage: number;
      /** W1b: zusätzlicher Durchbruch aus dem Weltereignis (nur vorhanden, wenn > 0; in `amount` enthalten). */
      eventBonus?: number;
      amount: number;
      life: number;
    }
  /** R-10.2: Beute des Siegers einer leeren Front (danach `gold_gained`, R-10.3). */
  | { type: "front_loot"; arena: string; player: PlayerIndex; amount: number }
  /** R-10.4: Halteserie eines Spielers, der die Mitte nicht hält, fällt von `previous` auf 0. */
  | { type: "center_streak_reset"; player: PlayerIndex; previous: number }
  /**
   * R-10.4: Halter der Mitte mit neuer Serienlänge und fälliger Belohnung (`cards` = Bonuskarten beim
   * nächsten Nachziehen, R-12.6). Gold folgt als `gold_gained`, Machtpunkte als `power_gained`.
   */
  /** R-10.6: Ausgang der Runde nach den Frontkämpfen und die Serien danach. */
  | {
      type: "round_outcome";
      player: PlayerIndex;
      outcome: "won" | "lost" | "neutral";
      wins: number;
      losses: number;
      winStreak: number;
      lossStreak: number;
    }
  /** R-10.6: Bonusgold der laufenden Serie (danach `gold_gained`, R-10.3). */
  | { type: "streak_gold"; player: PlayerIndex; kind: "win" | "loss"; streak: number; amount: number }
  | { type: "center_held"; player: PlayerIndex; streak: number; gold: number; cards: number; power: number }
  /** Machtpunkte gewonnen; `power` = neuer Stand. */
  | { type: "power_gained"; player: PlayerIndex; amount: number; power: number }
  /** R-13.1: Einheit eines ausgeschiedenen Spielers verlässt das Spiel. */
  | { type: "unit_removed"; player: PlayerIndex; unitId: UnitId; reason: "eliminated" }
  /**
   * R-13.1, R-13.2: Spieler scheidet nach der Kampfauswertung aus. `lifeBefore` = Leben vor dem Schaden der
   * Kampfauswertung dieser Runde, `placement` = Platzierung (geteilt bei Gleichstand).
   */
  | { type: "player_eliminated"; player: PlayerIndex; life: number; lifeBefore: number; power: number; placement: number }
  /**
   * R-13.3–R-13.5: Die Partie ist zu Ende. `reason` = Siegart, `winners` = Spieler auf Platz 1 (bei geteiltem
   * Platz mehrere), `placements` = Platzierung aller Spieler nach Spielerindex.
   */
  | { type: "game_ended"; reason: VictoryReason; winners: PlayerIndex[]; placements: number[] }
  /** R-9.1, R-9.7: Ergebnis des Mittelkampfs (auch ohne Simulation); `holder` = Halter der Mitte. */
  | {
      type: "center_resolved";
      arena: string;
      players: PlayerIndex[];
      outcome: CenterResult["outcome"];
      holder: PlayerIndex | null;
      survivors: UnitId[];
    }
  /** Dauerhafter Buff nach dem Kampf; `total` = gesamter dauerhafter Zuschlag dieses Werts. */
  /** R-10.7, R-17.5: XP für eine überlebende Karten-Einheit; `bonus` = Anteil der Menschen-Resonanz. */
  | { type: "unit_xp_gained"; player: PlayerIndex; unitId: UnitId; amount: number; bonus: number; xp: number; arena: string }
  | { type: "unit_buffed_permanently"; player: PlayerIndex; unitId: UnitId; stat: Stat; amount: number; total: number; sourceUnitId: UnitId }
  /** R-14.7: Fluch aus dem Fluch-Stapel auf den Ablagestapel von `to`; `player` = Spieler, dessen Effekt ihn gibt. */
  | { type: "curse_given"; player: PlayerIndex; to: PlayerIndex; cardId: string; cardInstanceId: CardInstanceId; sourceUnitId: UnitId | null }
  /** `stealGold`: Gold aus der Schatzkammer von `from` in die Schatzkammer von `player` (R-10.3). */
  | { type: "gold_stolen"; player: PlayerIndex; from: PlayerIndex; amount: number; treasury: number; fromTreasury: number; sourceUnitId: UnitId | null }
  /**
   * P14b: Vorgemerkte Kampf-Effekte einer Auslösung im Kampf in `arena` wirken jetzt auf den Spielzustand (nach allen
   * Kämpfen); die folgenden Ereignisse (Gold, Fluch, Stehlen, dauerhafte Buffs, Anführer-XP) gehören dazu.
   * `unitId` = auslösende Einheit, `null` bei einem Kampf-Token, das nicht im Spielzustand steht.
   */
  | { type: "deferred_effects_applied"; player: PlayerIndex; unitId: UnitId | null; sourceId: string; trigger: Trigger; arena: string }
  /** Fähigkeit einer Einheit außerhalb des Kampfes ausgelöst (`onFrontWin`, `onRoundStart`). */
  | { type: "ability_triggered"; player: PlayerIndex; unitId: UnitId; sourceId: string; trigger: Trigger; arena: string | null }
  /** R-17a.2: Markierung „nächste Runde“ gespeichert. */
  | { type: "round_mark_set"; player: PlayerIndex; mark: RoundMark }
  /** R-17a.2: Markierung wirkt (`unitIds` = betroffene Einheiten bei `startMana`, sonst leer). */
  | { type: "round_mark_applied"; player: PlayerIndex; mark: RoundMark; unitIds: UnitId[] }
  /** R-17.2: erreichte Resonanzstufe einer Rasse für die Kämpfe dieser Runde (`unitIds` = betroffene Teilnehmer). */
  | { type: "resonance_active"; player: PlayerIndex; race: string; count: number; tier: number; unitIds: UnitId[] }
  /** R-17.4: Resonanz mit Rundenwirkung wird zu Rundenbeginn ausgewertet (danach folgen Gold- bzw. XP-Ereignisse). */
  | { type: "resonance_round"; player: PlayerIndex; race: string; count: number; tier: number }
  /** R-17.4: Bonuszinsen (`bonusInterest`, Zwerge 4) nach den normalen Zinsen. */
  | { type: "bonus_interest_paid"; player: PlayerIndex; race: string; amount: number; treasury: number }
  /** R-17a.2: Markierung gelöscht (nach dem Wirken oder weil ihre Runde vorbei ist). */
  | { type: "round_mark_cleared"; player: PlayerIndex; mark: RoundMark }
  /**
   * W-1 (W1a): Ereignis-Stapel gemischt – beim Aufbau (`reshuffle: false`) bzw. neu aus den abgelegten Ereignissen,
   * sobald der Stapel leer ist (`reshuffle: true`). Öffentlich nur die Größe, die Reihenfolge bleibt verborgen (W-4).
   */
  | { type: "world_events_shuffled"; size: number; reshuffle: boolean }
  /** W-1 (W1a): Ereignis der Runde aufgedeckt (zu Rundenbeginn, vor allen anderen Wirkungen des Rundenbeginns). */
  | { type: "world_event_revealed"; eventId: string }
  /** W-1 (W1a): Ereignis der Runde endet am Ende des Aufräumens und kommt auf den Ablagestapel der Ereignisse. */
  | { type: "world_event_ended"; eventId: string }
  /** W-2 (W1b): Die Spieler-Effekte des laufenden Weltereignisses wirken jetzt (danach die Ereignisse der Effekte, z. B. `round_gold_gained`). */
  | { type: "world_event_effects_applied"; eventId: string; when: "roundStart" | "roundEnd" }
  /** W-2 (W1b): Jeder aktive Spieler zieht beim Nachziehen dieser Runde `amount` Karten mehr (R-12.6). */
  | { type: "world_event_bonus_cards"; eventId: string; amount: number }
  /**
   * W-4 (W1d): privates Ereignis nur für `player` (R-18, R-19.3) – er hat eine Seher-Einheit auf dem Brett oder in der
   * Reserve und sieht das Ereignis der nächsten Runde (`eventId`, das oberste des Stapels).
   */
  | { type: "world_event_preview"; player: PlayerIndex; eventId: string }
  /** R-7.5 */
  | { type: "unit_healed"; player: PlayerIndex; unitId: UnitId; paidFromRoundGold: number; paidFromTreasury: number };

export type GameEvent = EventBase & GameEventPayload;


/**
 * Ergebnis einer Front-Paarung der laufenden Runde (R-9.1, R-9.7), Grundlage der Kampfauswertung (R-10, E12).
 * `combat` = simuliert, `emptyFront` = nur eine Seite hatte Teilnehmer (R-10.2), `noFight` = keine.
 */
export interface FrontResult {
  round: number;
  /** z. B. `front:0-1`: Zone `right` von `first` gegen Zone `left` von `second` (R-2.3). */
  arena: string;
  first: PlayerIndex;
  second: PlayerIndex;
  outcome: "combat" | "emptyFront" | "noFight";
  /** `null` = Unentschieden. */
  winner: PlayerIndex | null;
  ticks: number;
  /** Teilnehmer beider Seiten nach R-9.1, nach ID aufsteigend. */
  participants: UnitId[];
  /** Überlebende beider Seiten (bei leerer Front alle Einheiten des Siegers), nach ID aufsteigend. */
  survivors: UnitId[];
  /** R-10.1/R-10.2: Summe `breakthrough` der überlebenden Einheiten des Siegers (Tokens zählen), sonst 0. */
  winnerBreakthrough: number;
  /** R-14.4: im Kampf verwundet besiegte Einheiten (ohne Tokens), nach ID aufsteigend; nach dem Kampf verwundet. */
  wounded: UnitId[];
}

/**
 * Ergebnis des Mittelkampfs der laufenden Runde (R-9.1, R-9.7), Grundlage der Mitte-Belohnung (R-10.4, E12).
 * `combat` = simuliert, `uncontested` = nur ein Spieler hatte Teilnehmer, `noFight` = keiner.
 */
export interface CenterResult {
  round: number;
  arena: string;
  /** Spieler mit Teilnehmern, aufsteigend. */
  players: PlayerIndex[];
  outcome: "combat" | "uncontested" | "noFight";
  /** Einziger Spieler mit lebenden Einheiten am Kampfende, sonst `null` (kein Halter). */
  holder: PlayerIndex | null;
  ticks: number;
  /** Teilnehmer nach R-9.1, nach ID aufsteigend. */
  participants: UnitId[];
  /** Überlebende aller Spieler (ohne Simulation alle Teilnehmer), nach ID aufsteigend. */
  survivors: UnitId[];  /** R-14.4: im Kampf verwundet besiegte Einheiten (ohne Tokens), nach ID aufsteigend; nach dem Kampf verwundet. */
  wounded: UnitId[];
}

/**
 * R-13: Siegart. `power` = Machtsieg (R-13.3), `lastPlayer` = letzter Spieler (R-13.4), `allEliminated` = alle
 * übrigen Spieler scheiden in derselben Runde aus (Platz 1 nach R-13.2), `roundLimit` = Rundenlimit (R-13.5).
 */
export type VictoryReason = "power" | "lastPlayer" | "allEliminated" | "roundLimit";

/** R-13: Ergebnis einer beendeten Partie. */
export interface GameResult {
  reason: VictoryReason;
  /** Runde, in der die Partie endete. */
  round: number;
  winners: PlayerIndex[];
}

export interface GameState {
  seed: number;
  rng: RngState;
  /** R-1.7: Runde beginnt bei 1. */
  round: number;
  phase: Phase;
  players: PlayerState[];
  cards: Record<CardInstanceId, CardInstance>;
  units: Record<UnitId, Unit>;
  /** Gemeinsame Stapel: Basisstapel und Königreich (R-4.5). */
  supply: Record<string, number>;
  /** Eingereichte, noch nicht aufgedeckte Planungen der laufenden Runde (null = fehlt). */
  pendingPlanning: (Planning | null)[];
  nextCardInstanceId: CardInstanceId;
  nextUnitId: UnitId;
  /** Ergebnisse der Frontkämpfe der zuletzt gespielten Kampfphase (R-9, für E12). */
  frontResults: FrontResult[];
  /** Ergebnis des Mittelkampfs der zuletzt gespielten Kampfphase (R-9, für E12); `null` vor dem ersten Kampf. */
  centerResult: CenterResult | null;
  /** R-13: Ergebnis der Partie; `null`, solange sie läuft. */
  result: GameResult | null;
  /** Ereignisprotokoll (R-19), in Entstehungsreihenfolge. */
  log: GameEvent[];
  /**
   * W-1 (W1a, `features.worldEvents`): Ereignis-Stapel. Nur bei eingeschaltetem Schalter gesetzt; fehlt sonst, damit
   * der Zustand ohne Schalter exakt gleich bleibt.
   */
  worldEvents?: WorldEventState;
}

/** W-1: verdeckter Stapel (oberstes zuerst), Ereignis der laufenden Runde und abgelegte Ereignisse. */
export interface WorldEventState {
  deck: string[];
  /** Ereignis der laufenden Runde; `null` vor dem ersten Rundenbeginn und nach dem Aufräumen. */
  current: string | null;
  /** Abgelegte Ereignisse in der Reihenfolge des Ablegens (öffentlich). */
  discard: string[];
  /**
   * W-4 (W1d): Spieler, die in dieser Runde das Ereignis der nächsten Runde gesehen haben (Seher, aufsteigend).
   * Wird beim Aufdecken geleert.
   */
  previewedBy: PlayerIndex[];
}

export function emit(state: GameState, payload: GameEventPayload, visibleTo?: PlayerIndex[]): void {
  const event: GameEvent = { round: state.round, phase: state.phase, ...payload };
  if (visibleTo) event.visibleTo = visibleTo;
  state.log.push(event);
}

export function getPlayer(state: GameState, player: PlayerIndex): PlayerState {
  const p = state.players[player];
  if (!p) throw new RangeError(`Spieler ${player} existiert nicht`);
  return p;
}

export function getCard(state: GameState, id: CardInstanceId): CardInstance {
  const c = state.cards[id];
  if (!c) throw new RangeError(`Karteninstanz ${id} existiert nicht`);
  return c;
}

export function getUnit(state: GameState, id: UnitId): Unit {
  const u = state.units[id];
  if (!u) throw new RangeError(`Einheit ${id} existiert nicht`);
  return u;
}

/** Tiefe Kopie eines Zustands (der Zustand ist JSON-serialisierbar). */
export function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}
