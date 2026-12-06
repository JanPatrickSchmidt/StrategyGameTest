/**
 * Nur für Tests (P21): Spieldaten mit festen Testwerten für einzelne Einheitenkarten.
 *
 * Regeltests, die mit festen Zahlen rechnen (z. B. „5 Schaden, Panzer 1 → 4 LP Verlust“), sollen nicht bei
 * jedem Balancing-Schritt neue Erwartungen brauchen. Sie setzen die Werte der Karten, die sie benutzen,
 * hier ausdrücklich. Die echten Kartenwerte prüft allein `balancingData.test.ts`.
 *
 * Wird nicht über `index.ts` exportiert.
 */
import { BRANCH_LEVELS, type CardData, type GameData, type LeaderData, type UnitStats } from "./data";

export function withUnitStats(data: GameData, overrides: Readonly<Record<string, Partial<UnitStats>>>): GameData {
  const cards = new Map<string, CardData>(data.cards);
  for (const [id, stats] of Object.entries(overrides)) {
    const card = data.cards.get(id);
    if (!card || card.type !== "unit") throw new Error(`withUnitStats: ${id} ist keine Einheitenkarte`);
    cards.set(id, { ...card, stats: { ...card.stats, ...stats } });
  }
  return { ...data, cards };
}

/**
 * Nur für Tests (B0c3c3b): feste Zahl für den Effekt `effectIndex` der Fähigkeit `abilityIndex` einer Einheitenkarte
 * (z. B. Fähigkeitsschaden des Lehrlings). Der Effekt muss eine Zahl als `amount` haben.
 */
export function withAbilityAmount(data: GameData, cardId: string, amount: number, abilityIndex = 0, effectIndex = 0): GameData {
  const card = data.cards.get(cardId);
  if (!card || card.type !== "unit") throw new Error(`withAbilityAmount: ${cardId} ist keine Einheitenkarte`);
  const abilities = card.abilities ?? [];
  const ability = abilities[abilityIndex];
  const effect = ability?.effects[effectIndex];
  if (!ability || !effect || !("amount" in effect) || typeof effect.amount !== "number") {
    throw new Error(`withAbilityAmount: ${cardId} hat an Stelle ${abilityIndex}/${effectIndex} keinen Effekt mit fester Zahl`);
  }
  const effects = ability.effects.map((e, i) => (i === effectIndex ? { ...effect, amount } : e));
  const newAbilities = abilities.map((a, i) => (i === abilityIndex ? { ...ability, effects } : a));
  const cards = new Map<string, CardData>(data.cards);
  cards.set(cardId, { ...card, abilities: newAbilities });
  return { ...data, cards };
}

/**
 * Nur für Tests (B2b1): feste Zahlen für die Effekte eines Anführer-Asts, je Stufe in der Reihenfolge der Effekte
 * (z. B. Branns „Standhaft“ Stufe 2: `[2, 4]` für +2 Angriff, +4 Leben). Nicht genannte Stufen bleiben unverändert.
 */
export function withLeaderBranchAmounts(
  data: GameData,
  leaderId: string,
  branchId: string,
  amounts: Partial<Readonly<Record<(typeof BRANCH_LEVELS)[number], readonly number[]>>>,
): GameData {
  const leader = data.leaders.get(leaderId);
  const branch = leader?.active.branches.find((b) => b.id === branchId);
  if (!leader || !branch) throw new Error(`withLeaderBranchAmounts: ${leaderId}/${branchId} unbekannt`);
  const levels = { ...branch.levels };
  for (const level of BRANCH_LEVELS) {
    const wanted = amounts[level];
    if (!wanted) continue;
    const old = branch.levels[level];
    if (wanted.length !== old.effects.length) throw new Error(`withLeaderBranchAmounts: ${branchId} Stufe ${level} hat ${old.effects.length} Effekte`);
    const effects = old.effects.map((e, i) => {
      if (!("amount" in e) || typeof e.amount !== "number") throw new Error(`withLeaderBranchAmounts: ${branchId} Stufe ${level} Effekt ${i} ohne feste Zahl`);
      return { ...e, amount: wanted[i] as number };
    });
    levels[level] = { ...old, effects };
  }
  const branches = leader.active.branches.map((b) => (b.id === branchId ? { ...branch, levels } : b));
  const leaders = new Map<string, LeaderData>(data.leaders);
  leaders.set(leaderId, { ...leader, active: { ...leader.active, branches } });
  return { ...data, leaders };
}
