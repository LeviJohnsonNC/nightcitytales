/** The counter, shelves and tables of a named place, built from the furniture kit's own
 * solids inside the same saved two-metre section. A stool stands in front of its counter,
 * within the counter's footprint: the counter is drawn narrower, never the section wider. */
import type { Point } from "@/engine";
import { panel } from "./furnitureFinish";
import { mix, shade, tones, veil, type Hex, type PlaceLook } from "./placeLook";

type Tones = readonly string[];
export type FurnitureKit = {
  ctx: CanvasRenderingContext2D;
  /** Metres across and along the section, and the kit's own height units (50 to a metre). */
  point: (x: number, y: number, z?: number) => Point;
  poly: (points: Point[], color: string, stroke?: string) => void;
  slab: (
    x: number,
    y: number,
    w: number,
    d: number,
    bottom: number,
    top: number,
    colors: string[],
  ) => void;
  rotation: 0 | 90;
  wood: string[];
  metal: string[];
  seat: string[];
};
type Box = (u: number, v: number, w: number, h: number, color: string) => void;

/** The kit's materials in a place's own colours. */
export const roomTones = (look: PlaceLook) => ({
  wood: [...tones(look.wood)] as string[],
  metal: [...tones(look.metal)] as string[],
  seat: [...tones(look.seat)] as string[],
});

/** Whether the shelves behind the bar are joinery, or steel like the rest of the counter. */
export const timberShelves = (look: PlaceLook) =>
  ["timber", "painted", "stone", "tile"].includes(look.counter);

const CLOTHS: Partial<Record<PlaceLook["table"], Hex>> = {
  cloth: "#cfc8b8",
  redcloth: "#8a2624",
  goldcloth: "#a97e3c",
};

function pens({ ctx, point }: FurnitureKit) {
  /** A flat round thing: in this projection a circle is an ellipse of these radii. */
  const round = (x: number, y: number, z: number, r: number, color: string, stroke?: string) => {
    const p = point(x, y, z);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 90.5, r * 52.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (!stroke) return;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };
  /** An upright round thing: a post, a bottle, a candle. */
  const post = (x: number, y: number, bottom: number, top: number, r: number, colors: Tones) => {
    const a = point(x, y, bottom),
      b = point(x, y, top);
    const w = r * 90.5;
    ctx.fillStyle = colors[1]!;
    ctx.fillRect(a.x - w, b.y, w * 2, a.y - b.y);
    ctx.fillStyle = colors[0]!;
    ctx.fillRect(a.x - w, b.y, w * 1.15, a.y - b.y);
    ctx.fillStyle = colors[2]!;
    ctx.fillRect(a.x - w * 0.7, b.y, w * 0.4, a.y - b.y);
  };
  /** Painted straight onto an upright face, `v` running down it. */
  const front = (
    x: number,
    y: number,
    w: number,
    bottom: number,
    top: number,
    draw: (box: Box) => void,
  ) =>
    panel(ctx, point(x, y, top), point(x + w, y, top), point(x, y, bottom), () =>
      draw((u, v, bw, bh, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(u, v, bw, bh);
      }),
    );
  const bottle = (x: number, y: number, z: number, h: number, color: string) => {
    const glass = tones(color);
    round(x + 0.012, y - 0.012, z, 0.094, "#09091566");
    round(x, y, z, 0.058, glass[1]!);
    post(x, y, z, z + h * 0.66, 0.058, glass);
    round(x, y, z + h * 0.66, 0.058, glass[2]!);
    post(x, y, z + h * 0.6, z + h, 0.026, tones(mix(color, "#ffffff", 0.25)));
    const label = Math.sin(x * 13) > 0 ? "#f2d99a" : "#ffe8dd";
    post(x, y, z + h * 0.16, z + h * 0.465, 0.059, tones(mix(label, color, 0.22)));
    post(x, y, z + h * 0.235, z + h * 0.31, 0.059, tones(color));
    post(x, y, z + h * 0.916, z + h, 0.031, tones(label));
    round(x, y, z + h, 0.031, "#fff4dd");
  };
  return { round, post, front, bottle };
}

function paintStool(kit: FurnitureKit, look: PlaceLook, x: number, y: number) {
  const { round, post } = pens(kit);
  const cushion = tones(look.seat);
  if (look.counter === "timber" || look.counter === "painted") {
    for (const [u, v] of [
      [0.1, 0.1],
      [-0.1, 0.1],
      [0.1, -0.1],
      [-0.1, -0.1],
    ] as const)
      post(x + u, y + v, 0, 32, 0.018, kit.wood);
    round(x, y, 32, 0.17, kit.wood[1]!);
  } else {
    round(x, y, 0.6, 0.16, kit.metal[1]!);
    round(x, y, 2, 0.13, kit.metal[2]!);
    post(x, y, 2, 32, 0.026, kit.metal);
    round(x, y, 11, 0.12, "#00000000", kit.metal[2]);
    round(x, y, 32, 0.17, kit.metal[1]!);
  }
  round(x, y, 35, 0.17, cushion[1]);
  round(x, y, 37, 0.17, cushion[0], veil(cushion[2], 0.9));
  round(x, y - 0.02, 37.4, 0.09, veil(cushion[2], 0.45));
}

/** A clear box: its far edges first, so it is seen through. */
function paintGlass(
  kit: FurnitureKit,
  tint: string,
  [x, y, w, d]: readonly [number, number, number, number],
  bottom: number,
  top: number,
  inside: () => void,
) {
  const { point, poly, rotation } = kit;
  const quad = (points: number[][], a: number) =>
    poly(
      points.map(([u, v, z]) => point(u!, v!, z)),
      veil(tint, a),
      veil(mix(tint, "#ffffff", 0.6), 0.75),
    );
  const [x2, y2] = [x + w, y + d];
  quad(
    [
      [x, y2, bottom],
      [x2, y2, bottom],
      [x2, y2, top],
      [x, y2, top],
    ],
    0.5,
  );
  inside();
  const end = rotation === 90 ? x : x2;
  quad(
    [
      [end, y, bottom],
      [end, y2, bottom],
      [end, y2, top],
      [end, y, top],
    ],
    0.42,
  );
  quad(
    [
      [x, y, bottom],
      [x2, y, bottom],
      [x2, y, top],
      [x, y, top],
    ],
    0.34,
  );
}

export function paintRoomBar(kit: FurnitureKit, look: PlaceLook) {
  const { slab, wood, metal } = kit;
  const { front, bottle, round, post } = pens(kit);
  const near = look.stools ? 0.66 : 0.18;
  const depth = 1.82 - near;
  const { counter, glow } = look;
  const trim = look.walls.trim;
  const stone = tones(mix(look.floor.main.color, "#d8d0c4", 0.35));
  const tops: Record<PlaceLook["counter"], string[]> = {
    timber: wood,
    painted: wood,
    case: metal,
    steel: metal,
    plate: metal,
    stone,
    tile: stone,
    glass: tones(mix(look.metal, "#eef6fa", 0.5)),
  };
  if (counter === "glass") {
    const tint = glow ?? look.light;
    slab(0.03, near, 1.94, depth, 0, 7, metal);
    paintGlass(kit, tint, [0.05, near + 0.02, 1.9, depth - 0.04], 7, 47, () => {
      // Lit tubes standing inside the bar.
      for (let i = 0; i < 6; i++) {
        post(0.24 + i * 0.3, near + 0.3, 7, 45, 0.05, [
          veil(tint, 0.62),
          veil(tint, 0.34),
          "#ffffffc0",
        ]);
      }
    });
    front(0.05, near, 1.9, 7, 47, (box) => {
      box(0, 0, 1, 0.05, "#ffffffb0");
      box(0, 0.86, 1, 0.14, veil(tint, 0.55));
      for (const u of [0.02, 0.5, 0.98]) box(u - 0.006, 0, 0.012, 1, "#ffffff96");
      box(0.12, 0.1, 0.05, 0.7, "#ffffff3d");
      box(0.62, 0.1, 0.09, 0.7, "#ffffff26");
    });
  } else {
    const body: Record<Exclude<PlaceLook["counter"], "glass">, string[]> = {
      timber: wood,
      painted: tones(look.glow ?? look.walls.lower),
      case: tones(look.walls.lower),
      steel: metal,
      plate: metal,
      stone,
      tile: tones(look.walls.lower),
    };
    slab(0.04, near + 0.02, 1.92, depth - 0.04, 0, 48, body[counter]);
    front(0.04, near + 0.015, 1.92, 0, 48, (box) => {
      if (counter === "timber" || counter === "painted") {
        for (let i = 0; i < 4; i++) {
          box(0.02 + i * 0.245, 0.14, 0.215, 0.62, "#00000047");
          box(0.035 + i * 0.245, 0.17, 0.185, 0.55, shade(body[counter]![0]!, 1.16));
          box(0.035 + i * 0.245, 0.17, 0.185, 0.03, "#ffe9c83d");
        }
      } else if (counter === "tile") {
        for (let i = 0; i < 12; i++)
          for (let j = 0; j < 5; j++)
            box(
              i / 12 + 0.006,
              0.04 + j * 0.18,
              1 / 12 - 0.012,
              0.165,
              (i + j) % 2 ? shade(look.walls.lower, 1.35) : mix(trim, look.walls.lower, 0.55),
            );
      } else if (counter === "stone") {
        for (let i = 0; i < 3; i++) {
          box(i / 3, 0, 0.012, 1, "#00000040");
          box(i / 3 + 0.05, 0.12, 0.22, 0.7, "#ffffff1c");
          box(i / 3 + 0.1, 0.2, 0.012, 0.5, veil(look.floor.main.second ?? "#6a625a", 0.45));
        }
        box(0, 0, 1, 0.05, shade(look.metal, 1));
        box(0, 0.9, 1, 0.05, shade(look.metal, 0.8));
      } else if (counter === "case") {
        // What used to be the meat counter, with bottles where the steaks were.
        box(0.02, 0.06, 0.96, 0.6, "#16242b");
        box(0.03, 0.08, 0.94, 0.55, veil(glow ?? "#d8f2f8", 0.36));
        for (let i = 0; i < 14; i++)
          box(
            0.05 + i * 0.066,
            0.22 + (i % 3) * 0.04,
            0.036,
            0.4 - (i % 3) * 0.04,
            look.bottles[i % 2]!,
          );
        box(0.03, 0.08, 0.94, 0.035, "#f4fdffc8");
        box(0.12, 0.1, 0.06, 0.5, "#ffffff3a");
        box(0, 0.68, 1, 0.05, metal[2]!);
      } else {
        for (const u of [0, 0.5]) {
          box(u, 0, 0.012, 1, "#00000066");
          box(u + 0.012, 0, 0.01, 1, "#ffffff3d");
          for (const v of [0.12, 0.84])
            for (const w of [0.05, 0.43]) box(u + w, v, 0.022, 0.05, "#e4eaec8c");
        }
        if (counter === "plate")
          for (let i = 0; i < 18; i++)
            box((i * 0.0555) % 1, 0.3 + (i % 4) * 0.13, 0.026, 0.02, "#ffffff2e");
        else box(0, 0.28, 1, 0.24, "#ffffff17");
      }
    });
    // Somewhere to put a boot.
    slab(0.06, near - 0.07, 1.88, 0.05, 8, 10.5, tones(mix(look.metal, "#b08a48", 0.45)));
  }
  slab(0, near - 0.1, 2, depth + 0.14, 48, 54, tops[counter]);
  if (glow && counter !== "painted")
    front(0.03, near - 0.105, 1.94, 45.5, 48.5, (box) => {
      box(0, 0, 1, 1, glow);
      box(0, 0.1, 1, 0.3, "#ffffffb8");
    });
  // Reflections, rubber drip trays, straws and water rings. These sit
  // on the actual counter and leave the projection of the stools free.
  const { ctx, point } = kit;
  const shine = glow ?? look.light;
  panel(ctx, point(0.03, 1.845, 54), point(1.97, 1.845, 54), point(0.03, near - 0.085, 54), () => {
    const reflected = ctx.createLinearGradient(0.2, 0, 0.91, 1);
    reflected.addColorStop(0, "#010b164f");
    reflected.addColorStop(0.55, "#15162511");
    reflected.addColorStop(0.62, veil(shine, 0.19));
    reflected.addColorStop(0.85, "#ffffe435");
    reflected.addColorStop(1, "#19112058");
    ctx.fillStyle = reflected;
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = "#120e18a4";
    ctx.fillRect(0.034, 0.095, 0.932, 0.337);
    ctx.fillStyle = "#ffffff46";
    for (let i = 0; i < 28; i++) ctx.fillRect(0.055 + i * 0.032, 0.113, 0.006, 0.302);
    ctx.fillStyle = veil(shine, 0.78);
    ctx.fillRect(0.04, 0.096, 0.917, 0.014);
    for (const [x, y] of [
      [0.377, 0.81],
      [0.659, 0.56],
      [0.352, 0.792],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 0.051, 0, 5.8);
      ctx.lineWidth = 0.009;
      ctx.strokeStyle = "#fcf1db67";
      ctx.stroke();
    }
  });
  // Along the staff's side: what the place pours.
  if (counter === "timber" && look.stools) {
    slab(0.62, near + 0.42, 0.76, 0.1, 54, 64, tones("#a5803e"));
    for (const [i, x] of [0.72, 0.94, 1.16].entries()) {
      post(x + 0.05, near + 0.4, 60, 74, 0.026, tones(["#7c2a24", "#2f5a3c", "#c79a3e"][i]!));
      post(x + 0.05, near + 0.36, 55, 60, 0.014, tones("#c79a4e"));
    }
  } else if (counter === "tile") {
    for (const x of [0.5, 0.95, 1.4]) {
      post(x, near + 0.4, 54, 64, 0.075, tones("#a5642e"));
      round(x, near + 0.4, 64, 0.075, "#d39a56");
      post(x, near + 0.4, 64, 68, 0.02, tones("#7a4420"));
    }
  }
  const row = near + depth * 0.72;
  for (const [i, x] of [0.184, 0.369, 0.556, 1.624].entries())
    bottle(x, row + (i % 2 ? 0.057 : -0.024), 54, [14, 18, 12, 16][i]!, look.bottles[i % 2]!);
  // Along the customers' side: a glass or two.
  for (const x of [0.425, 1.5]) {
    const y = near + 0.165;
    round(x, y, 54, 0.119, "#262121d4");
    round(x, y, 54.4, 0.092, "#e4c591af");
    post(x, y, 54, 61, 0.061, ["#dcebf0ba", "#a1d0d684", "#ffffffaa"]);
    post(x, y, 54.3, 58, 0.055, tones(x > 1 ? "#ac5841" : "#d69143"));
    round(x, y, 58, 0.05, "#ffba59");
    round(x, y, 61, 0.064, "#efe9ff58", "#ffffff95");
    round(x - 0.024, y, 58.6, 0.022, "#fff9d9ec");
  }
  if (look.stools) {
    const seats = [0.34, 1, 1.66];
    // The nearest is drawn last, whichever way the counter runs.
    for (const x of kit.rotation === 90 ? [...seats].reverse() : seats)
      paintStool(kit, look, x, 0.26);
  }
}

export function paintRoomBackbar(kit: FurnitureKit, look: PlaceLook) {
  const { slab, wood, metal, point, poly } = kit;
  const { front, bottle, post, round } = pens(kit);
  const timber = timberShelves(look);
  const body = timber ? wood : metal;
  const lit = look.glow && look.counter !== "painted" ? look.glow : undefined;
  slab(0, 0.45, 2, 1.35, 0, 44, body);
  front(0, 0.445, 2, 0, 44, (box) => {
    for (let i = 0; i < 4; i++) {
      box(0.015 + i * 0.25, 0.1, 0.22, 0.76, "#00000042");
      box(0.03 + i * 0.25, 0.14, 0.19, 0.68, shade(body[0]!, 1.12));
      box(0.1 + i * 0.25, 0.3, 0.05, 0.035, metal[2]!);
    }
  });
  slab(0, 0.4, 2, 1.42, 44, 47, look.counter === "stone" ? tones("#b8ae9e") : body);
  // The panel the bottles stand against: a lit one where the place has light to spare.
  poly(
    [point(0, 1.78, 47), point(2, 1.78, 47), point(2, 1.78, 83), point(0, 1.78, 83)],
    lit ? mix(lit, "#ffffff", 0.42) : shade(look.walls.lower, 0.9),
    body[1],
  );
  if (lit)
    front(0, 1.775, 2, 47, 83, (box) => {
      for (const v of [0.02, 0.5]) box(0, v, 1, 0.09, "#ffffffb0");
      box(0, 0.2, 1, 0.3, veil(lit, 0.4));
    });
  front(0, 1.773, 2, 47, 83, (box) => {
    box(0.016, 0.03, 0.968, 0.94, "#0c07144c");
    for (let i = 0; i < 5; i++) box(0.032 + i * 0.23, 0.04, 0.016, 0.91, "#22142382");
    if (lit) for (const v of [0.038, 0.524]) box(0.025, v, 0.95, 0.031, "#fffae2ed");
  });
  const colors = [...look.bottles, mix(look.bottles[0], "#e8e0cc", 0.55)];
  for (const [shelf, z] of [47, 65].entries()) {
    if (shelf) slab(0, 1.18, 2, 0.6, z - 2, z, body);
    for (let i = 0; i < 8; i++)
      bottle(
        0.16 + i * 0.24,
        shelf ? 1.36 : 1.3,
        z,
        12 + ((i * 5 + shelf) % 4) * 1.5,
        colors[(i * 7 + shelf) % 3]!,
      );
  }
  for (const x of [0, 1.94]) slab(x, 1.6, 0.06, 0.2, 47, 83, body);
  // Glass wash and a stack of cups in front of the lit shelves.
  slab(0.17, 0.513, 0.764, 0.453, 47, 48.5, metal);
  for (let x = 0.29; x < 0.88; x += 0.168) {
    post(x, 0.72, 48.5, 54, 0.059, ["#ccdedbca", "#748e96c4", "#fdfffcd4"]);
    round(x, 0.72, 54, 0.058, "#acd1d69b", "#f2ffffce");
  }
}

/** Only the light a counter or its shelves give off, in the same place as they are drawn. */
export function paintRoomGlow(kit: FurnitureKit, look: PlaceLook, kind: "bar" | "backbar") {
  const { ctx, point } = kit;
  const { front, post } = pens(kit);
  const glow = look.glow!;
  if (look.counter === "painted") return;
  const halo = (z: number, power: number) => {
    const p = point(1, kind === "bar" ? 0.5 : 1.7, z);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 112);
    g.addColorStop(0, veil(glow, power));
    g.addColorStop(1, veil(glow, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 320);
  };
  if (kind === "backbar") {
    halo(64, 0.2);
    front(0, 1.775, 2, 47, 83, (box) => {
      box(0, 0, 1, 1, veil(glow, 0.34));
      for (const v of [0.02, 0.5]) box(0, v, 1, 0.09, veil(mix(glow, "#ffffff", 0.5), 0.8));
    });
    return;
  }
  const near = look.stools ? 0.66 : 0.18;
  halo(40, 0.16);
  if (look.counter === "glass") {
    for (let i = 0; i < 6; i++)
      post(0.24 + i * 0.3, near + 0.3, 7, 45, 0.05, [
        veil(glow, 0.55),
        veil(glow, 0.4),
        veil(mix(glow, "#ffffff", 0.6), 0.9),
      ]);
    front(0.05, near, 1.9, 7, 47, (box) => {
      box(0, 0, 1, 1, veil(glow, 0.22));
      box(0, 0.86, 1, 0.14, veil(glow, 0.6));
    });
  }
  if (look.counter === "case")
    front(0.04, near + 0.015, 1.92, 0, 48, (box) => {
      box(0.03, 0.08, 0.94, 0.55, veil(glow, 0.4));
      box(0.03, 0.08, 0.94, 0.05, "#ffffffb0");
    });
  front(0.03, near - 0.105, 1.94, 45.5, 48.5, (box) => box(0, 0, 1, 1, veil(glow, 0.9)));
}

/** The top of a table and what is on it, at any size and height. */
function paintTop(
  kit: FurnitureKit,
  look: PlaceLook,
  [x, y, w, d]: readonly [number, number, number, number],
  z: number,
) {
  const { slab, wood, metal, ctx, point, poly } = kit;
  const { round, post, bottle } = pens(kit);
  const cx = x + w / 2,
    cy = y + d / 2;
  const glass = (u: number, v: number, at = z) =>
    post(u, v, at, at + 6, 0.032, [veil("#dcebf0", 0.85), veil("#9fb4bc", 0.7), "#ffffffd0"]);
  const candle = (color: string) => {
    post(cx, cy, z, z + 3, 0.03, metal);
    post(cx, cy, z + 3, z + 9, 0.055, tones(color));
    round(cx, cy, z + 9, 0.055, mix(color, "#fff4d8", 0.7));
  };
  const cloth = CLOTHS[look.table];
  if (cloth) {
    slab(x, y, w, d, z - 15, z, tones(cloth));
    for (let i = 1; i < 6; i++) {
      const a = point(x + (w * i) / 6, y - 0.002, z - 1),
        b = point(x + (w * i) / 6, y - 0.002, z - 15);
      ctx.strokeStyle = "#00000026";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      round(cx, cy + side * d * 0.3, z + 0.4, 0.13, "#ece8de", "#b9b2a4");
      round(cx, cy + side * d * 0.3, z + 0.8, 0.07, mix(cloth, "#8a4a2a", 0.4));
      glass(cx + 0.24, cy + side * d * 0.2);
    }
    return candle(look.table === "cloth" ? "#f0dcae" : look.walls.trim);
  }
  switch (look.table) {
    case "felt": {
      slab(x, y, w, d, z - 9, z + 2, wood);
      poly(
        [
          point(x + 0.13, y + 0.13, z + 2.2),
          point(x + w - 0.13, y + 0.13, z + 2.2),
          point(x + w - 0.13, y + d - 0.13, z + 2.2),
          point(x + 0.13, y + d - 0.13, z + 2.2),
        ],
        "#2c7a48",
        "#123a24",
      );
      for (const u of [x + 0.11, x + w - 0.11])
        for (const v of [y + 0.11, y + d - 0.11]) round(u, v, z + 2.4, 0.07, "#0b0d0c");
      for (const [u, v, c] of [
        [0.32, 0.4, "#e9e4d2"],
        [0.55, 0.62, "#c8362c"],
        [0.62, 0.56, "#d9a42c"],
        [0.66, 0.7, "#2f4a8f"],
        [0.4, 0.74, "#1a1a1c"],
        [0.76, 0.34, "#c86a2a"],
      ] as const)
        round(x + w * u, y + d * v, z + 4, 0.034, c, "#00000066");
      return;
    }
    case "glass":
      poly(
        [point(x, y, z), point(x + w, y, z), point(x + w, y + d, z), point(x, y + d, z)],
        veil(mix(look.glow ?? look.light, "#e6f2f8", 0.5), 0.55),
        "#ffffffb8",
      );
      poly(
        [
          point(x + w * 0.2, y, z + 0.2),
          point(x + w * 0.36, y, z + 0.2),
          point(x + w * 0.7, y + d, z + 0.2),
          point(x + w * 0.54, y + d, z + 0.2),
        ],
        "#ffffff2e",
        "#ffffff00",
      );
      glass(cx - 0.2, cy + 0.1);
      glass(cx + 0.25, cy - 0.15);
      return;
    case "brass":
      slab(x + w * 0.18, y + d * 0.18, w * 0.64, d * 0.64, z - 5, z - 1, wood);
      round(cx, cy, z, Math.min(w, d) * 0.46, metal[1]!);
      round(cx, cy, z + 1.4, Math.min(w, d) * 0.46, metal[0]!, metal[2]);
      round(cx, cy, z + 1.5, Math.min(w, d) * 0.32, "#00000000", shade(look.metal, 0.7));
      round(cx, cy, z + 1.5, Math.min(w, d) * 0.18, "#00000000", shade(look.metal, 0.7));
      post(cx - 0.12, cy + 0.1, z + 1.5, z + 11, 0.07, tones("#a5642e"));
      post(cx - 0.12, cy + 0.1, z + 11, z + 15, 0.025, tones("#d39a56"));
      for (const u of [0.12, 0.3]) post(cx + u, cy - 0.14, z + 1.5, z + 5, 0.035, tones("#e6e0d2"));
      return;
    case "stone":
      slab(x, y, w, d, z - 4, z, tones(mix(look.floor.main.color, "#3a3430", 0.35)));
      slab(x, y - 0.004, w, 0.01, z - 1.4, z, tones(look.metal));
      glass(cx - 0.18, cy);
      glass(cx + 0.24, cy + 0.18);
      return candle(mix(look.light, look.walls.trim, 0.35));
    case "lacquer": {
      slab(x, y, w, d, z - 4, z, tones("#241c22"));
      slab(x, y - 0.004, w, 0.01, z - 1.6, z - 0.4, tones(look.walls.trim));
      for (const [u, v, c] of [
        [-0.2, 0.1, "#d8c8a4"],
        [0.12, -0.12, look.walls.trim],
        [0.24, 0.2, look.bottles[1]],
      ] as const) {
        round(cx + u, cy + v, z + 0.5, 0.1, c, "#00000050");
        round(cx + u, cy + v, z + 2.4, 0.045, "#c9563c");
      }
      return;
    }
    case "parts": {
      // Bench in use at Short Circuit. Loose interface boards are linked
      // to the test rig, with the back of a deck waiting for its fan.
      slab(x, y, w, d, z - 3, z, metal);
      const pad = (u: number, v: number, up = 0) => point(x + w * u, y + d * v, z + up);
      const top = (
        u: number,
        v: number,
        a: number,
        b: number,
        h: number,
        draw: (box: Box) => void,
      ) =>
        panel(ctx, pad(u, v + b, h), pad(u + a, v + b, h), pad(u, v, h), () =>
          draw((i, j, k, l, ink) => {
            ctx.fillStyle = ink;
            ctx.fillRect(i, j, k, l);
          }),
        );
      top(0.055, 0.064, 0.89, 0.87, 0.06, (box) => {
        box(0, 0, 1, 1, "#0a242dd9");
        for (let i = 1; i < 14; i++) {
          box(i / 14, 0, 0.005, 1, "#a3d2e457");
          box(0, i / 14, 1, 0.005, "#a3d2e457");
        }
        for (let j = 0; j < 4; j++) box(0.04 + j * 0.045, 0.955, 0.027, 0.021, "#f4bf5b");
      });
      for (const [ink, delta] of [
        ["#f79459", 0],
        ["#60cfcd", 0.038],
      ] as const) {
        const lead = [
          pad(0.27, 0.62),
          pad(0.247 + delta, 0.49),
          pad(0.4, 0.414 + delta),
          pad(0.64, 0.53 + delta),
          pad(0.7 + delta, 0.688),
        ];
        ctx.beginPath();
        for (const p of lead) ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = "#090e17";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
      for (const [u, v, a, b, h] of [
        [0.55, 0.62, 0.289, 0.213, 2],
        [0.171, 0.16, 0.29, 0.215, 2.5],
      ] as const) {
        slab(x + w * u, y + d * v, w * a, d * b, z, z + h, tones("#2c775b"));
        top(u, v, a, b, h, (box) => {
          box(0.18, 0.179, 0.466, 0.637, "#95b4a6");
          box(0.205, 0.217, 0.416, 0.528, "#09171e");
          box(0.3, 0.351, 0.155, 0.239, "#315968");
          for (let i = 0; i < 6; i++) {
            box(0.056 + i * 0.137, 0.859, 0.056, 0.14, "#ffd990");
            box(0.727, 0.08 + i * 0.13, i % 2 ? 0.164 : 0.096, 0.07, "#101d20");
          }
        });
      }
      slab(x + w * 0.12, y + d * 0.55, w * 0.34, d * 0.26, z, z + 7, tones("#384454"));
      top(0.12, 0.55, 0.34, 0.26, 7, (box) => {
        box(0.055, 0.081, 0.89, 0.825, "#0b101e");
        for (let i = 0; i < 11; i++)
          box(0.097 + i * 0.056, 0.312 + 0.135 * Math.sin(i * 1.2), 0.061, 0.146, "#6df7ea");
        box(0.09, 0.679, 0.521, 0.073, look.walls.trim);
        for (const v of [0.23, 0.44, 0.65]) box(0.767, v, 0.11, 0.133, "#f5a74d");
      });
      const q = x + w * 0.716,
        r = y + d * 0.331;
      post(q, r, z, z + 4, 0.186, metal);
      round(q, r, z + 4, 0.183, "#101523", "#768bac");
      for (let i = 0; i < 6; i++) {
        const t = (i * Math.PI) / 3;
        round(q + 0.108 * Math.cos(t), r + 0.108 * Math.sin(t), z + 4.1, 0.041, "#4d5c75");
      }
      round(q, r, z + 4.2, 0.049, look.door);
      return;
    }
    case "steel":
      slab(x, y, w, d, z - 4, z, metal);
      glass(cx - 0.22, cy + 0.12);
      bottle(cx + 0.2, cy, z, 12, look.bottles[1]);
      return;
    default:
      slab(x, y, w, d, z - 4, z, wood);
      glass(cx - 0.24, cy + 0.12);
      glass(cx + 0.28, cy - 0.16);
      return candle(mix(look.light, "#ff9a3c", 0.3));
  }
}

export function paintRoomTable(
  kit: FurnitureKit,
  look: PlaceLook,
  kind: "lounge-table" | "meeting-table",
) {
  const { slab, wood, metal } = kit;
  const z = kind === "lounge-table" ? 29 : 38;
  if (look.table === "felt")
    for (const y of [1.55, 0.25])
      for (const x of [0.25, 1.55]) slab(x, y, 0.2, 0.2, 0, z - 8, wood);
  else if (kind === "lounge-table") slab(0.8, 0.8, 0.4, 0.4, 0, z - 4, metal);
  else
    for (const x of [0.25, 1.6])
      for (const y of [1.5, 0.3]) slab(x, y, 0.13, 0.13, 0, z - 4, metal);
  paintTop(kit, look, [0.15, 0.15, 1.7, 1.7], z);
}

export function paintRoomDining(kit: FurnitureKit, look: PlaceLook) {
  const { slab, metal, wood, seat } = kit;
  const frame = ["steel", "lacquer"].includes(look.table) ? metal : wood;
  const chair = (y: number, back: number) => {
    for (const x of [0.72, 1.2]) slab(x, y + 0.02, 0.08, 0.36, 0, 19, frame);
    slab(0.68, y, 0.64, 0.42, 19, 24, seat);
    slab(0.68, back, 0.64, 0.07, 24, 46, seat);
    slab(0.66, back - 0.005, 0.68, 0.08, 44, 47, frame);
  };
  chair(1.5, 1.87);
  slab(0.85, 0.85, 0.3, 0.3, 0, 33, metal);
  paintTop(kit, look, [0.42, 0.56, 1.16, 0.88], 37);
  chair(0.05, 0.05);
}
