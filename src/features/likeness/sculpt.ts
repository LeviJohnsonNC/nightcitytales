/** Indexed surfaces in millimetres, aligned with the bind pose. Attach
 * each rigid piece to its own bone, with the head as the default. */
import { BONES, REST, bonesOf, type Bone } from "../play/people/bones";
import { add, sub, mul, unit, cross, type V } from "../play/people/frames";
import { PLACE, type MeshData } from "../play/people/meshFile";
import { skeleton } from "../play/people/skeleton";
import { MADE, type Made } from "../play/people/peopleSheet";

const rest = bonesOf(skeleton(REST, {}));
export const tau = 2 * Math.PI;
export class Sculpt {
  private xyz: V[] = [];
  private joints: number[] = [];
  private joint = BONES.indexOf("head");
  private origin = mul(rest.head.o, 1000);

  attach(name: Bone, origin: V = rest[name].o) {
    this.joint = BONES.indexOf(name);
    this.origin = mul(origin, 1000);
  }
  // Optional, live meshes only. Baked scenery and packed body files stay unchanged.
  private motion?: number[];
  private feature = 0;
  private delta: ((v: V, u: number, t: number) => V) | undefined;
  flex(feature: number, delta?: (v: V, u: number, t: number) => V) {
    this.feature = feature;
    this.delta = delta;
    this.motion ??= new Array(this.xyz.length * 4).fill(0);
  }
  private normals: V[] = [];
  private index: number[] = [];
  private materials: number[] = [];
  private ao: number[] = [];

  private triangle(a: number, b: number, c: number) {
    const n = cross(sub(this.xyz[b]!, this.xyz[a]!), sub(this.xyz[c]!, this.xyz[a]!));
    this.index.push(a, b, c);
    for (const i of [a, b, c]) this.normals[i] = add(this.normals[i]!, n);
  }
  /** v runs from bottom to top, u from left to right across the front. */
  sheet(
    material: Made,
    cols: number,
    rows: number,
    sample: (u: number, v: number) => V,
    closed = true,
    open = 1,
  ) {
    const base = this.xyz.length;
    const stride = closed ? cols : cols + 1;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < stride; i++) {
        const v = sample(i / cols, j / rows);
        this.xyz.push(add(this.origin, v));
        if (this.motion) {
          const d = this.delta?.(v, i / cols, j / rows);
          this.motion.push(this.feature, d?.[0] ?? 0, d?.[1] ?? 0, d?.[2] ?? 0);
        }
        this.joints.push(this.joint);
        this.normals.push([0, 0, 0]);
        this.materials.push(MADE[material]);
        this.ao.push(Math.round(255 * open));
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = base + j * stride + i,
          b = base + j * stride + ((i + 1) % stride);
        this.triangle(a, a + stride, b);
        this.triangle(b, a + stride, b + stride);
      }
  }
  bead(mat: Made, [x, y, z]: V, [rx, ry, rz]: V, n = 10, open = 1) {
    this.sheet(
      mat,
      n,
      Math.max(5, n >> 1),
      (u, v) => {
        const a = u * tau,
          h = (v - 0.5) * 3.13;
        return [
          x + rx * Math.cos(h) * Math.sin(a),
          y + ry * Math.cos(h) * Math.cos(a),
          z + rz * Math.sin(h),
        ];
      },
      true,
      open,
    );
  }
  /** Sweep a tapered elliptical strand with a transported normal. Catmull-Rom
   * interpolation keeps the rings perpendicular, even round an ear or braid. */
  strand(mat: Made, points: V[], r: number | number[], depth = 1, sides = 7, open = 1) {
    const rings: V[] = [];
    const radii: number[] = [];
    const steps = points.length < 3 ? 1 : 3;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[Math.max(0, i - 1)]!,
        b = points[i]!,
        c = points[i + 1]!,
        d = points[Math.min(points.length - 1, i + 2)]!;
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        rings.push(
          b.map(
            (v, k) =>
              v +
              0.5 *
                t *
                (c[k]! -
                  a[k]! +
                  t *
                    (2 * a[k]! -
                      5 * v +
                      4 * c[k]! -
                      d[k]! +
                      t * (3 * (v - c[k]!) + d[k]! - a[k]!))),
          ) as unknown as V,
        );
        radii.push(typeof r === "number" ? r : r[i]! * (1 - t) + r[i + 1]! * t);
      }
    }
    rings.push(points.at(-1)!);
    radii.push(typeof r === "number" ? r : r.at(-1)!);
    let normal: V = [0, 1, 0];
    const frames = rings.map((p, i) => {
      const axis = unit(sub(rings[Math.min(rings.length - 1, i + 1)]!, rings[Math.max(i - 1, 0)]!));
      const n = cross(normal, axis);
      const side = unit(Math.hypot(...n) < 0.01 ? cross([1, 0, 0], axis) : n);
      normal = unit(cross(axis, side));
      return [mul(side, radii[i]!), mul(normal, radii[i]! * depth)] as const;
    });
    this.sheet(
      mat,
      sides,
      rings.length - 1,
      (u, v) => {
        const i = Math.round(v * (rings.length - 1));
        const [x, y] = frames[i]!;
        return add(rings[i]!, add(mul(x, Math.sin(tau * u)), mul(y, Math.cos(tau * u))));
      },
      true,
      open,
    );
  }
  finish(): MeshData & { motion?: Float32Array } {
    const corners = this.xyz.length;
    const place = new Int16Array(corners * 3),
      normal = new Int8Array(corners * 3);
    const bones = new Uint8Array(corners * 4),
      pull = new Uint8Array(corners * 4);
    this.xyz.forEach((p, i) => {
      const point = mul(p, 0.001);
      const n = this.normals[i]!;
      const dir = Math.hypot(...n) > 1e-7 ? unit(n) : [0, 0, p[2] > 0 ? 1 : -1];
      for (let j = 0; j < 3; j++) {
        place[3 * i + j] = Math.round(point[j]! * PLACE);
        normal[3 * i + j] = Math.round(dir[j]! * 127);
      }
      bones[4 * i] = this.joints[i]!;
      pull[4 * i] = 255;
    });
    return {
      corners,
      ...(this.motion && { motion: new Float32Array(this.motion) }),
      place,
      normal,
      bones,
      pull,
      made: new Uint8Array(this.materials),
      open: new Uint8Array(this.ao),
      tris: new Uint32Array(this.index),
    };
  }
}
