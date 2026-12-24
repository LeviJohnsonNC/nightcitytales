/** Something standing about, in pieces: its own picture cut into shards, each of which is
 * then thrown, falls and stays where it lands. */
import type Phaser from "phaser";
import type { Point } from "@/engine";

export type Shard = {
  frame: string;
  /** Where the middle of it was, on the board. */
  x: number;
  y: number;
  /** Board units to a pixel of it. */
  scale: number;
};
const SIDE = 512;
let made = 0;

/** Cut the picture up. Jagged on purpose: nothing breaks along straight lines. */
export function shardsOf(
  scene: Phaser.Scene,
  image: Phaser.GameObjects.Image,
  across: number,
  down: number,
): { texture: string; shards: Shard[] } | null {
  const { frame } = image;
  const source = frame.source.image as CanvasImageSource | null;
  if (!source || !frame.cutWidth) return null;
  const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
  const key = `skirmish-shards-${made++}`;
  const sheet = scene.textures.createCanvas(key, SIDE, SIDE);
  if (!sheet) return null;
  const pen = sheet.context;
  // Only as much of the picture as the thing takes up.
  const small = document.createElement("canvas");
  const look = 64;
  small.width = small.height = look;
  const tiny = small.getContext("2d", { willReadFrequently: true })!;
  tiny.drawImage(source, cutX, cutY, w, h, 0, 0, look, look);
  const { data } = tiny.getImageData(0, 0, look, look);
  const ink = (x: number, y: number) =>
    data[
      (Math.min(look - 1, Math.floor(y * look)) * look + Math.min(look - 1, Math.floor(x * look))) *
        4 +
        3
    ]!;
  let [left, right, top, bottom] = [1, 0, 1, 0];
  for (let y = 0; y < look; y++)
    for (let x = 0; x < look; x++)
      if (data[(y * look + x) * 4 + 3]! > 90) {
        left = Math.min(left, x / look);
        right = Math.max(right, (x + 1) / look);
        top = Math.min(top, y / look);
        bottom = Math.max(bottom, (y + 1) / look);
      }
  if (right <= left || bottom <= top) return (scene.textures.remove(key), null);
  const jog = () => (Math.random() - 0.5) * 0.72;
  const corners = Array.from({ length: down + 1 }, (_, r) =>
    Array.from({ length: across + 1 }, (_, c) => ({
      x: left + ((right - left) * (c + (c && c < across ? jog() : 0))) / across,
      y: top + ((bottom - top) * (r + (r && r < down ? jog() : 0))) / down,
    })),
  );
  const pieces = corners.slice(0, -1).flatMap((row, r) =>
    row.slice(0, -1).flatMap((a, c) => {
      const [b, d, e] = [corners[r]![c + 1]!, corners[r + 1]![c]!, corners[r + 1]![c + 1]!];
      const one = Math.random();
      return one < 0.3
        ? [[a, b, e, d]]
        : one < 0.65
          ? [
              [a, b, d],
              [b, e, d],
            ]
          : [
              [a, b, e],
              [a, e, d],
            ];
    }),
  );
  const fit = Math.min(
    1,
    120 / Math.max(((right - left) * w) / across, ((bottom - top) * h) / down),
  );
  const shards: Shard[] = [];
  let [x, y, row] = [1, 1, 0];
  const [ox, oy] = [
    image.x - image.displayOriginX * image.scaleX,
    image.y - image.displayOriginY * image.scaleY,
  ];
  for (const piece of pieces) {
    const [xs, ys] = [piece.map((p) => p.x * w), piece.map((p) => p.y * h)];
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [sw, sh] = [(Math.max(...xs) - x0) * fit + 2, (Math.max(...ys) - y0) * fit + 2];
    const mid = {
      x: piece.reduce((s, p) => s + p.x, 0) / piece.length,
      y: piece.reduce((s, p) => s + p.y, 0) / piece.length,
    };
    if (ink(mid.x, mid.y) < 60) continue;
    if (x + sw > SIDE) [x, y, row] = [1, y + row + 1, 0];
    if (y + sh > SIDE) break;
    pen.save();
    pen.translate(x + 1, y + 1);
    pen.scale(fit, fit);
    pen.beginPath();
    piece.forEach((p) => pen.lineTo(p.x * w - x0, p.y * h - y0));
    pen.closePath();
    pen.clip();
    pen.drawImage(source, cutX, cutY, w, h, -x0, -y0, w, h);
    // The broken edge catches what light there is.
    pen.globalCompositeOperation = "source-atop";
    pen.lineWidth = 2.4 / fit;
    pen.strokeStyle = "rgba(255,240,225,0.34)";
    pen.stroke();
    pen.restore();
    const name = `${shards.length}`;
    sheet.add(name, 0, Math.floor(x), Math.floor(y), Math.ceil(sw), Math.ceil(sh));
    shards.push({
      frame: name,
      x: ox + (x0 + sw / fit / 2) * image.scaleX,
      y: oy + (y0 + sh / fit / 2) * image.scaleY,
      scale: image.scaleX / fit,
    });
    x += sw + 1;
    row = Math.max(row, sh);
  }
  sheet.refresh();
  return { texture: key, shards };
}
export type Thrown = Point & { z: number };
