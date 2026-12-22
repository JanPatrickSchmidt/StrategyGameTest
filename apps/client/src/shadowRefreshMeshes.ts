/**
 * G3e: Babylon-Teil zu `shadowRefresh.ts` – stellt die Schattenkarte auf „einmal zeichnen“ und gibt sie nur frei,
 * wenn sich ein Schattenwerfer geändert hat.
 */
import { type AbstractMesh, RenderTargetTexture, type Scene } from "@babylonjs/core";
import { casterSignature, type ShadowCaster, ShadowRefreshGate, type ShadowRefreshMode } from "./shadowRefresh";

export interface ShadowRefreshControl {
  /** Gezeichnete Bilder und davon die mit neu gezeichneter Schattenkarte. */
  stats(): { frames: number; shadowRenders: number };
  /** Schattenkarte im nächsten Bild sicher neu zeichnen. */
  invalidate(): void;
}

/**
 * Hängt die Steuerung an `scene`. Muss **nach** allen anderen `onBeforeRenderObservable`-Beobachtern angehängt
 * werden, die Werfer bewegen (Wiedergabe, Ziehen), damit die Lage dieses Bildes verglichen wird.
 */
export function attachShadowRefresh(
  scene: Scene,
  shadowMap: RenderTargetTexture | null,
  castsShadow: (mesh: AbstractMesh) => boolean,
  mode: ShadowRefreshMode,
): ShadowRefreshControl {
  const gate = new ShadowRefreshGate(mode);
  const counts = { frames: 0, shadowRenders: 0 };
  if (shadowMap) {
    shadowMap.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    shadowMap.onAfterRenderObservable.add(() => {
      counts.shadowRenders += 1;
    });
  }
  function* casters(): Generator<ShadowCaster> {
    for (const mesh of scene.meshes) {
      if (!castsShadow(mesh)) continue;
      const visible = mesh.isEnabled() && mesh.isVisible;
      // Nicht erzwungen: Babylon rechnet die Matrix nur neu, wenn sich etwas geändert hat, und nutzt sie danach im
      // selben Bild weiter.
      yield { id: mesh.uniqueId, visible, visibility: mesh.visibility, world: visible ? mesh.computeWorldMatrix().m : [] };
    }
  }
  scene.onBeforeRenderObservable.add(() => {
    counts.frames += 1;
    if (shadowMap && gate.frame(casterSignature(casters()))) shadowMap.resetRefreshCounter();
  });
  return {
    stats: () => ({ ...counts }),
    invalidate: () => gate.invalidate(),
  };
}
