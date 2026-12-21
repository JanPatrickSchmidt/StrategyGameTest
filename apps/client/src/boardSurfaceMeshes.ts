/**
 * G3b: Babylon-Umsetzung der Oberflächen aus `boardSurfaces.ts` – Textur aus einem erzeugten Bild und die Vorlage
 * für ein Hexfeld mit Fase. Wird von `scene.ts` (Brett) und `figureGalleryRenderer.ts` (Figuren-Übersicht) benutzt.
 */

import { Mesh, RawTexture, type Scene, Texture, VertexData } from "@babylonjs/core";
import { bevelledHexGeometry, type TextureImage } from "./boardSurfaces";

/** Babylon-Textur aus einem erzeugten Bild (mit Mipmaps, weich gefiltert; `repeat` = kachelbar). */
export function textureFromImage(scene: Scene, name: string, image: TextureImage, repeat: boolean): RawTexture {
  const texture = RawTexture.CreateRGBATexture(
    image.data,
    image.width,
    image.height,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  texture.name = name;
  texture.wrapU = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = repeat ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

/** Hexfeld mit Fase als Mesh (Ecken auf der x-Achse, Mittelpunkt in der halben Höhe). */
export function createBevelledTile(scene: Scene, name: string): Mesh {
  const geometry = bevelledHexGeometry();
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = geometry.positions;
  data.normals = geometry.normals;
  data.uvs = geometry.uvs;
  data.indices = geometry.indices;
  data.applyToMesh(mesh);
  return mesh;
}
