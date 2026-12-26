/** The backs of buildings: what an alley is made of.
 *
 * The map says where a wall stands and how tall it is. This says what is on it, worked out
 * from the wall's own position and from what the Game Master said about the spot, so the
 * same alley has the same drainpipe on every visit. Paint only: no window here opens, no
 * door is drawn that the map does not have, and nothing stands in anybody's way. */
import type { Arena, OutdoorLook, OutdoorWalls, Point, SceneStructure } from "@/engine";
import { edgeFrame, exposedSpans, hash, type Edge } from "./frontage";
import { mix, shade, veil, type Hex } from "./placeLook";
import { openAt } from "./openFloor";
import {
  dressBox,
  dressRig,
  hangScreens,
  massOf,
  paintBoxes,
  paintRig,
  paintScreen,
  type WallScreen,
} from "./openMasses";

type Context = CanvasRenderingContext2D;

export type WallWindow = {
  s0: number;
  s1: number;
  z0: number;
  z1: number;
  kind: "barred" | "sash" | "boarded" | "grille";
  /** Somebody is in. */
  lit?: Hex;
};
export type WallLamp = { s: number; z: number; out: number; kind: "bulkhead" | "shade" | "flood" };
export type WallSign = { s: number; z: number; color: Hex };
export interface BackFace {
  structure: SceneStructure;
  edge: Edge;
  length: number;
  height: number;
  /** From one floor to the next. */
  storey: number;
  /** The stretch of it a camera can reach. */
  from: number;
  to: number;
  onto: "lane" | "street";
  finish: OutdoorWalls;
  color: Hex;
  look: OutdoorLook;
  seed: number;
  door?: number;
  windows: WallWindow[];
  vents: { s: number; z: number }[];
  boxes: { s: number; z: number; kind: "air" | "meter" }[];
  pipes: number[];
  duct?: number;
  escape?: number;
  lamps: WallLamp[];
  sign?: WallSign;
  tags: { s: number; z: number; size: number; n: number }[];
  bills: { s: number; n: number }[];
  /** A lit picture as big as a wall will take (`openMasses.ts`). */
  screens?: WallScreen[];
}

/** How far from the board a wall is still worth painting. */
const SEEN = { from: -14, to: 46 };
const BAY = 3;
/** The first upstairs sill, and a floor's height where the wall has room for it: a low
 * building has lower ceilings, never a window through its roof. */
const SILL = 3.55;
const STOREY = { least: 2.5, most: 2.9 };
/** A window and what has to be left over it. */
const HEAD = 1.9;
const DIRT = { kept: 0.2, worn: 0.55, filthy: 1, ruined: 0.9 } as const;

const COLORS: Record<OutdoorWalls, readonly Hex[]> = {
  brick: ["#7a4738", "#6a3f35", "#85684c", "#5d4640"],
  concrete: ["#7b7d79", "#6f7371", "#86827a"],
  metal: ["#56676a", "#6a685e", "#5c646c", "#6e6152"],
  plaster: ["#8d8068", "#6f7f7a", "#96705a", "#807a86"],
  panel: ["#5c656d", "#6a7075", "#4d5963"],
};
const NEON: readonly Hex[] = ["#ff3f8e", "#35dcff", "#b86bff", "#4dffb0"];
const inside = (p: Point, r: { x: number; y: number; width: number; height: number }) =>
  p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

/** Every wall of an alley the board shows, and what hangs on it. */
export function backFaces(arena: Arena): BackFace[] {
  const env = arena.environment!;
  const look = env.outdoors!;
  // Open ground is all one floor, and what looks onto a park or a market is a frontage.
  const open = openAt(look);
  const lane = env.zones.filter((z) => open || z.kind === "alley" || z.kind === "loading");
  const front = open && ["park", "market", "lot"].includes(open);
  const faces: BackFace[] = [];
  for (const structure of env.structures)
    for (const edge of ["north", "east"] as const) {
      const frame = edgeFrame(structure.rect, edge);
      const start = edge === "north" ? structure.rect.x : structure.rect.y;
      const from = Math.max(0, SEEN.from - start),
        to = Math.min(frame.length, SEEN.to - start);
      if (to - from < 1) continue;
      // Where the next building stands against this one there is only plain wall, for when
      // that building is cut away and it shows.
      const spans = exposedSpans(structure, edge, env.structures);
      const bare = (a: number, b = a) => spans.some(([x, y]) => a >= x && b <= y);
      const alley = (s: number) => lane.some((z) => inside(frame.world(s, 0.5), z.rect));
      const r = structure.rect;
      const seed = Math.floor(hash(env.seed % 9973, r.x, r.y, edge === "north" ? 1 : 2) * 1e6);
      const pick = (n: number, m = 0) => hash(seed % 9973, n, m, 7);
      const steps = Array.from({ length: Math.floor(to - from) }, (_, i) => from + i + 0.5);
      const inLane = steps.filter((s) => alley(s) && bare(s));
      const outside = steps.filter((s) => bare(s));
      const colors = COLORS[look.walls];
      const upper = structure.height - SILL - HEAD;
      const storeys = Math.max(0, Math.floor(upper / STOREY.least) + 1);
      const storey = storeys > 1 ? Math.min(STOREY.most, upper / (storeys - 1)) : STOREY.most;
      const face: BackFace = {
        structure,
        edge,
        length: frame.length,
        height: structure.height,
        storey,
        from,
        to,
        onto:
          !front && (inLane.length > outside.length * 0.3 || inLane.length > 6) ? "lane" : "street",
        finish: look.walls,
        // One building, one colour, whichever side of it is showing.
        color: colors[Math.floor(hash(env.seed % 9973, r.x, r.y, 5) * colors.length)]!,
        look,
        seed,
        windows: [],
        vents: [],
        boxes: [],
        pipes: [],
        lamps: [],
        tags: [],
        bills: [],
      };
      const entrance = env.entrances?.find((e) => e.structureId === structure.id);
      if (entrance) {
        const s = edge === "north" ? entrance.position.x - r.x : entrance.position.y - r.y;
        const out =
          edge === "north" ? r.y - entrance.position.y : entrance.position.x - r.x - r.width;
        if (out > 0 && out < 2 && s > 0 && s < frame.length) face.door = s;
      }
      const mass = massOf(structure);
      if (mass) {
        (mass === "box" ? dressBox : dressRig)(face);
        faces.push(face);
        continue;
      }
      if (structure.id === "booth")
        // Glass on two sides, so whoever is in it can see who is not paying.
        face.windows.push({
          s0: 0.5,
          s1: edge === "north" ? 2.1 : 3.5,
          z0: 1.05,
          z1: 2.3,
          kind: "sash",
          ...(look.hour === "night" && look.light !== "dark" && { lit: "#ffc57e" as const }),
        });
      const nearDoor = (s: number, by: number) =>
        face.door !== undefined && Math.abs(s - face.door) < by;

      // Bays are counted from the middle of what people see, so both ends are never cut.
      const count = Math.floor((to - from) / BAY);
      const first = from + (to - from - count * BAY) / 2;
      if (look.walls !== "panel" && face.onto === "lane" && structure.height > 6.5 && count > 2) {
        const at = inLane[Math.floor(inLane.length * (0.35 + pick(1) * 0.3))];
        if (at !== undefined && !nearDoor(at, 3)) face.escape = at;
      }
      const lit = look.hour === "night" ? (look.light === "dark" ? 0.06 : 0.17) : 0;
      for (let i = 0; i < count; i++) {
        const c = first + (i + 0.5) * BAY;
        if (!bare(c - 0.75, c + 0.75)) continue;
        for (let k = 0; k < storeys; k++) {
          const z0 = SILL + k * storey;
          const n = pick(i, 20 + k);
          if (n > 0.86) continue;
          const boarded = look.state === "ruined" && n < 0.4;
          const on = !boarded && pick(i, 40 + k) < lit;
          face.windows.push({
            s0: c - 0.55,
            s1: c + 0.55,
            z0,
            z1: z0 + 1.45,
            kind: boarded ? "boarded" : "sash",
            ...(on && { lit: pick(i, 41 + k) < 0.7 ? ("#ffc57e" as const) : ("#8fd8e8" as const) }),
          });
          if (!boarded && pick(i, 60 + k) < 0.3 && look.walls !== "panel")
            face.boxes.push({ s: c - 0.1, z: z0 - 0.62, kind: "air" });
        }
        if (nearDoor(c, 2.1)) continue;
        const n = pick(i, 3);
        if (face.onto === "street") {
          if (n < 0.62)
            face.windows.push({ s0: c - 1.05, s1: c + 1.05, z0: 0.62, z1: 2.5, kind: "grille" });
          else if (n < 0.8) face.bills.push({ s: c, n: i });
          continue;
        }
        if (n < 0.24)
          face.windows.push({
            s0: c - 0.55,
            s1: c + 0.55,
            z0: 1.55,
            z1: 2.35,
            kind: look.state === "ruined" && n < 0.12 ? "boarded" : "barred",
            ...(lit > 0.1 && n < 0.07 && { lit: "#ffc57e" as const }),
          });
        else if (n < 0.38) face.vents.push({ s: c, z: 0.55 });
        else if (n < 0.5) face.boxes.push({ s: c, z: 0.45, kind: "meter" });
        else if (n < 0.62 && look.state !== "kept") face.bills.push({ s: c, n: i });
      }
      // Graffiti goes on over whatever is there, at the height an arm reaches.
      const tags = { kept: 0, worn: 0.24, filthy: 0.62, ruined: 0.55 }[look.state];
      for (const [i, s] of inLane.filter((_, i) => i % 3 === 1).entries())
        if (face.tags.length < 3 && pick(i, 80) < tags && !nearDoor(s, 2.4) && bare(s, s + 2.6))
          face.tags.push({
            s,
            z: 0.55 + pick(i, 81) * 0.5,
            size: 0.7 + pick(i, 82) * 0.6,
            n: Math.floor(pick(i, 83) * 1000),
          });
      for (let i = 0; i <= count; i++) {
        const s = first + i * BAY;
        if (bare(s) && pick(i, 5) < 0.36 && !nearDoor(s, 0.8) && s > from + 0.3 && s < to - 0.3)
          face.pipes.push(s);
      }
      if (face.onto === "lane" && look.walls !== "panel") {
        const s = inLane[Math.floor(inLane.length * (0.12 + pick(2) * 0.76))];
        if (s !== undefined && !nearDoor(s, 1.6) && Math.abs(s - (face.escape ?? -99)) > 3)
          face.duct = s;
      }
      faces.push(face);
    }
  hangLamps(
    faces,
    look,
    lane.map((z) => z.rect),
  );
  if (open && open !== "camp" && open !== "containers")
    hangScreens(faces, { neon: 0.95, lamps: 0.4, flood: 0.25, dark: 0 }[look.light]);
  return faces;
}

/** Where the light the Game Master described comes from. */
function hangLamps(
  faces: readonly BackFace[],
  look: OutdoorLook,
  lane: readonly { x: number; y: number; width: number; height: number }[],
) {
  const reached = (f: BackFace, s: number) =>
    lane.some((r) => inside(edgeFrame(f.structure.rect, f.edge).world(s, 0.6), r));
  const clear = (f: BackFace, s: number) =>
    Math.abs(s - (f.duct ?? -99)) > 0.7 && Math.abs(s - (f.escape ?? -99)) > 2;
  for (const f of faces) {
    if (f.door === undefined) continue;
    f.lamps.push({ s: f.door, z: 2.62, out: 0.3, kind: "bulkhead" });
    if (look.light === "neon") {
      const at = [1.9, -1.9, 2.6, -2.6].find(
        (d) => reached(f, f.door! + d) && clear(f, f.door! + d),
      );
      f.sign = {
        s: f.door + (at ?? 1.9),
        z: 2.9,
        color: NEON[Math.floor(hash(f.seed, 91) * NEON.length)]!,
      };
    }
  }
  // Nothing hangs where a sign does.
  for (const f of faces) {
    const s = f.sign?.s;
    if (s === undefined) continue;
    f.windows = f.windows.filter((w) => w.s1 < s - 0.7 || w.s0 > s + 0.7 || w.z0 > 5.4);
    f.boxes = f.boxes.filter((b) => Math.abs(b.s - s) > 1.1 || b.z > 5.4);
    f.pipes = f.pipes.filter((p) => Math.abs(p - s) > 0.7);
  }
  const open = openAt(look);
  const lit = faces.filter((f) => f.onto === "lane" || open);
  // Homes and rigs have their own windows, and a park has its own lamps.
  const spaced = open === "waterfront" || open === "rooftop" ? 13 : open ? Infinity : 8;
  if (look.light === "lamps" && spaced < 99)
    for (const f of lit)
      for (let s = f.from + 3; s < f.to - 1; s += 1.5) {
        const near = [...f.lamps.map((l) => l.s)].some((l) => Math.abs(l - s) < spaced);
        if (near || !reached(f, s) || !clear(f, s)) continue;
        f.lamps.push({ s, z: 3.35, out: 0.85, kind: "shade" });
      }
  if (look.light === "flood") {
    const best = [...lit].sort((a, b) => spread(b) - spread(a))[0];
    if (best) {
      const spots = Array.from({ length: 40 }, (_, i) => best.from + i * 1.5).filter(
        (s) => s < best.to && reached(best, s) && clear(best, s),
      );
      const s = spots[Math.floor(spots.length / 2)];
      if (s !== undefined) best.lamps.push({ s, z: 5.3, out: 1.1, kind: "flood" });
    }
  }
  function spread(f: BackFace) {
    let n = 0;
    for (let s = f.from; s < f.to; s++) if (reached(f, s)) n++;
    return n;
  }
}

/* ------------------------------------------------------------------ the wall, laid flat */

const PPM = 56;
const picker = (seed: number) => (n: number) => {
  const v = Math.sin((seed % 1000) * 3.17 + n * 12.9898) * 43758.5453;
  return v - Math.floor(v);
};

/** One wall as a flat picture, `from` to `to` along it and its foot at the bottom. */
export function backElevation(
  face: BackFace,
  make: () => HTMLCanvasElement,
  freight?: HTMLImageElement,
): HTMLCanvasElement {
  const canvas = make();
  canvas.width = Math.ceil((face.to - face.from) * PPM);
  canvas.height = Math.ceil(face.height * PPM);
  const ctx = canvas.getContext("2d")!;
  // Metres along the wall and up it.
  ctx.setTransform(PPM, 0, 0, -PPM, -face.from * PPM, face.height * PPM);
  const mass = massOf(face.structure);
  if (mass) {
    if (mass === "box") paintBoxes(ctx, face, (t) => paintTag(ctx, face, t), freight);
    else paintRig(ctx, face);
    paintFoot(ctx, face);
    return canvas;
  }
  paintFinish(ctx, face);
  paintWear(ctx, face);
  for (const v of face.vents) paintVent(ctx, face, v);
  for (const w of face.windows) paintWindow(ctx, face, w);
  for (const s of face.pipes) paintPipe(ctx, face, s);
  paintCables(ctx, face);
  for (const b of face.bills) paintBills(ctx, face, b);
  for (const t of face.tags) paintTag(ctx, face, t);
  if (face.door !== undefined) paintDoor(ctx, face, face.door);
  for (const p of face.screens ?? []) paintScreen(ctx, p);
  paintFoot(ctx, face);
  return canvas;
}
/** Dark along the bottom, where the wet and the dirt get to. */
function paintFoot(ctx: Context, face: BackFace) {
  const foot = ctx.createLinearGradient(0, 0, 0, 0.9);
  foot.addColorStop(0, "rgba(6,8,9,.62)");
  foot.addColorStop(0.35, `rgba(9,11,10,${0.2 + DIRT[face.look.state] * 0.18})`);
  foot.addColorStop(1, "rgba(9,11,10,0)");
  ctx.fillStyle = foot;
  ctx.fillRect(face.from, 0, face.to - face.from, 0.9);
}

const rect = (ctx: Context, x: number, z: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, z, w, h);
};
const stroke = (ctx: Context, points: number[][], color: string, width: number) => {
  ctx.beginPath();
  points.forEach(([x, z], i) => (i ? ctx.lineTo(x!, z!) : ctx.moveTo(x!, z!)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke();
};

function bricks(
  ctx: Context,
  { from, to, height, seed }: Pick<BackFace, "from" | "to" | "height" | "seed">,
  color: Hex,
) {
  const w = 0.29,
    h = 0.105;
  const pick = picker(seed);
  rect(ctx, from, 0, to - from, height, shade(color, 0.56));
  for (let row = 0, z = 0; z < height; row++, z += h) {
    const shift = row % 2 ? w / 2 : 0;
    for (let i = Math.floor((from - shift) / w); i * w + shift < to; i++) {
      const v = pick(i * 31 + row * 7.7);
      const c =
        v > 0.9
          ? shade(color, 0.7)
          : v < 0.1
            ? mix(color, "#e8d2b4", 0.2)
            : shade(color, 0.88 + v * 0.26);
      rect(ctx, i * w + shift + 0.012, z + 0.01, w - 0.024, h - 0.022, c);
    }
  }
}

function paintFinish(ctx: Context, face: BackFace) {
  const { from, to, height, color, seed, finish } = face;
  const pick = picker(seed);
  const L = to - from;
  const spots = (n: number, k: number) =>
    Array.from({ length: Math.max(1, Math.round((L / 10) * n)) }, (_, i) => ({
      s: from + pick(k + i * 3) * L,
      z: pick(k + i * 3 + 1) * height,
      v: pick(k + i * 3 + 2),
    }));
  switch (finish) {
    case "brick": {
      bricks(ctx, face, color);
      // Patched over the years with whatever brick was cheap.
      for (const p of spots(1.2, 200)) {
        const w = 0.9 + p.v * 1.6,
          h = 0.7 + pick(p.s) * 1.2;
        ctx.save();
        ctx.beginPath();
        ctx.rect(p.s, p.z, Math.round(w / 0.29) * 0.29, Math.round(h / 0.105) * 0.105);
        ctx.clip();
        bricks(
          ctx,
          { from: p.s, to: p.s + w + 0.3, height, seed: seed + 9 },
          mix(color, "#8f8474", 0.45),
        );
        ctx.restore();
      }
      // The ground floor was painted once.
      if (pick(77) < 0.55) {
        const paint = (["#6d7b74", "#8b8371", "#54646e"] as const)[Math.floor(pick(78) * 3)]!;
        rect(ctx, from, 0, L, 2.5, veil(paint, 0.5));
        for (let i = 0; i < L * 4; i++) {
          const s = from + pick(300 + i) * L,
            z = pick(500 + i) * 2.6;
          rect(
            ctx,
            s,
            z,
            0.1 + pick(i) * 0.3,
            0.08 + pick(i + 9) * 0.16,
            veil(shade(color, 0.95), 0.6),
          );
        }
        rect(ctx, from, 2.48, L, 0.03, "#00000030");
      }
      break;
    }
    case "concrete": {
      rect(ctx, from, 0, L, height, color);
      for (let s = Math.floor(from / 1.2) * 1.2; s < to; s += 1.2)
        for (let z = 0; z < height; z += 0.9) {
          const v = pick(s * 3 + z * 7);
          rect(
            ctx,
            s,
            z,
            1.2,
            0.9,
            v > 0.5 ? veil("#ffffff", (v - 0.5) * 0.12) : veil("#0b0f10", (0.5 - v) * 0.2),
          );
          for (let k = 1; k < 6; k++) rect(ctx, s, z + k * 0.15, 1.2, 0.01, "#00000014");
          rect(ctx, s, z, 1.2, 0.022, "#0000004a");
          rect(ctx, s, z + 0.022, 1.2, 0.012, "#ffffff1c");
          rect(ctx, s, z, 0.022, 0.9, "#0000004a");
          for (const x of [0.25, 0.95]) {
            ctx.beginPath();
            ctx.arc(s + x, z + 0.45, 0.035, 0, Math.PI * 2);
            ctx.fillStyle = "#00000070";
            ctx.fill();
            if (pick(s + x + z) < 0.2) rect(ctx, s + x - 0.02, z - 0.1, 0.04, 0.52, "#6b3f2238");
          }
        }
      break;
    }
    case "metal": {
      rect(ctx, from, 0, L, height, color);
      for (let s = Math.floor(from / 1) * 1; s < to; s += 1) {
        const v = pick(Math.round(s) * 5);
        const sheet =
          v > 0.92
            ? mix(color, "#9aa09c", 0.4)
            : v < 0.08
              ? mix(color, "#74492f", 0.6)
              : shade(color, 0.9 + v * 0.2);
        for (let z = 0; z < height; z += 2.4) {
          rect(ctx, s, z, 1, 2.4, z ? shade(sheet, 1.05) : sheet);
          rect(ctx, s, z, 1, 0.035, "#00000066");
          rect(ctx, s, z + 0.035, 1, 0.02, "#ffffff2b");
          // Rust creeps up from every lap.
          const g = ctx.createLinearGradient(0, z, 0, z + 0.5);
          g.addColorStop(0, veil("#7a3f1f", 0.55));
          g.addColorStop(1, veil("#7a3f1f", 0));
          ctx.fillStyle = g;
          if (pick(s + z * 3) < 0.5) ctx.fillRect(s, z, 1, 0.5);
        }
      }
      for (let s = Math.floor(from / 0.16) * 0.16; s < to; s += 0.16) {
        rect(ctx, s, 0, 0.05, height, "#00000040");
        rect(ctx, s + 0.07, 0, 0.04, height, "#ffffff24");
      }
      break;
    }
    case "plaster": {
      rect(ctx, from, 0, L, height, color);
      for (const p of spots(9, 240)) {
        const g = ctx.createRadialGradient(p.s, p.z, 0, p.s, p.z, 1.3);
        g.addColorStop(0, veil(p.v > 0.5 ? "#ffffff" : "#1a1510", 0.1));
        g.addColorStop(1, veil("#000000", 0));
        ctx.fillStyle = g;
        ctx.fillRect(p.s - 1.4, p.z - 1.4, 2.8, 2.8);
      }
      const dado = mix(shade(color, 0.6), "#3f5560", 0.4);
      rect(ctx, from, 0, L, 1.15, dado);
      rect(ctx, from, 1.15, L, 0.03, "#ffffff2b");
      // Where it has come away, there is brick behind.
      const lost = { kept: 0.2, worn: 1.1, filthy: 1.7, ruined: 2.8 }[face.look.state];
      for (const p of spots(lost, 260)) {
        const r = 0.2 + p.v ** 2 * 1.05;
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < 11; i++) {
          const a = (i / 11) * Math.PI * 2,
            k = r * (0.62 + pick(p.s * 7 + i) * 0.6);
          const x = p.s + Math.cos(a) * k * 1.25,
            z = p.z + Math.sin(a) * k;
          if (i) ctx.lineTo(x, z);
          else ctx.moveTo(x, z);
        }
        ctx.closePath();
        ctx.lineWidth = 0.09;
        ctx.strokeStyle = shade(color, 1.25);
        ctx.stroke();
        ctx.clip();
        bricks(ctx, { from: p.s - 1.6, to: p.s + 1.6, height, seed }, "#75473a");
        ctx.restore();
      }
      break;
    }
    case "panel": {
      const w = 1.5,
        h = 1.2;
      rect(ctx, from, 0, L, height, shade(color, 0.42));
      for (let s = Math.floor(from / w) * w; s < to; s += w)
        for (let z = 0.3; z < height; z += h) {
          const v = pick(s * 5 + z * 11);
          const c = v > 0.88 ? mix(color, "#c9d4da", 0.25) : shade(color, 0.92 + v * 0.14);
          const g = ctx.createLinearGradient(s, z + h, s + w, z);
          g.addColorStop(0, shade(c, 1.14));
          g.addColorStop(1, shade(c, 0.88));
          ctx.fillStyle = g;
          ctx.fillRect(s + 0.02, z + 0.02, w - 0.04, h - 0.04);
          rect(ctx, s + 0.02, z + h - 0.045, w - 0.04, 0.022, "#ffffff3a");
        }
      rect(ctx, from, 0, L, 0.3, "#23292e");
      rect(ctx, from, 3.18, L, 0.1, "#1b2126");
      rect(ctx, from, 3.2, L, 0.05, "#a9c6cf");
      break;
    }
  }
  if (finish === "panel") return;
  // A course at every floor, which is how you count the storeys of a wall like this.
  const band = finish === "metal" ? shade(color, 0.7) : mix(shade(color, 1.05), "#b9b2a2", 0.4);
  for (let z = 3.1; z < height - 1; z += face.storey) {
    rect(ctx, from, z - 0.12, L, 0.1, "#00000052");
    rect(ctx, from, z, L, 0.17, band);
    rect(ctx, from, z + 0.14, L, 0.03, "#ffffff33");
  }
  rect(ctx, from, height - 0.3, L, 0.3, shade(band, 0.85));
  rect(ctx, from, height - 0.38, L, 0.08, "#00000055");
}

/** Water, soot and damp: down from what sticks out, up from the ground. */
function paintWear(ctx: Context, face: BackFace) {
  const { from, to, height, seed, look } = face;
  const pick = picker(seed + 5);
  const dirt = DIRT[look.state];
  const L = to - from;
  const run = (s: number, top: number, long: number, w: number, color: string, power: number) => {
    const g = ctx.createLinearGradient(0, top, 0, top - long);
    g.addColorStop(0, veil(color, power));
    g.addColorStop(1, veil(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(s - w / 2, top);
    ctx.lineTo(s + w / 2, top);
    ctx.lineTo(s + w * 0.2, top - long);
    ctx.lineTo(s - w * 0.3, top - long);
    ctx.fill();
  };
  for (let i = 0; i < L * 1.3 * dirt; i++)
    run(
      from + pick(i) * L,
      height - 0.3,
      1 + pick(i + 40) * 3.4,
      0.12 + pick(i + 80) * 0.5,
      "#0a0d0f",
      0.36,
    );
  for (const w of face.windows)
    if (w.kind !== "grille")
      for (const s of [w.s0 + 0.05, w.s1 - 0.08])
        run(s, w.z0 - 0.08, 0.5 + pick(s) * 1.1, 0.13, "#0a0c0d", 0.3 + dirt * 0.3);
  for (const b of face.boxes.filter((b) => b.kind === "air"))
    run(
      b.s + 0.2,
      b.z,
      1.6,
      0.16,
      face.finish === "metal" ? "#6b3416" : "#1c2419",
      0.35 + dirt * 0.25,
    );
  // Damp and green at the foot, deeper in some places than others.
  for (let i = 0; i < L * 0.7; i++) {
    const s = from + pick(i + 600) * L;
    const r = 0.5 + pick(i + 700) * 1.1;
    const g = ctx.createRadialGradient(s, 0, 0, s, 0, r);
    g.addColorStop(0, veil(pick(i + 800) < 0.35 ? "#2e3b20" : "#0d1111", 0.28 + dirt * 0.3));
    g.addColorStop(1, veil("#0d1111", 0));
    ctx.fillStyle = g;
    ctx.fillRect(s - r, 0, r * 2, r);
  }
  if (look.state !== "ruined") return;
  for (let i = 0; i < L / 3; i++) {
    let s = from + pick(i + 900) * L,
      z = 1 + pick(i + 910) * (height - 2);
    const points = [[s, z]];
    for (let k = 0; k < 7; k++) {
      s += (pick(i * 9 + k) - 0.4) * 0.5;
      z -= 0.15 + pick(i * 7 + k) * 0.3;
      points.push([s, z]);
    }
    stroke(ctx, points, "#070808a8", 0.035);
    stroke(
      ctx,
      points.map(([x, y]) => [x! + 0.025, y!]),
      "#ffffff26",
      0.015,
    );
  }
}

function paintWindow(ctx: Context, face: BackFace, w: WallWindow) {
  const { s0, s1, z0, z1 } = w;
  const width = s1 - s0,
    height = z1 - z0;
  const pick = picker(Math.round(s0 * 97 + z0 * 13));
  const stone = mix(shade(face.color, 1.1), "#b8b0a0", 0.5);
  if (face.finish !== "panel") {
    rect(ctx, s0 - 0.14, z1, width + 0.28, 0.17, stone);
    rect(ctx, s0 - 0.14, z1 - 0.02, width + 0.28, 0.03, "#00000070");
  }
  rect(ctx, s0 - 0.05, z0 - 0.05, width + 0.1, height + 0.1, shade(face.color, 0.4));
  if (w.kind === "boarded") {
    rect(ctx, s0, z0, width, height, "#1a1512");
    for (let i = 0; i * 0.24 < height; i++) {
      const tilt = (pick(i) - 0.5) * 0.12;
      const c = (["#8a6c47", "#755a3b", "#9a7c54"] as const)[Math.floor(pick(i + 5) * 3)]!;
      ctx.save();
      ctx.translate(s0 + width / 2, z0 + 0.12 + i * 0.24);
      ctx.rotate(tilt);
      rect(ctx, -width / 2 - 0.08, -0.105, width + 0.16, 0.2, c);
      rect(ctx, -width / 2 - 0.08, -0.105, width + 0.16, 0.03, "#0000005c");
      for (const x of [-width / 2, width / 2 - 0.04]) rect(ctx, x, -0.02, 0.03, 0.03, "#1d1712");
      ctx.restore();
    }
    return;
  }
  if (w.kind === "grille") {
    // A shop's back window with its shutter down for the night.
    for (let z = z0; z < z1; z += 0.13) {
      rect(ctx, s0, z, width, 0.13, "#5f686a");
      rect(ctx, s0, z, width, 0.03, "#1d2325");
      rect(ctx, s0, z + 0.08, width, 0.03, "#8d9796");
    }
    rect(ctx, s0 - 0.06, z1 - 0.04, width + 0.12, 0.26, "#434b4d");
    rect(ctx, s0 - 0.06, z1 + 0.18, width + 0.12, 0.03, "#929b99");
    for (const s of [s0 - 0.05, s1 - 0.03]) rect(ctx, s, z0 - 0.05, 0.08, height, "#3b4345");
    return;
  }
  const g = ctx.createLinearGradient(s0, z1, s1, z0);
  if (w.lit) {
    g.addColorStop(0, shade(w.lit, 0.72));
    g.addColorStop(1, shade(w.lit, 0.42));
  } else {
    g.addColorStop(0, "#2b3942");
    g.addColorStop(0.45, "#141d23");
    g.addColorStop(0.55, "#22303a");
    g.addColorStop(1, "#0d1418");
  }
  ctx.fillStyle = g;
  ctx.fillRect(s0, z0, width, height);
  if (w.kind === "sash") {
    const n = pick(1);
    if (n < 0.45) {
      rect(
        ctx,
        s0,
        z1 - height * (0.3 + n),
        width,
        height * (0.3 + n),
        w.lit ? "#c99a5e90" : "#8d8672b0",
      );
      for (let z = z1 - height * (0.3 + n); z < z1; z += 0.07)
        rect(ctx, s0, z, width, 0.012, "#00000048");
    } else if (n < 0.75)
      for (const [a, b] of [
        [s0, s0 + width * 0.3],
        [s1 - width * 0.26, s1],
      ] as const)
        rect(ctx, a, z0, b - a, height, w.lit ? "#8d5a3aa8" : "#4d4a4fb8");
    const bar = face.finish === "panel" ? "#20262a" : "#a79f8c";
    for (const [x, z, a, b] of [
      [s0, z0, width, 0.05],
      [s0, z1 - 0.05, width, 0.05],
      [s0, z0 + height * 0.5, width, 0.05],
      [s0, z0, 0.05, height],
      [s1 - 0.05, z0, 0.05, height],
      [s0 + width / 2 - 0.018, z0, 0.036, height],
    ] as const)
      rect(ctx, x, z, a, b, bar);
  } else {
    for (let s = s0 + 0.1; s < s1; s += 0.16) {
      rect(ctx, s, z0 - 0.04, 0.035, height + 0.08, "#0c1012");
      rect(ctx, s, z0 - 0.04, 0.012, height + 0.08, "#7d8786");
    }
    for (const z of [z0 + 0.14, z1 - 0.18]) rect(ctx, s0 - 0.04, z, width + 0.08, 0.035, "#454f50");
  }
  rect(ctx, s0, z1 - 0.13, width, 0.13, "#00000080");
  if (face.finish !== "panel") {
    rect(ctx, s0 - 0.12, z0 - 0.15, width + 0.24, 0.12, stone);
    rect(ctx, s0 - 0.12, z0 - 0.06, width + 0.24, 0.03, "#ffffff45");
    rect(ctx, s0 - 0.12, z0 - 0.22, width + 0.24, 0.07, "#0000005c");
  }
}

function paintVent(ctx: Context, face: BackFace, { s, z }: { s: number; z: number }) {
  rect(ctx, s - 0.52, z - 0.05, 1.04, 0.94, shade(face.color, 0.45));
  rect(ctx, s - 0.46, z, 0.92, 0.82, "#171c1e");
  for (let i = 0; i < 7; i++) {
    rect(ctx, s - 0.46, z + 0.03 + i * 0.115, 0.92, 0.06, "#7c8582");
    rect(ctx, s - 0.46, z + 0.03 + i * 0.115, 0.92, 0.018, "#2b3233");
  }
  const g = ctx.createLinearGradient(0, z + 0.85, 0, z + 2);
  g.addColorStop(0, "#07080980");
  g.addColorStop(1, "#07080900");
  ctx.fillStyle = g;
  ctx.fillRect(s - 0.44, z + 0.85, 0.88, 1.15);
}

function paintPipe(ctx: Context, face: BackFace, s: number) {
  const c = face.finish === "brick" ? "#4a5350" : "#5e6664";
  rect(ctx, s + 0.05, 0, 0.13, face.height - 0.3, "#00000050");
  rect(ctx, s - 0.065, 0.12, 0.13, face.height - 0.4, c);
  rect(ctx, s - 0.045, 0.12, 0.03, face.height - 0.4, shade(c, 1.6));
  rect(ctx, s + 0.035, 0.12, 0.03, face.height - 0.4, shade(c, 0.5));
  for (let z = 0.9; z < face.height - 0.6; z += 1.7) {
    rect(ctx, s - 0.1, z, 0.2, 0.09, shade(c, 0.75));
    rect(ctx, s - 0.1, z + 0.07, 0.2, 0.02, shade(c, 1.5));
  }
  rect(ctx, s - 0.09, 0.02, 0.24, 0.16, shade(c, 0.8));
}

/** Power strung along a wall by people who did not ask. */
function paintCables(ctx: Context, face: BackFace) {
  const pick = picker(face.seed + 11);
  if (face.onto !== "lane" || face.look.state === "kept") return;
  for (let k = 0; k < 2; k++) {
    let s = face.from + pick(k) * 4;
    const z = 2.82 + k * 0.13;
    while (s < face.to) {
      const span = 2 + pick(s * 3 + k) * 2.4;
      if (pick(s * 7 + k) < 0.72) {
        const sag = 0.08 + pick(s) * 0.28;
        for (const [d, color, w] of [
          [-0.05, "#00000055", 0.05],
          [0, k ? "#23282c" : "#1a1c1f", 0.038],
        ] as const) {
          ctx.beginPath();
          ctx.moveTo(s, z + d);
          ctx.quadraticCurveTo(s + span / 2, z - sag * 2 + d, s + span, z + d);
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.stroke();
        }
        rect(ctx, s - 0.05, z - 0.05, 0.1, 0.1, "#5a605f");
      }
      s += span;
    }
  }
}

const WORDS = ["VEX", "NULL", "KRZ", "ROT", "ZED", "OH NO", "8BIT", "HEX", "LUX", "NIX"];
const SPRAY: readonly [Hex, Hex, Hex][] = [
  ["#e2467c", "#1b1220", "#f6d6e4"],
  ["#37b8c9", "#10202a", "#e4fbff"],
  ["#e8b23a", "#2a1a10", "#fff3cf"],
  ["#c8cfcd", "#15181b", "#ff5a4a"],
  ["#7fbf5a", "#14210f", "#eefbe0"],
];
/** The same letters any wall gets, in somebody's own hand. */
function paintTag(ctx: Context, face: BackFace, { s, z, size, n }: BackFace["tags"][number]) {
  const pick = picker(n);
  const [body, dark, edge] = SPRAY[n % SPRAY.length]!;
  ctx.save();
  ctx.translate(s, z);
  ctx.rotate((pick(1) - 0.5) * 0.16);
  if (pick(2) < 0.4) {
    // A quick one: a single line, never lifted.
    ctx.beginPath();
    ctx.moveTo(0, 0.4);
    for (let i = 0; i < 6; i++)
      ctx.bezierCurveTo(
        0.12 + i * 0.22,
        pick(i) * 1.1,
        0.3 + i * 0.2,
        pick(i + 20) * 0.9 - 0.1,
        0.26 + i * 0.22,
        0.25 + pick(i + 40) * 0.5,
      );
    ctx.lineTo(1.75, 0.18);
    ctx.lineTo(0.2, 0.05);
    ctx.strokeStyle = veil(pick(3) < 0.5 ? "#101214" : body, 0.88);
    ctx.lineWidth = 0.055;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
    return;
  }
  const word = WORDS[Math.floor(pick(4) * WORDS.length)]!;
  ctx.scale(size, -size);
  ctx.font = '900 1px "Arial Black", Impact, sans-serif';
  ctx.lineJoin = "round";
  let x = 0;
  const letters = [...word].map((letter, i) => {
    const at = { letter, x, y: (pick(i + 60) - 0.5) * 0.16, turn: (pick(i + 70) - 0.5) * 0.24 };
    x += ctx.measureText(letter).width * 0.9;
    return at;
  });
  const each = (draw: (letter: string) => void) => {
    for (const l of letters) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.turn);
      ctx.transform(1, 0, -0.12, 1, 0, 0);
      draw(l.letter);
      ctx.restore();
    }
  };
  // Paint on a rough wall: thin, a little faded, and never brighter than the wall is lit.
  ctx.globalAlpha = 0.5 + pick(5) * 0.26;
  each((l) => {
    ctx.strokeStyle = veil(edge, 0.3);
    ctx.lineWidth = 0.25;
    ctx.strokeText(l, 0, 0);
  });
  each((l) => {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.14;
    ctx.strokeText(l, 0, 0);
  });
  const g = ctx.createLinearGradient(0, -0.8, 0, 0.05);
  g.addColorStop(0, mix(shade(body, 0.9), "#d8d4c8", 0.22));
  g.addColorStop(0.55, shade(body, 0.8));
  g.addColorStop(1, shade(body, 0.45));
  each((l) => {
    ctx.fillStyle = g;
    ctx.fillText(l, 0, 0);
  });
  for (let i = 0; i < 4; i++)
    rect(ctx, pick(i + 90) * x, 0, 0.02, 0.1 + pick(i + 95) * 0.35, veil(dark, 0.8));
  // Scrubbed at, and flaking.
  for (let i = 0; i < 26; i++)
    rect(
      ctx,
      pick(i + 200) * x,
      -pick(i + 230) * 0.78,
      0.03 + pick(i + 260) * 0.12,
      0.02 + pick(i + 290) * 0.05,
      veil(shade(face.color, 0.85), 0.75),
    );
  ctx.restore();
}

/** Flyers, pasted over one another and half torn off. */
function paintBills(ctx: Context, face: BackFace, { s, n }: BackFace["bills"][number]) {
  const pick = picker(n * 17 + (face.seed % 997));
  const colors: [Hex, Hex][] = [
    ["#d9d2bd", "#a83a34"],
    ["#c7a13e", "#1f2326"],
    ["#4f8f97", "#efe9d8"],
    ["#b85a72", "#1e1a24"],
    ["#d6d9d4", "#2c5a7a"],
  ];
  for (let i = 0; i < 5; i++) {
    const [paper, ink] = colors[Math.floor(pick(i) * colors.length)]!;
    ctx.save();
    ctx.translate(s - 0.95 + i * 0.4, 0.95 + (pick(i + 8) - 0.5) * 0.35);
    ctx.rotate((pick(i + 16) - 0.5) * 0.12);
    const w = 0.42,
      h = 0.6;
    rect(ctx, 0.02, -0.03, w, h, "#00000055");
    rect(ctx, 0, 0, w, h, shade(paper, 0.86));
    rect(ctx, 0.04, h - 0.17, w - 0.08, 0.12, ink);
    if (pick(i + 24) < 0.5) {
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.42, 0.12, 0, Math.PI * 2);
      ctx.fillStyle = veil(ink, 0.8);
      ctx.fill();
    } else rect(ctx, 0.08, 0.18, w - 0.16, 0.2, veil(ink, 0.7));
    for (let k = 0; k < 3; k++)
      rect(ctx, 0.06, 0.05 + k * 0.035, w - 0.12 - k * 0.05, 0.014, veil(ink, 0.7));
    if (pick(i + 32) < 0.45) {
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w, h * 0.5);
      ctx.lineTo(w * 0.6, h * 0.3);
      ctx.lineTo(w * 0.35, 0);
      ctx.fillStyle = shade(face.color, 0.82);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** The back door the map has: steel, kicked, and nothing written on it. */
function paintDoor(ctx: Context, face: BackFace, s: number) {
  const paint = (["#5b2f2c", "#2f4a45", "#3d4a58", "#6a5a34"] as const)[
    Math.floor(hash(face.seed, 33) * 4)
  ]!;
  const w = 1.06,
    h = 2.12;
  rect(ctx, s - w / 2 - 0.16, 0, w + 0.32, h + 0.18, "#0000004d");
  rect(ctx, s - w / 2 - 0.11, 0, w + 0.22, h + 0.12, "#4c5352");
  rect(ctx, s - w / 2 - 0.11, h + 0.09, w + 0.22, 0.03, "#a5ada8");
  const g = ctx.createLinearGradient(s - w / 2, h, s + w / 2, 0);
  g.addColorStop(0, shade(paint, 1.3));
  g.addColorStop(1, shade(paint, 0.72));
  ctx.fillStyle = g;
  ctx.fillRect(s - w / 2, 0.04, w, h);
  for (const z of [0.42, 1.24]) {
    rect(ctx, s - w / 2 + 0.12, z, w - 0.24, 0.66, shade(paint, 0.72));
    rect(ctx, s - w / 2 + 0.14, z, w - 0.28, 0.63, paint);
    rect(ctx, s - w / 2 + 0.14, z + 0.61, w - 0.28, 0.02, "#ffffff2e");
  }
  rect(ctx, s - w / 2, 0.04, w, 0.26, "#767e7b");
  rect(ctx, s - w / 2, 0.28, w, 0.02, "#c1c8c3");
  rect(ctx, s + w / 2 - 0.18, 0.98, 0.09, 0.24, "#aab1ac");
  rect(ctx, s + w / 2 - 0.26, 1.06, 0.15, 0.05, "#d5dad5");
  rect(ctx, s - 0.12, 1.66, 0.24, 0.14, "#11181b");
  rect(ctx, s - 0.1, 1.68, 0.2, 0.1, "#46606a");
  // An entry pad by it.
  rect(ctx, s + w / 2 + 0.26, 1.2, 0.17, 0.26, "#22292b");
  rect(ctx, s + w / 2 + 0.28, 1.36, 0.13, 0.07, "#5fa58d");
}
