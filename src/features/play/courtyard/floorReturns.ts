import type Phaser from "phaser";
import type { Arena, Point } from "@/engine";
import { rainWetness } from "./afterRain";
import { gleams } from "./openFloor";
import { floorFor } from "./roomFloors";
import type { FloorFinish, PlaceLook } from "./placeLook";
import type { Project } from "./composedPainter";

type Floor = FloorFinish["finish"];
/** A value of zero really is matte, even next to a lit cabinet. */
export const polished: Record<Floor, number> = {
  carpet: 0,
  tatami: 0,
  flags: 0,
  plate: 0.26,
  concrete: 0.14,
  boards: 0.25,
  marble: 0.68,
  lit: 0.63,
  tile: 0.52,
  check: 0.48,
  rink: 0.48,
  mosaic: 0.42,
};

/** Measure the finish at the receiving pixel. A reflection can end at
 * the edge of a rug, a doorway, the edge of the pier or a dry patch. */
export function floorReturn(arena: Arena, look?: PlaceLook) {
  const { width, height } = arena.extent;
  const env = arena.environment;
  if (!env || (!env.interior && !gleams(env.outdoors))) return null;
  const rooms = env.interior
    ? env.zones
        .filter((z) => z.kind !== "aisle")
        .map((z) => {
          const finish = look
            ? floorFor(look, z).finish
            : z.kind === "seating" || z.kind === "workspace"
              ? "carpet"
              : env.recipe === "nightclub"
                ? "tile"
                : "concrete";
          return { ...z.rect, k: z.kind === "seating" ? 0 : polished[finish] };
        })
    : null;
  if (rooms && !rooms.some((r) => r.k)) return null;
  return (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return 0;
    if (!rooms) return 0.73 * rainWetness(x, y);
    for (let i = rooms.length - 1; i >= 0; i--) {
      const r = rooms[i]!;
      if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return r.k;
    }
    return 0;
  };
}

/** Follow the near edge of the actual artwork, column by column. This
 * keeps curved feet, steps and insets and ignores disconnected canopies. */
export function mirrorLine(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  groundWidth: number,
  originX: number,
  originY: number,
) {
  const line = new Int16Array(w).fill(-1);
  const span = w * groundWidth;
  for (let i = 0; i < w; i++) {
    const dx = Math.abs(i + 0.5 - w * originX);
    if (dx > span * 0.53) continue;
    const y = h * originY - dx / Math.sqrt(3);
    for (let j = Math.min(h - 1, Math.ceil(y + 1)); j >= Math.max(0, y - span * 0.23); j--) {
      if (rgba[(j * w + i) * 4 + 3]! > 54) {
        line[i] = j;
        break;
      }
    }
  }
  return line;
}

type Image = Phaser.GameObjects.Image;
type Surface = HTMLCanvasElement | HTMLImageElement;
/** A single low-resolution floor layer under the contact shadows, cached
 * until the shape of cover changes. No capture of the playing surface or
 * readback of the GPU frame. The floor grain breaks up long glints. */
export function makeReturns(
  scene: Phaser.Scene,
  arena: Arena,
  look: PlaceLook | undefined,
  project: Project,
  unproject: Project,
  depth: number,
) {
  const shine = floorReturn(arena, look);
  if (!shine) return null;
  const { width, height } = arena.extent;
  const left = project({ x: 0, y: 0 }).x,
    top = project({ x: 0, y: height }).y;
  const span = project({ x: width, y: height }).x - left;
  const scale = Math.min(1, 720 / span);
  const w = Math.ceil(span * scale),
    h = Math.ceil((project({ x: width, y: 0 }).y - top) * scale);
  const key = "floor-returns";
  const canvas = scene.textures.createCanvas(key, w, h)!;
  const image = scene.add
    .image(left, top, key)
    .setOrigin(0)
    .setScale(1 / scale)
    .setDepth(depth);
  const scratch = document.createElement("canvas");
  scratch.width = 128;
  scratch.height = 144;
  const c = scratch.getContext("2d", { willReadFrequently: true })!;
  const frame = canvas.context.createImageData(w, h);
  const dest = frame.data;
  const cache = new Uint8Array(w * h);
  const wet = !arena.environment?.interior;
  const valueAt = (i: number, x: number, y: number) => {
    if (cache[i]) return cache[i]! - 1;
    const p = unproject({ x: left + (x + 0.5) / scale, y: top + (y + 0.5) / scale });
    const value = Math.round(shine(p.x, p.y) * 254);
    cache[i] = value + 1;
    return value;
  };
  function stamp(prop: Image, source: Surface, glow: Surface | undefined, groundWidth: number) {
    const wide = Math.max(1, Math.round(prop.displayWidth * scale)),
      high = Math.max(1, Math.round(prop.displayHeight * scale));
    const shrink = Math.min(1, scratch.width / wide, scratch.height / high);
    const sw = Math.max(1, Math.floor(wide * shrink)),
      sh = Math.max(1, Math.floor(high * shrink));
    c.clearRect(0, 0, sw, sh);
    c.drawImage(source, 0, 0, sw, sh);
    if (glow) {
      c.globalCompositeOperation = "lighter";
      c.drawImage(glow, 0, 0, sw, sh);
      c.globalCompositeOperation = "source-over";
    }
    const src = c.getImageData(0, 0, sw, sh).data;
    const bottom = mirrorLine(
      src,
      sw,
      sh,
      groundWidth,
      prop.flipX ? 1 - prop.originX : prop.originX,
      prop.originY,
    );
    const offset = Math.round((prop.x - left) * scale - wide * prop.originX);
    const origin = (prop.y - top) * scale - high * prop.originY;
    const tints = prop.getData("localTints") as number[];
    for (let dx = 0; dx < wide; dx++) {
      const x = offset + dx;
      if (x < 0 || x >= w) continue;
      const u = Math.floor((dx * sw) / wide),
        sx = prop.flipX ? sw - 1 - u : u;
      const foot = bottom[sx]!;
      if (foot < 1) continue;
      const start = Math.round(origin + (foot * high) / sh);
      const tint = tints[dx * 2 < wide ? 0 : 1]!;
      const reach = Math.ceil(Math.min((foot * high) / sh, wide * 0.72));
      for (let dy = 0; dy < reach; dy++) {
        const y = start + dy;
        if (y < 0 || y >= h) continue;
        const i = y * w + x;
        const power = valueAt(i, x, y);
        if (!power) continue;
        const t = dy / reach;
        const noise = (Math.imul(y * 1163 + (x >> 2), 1597334677) >>> 17) / 32768;
        const sy = foot - Math.floor((dy * sh) / high + (noise - 0.5) * t * (wet ? 8 : 3));
        if (sy < 0 || sy >= sh) continue;
        const read = (sy * sw + sx) * 4;
        if (!src[read + 3]) continue;
        const a = (power * (1 - t * t) * (0.53 + noise * 0.42) * src[read + 3]!) / 255;
        if (a <= dest[i * 4 + 3]!) continue;
        for (let j = 0; j < 3; j++) {
          const light = (tint >> ((2 - j) * 8)) & 255;
          const v = src[read + j]!;
          dest[i * 4 + j] = v * (0.14 + light / 295) + (glow && v > 138 ? (v - 138) * 0.61 : 0);
        }
        dest[i * 4 + 3] = a;
      }
    }
  }
  return {
    image,
    start: () => dest.fill(0),
    stamp,
    finish() {
      canvas.context.putImageData(frame, 0, 0);
      canvas.refresh();
    },
  };
}
