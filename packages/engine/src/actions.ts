/**
 * Eingaben der Spieler: eine Planung pro Runde mit den Abschnitten `play`, `buy` und `position`
 * (R-5, R-7, R-7b, R-11).
 * Käufe und Entnahme: `economy.ts` (E6). Ausspielen, Bewegen, Genesen: `board.ts` (E7a).
 * Alternative Kosten (R-14.6): `board.ts` (E7b). Zauber legen: `spells.ts`, Anführer-Fähigkeit und
 * Astwahl: `leader.ts`, Zielprüfung: `targets.ts` (E7c).
 */
import type { OffsetCoord } from "./hex";
import type { CardInstanceId, FrontZoneName, PlayerIndex, UnitId, UnitLocation } from "./state";

/**
 * R-14.2: Arena, an der der Spieler teilnimmt: `left` = die Frontarena seiner linken Zone, `right` = die
 * Frontarena seiner rechten Zone, `center` = die Mittelarena.
 */
export type ArenaRef = FrontZoneName | "center";

/**
 * R-14.2: ein Feld in einer Arena, in **Arena-Koordinaten**: Frontarena 5 × 6 nach R-3.2 (die Zone des
 * ersten Spielers belegt die Zeilen 0–2, die gedrehte Zone des Gegners die Zeilen 3–5; in der Arena
 * `right` ist der Spieler also der erste, in `left` der zweite), Mittelarena 7 × 7 nach R-3.4.
 */
export interface ArenaHex {
  arena: ArenaRef;
  cell: OffsetCoord;
}

export type ActionTarget =
  | { kind: "none" }
  /** Ein Feld (R-14.2). */
  | ({ kind: "hex" } & ArenaHex)
  /** Mehrere Felder (Ilyra, Ast „Kette“: bis zu `hexes` Felder); ein einzelnes `hex` ist gleichwertig. */
  | { kind: "hexes"; hexes: ArenaHex[] }
  /** Eigene Zonen (Brann: bis zu `zones` Zonen). */
  | { kind: "zone"; arenas: ArenaRef[] }
  | { kind: "player"; player: PlayerIndex }
  /** R-14.8: eigene Karteninstanzen aus Deck oder Ablagestapel. */
  | { kind: "ownCards"; cardInstanceIds: CardInstanceId[] }
  /** Vex (R-16.6): eigene Einheiten auf freie Felder setzen, Ziel in Arena-Koordinaten. */
  | { kind: "moveUnits"; moves: { unitId: UnitId; to: ArenaHex }[] };

export type PlanningAction =
  /** R-7.1 */
  /**
   * R-7.1, R-14.6: `useAltCost` bezahlt mit den alternativen Kosten der Karte; `sacrifice` nennt die
   * Einheiten, die für `sacrifice(n)` geopfert werden (genau n, nur zusammen mit `useAltCost`).
   */
  | { type: "playUnit"; cardInstanceId: CardInstanceId; to: UnitLocation; useAltCost?: boolean; sacrifice?: UnitId[] }
  /** R-7.2 */
  | { type: "moveUnit"; unitId: UnitId; to: UnitLocation }
  /** R-7.3 */
  | { type: "setSpell"; cardInstanceId: CardInstanceId; slot: "pre" | "post"; target: ActionTarget }
  /** R-7.4 */
  | { type: "setLeaderAbility"; target: ActionTarget }
  /** R-7.5 */
  | { type: "heal"; unitId: UnitId }
  /** R-7.6 */
  | { type: "withdraw"; amount: number }
  /** R-7.7 */
  | { type: "chooseBranch"; branchId: string }
  /** E-4 (V1b, nur mit `features.evolution`): Ast einer bereiten Evolution wählen (Stufe 1 → 2). */
  | { type: "chooseEvolution"; unitId: UnitId; branch: string }
  /** R-11.2 */
  | { type: "buy"; cardId: string };

export type PlanningActionType = PlanningAction["type"];

export const PLANNING_ACTION_TYPES: readonly PlanningActionType[] = [
  "playUnit",
  "moveUnit",
  "setSpell",
  "setLeaderAbility",
  "heal",
  "withdraw",
  "chooseBranch",
  "chooseEvolution",
  "buy",
];

/** R-5: Abschnitte der Planung, in dieser Reihenfolge ausgeführt. */
export const PLANNING_SECTIONS = ["play", "buy", "position"] as const;
export type PlanningSection = (typeof PLANNING_SECTIONS)[number];

/**
 * Erlaubte Aktionen je Abschnitt: R-7 (Ausspielen, inklusive Astwahl R-7.7), R-11 (Kaufen),
 * R-7b (Aufstellen, inklusive Anführer-Fähigkeit R-7.4). Entnahme ist in jedem Abschnitt erlaubt (R-7.6).
 */
export const SECTION_ACTIONS: Record<PlanningSection, readonly PlanningActionType[]> = {
  play: ["playUnit", "setSpell", "heal", "chooseBranch", "chooseEvolution", "withdraw"],
  buy: ["buy", "withdraw"],
  position: ["moveUnit", "setLeaderAbility", "withdraw"],
};

/** R-5: die eine Planung eines Spielers pro Runde. */
export interface Planning {
  play: PlanningAction[];
  buy: PlanningAction[];
  position: PlanningAction[];
}

/** R-7.9: leere Planung (Timeout). */
export function emptyPlanning(): Planning {
  return { play: [], buy: [], position: [] };
}

/** Gründe, aus denen eine Eingabe oder Aktion abgelehnt wird. */
export const REJECTION_REASONS = [
  "wrongPhase",
  "playerEliminated",
  "alreadySubmitted",
  "unknownPlayer",
  "malformed",
  "unknownActionType",
  /** R-7.6: Betrag keine positive ganze Zahl. */
  "invalidAmount",
  /** R-7.6: Schatzkammer enthält weniger als den Betrag. */
  "notEnoughTreasury",
  /** R-7 / R-11.2: Rundenvorrat und Schatzkammer reichen nicht. */
  "notEnoughGold",
  /** R-7.1: Karteninstanz ist nicht auf der Hand. */
  "cardNotInHand",
  /** R-7.1: Karte ist keine Einheitenkarte. */
  "notAUnitCard",
  /** R-7.1/R-7.2: Ort existiert nicht (Zone, Feld, Position oder Reserveplatz). */
  "invalidLocation",
  /** R-7.1/R-7.2: Zielfeld ist besetzt. */
  "cellOccupied",
  /** R-3.6: Kapazität erreicht. */
  "capacityExceeded",
  /** R-7.2/R-7.5: Einheit existiert nicht. */
  "unknownUnit",
  /** R-7.2/R-7.5: Einheit gehört einem anderen Spieler. */
  "notOwnUnit",
  /** R-7.2: Einheit steht bereits dort. */
  "sameLocation",
  /** R-7.5: Einheit ist nicht verwundet. */
  "notWounded",
  /** R-11.2: Karten-ID existiert nicht. */
  "unknownCard",
  /** R-11.2: Karte ist nicht kaufbar (Starter, Token, Fluch, fremder Klassen-Pool). */
  "notBuyable",
  /** R-5: Aktion ist in diesem Abschnitt der Planung nicht erlaubt. */
  "wrongSection",
  /** R-11.4: Stapel ist leer. */
  "pileEmpty",
  /** R-11.3: Spieler kauft schon so viele Kopien, wie der Stapel zu Beginn der Runde enthielt. */
  "pileLimitReached",
  /** R-14.8: gewählte Karte ist doppelt, nicht die eigene oder liegt nicht in einem erlaubten Bereich. */
  "invalidCardChoice",
  /** R-14.8: mehr Karten gewählt als `max`. */
  "tooManyCards",
  /** R-14.6: Karte hat keine alternativen Kosten. */
  "noAltCost",
  /** R-14.6 `bloodToll`: zu wenig Leben (der Spieler muss danach noch mindestens 1 Leben haben). */
  "notEnoughLife",
  /** R-14.6 `sacrifice`: Zahl der gewählten Opfer stimmt nicht mit n überein. */
  "wrongSacrificeCount",
  /** R-14.6 `sacrifice`: Opfer doppelt, fremd, unbekannt, Anführer oder Token. */
  "invalidSacrifice",
  /** R-7.3: Karte ist keine Zauberkarte. */
  "notASpellCard",
  /** R-7.3: Slot ist nicht der Slot der Karte (`pre` bzw. `post` laut Kartendaten). */
  "wrongSlot",
  /** R-7.3: alle Plätze dieses Slots sind belegt (`config.spellSlots`). */
  "slotFull",
  /** R-14.2: Ziel passt nicht zur Ziel-Angabe der Karte bzw. Fähigkeit oder liegt außerhalb der erlaubten Arenen. */
  "invalidTarget",
  /** R-14.2: mehr Felder, Zonen oder Einheiten gewählt, als die Fähigkeit erlaubt. */
  "tooManyTargets",
  /** R-7.4: Anführer-Fähigkeit wurde in dieser Runde schon gewählt. */
  "abilityAlreadySet",
  /** R-14.5: der Anführer ist vernichtet und in dieser Planung nicht verfügbar. */
  "leaderUnavailable",
  /** R-7.7: Anführer hat Stufe 2 noch nicht erreicht oder schon einen Ast. */
  "branchNotAvailable",
  /** R-7.7: Ast gehört nicht zu diesem Anführer. E-4: Ast ist weder A noch B. */
  "unknownBranch",
  /** E-4: Einheit hat keine bereite Evolution mit offener Astwahl. */
  "evolutionNotReady",
] as const;
export type RejectionReason = (typeof REJECTION_REASONS)[number];

export function isPlanningActionType(value: unknown): value is PlanningActionType {
  return typeof value === "string" && (PLANNING_ACTION_TYPES as readonly string[]).includes(value);
}
