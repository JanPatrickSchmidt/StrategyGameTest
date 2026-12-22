/**
 * G4a: Babylon-Teil zu `combatParticles.ts` – zeichnet alle Teilchen eines Bildes mit **einem** Mesh und Thin
 * Instances (je Teilchen eine Matrix und eine Farbe). Das Material leuchtet selbst (kein Licht, kein Nebel), wirft
 * keine Schatten und ist undurchsichtig; Teilchen verschwinden über Größe und Farbe (siehe `combatParticles.ts`).
 */
import { Color3, type Mesh, MeshBuilder, type Scene, StandardMaterial } from "@babylonjs/core";
import type { Particle } from "./combatParticles";

export interface ParticleRenderer {
  /** Zeigt genau diese Teilchen (ersetzt die des letzten Bildes). */
  update(particles: readonly Particle[]): void;
  /** Zahl der gerade gezeichneten Teilchen. */
  count(): number;
  readonly mesh: Mesh;
  dispose(): void;
}

export function createParticleRenderer(scene: Scene, name = "fxParticles"): ParticleRenderer {
  // Achtflächner: wenige Ecken, wirkt aus jeder Richtung als kleiner, kantiger Funke.
  const mesh = MeshBuilder.CreatePolyhedron(name, { type: 1, size: 0.5 }, scene);
  const mat = new StandardMaterial(`${name}Mat`, scene);
  mat.disableLighting = true;
  // Endfarbe = (Eigenleuchten 1) × Teilchenfarbe aus dem Thin-Instance-Puffer „color“.
  mat.emissiveColor = Color3.White();
  mat.diffuseColor = Color3.Black();
  mat.specularColor = Color3.Black();
  mat.fogEnabled = false;
  mesh.material = mat;
  mesh.isPickable = false;
  mesh.metadata = { castsShadow: false };
  // Teilchen liegen über das ganze Brett verteilt; die Begrenzung des Grund-Meshes passt nicht.
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.renderingGroupId = 0;
  let capacity = 0;
  let matrices = new Float32Array(0);
  let colors = new Float32Array(0);
  let drawn = 0;

  function ensure(n: number): void {
    if (n <= capacity && capacity > 0) return;
    capacity = Math.max(64, capacity * 2, n);
    matrices = new Float32Array(capacity * 16);
    colors = new Float32Array(capacity * 4);
    mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
    mesh.thinInstanceSetBuffer("color", colors, 4, false);
  }

  ensure(0);
  mesh.thinInstanceCount = 0;
  mesh.isVisible = false;

  return {
    mesh,
    update(particles) {
      const n = particles.length;
      ensure(n);
      for (let i = 0; i < n; i++) {
        const p = particles[i]!;
        const m = i * 16;
        const s = Math.max(0, p.size);
        // Nur Größe und Ort (Spalten-Matrix wie Babylon: Verschiebung in 12–14).
        matrices.fill(0, m, m + 16);
        matrices[m] = s;
        matrices[m + 5] = s;
        matrices[m + 10] = s;
        matrices[m + 12] = p.x;
        matrices[m + 13] = p.y;
        matrices[m + 14] = p.z;
        matrices[m + 15] = 1;
        const c = i * 4;
        colors[c] = p.color[0];
        colors[c + 1] = p.color[1];
        colors[c + 2] = p.color[2];
        colors[c + 3] = 1;
      }
      drawn = n;
      mesh.thinInstanceCount = n;
      if (n > 0) {
        mesh.thinInstanceBufferUpdated("matrix");
        mesh.thinInstanceBufferUpdated("color");
      }
      mesh.isVisible = n > 0;
    },
    count: () => drawn,
    dispose() {
      mesh.dispose(false, true);
    },
  };
}
