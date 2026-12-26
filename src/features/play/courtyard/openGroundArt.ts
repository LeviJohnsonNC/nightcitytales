/** What open ground is made of: grass, dirt, planks, water off the edge of a dock, a city a
 * long way down off the edge of a roof.
 *
 * The map (`openGround.ts`) says where anybody can walk. This is the paint under it, laid
 * once over everything the board would otherwise draw there, and the lights that belong to
 * it: windows below, colour on the water, a strip along a path. Nothing here is in anybody's
 * way and nothing here can be fallen off: the map's own edge is where the ground stops. */
import type { Arena, OutdoorFloor, OutdoorLook, Point, Rect } from "@/engine";
import { onGround } from "./backLane";
import type { Project } from "./composedPainter";
import { floorOf, openAt, roll as hash } from "./openFloor";
import { lightOf, mix, shade, veil, type Hex } from "./placeLook";

type Context = CanvasRenderingContext2D;

/** As far as the ground is ever drawn, and as far as anybody looks at closely. */
const ALL: Rect = { x: -20, y: -20, width: 72, height: 72 };
const NEAR = { from: -9, to: 41 };
/** From a dock down to the water. */
const DROP = 1.5;

const NEON = ["#ff3f8e", "#35dcff", "#b86bff", "#4dffb0"] as const;
const WEAR = { kept: 0.25, worn: 0.7, filthy: 1.3, ruined: 1.5 } as const;

const noise = (seed: number, x: number, y: number) => {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [a, b] = [ease(x - ix), ease(y - iy)];
  const n = (i: number, j: number) => hash(seed, ix + i, iy + j);
  return (n(0, 0) * (1 - a) + n(1, 0) * a) * (1 - b) + (n(0, 1) * (1 - a) + n(1, 1) * a) * b;
};
/** Light and dark drifting across a floor, at every size from a stride to a pebble. Worked
 * out small and laid on large, so there is no grid in it. */
function cloud(
  { ctx, seed }: Pens,
  r: Rect,
  light: Hex,
  dark: Hex,
  power: number,
  sizes: readonly (readonly [number, number])[],
  per = 4,
) {
  const [x0, y0] = [Math.max(r.x, -20), Math.max(r.y, -20)];
  const [w, h] = [Math.min(r.x + r.width, 52) - x0, Math.min(r.y + r.height, 52) - y0];
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * per);
  canvas.height = Math.ceil(h * per);
  const small = canvas.getContext("2d")!;
  const image = small.createImageData(canvas.width, canvas.height);
  const [up, down] = [lightOf(light), lightOf(dark)];
  for (let j = 0, k = 0; j < canvas.height; j++)
    for (let i = 0; i < canvas.width; i++, k += 4) {
      const [x, y] = [x0 + i / per, y0 + j / per];
      let v = 0;
      for (const [n, [size, weight]] of sizes.entries())
        v +=
          (size * per <= 1.01 ? hash(seed + n, i, j) : noise(seed + n * 7, x / size, y / size)) *
          weight;
      const c = v > 0.5 ? up : down;
      image.data[k] = c[0] * 255;
      image.data[k + 1] = c[1] * 255;
      image.data[k + 2] = c[2] * 255;
      image.data[k + 3] = Math.min(255, Math.abs(v - 0.5) * 2 * power * 255);
    }
  small.putImageData(image, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, x0, y0, canvas.width / per, canvas.height / per);
  ctx.restore();
}

type Pens = {
  ctx: Context;
  seed: number;
  look: OutdoorLook;
  rect: (x: number, y: number, w: number, h: number, color: string) => void;
  blob: (x: number, y: number, rx: number, ry: number, color: string, turn?: number) => void;
  /** A stain: darkest in the middle and gone at its edge. */
  stain: (x: number, y: number, r: number, color: Hex, power: number) => void;
};

/* ------------------------------------------------------------------ the floors, in metres */

function grass(pens: Pens, r: Rect) {
  const { ctx, seed, rect, blob, stain, look } = pens;
  const base =
    look.state === "ruined" ? "#625f42" : look.state === "filthy" ? "#565c40" : "#4f6446";
  rect(r.x, r.y, r.width, r.height, base);
  const [x1, y1] = [r.x + r.width, r.y + r.height];
  cloud(pens, r, "#93ad66", "#14230f", 0.62, [
    [3.2, 0.5],
    [0.9, 0.3],
    [0.25, 0.2],
  ]);
  // Where people have cut the corner, and where nothing has come back.
  const bare = { kept: 2, worn: 9, filthy: 15, ruined: 22 }[look.state];
  for (let i = 0; i < bare; i++) {
    const x =
      Math.max(r.x, NEAR.from) +
      hash(seed, i, r.x, 1) * (Math.min(x1, NEAR.to) - Math.max(r.x, NEAR.from));
    const y =
      Math.max(r.y, NEAR.from) +
      hash(seed, i, r.y, 2) * (Math.min(y1, NEAR.to) - Math.max(r.y, NEAR.from));
    stain(x, y, 0.7 + hash(seed, i, 3) * 1.4, "#6d583a", 0.75);
    for (let k = 0; k < 5; k++)
      blob(x + hash(seed, i, k, 4) - 0.5, y + hash(seed, i, k, 5) - 0.5, 0.06, 0.05, "#8f8268");
  }
}
/** Blades, stood up on the screen rather than laid on the ground. */
function tufts(
  ctx: Context,
  project: Project,
  seed: number,
  zones: readonly Rect[],
  look: OutdoorLook,
  metre: number,
) {
  const greens =
    look.state === "ruined"
      ? ["#7c7748", "#57592f", "#8d824e", "#4a4a2a"]
      : ["#64804c", "#3c5630", "#71905a", "#324a29"];
  ctx.lineWidth = Math.max(0.35, metre * 0.022);
  for (const r of zones) {
    const [x0, y0] = [Math.max(r.x, NEAR.from), Math.max(r.y, NEAR.from)];
    const [x1, y1] = [Math.min(r.x + r.width, NEAR.to), Math.min(r.y + r.height, NEAR.to)];
    const many = Math.round((x1 - x0) * (y1 - y0) * 7);
    for (let k = 0; k < greens.length; k++) {
      ctx.beginPath();
      for (let i = k; i < many; i += greens.length) {
        const [x, y] = [
          x0 + hash(seed, i, x0, 1) * (x1 - x0),
          y0 + hash(seed, i, y0, 2) * (y1 - y0),
        ];
        const p = project({ x, y });
        const h = metre * (0.05 + hash(seed, i, 3) * 0.11);
        const lean = (hash(seed, i, 4) - 0.5) * h;
        ctx.moveTo(p.x, p.y);
        ctx.quadraticCurveTo(p.x + lean * 0.2, p.y - h * 0.7, p.x + lean, p.y - h);
      }
      ctx.strokeStyle = greens[k]!;
      ctx.stroke();
    }
  }
}

/** Slabs with an edging of stone, for a walk through a park. */
function flags({ seed, rect }: Pens, r: Rect, axis: "x" | "y", color: Hex, size = 1) {
  rect(r.x, r.y, r.width, r.height, shade(color, 0.52));
  for (let x = r.x, i = 0; x < r.x + r.width; x += size, i++)
    for (let y = r.y - (i % 2 ? size / 2 : 0); y < r.y + r.height; y += size) {
      const v = hash(seed, Math.round(x * 4), Math.round(y * 4), 21);
      const top = Math.max(y, r.y),
        h = Math.min(y + size, r.y + r.height) - top;
      if (h <= 0.05) continue;
      rect(x + 0.02, top + 0.02, size - 0.04, h - 0.04, shade(color, 0.84 + v * 0.3));
      rect(x + 0.02, top + 0.02, size - 0.04, 0.03, "#ffffff1c");
    }
  const edge = (x: number, y: number, w: number, h: number) => {
    rect(x - 0.03, y - 0.03, w + 0.06, h + 0.06, "#14181880");
    rect(x, y, w, h, shade(color, 1.22));
  };
  if (axis === "x") for (const y of [r.y, r.y + r.height - 0.16]) edge(r.x, y, r.width, 0.16);
  else for (const x of [r.x, r.x + r.width - 0.16]) edge(x, r.y, 0.16, r.height);
}

function paving(pens: Pens, r: Rect) {
  const { seed, rect, look } = pens;
  const color = look.state === "kept" ? "#8a8f8c" : "#7d7a71";
  rect(r.x, r.y, r.width, r.height, shade(color, 0.5));
  const [x0, y0] = [Math.max(r.x, -16), Math.max(r.y, -16)];
  const [x1, y1] = [Math.min(r.x + r.width, 48), Math.min(r.y + r.height, 48)];
  for (let x = Math.floor(x0 / 0.8) * 0.8, i = 0; x < x1; x += 0.8, i++)
    for (let y = Math.floor(y0 / 0.8) * 0.8, k = 0; y < y1; y += 0.8, k++) {
      const v = hash(seed, i, k, 22);
      // A darker course every so often, the way a square is set out.
      const course = i % 10 === 0 || k % 10 === 0;
      const c = course ? "#4f6066" : v > 0.94 ? "#6a5a4c" : color;
      rect(x + 0.02, y + 0.02, 0.76, 0.76, shade(c, 0.84 + v * 0.26));
      rect(x + 0.02, y + 0.02, 0.76, 0.03, "#ffffff1a");
      if (look.state !== "kept" && v < 0.05) rect(x + 0.1, y + 0.1, 0.5, 0.5, "#1b1d1c90");
    }
}

function dirt(pens: Pens, r: Rect) {
  const { ctx, seed, rect, blob, stain } = pens;
  rect(r.x, r.y, r.width, r.height, "#7b674b");
  const [x0, y0] = [Math.max(r.x, -16), Math.max(r.y, -16)];
  const [x1, y1] = [Math.min(r.x + r.width, 48), Math.min(r.y + r.height, 48)];
  cloud(pens, r, "#bda57c", "#2f2418", 0.6, [
    [4, 0.4],
    [1.1, 0.3],
    [0.25, 0.3],
  ]);
  // Something heavy comes and goes.
  for (let i = 0; i < 3; i++) {
    const along = hash(seed, i, 41) < 0.5;
    const at = NEAR.from + 6 + hash(seed, i, 42) * 34,
      bow = (hash(seed, i, 43) - 0.5) * 9;
    for (const d of [0, 1.7]) {
      const path = () => {
        ctx.beginPath();
        if (along) {
          ctx.moveTo(-16, at + d);
          ctx.bezierCurveTo(6, at + d + bow, 24, at + d - bow, 48, at + d + bow);
        } else {
          ctx.moveTo(at + d, -16);
          ctx.bezierCurveTo(at + d + bow, 6, at + d - bow, 24, at + d + bow, 48);
        }
      };
      path();
      ctx.strokeStyle = "rgba(38,28,18,.26)";
      ctx.lineWidth = 0.36;
      ctx.stroke();
      ctx.setLineDash([0.09, 0.14]);
      ctx.strokeStyle = "rgba(24,17,11,.32)";
      ctx.lineWidth = 0.3;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (let i = 0; i < 260; i++) {
    const [x, y] = [x0 + hash(seed, i, 44) * (x1 - x0), y0 + hash(seed, i, 45) * (y1 - y0)];
    const s = 0.04 + hash(seed, i, 46) ** 3 * 0.2;
    blob(x + 0.03, y - 0.03, s * 1.3, s, "rgba(28,20,13,.5)");
    blob(x, y, s * 1.2, s * 0.9, i % 3 ? "#978a70" : "#6d6152", i);
  }
  for (let i = 0; i < 12; i++)
    stain(
      x0 + hash(seed, i, 47) * (x1 - x0),
      y0 + hash(seed, i, 48) * (y1 - y0),
      1 + hash(seed, i, 49) * 1.6,
      "#2b2117",
      0.5,
    );
}

function slabs(pens: Pens, r: Rect, size = 4) {
  const { seed, rect, look } = pens;
  rect(r.x, r.y, r.width, r.height, "#575d5e");
  const [x0, y0] = [Math.max(r.x, -20), Math.max(r.y, -20)];
  const [x1, y1] = [Math.min(r.x + r.width, 52), Math.min(r.y + r.height, 52)];
  cloud(pens, r, "#9a9e97", "#1b2125", 0.46, [
    [2.6, 0.45],
    [0.7, 0.3],
    [0.25, 0.25],
  ]);
  for (let x = Math.ceil(x0 / size) * size; x < x1; x += size)
    for (let y = Math.floor(y0 / size) * size; y < y1; y += size) {
      const v = hash(seed, x, y, 23);
      const [top, end] = [Math.max(y, y0), Math.min(y + size, y1)];
      if (end <= top) continue;
      rect(
        x,
        top,
        Math.min(size, x1 - x),
        end - top,
        v > 0.5 ? veil("#fffef0", (v - 0.5) * 0.16) : veil("#0a0e10", (0.5 - v) * 0.34),
      );
      rect(x, top, 0.05, end - top, "#0d1214a0");
      if (y >= y0) rect(x, y, Math.min(size, x1 - x), 0.05, "#0d1214a0");
      if (y >= y0) rect(x, y + 0.05, Math.min(size, x1 - x), 0.03, "#ffffff20");
    }
  if (look.state === "ruined")
    for (let i = 0; i < 26; i++) {
      const [x, y] = [x0 + hash(seed, i, 24) * (x1 - x0), y0 + hash(seed, i, 25) * (y1 - y0)];
      rect(x, y, 0.3 + hash(seed, i, 26) * 0.9, 0.07, "#0c1112a8");
      rect(x, y - 0.3, 0.06, 0.4, "#0c1112a8");
    }
}

function planks({ seed, rect }: Pens, r: Rect) {
  rect(r.x, r.y, r.width, r.height, "#1b1511");
  const [x0, x1] = [Math.max(r.x, -20), Math.min(r.x + r.width, 52)];
  for (let x = x0, i = 0; x < x1; x += 0.3, i++) {
    const v = hash(seed, i, 27);
    for (let y = r.y - v * 3, k = 0; y < r.y + r.height; y += 4, k++) {
      const top = Math.max(r.y, y) + 0.015,
        end = Math.min(r.y + r.height, y + 4) - 0.015;
      if (end <= top) continue;
      const n = hash(seed, i, k, 28);
      const c = shade(n > 0.9 ? "#a5835a" : n < 0.12 ? "#5a4c3e" : "#80664a", 0.82 + n * 0.34);
      rect(x + 0.015, top, 0.27, end - top, c);
      rect(x + 0.015, top, 0.03, end - top, "#ffffff1e");
      rect(x + 0.12 + n * 0.08, top, 0.018, end - top, "#00000038");
      for (const z of [top + 0.12, end - 0.14]) rect(x + 0.12, z, 0.045, 0.045, "#1a1410b0");
    }
  }
}

function asphalt(pens: Pens, r: Rect) {
  const { seed, rect, stain } = pens;
  rect(r.x, r.y, r.width, r.height, "#4a4f52");
  const [x0, y0] = [Math.max(r.x, -16), Math.max(r.y, -16)];
  const [x1, y1] = [Math.min(r.x + r.width, 48), Math.min(r.y + r.height, 48)];
  cloud(
    pens,
    r,
    "#9aa2a6",
    "#07090c",
    0.55,
    [
      [3, 0.35],
      [0.6, 0.2],
      [0.125, 0.45],
    ],
    8,
  );
  for (let i = 0; i < 9; i++) {
    const [x, y] = [x0 + hash(seed, i, 51) * (x1 - x0), y0 + hash(seed, i, 52) * (y1 - y0)];
    const [w, h] = [1 + hash(seed, i, 53) * 3, 0.8 + hash(seed, i, 54) * 1.6];
    rect(x, y, w, h, "#25292cc8");
    rect(x, y, w, 0.05, "#0a0d0f");
    rect(x, y + h, w, 0.05, "#0a0d0f");
  }
  for (let i = 0; i < 16; i++)
    stain(
      x0 + hash(seed, i, 55) * (x1 - x0),
      y0 + hash(seed, i, 56) * (y1 - y0),
      0.5 + hash(seed, i, 57) * 0.9,
      "#050708",
      0.7,
    );
}

const FLOORS: Record<OutdoorFloor, (pens: Pens, r: Rect) => void> = {
  grass,
  dirt,
  concrete: slabs,
  paving,
  planks,
  asphalt,
};

/* ------------------------------------------------------------------ what is painted on it */

/** Bays for cars to stand in, and which way round to go. */
function bays({ ctx, rect }: Pens, arena: Arena) {
  const paint = "#d5d2bd";
  const cars = arena.environment!.props.flatMap((p) => {
    const c = p.art === "sedan-engine" && arena.cover?.find((q) => q.id === p.coverId)?.rect;
    return c ? [{ rect: c, turned: p.rotation === 90 }] : [];
  });
  const turned = (cars[0]?.turned ?? false) === true;
  // Two columns of them, wherever the cars that are here are standing.
  const cols = [...new Set(cars.map((c) => Math.round((turned ? c.rect.y : c.rect.x) / 10)))];
  for (const col of cols.length ? cols : [0, 2]) {
    const mine = cars.filter((c) => Math.round((turned ? c.rect.y : c.rect.x) / 10) === col);
    const from = Math.min(...mine.map((c) => (turned ? c.rect.y : c.rect.x)), 90);
    const a = (from > 80 ? 2 + col * 10 : Math.floor(from / 2) * 2) - 0.6;
    for (let b = -9; b <= 41; b += 4) {
      const [w, h] = [5.4, 0.13];
      if (turned) rect(b - 1.06, a, h, w, veil(paint, 0.82));
      else rect(a, b - 1.06, w, h, veil(paint, 0.82));
    }
  }
  ctx.save();
  ctx.translate(16, 9);
  if (turned) ctx.rotate(Math.PI / 2);
  ctx.beginPath();
  for (const [x, y] of [
    [-0.18, -1.7],
    [0.18, -1.7],
    [0.18, 0.4],
    [0.6, 0.4],
    [0, 1.5],
    [-0.6, 0.4],
    [-0.18, 0.4],
  ] as const)
    ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = veil(paint, 0.7);
  ctx.fill();
  ctx.restore();
}
/** The sky does not get to the ground under a tree. */
function treeShade({ ctx }: Pens, arena: Arena) {
  for (const p of arena.environment!.props) {
    const r = p.art === "tree" && arena.cover?.find((c) => c.id === p.coverId)?.rect;
    if (!r) continue;
    const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
    const g = ctx.createRadialGradient(x, y, 0.4, x, y, 2.6);
    g.addColorStop(0, "rgba(5,10,8,.55)");
    g.addColorStop(0.7, "rgba(5,10,8,.36)");
    g.addColorStop(1, "rgba(5,10,8,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 2.7, y - 2.7, 5.4, 5.4);
  }
}
/** Yellow boxes where a stack is meant to stand, half of them worn off. */
function yardLines({ rect, seed }: Pens, arena: Arena) {
  for (const s of arena.environment!.structures) {
    const r = s.rect;
    if (r.x > 40 || r.y > 40 || r.x + r.width < -10) continue;
    const y = "#d8b13a";
    for (const [x0, y0, w, h] of [
      [r.x - 0.4, r.y - 0.4, r.width + 0.8, 0.13],
      [r.x + r.width + 0.3, r.y - 0.4, 0.13, r.height + 0.8],
    ] as const)
      for (let t = 0; t < Math.max(w, h); t += 0.5)
        if (hash(seed, x0 + t, y0, 61) > 0.24)
          rect(
            w > h ? x0 + t : x0,
            w > h ? y0 : y0 + t,
            w > h ? 0.5 : w,
            w > h ? h : 0.5,
            veil(y, 0.6),
          );
  }
}
/** Around a stall there is always something trodden in. */
function trodden({ stain, seed, blob }: Pens, arena: Arena) {
  for (const [i, c] of (arena.cover ?? []).entries()) {
    const x = c.rect.x + c.rect.width / 2,
      y = c.rect.y - 0.5;
    stain(x, y, 1.5, "#17130f", 0.5);
    for (let k = 0; k < 4; k++)
      blob(
        x + (hash(seed, i, k, 62) - 0.5) * 2.4,
        y + (hash(seed, i, k, 63) - 0.7) * 1.6,
        0.09,
        0.05,
        (["#7f9a4a", "#b9b09a", "#a1583a", "#3f7f8c"] as const)[(i + k) % 4]!,
        k,
      );
  }
}

/* ------------------------------------------------------------------ off the edge of it */

function water(pens: Pens, day: boolean) {
  const { ctx, rect, seed, look } = pens;
  const deep = day ? "#3f6470" : "#264651";
  rect(ALL.x, ALL.y, ALL.width, ALL.height, deep);
  cloud(pens, ALL, "#78b0b6", "#030f16", 0.85, [
    [6, 0.55],
    [1.7, 0.45],
  ]);
  // Ripples run level on the screen, which on the ground is corner to corner.
  ctx.lineCap = "round";
  for (let i = 0; i < 1500; i++) {
    const [x, y] = [-20 + hash(seed, i, 71) * 72, -20 + hash(seed, i, 72) * 72];
    const l = 0.12 + hash(seed, i, 73) * 0.55;
    const v = noise(seed + 11, x * 0.16, y * 0.16);
    ctx.beginPath();
    ctx.moveTo(x - l, y - l);
    ctx.quadraticCurveTo(x + 0.09, y - 0.09, x + l, y + l);
    ctx.strokeStyle = v > 0.45 ? "rgba(178,220,222,.34)" : "rgba(4,14,20,.42)";
    ctx.lineWidth = 0.05 + hash(seed, i, 74) * 0.05;
    ctx.stroke();
  }
  // Oil, and what the city lets go of.
  if (look.state !== "kept")
    for (let i = 0; i < 20; i++) {
      const [x, y] = [-10 + hash(seed, i, 75) * 50, -12 + hash(seed, i, 76) * 11];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hash(seed, i, 77) * 6);
      ctx.fillStyle = ["#a7a893", "#7c4a38", "#4f7d86", "#c4bca2"][i % 4]!;
      ctx.fillRect(-0.12, -0.07, 0.24, 0.14);
      ctx.restore();
    }
}

/** A side of something going down from the ground toward whoever is looking. */
function side(
  ctx: Context,
  project: Project,
  metre: number,
  a: Point,
  b: Point,
  down: number,
  top: string,
  foot: string,
) {
  const [p, q] = [project(a), project(b)];
  const g = ctx.createLinearGradient(0, Math.min(p.y, q.y), 0, Math.max(p.y, q.y) + down * metre);
  g.addColorStop(0, top);
  g.addColorStop(1, foot);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(q.x, q.y);
  ctx.lineTo(q.x, q.y + down * metre);
  ctx.lineTo(p.x, p.y + down * metre);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
}

type Edge2 = { a: Point; b: Point; out: Point };
/** The two edges of a deck that face the camera, and the two that do not. */
const nearEdges = (r: Rect): Edge2[] => [
  { a: { x: r.x, y: r.y }, b: { x: r.x + r.width, y: r.y }, out: { x: 0, y: -1 } },
  {
    a: { x: r.x + r.width, y: r.y },
    b: { x: r.x + r.width, y: r.y + r.height },
    out: { x: 1, y: 0 },
  },
];
const along = ({ a, b }: Edge2, t: number, out: Point = { x: 0, y: 0 }, by = 0): Point => {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    x: a.x + ((b.x - a.x) * t) / l + out.x * by,
    y: a.y + ((b.y - a.y) * t) / l + out.y * by,
  };
};

function quay(
  ctx: Context,
  project: Project,
  metre: number,
  deck: Rect,
  look: OutdoorLook,
  seed: number,
) {
  const wood = floorOf(look) === "planks";
  for (const [n, e] of nearEdges(deck).entries()) {
    const start = n ? e.a.y : e.a.x,
      length = n ? deck.height : deck.width;
    // The shadow it throws on the water, then the wall of it.
    side(
      ctx,
      project,
      metre,
      along(e, 0, e.out, 0.02),
      along(e, length, e.out, 0.02),
      DROP + 0.7,
      "rgba(3,9,13,.75)",
      "rgba(3,9,13,0)",
    );
    if (wood) {
      side(ctx, project, metre, e.a, e.b, DROP, "#120e0b", "#0a1115");
      for (let t = Math.ceil(start / 2) * 2 - start; t < length; t += 2) {
        const p = project(along(e, t, e.out, 0.05));
        const w = metre * 0.3;
        const g = ctx.createLinearGradient(p.x - w / 2, 0, p.x + w / 2, 0);
        g.addColorStop(0, "#4c3a2a");
        g.addColorStop(0.35, "#8a6d4c");
        g.addColorStop(1, "#2b2018");
        ctx.fillStyle = g;
        ctx.fillRect(p.x - w / 2, p.y - metre * 0.14, w, metre * (DROP + 0.3));
        ctx.fillStyle = "#39512f90";
        ctx.fillRect(p.x - w / 2, p.y + metre * (DROP - 0.35), w, metre * 0.45);
      }
      side(
        ctx,
        project,
        metre,
        e.a,
        e.b,
        0.26,
        n ? "#54402d" : "#76593e",
        n ? "#3c2d20" : "#5d4530",
      );
    } else {
      side(
        ctx,
        project,
        metre,
        e.a,
        e.b,
        DROP,
        n ? "#4e5557" : "#6e7675",
        n ? "#1c2628" : "#2a3536",
      );
      for (let t = Math.ceil(start / 3) * 3 - start; t < length; t += 3) {
        const p = project(along(e, t));
        ctx.fillStyle = "#12191bb0";
        ctx.fillRect(p.x, p.y, 1, metre * DROP);
        // Old tyres hung over the side, for whatever bumps it.
        if (hash(seed, t, n, 81) < 0.55) {
          const c = project(along(e, t + 1.5, e.out, 0.06));
          ctx.beginPath();
          ctx.ellipse(c.x, c.y + metre * 0.55, metre * 0.3, metre * 0.36, 0, 0, Math.PI * 2);
          ctx.lineWidth = metre * 0.17;
          ctx.strokeStyle = "#14181a";
          ctx.stroke();
          ctx.lineWidth = metre * 0.04;
          ctx.strokeStyle = "#454d4f";
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(c.x, c.y + metre * 0.2);
          ctx.lineTo(c.x, c.y - metre * 0.05);
          ctx.stroke();
        }
      }
      side(
        ctx,
        project,
        metre,
        along(e, 0, { x: 0, y: 0 }),
        e.b,
        0.2,
        n ? "#8d9290" : "#b0b4ad",
        n ? "#6b7171" : "#8b908b",
      );
    }
    // Weed, along the line the tide leaves.
    const [p, q] = [project(e.a), project(e.b)];
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + metre * DROP);
    ctx.lineTo(q.x, q.y + metre * DROP);
    ctx.strokeStyle = "rgba(150,205,205,.5)";
    ctx.lineWidth = metre * 0.06;
    ctx.stroke();
  }
}
/** Along the very edge: a painted line, and iron posts to tie up to. */
function quayTop(pens: Pens, deck: Rect) {
  const { rect, blob, seed } = pens;
  for (const [n, e] of nearEdges(deck).entries()) {
    const length = n ? deck.height : deck.width;
    if ((n ? deck.x + deck.width : deck.y) > 40) continue;
    for (let t = 0; t < length; t += 0.8) {
      const p = along(e, t, e.out, -0.52);
      if (hash(seed, t, n, 82) < 0.16) continue;
      rect(
        n ? p.x : p.x,
        p.y,
        n ? 0.18 : 0.8,
        n ? 0.8 : 0.18,
        Math.round(t / 0.8) % 2 ? "#d9b13bd0" : "#22282ab0",
      );
    }
    for (let t = 2.4; t < length; t += 6) {
      const p = along(e, t, e.out, -0.24);
      blob(p.x + 0.1, p.y - 0.06, 0.26, 0.24, "#0b1011a0");
      blob(p.x, p.y, 0.2, 0.2, "#2f383a");
      blob(p.x - 0.03, p.y + 0.03, 0.13, 0.13, "#7d8a8a");
    }
  }
}

/** The city, a long way under a roof: blocks with their lights on, going off into the haze. */
type Below = { r: Rect; z: number; seed: number };
function cityBelow(roof: Rect, seed: number): Below[] {
  const blocks: Below[] = [];
  for (let gx = -30; gx < 66; gx += 12)
    for (let gy = -36; gy < 60; gy += 12) {
      const n = (i: number) => hash(seed, gx, gy, 90 + i);
      const r = { x: gx + n(1) * 2, y: gy + n(2) * 2, width: 7 + n(3) * 3, height: 7 + n(4) * 3 };
      blocks.push({ r, z: -(9 + n(5) * 16), seed: Math.floor(n(6) * 1e5) });
    }
  void roof;
  // Farthest first: down the screen is toward whoever is looking.
  return blocks.sort((a, b) => a.r.x - a.r.y - (b.r.x - b.r.y));
}
function paintBelow(
  ctx: Context,
  project: Project,
  metre: number,
  roof: Rect,
  look: OutdoorLook,
  seed: number,
  lit = false,
) {
  const day = look.hour === "day";
  const haze = day ? "#8fa0a8" : look.light === "neon" ? "#2c2748" : "#1d2b3a";
  const at = (x: number, y: number, z: number) => {
    const p = project({ x, y });
    return { x: p.x, y: p.y - z * metre };
  };
  const quad = (points: Point[], color: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const F = 30;
  if (!lit) {
    ctx.fillStyle = shade(haze, 0.6);
    ctx.fillRect(-4000, -4000, 9000, 9000);
  }
  // The streets first: two rivers of tail lights each way.
  for (let g = -36; g < 72; g += 12)
    for (const x of [true, false]) {
      const [a, b] = x
        ? [at(g - 1, -40, -F), at(g - 1, 70, -F)]
        : [at(-40, g - 1, -F), at(70, g - 1, -F)];
      if (!lit) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineWidth = metre * 2;
        ctx.strokeStyle = shade(haze, 0.95);
        ctx.stroke();
      }
      if (day) continue;
      for (let i = 0; i < 46; i++) {
        const t = hash(seed, g, i, x ? 1 : 2);
        const off = i % 2 ? 0.4 : -0.4;
        const p = x ? at(g - 1 + off, -40 + t * 110, -F) : at(-40 + t * 110, g - 1 + off, -F);
        ctx.fillStyle = veil(i % 2 ? "#ff6a4a" : "#ffe2b0", lit ? 0.4 : 0.9);
        ctx.fillRect(p.x, p.y, metre * 0.13, metre * 0.09);
      }
    }
  for (const { r, z, seed: s } of cityBelow(roof, seed)) {
    const near = 1 - Math.min(1, -z / 34);
    const c = mix(haze, day ? "#6d6f70" : "#33404c", near);
    const [x0, y0, x1, y1] = [r.x, r.y, r.x + r.width, r.y + r.height];
    if (!lit) {
      quad([at(x0, y0, -F), at(x1, y0, -F), at(x1, y0, z), at(x0, y0, z)], shade(c, 0.86));
      quad([at(x1, y0, -F), at(x1, y1, -F), at(x1, y1, z), at(x1, y0, z)], shade(c, 0.62));
      quad([at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z)], shade(c, 1.12));
      quad(
        [
          at(x0 + 0.5, y0 + 0.5, z),
          at(x1 - 0.5, y0 + 0.5, z),
          at(x1 - 0.5, y1 - 0.5, z),
          at(x0 + 0.5, y1 - 0.5, z),
        ],
        c,
      );
      quad(
        [
          at(x0 + 2, y0 + 2, z),
          at(x0 + 4, y0 + 2, z),
          at(x0 + 4, y0 + 4, z),
          at(x0 + 2, y0 + 4, z),
        ],
        shade(c, 0.7),
      );
    }
    const colors = ["#ffd9a0", "#ffd9a0", "#bfe6f2", "#ff9ed0"];
    for (const north of [true, false])
      for (let a = 0.6; a < (north ? r.width : r.height) - 0.9; a += 1.1)
        for (let k = 1; k < 7; k++) {
          const h = z - k * 1.6;
          const v = hash(s, a, k, north ? 3 : 4);
          if (h < -F || v > (day ? 1 : 0.36)) continue;
          const p = (d: number, up: number) =>
            north ? at(x0 + a + d, y0, h + up) : at(x1, y0 + a + d, h + up);
          const color = day ? "#4a5a62" : colors[Math.floor(v * 400) % 4]!;
          quad(
            [p(0, 0), p(0.6, 0), p(0.6, 0.8), p(0, 0.8)],
            veil(color, (lit ? 0.3 : 0.92) * (0.35 + near * 0.65)),
          );
        }
    // Every so often the whole side of one is an advert.
    if (!day && hash(s, 7) < 0.24) {
      const color = NEON[Math.floor(hash(s, 8) * 4)]!;
      const [a, b, top] = [r.width * 0.2, r.width * 0.8, z - 1.4];
      quad(
        [
          at(x0 + a, y0, top - 4),
          at(x0 + b, y0, top - 4),
          at(x0 + b, y0, top),
          at(x0 + a, y0, top),
        ],
        veil(color, lit ? 0.34 : 0.8),
      );
      if (!lit)
        quad(
          [
            at(x0 + a + 0.5, y0, top - 2.4),
            at(x0 + b - 1.4, y0, top - 2.4),
            at(x0 + b - 1.4, y0, top - 1),
            at(x0 + a + 0.5, y0, top - 1),
          ],
          "#fff6ea90",
        );
    }
  }
}

/** The building this is the roof of, going down out of sight on the two sides that show. */
function ownWalls(
  ctx: Context,
  project: Project,
  metre: number,
  r: Rect,
  look: OutdoorLook,
  seed: number,
  color: Hex,
) {
  const day = look.hour === "day";
  for (const [n, e] of nearEdges(r).entries()) {
    const c = shade(color, n ? 0.6 : 0.92);
    side(ctx, project, metre, e.a, e.b, 16, c, veil(shade(c, 0.4), 0));
    const length = n ? r.height : r.width;
    for (let t = 0.9; t < length - 1; t += 1.9)
      for (let k = 0; k < 4; k++) {
        const v = hash(seed, t, k, n, 95);
        const [p, q] = [project(along(e, t)), project(along(e, t + 1.05))];
        const z = (1.4 + k * 3) * metre,
          h = 1.5 * metre;
        ctx.globalAlpha = 1 - k * 0.24;
        for (const [grow, paint] of [
          [0.08, "#0d1316"],
          [0, !day && v < 0.4 ? (v < 0.1 ? "#a7e4f0" : "#ffd08c") : "#2c3b42"],
        ] as const) {
          const g = grow * metre;
          ctx.beginPath();
          ctx.moveTo(p.x - g, p.y + z - g);
          ctx.lineTo(q.x + g, q.y + z - g);
          ctx.lineTo(q.x + g, q.y + z + h + g);
          ctx.lineTo(p.x - g, p.y + z + h + g);
          ctx.closePath();
          ctx.fillStyle = paint;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    // The lip of the roof over the top of it.
    side(
      ctx,
      project,
      metre,
      along(e, 0, e.out, 0.1),
      along(e, length, e.out, 0.1),
      0.34,
      shade(color, n ? 0.92 : 1.3),
      shade(color, n ? 0.7 : 1.05),
    );
  }
}

/** Anything the roof stands against that goes on down past it. */
function wallsBelow(
  ctx: Context,
  project: Project,
  metre: number,
  arena: Arena,
  roof: Rect,
  color: Hex,
) {
  for (const s of arena.environment!.structures) {
    if (s.id !== "next") continue;
    for (const [n, e] of nearEdges(s.rect).entries())
      if (
        n
          ? s.rect.x + s.rect.width < roof.x + roof.width - 0.5 &&
            s.rect.x + s.rect.width !== roof.x
          : true
      )
        side(
          ctx,
          project,
          metre,
          e.a,
          e.b,
          12,
          shade(color, n ? 0.6 : 0.9),
          veil(shade(color, 0.3), 0),
        );
  }
}

function roofTop(pens: Pens, r: Rect, arena: Arena) {
  const { rect, seed, look, stain, blob } = pens;
  if (look.floor === "paving") paving(pens, r);
  else {
    rect(r.x, r.y, r.width, r.height, "#6b7073");
    // Felt, laid in strips and torched down.
    cloud(
      pens,
      r,
      "#a9adab",
      "#0d1215",
      0.8,
      [
        [2.4, 0.4],
        [0.6, 0.25],
        [0.125, 0.35],
      ],
      8,
    );
    for (let y = 0; y < r.height; y += 1.6) {
      rect(0, y, r.width, 0.07, "#12181ab8");
      rect(0, y + 0.07, r.width, 0.05, "#ffffff24");
    }
    for (let i = 0; i < 7; i++) {
      const [x, y] = [hash(seed, i, 97) * (r.width - 3), hash(seed, i, 98) * (r.height - 2)];
      rect(x, y, 1 + hash(seed, i, 99) * 2, 0.9 + hash(seed, i, 100), "#2b3235c0");
      rect(x, y, 1 + hash(seed, i, 99) * 2, 0.06, "#0b1012");
    }
  }
  // Duckboards from the stairs, and pipes along the back wall.
  const door = arena.environment!.entrances?.[0]?.position;
  if (door)
    for (let t = 0; t < Math.max(0, door.y - 3); t += 0.45) {
      rect(door.x - 0.6, door.y - t, 1.2, 0.34, "#7d6a4fe0");
      rect(door.x - 0.6, door.y - t, 1.2, 0.05, "#2b2219");
    }
  for (const [o, c] of [
    [0.5, "#9aa29f"],
    [0.78, "#7c5a44"],
  ] as const) {
    rect(o, 0, 0.16, r.height, "#0c1113a0");
    rect(o - 0.04, 0, 0.14, r.height, c);
    rect(o - 0.02, 0, 0.04, r.height, "#ffffff48");
  }
  for (let i = 0; i < 5; i++) {
    const [x, y] = [
      1.6 + hash(seed, i, 101) * (r.width - 3),
      1 + hash(seed, i, 102) * (r.height - 2),
    ];
    stain(x, y, 1.4, "#0a0e10", 0.45);
    if (i > 2) continue;
    blob(x, y, 0.26, 0.26, "#10161880");
    blob(x, y, 0.2, 0.2, "#8c9491");
    blob(x, y, 0.12, 0.12, "#1a2123");
  }
  // Somebody marked out a landing pad once.
  if (hash(seed, 103) < 0.5 && look.floor !== "paving") {
    const [cx, cy] = [r.width * 0.56, r.height * 0.42];
    pens.ctx.beginPath();
    pens.ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
    pens.ctx.lineWidth = 0.24;
    pens.ctx.strokeStyle = "#d9b13b9c";
    pens.ctx.stroke();
    for (const [x, y, w, h] of [
      [-0.95, -1.3, 0.34, 2.6],
      [0.6, -1.3, 0.34, 2.6],
      [-0.95, -0.18, 1.9, 0.34],
    ] as const)
      rect(cx + x, cy + y, w, h, "#ddd8c49c");
  }
}

/** The low wall round the far sides of a roof: always behind everybody. */
function parapets(ctx: Context, project: Project, metre: number, r: Rect, color: Hex) {
  const H = 0.95;
  const up = (p: Point, z: number) => {
    const q = project(p);
    return { x: q.x, y: q.y - z * metre };
  };
  const quad = (points: Point[], c: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
  };
  const far: [Point, Point, Point, number][] = [
    [
      { x: r.x, y: r.y + r.height },
      { x: r.x + r.width, y: r.y + r.height },
      { x: 0, y: 0.3 },
      0.96,
    ],
    [{ x: r.x, y: r.y }, { x: r.x, y: r.y + r.height }, { x: -0.3, y: 0 }, 0.7],
  ];
  for (const [a, b, o, by] of far) {
    const back = (p: Point) => ({ x: p.x + o.x, y: p.y + o.y });
    quad([up(a, 0), up(b, 0), up(b, H), up(a, H)], shade(color, by));
    quad([up(a, 0), up(b, 0), up(b, 0.25), up(a, 0.25)], "#0a0e1066");
    quad([up(a, H), up(b, H), up(back(b), H), up(back(a), H)], shade(color, 1.36));
  }
}

const WALL_COLOR: Record<OutdoorLook["walls"], Hex> = {
  brick: "#7a4a3a",
  concrete: "#7d807c",
  metal: "#5d6a6d",
  plaster: "#8a7d69",
  panel: "#5f6a73",
};

/* ------------------------------------------------------------------ all of it */

/** Lay the whole of it, over whatever was there. */
export function paintOpenGround(
  ctx: Context,
  arena: Arena,
  project: Project,
  metre: number,
  asphalt?: HTMLImageElement,
) {
  const env = arena.environment!;
  const look = env.outdoors!;
  const at = openAt(look)!;
  const seed = env.seed % 9973;
  const day = look.hour === "day";
  const pens: Pens = {
    ctx,
    seed,
    look,
    rect: (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    },
    blob: (x, y, rx, ry, color, turn = 0) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    },
    stain: (x, y, r, color, power) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, veil(color, power * Math.min(1, WEAR[look.state])));
      g.addColorStop(0.6, veil(color, power * 0.45 * Math.min(1, WEAR[look.state])));
      g.addColorStop(1, veil(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    },
  };
  const floor = floorOf(look);
  const metres = (draw: () => void) => onGround(ctx, project, draw);
  const only = (r: Rect, draw: () => void) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.width, r.height);
    ctx.clip();
    draw();
    ctx.restore();
  };

  if (at === "rooftop") {
    const roof = env.zones.find((z) => z.id === "roof")!.rect;
    const wall = WALL_COLOR[look.walls];
    paintBelow(ctx, project, metre, roof, look, seed);
    wallsBelow(ctx, project, metre, arena, roof, wall);
    ownWalls(ctx, project, metre, roof, look, seed, wall);
    metres(() => only(roof, () => roofTop(pens, roof, arena)));
    parapets(ctx, project, metre, roof, wall);
    return;
  }
  if (at === "waterfront") {
    const deck = env.zones.find((z) => z.id === "deck")!.rect;
    metres(() => water(pens, day));
    quay(ctx, project, metre, deck, look, seed);
    metres(() => {
      only(deck, () => FLOORS[floor](pens, deck));
      quayTop(pens, deck);
      trodden(pens, arena);
    });
    return;
  }
  if (at === "park") {
    const walks = env.zones.filter((z) => z.kind === "sidewalk");
    const square = env.zones.find((z) => z.kind === "frontage")!;
    const lawns = env.zones.filter((z) => z.kind === "garden").map((z) => z.rect);
    const stone = look.state === "ruined" ? "#77705f" : "#8b897f";
    metres(() => {
      only(ALL, () => FLOORS[floor](pens, ALL));
      for (const w of walks)
        only(w.rect, () => {
          flags(pens, w.rect, w.axis, stone);
          if (look.state === "ruined" || look.state === "filthy")
            for (let i = 0; i < 40; i++) {
              const x = w.rect.x + hash(seed, i, w.rect.y, 1) * w.rect.width,
                y = w.rect.y + hash(seed, i, w.rect.x, 2) * w.rect.height;
              pens.stain(x, y, 0.8, "#3c4a24", 0.8);
            }
        });
      const r = square.rect;
      const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
      only(r, () => {
        flags(pens, r, "x", shade(stone, 1.06), 1);
        // The round of it, set in rings.
        for (const [k, c] of [
          [4.9, "#4f5c5e"],
          [4.62, shade(stone, 1.16)],
          [3.5, "#5d6a6b"],
          [3.3, shade(stone, 0.94)],
          [2.2, "#4f5c5e"],
          [2.04, shade(stone, 1.1)],
        ] as const)
          pens.blob(cx, cy, k, k, c);
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 2.2, cy + Math.sin(a) * 2.2);
          ctx.lineTo(cx + Math.cos(a) * 4.62, cy + Math.sin(a) * 4.62);
          ctx.strokeStyle = "#262d2e90";
          ctx.lineWidth = 0.05;
          ctx.stroke();
        }
      });
    });
    if (floor === "grass") tufts(ctx, project, seed, lawns, look, metre);
    metres(() => treeShade(pens, arena));
    return;
  }
  metres(() => {
    only(ALL, () => FLOORS[floor](pens, ALL));
    if (asphalt) {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.imageSmoothingQuality = "high";
      for (let x = -20; x < 52; x += 10)
        for (let y = -20; y < 52; y += 10) ctx.drawImage(asphalt, x, y, 10.01, 10.01);
      ctx.restore();
      // Worn bay corners belong to the containers, never to an empty square.
      for (const p of env.props) {
        if (p.art !== "container-a" && p.art !== "container-c") continue;
        const r = arena.cover?.find((c) => c.id === p.coverId)?.rect;
        if (!r) continue;
        const from = p.art === "container-a";
        const x = r.x + (p.rotation === 90 || from ? -0.21 : r.width + 0.11);
        const y = r.y + (p.rotation === 90 && !from ? r.height + 0.11 : -0.21);
        pens.rect(x - (p.rotation !== 90 && !from ? 0.68 : 0), y, 0.78, 0.1, "#e5ae38b3");
        pens.rect(x, y - (p.rotation === 90 && !from ? 0.68 : 0), 0.1, 0.78, "#e5ae38b3");
      }
    }
    if (at === "lot") bays(pens, arena);
    if (at === "containers" && floor !== "grass" && floor !== "dirt") yardLines(pens, arena);
    if (at === "market" || at === "camp") trodden(pens, arena);
    treeShade(pens, arena);
  });
  if (floor === "grass") tufts(ctx, project, seed, [ALL], look, metre);
}

/** What the ground itself gives off at night: the strip along a path, the city under a roof,
 * the far shore's colours lying on the water. */
export function paintOpenGlow(ctx: Context, arena: Arena, project: Project, metre: number) {
  const env = arena.environment!;
  const look = env.outdoors!;
  const at = openAt(look);
  if (!at || look.hour === "day") return;
  const seed = env.seed % 9973;
  if (at === "rooftop") {
    const roof = env.zones.find((z) => z.id === "roof")!.rect;
    ctx.save();
    // Only what is off the roof: nobody's floor shines.
    ctx.beginPath();
    ctx.rect(-4000, -4000, 9000, 9000);
    const c = [
      { x: roof.x - 0.4, y: roof.y },
      { x: roof.x + roof.width, y: roof.y },
      { x: roof.x + roof.width, y: roof.y + roof.height + 0.4 },
      { x: roof.x - 0.4, y: roof.y + roof.height + 0.4 },
    ].map(project);
    const drop = 11 * metre;
    // The roof, and as much of its own walls as is solid under it.
    [
      c[3]!,
      c[0]!,
      { x: c[0]!.x, y: c[0]!.y + drop },
      { x: c[1]!.x, y: c[1]!.y + drop },
      { x: c[2]!.x, y: c[2]!.y + drop },
      c[2]!,
    ].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.clip("evenodd");
    paintBelow(ctx, project, metre, roof, look, seed, true);
    ctx.restore();
    return;
  }
  if (at === "waterfront") {
    const deck = env.zones.find((z) => z.id === "deck")!.rect;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-4000, -4000, 9000, 9000);
    const c = [
      { x: deck.x, y: deck.y },
      { x: deck.x + deck.width, y: deck.y },
      { x: deck.x + deck.width, y: deck.y + deck.height },
      { x: deck.x, y: deck.y + deck.height },
    ].map(project);
    const d = metre * (DROP + 0.1);
    [
      c[3]!,
      { x: c[0]!.x, y: c[0]!.y + d },
      { x: c[1]!.x, y: c[1]!.y + d },
      { x: c[2]!.x, y: c[2]!.y + d },
      c[2]!,
    ].forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.clip("evenodd");
    // Signs on the far shore, broken up by the ripples: long and straight down the screen.
    const colors =
      look.light === "neon" ? NEON : (["#ffb45a", "#35dcff", "#ffd9a0", "#ff3f8e"] as const);
    for (let i = 0; i < 22; i++) {
      const p = project({ x: -18 + hash(seed, i, 111) * 66, y: -18 + hash(seed, i, 112) * 66 });
      const color = colors[i % 4]!;
      const long = metre * (3 + hash(seed, i, 113) * 5);
      for (let y = 0; y < long; y += metre * 0.24) {
        const w = metre * (0.25 + hash(seed, i, y, 114) * 0.75) * (1 - (y / long) * 0.3);
        ctx.fillStyle = veil(color, 0.34 * (1 - y / long) * (0.4 + hash(seed, y, i, 115) * 0.6));
        ctx.fillRect(
          p.x - w / 2 + (hash(seed, i, y, 116) - 0.5) * metre * 0.4,
          p.y + y,
          w,
          metre * 0.1,
        );
      }
    }
    ctx.restore();
    return;
  }
  if (at !== "park" || (look.light !== "neon" && look.state !== "kept")) return;
  // A thread of light let into the stone, either side of the walks and round the square.
  const color = look.light === "neon" ? NEON[seed % 4]! : "#7fe6ff";
  const strip = (a: Point, b: Point) => {
    const [p, q] = [project(a), project(b)];
    for (const [w, power] of [
      [0.5, 0.12],
      [0.2, 0.28],
      [0.07, 0.95],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
      ctx.strokeStyle = veil(color, power);
      ctx.lineWidth = w * metre;
      ctx.stroke();
    }
  };
  const square = env.zones.find((z) => z.kind === "frontage")!.rect;
  const [cx, cy] = [square.x + square.width / 2, square.y + square.height / 2];
  for (const [w, power] of [
    [0.6, 0.12],
    [0.24, 0.28],
    [0.08, 0.95],
  ] as const) {
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const p = project({
        x: cx + Math.cos((i / 48) * Math.PI * 2) * 4.76,
        y: cy + Math.sin((i / 48) * Math.PI * 2) * 4.76,
      });
      if (i) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    }
    ctx.strokeStyle = veil(color, power);
    ctx.lineWidth = w * metre;
    ctx.stroke();
  }
  for (const z of env.zones.filter((q) => q.kind === "sidewalk")) {
    const r = z.rect;
    const across = z.axis === "x";
    for (const side of [0.2, (across ? r.height : r.width) - 0.2])
      for (const [from, to] of across
        ? [
            [-20, square.x],
            [square.x + square.width, 52],
          ]
        : [
            [-20, square.y],
            [square.y + square.height, 52],
          ])
        for (let t = Math.ceil(from! / 3) * 3; t + 2.2 <= to!; t += 3)
          strip(
            across ? { x: t, y: r.y + side } : { x: r.x + side, y: t },
            across ? { x: t + 2.2, y: r.y + side } : { x: r.x + side, y: t + 2.2 },
          );
  }
}
