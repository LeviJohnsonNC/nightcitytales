/** What public buildings, shops and homes are furnished with: bunks and lockers, hospital
 * beds, a fire engine, pews and an altar, sleeping cubes, tills behind glass. Each piece is
 * painted inside its own saved two-metre section, in metres, facing the way the section
 * faces, in the colours of the place it stands in. */
import type { Point } from "@/engine";
import type { PropCondition, PropKind } from "./propPresentation";
import { pens, type OutdoorKit } from "./outdoorPropArt";
import { mix, shade, veil, type Hex, type PlaceLook } from "./placeLook";

export const INDOOR_PROP_KINDS = [
  "bunk",
  "locker",
  "bench",
  "ward-bed",
  "lab-bench",
  "engine-cab",
  "engine-pump",
  "engine-body",
  "engine-rear",
  "ambulance-cab",
  "ambulance-body",
  "ambulance-rear",
  "gear-rack",
  "wardrobe",
  "bookcase",
  "stove",
  "tv",
  "capsule",
  "tub",
  "pew",
  "altar",
  "coffin",
  "furnace",
  "rail",
  "plinth",
  "camera",
  "console",
  "arcade",
  "dais",
  "cage",
  "teller",
  "cooler",
] as const;
type Kind = (typeof INDOOR_PROP_KINDS)[number];
export const isIndoorProp = (kind: PropKind): kind is Kind =>
  (INDOOR_PROP_KINDS as readonly string[]).includes(kind);

/** Things with a lamp, a screen or a flame of their own. */
const LIT: Partial<Record<Kind, true>> = {
  "ward-bed": true,
  "engine-cab": true,
  "engine-rear": true,
  "ambulance-cab": true,
  "ambulance-rear": true,
  tv: true,
  capsule: true,
  tub: true,
  altar: true,
  furnace: true,
  camera: true,
  console: true,
  arcade: true,
  teller: true,
  cooler: true,
};
export const indoorGlows = (kind: PropKind) => isIndoorProp(kind) && !!LIT[kind];

type Span = readonly [number, number];
export type IndoorKit = OutdoorKit & { look?: PlaceLook | undefined };

/** A room nobody has described, in the colours of a place that was fitted out once. */
const PLAIN = {
  wood: "#7b5c42" as Hex,
  metal: "#66757a" as Hex,
  seat: "#4b6d73" as Hex,
  trim: "#c8a75c" as Hex,
  light: "#ffe3b4" as Hex,
  wall: "#8f9690" as Hex,
};
const palette = (look?: PlaceLook) =>
  look
    ? {
        wood: look.wood,
        metal: look.metal,
        seat: look.seat,
        trim: look.walls.trim,
        light: look.light,
        wall: look.walls.color,
      }
    : PLAIN;
const seeded = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The outdoor pens, and what a room needs beside them: rounder light, grain and glass. */
function tools(kit: IndoorKit) {
  const { ctx, at, rotation } = kit;
  const base = pens(kit);
  const { poly, line, sheet, fill, disc } = base;
  /** A box with light falling down its front: what most furniture is made of. */
  const solid = (
    [x0, x1]: Span,
    [y0, y1]: Span,
    [z0, z1]: Span,
    color: string,
    surface: "plain" | "wood" | "cloth" = "plain",
  ) => {
    const end = rotation === 90 ? x0 : x1;
    const run = (a: Point, b: Point, from: string, to: string) => {
      const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      g.addColorStop(0, from);
      g.addColorStop(1, to);
      return g;
    };
    const down = (x: number, y: number, by: number) =>
      run(at(x, y, z1), at(x, y, z0), shade(color, by * 1.1), shade(color, by * 0.78));
    poly([at(end, y0, z0), at(end, y1, z0), at(end, y1, z1), at(end, y0, z1)], down(end, y0, 0.6));
    poly([at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], down(x0, y0, 0.98));
    poly(
      [at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)],
      run(
        at(x0, y1, z1),
        at(x1, y0, z1),
        shade(color, 1.16),
        mix(shade(color, 1.4), "#fff4e0", 0.1),
      ),
    );
    if (surface === "wood" && z1 - z0 > 0.12)
      sheet(y0, () => {
        const rows = Math.max(2, Math.round((z1 - z0) / 0.09));
        for (let i = 1; i < rows; i++) {
          const z = z0 + ((z1 - z0) * i) / rows;
          fill(x0, z, x1 - x0, 0.008, i % 3 ? veil("#1a0d06", 0.18) : veil("#ffdcae", 0.14));
        }
      });
    if (surface === "cloth")
      for (let i = 1; i < 5; i++) {
        const x = x0 + ((x1 - x0) * i) / 5;
        line([at(x, y0, z1), at(x + 0.02, y1, z1)], veil("#000000", 0.13), 2);
      }
    line([at(x0, y0, z1), at(x1, y0, z1)], veil("#ffffff", 0.26), 1);
    line([at(end, y0, z1), at(end, y1, z1)], veil("#ffffff", 0.12), 1);
  };
  /** Draw on the end of a thing, the one the board shows: across is `y`, up is up. */
  const endOn = ([x0, x1]: Span, draw: () => void) => {
    const x = rotation === 90 ? x0 : x1;
    const o = at(x, 0, 0),
      back = at(x, 1, 0),
      up = at(x, 0, 1);
    ctx.save();
    ctx.transform(back.x - o.x, back.y - o.y, up.x - o.x, up.y - o.y, o.x, o.y);
    draw();
    ctx.restore();
  };
  const post = (x: number, y: number, z0: number, z1: number, color: string, width = 4) => {
    line([at(x, y, z0), at(x, y, z1)], shade(color, 0.62), width);
    const a = at(x, y, z0),
      b = at(x, y, z1);
    line(
      [
        { x: a.x - width * 0.2, y: a.y },
        { x: b.x - width * 0.2, y: b.y },
      ],
      shade(color, 1.35),
      width * 0.34,
    );
  };
  /** Clear glass standing along the section, with a slant of the room in it. */
  const glass = (y: number, [x0, x1]: Span, [z0, z1]: Span, tint: string, strength = 0.24) =>
    sheet(y, () => {
      fill(x0, z0, x1 - x0, z1 - z0, veil(tint, strength));
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, z0, x1 - x0, z1 - z0);
      ctx.clip();
      ctx.beginPath();
      const w = (x1 - x0) * 0.22;
      const from = x0 + (x1 - x0) * 0.18;
      ctx.moveTo(from, z0);
      ctx.lineTo(from + w, z0);
      ctx.lineTo(from + w * 2.2, z1);
      ctx.lineTo(from + w * 1.2, z1);
      ctx.closePath();
      ctx.fillStyle = veil("#ffffff", 0.13);
      ctx.fill();
      ctx.restore();
    });
  const halo = (p: Point, r: number, color: string, power = 0.8) => {
    const g = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, r);
    g.addColorStop(0, veil(color, power));
    g.addColorStop(0.4, veil(color, power * 0.36));
    g.addColorStop(1, veil(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  };
  const candle = (x: number, y: number, z: number, h: number, lit: boolean) => {
    const top = at(x, y, z + h + 0.05);
    if (lit) {
      halo(top, 26, "#ffb55a", 0.75);
      halo(top, 7, "#fff0c4", 1);
      return;
    }
    post(x, y, z, z + h, "#e8dcc0", 6);
    base.oval(top, 2.2, 4.6, "#ffcf7a");
  };
  /** A round wheel seen from the side of the thing it carries. */
  const wheel = (x: number, y: number, r: number) =>
    sheet(y, () => {
      disc(x, r, r, "#0f1214");
      disc(x, r, r * 0.62, "#454d51");
      disc(x, r, r * 0.52, "#858d8e");
      disc(x, r, r * 0.2, "#2b3135");
    });
  return { ...base, solid, endOn, post, glass, halo, candle, wheel, ctx, at, rotation };
}
type Tools = ReturnType<typeof tools>;
type Colours = ReturnType<typeof palette>;
type Painter = (t: Tools, c: Colours, look: PlaceLook | undefined, lit: boolean) => void;

const paint: Record<Kind, Painter> = {
  bunk(t, c, look, lit) {
    if (lit) return;
    const steel = mix(c.metal, "#5c666a", 0.4);
    const blanket = look?.linen ?? c.seat;
    t.shadow(1, 1, 1, 0.4);
    const [L, R, F, B] = [0.38, 1.62, 0.12, 1.88];
    for (const x of [L, R]) t.post(x, B, 0, 1.86, steel, 6);
    for (const z of [0.4, 1.26]) {
      t.solid([L, R], [F, B], [z - 0.07, z], steel);
      t.solid([L + 0.04, R - 0.04], [F + 0.03, B - 0.04], [z, z + 0.13], "#b8b5a6");
      t.solid([L + 0.02, R - 0.02], [F + 0.02, 1.2], [z + 0.1, z + 0.16], blanket, "cloth");
      t.solid([L + 0.02, R - 0.02], [1.14, 1.3], [z + 0.13, z + 0.18], shade(blanket, 1.5));
      t.solid([L + 0.22, R - 0.22], [1.44, 1.78], [z + 0.12, z + 0.23], "#d8d4c4");
      // Underneath the top bunk it is dark.
      if (z < 1)
        t.poly(
          [t.at(L, F, z + 0.17), t.at(R, F, z + 0.17), t.at(R, B, z + 0.17), t.at(L, B, z + 0.17)],
          veil("#05080a", 0.3),
        );
    }
    for (const x of [L, R]) t.post(x, F, 0, 1.6, steel, 6);
    for (const z of [0.7, 0.98, 1.26, 1.52])
      t.line([t.at(R - 0.36, F, z), t.at(R, F, z)], shade(steel, 1.25), 3.4);
    t.post(R - 0.36, F, 0.1, 1.6, steel, 4);
  },
  locker(t, c, look, lit) {
    if (lit) return;
    const color =
      look?.goods === "pledges" ? mix(c.metal, "#b08f4a", 0.35) : mix(c.metal, c.wall, 0.25);
    const boxes = look?.goods === "pledges";
    t.shadow(1, 1.45, 1, 0.45);
    t.solid([0.06, 1.94], [1.15, 1.9], [0, 1.9], color);
    t.sheet(1.15, () => {
      if (boxes) {
        for (let row = 0; row < 7; row++)
          for (let i = 0; i < 8; i++) {
            const x = 0.1 + i * 0.226,
              z = 0.08 + row * 0.255;
            t.fill(x, z, 0.21, 0.236, shade(color, 0.78 + seeded(i * 9 + row) * 0.4));
            t.fill(x, z + 0.226, 0.21, 0.01, veil("#ffffff", 0.34));
            t.disc(x + 0.06, z + 0.12, 0.022, "#1a1510");
            t.disc(x + 0.15, z + 0.12, 0.022, "#1a1510");
          }
        return;
      }
      for (let i = 0; i < 4; i++) {
        const x = 0.09 + i * 0.456;
        t.fill(x, 0.08, 0.44, 1.76, shade(color, i % 2 ? 0.92 : 1.04));
        t.fill(x + 0.43, 0.08, 0.016, 1.76, veil("#05090b", 0.7));
        t.fill(x, 1.825, 0.44, 0.014, veil("#ffffff", 0.35));
        for (let n = 0; n < 5; n++)
          t.fill(x + 0.12, 1.52 + n * 0.045, 0.2, 0.02, veil("#05090b", 0.75));
        t.fill(x + 0.35, 0.86, 0.035, 0.18, "#c4cbc8");
        t.fill(x + 0.13, 1.36, 0.18, 0.09, i === 2 ? c.trim : "#dfe1d8");
      }
      // One left ajar, with somebody's coat in it.
      t.fill(1.0, 0.1, 0.4, 1.72, "#0c1113");
      t.fill(1.07, 0.5, 0.24, 1.02, shade(c.seat, 0.75));
      t.fill(1.07, 0.5, 0.05, 1.02, shade(c.seat, 1.1));
    });
    if (!boxes) {
      t.poly(
        [t.at(1.0, 1.15, 0.1), t.at(0.86, 0.8, 0.1), t.at(0.86, 0.8, 1.82), t.at(1.0, 1.15, 1.82)],
        shade(color, 0.82),
      );
      t.solid([0.2, 0.7], [1.3, 1.75], [1.9, 2.08], "#8b7a5c");
      t.solid([1.3, 1.75], [1.35, 1.7], [1.9, 2.0], shade(c.trim, 0.8));
    }
  },
  bench(t, c, _look, lit) {
    if (lit) return;
    t.shadow(1, 1.1, 1, 0.34);
    for (const x of [0.32, 1.68]) {
      t.solid([x - 0.05, x + 0.05], [0.72, 1.5], [0, 0.05], "#3b4447");
      t.post(x, 1.12, 0.04, 0.36, c.metal, 7);
    }
    t.solid([0.08, 1.92], [1.06, 1.18], [0.33, 0.39], c.metal);
    for (let i = 0; i < 3; i++) {
      const x = 0.08 + i * 0.62;
      t.poly(
        [
          t.at(x, 1.46, 0.42),
          t.at(x + 0.58, 1.46, 0.42),
          t.at(x + 0.55, 1.62, 0.96),
          t.at(x + 0.03, 1.62, 0.96),
        ],
        shade(c.seat, 0.92),
      );
      t.poly(
        [
          t.at(x + 0.04, 1.5, 0.6),
          t.at(x + 0.54, 1.5, 0.6),
          t.at(x + 0.52, 1.6, 0.9),
          t.at(x + 0.06, 1.6, 0.9),
        ],
        shade(c.seat, 1.18),
      );
      t.solid([x, x + 0.58], [0.82, 1.48], [0.39, 0.46], c.seat);
      t.line([t.at(x + 0.03, 1.62, 0.96), t.at(x + 0.55, 1.62, 0.96)], shade(c.seat, 1.6), 2);
    }
    // Something somebody was reading while they waited.
    t.poly(
      [
        t.at(0.84, 0.95, 0.465),
        t.at(1.12, 0.92, 0.465),
        t.at(1.16, 1.22, 0.465),
        t.at(0.88, 1.25, 0.465),
      ],
      "#dcd8c6",
    );
    t.poly(
      [
        t.at(0.88, 1.1, 0.468),
        t.at(1.12, 1.08, 0.468),
        t.at(1.14, 1.2, 0.468),
        t.at(0.89, 1.22, 0.468),
      ],
      veil(c.trim, 0.8),
    );
  },
  "ward-bed"(t, c, look, lit) {
    const cover = look?.linen ?? mix(c.seat, "#cfe0dd", 0.35);
    const screen = (glow: boolean) =>
      t.sheet(1.52, () => {
        t.fill(1.5, 1.16, 0.4, 0.3, glow ? veil("#3fdcae", 0.24) : "#0c1a1a");
        t.ctx.strokeStyle = glow ? "#8dffd2" : "#58e0b0";
        t.ctx.lineWidth = 0.016;
        t.ctx.beginPath();
        [0, 0.06, 0.09, 0.12, 0.15, 0.19, 0.3, 0.36].forEach((x, i) =>
          t.ctx[i ? "lineTo" : "moveTo"](
            1.52 + x,
            1.31 + [0, 0, 0.09, -0.08, 0.05, 0, 0, 0.04][i]!,
          ),
        );
        t.ctx.stroke();
      });
    if (lit) return screen(true);
    t.shadow(1, 1, 1, 0.34);
    // The curtain, drawn back along its rail on the far side.
    const far = t.rotation === 90 ? 1.92 : 0.08;
    const cloth = mix(cover, "#e8efe9", 0.45);
    for (let i = 0; i < 12; i++) {
      const y = 1.92 - i * 0.12;
      t.poly(
        [
          t.at(far, y, 0.32),
          t.at(far, y - 0.12, 0.32),
          t.at(far, y - 0.12, 1.98),
          t.at(far, y, 1.98),
        ],
        shade(cloth, i % 2 ? 0.86 : 0.66),
      );
    }
    t.line([t.at(far, 1.94, 1.99), t.at(far, 0.2, 1.99)], "#c9d0ce", 3);
    const [L, R] = [0.42, 1.42];
    for (const x of [L + 0.08, R - 0.08])
      for (const y of [1.78, 0.26]) {
        t.post(x, y, 0.05, 0.42, "#9aa5a5", 5);
        t.oval(t.at(x, y, 0.05), 4, 4, "#1d2325");
      }
    t.solid([L, R], [1.86, 1.93], [0.3, 1.08], "#cfd6d2");
    t.solid([L, R], [0.14, 1.88], [0.38, 0.5], "#97a3a3");
    t.solid([L + 0.03, R - 0.03], [0.17, 1.86], [0.5, 0.64], "#e4e8e2");
    // The head of it is wound up.
    t.poly(
      [
        t.at(L + 0.03, 1.16, 0.64),
        t.at(R - 0.03, 1.16, 0.64),
        t.at(R - 0.03, 1.84, 0.92),
        t.at(L + 0.03, 1.84, 0.92),
      ],
      "#eef2ec",
    );
    t.poly(
      [
        t.at(L + 0.2, 1.42, 0.78),
        t.at(R - 0.2, 1.42, 0.78),
        t.at(R - 0.2, 1.8, 0.96),
        t.at(L + 0.2, 1.8, 0.96),
      ],
      "#ffffff",
    );
    t.solid([L + 0.02, R - 0.02], [0.15, 1.12], [0.6, 0.68], cover, "cloth");
    t.solid([L + 0.02, R - 0.02], [1.02, 1.16], [0.64, 0.7], "#f3f5ef");
    // A rail down the near side, and the chart at the foot.
    const near = t.rotation === 90 ? L : R;
    for (const z of [0.78, 0.9]) t.line([t.at(near, 0.5, z), t.at(near, 1.4, z)], "#d7dedb", 3);
    for (const y of [0.5, 0.8, 1.1, 1.4])
      t.line([t.at(near, y, 0.5), t.at(near, y, 0.9)], "#b4bebc", 2.4);
    t.solid([L, R], [0.08, 0.15], [0.3, 0.84], "#cfd6d2");
    t.sheet(0.08, () => {
      t.fill(L + 0.32, 0.46, 0.34, 0.3, "#f1eedd");
      t.fill(L + 0.32, 0.71, 0.34, 0.05, "#5d6a6b");
      for (let i = 0; i < 4; i++)
        t.fill(L + 0.36, 0.5 + i * 0.05, 0.2 + (i % 2) * 0.05, 0.016, "#7d8482");
    });
    // The monitor on its trolley, and a drip.
    t.solid([1.56, 1.84], [1.45, 1.8], [0, 0.06], "#31393c");
    t.post(1.7, 1.62, 0.06, 1.2, "#aeb8b6", 6);
    t.solid([1.5, 1.9], [1.52, 1.68], [1.14, 1.48], "#dfe4df");
    screen(false);
    t.post(1.58, 1.84, 0.4, 1.96, "#c4ccc9", 3);
    t.line([t.at(1.46, 1.84, 1.94), t.at(1.7, 1.84, 1.94)], "#c4ccc9", 3);
    t.oval(t.at(1.47, 1.84, 1.76), 6, 13, veil("#d9f0ee", 0.85));
    t.line(
      [t.at(1.47, 1.84, 1.6), t.at(1.44, 1.5, 1.0), t.at(1.2, 1.3, 0.78)],
      veil("#e8f6f4", 0.7),
      1.4,
    );
  },
  "lab-bench"(t, c, _look, lit) {
    if (lit) return;
    const steel = mix(c.metal, "#c3cccb", 0.62);
    t.shadow(1, 1, 1.05, 0.36);
    t.solid([0.02, 1.98], [0.5, 1.8], [0.06, 0.84], steel);
    t.sheet(0.5, () => {
      for (let i = 0; i < 3; i++) {
        const x = 0.06 + i * 0.64;
        if (i === 1) {
          t.fill(x, 0.12, 0.6, 0.66, "#12181b");
          t.fill(x + 0.08, 0.14, 0.44, 0.3, "#4c585c");
          continue;
        }
        for (let n = 0; n < 3; n++) {
          t.fill(x, 0.12 + n * 0.225, 0.6, 0.205, shade(steel, 0.86 + n * 0.06));
          t.fill(x, 0.31 + n * 0.225, 0.6, 0.014, veil("#ffffff", 0.5));
          t.fill(x + 0.2, 0.24 + n * 0.225, 0.2, 0.022, "#39454a");
        }
      }
    });
    t.solid([0, 2], [0.44, 1.86], [0.84, 0.92], "#23292d");
    // A shelf of reagents along the back, drawn from the far end.
    for (const x of [0.12, 1.88]) t.post(x, 1.72, 0.92, 1.42, steel, 4);
    t.solid([0.06, 1.94], [1.56, 1.84], [1.28, 1.32], steel);
    const bottles = ["#c98a3a", "#e6ece8", "#4d8fb0", "#c98a3a", "#7fb27a", "#e6ece8", "#a34f4f"];
    bottles.forEach((color, i) => {
      const x = 0.16 + i * 0.25;
      t.solid([x, x + 0.11], [1.64, 1.76], [1.32, 1.47], color);
      t.solid([x + 0.03, x + 0.08], [1.67, 1.73], [1.47, 1.53], "#e9ebe4");
    });
    // Glassware, a microscope and whatever is on the hotplate.
    t.solid([1.38, 1.72], [0.9, 1.2], [0.92, 0.99], "#dfe4e1");
    t.solid([1.48, 1.58], [1.06, 1.16], [0.99, 1.3], "#cfd6d3");
    t.line([t.at(1.53, 1.02, 1.12), t.at(1.53, 1.12, 1.4)], "#2b3438", 8);
    t.solid([0.24, 0.56], [0.78, 1.08], [0.92, 0.98], "#6d777a");
    const flask = t.at(0.4, 0.92, 1.07);
    t.oval(flask, 13, 12, veil("#d3f2ea", 0.4));
    t.oval({ x: flask.x, y: flask.y + 3 }, 12, 8, veil(c.trim, 0.85));
    t.line(
      [
        { x: flask.x, y: flask.y - 11 },
        { x: flask.x, y: flask.y - 24 },
      ],
      veil("#e2f6f1", 0.8),
      6,
    );
    for (let i = 0; i < 5; i++) {
      t.solid(
        [0.76 + i * 0.09, 0.81 + i * 0.09],
        [0.74, 0.8],
        [0.92, 1.08],
        i % 2 ? "#d86f5c" : "#cfe6e0",
      );
    }
    t.solid([0.72, 1.22], [0.7, 0.84], [0.92, 0.98], "#a9b4b2");
    t.poly(
      [
        t.at(0.86, 1.1, 0.925),
        t.at(1.2, 1.08, 0.925),
        t.at(1.22, 1.4, 0.925),
        t.at(0.88, 1.42, 0.925),
      ],
      "#e6e2d2",
    );
  },
  "engine-cab": (t, _c, _l, lit) => vehicle(t, "cab", ENGINE, lit),
  "engine-pump": (t, _c, _l, lit) => vehicle(t, "pump", ENGINE, lit),
  "engine-body": (t, _c, _l, lit) => vehicle(t, "body", ENGINE, lit),
  "engine-rear": (t, _c, _l, lit) => vehicle(t, "rear", ENGINE, lit),
  "ambulance-cab": (t, _c, _l, lit) => vehicle(t, "cab", AMBULANCE, lit),
  "ambulance-body": (t, _c, _l, lit) => vehicle(t, "body", AMBULANCE, lit),
  "ambulance-rear": (t, _c, _l, lit) => vehicle(t, "rear", AMBULANCE, lit),
  "gear-rack"(t, c, _look, lit) {
    if (lit) return;
    t.shadow(1, 1.3, 1, 0.42);
    t.solid([0.08, 1.92], [0.95, 1.8], [0, 0.06], shade(c.metal, 0.7));
    for (const x of [0.1, 1.9]) t.post(x, 1.76, 0.05, 1.9, c.metal, 6);
    for (let i = 0; i < 4; i++)
      for (const d of [0, 0.16])
        t.solid(
          [0.22 + i * 0.44 + d, 0.35 + i * 0.44 + d],
          [1.0, 1.32],
          [0.06, 0.38],
          d ? "#1b1f21" : "#2a2f31",
        );
    t.line([t.at(0.1, 1.5, 1.6), t.at(1.9, 1.5, 1.6)], "#b9c1bf", 4);
    t.sheet(1.42, () => {
      for (let i = 0; i < 4; i++) {
        const x = 0.2 + i * 0.44;
        const coat = ["#b08a4a", "#a47f42", "#3a3c3b", "#b08a4a"][i]!;
        // Shoulders, a skirt to the knee, and two bands of reflective tape.
        t.ctx.beginPath();
        t.ctx.moveTo(x + 0.13, 1.56);
        t.ctx.lineTo(x + 0.27, 1.56);
        t.ctx.lineTo(x + 0.4, 1.44);
        t.ctx.lineTo(x + 0.42, 0.52);
        t.ctx.lineTo(x - 0.02, 0.52);
        t.ctx.lineTo(x, 1.44);
        t.ctx.closePath();
        t.ctx.fillStyle = coat;
        t.ctx.fill();
        t.fill(x, 0.52, 0.09, 0.92, veil("#000000", 0.22));
        t.fill(x + 0.19, 0.52, 0.02, 1.0, veil("#000000", 0.45));
        for (const z of [0.62, 1.08]) {
          t.fill(x - 0.01, z, 0.42, 0.1, "#d7e04a");
          t.fill(x - 0.01, z + 0.033, 0.42, 0.034, "#e9efe9");
        }
      }
    });
    t.solid([0.06, 1.94], [1.2, 1.82], [1.66, 1.7], c.metal);
    for (let i = 0; i < 4; i++) {
      const p = t.at(0.4 + i * 0.42, 1.5, 1.72);
      const shell = i === 2 ? "#d9d8cf" : i === 1 ? "#d5a928" : "#a52a23";
      t.oval({ x: p.x, y: p.y + 2 }, 18, 8, shade(shell, 0.5));
      t.oval({ x: p.x, y: p.y - 5 }, 13.5, 11, shell);
      t.oval({ x: p.x - 4, y: p.y - 9 }, 5, 4, veil("#ffffff", 0.45));
      t.line(
        [
          { x: p.x, y: p.y - 16 },
          { x: p.x, y: p.y },
        ],
        shade(shell, 0.7),
        2.4,
      );
    }
  },
  wardrobe(t, c, _look, lit) {
    if (lit) return;
    t.shadow(1, 1.5, 1, 0.42);
    t.solid([0.14, 1.86], [1.16, 1.92], [0, 2.02], c.wood, "wood");
    t.sheet(1.16, () => {
      for (const x of [0.2, 1.02]) {
        t.fill(x, 0.26, 0.78, 1.68, shade(c.wood, 1.1));
        t.fill(x + 0.05, 0.32, 0.68, 1.56, shade(c.wood, 0.82));
        t.fill(x, 1.925, 0.78, 0.014, veil("#ffffff", 0.3));
      }
      t.fill(0.2, 0.06, 1.6, 0.17, shade(c.wood, 0.9));
      for (const x of [0.6, 1.36]) t.fill(x, 0.13, 0.12, 0.025, c.trim);
      // A looking-glass in one door.
      t.fill(1.09, 0.36, 0.64, 1.48, "#7f949b");
      t.ctx.beginPath();
      t.ctx.moveTo(1.12, 0.5);
      t.ctx.lineTo(1.4, 0.4);
      t.ctx.lineTo(1.7, 1.7);
      t.ctx.lineTo(1.45, 1.8);
      t.ctx.closePath();
      t.ctx.fillStyle = veil("#e4f0f2", 0.34);
      t.ctx.fill();
      for (const x of [0.92, 1.05]) t.fill(x, 1.02, 0.028, 0.16, c.trim);
    });
    t.solid([0.1, 1.9], [1.12, 1.94], [2.0, 2.07], shade(c.wood, 1.15), "wood");
    t.solid([0.3, 0.95], [1.35, 1.75], [2.07, 2.25], "#84704f");
  },
  bookcase(t, c, look, lit) {
    if (lit) return;
    t.shadow(1, 1.55, 0.96, 0.4);
    t.solid([0.06, 1.94], [1.36, 1.92], [0, 2.02], c.wood, "wood");
    t.sheet(1.36, () => {
      t.fill(0.12, 0.1, 1.76, 1.84, shade(c.wood, 0.34));
      goodsRow(
        t,
        look?.goods === "files" || look?.goods === "books" ? look.goods : "books",
        0.14,
        1.72,
        [0.12, 0.49, 0.86, 1.23, 1.6],
        0.3,
        c,
      );
      for (const z of [0.08, 0.45, 0.82, 1.19, 1.56, 1.93]) {
        t.fill(0.12, z, 1.76, 0.04, shade(c.wood, 1.14));
        t.fill(0.12, z + 0.034, 1.76, 0.008, veil("#ffffff", 0.3));
      }
      t.fill(0.98, 0.1, 0.03, 1.84, shade(c.wood, 1.0));
    });
    t.solid([1.3, 1.62], [1.5, 1.8], [2.02, 2.22], shade(c.trim, 0.75));
  },
  stove(t, c, _look, lit) {
    if (lit) return;
    const front = mix(c.wood, c.wall, 0.35);
    t.shadow(1, 1.4, 1, 0.38);
    t.solid([0.02, 1.98], [1.0, 1.92], [0, 0.88], front);
    t.sheet(1.0, () => {
      // The oven, its glass and its knobs; then a cupboard under the sink.
      t.fill(0.08, 0.06, 0.84, 0.8, "#c3c9c5");
      t.fill(0.15, 0.14, 0.7, 0.44, "#14191b");
      t.fill(0.18, 0.18, 0.64, 0.16, veil("#c97a35", 0.4));
      t.fill(0.15, 0.61, 0.7, 0.03, "#f1f4f1");
      for (let i = 0; i < 5; i++) t.disc(0.2 + i * 0.15, 0.74, 0.036, "#30383b");
      for (const x of [1.0, 1.48]) {
        t.fill(x, 0.08, 0.44, 0.74, shade(front, 1.12));
        t.fill(x + 0.05, 0.13, 0.34, 0.64, shade(front, 0.9));
        t.fill(x + (x < 1.2 ? 0.37 : 0.04), 0.6, 0.025, 0.12, c.trim);
      }
    });
    t.solid([0, 2], [0.94, 1.94], [0.88, 0.94], "#a9aca2");
    // Hob, pan, sink and a tap.
    t.flat(0.945, () => {
      t.fill(0.1, 1.06, 0.8, 0.76, "#1c2124");
      for (const [x, y] of [
        [0.3, 1.26],
        [0.7, 1.26],
        [0.3, 1.63],
        [0.7, 1.63],
      ] as const) {
        t.disc(x, y, 0.13, "#3a4245");
        t.disc(x, y, 0.08, "#15191b");
      }
      t.fill(1.12, 1.12, 0.68, 0.56, "#cdd4d1");
      t.fill(1.17, 1.17, 0.58, 0.46, "#717c7c");
    });
    t.post(1.46, 1.76, 0.94, 1.24, "#d8dfdc", 5);
    t.line([t.at(1.46, 1.76, 1.24), t.at(1.46, 1.5, 1.22)], "#d8dfdc", 5);
    const pan = t.at(0.7, 1.63, 1.02);
    t.oval({ x: pan.x, y: pan.y + 7 }, 18, 9, "#2a2f31");
    t.oval(pan, 18, 9, "#4b5457");
    t.oval(pan, 14, 7, shade(c.trim, 0.8));
    t.solid([0.16, 0.38], [1.02, 1.12], [0.62, 0.86], shade(c.seat, 1.2));
  },
  tv(t, c, look, lit) {
    const [a, b] = look?.stage ?? [c.trim, mix(c.trim, "#4aa6c8", 0.7)];
    const picture = (glow: boolean) =>
      t.sheet(1.42, () => {
        const v = (color: string, alpha: number) => (glow ? veil(color, alpha) : color);
        t.fill(0.12, 0.62, 1.76, 0.92, glow ? veil(b, 0.25) : "#0c1820");
        t.fill(0.12, 0.62, 1.76, 0.34, v(mix(b, "#0c1820", glow ? 0 : 0.45), 0.3));
        t.disc(1.35, 1.08, 0.26, v(mix(a, "#0c1820", glow ? 0 : 0.2), 0.55));
        t.fill(0.12, 0.92, 1.76, 0.05, v(a, 0.6));
        for (let i = 0; i < 6; i++)
          t.fill(
            0.2 + i * 0.16,
            0.95,
            0.09,
            0.1 + seeded(i) * 0.32,
            v(mix(b, "#ffffff", 0.3), 0.4),
          );
        t.fill(0.12, 0.66, 1.76, 0.09, v("#e8efec", 0.42));
      });
    if (lit) return picture(true);
    t.shadow(1, 1.5, 1, 0.36);
    t.solid([0.1, 1.9], [1.2, 1.9], [0.06, 0.48], c.wood, "wood");
    t.sheet(1.2, () => {
      for (const x of [0.16, 1.03]) {
        t.fill(x, 0.12, 0.81, 0.3, shade(c.wood, 0.78));
        t.fill(x + 0.3, 0.26, 0.2, 0.02, c.trim);
      }
    });
    t.solid([0.7, 1.3], [1.4, 1.7], [0.48, 0.54], "#1a2023");
    t.solid([0.08, 1.92], [1.42, 1.52], [0.56, 1.6], "#161b1e");
    picture(false);
    t.solid([0.16, 0.5], [1.26, 1.4], [0.48, 0.55], "#2b3337");
  },
  capsule(t, c, look, lit) {
    const shell = mix(c.wall, "#c8ccc6", look ? 0.12 : 0.4);
    const inside = look?.glow ?? c.light;
    const pods = [
      [0.06, 1.17, 0],
      [1.03, 1.17, 1],
      [0.06, 0.08, 2],
      [1.03, 0.08, 3],
    ] as const;
    const mouth = (x: number, z: number, grow = 0) => {
      const [w, h, r] = [0.79 + grow * 2, 0.86 + grow * 2, 0.16];
      t.ctx.beginPath();
      t.ctx.roundRect(x + 0.06 - grow, z + 0.08 - grow, w, h, r);
    };
    const shut = (n: number) => n === 1 || n === 2;
    if (lit) {
      t.sheet(0.2, () => {
        for (const [x, z, n] of pods) {
          t.fill(x + 0.7, z + 0.98, 0.1, 0.035, shut(n) ? "#ff6a4d" : "#7dffb0");
          if (shut(n)) continue;
          mouth(x, z);
          t.ctx.save();
          t.ctx.clip();
          const g = t.ctx.createLinearGradient(0, z + 0.94, 0, z + 0.1);
          g.addColorStop(0, veil(inside, 0.8));
          g.addColorStop(1, veil(inside, 0.12));
          t.fill(x, z, 1, 1.02, g as unknown as string);
          t.ctx.restore();
        }
      });
      return;
    }
    t.shadow(1, 1, 1.1, 0.45);
    t.solid([0, 2], [0.2, 1.95], [0, 2.22], shell);
    t.endOn([0, 2], () => {
      for (const z of [0.08, 1.17]) {
        t.fill(0.3, z, 1.55, 1.0, veil("#000000", 0.12));
        t.fill(0.3, z + 0.98, 1.55, 0.02, veil("#ffffff", 0.3));
        t.fill(0.5, z + 0.4, 0.5, 0.18, veil(c.trim, 0.55));
      }
    });
    t.sheet(0.2, () => {
      for (const [x, z, n] of pods) {
        t.fill(x - 0.02, z - 0.03, 0.97, 1.09, shade(shell, 0.8));
        mouth(x, z, 0.035);
        t.ctx.fillStyle = shade(c.trim, 0.95);
        t.ctx.fill();
        mouth(x, z);
        t.ctx.fillStyle = "#12171b";
        t.ctx.fill();
        t.ctx.save();
        mouth(x, z);
        t.ctx.clip();
        if (shut(n)) {
          for (let i = 0; i < 9; i++)
            t.fill(x, z + 0.06 + i * 0.1, 1, 0.094, shade(shell, i % 2 ? 0.62 : 0.74));
          t.fill(x + 0.3, z + 0.14, 0.3, 0.035, "#c9d0cc");
          // What the tenant has stuck to their own shutter.
          t.fill(x + 0.2, z + 0.5, 0.2, 0.2, n === 1 ? c.seat : c.trim);
          t.fill(x + 0.47, z + 0.42, 0.24, 0.13, n === 1 ? "#dcd6bf" : shade(c.seat, 1.4));
        } else {
          t.fill(x, z, 1, 1.02, mix(inside, "#1a1d20", 0.62));
          t.fill(x, z + 0.84, 1, 0.12, mix(inside, "#ffffff", 0.3));
          t.fill(x + 0.1, z + 0.52, 0.3, 0.22, n === 0 ? c.trim : shade(c.seat, 1.3));
          t.fill(x, z, 1, 0.24, "#d9d5c6");
          t.fill(x + 0.32, z + 0.02, 0.7, 0.26, look?.linen ?? c.seat);
          t.fill(x + 0.08, z + 0.2, 0.26, 0.12, "#f0ecdf");
        }
        t.ctx.restore();
        t.fill(x + 0.7, z + 0.98, 0.1, 0.035, shut(n) ? "#c14b34" : "#5fbf85");
        t.fill(x + 0.12, z + 0.985, 0.2, 0.05, "#e2e0d2");
      }
    });
    // Rungs up to the top row.
    for (const x of [0.93, 1.07]) t.post(x, 0.14, 0, 1.9, "#b7c0bd", 3.4);
    for (let i = 0; i < 6; i++)
      t.line([t.at(0.93, 0.14, 0.24 + i * 0.28), t.at(1.07, 0.14, 0.24 + i * 0.28)], "#cfd6d3", 3);
  },
  tub(t, c, look, lit) {
    // Water is water, whatever colour the lamps under it are.
    const water = mix(look?.glow ?? "#4fc0c4", "#58ccd6", 0.55);
    const stone = mix(c.wall, "#b9b1a4", 0.45);
    const pool = [
      t.at(0.34, 0.34, 0.5),
      t.at(1.66, 0.34, 0.5),
      t.at(1.66, 1.66, 0.5),
      t.at(0.34, 1.66, 0.5),
    ];
    if (lit) {
      t.poly(pool, veil(water, 0.55));
      t.oval(t.at(1, 1, 0.5), 52, 26, veil(mix(water, "#ffffff", 0.45), 0.35));
      return;
    }
    t.shadow(1, 1, 1.15, 0.4);
    t.solid([0.08, 1.92], [0.08, 1.92], [0, 0.6], stone);
    t.sheet(0.08, () => {
      for (let i = 0; i < 9; i++)
        for (let n = 0; n < 3; n++)
          t.fill(
            0.09 + i * 0.204,
            0.02 + n * 0.19,
            0.19,
            0.176,
            shade(n === 2 ? c.trim : stone, 0.8 + seeded(i * 5 + n) * 0.34),
          );
    });
    t.endOn([0.08, 1.92], () => {
      for (let i = 0; i < 9; i++)
        for (let n = 0; n < 3; n++)
          t.fill(
            0.09 + i * 0.204,
            0.02 + n * 0.19,
            0.19,
            0.176,
            shade(n === 2 ? c.trim : stone, 0.5 + seeded(i * 3 + n) * 0.2),
          );
    });
    // Down into it: the far walls first, then the water.
    const deep = shade(mix(water, "#163a44", 0.4), 0.8);
    t.poly(
      [t.at(0.34, 0.34, 0.6), t.at(1.66, 0.34, 0.6), t.at(1.66, 1.66, 0.6), t.at(0.34, 1.66, 0.6)],
      shade(stone, 0.55),
    );
    t.poly(pool, deep);
    const g = t.ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, mix(water, "#e8ffff", 0.5));
    g.addColorStop(1, veil(water, 0));
    const mid = t.at(1, 1, 0.5);
    t.ctx.save();
    t.ctx.translate(mid.x, mid.y);
    t.ctx.scale(66, 36);
    t.ctx.fillStyle = g;
    t.ctx.fillRect(-1, -1, 2, 2);
    t.ctx.restore();
    for (const [x, y, w] of [
      [0.55, 0.7, 0.3],
      [1.0, 1.25, 0.36],
      [1.15, 0.6, 0.22],
      [0.6, 1.4, 0.2],
    ] as const)
      t.line([t.at(x, y, 0.5), t.at(x + w, y + 0.03, 0.5)], veil("#f1ffff", 0.7), 1.6);
    // A towel and something cold on the side.
    t.solid([0.12, 0.32], [0.5, 1.0], [0.6, 0.68], "#ece6d6", "cloth");
    t.solid([1.7, 1.86], [1.2, 1.5], [0.6, 0.63], c.wood);
    t.solid([1.75, 1.81], [1.3, 1.36], [0.63, 0.78], shade(c.trim, 1.1));
  },
  pew(t, c, look, lit) {
    if (lit) return;
    t.shadow(1, 0.7, 1, 0.3);
    t.shadow(1, 1.5, 1, 0.3);
    // Two rows, seen from behind: everybody in them faces the front.
    for (const y of [1.16, 0.22]) {
      t.solid([0.02, 1.98], [y + 0.12, y + 0.56], [0.38, 0.45], c.wood, "wood");
      if (look) t.solid([0.1, 1.9], [y + 0.2, y + 0.54], [0.45, 0.49], c.seat, "cloth");
      t.solid([0.02, 1.98], [y, y + 0.09], [0.1, 0.94], c.wood, "wood");
      t.sheet(y, () => {
        for (let i = 0; i < 3; i++) {
          t.fill(0.12 + i * 0.6, 0.24, 0.54, 0.52, shade(c.wood, 0.76));
          t.fill(0.12 + i * 0.6, 0.75, 0.54, 0.014, veil("#ffffff", 0.24));
        }
      });
      t.solid([0, 2], [y - 0.05, y + 0.12], [0.92, 0.98], shade(c.wood, 1.18), "wood");
      for (const x of [0.02, 1.9])
        t.solid([x, x + 0.08], [y - 0.02, y + 0.58], [0, 0.72], shade(c.wood, 1.05));
      // Books in the rack on the back of it.
      for (let i = 0; i < 3; i++)
        t.solid(
          [0.34 + i * 0.52, 0.52 + i * 0.52],
          [y - 0.05, y],
          [0.6, 0.8],
          [c.trim, c.seat, "#6e2b28"][i]!,
        );
    }
  },
  altar(t, c, look, lit) {
    const flames = [0.22, 0.46, 1.54, 1.78];
    if (lit) return flames.forEach((x, i) => t.candle(x, 1.45, 1.06, i % 3 ? 0.24 : 0.36, true));
    const stone = mix(c.wall, "#c4bba8", 0.5);
    const cloth = look?.linen ?? "#e6dfcf";
    t.shadow(1, 1.1, 1.1, 0.42);
    t.solid([0, 2], [0.3, 1.94], [0, 0.12], shade(stone, 0.86));
    t.solid([0.02, 1.98], [0.7, 1.7], [0.12, 1.0], stone);
    t.solid([0, 2], [0.62, 1.78], [1.0, 1.06], shade(stone, 1.12));
    t.sheet(0.61, () => {
      t.fill(0.3, 0.42, 1.4, 0.64, cloth);
      t.fill(0.3, 0.42, 1.4, 0.07, c.trim);
      t.fill(0.3, 0.52, 1.4, 0.02, c.trim);
      for (let i = 0; i < 14; i++) t.fill(0.31 + i * 0.1, 0.36, 0.05, 0.06, c.trim);
      t.fill(0.78, 0.6, 0.44, 0.36, veil(c.trim, 0.2));
      t.disc(1, 0.78, 0.14, c.trim);
      t.disc(1, 0.78, 0.1, cloth);
      t.disc(1, 0.78, 0.045, c.trim);
    });
    t.poly(
      [
        t.at(0.3, 0.62, 1.065),
        t.at(1.7, 0.62, 1.065),
        t.at(1.7, 1.78, 1.065),
        t.at(0.3, 1.78, 1.065),
      ],
      shade(cloth, 1.06),
    );
    flames.forEach((x, i) => t.candle(x, 1.45, 1.06, i % 3 ? 0.24 : 0.36, false));
    // An open book, and a bowl.
    t.poly(
      [t.at(0.72, 1.0, 1.12), t.at(1.0, 1.0, 1.08), t.at(1.0, 1.36, 1.08), t.at(0.72, 1.36, 1.12)],
      "#f3ecd6",
    );
    t.poly(
      [t.at(1.0, 1.0, 1.08), t.at(1.28, 1.0, 1.12), t.at(1.28, 1.36, 1.12), t.at(1.0, 1.36, 1.08)],
      "#e4dabf",
    );
    for (let i = 0; i < 4; i++)
      t.line([t.at(0.78, 1.08 + i * 0.07, 1.115), t.at(0.95, 1.08 + i * 0.07, 1.09)], "#8d8068", 1);
  },
  coffin(t, c, look, lit) {
    if (lit) return;
    t.shadow(1, 1, 0.95, 0.42);
    for (const y of [1.6, 0.42]) {
      for (const x of [0.66, 1.34])
        t.line([t.at(x, y, 0), t.at(x > 1 ? x - 0.16 : x + 0.16, y, 0.5)], shade(c.metal, 0.9), 5);
      t.solid([0.58, 1.42], [y - 0.05, y + 0.05], [0.48, 0.54], c.metal);
    }
    // Wide at the shoulder, narrow at the foot, which is the end that faces us.
    const plan = [
      [0.78, 0.12],
      [1.22, 0.12],
      [1.46, 1.36],
      [1.28, 1.9],
      [0.72, 1.9],
      [0.54, 1.36],
    ] as const;
    const wall = (
      from: number,
      to: number,
      light: number,
      z0: number,
      z1: number,
      color: string,
    ) => {
      const [a, b] = [plan[from]!, plan[to]!];
      t.poly(
        [t.at(a[0], a[1], z0), t.at(b[0], b[1], z0), t.at(b[0], b[1], z1), t.at(a[0], a[1], z1)],
        shade(color, light),
      );
    };
    const lid = shade(c.wood, 1.15);
    const sides: readonly [number, number][] =
      t.rotation === 90
        ? [
            [4, 5],
            [5, 0],
          ]
        : [
            [2, 3],
            [1, 2],
          ];
    for (const [a, b] of sides) wall(a, b, 0.62, 0.54, 0.92, c.wood);
    wall(0, 1, 1, 0.54, 0.92, c.wood);
    for (const [a, b] of sides) wall(a, b, 0.72, 0.92, 1.0, lid);
    wall(0, 1, 1.1, 0.92, 1.0, lid);
    t.poly(
      plan.map(([x, y]) => t.at(x, y, 1.0)),
      shade(lid, 1.22),
    );
    t.line(
      [...plan, plan[0]!].map(([x, y]) => t.at(x, y, 1.0)),
      veil("#ffffff", 0.3),
      1.4,
    );
    t.line([t.at(1, 0.24, 1.005), t.at(1, 1.78, 1.005)], c.trim, 3);
    t.line([t.at(0.78, 1.42, 1.005), t.at(1.22, 1.42, 1.005)], c.trim, 3);
    const near = (y: number) =>
      t.rotation === 90 ? 0.78 - (0.24 * (y - 0.12)) / 1.24 : 1.22 + (0.24 * (y - 0.12)) / 1.24;
    for (const y of [0.42, 0.8, 1.18])
      t.line([t.at(near(y), y, 0.76), t.at(near(y + 0.14), y + 0.14, 0.76)], c.trim, 4);
    // Flowers, from somebody.
    for (let i = 0; i < 9; i++) {
      const p = t.at(0.86 + (i % 3) * 0.13, 0.56 + Math.floor(i / 3) * 0.15, 1.04 + (i % 2) * 0.03);
      t.oval({ x: p.x, y: p.y + 2 }, 6, 4, "#3f5a37");
      t.oval(p, 5, 3.6, [look?.linen ?? "#e9e4d8", c.trim, "#c25a5c"][i % 3]!);
    }
  },
  furnace(t, c, _look, lit) {
    const slit = (glow: boolean) =>
      t.sheet(0.5, () => {
        const g = t.ctx.createRadialGradient(1, 0.72, 0.04, 1, 0.72, 0.42);
        g.addColorStop(0, glow ? "rgba(255,236,170,.95)" : "#fff0b4");
        g.addColorStop(0.4, glow ? "rgba(255,150,50,.8)" : "#ff9a35");
        g.addColorStop(1, glow ? "rgba(220,60,10,.15)" : "#8c2a10");
        t.ctx.beginPath();
        t.ctx.moveTo(0.64, 0.46);
        t.ctx.lineTo(1.36, 0.46);
        t.ctx.lineTo(1.36, 0.8);
        t.ctx.arc(1, 0.8, 0.36, 0, Math.PI);
        t.ctx.closePath();
        t.ctx.fillStyle = g;
        t.ctx.fill();
      });
    if (lit) {
      slit(true);
      t.halo(t.at(1, 0.4, 0.75), 78, "#ff8a30", 0.5);
      t.sheet(0.5, () => t.disc(1.74, 1.46, 0.04, "#ff5a3a"));
      return;
    }
    const brick = mix("#7c4636", c.wall, 0.25);
    t.shadow(1, 1.1, 1.1, 0.5);
    t.solid([0.04, 1.96], [0.5, 1.94], [0, 1.96], brick);
    t.sheet(0.5, () => {
      for (let row = 0; row < 13; row++)
        for (let i = 0; i < 7; i++) {
          const x = 0.05 + i * 0.28 - (row % 2) * 0.14;
          const from = Math.max(0.05, x);
          const to = Math.min(1.95, x + 0.264);
          if (to > from)
            t.fill(
              from,
              0.02 + row * 0.148,
              to - from,
              0.134,
              shade(brick, 0.72 + seeded(row * 7 + i) * 0.5),
            );
        }
    });
    t.solid([0.3, 1.7], [0.38, 0.52], [0.22, 1.5], "#2c3235");
    t.sheet(0.38, () => {
      for (const x of [0.38, 1.62])
        for (const z of [0.3, 0.86, 1.42]) t.disc(x, z, 0.035, "#8a9291");
      t.fill(0.44, 1.24, 1.12, 0.16, "#434b4e");
      t.fill(0.5, 1.29, 0.4, 0.05, c.trim);
    });
    // The door is up, and you can see in.
    t.sheet(0.37, () => t.fill(0.58, 0.4, 0.84, 0.8, "#15100d"));
    slit(false);
    t.sheet(0.37, () => {
      t.fill(0.56, 0.36, 0.88, 0.07, "#6b7373");
      t.disc(1.74, 1.46, 0.06, "#b73c2b");
      t.disc(1.74, 1.24, 0.1, "#dcdccf");
      t.fill(1.73, 1.24, 0.02, 0.08, "#8b2a22");
      t.disc(0.2, 1.3, 0.09, "#dcdccf");
    });
    t.solid([0.7, 1.3], [1.1, 1.7], [1.96, 2.5], "#4d5558");
    t.solid([0.62, 1.38], [1.02, 1.78], [2.1, 2.16], "#6c7577");
  },
  rail(t, c, look, lit) {
    if (lit) return;
    t.shadow(1, 1.1, 1, 0.36);
    for (const x of [0.14, 1.86]) {
      t.line([t.at(x, 0.66, 0.05), t.at(x, 1.5, 0.05)], shade(c.metal, 0.9), 6);
      t.post(x, 1.08, 0.05, 1.68, mix(c.metal, "#d8d2c0", 0.4), 5);
    }
    t.line([t.at(0.14, 1.08, 1.68), t.at(1.86, 1.08, 1.68)], mix(c.metal, "#d8d2c0", 0.4), 5);
    const cloths =
      look?.goods === "clothes" || !look
        ? ["#2d3440", "#5c4637", "#7e858a", "#23272e", "#8a6f4c", "#404a55", "#6b2f33"]
        : [c.seat, shade(c.seat, 0.6), c.trim, c.wood, shade(c.trim, 0.6)];
    for (let i = 0; i < 13; i++) {
      const n = t.rotation === 90 ? 12 - i : i;
      const x = 0.24 + n * 0.123;
      const color = cloths[Math.floor(seeded(n + 3) * cloths.length)]!;
      const long = 0.52 + seeded(n * 3) * 0.26;
      // Each hangs across the rail, so it is its edge and one shoulder that show.
      t.poly(
        [t.at(x, 0.84, 1.52), t.at(x, 1.32, 1.52), t.at(x, 1.36, long), t.at(x, 0.8, long)],
        shade(color, 0.72),
      );
      t.solid([x, x + 0.09], [0.82, 1.34], [long, 1.5], color);
      t.line([t.at(x + 0.045, 1.08, 1.5), t.at(x + 0.045, 1.08, 1.66)], "#d5d8d2", 1.6);
    }
    for (let i = 0; i < 4; i++)
      t.solid(
        [0.32 + i * 0.36, 0.44 + i * 0.36],
        [0.56, 0.84],
        [0, 0.11],
        i % 2 ? "#1f1c1b" : "#54382a",
      );
  },
  plinth(t, c, look, lit) {
    if (lit) return;
    const block = mix(c.wall, "#e6e2d8", 0.6);
    t.shadow(1, 1, 0.85, 0.4);
    t.solid([0.5, 1.5], [0.5, 1.5], [0, 0.1], shade(block, 0.8));
    t.solid([0.56, 1.44], [0.56, 1.44], [0.1, 0.72], block);
    t.sheet(0.56, () => t.fill(0.82, 0.5, 0.36, 0.1, c.trim));
    exhibit(t, c, look?.exhibit ?? "sculpture");
  },
  camera(t, c, _look, lit) {
    const finder = (glow: boolean) =>
      t.sheet(0.62, () => {
        t.fill(0.72, 1.28, 0.36, 0.24, glow ? veil("#8fd0e8", 0.6) : "#2d5565");
        t.fill(0.78, 1.32, 0.12, 0.12, glow ? veil("#ffffff", 0.4) : "#7fb9c9");
        t.disc(1.2, 1.62, 0.03, glow ? "#ff4a3a" : "#c3362a");
      });
    const lamp = (glow: boolean) => {
      const p = t.at(1.68, 1.5, 1.92);
      if (glow) return t.halo(p, 40, c.light, 0.7);
      t.solid([1.44, 1.92], [1.38, 1.6], [1.72, 2.12], "#20262a");
      t.sheet(1.38, () => t.fill(1.48, 1.76, 0.4, 0.32, mix(c.light, "#ffffff", 0.35)));
    };
    if (lit) {
      finder(true);
      lamp(true);
      return;
    }
    t.shadow(0.95, 1, 0.9, 0.4);
    // The lamp stands behind it on its own three legs.
    for (const [dx, dy] of [
      [0.22, 0],
      [-0.18, 0.16],
      [-0.1, -0.24],
    ] as const)
      t.line([t.at(1.68 + dx * 0.9, 1.5 + dy, 0.02), t.at(1.68, 1.5, 0.6)], "#59646a", 3);
    t.post(1.68, 1.5, 0.5, 1.74, "#7e898d", 4);
    lamp(false);
    for (const [x, y] of [
      [0.62, 1.4],
      [1.32, 1.4],
      [0.96, 0.56],
    ] as const) {
      t.solid(
        [Math.min(x, 0.96) - 0.05, Math.max(x, 0.96) + 0.05],
        [Math.min(y, 1.05) - 0.05, Math.max(y, 1.05) + 0.05],
        [0.1, 0.16],
        "#394247",
      );
      t.oval(t.at(x, y, 0.07), 7, 7, "#101416");
    }
    t.solid([0.78, 1.14], [0.88, 1.24], [0.14, 0.78], "#4c575d");
    t.post(0.96, 1.06, 0.78, 1.2, "#aab4b5", 11);
    // Pointed away from us at the set, so it is the operator's end we see.
    t.solid([0.82, 1.1], [1.36, 1.72], [1.26, 1.48], "#14191c");
    t.solid([0.7, 1.24], [0.74, 1.4], [1.2, 1.56], "#353f45");
    t.solid([0.68, 1.12], [0.62, 0.72], [1.24, 1.56], "#1a2023");
    finder(false);
    t.line([t.at(0.74, 0.8, 1.2), t.at(0.5, 0.36, 1.02)], "#8d989b", 4);
    t.line([t.at(1.2, 0.8, 1.2), t.at(1.4, 0.36, 1.02)], "#8d989b", 4);
    t.line(
      [
        t.at(0.98, 1.2, 0.14),
        t.at(1.5, 0.9, 0.01),
        t.at(1.2, 0.3, 0.01),
        t.at(0.3, 0.5, 0.01),
        t.at(0.1, 1.2, 0.01),
      ],
      "#16191b",
      4,
    );
  },
  console(t, c, look, lit) {
    const [a, b] = look?.stage ?? ["#5fd0c4", c.trim];
    const screens = (glow: boolean) =>
      t.sheet(1.5, () => {
        for (let row = 0; row < 2; row++)
          for (let i = 0; i < 3; i++) {
            const x = 0.1 + i * 0.61,
              z = 0.98 + row * 0.44;
            const n = row * 3 + i;
            const tint = n % 2 ? a : b;
            t.fill(x, z, 0.57, 0.38, glow ? veil(tint, 0.24) : mix(tint, "#0a1418", 0.76));
            const ink = glow ? veil(tint, 0.55) : tint;
            if (n % 3 === 0)
              for (let k = 0; k < 5; k++)
                t.fill(x + 0.06 + k * 0.1, z + 0.05, 0.06, 0.06 + seeded(n + k) * 0.22, ink);
            else if (n % 3 === 1) {
              t.fill(x + 0.05, z + 0.05, 0.3, 0.02, ink);
              t.fill(x + 0.16, z + 0.05, 0.02, 0.28, ink);
              t.fill(x + 0.3, z + 0.18, 0.2, 0.02, ink);
              t.disc(x + 0.36, z + 0.24, 0.035, glow ? "#ff8a5a" : "#d8623c");
            } else
              for (let k = 0; k < 4; k++)
                t.fill(x + 0.05, z + 0.06 + k * 0.075, 0.16 + seeded(n * 2 + k) * 0.28, 0.03, ink);
          }
      });
    const keys = (glow: boolean) =>
      t.flat(0.81, () => {
        for (let i = 0; i < 12; i++)
          t.fill(
            0.2 + i * 0.13,
            0.98 + (i % 3) * 0.12,
            0.07,
            0.06,
            i % 4 ? (glow ? "#00000000" : "#8fa0a2") : i % 8 ? a : b,
          );
      });
    if (lit) {
      screens(true);
      keys(true);
      return;
    }
    t.shadow(1, 1.1, 1.05, 0.42);
    t.solid([0.04, 1.96], [1.5, 1.72], [0.72, 1.86], "#20282c");
    screens(false);
    t.solid([0.02, 1.98], [0.86, 1.86], [0.1, 0.74], shade(c.metal, 0.8));
    t.sheet(0.86, () => {
      for (let i = 0; i < 3; i++) {
        t.fill(0.08 + i * 0.63, 0.16, 0.58, 0.52, shade(c.metal, 0.6));
        for (let n = 0; n < 4; n++) t.fill(0.16 + i * 0.63, 0.24 + n * 0.09, 0.4, 0.03, "#0d1214");
      }
    });
    t.solid([0, 2], [0.82, 1.5], [0.74, 0.8], c.metal);
    keys(false);
    // The chair somebody has just got up from.
    t.post(0.94, 0.44, 0.06, 0.42, "#343c40", 6);
    for (const [dx, dy] of [
      [0.24, 0.05],
      [-0.2, 0.14],
      [-0.08, -0.24],
      [0.16, -0.2],
    ] as const)
      t.line([t.at(0.94, 0.44, 0.07), t.at(0.94 + dx, 0.44 + dy, 0.04)], "#2a3135", 5);
    t.solid([0.68, 1.2], [0.22, 0.7], [0.42, 0.52], c.seat);
    t.solid([0.7, 1.18], [0.16, 0.24], [0.54, 1.02], c.seat);
  },
  arcade(t, c, look, lit) {
    const pair = look?.stage ?? [c.trim, "#46b8c6"];
    const machine = (x: number, n: number) => {
      const [main, other] = n ? [pair[1]!, pair[0]!] : [pair[0]!, pair[1]!];
      if (lit) {
        t.sheet(1.0, () => {
          t.fill(x + 0.04, 1.66, 0.76, 0.22, veil(main, 0.75));
          t.fill(x + 0.1, 1.06, 0.64, 0.46, veil(other, 0.35));
          for (let i = 0; i < 7; i++)
            t.fill(
              x + 0.14 + i * 0.08,
              1.12 + seeded(i + n * 5) * 0.3,
              0.05,
              0.05,
              veil(i % 2 ? main : "#ffffff", 0.8),
            );
        });
        return;
      }
      const side = shade(main, 0.42);
      t.solid([x, x + 0.84], [1.0, 1.9], [0, 1.94], side);
      t.endOn([x, x + 0.84], () => {
        t.ctx.beginPath();
        t.ctx.moveTo(1.02, 0.1);
        t.ctx.lineTo(1.5, 0.1);
        t.ctx.lineTo(1.86, 1.4);
        t.ctx.lineTo(1.5, 1.4);
        t.ctx.closePath();
        t.ctx.fillStyle = veil(main, 0.65);
        t.ctx.fill();
      });
      t.sheet(1.0, () => {
        t.fill(x + 0.04, 1.66, 0.76, 0.22, main);
        for (let i = 0; i < 4; i++)
          t.fill(x + 0.12 + i * 0.16, 1.72, 0.1, 0.1, i % 2 ? "#ffffff" : other);
        t.fill(x + 0.06, 1.02, 0.72, 0.56, "#0a0e12");
        t.fill(x + 0.1, 1.06, 0.64, 0.46, mix(other, "#0a0e12", 0.7));
        for (let i = 0; i < 7; i++)
          t.fill(
            x + 0.14 + i * 0.08,
            1.12 + seeded(i + n * 5) * 0.3,
            0.05,
            0.05,
            i % 2 ? main : "#f2f5ee",
          );
        t.fill(x + 0.14, 0.12, 0.56, 0.5, shade(side, 0.6));
        t.fill(x + 0.24, 0.42, 0.12, 0.12, other);
        t.fill(x + 0.48, 0.42, 0.12, 0.12, other);
      });
      t.poly(
        [
          t.at(x, 0.72, 0.84),
          t.at(x + 0.84, 0.72, 0.84),
          t.at(x + 0.84, 1.02, 0.98),
          t.at(x, 1.02, 0.98),
        ],
        "#262d33",
      );
      t.solid([x, x + 0.84], [0.72, 1.0], [0.7, 0.84], shade(side, 1.2));
      const stick = t.at(x + 0.2, 0.86, 0.92);
      t.line([stick, { x: stick.x, y: stick.y - 11 }], "#c9cfcd", 2.6);
      t.oval({ x: stick.x, y: stick.y - 12 }, 4, 4, "#d8453a");
      for (let i = 0; i < 4; i++)
        t.oval(t.at(x + 0.42 + i * 0.09, 0.84 + (i % 2) * 0.07, 0.92), 3, 2, i % 2 ? main : other);
    };
    if (!lit) t.shadow(1, 1.4, 1.02, 0.44);
    const order = t.rotation === 90 ? [1, 0] : [0, 1];
    for (const n of order) machine(n ? 1.06 : 0.1, n);
  },
  dais(t, c, _look, lit) {
    if (lit) return;
    t.shadow(1, 1.1, 1.08, 0.44);
    t.solid([0, 2], [0.24, 1.94], [0, 0.18], shade(c.wood, 0.7), "wood");
    // The chair is taller than whoever is in it.
    t.solid([0.62, 1.38], [1.5, 1.66], [0.18, 1.98], shade(c.wood, 0.9), "wood");
    t.sheet(1.5, () => {
      t.fill(0.7, 0.9, 0.6, 0.96, c.seat);
      for (let i = 0; i < 6; i++)
        t.disc(0.8 + (i % 3) * 0.2, 1.2 + Math.floor(i / 3) * 0.3, 0.024, c.trim);
    });
    t.solid([0, 2], [0.5, 1.12], [0.18, 1.2], c.wood, "wood");
    t.sheet(0.5, () => {
      for (let i = 0; i < 3; i++) {
        const x = 0.08 + i * 0.64;
        t.fill(x, 0.3, 0.56, 0.74, shade(c.wood, 1.16));
        t.fill(x + 0.05, 0.36, 0.46, 0.62, shade(c.wood, 0.76));
        t.fill(x + 0.05, 0.97, 0.46, 0.012, veil("#ffffff", 0.3));
      }
      t.fill(0, 1.08, 2, 0.045, c.trim);
    });
    t.solid([0, 2], [0.42, 1.18], [1.2, 1.28], shade(c.wood, 1.2), "wood");
    t.solid([0.3, 0.72], [0.6, 0.86], [1.28, 1.33], "#dcd6c2");
    t.solid([1.2, 1.62], [0.5, 0.58], [1.28, 1.4], c.trim);
    t.post(1.72, 0.92, 1.28, 1.5, c.trim, 4);
    t.oval(t.at(1.72, 0.92, 1.54), 11, 6, shade(c.trim, 0.8));
  },
  cage(t, c, _look, lit) {
    if (lit) return;
    const steel = mix(c.metal, "#4d5a5e", 0.3);
    t.shadow(1, 0.9, 1.05, 0.42);
    t.solid([0, 2], [0.44, 1.3], [0, 0.98], steel);
    t.sheet(0.44, () => {
      for (let i = 0; i < 4; i++) {
        t.fill(0.03 + i * 0.5, 0.08, 0.44, 0.8, shade(steel, i % 2 ? 0.76 : 0.88));
        for (const z of [0.14, 0.82])
          for (const d of [0.04, 0.38]) t.disc(0.05 + i * 0.5 + d, z, 0.018, "#c0c8c6");
      }
      for (let i = 0; i < 10; i++) {
        t.ctx.beginPath();
        t.ctx.moveTo(i * 0.2, 0.02);
        t.ctx.lineTo(i * 0.2 + 0.1, 0.02);
        t.ctx.lineTo(i * 0.2 + 0.15, 0.08);
        t.ctx.lineTo(i * 0.2 + 0.05, 0.08);
        t.ctx.fillStyle = c.trim;
        t.ctx.fill();
      }
    });
    t.solid([0, 2], [0.36, 1.36], [0.98, 1.05], shade(steel, 1.15));
    // What is on the far side of it, then the mesh over the top.
    t.solid([0.2, 0.66], [0.98, 1.24], [1.05, 1.3], c.wood);
    t.solid([1.36, 1.74], [0.96, 1.2], [1.05, 1.18], "#23292c");
    t.solid([0.84, 1.1], [1.0, 1.2], [1.05, 1.42], shade(c.trim, 0.8));
    t.sheet(0.84, () => {
      t.fill(0, 1.05, 2, 1.0, veil("#0b1012", 0.2));
      t.ctx.strokeStyle = veil(shade(steel, 1.6), 0.85);
      t.ctx.lineWidth = 0.014;
      t.ctx.beginPath();
      for (let x = -1; x < 2; x += 0.105) {
        for (const way of [1, -1]) {
          const a = way > 0 ? x : x + 1;
          const from = Math.max(0, Math.min(2, a)),
            to = Math.max(0, Math.min(2, a + way));
          if (from === to) continue;
          t.ctx.moveTo(from, 1.05 + Math.abs(from - a));
          t.ctx.lineTo(to, 1.05 + Math.abs(to - a));
        }
      }
      t.ctx.stroke();
      // The hatch, propped open.
      t.fill(0.78, 1.05, 0.5, 0.4, "#12181a");
      t.ctx.lineWidth = 0.035;
      t.ctx.strokeStyle = shade(steel, 1.5);
      t.ctx.strokeRect(0.78, 1.05, 0.5, 0.4);
    });
    for (const x of [0.03, 1.97]) t.post(x, 0.84, 1.05, 2.06, shade(steel, 1.2), 6);
    t.solid([0, 2], [0.8, 0.9], [2.02, 2.12], shade(steel, 1.1));
  },
  teller(t, c, look, lit) {
    const lampAt = t.at(0.42, 1.0, 1.42);
    if (lit) {
      t.halo(lampAt, 34, c.light, 0.6);
      t.sheet(1.18, () => t.fill(1.12, 1.16, 0.46, 0.3, veil("#8fd0e0", 0.4)));
      return;
    }
    const stone = look ? mix(c.wood, c.wall, 0.12) : c.wood;
    t.shadow(1, 0.9, 1.05, 0.4);
    t.solid([0, 2], [0.4, 1.36], [0, 1.0], stone, "wood");
    t.sheet(0.4, () => {
      for (const x of [0.06, 1.03]) {
        t.fill(x, 0.16, 0.91, 0.68, shade(stone, 1.2));
        t.fill(x + 0.06, 0.22, 0.79, 0.56, shade(stone, 0.8));
        t.fill(x + 0.06, 0.77, 0.79, 0.014, c.trim);
      }
      t.fill(0, 0.02, 2, 0.08, shade(stone, 0.55));
    });
    t.solid([0, 2], [0.3, 1.42], [1.0, 1.07], mix(c.wall, "#e9e4d6", 0.5));
    // The teller's side: a terminal and a shaded lamp.
    t.solid([1.08, 1.62], [1.18, 1.28], [1.1, 1.5], "#20272a");
    t.sheet(1.18, () => t.fill(1.12, 1.16, 0.46, 0.3, "#5fa3b0"));
    t.post(0.42, 1.0, 1.07, 1.4, c.trim, 4);
    t.oval({ x: lampAt.x, y: lampAt.y - 3 }, 13, 7, "#2d6a4c");
    t.oval({ x: lampAt.x, y: lampAt.y + 1 }, 11, 4, "#fff0c4");
    t.glass(0.78, [0, 2], [1.07, 2.1], "#a9d6d4", 0.26);
    t.sheet(0.78, () => {
      for (const x of [0, 0.98, 1.96]) t.fill(x, 1.07, 0.04, 1.03, c.trim);
      t.fill(0, 2.06, 2, 0.05, c.trim);
      t.fill(0.34, 1.07, 0.34, 0.13, "#141a1c");
      t.fill(1.32, 1.07, 0.34, 0.13, "#141a1c");
      for (const x of [0.51, 1.49])
        for (let i = 0; i < 5; i++)
          t.disc(
            x + Math.cos((i / 5) * 6.28) * 0.06,
            1.62 + Math.sin((i / 5) * 6.28) * 0.06,
            0.016,
            "#1d2527",
          );
    });
    t.line([t.at(0, 0.78, 2.11), t.at(2, 0.78, 2.11)], shade(c.trim, 1.4), 2);
  },
  cooler(t, c, look, lit) {
    const cold = "#bfe6ee";
    if (lit) {
      t.sheet(1.1, () => {
        for (const x of [0.1, 1.02]) {
          t.fill(x + 0.05, 0.24, 0.78, 1.5, veil(cold, 0.3));
          t.fill(x + 0.05, 1.68, 0.78, 0.06, veil("#ffffff", 0.7));
        }
        t.fill(0.08, 1.82, 1.84, 0.14, veil(c.trim, 0.55));
      });
      return;
    }
    t.shadow(1, 1.5, 1.02, 0.42);
    const shell = mix(c.metal, "#d5dad6", 0.5);
    t.solid([0.04, 1.96], [1.1, 1.92], [0, 1.98], shell);
    t.sheet(1.1, () => {
      t.fill(0.08, 1.82, 1.84, 0.14, c.trim);
      t.fill(0.08, 0.04, 1.84, 0.14, "#2a3134");
      for (let i = 0; i < 12; i++) t.fill(0.14 + i * 0.145, 0.07, 0.09, 0.02, "#59646a");
      for (const x of [0.1, 1.02]) {
        t.fill(x, 0.22, 0.88, 1.56, "#8f9a9b");
        t.fill(x + 0.05, 0.26, 0.78, 1.48, mix(cold, "#0f2329", 0.42));
      }
      const kind =
        look?.goods === "medicine" || look?.goods === "plants" || look?.goods === "food"
          ? look.goods
          : "bottles";
      goodsRow(t, kind, 0.16, 0.76, [0.3, 0.66, 1.02, 1.38], 0.26, c);
      goodsRow(t, kind, 1.08, 0.76, [0.3, 0.66, 1.02, 1.38], 0.26, c, 5);
      for (const x of [0.1, 1.02]) {
        for (const z of [0.28, 0.64, 1.0, 1.36]) t.fill(x + 0.05, z, 0.78, 0.022, "#dfe8e8");
        t.fill(x + 0.2, 0.26, 0.12, 1.48, veil("#ffffff", 0.14));
      }
      t.fill(0.93, 0.8, 0.03, 0.4, "#eef2f0");
      t.fill(1.07, 0.8, 0.03, 0.4, "#eef2f0");
    });
  },
};

const ENGINE = { body: "#a3241f", trim: "#e6e3d8", box: 2.3, ladder: true };
const AMBULANCE = { body: "#dfe1db", trim: "#b32a24", box: 2.15, ladder: false };
/** One two-metre length of a fire engine or an ambulance, nose at the start of the run. */
function vehicle(
  t: Tools,
  part: "cab" | "pump" | "body" | "rear",
  { body, trim, box, ladder }: typeof ENGINE,
  lit: boolean,
) {
  const [F, B] = [0.1, 1.9];
  const beacon = (x: number, color: string) => {
    const p = t.at(x, 1, (part === "cab" ? 2.2 : box) + 0.12);
    if (lit) {
      t.halo(p, 24, color, 0.7);
      return;
    }
    t.solid(
      [x - 0.12, x + 0.12],
      [0.3, 1.7],
      [part === "cab" ? 2.2 : box, (part === "cab" ? 2.2 : box) + 0.15],
      color,
    );
  };
  const nose = 0.1;
  const lamps = (glow: boolean) => {
    if (part === "cab")
      for (const y of [0.42, 1.58]) {
        const p = t.at(nose, y, 0.74);
        if (t.rotation !== 90) continue;
        if (glow) t.halo(p, 22, "#fff2cc", 0.75);
        else t.oval(p, 9, 8, "#f3ecd2");
      }
    if (part === "rear" && t.rotation === 0)
      for (const y of [0.3, 1.7]) {
        const p = t.at(1.9, y, 0.72);
        if (glow) t.halo(p, 18, "#ff3a28", 0.7);
        else t.oval(p, 6, 8, "#d8301f");
      }
  };
  if (lit) {
    lamps(true);
    if (part === "cab") beacon(0.7, "#4a86ff");
    return;
  }
  const x0 = part === "cab" ? nose : 0;
  const x1 = part === "rear" ? 1.9 : 2;
  const roof = part === "cab" ? 2.2 : box;
  t.poly([t.at(x0, 0.05), t.at(x1, 0.05), t.at(x1, 1.95), t.at(x0, 1.95)], veil("#04060a", 0.5));
  // Far wheels are never seen; the sill hides the rest of the running gear.
  t.solid([x0, x1], [F + 0.06, B - 0.06], [0.22, 0.52], "#1c2124");
  t.solid([x0, x1], [F, B], [0.42, roof], body);
  t.sheet(F, () => {
    t.fill(x0, 1.06, x1 - x0, 0.12, trim);
    t.fill(x0, 1.2, x1 - x0, 0.025, mix(trim, "#c89a30", 0.6));
    if (part === "cab") {
      t.fill(0.5, 1.26, 0.56, 0.72, "#1b2a31");
      t.fill(1.2, 1.26, 0.62, 0.72, "#1b2a31");
      for (const x of [0.56, 1.28]) {
        t.ctx.beginPath();
        t.ctx.moveTo(x, 1.3);
        t.ctx.lineTo(x + 0.16, 1.3);
        t.ctx.lineTo(x + 0.34, 1.94);
        t.ctx.lineTo(x + 0.18, 1.94);
        t.ctx.closePath();
        t.ctx.fillStyle = veil("#b9d8e2", 0.34);
        t.ctx.fill();
      }
      for (const x of [0.46, 1.13, 1.88]) t.fill(x, 0.5, 0.018, 1.56, veil("#1a0806", 0.7));
      for (const x of [0.96, 1.74]) t.fill(x, 0.92, 0.12, 0.035, "#dfe3df");
    }
    if (part === "pump") {
      t.fill(0.12, 0.52, 1.76, 1.62, "#b8bfbd");
      t.fill(0.12, 2.1, 1.76, 0.04, "#eef1ee");
      for (let i = 0; i < 3; i++)
        for (let n = 0; n < 2; n++) {
          t.disc(0.42 + i * 0.36, 1.86 - n * 0.32, 0.13, "#22292c");
          t.disc(0.42 + i * 0.36, 1.86 - n * 0.32, 0.108, "#f0eee2");
          t.fill(0.42 + i * 0.36, 1.86 - n * 0.32, 0.08, 0.018, "#b2261d");
        }
      for (let i = 0; i < 4; i++) {
        t.disc(0.4 + i * 0.4, 0.86, 0.13, "#5e686b");
        t.disc(0.4 + i * 0.4, 0.86, 0.09, "#1a1f21");
        t.fill(0.38 + i * 0.4, 1.1, 0.04, 0.16, ["#c33127", "#2f6fb0", "#d6a524", "#3c8a52"][i]!);
      }
      t.fill(1.5, 1.4, 0.3, 0.6, "#262d30");
      for (let i = 0; i < 6; i++)
        t.disc(
          1.58 + (i % 2) * 0.14,
          1.5 + Math.floor(i / 2) * 0.18,
          0.03,
          i % 3 ? "#7fcf8f" : "#e0a23a",
        );
    }
    if (part === "body" || part === "rear") {
      const count = 2;
      const wide = (x1 - x0 - 0.12) / count;
      for (let i = 0; i < count; i++) {
        const x = x0 + 0.06 + i * wide;
        if (!ladder) {
          // An ambulance: a window, a star of a cross, and a locker.
          if (i === (part === "body" ? 0 : 1)) {
            t.fill(x + 0.1, 1.36, wide - 0.24, 0.5, "#24343b");
            t.fill(x + 0.14, 1.4, 0.2, 0.42, veil("#c6e2ea", 0.3));
          } else {
            t.fill(x + wide / 2 - 0.07, 1.3, 0.14, 0.62, trim);
            t.fill(x + wide / 2 - 0.31, 1.54, 0.62, 0.14, trim);
          }
          t.fill(x + 0.04, 0.52, wide - 0.1, 0.46, shade(body, 0.86));
          continue;
        }
        t.fill(x, 0.92 + 0.3, wide - 0.06, 0.94, "#c4cac7");
        for (let n = 0; n < 9; n++)
          t.fill(x, 1.24 + n * 0.103, wide - 0.06, 0.05, n % 2 ? "#a4adab" : "#dde1de");
        t.fill(x + wide / 2 - 0.12, 1.25, 0.2, 0.035, "#2c3336");
      }
      if (ladder && part === "rear") {
        // The locker nobody shut, with the hose flaked down in it.
        t.fill(0.98, 1.22, 0.84, 0.94, "#14191b");
        for (let n = 0; n < 6; n++)
          t.fill(1.02, 1.26 + n * 0.1, 0.76, 0.07, n % 2 ? "#c9b184" : "#b09a6e");
      }
    }
  });
  if (part === "cab")
    t.endOn([nose, 2], () => {
      if (t.rotation !== 90) return;
      t.fill(0.2, 1.24, 1.6, 0.78, "#1b2a31");
      t.fill(0.98, 1.24, 0.04, 0.78, shade(body, 0.6));
      t.ctx.beginPath();
      t.ctx.moveTo(0.34, 1.28);
      t.ctx.lineTo(0.62, 1.28);
      t.ctx.lineTo(0.9, 1.98);
      t.ctx.lineTo(0.62, 1.98);
      t.ctx.closePath();
      t.ctx.fillStyle = veil("#c4e0ea", 0.3);
      t.ctx.fill();
      t.fill(0.56, 0.6, 0.88, 0.42, "#20272a");
      for (let i = 0; i < 5; i++) t.fill(0.58, 0.63 + i * 0.08, 0.84, 0.035, "#aeb6b4");
      t.fill(0.1, 0.42, 1.8, 0.15, "#c9cfcc");
      t.fill(0.1, 1.06, 1.8, 0.12, trim);
    });
  if (part === "rear")
    t.endOn([0, 1.9], () => {
      if (t.rotation !== 0) return;
      t.fill(0.34, 0.62, 1.32, 1.5, shade(body, 0.5));
      t.fill(0.98, 0.62, 0.03, 1.5, "#0f1214");
      for (let i = 0; i < 6; i++)
        t.fill(0.12 + i * 0.3, 0.46, 0.15, 0.13, i % 2 ? "#d8b32a" : "#a9271f");
    });
  for (const x of part === "cab" ? [1.42] : part === "rear" ? [0.72] : ladder ? [] : [])
    t.wheel(x, F - 0.02, 0.42);
  lamps(false);
  if (part === "cab") beacon(0.7, "#3f6fd8");
  if (ladder && part !== "cab") {
    const end = part === "rear" ? 1.8 : 2;
    t.solid([0, end], [0.5, 1.5], [box, box + 0.06], "#8d9694");
    for (const y of [1.36, 0.62])
      t.solid([0, end], [y - 0.04, y + 0.04], [box + 0.14, box + 0.24], "#d5dad6");
    for (let x = 0.12; x < end; x += 0.27)
      t.line([t.at(x, 0.62, box + 0.22), t.at(x, 1.36, box + 0.22)], "#e8ece8", 3.4);
  }
}

const ROOM_FOR = { plants: 0.2, guns: 0.15, clothes: 0.22, pledges: 0.18 };
/** Rows of whatever is on the shelves, drawn on an upright face. */
export function goodsRow(
  t: Pick<Tools, "fill" | "disc" | "ctx">,
  goods: NonNullable<PlaceLook["goods"]>,
  x: number,
  width: number,
  shelves: readonly number[],
  tall: number,
  c: Colours,
  salt = 0,
  /** How big each thing is. A shop's shelf shows a few big things a player can make out. */
  size = 1,
) {
  for (const [row, z] of shelves.entries()) {
    let from = x + 0.01;
    for (let i = 0; from < x + width - 0.03; i++) {
      const n = seeded(row * 13 + i * 3 + salt);
      const m = seeded(row * 7 + i * 5 + salt + 40);
      const left = x + width - from;
      // A round thing is not cut down to fit, so the last one is left out.
      if (left < ROOM_FOR[goods as keyof typeof ROOM_FOR]) break;
      const item = (w: number, h: number, color: string, cap?: string) => {
        const wide = Math.min(w * size, left - 0.01);
        t.fill(from, z, wide, h, color);
        t.fill(from, z, wide * 0.22, h, veil("#ffffff", 0.16));
        t.fill(from + wide * 0.8, z, wide * 0.2, h, veil("#000000", 0.24));
        if (cap) t.fill(from + wide * 0.3, z + h, wide * 0.4, tall * 0.14, cap);
        from += wide + 0.012;
      };
      const pick = (colors: readonly string[]) => colors[Math.floor(n * colors.length)]!;
      if (goods === "books")
        item(
          0.035 + m * 0.045,
          tall * (0.7 + n * 0.28),
          pick(["#6d2e2a", "#2f4a5b", "#80653c", "#3f5540", "#4c3a55", "#a68d5c", "#2a2c31"]),
        );
      else if (goods === "files") {
        item(0.09, tall * 0.92, pick(["#8f8a78", "#6f7a7d", "#a39a7e", "#59646a"]));
        t.fill(from - 0.08, z + tall * 0.55, 0.045, tall * 0.22, "#ece8d8");
      } else if (goods === "bottles")
        item(
          0.075,
          tall * (0.6 + m * 0.18),
          pick(["#3f8f86", "#b5602f", "#c9a23c", "#5b7fb0", "#a63a44", "#7fae5c"]),
          "#e4e6de",
        );
      else if (goods === "medicine")
        item(
          0.07 + m * 0.06,
          tall * (0.45 + n * 0.4),
          pick(["#eceee8", "#dfe6e2", "#c8784a", "#7fb0b8", "#eceee8", "#b84a44"]),
          m > 0.5 ? "#f6f7f3" : undefined,
        );
      else if (goods === "food")
        item(
          0.1 + m * 0.1,
          tall * (0.32 + n * 0.42),
          pick(["#c94f34", "#d8a02e", "#5f9450", "#e4dcc0", "#3d78a8", "#b84f7c"]),
        );
      else if (goods === "plants") {
        t.fill(from + 0.03, z, 0.12, tall * 0.34, pick(["#a4653f", "#8d8577", "#b9b1a0"]));
        for (let k = 0; k < 9; k++)
          t.disc(
            from + 0.02 + seeded(k + i * 9 + row) * 0.16,
            z + tall * (0.38 + seeded(k * 3 + i) * 0.5),
            0.035 * size,
            ["#4f7d3f", "#6f9e4c", "#3b6338"][k % 3]!,
          );
        from += 0.2;
      } else if (goods === "parts") {
        item(
          0.13 + m * 0.06,
          tall * (0.4 + n * 0.4),
          pick(["#5f6e74", "#8a6b3a", "#3f4a50", "#91999a", "#54606b"]),
        );
        t.disc(
          from - 0.07 * size,
          z + tall * 0.25,
          0.025 * size,
          pick(["#d08a35", "#66b7ae", "#c4ccc8"]),
        );
      } else if (goods === "guns") {
        // Upright in a rack: a stock, a receiver and a barrel.
        const g = (dx: number, dz: number, w: number, h: number, color: string) =>
          t.fill(from + dx * size, z + tall * dz, w * size, tall * h, color);
        g(0.02, 0, 0.065, 0.36, n > 0.4 ? "#8a5f3a" : "#2c3336");
        g(0.01, 0.32, 0.085, 0.3, "#465257");
        g(0.01, 0.32, 0.022, 0.3, "#94a1a5");
        g(0.085, 0.36, 0.03, 0.16, "#262d30");
        g(0.038, 0.6, 0.026, 0.38, "#9caaae");
        from += 0.15 * size;
      } else if (goods === "clothes") {
        const color = pick(["#2d3440", "#5c4637", "#7e858a", "#8a6f4c", "#6b2f33", "#d6cfbd"]);
        for (let k = 0; k < 3; k++)
          t.fill(from, z + k * tall * 0.2, 0.2, tall * 0.18, shade(color, 0.82 + k * 0.16));
        from += 0.23;
      } else if (goods === "pledges") {
        if (n < 0.3) {
          t.disc(from + 0.08, z + 0.09, 0.075, "#c9a23c");
          t.disc(from + 0.08, z + 0.09, 0.056, "#f0ead6");
          t.fill(from + 0.078, z + 0.09, 0.006, 0.045, "#2a2118");
          from += 0.18;
        } else
          item(
            0.07 + m * 0.1,
            tall * (0.35 + n * 0.5),
            pick(["#3f8a6a", "#b08f4a", "#5a3a2c", "#c9c2ad", "#7a2f36"]),
            n > 0.7 ? "#c9a23c" : undefined,
          );
      } else {
        item(
          0.16 + m * 0.12,
          tall * (0.5 + n * 0.4),
          pick(["#a0835a", "#8f7450", "#b59868", "#7d6a4e"]),
        );
        t.fill(from - 0.1, z + tall * 0.2, 0.06, tall * 0.14, "#e9e4d0");
      }
    }
  }
  void c;
}

/** What stands on a plinth: somebody's sculpture, a dressed dummy, a chromed arm, a vase. */
function exhibit(t: Tools, c: Colours, kind: NonNullable<PlaceLook["exhibit"]>) {
  const z = 0.72;
  if (kind === "mannequin") {
    const p = (x: number, h: number) => t.at(x, 1, z + h);
    t.post(1, 1, z, z + 0.42, c.trim, 5);
    const cloth = c.seat;
    t.poly(
      [p(0.78, 0.34), p(1.22, 0.34), p(1.27, 0.94), p(1.12, 1.08), p(0.88, 1.08), p(0.73, 0.94)],
      shade(cloth, 0.95),
    );
    t.poly(
      [p(1.02, 0.34), p(1.22, 0.34), p(1.27, 0.94), p(1.12, 1.08), p(1.02, 1.0)],
      shade(cloth, 0.66),
    );
    t.poly([p(0.95, 1.08), p(1.06, 1.08), p(1.0, 0.76)], "#e9e4d8");
    t.line([p(1.0, 1.04), p(1.0, 0.8)], c.trim, 4);
    t.line([p(0.76, 0.92), p(0.7, 0.44)], shade(cloth, 0.8), 13);
    t.line([p(1.24, 0.92), p(1.3, 0.44)], shade(cloth, 0.56), 13);
    t.line([p(1, 1.06), p(1, 1.16)], "#c9beac", 9);
    const head = p(1, 1.28);
    t.oval(head, 9.5, 13, "#d8cdba");
    t.oval({ x: head.x - 3, y: head.y - 3 }, 4, 7, "#efe7d8");
    return;
  }
  if (kind === "chrome") {
    // An arm in a glass case, open at the wrist.
    t.solid([0.62, 1.38], [0.62, 1.38], [z, z + 0.05], "#1d2427");
    const p = (x: number, h: number) => t.at(x, 1, z + h);
    t.line([p(0.98, 0.06), p(1.02, 0.5)], "#6f7d82", 17);
    t.line([p(0.95, 0.08), p(0.99, 0.5)], "#d9e2e2", 5);
    t.line([p(1.02, 0.5), p(0.92, 0.84)], "#8fa0a4", 14);
    t.line([p(1.0, 0.5), p(0.89, 0.82)], "#eef4f3", 4);
    t.oval(p(1.02, 0.5), 10, 10, c.trim);
    for (let i = 0; i < 4; i++)
      t.line(
        [p(0.88 + i * 0.045, 0.86), p(0.84 + i * 0.06, 1.05 - Math.abs(i - 1.5) * 0.03)],
        "#c5d0d0",
        4,
      );
    for (const y of [1.36, 0.64])
      t.glass(y, [0.62, 1.38], [z + 0.05, z + 1.18], "#c0e4e6", y > 1 ? 0.12 : 0.2);
    t.line([t.at(0.62, 0.64, z + 1.18), t.at(1.38, 0.64, z + 1.18)], veil("#ffffff", 0.7), 1.6);
    for (const x of [0.62, 1.38])
      t.line([t.at(x, 0.64, z + 0.05), t.at(x, 0.64, z + 1.18)], veil("#ffffff", 0.55), 1.4);
    return;
  }
  if (kind === "vase") {
    const base = t.at(1, 1, z + 0.02);
    t.oval({ x: base.x, y: base.y - 22 }, 19, 24, shade(c.trim, 0.8));
    t.oval({ x: base.x - 6, y: base.y - 26 }, 7, 16, shade(c.trim, 1.35));
    t.line(
      [
        { x: base.x, y: base.y - 42 },
        { x: base.x, y: base.y - 52 },
      ],
      c.trim,
      12,
    );
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI - Math.PI;
      const tip = { x: base.x + Math.cos(a) * 26, y: base.y - 58 + Math.sin(a) * 28 };
      t.line([{ x: base.x, y: base.y - 50 }, tip], "#4c6a40", 2);
      t.oval(tip, 6, 5, i % 3 ? "#e8dfd0" : c.seat);
    }
    return;
  }
  // Something welded out of something else, by somebody who meant it.
  const p = (x: number, h: number) => t.at(x, 1, z + h);
  t.line([p(0.8, 0.02), p(1.18, 0.5), p(0.86, 0.94), p(1.12, 1.24)], shade(c.trim, 0.55), 13);
  t.line([p(0.78, 0.04), p(1.15, 0.5), p(0.83, 0.94), p(1.09, 1.24)], shade(c.trim, 1.3), 5);
  t.line([p(1.22, 0.02), p(0.88, 0.42)], shade(c.metal, 0.8), 9);
  t.oval(p(1.02, 0.72), 17, 17, shade(c.seat, 0.7));
  t.oval({ x: p(1.02, 0.72).x - 4, y: p(1.02, 0.72).y - 4 }, 9, 9, shade(c.seat, 1.4));
  t.oval(p(1.12, 1.24), 7, 7, mix(c.trim, "#ffffff", 0.4));
}

/** What a place's counter is faced in. */
const faced = (c: Colours, look: PlaceLook): Hex =>
  ({
    timber: c.wood,
    case: c.wood,
    stone: mix(c.wall, "#d9d2c4", 0.55),
    tile: mix(look.walls.lower, "#d8dcd6", 0.3),
    painted: look.walls.lower,
    steel: mix(c.metal, "#aab4b5", 0.4),
    plate: c.metal,
    glass: mix(c.metal, look.glow ?? c.light, 0.25),
  })[look.counter];
const JOINED = ["books", "clothes", "food", "pledges", "medicine", "plants"];

/** Small things stand on four shelves and long guns in two tall racks. Everything else is
 * on three, bigger, so a grocer's shelf is not mistaken for a bookcase. */
const STOCKED: Partial<
  Record<NonNullable<PlaceLook["goods"]>, { shelves: number[]; tall: number; size: number }>
> = {
  books: { shelves: [0.14, 0.58, 1.02, 1.46], tall: 0.36, size: 1.25 },
  files: { shelves: [0.14, 0.58, 1.02, 1.46], tall: 0.36, size: 1.3 },
  guns: { shelves: [0.16, 1.02], tall: 0.76, size: 1.55 },
};
/** The furniture kit's own pieces, refitted for a place that has a look: what is on its
 * shelves, what its counter is faced in, what is on its beds. */
const fitted: Partial<
  Record<PropKind, (t: Tools, c: Colours, look: PlaceLook, lit: boolean) => void>
> = {
  shelf(t, c, look, lit) {
    if (lit) return;
    const goods = look.goods ?? "boxes";
    const frame = JOINED.includes(goods) ? c.wood : c.metal;
    t.shadow(1, 1.2, 1.02, 0.42);
    t.solid([0.02, 1.98], [0.7, 1.86], [0, 1.9], frame, JOINED.includes(goods) ? "wood" : "plain");
    const { shelves, tall, size } = STOCKED[goods] ?? {
      shelves: [0.14, 0.72, 1.3],
      tall: 0.48,
      size: 1.55,
    };
    t.sheet(0.7, () => {
      // A gun rack is lined with felt, so what stands in it can be made out.
      t.fill(0.06, 0.1, 1.88, 1.76, goods === "guns" ? "#6b665a" : shade(frame, 0.26));
      goodsRow(t, goods, 0.08, 1.84, shelves, tall, c, 0, size);
      for (const z of shelves) {
        t.fill(0.04, z - 0.045, 1.92, 0.045, shade(frame, 1.24));
        t.fill(0.04, z - 0.008, 1.92, 0.008, veil("#ffffff", 0.4));
        for (let i = 0; i < 4; i++)
          t.fill(0.2 + i * 0.48, z - 0.043, 0.13, 0.036, i % 3 ? "#e9e5d4" : c.trim);
      }
      t.fill(0.98, 0.1, 0.035, 1.76, shade(frame, 1.05));
    });
    if (goods === "plants")
      for (let i = 0; i < 30; i++) {
        const clump = i % 3;
        const p = t.at(
          0.3 + clump * 0.65 + (seeded(i) - 0.5) * 0.46,
          1.3 - (i / 30) * 0.5,
          1.94 + seeded(i * 3) * 0.24,
        );
        t.oval(p, 7, 5, ["#3b6338", "#4f7d3f", "#6f9e4c", "#83b058"][Math.floor(i / 8)]!);
      }
    else if (goods === "guns") {
      t.solid([0.2, 0.84], [0.95, 1.4], [1.9, 2.1], "#56603f");
      t.solid([1.1, 1.74], [0.95, 1.4], [1.9, 2.1], "#4b5538");
    } else if (goods === "boxes" || goods === "parts" || goods === "food") {
      t.solid([0.16, 0.8], [0.95, 1.55], [1.9, 2.18], "#97804f");
      if (goods !== "food") t.solid([1.12, 1.6], [0.9, 1.4], [1.9, 2.04], shade(c.trim, 0.6));
    }
  },
  "display-case"(t, c, look, lit) {
    const inside = (glow: boolean) =>
      t.flat(0.78, () =>
        t.fill(0.12, 0.62, 1.76, 0.9, glow ? veil(c.light, 0.34) : mix(c.seat, "#14110f", 0.3)),
      );
    if (lit) return inside(true);
    const goods = look.goods ?? "pledges";
    t.shadow(1, 1.05, 1, 0.4);
    t.solid([0.05, 1.95], [0.5, 1.6], [0, 0.76], faced(c, look), "wood");
    t.sheet(0.5, () => {
      for (const x of [0.12, 1.03]) {
        t.fill(x, 0.12, 0.85, 0.52, shade(faced(c, look), 0.74));
        t.fill(x, 0.63, 0.85, 0.014, c.trim);
      }
    });
    inside(false);
    // Laid out on the cloth, in two rows.
    t.flat(0.79, () => {
      for (let row = 0; row < 2; row++)
        for (let i = 0; i < 5; i++) {
          const x = 0.22 + i * 0.34,
            y = 0.72 + row * 0.42;
          const n = seeded(i * 3 + row * 11);
          if (goods === "guns" || goods === "parts") {
            t.fill(x - 0.04, y + 0.08, 0.26, 0.06, "#4e595d");
            t.fill(x - 0.04, y, 0.07, 0.14, n > 0.5 ? "#5d402b" : "#23292b");
          } else if (goods === "food") {
            t.disc(x + 0.08, y + 0.08, 0.1, ["#d2964a", "#e6d2a4", "#b85a3c"][Math.floor(n * 3)]!);
            t.disc(x + 0.08, y + 0.08, 0.05, "#f1e2bf");
          } else if (goods === "medicine")
            t.fill(x, y, 0.16, 0.12, n > 0.5 ? "#eef0ea" : "#d77e5d");
          else {
            t.disc(x + 0.08, y + 0.08, 0.075, n > 0.4 ? c.trim : "#4fa886");
            t.disc(x + 0.08, y + 0.08, 0.045, n > 0.4 ? "#f2ead4" : "#8fd4b4");
          }
        }
    });
    t.glass(1.6, [0.05, 1.95], [0.76, 1.08], "#cfe6e6", 0.14);
    t.poly(
      [t.at(0.05, 0.5, 1.08), t.at(1.95, 0.5, 1.08), t.at(1.95, 1.6, 1.08), t.at(0.05, 1.6, 1.08)],
      veil("#dff0f0", 0.16),
    );
    t.glass(0.5, [0.05, 1.95], [0.76, 1.08], "#cfe6e6", 0.18);
    for (const [a, b] of [
      [t.at(0.05, 0.5, 1.08), t.at(1.95, 0.5, 1.08)],
      [t.at(0.05, 1.6, 1.08), t.at(1.95, 1.6, 1.08)],
      [t.at(0.05, 0.5, 0.76), t.at(0.05, 0.5, 1.08)],
      [t.at(1.95, 0.5, 0.76), t.at(1.95, 0.5, 1.08)],
      [t.at(0.05, 0.5, 1.08), t.at(0.05, 1.6, 1.08)],
      [t.at(1.95, 0.5, 1.08), t.at(1.95, 1.6, 1.08)],
    ] as const)
      t.line([a, b], mix(c.trim, "#ffffff", 0.25), 2);
  },
  cabinet(t, c, look, lit) {
    if (lit) return;
    const clinical = look.goods === "medicine";
    const timber = JOINED.includes(look.goods ?? "files") && !clinical;
    const body = clinical ? "#cfd6d1" : timber ? c.wood : mix(c.metal, c.wall, 0.3);
    t.shadow(1, 1.35, 1, 0.4);
    t.solid([0.1, 1.9], [0.95, 1.88], [0, 1.36], body, timber ? "wood" : "plain");
    // Sealed back, face screws and inspection sticker. The two end panels
    // share the cabinet's orientation, including on a clinical trolley.
    t.endOn([0.1, 1.9], () => {
      t.fill(1, 0.066, 0.82, 1.22, "#090d1c90");
      t.fill(1.027, 0.094, 0.765, 1.16, veil(body, 0.44));
      for (const y of [1.048, 1.75])
        for (const z of [0.125, 1.207]) t.disc(y, z, 0.018, "#dedbc1cb");
      for (let j = 0; j < 5; j++) {
        t.fill(1.154, 0.241 + j * 0.057, 0.514, 0.032, "#0a0d15c7");
        t.fill(1.154, 0.272 + j * 0.057, 0.514, 0.011, "#fffde152");
      }
      t.fill(1.134, 0.93, 0.39, 0.169, "#c2bd96");
      t.fill(1.134, 1.042, 0.39, 0.057, c.trim);
      for (let j = 0; j < 8; j++)
        t.fill(1.158 + j * 0.042, 0.958, j % 3 ? 0.016 : 0.027, 0.063, "#101621");
    });
    t.flat(1.36, () => {
      t.fill(0.1, 0.95, 1.8, 0.022, "#e8f4ee88");
      t.fill(0.986, 0.97, 0.026, 0.91, "#1013218d");
      for (const x of [0.196, 1.105]) t.fill(x, 1.066, 0.677, 0.614, "#12142345");
    });
    t.sheet(0.95, () => {
      if (clinical) {
        for (const x of [0.16, 1.03]) {
          t.fill(x, 0.56, 0.81, 0.74, "#7c9496");
          goodsRow(t, "medicine", x + 0.04, 0.73, [0.6, 0.96], 0.28, c, x > 1 ? 4 : 0);
          t.fill(x + 0.03, 0.92, 0.75, 0.025, "#eef2ee");
          t.fill(x + 0.14, 0.58, 0.12, 0.7, veil("#ffffff", 0.2));
          t.fill(x, 0.1, 0.81, 0.4, shade(body, 0.86));
          t.fill(x + 0.3, 0.3, 0.2, 0.024, "#6e7a7a");
        }
        return;
      }
      for (let n = 0; n < 4; n++)
        for (const x of [0.16, 1.03]) {
          const z = 0.07 + n * 0.32;
          t.fill(x, z, 0.81, 0.29, shade(body, 0.8 + n * 0.07));
          t.fill(x, z + 0.278, 0.81, 0.012, veil("#ffffff", 0.32));
          t.fill(x + 0.036, z + 0.044, 0.728, 0.184, "#060b1c42");
          t.fill(x + 0.208, z + 0.058, 0.382, 0.081, "#070d16bf");
          t.fill(x + 0.237, z + 0.102, 0.328, 0.041, c.trim);
          t.fill(x + 0.237, z + 0.133, 0.328, 0.012, "#fff6dfab");
          t.fill(x + 0.253, z + 0.177, 0.297, 0.066, "#e6e1cf");
          t.fill(x + 0.28, z + 0.201, 0.139 + n * 0.026, 0.019, "#413c42");
          t.disc(x + 0.699, z + 0.116, 0.037, "#171825");
          t.disc(x + 0.699, z + 0.122, 0.014, n === 1 ? c.trim : "#b5c2c9");
        }
    });
    t.solid([0.24, 0.72], [1.15, 1.6], [1.36, 1.54], clinical ? "#eef0ea" : "#8b7850");
    t.solid([1.15, 1.7], [1.2, 1.62], [1.36, 1.42], clinical ? "#b9c4c2" : "#d9d3bf");
    t.sheet(1.15, () => {
      t.fill(0.42, 1.36, 0.112, 0.18, "#30241c79");
      t.fill(0.276, 1.413, 0.122, 0.08, "#eee4cd");
    });
    t.flat(1.54, () => {
      t.fill(0.42, 1.15, 0.112, 0.45, "#45342569");
      t.fill(0.473, 1.15, 0.013, 0.45, "#1e1e29");
      t.fill(0.287, 1.267, 0.257, 0.194, "#eeecd5");
      for (let i = 0; i < 6; i++)
        t.fill(0.313 + i * 0.032, 1.299, i % 2 ? 0.011 : 0.022, 0.13, "#151924");
    });
    t.flat(1.42, () => {
      t.fill(1.178, 1.528, 0.447, 0.055, c.trim);
      for (let n = 0; n < 4; n++)
        t.fill(1.187, 1.283 + 0.053 * n, n % 2 ? 0.29 : 0.389, 0.019, "#343340b8");
      t.fill(1.569, 1.206, 0.089, 0.129, "#c9553a");
    });
  },
  reception(t, c, look, lit) {
    const screen = (glow: boolean) =>
      t.sheet(1.2, () => {
        t.fill(
          0.7,
          1.0,
          0.62,
          0.32,
          glow ? veil(mix(c.trim, "#9fe0ea", 0.6), 0.5) : mix(c.trim, "#1d3a42", 0.7),
        );
        for (let i = 0; i < 3; i++)
          t.fill(
            0.76,
            1.06 + i * 0.08,
            0.2 + (i % 2) * 0.2,
            0.025,
            glow ? veil("#ffffff", 0.5) : "#a9cfd0",
          );
      });
    const strip = (glow: boolean) =>
      t.sheet(0.28, () => t.fill(0, 0.1, 2, 0.045, glow ? veil(look.glow!, 0.8) : look.glow!));
    if (lit) {
      screen(true);
      if (look.glow) strip(true);
      return;
    }
    const face = faced(c, look);
    t.shadow(1, 1, 1.06, 0.42);
    t.solid(
      [0, 2],
      [0.34, 1.5],
      [0, 0.84],
      face,
      look.counter === "timber" || look.counter === "case" ? "wood" : "plain",
    );
    t.sheet(0.34, () => {
      for (const x of [0.05, 1.03]) {
        t.fill(x, 0.18, 0.92, 0.6, shade(face, 1.12));
        t.fill(x + 0.05, 0.23, 0.82, 0.5, shade(face, 0.86));
      }
      t.fill(0, 0, 2, 0.09, shade(face, 0.45));
    });
    if (look.glow) strip(false);
    t.solid([0.66, 1.36], [1.2, 1.3], [0.92, 1.36], "#1e2528");
    screen(false);
    t.solid([0.74, 1.28], [0.8, 1.0], [0.86, 0.9], "#39444a");
    t.solid([1.5, 1.84], [0.86, 1.24], [0.86, 0.94], "#dcd6c4");
    // The ledge a visitor leans on.
    t.solid([0, 2], [0.28, 0.66], [0.84, 1.08], shade(face, 0.95));
    t.solid(
      [0, 2],
      [0.22, 0.72],
      [1.08, 1.14],
      mix(face, look.counter === "timber" ? "#e0b98a" : "#ffffff", 0.28),
    );
    t.sheet(0.22, () => t.fill(0, 1.08, 2, 0.022, c.trim));
    t.solid([0.2, 0.42], [0.4, 0.58], [1.14, 1.17], "#efe9d8");
  },
  bed(t, c, look, lit) {
    if (lit) return;
    const cover = look.linen ?? c.seat;
    t.shadow(1, 1, 1.02, 0.4);
    t.solid([0.16, 1.84], [1.84, 1.95], [0, 1.12], c.wood, "wood");
    t.sheet(1.84, () => {
      for (let i = 0; i < 4; i++)
        t.fill(0.22 + i * 0.4, 0.55, 0.36, 0.5, shade(c.seat, 0.72 + (i % 2) * 0.14));
    });
    t.solid([0.18, 1.82], [0.1, 1.86], [0.06, 0.3], c.wood, "wood");
    t.solid([0.2, 1.8], [0.12, 1.84], [0.3, 0.5], "#dcd7c8");
    for (const x of [0.28, 1.05]) t.solid([x, x + 0.67], [1.42, 1.8], [0.5, 0.64], "#f2eee1");
    t.solid([0.17, 1.83], [0.1, 1.36], [0.36, 0.58], cover, "cloth");
    t.solid([0.17, 1.83], [1.18, 1.38], [0.5, 0.6], mix(cover, "#f4efe2", 0.72));
    t.solid([0.16, 1.84], [0.28, 0.62], [0.4, 0.61], shade(c.trim, 0.8), "cloth");
  },
  "surgery-chair"(t, c, look, lit) {
    const p = t.at(0.96, 1.2, 1.72);
    if (lit) {
      t.halo(p, 44, "#eef9ff", 0.7);
      t.oval(p, 15, 7, veil("#ffffff", 0.9));
      return;
    }
    const pad = c.seat;
    t.shadow(1, 1, 1, 0.4);
    t.solid([0.66, 1.26], [0.7, 1.3], [0, 0.08], "#7d888a");
    t.solid([0.84, 1.08], [0.88, 1.12], [0.08, 0.5], "#aab4b4");
    t.poly(
      [t.at(0.62, 1.2, 0.62), t.at(1.3, 1.2, 0.62), t.at(1.3, 1.82, 1.08), t.at(0.62, 1.82, 1.08)],
      shade(pad, 1.16),
    );
    t.poly(
      [t.at(0.74, 1.6, 0.94), t.at(1.18, 1.6, 0.94), t.at(1.18, 1.82, 1.1), t.at(0.74, 1.82, 1.1)],
      shade(pad, 1.5),
    );
    t.solid([0.62, 1.3], [0.62, 1.24], [0.48, 0.64], pad, "cloth");
    t.solid([0.66, 1.26], [0.14, 0.64], [0.3, 0.44], shade(pad, 0.92), "cloth");
    for (const x of [0.54, 1.3]) t.solid([x, x + 0.1], [0.74, 1.24], [0.72, 0.79], "#cfd7d5");
    // Instruments, laid out in the order they will be wanted.
    t.post(0.24, 0.72, 0.04, 0.76, "#aab4b4", 5);
    t.solid([0.06, 0.46], [0.46, 1.0], [0.76, 0.8], "#d8dfdc");
    for (let i = 0; i < 5; i++)
      t.line(
        [t.at(0.12 + i * 0.07, 0.54, 0.81), t.at(0.12 + i * 0.07, 0.86, 0.81)],
        i % 2 ? "#7d888a" : "#f6f9f7",
        2,
      );
    // The lamp, on its own arm.
    t.post(1.78, 1.76, 0, 1.98, "#c3cbc9", 6);
    t.line([t.at(1.78, 1.76, 1.98), t.at(1.3, 1.5, 1.92), t.at(0.96, 1.2, 1.8)], "#c3cbc9", 5);
    t.oval({ x: p.x, y: p.y - 4 }, 19, 10, "#8d989a");
    t.oval(p, 17, 8, "#f1f7f4");
    void look;
  },
};
export const isFitted = (kind: PropKind) => kind in fitted;
export const fittedGlows = (kind: PropKind, look: PlaceLook) =>
  kind === "display-case" || kind === "surgery-chair" || (kind === "reception" && !!look);

/** What is left of each. It lies low, because a person can walk over it. */
const REMAINS: Record<
  Kind,
  { of: "wood" | "metal" | "seat" | "stone" | "paper"; bits?: string[] }
> = {
  bunk: { of: "metal", bits: ["#b8b5a6", "seat"] },
  locker: { of: "metal", bits: ["seat", "#8b7a5c"] },
  bench: { of: "seat" },
  "ward-bed": { of: "metal", bits: ["#e4e8e2", "seat", "#20292b"] },
  "lab-bench": { of: "metal", bits: ["#cfe6e0", "#c98a3a", "#23292d"] },
  "engine-cab": { of: "metal" },
  "engine-pump": { of: "metal" },
  "engine-body": { of: "metal" },
  "engine-rear": { of: "metal" },
  "ambulance-cab": { of: "metal" },
  "ambulance-body": { of: "metal" },
  "ambulance-rear": { of: "metal" },
  "gear-rack": { of: "metal", bits: ["#b08a4a", "#d7e04a", "#a52a23"] },
  wardrobe: { of: "wood", bits: ["seat", "#7f949b"] },
  bookcase: { of: "wood", bits: ["#6d2e2a", "#e6dfca", "#2f4a5b"] },
  stove: { of: "metal", bits: ["#a9aca2", "#1c2124"] },
  tv: { of: "wood", bits: ["#161b1e", "#5d7f8a"] },
  capsule: { of: "metal", bits: ["#d9d5c6", "seat", "wall"] },
  tub: { of: "stone", bits: ["#4f9aa0"] },
  pew: { of: "wood", bits: ["#6e2b28"] },
  altar: { of: "stone", bits: ["#e6dfcf", "trim"] },
  coffin: { of: "wood", bits: ["#e9e4d8", "#3f5a37"] },
  furnace: { of: "stone", bits: ["#2c3235", "#c9551d"] },
  rail: { of: "seat", bits: ["#2d3440", "#8a6f4c", "#6b2f33"] },
  plinth: { of: "stone", bits: ["trim", "seat"] },
  camera: { of: "metal", bits: ["#14191c", "#5d7f8a"] },
  console: { of: "metal", bits: ["#20282c", "#5fd0c4"] },
  arcade: { of: "wood", bits: ["trim", "#0a0e12"] },
  dais: { of: "wood", bits: ["trim", "seat"] },
  cage: { of: "metal", bits: ["trim"] },
  teller: { of: "wood", bits: ["#a9d6d4", "#d3eeec", "trim"] },
  cooler: { of: "metal", bits: ["#bfe6ee", "#3f8f86", "#b5602f"] },
};

function wreck(t: Tools, kind: Kind, c: Colours) {
  const { of, bits = [] } = REMAINS[kind];
  const named: Record<string, string> = {
    ...c,
    stone: mix(c.wall, "#b9b1a4", 0.45),
    paper: "#e6dfca",
  };
  const main = kind.startsWith("engine")
    ? mix(ENGINE.body, "#2a2624", 0.5)
    : kind.startsWith("ambulance")
      ? mix(AMBULANCE.body, "#2a2826", 0.5)
      : (named[of] ?? c.metal);
  t.shadow(1, 1, 1.05, 0.45);
  if (kind.startsWith("engine") || kind.startsWith("ambulance")) {
    // A burnt-out hull, down on its rims.
    t.solid([0, 2], [0.14, 1.86], [0, 0.2], "#1b1d1e");
    t.solid([0, 2], [0.14, 0.26], [0.2, 0.44], main);
    t.solid([0, 2], [1.74, 1.86], [0.2, 0.5], main);
    for (const x of [0.2, 0.9, 1.6])
      t.solid([x, x + 0.1], [0.26, 1.74], [0.2, 0.3], shade(main, 0.7));
    for (let i = 0; i < 5; i++)
      t.solid(
        [0.2 + i * 0.32, 0.42 + i * 0.32],
        [0.5 + seeded(i) * 0.7, 0.7 + seeded(i) * 0.7],
        [0.2, 0.26],
        i % 2 ? "#3a3d3e" : shade(main, 1.2),
      );
    return;
  }
  const slab = (
    x: number,
    y: number,
    w: number,
    d: number,
    z: number,
    h: number,
    tilt: number,
    color: string,
  ) =>
    t.poly(
      [
        t.at(x, y, z),
        t.at(x + w, y + tilt * d, z + h * 0.4),
        t.at(x + w * 0.94, y + d, z + h),
        t.at(x - w * 0.05, y + d * 0.9, z + h * 0.7),
      ],
      color,
    );
  if (of === "stone") {
    for (let i = 0; i < 9; i++) {
      const x = 0.16 + seeded(i) * 1.3,
        y = 1.6 - (i / 9) * 1.45;
      const s = 0.2 + seeded(i + 20) * 0.24;
      t.solid(
        [x, x + s],
        [y, y + s * 0.8],
        [0, 0.08 + seeded(i + 9) * 0.2],
        shade(main, 0.8 + seeded(i + 3) * 0.3),
      );
    }
  } else if (of === "metal") {
    t.solid([0.12, 1.86], [1.6, 1.72], [0, 0.14], shade(main, 0.8));
    slab(0.2, 0.9, 1.0, 0.7, 0.04, 0.26, 0.1, shade(main, 0.9));
    slab(1.05, 0.62, 0.78, 0.8, 0.03, 0.18, 0.2, shade(main, 1.15));
    for (const [a, b, d, e] of [
      [0.16, 0.5, 1.2, 0.3],
      [0.5, 1.5, 1.7, 0.9],
      [0.24, 0.3, 0.5, 1.3],
    ] as const)
      t.line([t.at(a, b, 0.05), t.at(d, e, 0.2)], shade(main, 1.3), 5);
  } else {
    slab(0.12, 1.1, 1.1, 0.66, 0.03, 0.22, 0.08, shade(main, 0.75));
    slab(0.86, 0.82, 0.98, 0.6, 0.04, 0.2, 0.2, main);
    slab(0.2, 0.28, 0.9, 0.56, 0.03, 0.16, 0.1, shade(main, 1.18));
    for (const [a, b, d, e] of [
      [0.3, 0.3, 1.5, 0.66],
      [0.6, 1.6, 1.8, 1.2],
      [1.2, 0.26, 1.72, 0.9],
    ] as const)
      t.line([t.at(a, b, 0.06), t.at(d, e, 0.2)], shade(main, 1.4), 7);
  }
  for (let i = 0; i < 11 && bits.length; i++) {
    const color = named[bits[i % bits.length]!] ?? bits[i % bits.length]!;
    const x = 0.2 + seeded(i * 2 + 5) * 1.45,
      y = 1.7 - (i / 11) * 1.5,
      s = 0.1 + seeded(i + 31) * 0.18;
    t.poly(
      [
        t.at(x, y, 0.1),
        t.at(x + s, y + 0.03, 0.15),
        t.at(x + s * 0.8, y + s, 0.17),
        t.at(x - 0.02, y + s * 0.7, 0.1),
      ],
      color,
    );
  }
}

/** How high up its front each thing can be hit, for the holes. */
const FRONT: Partial<Record<PropKind, { y: number; top: number }>> = {
  shelf: { y: 0.7, top: 1.8 },
  "display-case": { y: 0.5, top: 0.7 },
  cabinet: { y: 0.95, top: 1.3 },
  reception: { y: 0.28, top: 1.0 },
  bed: { y: 0.1, top: 0.55 },
  "surgery-chair": { y: 0.14, top: 0.44 },
  bunk: { y: 0.12, top: 0.6 },
  bench: { y: 1.5, top: 0.9 },
  "ward-bed": { y: 0.08, top: 0.8 },
  "gear-rack": { y: 1.4, top: 1.5 },
  coffin: { y: 0.12, top: 0.9 },
  pew: { y: 0.22, top: 0.9 },
  rail: { y: 0.82, top: 1.4 },
  plinth: { y: 0.56, top: 0.7 },
  camera: { y: 0.74, top: 1.5 },
  capsule: { y: 0.2, top: 2.0 },
  tub: { y: 0.08, top: 0.55 },
  furnace: { y: 0.38, top: 1.5 },
  altar: { y: 0.61, top: 0.95 },
  dais: { y: 0.5, top: 1.1 },
  cage: { y: 0.44, top: 0.9 },
  teller: { y: 0.4, top: 1.0 },
  "lab-bench": { y: 0.5, top: 0.8 },
  console: { y: 0.86, top: 0.7 },
  tv: { y: 1.42, top: 1.5 },
  arcade: { y: 1.0, top: 1.6 },
  stove: { y: 1.0, top: 0.84 },
  cooler: { y: 1.1, top: 1.7 },
  locker: { y: 1.15, top: 1.8 },
  wardrobe: { y: 1.16, top: 1.9 },
  bookcase: { y: 1.36, top: 1.9 },
};
function scars(t: Tools, kind: PropKind) {
  const { y, top } = FRONT[kind] ?? { y: 0.1, top: 1.6 };
  t.sheet(y - 0.005, () => {
    for (let i = 0; i < 6; i++) {
      const x = 0.5 + seeded(i * 3 + 2) * 1.05,
        z = top * (0.3 + seeded(i * 5 + 1) * 0.62),
        r = 0.028 + seeded(i) * 0.03;
      t.disc(x, z, r * 1.9, veil("#d9cdb6", 0.55));
      t.disc(x, z, r, "#0a0c0e");
      t.ctx.strokeStyle = veil("#0a0c0e", 0.75);
      t.ctx.lineWidth = 0.013;
      t.ctx.beginPath();
      for (let n = 0; n < 4; n++) {
        const a = n * 1.57 + seeded(i + n) * 1.2;
        t.ctx.moveTo(x, z);
        t.ctx.lineTo(x + Math.cos(a) * r * 3.6, z + Math.sin(a) * r * 3.6);
      }
      t.ctx.stroke();
    }
  });
  for (let i = 0; i < 4; i++) {
    const x = 0.3 + seeded(i + 60) * 1.3,
      y0 = 0.06 + seeded(i + 70) * 0.12;
    t.poly(
      [t.at(x, y0), t.at(x + 0.1, y0 + 0.02), t.at(x + 0.06, y0 + 0.09)],
      i % 2 ? "#8d8674" : "#4b5254",
    );
  }
}

export function paintIndoorProp(
  kit: IndoorKit,
  kind: PropKind,
  condition: PropCondition,
  lit = false,
) {
  const t = tools(kit);
  const c = palette(kit.look);
  if (!isIndoorProp(kind)) {
    if (kit.look) fitted[kind]?.(t, c, kit.look, lit);
    if (condition === "damaged" && !lit) scars(t, kind);
    return;
  }
  if (condition === "wrecked") {
    if (!lit) wreck(t, kind, c);
    return;
  }
  paint[kind](t, c, kit.look, lit);
  if (condition === "damaged" && !lit) scars(t, kind);
}
