/** Wall hangings are part of the same static, lit geometry in both
 * views. Yield to a window, a purchase, another frame or a tall cabinet. */
import {
  goodOf,
  itemBox,
  overlap,
  planOf,
  throughWall,
  TURN_FOR,
  wallSpan,
  type HomeRoom,
  type Photo,
  type FrameStyle,
  type PrintWall,
} from "@/engine/homeRoom";
import { Builder, type Rect } from "./build";
import { matt, steel, wood } from "./models/kit";

export const PRINT_WIDTH = 0.98;
export const PRINT_HEIGHT = 0.72;
export function frameLocations(home: HomeRoom) {
  const plan = planOf(home.plan);
  const spots: {
    x: number;
    y: number;
    z: number;
    side: PrintWall;
    quarter: 0 | 1;
    photo: Photo;
    along: number;
  }[] = [];
  for (const photo of home.album ?? []) {
    const side = photo.wall;
    if (!side) continue;
    const back = side === "back";
    const length = back ? plan.width : plan.depth;
    const options: number[] = [];
    for (let p = 0.625; p < length - 0.57; p += 0.125) options.push(p);
    options.sort((a, b) => Math.abs(a - length * 0.5) - Math.abs(b - length * 0.5));
    pick: for (const z of [1.58, 2.19, 1.1]) {
      for (const along of options) {
        const from = along - 0.54,
          to = along + 0.54,
          low = z - 0.4,
          high = z + 0.4;
        if (
          spots.some(
            (s) => s.side === side && Math.abs(s.along - along) < 1.1 && Math.abs(s.z - z) < 0.85,
          )
        )
          continue;
        if (
          [plan.door, ...plan.windows].some(
            (o) => o.side === side && o.at < to && o.at + o.wide > from,
          )
        )
          continue;
        const box = back
          ? { x: from, y: plan.depth - 0.19, w: 1.08, d: 0.19 }
          : { x: 0, y: from, w: 0.19, d: 1.08 };
        if (
          throughWall(plan, box) ||
          home.items.some((it) => {
            const good = goodOf(it.good)!;
            if (good.on === "wall") {
              const wall = wallSpan(it, good);
              return (
                wall.side === side &&
                wall.from < to &&
                wall.to > from &&
                it.z + good.size[2] / 2 > low &&
                it.z - good.size[2] / 2 < high
              );
            }
            return overlap(itemBox(it), box) && it.z + good.size[2] > low && it.z < high;
          })
        )
          continue;
        spots.push({
          x: back ? along : 0.06,
          y: back ? plan.depth - 0.06 : along,
          z,
          side,
          along,
          quarter: TURN_FOR[side] as 0 | 1,
          photo,
        });
        break pick;
      }
    }
  }
  return spots;
}

export function printMesh(style: FrameStyle, uv: Rect) {
  const b = new Builder();
  const trim =
    style === "brass" ? steel("#ecc285") : style === "graphite" ? matt("#30303d") : wood("#8b4933");
  const w = PRINT_WIDTH,
    h = PRINT_HEIGHT;
  b.box(0, 0, -h / 2, w, 0.055, h, trim, 0.014);
  b.box(0, -0.029, -h / 2 + 0.043, w - 0.088, 0.012, h - 0.09, matt("#fff7ed"));
  const x = 0.417,
    z = 0.278,
    y = -0.037;
  b.card(
    [
      [-x, y, -z],
      [x, y, -z],
      [x, y, z],
      [-x, y, z],
    ],
    { color: "#ffffff", gloss: 0.08, pattern: "picture" },
    uv,
  );
  for (const s of [-1, 1]) b.ball(s * 0.452, -0.031, -0.32, 0.008, steel("#d2a16f"));
  return b.done();
}
