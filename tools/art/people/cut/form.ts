/** Offline tailoring in millimetres. Each panel owns its stitching, pigment and
 * attachment. No colour boundaries inferred from the nearest triangle. */
import { BONES, REST, bonesOf, type Bone, type Bones } from "@/features/play/people/bones";
import {
  add,
  sub,
  mul,
  unit,
  cross,
  dot,
  mix,
  at,
  WORLD,
  type Frame,
  type V,
} from "@/features/play/people/frames";
import { skeleton } from "@/features/play/people/skeleton";
import { Sculpt, tau } from "@/features/likeness/sculpt";
import type { Made } from "@/features/play/people/peopleSheet";
import type { Outfit } from "../figure";
export { add, sub, mul, unit, cross, dot, mix, at, WORLD, tau };
export type { V, Frame, Bone, Bones, Made, Outfit };
export const { cos, sin, abs, max, min, pow, hypot } = Math;
export const smooth = (lo: number, hi: number, d: number) => {
  const k = max(0, min(1, (d - lo) / (hi - lo)));
  return k * k * (3 - 2 * k);
};
export const peak = (x: number, span: number) => Math.exp(-((x / span) ** 2));
export const round = (x: number, power: number) => Math.sign(x) * abs(x) ** power;
export const MM = (v: V) => mul(v, 1000);
export const base = (f: Frame): Frame => ({ ...f, o: MM(f.o) });

export const origin: V = [0, 0, 0];
export const sideList = [1, -1] as const;
export type Side = 1 | -1;
export type Pin = Bone | ((point: V) => [Bone, number][]);
export const between = (a: Bone, b: Bone, t: number): [Bone, number][] => [
  [a, 1 - t],
  [b, t],
];
export const torso = ([, , z]: V) => between("pelvis", "chest", smooth(994, 1296, z));
export type Profile = readonly (readonly [number, number, number?, number?])[];
export const interpolate = (rows: Profile, z: number): V => {
  const i = rows.findIndex(([y]) => y >= z);
  const [h, x, d = x, c = 0] = rows[i < 0 ? rows.length - 1 : i]!;
  if (i <= 0) return [x, d, c];
  const [v, a, b = a, e = 0] = rows[i - 1]!;
  const k = (z - v) / (h - v);
  return [a + (x - a) * k, b + (d - b) * k, e + (c - e) * k];
};
/** Fold clusters have tension on one side of the seam and soft bellies on
 * the other. Their wavelength is set by the part of the garment under load. */
export function crease(a: number, z: number, depth: number, phase = 0) {
  const t = z + 24 * sin(a + phase) + 9 * sin(2 * a - 1.3) + 6 * sin(3 * a + z * 0.013);
  const arc = sin(3 * a + phase + z * 0.017) * 0.42 + 0.58;
  return (
    depth *
    (arc * (0.75 * sin(t * 0.113) + 0.22 * sin(t * 0.21 + 0.35)) +
      0.26 * sin(7 * a + z * 0.03) +
      0.23 * cos(3 * a + t * 0.07))
  );
}

export class Form extends Sculpt {
  readonly bind: Bones;
  readonly stuff: Set<string>;
  readonly build: number;
  readonly curved: boolean;
  private paired = new Map<number, [Bone, number][]>();
  private cursor = 0;
  private pin?: Pin;

  constructor(readonly spec: Outfit) {
    super();
    this.bind = bonesOf(skeleton(REST, spec));
    this.build = spec.build ?? 1;
    this.curved = !!spec.woman;
    this.stuff = new Set(spec.extras ?? []);
    this.fix("chest");
  }
  fix(pin: Pin) {
    this.attach(typeof pin === "string" ? pin : "pelvis", origin);
    this.pin = pin;
  }
  override sheet(
    mat: Made,
    cols: number,
    rows: number,
    fn: (u: number, v: number) => V,
    closed = true,
    open = 1,
  ) {
    const pin = this.pin;
    if (typeof pin === "function") {
      super.sheet(
        mat,
        cols,
        rows,
        (u, v) => {
          const p = fn(u, v);
          this.paired.set(this.cursor++, pin(p));
          return p;
        },
        closed,
        open,
      );
    } else {
      this.cursor += (rows + 1) * (cols + (closed ? 0 : 1));
      super.sheet(mat, cols, rows, fn, closed, open);
    }
  }
  override finish() {
    const raw = super.finish();
    if (this.cursor !== raw.corners) throw Error("Wrong length for attachment list");
    this.paired.forEach((pairs, i) => {
      const used = pairs
        .filter(([, w]) => w > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
      const total = used.reduce((s, [, w]) => s + w, 0);
      if (!(total > 0)) throw Error("Unbound pattern");
      let left = 255;
      for (const [j, [key, w]] of used.entries()) {
        const weight = Math.round((w / total) * 255);
        raw.bones[4 * i + j] = BONES.indexOf(key);
        raw.pull[4 * i + j] = weight;
        left -= weight;
      }
      raw.pull[4 * i]! += left;
    });
    return raw;
  }
  /** Sweep an elliptical section perpendicular to a curved centreline. */
  pipe(
    mat: Made,
    path: readonly V[],
    radius: number | readonly number[],
    sides = 6,
    depth = 1,
    light = 0.96,
  ) {
    let guide: V = [0, 0, 1];
    const frame = path.map((_, i) => {
      const dir = unit(sub(path[min(path.length - 1, i + 1)]!, path[max(0, i - 1)]!));
      const x = unit(cross(abs(dot(dir, guide)) > 0.991 ? [0, 1, 0] : guide, dir));
      guide = unit(cross(dir, x));
      const r = typeof radius === "number" ? radius : radius[i]!;
      return { x: mul(x, r), y: mul(guide, r * depth) };
    });
    this.sheet(
      mat,
      sides,
      path.length - 1,
      (u, v) => {
        const i = Math.round(v * (path.length - 1)),
          f = frame[i]!;
        return add(path[i]!, add(mul(f.x, sin(tau * u)), mul(f.y, cos(tau * u))));
      },
      true,
      light,
    );
  }
  line(mat: Made, n: number, fn: (t: number) => V, r: number, c = 6, light = 0.95) {
    this.pipe(
      mat,
      Array.from({ length: n + 1 }, (_, i) => fn(i / n)),
      r,
      c,
      1,
      light,
    );
  }
  /** A panel with clipped corners and chamfered front and back edges. */
  plate(mat: Made, center: V, size: V, bevel = 3, rotation: Frame = WORLD, light = 0.96) {
    const [w, d, h] = size;
    const b = min(bevel, w * 0.74, h * 0.74, d);
    const corners = [
      [w - b, h],
      [w, h - b],
      [w, -h + b],
      [w - b, -h],
      [-w + b, -h],
      [-w, -h + b],
      [-w, h - b],
      [-w + b, h],
    ];
    const profile = [
      [-d, 0.02],
      [-d, 0.88],
      [-d + b, 1],
      [d - b, 1],
      [d, 0.91],
      [d, 0.02],
    ];
    this.sheet(
      mat,
      8,
      5,
      (u, v) => {
        const [x, z] = corners[Math.round(u * 8)]!;
        const [y, k] = profile[Math.round(v * 5)]!;
        return at({ ...rotation, o: center }, [-x! * k!, y!, z! * k!]);
      },
      true,
      light,
    );
  }
  /** Solid of revolution with elliptical rings. */
  rings(mat: Made, rows: Profile, cols = 18, map: (p: V) => V = (p) => p, light = 0.98, power = 1) {
    this.sheet(
      mat,
      cols,
      rows.length - 1,
      (u, v) => {
        const [z, rx, ry = rx, y = 0] = rows[Math.round(v * (rows.length - 1))]!;
        return map([rx * round(sin(tau * u), power), y + ry * round(cos(tau * u), power), z]);
      },
      true,
      light,
    );
  }
}
