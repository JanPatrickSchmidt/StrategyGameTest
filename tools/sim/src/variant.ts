/**
 * Messvarianten für die Simulationsreihe (B2c1): Stellschrauben vorübergehend nur im Speicher ändern,
 * ohne `packages/engine/data/` anzufassen. So lassen sich [TUNING]-Werte (`--set pfad=wert`) und der
 * Durchbruch aller Einheiten (`--breakthrough-factor f`) messen, bevor eine Änderung in die Daten geht.
 * Rein: liefert neue Spieldaten, die übergebenen bleiben unverändert.
 */
import type { CardData, ConfigData, GameData, LeaderData } from "@game/engine";

export interface DataVariant {
  /** Konfigurationswerte nach Pfad in `config.json` (z. B. `powerToWin`, `baseDamage.rampStartsAfterRound`). */
  config: Readonly<Record<string, number>>;
  /** Faktor für `stats.breakthrough` aller Karten und Anführer (gerundet, 0 bleibt 0); null = unverändert. */
  breakthroughFactor: number | null;
  /**
   * B2c2: Einzelwerte von Karten oder Anführern nach `id.pfad` (z. B. `master_thief.stats.breakthrough`,
   * `vex.stats.hp`). Wird nach dem Durchbruch-Faktor angewendet, ein Einzelwert gewinnt also.
   */
  cards?: Readonly<Record<string, number>>;
}

export const EMPTY_VARIANT: DataVariant = { config: {}, breakthroughFactor: null };

export function isEmptyVariant(variant: DataVariant): boolean {
  return Object.keys(variant.config).length === 0 && variant.breakthroughFactor === null && Object.keys(variant.cards ?? {}).length === 0;
}

/** `pfad=wert[,pfad=wert…]` → Einträge; Werte sind endliche Zahlen. */
export function parseConfigOverrides(text: string, into: Record<string, number> = {}): Record<string, number> {
  const result = { ...into };
  for (const part of text.split(",").map((s) => s.trim()).filter((s) => s.length > 0)) {
    const match = /^([A-Za-z0-9_.]+)=(-?\d+(?:\.\d+)?)$/.exec(part);
    if (!match) throw new Error(`--set erwartet pfad=zahl, erhalten: ${part}`);
    result[match[1] as string] = Number(match[2]);
  }
  return result;
}

export function parseBreakthroughFactor(text: string): number {
  if (!/^\d+(?:\.\d+)?$/.test(text) || Number(text) <= 0) throw new Error(`--breakthrough-factor braucht eine Zahl > 0, erhalten: ${text}`);
  return Number(text);
}

/** Neuer Durchbruch-Wert: gerundet (x,5 aufwärts), 0 bleibt 0, ein Wert > 0 bleibt mindestens 1. */
export function scaleBreakthrough(value: number, factor: number): number {
  if (value <= 0) return value;
  return Math.max(1, Math.round(value * factor));
}

/** `id.pfad=wert[,…]` für `--card`; die ID steht vor dem ersten Punkt, danach mindestens ein Pfadteil. */
export function parseCardOverrides(text: string, into: Record<string, number> = {}): Record<string, number> {
  const result = { ...into };
  for (const part of text.split(",").map((s) => s.trim()).filter((s) => s.length > 0)) {
    const match = /^([A-Za-z0-9_]+\.[A-Za-z0-9_.]+)=(-?\d+(?:\.\d+)?)$/.exec(part);
    if (!match) throw new Error(`--card erwartet id.pfad=zahl, erhalten: ${part}`);
    result[match[1] as string] = Number(match[2]);
  }
  return result;
}

function setNumberAt(target: unknown, path: string, value: number, source = "config.json"): void {
  const keys = path.split(".");
  let node: unknown = target;
  for (let i = 0; i < keys.length - 1; i++) {
    if (typeof node !== "object" || node === null) break;
    node = (node as Record<string, unknown>)[keys[i] as string];
  }
  const last = keys[keys.length - 1] as string;
  if (typeof node !== "object" || node === null || typeof (node as Record<string, unknown>)[last] !== "number") {
    throw new Error(`${source === "config.json" ? "--set" : "--card"}: ${path} ist keine Zahl in ${source}`);
  }
  (node as Record<string, unknown>)[last] = value;
}

/** Wendet die Variante an und gibt neue Spieldaten zurück. Unbekannte Pfade werfen einen Fehler. */
export function applyVariant(data: GameData, variant: DataVariant): GameData {
  if (isEmptyVariant(variant)) return data;
  const config = structuredClone(data.config) as ConfigData;
  for (const [path, value] of Object.entries(variant.config)) setNumberAt(config, path, value);
  const factor = variant.breakthroughFactor;
  let cards = data.cards;
  let leaders = data.leaders;
  if (factor !== null) {
    cards = new Map(
      [...data.cards].map(([id, card]): [string, CardData] => {
        if (!("stats" in card)) return [id, card];
        return [id, { ...card, stats: { ...card.stats, breakthrough: scaleBreakthrough(card.stats.breakthrough, factor) } } as CardData];
      }),
    );
    leaders = new Map(
      [...data.leaders].map(([id, leader]): [string, LeaderData] => [
        id,
        { ...leader, stats: { ...leader.stats, breakthrough: scaleBreakthrough(leader.stats.breakthrough, factor) } },
      ]),
    );
  }
  const cardOverrides = Object.entries(variant.cards ?? {});
  if (cardOverrides.length > 0) {
    const cardMap = new Map(cards);
    const leaderMap = new Map(leaders);
    for (const [key, value] of cardOverrides) {
      const dot = key.indexOf(".");
      const id = key.slice(0, dot);
      const path = key.slice(dot + 1);
      if (cardMap.has(id)) {
        const copy = structuredClone(cardMap.get(id)) as CardData;
        setNumberAt(copy, path, value, `Karte ${id}`);
        cardMap.set(id, copy);
      } else if (leaderMap.has(id)) {
        const copy = structuredClone(leaderMap.get(id)) as LeaderData;
        setNumberAt(copy, path, value, `Anführer ${id}`);
        leaderMap.set(id, copy);
      } else {
        throw new Error(`--card: unbekannte Karte oder unbekannter Anführer: ${id}`);
      }
    }
    cards = cardMap;
    leaders = leaderMap;
  }
  return { ...data, config, cards, leaders };
}

/** Kurzbeschreibung für Zusammenfassung und Ordnername, z. B. `powerToWin=7, Durchbruch ×0.5`. */
export function describeVariant(variant: DataVariant): string {
  const parts = Object.entries(variant.config).map(([k, v]) => `${k}=${v}`);
  if (variant.breakthroughFactor !== null) parts.push(`Durchbruch ×${variant.breakthroughFactor}`);
  for (const [k, v] of Object.entries(variant.cards ?? {})) parts.push(`${k}=${v}`);
  return parts.join(", ");
}

/** Ordner-Anhang, z. B. `-powerToWin7-bt0.5`. */
export function variantTag(variant: DataVariant): string {
  const parts = Object.entries(variant.config).map(([k, v]) => `-${k.replace(/\./g, "_")}${v}`);
  if (variant.breakthroughFactor !== null) parts.push(`-bt${variant.breakthroughFactor}`);
  for (const [k, v] of Object.entries(variant.cards ?? {})) parts.push(`-${k.replace(/\.stats\./, "_").replace(/\./g, "_")}${v}`);
  return parts.join("");
}

/**
 * V1e (M5): Spieldaten mit eingeschaltetem bzw. ausgeschaltetem Schalter `features.evolution`, nur im Speicher.
 * Wirkt nur auf Karten mit Ästen (`evolution` in den Kartendaten, E-1). Rein: die übergebenen Daten bleiben unverändert.
 */
export function withEvolution(data: GameData, enabled: boolean): GameData {
  if (data.config.features.evolution === enabled) return data;
  return { ...data, config: { ...data.config, features: { ...data.config.features, evolution: enabled } } };
}

/**
 * W1e (M5): Spieldaten mit eingeschaltetem bzw. ausgeschaltetem Schalter `features.worldEvents`, nur im Speicher
 * (Weltereignisse W-1 bis W-4 aus `data/events.json`). Rein: die übergebenen Daten bleiben unverändert.
 */
export function withWorldEvents(data: GameData, enabled: boolean): GameData {
  if (data.config.features.worldEvents === enabled) return data;
  return { ...data, config: { ...data.config, features: { ...data.config.features, worldEvents: enabled } } };
}
