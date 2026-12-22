/** What hangs in the public rooms, shops and homes: a clinic's cross, a station's map, a
 * church's window, somebody's tools. Drawn on one two-metre piece of a saved wall, in
 * metres, by `roomWalls.ts`. Signs are shapes and never letters. */
import { mix, shade, tones, veil, type PlaceLook } from "./placeLook";

type Context = CanvasRenderingContext2D;
export type Fill = (x: number, z: number, w: number, h: number, color: string) => void;
export type Hung = (ctx: Context, fill: Fill, look: PlaceLook, lit: boolean, seed: number) => void;

export const WALL_HANGINGS = [
  "candles",
  "city",
  "clock",
  "columns",
  "crest",
  "cross",
  "curtain",
  "fairylights",
  "graffiti",
  "guns",
  "hazard",
  "heart",
  "hoses",
  "limbs",
  "lotus",
  "maps",
  "monitors",
  "pawprints",
  "pegboard",
  "phoenix",
  "stainedglass",
  "whiteboard",
  "xrays",
] as const;

const pick = (n: number) => {
  const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
};
const disc = (ctx: Context, x: number, z: number, r: number, color: string, flat = 1) => {
  ctx.beginPath();
  ctx.ellipse(x, z, r, r * flat, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
};
const halo = (ctx: Context, x: number, z: number, r: number, color: string, power: number) => {
  const g = ctx.createRadialGradient(x, z, 0, x, z, r);
  g.addColorStop(0, veil(color, power));
  g.addColorStop(1, veil(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, z - r, r * 2, r * 2);
};
const path = (ctx: Context, points: readonly (readonly [number, number])[], close = false) => {
  ctx.beginPath();
  points.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
  if (close) ctx.closePath();
};
const stroke = (ctx: Context, color: string, width: number) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke();
};
const frame = (fill: Fill, x: number, z: number, w: number, h: number, color: string) => {
  fill(x - 0.04, z - 0.06, w + 0.08, h + 0.08, "#00000059");
  fill(x - 0.04, z - 0.04, w + 0.08, h + 0.08, color);
  fill(x - 0.04, z + h + 0.018, w + 0.08, 0.02, veil(mix(color, "#fff2dc", 0.5), 0.8));
};
/** A bent tube: glass by day, a bright core in its own haze when it is on. */
const tube = (ctx: Context, color: string, lit: boolean, draw: () => void, width = 0.05) => {
  if (!lit) {
    draw();
    return stroke(ctx, mix(color, "#ffffff", 0.25), width);
  }
  for (const [c, w] of [
    [veil(color, 0.42), width * 2.6],
    [color, width],
    ["#fff4ec", width * 0.36],
  ] as const) {
    draw();
    stroke(ctx, c, w);
  }
};
const neonOf = (look: PlaceLook, seed: number) =>
  look.stage?.[Math.floor(pick(seed) * 2)] ?? look.glow ?? look.walls.trim;

export const HANGINGS: Record<(typeof WALL_HANGINGS)[number], Hung> = {
  candles(ctx, fill, look, lit, seed) {
    const lights = [0.34, 0.52, 0.72, 0.94, 1.12, 1.34, 1.54, 1.7];
    if (lit) {
      halo(ctx, 1, 0.9, 1, "#ffb35a", 0.3);
      for (const [i, x] of lights.entries()) {
        const z = 0.68 + 0.08 + pick(seed + i) * 0.2;
        halo(ctx, x, z, 0.13, "#ffc476", 0.9);
        disc(ctx, x, z, 0.018, "#fff3cf", 1.8);
      }
      return;
    }
    fill(0.18, 0.56, 1.64, 0.03, "#0000005c");
    fill(0.18, 0.59, 1.64, 0.05, tones(look.wood)[2]);
    for (const [i, x] of lights.entries()) {
      const h = 0.08 + pick(seed + i) * 0.2;
      fill(x - 0.035, 0.64, 0.07, h, i % 3 ? "#e9dcc0" : shade(look.walls.trim, 0.9));
      fill(x + 0.012, 0.64, 0.02, h, "#00000026");
      disc(ctx, x, 0.67 + h, 0.016, "#ffcf7a", 1.9);
    }
  },
  city(ctx, fill, look, lit, seed) {
    // A window on the night outside: towers, and other people's lamps.
    if (lit) halo(ctx, 1, 0.9, 1, mix(look.ambient, "#7fb6e0", 0.5), 0.2);
    else {
      frame(fill, 0.22, 0.5, 1.56, 0.76, look.metal);
      const g = ctx.createLinearGradient(0, 0.5, 0, 1.26);
      g.addColorStop(0, mix(look.door, "#141a2c", 0.62));
      g.addColorStop(1, "#0a1022");
      ctx.fillStyle = g;
      ctx.fillRect(0.22, 0.5, 1.56, 0.76);
    }
    for (let i = 0; i < 9; i++) {
      const x = 0.24 + i * 0.17;
      const h = 0.18 + pick(seed + i * 3) * 0.48;
      if (!lit) fill(x, 0.5, 0.15, h, shade("#1d2740", 0.7 + pick(i + seed) * 0.7));
      for (let k = 0; k < 9; k++)
        if (pick(seed * 3 + i * 7 + k) > 0.45)
          fill(
            x + 0.02 + (k % 3) * 0.045,
            0.53 + Math.floor(k / 3) * (h / 3.4),
            0.022,
            0.03,
            veil(k % 4 ? "#ffd58c" : look.door, lit ? 0.75 : 0.9),
          );
    }
    if (!lit) for (const x of [0.73, 1.25]) fill(x, 0.5, 0.035, 0.76, shade(look.metal, 0.8));
  },
  clock(ctx, fill, look, lit) {
    if (lit) return;
    disc(ctx, 1, 0.9, 0.31, "#0000005c");
    disc(ctx, 1, 0.92, 0.3, tones(look.metal)[2]);
    disc(ctx, 1, 0.92, 0.255, "#ece7d8");
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      path(ctx, [
        [1 + Math.cos(a) * 0.2, 0.92 + Math.sin(a) * 0.2],
        [1 + Math.cos(a) * 0.235, 0.92 + Math.sin(a) * 0.235],
      ]);
      stroke(ctx, "#2b2c2c", i % 3 ? 0.012 : 0.026);
    }
    path(ctx, [
      [0.9, 1.0],
      [1, 0.92],
      [1.16, 0.98],
    ]);
    stroke(ctx, "#1c1d1e", 0.026);
    path(ctx, [
      [1, 0.92],
      [1.04, 0.72],
    ]);
    stroke(ctx, "#b63a2c", 0.012);
    fill(0.98, 0.9, 0.04, 0.04, "#1c1d1e");
  },
  columns(ctx, fill, look, lit) {
    if (lit) return;
    const stone = mix(look.walls.color, "#f1e8d4", 0.42);
    for (const x of [0.34, 1.3]) {
      fill(x - 0.04, 0, 0.45, 1.4, "#0000003d");
      const g = ctx.createLinearGradient(x, 0, x + 0.36, 0);
      g.addColorStop(0, shade(stone, 0.62));
      g.addColorStop(0.36, shade(stone, 1.12));
      g.addColorStop(1, shade(stone, 0.55));
      ctx.fillStyle = g;
      ctx.fillRect(x, 0.12, 0.36, 1.12);
      for (let i = 1; i < 5; i++) fill(x + i * 0.072, 0.16, 0.014, 1.02, "#00000030");
      fill(x - 0.05, 0, 0.46, 0.13, shade(stone, 0.95));
      fill(x - 0.05, 0.115, 0.46, 0.02, look.metal);
      fill(x - 0.05, 1.22, 0.46, 0.06, look.metal);
      fill(x - 0.08, 1.28, 0.52, 0.12, shade(stone, 1.06));
    }
  },
  crest(ctx, fill, look, lit) {
    // A house's own device, on its own plate: a ring, a blade and two bars.
    const c = look.walls.trim;
    if (lit) {
      halo(ctx, 1, 0.92, 0.8, c, 0.22);
      disc(ctx, 1, 0.92, 0.21, veil(c, 0.3));
      return;
    }
    frame(fill, 0.5, 0.56, 1, 0.72, look.metal);
    fill(0.5, 0.56, 1, 0.72, shade(look.walls.lower, 0.8));
    disc(ctx, 1, 0.92, 0.27, c);
    disc(ctx, 1, 0.92, 0.215, shade(look.walls.lower, 0.7));
    path(
      ctx,
      [
        [1, 1.16],
        [1.13, 0.82],
        [1, 0.9],
        [0.87, 0.82],
      ],
      true,
    );
    ctx.fillStyle = mix(c, "#ffffff", 0.3);
    ctx.fill();
    for (const x of [0.56, 1.33]) for (const z of [0.84, 0.94]) fill(x, z, 0.11, 0.035, c);
  },
  cross(ctx, fill, look, lit) {
    const c = look.glow ?? "#e0483c";
    if (lit) {
      halo(ctx, 1, 0.92, 0.95, c, 0.4);
      fill(0.9, 0.62, 0.2, 0.6, veil(c, 0.8));
      fill(0.7, 0.82, 0.6, 0.2, veil(c, 0.8));
      return;
    }
    frame(fill, 0.6, 0.54, 0.8, 0.76, look.metal);
    fill(0.6, 0.54, 0.8, 0.76, "#e8ebe6");
    fill(0.9, 0.62, 0.2, 0.6, c);
    fill(0.7, 0.82, 0.6, 0.2, c);
  },
  curtain(ctx, fill, look, lit) {
    if (lit) return;
    const cloth = look.linen ?? look.seat;
    fill(0.14, 1.27, 1.72, 0.05, tones(look.metal)[2]);
    for (let i = 0; i < 14; i++) {
      const x = 0.18 + i * 0.118;
      const g = ctx.createLinearGradient(x, 0, x + 0.118, 0);
      g.addColorStop(0, shade(cloth, 0.5));
      g.addColorStop(0.5, shade(cloth, 1.2));
      g.addColorStop(1, shade(cloth, 0.6));
      ctx.fillStyle = g;
      ctx.fillRect(x, 0.1 + (i % 2) * 0.015, 0.119, 1.17);
    }
  },
  fairylights(ctx, _fill, look, lit, seed) {
    const colors = ["#ff6a5a", "#ffd166", "#66d9a8", "#6ab8ff", "#e58cff"];
    const at = (t: number) => 1.24 - Math.sin(((t * 2) % 1) * Math.PI) * 0.2;
    if (!lit) {
      path(
        ctx,
        Array.from({ length: 33 }, (_, i) => [i / 16, at(i / 32)] as const),
      );
      stroke(ctx, "#1a1c1c", 0.014);
    }
    for (let i = 0; i < 13; i++) {
      const t = (i + 0.5) / 13;
      const c = look.stage?.[i % 2] ?? colors[Math.floor(pick(seed + i) * 5)]!;
      if (lit) {
        halo(ctx, t * 2, at(t) - 0.05, 0.2, c, 0.75);
        disc(ctx, t * 2, at(t) - 0.05, 0.026, "#fff6e4", 1.4);
      } else disc(ctx, t * 2, at(t) - 0.05, 0.032, c, 1.4);
    }
  },
  graffiti(ctx, _fill, look, lit, seed) {
    if (lit) return;
    const inks = [look.walls.trim, look.door, look.glow ?? "#d84a86", "#e8c14a", "#54b8b0"];
    const ink = (n: number) => inks[Math.floor(pick(seed * 5 + n) * inks.length)]!;
    // Fat throw-up shapes with a dark outline and a highlight: a hand, and no words.
    for (let i = 0; i < 4; i++) {
      const x = 0.32 + i * 0.44,
        z = 0.72 + pick(seed + i) * 0.18;
      ctx.beginPath();
      ctx.moveTo(x - 0.2, z - 0.24);
      ctx.bezierCurveTo(x - 0.34, z + 0.3, x + 0.02, z + 0.42, x + 0.14, z + 0.24);
      ctx.bezierCurveTo(x + 0.34, z + 0.28, x + 0.3, z - 0.12, x + 0.16, z - 0.26);
      ctx.bezierCurveTo(x + 0.02, z - 0.1, x - 0.06, z - 0.34, x - 0.2, z - 0.24);
      ctx.fillStyle = shade(ink(i), 0.92);
      ctx.fill();
      stroke(ctx, "#14131a", 0.035);
      path(ctx, [
        [x - 0.14, z + 0.06],
        [x - 0.08, z + 0.2],
        [x + 0.02, z + 0.24],
      ]);
      stroke(ctx, "#ffffffb8", 0.022);
      disc(ctx, x + 0.03, z - 0.02, 0.045, "#14131a", 1.4);
    }
    for (let i = 0; i < 7; i++) {
      const x = 0.12 + pick(seed + i * 3) * 1.76;
      path(ctx, [
        [x, 0.46],
        [x, 0.46 - pick(i + seed) * 0.26],
      ]);
      stroke(ctx, veil(ink(i + 9), 0.8), 0.016);
    }
  },
  guns(_ctx, fill, look, lit, seed) {
    if (lit) return;
    frame(fill, 0.14, 0.46, 1.72, 0.82, look.wood);
    fill(0.14, 0.46, 1.72, 0.82, shade(look.wood, 0.42));
    for (let i = 0; i < 4; i++) {
      const z = 0.55 + i * 0.19,
        x = 0.26 + pick(seed + i) * 0.16;
      const long = 0.72 + pick(seed * 3 + i) * 0.46;
      fill(x, z - 0.045, 0.3, 0.085, "#7b5434");
      fill(x + 0.26, z - 0.02, 0.34, 0.075, "#3c464a");
      fill(x + 0.26, z + 0.035, 0.34, 0.014, "#a5b0b2");
      fill(x + 0.58, z + 0.012, long - 0.4, 0.026, "#7f8b8e");
      fill(x + 0.38, z - 0.1, 0.06, 0.085, "#2a3134");
      if (i % 2) fill(x + 0.3, z + 0.055, 0.2, 0.036, "#1c2224");
      for (const at of [0.12, 0.7]) fill(x + at, z - 0.065, 0.025, 0.05, look.metal);
    }
  },
  hazard(ctx, fill, look, lit) {
    if (lit) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0.62, 2, 0.17);
    ctx.clip();
    fill(0, 0.62, 2, 0.17, look.walls.trim);
    for (let x = -0.2; x < 2.2; x += 0.22) {
      path(
        ctx,
        [
          [x, 0.62],
          [x + 0.11, 0.62],
          [x + 0.24, 0.79],
          [x + 0.13, 0.79],
        ],
        true,
      );
      ctx.fillStyle = "#17191a";
      ctx.fill();
    }
    ctx.restore();
    fill(0, 0.785, 2, 0.012, "#ffffff40");
    fill(0.72, 0.9, 0.56, 0.34, "#d9dcd6");
    fill(0.77, 0.95, 0.2, 0.24, shade(look.walls.trim, 0.9));
    for (let i = 0; i < 4; i++) fill(1.02, 0.97 + i * 0.055, 0.2, 0.024, "#4e5658");
  },
  heart(ctx, _fill, look, lit, seed) {
    const c = neonOf(look, seed);
    if (lit) halo(ctx, 1, 0.9, 1, c, 0.45);
    for (const [s, w] of [
      [1, 0.055],
      [0.6, 0.035],
    ] as const)
      tube(
        ctx,
        c,
        lit,
        () => {
          ctx.beginPath();
          ctx.moveTo(1, 0.9 - 0.34 * s);
          ctx.bezierCurveTo(1 - 0.62 * s, 0.9, 1 - 0.36 * s, 0.9 + 0.46 * s, 1, 0.9 + 0.17 * s);
          ctx.bezierCurveTo(1 + 0.36 * s, 0.9 + 0.46 * s, 1 + 0.62 * s, 0.9, 1, 0.9 - 0.34 * s);
        },
        w,
      );
  },
  hoses(ctx, fill, look, lit) {
    if (lit) return;
    frame(fill, 0.2, 0.42, 0.86, 0.86, "#a3241f");
    fill(0.2, 0.42, 0.86, 0.86, "#5e1512");
    disc(ctx, 0.63, 0.85, 0.36, "#c9b88e");
    for (let r = 0.34; r > 0.1; r -= 0.05) {
      ctx.beginPath();
      ctx.arc(0.63, 0.85, r, 0, Math.PI * 2);
      stroke(ctx, "#6f5f3e", 0.014);
    }
    disc(ctx, 0.63, 0.85, 0.09, look.metal);
    fill(0.84, 0.46, 0.05, 0.3, "#c79a3c");
    // And the bottle beside it.
    fill(1.4, 0.36, 0.24, 0.58, "#b32a22");
    fill(1.43, 0.38, 0.06, 0.54, "#ffffff3d");
    fill(1.46, 0.94, 0.12, 0.08, "#20262a");
    fill(1.44, 0.6, 0.16, 0.16, "#ece8dc");
    path(ctx, [
      [1.58, 0.98],
      [1.74, 0.9],
      [1.72, 0.56],
    ]);
    stroke(ctx, "#15191b", 0.03);
  },
  limbs(ctx, fill, look, lit, seed) {
    if (lit) {
      halo(ctx, 1, 1.2, 0.9, look.glow ?? look.light, 0.25);
      return fill(0.16, 1.25, 1.68, 0.03, veil(look.glow ?? look.light, 0.9));
    }
    frame(fill, 0.16, 0.36, 1.68, 0.9, look.metal);
    fill(0.16, 0.36, 1.68, 0.9, shade(look.walls.lower, 0.55));
    for (let i = 0; i < 4; i++) {
      const x = 0.4 + i * 0.4;
      const leg = pick(seed + i) > 0.55;
      const chrome = i % 2 ? "#b8c4c6" : mix(look.walls.trim, "#a9b4b6", 0.55);
      path(ctx, [
        [x, 1.16],
        [x + 0.03, 0.82],
        [x - 0.02, 0.52],
      ]);
      stroke(ctx, shade(chrome, 0.55), leg ? 0.14 : 0.11);
      path(ctx, [
        [x - 0.02, 1.16],
        [x + 0.01, 0.82],
        [x - 0.04, 0.52],
      ]);
      stroke(ctx, chrome, leg ? 0.09 : 0.07);
      disc(ctx, x + 0.02, 0.82, 0.05, look.walls.trim);
      if (leg) fill(x - 0.05, 0.43, 0.18, 0.07, chrome);
      else
        for (let k = 0; k < 4; k++) fill(x - 0.075 + k * 0.034, 0.4, 0.02, 0.1, shade(chrome, 1.1));
      fill(x - 0.03, 1.18, 0.06, 0.05, look.metal);
    }
  },
  lotus(ctx, _fill, look, lit, seed) {
    const c = neonOf(look, seed);
    if (lit) halo(ctx, 1, 0.86, 1, c, 0.4);
    for (const turn of [-0.95, -0.48, 0, 0.48, 0.95])
      tube(
        ctx,
        turn ? c : mix(c, "#ffffff", 0.3),
        lit,
        () => {
          const tip = [1 + Math.sin(turn) * 0.46, 0.66 + Math.cos(turn) * 0.46] as const;
          const side = (by: number) =>
            [1 + Math.sin(turn + by) * 0.3, 0.66 + Math.cos(turn + by) * 0.3] as const;
          ctx.beginPath();
          ctx.moveTo(1, 0.62);
          ctx.quadraticCurveTo(...side(-0.42), ...tip);
          ctx.quadraticCurveTo(...side(0.42), 1, 0.62);
        },
        0.036,
      );
  },
  maps(ctx, fill, look, lit, seed) {
    if (lit) return;
    frame(fill, 0.26, 0.46, 1.48, 0.82, look.metal);
    fill(0.26, 0.46, 1.48, 0.82, "#bfc3ae");
    path(
      ctx,
      [
        [0.26, 0.46],
        [0.62, 0.46],
        [0.74, 0.74],
        [0.58, 0.96],
        [0.68, 1.28],
        [0.26, 1.28],
      ],
      true,
    );
    ctx.fillStyle = "#6f97a3";
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      fill(0.72, 0.54 + i * 0.13, 1.0, 0.014, "#8b8d7c");
      fill(0.84 + i * 0.16, 0.48, 0.014, 0.78, "#8b8d7c");
    }
    path(ctx, [
      [0.7, 1.2],
      [1.05, 0.95],
      [1.3, 0.98],
      [1.7, 0.6],
    ]);
    stroke(ctx, "#c9983c", 0.026);
    for (let i = 0; i < 7; i++) {
      const x = 0.8 + pick(seed + i) * 0.85,
        z = 0.54 + pick(seed * 2 + i) * 0.66;
      disc(ctx, x, z, 0.028, i % 3 ? "#b8322a" : look.walls.trim);
    }
  },
  monitors(ctx, fill, look, lit, seed) {
    const colors = look.stage ?? [look.walls.trim, look.glow ?? "#5fd0c4"];
    if (lit) halo(ctx, 1, 0.92, 1, colors[0], 0.26);
    for (let i = 0; i < 6; i++) {
      const x = 0.2 + (i % 3) * 0.55,
        z = 0.52 + Math.floor(i / 3) * 0.4;
      const c = colors[i % 2]!;
      if (!lit) fill(x - 0.025, z - 0.025, 0.55, 0.39, "#12171a");
      fill(x, z, 0.5, 0.34, lit ? veil(c, 0.3) : mix(c, "#0a1216", 0.74));
      const ink = lit ? veil(c, 0.7) : c;
      const n = Math.floor(pick(seed + i) * 3);
      if (n === 0)
        for (let k = 0; k < 6; k++)
          fill(x + 0.05 + k * 0.07, z + 0.04, 0.045, 0.05 + pick(seed + i + k) * 0.2, ink);
      else if (n === 1) {
        path(
          ctx,
          Array.from(
            { length: 9 },
            (_, k) => [x + 0.04 + k * 0.052, z + 0.1 + pick(seed * 3 + i + k) * 0.16] as const,
          ),
        );
        stroke(ctx, ink, 0.02);
      } else
        for (let k = 0; k < 5; k++)
          fill(x + 0.05, z + 0.05 + k * 0.052, 0.12 + pick(seed + k * 3 + i) * 0.26, 0.022, ink);
    }
  },
  pawprints(ctx, _fill, look, lit, seed) {
    const c = neonOf(look, seed);
    if (lit) halo(ctx, 1, 0.9, 1, c, 0.4);
    const pad = (x: number, z: number, r: number, flat: number) =>
      tube(
        ctx,
        c,
        lit,
        () => {
          ctx.beginPath();
          ctx.ellipse(x, z, r, r * flat, 0, 0, Math.PI * 2);
        },
        0.04,
      );
    pad(1, 0.76, 0.19, 0.78);
    for (const [x, z] of [
      [0.72, 0.98],
      [0.9, 1.13],
      [1.1, 1.13],
      [1.28, 0.98],
    ] as const)
      pad(x, z, 0.068, 1.3);
  },
  pegboard(ctx, fill, look, lit, seed) {
    if (lit) return;
    frame(fill, 0.16, 0.44, 1.68, 0.84, look.metal);
    fill(0.16, 0.44, 1.68, 0.84, mix(look.wood, "#a58d68", 0.4));
    for (let i = 0; i < 16; i++)
      for (let k = 0; k < 7; k++)
        fill(0.22 + i * 0.105, 0.5 + k * 0.115, 0.014, 0.014, "#00000059");
    for (let i = 0; i < 7; i++) {
      const x = 0.3 + i * 0.225,
        top = 1.2;
      const n = Math.floor(pick(seed + i) * 4);
      const grip = [look.walls.trim, "#b8392c", "#2f6f9a"][i % 3]!;
      if (n === 0) {
        fill(x, 0.7, 0.045, 0.4, "#aeb8ba");
        fill(x - 0.04, top - 0.12, 0.125, 0.09, "#8b979b");
        fill(x - 0.01, 0.6, 0.065, 0.2, grip);
      } else if (n === 1) {
        ctx.beginPath();
        ctx.arc(x + 0.02, 1.1, 0.055, 0.6, 5.4);
        stroke(ctx, "#b5c0c2", 0.034);
        fill(x + 0.004, 0.66, 0.035, 0.4, "#b5c0c2");
      } else if (n === 2) {
        fill(x, 0.92, 0.022, 0.26, "#c9d1d2");
        fill(x - 0.02, 0.72, 0.062, 0.2, grip);
      } else {
        fill(x - 0.03, 0.66, 0.1, 0.46, "#9aa5a7");
        for (let k = 0; k < 8; k++) fill(x + 0.07, 0.68 + k * 0.054, 0.02, 0.026, "#6f7a7d");
        fill(x - 0.035, 1.1, 0.11, 0.1, grip);
      }
    }
  },
  phoenix(ctx, fill, look, lit) {
    if (lit) return;
    const [a, b] = look.stage ?? ["#c8402a", "#eaa53a"];
    fill(0.24, 0.24, 1.52, 1.06, "#00000052");
    fill(0.22, 0.27, 1.52, 1.05, mix(look.walls.color, "#efe3c8", 0.6));
    for (const side of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const lean = 0.16 + i * 0.2;
        path(ctx, [
          [0.98, 0.72],
          [0.98 + side * Math.cos(lean) * 0.36, 0.76 + Math.sin(lean) * 0.3],
          [0.98 + side * Math.cos(lean * 0.85) * 0.64, 0.84 + Math.sin(lean) * 0.42],
        ]);
        stroke(ctx, i % 2 ? b : a, 0.075 - i * 0.006);
      }
    for (const lean of [-0.26, -0.1, 0.08, 0.24]) {
      path(ctx, [
        [0.98, 0.7],
        [0.98 + lean * 0.6, 0.52],
        [0.98 + lean * 1.4, 0.34],
      ]);
      stroke(ctx, lean > 0 ? a : b, 0.05);
    }
    disc(ctx, 0.98, 0.76, 0.1, a, 1.5);
    disc(ctx, 0.98, 0.95, 0.065, b);
    path(
      ctx,
      [
        [1.03, 0.97],
        [1.13, 0.94],
        [1.03, 0.92],
      ],
      true,
    );
    ctx.fillStyle = "#3a2316";
    ctx.fill();
  },
  stainedglass(ctx, _fill, look, lit, seed) {
    const glass = ["#b5352f", "#2f63a8", "#d9a233", "#3a8a5c", "#7c4aa0", "#d9d2ae"];
    for (const x of [0.52, 1.48]) {
      const arch = () => {
        ctx.beginPath();
        ctx.moveTo(x - 0.3, 0.34);
        ctx.lineTo(x - 0.3, 0.92);
        ctx.quadraticCurveTo(x - 0.28, 1.18, x, 1.34);
        ctx.quadraticCurveTo(x + 0.28, 1.18, x + 0.3, 0.92);
        ctx.lineTo(x + 0.3, 0.34);
        ctx.closePath();
      };
      if (lit) halo(ctx, x, 0.84, 0.66, "#c8a2d8", 0.2);
      else {
        arch();
        stroke(ctx, shade(look.walls.lower, 0.7), 0.13);
      }
      ctx.save();
      arch();
      ctx.clip();
      for (let i = -1; i < 5; i++)
        for (let k = 0; k < 8; k++) {
          const c = glass[Math.floor(pick(seed + i * 5 + k * 3 + x) * glass.length)]!;
          const [gx, gz] = [x - 0.3 + i * 0.15, 0.34 + k * 0.13];
          const lean = k % 2 ? 0.05 : -0.05;
          path(
            ctx,
            [
              [gx, gz],
              [gx + 0.15, gz + lean],
              [gx + 0.15 + lean, gz + 0.14],
              [gx + lean, gz + 0.13],
            ],
            true,
          );
          ctx.fillStyle = lit ? veil(c, 0.55) : shade(c, 0.86);
          ctx.fill();
          if (!lit) stroke(ctx, "#15131a", 0.012);
        }
      disc(ctx, x, 1.0, 0.13, lit ? veil("#ffe2a0", 0.55) : "#e3bd63");
      if (!lit) stroke(ctx, "#15131a", 0.018);
      ctx.restore();
      if (!lit) {
        arch();
        stroke(ctx, "#17151b", 0.03);
      }
    }
  },
  whiteboard(ctx, fill, look, lit, seed) {
    if (lit) return;
    frame(fill, 0.24, 0.5, 1.52, 0.76, look.metal);
    fill(0.24, 0.5, 1.52, 0.76, "#e9ece8");
    fill(0.24, 0.44, 1.52, 0.04, tones(look.metal)[2]);
    const pens = ["#2c5f9c", "#b43a30", "#2f3638"];
    for (let i = 0; i < 6; i++)
      fill(
        0.32,
        1.14 - i * 0.1,
        0.26 + pick(seed + i) * 0.34,
        0.022,
        veil(pens[Math.floor(pick(seed * 3 + i) * 3)]!, 0.85),
      );
    for (const [x, z] of [
      [1.1, 1.08],
      [1.5, 1.0],
      [1.24, 0.72],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x, z, 0.11, 0.07, 0, 0, Math.PI * 2);
      stroke(ctx, pens[Math.round(x * 10) % 3]!, 0.016);
    }
    path(ctx, [
      [1.12, 1.01],
      [1.2, 0.79],
    ]);
    stroke(ctx, "#2f3638", 0.014);
    path(ctx, [
      [1.46, 0.93],
      [1.31, 0.78],
    ]);
    stroke(ctx, "#b43a30", 0.014);
  },
  xrays(ctx, fill, look, lit) {
    const c = mix(look.glow ?? "#a8e4f0", "#ffffff", 0.3);
    if (!lit) frame(fill, 0.26, 0.5, 1.48, 0.76, look.metal);
    else halo(ctx, 1, 0.88, 1, c, 0.24);
    for (const [i, x] of [0.3, 0.78, 1.26].entries()) {
      fill(x, 0.54, 0.44, 0.68, lit ? veil(c, 0.42) : mix(c, "#5d8794", 0.45));
      fill(x + 0.03, 0.57, 0.38, 0.62, "#0d1a22c0");
      const bone = lit ? veil("#e6fbff", 0.5) : "#c3dfe6";
      if (i === 1) {
        disc(ctx, x + 0.22, 0.96, 0.12, bone, 1.2);
        disc(ctx, x + 0.175, 0.97, 0.03, "#0d1a22");
        disc(ctx, x + 0.265, 0.97, 0.03, "#0d1a22");
        fill(x + 0.16, 0.68, 0.12, 0.1, bone);
      } else {
        fill(x + 0.2, 0.6, 0.035, 0.54, bone);
        for (let k = 0; k < 5; k++) fill(x + 0.09, 0.7 + k * 0.085, 0.26, 0.022, bone);
      }
    }
  },
};
