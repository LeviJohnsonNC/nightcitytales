/** Small solid shapes and the camera that looks at them.
 *
 * A figure is a list of groups of shapes in metres: x to its right, y the way it faces,
 * z up. `render` looks at them from where the fight board does and says, for every pixel,
 * how bright it is and what it is made of. What colour that is comes later
 * (`courtyard/people/peoplePaint.ts`), which is how one drawing makes many people. */
export type V = readonly [number, number, number];
export type Frame = { o: V; x: V; y: V; z: V };
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => mul(a, 1 / (len(a) || 1));
export const mix = (a: V, b: V, t: number): V => add(mul(a, 1 - t), mul(b, t));
export const WORLD: Frame = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
export const at = (f: Frame, p: V): V =>
  add(f.o, add(mul(f.x, p[0]), add(mul(f.y, p[1]), mul(f.z, p[2]))));
const rad = Math.PI / 180;

/** A frame turned in place: `yaw` left, `lean` forward, `roll` to its right, in degrees. */
export function turned(f: Frame, o: V, yaw: number, lean: number, roll = 0): Frame {
  const turn = (v: V, axis: V, a: number): V => {
    const c = Math.cos(a * rad),
      s = Math.sin(a * rad);
    return add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
  };
  let { x, y, z } = f;
  [x, y] = [turn(x, z, yaw), turn(y, z, yaw)];
  [y, z] = [turn(y, x, -lean), turn(z, x, -lean)];
  [x, z] = [turn(x, y, roll), turn(z, y, roll)];
  return { o, x, y, z };
}
/** A frame whose y runs along `dir`, with `up` as near its z as it can be. */
export function along(o: V, dir: V, up: V = [0, 0, 1]): Frame {
  const y = unit(dir);
  let x = cross(y, up);
  if (len(x) < 0.05) x = cross(y, [1, 0, 0.2]);
  x = unit(x);
  return { o, x, y, z: cross(x, y) };
}

type Dist = (x: number, y: number, z: number) => number;
export type Shape = {
  d: Dist;
  c: V;
  r: number;
  /** What it is made of, or how to tell from where on it you are. */
  m: number | ((x: number, y: number, z: number) => number);
  cut?: boolean | undefined;
};
export type Group = { k: number; shapes: Shape[]; c: V; r: number; holdout?: boolean };
/** Stands in the way, and is not drawn. */
export const holdout = (groups: Group[]): Group[] => groups.map((g) => ({ ...g, holdout: true }));

const local = (f: Frame, c: V, fn: Dist): Dist => {
  const [ox, oy, oz] = at(f, c),
    big = len(f.x),
    [ax, ay, az] = mul(f.x, 1 / big / big),
    [bx, by, bz] = mul(f.y, 1 / big / big),
    [cx, cy, cz] = mul(f.z, 1 / big / big);
  return (x, y, z) => {
    const px = x - ox,
      py = y - oy,
      pz = z - oz;
    return (
      big *
      fn(px * ax + py * ay + pz * az, px * bx + py * by + pz * bz, px * cx + py * cy + pz * cz)
    );
  };
};
/** Where on a frame a point is, for telling a pattern from it. */
export const inFrame = <T>(f: Frame, fn: (x: number, y: number, z: number) => T) => {
  const [ox, oy, oz] = f.o,
    big = dot(f.x, f.x);
  return (x: number, y: number, z: number): T => {
    const p: V = [(x - ox) / big, (y - oy) / big, (z - oz) / big];
    return fn(dot(p, f.x), dot(p, f.y), dot(p, f.z));
  };
};

const hash = (x: number, y: number, z: number) => {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(x - i),
    v = s(y - j),
    w = s(z - k);
  const row = (b: number, c: number) => {
    const p = hash(i, j + b, k + c);
    return p + (hash(i + 1, j + b, k + c) - p) * u;
  };
  const f = row(0, 0),
    b = row(0, 1);
  const g = f + (row(1, 0) - f) * v,
    h = b + (row(1, 1) - b) * v;
  return g + (h - g) * w;
}
/** Creases in cloth: soft ridges, longer one way than the other, no two alike. */
const crease = (x: number, y: number, z: number, f: number) => {
  const slant = z + x * 0.55 - y * 0.3;
  const n = noise(x * f * 0.36 + 7, y * f * 0.36 + 3, slant * f * 0.62);
  return Math.abs(2 * n - 1) * 1.15 - 0.5;
};

type Opts = { fold?: number; cut?: boolean };
type Made = Shape["m"];

export function ell(f: Frame, c: V, r: V, m: Made, o: Opts = {}): Shape {
  const [a, b, h] = r,
    fold = o.fold ?? 0;
  const [ia, ib, ih] = [1 / a, 1 / b, 1 / h];
  return {
    d: local(f, c, (x, y, z) => {
      const u = x * ia,
        v = y * ib,
        w = z * ih;
      const k0 = Math.sqrt(u * u + v * v + w * w);
      const uu = u * ia,
        vv = v * ib,
        ww = w * ih;
      const k1 = Math.sqrt(uu * uu + vv * vv + ww * ww);
      const d = k1 < 1e-6 ? -Math.min(a, b, h) : (k0 * (k0 - 1)) / k1;
      return fold && d < 0.05 ? d + fold * crease(x, y, z, 34) : d;
    }),
    c: at(f, c),
    r: (Math.max(a, b, h) + fold) * len(f.x),
    m,
    cut: o.cut,
  };
}
/** A tapered limb from one point to another. */
export function limb(a: V, b: V, ra: number, rb: number, m: Made, o: Opts = {}): Shape {
  const ab = sub(b, a),
    l2 = dot(ab, ab) || 1e-9,
    fold = o.fold ?? 0;
  const [ax, ay, az] = a,
    [bx, by, bz] = ab;
  return {
    d: (x, y, z) => {
      const px = x - ax,
        py = y - ay,
        pz = z - az;
      let t = (px * bx + py * by + pz * bz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - bx * t,
        qy = py - by * t,
        qz = pz - bz * t;
      const d = Math.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * t);
      return fold && d < 0.05 ? d + fold * crease(px, py, pz, 42) : d;
    },
    c: mix(a, b, 0.5),
    r: Math.sqrt(l2) / 2 + Math.max(ra, rb) + fold,
    m,
    cut: o.cut,
  };
}
export function box(f: Frame, c: V, h: V, round: number, m: Made, o: Opts = {}): Shape {
  const [a, b, e] = h;
  return {
    d: local(f, c, (x, y, z) => {
      const u = Math.abs(x) - a + round,
        v = Math.abs(y) - b + round,
        w = Math.abs(z) - e + round;
      const uu = u > 0 ? u : 0,
        vv = v > 0 ? v : 0,
        ww = w > 0 ? w : 0;
      return Math.sqrt(uu * uu + vv * vv + ww * ww) + Math.min(Math.max(u, v, w), 0) - round;
    }),
    c: at(f, c),
    r: Math.hypot(a, b, e) * len(f.x),
    m,
    cut: o.cut,
  };
}
/** Cloth that hangs: an oval tube from `z0` up to `z1`, wider at one end than the other.
 * `thick` leaves it hollow, `sway` moves its hem, `slit` opens it up the front. */
export function drape(
  f: Frame,
  z0: number,
  z1: number,
  bottom: readonly [number, number],
  top: readonly [number, number],
  m: Made,
  o: Opts & {
    thick?: number;
    sway?: readonly [number, number];
    slit?: number;
    back?: number;
    pleat?: number;
    round?: number;
  } = {},
): Shape {
  const { thick = 0, sway = [0, 0], slit = 0, back = 0, pleat = 0, round = 0.006 } = o;
  const fold = o.fold ?? 0;
  return {
    d: local(f, [0, 0, 0], (x0, y0, z) => {
      const t = Math.max(0, Math.min(1, (z - z0) / (z1 - z0))),
        s = (1 - t) * (1 - t);
      const x = x0 - sway[0] * s,
        y = y0 - sway[1] * s;
      const rx = bottom[0] + (top[0] - bottom[0]) * t,
        ry = bottom[1] + (top[1] - bottom[1]) * t;
      const k = Math.sqrt((x * x) / (rx * rx) + (y * y) / (ry * ry));
      let side = (k - 1) * Math.min(rx, ry);
      if (pleat) side += pleat * s * Math.sin(Math.atan2(y / ry, x / rx) * 9);
      if (fold) side += fold * crease(x, y, z, 30);
      if (thick) side = Math.max(side, -(side + thick));
      let d = Math.max(side, z - z1, z0 - z) - round;
      if (slit && y > 0) d = Math.max(d, slit * (0.25 + 0.75 * (1 - t)) - Math.abs(x));
      if (back && y < 0) d = Math.max(d, back * (1 - t) - Math.abs(x));
      return d * 0.8;
    }),
    c: at(f, [sway[0] / 3, sway[1] / 3, (z0 + z1) / 2]),
    r:
      (Math.hypot((z1 - z0) / 2, Math.max(bottom[0], bottom[1], top[0], top[1])) +
        Math.hypot(sway[0], sway[1]) +
        0.03) *
      len(f.x),
    m,
    cut: o.cut,
  };
}

export function group(k: number, shapes: (Shape | false | null | undefined)[]): Group {
  const list = shapes.filter((s): s is Shape => !!s);
  const solid = list.filter((s) => !s.cut);
  const c = mul(
    solid.reduce<V>((sum, s) => add(sum, s.c), [0, 0, 0]),
    1 / Math.max(1, solid.length),
  );
  return { k, shapes: list, c, r: Math.max(0, ...solid.map((s) => len(sub(s.c, c)) + s.r)) + k };
}

function groupDistance(g: Group, x: number, y: number, z: number): number {
  let d = 1e9;
  const { k, shapes } = g;
  for (const s of shapes) {
    if (s.cut) {
      const e = -s.d(x, y, z);
      if (e > d) d = e;
      continue;
    }
    const e = s.d(x, y, z);
    if (k > 0) {
      const h = k - Math.abs(d - e);
      d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * k) : 0);
    } else if (e < d) d = e;
  }
  return d;
}

/** From above and in front of it, or above and behind, on the board's own diagonal. */
export type View = "front" | "back";
const ELEVATION = 31 * rad;
function camera(view: View) {
  const s = Math.SQRT1_2;
  const h: V = view === "front" ? [s, s, 0] : [s, -s, 0];
  const right: V = [-h[1], h[0], 0];
  const to = unit([h[0] * Math.cos(ELEVATION), h[1] * Math.cos(ELEVATION), Math.sin(ELEVATION)]);
  return { right, to, up: cross(to, right) };
}

export type Cell = { width: number; height: number; foot: number; metre: number };
/** `value` is how lit it is, 0 to 1, with 0.62 as its own colour in full light. */
export type Rendered = { value: Float32Array; alpha: Float32Array; made: Uint8Array };
export const FULL = 0.62;

export type Gloss = (made: number) => {
  spec: number;
  tight: number;
  grain: number;
  glow?: boolean;
  /** Light of its own, so a face is never lost under a hat. */
  lift?: number;
};

export function render(
  groups: Group[],
  view: View,
  cell: Cell,
  gloss: Gloss,
  samples = 3,
  /** What throws shade on it but is drawn somewhere else. */
  shade: Group[] = [],
): Rendered {
  const { width, height, foot, metre } = cell;
  const { right, to, up } = camera(view);
  const n = width * height;
  const out: Rendered = {
    value: new Float32Array(n),
    alpha: new Float32Array(n),
    made: new Uint8Array(n),
  };
  // Whoever it is looks right, so the light comes from there and falls on their face.
  const key = unit(add(mul(right, 0.62), add(mul(up, 0.62), mul(to, 0.62))));
  const back = unit(add(mul(right, -0.85), add(mul(up, 0.4), mul(to, -0.3))));
  // Only the squares some part of the figure is in front of.
  const spots = groups.map((g) => ({
    x: width / 2 + dot(g.c, right) * metre,
    y: foot - dot(g.c, up) * metre,
    r: g.r * metre + 1.5,
  }));
  const all = [...groups, ...shade];
  const field = (list: Group[], x: number, y: number, z: number) => {
    let d = 1e9;
    for (const g of list) {
      const far = Math.hypot(x - g.c[0], y - g.c[1], z - g.c[2]) - g.r;
      if (far >= d) continue;
      const e = far > 0.12 ? far : groupDistance(g, x, y, z);
      if (e < d) d = e;
    }
    return d;
  };
  const tile = 8;
  for (let ty = 0; ty < height; ty += tile)
    for (let tx = 0; tx < width; tx += tile) {
      const near = groups.filter((_, i) => {
        const s = spots[i]!;
        const dx = Math.max(tx - s.x, 0, s.x - tx - tile),
          dy = Math.max(ty - s.y, 0, s.y - ty - tile);
        return dx * dx + dy * dy < s.r * s.r;
      });
      if (!near.length) continue;
      for (let py = ty; py < Math.min(height, ty + tile); py++)
        for (let px = tx; px < Math.min(width, tx + tile); px++) {
          let sum = 0,
            hits = 0;
          const votes = new Uint8Array(32);
          for (let s = 0; s < samples * samples; s++) {
            const sx = px + ((s % samples) + 0.5) / samples,
              sy = py + (Math.floor(s / samples) + 0.5) / samples;
            const a = (sx - width / 2) / metre,
              b = (foot - sy) / metre;
            const o = add(add(mul(right, a), mul(up, b)), mul(to, 2.4));
            let t = 0,
              hit = false,
              x = 0,
              y = 0,
              z = 0;
            // Nobody sees the hem of a coat that has gone through the floor.
            const floor = Math.min(4.8, (o[2] + 0.02) / to[2]);
            for (let i = 0; i < 90 && t < floor; i++) {
              x = o[0] - to[0] * t;
              y = o[1] - to[1] * t;
              z = o[2] - to[2] * t;
              const d = field(near, x, y, z);
              if (d < 0.0012) {
                hit = true;
                break;
              }
              t += d * 0.88;
            }
            if (!hit) continue;
            // Whose it is, and what it is made of there.
            let best = 1e9,
              owner: Group | null = null;
            for (const g of near) {
              if (Math.hypot(x - g.c[0], y - g.c[1], z - g.c[2]) - g.r > 0.02) continue;
              const d = groupDistance(g, x, y, z);
              if (d < best) [best, owner] = [d, g];
            }
            if (!owner || owner.holdout) continue;
            let close = 1e9,
              shape: Shape | null = null;
            for (const q of owner.shapes) {
              if (q.cut) continue;
              const d = q.d(x, y, z);
              if (d < close) [close, shape] = [d, q];
            }
            const made = typeof shape!.m === "number" ? shape!.m : shape!.m(x, y, z);
            const e = 0.0025;
            const f = (i: number, j: number, k: number) =>
              field(near, x + i * e, y + j * e, z + k * e);
            const p = f(1, -1, -1),
              q = f(-1, -1, 1),
              r = f(-1, 1, -1),
              w = f(1, 1, 1);
            const N = unit([p - q - r + w, -p - q + r + w, -p + q - r + w]);
            let dark = 0;
            for (const h of [0.015, 0.04, 0.09, 0.16])
              dark += Math.max(0, h - field(all, x + N[0] * h, y + N[1] * h, z + N[2] * h)) / h;
            const ao = Math.max(0, 1 - dark * 0.27);
            let shadow = 1;
            for (let i = 0, d = 0.02; i < 14 && d < 0.7; i++) {
              const v = field(all, x + key[0] * d, y + key[1] * d, z + key[2] * d);
              if (v < 0.001) {
                shadow = 0;
                break;
              }
              shadow = Math.min(shadow, (v * 9) / d);
              d += Math.max(0.015, v);
            }
            const { spec, tight, grain, glow, lift } = gloss(made);
            const face = Math.max(0, dot(N, to)),
              lit = Math.max(0, dot(N, key));
            let light =
              (0.4 + 0.17 * N[2] + (lift ?? 0)) * (0.36 + 0.64 * ao) +
              0.86 * lit * (0.24 + 0.76 * shadow) * (0.55 + 0.45 * ao);
            // The line around everything, and the light of the city from behind.
            light *= 0.46 + 0.54 * Math.min(1, face / 0.42);
            light += 0.62 * Math.pow(1 - face, 1.9) * Math.max(0, dot(N, back)) * ao;
            const half = unit(add(key, to));
            const shine =
              spec * Math.pow(Math.max(0, dot(N, half)), tight) * (0.3 + 0.7 * shadow) * ao;
            if (grain) {
              const v = Math.sin(x * 911.3 + y * 1371.7 + z * 733.1) * 43758.5453;
              light *= 1 + grain * (v - Math.floor(v) - 0.5);
            }
            if (glow) light = 1.25;
            sum += Math.max(
              0.02,
              Math.min(1, Math.min(light, 1.18) * FULL + (glow ? 0.12 * face : shine * 0.42)),
            );
            hits++;
            votes[made]!++;
          }
          if (!hits) continue;
          const i = py * width + px;
          out.value[i] = sum / hits;
          out.alpha[i] = hits / (samples * samples);
          let top = 0;
          for (let v = 1; v < 32; v++) if (votes[v]! > votes[top]!) top = v;
          out.made[i] = top;
        }
    }
  return out;
}

/** Where in its cell a point on a figure comes out. */
export function onScreen(p: V, view: View, cell: Cell): [number, number] {
  const { right, up } = camera(view);
  return [cell.width / 2 + dot(p, right) * cell.metre, cell.foot - dot(p, up) * cell.metre];
}
