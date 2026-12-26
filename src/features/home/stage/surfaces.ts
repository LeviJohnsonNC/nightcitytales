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
  plate: 0.42,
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

export async function loadMaterials(): Promise<MaterialSet> {
  const keys: MaterialKey[] = ["painted-metal", "painted-render", "facade-concrete"];
  const images = await Promise.all(
    keys.map(
      (key) =>
        new Promise<[MaterialKey, HTMLImageElement] | null>((done) => {
          const img = new Image();
          img.onload = () => done([key, img]);
          // Without it a floor is one color, and still a floor.
          img.onerror = () => done(null);
          img.src = materialUrl(key);
        }),
    ),
  );
  return prepareMaterials(Object.fromEntries(images.filter((i) => i !== null)), FLOOR);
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
    const n = x * 13 + y * 7;
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? "rgba(92,42,18,.22)" : "rgba(20,14,10,.2)";
      c.beginPath();
      c.ellipse(
        (x + some(n + i)) * FLOOR,
        top + some(n + i * 3) * FLOOR,
        8 + some(n + i) * 34,
        6 + some(n * 2 + i) * 20,
        some(n) * 3,
        0,
        7,
      );
      c.fill();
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
