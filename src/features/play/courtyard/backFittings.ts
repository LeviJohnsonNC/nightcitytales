/** What stands proud of an alley's walls, and the light they give: air units, a fire
 * escape, ducts, lamps and one neon sign. All of it hangs above head height or lies flat to
 * the wall, on the wall's own picture, so it goes wherever the wall goes. */
import type { Point } from "@/engine";
import type { BackFace } from "./backWalls";
import type { GroundLight, Rgb } from "./nightLighting";
import type { PointLight } from "./wallLight";
import { edgeFrame } from "./frontage";
import { lightOf, mix, shade, veil } from "./placeLook";

type Context = CanvasRenderingContext2D;
/** Along the wall, out from it, and up. */
export type FacePoint = (s: number, out: number, z: number) => Point;

const poly = (ctx: Context, points: Point[], color: string) => {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};
const line = (ctx: Context, a: Point, b: Point, color: string, width: number) => {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
};
/** Something square standing off the wall: its front, its top and the end the board shows. */
function box(
  ctx: Context,
  at: FacePoint,
  edge: BackFace["edge"],
  [s0, s1]: readonly [number, number],
  [z0, z1]: readonly [number, number],
  out: number,
  color: string,
  back = 0,
) {
  const end = edge === "north" ? s1 : s0;
  poly(
    ctx,
    [at(s0, back, z0 - 0.12), at(s1, back, z0 - 0.12), at(s1, back, z1), at(s0, back, z1)],
    "#00000066",
  );
  poly(
    ctx,
    [at(end, back, z0), at(end, out, z0), at(end, out, z1), at(end, back, z1)],
    shade(color, edge === "north" ? 0.62 : 1.06),
  );
  poly(
    ctx,
    [at(s0, out, z0), at(s1, out, z0), at(s1, out, z1), at(s0, out, z1)],
    shade(color, edge === "north" ? 1 : 0.78),
  );
  poly(
    ctx,
    [at(s0, back, z1), at(s1, back, z1), at(s1, out, z1), at(s0, out, z1)],
    shade(color, 1.4),
  );
}

/** A round thing on a plane parallel to the wall. */
function round(
  ctx: Context,
  at: FacePoint,
  s: number,
  out: number,
  z: number,
  r: number,
  color: string,
) {
  poly(
    ctx,
    Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return at(s + Math.cos(a) * r, out, z + Math.sin(a) * r);
    }),
    color,
  );
}

export function paintFittings(
  ctx: Context,
  face: BackFace,
  at: FacePoint,
  ppm: number,
  /** Only what is on this stretch, and lower than this. */
  clip: { s0: number; s1: number; zMax: number } = { s0: -99, s1: 999, zMax: 99 },
) {
  const { edge } = face;
  const on = (s: number, z: number) => s >= clip.s0 && s < clip.s1 && z <= clip.zMax;
  const w = (metres: number) => Math.max(0.35, metres * ppm);

  if (face.duct !== undefined && on(face.duct, face.height)) {
    const s = face.duct;
    // Built from the bottom up, so each length sits on the collar below it.
    for (let z = 2.9; z < face.height - 0.45; z += 1.25) {
      const top = Math.min(z + 1.25, face.height - 0.4);
      box(ctx, at, edge, [s - 0.28, s + 0.28], [z, z + 0.07], 0.46, "#8d9692");
      box(ctx, at, edge, [s - 0.24, s + 0.24], [z + 0.07, top], 0.42, "#717a77");
    }
    // It turns out over the lane, and what comes out has blackened it.
    box(ctx, at, edge, [s - 0.3, s + 0.3], [2.5, 3.0], 0.62, "#6d7572");
    poly(
      ctx,
      [
        at(s - 0.24, 0.62, 2.56),
        at(s + 0.24, 0.62, 2.56),
        at(s + 0.24, 0.62, 2.94),
        at(s - 0.24, 0.62, 2.94),
      ],
      "#0b0d0e",
    );
    for (let i = 0; i < 4; i++)
      line(
        ctx,
        at(s - 0.24, 0.63, 2.61 + i * 0.09),
        at(s + 0.24, 0.63, 2.61 + i * 0.09),
        "#5c6462",
        w(0.03),
      );
  }
  for (const b of face.boxes) {
    if (!on(b.s, b.z)) continue;
    if (b.kind === "meter") {
      box(ctx, at, edge, [b.s - 0.4, b.s + 0.4], [b.z, b.z + 1.05], 0.24, "#66706b");
      line(ctx, at(b.s, 0.245, b.z + 0.04), at(b.s, 0.245, b.z + 1.01), "#1e2525", w(0.03));
      poly(
        ctx,
        [
          at(b.s + 0.1, 0.25, b.z + 0.62),
          at(b.s + 0.32, 0.25, b.z + 0.62),
          at(b.s + 0.21, 0.25, b.z + 0.84),
        ],
        "#d8b13a",
      );
      for (const d of [-0.22, 0.2])
        line(ctx, at(b.s + d, 0.05, b.z + 1.05), at(b.s + d, 0.05, 2.8), "#3f4746", w(0.06));
      continue;
    }
    box(ctx, at, edge, [b.s - 0.44, b.s + 0.44], [b.z, b.z + 0.56], 0.42, "#a3a79f");
    round(ctx, at, b.s - 0.1, 0.43, b.z + 0.28, 0.22, "#2a3031");
    round(ctx, at, b.s - 0.1, 0.43, b.z + 0.28, 0.07, "#7b8380");
    for (const a of [0.4, 1.45, 2.5])
      line(
        ctx,
        at(b.s - 0.1 + Math.cos(a) * 0.2, 0.435, b.z + 0.28 + Math.sin(a) * 0.2),
        at(b.s - 0.1 - Math.cos(a) * 0.2, 0.435, b.z + 0.28 - Math.sin(a) * 0.2),
        "#6b7371",
        w(0.03),
      );
    for (let i = 0; i < 4; i++)
      line(
        ctx,
        at(b.s + 0.18, 0.43, b.z + 0.12 + i * 0.1),
        at(b.s + 0.38, 0.43, b.z + 0.12 + i * 0.1),
        "#565e5b",
        w(0.028),
      );
    for (const d of [-0.34, 0.34])
      line(ctx, at(b.s + d, 0, b.z - 0.22), at(b.s + d, 0.42, b.z), "#2d3434", w(0.045));
  }
  if (face.escape !== undefined && on(face.escape, face.height))
    paintEscape(ctx, face, at, ppm, face.escape);
  for (const l of face.lamps) {
    if (!on(l.s, l.z)) continue;
    if (l.kind === "bulkhead") {
      box(ctx, at, edge, [l.s - 0.62, l.s + 0.62], [2.34, 2.4], 0.62, "#59615e");
      box(ctx, at, edge, [l.s - 0.17, l.s + 0.17], [l.z - 0.1, l.z + 0.1], 0.22, "#3c4342");
      continue;
    }
    if (l.kind === "shade") {
      line(ctx, at(l.s, 0, l.z + 0.1), at(l.s, 0.12, l.z + 0.42), "#2b3231", w(0.055));
      line(ctx, at(l.s, 0.12, l.z + 0.42), at(l.s, l.out, l.z + 0.36), "#2b3231", w(0.055));
      line(ctx, at(l.s, l.out, l.z + 0.36), at(l.s, l.out, l.z + 0.16), "#2b3231", w(0.055));
      const p = at(l.s, l.out, l.z);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, w(0.33), w(0.17), 0, 0, Math.PI);
      ctx.quadraticCurveTo(p.x - w(0.26), p.y - w(0.24), p.x, p.y - w(0.26));
      ctx.quadraticCurveTo(p.x + w(0.26), p.y - w(0.24), p.x + w(0.33), p.y);
      ctx.fillStyle = "#3f5a54";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, w(0.33), w(0.17), 0, 0, Math.PI * 2);
      ctx.fillStyle = "#d9ceb0";
      ctx.fill();
      continue;
    }
    for (const d of [-0.2, 0.2])
      line(ctx, at(l.s, 0, l.z - 0.4 + d), at(l.s, l.out, l.z + 0.12), "#343b3b", w(0.05));
    box(
      ctx,
      at,
      edge,
      [l.s - 0.46, l.s + 0.46],
      [l.z - 0.12, l.z + 0.3],
      l.out + 0.24,
      "#59625f",
      l.out - 0.06,
    );
    poly(
      ctx,
      [
        at(l.s - 0.4, l.out + 0.25, l.z - 0.08),
        at(l.s + 0.4, l.out + 0.25, l.z - 0.08),
        at(l.s + 0.4, l.out + 0.25, l.z + 0.24),
        at(l.s - 0.4, l.out + 0.25, l.z + 0.24),
      ],
      "#e8eef0",
    );
  }
  if (face.sign && on(face.sign.s, face.sign.z)) {
    const { s, z } = face.sign;
    poly(
      ctx,
      [
        at(s - 0.5, 0.1, z - 0.12),
        at(s + 0.5, 0.1, z - 0.12),
        at(s + 0.5, 0.1, z + 2.3),
        at(s - 0.5, 0.1, z + 2.3),
      ],
      "#14181c",
    );
    line(ctx, at(s - 0.5, 0.1, z + 2.3), at(s + 0.5, 0.1, z + 2.3), "#6b7577", w(0.05));
    for (const stroke of TUBES)
      line2(ctx, at, s, z, stroke, mix(face.sign.color, "#ffffff", 0.35), w(0.07));
  }
}

/** 出口: the way out, in glass tube, over an arrow back down to the door. */
const TUBES: readonly (readonly [number, number][])[] = [
  [
    [0, 2.14],
    [0, 1.18],
  ],
  [
    [-0.24, 2.0],
    [-0.24, 1.68],
    [0.24, 1.68],
    [0.24, 2.0],
  ],
  [
    [-0.32, 1.52],
    [-0.32, 1.18],
    [0.32, 1.18],
    [0.32, 1.52],
  ],
  [
    [-0.27, 1.0],
    [-0.27, 0.48],
    [0.27, 0.48],
    [0.27, 1.0],
    [-0.27, 1.0],
  ],
  [
    [0, 0.32],
    [0, 0.0],
  ],
  [
    [-0.16, 0.15],
    [0, 0.0],
    [0.16, 0.15],
  ],
];
function line2(
  ctx: Context,
  at: FacePoint,
  s: number,
  z: number,
  points: readonly (readonly [number, number])[],
  color: string,
  width: number,
) {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const p = at(s + x, 0.16, z + y);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke();
}

function paintEscape(ctx: Context, face: BackFace, at: FacePoint, ppm: number, s: number) {
  const w = (metres: number) => Math.max(0.4, metres * ppm);
  const iron = face.look.state === "kept" ? "#39413f" : "#4a3f38";
  const pale = mix(iron, "#c7b8a6", 0.42);
  const half = 1.55,
    out = 0.95;
  const levels = [0, 1, 2].map((k) => 3.2 + k * face.storey).filter((z) => z < face.height - 1);
  // Its shadow on the wall first, so it stands off it.
  for (const z of levels)
    poly(
      ctx,
      [
        at(s - half, 0.01, z - 0.75),
        at(s + half, 0.01, z - 0.75),
        at(s + half, 0.01, z),
        at(s - half, 0.01, z),
      ],
      "#00000059",
    );
  for (const [i, z] of levels.entries()) {
    const next = levels[i + 1];
    if (next !== undefined)
      for (const o of [0.3, 0.72]) {
        const [a, b] = [at(s - 1.1, o, z), at(s + 1.1, o, next)];
        line(ctx, a, b, iron, w(0.07));
        if (o > 0.5)
          for (let k = 1; k < 9; k++) {
            const t = k / 9;
            const [p, q] = [
              at(s - 1.1 + 2.2 * t, 0.3, z + (next - z) * t),
              at(s - 1.1 + 2.2 * t, 0.72, z + (next - z) * t),
            ];
            line(ctx, p, q, pale, w(0.04));
          }
      }
    poly(
      ctx,
      [at(s - half, 0, z), at(s + half, 0, z), at(s + half, out, z), at(s - half, out, z)],
      veil(iron, 0.9),
    );
    for (let k = 0; k <= 12; k++) {
      const x = s - half + (k / 12) * half * 2;
      line(ctx, at(x, 0.04, z), at(x, out, z), veil(pale, 0.55), w(0.022));
    }
    poly(
      ctx,
      [
        at(s - half, out, z - 0.12),
        at(s + half, out, z - 0.12),
        at(s + half, out, z),
        at(s - half, out, z),
      ],
      iron,
    );
    line(ctx, at(s - half, out, z), at(s + half, out, z), pale, w(0.03));
    for (const d of [-half, half])
      line(ctx, at(s + d, 0, z - 0.7), at(s + d, out, z - 0.06), iron, w(0.05));
    // The rail, all the way round it.
    for (const up of [0.5, 0.95]) {
      line(
        ctx,
        at(s - half, out, z + up),
        at(s + half, out, z + up),
        up > 0.9 ? pale : iron,
        w(0.04),
      );
      for (const d of [-half, half])
        line(ctx, at(s + d, 0, z + up), at(s + d, out, z + up), iron, w(0.04));
    }
    for (let k = 0; k <= 10; k++) {
      const x = s - half + (k / 10) * half * 2;
      line(ctx, at(x, out, z), at(x, out, z + 0.95), iron, w(k % 5 ? 0.022 : 0.05));
    }
  }
  // The last ladder, pulled up out of reach.
  const foot = levels[0]!;
  for (const d of [-0.2, 0.2])
    line(
      ctx,
      at(s + 1.1 + d, out + 0.03, foot - 0.75),
      at(s + 1.1 + d, out + 0.03, foot + 1.1),
      pale,
      w(0.045),
    );
  for (let z = foot - 0.65; z < foot + 1; z += 0.27)
    line(ctx, at(s + 0.9, out + 0.03, z), at(s + 1.3, out + 0.03, z), pale, w(0.035));
}

/* ------------------------------------------------------------------ what they give off */

const WARM: Rgb = [1, 0.66, 0.34];
const WHITE: Rgb = [0.86, 0.95, 1];
type Shine = { color: Rgb; intensity: number; radius: number; reach: number };
/** How strongly each lamp burns, and how far out in front of the wall its pool lies. */
function shine(face: BackFace, kind: BackFace["lamps"][number]["kind"]): Shine | null {
  const { light, hour } = face.look;
  if (hour === "day" || light === "dark") return null;
  if (kind === "flood") return { color: WHITE, intensity: 0.92, radius: 9.5, reach: 3.4 };
  if (kind === "shade") return { color: WARM, intensity: 1.05, radius: 6, reach: 1.1 };
  return {
    color: WARM,
    intensity: light === "lamps" ? 0.95 : 0.5,
    radius: light === "lamps" ? 4.8 : 3.2,
    reach: 0.9,
  };
}

/** The pools on the ground, and the same lights at their own height for the walls. */
export function backLights(faces: readonly BackFace[]): {
  ground: GroundLight[];
  walls: PointLight[];
} {
  const ground: GroundLight[] = [],
    walls: PointLight[] = [];
  for (const face of faces) {
    const { world } = edgeFrame(face.structure.rect, face.edge);
    const add = (s: number, out: number, z: number, { color, intensity, radius, reach }: Shine) => {
      ground.push({ kind: "pool", centre: world(s, reach), radius, color, intensity, sourceZ: z });
      walls.push({
        at: world(s, Math.max(out, 0.4)),
        z,
        radius: radius * 0.86,
        color,
        intensity: intensity * 0.72,
      });
    };
    for (const l of face.lamps) {
      const given = shine(face, l.kind);
      if (given) add(l.s, l.out, l.z, given);
    }
    for (const p of face.look.hour === "day" ? [] : (face.screens ?? []))
      add(p.s, 0.5, p.z + p.h / 2, {
        color: lightOf(p.color),
        intensity: 0.7,
        radius: 7.5,
        reach: 2.4,
      });
    if (face.sign) {
      const day = face.look.hour === "day";
      add(face.sign.s, 0.5, face.sign.z + 1, {
        color: lightOf(face.sign.color),
        intensity: day ? 0.16 : 0.95,
        radius: 7,
        reach: 1.2,
      });
    }
  }
  return { ground, walls };
}

/** The lit parts themselves: bulbs, tubes and rooms with somebody in. */
export function paintFittingGlow(
  ctx: Context,
  face: BackFace,
  at: FacePoint,
  ppm: number,
  clip: { s0: number; s1: number; zMax: number } = { s0: -99, s1: 999, zMax: 99 },
) {
  const on = (s: number, z: number) => s >= clip.s0 && s < clip.s1 && z <= clip.zMax;
  const halo = (p: Point, r: number, color: string, power: number) => {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * ppm);
    g.addColorStop(0, veil(color, power));
    g.addColorStop(1, veil(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r * ppm, p.y - r * ppm, r * ppm * 2, r * ppm * 2);
  };
  for (const w of face.windows) {
    if (!w.lit || !on((w.s0 + w.s1) / 2, w.z1)) continue;
    halo(at((w.s0 + w.s1) / 2, 0, (w.z0 + w.z1) / 2), 1.5, w.lit, 0.13);
    poly(
      ctx,
      [at(w.s0, 0, w.z0), at(w.s1, 0, w.z0), at(w.s1, 0, w.z1), at(w.s0, 0, w.z1)],
      veil(w.lit, 0.3),
    );
  }
  for (const l of face.lamps) {
    const given = shine(face, l.kind);
    if (!given || !on(l.s, l.z)) continue;
    const color = l.kind === "flood" ? "#e6f4ff" : "#ffd08a";
    const p =
      l.kind === "flood"
        ? at(l.s, l.out + 0.25, l.z + 0.08)
        : at(l.s, l.kind === "bulkhead" ? 0.23 : l.out, l.z);
    halo(p, l.kind === "flood" ? 1.5 : 0.95, color, 0.42);
    ctx.beginPath();
    ctx.ellipse(
      p.x,
      p.y,
      (l.kind === "flood" ? 0.36 : 0.2) * ppm,
      (l.kind === "flood" ? 0.15 : 0.1) * ppm,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = veil(color, 0.95);
    ctx.fill();
  }
  if (
    face.finish === "panel" &&
    face.look.light !== "dark" &&
    face.look.hour === "night" &&
    clip.zMax > 3.3
  ) {
    const [a, b] = [Math.max(face.from, clip.s0), Math.min(face.to, clip.s1)];
    if (b > a) line(ctx, at(a, 0, 3.225), at(b, 0, 3.225), veil("#9fe6f5", 0.5), 0.05 * ppm);
  }
  if (face.sign && on(face.sign.s, face.sign.z)) {
    const { s, z, color } = face.sign;
    halo(at(s, 0.16, z + 1.1), 2.1, color, 0.3);
    for (const stroke of TUBES) {
      line2(ctx, at, s, z, stroke, veil(color, 0.35), 0.2 * ppm);
      line2(ctx, at, s, z, stroke, veil(color, 0.95), 0.085 * ppm);
      line2(ctx, at, s, z, stroke, "#fff4fbd0", 0.03 * ppm);
    }
  }
}
