import { placeDossier } from "@/features/atlas/placeDossiers";
import { MAP_PICTURE } from "@/features/atlas/mapWarp";
import { roomPicture } from "@/features/campaign/homeArt";

/** A lit window, porch or tent in each starting address painting. Percent from
 * the left and top of the full painting, independent of its crop on screen.
 * The address itself always comes from the character. */
export const WINDOWS: Record<string, readonly [number, number]> = {
  a4: [47.4, 30.7],
  b8: [46.8, 37.2],
  b12: [61.3, 36.4],
  g13: [74.7, 54.1],
  h6: [46.9, 17.7],
  n13: [52.7, 32.4],
  p4: [44.2, 47.3],
  w2: [58, 32.4],
  w7: [72.2, 46.1],
  p8: [58.1, 17.1],
  u2: [65.95, 19.49],
  u5: [66.6, 23.5],
  v3: [39, 52.5],
  x2: [30, 44.7],
  x3: [58.8, 43.5],
  e1: [44.8, 39.5],
  h5: [46.1, 35],
  i6: [39.1, 32.8],
  i8: [50.2, 46.3],
  a1: [59.5, 59.6],
  b7: [53.1, 45.3],
  e5: [57.8, 43.4],
  f5: [67.1, 55.7],
  g7: [47.9, 40.7],
  i1: [49.8, 23.3],
  i4: [67, 21.3],
  j2: [28.5, 44.6],
  j7: [35.1, 39.9],
  k4: [44.6, 45.7],
  l4: [65.8, 18.6],
  p3: [60.5, 47.4],
  q3: [45.9, 38.5],
  t4: [40.4, 42.9],
  t9: [63, 42],
  u1: [51.3, 17.5],
  v4: [43.6, 34.2],
  w4: [47.5, 31],
  w6: [59.4, 34.6],
  a3: [41.7, 42.9],
  a5: [33.1, 44.2],
  f2: [40.6, 33.6],
  m1: [31.4, 16.1],
  n3: [49.4, 51.4],
  n10: [68, 41.7],
  p10: [44.8, 14.7],
  t1: [56.3, 32.7],
};
export type WindowArt = { src: string; focus: readonly [number, number] };
export function windowArt(key: string | null): WindowArt | null {
  const slug = key && placeDossier(key)?.image;
  const focus = key && WINDOWS[key];
  return slug && focus ? { src: `/images/places/${slug}.webp`, focus } : null;
}

// A new Image is incomplete for at least one frame even on a cache hit.
// Share the two canvas sources across the creator, route and opening so
// a remount partway through a shot never paints an empty sky.
const pictures: Partial<Record<"map" | "building", HTMLImageElement>> = {};
export function canvasPicture(src: string) {
  const slot = src === MAP_PICTURE.src ? "map" : "building";
  const image = pictures[slot];
  if (image?.getAttribute("src") === src && (!image.complete || image.naturalWidth)) return image;
  const next = new Image();
  next.src = src;
  pictures[slot] = next;
  return next;
}

export function warmHome({ placeKey, kind }: { placeKey: string; kind: string }) {
  canvasPicture(MAP_PICTURE.src);
  const exterior = windowArt(placeKey);
  if (exterior) canvasPicture(exterior.src);
  const inside = roomPicture(kind);
  if (inside) new Image().src = inside;
}
