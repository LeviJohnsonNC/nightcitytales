/** What is inside a building the board has cut down to see past it.
 *
 * Out in an alley or a street the nearest building takes up a good part of the picture, and
 * an empty slab there looks like something nobody finished. So it has rooms: somebody's
 * store, a kitchen, a flat with the lamp on. They are paint on ground nobody can stand on,
 * kept darker than anywhere they can, and they fade out away from the fight. */
import type { Point, Rect, SceneStructure } from "@/engine";
import { chance } from "@/engine/outdoorScene";
import { painter, type Project } from "./composedPainter";

type Kit = {
  /** A box in metres, from the middle of what is painted so far outward. */
  box: (r: Rect, z0: number, z1: number, color: string) => void;
  flat: (r: Rect, color: string, z?: number) => void;
};
const ROOMS = ["store", "kitchen", "flat", "workshop", "office", "laundry", "flat"] as const;
type RoomKind = (typeof ROOMS)[number];
const FLOOR: Record<RoomKind, [string, number]> = {
  store: ["#5c5f62", 2],
  kitchen: ["#6c7270", 0.5],
  flat: ["#6b5643", 0.24],
  workshop: ["#585753", 2.4],
  office: ["#4d5865", 0.8],
  laundry: ["#66717a", 0.5],
};
/** How thick the walls left round it are: the rooms stand inside them. */
const WALL = 0.24;
/** Nothing in here is taller than this, so nobody stood behind the building is hidden. */
const TALL = 1.1;
export type CutRoom = { rect: Rect; kind: RoomKind; lit: boolean; seed: number };

/** How far past the map anybody bothers to look into a building. */
const SEEN = 12;
const inside = (r: Rect, by: number): Rect => ({
  x: r.x + by,
  y: r.y + by,
  width: r.width - by * 2,
  height: r.height - by * 2,
});
const overlap = (a: Rect, b: Rect): Rect => {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
};
const shade = (hex: string, by: number) =>
  `rgb(${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).join(",")})`;

/** Where the rooms stand, for whatever is drawn before and after them. */
export const roomsFootprint = (s: SceneStructure): Rect => inside(s.rect, WALL);

/** The rooms of a building, worked out from it alone, so they are there every time. */
export function cutRooms(s: SceneStructure, extent: { width: number; height: number }): CutRoom[] {
  const seed = Math.round((s.rect.x * 31 + s.rect.y * 17 + s.height * 7) * 8) + s.id.length;
  const seen = {
    x: -SEEN,
    y: -SEEN,
    width: extent.width + 2 * SEEN,
    height: extent.height + 2 * SEEN,
  };
  /** Cuts every five to seven metres, counted from the side the map is on. */
  const cuts = (from: number, to: number, middle: number, name: string) => {
    const out = [from];
    const near = Math.abs(from - middle) <= Math.abs(to - middle);
    const sizes: number[] = [];
    for (let left = to - from, i = 0; left > 0; i++) {
      const want = 5 + Math.floor(chance(seed, `${name}${i}`) * 5) / 2;
      const size = left - want < 3.5 ? left : want;
      sizes.push(size);
      left -= size;
    }
    for (const size of near ? sizes : sizes.reverse()) out.push(out.at(-1)! + size);
    return out;
  };
  const xs = cuts(s.rect.x, s.rect.x + s.rect.width, extent.width / 2, "x");
  const ys = cuts(s.rect.y, s.rect.y + s.rect.height, extent.height / 2, "y");
  const rooms: CutRoom[] = [];
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const rect = {
        x: xs[i]!,
        y: ys[j]!,
        width: xs[i + 1]! - xs[i]!,
        height: ys[j + 1]! - ys[j]!,
      };
      if (
        rect.x > seen.x + seen.width ||
        rect.x + rect.width < seen.x ||
        rect.y > seen.y + seen.height ||
        rect.y + rect.height < seen.y
      )
        continue;
      const name = `${i}/${j}`;
      rooms.push({
        rect,
        kind: ROOMS[Math.floor(chance(seed, `kind${name}`) * ROOMS.length)]!,
        lit: chance(seed, `lit${name}`) < 0.32,
        seed: seed + i * 101 + j * 1009,
      });
    }
  // Somebody is always in: a third at least of the rooms anybody is looking at have a lamp on.
  const near = rooms
    .filter((r) => r.rect.x < extent.width + 4 && r.rect.y + r.rect.height > -4)
    .sort((a, b) => chance(a.seed, "lit") - chance(b.seed, "lit"));
  for (const room of near.slice(0, Math.ceil(near.length / 3))) room.lit = true;
  // Furthest first, which is the order they are painted over each other in.
  return rooms.sort((a, b) => a.rect.x - a.rect.y - (b.rect.x - b.rect.y));
}

/** Where a lit room's lamp stands: in its far corner, on whatever is there. */
const lampOf = ({ rect: r }: CutRoom): Point => ({ x: r.x + 1, y: r.y + r.height - 1.1 });

function furnish({ rect, kind, seed }: CutRoom, { box, flat }: Kit) {
  const r = inside(rect, 0.35);
  const [x0, y1] = [r.x, r.y + r.height];
  const roll = (q: string) => chance(seed, q);
  /** Along the wall on the left as it is seen, then along the one on the right. */
  const west = (from: number, long: number, deep: number): Rect => ({
    x: x0,
    y: y1 - from - long,
    width: deep,
    height: long,
  });
  const south = (from: number, long: number, deep: number): Rect => ({
    x: x0 + from,
    y: y1 - deep,
    width: long,
    height: deep,
  });
  const carton = (x: number, y: number, size: number, z: number, i: number) =>
    box(
      { x, y, width: size, height: size },
      z,
      z + size * 0.8,
      ["#8a6d48", "#75603f", "#5f6d74"][i % 3]!,
    );
  if (kind === "store") {
    for (const side of [south(1.2, r.width - 1.4, 0.6), west(0, r.height - 1.2, 0.6)])
      for (const z of [0.05, 0.6]) {
        box(side, z, z + 0.06, "#4d565b");
        const long = side.width > side.height;
        const n = Math.floor((long ? side.width : side.height) / 0.55);
        for (let i = n - 1; i >= 0; i--)
          if (roll(`c${z}${i}${long}`) < 0.75)
            carton(
              side.x + (long ? i * 0.55 : 0.08),
              side.y + (long ? 0.08 : i * 0.55),
              0.42,
              z + 0.06,
              i + (z > 0.5 ? 1 : 0),
            );
      }
    for (let i = 0; i < 3; i++)
      carton(r.x + 1.6 + i * 0.75, r.y + 0.9 + roll(`p${i}`) * 0.8, 0.62, 0, i);
  } else if (kind === "kitchen") {
    for (const side of [south(0, r.width - 0.4, 0.7), west(0.7, r.height - 1.4, 0.7)]) {
      box(side, 0, 0.86, "#5d6a6c");
      box(side, 0.86, 0.92, "#a9b2b0");
    }
    for (let i = 0; i < 3; i++)
      box(
        { x: x0 + 1.2 + i * 0.7, y: y1 - 0.55, width: 0.34, height: 0.34 },
        0.92,
        1.16,
        i % 2 ? "#8a5a34" : "#8f999b",
      );
    const island = {
      x: r.x + r.width / 2 - 0.9,
      y: r.y + r.height / 2 - 0.7,
      width: 1.9,
      height: 0.8,
    };
    box(island, 0, 0.86, "#626e70");
    box(island, 0.86, 0.92, "#b4bbb8");
  } else if (kind === "flat") {
    const rug = ["#7a3b3f", "#3f5a6b", "#6d6240", "#5b4a70", "#3f6b5a", "#8a5a34"][
      Math.floor(roll("rug") * 6)
    ]!;
    flat({ x: r.x + 1.5, y: r.y + 0.9, width: 2.4, height: 1.8 }, shade(rug, 0.9));
    const bed = south(1.1, 2, 1.45);
    box(bed, 0, 0.42, "#4a3b30");
    box(bed, 0.42, 0.56, rug);
    box({ ...bed, width: 0.45 }, 0.56, 0.7, "#c9c2b2");
    box(west(0, 0.7, 0.6), 0, 0.55, "#5c4734");
    box(west(1.9, 1.7, 0.75), 0, 0.42, "#4d5f58");
    box(west(1.9, 1.7, 0.2), 0.42, 0.8, "#56695f");
    box({ x: r.x + 1.9, y: r.y + 1.2, width: 1.1, height: 0.65 }, 0, 0.38, "#6f5840");
  } else if (kind === "workshop") {
    const bench = south(0.9, r.width - 1.4, 0.75);
    box(bench, 0, 0.8, "#4b4238");
    box(bench, 0.8, 0.88, "#7a6549");
    for (let i = 0; i < 5; i++)
      box(
        {
          x: bench.x + 0.3 + i * 0.7,
          y: bench.y + 0.25,
          width: 0.22 + roll(`t${i}`) * 0.2,
          height: 0.25,
        },
        0.88,
        1 + roll(`h${i}`) * 0.25,
        ["#9a3d30", "#59707a", "#9a8748"][i % 3]!,
      );
    box(west(1, 1.3, 0.6), 0, 1.05, "#7d352d");
    for (const z of [0.3, 0.6, 0.9]) box(west(1, 1.3, 0.62), z, z + 0.03, "#2f1b18");
    for (let i = 0; i < 2; i++)
      box(
        { x: r.x + 1.6 + i * 1.3, y: r.y + 1, width: 0.9, height: 0.9 },
        0,
        0.5,
        i ? "#58645f" : "#6c5a3e",
      );
  } else if (kind === "office") {
    for (let i = 0; i < Math.floor((r.height - 0.6) / 2.1); i++) {
      const y = y1 - 1.1 - i * 2.1;
      const desk = { x: r.x + 0.9, y, width: 1.9, height: 0.8 };
      box(desk, 0, 0.7, "#4b5057");
      box(desk, 0.7, 0.76, "#8f8a7d");
      box({ x: desk.x + 0.6, y: y + 0.45, width: 0.7, height: 0.1 }, 0.8, 1.2, "#20272d");
      box({ x: desk.x + 0.65, y: y - 0.7, width: 0.5, height: 0.5 }, 0, 0.5, "#39444d");
    }
    box({ x: r.x + r.width - 1, y: y1 - 0.6, width: 0.9, height: 0.5 }, 0, 1.05, "#69747a");
  } else {
    for (const [i, side] of [
      south(1, r.width - 1.6, 0.75),
      west(1.1, r.height - 1.8, 0.75),
    ].entries()) {
      const long = i === 0;
      const n = Math.floor((long ? side.width : side.height) / 0.85);
      for (let k = 0; k < n; k++) {
        const at = long
          ? { x: side.x + k * 0.85, y: side.y }
          : { x: side.x, y: side.y + (n - 1 - k) * 0.85 };
        box({ ...at, width: 0.8, height: 0.72 }, 0, 0.95, "#8d989b");
        if (long)
          box({ x: at.x + 0.2, y: at.y - 0.03, width: 0.4, height: 0.03 }, 0.3, 0.7, "#223440");
      }
    }
    box(
      { x: r.x + r.width / 2, y: r.y + r.height / 2 - 0.4, width: 1.8, height: 0.6 },
      0,
      0.42,
      "#5b6f6a",
    );
  }
}

function kitFor(ctx: CanvasRenderingContext2D, project: Project, metre: number): Kit {
  const { poly, corners } = painter(ctx, project);
  return {
    flat: (r, color, z = 0) => poly(corners(r, z * metre), color),
    box: (r, z0, z1, color) => {
      const hex = color.startsWith("#") ? color : "#666666";
      const low = corners(r, z0 * metre),
        high = corners(r, z1 * metre);
      poly([low[0]!, low[1]!, high[1]!, high[0]!], shade(hex, 0.74));
      poly([low[1]!, low[2]!, high[2]!, high[1]!], shade(hex, 0.5));
      poly(high, shade(hex, 1.08));
    },
  };
}

/** The floor plan of a cut building, under the pieces of wall that are left of it. */
export function paintCutRooms(
  ctx: CanvasRenderingContext2D,
  s: SceneStructure,
  rooms: readonly CutRoom[],
  project: Project,
  metre: number,
  extent: { width: number; height: number },
) {
  const { rect, corners, line } = painter(ctx, project);
  const kit = kitFor(ctx, project, metre);
  const inner = inside(s.rect, WALL);
  ctx.save();
  // The floor, and as far over the walls behind it as the furniture against them reaches.
  const [low, high] = [corners(inner), corners(inner, TALL * 1.35 * metre)];
  ctx.beginPath();
  for (const [i, p] of [low[0]!, low[1]!, low[2]!, high[2]!, high[3]!, high[0]!].entries())
    ctx[i ? "lineTo" : "moveTo"](p.x, p.y);
  ctx.closePath();
  ctx.clip();
  rect(inner, "#23282c");
  for (const room of rooms) {
    const r = overlap(room.rect, inner);
    const [floor, lay] = FLOOR[room.kind];
    rect(r, floor);
    for (let x = r.x + lay; x < r.x + r.width; x += lay)
      line(project({ x, y: r.y }), project({ x, y: r.y + r.height }), "rgba(14,17,20,.26)", 0.6);
    if (room.kind !== "flat")
      for (let y = r.y + lay; y < r.y + r.height; y += lay)
        line(project({ x: r.x, y }), project({ x: r.x + r.width, y }), "rgba(14,17,20,.26)", 0.6);
    // Darker into the corners, the way a room is.
    for (const [i, edge] of [0.9, 0.5, 0.2].entries())
      for (const strip of [
        { x: r.x, y: r.y, width: edge, height: r.height },
        { x: r.x, y: r.y + r.height - edge, width: r.width, height: edge },
      ])
        rect(strip, `rgba(8,10,14,${0.12 + i * 0.03})`);
    furnish(room, kit);
    if (room.lit) {
      const lamp = lampOf(room);
      kit.box(
        { x: lamp.x - 0.04, y: lamp.y - 0.04, width: 0.08, height: 0.08 },
        0.5,
        1.05,
        "#2c2a28",
      );
      kit.box(
        { x: lamp.x - 0.16, y: lamp.y - 0.16, width: 0.32, height: 0.32 },
        1.05,
        1.32,
        "#ffe2ad",
      );
    }
    // The walls between this room and the next, cut at the height of the ones outside.
    const T = 0.16;
    if (r.x + r.width < s.rect.x + s.rect.width - 0.1) {
      const door = r.y + 1 + chance(room.seed, "door") * (r.height - 2.6);
      for (const [from, to] of [
        [door + 1.1, r.y + r.height],
        [r.y, door],
      ] as const)
        kit.box(
          { x: r.x + r.width - T / 2, y: from, width: T, height: to - from },
          0,
          0.65,
          "#77726a",
        );
    }
    if (r.y > s.rect.y + 0.1)
      kit.box({ x: r.x, y: r.y - T / 2, width: r.width, height: T }, 0, 0.65, "#77726a");
  }
  // Out of the way of the fight, and further out of it the further off it gets.
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = "rgba(9,12,17,.26)";
  ctx.fillRect(-1e4, -1e4, 2e4, 2e4);
  const middle = project({ x: extent.width / 2, y: extent.height / 2 });
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(0.3, "rgba(9,12,17,0)");
  fade.addColorStop(1, "rgba(9,12,17,.86)");
  ctx.translate(middle.x, middle.y);
  ctx.scale(extent.width * 0.95 * metre, extent.width * 0.55 * metre);
  ctx.fillStyle = fade;
  ctx.fillRect(-9, -9, 18, 18);
  ctx.restore();
}

/** What a lamp somebody left on gives the room it is in. */
export function lightCutRooms(
  ctx: CanvasRenderingContext2D,
  s: SceneStructure,
  rooms: readonly CutRoom[],
  project: Project,
  metre: number,
  pass: "light" | "glow",
) {
  const { corners } = painter(ctx, project);
  for (const room of rooms.filter((r) => r.lit)) {
    const at = project(lampOf(room));
    const lamp = { x: at.x, y: at.y - 1.18 * metre };
    ctx.save();
    ctx.beginPath();
    // It lights its own four walls, what stands against them, and nothing past them.
    const [low, high] = [corners(room.rect), corners(room.rect, TALL * metre)];
    for (const [i, p] of [low[0]!, low[1]!, low[2]!, high[2]!, high[3]!, high[0]!].entries())
      ctx[i ? "lineTo" : "moveTo"](p.x, p.y);
    ctx.closePath();
    if (pass === "light") ctx.clip();
    const reach = (pass === "light" ? 5.2 : 0.9) * metre;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    const [color, power] = pass === "light" ? ["255,190,112", 0.8] : ["255,214,150", 0.7];
    g.addColorStop(0, `rgba(${color},${power})`);
    g.addColorStop(0.35, `rgba(${color},${power * 0.42})`);
    g.addColorStop(1, `rgba(${color},0)`);
    const c = pass === "light" ? at : lamp;
    ctx.translate(c.x, c.y);
    ctx.scale(reach, reach * (pass === "light" ? 0.55 : 1));
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
}
