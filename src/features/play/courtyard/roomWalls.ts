/** The walls of a named place: its finish, and what hangs on it. Drawn on the saved
 * wall's own two faces in metres, so nothing here is wider, taller or nearer than the
 * wall that is already there. */
import type { Point, SceneStructure } from "@/engine";
import { painter, type Project } from "./composedPainter";
import { mix, shade, tones, veil, type PlaceLook } from "./placeLook";
import { fillMaterial, type MaterialSet } from "./surfaceMaterials";
import { HANGINGS, type Fill, type Hung } from "./wallHangings";

type Context = CanvasRenderingContext2D;
export type WallFace = {
  /** Foot left, foot right, head right, head left. */
  quad: readonly Point[];
  /** Where this piece starts along the wall, and how long and high it is, in metres. */
  start: number;
  length: number;
  height: number;
  /** 1 on the face turned to the light; less on the one turned away. */
  tone: number;
  section: number;
};

/** One number between 0 and 1 for a place on a wall, the same every time. */
const pick = (n: number) => {
  const v = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
};

/** x runs along the wall, z up it, both in metres. */
function onFace(ctx: Context, { quad, length, height }: WallFace, draw: (fill: Fill) => void) {
  const [a, b, , d] = quad as [Point, Point, Point, Point];
  ctx.save();
  ctx.transform(
    (b.x - a.x) / length,
    (b.y - a.y) / length,
    (d.x - a.x) / height,
    (d.y - a.y) / height,
    a.x,
    a.y,
  );
  ctx.beginPath();
  ctx.rect(0, 0, length, height);
  ctx.clip();
  draw((x, z, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, z, w, h);
  });
  ctx.restore();
}

function disc(ctx: Context, x: number, z: number, r: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, z, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
function stroke(ctx: Context, points: number[][], color: string, width: number) {
  ctx.beginPath();
  points.forEach(([x, z], i) => (i ? ctx.lineTo(x!, z!) : ctx.moveTo(x!, z!)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke();
}

/** Courses that line up from one piece of wall to the next. */
function courses(
  fill: Fill,
  face: WallFace,
  size: { w: number; h: number; from: number; bond: number },
  paint: (x: number, z: number, w: number, h: number, seed: number) => void,
) {
  for (let row = 0, z = size.from; z < face.height; row++, z += size.h) {
    const shift = row % 2 ? size.w * size.bond : 0;
    const first = Math.floor((face.start - shift) / size.w);
    for (let i = first; i * size.w + shift < face.start + face.length; i++)
      paint(i * size.w + shift - face.start, z, size.w, size.h, i * 31 + row * 7);
  }
}

function paintFinish(ctx: Context, fill: Fill, face: WallFace, look: PlaceLook) {
  const { length: L, height: H, tone, start } = face;
  const { finish, trim } = look.walls;
  const color = shade(look.walls.color, tone),
    lower = shade(look.walls.lower, tone);
  const dark = shade(color, 0.55),
    pale = mix(color, "#fff6e6", 0.22);
  const rail = (z: number, h: number, c: string) => {
    fill(0, z, L, h, c);
    fill(0, z + h * 0.68, L, h * 0.32, veil(mix(c, "#fff6e6", 0.4), 0.8));
    fill(0, z - 0.03, L, 0.03, "#0000005c");
  };
  switch (finish) {
    case "brick":
    case "block": {
      const brick = finish === "brick";
      const size = brick
        ? { w: 0.27, h: 0.1, from: 0, bond: 0.5 }
        : { w: 0.46, h: 0.22, from: 0, bond: 0.5 };
      fill(0, 0, L, H, shade(color, 0.62));
      courses(fill, face, size, (x, z, w, h, n) => {
        const v = pick(n);
        const c = v > 0.86 ? shade(color, 0.72) : v < 0.16 ? pale : shade(color, 0.92 + v * 0.18);
        fill(x + 0.014, z + 0.012, w - 0.028, h - 0.024, z < 0.42 ? mix(c, lower, 0.72) : c);
        fill(x + 0.014, z + h - 0.026, w - 0.028, 0.013, "#fff2de26");
      });
      break;
    }
    case "tile": {
      fill(0, 0, L, H, shade(color, 0.7));
      courses(fill, face, { w: 0.2, h: 0.2, from: 0, bond: 0 }, (x, z, w, h, n) => {
        const low = z < 0.55;
        const v = pick(n);
        const c = low ? lower : color;
        fill(x + 0.01, z + 0.01, w - 0.02, h - 0.02, shade(c, 0.93 + v * 0.16));
        fill(x + 0.03, z + h - 0.055, w * 0.45, 0.018, "#ffffff3d");
        if (v > 0.95) fill(x + 0.03, z + 0.02, 0.06, h - 0.05, "#1a14104d");
      });
      fill(0, 0.6, L, 0.035, shade(trim, 0.62 * tone));
      break;
    }
    case "timber": {
      for (let x = -((start % 0.24) + 0.24); x < L; x += 0.24) {
        const v = pick(Math.round((x + start) / 0.24));
        fill(x, 0.62, 0.24, H, shade(color, 0.9 + v * 0.2));
        fill(x, 0.62, 0.018, H, "#0b0705a0");
        fill(x + 0.018, 0.62, 0.012, H, "#ffe6c21c");
      }
      fill(0, 0, L, 0.62, lower);
      for (let x = 0.05; x < L - 0.1; x += 0.5) {
        const w = Math.min(0.42, L - x - 0.05);
        fill(x, 0.13, w, 0.4, shade(lower, 0.66));
        fill(x + 0.035, 0.16, w - 0.07, 0.33, shade(lower, 1.22));
        fill(x + 0.035, 0.465, w - 0.07, 0.022, "#ffe4bd3a");
      }
      rail(0.6, 0.07, shade(color, 1.1));
      rail(H - 0.1, 0.07, shade(color, 1.02));
      break;
    }
    case "logs":
      for (let z = 0; z < H; z += 0.2) {
        const g = ctx.createLinearGradient(0, z, 0, z + 0.2);
        g.addColorStop(0, shade(color, 0.42));
        g.addColorStop(0.55, shade(color, 1.05));
        g.addColorStop(0.85, mix(shade(color, 1.2), "#fff0d8", 0.12));
        g.addColorStop(1, shade(color, 0.7));
        ctx.fillStyle = g;
        ctx.fillRect(0, z, L, 0.2);
        for (let i = 0; i < 4; i++) {
          const x = pick(start * 3 + z * 17 + i) * L;
          fill(x, z + 0.05 + 0.08 * pick(i + z), 0.18 + pick(i * 5) * 0.4, 0.009, "#1c0f0855");
        }
      }
      fill(0, 0, 0.12, H, shade(lower, 0.95));
      fill(0.09, 0, 0.03, H, "#ffe4bd24");
      break;
    case "plaster": {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, veil(dark, 0.35));
      g.addColorStop(0.6, veil(dark, 0));
      g.addColorStop(1, veil(pale, 0.34));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, L, H);
      for (let i = 0; i < 3; i++) {
        const x = pick(start + i * 3.7) * L;
        fill(x, 0.6 + pick(start + i) * 0.5, 0.22, 0.05, veil(pale, 0.16));
      }
      fill(0, 0, L, 0.46, lower);
      for (let x = 0.04; x < L; x += 0.33) fill(x, 0.06, 0.27, 0.33, shade(lower, 1.18));
      rail(0.45, 0.06, shade(trim, 0.62 * tone));
      fill(0, H - 0.09, L, 0.045, shade(trim, 0.56 * tone));
      break;
    }
    case "stone":
      fill(0, 0, L, H, shade(color, 0.6));
      courses(fill, face, { w: 0.78, h: 0.36, from: 0.26, bond: 0.5 }, (x, z, w, h, n) => {
        const v = pick(n);
        fill(x + 0.016, z + 0.016, w - 0.032, h - 0.032, shade(color, 0.88 + v * 0.22));
        fill(x + 0.016, z + h - 0.042, w - 0.032, 0.018, "#ffffff2e");
        fill(x + 0.06 + v * 0.3, z + 0.08, 0.16, 0.012, "#0000002b");
      });
      fill(0, 0, L, 0.26, lower);
      rail(0.24, 0.05, shade(lower, 1.35));
      rail(H - 0.12, 0.08, shade(color, 1.12));
      fill(0, H - 0.15, L, 0.02, shade(trim, 0.6 * tone));
      break;
    case "concrete":
      for (let z = 0.1; z < H; z += 0.23) fill(0, z, L, 0.012, "#00000033");
      fill(0, 0, 0.018, H, "#00000058");
      fill(0.018, 0, 0.012, H, "#ffffff1f");
      for (const x of [0.4, 1.4]) for (const z of [0.55, 1.08]) disc(ctx, x, z, 0.028, "#0000005e");
      for (let i = 0; i < 3; i++)
        fill(pick(start + i * 5.3) * L, 0.2, 0.05 + pick(i) * 0.1, 0.9, "#1b16122a");
      fill(0, 0, L, 0.34, veil(lower, 0.82));
      fill(0, 0.34, L, 0.035, veil(shade(trim, 0.7 * tone), 0.75));
      break;
    case "drape": {
      for (let x = -(start % 0.17); x < L; x += 0.17) {
        const g = ctx.createLinearGradient(x, 0, x + 0.17, 0);
        g.addColorStop(0, shade(color, 0.42));
        g.addColorStop(0.45, shade(color, 1.3));
        g.addColorStop(0.7, color);
        g.addColorStop(1, shade(color, 0.42));
        ctx.fillStyle = g;
        ctx.fillRect(x, 0.06, 0.171, H);
      }
      fill(0, 0, L, 0.09, lower);
      fill(0, 0.08, L, 0.03, shade(trim, 0.72 * tone));
      fill(0, H - 0.24, L, 0.24, lower);
      for (let x = 0.02; x < L; x += 0.1) fill(x, H - 0.29, 0.055, 0.075, shade(trim, 0.7 * tone));
      fill(0, H - 0.2, L, 0.025, shade(trim, 0.85 * tone));
      break;
    }
    case "mirror":
    case "smooth": {
      const glass = finish === "mirror";
      const g = ctx.createLinearGradient(0, 0, L, H);
      g.addColorStop(0, shade(color, glass ? 0.55 : 0.84));
      g.addColorStop(0.42, shade(color, glass ? 1.35 : 1.06));
      g.addColorStop(0.5, shade(color, glass ? 0.7 : 1));
      g.addColorStop(1, shade(color, glass ? 1.15 : 0.92));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, L, H);
      if (glass)
        for (const x of [0.25, 0.9, 1.5]) {
          ctx.save();
          ctx.transform(1, 0, 0.35, 1, x, 0);
          fill(0, 0, 0.1, H, "#ffffff2b");
          fill(0.14, 0, 0.03, H, "#ffffff36");
          ctx.restore();
        }
      for (let x = 0; x < L; x += 1) {
        fill(x, 0, 0.014, H, "#04070d70");
        fill(x + 0.014, 0, 0.012, H, "#ffffff45");
      }
      fill(0, 0, L, 0.2, lower);
      fill(0, 0.2, L, 0.03, shade(trim, 0.8 * tone));
      fill(0, H - 0.07, L, 0.025, shade(trim, 0.8 * tone));
      break;
    }
    case "shoji": {
      const post = lower;
      fill(0, 0.38, L, H, mix(color, "#fff3dc", 0.1));
      for (let x = 0.08; x < L; x += 0.24) fill(x, 0.38, 0.02, H, shade(post, 0.9));
      for (let z = 0.6; z < H - 0.1; z += 0.23) fill(0, z, L, 0.02, shade(post, 0.9));
      fill(0, 0, L, 0.38, shade(post, 1.12));
      for (let x = 0; x < L; x += 0.31) fill(x, 0, 0.016, 0.38, "#0000004d");
      rail(0.36, 0.06, post);
      rail(H - 0.12, 0.1, post);
      for (let x = -(start % 1); x < L; x += 1) {
        fill(x, 0, 0.11, H, post);
        fill(x + 0.085, 0, 0.02, H, "#ffe4bd2e");
      }
      break;
    }
    case "hull":
    case "plates": {
      const w = finish === "hull" ? 1 : 0.8;
      for (let x = -(start % w); x < L; x += w) {
        const v = pick(Math.round((x + start) / w));
        fill(x, 0, w, H, shade(color, 0.86 + v * 0.26));
        fill(x, 0, 0.022, H, "#0000006b");
        fill(x + 0.022, 0, 0.016, H, "#ffffff30");
        for (let z = 0.08; z < H; z += 0.16)
          for (const at of [0.07, w - 0.05]) {
            disc(ctx, x + at, z, 0.022, "#00000066");
            disc(ctx, x + at - 0.005, z + 0.007, 0.014, "#ffffff52");
          }
      }
      if (finish === "hull") {
        fill(0, 0, L, 0.4, veil(lower, 0.86));
        for (let i = 0; i < 4; i++)
          fill(pick(start + i) * L, 0.36, 0.04, 0.1 + pick(i + start) * 0.4, veil(lower, 0.5));
        rail(0.7, 0.05, shade(color, 1.2));
      } else {
        fill(0, 0.66, L, 0.03, "#00000066");
        fill(0, 0.69, L, 0.014, "#ffffff30");
        for (let i = 0; i < 3; i++)
          stroke(
            ctx,
            [
              [pick(start + i * 2) * L, 0.2 + pick(i) * 0.7],
              [pick(start + i * 2) * L + 0.25, 0.28 + pick(i) * 0.7],
            ],
            "#d9dde03d",
            0.014,
          );
        fill(0, 0, L, 0.16, lower);
      }
      break;
    }
    case "panel": {
      fill(0, 0.05, L, 0.42, lower);
      fill(0, 0.45, L, 0.13, shade(trim, 0.5 * tone));
      fill(0, 0.58, L, 0.02, shade(trim, tone));
      fill(0, H - 0.17, L, 0.17, shade(lower, 0.8));
      fill(0, H - 0.09, L, 0.03, "#aab4ba70");
      for (const x of [0.08, L - 0.12])
        for (const z of [0.26, 1.1]) {
          disc(ctx, x, z, 0.03, "#00000066");
          disc(ctx, x, z + 0.008, 0.018, "#d2dbdc99");
        }
      fill(0, 0, 0.09, H, shade(lower, 0.75));
      fill(0.09, 0, 0.03, H, "#c8d0d248");
      break;
    }
  }
  // The same soft dirt and light on all of them, so the foot sits on the floor.
  const foot = ctx.createLinearGradient(0, 0, 0, 0.5);
  foot.addColorStop(0, "#0403078f");
  foot.addColorStop(1, "#04030700");
  ctx.fillStyle = foot;
  ctx.fillRect(0, 0, L, 0.5);
  fill(0, H - 0.02, L, 0.02, "#fff6e640");
}

/** A frame and what is in it, about the middle of a two-metre piece. */
const frame = (fill: Fill, x: number, z: number, w: number, h: number, c: string) => {
  fill(x - 0.03, z - 0.05, w + 0.06, h + 0.06, "#00000059");
  fill(x - 0.03, z - 0.03, w + 0.06, h + 0.06, c);
  fill(x - 0.03, z + h + 0.012, w + 0.06, 0.018, "#fff0d060");
};
const HALO = (ctx: Context, x: number, z: number, r: number, color: string, power: number) => {
  const g = ctx.createRadialGradient(x, z, 0, x, z, r);
  g.addColorStop(0, veil(color, power));
  g.addColorStop(1, veil(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, z - r, r * 2, r * 2);
};
/** Everything here is drawn twice: once as painted, and once, `lit`, as only the light it gives. */
const DECOR: Record<PlaceLook["walls"]["decor"][number], Hung> = {
  ...HANGINGS,
  pictures(_ctx, fill, look, lit, seed) {
    if (lit) return;
    const wood = shade(look.wood, 0.8);
    for (const [i, [x, z, w, h]] of (
      [
        [0.3, 0.8, 0.3, 0.38],
        [0.78, 0.74, 0.4, 0.3],
        [0.8, 1.1, 0.22, 0.18],
        [1.36, 0.8, 0.28, 0.4],
      ] as const
    ).entries()) {
      frame(fill, x, z, w, h, wood);
      const v = pick(seed * 5 + i);
      fill(x, z, w, h, v > 0.5 ? "#8d8064" : "#6c6656");
      fill(x + w * 0.15, z, w * 0.28, h * 0.62, "#2c2620c0");
      fill(x + w * 0.5, z, w * 0.3, h * 0.52, "#3c332ac0");
      fill(x, z + h * 0.72, w, h * 0.28, "#c9bb965e");
    }
  },
  gilt(ctx, fill, look, lit, seed) {
    if (lit) return;
    const gold = look.metal;
    frame(fill, 0.55, 0.7, 0.9, 0.5, gold);
    fill(0.53, 0.68, 0.94, 0.54, shade(gold, 0.7));
    fill(0.6, 0.75, 0.8, 0.4, shade(look.walls.color, 0.7));
    disc(ctx, 0.9 + pick(seed) * 0.2, 1, 0.1, "#c79b78");
    fill(0.84, 0.75, 0.34, 0.18, "#7a2a38");
    for (const x of [0.55, 1.45]) for (const z of [0.7, 1.2]) disc(ctx, x, z, 0.05, gold);
  },
  murals(ctx, fill, look, lit) {
    if (lit) return;
    frame(fill, 0.35, 0.66, 1.3, 0.56, look.metal);
    const g = ctx.createLinearGradient(0, 0.66, 0, 1.22);
    g.addColorStop(0, "#4b5a34");
    g.addColorStop(0.45, "#7d8a52");
    g.addColorStop(0.55, "#a8905a");
    g.addColorStop(1, "#6f8fa0");
    ctx.fillStyle = g;
    ctx.fillRect(0.35, 0.66, 1.3, 0.56);
    for (const [x, r] of [
      [0.6, 0.1],
      [1.35, 0.13],
      [1.15, 0.07],
    ] as const)
      disc(ctx, x, 0.92, r, "#37502c");
    fill(0.86, 0.8, 0.16, 0.18, "#d8c9a4");
  },
  mirrors(ctx, fill, look, lit) {
    if (lit) return HALO(ctx, 1, 0.95, 0.6, look.light, 0.12);
    frame(fill, 0.6, 0.62, 0.8, 0.6, look.metal);
    const g = ctx.createLinearGradient(0.6, 0.62, 1.4, 1.22);
    g.addColorStop(0, "#26303c");
    g.addColorStop(0.45, "#93a2b0");
    g.addColorStop(0.55, "#4c5a68");
    g.addColorStop(1, mix("#7d8b98", look.walls.trim, 0.4));
    ctx.fillStyle = g;
    ctx.fillRect(0.6, 0.62, 0.8, 0.6);
  },
  screens(ctx, fill, look, lit, seed) {
    const tint = pick(seed) > 0.5 ? look.walls.trim : (look.stage?.[1] ?? look.door);
    if (lit) {
      HALO(ctx, 1, 0.95, 1, tint, 0.3);
      fill(0.5, 0.68, 1, 0.52, veil(tint, 0.62));
    } else {
      fill(0.45, 0.63, 1.1, 0.62, "#0c0f16");
      fill(0.5, 0.68, 1, 0.52, mix(tint, "#0d1020", 0.45));
    }
    // One face, or one line of play, never the same twice along a wall.
    const bright = lit ? veil("#ffffff", 0.4) : mix(tint, "#ffffff", 0.45);
    disc(ctx, 0.72 + pick(seed + 3) * 0.5, 0.97, 0.13, bright);
    fill(0.6 + pick(seed + 3) * 0.5, 0.68, 0.3, 0.17, bright);
    for (let i = 0; i < 6; i++) fill(0.5, 0.7 + i * 0.09, 1, 0.02, lit ? "#00000040" : "#05070d6b");
  },
  tanks(ctx, fill, look, lit, seed) {
    const c = look.glow ?? look.walls.trim;
    for (const x of [0.28, 0.8, 1.32]) {
      if (lit) {
        HALO(ctx, x + 0.2, 0.75, 0.6, c, 0.34);
        fill(x, 0.22, 0.4, 0.98, veil(c, 0.5));
      } else {
        fill(x - 0.04, 0.16, 0.48, 1.1, shade(look.metal, 0.5));
        const g = ctx.createLinearGradient(0, 0.2, 0, 1.2);
        g.addColorStop(0, shade(c, 0.35));
        g.addColorStop(1, shade(c, 0.8));
        ctx.fillStyle = g;
        ctx.fillRect(x, 0.22, 0.4, 0.98);
      }
      // A shape in the light: a fish, or somebody who used to be a patient.
      const z = 0.45 + pick(seed + x * 7) * 0.4;
      ctx.beginPath();
      ctx.ellipse(x + 0.2, z, 0.12, 0.055, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = lit ? "#ffffff66" : mix(c, "#ffffff", 0.35);
      ctx.fill();
      for (let i = 0; i < 4; i++)
        disc(ctx, x + 0.08 + pick(i + x) * 0.25, 0.4 + pick(i * 3 + x) * 0.7, 0.014, "#ffffff80");
    }
  },
  backlit(ctx, fill, look, lit) {
    const c = look.glow ?? look.light;
    for (const z of [0.46, 0.84]) {
      if (lit) {
        const g = ctx.createLinearGradient(0, z, 0, z + 0.32);
        g.addColorStop(0, veil(c, 0.72));
        g.addColorStop(1, veil(c, 0.08));
        ctx.fillStyle = g;
        ctx.fillRect(0.14, z, 1.72, 0.32);
      } else {
        fill(0.12, z - 0.04, 1.76, 0.38, shade(look.metal, 0.62));
        fill(0.14, z, 1.72, 0.32, mix(look.walls.color, "#ffffff", 0.4));
        fill(0.12, z - 0.04, 1.76, 0.04, mix(look.metal, "#ffffff", 0.4));
      }
      for (let i = 0; i < 9; i++) {
        const x = 0.22 + i * 0.19,
          h = 0.13 + pick(i + z * 9) * 0.12;
        const b = i % 2 ? look.bottles[0] : look.bottles[1];
        if (lit) fill(x, z, 0.03, h, "#ffffff70");
        else {
          fill(x, z, 0.09, h * 0.7, veil(b, 0.9));
          fill(x + 0.03, z, 0.03, h, veil(mix(b, "#ffffff", 0.4), 0.95));
        }
      }
    }
  },
  neon(ctx, _fill, look, lit, seed) {
    const c = pick(seed) > 0.6 && look.glow ? look.glow : look.walls.trim;
    // A bent-tube sign: a loop, a rising stroke and a tail, with a bar beneath. It is
    // the shape of a sign and never letters: a word nobody can read is worse than none.
    const loop: number[][] = [];
    for (let i = 0; i <= 20; i++) {
      const a = 0.5 + (i / 20) * Math.PI * 1.75;
      loop.push([0.72 + Math.cos(a) * 0.2, 0.98 - Math.sin(a) * 0.17]);
    }
    const tail: number[][] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      tail.push([0.98 + t * 0.56, 0.86 + Math.sin(t * Math.PI * 1.5) * 0.17 + t * 0.12]);
    }
    const under = [
      [0.5, 0.68],
      [1.52, 0.68],
    ];
    if (lit) HALO(ctx, 1, 0.92, 1, c, 0.42);
    for (const line of [loop, tail, under]) {
      if (lit) {
        stroke(ctx, line, veil(c, 0.42), 0.13);
        stroke(ctx, line, c, 0.05);
        stroke(ctx, line, "#fff4ec", 0.018);
      } else stroke(ctx, line, mix(c, "#ffffff", 0.25), 0.05);
    }
  },
  vents(_ctx, fill, look, lit) {
    if (lit) return;
    fill(0.45, 0.66, 1.1, 0.5, shade(look.metal, 0.5));
    for (let i = 0; i < 6; i++) {
      fill(0.5, 0.7 + i * 0.075, 1, 0.04, "#0a0e13");
      fill(0.5, 0.735 + i * 0.075, 1, 0.014, veil(look.metal, 0.9));
    }
  },
  posters(_ctx, fill, look, lit, seed) {
    if (lit) return;
    const inks = [look.walls.trim, "#d9cba6", "#c8432f", "#3c5a6a", "#d8a13c"];
    for (let i = 0; i < 4; i++) {
      const x = 0.16 + i * 0.44,
        z = 0.56 + pick(seed + i * 3) * 0.18,
        h = 0.5 + pick(seed + i) * 0.12;
      const paper = inks[Math.floor(pick(seed * 3 + i) * inks.length)]!;
      fill(x + 0.02, z - 0.02, 0.36, h, "#00000052");
      fill(x, z, 0.36, h, shade(paper, 0.72));
      fill(x + 0.04, z + h * 0.42, 0.28, h * 0.42, "#16121199");
      fill(x + 0.1, z + h * 0.5, 0.15, h * 0.26, shade(paper, 0.95));
      for (let k = 0; k < 3; k++)
        fill(x + 0.05, z + 0.06 + k * 0.06, 0.26 - k * 0.05, 0.026, "#16121199");
      if (pick(seed + i * 9) > 0.6) fill(x + 0.24, z, 0.12, 0.14, shade(look.walls.color, 0.8));
    }
  },
  prints(ctx, fill, look, lit, seed) {
    if (lit) return;
    for (const [i, x] of [0.34, 1.16].entries()) {
      fill(x - 0.02, 0.46, 0.54, 0.8, "#00000045");
      fill(x, 0.48, 0.5, 0.78, "#d9c8a0");
      disc(ctx, x + 0.25, 1, 0.14, i ? "#b8392c" : "#e9dcc0");
      fill(x + 0.1, 0.55, 0.3, 0.26, pick(seed + i) > 0.5 ? "#2f3f5a" : "#8f2a26");
      fill(x + 0.18, 0.78, 0.14, 0.13, "#1d1615");
      fill(x + 0.42, 0.62, 0.035, 0.36, "#2a1a16");
      fill(x, 1.24, 0.5, 0.03, shade(look.walls.lower, 0.9));
    }
  },
  banners(ctx, fill, look, lit, seed) {
    if (lit) return;
    const cloth = look.walls.finish === "drape" ? look.metal : shade(look.walls.trim, 0.55);
    for (const x of [0.3, 1.14]) {
      ctx.beginPath();
      for (const [i, [u, z]] of [
        [x, 1.3],
        [x + 0.52, 1.3],
        [x + 0.52, 0.42],
        [x + 0.26, 0.3],
        [x, 0.42],
      ].entries())
        if (i) ctx.lineTo(u!, z!);
        else ctx.moveTo(u!, z!);
      ctx.closePath();
      ctx.fillStyle = cloth;
      ctx.fill();
      for (const u of [0.12, 0.3, 0.44]) fill(x + u, 0.44, 0.05, 0.86, "#0000002b");
      fill(x - 0.03, 1.28, 0.58, 0.04, shade(look.metal, 0.9));
      disc(ctx, x + 0.26, 0.9, 0.12, shade(look.walls.lower, 0.8));
      disc(ctx, x + 0.26, 0.9, 0.075, mix(cloth, "#ffe9c4", 0.45 + pick(seed) * 0.1));
    }
  },
  shields(ctx, fill, look, lit, seed) {
    if (lit) return;
    for (const [i, x] of [0.5, 1.35].entries()) {
      const face = pick(seed + i) > 0.5 ? "#7c2f24" : "#3a4c50";
      disc(ctx, x, 0.84, 0.31, "#00000060");
      disc(ctx, x, 0.86, 0.3, shade(look.metal, 0.9));
      disc(ctx, x, 0.86, 0.26, face);
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, 0.86, 0.26, 0, Math.PI * 2);
      ctx.clip();
      fill(x - 0.27, 0.86, 0.27, 0.27, "#c9b083");
      fill(x, 0.59, 0.27, 0.27, "#c9b083");
      ctx.restore();
      disc(ctx, x, 0.86, 0.07, "#8d8b85");
    }
    fill(0.92, 0.5, 0.025, 0.8, "#3a2a1c");
  },
  plants(ctx, fill, _look, lit, seed) {
    if (lit) return;
    fill(0.2, 0.92, 1.6, 0.05, "#3c2c1e");
    for (let i = 0; i < 46; i++) {
      const x = 0.24 + pick(seed + i) * 1.5;
      const drop = pick(seed * 2 + i * 3) * 0.5;
      ctx.beginPath();
      ctx.ellipse(x, 1.12 - drop, 0.075, 0.04, pick(i) * 3, 0, Math.PI * 2);
      ctx.fillStyle = ["#3f5f33", "#577a41", "#2f4a2b", "#7a9a54"][i % 4]!;
      ctx.fill();
    }
  },
  portholes(ctx, _fill, look, lit) {
    for (const x of [0.5, 1.5]) {
      if (lit) {
        HALO(ctx, x, 0.98, 0.5, "#7fb7d8", 0.2);
        continue;
      }
      disc(ctx, x, 0.96, 0.26, "#00000070");
      disc(ctx, x, 0.98, 0.25, tones(look.metal)[2]);
      disc(ctx, x, 0.98, 0.19, "#0d1f2c");
      disc(ctx, x - 0.04, 1.03, 0.1, "#3f6f88");
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        disc(ctx, x + Math.cos(a) * 0.22, 0.98 + Math.sin(a) * 0.22, 0.018, "#1a2124");
      }
    }
  },
  chalk(ctx, fill, look, lit, seed) {
    if (lit) return;
    frame(fill, 0.42, 0.56, 1.16, 0.68, look.wood);
    fill(0.42, 0.56, 1.16, 0.68, "#1f2a26");
    fill(0.56, 1.1, 0.6, 0.045, "#e8e4d4cc");
    for (let i = 0; i < 5; i++) {
      fill(0.5, 0.64 + i * 0.085, 0.36 + pick(seed + i) * 0.28, 0.022, "#dcd8c8a6");
      fill(1.3, 0.64 + i * 0.085, 0.14, 0.022, i % 2 ? "#e8b45cbf" : "#dcd8c8a6");
    }
    disc(ctx, 1.42, 1.1, 0.05, "#b85a3ca0");
  },
  notices(_ctx, fill, look, lit, seed) {
    if (lit) return;
    frame(fill, 0.36, 0.56, 1.28, 0.68, look.wood);
    fill(0.36, 0.56, 1.28, 0.68, "#8a6d47");
    for (let i = 0; i < 9; i++) {
      const x = 0.42 + (i % 5) * 0.24,
        z = i < 5 ? 0.92 : 0.62;
      fill(x, z + pick(seed + i) * 0.05, 0.17, 0.22, i % 4 === 2 ? "#d8b45c" : "#d8d3c2");
      fill(x + 0.03, z + 0.12, 0.1, 0.018, "#4a4a4699");
      fill(x + 0.03, z + 0.08, 0.08, 0.018, "#4a4a4699");
    }
  },
  shelf(_ctx, fill, look, lit, seed) {
    if (lit) return;
    for (const z of [0.58, 0.94]) {
      fill(0.2, z - 0.07, 1.6, 0.04, "#00000052");
      fill(0.2, z - 0.04, 1.6, 0.04, tones(look.wood)[2]);
      for (let i = 0; i < 12; i++) {
        const h = 0.15 + pick(seed + i + z * 5) * 0.12;
        const c = [look.bottles[0], look.bottles[1], "#c9bd9e", "#4a3324"][
          Math.floor(pick(seed * 7 + i + z) * 4)
        ]!;
        fill(0.25 + i * 0.128, z, 0.085, h * 0.72, c);
        fill(0.275 + i * 0.128, z, 0.035, h, shade(c, 0.85));
        fill(0.255 + i * 0.128, z + 0.02, 0.016, h * 0.55, "#ffffff4d");
      }
    }
  },
  hooks(ctx, fill, look, lit) {
    if (lit) return;
    const steel = tones(look.metal);
    fill(0.12, 1.2, 1.76, 0.045, steel[2]);
    fill(0.12, 1.19, 1.76, 0.014, "#00000070");
    for (let i = 0; i < 7; i++) {
      const x = 0.24 + i * 0.25;
      stroke(
        ctx,
        [
          [x, 1.2],
          [x, 1.0],
          [x + 0.045, 0.95],
          [x + 0.09, 1.0],
        ],
        i % 3 === 1 ? steel[0] : steel[2],
        0.026,
      );
      // Between the empty hooks: a cleaver and a saw nobody took down.
      if (i === 2) fill(x - 0.02, 0.72, 0.2, 0.24, steel[2]);
      if (i === 5) fill(x, 0.62, 0.08, 0.36, steel[0]);
    }
  },
  cues(_ctx, fill, look, lit) {
    if (lit) return;
    fill(0.36, 0.5, 1.28, 0.06, look.wood);
    fill(0.36, 1.1, 1.28, 0.05, look.wood);
    for (let i = 0; i < 7; i++) {
      const x = 0.44 + i * 0.18;
      fill(x, 0.55, 0.026, 0.72, "#c99a5c");
      fill(x, 0.55, 0.026, 0.26, i % 2 ? "#3a1c18" : "#22303a");
    }
  },
  horns(ctx, _fill, _look, lit) {
    if (lit) return;
    for (const side of [-1, 1])
      stroke(
        ctx,
        [
          [1 + side * 0.08, 1.02],
          [1 + side * 0.34, 1.0],
          [1 + side * 0.52, 1.12],
          [1 + side * 0.5, 1.28],
        ],
        "#d9ceb2",
        0.06,
      );
    ctx.beginPath();
    ctx.moveTo(0.86, 1.1);
    ctx.lineTo(1.14, 1.1);
    ctx.lineTo(1.07, 0.66);
    ctx.lineTo(0.93, 0.66);
    ctx.closePath();
    ctx.fillStyle = "#c9bd9f";
    ctx.fill();
    for (const x of [0.92, 1.08]) disc(ctx, x, 0.96, 0.034, "#201814");
  },
  arches(ctx, fill, look, lit) {
    if (lit) return HALO(ctx, 1, 0.8, 0.8, look.light, 0.16);
    for (const x of [0.36, 1, 1.64]) {
      ctx.beginPath();
      ctx.moveTo(x - 0.24, 0.52);
      ctx.lineTo(x - 0.24, 0.96);
      ctx.quadraticCurveTo(x - 0.22, 1.14, x, 1.28);
      ctx.quadraticCurveTo(x + 0.22, 1.14, x + 0.24, 0.96);
      ctx.lineTo(x + 0.24, 0.52);
      ctx.closePath();
      ctx.fillStyle = shade(look.walls.lower, 1.15);
      ctx.fill();
      ctx.strokeStyle = shade(look.walls.trim, 0.8);
      ctx.lineWidth = 0.03;
      ctx.stroke();
      // A carved screen: small diamonds, with the light of the next room behind.
      for (let i = -1; i <= 1; i++)
        for (let j = 0; j < 4; j++) {
          ctx.save();
          ctx.translate(x + i * 0.13, 0.62 + j * 0.13);
          ctx.rotate(Math.PI / 4);
          fill(-0.03, -0.03, 0.06, 0.06, veil(look.light, 0.7));
          ctx.restore();
        }
    }
  },
  moon(ctx, _fill, look, lit) {
    if (lit) {
      HALO(ctx, 1, 0.9, 0.8, look.light, 0.5);
      return disc(ctx, 1, 0.9, 0.3, veil(look.light, 0.55));
    }
    disc(ctx, 1, 0.9, 0.33, shade(look.metal, 0.8));
    disc(ctx, 1, 0.9, 0.3, "#c8d6f4");
    for (const [x, z, r] of [
      [0.9, 0.98, 0.07],
      [1.08, 0.86, 0.09],
      [0.94, 0.78, 0.05],
    ] as const)
      disc(ctx, x, z, r, "#94a8d09c");
  },
  chains(ctx, fill, look, lit) {
    if (lit) return;
    fill(0.2, 1.22, 1.6, 0.05, shade(look.metal, 0.6));
    for (const [i, x] of [0.4, 0.8, 1.2, 1.6].entries())
      for (let z = 1.18; z > 0.55 + (i % 2) * 0.2; z -= 0.075) {
        ctx.beginPath();
        ctx.ellipse(x, z, 0.02, 0.04, i, 0, Math.PI * 2);
        ctx.strokeStyle = tones(look.metal)[2];
        ctx.lineWidth = 0.016;
        ctx.stroke();
      }
  },
  shutter(_ctx, fill, look, lit) {
    if (lit) return fill(0.25, 0.02, 1.5, 0.16, veil(look.door, 0.5));
    fill(0.2, 0, 1.6, 1.3, shade(look.metal, 0.45));
    for (let z = 0.2; z < 1.2; z += 0.1) {
      fill(0.25, z, 1.5, 0.075, shade(look.metal, 0.8));
      fill(0.25, z + 0.055, 1.5, 0.02, tones(look.metal)[2]);
    }
    fill(0.25, 0.02, 1.5, 0.16, shade(look.door, 0.5));
  },
};

/** Which thing, if any, hangs on this piece. Half of a wall is left bare. */
export function decorAt(look: PlaceLook, section: number, length: number) {
  const { decor } = look.walls;
  if (length < 1.9 || !decor.length || section % 2 === 0) return undefined;
  return decor[((section - 1) / 2) % decor.length];
}

export function paintRoomWall(ctx: Context, face: WallFace, look: PlaceLook) {
  onFace(ctx, face, (fill) => {
    paintFinish(ctx, fill, face, look);
    const hung = decorAt(look, face.section, face.length);
    if (hung) {
      DECOR[hung](ctx, fill, look, false, face.section);
      if (face.tone < 1) fill(0, 0, face.length, face.height, veil("#05060d", 1 - face.tone));
    }
  });
}

/** Only what a wall gives off itself: its signs, screens, tanks and lit edges. */
export function paintRoomWallGlow(ctx: Context, face: WallFace, look: PlaceLook) {
  onFace(ctx, face, (fill) => {
    const { finish, trim } = look.walls;
    if (finish === "smooth" || finish === "mirror") {
      fill(0, 0.17, face.length, 0.09, veil(trim, 0.16));
      fill(0, 0.2, face.length, 0.03, veil(trim, 0.7));
    }
    const hung = decorAt(look, face.section, face.length);
    if (hung) DECOR[hung](ctx, fill, look, true, face.section);
  });
}

/** The two faces of a saved wall piece the camera sees, and its cut top. */
function wallFaces(s: SceneStructure, project: Project, ppm: number) {
  const r = s.rect;
  const at = (x: number, y: number, z: number) => {
    const p = project({ x, y });
    return { x: p.x, y: p.y - z * ppm };
  };
  const x2 = r.x + r.width,
    y2 = r.y + r.height;
  const face = (from: number[], to: number[], start: number, length: number, tone: number) =>
    ({
      quad: [
        at(from[0]!, from[1]!, 0),
        at(to[0]!, to[1]!, 0),
        at(to[0]!, to[1]!, s.height),
        at(from[0]!, from[1]!, s.height),
      ],
      start,
      length,
      height: s.height,
      tone,
      section: Math.floor((r.x + r.y) / 2),
    }) satisfies WallFace;
  return {
    faces: [
      face([r.x, r.y], [x2, r.y], r.x, r.width, 1),
      face([x2, r.y], [x2, y2], r.y, r.height, 0.76),
    ],
    top: [
      at(r.x, r.y, s.height),
      at(x2, r.y, s.height),
      at(x2, y2, s.height),
      at(r.x, y2, s.height),
    ],
  };
}

/** One saved piece of wall in a place's own finish. */
export function paintRoomWallPiece(
  ctx: Context,
  s: SceneStructure,
  project: Project,
  ppm: number,
  look: PlaceLook,
  materials?: MaterialSet,
) {
  const { poly, line } = painter(ctx, project);
  const { faces, top } = wallFaces(s, project, ppm);
  const finish = look.walls.finish;
  const grain = ["timber", "logs", "shoji"].includes(finish)
    ? "ash"
    : finish === "stone"
      ? "veined"
      : ["block", "brick", "concrete", "plaster"].includes(finish)
        ? "aggregate"
        : undefined;
  const key = grain && materials?.[grain] ? grain : null;
  for (const face of faces) {
    const color = shade(look.walls.color, face.tone);
    const [a, b, , d] = face.quad as [Point, Point, Point, Point];
    if (
      !fillMaterial(ctx, materials, face.quad, {
        key:
          key ??
          (["concrete", "stone", "block"].includes(look.walls.finish)
            ? "facade-concrete"
            : "painted-render"),
        basis: {
          origin: key
            ? {
                x: a.x - ((b.x - a.x) * face.start) / face.length,
                y: a.y - ((b.y - a.y) * face.start) / face.length,
              }
            : a,
          u: { x: (b.x - a.x) / face.length, y: (b.y - a.y) / face.length },
          v: { x: (d.x - a.x) / face.height, y: (d.y - a.y) / face.height },
        },
        target: color,
        strength: key ? 0.66 : 0.45,
      })
    )
      poly([...face.quad], color);
    paintRoomWall(ctx, face, look);
  }
  // Where the wall is cut: its own colour, paler than the face, edged in its trim.
  const cap = mix(shade(look.walls.color, 0.82), look.walls.lower, 0.35);
  poly(top, cap, shade(cap, 0.6));
  line(top[0]!, top[1]!, mix(cap, "#fff3de", 0.42), 1.1);
  line(top[1]!, top[2]!, mix(cap, "#fff3de", 0.2), 1);
  const foot = shade(look.walls.lower, 0.4);
  for (const { quad } of faces) line(quad[0]!, quad[1]!, foot, 1.6);
}

export function paintRoomWallLight(
  ctx: Context,
  s: SceneStructure,
  project: Project,
  ppm: number,
  look: PlaceLook,
) {
  for (const face of wallFaces(s, project, ppm).faces) paintRoomWallGlow(ctx, face, look);
}
