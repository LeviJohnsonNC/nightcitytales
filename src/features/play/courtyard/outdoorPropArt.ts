/** Things that stand about in alleys and on pavements: drums, a fire, vending machines, a
 * motorbike, somebody's shelter and heaps of rubbish. Each is painted inside its own saved
 * two-metre section, in metres, facing the way the section faces. */
import type { Point } from "@/engine";
import type { PropCondition, PropKind } from "./propPresentation";
import { canopy } from "./canopy";
import { mix, shade, veil } from "./placeLook";

type Context = CanvasRenderingContext2D;
/** Along the section, back from its front, and up: all in metres. */
type Place = (x: number, y: number, z?: number) => Point;
export type OutdoorKit = { freight?: HTMLImageElement; ctx: Context; at: Place; rotation: 0 | 90 };

export const OUTDOOR_PROP_KINDS = [
  "drums",
  "fire-drum",
  "vending",
  "shelter",
  "motorcycle",
  "junction-box",
] as const;
export const isOutdoorProp = (kind: PropKind) =>
  (OUTDOOR_PROP_KINDS as readonly string[]).includes(kind);

/** A metre on the ground is an ellipse this wide and this deep on the canvas. */
export const ROUND = { x: 90.5, y: 52.3 };

export function pens({ ctx, at, rotation }: OutdoorKit) {
  const poly = (points: Point[], color: string | CanvasGradient) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const line = (points: Point[], color: string, width: number) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke();
  };
  /** A box: its front, whichever end the board shows, and its top. */
  const box = (
    [x0, x1]: readonly [number, number],
    [y0, y1]: readonly [number, number],
    [z0, z1]: readonly [number, number],
    color: string,
  ) => {
    const end = rotation === 90 ? x0 : x1;
    poly([at(end, y0, z0), at(end, y1, z0), at(end, y1, z1), at(end, y0, z1)], shade(color, 0.6));
    poly([at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], color);
    poly([at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)], shade(color, 1.3));
    line([at(x0, y0, z1), at(x1, y0, z1)], veil("#ffffff", 0.2), 1);
  };
  /** Draw on an upright sheet standing along the section, `y` back from its front. */
  const sheet = (y: number, draw: () => void) => {
    const o = at(0, y, 0),
      along = at(1, y, 0),
      up = at(0, y, 1);
    ctx.save();
    ctx.transform(along.x - o.x, along.y - o.y, up.x - o.x, up.y - o.y, o.x, o.y);
    draw();
    ctx.restore();
  };
  /** The same, lying flat at a height. */
  const flat = (z: number, draw: () => void) => {
    const o = at(0, 0, z),
      along = at(1, 0, z),
      back = at(0, 1, z);
    ctx.save();
    ctx.transform(along.x - o.x, along.y - o.y, back.x - o.x, back.y - o.y, o.x, o.y);
    draw();
    ctx.restore();
  };
  const fill = (x: number, z: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, z, w, h);
  };
  const disc = (x: number, z: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const oval = (p: Point, rx: number, ry: number, color: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const shadow = (x: number, y: number, r: number, power = 0.4) => {
    const p = at(x, y);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.35, `rgba(4,6,9,${power})`);
    g.addColorStop(1, "rgba(4,6,9,0)");
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(r * ROUND.x, r * ROUND.y);
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };
  return { poly, line, box, sheet, flat, fill, disc, oval, shadow };
}

const DRUM = { r: 0.29, h: 0.88 };
/** One upright steel drum: ribs, a rolled rim, and what the weather has done to it. */
function drum(kit: OutdoorKit, x: number, y: number, z: number, color: string, open = false) {
  const { ctx, at } = kit;
  const { oval } = pens(kit);
  const { r, h } = DRUM;
  const w = r * ROUND.x,
    d = r * ROUND.y;
  const foot = at(x, y, z),
    head = at(x, y, z + h);
  const side = (from: number, to: number, grow: number, c: string) => {
    const a = at(x, y, z + from),
      b = at(x, y, z + to);
    const g = ctx.createLinearGradient(foot.x - w, 0, foot.x + w, 0);
    g.addColorStop(0, shade(c, 0.5));
    g.addColorStop(0.28, shade(c, 1.12));
    g.addColorStop(0.42, mix(shade(c, 1.3), "#ffffff", 0.14));
    g.addColorStop(0.6, shade(c, 0.86));
    g.addColorStop(1, shade(c, 0.34));
    ctx.beginPath();
    ctx.ellipse(a.x, a.y, w * grow, d * grow, 0, 0, Math.PI);
    ctx.lineTo(b.x - w * grow, b.y);
    ctx.ellipse(b.x, b.y, w * grow, d * grow, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  };
  side(0, h, 1, color);
  ctx.save();
  ctx.beginPath();
  ctx.rect(foot.x - w, head.y - d, w * 2, foot.y - head.y + d * 2);
  ctx.clip();
  // Rust from the foot up, in streaks that never fall the same way twice.
  for (let i = 0; i < 9; i++) {
    const n = Math.sin((x * 31 + y * 17 + i) * 78.233) * 43758.5;
    const v = n - Math.floor(n);
    const a = (i / 8) * 2 - 1;
    const px = foot.x + a * w * 0.94,
      py = foot.y + d * Math.sqrt(Math.max(0, 1 - a * a));
    ctx.fillStyle = veil(v > 0.5 ? "#5d2f19" : "#7a4a27", 0.35);
    ctx.fillRect(px - 2, py - 10 - v * 24, 4 + v * 3, 12 + v * 24);
  }
  ctx.restore();
  for (const rib of [0.03, h * 0.35, h * 0.67, h - 0.03]) {
    side(rib - 0.025, rib, 1.02, shade(color, 0.55));
    side(rib - 0.012, rib + 0.018, 1.03, mix(color, "#b7af97", 0.48));
  }
  // Wrap the band round the cylinder. A creased oil label on each sealed drum.
  if (!open) {
    side(h * 0.559, h * 0.627, 1, mix(color, "#e6d4ab", 0.69));
    const xx = foot.x + w * 0.061,
      yy = foot.y - (foot.y - head.y) * 0.5 + d;
    ctx.save();
    ctx.translate(xx, yy);
    ctx.rotate(0.085 * Math.sin(13 * x + 5 * y));
    ctx.fillStyle = "#e1d9bd";
    ctx.fillRect(-w * 0.435, -9, w * 0.87, 16);
    ctx.fillStyle = "#1b202b";
    ctx.fillRect(-w * 0.4, -7.6, w * 0.8, 3);
    for (let i = 0; i < 4; i++) ctx.fillRect(1, -3 + i * 2.1, i === 3 ? 4 : 8.3, 1.25);
    ctx.translate(-5, 1);
    ctx.rotate(0.785);
    ctx.fillStyle = "#b3472b";
    ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
    ctx.fillStyle = "#361e20";
    ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
    ctx.restore();
  }
  oval(head, w * 1.02, d * 1.02, shade(color, 0.62));
  oval({ x: head.x, y: head.y + 1 }, w * 0.9, d * 0.9, open ? "#120d0b" : shade(color, 0.95));
  if (open) return;
  ctx.beginPath();
  ctx.ellipse(head.x, head.y, w * 0.96, d * 0.93, 0, 0.28, 2.88);
  ctx.strokeStyle = "#efdab4b4";
  ctx.lineWidth = 1.65;
  ctx.stroke();
  oval({ x: head.x - w * 0.4, y: head.y - d * 0.2 }, 5.2, 3.36, "#c9c2ae99");
  oval({ x: head.x - w * 0.4, y: head.y - d * 0.2 }, 4, 2.4, shade(color, 0.5));
  oval({ x: head.x + w * 0.5, y: head.y + d * 0.25 }, 2.6, 1.6, shade(color, 0.5));
}

/** Tongues of fire standing on a point, drawn as paint or as the light they give. */
export function flames(kit: OutdoorKit, foot: Point, size: number, lit: boolean) {
  const { ctx } = kit;
  const tongue = (dx: number, w: number, h: number, lean: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(foot.x + dx - w, foot.y);
    ctx.bezierCurveTo(
      foot.x + dx - w * 1.3,
      foot.y - h * 0.45,
      foot.x + dx + lean - w * 0.2,
      foot.y - h * 0.6,
      foot.x + dx + lean,
      foot.y - h,
    );
    ctx.bezierCurveTo(
      foot.x + dx + lean + w * 0.5,
      foot.y - h * 0.5,
      foot.x + dx + w * 1.4,
      foot.y - h * 0.45,
      foot.x + dx + w,
      foot.y,
    );
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const alpha = lit ? 0.6 : 1;
  for (const [color, k] of [
    ["#c23a12", 1],
    ["#ef7a1e", 0.78],
    ["#ffbf4a", 0.54],
    ["#fff0b4", 0.3],
  ] as const)
    for (const [dx, w, h, lean] of [
      [-9, 8, 30, -5],
      [9, 8, 34, 6],
      [0, 11, 50, 3],
    ] as const)
      tongue(
        dx * size * (0.6 + k * 0.4),
        w * k * size,
        h * k * size,
        lean * k * size,
        veil(color, alpha),
      );
}

function paintDrums(kit: OutdoorKit, condition: PropCondition) {
  const { shadow, oval, line, poly } = pens(kit);
  const { at, rotation } = kit;
  const BLUE = "#2f5670",
    RUST = "#7c4a2c",
    OLIVE = "#5b603c",
    RED = "#7d3027";
  if (condition === "wrecked") {
    // Split and flattened, with what was in them on the ground.
    oval(at(1.05, 0.9), 92, 48, "rgba(9,9,12,.5)");
    for (const [x, y, c] of [
      [0.55, 1.3, RUST],
      [1.45, 1.2, BLUE],
      [0.8, 0.55, OLIVE],
      [1.5, 0.55, RED],
    ] as const) {
      const p = at(x, y, 0.06);
      oval({ x: p.x, y: p.y + 6 }, 29, 17, shade(c, 0.4));
      oval(p, 29, 16, shade(c, 0.85));
      oval({ x: p.x + 3, y: p.y + 1 }, 21, 10, "#15110f");
      line(
        [
          { x: p.x - 25, y: p.y - 6 },
          { x: p.x - 8, y: p.y - 14 },
        ],
        shade(c, 1.5),
        2,
      );
    }
    return;
  }
  // Back row first, and from whichever end is further away.
  const row = [
    [0.44, 1.42, 0, RUST],
    [1.06, 1.5, 0, BLUE],
    [1.62, 1.36, 0, OLIVE],
    [0.72, 0.82, 0, BLUE],
    [1.34, 0.76, 0, RUST],
  ] as const;
  const order = [...row].sort((a, b) => {
    const depth = ([x, y]: readonly [number, number, ...unknown[]]) =>
      rotation === 90 ? 2 - y - x : x - y;
    return depth(a) - depth(b);
  });
  for (const [x, y] of row) shadow(x, y, 0.46);
  for (const [x, y, z, c] of order) drum(kit, x, y, z, c);
  // One more on top, where somebody stacked it.
  drum(kit, 1.02, 1.36, DRUM.h, RED);
  if (condition === "damaged") {
    for (const [x, z] of [
      [0.62, 0.5],
      [0.8, 0.34],
      [1.3, 0.6],
    ] as const) {
      const p = at(x, 0.52, z);
      oval(p, 3.4, 3.2, "#0b0a0a");
      line([p, { x: p.x + 1, y: p.y + 26 }], "rgba(12,10,12,.75)", 3);
    }
    const p = at(1.0, 0.35);
    poly(
      [
        { x: p.x - 40, y: p.y },
        { x: p.x, y: p.y - 14 },
        { x: p.x + 46, y: p.y + 2 },
        { x: p.x + 6, y: p.y + 14 },
      ],
      "rgba(8,8,11,.5)",
    );
  }
}

function paintFireDrum(kit: OutdoorKit, condition: PropCondition, lit = false) {
  const { at, ctx } = kit;
  const { shadow, oval, line, box } = pens(kit);
  const x = 1,
    y = 1;
  const p = at(x, y, DRUM.h);
  if (condition === "wrecked") {
    if (!lit) {
      oval(at(1, 0.95), 80, 42, "rgba(10,8,8,.55)");
      box([0.45, 1.2], [0.8, 1.3], [0, 0.16], "#4a382d");
    }
    // What was burning in it, all over the ground.
    for (let i = 0; i < 16; i++) {
      const q = at(0.35 + ((i * 7) % 13) / 9.5, 0.4 + ((i * 5) % 11) / 9, 0.02);
      oval(q, 3.4, 2, lit ? "rgba(255,122,40,.75)" : i % 3 ? "#2a2322" : "#c4531d");
    }
    return;
  }
  if (lit) {
    const g = ctx.createRadialGradient(p.x, p.y - 22, 2, p.x, p.y - 22, 74);
    g.addColorStop(0, "rgba(255,142,52,.5)");
    g.addColorStop(1, "rgba(255,110,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 80, p.y - 100, 160, 160);
  } else {
    shadow(x, y, 0.62);
    // Broken pallet boards kept by to feed it, and a crate to sit on.
    for (const [a, b, c] of [
      [0.2, 1.5, "#6a5138"],
      [0.32, 1.62, "#7d6243"],
      [0.2, 1.7, "#5c4530"],
    ] as const)
      line([at(a, b, 0.04), at(a + 0.95, b + 0.12, 0.07)], c, 7);
    box([1.42, 1.86], [0.36, 0.78], [0, 0.4], "#6f5a3f");
    for (const z of [0.12, 0.26]) line([at(1.42, 0.36, z), at(1.86, 0.36, z)], "#34291d", 2);
    drum(kit, x, y, 0, "#5f4334", true);
    oval({ x: p.x, y: p.y + 1 }, 23, 12, "#7a2408");
    oval({ x: p.x, y: p.y + 2 }, 17, 8, "#f0862a");
  }
  // Holes punched low down to let it draw.
  for (const [dx, dz] of [
    [-15, 0.3],
    [-5, 0.24],
    [6, 0.3],
    [16, 0.24],
    [-9, 0.5],
    [10, 0.52],
  ] as const) {
    const q = at(x, y, dz);
    oval({ x: q.x + dx, y: q.y + 13 }, 2.8, 3.2, lit ? "rgba(255,140,50,.9)" : "#e0641b");
  }
  flames(kit, { x: p.x, y: p.y + 3 }, 1, lit);
}

const MACHINES = [
  { x: 0.05, color: "#8f2f33", tint: "#ff5a63", rows: ["#d9473f", "#e7c24e", "#e9e4d6"] },
  { x: 1.03, color: "#24596a", tint: "#54d8ee", rows: ["#4bbad0", "#e7e9df", "#7cc46a"] },
] as const;
function paintVending(kit: OutdoorKit, condition: PropCondition, lit = false) {
  const { at, ctx, rotation } = kit;
  const { box, sheet, fill, shadow, line, oval } = pens(kit);
  const W = 0.92,
    FRONT = 0.95,
    H = 1.86;
  if (condition === "wrecked") {
    if (!lit) {
      box([0.12, 0.98], [0.9, 1.75], [0, 0.24], "#5c2a2c");
      box([1.05, 1.85], [0.8, 1.7], [0, 0.2], "#1f4350");
      line([at(0.2, 0.9, 0.24), at(0.6, 1.5, 0.25), at(0.9, 1.1, 0.25)], "#c9d3d2", 2);
      line([at(1.15, 0.85, 0.2), at(1.4, 1.4, 0.21), at(1.75, 1.0, 0.21)], "#c9d3d2", 2);
      for (let i = 0; i < 14; i++) {
        const p = at(0.2 + ((i * 7) % 15) / 9.4, 0.22 + ((i * 3) % 7) / 11, 0.03);
        oval(p, 4.6, 3.2, ["#d9473f", "#4bbad0", "#e7c24e", "#c9ccc4"][i % 4]!);
        oval({ x: p.x + 2.6, y: p.y }, 1.6, 2.4, "#aab0ad");
      }
    }
    return;
  }
  const machines = rotation === 90 ? [...MACHINES].reverse() : MACHINES;
  for (const m of machines) {
    const broken = condition === "damaged" && m.x > 0.5;
    if (!lit) {
      shadow(m.x + W / 2, 1.3, 0.72);
      box([m.x, m.x + W], [FRONT, 1.8], [0.05, H], m.color);
      box([m.x + 0.05, m.x + W - 0.05], [FRONT + 0.05, 1.7], [0, 0.05], "#14181b");
    }
    // Match the lightning bolt on the cooler somebody can take home.
    const edge = rotation ? m.x : m.x + W;
    const base = at(edge, FRONT, 0),
      side = at(edge, 1.8, 0),
      up = at(edge, FRONT, H);
    if (!lit || !broken) {
      ctx.save();
      ctx.transform(side.x - base.x, side.y - base.y, 0, base.y - up.y, up.x, up.y);
      if (!lit) {
        ctx.fillStyle = "#131429be";
        ctx.fillRect(0.04, 0.048, 0.916, 0.716);
        const halo = ctx.createLinearGradient(0, 0.213, 0, 0.581);
        halo.addColorStop(0, "#ffaf49");
        halo.addColorStop(1, m.tint);
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.ellipse(0.495, 0.389, 0.366, 0.225, 0, 0, 6.284);
        ctx.fill();
        for (let i = 0; i < 5; i++) {
          ctx.fillStyle = "#151b31";
          ctx.fillRect(0.086, 0.402 + i * 0.043, 0.83, 0.009 + i * 0.002);
          ctx.fillRect(0.168, 0.811 + i * 0.025, 0.683, 0.015);
        }
        ctx.transform(1, 0.02, -0.42, 1, 0.198, 0);
        ctx.fillRect(0.31, 0.206, 0.39, 0.4);
        for (const v of [0.189, 0.608]) {
          ctx.fillStyle = "#d1c8be";
          ctx.fillRect(0.309, v, 0.392, 0.019);
        }
      } else {
        ctx.fillStyle = veil(m.tint, 0.152);
        ctx.fillRect(0.104, 0.173, 0.791, 0.478);
        ctx.transform(1, 0.02, -0.42, 1, 0.198, 0);
      }
      ctx.fillStyle = broken ? "#799399" : lit ? "#9bfff4a6" : "#6ee6e1";
      ctx.beginPath();
      ctx.moveTo(0.51, 0.254);
      ctx.lineTo(0.35, 0.421);
      ctx.lineTo(0.481, 0.414);
      ctx.lineTo(0.442, 0.561);
      ctx.lineTo(0.64, 0.389);
      ctx.lineTo(0.53, 0.394);
      ctx.lineTo(0.632, 0.254);
      ctx.fill();
      ctx.restore();
    }
    sheet(FRONT, () => {
      const x = m.x;
      if (lit) {
        if (!broken) {
          fill(x + 0.06, 0.62, 0.62, 1.0, veil(m.tint, 0.4));
          fill(x + 0.06, 1.68, W - 0.12, 0.13, veil("#fff4de", 0.55));
          fill(x + 0.76, 1.16, 0.09, 0.05, veil("#7dff9a", 0.9));
        }
        return;
      }
      fill(x, 0.05, W, H - 0.05, m.color);
      fill(x, 0.05, 0.03, H - 0.05, "#ffffff2e");
      fill(x + W - 0.03, 0.05, 0.03, H - 0.05, "#0000004d");
      fill(x + 0.06, 1.68, W - 0.12, 0.13, broken ? "#5d6260" : "#efe7d2");
      fill(x + 0.12, 1.715, 0.4, 0.06, m.color);
      // The window, and three rows of cans behind it.
      fill(x + 0.05, 0.6, 0.64, 1.04, "#0c1316");
      fill(x + 0.07, 0.62, 0.6, 1.0, broken ? "#1a2427" : mix(m.tint, "#dfeceb", 0.62));
      for (const [i, z] of [1.32, 1.0, 0.68].entries()) {
        for (let n = 0; n < 6; n++) {
          if ((n + i * 3 + (x > 0.5 ? 2 : 0)) % 9 === 6) continue;
          const can = x + 0.1 + n * 0.093;
          fill(can, z, 0.068, 0.17, shade(m.rows[i]!, broken ? 0.5 : 1));
          fill(can, z, 0.02, 0.17, "#ffffff59");
          fill(can, z + 0.15, 0.068, 0.02, "#c6cdc9");
          fill(can, z + 0.061, 0.068, 0.048, i % 2 ? "#1a2942bd" : "#e4d38fbe");
        }
        fill(x + 0.07, z - 0.03, 0.6, 0.03, "#3b474a");
        fill(x + 0.07, z - 0.075, 0.6, 0.02, "#e8efe8b0");
        for (let j = 0; j < 5; j++) fill(x + 0.128 + j * 0.104, z - 0.057, 0.041, 0.018, "#8cdccb");
      }
      fill(x + 0.72, 0.62, 0.16, 1.0, shade(m.color, 0.62));
      fill(x + 0.75, 1.32, 0.1, 0.2, "#11191b");
      fill(x + 0.76, 1.16, 0.09, 0.05, "#62c97b");
      fill(x + 0.76, 0.95, 0.09, 0.12, "#a7aea8");
      fill(x + 0.1, 0.22, 0.56, 0.2, "#0a0e10");
      fill(x + 0.1, 0.4, 0.56, 0.03, "#ffffff40");
      if (broken) {
        ctx.strokeStyle = "#dfe8e6a0";
        ctx.lineWidth = 0.012;
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(x + 0.36, 1.15);
          ctx.lineTo(x + 0.36 + Math.cos(a) * 0.29, 1.15 + Math.sin(a) * 0.42);
          ctx.stroke();
        }
      }
    });
  }
}

function paintShelter(kit: OutdoorKit, condition: PropCondition, lit = false) {
  const { at, ctx, rotation } = kit;
  const { poly, line, box, shadow, oval } = pens(kit);
  const TARP = "#3a6480";
  if (condition === "wrecked") {
    if (lit) return;
    for (const [a, b] of [
      [0.2, 0.5],
      [0.35, 1.5],
      [0.7, 1.7],
    ] as const)
      line([at(a, b, 0.05), at(a + 1.15, b - 0.15, 0.12)], "#7a6143", 9);
    poly(
      [
        at(0.15, 0.55, 0.05),
        at(0.8, 0.35, 0.16),
        at(1.75, 0.6, 0.05),
        at(1.85, 1.5, 0.08),
        at(1.0, 1.75, 0.22),
        at(0.2, 1.5, 0.06),
      ],
      TARP,
    );
    ctx.save();
    ctx.clip();
    canopy(ctx, at(0.18, 1.72, 0.08), at(1.92, 1.7, 0.12), at(0.08, 0.4, 0.03));
    ctx.restore();
    poly([at(0.8, 0.35, 0.16), at(1.75, 0.6, 0.05), at(1.0, 1.75, 0.22)], shade(TARP, 0.7));
    line([at(0.8, 0.35, 0.16), at(1.0, 1.75, 0.22)], shade(TARP, 1.5), 2);
    box([0.25, 0.65], [0.15, 0.4], [0, 0.14], "#8b7a5c");
    return;
  }
  const back = 1.82,
    front = 0.42,
    high = 1.46,
    low = 1.12;
  if (lit) {
    // A lantern somebody left burning on the bed.
    const p = at(0.62, 0.9, 0.34);
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 54);
    g.addColorStop(0, "rgba(255,196,110,.75)");
    g.addColorStop(1, "rgba(255,150,60,0)");
    ctx.save();
    ctx.beginPath();
    [at(0.14, front, 0), at(1.86, front, 0), at(1.86, front, low), at(0.14, front, low)].forEach(
      (q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)),
    );
    ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 60, p.y - 60, 120, 120);
    ctx.restore();
    oval(p, 5, 7, "rgba(255,226,170,.9)");
    return;
  }
  shadow(1, 1, 1.05, 0.5);
  // Inside, seen through the open front: dark, a mattress, a blanket, a lantern.
  poly(
    [at(0.12, back, 0), at(1.88, back, 0), at(1.88, back, high), at(0.12, back, high)],
    "#1b1c1f",
  );
  const far = rotation === 90 ? 1.88 : 0.12;
  poly([at(far, front, 0), at(far, back, 0), at(far, back, high), at(far, front, low)], "#26241f");
  box([0.24, 1.72], [0.75, 1.7], [0, 0.16], "#6f6656");
  box([0.7, 1.7], [0.72, 1.66], [0.16, 0.24], "#7b3f3a");
  for (let i = 0; i < 4; i++)
    line([at(0.82 + i * 0.24, 0.72, 0.245), at(0.82 + i * 0.24, 1.66, 0.245)], "#c9a86a70", 3);
  box([0.28, 0.6], [1.0, 1.55], [0.16, 0.28], "#a79f8a");
  oval(at(0.62, 0.9, 0.34), 5, 7, "#e6c27e");
  // Pallets on end for the walls. The end the board shows is drawn in front of it all.
  const near = rotation === 90 ? 0.12 : 1.88;
  for (let i = 0; i < 6; i++) {
    const y = front + 0.02 + i * 0.235;
    const t = (y - front) / (back - front);
    const top = low + (high - low) * t - 0.03;
    poly(
      [at(near, y, 0), at(near, y + 0.19, 0), at(near, y + 0.19, top + 0.04), at(near, y, top)],
      i % 2 ? "#6b5439" : "#7a6244",
    );
    line([at(near, y, 0), at(near, y, top)], "#2b2118", 1.4);
  }
  for (const z of [0.2, 0.7]) line([at(near, front, z), at(near, back, z)], "#4c3a27", 5);
  // A corner post each side, and a sheet of card tied half across the front.
  for (const x of [0.12, 1.88]) line([at(x, front, 0), at(x, front, low)], "#8a7350", 6);
  const cut = condition === "damaged" ? 0.42 : 0.86;
  poly(
    [at(1.2, front, 0.02), at(1.88, front, 0.02), at(1.88, front, cut), at(1.2, front, cut - 0.05)],
    "#97774f",
  );
  line([at(1.54, front, 0.02), at(1.54, front, cut - 0.02)], "#6b5236", 2);
  poly(
    [at(1.3, front, 0.3), at(1.5, front, 0.3), at(1.5, front, 0.45), at(1.3, front, 0.45)],
    "#c8c0a6",
  );
  // The tarpaulin: a sagging roof with a valance, weighted down with whatever was about.
  const roof = [
    at(0.0, back + 0.08, high + 0.03),
    at(2.0, back + 0.08, high + 0.03),
    at(2.0, front - 0.16, low),
    at(0.0, front - 0.16, low),
  ];
  const g = ctx.createLinearGradient(roof[0]!.x, roof[0]!.y, roof[2]!.x, roof[2]!.y);
  g.addColorStop(0, shade(TARP, 1.25));
  g.addColorStop(0.5, TARP);
  g.addColorStop(1, shade(TARP, 1.05));
  poly(roof, g);
  canopy(ctx, roof[0]!, roof[1]!, roof[3]!);
  for (const t of [0.24, 0.5, 0.77]) {
    line(
      [at(2 * t, back + 0.08, high + 0.03), at(2 * t + 0.05, front - 0.16, low)],
      shade(TARP, 0.62),
      2.4,
    );
    line(
      [at(2 * t + 0.03, back + 0.08, high + 0.03), at(2 * t + 0.08, front - 0.16, low)],
      shade(TARP, 1.6),
      1.4,
    );
  }
  // A patch, and water lying in the sag.
  poly(
    [at(0.4, 0.9, 1.26), at(0.78, 0.95, 1.27), at(0.76, 1.3, 1.36), at(0.38, 1.26, 1.35)],
    "#a8763c",
  );
  oval(at(1.25, 1.05, 1.27), 21, 10, veil("#0e1a24", 0.42));
  oval(at(1.22, 1.09, 1.28), 11, 4, veil("#b9d6e6", 0.35));
  const hem = Array.from({ length: 9 }, (_, i) =>
    at((i / 8) * 2, front - 0.16, low - (i % 2 ? 0.2 : 0.13)),
  );
  poly([at(0, front - 0.16, low), at(2, front - 0.16, low), ...hem.reverse()], shade(TARP, 0.72));
  line([at(0, front - 0.16, low), at(2, front - 0.16, low)], shade(TARP, 1.7), 1.6);
  box([0.25, 0.55], [1.5, 1.72], [1.42, 1.52], "#7e7c74");
  oval(at(1.6, 1.55, 1.45), 17, 10, "#17191b");
  oval(at(1.6, 1.55, 1.48), 9, 5, shade(TARP, 0.9));
  if (condition === "damaged")
    poly(
      [at(1.1, 0.5, 1.15), at(1.5, 0.6, 1.17), at(1.36, 1.2, 1.32), at(1.18, 1.0, 1.27)],
      "#15171a",
    );
}

const PAINTWORK = "#8e2b3a";
/** The side of a motorbike, a metre to a metre: one closed shape for each part of it. */
function bike(ctx: Context, part: "wheels" | "frame" | "body" | "detail", tone = 1) {
  const shape = (points: number[][], color: string) => {
    ctx.beginPath();
    points.forEach(([x, z], i) => (i ? ctx.lineTo(x!, z!) : ctx.moveTo(x!, z!)));
    ctx.closePath();
    ctx.fillStyle = shade(color, tone);
    ctx.fill();
  };
  const wheel = (x: number) => {
    for (const [r, c] of [
      [0.33, "#15171a"],
      [0.25, "#3a4043"],
      [0.215, "#15181b"],
      [0.09, "#7d8587"],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, 0.33, r, 0, Math.PI * 2);
      ctx.fillStyle = shade(c, tone);
      ctx.fill();
    }
  };
  if (part === "wheels") {
    wheel(0.38);
    wheel(1.64);
  }
  if (part === "frame") {
    shape(
      [
        [0.34, 0.38],
        [0.44, 0.3],
        [0.98, 0.32],
        [1.2, 0.5],
        [0.95, 0.6],
        [0.5, 0.48],
      ],
      "#343b3e",
    );
    shape(
      [
        [0.72, 0.26],
        [1.18, 0.24],
        [1.26, 0.56],
        [0.78, 0.58],
      ],
      "#5b6365",
    );
    shape(
      [
        [1.58, 0.36],
        [1.68, 0.34],
        [1.44, 0.96],
        [1.35, 0.93],
      ],
      "#8b9394",
    );
    shape(
      [
        [0.3, 0.3],
        [0.86, 0.24],
        [0.86, 0.32],
        [0.32, 0.4],
      ],
      "#a3a99f",
    );
  }
  if (part === "body") {
    shape(
      [
        [0.12, 0.8],
        [0.2, 0.66],
        [0.62, 0.6],
        [0.98, 0.66],
        [0.96, 0.78],
        [0.6, 0.78],
      ],
      "#1c1d20",
    );
    shape(
      [
        [0.9, 0.62],
        [1.32, 0.58],
        [1.5, 0.78],
        [1.34, 0.98],
        [1.02, 0.94],
        [0.92, 0.8],
      ],
      PAINTWORK,
    );
    shape(
      [
        [1.3, 0.6],
        [1.66, 0.7],
        [1.72, 0.86],
        [1.52, 1.08],
        [1.34, 1.0],
      ],
      PAINTWORK,
    );
    shape(
      [
        [0.08, 0.84],
        [0.16, 0.72],
        [0.4, 0.7],
        [0.34, 0.8],
      ],
      PAINTWORK,
    );
  }
  if (part === "detail") {
    shape(
      [
        [1.0, 0.86],
        [1.32, 0.9],
        [1.42, 0.82],
        [1.04, 0.78],
      ],
      "#e6ded0",
    );
    shape(
      [
        [1.5, 1.08],
        [1.42, 1.24],
        [1.36, 1.2],
        [1.38, 1.02],
      ],
      "#5e7f8c",
    );
    shape(
      [
        [1.64, 0.78],
        [1.71, 0.84],
        [1.66, 0.92],
        [1.6, 0.88],
      ],
      "#f4ead0",
    );
    for (const x of [0.82, 0.92, 1.02, 1.12])
      shape(
        [
          [x, 0.3],
          [x + 0.04, 0.3],
          [x + 0.06, 0.54],
          [x + 0.02, 0.54],
        ],
        "#8d9596",
      );
  }
}
function paintMotorcycle(kit: OutdoorKit, condition: PropCondition, lit = false) {
  const { at, ctx } = kit;
  const { sheet, flat, shadow, line, oval } = pens(kit);
  if (lit) return;
  if (condition === "wrecked") {
    // On its side, with its insides on the road.
    oval(at(1.05, 0.95), 74, 36, "rgba(8,8,10,.5)");
    for (let i = 0; i <= 6; i++)
      flat(0.02 + i * 0.025, () => {
        ctx.translate(0, 0.45);
        bike(ctx, "wheels", i === 6 ? 0.9 : 0.55);
        bike(ctx, "frame", i === 6 ? 0.8 : 0.5);
        if (i > 2) bike(ctx, "body", i === 6 ? 0.6 : 0.36);
      });
    return;
  }
  shadow(1.02, 1, 0.95, 0.42);
  shadow(0.38, 1, 0.3, 0.5);
  shadow(1.64, 1, 0.3, 0.5);
  // Built up in slices from the far side to the near one, so it has a thickness.
  const slices = (part: Parameters<typeof bike>[1], from: number, to: number, face = 1) => {
    const n = Math.round((from - to) / 0.015);
    for (let i = 0; i <= n; i++)
      sheet(from - i * 0.015, () => bike(ctx, part, i === n ? face : 0.42 + 0.2 * (i / n)));
  };
  line([at(1.4, 1.34, 1.1), at(1.4, 1.0, 1.02)], "#1a1c1f", 4);
  slices("wheels", 1.08, 0.94);
  slices("frame", 1.14, 0.86);
  slices("body", 1.17, 0.83);
  sheet(0.83, () => bike(ctx, "detail"));
  line([at(0.98, 0.83, 0.3), at(0.92, 0.62, 0.0)], "#8b9394", 3);
  line([at(1.4, 1.0, 1.02), at(1.38, 0.68, 1.1)], "#b9c0bd", 3);
  line([at(1.38, 0.76, 1.1), at(1.37, 0.62, 1.1)], "#121417", 5);
  if (condition === "damaged") {
    sheet(0.825, () => {
      for (const [x, z] of [
        [1.12, 0.74],
        [1.4, 0.84],
        [0.62, 0.7],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x, z, 0.035, 0, Math.PI * 2);
        ctx.fillStyle = "#0b0a0b";
        ctx.fill();
      }
    });
    oval(at(0.95, 0.7), 26, 12, "rgba(8,8,10,.5)");
  }
}

const STEEL = "#6b7a74";
/** The gray box that runs a block's lights, with its doors open and somebody's work in it. */
function paintJunctionBox(kit: OutdoorKit, condition: PropCondition, lit = false) {
  const { at, ctx } = kit;
  const { box, sheet, fill, disc, poly, line, oval, shadow } = pens(kit);
  const [L, R, F, B, H] = [0.32, 1.68, 1.0, 1.66, 1.5];
  if (condition === "wrecked") {
    if (lit) return;
    oval(at(1, 1.1), 84, 44, "rgba(9,9,12,.5)");
    box([0.35, 1.7], [0.7, 1.55], [0, 0.22], shade(STEEL, 0.7));
    poly(
      [at(0.2, 0.3, 0.02), at(0.85, 0.42, 0.02), at(0.8, 0.95, 0.03), at(0.1, 0.8, 0.02)],
      shade(STEEL, 1.1),
    );
    for (const [i, c] of ["#c23b3b", "#d9b23a", "#3f7fc0", "#d8d3c2"].entries())
      line(
        [
          at(0.6 + i * 0.25, 1.0, 0.22),
          at(0.75 + i * 0.22, 0.55, 0.1),
          at(0.5 + i * 0.35, 0.25, 0.02),
        ],
        c,
        2.4,
      );
    return;
  }
  const dead = condition === "damaged";
  /** A door leaf standing open, from its hinge to its edge. */
  const leaf = (hinge: number, edge: number) => {
    const p = (k: number, z: number) => at(hinge + (edge - hinge) * k, F - 0.52 * k, z);
    poly([p(0, 0.16), p(1, 0.16), p(1, H - 0.05), p(0, H - 0.05)], shade(STEEL, 0.86));
    poly([p(0.1, 0.24), p(0.9, 0.24), p(0.9, H - 0.14), p(0.1, H - 0.14)], shade(STEEL, 0.7));
    // A wiring card somebody taped inside it, forty years ago.
    poly([p(0.25, 0.86), p(0.75, 0.86), p(0.75, 1.2), p(0.25, 1.2)], "#d8d0b4");
    for (const z of [0.93, 1.0, 1.07, 1.14]) line([p(0.32, z), p(0.68, z)], "#6d6654", 1.4);
    line([p(1, 0.16), p(1, H - 0.05)], shade(STEEL, 1.35), 2);
  };
  if (!lit) {
    shadow(1, 1.3, 0.95);
    box([0.18, 1.82], [0.9, 1.78], [0, 0.12], "#7d7f7b");
    box([L, R], [F, B], [0.12, H], STEEL);
    box([L - 0.04, R + 0.04], [F - 0.03, B + 0.03], [H, H + 0.06], shade(STEEL, 1.12));
  }
  sheet(F, () => {
    if (!lit) {
      fill(L + 0.04, 0.17, R - L - 0.08, H - 0.23, "#11161a");
      // Breakers in rows, bus bars, and the bundle that has been pulled out to get at them.
      for (const [row, z] of [1.18, 0.92, 0.66].entries()) {
        fill(L + 0.1, z - 0.025, 1.16, 0.02, "#b98a45");
        for (let i = 0; i < 9; i++) {
          const x = L + 0.12 + i * 0.127;
          fill(x, z, 0.098, 0.15, i === 4 && row === 1 ? "#070a0c" : "#39434a");
          fill(x + 0.03, z + 0.05, 0.038, 0.06, (i * 3 + row) % 5 ? "#c9cfcb" : "#c8553a");
        }
      }
      fill(L + 0.1, 0.24, 0.5, 0.28, "#2a3238");
      fill(L + 0.14, 0.28, 0.2, 0.18, "#3c4a50");
    }
    for (let i = 0; i < 14; i++) {
      const color = ["#58f7c4", "#ff9a3d", "#58d6ff"][(i * 5) % 3]!;
      if (dead && i % 3) continue;
      disc(
        L + 0.68 + (i % 7) * 0.085,
        0.3 + Math.floor(i / 7) * 0.11,
        lit ? 0.03 : 0.018,
        lit ? veil(color, 0.75) : color,
      );
    }
  });
  if (!lit) {
    const cable = (x: number, z: number, to: number, c: string) => {
      const [a, b, d] = [at(x, F - 0.02, z), at((x + to) / 2, F - 0.42, 0.42), at(to, 0.42, 0.03)];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(b.x, b.y + 16, d.x, d.y);
      ctx.strokeStyle = c;
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    cable(0.92, 0.98, 0.62, "#c23b3b");
    cable(0.98, 0.94, 0.8, "#d9b23a");
    cable(1.04, 0.98, 0.98, "#3f7fc0");
    cable(1.1, 0.72, 1.2, "#d8d3c2");
    leaf(L, 0.08);
    leaf(R, 1.92);
    // A tool bag left open beside it.
    box([1.12, 1.62], [0.16, 0.42], [0, 0.2], "#8a4b22");
    line([at(1.2, 0.29, 0.2), at(1.37, 0.29, 0.36), at(1.54, 0.29, 0.2)], "#2b1a10", 3);
    line([at(1.3, 0.22, 0.2), at(1.24, 0.2, 0.33)], "#c9cfcb", 2.6);
    line([at(1.44, 0.22, 0.2), at(1.52, 0.2, 0.31)], "#d05a2a", 3);
  }
  // The work light hung in the doorway, which is how anybody sees any of it.
  const lamp = at(1.0, F - 0.06, H - 0.14);
  if (!lit) line([at(1.0, F - 0.05, H), lamp], "#15181a", 2);
  if (dead) return void (!lit && oval(lamp, 5, 6, "#5b625f"));
  if (lit) {
    const g = ctx.createRadialGradient(lamp.x, lamp.y, 1, lamp.x, lamp.y, 62);
    g.addColorStop(0, "rgba(255,226,170,.75)");
    g.addColorStop(0.3, "rgba(255,190,110,.28)");
    g.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = g;
    ctx.fillRect(lamp.x - 62, lamp.y - 62, 124, 124);
  } else oval(lamp, 5.5, 7, "#fff1cf");
}

const PAINTERS: Record<
  (typeof OUTDOOR_PROP_KINDS)[number],
  (kit: OutdoorKit, condition: PropCondition, lit?: boolean) => void
> = {
  drums: paintDrums,
  "fire-drum": paintFireDrum,
  vending: paintVending,
  shelter: paintShelter,
  motorcycle: paintMotorcycle,
  "junction-box": paintJunctionBox,
};
/** The ones that give off a light of their own. */
export const givesLight = (kind: PropKind) =>
  ["fire-drum", "vending", "shelter", "junction-box"].includes(kind);
export function paintOutdoorProp(
  kit: OutdoorKit,
  kind: PropKind,
  condition: PropCondition,
  /** Only the light it gives, for the board to add at night. */
  lit = false,
) {
  PAINTERS[kind as (typeof OUTDOOR_PROP_KINDS)[number]](kit, condition, lit);
}

/** A heap of rubbish bags against a wall: nothing to hide behind, and not drawn as if it were. */
export function paintBags(ctx: Context, foot: Point, ppm: number, seed: number) {
  const pick = (n: number) => {
    const v = Math.sin((seed * 13.7 + n) * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  ctx.translate(foot.x, foot.y);
  ctx.scale(ppm, ppm);
  const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
  g.addColorStop(0, "rgba(3,5,8,.55)");
  g.addColorStop(1, "rgba(3,5,8,0)");
  ctx.save();
  ctx.scale(1, 0.5);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  const bag = (x: number, y: number, r: number, color: string, n: number) => {
    const wobble = (k: number) => 0.88 + pick(n * 7 + k) * 0.24;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const k = r * (i === 14 ? wobble(0) : wobble(i));
      const px = x + Math.cos(a) * k * 1.06,
        py = y - r * 0.72 + Math.sin(a) * k * (Math.sin(a) > 0 ? 0.72 : 0.86);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
    const shine = ctx.createRadialGradient(
      x - r * 0.35,
      y - r * 1.1,
      0.02,
      x,
      y - r * 0.6,
      r * 1.25,
    );
    shine.addColorStop(0, mix(color, "#cfdbe6", 0.5));
    shine.addColorStop(0.35, color);
    shine.addColorStop(1, shade(color, 0.35));
    ctx.fillStyle = shine;
    ctx.fill();
    // Creases gathered up to the knot.
    ctx.strokeStyle = veil("#dbe6ee", 0.2);
    ctx.lineWidth = 0.014;
    for (const a of [-0.8, -0.25, 0.35, 0.9]) {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.5);
      ctx.quadraticCurveTo(x + a * r * 0.4, y - r, x + a * r * 0.8, y - r * 0.35);
      ctx.stroke();
    }
    ctx.fillStyle = shade(color, 1.25);
    ctx.fillRect(x - 0.035, y - r * 1.68, 0.07, 0.1);
  };
  const color = (n: number) =>
    ["#23262b", "#1d2126", "#2a2c30", "#3c4a55"][Math.floor(pick(n) * 4)]!;
  bag(-0.4, -0.12, 0.3, color(1), 1);
  bag(0.32, -0.16, 0.33, color(2), 2);
  bag(-0.04, -0.3, 0.31, color(3), 3);
  bag(-0.62, 0.12, 0.24, color(4), 4);
  bag(0.02, 0.1, 0.32, color(5), 5);
  bag(0.58, 0.14, 0.26, color(6), 6);
  // One has split.
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = ["#b9ad92", "#8d4a3a", "#6d7f86", "#d6d2c4"][i % 4]!;
    ctx.fillRect(
      -0.3 + pick(20 + i) * 0.9,
      0.18 + pick(40 + i) * 0.22,
      0.05 + pick(60 + i) * 0.08,
      0.035,
    );
  }
  ctx.restore();
}
