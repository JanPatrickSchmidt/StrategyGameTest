import { describe, expect, it } from "vitest";
import { ArcRotateCamera, DirectionalLight, type InstancedMesh, MeshBuilder, NullEngine, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import {
  casterSignature,
  type ShadowCaster,
  ShadowRefreshGate,
  shadowRefreshModeFromQuery,
  signaturesEqual,
} from "./shadowRefresh";
import { attachShadowRefresh } from "./shadowRefreshMeshes";

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function caster(id: number, x = 0, extra: Partial<ShadowCaster> = {}): ShadowCaster {
  const world = identity.slice();
  world[12] = x;
  return { id, visible: true, visibility: 1, world, ...extra };
}

describe("G3e: Schattenkarte nur nach Bewegung neu zeichnen", () => {
  it("G3e: Reihe der Werfer ändert sich bei Bewegung, Ausblenden, neuen und verschwundenen Werfern", () => {
    const base = casterSignature([caster(1), caster(2, 3)]);
    expect(signaturesEqual(base, casterSignature([caster(1), caster(2, 3)]))).toBe(true);
    expect(signaturesEqual(base, casterSignature([caster(1), caster(2, 3 + 1e-7)]))).toBe(true);
    expect(signaturesEqual(base, casterSignature([caster(1), caster(2, 3.01)]))).toBe(false);
    expect(signaturesEqual(base, casterSignature([caster(1), caster(2, 3, { visibility: 0.5 })]))).toBe(false);
    expect(signaturesEqual(base, casterSignature([caster(1), caster(2, 3, { visible: false })]))).toBe(false);
    expect(signaturesEqual(base, casterSignature([caster(1)]))).toBe(false);
    expect(signaturesEqual(base, casterSignature([caster(1), caster(3, 3)]))).toBe(false);
    // Unsichtbare Werfer zählen nur mit Kennung: Bewegung im Unsichtbaren zeichnet nichts neu.
    const hidden = casterSignature([caster(1, 0, { visible: false })]);
    expect(signaturesEqual(hidden, casterSignature([caster(1, 5, { visible: false })]))).toBe(true);
  });

  it("G3e: Tor zeichnet im ersten Bild, nach jeder Änderung und ein Bild danach, sonst nicht", () => {
    const gate = new ShadowRefreshGate("onChange", 1);
    const still = casterSignature([caster(1)]);
    const moved = casterSignature([caster(1, 2)]);
    const frames = [still, still, still, moved, moved, moved, moved].map((s) => gate.frame(s));
    expect(frames).toEqual([true, true, false, true, true, false, false]);
    gate.invalidate();
    expect(gate.frame(moved)).toBe(true);
  });

  it("G3e: Modus „immer“ zeichnet jedes Bild; Adresse ?schatten=immer wählt ihn", () => {
    const gate = new ShadowRefreshGate("always");
    const still = casterSignature([caster(1)]);
    expect([gate.frame(still), gate.frame(still), gate.frame(still)]).toEqual([true, true, true]);
    expect(shadowRefreshModeFromQuery("?seed=3&schatten=immer")).toBe("always");
    expect(shadowRefreshModeFromQuery("?seed=3")).toBe("onChange");
    expect(shadowRefreshModeFromQuery("?schatten=bedarf")).toBe("onChange");
  });

  it("G3e: mit Babylon wird die Schattenkarte beim Stillstand nicht neu gezeichnet, nach Bewegung schon", () => {
    const engine = new NullEngine({ renderWidth: 64, renderHeight: 64, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 });
    const scene = new Scene(engine);
    new ArcRotateCamera("camera", 0, 1, 10, Vector3.Zero(), scene);
    const sun = new DirectionalLight("sun", new Vector3(-1, -2, -1), scene);
    sun.position = new Vector3(10, 20, 10);
    const shadows = new ShadowGenerator(64, sun);
    const map = shadows.getShadowMap();
    // NullEngine übersetzt keine Shader: Ohne „bereit“ fordert Babylon die Karte selbst in jedem Bild erneut an (so
    // erscheinen Schatten im Browser, sobald die Shader fertig sind). Hier zählt nur, wann die Karte gezeichnet wird,
    // daher wird das eigentliche Zeichnen der Werfer ersetzt.
    if (map) map.customRenderFunction = () => {};
    const castsShadow = (m: { metadata: unknown }): boolean => (m.metadata as { castsShadow?: boolean } | null)?.castsShadow === true;
    if (map) map.renderListPredicate = castsShadow;
    const figure = MeshBuilder.CreateBox("figure", { size: 1 }, scene);
    figure.metadata = { castsShadow: true };
    const ground = MeshBuilder.CreateGround("ground", { width: 10, height: 10 }, scene);
    ground.receiveShadows = true;
    // Eine Instanz wie die Brett-Figuren (ausgeblendet über die Größe).
    const instance: InstancedMesh = figure.createInstance("instance");
    instance.metadata = { castsShadow: true };
    instance.position.x = 3;
    // Ein Beobachter vor der Steuerung, der wie die Wiedergabe Werfer bewegt.
    let move: (() => void) | null = null;
    scene.onBeforeRenderObservable.add(() => {
      move?.();
      move = null;
    });
    const control = attachShadowRefresh(scene, map, castsShadow, "onChange");
    const render = (n: number): number => {
      const before = control.stats().shadowRenders;
      for (let i = 0; i < n; i += 1) scene.render();
      return control.stats().shadowRenders - before;
    };
    expect(render(5)).toBe(2);
    expect(render(5)).toBe(0);
    move = () => figure.position.set(1, 0, 0);
    expect(render(5)).toBe(2);
    expect(render(5)).toBe(0);
    move = () => instance.scaling.setAll(0.001);
    expect(render(5)).toBe(2);
    move = () => {
      const extra = MeshBuilder.CreateBox("extra", { size: 1 }, scene);
      extra.metadata = { castsShadow: true };
    };
    expect(render(5)).toBe(2);
    // Nicht-Werfer (Felder, Schilder) lösen nichts aus.
    move = () => ground.position.set(0, -0.1, 0);
    expect(render(5)).toBe(0);
    expect(control.stats().frames).toBe(35);
    engine.dispose();
  });
});
