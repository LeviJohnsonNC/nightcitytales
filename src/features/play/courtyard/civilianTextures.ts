import { crewColors } from "../crewAppearance";
import { finishFigure } from "./characterTextures";
import type Phaser from "phaser";
import { CHARACTER_FRAME } from "./characterAnimation";

// Inspected opaque body bounds in each 512px cell. Exclude isolated alpha specks;
// the crouched worker's separate bag is inside the same crop. Sources are unresized.
const CROPS = [
  [
    [184, 17, 192, 475],
    [159, 209, 203, 241],
    [42, 314, 421, 151],
  ],
  [
    [144, 17, 257, 469],
    [96, 179, 275, 247],
    [44, 298, 419, 167],
  ],
] as const;

/** Two workers × standing/crouching/prone. Preserve pose scale relative to standing. */
export function createCivilianAtlas(scene: Phaser.Scene, hasCrew = false) {
  const source = scene.textures.get("source-workers").getSourceImage() as HTMLImageElement;
  if (source.width !== 1536 || source.height !== 1024)
    throw new Error("Civilian atlas dimensions changed; inspect crop metadata before shipping");
  const atlas = scene.textures.createCanvas(
    "civilian",
    3 * 128,
    (hasCrew ? 2 + crewColors.length : 2) * 128,
  )!;
  CROPS.forEach((poses, row) => {
    const scale = CHARACTER_FRAME.height / poses[0][3];
    poses.forEach(([x, y, w, h], col) => {
      const cell = document.createElement("canvas");
      cell.width = w;
      cell.height = h;
      const ctx = cell.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(source, col * 512 + x, row * 512 + y, w, h, 0, 0, w, h);
      const pixels = ctx.getImageData(0, 0, w, h);
      // A low-opacity generated light halo is not part of a body's silhouette.
      for (let i = 3; i < pixels.data.length; i += 4) if (pixels.data[i]! < 128) pixels.data[i] = 0;
      ctx.putImageData(pixels, 0, 0);
      const width = w * scale,
        height = h * scale;
      const bottom = CHARACTER_FRAME.foot + (col === 2 ? height / 2 : 0);
      atlas.context.drawImage(
        cell,
        col * 128 + 64 - width / 2,
        row * 128 + bottom - height,
        width,
        height,
      );
      atlas.add(row * 3 + col, 0, col * 128, row * 128, 128, 128);
    });
  });
  // Retain skin and warm leather. Dye only the cool fabric, keeping the
  // folds and seams from the original poses. Reuse the existing two sheets.
  if (hasCrew)
    crewColors.forEach((color, i) => {
      const row = i + 2;
      const strip = atlas.context.getImageData(0, i === 1 ? 128 : 0, 384, 128);
      const dye = [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16) / 255);
      const pixels = strip.data;
      for (let n = 0; n < pixels.length; n += 4) {
        if (!pixels[n + 3] || pixels[n]! > pixels[n + 2]! + 6) continue;
        const value = (pixels[n]! + pixels[n + 1]! + pixels[n + 2]!) / 3;
        for (let c = 0; c < 3; c++) pixels[n + c] = value * 0.42 + (value * 1.35 + 20) * dye[c]!;
      }
      atlas.context.putImageData(strip, 0, row * 128);
      for (let pose = 0; pose < 3; pose++)
        atlas.add(row * 3 + pose, 0, pose * 128, row * 128, 128, 128);
    });
  finishFigure(atlas.context, "civilian");
  atlas.refresh();
  scene.textures.remove("source-workers");
}
