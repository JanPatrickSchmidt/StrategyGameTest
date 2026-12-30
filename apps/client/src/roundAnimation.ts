/**
 * Wiedergabe einer ganzen Runde auf dem Brett (C4c2b): reine Logik ohne Babylon und ohne Spielzustand.
 *
 * R-19.2: Grundlage sind nur die Abschnitte einer `RoundReplay` (`effectReplay.ts`, also das Ereignisprotokoll) und
 * die Brett-Geometrie. Für jeden Augenblick der Wiedergabe entsteht ein `RoundFrame`:
 * - Vorkampf-Gruppen (Anführer-Fähigkeiten, Vorkampf-Zauber): alle Kämpfer in ihrer Startaufstellung. Was eine
 *   Gruppe bewirkt, ist erst ab ihrem Treffer-Zeitpunkt (`HIT_AT`) zu sehen: Leben, Maximum und Schild zählen bis dahin
 *   ohne ihren Schaden, Lebens-Buff (P15b) bzw. Schild, beschworene Figuren erscheinen erst dann, ein Schattenschritt
 *   gleitet vom alten zum neuen Feld. Einheiten, die nicht kämpfen (z. B. vor dem Kampf besiegt), werden als Brett-Figuren gemeldet
 *   (`boardUnits`) und blenden beim Besiegen aus.
 * - Kämpfe: wie C4c1/C4c2a (`roundFighters`, `combatEffects`).
 * - Nachkampf-Gruppen (Durchbruch, Nachkampf-Zauber): alle Überlebenden im Endbild ihres Kampfs; Durchbruch fliegt
 *   als Geschoss von der Front zur Säule des Verlierers, dort steht der Lebensverlust, und die Säule zeigt ab dem
 *   Treffer das neue Leben (`seatLife`).
 * Wirkungen einer Gruppe: Ring am Wirker (Anführer-Figur bzw. Säule des Zauberers), Strahl zu jedem Ziel, danach
 * aufsteigende Texte (Schaden mit Schild-Anteil, Schild, Buff, Schlüsselwort, verwundet, Beute, blockiert, verpufft).
 * Wirkungen auf Spieler (P14: entfernte Karten, Gold, Fluch, Markierung „nächste Runde“, Stehlen) steigen an der
 * Säule des betroffenen Sitzes auf, bei fremden Sitzen mit Strahl vom Wirker.
 * Wirkungen nach den Kämpfen (P14b): Auslöser einer Einheit (vorgemerkt oder `onFrontWin`) mit Ring an ihrer Figur
 * (sonst Brett-Position, sonst Säule), Vex' Beute am Anführer, dauerhafte Buffs an der Einheit, Anführer-XP an der
 * Säule, Einheiten-XP der Überlebenden je Arena ohne Wirker.
 * Evolutionen (V3c, E-8): goldenes Licht sammelt sich an der Figur, die Figur schwillt an und wechselt beim Treffer
 * in ihre neue Form (`RoundFrame.evolutions`), Licht stiebt auseinander, darüber „Evolution: <Name>“; am Rundenende
 * zeigt eine bereite Evolution ein kleines Glitzern und „Evolution bereit“. Ohne Wirker, Ring und Strahl.
 */
import type { GameData, PlayerIndex, UnitId } from "@game/engine";
import { type BoardLayout, cellOf, locationPosition, seatPillarPosition, type WorldPoint } from "./boardLayout";
import { type CombatReplay } from "./combatReplay";
import type { EffectGroup, EffectStep, ReplaySegment } from "./effectReplay";
import { type AnimatedFighter, arenaName, fixedFighters, roundFighters } from "./replayAnimation";
import { buffText, combatEffects, type CombatEffects, emptyCombatEffects, type EffectTone, keywordText } from "./replayEffects";
import { breakthroughImpact, breakthroughTarget, deathRemains } from "./deathEffects";
import { playerName } from "./stateText";
import type { UnitPlacement } from "./roundPlacements";
import type { FigureShape } from "./unitFigures";
import type { FigureEvolution } from "./figureModel";

/** Anteil der Gruppendauer, bis zu dem der Ring am Wirker läuft. */
export const CAST_END = 0.5;
/** Strahl vom Wirker zum Ziel läuft in diesem Abschnitt der Gruppendauer. */
export const LINE_START = 0.05;
export const LINE_END = 0.4;
/** Ab hier gilt die Wirkung: Zahlen steigen auf, Werte ändern sich, Beschworene erscheinen, Besiegte blenden aus. */
export const HIT_AT = 0.35;
/** Ende der Ringe bei Schild und Beschwörung. */
export const FLASH_END = 0.85;
/** Bis hier gleitet ein Schattenschritt zum neuen Feld. */
export const MOVE_END = 0.6;
/** Höhe der Texte an einer Säule (über der Sitz-Beschriftung). */
export const SEAT_TEXT_HEIGHT = 4.8;
/** V3c: größte Vergrößerung einer Figur beim Formwechsel (Anteil). */
export const EVOLUTION_PULSE_SCALE = 0.18;
/** V3c: so weit hebt sich eine Figur beim Formwechsel (Weltmaß). */
export const EVOLUTION_LIFT = 0.25;

/**
 * V3c: Anschwellen einer Figur beim Fortschritt `fraction` ihrer Evolutionsgruppe: wächst bis zum Formwechsel
 * (`HIT_AT`) auf 1 und klingt bis `FLASH_END` wieder auf 0 ab.
 */
export function evolutionPulse(fraction: number): number {
  if (fraction < 0 || fraction >= FLASH_END) return 0;
  if (fraction < HIT_AT) return ease(fraction / HIT_AT);
  return 1 - ease((fraction - HIT_AT) / (FLASH_END - HIT_AT));
}

export interface RoundCursor {
  /** Index des laufenden Abschnitts; `null` = alles vorbei. */
  index: number | null;
  tick: number;
  fraction: number;
  /** Uhr des laufenden Kampfs (`RoundReplayPlayer.clock()`), sonst `null`. */
  clock: number | null;
}

export interface RoundFrame {
  fighters: AnimatedFighter[];
  effects: CombatEffects;
  /** Einheiten ohne Kampf, die als Brett-Figur gezeigt werden (Deckkraft 0 bis 1). */
  boardUnits: { unit: UnitId; opacity: number }[];
  /**
   * P16: Einheiten ohne Kampf, die erst in dieser Runde auf das Brett kamen (`roundPlacements`). Ort, Form und
   * Leben stammen aus den Ereignissen der Runde, nicht aus der Planungsansicht.
   */
  newUnits: NewBoardUnit[];
  /** Leben je Sitz nach schon gezeigtem Durchbruch-Schaden. */
  seatLife: Map<PlayerIndex, number>;
  /** Arena, auf die die Kamera schaut; `null` = Gesamtansicht. */
  focusArena: string | null;
  /**
   * V3c (E-8): Evolutionsform je Einheit nach den bis jetzt gezeigten Evolutionen dieser Runde; Einheiten ohne Eintrag
   * zeigen ihre Form vor der Runde (Brett-Figur).
   */
  evolutions: Map<UnitId, FigureEvolution>;
  /** V3c: Anschwellen der Figuren, die sich gerade entwickeln (0 = gar nicht, 1 = am stärksten, beim Formwechsel). */
  evolutionPulse: Map<UnitId, number>;
}

/** P16: Brett-Figur einer in dieser Runde neuen Einheit ohne Kampf. */
export interface NewBoardUnit {
  unit: UnitId;
  owner: PlayerIndex;
  shape: FigureShape;
  /** G2a: Quelle (Karten-ID) und Sternstufe für die Figur. */
  sourceId: string;
  stars: 1 | 2 | 3;
  position: WorldPoint;
  hp: number;
  shield: number;
  opacity: number;
}

/** Position einer Einheit ohne Kampf (z. B. Brett-Figur aus der Sicht vor der Runde). */
export type Locate = (unit: UnitId) => WorldPoint | null;

type UnitStep = Extract<EffectStep, { owner: PlayerIndex }>;

function emptyEffects(): CombatEffects {
  return emptyCombatEffects();
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Anteil `age` (0 bis unter 1) eines Fensters [start, end) der Gruppendauer; `null` außerhalb. */
function windowAge(fraction: number, start: number, end: number): number | null {
  if (fraction < start) return null;
  const age = (fraction - start) / (end - start);
  return age >= 1 ? null : age;
}

/** Weltposition eines Felds einer Arena aus Sicht des Besitzers (`left`/`right`/`center`, Arena-Koordinaten). */
export function arenaHexPosition(layout: BoardLayout, owner: PlayerIndex, hex: { arena: string; cell: { col: number; row: number } }): WorldPoint | null {
  const arena =
    hex.arena === "center"
      ? layout.arenas.find((a) => a.kind === "center")
      : layout.arenas.find((a) => a.pair && (hex.arena === "right" ? a.pair.first : a.pair.second) === owner);
  return arena ? (cellOf(arena, hex.cell)?.position ?? null) : null;
}

function combatsOf(segments: readonly ReplaySegment[]): CombatReplay[] {
  return segments.flatMap((s) => (s.kind === "combat" ? [s.replay] : []));
}

function groupsOf(segments: readonly ReplaySegment[], when: "pre" | "post"): EffectGroup[] {
  return segments.flatMap((s) => (s.kind === "effects" && s.when === when ? [s.group] : []));
}

/** Ist die Wirkung der Gruppe `j` bei laufender Gruppe `k` mit Fortschritt `fraction` schon sichtbar? */
function applied(j: number, k: number, fraction: number): boolean {
  return j < k || (j === k && fraction >= HIT_AT);
}

/**
 * Leben, Maximum und Schild einer Figur nach den bis jetzt sichtbaren (`post`) bzw. ohne die noch kommenden (`pre`)
 * Wirkungen. Ein Buff auf Leben (z. B. Kriegsruf, P15b) zählt wie in der Engine (`stats.hp`) für Leben und Maximum.
 */
function adjustValues(f: AnimatedFighter, groups: readonly EffectGroup[], k: number, fraction: number, when: "pre" | "post"): AnimatedFighter {
  let hp = f.hp;
  let maxHp = f.maxHp;
  let shield = f.shield;
  for (const [j, g] of groups.entries()) {
    const shown = applied(j, k, fraction);
    // Vor dem Kampf sind die Startwerte schon „nach allen Wirkungen“: Nicht gezeigte zurückrechnen.
    // Nach dem Kampf sind die Endwerte „vor allen Wirkungen“: Gezeigte abziehen.
    const sign = when === "pre" ? (shown ? 0 : 1) : shown ? -1 : 0;
    if (sign === 0) continue;
    for (const s of g.steps) {
      if (!("owner" in s) || s.unit !== f.unitId) continue;
      if (s.kind === "damage") {
        hp += sign * s.hpLoss;
        shield += sign * s.absorbed;
      } else if (s.kind === "shield") shield -= sign * s.amount;
      else if (s.kind === "buff" && s.stat === "hp") {
        hp -= sign * s.amount;
        maxHp -= sign * s.amount;
      }
    }
  }
  return { ...f, hp, maxHp, shield: Math.max(0, shield) };
}

/** Deckkraft einer Figur, die in Gruppe `j` besiegt wird. */
function defeatOpacity(j: number | undefined, k: number, fraction: number): number {
  if (j === undefined || j > k) return 1;
  if (j < k) return 0;
  return 1 - clamp01((fraction - HIT_AT) / 0.4);
}

function firstGroupWith(groups: readonly EffectGroup[], unit: UnitId, kind: UnitStep["kind"]): { j: number; step: UnitStep } | null {
  for (const [j, g] of groups.entries()) {
    for (const s of g.steps) if ("owner" in s && s.unit === unit && s.kind === kind) return { j, step: s };
  }
  return null;
}

/** P16: Leben und Schild einer neuen Einheit ohne Kampf nach den schon gezeigten Schritten. */
function newUnitValues(placement: UnitPlacement, groups: readonly EffectGroup[], k: number, fraction: number): { hp: number; shield: number } {
  let hp = placement.hp;
  let shield = 0;
  for (const [j, g] of groups.entries()) {
    if (!applied(j, k, fraction)) continue;
    for (const s of g.steps) {
      if (!("owner" in s) || s.unit !== placement.unit) continue;
      if (s.kind === "damage") {
        hp = s.hp;
        shield = Math.max(0, shield - s.absorbed);
      } else if (s.kind === "shield") shield = s.shield;
      else if (s.kind === "buff" && s.stat === "hp") hp += s.amount;
    }
  }
  return { hp: Math.max(0, hp), shield };
}

/** Figuren und Brett-Einheiten während einer Vorkampf- (`pre`) bzw. Nachkampf-Gruppe (`post`). */
function effectFighters(
  layout: BoardLayout,
  segments: readonly ReplaySegment[],
  when: "pre" | "post",
  k: number,
  fraction: number,
  placements: ReadonlyMap<UnitId, UnitPlacement>,
): { fighters: AnimatedFighter[]; boardUnits: { unit: UnitId; opacity: number }[]; newUnits: NewBoardUnit[]; defeated: AnimatedFighter[] } {
  const groups = groupsOf(segments, when);
  const fighters: AnimatedFighter[] = [];
  // G4d: schon ausgeblendete Besiegte, damit Asche und Staub an ihrem Feld bleiben.
  const defeated: AnimatedFighter[] = [];
  for (const replay of combatsOf(segments)) {
    for (const base of fixedFighters(layout, replay, when === "pre" ? "start" : "end")) {
      let f = adjustValues(base, groups, k, fraction, when);
      if (when === "pre") {
        const summon = firstGroupWith(groups, f.unitId, "summon");
        if (summon && summon.j > k) continue;
        if (summon && summon.j === k) {
          const opacity = fraction < HIT_AT ? 0 : clamp01((fraction - HIT_AT) / 0.2);
          if (opacity <= 0) continue;
          f = { ...f, opacity };
        }
        const step = firstGroupWith(groups, f.unitId, "shadowStep");
        if (step && step.j >= k && step.step.kind === "shadowStep") {
          const from = locationPosition(layout, step.step.owner, step.step.from);
          if (from) {
            const t = step.j > k ? 0 : ease(clamp01(fraction / MOVE_END));
            f = { ...f, position: { x: from.x + (f.position.x - from.x) * t, z: from.z + (f.position.z - from.z) * t } };
          }
        }
      } else {
        const opacity = defeatOpacity(firstGroupWith(groups, f.unitId, "defeat")?.j, k, fraction);
        if (opacity <= 0) {
          defeated.push(f);
          continue;
        }
        // G4d: Besiegte sinken ein und zerfallen wie im Kampf.
        f = opacity < 1 ? { ...f, opacity, dying: 1 - opacity } : { ...f, opacity };
      }
      fighters.push(f);
    }
  }
  const shownUnits = new Set(fighters.map((f) => f.unitId));
  const boardUnits: { unit: UnitId; opacity: number }[] = [];
  const newUnits: NewBoardUnit[] = [];
  const seen = new Set<UnitId>();
  for (const g of groups) {
    for (const s of g.steps) {
      if (!("owner" in s) || s.arena !== null || seen.has(s.unit) || shownUnits.has(s.unit)) continue;
      const placement = placements.get(s.unit);
      if (!placement && s.kind === "summon") continue;
      seen.add(s.unit);
      let opacity = defeatOpacity(firstGroupWith(groups, s.unit, "defeat")?.j, k, fraction);
      if (!placement) {
        if (opacity > 0) boardUnits.push({ unit: s.unit, opacity });
        continue;
      }
      // P16: vor der Gruppe ihrer Beschwörung gibt es die Einheit noch nicht, in ihr erscheint sie ab dem Treffer.
      const summon = when === "pre" ? firstGroupWith(groups, s.unit, "summon") : null;
      if (summon && summon.j > k) continue;
      if (summon && summon.j === k) opacity = Math.min(opacity, fraction < HIT_AT ? 0 : clamp01((fraction - HIT_AT) / 0.2));
      const position = locationPosition(layout, placement.owner, placement.location);
      if (opacity <= 0 || !position) continue;
      newUnits.push({ unit: s.unit, owner: placement.owner, shape: placement.shape, sourceId: placement.sourceId, stars: placement.stars, position, ...newUnitValues(placement, groups, k, fraction), opacity });
    }
  }
  return { fighters, boardUnits, newUnits, defeated };
}

/** Texte, die ein Schritt einer Wirkungsgruppe über seinem Ziel erzeugt. */
export function effectStepTexts(step: EffectStep): { text: string; tone: EffectTone }[] {
  switch (step.kind) {
    case "damage": {
      const out: { text: string; tone: EffectTone }[] = [];
      if (step.hpLoss > 0) out.push({ text: `−${step.hpLoss}`, tone: "damage" });
      if (step.absorbed > 0) out.push({ text: `−${step.absorbed} Schild`, tone: "shield" });
      return out;
    }
    case "shield":
      return step.amount > 0 ? [{ text: `+${step.amount} Schild`, tone: "shield" }] : [];
    case "buff":
      return step.amount !== 0 ? [{ text: buffText(step.stat, step.amount), tone: "buff" }] : [];
    case "keyword":
      return [{ text: keywordText(step.keyword), tone: "buff" }];
    case "wound":
      return [{ text: "verwundet", tone: "status" }];
    case "blocked":
      return [{ text: "blockiert", tone: "status" }];
    case "mark":
      return [{ text: "Beute", tone: "buff" }];
    case "breakthrough":
      return [{ text: `−${step.amount} Leben`, tone: "damage" }];
    case "permanentBuff":
      return step.amount !== 0 ? [{ text: `${buffText(step.stat, step.amount)} dauerhaft`, tone: "buff" }] : [];
    case "xp":
      return step.amount > 0 ? [{ text: `+${step.amount} XP`, tone: "buff" }] : [];
    case "evolve":
      return [{ text: `Evolution: ${step.name}`, tone: "buff" }];
    case "evolutionReady":
      return [{ text: "Evolution bereit", tone: "buff" }];
    case "leaderXp":
    case "trash":
    case "gold":
    case "curse":
    case "roundMark":
    case "steal":
      return seatStepTexts(step).map(({ text, tone }) => ({ text, tone }));
    default:
      return [];
  }
}

/** Schritte, die auf einen Spieler wirken und an der Säule seines Sitzes erscheinen (P14). */
export type SeatStep = Extract<EffectStep, { kind: "trash" | "gold" | "curse" | "roundMark" | "steal" | "leaderXp" }>;

export function isSeatStep(step: EffectStep): step is SeatStep {
  return (
    step.kind === "trash" || step.kind === "gold" || step.kind === "curse" || step.kind === "roundMark" || step.kind === "steal" || step.kind === "leaderXp"
  );
}

/**
 * Texte eines Spieler-Schritts je Sitz, an dessen Säule sie aufsteigen (R-19.2). Entfernte Karten erscheinen nur als
 * Anzahl, nie mit Namen (R-18.2a: Karten aus einem fremden Deck kennt die Sicht ohnehin nicht).
 */
export function seatStepTexts(step: SeatStep): { seat: PlayerIndex; text: string; tone: EffectTone }[] {
  switch (step.kind) {
    case "trash":
      return [{ seat: step.player, text: `${step.count} ${step.count === 1 ? "Karte" : "Karten"} entfernt`, tone: "status" }];
    case "gold":
      return [{ seat: step.player, text: `+${step.amount} Gold`, tone: "buff" }];
    case "curse":
      return [{ seat: step.to, text: "+1 Fluch", tone: "damage" }];
    case "roundMark":
      return [
        {
          seat: step.player,
          text: step.mark.kind === "gold" ? `nächste Runde +${step.mark.amount} Gold` : `nächste Runde +${step.mark.percent} % Mana`,
          tone: "buff",
        },
      ];
    case "steal":
      return [
        { seat: step.from, text: `−${step.amount} Gold`, tone: "damage" },
        { seat: step.player, text: `+${step.amount} Gold`, tone: "buff" },
      ];
    case "leaderXp":
      return [{ seat: step.player, text: `+${step.amount} Anführer-XP`, tone: "buff" }];
  }
}

/** Spieler, dem eine Gruppe gehört (Wirker bzw. Sieger des Durchbruchs); `null` bei den XP der Überlebenden. */
function groupPlayer(group: EffectGroup): PlayerIndex | null {
  const source = group.source;
  if (source.kind === "breakthrough") return source.winner;
  if (source.kind === "survivorXp") return null;
  return source.player;
}

/** Ringe, Strahlen und Texte einer Wirkungsgruppe beim Fortschritt `fraction`. */
function groupEffects(
  layout: BoardLayout,
  group: EffectGroup,
  key: string,
  fraction: number,
  fighters: readonly AnimatedFighter[],
  locate: Locate,
): CombatEffects {
  const effects = emptyEffects();
  const byUnit = new Map(fighters.map((f) => [f.unitId, f] as const));
  const unitAt = (unit: UnitId): { position: WorldPoint; shape: FigureShape } | null => {
    const f = byUnit.get(unit);
    if (f) return { position: f.position, shape: f.shape };
    const p = locate(unit);
    return p ? { position: p, shape: "token" } : null;
  };
  const player = groupPlayer(group);
  const source = group.source;
  // Wirker: Anführer-Figur auf dem Brett, sonst die Säule des Spielers; beim Durchbruch die Front.
  let caster: { position: WorldPoint; height?: number; shape: FigureShape } | null = null;
  if (source.kind === "breakthrough") {
    const arena = layout.arenas.find((a) => a.id === source.arena);
    if (arena) caster = { position: arena.center, shape: "token" };
  } else if (source.kind !== "survivorXp" && source.kind !== "evolution") {
    const leader =
      source.kind === "leader" || source.kind === "leaderTrigger"
        ? fighters.find((f) => f.sourceId === source.leaderId && f.player === source.player)
        : undefined;
    const unit = source.kind === "unitTrigger" && source.unit !== null ? unitAt(source.unit) : null;
    if (leader) caster = { position: leader.position, shape: leader.shape };
    else if (unit) caster = unit;
    else {
      const pillar = seatPillarPosition(layout, source.player);
      if (pillar) caster = { position: pillar, height: SEAT_TEXT_HEIGHT, shape: "token" };
    }
  }
  const castAge = windowAge(fraction, 0, CAST_END);
  if (caster && player !== null && castAge !== null && source.kind !== "breakthrough") {
    effects.flashes.push({ key: `${key}:cast`, kind: "ability", position: caster.position, player, age: castAge });
  }
  const lineAge = windowAge(fraction, LINE_START, LINE_END);
  const hitAge = windowAge(fraction, HIT_AT, 1);
  const flashAge = windowAge(fraction, HIT_AT, FLASH_END);
  const stacks = new Map<string, number>();
  const lineTargets = new Set<string>();
  const addText = (anchor: string, position: WorldPoint, shape: FigureShape, height: number | undefined, text: string, tone: EffectTone, n: string): void => {
    if (hitAge === null) return;
    const stack = stacks.get(anchor) ?? 0;
    stacks.set(anchor, stack + 1);
    effects.texts.push({ key: `${key}:${n}`, position, text, tone, stack, shape, age: hitAge, ...(height === undefined ? {} : { height }) });
  };
  const addLine = (anchor: string, to: WorldPoint, kind: "shot" | "ability" | "breakthrough"): void => {
    if (!caster || player === null || lineAge === null || lineTargets.has(anchor)) return;
    lineTargets.add(anchor);
    if (Math.hypot(to.x - caster.position.x, to.z - caster.position.z) < 1e-6) return;
    effects.lines.push({ key: `${key}:line:${anchor}`, kind, from: caster.position, to, player, age: lineAge });
  };
  // G4c: Tintenblüte an jedem Ziel einer Tintenschliere, sobald die Wirkung trifft.
  const bloomAge = windowAge(fraction, HIT_AT, FLASH_END);
  const blooms = new Set<string>();
  const addBloom = (anchor: string, to: WorldPoint): void => {
    if (!caster || player === null || bloomAge === null || blooms.has(anchor)) return;
    if (Math.hypot(to.x - caster.position.x, to.z - caster.position.z) < 1e-6) return;
    blooms.add(anchor);
    effects.spells.push({ key: `${key}:bloom:${anchor}`, kind: "bloom", position: to, age: bloomAge });
  };
  for (const [i, step] of group.steps.entries()) {
    const n = String(i);
    if (step.kind === "breakthrough") {
      const pillar = seatPillarPosition(layout, step.loser);
      if (!pillar) continue;
      // G4d: Glut in hohem Bogen von der Front zur Säule; schlägt vor dem Schaft auf, Funken sprühen zurück.
      if (caster) {
        const target = breakthroughTarget(caster.position, pillar);
        addLine(`seat${step.loser}`, target, "breakthrough");
        const impactAge = windowAge(fraction, LINE_END, 1);
        if (impactAge !== null) effects.remains.push(breakthroughImpact(`${key}:${n}`, caster.position, target, impactAge));
      }
      for (const [j, t] of effectStepTexts(step).entries()) addText(`seat${step.loser}`, pillar, "token", SEAT_TEXT_HEIGHT, t.text, t.tone, `${n}:${j}`);
      continue;
    }
    if (isSeatStep(step)) {
      for (const [j, t] of seatStepTexts(step).entries()) {
        const pillar = seatPillarPosition(layout, t.seat);
        if (!pillar) continue;
        addLine(`seat${t.seat}`, pillar, "shot");
        addText(`seat${t.seat}`, pillar, "token", SEAT_TEXT_HEIGHT, t.text, t.tone, `${n}:${j}`);
      }
      continue;
    }
    if (step.kind === "blocked") {
      const position = player === null ? null : arenaHexPosition(layout, player, step.hex);
      if (!position) continue;
      for (const [j, t] of effectStepTexts(step).entries()) addText(`hex${i}`, position, "token", undefined, t.text, t.tone, `${n}:${j}`);
      continue;
    }
    if (step.kind === "mark") {
      for (const unit of step.units) {
        const at = unitAt(unit);
        if (!at) continue;
        addLine(`u${unit}`, at.position, "ability");
        addBloom(`u${unit}`, at.position);
        addText(`u${unit}`, at.position, at.shape, undefined, "Beute", "buff", `${n}:${unit}`);
      }
      continue;
    }
    if (step.kind === "summon") {
      const at = unitAt(step.unit)?.position ?? locationPosition(layout, step.owner, step.location);
      if (!at) continue;
      addLine(`u${step.unit}`, at, "ability");
      if (flashAge !== null) effects.flashes.push({ key: `${key}:${n}:summon`, kind: "summon", position: at, player: step.owner, age: flashAge });
      continue;
    }
    if (step.kind === "defeat") {
      // G4d: Asche und Staub, wo die Einheit besiegt wird (ab dem Treffer, Verzögerungen als Anteil der Gruppe).
      const at = unitAt(step.unit);
      if (!at) continue;
      for (const r of deathRemains(`${key}:${n}:defeat`, at.position)) {
        const age = windowAge(fraction, HIT_AT + r.delay * 0.01, 1);
        if (age !== null) effects.remains.push({ ...r.burst, age });
      }
      continue;
    }
    if (step.kind === "shadowStep") continue;
    const at = unitAt(step.unit);
    if (!at) continue;
    if (step.kind === "evolve" || step.kind === "evolutionReady") {
      // V3c: Licht an der Figur über die ganze Gruppe (sammelt sich bis zum Formwechsel, stiebt danach auseinander).
      const glowAge = windowAge(fraction, 0, 1);
      if (glowAge !== null) effects.flashes.push({ key: `${key}:${n}:${step.kind}`, kind: step.kind, position: at.position, player: step.owner, age: glowAge });
      for (const [j, t] of effectStepTexts(step).entries()) addText(`u${step.unit}`, at.position, at.shape, undefined, t.text, t.tone, `${n}:${j}`);
      continue;
    }
    addLine(`u${step.unit}`, at.position, "ability");
    addBloom(`u${step.unit}`, at.position);
    if (step.kind === "shield" && step.amount > 0 && flashAge !== null) {
      effects.flashes.push({ key: `${key}:${n}:shield`, kind: "shield", position: at.position, player: step.owner, age: flashAge });
    }
    for (const [j, t] of effectStepTexts(step).entries()) addText(`u${step.unit}`, at.position, at.shape, undefined, t.text, t.tone, `${n}:${j}`);
  }
  if (group.outcome === "fizzled" && caster) addText("caster", caster.position, caster.shape, caster.height, "verpufft", "status", "fizzled");
  return effects;
}

/** Leben je Sitz nach dem bis jetzt gezeigten Durchbruch-Schaden. */
function seatLives(segments: readonly ReplaySegment[], index: number, fraction: number): Map<PlayerIndex, number> {
  const lives = new Map<PlayerIndex, number>();
  for (const [i, s] of segments.entries()) {
    if (i > index || s.kind !== "effects") continue;
    if (i === index && fraction < HIT_AT) continue;
    for (const step of s.group.steps) if (step.kind === "breakthrough") lives.set(step.loser, step.life);
  }
  return lives;
}

/**
 * V3c (E-8): Evolutionsform je Einheit nach den bis zur Abspielposition gezeigten Evolutionen (in Abschnittsreihenfolge,
 * die laufende Gruppe ab ihrem Formwechsel `HIT_AT`); dazu das Anschwellen der Figuren der laufenden Gruppe.
 */
function shownEvolutions(segments: readonly ReplaySegment[], index: number, fraction: number): { evolutions: Map<UnitId, FigureEvolution>; pulse: Map<UnitId, number> } {
  const evolutions = new Map<UnitId, FigureEvolution>();
  const pulse = new Map<UnitId, number>();
  for (const [i, s] of segments.entries()) {
    if (i > index || s.kind !== "effects") continue;
    for (const step of s.group.steps) {
      if (step.kind !== "evolve") continue;
      if (i === index) {
        const p = evolutionPulse(fraction);
        if (p > 0) pulse.set(step.unit, p);
        if (fraction < HIT_AT) continue;
      }
      evolutions.set(step.unit, { stage: step.stage, branch: step.branch });
    }
  }
  return { evolutions, pulse };
}

/** Index einer Gruppe unter den Gruppen gleicher Art (`pre`/`post`). */
function groupIndex(segments: readonly ReplaySegment[], index: number, when: "pre" | "post"): number {
  return segments.slice(0, index).filter((s) => s.kind === "effects" && s.when === when).length;
}

/**
 * Alles, was das Brett an der Abspielposition `cursor` eines `RoundReplayPlayer` zeigt (R-19.2: nur aus den
 * Abschnitten). `locate` liefert die Position einer Einheit, die nicht kämpft (Brett-Figur vor der Runde);
 * `placements` (P16, `roundPlacements`) die Einheiten, die erst in dieser Runde auf das Brett kamen.
 */
export function roundFrame(
  layout: BoardLayout,
  segments: readonly ReplaySegment[],
  cursor: RoundCursor,
  locate: Locate,
  placements: ReadonlyMap<UnitId, UnitPlacement> = new Map(),
): RoundFrame {
  const empty: RoundFrame = {
    fighters: [],
    effects: emptyEffects(),
    boardUnits: [],
    newUnits: [],
    seatLife: new Map(),
    focusArena: null,
    evolutions: new Map(),
    evolutionPulse: new Map(),
  };
  if (cursor.index === null) return empty;
  const segment = segments[cursor.index];
  if (!segment) return empty;
  const seatLife = seatLives(segments, cursor.index, cursor.fraction);
  const { evolutions, pulse: evolutionPulse } = shownEvolutions(segments, cursor.index, segment.kind === "effects" ? cursor.fraction : 0);
  if (segment.kind === "combat") {
    const combats = combatsOf(segments);
    const combatIndex = combats.indexOf(segment.replay);
    const fighters = roundFighters(layout, combats, { index: combatIndex, tick: cursor.tick, fraction: cursor.fraction, clock: cursor.clock });
    const clock = cursor.clock;
    const effects = clock === null ? emptyEffects() : combatEffects(layout, segment.replay, Math.floor(clock), clock - Math.floor(clock));
    return { fighters, effects, boardUnits: [], newUnits: [], seatLife, focusArena: segment.replay.arena, evolutions, evolutionPulse };
  }
  const k = groupIndex(segments, cursor.index, segment.when);
  const { fighters, boardUnits, newUnits, defeated } = effectFighters(layout, segments, segment.when, k, cursor.fraction, placements);
  // P16: neue Einheiten stehen an ihrem Ort aus den Ereignissen der Runde, alle anderen am Ort vor der Runde.
  const placedLocate: Locate = (unit) => {
    const placement = placements.get(unit);
    if (placement) return locationPosition(layout, placement.owner, placement.location);
    return locate(unit);
  };
  const effects = groupEffects(layout, segment.group, `${segment.when}${k}`, cursor.fraction, [...fighters, ...defeated], placedLocate);
  return { fighters, effects, boardUnits, newUnits, seatLife, focusArena: evolutionFocus(segment.group), evolutionPulse, evolutions };
}

/**
 * V3c: Kamera einer Evolutionsgruppe – fährt an die Arena heran, wenn alle Einheiten der Gruppe dort kämpfen (sonst
 * Gesamtansicht wie bei allen anderen Wirkungsgruppen).
 */
function evolutionFocus(group: EffectGroup): string | null {
  if (group.source.kind !== "evolution") return null;
  const arenas = new Set(group.steps.map((s) => ("owner" in s ? s.arena : null)));
  const [only] = [...arenas];
  return arenas.size === 1 && only !== undefined ? only : null;
}

/** Name des Auslösers einer Gruppe, z. B. „Fähigkeit von Ilyra (Bot 2)“ oder „Zauber „Feuerball“ (Du)“. */
export function effectGroupTitle(data: GameData, group: EffectGroup, viewer: PlayerIndex): string {
  const source = group.source;
  if (source.kind === "breakthrough") {
    const amount = group.steps.find((s) => s.kind === "breakthrough");
    const lost = amount && amount.kind === "breakthrough" ? `: ${playerName(source.loser, viewer)} ${source.loser === viewer ? "verlierst" : "verliert"} ${amount.amount} Leben` : "";
    return `Durchbruch an der Front ${arenaName(source.arena, viewer)}${lost}`;
  }
  if (source.kind === "survivorXp") return `Erfahrung nach dem Kampf ${arenaName(source.arena, viewer)}`;
  const who = playerName(source.player, viewer);
  if (source.kind === "evolution") return `${evolutionTitle(group)} (${who})`;
  const leaderName = (id: string): string => data.leaders.get(id)?.name ?? id;
  let base: string;
  if (source.kind === "leader") base = `Fähigkeit von ${leaderName(source.leaderId)} (${who})`;
  else if (source.kind === "spell") base = `Zauber „${data.cards.get(source.cardId)?.name ?? source.cardId}“ (${who})`;
  else if (source.kind === "leaderTrigger") base = `Frontsieg mit gewählten Einheiten: ${leaderName(source.leaderId)} (${who})`;
  else {
    const name = data.cards.get(source.sourceId)?.name ?? data.leaders.get(source.sourceId)?.name ?? source.sourceId;
    base = `${source.deferred ? "Nach dem Kampf" : "Frontsieg"}: „${name}“ (${who})`;
  }
  return group.outcome === "fizzled" ? `${base} – verpufft` : base;
}

/**
 * V3c: Titel einer Evolutionsgruppe, z. B. „Evolution: Wächter“, „Evolution: Wächter, Hexer“ (mehrere Einheiten) oder
 * „Evolution bereit: 2 Einheiten“; enthält die Gruppe beides, zuerst die Evolutionen.
 */
function evolutionTitle(group: EffectGroup): string {
  const names = group.steps.flatMap((s) => (s.kind === "evolve" ? [s.name] : []));
  const ready = group.steps.filter((s) => s.kind === "evolutionReady").length;
  const parts: string[] = [];
  if (names.length > 0) parts.push(`Evolution: ${names.join(", ")}`);
  if (ready > 0) parts.push(`Evolution bereit: ${ready} ${ready === 1 ? "Einheit" : "Einheiten"}`);
  return parts.length > 0 ? parts.join(" · ") : "Evolution";
}

/**
 * Statuszeile der Wiedergabe für eine ganze Runde, z. B. „Vor den Kämpfen 1 von 3: Fähigkeit von Ilyra (Bot 2)“,
 * „Kampf 2 von 3: Mitte“ (nach dem letzten Tick „Kampf 2 von 3: Mitte · entschieden“) oder
 * „Nach den Kämpfen 1 von 1: Durchbruch an der Front …“. G1g2: ohne Sekunden-Angabe; den Fortschritt zeigt der
 * Balken daneben (`replayProgressLabel`).
 */
export function roundStatusText(data: GameData, segments: readonly ReplaySegment[], cursor: RoundCursor, viewer: PlayerIndex): string {
  if (cursor.index === null) return segments.length === 0 ? "Nichts abzuspielen in dieser Runde." : "Wiedergabe beendet.";
  const segment = segments[cursor.index];
  if (!segment) return "";
  if (segment.kind === "combat") {
    const combats = combatsOf(segments);
    const n = combats.indexOf(segment.replay);
    const decided = cursor.clock !== null && cursor.clock >= segment.replay.endTick;
    return `Kampf ${n + 1} von ${combats.length}: ${arenaName(segment.replay.arena, viewer)}${decided ? " · entschieden" : ""}`;
  }
  const total = groupsOf(segments, segment.when).length;
  const k = groupIndex(segments, cursor.index, segment.when);
  const label = segment.when === "pre" ? "Vor den Kämpfen" : "Nach den Kämpfen";
  return `${label} ${k + 1} von ${total}: ${effectGroupTitle(data, segment.group, viewer)}`;
}

/** G1g2: Beschriftung des Fortschrittsbalkens der Wiedergabe, z. B. „Runde zu 40 % abgespielt“ (ganze Prozent). */
export function replayProgressLabel(progress: number): string {
  const percent = Math.round(Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0)) * 100);
  return `Runde zu ${percent} % abgespielt`;
}
