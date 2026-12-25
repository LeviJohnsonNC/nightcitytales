/** What closes open ground in: containers people live in, rigs drawn up round a fire, and the
 * big lit pictures the city hangs on anything tall enough.
 *
 * Each is one of the map's own solid shapes (`openGround.ts`), painted flat like the back of
 * a building (`backWalls.ts`), so a piece the board cuts down is still the same container.
 * Which face is which door is worked out from the shape and the seed, every time the same. */
import { freightFace } from "./freightFace";
import { CONTAINER_HEIGHT, type Point, type SceneStructure } from "@/engine";
import type { BackFace } from "./backWalls";
import type { FacePoint } from "./backFittings";
import type { Project } from "./composedPainter";
import type { Edge } from "./frontage";
import { roll } from "./openFloor";
import { mix, shade, veil, type Hex } from "./placeLook";

type Context = CanvasRenderingContext2D;
export type MassKind = "box" | "rig";
/** What a solid shape of an open ground is, off the name the map saved it under. */
export const massOf = (s: SceneStructure): MassKind | undefined =>
  /^(box|tower)_/.test(s.id) ? "box" : s.id.startsWith("rig_") ? "rig" : undefined;

const rect = (ctx: Context, x: number, z: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, z, w, h);
};
const disc = (ctx: Context, x: number, z: number, r: number, color: string) => {
  ctx.beginPath();
  ctx.arc(x, z, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
};
const shape = (ctx: Context, points: readonly (readonly [number, number])[], color: string) => {
  ctx.beginPath();
  points.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
};

/* ------------------------------------------------------------------ containers */

const STEEL: readonly Hex[] = [
  "#2f6f77",
  "#93402e",
  "#ad7a32",
  "#3b5784",
  "#64734a",
  "#7f8480",
  "#74465f",
  "#b5aa8c",
  "#93402e",
  "#2f6f77",
];
/** One box of a stack: how far along, how far across and how high up. */
type Cell = { i: number; j: number; k: number };
type Unit = Cell & { s0: number; s1: number; z: number; end: boolean };
const seedOf = (s: SceneStructure) =>
  Math.floor(roll(s.rect.x, s.rect.y, s.rect.width, s.height) * 1e6);
const steel = (s: SceneStructure, { i, j, k }: Cell) =>
  STEEL[Math.floor(roll(seedOf(s), i, j, k) * STEEL.length)]!;
const grid = (s: SceneStructure) => {
  const { width: w, height: h } = s.rect;
  const long = Math.max(w, h),
    deep = Math.min(w, h);
  return {
    alongX: w >= h,
    n: Math.max(1, Math.round(long / 6)),
    m: Math.max(1, Math.round(deep / 2.2)),
    long,
    deep,
    levels: Math.max(1, Math.round(s.height / CONTAINER_HEIGHT)),
  };
};
/** The boxes one side of a stack shows. */
export function boxUnits(s: SceneStructure, edge: Edge): Unit[] {
  const { alongX, n, m, long, deep, levels } = grid(s);
  const side = (edge === "north") === alongX;
  const count = side ? n : m,
    each = (side ? long : deep) / count;
  // The side shows the row nearest the camera; an end shows whichever box is last in it.
  const near = alongX ? 0 : m - 1;
  const last = alongX ? n - 1 : 0;
  return Array.from({ length: levels }, (_, k) =>
    Array.from({ length: count }, (_, c) => ({
      i: side ? c : last,
      j: side ? near : c,
      k,
      s0: c * each,
      s1: (c + 1) * each,
      z: k * CONTAINER_HEIGHT,
      end: !side,
    })),
  ).flat();
}

const WARM = ["#ffc57e", "#ffb45e", "#ffd9a2", "#8fe0ee", "#ff9ac8"] as const;
/** Somebody has cut a window in some of them, and a light is on behind some of those. */
export function dressBox(face: BackFace) {
  const { structure: s, edge, look } = face;
  const seed = seedOf(s) + (edge === "north" ? 0 : 5000);
  const lit = look.hour === "night" ? (look.light === "dark" ? 0.12 : 0.5) : 0;
  for (const [n, u] of boxUnits(s, edge).entries()) {
    const pick = (q: number) => roll(seed, n, q);
    const doorHere = u.k === 0 && face.door !== undefined && face.door > u.s0 && face.door < u.s1;
    const spots = u.end ? [(u.s0 + u.s1) / 2] : [u.s0 + 1.3, (u.s0 + u.s1) / 2, u.s1 - 1.3];
    for (const [c, at] of spots.entries()) {
      if (doorHere && Math.abs(at - face.door!) < 1.5) continue;
      if (pick(c) > (u.end ? 0.3 : 0.46)) continue;
      const wide = u.end ? 0.42 : 0.5 + pick(c + 4) * 0.3;
      const on = pick(c + 8) < lit;
      face.windows.push({
        s0: at - wide,
        s1: at + wide,
        z0: u.z + 0.95,
        z1: u.z + 1.85,
        kind: "sash",
        ...(on && { lit: WARM[Math.floor(pick(c + 12) * WARM.length)]! }),
      });
      if (pick(c + 16) < 0.2 && u.k > 0) face.boxes.push({ s: at, z: u.z + 0.28, kind: "air" });
    }
    if (u.k === 0 && !doorHere && !u.end && look.state !== "kept" && pick(20) < 0.4)
      face.tags.push({
        s: u.s0 + 1.4 + pick(21) * 1.4,
        z: 0.6 + pick(22) * 0.5,
        size: 0.75 + pick(23) * 0.5,
        n: Math.floor(pick(24) * 1000),
      });
  }
}

function paintUnit(ctx: Context, face: BackFace, u: Unit, seed: number) {
  const { structure: s, look } = face;
  const c = steel(s, u);
  const pick = (q: number) => roll(seed, u.i, u.j, u.k, u.end ? 1 : 0, q);
  const w = u.s1 - u.s0,
    H = CONTAINER_HEIGHT;
  rect(ctx, u.s0, u.z, w, H, c);
  if (u.end) {
    rect(ctx, u.s0 + 0.14, u.z + 0.16, w - 0.28, H - 0.3, shade(c, 0.86));
    rect(ctx, u.s0 + w / 2 - 0.02, u.z + 0.16, 0.04, H - 0.3, "#0a0f11");
    for (const t of [0.24, 0.4, 0.6, 0.76]) {
      const x = u.s0 + w * t;
      rect(ctx, x + 0.03, u.z + 0.16, 0.03, H - 0.3, "#00000070");
      rect(ctx, x - 0.02, u.z + 0.16, 0.045, H - 0.3, "#a9b2af");
      rect(ctx, x - 0.02, u.z + 1.0, 0.26, 0.06, "#cdd4d0");
    }
    for (const x of [u.s0 + 0.15, u.s1 - 0.23])
      for (const z of [0.5, 1.2, 1.9]) rect(ctx, x, u.z + z, 0.08, 0.14, shade(c, 0.42));
  } else {
    for (let x = u.s0 + 0.14; x < u.s1 - 0.2; x += 0.24) {
      rect(ctx, x, u.z + 0.16, 0.07, H - 0.3, veil(shade(c, 1.34), 0.8));
      rect(ctx, x + 0.12, u.z + 0.16, 0.08, H - 0.3, veil(shade(c, 0.54), 0.8));
    }
    if (pick(1) < 0.36) {
      // Whoever shipped it, as blocks: a mark and a line of something under it.
      const x = u.s0 + 0.5 + pick(2) * (w - 3.4);
      const ink = veil("#ded9c6", 0.75);
      rect(ctx, x, u.z + 1.5, 0.5, 0.5, ink);
      rect(ctx, x + 0.12, u.z + 1.62, 0.26, 0.26, c);
      for (let k = 0; k < 4; k++) rect(ctx, x + 0.68 + k * 0.42, u.z + 1.56, 0.3, 0.38, ink);
      rect(ctx, x, u.z + 1.3, 1.9, 0.07, ink);
    }
  }
  // Rust from the seams, and from anything that was ever bolted on.
  const rust = { kept: 3, worn: 8, filthy: 13, ruined: 20 }[look.state];
  for (let k = 0; k < rust; k++) {
    const x = u.s0 + 0.1 + pick(30 + k) * (w - 0.3),
      long = 0.2 + pick(60 + k) * 1.1,
      top = u.z + 0.4 + pick(90 + k) * (H - 0.5);
    const g = ctx.createLinearGradient(0, top, 0, top - long);
    g.addColorStop(0, veil("#7d3f1c", 0.7));
    g.addColorStop(1, veil("#7d3f1c", 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, top - long, 0.05 + pick(120 + k) * 0.12, long);
  }
  rect(ctx, u.s0, u.z, w, 0.15, shade(c, 0.66));
  rect(ctx, u.s0, u.z + 0.15, w, 0.02, "#00000080");
  rect(ctx, u.s0, u.z + H - 0.14, w, 0.14, shade(c, 1.2));
  rect(ctx, u.s0, u.z + H - 0.16, w, 0.025, "#00000070");
  for (const x of [u.s0, u.s1 - 0.13]) {
    rect(ctx, x, u.z, 0.13, H, shade(c, 1.08));
    for (const z of [u.z, u.z + H - 0.13]) rect(ctx, x, z, 0.13, 0.13, shade(c, 0.5));
  }
  rect(ctx, u.s0 - 0.02, u.z, 0.04, H, "#070a0b");
  rect(ctx, u.s0, u.z - 0.03, w, 0.05, "#070a0b");
}

const CLOTH = ["#c9c2ad", "#a1433f", "#3f7c8a", "#d0a043", "#6a5a94", "#7c8f52"] as const;
/** A window cut with a torch and framed with whatever fitted. */
function paintCutWindow(ctx: Context, w: BackFace["windows"][number], n: number) {
  const { s0, s1, z0, z1 } = w;
  const pick = (q: number) => roll(n, s0, z0, q);
  const [wide, high] = [s1 - s0, z1 - z0];
  rect(ctx, s0 - 0.12, z0 - 0.12, wide + 0.24, high + 0.24, "#0b0f11b8");
  rect(ctx, s0 - 0.08, z0 - 0.08, wide + 0.16, high + 0.16, "#8f968f");
  if (w.lit) {
    const g = ctx.createLinearGradient(0, z1, 0, z0);
    g.addColorStop(0, w.lit);
    g.addColorStop(1, shade(w.lit, 0.62));
    ctx.fillStyle = g;
    ctx.fillRect(s0, z0, wide, high);
    // A shelf, a lamp, somebody's back.
    if (pick(1) < 0.45) {
      disc(ctx, s0 + wide * 0.62, z0 + high * 0.55, 0.13, "#3a2418c0");
      rect(ctx, s0 + wide * 0.62 - 0.2, z0, 0.4, high * 0.42, "#3a2418c0");
    } else rect(ctx, s0, z0 + high * 0.3, wide * 0.7, 0.05, "#3a241890");
  } else {
    const g = ctx.createLinearGradient(s0, z1, s1, z0);
    g.addColorStop(0, "#31454f");
    g.addColorStop(0.5, "#121a1f");
    g.addColorStop(1, "#22313a");
    ctx.fillStyle = g;
    ctx.fillRect(s0, z0, wide, high);
  }
  const cloth = CLOTH[Math.floor(pick(2) * CLOTH.length)]!;
  if (pick(3) < 0.6) {
    rect(ctx, s0, z0, wide * 0.24, high, veil(cloth, 0.92));
    rect(ctx, s1 - wide * 0.2, z0, wide * 0.2, high, veil(shade(cloth, 0.8), 0.92));
  }
  rect(ctx, s0 + wide / 2 - 0.02, z0, 0.04, high, "#737a76");
  if (pick(4) < 0.4) {
    // A bit of awning, striped.
    for (let k = 0; k < 6; k++)
      shape(
        ctx,
        [
          [s0 - 0.14 + (k * (wide + 0.28)) / 6, z1 + 0.34],
          [s0 - 0.14 + ((k + 1) * (wide + 0.28)) / 6, z1 + 0.34],
          [s0 - 0.2 + ((k + 1) * (wide + 0.4)) / 6, z1 + 0.04],
          [s0 - 0.2 + (k * (wide + 0.4)) / 6, z1 + 0.04],
        ],
        k % 2 ? "#d8d0ba" : cloth,
      );
  }
  if (pick(5) < 0.42) {
    rect(ctx, s0 - 0.04, z0 - 0.3, wide + 0.08, 0.2, "#6d4a32");
    for (let k = 0; k < 9; k++)
      disc(
        ctx,
        s0 + (k / 8) * wide,
        z0 - 0.08 + pick(k + 10) * 0.12,
        0.09,
        k % 3 ? "#5f8a44" : "#c95a6a",
      );
  }
}

function paintWashing(ctx: Context, from: number, to: number, z: number, n: number) {
  const at = (t: number) => z - Math.sin(t * Math.PI) * 0.18;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) ctx.lineTo(from + ((to - from) * i) / 12, at(i / 12));
  ctx.strokeStyle = "#c9c4b6";
  ctx.lineWidth = 0.025;
  ctx.stroke();
  const many = Math.floor((to - from) / 0.42);
  for (let i = 1; i < many; i++) {
    if (roll(n, i, 1) < 0.24) continue;
    const t = i / many,
      x = from + (to - from) * t,
      long = 0.34 + roll(n, i, 2) * 0.42;
    const c = CLOTH[Math.floor(roll(n, i, 3) * CLOTH.length)]!;
    rect(ctx, x - 0.13, at(t) - long, 0.3, long, "#00000045");
    rect(ctx, x - 0.16, at(t) - long, 0.3, long, c);
    rect(ctx, x - 0.02, at(t) - long, 0.05, long, shade(c, 0.72));
    if (long < 0.5)
      for (const d of [-0.24, 0.12]) rect(ctx, x + d, at(t) - 0.17, 0.12, 0.15, shade(c, 0.9));
  }
}

function paintBoxDoor(ctx: Context, s: number, n: number) {
  const c = (["#8d3a32", "#2f5f6b", "#c08a35", "#55703f"] as const)[Math.floor(roll(n, 5) * 4)]!;
  rect(ctx, s - 0.66, 0, 1.32, 2.2, "#0b0f11b8");
  rect(ctx, s - 0.6, 0, 1.2, 2.14, "#8f968f");
  rect(ctx, s - 0.5, 0.05, 1.0, 2.0, c);
  rect(ctx, s - 0.5, 0.05, 0.1, 2.0, shade(c, 1.3));
  rect(ctx, s - 0.32, 1.3, 0.64, 0.5, "#1b2529");
  rect(ctx, s - 0.28, 1.34, 0.56, 0.42, "#e0b26e");
  rect(ctx, s + 0.3, 0.95, 0.07, 0.24, "#d8ded9");
  rect(ctx, s - 0.62, 0, 1.24, 0.14, "#6d5a42");
  // A number and a light over it, so whoever is coming home can find it.
  rect(ctx, s + 0.72, 1.5, 0.26, 0.2, "#e4ddc8");
  rect(ctx, s + 0.77, 1.55, 0.05, 0.1, "#3a3a38");
  rect(ctx, s + 0.85, 1.55, 0.08, 0.1, "#3a3a38");
}

export function paintBoxes(
  ctx: Context,
  face: BackFace,
  tag: (t: BackFace["tags"][number]) => void,
  freight?: HTMLImageElement,
) {
  const seed = seedOf(face.structure);
  const units = boxUnits(face.structure, face.edge);
  for (const u of units) paintUnit(ctx, face, u, seed);
  if (freight) {
    for (const u of units)
      if (!u.end) {
        const c = steel(face.structure, u);
        ctx.save();
        ctx.globalAlpha = 0.88;
        freightFace(
          ctx,
          freight,
          ["#93402e", "#ad7a32", "#b5aa8c"].includes(c),
          u.s0,
          u.z,
          u.s1 - u.s0,
          CONTAINER_HEIGHT,
        );
        ctx.restore();
      }
    return;
  }
  for (const t of face.tags) tag(t);
  for (const w of face.windows) paintCutWindow(ctx, w, seed);
  for (const [n, u] of units.entries()) {
    if (u.end || !u.k) continue;
    if (roll(seed, n, 71) < 0.34) paintWashing(ctx, u.s0 + 0.3, u.s1 - 0.3, u.z + 0.62, seed + n);
    // The way up: a ladder welded to the one below.
    if (u.k === 1 && roll(seed, n, 72) < 0.5) {
      const x = roll(seed, n, 73) < 0.5 ? u.s0 + 0.45 : u.s1 - 0.45;
      for (const d of [-0.2, 0.2]) {
        rect(ctx, x + d + 0.04, 0, 0.04, u.z + 0.9, "#00000070");
        rect(ctx, x + d, 0, 0.05, u.z + 0.9, "#c3a24a");
      }
      for (let z = 0.25; z < u.z + 0.8; z += 0.3) rect(ctx, x - 0.2, z, 0.42, 0.045, "#d9b95c");
    }
  }
  if (face.door !== undefined) paintBoxDoor(ctx, face.door, seed);
  // Power, borrowed, from one end to the other.
  if (face.to - face.from > 5)
    for (let k = 0; k < 2; k++) {
      const z = CONTAINER_HEIGHT - 0.1 + k * 0.16;
      ctx.beginPath();
      for (let x = face.from; x <= face.to; x += 0.5)
        ctx.lineTo(x, z - Math.abs(Math.sin((x + k) * 0.52)) * 0.22);
      ctx.strokeStyle = k ? "#14181a" : "#7a2f28";
      ctx.lineWidth = 0.045;
      ctx.stroke();
    }
}

/* ------------------------------------------------------------------ rigs */

const PAINT: readonly Hex[] = ["#b9ad8f", "#3f6d73", "#a2532f", "#6f7a52", "#8a8f8c", "#6a4a63"];
type Rig = "bus" | "trailer" | "van";
const rigKind = (s: SceneStructure): Rig =>
  (["bus", "trailer", "van", "trailer"] as const)[Math.floor(roll(seedOf(s), 1) * 4)]!;
const rigPaint = (s: SceneStructure) => PAINT[Math.floor(roll(seedOf(s), 2) * PAINT.length)]!;
/** Where the body of it starts, over the wheels. */
const BED = 0.62;
const longSide = (s: SceneStructure, edge: Edge) =>
  (edge === "north") === s.rect.width > s.rect.height;

export function dressRig(face: BackFace) {
  const { structure: s, edge, look, length } = face;
  if (!longSide(s, edge)) return;
  const seed = seedOf(s);
  const lit = look.hour === "night" ? (look.light === "dark" ? 0.2 : 0.62) : 0;
  const kind = rigKind(s);
  const every = kind === "bus" ? 1.3 : 2.5;
  const [z0, z1] = kind === "bus" ? [1.5, 2.3] : [1.42, 2.12];
  for (let at = kind === "bus" ? 1.2 : 2, n = 0; at < length - 2.6; at += every, n++) {
    if (Math.abs(at - rigDoor(s)) < (kind === "bus" ? 0.9 : 1.3)) continue;
    if (kind !== "bus" && roll(seed, n, 11) < 0.36) continue;
    const wide = kind === "bus" ? 0.54 : 0.6;
    face.windows.push({
      s0: at - wide,
      s1: at + wide,
      z0,
      z1,
      kind: "sash",
      ...(roll(seed, n, 12) < lit && { lit: WARM[Math.floor(roll(seed, n, 13) * WARM.length)]! }),
    });
  }
}
const rigDoor = (s: SceneStructure) => {
  const long = Math.max(s.rect.width, s.rect.height);
  return Math.round(long * (0.38 + roll(seedOf(s), 3) * 0.24)) + 0.5;
};

function wheel(ctx: Context, x: number, r = 0.46) {
  disc(ctx, x, r, r, "#0c1012");
  disc(ctx, x, r, r * 0.58, "#79817d");
  disc(ctx, x, r, r * 0.5, "#4a514f");
  disc(ctx, x, r, r * 0.16, "#b7bebb");
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    disc(ctx, x + Math.cos(a) * r * 0.34, r + Math.sin(a) * r * 0.34, 0.035, "#c9cfcb");
  }
}

export function paintRig(ctx: Context, face: BackFace) {
  const { structure: s, height: H, length } = face;
  const seed = seedOf(s);
  const kind = rigKind(s);
  const c = rigPaint(s);
  const trim = PAINT[Math.floor(roll(seed, 4) * PAINT.length)]!;
  // What is under it is only dark.
  rect(ctx, 0, 0, length, BED, "#090c0d");
  if (!longSide(s, face.edge)) {
    rect(ctx, 0, BED, length, H - BED, shade(c, 0.92));
    rect(ctx, 0, BED, length, 0.16, "#22282a");
    for (const x of [0.12, length - 0.5]) {
      rect(ctx, x, 0, 0.38, 0.8, "#0c1012");
      rect(ctx, x, BED + 0.24, 0.3, 0.16, "#c23a2c");
      rect(ctx, x + 0.04, BED + 0.44, 0.2, 0.1, "#e2a13a");
    }
    if (kind === "trailer") {
      rect(ctx, length / 2 - 0.02, BED + 0.18, 0.04, H - BED - 0.3, "#0a0f11");
      for (const t of [0.26, 0.74]) {
        rect(ctx, length * t, BED + 0.18, 0.05, H - BED - 0.3, "#b1b9b5");
        rect(ctx, length * t, BED + 0.9, 0.24, 0.05, "#d6dcd7");
      }
    } else {
      rect(ctx, 0.36, 1.5, length - 0.72, 0.78, "#0f1619");
      rect(ctx, 0.42, 1.56, length - 0.84, 0.66, "#3b545d");
      shape(
        ctx,
        [
          [0.6, 1.56],
          [1.0, 1.56],
          [1.3, 2.22],
          [0.9, 2.22],
        ],
        "#ffffff24",
      );
    }
    rect(ctx, 0, H - 0.12, length, 0.12, shade(c, 1.22));
    return;
  }
  rect(ctx, 0, BED, length, H - BED, c);
  if (kind === "trailer") {
    for (let x = 0; x < length; x += 0.6) {
      rect(ctx, x, BED, 0.035, H - BED, "#00000055");
      rect(ctx, x + 0.035, BED, 0.03, H - BED, "#ffffff30");
      for (let z = BED + 0.2; z < H; z += 0.5) disc(ctx, x + 0.1, z, 0.018, "#00000050");
    }
    // Somebody has painted the length of it: hills, a road and a very large sun.
    const m = length * (0.62 + roll(seed, 5) * 0.12);
    const [lo, hi] = [BED + 0.2, H - 0.24];
    ctx.save();
    ctx.beginPath();
    ctx.rect(m - 2.3, lo, 4.4, hi - lo);
    ctx.clip();
    rect(ctx, m - 2.3, lo, 4.4, hi - lo, "#27304f");
    rect(ctx, m - 2.3, lo, 4.4, (hi - lo) * 0.62, "#8c3a5c");
    disc(ctx, m + 0.3, lo + 0.86, 0.82, "#f0a03c");
    for (let k = 0; k < 4; k++) rect(ctx, m - 0.6, lo + 0.5 + k * 0.24, 1.9, 0.06, "#8c3a5c");
    shape(
      ctx,
      [
        [m - 2.3, lo],
        [m - 2.3, lo + 0.6],
        [m - 1.3, lo + 0.98],
        [m - 0.3, lo + 0.4],
        [m + 0.8, lo + 0.76],
        [m + 2.1, lo + 0.34],
        [m + 2.1, lo],
      ],
      "#1a1a30",
    );
    shape(
      ctx,
      [
        [m - 0.5, lo],
        [m + 0.5, lo],
        [m + 0.24, lo + 0.44],
        [m + 0.18, lo + 0.44],
      ],
      "#43dbe8",
    );
    ctx.restore();
    rect(ctx, m - 2.3, lo, 4.4, 0.05, trim);
    rect(ctx, m - 2.3, hi - 0.05, 4.4, 0.05, trim);
  } else {
    rect(ctx, 0, BED, length, 0.5, shade(trim, 0.86));
    rect(ctx, 0, BED + 0.5, length, 0.09, mix(trim, "#fff2d0", 0.4));
    if (kind === "bus") rect(ctx, 0.3, 1.4, length - 0.9, 1.0, "#1a2225");
    for (let x = 0.7; x < length; x += 1.3) rect(ctx, x, BED, 0.02, H - BED, "#00000038");
  }
  for (const w of face.windows) paintCutWindow(ctx, w, seed);
  const d = rigDoor(s);
  rect(ctx, d - 0.5, 0.42, 1.0, 2.0, "#0d1214");
  rect(ctx, d - 0.43, BED - 0.1, 0.86, 1.82, shade(c, 0.74));
  rect(ctx, d - 0.3, 1.5, 0.6, 0.62, "#e6b06a");
  rect(ctx, d + 0.24, 1.2, 0.08, 0.2, "#dfe4df");
  rect(ctx, d - 0.46, 0.2, 0.92, 0.1, "#8a7350");
  rect(ctx, d - 0.4, 0, 0.06, 0.22, "#5d4c36");
  rect(ctx, d + 0.34, 0, 0.06, 0.22, "#5d4c36");
  // The cab, at the end of it.
  if (kind !== "bus") {
    const x = length - 2.1;
    rect(ctx, x, 0, 0.24, H, "#07090a");
    rect(ctx, x + 0.24, BED - 0.2, 1.86, H - BED + 0.2, shade(trim, 0.95));
    rect(ctx, x + 0.5, 1.56, 1.06, 0.8, "#10181b");
    rect(ctx, x + 0.55, 1.61, 0.96, 0.7, "#47626c");
    shape(
      ctx,
      [
        [x + 0.7, 1.61],
        [x + 1.0, 1.61],
        [x + 1.3, 2.31],
        [x + 1.0, 2.31],
      ],
      "#ffffff2e",
    );
    rect(ctx, x + 0.46, 0.56, 0.03, 1.9, "#00000070");
    rect(ctx, x + 1.6, 0.56, 0.03, 1.9, "#00000070");
    rect(ctx, x + 0.6, 1.3, 0.2, 0.05, "#dfe4df");
    rect(ctx, x + 1.72, 0.9, 0.34, 0.24, "#f3e6b8");
  } else rect(ctx, length - 0.36, 1.0, 0.3, 0.24, "#f3e6b8");
  wheel(ctx, length - 1.1);
  wheel(ctx, 1.3);
  if (kind === "trailer") wheel(ctx, 2.36);
  else if (length > 9) wheel(ctx, 2.4, 0.44);
  const grime = ctx.createLinearGradient(0, BED, 0, BED + 0.9);
  grime.addColorStop(0, "#3d2d1ac0");
  grime.addColorStop(1, "#3d2d1a00");
  ctx.fillStyle = grime;
  ctx.fillRect(0, BED, length, 0.9);
  rect(ctx, 0, H - 0.12, length, 0.12, shade(c, 1.22));
  // Lights strung along the top of it.
  ctx.beginPath();
  for (let x = 0; x <= length; x += 0.25)
    ctx.lineTo(x, H - 0.2 - Math.abs(Math.sin(x * 1.05)) * 0.24);
  ctx.strokeStyle = "#14181a";
  ctx.lineWidth = 0.03;
  ctx.stroke();
  for (const x of bulbs(length)) disc(ctx, x, bulbHeight(H, x), 0.06, "#ffe9b8");
}
const bulbs = (length: number) =>
  Array.from({ length: Math.floor(length / 0.75) }, (_, i) => 0.4 + i * 0.75);
const bulbHeight = (H: number, x: number) => H - 0.24 - Math.abs(Math.sin(x * 1.05)) * 0.24;

/* ------------------------------------------------------------------ on top of them */

/** The top of a stack or a rig, and what people keep up there. */
export function paintMassTop(ctx: Context, s: SceneStructure, project: Project, ppm: number) {
  const kind = massOf(s);
  const r = s.rect;
  const seed = seedOf(s);
  const at = (x: number, y: number, z = 0): Point => {
    const p = project({ x: r.x + x, y: r.y + y });
    return { x: p.x, y: p.y - (s.height + z) * ppm };
  };
  const quad = (points: Point[], color: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  const flat = (x: number, y: number, w: number, h: number, color: string, z = 0) =>
    quad([at(x, y, z), at(x + w, y, z), at(x + w, y + h, z), at(x, y + h, z)], color);
  const solid = (x: number, y: number, w: number, h: number, up: number, color: string) => {
    quad([at(x, y), at(x + w, y), at(x + w, y, up), at(x, y, up)], shade(color, 0.92));
    quad(
      [at(x + w, y), at(x + w, y + h), at(x + w, y + h, up), at(x + w, y, up)],
      shade(color, 0.6),
    );
    flat(x, y, w, h, shade(color, 1.24), up);
  };
  if (kind === "rig") {
    const c = rigPaint(s);
    flat(0, 0, r.width, r.height, shade(c, 1.1));
    const x = r.width > r.height;
    const long = Math.max(r.width, r.height);
    for (let t = 0.6; t < long; t += 1.2)
      if (x) flat(t, 0, 0.06, r.height, "#00000038");
      else flat(0, t, r.width, 0.06, "#00000038");
    for (let t = 0.8, n = 0; t < long - 2.6; t += 2.2, n++) {
      const v = roll(seed, n, 21);
      const put = (w: number, h: number, up: number, color: string) =>
        x ? solid(t, 0.4, w, h, up, color) : solid(0.4, t, h, w, up, color);
      if (v < 0.3) {
        put(1.7, 1.1, 0.08, "#263a56");
        for (let k = 1; k < 4; k++)
          if (x) flat(t + k * 0.42, 0.4, 0.03, 1.1, "#7d97b8", 0.09);
          else flat(0.4, t + k * 0.42, 1.1, 0.03, "#7d97b8", 0.09);
      } else if (v < 0.5) put(1.5, 1.0, 0.42, "#7a6846");
      else if (v < 0.68) put(0.8, 0.8, 0.34, "#a64c33");
      else if (v < 0.82) put(0.7, 0.7, 0.26, "#8f9793");
    }
    return;
  }
  const { alongX, n, m, levels, long, deep } = grid(s);
  for (let i = alongX ? 0 : n - 1; alongX ? i < n : i >= 0; i += alongX ? 1 : -1)
    for (let j = 0; j < m; j++) {
      const c = steel(s, { i, j, k: levels - 1 });
      const [a, b, w, h] = alongX
        ? [(i * long) / n, (j * deep) / m, long / n, deep / m]
        : [(j * deep) / m, (i * long) / n, deep / m, long / n];
      flat(a, b, w, h, shade(c, 1.02));
      for (let t = 0.2; t < (alongX ? w : h) - 0.1; t += 0.4) {
        if (alongX) flat(a + t, b + 0.12, 0.12, h - 0.24, veil(shade(c, 0.64), 0.75));
        else flat(a + 0.12, b + t, w - 0.24, 0.12, veil(shade(c, 0.64), 0.75));
      }
      for (const [x, y, ww, hh] of [
        [a, b, w, 0.09],
        [a, b + h - 0.09, w, 0.09],
        [a, b, 0.09, h],
        [a + w - 0.09, b, 0.09, h],
      ] as const)
        flat(x, y, ww, hh, shade(c, 1.3));
    }
  // Farthest first, so what is nearer covers it.
  const things: { x: number; y: number; v: number }[] = [];
  for (let x = 0.5; x < r.width - 1.8; x += 2.2)
    for (let y = 0.5; y < r.height - 1.6; y += 2.2) things.push({ x, y, v: roll(seed, x, y, 22) });
  for (const { x, y, v } of things.sort((a, b) => a.x - a.y - (b.x - b.y))) {
    if (v < 0.12) {
      solid(x, y, 1.7, 1.2, 0.1, "#243850");
      for (let k = 1; k < 4; k++) flat(x + k * 0.42, y, 0.03, 1.2, "#7d97b8", 0.11);
    } else if (v < 0.22) {
      solid(x, y, 1.6, 1.0, 0.36, "#6a4c34");
      for (let k = 0; k < 14; k++) {
        const p = at(
          x + 0.12 + roll(seed, x, k, 23) * 1.4,
          y + 0.1 + roll(seed, y, k, 24) * 0.8,
          0.42,
        );
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, ppm * 0.16, ppm * 0.14, 0, 0, Math.PI * 2);
        ctx.fillStyle = (["#4f7a3a", "#6f9a4c", "#3b5f2f"] as const)[k % 3]!;
        ctx.fill();
      }
    } else if (v < 0.3) {
      // A sheet on four poles, with a chair under it.
      for (const [a, b] of [
        [0, 1.4],
        [0, 0],
        [1.6, 1.4],
        [1.6, 0],
      ] as const) {
        const [p, q] = [at(x + a, y + b), at(x + a, y + b, 1.5)];
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.strokeStyle = "#8b9390";
        ctx.lineWidth = ppm * 0.06;
        ctx.stroke();
      }
      const c = CLOTH[1 + Math.floor(roll(seed, x, y, 25) * 5)]!;
      for (let k = 0; k < 6; k++)
        flat(x - 0.1 + k * 0.3, y - 0.1, 0.3, 1.6, k % 2 ? "#cfc6ae" : c, 1.5);
    } else if (v < 0.38) {
      solid(x, y, 0.9, 0.9, 1.0, "#3f7687");
    }
  }
}

/* ------------------------------------------------------------------ pictures, lit */

export type WallScreen = { s: number; z: number; w: number; h: number; color: Hex; n: number };
const NEON: readonly Hex[] = ["#ff3f8e", "#35dcff", "#b86bff", "#4dffb0", "#ffb43a"];

/** Which of these walls has one, and where on it: up over the windows of the ground floor. */
export function hangScreens(faces: readonly BackFace[], chance: number) {
  let had = 0;
  for (const f of faces) {
    if (massOf(f.structure) || f.structure.id === "hut" || f.structure.id === "booth") continue;
    if (f.height < 5.4 || f.to - f.from < 7 || had >= 4) continue;
    if (roll(f.seed, 201) > chance) continue;
    const tall = roll(f.seed, 202) < 0.4 && f.height > 7.5;
    const [w, h] = tall ? [1.9, 3.6] : [4.4, 2.2];
    const s = f.from + 1 + w / 2 + roll(f.seed, 203) * Math.max(0, f.to - f.from - w - 2);
    const z = Math.min(f.height - h - 0.5, 3.1);
    f.screens = [
      {
        s,
        z,
        w,
        h,
        color: NEON[Math.floor(roll(f.seed, 204) * 5)]!,
        n: Math.floor(roll(f.seed, 205) * 1e4),
      },
    ];
    had++;
    const [a, b] = [s - w / 2 - 0.3, s + w / 2 + 0.3];
    f.windows = f.windows.filter(
      (q) => q.s1 < a || q.s0 > b || q.z1 < z - 0.2 || q.z0 > z + h + 0.2,
    );
    f.boxes = f.boxes.filter((q) => q.s < a - 0.5 || q.s > b + 0.5 || q.z < z - 1);
    f.pipes = f.pipes.filter((q) => q < a || q > b);
    if (f.escape !== undefined && f.escape > a - 1.7 && f.escape < b + 1.7) delete f.escape;
    if (f.duct !== undefined && f.duct > a - 0.6 && f.duct < b + 0.6) delete f.duct;
  }
}

/** What is on it. Never a word: a face, an eye, a bottle, a hand, a skyline. */
export function paintScreen(ctx: Context, p: WallScreen) {
  const [x, z, w, h] = [p.s - p.w / 2, p.z, p.w, p.h];
  const other = NEON[(NEON.indexOf(p.color) + 1 + (p.n % 3)) % NEON.length]!;
  rect(ctx, x - 0.16, z - 0.2, w + 0.32, h + 0.36, "#07090bd0");
  rect(ctx, x - 0.12, z - 0.12, w + 0.24, h + 0.24, "#2a3134");
  rect(ctx, x - 0.12, z + h + 0.09, w + 0.24, 0.03, "#8d9794");
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, z, w, h);
  ctx.clip();
  const g = ctx.createLinearGradient(x, z + h, x + w, z);
  g.addColorStop(0, shade(p.color, 0.5));
  g.addColorStop(1, shade(other, 0.34));
  ctx.fillStyle = g;
  ctx.fillRect(x, z, w, h);
  const u = Math.min(w, h);
  ctx.translate(x + w / 2, z + h / 2);
  const pale = mix(p.color, "#ffffff", 0.62);
  switch (p.n % 5) {
    case 0: {
      // A face from the side, with something across the eyes.
      const k = u * 0.5;
      shape(
        ctx,
        [
          [-0.2, -1],
          [-0.26, -0.5],
          [-0.62, -0.42],
          [-0.66, 0.2],
          [-0.5, 0.72],
          [-0.05, 0.95],
          [0.42, 0.8],
          [0.6, 0.4],
          [0.62, 0.14],
          [0.8, -0.12],
          [0.64, -0.18],
          [0.66, -0.34],
          [0.58, -0.4],
          [0.6, -0.56],
          [0.42, -0.7],
          [0.16, -0.66],
          [0.2, -1],
        ].map(([a, b]) => [a! * k, b! * k] as const),
        pale,
      );
      shape(
        ctx,
        [
          [-0.66, 0.2],
          [-0.5, 0.78],
          [-0.02, 1.02],
          [0.46, 0.86],
          [0.5, 0.62],
          [0.0, 0.6],
          [-0.2, 0.1],
          [-0.3, -0.5],
          [-0.66, -0.5],
        ].map(([a, b]) => [a! * k, b! * k] as const),
        shade(other, 0.42),
      );
      shape(
        ctx,
        [
          [-0.1, 0.34],
          [0.7, 0.32],
          [0.72, 0.06],
          [-0.1, 0.12],
        ].map(([a, b]) => [a! * k, b! * k] as const),
        other,
      );
      if (w > h)
        for (let i = 0; i < 4; i++)
          rect(
            ctx,
            u * 0.62,
            u * (0.26 - i * 0.18),
            u * (0.34 - i * 0.05),
            u * 0.07,
            i ? veil(pale, 0.7) : other,
          );
      break;
    }
    case 1: {
      const k = u * 0.44;
      ctx.beginPath();
      ctx.moveTo(-k * 1.7, 0);
      ctx.quadraticCurveTo(0, k * 1.5, k * 1.7, 0);
      ctx.quadraticCurveTo(0, -k * 1.5, -k * 1.7, 0);
      ctx.fillStyle = pale;
      ctx.fill();
      disc(ctx, 0, 0, k * 0.66, other);
      disc(ctx, 0, 0, k * 0.5, shade(other, 0.4));
      disc(ctx, 0, 0, k * 0.24, "#0a0a10");
      disc(ctx, -k * 0.2, k * 0.2, k * 0.12, "#ffffff");
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i / 8) * Math.PI * 2);
        rect(ctx, k * 0.72, -k * 0.03, k * 0.2, k * 0.06, pale);
        ctx.restore();
      }
      break;
    }
    case 2: {
      const k = u * 0.42;
      const left = w > h ? -u * 0.5 : 0;
      ctx.translate(left, 0);
      rect(ctx, -k * 0.34, -k, k * 0.68, k * 1.25, other);
      shape(
        ctx,
        [
          [-k * 0.34, k * 0.25],
          [k * 0.34, k * 0.25],
          [k * 0.14, k * 0.62],
          [-k * 0.14, k * 0.62],
        ],
        other,
      );
      rect(ctx, -k * 0.14, k * 0.6, k * 0.28, k * 0.34, pale);
      rect(ctx, -k * 0.34, -k * 0.6, k * 0.68, k * 0.5, pale);
      disc(ctx, 0, -k * 0.35, k * 0.17, p.color);
      rect(ctx, -k * 0.26, -k * 0.95, k * 0.09, k * 1.15, "#ffffff66");
      for (let i = 0; i < 9; i++)
        disc(
          ctx,
          k * (0.6 + roll(p.n, i) * 0.5) * (i % 2 ? 1 : -1),
          k * (roll(p.n, i, 2) * 1.8 - 0.9),
          k * 0.05 * (1 + roll(p.n, i, 3)),
          veil(pale, 0.8),
        );
      if (w > h)
        for (let i = 0; i < 3; i++)
          rect(
            ctx,
            u * 0.5,
            u * (0.2 - i * 0.2),
            u * (0.7 - i * 0.16),
            u * 0.1,
            i ? veil(pale, 0.7) : pale,
          );
      break;
    }
    case 3: {
      // A chromed hand, open.
      const k = u * 0.46;
      for (const [a, l] of [
        [-0.5, 0.86],
        [-0.17, 1],
        [0.15, 0.95],
        [0.46, 0.74],
      ] as const) {
        rect(ctx, k * a - k * 0.12, -k * 0.1, k * 0.24, k * l, pale);
        for (const t of [0.3, 0.62])
          rect(
            ctx,
            k * a - k * 0.12,
            -k * 0.1 + k * l * t,
            k * 0.24,
            k * 0.05,
            shade(p.color, 0.5),
          );
      }
      shape(
        ctx,
        [
          [-k * 0.64, 0],
          [k * 0.6, 0],
          [k * 0.42, -k * 0.8],
          [-k * 0.42, -k * 0.8],
        ],
        pale,
      );
      shape(
        ctx,
        [
          [k * 0.5, -k * 0.3],
          [k * 0.98, k * 0.16],
          [k * 0.84, k * 0.32],
          [k * 0.4, -k * 0.02],
        ],
        pale,
      );
      disc(ctx, 0, -k * 0.34, k * 0.2, other);
      disc(ctx, 0, -k * 0.34, k * 0.1, "#ffffff");
      break;
    }
    default: {
      for (let i = 0; i < 12; i++) {
        const t = i / 12;
        const up = h * (0.24 + roll(p.n, i, 5) * 0.6);
        rect(
          ctx,
          -w / 2 + t * w + 0.04,
          -h / 2,
          w / 12 - 0.08,
          up,
          i % 3 ? veil(pale, 0.75) : other,
        );
      }
      disc(ctx, w * 0.2, h * 0.24, u * 0.17, pale);
    }
  }
  ctx.restore();
  // The lines it is made of.
  for (let y = z; y < z + h; y += 0.11) rect(ctx, x, y, w, 0.03, "#00000038");
}

const corners = (at: FacePoint, p: WallScreen, by = 0) => [
  at(p.s - p.w / 2 - by, 0.12, p.z - by),
  at(p.s + p.w / 2 + by, 0.12, p.z - by),
  at(p.s + p.w / 2 + by, 0.12, p.z + p.h + by),
  at(p.s - p.w / 2 - by, 0.12, p.z + p.h + by),
];
/** What on this face lights itself: it is seen at its own colour, whatever the hour. */
export function paintSelfLit(ctx: Context, face: BackFace, at: FacePoint, zMax = 99, power = 0.85) {
  const fill = (points: Point[], color: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  for (const p of face.screens ?? [])
    if (p.z + p.h <= zMax) fill(corners(at, p), `rgba(255,255,255,${power})`);
  if (!massOf(face.structure)) return;
  for (const w of face.windows)
    if (w.lit && w.z1 <= zMax)
      fill(
        [at(w.s0, 0, w.z0), at(w.s1, 0, w.z0), at(w.s1, 0, w.z1), at(w.s0, 0, w.z1)],
        "rgba(255,255,255,.34)",
      );
}
/** And the light it throws about itself. */
export function paintSelfGlow(ctx: Context, face: BackFace, at: FacePoint, ppm: number, zMax = 99) {
  const halo = (p: Point, r: number, color: string, power: number) => {
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * ppm);
    g.addColorStop(0, veil(color, power));
    g.addColorStop(1, veil(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r * ppm, p.y - r * ppm, r * ppm * 2, r * ppm * 2);
  };
  if (face.look.hour === "day") return;
  for (const p of face.screens ?? []) {
    if (p.z + p.h > zMax) continue;
    halo(at(p.s, 0.2, p.z + p.h / 2), Math.max(p.w, p.h) * 0.95, p.color, 0.3);
  }
  if (
    massOf(face.structure) === "rig" &&
    longSide(face.structure, face.edge) &&
    face.look.light !== "dark"
  )
    for (const x of bulbs(face.length)) {
      const z = bulbHeight(face.height, x);
      if (z > zMax || x < face.from || x > face.to) continue;
      const p = at(x, 0.02, z);
      halo(p, 0.34, "#ffc46a", 0.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, ppm * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = "#fff3cf";
      ctx.fill();
    }
}
