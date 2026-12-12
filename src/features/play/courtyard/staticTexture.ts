import type Phaser from "phaser";

/** Paint off the GPU. Phaser's editable CanvasTexture uploads the empty surface,
 * takes a CPU pixel snapshot and needs a second upload on refresh. A finished
 * texture only needs its source and the single full-size image frame. */
export function paintSurface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  return { canvas, context };
}

export function uploadSurface(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement) {
  const texture = scene.textures.create(key, canvas)!;
  texture.add("__BASE", 0, 0, 0, canvas.width, canvas.height);
  return texture;
}

/** Each pose has the same frame geometry in the finished sheet. */
export function uploadPoses(
  scene: Phaser.Scene,
  key: string,
  canvas: HTMLCanvasElement,
  size: number,
) {
  const atlas = uploadSurface(scene, key, canvas);
  const columns = canvas.width / size;
  for (let row = 0; row < canvas.height / size; row++)
    for (let col = 0; col < columns; col++)
      atlas.add(row * columns + col, 0, col * size, row * size, size, size);
}
