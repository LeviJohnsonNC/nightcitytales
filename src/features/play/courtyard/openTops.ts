/** What hangs over open ground: the tops of trees, and strings of bulbs from stall to stall.
 *
 * Taller than one saved piece, so each is a picture of its own over the piece it grows from,
 * sorted by where that stands and gone when it is. Nobody is ever hidden by one for long:
 * the board thins out whatever somebody walks behind. */
import type { Arena, OutdoorLook, Point, Rect } from "@/engine";
import type { Project } from "./composedPainter";
import { openAt, roll } from "./openFloor";
import { mix, shade, veil, type Hex } from "./placeLook";
import type { Signature } from "./roomSignatures";

type Context = CanvasRenderingContext2D;
type Pass = "albedo" | "light" | "glow";
/** Over anybody's head. */
export const CANOPY = { bottom: 2.4, top: 5.7 };

type Leaf = "leaf" | "blossom" | "palm" | "bare";
/** What grows here: one kind to a place, with the odd one out. */
export function treeKind(look: OutdoorLook, seed: number, n: number): Leaf {
  if (look.state === "ruined") return roll(seed, n, 1) < 0.65 ? "bare" : "leaf";
  const at = openAt(look);
  if (at && ["camp", "lot", "waterfront", "rooftop"].includes(at)) return "palm";
  if (look.light === "neon") return roll(seed, n, 2) < 0.78 ? "blossom" : "leaf";
  return look.state === "kept" && roll(seed, 3) < 0.45 && roll(seed, n, 4) < 0.6
    ? "blossom"
    : "leaf";
}
const GREENS: readonly Hex[] = ["#4c7a3c", "#3f6b45", "#5f7f38", "#4a7050"];
const PINKS: readonly Hex[] = ["#c96a8f", "#b9608f", "#d184a0"];
const NEON: readonly Hex[] = ["#ff3f8e", "#35dcff", "#b86bff", "#4dffb0"];

const oval = (ctx: Context, p: Point, rx: number, ry: number, color: string, turn = 0) => {
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
};

/** One tree top. `up` is the foot of the trunk on the screen, and `m` a metre there. */
export function paintCanopy(
  ctx: Context,
  foot: Point,
  m: number,
  kind: Leaf,
  seed: number,
  look: OutdoorLook,
  pass: Pass = "albedo",
) {
  const n = (...q: number[]) => roll(seed, ...q);
  const at = (x: number, z: number): Point => ({ x: foot.x + x * m, y: foot.y - z * m });
  const night = look.hour === "night";
  // Lamps set in the ground shine up into it, and somebody has wound a string of lights round.
  const wound = night && look.light !== "dark" && (look.light === "neon" || look.state === "kept");
  const color = look.light === "neon" ? NEON[seed % 4]! : ("#ffd79a" as const);
  if (pass === "light") {
    if (!wound) return;
    const p = at(0, 2.6);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 2.7 * m);
    g.addColorStop(0, veil(color, 0.75));
    g.addColorStop(0.5, veil(color, 0.32));
    g.addColorStop(1, veil(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 3 * m, p.y - 3 * m, 6 * m, 6 * m);
    return;
  }
  if (pass === "glow") {
    if (!wound || kind === "bare") return;
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 5.5,
        t = i / 26;
      const r = kind === "palm" ? 0.2 : 1.75 * Math.sin(0.5 + t * 2.3);
      if (Math.sin(a) < -0.25) continue;
      const p =
        kind === "palm"
          ? at(Math.cos(a) * r, 2.45 + t * 1.6)
          : at(Math.cos(a) * r, 2.9 + t * 2.4 - Math.sin(a) * 0.34);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 0.22 * m);
      g.addColorStop(0, veil(color, 0.8));
      g.addColorStop(1, veil(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(p.x - 0.22 * m, p.y - 0.22 * m, 0.44 * m, 0.44 * m);
      oval(ctx, p, 0.045 * m, 0.045 * m, "#fffbe9");
    }
    return;
  }
  const bark = "#54422f" as const;
  const limb = (points: Point[], width: number, c: string) => {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = c;
    ctx.lineWidth = width * m;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke();
  };
  if (kind === "palm") {
    limb([at(0, 2.3), at(0.06, 3.4), at(0.02, 4.5)], 0.32, shade(bark, 0.7));
    limb([at(-0.05, 2.3), at(0.01, 3.4), at(-0.02, 4.5)], 0.2, "#7d6547");
    for (let z = 2.4; z < 4.5; z += 0.16) limb([at(-0.14, z), at(0.17, z + 0.04)], 0.03, "#33281c");
    const fronds = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2 + n(i, 5) * 0.3;
      return { a, far: Math.sin(a) };
    }).sort((p, q) => q.far - p.far);
    for (const [i, { a, far }] of fronds.entries()) {
      const long = 1.7 + n(i, 6) * 0.5;
      const spine = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8;
        return at(
          Math.cos(a) * long * t,
          4.55 + far * long * 0.5 * t + Math.sin(t * 2.5) * 0.62 - t * t * 0.95,
        );
      });
      const c = shade("#5d8a3e", 0.66 + (1 - far) * 0.24 + n(i, 7) * 0.16);
      for (let k = 1; k < 9; k++) {
        const [p, q] = [spine[k - 1]!, spine[k]!];
        const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const [ux, uy] = [(q.x - p.x) / d, (q.y - p.y) / d];
        const w = m * 0.42 * Math.sin((k / 9) * Math.PI * 0.86 + 0.32);
        for (const side of [-1, 1])
          for (const f of [0, 0.5]) {
            const o = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
            ctx.beginPath();
            ctx.moveTo(o.x, o.y);
            ctx.lineTo(
              o.x + ux * w * 0.75 - uy * w * side,
              o.y + uy * w * 0.75 + ux * w * side + w * 0.24,
            );
            ctx.strokeStyle = side > 0 ? shade(c, 0.82) : c;
            ctx.lineWidth = m * 0.075;
            ctx.stroke();
          }
      }
      ctx.beginPath();
      spine.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.strokeStyle = shade(c, 1.32);
      ctx.lineWidth = m * 0.04;
      ctx.stroke();
    }
    return;
  }
  // The boughs, up into whatever is on them.
  const boughs = Array.from(
    { length: kind === "bare" ? 9 : 5 },
    (_, i, all = kind === "bare" ? 9 : 5) => {
      const a = -1.15 + (2.3 * i) / (all - 1);
      return { a, l: 1.5 + n(i, 11) * 0.8 };
    },
  );
  for (const [i, { a, l }] of boughs.entries()) {
    const tip = (t: number, bend = 0) =>
      at(Math.sin(a) * l * t + bend, 2.6 + Math.cos(a * 0.8) * l * t);
    limb([at(0, 2.2), tip(0.4), tip(0.75, 0.1)], 0.17, shade(bark, 0.72));
    limb([tip(0.7, 0.08), tip(1.05, -0.06)], 0.09, bark);
    if (kind === "bare")
      for (const k of [0.45, 0.65, 0.85, 1]) {
        const s = n(i, k * 10) < 0.5 ? -1 : 1;
        const p = tip(k, 0.05);
        limb(
          [
            p,
            { x: p.x + s * m * 0.34, y: p.y - m * 0.3 },
            { x: p.x + s * m * 0.44, y: p.y - m * 0.62 },
          ],
          0.045,
          bark,
        );
      }
  }
  if (kind === "bare") return;
  const base = kind === "blossom" ? PINKS[seed % 3]! : GREENS[seed % 4]!;
  // Clumps of it: the dark underneath first, then up toward the light.
  const clumps = Array.from({ length: 34 }, (_, i) => {
    const a = n(i, 21) * Math.PI * 2,
      r = Math.sqrt(n(i, 22));
    const z = (n(i, 23) - 0.42) * 1.5;
    const wide = 1.55 * Math.sqrt(Math.max(0.12, 1 - (z / 1.35) ** 2));
    return {
      x: Math.cos(a) * r * wide,
      y: Math.sin(a) * r * wide * 0.5,
      z: 4.1 + z,
      s: 0.46 + n(i, 24) * 0.3,
      v: n(i, 25),
    };
  }).sort((p, q) => p.z - p.y - (q.z - q.y));
  for (const c of clumps)
    oval(ctx, at(c.x, c.z + c.y - 0.13), c.s * m * 1.08, c.s * m * 0.92, shade(base, 0.36));
  for (const [i, c] of clumps.entries()) {
    const up = (c.z - 3) / 2.4;
    const p = at(c.x, c.z + c.y);
    const tone = shade(base, 0.5 + up * 0.5 + c.v * 0.12);
    oval(ctx, p, c.s * m, c.s * m * 0.84, tone);
    oval(
      ctx,
      { x: p.x - c.s * m * 0.22, y: p.y - c.s * m * 0.24 },
      c.s * m * 0.68,
      c.s * m * 0.52,
      shade(tone, 1.17),
    );
    // Leaves at the edge of each, so it is not a ball.
    for (let k = 0; k < 15; k++) {
      const a = n(i, k, 26) * Math.PI * 2,
        r = c.s * m * (0.55 + n(i, k, 27) * 0.52);
      const q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r * 0.86 };
      const lift = 0.84 + (1 - Math.sin(a)) * 0.24;
      oval(
        ctx,
        q,
        m * 0.1,
        m * 0.062,
        kind === "blossom" && n(i, k, 28) < 0.3 ? mix(tone, "#ffe9ee", 0.6) : shade(tone, lift),
        a + 0.6,
      );
    }
  }
}

/** Trees nobody can reach, past the edge of the map on the two sides that are looked at. */
function backdrop(arena: Arena, seed: number): Point[] {
  const { width: W, height: H } = arena.extent;
  const walks = arena.environment!.zones.filter((z) => z.kind === "sidewalk").map((z) => z.rect);
  const clear = (p: Point) =>
    walks.every(
      (r) =>
        p.x < r.x - 1.4 ||
        p.x > r.x + r.width + 1.4 ||
        p.y < r.y - 1.4 ||
        p.y > r.y + r.height + 1.4,
    );
  const spots: Point[] = [];
  for (let t = -4, i = 0; t < H + 8; t += 3.6 + roll(seed, i, 41) * 2.6, i++)
    spots.push({ x: -2.6 - roll(seed, i, 42) * 5, y: t });
  for (let t = -4, i = 0; t < W + 6; t += 3.6 + roll(seed, i, 43) * 2.6, i++)
    spots.push({ x: t, y: H + 2.6 + roll(seed, i, 44) * 5 });
  return spots.filter(clear);
}

export function topsFor(arena: Arena, project: Project, ppm: number): Signature[] {
  const env = arena.environment!;
  const look = env.outdoors;
  if (!look) return [];
  const seed = env.seed % 9973;
  const tops: Signature[] = [];
  const tree = (id: string, c: Point, n: number, owners: string[], trunk: boolean) => {
    const own = Math.floor(roll(seed, n, 51) * 1e5);
    const kind = treeKind(look, seed, n);
    const foot = project(c);
    // Behind the map nobody measures them, so they need not all be the one height.
    const size = trunk ? 0.9 + roll(own, 52) * 0.5 : 0.92 + roll(own, 52) * 0.16;
    const m = ppm * size;
    const r = 1.8;
    tops.push({
      id,
      owners,
      rect: { x: c.x - r, y: c.y - r, width: r * 2, height: r * 2 },
      elevation: trunk ? { bottom: 0, top: 5.7 } : CANOPY,
      bounds: {
        x: foot.x - m * 2.9,
        y: foot.y - m * 6.3,
        width: m * 5.8,
        height: m * (trunk ? 6.7 : 4.5),
      },
      paint: (ctx, pass) => {
        if (trunk && pass === "albedo") {
          oval(ctx, { x: foot.x + m * 0.1, y: foot.y }, m * 0.7, m * 0.34, "#070b0980");
          const g = ctx.createLinearGradient(foot.x - m * 0.2, 0, foot.x + m * 0.2, 0);
          g.addColorStop(0, "#33281d");
          g.addColorStop(0.35, "#79614a");
          g.addColorStop(1, "#2a2018");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(foot.x - m * 0.28, foot.y + m * 0.06);
          ctx.lineTo(foot.x - m * 0.15, foot.y - m * 2.6);
          ctx.lineTo(foot.x + m * 0.15, foot.y - m * 2.6);
          ctx.lineTo(foot.x + m * 0.28, foot.y + m * 0.06);
          ctx.fill();
        }
        paintCanopy(ctx, foot, m, kind, own, look, pass);
      },
    });
  };
  for (const [n, p] of env.props.entries()) {
    if (p.art !== "tree") continue;
    const r = arena.cover?.find((c) => c.id === p.coverId)?.rect;
    if (r)
      tree(
        `tree-top-${p.coverId}`,
        { x: r.x + r.width / 2, y: r.y + r.height / 2 },
        n,
        [p.coverId],
        false,
      );
  }
  if (look.ground === "park")
    for (const [n, c] of backdrop(arena, seed).entries())
      tree(`tree-behind-${n}`, c, 100 + n, [], true);
  if (look.ground === "market" || look.ground === "camp")
    tops.push(...strings(arena, project, ppm, seed));
  return tops;
}

const sag = (t: number) => Math.sin(t * Math.PI);
/** Bulbs on a wire, from one row of stalls over the aisle to the next. */
function strings(arena: Arena, project: Project, ppm: number, seed: number): Signature[] {
  const env = arena.environment!;
  const look = env.outdoors!;
  const at = (p: Point, z: number) => {
    const q = project(p);
    return { x: q.x, y: q.y - z * ppm };
  };
  const posts = env.props.flatMap((p) => {
    const r = ["stall-tech", "stall-greens", "stall-cloth", "tent", "camper-b"].includes(p.art)
      ? arena.cover?.find((c) => c.id === p.coverId)?.rect
      : undefined;
    return r
      ? [
          {
            x: r.x + r.width / 2,
            y: r.y + r.height / 2,
            id: p.coverId,
            power: p.art === "camper-b",
          },
        ]
      : [];
  });
  const made: { a: (typeof posts)[number]; b: (typeof posts)[number] }[] = [];
  const used = new Map<string, number>();
  for (const a of posts) {
    // The nearest across the way, and never along its own row.
    const across = posts
      // Round a fire they all run back to whoever has the power.
      .filter((b) => b.id !== a.id && (look.ground === "camp" ? b.power : b.id > a.id))
      .map((b) => ({ b, d: Math.hypot(a.x - b.x, a.y - b.y) }))
      .filter(({ d }) => d > (look.ground === "camp" ? 3 : 5) && d < 11.5)
      .sort((p, q) => p.d - q.d)[0];
    if (
      !across ||
      (used.get(a.id) ?? 0) > 0 ||
      (used.get(across.b.id) ?? 0) > (across.b.power ? 3 : 1)
    )
      continue;
    if (made.length >= 9) break;
    used.set(a.id, 1);
    used.set(across.b.id, (used.get(across.b.id) ?? 0) + 1);
    made.push({ a, b: across.b });
  }
  const high = 3.1;
  return made.map(({ a, b }, n) => {
    const count = Math.max(6, Math.round(Math.hypot(a.x - b.x, a.y - b.y) / 0.75));
    const color = (i: number): Hex =>
      look.light === "neon"
        ? NEON[(n + i) % 4]!
        : (["#ffd48a", "#ffbf66", "#ffe3b0"] as const)[i % 3]!;
    const along = (t: number) =>
      at({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, high - sag(t) * 0.62);
    const ends = [at(a, high), at(b, high)];
    const [x0, x1] = [Math.min(ends[0]!.x, ends[1]!.x), Math.max(ends[0]!.x, ends[1]!.x)];
    const [y0, y1] = [Math.min(ends[0]!.y, ends[1]!.y), Math.max(ends[0]!.y, ends[1]!.y)];
    const rect: Rect = {
      x: Math.min(a.x, b.x) - 0.1,
      y: Math.min(a.y, b.y) - 0.1,
      width: Math.abs(a.x - b.x) + 0.2,
      height: Math.abs(a.y - b.y) + 0.2,
    };
    return {
      id: `bulbs-${n}`,
      // Up for as long as either end of it stands.
      owners: [a.id, b.id],
      rect,
      elevation: { bottom: 2.4, top: 3.2 },
      bounds: { x: x0 - ppm, y: y0 - ppm, width: x1 - x0 + ppm * 2, height: y1 - y0 + ppm * 2.4 },
      thin: true,
      paint: (ctx: Context, pass: Pass) => {
        if (pass === "light") return;
        if (pass === "albedo") {
          for (const p of [a, b]) {
            const [foot, top] = [at(p, 2.2), at(p, high)];
            ctx.beginPath();
            ctx.moveTo(foot.x, foot.y);
            ctx.lineTo(top.x, top.y);
            ctx.strokeStyle = "#59625f";
            ctx.lineWidth = ppm * 0.07;
            ctx.stroke();
          }
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const p = along(i / 24);
            if (i) ctx.lineTo(p.x, p.y);
            else ctx.moveTo(p.x, p.y);
          }
          ctx.strokeStyle = "#171c1e";
          ctx.lineWidth = ppm * 0.045;
          ctx.stroke();
        }
        const on = look.hour === "night" && look.light !== "dark";
        for (let i = 1; i < count; i++) {
          if (roll(seed, n, i, 61) < (look.state === "kept" ? 0.02 : 0.14)) continue;
          const p = along(i / count);
          p.y += ppm * 0.1;
          if (pass === "glow") {
            if (!on) continue;
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, ppm * 0.46);
            g.addColorStop(0, veil(color(i), 0.75));
            g.addColorStop(1, veil(color(i), 0));
            ctx.fillStyle = g;
            ctx.fillRect(p.x - ppm * 0.5, p.y - ppm * 0.5, ppm, ppm);
          }
          oval(
            ctx,
            p,
            ppm * 0.075,
            ppm * 0.09,
            pass === "glow" ? "#fff6dc" : mix(color(i), "#ffffff", 0.3),
          );
        }
      },
    };
  });
}
