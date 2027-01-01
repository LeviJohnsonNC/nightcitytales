import { IMAGE_LIMIT, type Photo } from "@/engine/homeRoom";
import { flatten, type Camera, type Screen, type View } from "./view";
import type { Person } from "./person";

/** Compose the output crop in projected metres. Include all the feet and
 * heads even if the player has panned away or is on a portrait screen. */
export function groupCamera(view: View, size: Screen, people: Person["tall"][]): Camera {
  const points = people.flatMap(({ at, feet, head }) => [
    flatten(view, [at.x, at.y, feet]),
    flatten(view, [at.x, at.y, head]),
  ]);
  const minX = Math.min(...points.map((p) => p.x)),
    maxX = Math.max(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y)),
    maxY = Math.max(...points.map((p) => p.y));
  const width = Math.min(size.width, 1.5 * size.height);
  const zoom = Math.min(300, width / (maxX - minX + 1.63), width / 1.5 / (maxY - minY + 0.95));
  return { x: (maxX + minX) / 2, y: (maxY + minY) / 2 + 0.09, zoom };
}
/** Called once in the same frame as the WebGL draw, before the back
 * buffer is discarded. Only the clean stage enters the photo. */
export function printOf(source: HTMLCanvasElement): Photo["jpeg"] | undefined {
  const w = Math.min(source.width, source.height * 1.5),
    h = w / 1.5;
  if (w < 1 || h < 1) return;
  const crop = document.createElement("canvas");
  crop.width = 432;
  crop.height = 288;
  const ctx = crop.getContext("2d", { alpha: false });
  if (!ctx) return;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, 432, 288);
  for (const quality of [0.86, 0.73, 0.57, 0.41, 0.24]) {
    const jpeg = crop.toDataURL("image/jpeg", quality);
    if (jpeg.startsWith("data:image/jpeg;base64,") && jpeg.length <= IMAGE_LIMIT) return jpeg;
  }
  return;
}
