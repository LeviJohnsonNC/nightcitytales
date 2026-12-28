/** Measured in millimetres in the game's bind pose. Points on a seam share
 * a normal even when the two artists' projections have different UVs. */
import { BONES, type Bone } from "@/features/play/people/bones";
import { add, sub, cross, unit, mul, type V } from "@/features/play/people/frames";

export const TAU = 2 * Math.PI;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
export const spow = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;
export function noise(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export type Sections = readonly (readonly number[])[];
/** Vertical sections, with the first column giving the level in a source view. */
export function section(rows: Sections, at: number, col: number, smoothness = 1) {
  let i = 1;
  while (i < rows.length - 1 && rows[i]![0]! < at) i++;
  const b = rows[i - 1]!,
    c = rows[i]!;
  const w = c[0]! - b[0]!;
  const t = clamp((at - b[0]!) / w);
  if (!smoothness) return lerp(b[col]!, c[col]!, t);
  const a = rows[Math.max(0, i - 2)]!,
    d = rows[Math.min(rows.length - 1, i + 1)]!;
  const m = ((c[col]! - a[col]!) * w) / (c[0]! - a[0]!);
  const n = ((d[col]! - b[col]!) * w) / (d[0]! - b[0]!);
  return lerp(
    lerp(b[col]!, c[col]!, t),
    lerp(b[col]!, c[col]!, t * t * (3 - 2 * t)) + t * (1 - t) * lerp(m, -n, t),
    smoothness,
  );
}

export const FINISH = {
  face: 0,
  hair: 1,
  eye: 2,
  cloth: 3,
  hide: 4,
  alloy: 5,
  bright: 6,
  rubber: 7,
  lens: 8,
  frame: 9,
  brass: 10,
  stitch: 11,
  glow: 12,
  skin: 13,
  ink: 14,
  lining: 15,
  head: 16,
  neck: 17,
  jacket: 18,
  panel: 19,
  prop: 20,
  lid: 21,
} as const;
export type Finish = keyof typeof FINISH;
export type Joint = Bone | readonly [Bone, Bone, number];
export type Tex = readonly [number, number] | readonly [number, number, number, number, number];
export type Vertex = {
  p: V;
  uv?: Tex;
  joint?: Joint;
  normal?: V;
  occlusion?: number;
  /** Index of a finger followed by the displacement when gripping, in mm. */
  flex?: readonly [number, number, number, number];
};
export type Surface = (u: number, v: number) => Vertex;
export const WIDTH = 20;
export type Piece = {
  first: number;
  count: number;
  glasses: boolean;
  rifle: boolean;
};
export class Sculpt {
  constructor(readonly room = false) {}
  private data: number[] = [];
  private shadow: number[] = [];
  private indices: number[] = [];
  readonly pieces: Piece[] = [];
  joint: Joint = "head";
  glasses = false;
  rifle = false;
  detail = false;
  get vertices() {
    return new Float32Array(this.data);
  }
  get elements() {
    return new Uint32Array(this.indices);
  }
  get silhouette() {
    return new Uint32Array(this.shadow);
  }
  /** A grid, optionally joined along its vertical seam. u cross v points out. */
  patch(finish: Finish, cols: number, rows: number, f: Surface, loop = false, reverse = false) {
    const casts =
      !this.detail && !this.glasses && !this.rifle && cols * rows >= 119 && finish !== "hair";
    if (this.room) {
      if (this.detail) return;
      cols = Math.max(loop ? 3 : 1, Math.round(cols * 0.4));
      rows = Math.max(1, Math.round(rows * 0.39));
    }
    const start = this.data.length / WIDTH;
    const stride = cols + (loop ? 0 : 1);
    const patch: Vertex[] = [];
    for (let r = 0; r <= rows; r++)
      for (let i = 0; i < stride; i++) patch.push(f(i / cols, r / rows));
    const index = (x: number, y: number) =>
      clamp(y, 0, rows) * stride + (loop ? (x + cols) % cols : clamp(x, 0, cols));
    const p = (x: number, y: number) => patch[index(x, y)]!.p;
    const prev = this.pieces.at(-1);
    const span = cols * rows * 6;
    if (prev && prev.glasses === this.glasses && prev.rifle === this.rifle) prev.count += span;
    else
      this.pieces.push({
        first: this.indices.length,
        count: span,
        glasses: this.glasses,
        rifle: this.rifle,
      });
    // Project only the large forms. Reuse the actual moving surface, with
    // fewer indices between the boundaries and identical joint positions.
    if (casts) {
      const nx = Math.min(cols, Math.max(loop ? 4 : 2, Math.round(cols / (this.room ? 2.75 : 7))));
      const ny = Math.min(rows, Math.max(2, Math.round(rows / (this.room ? 3.5 : 9))));
      const corner = (x: number, y: number) =>
        start + index(Math.round((x * cols) / nx), Math.round((y * rows) / ny));
      for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++) {
          const a = corner(x, y),
            b = corner(x + 1, y),
            c = corner(x, y + 1),
            d = corner(x + 1, y + 1);
          this.shadow.push(a, b, c, b, d, c);
        }
    }
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x < stride; x++) {
        const i = index(x, y),
          point = patch[i]!;
        let n = point.normal;
        if (!n) {
          const u = sub(p(x + 1, y), p(x - 1, y)),
            v = sub(p(x, y + 1), p(x, y - 1));
          n = unit(cross(u, v));
          if (reverse) n = mul(n, -1);
        }
        const joint = point.joint ?? this.joint;
        const [a, b, t] = typeof joint === "string" ? [joint, joint, 0] : joint;
        const uv = point.uv ?? [0, 0];
        const [u, v, s = u, z = v, k = 0] = uv;
        this.data.push(
          ...point.p,
          ...n,
          u,
          v,
          s,
          z,
          k,
          point.occlusion ?? 1,
          FINISH[finish],
          BONES.indexOf(a),
          BONES.indexOf(b),
          clamp(t),
          ...(point.flex ?? [-1, 0, 0, 0]),
        );
        if (y === rows || x === cols) continue;
        const left = start + i,
          right = start + index(x + 1, y);
        if (reverse)
          this.indices.push(left, left + stride, right, right, left + stride, right + stride);
        else this.indices.push(left, right, left + stride, right, right + stride, left + stride);
      }
  }
  ring(
    finish: Finish,
    n: number,
    rows: number,
    f: (angle: number, v: number) => Vertex,
    reverse = false,
  ) {
    this.patch(finish, n, rows, (u, v) => f((u - 0.5) * TAU, v), true, reverse);
  }
  /** Constant-section metalwork or a tapered fibre following a space curve. */
  tube(
    finish: Finish,
    n: number,
    rows: number,
    curve: (t: number) => V,
    radius: number | ((t: number) => number),
    extra: (t: number, a: number) => Omit<Vertex, "p" | "normal"> = () => ({}),
  ) {
    let right: V = [0, 0, 0],
      other: V = right;
    let last = -1,
      c: V = right;
    this.ring(finish, n, rows, (a, t) => {
      if (last !== t) {
        const dir = unit(sub(curve(Math.min(1, t + 0.001)), curve(Math.max(0, t - 0.001))));
        if (last < 0) right = Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
        other = unit(cross(dir, right));
        right = cross(other, dir);
        last = t;
        c = curve(t);
      }
      const outward = add(mul(right, Math.cos(a)), mul(other, Math.sin(a)));
      return {
        p: add(c, mul(outward, typeof radius === "number" ? radius : radius(t))),
        normal: outward,
        ...extra(t, a),
      };
    });
  }
  stud(finish: Finish, c: V, r: V, extra: Omit<Vertex, "p"> = {}, n = 12) {
    this.ring(finish, n, 8, (a, t) => {
      const b = Math.PI * lerp(0.003, 0.997, t),
        s = Math.sin(b);
      const x = s * Math.sin(a),
        y = s * Math.cos(a),
        z = Math.cos(b);
      return {
        p: add(c, [r[0] * x, r[1] * y, r[2] * z]),
        normal: unit([x / r[0], y / r[1], z / r[2]]),
        ...extra,
      };
    });
  }
}
