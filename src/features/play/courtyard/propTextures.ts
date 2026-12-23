import { finishStreetProp } from "./propFinish";
import { paintSurface, uploadSurface } from "./staticTexture";
import type { MaterialSet } from "./surfaceMaterials";
import { isInteriorProp, createInteriorPropTextures } from "./interiorPropArt";
import type Phaser from "phaser";
import type { PropKind, PropCondition } from "./propPresentation";
import { propTexture } from "./propPresentation";
import type { PlaceLook } from "./placeLook";

/** Key only the edge-connected light matte, retaining enclosed bright armor detail. */
function clearMatte(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const pixels = ctx.getImageData(0, 0, width, height);
  const visited = new Uint8Array(width * height),
    queue = new Int32Array(width * height);
  let head = 0,
    tail = 0;
  const add = (index: number) => {
    if (index < 0 || index >= visited.length || visited[index]) return;
    visited[index] = 1;
    const offset = index * 4;
    if (Math.min(pixels.data[offset]!, pixels.data[offset + 1]!, pixels.data[offset + 2]!) < 205)
      return;
    queue[tail++] = index;
  };
  for (let x = 0; x < width; x++) {
    add(x);
    add((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    add(y * width);
    add(y * width + width - 1);
  }
  while (head < tail) {
    const index = queue[head++]!;
    pixels.data[index * 4 + 3] = 0;
    if (index % width) add(index - 1);
    if (index % width < width - 1) add(index + 1);
    add(index - width);
    add(index + width);
  }
  ctx.putImageData(pixels, 0, 0);
  return pixels.data;
}

/** Opaque ink excludes padding and soft ground shadows from actor fading. */
export function propInkBounds(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  const pixels = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
  return propInk(pixels, width, height);
}

/** Build bounds and a 64×64 silhouette together from one texture readback. */
export function propInk(pixels: Uint8ClampedArray, width: number, height: number) {
  const size = 64;
  const covered = new Uint32Array(size * size);
  const totals = new Uint32Array(size * size);
  let left = width,
    top = height,
    right = 0,
    bottom = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const cell = Math.floor((y * size) / height) * size + Math.floor((x * size) / width);
      totals[cell] = totals[cell]! + 1;
      if (pixels[(y * width + x) * 4 + 3]! < 128) continue;
      covered[cell] = covered[cell]! + 1;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  const cells = Uint8Array.from(covered, (n, i) => (n > 0 && n / totals[i]! >= 0.35 ? 1 : 0));
  if (left === width) return { left: 0, top: 0, right: 0, bottom: 0, cells, size };
  return {
    cells,
    size,
    left: left / width,
    top: top / height,
    right: (right + 1) / width,
    bottom: (bottom + 1) / height,
  };
}

export function propSource(kind: PropKind) {
  if (isInteriorProp(kind)) return "procedural-interior";
  if (kind.startsWith("sedan-") || kind === "food-cart") return "street-props";
  return kind.startsWith("truck-") ? "vehicle-states" : `${kind}-states`;
}

/** Crop inspected atlas cells once; preserve supplied alpha and key opaque light mattes. */
export function* createPropTextures(
  scene: Phaser.Scene,
  sources: ReadonlyMap<string, HTMLImageElement>,
  kinds: PropKind[],
  /** False where the board draws each prop's contact shade (`contactShade.ts`). */
  bakedShadow = true,
  materials?: MaterialSet,
  office = false,
  nightclub = false,
  needed?: ReadonlySet<string>,
  look?: PlaceLook,
) {
  for (const kind of kinds) {
    if (isInteriorProp(kind)) {
      for (const rotation of [0, 90] as const) {
        const missing = (key: string) =>
          (!needed || needed.has(key)) && !scene.textures.exists(key);
        yield;
        createInteriorPropTextures(
          scene,
          kind,
          rotation,
          bakedShadow,
          materials,
          office,
          nightclub,
          missing,
          look,
        );
      }
      continue;
    }
    const source = sources.get(propSource(kind))!;
    yield;
    const vehicle = kind.startsWith("truck-");
    const conditions: PropCondition[] = ["intact", "damaged", "wrecked"];
    conditions.forEach((condition, index) => {
      const street = propSource(kind) === "street-props";
      const columns = vehicle ? 2 : 3,
        rows = vehicle || street ? 3 : 1;
      const col = street
        ? ["sedan-engine", "sedan-cabin", "food-cart"].indexOf(kind)
        : vehicle
          ? kind === "truck-cab"
            ? 1
            : 0
          : index;
      const row = vehicle || street ? index : 0;
      const sx = Math.round((source.width * col) / columns),
        sy = Math.round((source.height * row) / rows);
      const width = Math.round((source.width * (col + 1)) / columns) - sx;
      const height = Math.round((source.height * (row + 1)) / rows) - sy;
      const cell = document.createElement("canvas");
      cell.width = width;
      cell.height = height;
      const ctx = cell.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(source, sx, sy, width, height, 0, 0, width, height);
      clearMatte(ctx, width, height);
      // Preserve cell coordinates across conditions. Ground registration lives in
      // explicit asset metadata rather than a new alpha crop on every HP state.
      const h = Math.round((256 * height) / width);
      const key = propTexture(kind, condition);
      const { canvas, context } = paintSurface(256, h);
      context.drawImage(cell, 0, 0, width, height, 0, 0, 256, h);
      if (!bakedShadow) finishStreetProp(key, context);
      uploadSurface(scene, key, canvas);
    });
  }
}
