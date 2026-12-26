/** Everything in the home is made here, out of a few shapes: boxes with their edges taken off,
 * cushions, things turned on a lathe, and pipe. A model is a list of these in metres, standing
 * on the floor with its back towards +y. */
import type { Hex } from "@/engine/homeRoom";
import { cross, unit, type V3 } from "./view";

/** What a surface has worked into it. The numbers are the shader's. */
export const PATTERNS = {
  none: 0,
  woodX: 1,
  woodY: 2,
  woodZ: 3,
  cloth: 4,
  leather: 5,
  brushed: 6,
  rust: 7,
  picture: 8,
  ribs: 9,
  screen: 10,
  floor: 11,
  fur: 12,
  window: 13,
} as const;
export type Pattern = keyof typeof PATTERNS;
export type Skin = {
  color: string;
  /** 0 dull to 1 polished. */
  gloss?: number;
  metal?: number;
  /** How hard it shines by itself. */
  glow?: number;
  /** Less than 1 can be seen through. */
  clear?: number;
  pattern?: Pattern;
};
/** Floats and bytes side by side: place, way it faces, what it is, where on its picture. */
export const STRIDE = 32;
export type Mesh = { data: ArrayBuffer; index: Uint32Array; corners: number };

const rgb = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const shaded = (hex: string, k: number): Hex => {
  const [r, g, b] = rgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `#${((r! << 16) | (g! << 8) | b!).toString(16).padStart(6, "0")}`;
};
export const mixed = (a: string, b: string, by: number): Hex => {
  const [p, q] = [rgb(a), rgb(b)];
  const [r, g, bl] = p.map((v, i) => Math.round(v + (q[i]! - v) * by));
  return `#${((r! << 16) | (g! << 8) | bl!).toString(16).padStart(6, "0")}`;
};

type Matrix = readonly [V3, V3, V3, V3];
const SAME: Matrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [0, 0, 0],
];
export type Uv = readonly [number, number];
export type Rect = { u: number; v: number; w: number; h: number };
const NO_UV: Uv = [-1, -1];

export class Builder {
  private floats: number[] = [];
  private bytes: number[] = [];
  private tris: number[] = [];
  private m: Matrix = SAME;
  private count = 0;

  /** Whatever `make` builds, moved to here and then turned: `spin` about the upright, `tip`
   * about its own x, `roll` about its own y. Degrees. */
  at(
    x: number,
    y: number,
    z: number,
    make: () => void,
    { spin = 0, tip = 0, roll = 0 }: { spin?: number; tip?: number; roll?: number } = {},
  ) {
    const was = this.m;
    const R = Math.PI / 180;
    const [cs, ss, ct, st, cr, sr] = [
      Math.cos(spin * R),
      Math.sin(spin * R),
      Math.cos(tip * R),
      Math.sin(tip * R),
      Math.cos(roll * R),
      Math.sin(roll * R),
    ];
    // Rolled first, then tipped, then spun.
    const spun = (v: V3): V3 => {
      const [a, b, c] = [v[0] * cr + v[2] * sr, v[1], -v[0] * sr + v[2] * cr];
      const [d, e] = [b * ct - c * st, b * st + c * ct];
      return [a * cs - d * ss, a * ss + d * cs, e];
    };
    this.m = [
      this.way(spun([1, 0, 0])),
      this.way(spun([0, 1, 0])),
      this.way(spun([0, 0, 1])),
      this.put([x, y, z]),
    ];
    make();
    this.m = was;
  }
  private way(v: V3): V3 {
    const [x, y, z] = this.m;
    return [
      x[0] * v[0] + y[0] * v[1] + z[0] * v[2],
      x[1] * v[0] + y[1] * v[1] + z[1] * v[2],
      x[2] * v[0] + y[2] * v[1] + z[2] * v[2],
    ];
  }
  private put(p: V3): V3 {
    const w = this.way(p),
      o = this.m[3];
    return [w[0] + o[0], w[1] + o[1], w[2] + o[2]];
  }
  corner(p: V3, n: V3, skin: Skin, uv: Uv = NO_UV): number {
    const at = this.put(p),
      way = this.way(n);
    const [r, g, b] = rgb(skin.color);
    this.floats.push(at[0], at[1], at[2], uv[0], uv[1]);
    const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
    const whole = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 127)));
    this.bytes.push(
      whole(way[0]),
      whole(way[1]),
      whole(way[2]),
      PATTERNS[skin.pattern ?? "none"],
      r,
      g,
      b,
      byte(skin.gloss ?? 0.2),
      byte(skin.metal ?? 0),
      byte((skin.glow ?? 0) / 8),
      byte(skin.clear ?? 1),
      0,
    );
    return this.count++;
  }
  tri(a: number, b: number, c: number) {
    this.tris.push(a, b, c);
  }
  /** Four corners, the way round that faces out. */
  quad(a: number, b: number, c: number, d: number) {
    this.tris.push(a, b, c, a, c, d);
  }
  /** Flat, facing whichever way its corners go round, with a picture on it if it has one. */
  card(p: readonly [V3, V3, V3, V3], skin: Skin, uv?: Rect) {
    const [a, b, , d] = p;
    const n = unit(
      cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]),
    );
    const at: Uv[] = uv
      ? [
          [uv.u, uv.v + uv.h],
          [uv.u + uv.w, uv.v + uv.h],
          [uv.u + uv.w, uv.v],
          [uv.u, uv.v],
        ]
      : [NO_UV, NO_UV, NO_UV, NO_UV];
    const [q, r, s, t] = p.map((v, i) => this.corner(v, n, skin, at[i]));
    this.quad(q!, r!, s!, t!);
  }
  /** Standing on `z`, its middle at x and y, with its edges rounded by `r`. */
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    skin: Skin,
    r = Math.min(0.012, w / 3, d / 3, h / 3),
  ) {
    const half: V3 = [w / 2, d / 2, h / 2];
    const mid: V3 = [x, y, z + h / 2];
    r = Math.min(r, half[0] * 0.98, half[1] * 0.98, half[2] * 0.98);
    // A square-edged label, rail or louvre needs one quad per side.
    // Collapsing the bevel to zero would leave eight dead quads per face.
    const fine = r === 0 ? 0 : r > 0.05 ? 3 : r > 0.02 ? 2 : 1;
    const n = fine * 2 + 2;
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
        const at: number[] = [];
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            // Round the edge to meet the next side half way.
            const turn = (k: number) =>
              !fine
                ? { side: k ? 1 : -1, lean: 0 }
                : k <= fine
                  ? { side: -1, lean: -Math.tan((Math.PI / 4) * (1 - k / fine)) }
                  : { side: 1, lean: Math.tan((Math.PI / 4) * ((k - fine - 1) / fine)) };
            const [u, v] = [turn(i), turn(j)];
            const way = [0, 0, 0];
            way[axis] = sign;
            way[a] = u.lean;
            way[b] = v.lean;
            const nrm = unit(way as unknown as V3);
            const p = [0, 0, 0];
            p[axis] = mid[axis as 0] + sign * (half[axis as 0] - r) + nrm[axis as 0] * r;
            p[a] = mid[a as 0] + u.side * (half[a as 0] - r) + nrm[a as 0] * r;
            p[b] = mid[b as 0] + v.side * (half[b as 0] - r) + nrm[b as 0] * r;
            at.push(this.corner(p as unknown as V3, nrm, skin));
          }
        for (let i = 0; i < n - 1; i++)
          for (let j = 0; j < n - 1; j++) {
            const [p, q, s, t] = [
              at[i * n + j]!,
              at[(i + 1) * n + j]!,
              at[(i + 1) * n + j + 1]!,
              at[i * n + j + 1]!,
            ];
            if (sign > 0) this.quad(p, q, s, t);
            else this.quad(p, t, s, q);
          }
      }
  }
  /** A box somebody has stuffed: the higher `firm`, the squarer. */
  cushion(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    skin: Skin,
    firm = 4,
    n = 9,
  ) {
    const half: V3 = [w / 2, d / 2, h / 2];
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
        const at: number[] = [];
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const ease = (k: number) => Math.sin((((k / (n - 1)) * 2 - 1) * Math.PI) / 2);
            const c = [0, 0, 0];
            c[axis] = sign;
            c[a] = ease(i);
            c[b] = ease(j);
            const far = c.reduce((s, v) => s + Math.abs(v) ** firm, 0) ** (1 / firm);
            const q = c.map((v) => v / far);
            const nrm = unit(
              q.map(
                (v, k) => (Math.sign(v) * Math.abs(v) ** (firm - 1)) / half[k as 0],
              ) as unknown as V3,
            );
            at.push(
              this.corner(
                [x + q[0]! * half[0], y + q[1]! * half[1], z + h / 2 + q[2]! * half[2]],
                nrm,
                skin,
              ),
            );
          }
        for (let i = 0; i < n - 1; i++)
          for (let j = 0; j < n - 1; j++) {
            const [p, q, s, t] = [
              at[i * n + j]!,
              at[(i + 1) * n + j]!,
              at[(i + 1) * n + j + 1]!,
              at[i * n + j + 1]!,
            ];
            if (sign > 0) this.quad(p, q, s, t);
            else this.quad(p, t, s, q);
          }
      }
  }
  ball(x: number, y: number, z: number, r: number, skin: Skin, tall = 1) {
    this.cushion(x, y, z - r * tall, r * 2, r * 2, r * 2 * tall, skin, 2);
  }
  /** Turned on a lathe: how far out it is at each height, bottom to top. Two the same height
   * and place make a hard edge. */
  lathe(
    x: number,
    y: number,
    z: number,
    line: readonly (readonly [number, number])[],
    skin: Skin,
    sides = 20,
  ) {
    for (let i = 0; i < line.length - 1; i++) {
      const [r0, z0] = line[i]!,
        [r1, z1] = line[i + 1]!;
      if (Math.abs(r0 - r1) < 1e-6 && Math.abs(z0 - z1) < 1e-6) continue;
      // Smooth into the next piece unless it bends sharply.
      const lean = (k: number): readonly [number, number] | null => {
        const [p, q] = [line[k], line[k + 1]];
        if (!p || !q) return null;
        const [dr, dz] = [q[0] - p[0], q[1] - p[1]];
        const far = Math.hypot(dr, dz);
        return far < 1e-6 ? null : [dz / far, -dr / far];
      };
      const mine = lean(i)!;
      const soft = (other: readonly [number, number] | null) =>
        other && other[0] * mine[0] + other[1] * mine[1] > 0.72
          ? ([other[0] + mine[0], other[1] + mine[1]] as const)
          : mine;
      const [n0, n1] = [soft(lean(i - 1)), soft(lean(i + 1))];
      const ring: [number, number][] = [];
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        ring.push([
          this.corner([x + c * r0, y + s * r0, z + z0], unit([c * n0[0], s * n0[0], n0[1]]), skin),
          this.corner([x + c * r1, y + s * r1, z + z1], unit([c * n1[0], s * n1[0], n1[1]]), skin),
        ]);
      }
      for (let k = 0; k < sides; k++)
        this.quad(ring[k]![0], ring[k + 1]![0], ring[k + 1]![1], ring[k]![1]);
    }
  }
  /** A drum, its rims taken off by `soft`. */
  drum(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    skin: Skin,
    { top = r, soft = 0.006, sides = 20 }: { top?: number; soft?: number; sides?: number } = {},
  ) {
    const s = Math.min(soft, r / 2, top / 2, h / 2);
    this.lathe(
      x,
      y,
      z,
      [
        [0, 0],
        [r - s, 0],
        [r, s],
        [top, h - s],
        [top - s, h],
        [0, h],
      ],
      skin,
      sides,
    );
  }
  /** Pipe bent through these points. */
  tube(points: readonly V3[], r: number, skin: Skin, { sides = 8, shut = false } = {}) {
    const n = points.length;
    let side: V3 | null = null;
    const rings: number[][] = [];
    for (let i = 0; i < n + (shut ? 1 : 0); i++) {
      const p = points[i % n]!;
      const before = points[shut ? (i - 1 + n) % n : Math.max(0, i - 1)]!,
        after = points[shut ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
      const way = unit([after[0] - before[0], after[1] - before[1], after[2] - before[2]]);
      const lean: V3 = side ?? (Math.abs(way[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
      const over = unit(cross(way, lean));
      side = cross(over, way);
      const up = unit(side);
      const ring: number[] = [];
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const nrm: V3 = [over[0] * c + up[0] * s, over[1] * c + up[1] * s, over[2] * c + up[2] * s];
        ring.push(
          this.corner([p[0] + nrm[0] * r, p[1] + nrm[1] * r, p[2] + nrm[2] * r], nrm, skin),
        );
      }
      rings.push(ring);
      if (!shut && (i === 0 || i === n - 1)) {
        const out: V3 = i ? way : [-way[0], -way[1], -way[2]];
        const mid = this.corner(p, out, skin);
        const rim = ring.map((_, k) => {
          const a = (k / sides) * Math.PI * 2;
          const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
          return this.corner(
            [
              p[0] + over[0] * c + up[0] * s,
              p[1] + over[1] * c + up[1] * s,
              p[2] + over[2] * c + up[2] * s,
            ],
            out,
            skin,
          );
        });
        for (let k = 0; k < sides; k++)
          if (i) this.tri(mid, rim[k + 1]!, rim[k]!);
          else this.tri(mid, rim[k]!, rim[k + 1]!);
      }
    }
    for (let i = 0; i < rings.length - 1; i++)
      for (let k = 0; k < sides; k++)
        this.quad(rings[i]![k]!, rings[i]![k + 1]!, rings[i + 1]![k + 1]!, rings[i + 1]![k]!);
  }
  /** A leaf: a point on the stem, the way it grows, how long and wide, and how far it droops. */
  leaf(from: V3, way: V3, long: number, wide: number, droop: number, skin: Skin) {
    const out = unit([way[0], way[1], 0]);
    const across: V3 = [-out[1], out[0], 0];
    const steps = 5;
    const rows: number[][] = [];
    let p: V3 = from;
    let dir = unit(way);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w =
        wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.1)) * 0.5 * (i === steps ? 0.05 : 1);
      const n = unit(cross(dir, across));
      const up: V3 = n[2] < 0 ? [-n[0], -n[1], -n[2]] : n;
      const fold = w * 0.35;
      rows.push([
        this.corner(
          [p[0] - across[0] * w, p[1] - across[1] * w, p[2] + fold],
          unit([up[0] + across[0] * 0.4, up[1] + across[1] * 0.4, up[2]]),
          skin,
        ),
        this.corner(p, up, skin),
        this.corner(
          [p[0] + across[0] * w, p[1] + across[1] * w, p[2] + fold],
          unit([up[0] - across[0] * 0.4, up[1] - across[1] * 0.4, up[2]]),
          skin,
        ),
      ]);
      const step = long / steps;
      p = [p[0] + dir[0] * step, p[1] + dir[1] * step, p[2] + dir[2] * step];
      dir = unit([dir[0], dir[1], dir[2] - droop / steps]);
    }
    for (let i = 0; i < steps; i++)
      for (const k of [0, 1])
        this.quad(rows[i]![k]!, rows[i]![k + 1]!, rows[i + 1]![k + 1]!, rows[i + 1]![k]!);
  }
  done(): Mesh {
    const data = new ArrayBuffer(this.count * STRIDE);
    const f = new Float32Array(data),
      b = new Uint8Array(data);
    for (let i = 0; i < this.count; i++) {
      for (let k = 0; k < 5; k++) f[i * 8 + k] = this.floats[i * 5 + k]!;
      for (let k = 0; k < 12; k++) b[i * STRIDE + 20 + k] = this.bytes[i * 12 + k]! & 255;
    }
    return { data, index: new Uint32Array(this.tris), corners: this.count };
  }
}
