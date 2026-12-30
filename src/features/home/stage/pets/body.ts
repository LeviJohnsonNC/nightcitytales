/** Something with a skin, made once: every corner of it knows which bones it goes with. A cat is
 * grown out of a couple of dozen round shapes run together (`grown`); anything else it has on is
 * built the way the furniture is and hung on it (`Coat.hang`). */
import { Builder, PATTERNS, STRIDE, type Mesh, type Pattern } from "../build";
import { type V3 } from "../view";
import { BONES, type BoneName, type Posed } from "./rig";

/** A round thing between two points, fatter at one end if need be. */
export type Lump = {
  bone: BoneName;
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  /** How wide it is for its height, and how deep. */
  wide?: number;
  deep?: number;
  /** How far it runs into the ones before it. */
  soft?: number;
};
type Flat = {
  bone: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  bb: number;
  ra: number;
  dr: number;
  sx: number;
  sy: number;
  k: number;
  min: number;
};
export class Lumps {
  private readonly list: Flat[];
  constructor(lumps: readonly Lump[]) {
    this.list = lumps.map(({ bone, a, b, ra, rb, wide = 1, deep = 1, soft = 0.02 }) => {
      const [bx, by, bz] = [(b[0] - a[0]) / wide, (b[1] - a[1]) / deep, b[2] - a[2]];
      return {
        bone: BONES.indexOf(bone),
        ax: a[0] / wide,
        ay: a[1] / deep,
        az: a[2],
        bx,
        by,
        bz,
        bb: bx * bx + by * by + bz * bz || 1e-9,
        ra,
        dr: rb - ra,
        sx: 1 / wide,
        sy: 1 / deep,
        k: soft,
        min: Math.min(1, wide, deep),
      };
    });
  }
  /** Only the ones that have anything to do with the space round here. */
  near(x: number, y: number, z: number, r: number): Lumps {
    const all = this.list.map((l) => this.one(l, x, y, z));
    const least = Math.min(...all);
    const some = new Lumps([]);
    some.list.push(...this.list.filter((l, i) => all[i]! < least + r * 2 + l.k + 0.03));
    return some;
  }
  private one(l: Flat, x: number, y: number, z: number) {
    const [px, py, pz] = [x * l.sx - l.ax, y * l.sy - l.ay, z - l.az];
    let t = (px * l.bx + py * l.by + pz * l.bz) / l.bb;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const [dx, dy, dz] = [px - l.bx * t, py - l.by * t, pz - l.bz * t];
    return (Math.sqrt(dx * dx + dy * dy + dz * dz) - l.ra - l.dr * t) * l.min;
  }
  /** How far outside it somewhere is. */
  far(x: number, y: number, z: number): number {
    let d = 1;
    for (const l of this.list) {
      const e = this.one(l, x, y, z);
      const h = l.k - Math.abs(d - e);
      d = Math.min(d, e) - (h > 0 ? (h * h) / (4 * l.k) : 0);
    }
    return d;
  }
  /** Which way is out. */
  out(x: number, y: number, z: number): V3 {
    const e = 0.0015;
    const [a, b, c] = [
      this.far(x + e, y, z) - this.far(x - e, y, z),
      this.far(x, y + e, z) - this.far(x, y - e, z),
      this.far(x, y, z + e) - this.far(x, y, z - e),
    ];
    const k = 1 / (Math.hypot(a, b, c) || 1);
    return [a * k, b * k, c * k];
  }
  /** What it goes with, and how much: up to three bones, the nearest most. */
  weights(x: number, y: number, z: number): [number, number][] {
    const near = new Map<number, number>();
    for (const l of this.list) {
      const d = this.one(l, x, y, z);
      if (d < (near.get(l.bone) ?? 1)) near.set(l.bone, d);
    }
    const best = [...near].sort((a, b) => a[1] - b[1]).slice(0, 3);
    const from = best[0]![1];
    const w = best.map(([b, d]) => [b, Math.exp(-(d - from) / 0.0085)] as [number, number]);
    const sum = w.reduce((n, [, v]) => n + v, 0);
    return w.map(([b, v]) => [b, v / sum]);
  }
}

export type Fur = {
  color: readonly [number, number, number];
  gloss?: number;
  metal?: number;
  glow?: number;
  pattern?: Pattern;
};
/** The mesh as it stands, and what each corner goes with. */
export type Coat = { mesh: Mesh; bones: Uint8Array; weights: Float32Array; rest: ArrayBuffer };

/** Its skin, wherever the lumps have one, in squares about `cell` across. */
export async function grown(
  lumps: Lumps,
  box: readonly [V3, V3],
  cell: number,
  fur: (at: V3, out: V3, bone: BoneName) => Fur,
  pause?: () => Promise<void>,
): Promise<Coat> {
  const [lo, hi] = box;
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i as 0] - lo[i as 0]) / cell) + 1) as [
    number,
    number,
    number,
  ];
  const [nx, ny, nz] = n;
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const d = new Float32Array(nx * ny * nz).fill(1);
  // A block at a time, and only the blocks its skin goes through.
  const B = 4;
  const skip = cell * B * 0.9 + 0.012;
  const half = cell * B * 0.87;
  const middle = (i: number, j: number, k: number): V3 => [
    lo[0] + (i + B / 2) * cell,
    lo[1] + (j + B / 2) * cell,
    lo[2] + (k + B / 2) * cell,
  ];
  for (let k = 0; k < nz; k += B) {
    if (pause) await pause();
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const mid = middle(i, j, k);
        const m = lumps.far(...mid);
        const all = Math.abs(m) > skip;
        const some = all ? lumps : lumps.near(...mid, half);
        for (let c = k; c < Math.min(nz, k + B); c++)
          for (let b = j; b < Math.min(ny, j + B); b++)
            for (let a = i; a < Math.min(nx, i + B); a++)
              d[id(a, b, c)] = all
                ? m
                : some.far(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
      }
  }
  const at = new Int32Array(nx * ny * nz).fill(-1);
  const points: V3[] = [];
  const by: Lumps[] = [];
  const blocks = new Map<number, Lumps>();
  const round = (i: number, j: number, k: number): Lumps => {
    const [a, b, c] = [i, j, k].map((v) => Math.floor(v / B) * B) as [number, number, number];
    const key = id(a, b, c);
    let some = blocks.get(key);
    if (!some) blocks.set(key, (some = lumps.near(...middle(a, b, c), half)));
    return some;
  };
  for (let k = 0; k < nz - 1; k++) {
    if (pause) await pause();
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v: number[] = [];
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          v[c] = d[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!;
          if (v[c]! < 0) inside++;
        }
        if (!inside || inside === 8) continue;
        const sum = [0, 0, 0];
        let many = 0;
        for (let c = 0; c < 8; c++)
          for (let a = 0; a < 3; a++) {
            const e = c | (1 << a);
            if (e === c || v[c]! < 0 === v[e]! < 0) continue;
            const t = v[c]! / (v[c]! - v[e]!);
            sum[0]! += (c & 1) + (a === 0 ? t : 0);
            sum[1]! += ((c >> 1) & 1) + (a === 1 ? t : 0);
            sum[2]! += (c >> 2) + (a === 2 ? t : 0);
            many++;
          }
        let p: V3 = [
          lo[0] + (i + sum[0]! / many) * cell,
          lo[1] + (j + sum[1]! / many) * cell,
          lo[2] + (k + sum[2]! / many) * cell,
        ];
        // Onto the skin itself.
        const some = round(i, j, k);
        const o = some.out(...p),
          off = some.far(...p);
        p = [p[0] - o[0] * off, p[1] - o[1] * off, p[2] - o[2] * off];
        at[id(i, j, k)] = points.length;
        points.push(p);
        by.push(some);
      }
  }
  const tris: number[] = [];
  const quad = (a: number, b: number, c: number, e: number, flip: boolean) => {
    if (Math.min(a, b, c, e) < 0) return;
    if (flip) tris.push(a, c, b, a, e, c);
    else tris.push(a, b, c, a, c, e);
  };
  for (let k = 1; k < nz - 1; k++) {
    if (pause) await pause();
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = d[id(i, j, k)]! < 0;
        const g = (a: number, b: number, c: number) => at[id(i - a, j - b, k - c)]!;
        if (here !== d[id(i + 1, j, k)]! < 0)
          quad(g(0, 1, 1), g(0, 0, 1), g(0, 0, 0), g(0, 1, 0), !here);
        if (here !== d[id(i, j + 1, k)]! < 0)
          quad(g(1, 0, 1), g(1, 0, 0), g(0, 0, 0), g(0, 0, 1), !here);
        if (here !== d[id(i, j, k + 1)]! < 0)
          quad(g(1, 1, 0), g(0, 1, 0), g(0, 0, 0), g(1, 0, 0), !here);
      }
  }
  const data = new ArrayBuffer(points.length * STRIDE);
  const [f, s, u] = [new Float32Array(data), new Int8Array(data), new Uint8Array(data)];
  const coat = empty(points.length);
  for (const [i, p] of points.entries()) {
    if (pause && i % 256 === 0) await pause();
    const o = by[i]!.out(...p);
    const w = by[i]!.weights(...p);
    bind(coat, i, w);
    const skin = fur(p, o, BONES[w[0]![0]]!);
    f.set([...p, -1, -1], i * 8);
    o.forEach((v, a) => (s[i * STRIDE + 20 + a] = Math.round(v * 127)));
    s[i * STRIDE + 23] = PATTERNS[skin.pattern ?? "fur"];
    const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
    skin.color.forEach((v, a) => (u[i * STRIDE + 24 + a] = byte(v)));
    u[i * STRIDE + 27] = byte((skin.gloss ?? 0.25) * 255);
    u[i * STRIDE + 28] = byte((skin.metal ?? 0) * 255);
    u[i * STRIDE + 29] = byte(((skin.glow ?? 0) / 8) * 255);
    u[i * STRIDE + 30] = 255;
  }
  return {
    ...coat,
    mesh: { data, index: Uint32Array.from(tris), corners: points.length },
    rest: data.slice(0),
  };
}
const empty = (n: number) => ({ bones: new Uint8Array(n * 3), weights: new Float32Array(n * 3) });
const bind = (
  to: { bones: Uint8Array; weights: Float32Array },
  i: number,
  w: readonly (readonly [number, number])[],
) =>
  w.forEach(([b, v], a) => {
    to.bones[i * 3 + a] = b;
    to.weights[i * 3 + a] = v;
  });

/** Something made of the furniture's own shapes, all of it on one bone, or on whatever the skin
 * under it goes with. */
export function hung(to: BoneName | Lumps, make: (b: Builder) => void): Coat {
  const b = new Builder();
  make(b);
  const mesh = b.done();
  const coat = empty(mesh.corners);
  const f = new Float32Array(mesh.data);
  for (let i = 0; i < mesh.corners; i++)
    bind(
      coat,
      i,
      typeof to === "string"
        ? [[BONES.indexOf(to), 1]]
        : to.weights(f[i * 8]!, f[i * 8 + 1]!, f[i * 8 + 2]!),
    );
  return { ...coat, mesh, rest: mesh.data.slice(0) };
}
/** Everything it is made of, as one thing to draw. */
export function together(parts: readonly Coat[]): Coat {
  const corners = parts.reduce((n, p) => n + p.mesh.corners, 0);
  const data = new Uint8Array(corners * STRIDE);
  const coat = empty(corners);
  const index: number[] = [];
  let at = 0;
  for (const p of parts) {
    data.set(new Uint8Array(p.mesh.data), at * STRIDE);
    coat.bones.set(p.bones, at * 3);
    coat.weights.set(p.weights, at * 3);
    for (const i of p.mesh.index) index.push(i + at);
    at += p.mesh.corners;
  }
  return {
    ...coat,
    mesh: { data: data.buffer, index: Uint32Array.from(index), corners },
    rest: data.buffer.slice(0),
  };
}
/** Everybody's corners, where these bones have taken them. Written into its own mesh. */
export function moved({ mesh, bones, weights, rest }: Coat, posed: Posed) {
  const m = new Float32Array(BONES.length * 12);
  BONES.forEach((name, b) => {
    const { r, o, from, sz } = posed[name];
    const [x, y, z] = r;
    for (let a = 0; a < 3; a++) {
      const [p, q, s] = [x[a as 0], y[a as 0], z[a as 0] * sz];
      m.set([p, q, s, o[a as 0] - p * from[0] - q * from[1] - s * from[2]], b * 12 + a * 4);
    }
  });
  const [f, was] = [new Float32Array(mesh.data), new Float32Array(rest)];
  const [s, way] = [new Int8Array(mesh.data), new Int8Array(rest)];
  const w = new Float32Array(12);
  for (let i = 0; i < mesh.corners; i++) {
    w.fill(0);
    for (let a = 0; a < 3; a++) {
      const k = weights[i * 3 + a]!;
      if (!k) continue;
      const b = bones[i * 3 + a]! * 12;
      for (let c = 0; c < 12; c++) w[c]! += m[b + c]! * k;
    }
    const at = i * 8;
    const [x, y, z] = [was[at]!, was[at + 1]!, was[at + 2]!];
    f[at] = w[0]! * x + w[1]! * y + w[2]! * z + w[3]!;
    f[at + 1] = w[4]! * x + w[5]! * y + w[6]! * z + w[7]!;
    f[at + 2] = w[8]! * x + w[9]! * y + w[10]! * z + w[11]!;
    const n = i * STRIDE + 20;
    const [p, q, r] = [way[n]!, way[n + 1]!, way[n + 2]!];
    const [e, g, h] = [
      w[0]! * p + w[1]! * q + w[2]! * r,
      w[4]! * p + w[5]! * q + w[6]! * r,
      w[8]! * p + w[9]! * q + w[10]! * r,
    ];
    const k = 127 / (Math.sqrt(e * e + g * g + h * h) || 1);
    s[n] = e * k;
    s[n + 1] = g * k;
    s[n + 2] = h * k;
  }
}
