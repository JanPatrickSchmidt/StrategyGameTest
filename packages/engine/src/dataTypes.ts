/**
 * Typed shapes of the game content in packages/engine/data.
 * The runtime checks for exactly these shapes live in validate.ts;
 * the allowed enum values are defined once here and used by both.
 */

export const CARD_TYPES = ["resource", "unit", "spell", "curse"] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const STATS = [
  "attack",
  "hp",
  "breakthrough",
  "range",
  "armor",
  "attackInterval",
  "moveInterval",
  "manaMax",
] as const;
export type Stat = (typeof STATS)[number];

export const TRIGGERS = [
  "onCombatStart",
  "onManaFull",
  "onDeath",
  "onAllyDeath",
  "onKill",
  "onFrontWin",
  "onRoundStart",
] as const;
export type Trigger = (typeof TRIGGERS)[number];

export const CONDITION_KINDS = ["inReserve", "wonFrontThisRound"] as const;
export type ConditionKind = (typeof CONDITION_KINDS)[number];

export const KEYWORDS = ["firstStrike", "unwoundable", "woundOnKill"] as const;
export type Keyword = (typeof KEYWORDS)[number];

export const DURATIONS = ["combat", "round", "permanent"] as const;
export type Duration = (typeof DURATIONS)[number];

export const UNIT_TARGET_NAMES = [
  "self",
  "currentTarget",
  "currentTargetAndNeighbors",
  "weakestAlly",
  "adjacentAllies",
  "allAllies",
  "alliesInArena",
  "zoneAllies",
  "raceUnits",
  "ownClassUnits",
  "hexEnemies",
  "hexNeighborEnemies",
  "hexAndNeighborEnemies",
  "hexAlly",
  "chosenUnits",
] as const;
export type UnitTargetName = (typeof UNIT_TARGET_NAMES)[number];
export type UnitTarget =
  | UnitTargetName
  | { kind: "nearestEnemies"; count: number }
  | { kind: "alliesInRange"; range: number };

export const PLAYER_TARGETS = ["frontOpponent", "frontOpponentTreasury", "targetPlayer"] as const;
export type PlayerTarget = (typeof PLAYER_TARGETS)[number];

export const TIMINGS = ["now", "nextRound", "roundStart"] as const;
export type Timing = (typeof TIMINGS)[number];

export const GOLD_DESTINATIONS = ["pool", "treasury"] as const;
export type GoldDestination = (typeof GOLD_DESTINATIONS)[number];

export const SUMMON_PLACEMENTS = ["adjacentFree", "zoneFree", "targetHexThenAdjacentFree"] as const;
export type SummonPlacement = (typeof SUMMON_PLACEMENTS)[number];

export const TRASH_SOURCES = ["chosenOwnCards"] as const;
export type TrashSource = (typeof TRASH_SOURCES)[number];

export const COST_MODIFIER_SCOPES = ["raceCards"] as const;
export type CostModifierScope = (typeof COST_MODIFIER_SCOPES)[number];

export const RETURN_LIMITS = ["firstRaceUnitPerCombat", "oncePerUnitPerCombat"] as const;
export type ReturnLimit = (typeof RETURN_LIMITS)[number];

export type Amount =
  | number
  | { kind: "distinctOwnRaces" }
  | { kind: "selfAttackTimes"; factor: number };

export type StatOverride = Partial<Record<Stat, number>>;

export type Effect =
  | { op: "damage"; amount: Amount; target: UnitTarget; wound?: boolean }
  | { op: "heal"; amount: Amount; target: UnitTarget }
  | { op: "shield"; amount: Amount; target: UnitTarget }
  | { op: "buff"; stat: Stat; amount: Amount; duration: Duration; target: UnitTarget }
  | { op: "stun"; ticks: number; target: UnitTarget }
  | { op: "gainMana"; amount: Amount; target: UnitTarget }
  | { op: "startManaPercent"; amount: Amount; target: UnitTarget; class?: string; when?: Timing }
  | {
      op: "summon";
      token: string;
      count: number;
      where: SummonPlacement;
      statOverride?: StatOverride;
      countsForResonance?: boolean;
    }
  | { op: "move"; target: UnitTarget }
  | { op: "wound"; target: UnitTarget }
  | { op: "destroy"; target: UnitTarget }
  | { op: "gainGold"; amount: Amount; when: Timing; to?: GoldDestination }
  | { op: "stealGold"; amount: Amount; from: PlayerTarget }
  | { op: "giveCurse"; to: PlayerTarget }
  | { op: "trash"; from: TrashSource }
  | { op: "gainLeaderXp"; amount: Amount }
  | { op: "grantKeyword"; keyword: Keyword; duration?: Duration; target: UnitTarget }
  | { op: "costModifier"; amount: Amount; appliesTo: CostModifierScope }
  | { op: "returnOnDeath"; hp: number; limit: ReturnLimit; target: UnitTarget }
  | { op: "onFrontWinOfChosen"; effects: Effect[] }
  | { op: "bonusInterest"; perGold: number; amount: number }
  | { op: "bonusXp"; amount: Amount; target: UnitTarget };

export type EffectOp = Effect["op"];

export interface Condition {
  kind: ConditionKind;
}

export interface Ability {
  trigger: Trigger;
  name?: string;
  condition?: Condition;
  effects: Effect[];
}

export const ARENA_SCOPES = ["participating", "own"] as const;
export type ArenaScope = (typeof ARENA_SCOPES)[number];

export const PLAYER_CHOICES = ["neighbors"] as const;
export const MOVE_DESTINATIONS = ["ownFreeHex", "participatingFreeHex"] as const;
/** R-14.8: Bereiche, aus denen eigene Karten gewählt werden dürfen. */
export const OWN_CARD_ZONES = ["deck", "discard"] as const;
export type OwnCardZone = (typeof OWN_CARD_ZONES)[number];

export type TargetSpec =
  | { kind: "hex"; arenas: ArenaScope; mustBeFree?: boolean }
  | { kind: "zone"; arenas: ArenaScope }
  | { kind: "player"; allowed: (typeof PLAYER_CHOICES)[number] }
  | { kind: "ownCards"; max: number; from: OwnCardZone[] }
  | { kind: "moveUnits"; count: number; destination: (typeof MOVE_DESTINATIONS)[number] }
  | { kind: "none" };

export interface UnitStats {
  attack: number;
  hp: number;
  breakthrough: number;
  range: number;
  armor?: number;
  attackInterval?: number;
  moveInterval?: number;
  manaMax?: number;
}

export interface AltCost {
  bloodToll?: number;
  gold?: number;
  sacrifice?: number;
}

interface CardBase {
  id: string;
  name: string;
  cost: number;
  /** starter | basic | kingdom | class:<classId> | token */
  pool: string;
  pileSize?: number;
  buyable?: boolean;
}

export interface ResourceCard extends CardBase {
  type: "resource";
  gold: number;
}

export interface UnitCard extends CardBase {
  type: "unit";
  race: string | null;
  class: string;
  stats: UnitStats;
  keywords?: Keyword[];
  abilities?: Ability[];
  altCost?: AltCost;
  starterFor?: string;
  /** W-4 (W1d): Seher – der Besitzer sieht das Weltereignis der nächsten Runde, solange die Einheit auf dem Brett oder in der Reserve steht. */
  seer?: boolean;
  /** E-3 (V1a): zwei Evolutions-Äste A und B; nur bei Karten-Einheiten, nie bei Tokens (E-1). Fehlt = keine Evolution. */
  evolution?: EvolutionData;
}

/** E-3: die beiden Äste jeder Einheitenkarte. */
export const EVOLUTION_BRANCHES = ["A", "B"] as const;
export type EvolutionBranch = (typeof EVOLUTION_BRANCHES)[number];

/** E-2: Stufen, die ein Ast beschreibt (Stufe 1 ist die Grundform der Karte). */
export const EVOLUTION_STAGES = ["2", "3"] as const;

/**
 * E-3: eine Evolutionsstufe eines Astes. Jede Stufe beschreibt ihre **gesamte** Änderung gegenüber der Grundform
 * der Karte (Stufe 3 ersetzt Stufe 2, sie addiert sich nicht dazu):
 * - `stats`: ganzzahlige Zuschläge auf die ★1-Werte der Karte (auch negativ); `attack`, `hp` und `breakthrough`
 *   skalieren danach mit dem Sternfaktor wie die Grundwerte (E-6: zusätzlich zum Sternfaktor).
 * - `keywords`, `abilities`: zusätzlich zu denen der Karte.
 */
export interface EvolutionStageData {
  name: string;
  stats?: Partial<Record<Stat, number>>;
  keywords?: Keyword[];
  abilities?: Ability[];
}

export interface EvolutionBranchData {
  name: string;
  stages: Record<(typeof EVOLUTION_STAGES)[number], EvolutionStageData>;
}

export interface EvolutionData {
  /** E-7: von Agenten entworfen, Jan überarbeitet sie noch. */
  draft?: boolean;
  branches: Record<EvolutionBranch, EvolutionBranchData>;
}

export interface SpellCard extends CardBase {
  type: "spell";
  slot: "pre" | "post";
  tempo: number;
  target: TargetSpec;
  effects: Effect[];
  condition?: Condition;
}

export interface CurseCard extends CardBase {
  type: "curse";
}

export type CardData = ResourceCard | UnitCard | SpellCard | CurseCard;

export interface RaceData {
  id: string;
  name: string;
  /** Key = number of distinct race cards needed (R-17), value = bonus effects. */
  resonance: Record<string, Effect[]>;
}

export const COMBAT_BEHAVIORS = ["taunt", "default", "backlineJump"] as const;
export type CombatBehavior = (typeof COMBAT_BEHAVIORS)[number];

export interface ClassData {
  id: string;
  name: string;
  combatBehavior: CombatBehavior;
}

/** R-8.2 order categories. */
export const LEADER_CATEGORIES = ["summon", "move", "buff", "damage"] as const;
export type LeaderCategory = (typeof LEADER_CATEGORIES)[number];

export const BRANCH_LEVELS = ["2", "3", "4"] as const;

export interface BranchLevel {
  effects: Effect[];
  zones?: number;
  hexes?: number;
  count?: number;
}

export interface LeaderBranch {
  id: string;
  name: string;
  levels: Record<(typeof BRANCH_LEVELS)[number], BranchLevel>;
}

export interface LeaderActive {
  name: string;
  category: LeaderCategory;
  target: TargetSpec;
  base: { effects: Effect[] };
  branches: LeaderBranch[];
}

export interface LeaderData {
  id: string;
  name: string;
  class: string;
  race: string;
  stats: UnitStats;
  abilities: Ability[];
  active: LeaderActive;
}

/**
 * W-1, W-3 (W1a, `features.worldEvents`): ein Weltereignis aus `events.json`. Es wird zu Rundenbeginn aufgedeckt und
 * gilt für alle bis zum Aufräumen. Wirkungen in `modifiers` (W1b), Inhalte in `data/events.json` (W1c).
 */
/** W-2, W-3 (W1b): Zeitpunkte für Spieler-Effekte eines Weltereignisses. */
export const WORLD_EVENT_EFFECT_TIMES = ["roundStart", "roundEnd"] as const;
export type WorldEventEffectTime = (typeof WORLD_EVENT_EFFECT_TIMES)[number];

/** W-2, W-3 (W1b): Effekt-Bausteine, die ein Weltereignis je Spieler auslösen darf (feste Zahlen, `gainGold` nur `now`). */
export const WORLD_EVENT_EFFECT_OPS = ["gainGold", "gainLeaderXp"] as const;

/**
 * W-2, W-3 (W1b): Rundenwirkung eines Weltereignisses. Jede Wirkung gilt nur in der Runde, in der das Ereignis
 * aufgedeckt ist (vom Rundenbeginn bis zum Ende des Aufräumens), und für alle aktiven Spieler gleich.
 */
export type WorldEventModifier =
  /** Der erste Kauf jedes Spielers in dieser Runde kostet `amount` weniger (nicht unter 0). */
  | { kind: "firstBuyDiscount"; amount: number }
  /** Jeder Sieger einer Front richtet `amount` zusätzlichen Durchbruch-Schaden an (R-10.1). */
  | { kind: "breakthroughBonus"; amount: number }
  /** Das Gold der Belohnung der Mitte wird mit `factor` multipliziert (abgerundet, R-10.4). */
  | { kind: "centerGoldFactor"; factor: number }
  /** Jeder Spieler zieht beim Nachziehen am Ende dieser Runde `amount` Karten mehr (R-12.6). */
  | { kind: "bonusCards"; amount: number }
  /** Effekt-Bausteine für jeden aktiven Spieler zu Rundenbeginn (direkt nach dem Aufdecken) bzw. am Rundenende. */
  | { kind: "playerEffects"; when: WorldEventEffectTime; effects: Effect[] };

export type WorldEventModifierKind = WorldEventModifier["kind"];

export interface WorldEventData {
  id: string;
  name: string;
  /** Von Agenten entworfen (Freigabe von Jan, W-Abschnitt der Spec); Jan überarbeitet noch. */
  draft?: boolean;
  /** W1b: Rundenwirkungen (Standard: keine). */
  modifiers?: WorldEventModifier[];
}
