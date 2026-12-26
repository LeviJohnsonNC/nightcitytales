/** The floor and the walls as they have been done, painted flat and laid on the room. The
 * finishes are the ones the fights use; how polished each is rides along with its color. */
import {
  readFinish,
  planOf,
  HOME_TALL,
  SIDES,
  wallLength,
  type HomeRoom,
  type Side,
} from "@/engine/homeRoom";
import type { PlaceLook } from "@/features/play/courtyard/placeLook";
import { paintRoomFloor } from "@/features/play/courtyard/roomFloors";
import { paintRoomWall } from "@/features/play/courtyard/roomWalls";
import {
  materialUrl,
  prepareMaterials,
  prepareRoomGrain,
  ROOM_GRAIN_URL,
  type MaterialKey,
  type MaterialSet,
} from "@/features/play/courtyard/surfaceMaterials";
import { mixed, shaded } from "./build";

type Ctx = CanvasRenderingContext2D;
/** Pixels to a metre of floor, and of wall. */
const FLOOR = 144,
  WALL = 128;
/** How polished each finish is. */
const FLOOR_GLOSS: Record<string, number> = {
  plate: 0.56,
  concrete: 0.3,
  boards: 0.46,
  tile: 0.62,
  check: 0.6,
  carpet: 0.04,
  tatami: 0.12,
  flags: 0.3,
  mosaic: 0.55,
  marble: 0.8,
  lit: 0.85,
};
const WALL_GLOSS: Record<string, number> = {
  hull: 0.3,
  tile: 0.6,
  plates: 0.42,
  panel: 0.45,
  smooth: 0.66,
  mirror: 0.92,
  timber: 0.3,
};

export function materialImage(url: string) {
  return new Promise<HTMLImageElement | null>((done) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => done(null);
    image.src = url;
  });
}
export async function loadMaterials(): Promise<MaterialSet> {
  const keys: MaterialKey[] = ["painted-metal", "painted-render", "facade-concrete"];
  const [grain, ...images] = await Promise.all(
    [ROOM_GRAIN_URL, ...keys.map(materialUrl)].map(materialImage),
  );
  const set = prepareMaterials(
    Object.fromEntries(keys.flatMap((key, i) => (images[i] ? [[key, images[i]]] : []))),
    FLOOR,
  );
  if (grain) prepareRoomGrain(grain, FLOOR, set);
  return set;
}

const lookOf = (finish: string, color: string, light = "#ffd9a0"): PlaceLook =>
  ({
    name: "",
    why: "",
    walls: {
      finish,
      color,
      lower: finish === "tile" ? mixed(color, "#1d2126", 0.45) : shaded(color, 0.62),
      trim: mixed(color, "#e8d6b0", 0.5),
      decor: [],
    },
    floor: { main: { finish: "concrete", color }, lounge: { finish: "concrete", color } },
    wood: "#6b4528",
    metal: "#6b7480",
    seat: color,
    light,
    ambient: "#101420",
    door: "#35e0ff",
    lamp: "bulb",
    table: "lacquer",
    counter: "steel",
    stools: false,
    bottles: ["#3f6a3a", "#6b4528"],
  }) as unknown as PlaceLook;
const some = (n: number) => {
  const v = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};
/** Leaves this much polish on what is there: the less solid, the shinier. */
const polish = (c: Ctx, x: number, y: number, w: number, h: number, gloss: number) => {
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = `rgba(0,0,0,${gloss / 2})`;
  c.fillRect(x, y, w, h);
  c.globalCompositeOperation = "source-over";
};

/** The side of a freight container, from the inside: pressed ribs, rust, and old paint. */
function paintHull(c: Ctx, x: number, w: number, h: number, start: number, color: string) {
  const m = WALL;
  for (let px = 0; px < w; px++) {
    const along = (start + px / m) / 0.25;
    const f = along - Math.floor(along);
    // Flat out, down the slope, flat in, and back up.
    const k = f < 0.3 ? 1.06 : f < 0.45 ? 1.24 : f < 0.8 ? 0.8 : 0.52;
    c.fillStyle = shaded(color, k);
    c.fillRect(x + px, 0, 1, h);
  }
  for (let i = 0; i < 16; i++) {
    const n = Math.floor(start) * 37 + i;
    const [at, top] = [x + some(n) * w, some(n + 5) * h * 0.9];
    const wide = 3 + some(n + 9) * 12;
    const g = c.createLinearGradient(0, top, 0, top + 40 + some(n + 2) * 150);
    g.addColorStop(0, `rgba(96,42,18,${0.3 + some(n) * 0.3})`);
    g.addColorStop(1, "rgba(96,42,18,0)");
    c.fillStyle = g;
    c.fillRect(at, top, wide, 200);
  }
  for (let i = 0; i < 26; i++) {
    const n = Math.floor(start) * 53 + i;
    c.fillStyle = i % 3 ? "rgba(70,30,14,.35)" : "rgba(214,190,160,.16)";
    c.beginPath();
    c.ellipse(
      x + some(n) * w,
      h * (0.35 + 0.65 * some(n + 1)),
      2 + some(n + 2) * 11,
      1 + some(n + 3) * 6,
      some(n) * 3,
      0,
      7,
    );
    c.fill();
  }
  // The reinforcing channel where water settles, and a thin line of
  // clean alloy where the paint has worn off the folded edge.
  for (const at of [h * 0.055, h * 0.862]) {
    c.fillStyle = "#120f15aa";
    c.fillRect(x, at, w, 10);
    c.fillStyle = shaded(color, 0.68);
    c.fillRect(x, at - 2, w, 7);
    c.fillStyle = "#ffd4a582";
    c.fillRect(x, at - 2, w, 1.4);
    c.fillStyle = "#120b1457";
    c.fillRect(x, at + 4, w, 2.5);
    for (let i = 0; i < 4; i++) {
      const u = x + 5 + 32 * i;
      const rust = c.createLinearGradient(0, at + 6, 0, at + 20 + some(i + start) * 56);
      rust.addColorStop(0, "#46232186");
      rust.addColorStop(1, "#66190500");
      c.fillStyle = rust;
      c.fillRect(u - 2, at + 5, 4, 76);
      c.fillStyle = "#1a1115";
      c.fillRect(u - 2, at, 4, 4);
      c.fillStyle = "#beae94";
      c.fillRect(u - 1, at - 1, 2, 2);
    }
  }
  for (let k = 0; k < 4; k++) {
    const u = x + k * 32 + 10;
    c.fillStyle = "#f6ba862e";
    c.fillRect(u, 0, 1.5, h);
    c.fillStyle = "#0f0b1764";
    c.fillRect(u + 15, 0, 3, h);
    for (let i = 0; i < 27; i++) {
      const seed = i * 4 + k + start * 91;
      const top = some(seed) * h;
      c.fillStyle = i % 4 ? "#1d141656" : "#efddb868";
      c.fillRect(u + some(seed + 2) * 4 - 2, top, some(seed + 4) * 3 + 1, 1 + some(seed + 54) * 6);
    }
  }
  // A faded capacity stencil on a single panel.
  if (start === 1) {
    c.save();
    c.translate(x + 16, h * 0.22);
    c.fillStyle = "#f0d9ad7c";
    c.font = "bold 22px monospace";
    c.fillText("NC  07", 0, 21);
    c.fillRect(0, 27, 87, 2);
    for (let j = 0; j < 34; j++) {
      const a = some(j * 12);
      c.fillRect(j * 2.55, 33, a * 1.9 + 0.36, 13);
    }
    c.restore();
  }
  const g = c.createLinearGradient(0, h * 0.72, 0, h);
  g.addColorStop(0, "rgba(40,20,10,0)");
  g.addColorStop(1, "rgba(34,18,10,.6)");
  c.fillStyle = g;
  c.fillRect(x, h * 0.72, w, h);
}
function wallCell(c: Ctx, x: number, along: number, text: string) {
  const { finish, color } = readFinish(text);
  const [w, h] = [WALL, HOME_TALL * WALL];
  c.save();
  c.beginPath();
  c.rect(x, 0, w, h);
  c.clip();
  c.clearRect(x, 0, w, h);
  // Whatever a painter leaves alone is wall, and not a hole to be polished.
  c.fillStyle = color;
  c.fillRect(x, 0, w, h);
  if (finish === "hull") paintHull(c, x, w, h, along, color);
  else
    paintRoomWall(
      c,
      {
        quad: [
          { x, y: h },
          { x: x + w, y: h },
          { x: x + w, y: 0 },
          { x, y: 0 },
        ],
        start: along,
        length: 1,
        height: HOME_TALL,
        tone: 1,
        section: 0,
      },
      lookOf(finish, color),
    );
  polish(c, x, 0, w, h, WALL_GLOSS[finish] ?? 0.12);
  c.restore();
}
function floorCell(
  c: Ctx,
  materials: MaterialSet,
  x: number,
  y: number,
  deep: number,
  text: string,
) {
  const { finish, color } = readFinish(text);
  const top = (deep - y - 1) * FLOOR;
  c.save();
  c.beginPath();
  c.rect(x * FLOOR, top, FLOOR, FLOOR);
  c.clip();
  c.clearRect(x * FLOOR, top, FLOOR, FLOOR);
  const second = {
    check: mixed(color, "#17181c", 0.86),
    marble: mixed(color, "#5a5048", 0.6),
    mosaic: mixed(color, "#e0c890", 0.55),
    lit: mixed(color, "#35e0ff", 0.7),
  }[finish];
  paintRoomFloor(
    c,
    (p) => ({ x: p.x * FLOOR, y: (deep - p.y) * FLOOR }),
    { x, y, width: 1, height: 1 },
    { finish, color, ...(second ? { second } : {}) } as Parameters<typeof paintRoomFloor>[3],
    lookOf("plaster", color),
    materials,
  );
  if (finish === "plate") {
    // An old stain, bleeding into the tread. Keep the clean stretches
    // mirrored and the rough patches diffuse.
    const n = x * 39 + y * 7;
    if (some(n + 8) > (y === deep - 1 || x === 0 ? 0.43 : 0.8)) {
      const sx = (x + 0.14 + some(n) * 0.7) * FLOOR,
        sy = top + (0.12 + some(n + 3) * 0.74) * FLOOR;
      const r = 10 + some(n + 6) * 49;
      c.save();
      c.translate(sx, sy);
      c.rotate(some(n) * 4);
      c.scale(1, 0.31 + some(n + 3) * 0.38);
      const oil = c.createRadialGradient(0, 0, 0, 0, 0, r);
      oil.addColorStop(0, "#16142991");
      oil.addColorStop(0.54, "#22162072");
      oil.addColorStop(0.84, "#78361c52");
      oil.addColorStop(1, "#391f1600");
      c.fillStyle = oil;
      c.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 5 ? "#1c12204a" : "#99674a4d";
        c.beginPath();
        c.arc(
          (some(n * 19 + i) - 0.5) * r * 2.2,
          (some(n * 61 + i) - 0.5) * r * 1.5,
          1 + some(n * 3 + i) * 5,
          0,
          7,
        );
        c.fill();
      }
      c.restore();
    }
  }
  polish(c, x * FLOOR, top, FLOOR, FLOOR, FLOOR_GLOSS[finish] ?? 0.3);
  c.restore();
}

/** One painted canvas for the floor and one for each wall. */
export class Surfaces {
  readonly sheets: Record<"floor" | Side, HTMLCanvasElement>;
  private readonly was: Record<"floor" | Side, string[]> = {
    floor: [],
    back: [],
    left: [],
    front: [],
    right: [],
  };
  constructor(
    home: HomeRoom,
    private readonly materials: MaterialSet,
  ) {
    const plan = planOf(home.plan);
    const sheet = (w: number, h: number) => {
      const c = document.createElement("canvas");
      c.width = Math.round(w);
      c.height = Math.round(h);
      return c;
    };
    this.sheets = {
      floor: sheet(plan.width * FLOOR, plan.depth * FLOOR),
      ...(Object.fromEntries(
        SIDES.map((s) => [s, sheet(wallLength(plan, s) * WALL, HOME_TALL * WALL)]),
      ) as Record<Side, HTMLCanvasElement>),
    };
  }
  /** Repaint whatever is not as it was, and say which sheets that was. */
  update(home: HomeRoom): ("floor" | Side)[] {
    const plan = planOf(home.plan);
    const changed: ("floor" | Side)[] = [];
    const cells = (
      what: "floor" | Side,
      list: readonly string[],
      paint: (c: Ctx, i: number, text: string) => void,
    ) => {
      const was = this.was[what];
      const c = this.sheets[what].getContext("2d")!;
      let some = false;
      list.forEach((text, i) => {
        if (was[i] === text) return;
        paint(c, i, text);
        some = true;
      });
      if (some) changed.push(what);
      this.was[what] = [...list];
    };
    cells("floor", home.floors, (c, i, text) =>
      floorCell(c, this.materials, i % plan.width, Math.floor(i / plan.width), plan.depth, text),
    );
    for (const s of SIDES) cells(s, home.walls[s], (c, i, text) => wallCell(c, i * WALL, i, text));
    return changed;
  }
  /** A square of it, for a shop's card or for trying it on a wall. */
  sample(what: "floor" | "wall", text: string, metres = 2): HTMLCanvasElement {
    const c = document.createElement("canvas");
    const tall = what === "wall" ? HOME_TALL : metres;
    const px = what === "wall" ? WALL : FLOOR;
    c.width = metres * px;
    c.height = tall * px;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < metres; i++)
      if (what === "wall") wallCell(ctx, i * WALL, i, text);
      else for (let j = 0; j < metres; j++) floorCell(ctx, this.materials, i, j, metres, text);
    // Shown on a page, polish is not a hole.
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = readFinish(text).color;
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }
}
