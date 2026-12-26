import { HOME_TALL, goodOf, itemBox, planOf, type HomeRoom } from "@/engine/homeRoom";
import { reaches, shadowHeight, type ShadeBox } from "../../play/people/lightReach";
import { skyOf } from "./lamps";
import type { V3 } from "./view";

/** Only substantial masses. An open chair, a plant and the glass shower
 * should not put the person beside them in a solid rectangular shadow. */
const solid = new Set([
  "wardrobe",
  "fridge",
  "locker",
  "bookcase",
  "divider",
  "counter",
  "cooker",
  "sink",
  "vending",
  "arcade",
  "toolchest",
  "bar",
  "jukebox",
  "claw",
  "sofa",
  "sectional",
]);
export function roomShades(home: HomeRoom, hidden: ReadonlySet<number>) {
  const boxes: ShadeBox[] = [];
  for (const [x, y, u, v] of planOf(home.plan).inner ?? [])
    boxes.push({
      x: Math.min(x, u) - 0.02,
      y: Math.min(y, v) - 0.02,
      w: Math.abs(u - x) + 0.04,
      d: Math.abs(v - y) + 0.04,
      height: HOME_TALL,
    });
  for (const it of home.items) {
    if (hidden.has(it.id) || !solid.has(it.good)) continue;
    boxes.push({ ...itemBox(it), height: it.z + goodOf(it.good)!.size[2] });
  }
  return boxes;
}
export const LOUVER_PITCH = 0.28;
export function daylightAt(home: HomeRoom, solids: readonly ShadeBox[], at: V3, day: boolean) {
  const { windows, depth } = planOf(home.plan);
  const {
    window: { way },
  } = skyOf(day);
  const t = (depth - at[1]) / way[1];
  const x = at[0] + t * way[0],
    z = at[2] + t * way[2];
  const soft = 0.05 + 0.035 * t;
  let beam = 0;
  for (const h of windows) {
    if (h.side !== "back") continue;
    const low = h.from ?? 1;
    const margin = Math.min(x - h.at, h.at + h.wide - x, z - low, (h.to ?? 2) - z);
    if (margin < -soft) continue;
    const open = Math.min(1, 0.5 + margin / (2 * soft));
    const slit = Math.min(1, Math.abs(Math.sin(((z - low) * Math.PI) / LOUVER_PITCH)) * 2);
    beam += open * (0.45 + 0.55 * slit);
  }
  return beam * reaches(shadowHeight(solids, { x, y: depth, z }, { x: at[0], y: at[1] }), at[2]);
}

/** City light returned from the reveals. Centre and half-width of the
 * glazed area and a flag for the wall axis, in room metres. */
export function windowCenters(home: HomeRoom) {
  const { width, depth, windows } = planOf(home.plan);
  return Array.from({ length: 6 }, (_, i) => {
    const w = windows[i];
    if (!w) return [0, 0, 0, 0];
    const mid = w.at + w.wide / 2;
    return w.side === "back" || w.side === "front"
      ? [mid, w.side === "back" ? depth : 0, w.wide / 2, 0]
      : [w.side === "left" ? 0 : width, mid, w.wide / 2, 1];
  }).flat();
}
