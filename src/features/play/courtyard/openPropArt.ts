/** What stands about in the open: trees, tents, stalls, campers, a fire with logs round it.
 *
 * Painted like the things in an alley (`outdoorPropArt.ts`): each inside its own saved
 * two-metre section, in metres, facing the way the section faces. What is taller than a
 * section, such as the top of a tree, is its own picture (`openTops.ts`). */
import { canopy } from "./canopy";
import { cargoDoors, stencil, waybill } from "./cargoDetails";
import { panel, vanTrim } from "./streetHardware";
import { freightFace } from "./freightFace";
import type { Point } from "@/engine";
import type { PropCondition, PropKind } from "./propPresentation";
import { flames, pens, ROUND, type OutdoorKit } from "./outdoorPropArt";
import { mix, shade, veil } from "./placeLook";

export const OPEN_PROP_KINDS = [
  "tree",
  "park-bench",
  "fountain",
  "garden-bed",
  "graves",
  "tent",
  "camper-a",
  "camper-b",
  "campfire",
  "water-tank",
  "stall-tech",
  "stall-greens",
  "stall-cloth",
  "container-a",
  "container-b",
  "container-c",
  "scrap",
  "boat-a",
  "boat-b",
  "fuel-pump",
  "skylight",
] as const;
export type OpenPropKind = (typeof OPEN_PROP_KINDS)[number];
export const isOpenProp = (kind: PropKind): kind is OpenPropKind =>
  (OPEN_PROP_KINDS as readonly string[]).includes(kind);

type Span = readonly [number, number];
type Painter = (
  kit: OutdoorKit,
  condition: PropCondition,
  lit: boolean,
  paint?: ContainerPaint,
) => void;
/** The same scatter every time, off a number. */
const spin = (n: number) => {
  const v = Math.sin(n * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Something round standing up: a trunk, a tank, a post. */
function round(
  kit: OutdoorKit,
  [x, y]: Span,
  [z0, z1]: Span,
  [r0, r1]: Span,
  color: string,
  top = shade(color, 1.25),
) {
  const { ctx, at } = kit;
  const foot = at(x, y, z0),
    head = at(x, y, z1);
  const [w0, w1] = [r0 * ROUND.x, r1 * ROUND.x];
  const g = ctx.createLinearGradient(foot.x - w0, 0, foot.x + w0, 0);
  g.addColorStop(0, shade(color, 0.55));
  g.addColorStop(0.3, shade(color, 1.12));
  g.addColorStop(0.42, mix(shade(color, 1.28), "#ffffff", 0.1));
  g.addColorStop(0.62, shade(color, 0.84));
  g.addColorStop(1, shade(color, 0.36));
  ctx.beginPath();
  ctx.ellipse(foot.x, foot.y, w0, r0 * ROUND.y, 0, 0, Math.PI);
  ctx.lineTo(head.x - w1, head.y);
  ctx.ellipse(head.x, head.y, w1, r1 * ROUND.y, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  pens(kit).oval(head, w1, r1 * ROUND.y, top);
}
/** A soft light hanging in the air, gone before the edge of its own picture. */
function glow({ ctx }: OutdoorKit, p: Point, reach: number, rgb: string, power: number) {
  const r = Math.min(reach, p.x - 1, 255 - p.x, p.y - 1, 319 - p.y);
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
  g.addColorStop(0, `rgba(${rgb},${power})`);
  g.addColorStop(0.35, `rgba(${rgb},${power * 0.42})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
}
/** Bullet holes in whatever it is, at these places on its front. */
function holes(kit: OutdoorKit, y: number, list: readonly Span[], r = 3.2) {
  const { oval, line } = pens(kit);
  for (const [x, z] of list) {
    const p = kit.at(x, y, z);
    oval(p, r + 1.4, r + 1.2, "rgba(214,206,190,.34)");
    oval(p, r, r * 0.95, "#0a0a0b");
    line([p, { x: p.x + r * 1.7, y: p.y - r * 1.2 }], "rgba(10,10,12,.6)", 1.2);
  }
}
/** What is left lying about where something was. */
function debris(kit: OutdoorKit, colors: readonly string[], n = 14, size = 0.2) {
  const { poly, shadow, line, oval } = pens(kit);
  shadow(1, 1, 0.95, 0.5);
  for (let i = 0; i < n; i++) {
    const [x, y] = [0.15 + spin(i + 3) * 1.6, 1.8 - (i / n) * 1.6];
    const w = Math.min(size * (0.5 + spin(i + 21)), 1.92 - x);
    const d = Math.min(size * (0.3 + spin(i + 41) * 0.8), 1.96 - y);
    const z = 0.02 + spin(i + 61) * 0.12;
    const c = colors[i % colors.length]!;
    const from = kit.at(x, y, z);
    const to = kit.at(x + w, y, z);
    line([kit.at(x, y), kit.at(x + w, y)], "#0f101998", 5);
    poly([kit.at(x, y), kit.at(x + w, y), kit.at(x + w, y, z), kit.at(x, y, z)], shade(c, 0.6));
    poly(
      [
        kit.at(x, y, z),
        kit.at(x + w, y, z),
        kit.at(x + w * 0.8, y + d, z + 0.02),
        kit.at(x - w * 0.1, y + d, z + 0.02),
      ],
      c,
    );
    line([from, to], shade(c, 1.42), 1.32);
    if (i % 2) {
      const mid = kit.at(x + w * 0.64, y + d * 0.5, z + 0.01);
      line([from, mid, kit.at(x + w * 0.73, y + d, z + 0.02)], "#19162273", 2);
      oval(mid, 1.7, 1.2, "#cbbd995b");
    }
  }
}

/* ------------------------------------------------------------------ parks and gardens */

const BARK = "#5a4636";
const tree: Painter = (kit, condition, lit) => {
  if (lit) return;
  const { at } = kit;
  const { shadow, oval, line, poly } = pens(kit);
  // A square cut in whatever the ground is, with a steel edge and earth in it.
  const edge = (m: number, z: number, c: string) =>
    poly([at(m, m, z), at(2 - m, m, z), at(2 - m, 2 - m, z), at(m, 2 - m, z)], c);
  edge(0.34, 0, "rgba(8,10,10,.5)");
  edge(0.36, 0.02, "#59605c");
  edge(0.42, 0.02, "#2b241d");
  for (let i = 0; i < 16; i++) {
    const p = at(0.5 + spin(i) * 1, 0.5 + spin(i + 30) * 1, 0.03);
    oval(p, 2.5 + spin(i + 9) * 3, 1.6, i % 3 ? "#3d4a2b" : "#4a3a2b");
  }
  if (condition === "wrecked") {
    round(kit, [1, 1], [0, 0.42], [0.27, 0.24], BARK, "#b08e63");
    for (let i = 0; i < 6; i++) {
      const p = at(0.86 + i * 0.05, 1, 0.42);
      line([p, { x: p.x + 2, y: p.y - 8 - spin(i) * 12 }], "#c09a6a", 3);
    }
    // It came down across the ground, low enough to step over.
    line([at(1.15, 0.8, 0.14), at(1.75, 0.2, 0.12)], shade(BARK, 0.6), 21);
    line([at(1.15, 0.8, 0.2), at(1.75, 0.2, 0.18)], BARK, 13);
    for (let i = 0; i < 18; i++) {
      const p = at(0.2 + spin(i + 70) * 1.6, 0.15 + spin(i + 90) * 0.9, 0.08);
      oval(p, 8 + spin(i) * 6, 4.5, i % 2 ? "#3f5a35" : "#2f4529");
    }
    return;
  }
  shadow(1, 1, 0.55, 0.5);
  for (const [dx, dy] of [
    [-0.34, 0.05],
    [0.32, -0.12],
    [-0.1, -0.3],
    [0.14, 0.28],
  ] as const)
    line([at(1, 1, 0.12), at(1 + dx, 1 + dy, 0.02)], shade(BARK, 0.8), 9);
  round(kit, [1, 1], [0, 0.3], [0.31, 0.24], BARK);
  round(kit, [1, 1], [0.28, 3.1], [0.24, 0.17], BARK, shade(BARK, 0.5));
  for (let i = 0; i < 26; i++) {
    const z = 0.2 + (i / 26) * 2.7;
    const p = at(1, 1, z);
    const dx = (spin(i + 7) - 0.5) * 30;
    line(
      [
        { x: p.x + dx, y: p.y + 9 },
        { x: p.x + dx + 2, y: p.y - 9 },
      ],
      i % 2 ? shade(BARK, 0.52) : shade(BARK, 1.4),
      1.6,
    );
  }
  // Somebody's sensor collar, because nothing here grows without being counted.
  const c = at(1, 1, 1.5);
  for (const [z, w, color] of [
    [0.02, 12, "#14181a"],
    [0, 9, "#3b4446"],
    [-0.03, 2, "#6d7779"],
  ] as const)
    line(
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        const q = at(1, 1, 1.5 - z);
        return { x: q.x + Math.cos(a) * 0.215 * ROUND.x, y: q.y + Math.sin(a) * 0.215 * ROUND.y };
      }),
      color,
      w,
    );
  oval({ x: c.x - 6, y: c.y + 9 }, 2.6, 2.4, "#6dffb0");
  if (condition === "damaged") {
    for (const [dx, z] of [
      [-6, 0.8],
      [5, 1.1],
      [-1, 1.9],
      [8, 0.6],
    ] as const) {
      const p = at(1, 1, z);
      oval({ x: p.x + dx, y: p.y + 10 }, 6, 7, "#c9a470");
      oval({ x: p.x + dx, y: p.y + 10 }, 2.5, 3, "#3a2919");
    }
  }
};

const parkBench: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { box, shadow, line } = pens(kit);
  if (condition === "wrecked") {
    if (!lit) debris(kit, ["#7a5a3c", "#5e4630", "#4b5354"], 12, 0.5);
    return;
  }
  if (lit) {
    for (const [z, a] of [
      [0.34, 0.5],
      [0.3, 0.9],
    ] as const)
      line([at(0.2, 0.72, z), at(1.8, 0.72, z)], veil("#6fe6ff", a), z > 0.32 ? 9 : 3);
    return;
  }
  for (const x of [0.5, 1, 1.5]) shadow(x, 0.9, 0.5, 0.36);
  for (const x of [0.28, 1.6]) {
    box([x, x + 0.12], [0.72, 1.24], [0, 0.4], "#3c4547");
    line([at(x + 0.06, 1.24, 0.4), at(x + 0.06, 1.38, 0.92)], "#2c3436", 6);
  }
  line([at(0.2, 0.72, 0.3), at(1.8, 0.72, 0.3)], "#9fd9e4", 2.4);
  const wood = "#8a6440";
  for (let i = 0; i < 4; i++)
    box([0.12, 1.88], [1.14 - i * 0.14, 1.25 - i * 0.14], [0.4, 0.45], shade(wood, 1 - i * 0.05));
  for (let i = 0; i < 3; i++) {
    const z = 0.55 + i * 0.13;
    box([0.12, 1.88], [1.27 + i * 0.035, 1.32 + i * 0.035], [z, z + 0.095], shade(wood, 0.95));
  }
  if (condition === "damaged") {
    holes(kit, 1.28, [
      [0.6, 0.62],
      [1.3, 0.74],
    ]);
    line([at(0.9, 0.72, 0.45), at(1.05, 1.2, 0.45)], "#22180f", 4);
  }
};

const fountain: Painter = (kit, condition, lit) => {
  const { at, ctx } = kit;
  const { oval, shadow, poly, line } = pens(kit);
  const stone = "#8d9089";
  const o = at(1, 1, 0.52);
  const ring = (r: number, z: number, c: string) => {
    const p = at(1, 1, z);
    oval(p, r * ROUND.x, r * ROUND.y, c);
  };
  if (condition === "wrecked") {
    if (lit) return;
    debris(kit, ["#8d9089", "#6d706b", "#a4a69d"], 18, 0.34);
    const p = at(1, 0.95, 0.02);
    oval(p, 70, 38, "rgba(90,130,150,.35)");
    return;
  }
  const dry = condition === "damaged";
  if (lit) {
    if (dry) return;
    ring(0.78, 0.5, "rgba(70,214,255,.42)");
    glow(kit, at(1, 1, 0.8), 92, "70,206,255", 0.4);
    // What stands in it is as much light as stone.
    glow(kit, at(1, 1, 2.2), 58, "120,230,255", 0.5);
    for (const [r, z] of [
      [0.36, 1.55],
      [0.3, 1.95],
      [0.22, 2.35],
    ] as const) {
      const p = at(1, 1, z);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * ROUND.x, r * ROUND.y, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(150,240,255,.85)";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    return;
  }
  shadow(1, 1, 1.05, 0.5);
  round(kit, [1, 1], [0, 0.1], [0.98, 0.98], shade(stone, 0.72));
  round(kit, [1, 1], [0.1, 0.52], [0.9, 0.94], stone, shade(stone, 1.22));
  ring(0.8, 0.5, shade(stone, 0.45));
  ring(0.79, 0.44, dry ? "#3a3d39" : "#2f6d82");
  if (!dry)
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(o.x, o.y + 5, 26 + i * 11, 14 + i * 6.2, 0, spin(i) * 6, spin(i) * 6 + 2.2);
      ctx.strokeStyle = "rgba(210,244,250,.5)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  round(kit, [1, 1], [0.4, 1.0], [0.3, 0.22], shade(stone, 0.9));
  round(kit, [1, 1], [1.0, 1.08], [0.32, 0.32], stone);
  // A figure with its arms up, cut in flat planes, in bronze.
  const b = "#7d7a58";
  const fig = (points: readonly (readonly [number, number])[], c: string) => {
    const p = at(1, 1, 1.08);
    poly(
      points.map(([x, z]) => ({ x: p.x + x * 74, y: p.y - z * 74 })),
      c,
    );
  };
  fig(
    [
      [-0.15, 0],
      [0.15, 0],
      [0.1, 0.62],
      [0.17, 1.02],
      [-0.17, 1.02],
      [-0.1, 0.62],
    ],
    b,
  );
  fig(
    [
      [0, 0],
      [0.15, 0],
      [0.1, 0.62],
      [0.17, 1.02],
      [0, 1.02],
    ],
    shade(b, 0.62),
  );
  for (const s of [-1, 1])
    fig(
      [
        [0.13 * s, 1.02],
        [0.2 * s, 0.92],
        [0.34 * s, 1.55],
        [0.27 * s, 1.58],
      ],
      shade(b, s < 0 ? 1.16 : 0.66),
    );
  const head = at(1, 1, 1.08);
  oval({ x: head.x, y: head.y - 1.16 * 74 }, 8, 9.5, b);
  oval({ x: head.x - 2.4, y: head.y - 1.18 * 74 }, 4, 6, shade(b, 1.35));
  if (dry) {
    line([at(0.5, 0.25, 0.5), at(0.62, 0.2, 0.2), at(0.55, 0.12, 0)], "#1c1e1c", 4);
    line([at(1.2, 0.12, 0.45), at(1.1, 0.1, 0.16)], "#1c1e1c", 3);
  }
};

const LEAF = ["#5d8a3f", "#47742f", "#7aa24c", "#386127"] as const;
const gardenBed: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { box, shadow, poly, oval, line } = pens(kit);
  const wrecked = condition === "wrecked";
  if (lit) {
    if (condition !== "intact") return;
    for (const [w, a] of [
      [13, 0.35],
      [4, 1],
    ] as const)
      line([at(0.25, 1.1, 1.36), at(1.75, 1.1, 1.36)], veil("#ff7ae0", a), w);
    glow(kit, at(1, 1.1, 0.95), 84, "255,96,214", 0.42);
    return;
  }
  for (const x of [0.5, 1, 1.5]) shadow(x, 1, 0.72, 0.4);
  const h = wrecked ? 0.14 : 0.46;
  const board = "#7b6146";
  box([0.06, 1.94], [0.24, 1.8], [0, h], board);
  for (const z of wrecked ? [] : [0.15, 0.3])
    line([at(0.06, 0.24, z), at(1.94, 0.24, z)], shade(board, 0.5), 2.2);
  for (const x of wrecked ? [] : [0.1, 0.98, 1.84])
    box([x, x + 0.08], [0.18, 0.25], [0, h + 0.05], "#58616a");
  poly([at(0.14, 0.32, h), at(1.86, 0.32, h), at(1.86, 1.72, h), at(0.14, 1.72, h)], "#2c211a");
  // Rows of it, the far ones first.
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 9; i++) {
      const n = row * 9 + i;
      if (wrecked && n % 3) continue;
      const p = at(0.28 + i * 0.18, 1.58 - row * 0.36, h);
      const tall = row === 1 ? 30 : 16;
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.45 + (spin(n + k) - 0.5) * 0.4;
        const r = (tall * (0.7 + spin(n * 3 + k) * 0.5)) / (wrecked ? 2 : 1);
        line(
          [p, { x: p.x + Math.cos(a) * r * 0.7, y: p.y + Math.sin(a) * r }],
          LEAF[(n + k) % 4]!,
          4.4 - k * 0.4,
        );
      }
      if (row === 1 && !wrecked)
        for (const [dx, dy] of [
          [-3, -13],
          [4, -20],
        ] as const)
          oval({ x: p.x + dx, y: p.y + dy }, 3.3, 3.3, n % 4 ? "#d5432f" : "#e8a33a");
      if (row === 3 && n % 2) oval({ x: p.x, y: p.y - 6 }, 7, 6, "#86a95c");
    }
  if (wrecked) return void debris(kit, ["#7b6146", "#2c211a", "#47742f"], 9, 0.34);
  // A bar of grow light on two bent pipes.
  for (const x of [0.25, 1.75]) line([at(x, 1.1, h), at(x, 1.1, 1.4)], "#6c7678", 3.4);
  line([at(0.2, 1.1, 1.4), at(1.8, 1.1, 1.4)], "#2f3739", 7);
  line([at(0.25, 1.1, 1.36), at(1.75, 1.1, 1.36)], "#f3b6ea", 2.4);
  if (condition === "damaged")
    holes(kit, 0.24, [
      [0.5, 0.28],
      [1.2, 0.2],
      [1.5, 0.36],
    ]);
};

const graves: Painter = (kit, condition, lit) => {
  const { at, rotation } = kit;
  const { box, sheet, shadow, oval, fill, disc } = pens(kit);
  const stones = [
    { x: 0.1, y: 1.36, w: 0.52, h: 0.86, c: "#83867f" },
    { x: 0.8, y: 1.3, w: 0.46, h: 1.12, c: "#74786f" },
    { x: 1.42, y: 1.4, w: 0.5, h: 0.74, c: "#8e8d82" },
    { x: 0.42, y: 0.5, w: 0.5, h: 0.62, c: "#7b7f7a" },
    { x: 1.24, y: 0.42, w: 0.54, h: 0.92, c: "#6f7472" },
  ];
  if (condition === "wrecked") {
    if (!lit) debris(kit, ["#83867f", "#6f7472", "#5b6257"], 15, 0.36);
    return;
  }
  if (lit) {
    // A plastic candle, and a name still scrolling on one of them.
    for (const [x, y] of [
      [0.32, 0.3],
      [1.1, 1.1],
      [1.66, 1.2],
    ] as const) {
      const p = at(x, y, 0.12);
      glow(kit, p, 26, "255,150,60", 0.75);
      oval(p, 2.2, 3.6, "#fff0c0");
    }
    sheet(0.42, () => {
      fill(1.33, 0.5, 0.36, 0.05, "#7dffd0c0");
      fill(1.33, 0.4, 0.24, 0.04, "#7dffd090");
    });
    return;
  }
  const order = rotation === 90 ? [...stones].sort((a, b) => b.y - a.y || b.x - a.x) : stones;
  for (const s of order) {
    shadow(s.x + s.w / 2, s.y, 0.42, 0.42);
    box([s.x - 0.05, s.x + s.w + 0.05], [s.y - 0.05, s.y + 0.2], [0, 0.1], shade(s.c, 0.8));
    box([s.x, s.x + s.w], [s.y, s.y + 0.14], [0.1, s.h - 0.12], s.c);
    sheet(s.y, () => {
      disc(s.x + s.w / 2, s.h - s.w / 2, s.w / 2, s.c);
      fill(s.x, 0.1, s.w, s.h - s.w / 2 - 0.1, s.c);
      fill(s.x + 0.1, s.h * 0.62, s.w - 0.2, 0.035, shade(s.c, 0.5));
      fill(s.x + 0.14, s.h * 0.52, s.w - 0.28, 0.03, shade(s.c, 0.55));
      fill(s.x + s.w / 2 - 0.018, s.h * 0.7, 0.036, 0.16, shade(s.c, 0.5));
      fill(s.x + s.w / 2 - 0.06, s.h * 0.78, 0.12, 0.035, shade(s.c, 0.5));
      // Moss, from the bottom.
      for (let i = 0; i < 7; i++)
        fill(s.x + spin(i + s.x) * (s.w - 0.1), 0.1, 0.1, 0.06 + spin(i + 9) * 0.16, "#4c5b3866");
    });
  }
  sheet(0.42, () => fill(1.3, 0.38, 0.42, 0.2, "#101a19"));
  for (const [x, y] of [
    [0.32, 0.3],
    [1.1, 1.1],
    [1.66, 1.2],
  ] as const) {
    const p = at(x, y, 0);
    oval(p, 4.5, 3, "#7d2620");
    oval({ x: p.x, y: p.y - 5 }, 3.4, 4.4, "#d86a3c");
  }
  if (condition === "damaged")
    holes(kit, 0.42, [
      [1.4, 0.7],
      [1.62, 0.3],
    ]);
};

/* ------------------------------------------------------------------ camps */

const tent: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { poly, line, shadow, oval } = pens(kit);
  const cloth = "#b5653a",
    H = 1.42;
  if (condition === "wrecked") {
    if (lit) return;
    shadow(1, 1, 1, 0.45);
    poly(
      [at(0.1, 0.4, 0.03), at(1.2, 0.2, 0.1), at(1.9, 0.7, 0.03), at(1.6, 1.7, 0.12), at(0.3, 1.6)],
      shade(cloth, 0.7),
    );
    kit.ctx.save();
    kit.ctx.clip();
    canopy(kit.ctx, at(0.22, 1.68, 0.07), at(1.95, 1.7, 0.08), at(0.16, 0.24, 0.03));
    kit.ctx.restore();
    poly([at(0.4, 0.7, 0.05), at(1.3, 0.6, 0.2), at(1.4, 1.3, 0.1), at(0.6, 1.3)], cloth);
    line([at(0.3, 1.2, 0.06), at(1.5, 0.5, 0.24)], "#a9b0ae", 3);
    debris(kit, ["#4f7a86", "#b9ad92", "#6d5742"], 7, 0.24);
    return;
  }
  // Open at the front, ridge running back.
  const F = 0.22,
    B = 1.86;
  const [l, r, top] = [0.08, 1.92, 1];
  if (lit) {
    if (condition === "damaged") return;
    // Whoever is in has a lamp, and the whole thing glows with it.
    poly([at(l, F), at(r, F), at(top, F, H)], "rgba(255,170,84,.46)");
    poly(
      kit.rotation === 90
        ? [at(l, F), at(l, B), at(top, B, H), at(top, F, H)]
        : [at(r, F), at(r, B), at(top, B, H), at(top, F, H)],
      "rgba(255,136,60,.3)",
    );
    glow(kit, at(1, 0.6, 0.5), 74, "255,176,92", 0.55);
    return;
  }
  shadow(0.6, 1, 0.85, 0.42);
  shadow(1.4, 1, 0.85, 0.42);
  // Both slopes, whichever is further first.
  const left = [at(l, F), at(l, B), at(top, B, H), at(top, F, H)];
  const right = [at(r, F), at(r, B), at(top, B, H), at(top, F, H)];
  const [far, near] = kit.rotation === 90 ? [right, left] : [left, right];
  poly(far, shade(cloth, 1.2));
  poly([at(l + 0.1, F + 0.1), at(r - 0.1, F + 0.1), at(top, F + 0.1, H - 0.1)], "#24170f");
  // A bedroll and a pack, inside the door.
  poly(
    [at(0.62, 0.36, 0.02), at(1.5, 0.36, 0.02), at(1.4, 0.9, 0.08), at(0.7, 0.9, 0.08)],
    "#4b6b73",
  );
  oval(at(0.74, 0.5, 0.18), 12, 13, "#5d5a3a");
  poly(near, shade(cloth, 0.82));
  canopy(kit.ctx, near[3]!, near[2]!, near[0]!);
  for (const t of [0.33, 0.66]) {
    const [a, b, c, d] = near as [Point, Point, Point, Point];
    const mid = (p: Point, q: Point, k: number) => ({
      x: p.x + (q.x - p.x) * k,
      y: p.y + (q.y - p.y) * k,
    });
    line([mid(a, b, t), mid(d, c, t)], shade(cloth, 0.62), 2);
  }
  // The flaps, tied back.
  poly([at(l, F), at(0.62, F - 0.02), at(top, F, H)], cloth);
  poly([at(r, F), at(1.4, F - 0.02), at(top, F, H)], shade(cloth, 0.9));
  line([at(top, F, H), at(top, B, H)], "#e4c49a", 2.4);
  // Patched with a panel off something that used to be advertising.
  const [a, b, c, d] = near as [Point, Point, Point, Point];
  const on = (u: number, v: number) => ({
    x: a.x + (b.x - a.x) * u + (d.x - a.x) * v + (c.x - b.x - d.x + a.x) * u * v,
    y: a.y + (b.y - a.y) * u + (d.y - a.y) * v + (c.y - b.y - d.y + a.y) * u * v,
  });
  poly([on(0.42, 0.2), on(0.78, 0.2), on(0.78, 0.58), on(0.42, 0.58)], "#3f8a93");
  poly([on(0.42, 0.34), on(0.78, 0.34), on(0.78, 0.44), on(0.42, 0.44)], "#e0c04a");
  for (const [p, q] of [
    [at(top, F, H), at(1, 0.02)],
    [at(l, F), at(0, 0.05)],
    [at(r, F), at(2, 0.05)],
  ] as const)
    line([p, q], "#cfc8b4", 1.5);
  if (condition === "damaged") {
    poly([on(0.1, 0.5), on(0.3, 0.42), on(0.36, 0.8), on(0.2, 0.7)], "#1b100a");
    poly([on(0.55, 0.7), on(0.66, 0.66), on(0.62, 0.9)], "#1b100a");
  }
};

const VAN = "#4f6f72";
/** Half of a van somebody lives in: the cab end or the box end. */
const camper =
  (end: "cab" | "box"): Painter =>
  (kit, condition, lit) => {
    const { at, rotation } = kit;
    const { box, sheet, fill, disc, shadow, line, poly } = pens(kit);
    const F = 0.16,
      B = 1.84;
    if (condition === "wrecked") {
      if (lit) return;
      for (const x of [0.5, 1.5]) shadow(x, 1, 0.9, 0.5);
      box(end === "cab" ? [0.16, 2] : [0, 1.86], [F, B], [0.1, 0.42], "#3a3633");
      box([0.3, 1.7], [0.4, 1.6], [0.42, 0.5], "#231f1d");
      for (let i = 0; i < 6; i++)
        line(
          [
            at(0.2 + i * 0.3, 0.3 + spin(i) * 1.2, 0.42),
            at(0.4 + i * 0.28, 0.5 + spin(i + 4), 0.62),
          ],
          "#7a5a44",
          3,
        );
      debris(kit, ["#4a4542", "#6b4a35", "#3f5557"], 7, 0.26);
      return;
    }
    const broken = condition === "damaged";
    if (lit) {
      if (broken) return;
      sheet(F, () => {
        if (end === "box") {
          fill(0.36, 1.18, 0.62, 0.42, "#ffc87a90");
          fill(1.2, 0.5, 0.5, 1.3, "#ffb96650");
        } else fill(0.16, 0.62, 0.1, 0.12, "#ffe0a0");
        fill(0, 0.42, 2, 0.035, "#5fe6ffc0");
      });
      if (end === "box") glow(kit, at(0.68, F, 1.4), 54, "255,190,110", 0.5);
      return;
    }
    for (const x of [0.4, 1, 1.6]) shadow(x, 1, 0.86, 0.46);
    if (end === "cab") {
      // The nose is low and the screen leans back from it.
      const nose = 0.14;
      box([nose, 0.75], [F, B], [0.3, 1.06], VAN);
      box([0.75, 2], [F, B], [0.3, 1.1], VAN);
      const screen = [at(0.72, F, 1.06), at(1.12, F, 1.96), at(1.12, B, 1.96), at(0.72, B, 1.06)];
      if (rotation === 90) poly(screen, "#a7c6cd");
      poly([at(0.72, F, 1.06), at(2, F, 1.06), at(2, F, 1.96), at(1.12, F, 1.96)], VAN);
      poly(
        [at(1.12, F, 1.96), at(2, F, 1.96), at(2, B, 1.96), at(1.12, B, 1.96)],
        shade(VAN, 1.28),
      );
      sheet(F, () => {
        fill(1.18, 1.14, 0.62, 0.62, "#17262b");
        fill(1.2, 1.4, 0.58, 0.34, "#54777f");
        fill(1.1, 0.4, 0.02, 1.3, "#1f2d2f");
        fill(1.86, 0.4, 0.02, 1.4, "#1f2d2f");
        fill(1.72, 0.92, 0.1, 0.035, "#c8cfcb");
        fill(0.14, 0.3, 1.86, 0.1, "#2a3233");
        fill(0.16, 0.62, 0.1, 0.12, "#f0e4bd");
        fill(0, 0.42, 2, 0.02, "#a6dfe7");
      });
      if (rotation === 90) {
        line([at(nose, F, 0.62), at(nose, B, 0.62)], "#1b2425", 12);
        for (const y of [F + 0.2, B - 0.2])
          line([at(nose, y, 0.72), at(nose, y, 0.74)], "#f4e8c0", 9);
      }
      sheet(F - 0.01, () => {
        disc(0.62, 0.32, 0.32, "#12161a");
        disc(0.62, 0.32, 0.17, "#7d8685");
        disc(0.62, 0.32, 0.05, "#23292a");
      });
    } else {
      box([0, 1.92], [F, B], [0.3, 1.96], VAN);
      sheet(F, () => {
        // A painted side: a sunset band, for somebody who has not seen one lately.
        fill(0, 0.86, 1.92, 0.12, "#c9763d");
        fill(0, 0.98, 1.92, 0.08, "#d9a14a");
        fill(0, 0.3, 1.92, 0.1, "#2a3233");
        fill(0.3, 1.12, 0.74, 0.54, "#20292b");
        fill(0.36, 1.18, 0.62, 0.42, "#e2b777");
        fill(0.36, 1.18, 0.2, 0.42, "#a5563f");
        fill(0.66, 1.18, 0.02, 0.42, "#20292b");
        fill(1.16, 0.44, 0.58, 1.42, "#233032");
        fill(1.2, 0.5, 0.5, 1.3, shade(VAN, 1.12));
        fill(1.26, 1.28, 0.38, 0.38, "#30474d");
        fill(1.24, 1.0, 0.09, 0.035, "#d6dcd8");
        fill(0, 0.42, 1.92, 0.02, "#a6dfe7");
      });
      sheet(F - 0.01, () => {
        disc(0.6, 0.32, 0.32, "#12161a");
        disc(0.6, 0.32, 0.17, "#7d8685");
        disc(0.6, 0.32, 0.05, "#23292a");
      });
      // An awning on two poles, and everything they own on the roof.
      line([at(0.24, F - 0.14, 1.8), at(0.24, 0.02, 1.58)], "#a7afac", 2.4);
    }
    // The roof: a rack, a solar sheet, cans and a roll of bedding.
    const z = 1.98;
    if (end === "box") {
      box([0.12, 1.1], [0.4, 1.6], [z, z + 0.06], "#24344a");
      for (let i = 1; i < 4; i++)
        line(
          [at(0.12 + i * 0.245, 0.4, z + 0.07), at(0.12 + i * 0.245, 1.6, z + 0.07)],
          "#5e7796",
          1.4,
        );
      box([1.26, 1.66], [0.5, 0.9], [z, z + 0.34], "#a04a32");
      box([1.26, 1.66], [1.0, 1.5], [z, z + 0.24], "#6a7446");
    } else {
      box([1.3, 1.9], [0.44, 1.5], [z, z + 0.2], "#7b6a4b");
      line([at(1.5, 0.44, z + 0.02), at(1.5, 0.44, z + 0.2)], "#2b2418", 3);
      line([at(1.22, 1.6, z), at(1.22, 1.6, z + 0.9)], "#c4cbc8", 1.8);
    }
    vanTrim(kit, end, broken);
    if (broken)
      holes(kit, F, [
        [0.5, 0.74],
        [0.9, 0.62],
        [1.4, 0.8],
        [1.66, 1.3],
      ]);
  };

const campfire: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { oval, shadow, line } = pens(kit);
  const p = at(1, 1, 0.06);
  if (condition === "wrecked") {
    for (let i = 0; i < 26; i++) {
      const q = at(0.2 + spin(i) * 1.6, 0.2 + spin(i + 50) * 1.6, 0.02);
      oval(q, 3.6, 2.2, lit ? "rgba(255,122,40,.7)" : i % 3 ? "#262120" : "#c4531d");
    }
    if (!lit) debris(kit, ["#6d6c66", "#5b4330"], 8, 0.26);
    return;
  }
  if (!lit) {
    oval(p, 74, 42, "rgba(12,10,9,.6)");
    // Three logs round it, far one first.
    const log = (a: Point, b: Point) => {
      line(
        [
          { x: a.x, y: a.y + 4 },
          { x: b.x, y: b.y + 4 },
        ],
        "#2b2018",
        21,
      );
      line([a, b], "#6b5038", 17);
      line(
        [
          { x: a.x, y: a.y - 4 },
          { x: b.x, y: b.y - 4 },
        ],
        "#8d6d4c",
        5,
      );
      for (const e of [a, b]) oval(e, 6.6, 8, "#b89366");
    };
    shadow(1, 1.7, 0.6, 0.4);
    shadow(0.3, 1, 0.4, 0.4);
    log(at(0.4, 1.74, 0.15), at(1.6, 1.8, 0.15));
    log(at(0.24, 1.42, 0.15), at(0.2, 0.42, 0.15));
    for (let i = 0; i < 12; i++) {
      const a = Math.PI + (i / 11) * Math.PI;
      oval(
        { x: p.x + Math.cos(a) * 43, y: p.y + Math.sin(a) * 24 },
        9,
        7,
        i % 2 ? "#7c7d77" : "#62645f",
      );
    }
    oval(p, 38, 20, "#1a1311");
    for (const [dx, dy, ex, ey] of [
      [-24, 6, 14, -12],
      [22, 8, -14, -10],
      [-4, 12, 4, -18],
    ] as const)
      line(
        [
          { x: p.x + dx, y: p.y + dy },
          { x: p.x + ex, y: p.y + ey },
        ],
        "#3a271b",
        8,
      );
    oval(p, 20, 10, "#c8430f");
  } else {
    oval(p, 34, 18, "rgba(255,110,30,.75)");
    glow(kit, { x: p.x, y: p.y - 26 }, 110, "255,132,48", 0.62);
  }
  flames(kit, { x: p.x, y: p.y + 4 }, 1.5, lit);
  if (lit) return;
  for (let i = 0; i < 12; i++) {
    const a = (i / 11) * Math.PI;
    oval(
      { x: p.x + Math.cos(a) * 43, y: p.y + Math.sin(a) * 24 },
      9,
      7,
      i % 2 ? "#84857e" : "#696b66",
    );
    oval({ x: p.x + Math.cos(a) * 43 - 2, y: p.y + Math.sin(a) * 24 - 3 }, 4, 2.4, "#a4a59b");
  }
  // Somebody's pan, kept by.
  oval(at(1.7, 0.4, 0.04), 12, 7, "#23282a");
  oval(at(1.7, 0.4, 0.07), 9.5, 5, "#4c5455");
  if (condition === "damaged")
    for (let i = 0; i < 6; i++) oval(at(0.3 + i * 0.25, 0.25, 0.02), 4, 2.4, "#1b1615");
};

/** Bolted hoops and a sight glass. Wet streaks follow the cylinder rather
 * than running over the top. The crash state keeps the old collapsed shell. */
function tankHardware(kit: OutdoorKit) {
  const { ctx, at } = kit;
  const { line, oval, poly } = pens(kit);
  const head = at(1.01, 1, 2.32);
  const rx = ROUND.x * 0.7,
    ry = ROUND.y * 0.7;
  const side = (angle: number, z: number) => {
    const p = at(1.01, 1, z);
    return { x: p.x + rx * Math.cos(angle), y: p.y + ry * Math.sin(angle) };
  };
  for (let i = 0; i < 92; i++) {
    const a = spin(i + 63) * Math.PI;
    const from = i % 3 ? 2.31 : 1.58;
    line(
      [side(a, from), side(a, from - spin(i + 102) * 0.59)],
      i % 4 ? "#182e4232" : "#d6fcff29",
      0.5 + spin(i + 88) * 1.9,
    );
  }
  for (const z of [0.965, 1.22, 1.62, 2.02, 2.32]) {
    const band = Array.from({ length: 27 }, (_, i) => side((i * Math.PI) / 26, z));
    line(band, "#101c26bd", 5.2);
    line(band, "#879e9e", 2.3);
    line(band.slice(11, 23), "#dfdfce", 0.9);
    for (let j = 1; j < 26; j += 4) oval(band[j]!, 1.56, 1.55, "#1b3040");
  }
  // Worn lid, rolled seam and the painted warning under the hatch.
  for (const [r, tint, w] of [
    [0.94, "#234250", 1.8],
    [0.91, "#b4d9d1", 1],
    [0.59, "#293c4d", 2],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(head.x, head.y, rx * r, ry * r, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = tint;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const p = (t: number, r: number) => ({
      x: head.x + rx * r * Math.cos(t),
      y: head.y + ry * r * Math.sin(t),
    });
    oval(p(a, 0.855), 1.65, 1.2, "#2c4551");
    poly(
      [p(a, 0.59), p(a + 0.13, 0.59), p(a + 0.22, 0.72), p(a + 0.09, 0.72)],
      i % 2 ? "#183244" : "#f0a34c",
    );
  }
  const gauge = side(1, 1.63);
  const { x, y } = gauge;
  const down = (dx: number, start: number, stop: number, color: string, width: number) =>
    line(
      [
        { x: x + dx, y: y + start },
        { x: x + dx, y: y + stop },
      ],
      color,
      width,
    );
  down(0, -38, 39, "#111927", 11);
  down(-1, -38, 39, "#758488", 8);
  down(-1, -34, 34, "#172532", 5);
  down(-1, -6, 33, "#90e5d9", 2.7);
  for (let i = -4; i <= 4; i++)
    line(
      [
        { x: x + 4, y: y + 7 * i },
        { x: x + 8, y: y + 7 * i + 1 },
      ],
      "#d3d7c3",
      1.2,
    );
  // A worn white drop stencilled on the curved side.
  const u = side(1.81, 1.83);
  oval(u, 9, 8, "#b8dcd7");
  poly(
    [
      { x: u.x - 8, y: u.y - 4 },
      { x: u.x + 2, y: u.y - 17 },
      { x: u.x + 8, y: u.y - 4 },
    ],
    "#b8dcd7",
  );
  oval({ x: u.x - 4, y: u.y }, 2.3, 3.6, "#418394");
}

const waterTank: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { box, shadow, line, oval, poly } = pens(kit);
  if (lit) return;
  if (condition === "wrecked") {
    oval(at(1, 0.95), 98, 54, "rgba(74,110,128,.42)");
    round(kit, [0.9, 1.05], [0, 0.18], [0.66, 0.6], "#3f6d7c", "#17262c");
    debris(kit, ["#5b6462", "#3f6d7c"], 8, 0.4);
    return;
  }
  shadow(1, 1, 0.98, 0.5);
  const leg = "#6b5a49";
  for (const [x, y] of [
    [0.3, 1.66],
    [1.66, 1.66],
  ] as const)
    box([x, x + 0.09], [y, y + 0.09], [0, 0.82], leg);
  line([at(0.34, 1.7, 0.1), at(1.7, 1.7, 0.75)], shade(leg, 0.7), 4);
  // The plate they stand the pump and the spare cans behind.
  poly([at(0.3, 1.0), at(1.7, 1.0), at(1.7, 1.0, 0.74), at(0.3, 1.0, 0.74)], "#4a524f");
  for (const [x, y] of [
    [0.3, 0.3],
    [1.66, 0.3],
  ] as const)
    box([x, x + 0.09], [y, y + 0.09], [0, 0.82], leg);
  line([at(0.34, 0.3, 0.75), at(1.7, 0.3, 0.1)], shade(leg, 0.9), 4);
  box([0.22, 1.82], [0.22, 1.8], [0.82, 0.92], shade(leg, 1.2));
  // The frame has been shored up twice.
  for (let i = 1; i < 9; i++) {
    const y = 0.22 + i * 0.175;
    line([at(0.22, y, 0.92), at(1.82, y, 0.92)], "#211a1b82", 1.25);
  }
  for (const x of [0.31, 1.69]) {
    for (const y of [0.31, 1.72]) oval(at(x, y, 0.92), 3.5, 2.5, "#423627");
    box([x - 0.055, x + 0.11], [0.26, 0.44], [0, 0.09], "#504e50");
  }
  const edge = kit.rotation === 90 ? 0.3 : 1.75;
  for (const [from, to] of [
    [0.34, 1.68],
    [1.68, 0.34],
  ] as const) {
    const bar = [at(edge, from, 0.14), at(edge, to, 0.76)];
    line(bar, "#323438", 5);
    line(bar, "#959183", 1.5);
  }
  oval(at(1.01, 1, 0.92), 67, 39, "#130f19a6");
  const c = "#3f7687";
  round(kit, [1.01, 1.0], [0.92, 2.32], [0.7, 0.7], c, shade(c, 1.35));
  for (const z of [1.2, 1.6, 2.0]) {
    round(kit, [1.01, 1.0], [z, z + 0.05], [0.715, 0.715], shade(c, 1.16), "#00000000");
  }
  tankHardware(kit);
  round(kit, [1.01, 1.0], [2.32, 2.46], [0.24, 0.2], "#2a3f47", "#657578");
  const lid = at(1.01, 1, 2.46);
  oval(lid, 14, 8, "#182839");
  oval(lid, 12, 6, "#3d525b");
  line(
    [at(0.91, 1, 2.46), at(0.91, 1, 2.51), at(1.12, 1, 2.51), at(1.12, 1, 2.46)],
    "#bdcbc6",
    2.9,
  );
  const tap = at(1.01, 0.3, 0.98);
  line([tap, { x: tap.x, y: tap.y + 44 }], "#9aa39f", 4.5);
  oval({ x: tap.x, y: tap.y + 46 }, 5, 3.4, "#c04a32");
  box([0.84, 1.2], [0.06, 0.36], [0, 0.34], "#c9a23f");
  box([0.89, 1.12], [0.17, 0.22], [0.34, 0.39], "#76654c");
  oval(at(1.12, 0.15, 0.35), 4, 2.3, "#992a27");
  pens(kit).sheet(0.06, () => waybill(kit.ctx, 0.88, 0.09, 0.255, true));
  // Pressure gauge seated in a brass collar, beside the vertical filler.
  const dial = at(1.01, 0.3, 1.54);
  oval(dial, 9, 10, "#121a23");
  oval(dial, 7.5, 8, "#d4a257");
  oval(dial, 6.2, 6.5, "#e5debf");
  line([dial, { x: dial.x + 3, y: dial.y - 4 }], "#9a2728", 1.5);
  if (condition === "damaged")
    for (const [dx, dz] of [
      [-22, 1.3],
      [14, 1.7],
    ] as const) {
      const p = at(1.01, 0.32, dz);
      oval({ x: p.x + dx, y: p.y + 8 }, 3.4, 3.4, "#0c1012");
      line(
        [
          { x: p.x + dx, y: p.y + 8 },
          { x: p.x + dx - 6, y: p.y + 40 },
          { x: p.x + dx - 8, y: p.y + 92 },
        ],
        "rgba(176,218,232,.7)",
        3,
      );
    }
};

/* ------------------------------------------------------------------ markets */

const STALL = {
  tech: { tarp: "#27646e", trim: "#58e0ee", counter: "#3b444c", light: "120,224,255" },
  greens: { tarp: "#a35a2c", trim: "#ffc766", counter: "#6e5338", light: "255,198,110" },
  cloth: { tarp: "#7d2f55", trim: "#ff77b8", counter: "#4d3f4a", light: "255,150,190" },
} as const;
const stall =
  (sells: keyof typeof STALL): Painter =>
  (kit, condition, lit) => {
    const { at, rotation } = kit;
    const { box, sheet, fill, disc, shadow, line, poly, oval } = pens(kit);
    const s = STALL[sells];
    if (condition === "wrecked") {
      if (lit) return;
      debris(kit, [s.counter, shade(s.tarp, 0.8), "#8a7a5e", s.trim], 18, 0.32);
      poly(
        [at(0.2, 1.2, 0.1), at(1.5, 1.0, 0.22), at(1.8, 1.7, 0.08), at(0.4, 1.8)],
        shade(s.tarp, 0.75),
      );
      kit.ctx.save();
      kit.ctx.clip();
      canopy(kit.ctx, at(0.4, 1.8), at(1.82, 1.7, 0.08), at(0.2, 1.16, 0.12), sells);
      kit.ctx.restore();
      line([at(0.2, 1.18, 0.11), at(1.51, 1.02, 0.23), at(1.78, 1.72, 0.08)], "#7b8387", 2);
      return;
    }
    const broken = condition === "damaged";
    const F = 0.42,
      B = 1.8,
      top = 0.92;
    // The bulbs along the front pole.
    const bulbs = [0.2, 0.6, 1, 1.4, 1.8].map((x) => at(x, 0.2, 2.06));
    if (lit) {
      for (const [i, p] of bulbs.entries()) {
        if (broken && i % 2) continue;
        glow(kit, p, 30, s.light, 0.7);
        oval(p, 3.4, 3.8, "#fffbe8");
      }
      poly(
        [at(0.06, 0.1, 2.12), at(1.94, 0.1, 2.12), at(1.94, B, 2.36), at(0.06, B, 2.36)],
        `rgba(${s.light},.13)`,
      );
      if (!broken) glow(kit, at(1, 0.9, 1.15), 78, s.light, 0.4);
      if (sells === "tech")
        sheet(1.6, () => {
          for (const [x, c] of [
            [0.2, "#59e3ff"],
            [0.74, "#ff5fb0"],
            [1.3, "#8dff9d"],
          ] as const)
            fill(x, 1.34, 0.4, 0.28, `${c}a8`);
        });
      return;
    }
    for (const x of [0.4, 1, 1.6]) shadow(x, 1.1, 0.72, 0.44);
    // Back poles, then the back sheet, so the goods stand in front of something.
    for (const x of [0.08, 1.86]) line([at(x, B, 0), at(x, B, 2.44)], "#747d7b", 3.6);
    sheet(B - 0.02, () => fill(0.08, 0.5, 1.8, 1.7, shade(s.tarp, 0.42)));
    if (sells === "tech")
      sheet(1.6, () => {
        for (const [x, c] of [
          [0.2, "#7ccfe0"],
          [0.74, "#c9709b"],
          [1.3, "#8cc79a"],
        ] as const) {
          fill(x - 0.04, 1.3, 0.48, 0.36, "#12181c");
          fill(x, 1.34, 0.4, 0.28, broken ? "#273036" : c);
          fill(x + 0.05, 1.4, 0.2, 0.03, "#ffffffa0");
          fill(x + 0.05, 1.48, 0.28, 0.03, "#ffffff70");
        }
      });
    if (sells === "cloth")
      sheet(1.55, () => {
        for (let i = 0; i < 7; i++) {
          const c = ["#c2506f", "#4f8a94", "#d2a24a", "#6b5a9c", "#8b9a56", "#c96a3c", "#d8d2c0"][
            i
          ]!;
          fill(0.16 + i * 0.25, 1.06, 0.2, 0.96, c);
          fill(0.16 + i * 0.25, 1.06, 0.05, 0.96, shade(c, 1.25));
          fill(0.31 + i * 0.25, 1.06, 0.05, 0.96, shade(c, 0.66));
        }
      });
    box([0.06, 1.94], [F, 1.34], [0, top], s.counter);
    sheet(F, () => {
      for (let i = 0; i < 4; i++)
        fill(0.1 + i * 0.46, 0.08, 0.42, top - 0.2, shade(s.counter, 1.18));
      fill(0.06, top - 0.09, 1.88, 0.07, s.trim);
      if (sells === "greens")
        for (let i = 0; i < 4; i++) fill(0.1 + i * 0.46, 0.34, 0.42, 0.025, "#2d2115");
      else {
        disc(0.5, 0.44, 0.17, shade(s.tarp, 1.2));
        fill(0.86, 0.28, 0.9, 0.34, shade(s.tarp, 0.9));
        for (let i = 0; i < 4; i++) fill(0.94 + i * 0.2, 0.36, 0.13, 0.18, s.trim);
      }
    });
    // Rubber kick plate, steel drawer pulls and a power bank slung on
    // the side. The daisy chain drops under the edge of the counter.
    sheet(F, () => {
      fill(0.075, 0.02, 1.85, 0.055, "#131522");
      fill(0.08, 0.72, 1.84, 0.055, "#100d1fa8");
      fill(0.08, 0.785, 1.84, 0.018, "#e2d3bf9c");
      for (let i = 0; i < 4; i++) {
        const x = 0.09 + i * 0.46;
        fill(x + 0.12, 0.62, 0.19, 0.056, "#111727");
        fill(x + 0.14, 0.65, 0.15, 0.022, "#c1bcb0");
        fill(x, 0.077, 0.41, 0.02, "#ffe6c548");
        if (i === 2 && sells === "greens") waybill(kit.ctx, x + 0.05, 0.13, 0.27, false);
      }
      if (sells !== "greens") {
        disc(0.5, 0.44, 0.13, "#172238");
        for (let j = -1; j <= 1; j++) fill(0.42, 0.426 + j * 0.05, 0.16, 0.02, s.trim);
        for (let j = 0; j < 4; j++)
          fill(0.9 + 0.2 * j, 0.23, 0.11, 0.02, j === 0 ? s.trim : "#bababc");
      }
    });
    const side = rotation === 90 ? 0.06 : 1.94;
    const cord = [
      at(side, 1.27, 0.84),
      at(side, 1.12, 0.51),
      at(side, 0.82, 0.25),
      at(side, 0.56, 0.34),
      at(side, 0.51, 0.82),
    ];
    line(cord, "#111322", 4.5);
    line(cord, s.trim + "a4", 1);
    box([side - 0.038, side + 0.038], [0.81, 1.18], [0.37, 0.78], "#252b36");
    const panel = rotation === 90 ? side - 0.038 : side + 0.038;
    for (let j = 0; j < 5; j++) {
      const z = 0.45 + j * 0.059;
      line(
        [at(panel, 0.86, z), at(panel, 1.14, z)],
        j === 4 ? s.trim : "#838780",
        j === 4 ? 2.3 : 1,
      );
    }
    line([at(0.07, F, top), at(1.93, F, top)], "#dacabc", 2.5);
    if (sells === "greens") {
      // Crates tipped up to show: greens, roots, something red and something grown in a vat.
      for (const [i, c] of (["#6f9a45", "#c8503a", "#d99c3e", "#a7c06a"] as const).entries()) {
        const x = 0.1 + i * 0.46;
        box([x, x + 0.42], [0.5, 1.2], [top, top + 0.12], "#8b6b45");
        for (let k = 0; k < 16; k++) {
          const p = at(x + 0.05 + spin(k + i * 9) * 0.32, 0.56 + (k / 16) * 0.58, top + 0.14);
          oval(p, 6, 5, shade(c, 0.72 + spin(k + 4) * 0.6));
          oval({ x: p.x - 1.6, y: p.y - 1.8 }, 2, 1.6, "#ffffff55");
        }
      }
      line([at(0.4, 1.3, 1.9), at(0.4, 1.3, 1.5)], "#5b6462", 1.4);
      line([at(1.5, 1.3, 1.9), at(1.5, 1.3, 1.4)], "#5b6462", 1.4);
      for (const x of [0.4, 1.5]) oval(at(x, 1.3, 1.42), 10, 15, "#8d4a34");
    } else if (sells === "tech") {
      for (let i = 0; i < 13; i++) {
        const x = 0.14 + ((i * 7) % 13) * 0.13,
          y = 0.52 + (i % 4) * 0.2;
        const c = (["#c9cfcc", "#2b3236", "#d8803a", "#4aa3b2", "#8d9894"] as const)[i % 5]!;
        box(
          [x, x + 0.1 + spin(i) * 0.12],
          [y, y + 0.12],
          [top, top + 0.05 + spin(i + 5) * 0.12],
          c,
        );
      }
      // A hand, palm up, waiting for somebody to need it.
      line([at(1.5, 0.6, top + 0.05), at(1.72, 0.86, top + 0.07)], "#c4cac9", 8);
      line([at(1.72, 0.86, top + 0.07), at(1.84, 0.9, top + 0.1)], "#8d9596", 5);
    } else
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 3; k++) {
          const c = ["#4f8a94", "#c2506f", "#d2a24a", "#6b5a9c", "#c9c2ae"][(i + k * 2) % 5]!;
          box(
            [0.14 + i * 0.45, 0.5 + i * 0.45],
            [0.54, 1.1],
            [top + k * 0.07, top + 0.06 + k * 0.07],
            c,
          );
        }
    // The front poles and the sheet over all of it.
    const tarp = (x0: number, x1: number, c: string) =>
      poly([at(x0, 0.1, 2.12), at(x1, 0.1, 2.12), at(x1, B, 2.36), at(x0, B, 2.36)], c);
    for (const x of [0.08, 1.86]) line([at(x, 0.22, 0), at(x, 0.22, 2.12)], "#8a9391", 3.6);
    tarp(0, 2, s.tarp);
    for (let i = 0; i < 4; i++)
      tarp(i * 0.5, i * 0.5 + 0.25, shade(s.tarp, sells === "greens" ? 1.5 : 1.24));
    canopy(kit.ctx, at(0, B, 2.36), at(2, B, 2.36), at(0, 0.1, 2.12), sells);
    if (rotation === 90) line([at(0, 0.1, 2.12), at(0, B, 2.36)], shade(s.tarp, 0.6), 4);
    // Its skirt, scalloped.
    for (let i = 0; i < 8; i++)
      poly(
        [
          at(i * 0.25, 0.1, 2.12),
          at(i * 0.25 + 0.25, 0.1, 2.12),
          at(i * 0.25 + 0.25, 0.1, 1.98),
          at(i * 0.25 + 0.125, 0.1, 1.92),
          at(i * 0.25, 0.1, 1.98),
        ],
        i % 2 ? shade(s.tarp, 0.7) : shade(s.tarp, 1.1),
      );
    line([bulbs[0]!, bulbs[4]!], "#1b2022", 1.6);
    for (const p of bulbs) oval(p, 3.2, 3.8, "#ffefc6");
    if (broken) {
      poly([at(0.9, 0.5, 2.2), at(1.4, 0.4, 2.18), at(1.25, 1.1, 2.32), at(1, 1, 2.3)], "#0e1214");
      holes(kit, F, [
        [0.4, 0.5],
        [1.1, 0.68],
        [1.5, 0.3],
      ]);
    }
  };

/* ------------------------------------------------------------------ docks and yards */

/** What a container can have been painted, by whoever shipped things in it. */
export const CONTAINER_PAINTS = {
  teal: "#2f6a70",
  rust: "#8a3f2e",
  sand: "#9c7236",
  navy: "#36507c",
  grey: "#6d7472",
} as const;
export type ContainerPaint = keyof typeof CONTAINER_PAINTS;
export const isContainer = (kind: PropKind) => kind.startsWith("container-");
/** One paint for the whole of each container, and as many different ones in a yard as there
 * are. The same yard is always painted the same. */
export function containerPaints(
  props: readonly { art: PropKind; clusterId?: string }[],
): Map<string, ContainerPaint> {
  const paints = Object.keys(CONTAINER_PAINTS) as ContainerPaint[];
  const ids = [...new Set(props.flatMap((p) => (isContainer(p.art) && p.clusterId) || []))].sort();
  return new Map(ids.map((id, i) => [id, paints[(i * 2) % paints.length]!]));
}
/** A two-metre length of shipping container; the last one has the doors on it. */
const container =
  (part: "a" | "b" | "c"): Painter =>
  (kit, condition, lit, paint = "teal") => {
    const freight = kit.freight;
    const orange = paint === "rust" || paint === "sand";
    const BOX_COLOR = freight ? (orange ? "#ab4a22" : "#264567") : CONTAINER_PAINTS[paint];
    const { at, rotation, ctx } = kit;
    const { box, sheet, fill, shadow, line, poly, flat } = pens(kit);
    if (lit) return;
    const F = 0.03,
      B = 1.98,
      H = 2.28;
    const [x0, x1] = [part === "a" ? 0.03 : 0, part === "c" ? 1.97 : 2];
    if (condition === "wrecked") {
      for (const x of [0.5, 1.5]) shadow(x, 1, 0.95, 0.5);
      box([x0, x1], [F, B], [0, 0.2], shade(BOX_COLOR, 0.55));
      for (let i = 0; i < 5; i++)
        poly(
          [
            at(0.1 + i * 0.36, 0.2 + spin(i) * 1.2, 0.2),
            at(0.5 + i * 0.32, 0.1 + spin(i) * 1.2, 0.34),
            at(0.6 + i * 0.3, 0.5 + spin(i) * 1.2, 0.28),
          ],
          i % 2 ? BOX_COLOR : "#6d4128",
        );
      return;
    }
    for (const x of [0.4, 1, 1.6]) shadow(x, 1, 0.94, 0.46);
    box([x0, x1], [F, B], [0.08, H], BOX_COLOR);
    box([x0, x1], [F, F + 0.06], [0.02, 0.18], shade(BOX_COLOR, 0.7));
    const third = part === "a" ? 0 : part === "b" ? 1 : 2;
    if (freight) {
      flat(H, () => {
        ctx.globalAlpha *= 0.68;
        freightFace(ctx, freight, orange, x0, F, x1 - x0, B - F, third);
      });
    }
    // Folded steel, all along the side and over the top.
    sheet(F, () => {
      if (freight) return freightFace(ctx, freight, orange, x0, 0.04, x1 - x0, H - 0.04, third);
      for (let x = x0; x < x1 - 0.1; x += 0.2) {
        fill(x, 0.2, 0.08, H - 0.34, "#ffffff1c");
        fill(x + 0.1, 0.2, 0.07, H - 0.34, "#00000040");
      }
      fill(x0, H - 0.12, x1 - x0, 0.12, shade(BOX_COLOR, 1.15));
      fill(x0, 0.08, x1 - x0, 0.12, shade(BOX_COLOR, 0.8));
      if (part === "a") fill(x0, 0.08, 0.1, H - 0.08, shade(BOX_COLOR, 1.1));
      // What shipped in it, as shapes, and what has been sprayed on since.
      if (part === "b") {
        fill(0.1, 1.42, 1.3, 0.34, "#d8d6c8b8");
        fill(0.16, 1.48, 0.3, 0.22, BOX_COLOR);
        fill(0.54, 1.48, 0.16, 0.22, BOX_COLOR);
        fill(0.8, 1.48, 0.42, 0.22, BOX_COLOR);
      }
      ctx.lineCap = ctx.lineJoin = "round";
      const spray = (color: string, w: number, points: readonly Span[]) => {
        ctx.beginPath();
        points.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.stroke();
      };
      // Somebody has been round some of them with a can.
      if (part === "a" && (paint === "teal" || paint === "grey"))
        for (const [c, w] of [
          ["#1a1420", 0.16],
          [paint === "teal" ? "#ff5fa8" : "#7ae0c8", 0.09],
        ] as const)
          spray(c, w, [
            [0.4, 0.5],
            [0.7, 1.24],
            [0.95, 0.6],
            [1.24, 1.3],
            [1.5, 0.56],
            [1.86, 1.1],
          ]);
      // Rust, from every seam downward.
      for (let i = 0; i < 9; i++)
        fill(
          x0 + spin(i + (part === "a" ? 1 : 5)) * 1.8,
          0.12,
          0.05,
          0.2 + spin(i + 9) * 0.7,
          "#6b3b2055",
        );
      if (part === "c") {
        fill(1.8, 0.08, 0.17, H - 0.08, shade(BOX_COLOR, 1.1));
      }
    });
    // Mark only one third of the side so a broken section cannot
    // leave a company crest sticking out into thin air.
    sheet(F, () => {
      if (part === "a") {
        waybill(ctx, 0.31, 0.453, 0.436, orange);
        fill(0.26, 0.253, 0.61, 0.061, "#e8c059ac");
      }
      if (part === "b" && freight) {
        if (paint === "teal" || paint === "sand" || paint === "navy")
          stencil(ctx, 0.238, 0.874, 1.24, orange);
        else if (paint === "rust") {
          // A set of chalk slashes on an unmarked return.
          for (let i = 0; i < 5; i++) fill(0.315 + i * 0.169, 1.392, 0.098, 0.285, "#e3d2b778");
          fill(0.307, 1.276, 0.805, 0.037, "#cebca2a0");
        }
      }
      if (part === "c") {
        fill(1.11, 1.046, 0.58, 0.54, "#0d141fbb");
        for (let i = 0; i < 5; i++)
          fill(
            1.17,
            1.143 + 0.081 * i,
            0.37 + 0.05 * Math.cos(i),
            0.042,
            i === 4 ? "#e4c052" : "#ebf1e8aa",
          );
      }
      if (freight)
        for (let i = 0; i < 9; i++) {
          const x = 0.11 + spin(i + third * 9) * 1.75;
          fill(x, 0.21, 0.013, 0.15 + spin(i + 4) * 0.34, "#070f214f");
        }
    });
    const end = rotation === 90 ? x0 : x1;
    if ((part === "c") === (rotation === 0) && part !== "b") {
      // Local coordinates of the end wall. Reverse the texture on the
      // other end so a shipping seal is always readable from the quay.
      const origin = at(end, rotation ? B : F, 0),
        right = at(end, rotation ? F : B, 0),
        up = at(end, rotation ? B : F, 1);
      ctx.save();
      ctx.transform(
        (right.x - origin.x) / (B - F),
        (right.y - origin.y) / (B - F),
        0,
        up.y - origin.y,
        origin.x,
        origin.y,
      );
      cargoDoors(ctx, B - F, H, BOX_COLOR, orange);
      ctx.restore();
    }
    for (let y = 0.2; y < 1.9; y += 0.2)
      line([at(x0, y, H), at(x1, y, H)], (y * 10) & 1 ? "#ffffff22" : "#00000038", 2.4);
    flat(H, () => {
      for (const y of [0.055, 1.88]) {
        fill(x0, y, x1 - x0, 0.058, "#0f1b28a6");
        fill(x0, y + 0.052, x1 - x0, 0.018, "#eeeecc9d");
        if (part === "b") continue;
        const x = part === "a" ? 0.054 : 1.727;
        fill(x, y - 0.021, 0.184, 0.112, "#0b0e1a");
        fill(x + 0.026, y + 0.002, 0.121, 0.067, "#9a9885");
      }
      if (part === "a") {
        for (let i = 0; i < 4; i++)
          fill(0.262 + 0.119 * i, 0.39, 0.055, 1.14, i % 2 === 0 ? "#ffdc86bd" : "#1616269c");
      } else if (part === "c") waybill(ctx, 0.905, 0.742, 0.634, orange);
    });
    if (condition === "damaged")
      holes(
        kit,
        F,
        [
          [0.5, 1.0],
          [0.74, 1.5],
          [1.3, 0.8],
          [1.6, 1.34],
        ],
        4,
      );
  };

const scrap: Painter = (kit, condition, lit) => {
  if (lit) return;
  const { at } = kit;
  const { poly, shadow, line, oval, box } = pens(kit);
  if (condition === "wrecked")
    return debris(kit, ["#5a4a3e", "#4b5559", "#7a4a2f", "#3b3f41"], 20, 0.4);
  shadow(1, 1, 1.02, 0.55);
  const colors = ["#7a4a2f", "#4f6468", "#8a8375", "#5c3b34", "#3f4a3c", "#a06a35"];
  // A car body underneath, and then whatever would stay on top of it.
  box([0.1, 1.86], [0.44, 1.7], [0.04, 0.6], "#5d4a40");
  poly([at(0.4, 0.44, 0.6), at(1.5, 0.44, 0.6), at(1.3, 0.62, 1.0), at(0.6, 0.62, 1.0)], "#1d2326");
  poly([at(0.6, 0.62, 1.0), at(1.3, 0.62, 1.0), at(1.3, 1.5, 1.02), at(0.6, 1.5, 1.02)], "#6b564a");
  for (let i = 0; i < 24; i++) {
    const up = i / 24;
    const x = 0.12 + spin(i + 2) * (1.5 - up * 0.7) + up * 0.3,
      y = 1.62 - spin(i + 33) * (1.1 - up * 0.5),
      z = 0.2 + up * 1.05;
    const w = 0.24 + spin(i + 51) * 0.4,
      lean = (spin(i + 71) - 0.4) * 0.42;
    const c = colors[i % colors.length]!;
    poly(
      [
        at(x, y, z),
        at(x + w, y, z + lean),
        at(x + w * 0.9, y + 0.2, z + lean + 0.22),
        at(x, y + 0.24, z + 0.2),
      ],
      shade(c, 0.7 + spin(i) * 0.7),
    );
    line([at(x, y, z), at(x + w, y, z + lean)], "#0f1213", 1.4);
  }
  for (const [x, y, z] of [
    [0.36, 0.34, 0.24],
    [1.52, 0.3, 0.22],
    [1.14, 0.7, 1.24],
  ] as const) {
    const p = at(x, y, z);
    oval(p, 19, 17, "#111517");
    oval(p, 10, 9, "#4d5554");
    oval(p, 4, 3.6, "#15191a");
  }
  line([at(0.7, 1.2, 1.1), at(0.5, 1.0, 1.7), at(0.72, 0.9, 1.78)], "#9aa29f", 4);
  for (let i = 0; i < 4; i++) {
    const p = at(0.8 + i * 0.14, 0.5, 0.9 - i * 0.1);
    line(
      [p, { x: p.x + 14, y: p.y + 18 }, { x: p.x + 8, y: p.y + 34 }],
      ["#c23b3b", "#d9b23a", "#3f7fc0", "#c9c4b0"][i]!,
      2,
    );
  }
  if (condition === "damaged")
    holes(kit, 0.44, [
      [0.7, 0.34],
      [1.3, 0.42],
    ]);
};

const HULL = "#3d5f7a";
const boat =
  (end: "bow" | "stern"): Painter =>
  (kit, condition, lit) => {
    const { at, rotation } = kit;
    const { poly, line, box, shadow, sheet, fill, disc } = pens(kit);
    if (lit) return;
    if (condition === "wrecked")
      return debris(kit, [HULL, "#8a6a48", "#c9c2ae", "#5d4630"], 16, 0.5);
    for (const x of [0.5, 1.5]) shadow(x, 1, 0.85, 0.5);
    // Up on two pairs of blocks.
    for (const x of end === "bow" ? [1.1] : [0.5, 1.4])
      box([x, x + 0.24], [0.5, 1.5], [0, 0.34], "#6b5a45");
    const K = 0.34,
      G = 1.24;
    // Half widths of the gunwale and the keel along it, from the point to the back.
    const wide = (x: number) => (end === "bow" ? 0.8 * Math.sqrt(Math.min(1, x / 1.7)) : 0.8);
    const xs = end === "bow" ? [0.12, 0.4, 0.8, 1.2, 1.6, 2] : [0, 0.5, 1, 1.5, 1.9];
    const deck = xs
      .map((x) => at(x, 1 - wide(x), G))
      .concat([...xs].reverse().map((x) => at(x, 1 + wide(x), G)));
    if (rotation === 90 && end === "bow") {
      // The point comes toward whoever is looking.
      poly(
        [
          ...xs.map((x) => at(x, 1 + wide(x), G)),
          ...[...xs].reverse().map((x) => at(x, 1 + wide(x) * 0.4, K)),
        ],
        shade(HULL, 0.55),
      );
    }
    poly(
      [
        ...xs.map((x) => at(x, 1 - wide(x), G)),
        ...[...xs].reverse().map((x) => at(x, 1 - wide(x) * 0.42, K)),
      ],
      HULL,
    );
    for (const t of [0.3, 0.55, 0.8])
      line(
        xs.map((x) => at(x, 1 - wide(x) * (0.42 + 0.58 * t), K + (G - K) * t)),
        shade(HULL, t > 0.7 ? 1.5 : 0.66),
        t > 0.7 ? 5 : 2,
      );
    line(
      xs.map((x) => at(x, 1 - wide(x) * 0.56, K + 0.24)),
      "#8f3a2c",
      8,
    );
    if (end === "stern") {
      const e = rotation === 90 ? null : 1.9;
      if (e !== null) {
        poly([at(e, 0.2, G), at(e, 1.8, G), at(e, 1.33, K), at(e, 0.66, K)], shade(HULL, 0.62));
        // The outboard, tipped up.
        box([1.86, 2], [0.86, 1.14], [0.7, 1.5], "#23292c");
      }
    }
    poly(deck, "#c3b594");
    const inner = xs
      .map((x) => at(x + (end === "bow" ? 0.1 : 0), 1 - wide(x) * 0.8, G - 0.02))
      .concat(
        [...xs]
          .reverse()
          .map((x) => at(x + (end === "bow" ? 0.1 : 0), 1 + wide(x) * 0.8, G - 0.02)),
      );
    poly(inner, "#4c3d2c");
    // Planked deck, fender rail and a pair of cleats. End at the seam.
    kit.ctx.save();
    kit.ctx.clip();
    panel(kit, at(0, 0.24, G), at(2, 0.24, G), at(0, 1.76, G));
    for (let i = 0; i < 8; i++)
      line([at(0.1, 0.37 + 0.17 * i, G), at(1.92, 0.37 + 0.17 * i, G)], "#c9a2747d", 1.4);
    kit.ctx.restore();
    for (const x of [0.45, 1.3]) {
      const y = 1 + wide(x) * 0.95;
      line([at(x, y, G), at(x, y, G + 0.13)], "#1e2e38", 3.6);
      line([at(x - 0.065, y, G + 0.13), at(x + 0.065, y, G + 0.13)], "#c1ccbf", 3);
    }
    line(
      xs.map((x) => at(x, 1 + wide(x), G + 0.075)),
      "#435260",
      2.6,
    );
    for (const x of [0.42, 1.1, 1.62]) {
      const p = at(x, 1 - wide(x) * 0.92, G - 0.14);
      pens(kit).oval(p, 4, 4.8, "#2b2930");
      pens(kit).oval(p, 3, 3.6, "#bea474");
    }
    line(
      xs.map((x) => at(x, 1 - wide(x), G)),
      "#e4dcc2",
      3,
    );
    if (end === "stern") {
      // A wheelhouse with a cracked screen and a coil of rope behind it.
      box([0.1, 0.96], [0.52, 1.48], [G - 0.1, G + 0.86], "#d0cbb8");
      sheet(0.52, () => {
        fill(0.2, G + 0.34, 0.64, 0.38, "#22343b");
        fill(0.22, G + 0.5, 0.6, 0.2, "#5d8792");
      });
      box([0.04, 1.02], [0.46, 1.54], [G + 0.86, G + 0.94], "#8f3a2c");
      line([at(0.5, 1, G + 0.94), at(0.5, 1, G + 1.6)], "#c9cfcb", 2.4);
      sheet(0.52, () => {
        fill(0.47, G + 0.35, 0.04, 0.36, "#111d25");
        fill(0.18, G + 0.29, 0.7, 0.022, "#677271");
        stencil(kit.ctx, 0.23, G + 0.035, 0.48, true);
      });
      const face = rotation === 90 ? 0.1 : 0.96;
      panel(kit, at(face, 0.53, G - 0.05), at(face, 1.47, G - 0.05), at(face, 0.53, G + 0.86));
      for (let i = 0; i < 3; i++)
        line(
          [at(face, 0.73, G + 0.69 - 0.08 * i), at(face, 1.29, G + 0.69 - 0.08 * i)],
          "#232734",
          3,
        );
      line([at(0.18, 1, G + 1.32), at(0.83, 1, G + 1.32)], "#543534", 3.8);
      box([0.22, 0.74], [0.57, 0.82], [G + 0.94, G + 1.02], "#e3d4a6");
      box([0.76, 0.94], [0.57, 0.73], [G + 0.94, G + 1.1], "#fe5b3d");
      sheet(0.9, () => {
        for (const [r, c] of [
          [0.22, "#634534"],
          [0.19, "#c9a35a"],
          [0.14, "#e5c98e"],
          [0.098, "#573c31"],
        ] as const)
          disc(1.42, G + 0.06, r, c);
      });
    } else {
      line([at(1.0, 0.5, G), at(1.0, 1.5, G)], "#8a6a48", 9);
      box([1.29, 1.88], [0.91, 1.43], [G, G + 0.35], "#53606a");
      box([1.26, 1.9], [0.88, 1.46], [G + 0.35, G + 0.39], "#949d96");
      for (const x of [1.38, 1.78])
        line([at(x, 0.9, G), at(x, 0.88, G + 0.4), at(x, 1.46, G + 0.4)], "#353533", 3.5);
      for (let i = 0; i < 3; i++)
        pens(kit).oval(
          at(0.64, 1.2, G + 0.03),
          15 - i * 4,
          9 - i * 2.4,
          i % 2 ? "#6f6053" : "#aa9062",
        );
      // A net, thrown over to dry.
      for (let i = 0; i < 12; i++)
        line(
          [at(1.3 + i * 0.05, 0.25, G + 0.02), at(1.24 + i * 0.05, 0.18, 0.62 + spin(i) * 0.3)],
          "#5fa08a",
          1.6,
        );
      for (let k = 0; k < 4; k++)
        line([at(1.26, 0.2, 0.7 + k * 0.14), at(1.88, 0.2, 0.7 + k * 0.14)], "#4c8674", 1.4);
    }
    if (condition === "damaged")
      holes(
        kit,
        0.34,
        [
          [0.9, 0.84],
          [1.3, 0.7],
        ],
        5,
      );
  };

const fuelPump: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { box, sheet, fill, shadow, line, oval } = pens(kit);
  if (condition === "wrecked") {
    if (lit) return;
    oval(at(1, 0.9), 90, 48, "rgba(10,10,14,.6)");
    box([0.4, 1.6], [0.7, 1.4], [0, 0.16], "#8b8f88");
    box([0.6, 1.4], [0.8, 1.3], [0.16, 0.34], "#8f3a2c");
    return;
  }
  const broken = condition === "damaged";
  if (lit) {
    if (broken) return;
    sheet(0.72, () => {
      fill(0.62, 1.2, 0.76, 0.32, "#6ff0ff90");
      fill(0.5, 1.92, 1.0, 0.24, "#ffb45acc");
    });
    glow(kit, at(1, 0.72, 1.5), 64, "150,226,240", 0.4);
    return;
  }
  shadow(1, 1, 0.8, 0.5);
  box([0.2, 1.8], [0.5, 1.6], [0, 0.16], "#9a9c93");
  line([at(0.2, 0.5, 0.14), at(1.8, 0.5, 0.14)], "#d8b13a", 5);
  const c = "#a23f31";
  box([0.5, 1.5], [0.72, 1.34], [0.16, 1.86], c);
  box([0.44, 1.56], [0.66, 1.4], [1.86, 2.2], "#d6cfb8");
  sheet(0.72, () => {
    fill(0.56, 0.2, 0.88, 0.7, shade(c, 0.78));
    fill(0.58, 1.16, 0.84, 0.4, "#11181a");
    fill(0.62, 1.2, 0.76, 0.32, broken ? "#273235" : "#7fcfd8");
    fill(0.68, 1.36, 0.3, 0.08, "#13363c");
    fill(0.68, 1.25, 0.5, 0.05, "#13363c");
    waybill(kit.ctx, 0.64, 0.36, 0.55, false);
    for (let k = 0; k < 4; k++) fill(1.24, 0.41 + 0.08 * k, 0.14, 0.042, "#291e2b");
    for (let i = 0; i < 6; i++)
      fill(0.64 + (i % 3) * 0.12, 0.96 + Math.floor(i / 3) * 0.09, 0.08, 0.06, "#cdd3cc");
  });
  sheet(0.66, () => {
    fill(0.52, 1.94, 0.96, 0.2, broken ? "#777a70" : "#e09a4a");
    fill(0.6, 2.0, 0.3, 0.08, "#7d2f22");
  });
  const end = kit.rotation === 90 ? 0.5 : 1.5;
  panel(kit, at(end, 0.72, 0.16), at(end, 1.34, 0.16), at(end, 0.72, 1.85));
  for (let i = 0; i < 4; i++)
    line([at(end, 0.82, 1.29 + i * 0.077), at(end, 1.27, 1.29 + i * 0.077)], "#271f2d", 3.4);
  box([0.59, 1.42], [0.78, 1.28], [2.2, 2.23], "#a74e36");
  for (let k = 0; k < 6; k++)
    line([at(0.71 + k * 0.119, 0.84, 2.24), at(0.71 + k * 0.119, 1.22, 2.24)], "#301e24", 2);
  for (const x of [0.32, 1.63])
    for (const y of [0.6, 1.5]) pens(kit).oval(at(x, y, 0.16), 3, 2, "#362c2a");
  // The hose, looped back to its cradle.
  const [a, b] = [at(1.46, 0.7, 1.5), at(1.5, 0.6, 0.86)];
  kit.ctx.beginPath();
  kit.ctx.moveTo(a.x, a.y);
  kit.ctx.bezierCurveTo(a.x + 26, a.y + 110, b.x - 34, b.y + 62, b.x, b.y);
  kit.ctx.strokeStyle = "#15191b";
  kit.ctx.lineWidth = 5;
  kit.ctx.stroke();
  line([b, { x: b.x + 4, y: b.y - 16 }], "#c8cfca", 6);
  if (broken)
    holes(kit, 0.72, [
      [0.8, 0.6],
      [1.2, 1.4],
    ]);
};

const skylight: Painter = (kit, condition, lit) => {
  const { at } = kit;
  const { box, poly, line, shadow } = pens(kit);
  const H = 0.42;
  if (condition === "wrecked") {
    if (lit) return;
    box([0.1, 1.9], [0.2, 1.8], [0, 0.14], "#6d716c");
    poly(
      [at(0.26, 0.34, 0.14), at(1.74, 0.34, 0.14), at(1.74, 1.66, 0.14), at(0.26, 1.66, 0.14)],
      "#0b0f12",
    );
    for (let i = 0; i < 12; i++) {
      const [x, y] = [0.1 + spin(i) * 1.7, 0.1 + spin(i + 30) * 0.5];
      poly([at(x, y, 0.02), at(x + 0.16, y + 0.04, 0.02), at(x + 0.06, y + 0.16, 0.02)], "#a9cfd8");
    }
    return;
  }
  // Two leaning panes meeting in a ridge.
  const ridge = 0.78;
  const near = [at(0.18, 0.28, H), at(1.82, 0.28, H), at(1.82, 1, ridge), at(0.18, 1, ridge)];
  const end = kit.rotation === 90 ? 0.18 : 1.82;
  const gable = [at(end, 0.28, H), at(end, 1.72, H), at(end, 1, ridge)];
  if (lit) {
    if (condition === "damaged") return;
    poly(near, "rgba(255,206,128,.62)");
    poly(gable, "rgba(255,190,110,.5)");
    glow(kit, at(1, 0.9, 0.9), 96, "255,196,112", 0.5);
    return;
  }
  for (const x of [0.5, 1, 1.5]) shadow(x, 1, 0.8, 0.4);
  box([0.08, 1.92], [0.18, 1.82], [0, H], "#7d817b");
  poly([at(0.18, 1.72, H), at(1.82, 1.72, H), at(1.82, 1, ridge), at(0.18, 1, ridge)], "#54767d");
  poly(near, "#c79c5d");
  panel(kit, near[0]!, near[1]!, near[3]!, true);
  panel(kit, at(0.08, 0.18, 0), at(1.92, 0.18, 0), at(0.08, 0.18, H));
  for (const x of [0.16, 1.72]) box([x, x + 0.12], [0.15, 0.18], [0.11, H - 0.02], "#27313e");
  poly(gable, "#a27a45");
  for (let i = 0; i <= 5; i++) {
    const x = 0.18 + (i / 5) * 1.64;
    line([at(x, 0.28, H), at(x, 1, ridge)], "#2a3335", 3);
  }
  line([at(0.18, 1, ridge), at(1.82, 1, ridge)], "#444e50", 5);
  line([at(0.18, 0.28, H), at(1.82, 0.28, H)], "#444e50", 4);
  poly(
    [at(0.3, 0.42, 0.5), at(0.9, 0.42, 0.5), at(0.7, 0.86, 0.71), at(0.24, 0.86, 0.71)],
    "rgba(255,255,255,.18)",
  );
  if (condition === "damaged")
    for (const [x, y, z] of [
      [0.68, 0.6, 0.58],
      [1.3, 0.7, 0.64],
    ] as const) {
      const p = at(x, y, z);
      poly(
        Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2,
            r = i % 2 ? 6 : 15;
          return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.7 };
        }),
        "#0d1214",
      );
    }
};

const PAINTERS: Record<OpenPropKind, Painter> = {
  tree,
  "park-bench": parkBench,
  fountain,
  "garden-bed": gardenBed,
  graves,
  tent,
  "camper-a": camper("cab"),
  "camper-b": camper("box"),
  campfire,
  "water-tank": waterTank,
  "stall-tech": stall("tech"),
  "stall-greens": stall("greens"),
  "stall-cloth": stall("cloth"),
  "container-a": container("a"),
  "container-b": container("b"),
  "container-c": container("c"),
  scrap,
  "boat-a": boat("bow"),
  "boat-b": boat("stern"),
  "fuel-pump": fuelPump,
  skylight,
};
/** The ones that give off a light of their own. */
export const openGlows = (kind: PropKind) =>
  isOpenProp(kind) &&
  ![
    "tree",
    "water-tank",
    "container-a",
    "container-b",
    "container-c",
    "scrap",
    "boat-a",
    "boat-b",
  ].includes(kind);
export const paintOpenProp = (
  kit: OutdoorKit,
  kind: OpenPropKind,
  condition: PropCondition,
  lit = false,
  paint?: ContainerPaint,
) => PAINTERS[kind](kit, condition, lit, paint);
