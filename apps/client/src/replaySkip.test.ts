/**
 * G4e: Tempo und Überspringen mit den Kampf-Effekten aus G4a–G4d. Alles, was die Wiedergabe zeichnet, ist eine reine
 * Funktion der Abspielposition (`roundFrame`); die Tests prüfen an echten Bot-Partien, dass Tempo und Überspringen nur
 * die Position ändern und dass beim Wechsel zum nächsten Abschnitt keine Wirkung des vorigen stehen bleibt oder
 * abrupt abreißt.
 */
import { describe, expect, it } from "vitest";
import { type GameEvent, loadGameData, playerView } from "@game/engine";
import { buildBoardLayout, frontPairsFor } from "./boardLayout";
import { END_PAUSE_MS, REPLAY_SPEEDS } from "./combatReplay";
import { EFFECT_GROUP_MS, RoundReplayPlayer, roundReplay } from "./effectReplay";
import { combatEffectHorizon, combatEffects, type CombatEffects, effectParticles } from "./replayEffects";
import { roundFrame, type RoundFrame } from "./roundAnimation";
import { GameSession, HUMAN } from "./session";

const data = loadGameData();
const layout = buildBoardLayout({ ...data.config.arenas, reserveSlots: data.config.reserveSlots, hexSize: 1 }, frontPairsFor([false, false, false, false]), 4);

function playedLog(seed: number, rounds: number): GameEvent[] {
  const session = new GameSession(data, { seed });
  for (let i = 0; i < rounds && session.status === "waitingForHuman"; i++) session.autopilot();
  return playerView(session.state, HUMAN).log;
}

/** Runden aus zwei Partien mit Vorkampf-Wirkungen, mehreren Kämpfen, Toden und Durchbrüchen. */
const CASES: { log: GameEvent[]; round: number }[] = [1, 7].flatMap((seed) => {
  const log = playedLog(seed, 8);
  return [1, 3, 5, 7].map((round) => ({ log, round }));
});

const newPlayer = (c: (typeof CASES)[number]): RoundReplayPlayer => new RoundReplayPlayer(roundReplay(data, c.log, c.round));
const frameOf = (p: RoundReplayPlayer): RoundFrame => roundFrame(layout, p.segments, { ...p.position(), clock: p.clock() }, () => ({ x: 0, z: 0 }));

/** Alle Schlüssel der Wirkungen eines Bildes (Texte, Linien, Ringe, Ausstöße, Hiebspuren, Zauber, Reste). */
function effectKeys(effects: CombatEffects): string[] {
  return [
    ...effects.texts.map((e) => e.key),
    ...effects.lines.map((e) => e.key),
    ...effects.flashes.map((e) => e.key),
    ...effects.bursts.map((e) => e.key),
    ...effects.slashes.map((e) => e.key),
    ...effects.dust.map((e) => e.key),
    ...effects.spells.map((e) => e.key),
    ...effects.remains.map((e) => e.key),
  ];
}

/** Größtes Teilchen eines Bildes (0 = nichts zu sehen). */
function largestParticle(effects: CombatEffects): number {
  return Math.max(0, ...effectParticles(effects).map((p) => p.size));
}

function segmentMs(p: RoundReplayPlayer): number {
  const s = p.segment;
  if (!s) return 0;
  return s.kind === "effects" ? EFFECT_GROUP_MS : (s.replay.endTick + 1) * 50 + END_PAUSE_MS;
}

describe("G4e: Tempo und Überspringen mit Effekten", () => {
  it("die Testrunden enthalten Kämpfe, Wirkungsgruppen und Teilchen", () => {
    let combats = 0;
    let groups = 0;
    for (const c of CASES) {
      for (const s of newPlayer(c).segments) s.kind === "combat" ? combats++ : groups++;
    }
    expect(combats).toBeGreaterThan(10);
    expect(groups).toBeGreaterThan(20);
  });

  it("G4e: 0,5×, 1×, 2× und 4× zeigen bei gleicher Spielzeit dasselbe Bild samt Teilchen und Texten", () => {
    for (const c of CASES.slice(0, 4)) {
      const players = REPLAY_SPEEDS.map((speed) => {
        const p = newPlayer(c);
        p.setSpeed(speed);
        return { p, speed };
      });
      let checks = 0;
      while (!players[0]!.p.finished) {
        // 40 ms Spielzeit je Schritt, bei jedem Tempo in der passenden Echtzeit.
        for (const { p, speed } of players) p.advance(40 / speed);
        const frames = players.map(({ p }) => frameOf(p));
        for (const f of frames.slice(1)) {
          expect(f.effects.texts).toEqual(frames[0]!.effects.texts);
          expect(effectParticles(f.effects)).toEqual(effectParticles(frames[0]!.effects));
          expect(f.fighters).toEqual(frames[0]!.fighters);
        }
        checks++;
      }
      expect(players.every(({ p }) => p.finished)).toBe(true);
      expect(checks).toBeGreaterThan(20);
    }
  });

  it("G4e: Überspringen eines Kampfs zeigt dasselbe Endbild wie Durchspielen (Teilchen der letzten Treffer laufen weiter)", () => {
    let skipped = 0;
    for (const c of CASES) {
      const p = newPlayer(c);
      while (!p.finished) {
        const segment = p.segment!;
        if (segment.kind === "combat") {
          // Natürlich bis ans Ende der sichtbaren Ticks gespielt …
          const played = newPlayer(c);
          while (played.position().index !== p.position().index) played.skipCurrent();
          played.advance((segment.replay.endTick + 1) * 50);
          // … und vom Anfang des Kampfs übersprungen.
          p.advance(Math.min(120, ((segment.replay.endTick + 1) * 50) / 2));
          p.skipCurrent();
          expect(p.position()).toEqual(played.position());
          expect(frameOf(p)).toEqual(frameOf(played));
          skipped++;
        }
        p.skipCurrent();
      }
    }
    expect(skipped).toBeGreaterThan(10);
  });

  it("G4e: nach dem Überspringen beginnt jeder Abschnitt ohne Reste des vorigen", () => {
    for (const c of CASES) {
      const p = newPlayer(c);
      while (!p.finished) {
        const index = p.position().index!;
        // Mitten im Abschnitt: was hier zu sehen ist, gehört zu diesem Abschnitt.
        p.advance(segmentMs(p) * 0.6);
        const before = new Set(effectKeys(frameOf(p).effects));
        // Überspringen (ein Kampf braucht zwei Klicks: erst ans Endbild, dann weiter).
        while (p.position().index === index) p.skipCurrent();
        if (p.finished) break;
        const after = frameOf(p);
        // Gleiches Bild wie ein frischer Spieler am Anfang dieses Abschnitts.
        const fresh = newPlayer(c);
        while (fresh.position().index !== p.position().index) fresh.skipCurrent();
        expect(after).toEqual(frameOf(fresh));
        expect(effectKeys(after.effects).filter((k) => before.has(k))).toEqual([]);
        expect(after.effects.texts).toEqual([]);
        if (p.segment!.kind === "combat") expect(effectParticles(after.effects)).toEqual([]);
      }
    }
  });

  it("G4e: am Ende jedes Abschnitts sind alle Wirkungen abgelaufen – nichts reißt beim Wechsel abrupt ab", () => {
    let segments = 0;
    for (const c of CASES) {
      const p = newPlayer(c);
      while (!p.finished) {
        const index = p.position().index;
        p.advance(segmentMs(p) - 1);
        expect(p.position().index).toBe(index);
        const effects = frameOf(p).effects;
        // Teilchen 1 ms vor dem Wechsel: höchstens ein Hauch (Funken sind 0,08 bis 0,2 groß).
        expect(largestParticle(effects)).toBeLessThan(0.01);
        // Texte sind dann ausgeblendet (Sichtbarkeit 1 − Alter² unter 2 %).
        for (const t of effects.texts) expect(1 - t.age * t.age).toBeLessThan(0.02);
        p.skipCurrent();
        segments++;
      }
    }
    expect(segments).toBeGreaterThan(50);
  });

  it("G4e: Asche des im letzten Tick Gefallenen endet mit der Pause nach dem Kampf statt darüber hinaus", () => {
    let checked = 0;
    for (const c of CASES) {
      for (const s of newPlayer(c).segments) {
        if (s.kind !== "combat") continue;
        const horizon = combatEffectHorizon(s.replay);
        expect(horizon).toBe(s.replay.endTick + END_PAUSE_MS / 50);
        const late = combatEffects(layout, s.replay, s.replay.endTick, 0.5);
        if (late.remains.length === 0) continue;
        // Kurz vor dem Horizont noch Reste möglich, ab dem Horizont nichts mehr.
        expect(effectParticles(combatEffects(layout, s.replay, Math.floor(horizon), 0))).toEqual([]);
        expect(largestParticle(combatEffects(layout, s.replay, Math.floor(horizon) - 1, 0.98))).toBeLessThan(0.02);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("G4e: nach „Alle überspringen“ ist nichts mehr zu zeichnen", () => {
    for (const c of CASES) {
      const p = newPlayer(c);
      p.advance(1500);
      p.skipAll();
      const frame = frameOf(p);
      expect(p.finished).toBe(true);
      expect(frame.fighters).toEqual([]);
      expect(frame.boardUnits).toEqual([]);
      expect(effectParticles(frame.effects)).toEqual([]);
      expect(effectKeys(frame.effects)).toEqual([]);
    }
    expect(effectParticles(null)).toEqual([]);
  });
});
