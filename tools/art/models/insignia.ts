import { add, mul, type V } from "@/features/play/people/frames";
import { bind } from "@/features/likeness/models/hands";
import { armSpace } from "./arms";
import { type Finish, type Vertex, Sculpt, TAU, lerp, spow } from "./mesh";
import { hinge, spineDepth } from "./jackets";
import { casework } from "./utility";

function box(m: Sculpt, finish: Finish, p: V, size: V, roll = 0) {
  casework(m, p, size, [0, 0, 1, 1], false, finish, roll);
}

function service(m: Sculpt) {
  m.joint = "chest";
  m.part = "insignia";
  const badge: V = [92, 146, 1381];
  m.stud("frame", badge, [32, 10, 39]);
  m.stud("brass", add(badge, [0, 5, 0]), [28, 8, 34]);
  m.stud("ink", add(badge, [0, 9, 0]), [20, 7, 25]);
  for (const theta of [0, TAU / 6, TAU / 3])
    m.tube(
      "nickel",
      6,
      4,
      (t) => add(badge, [(t - 0.5) * 39 * Math.cos(theta), 17, (t - 0.5) * 39 * Math.sin(theta)]),
      3.69,
    );
  m.tube("trim", 6, 5, (t) => [-71 - 57 * t, 151 - 24 * t, 1382], 5);
  m.part = "badge";
  box(m, "frame", [-90, 108, 1329], [52, 14, 76], -0.12);
  box(m, "nickel", [-90, 116, 1329], [47, 4, 68], -0.12);
  box(m, "ink", [-91, 120, 1321], [39, 4, 38], -0.12);
  m.tube("trim", 5, 4, (t) => [-72 - 38 * t, 122, 1341 + t * 4], 3.27);
  m.tube("frame", 7, 5, (t) => [-88 + 3 * t, 115, 1361 + 18 * t], 5);
  m.detail = true;
  for (let i = 0; i < 4; i++)
    m.tube("nickel", 5, 4, (t) => [-78 - 19 * t, 124, 1311 + t * 3 + i * 6], 1.5);
  m.detail = false;
  m.part = "stethoscope";
  for (const s of [-1, 1]) {
    const path = (t: number): V => [
      s * (109 + 4 * t),
      lerp(-29, 111, t) + 31 * Math.sin(Math.PI * t),
      1540 - 193 * t * t,
    ];
    m.tube("rubber", 7, 19, path, 5.8);
    if (s === -1) {
      m.stud("frame", path(1), [21, 8, 22]);
      m.stud("nickel", add(path(1), [0, 4, 0]), [18, 7, 18]);
    } else {
      for (const dir of [-1, 1])
        m.tube(
          "nickel",
          6,
          12,
          (t) => add(path(1), [dir * 22 * Math.sin(t * 2.9), -19 * t, -81 * t]),
          2.72,
        );
    }
  }
  m.part = "stripes";
  const band = (finish: Finish, h: number, w: number) =>
    m.ring(finish, 45, 5, (a, t) => {
      const s = Math.sin(a),
        c = Math.cos(a),
        z = h + w * t;
      return { p: [spow(s, 0.91) * 185, -8 + spow(c, 0.78) * 142, z], joint: hinge(z) };
    });
  band("trim", 1097, 35);
  band("nickel", 1106, 14);
  for (const side of [-1, 1] as const) {
    const id = side === 1 ? "armR" : "armL";
    m.joint = id;
    const arm = armSpace(bind[id], side, 0.47);
    for (const [finish, b, width] of [
      ["trim", 135, 36],
      ["nickel", 145, 15],
    ] as const)
      m.ring(
        finish,
        24,
        4,
        (a, t) => ({
          p: arm(Math.sin(a) * (finish === "trim" ? 72 : 74), b + t * width, Math.cos(a) * 83),
        }),
        side < 0,
      );
  }
  m.part = "holster";
  m.joint = "thighL";
  box(m, "rubber", [-208, 31, 808], [74, 121, 226], -0.29);
  box(m, "frame", [-225, 26, 817], [71, 87, 159], -0.29);
  m.tube("ink", 9, 6, (t) => [-194 - 5 * t, 38 - 102 * t, 906 + 25 * t], 24);
  m.tube("frame", 7, 4, (t) => [-259, 36 - 28 * t, 834 + 17 * t], 8.2);
}
function implants(m: Sculpt) {
  m.part = "neckport";
  m.joint = "chest";
  // Segmented inlays about a recessed collar. Keep the insert seated in
  // the mounting rather than projecting a luminous circle over the shirt.
  const cuff = (a: number, t: number, d = 0): V => {
    const c = Math.cos(a);
    const r = 61 + d + 5 * t;
    return [r * Math.sin(a), -18 + (r + 5) * c, 1558 - 19 * t - 5 * c];
  };
  m.ring("frame", 41, 7, (a, t) => ({ p: cuff(a, t) }));
  m.ring("ink", 41, 4, (a, t) => ({ p: cuff(a, 0.05, -12 * t) }), true);
  m.tube("rubber", 6, 39, (t) => cuff(t * TAU, 0.07), 2.26);
  for (const s of [-1, 1]) {
    m.tube("nickel", 6, 22, (t) => cuff(s * lerp(0.18, 1.69, t), 0.29, 1.6), 1.34);
    for (const a of [0.31, 0.68, 1.56])
      m.tube("glow", 5, 6, (t) => cuff(s * (a + t * 0.19), 0.33, 2.74), 1.08);
  }
  m.stud("frame", [0, 49, 1546], [11.23, 5.8, 8.4]);
  m.stud("trim", [0, 54, 1546], [7.49, 3.31, 4.78]);
  m.part = "spine";
  // The housing overlaps the coat. Raised plates ride along a pair of
  // flexible leads, each anchored to the same chest-to-pelvis weights.
  for (const s of [-1, 1]) {
    const line = (t: number): V => {
      const z = 1461 - 327 * t;
      return [s * 13, spineDepth(z) - 10, z];
    };
    m.tube("rubber", 8, 29, line, 8.4, (t) => ({ joint: hinge(line(t)[2]) }));
    m.tube(
      "frame",
      6,
      26,
      (t) => add(line(t), [0, -7, 0]),
      3.1,
      (t) => ({ joint: hinge(line(t)[2]) }),
    );
  }
  for (let i = 0; i < 8; i++) {
    const z = 1459 - i * 45;
    const y = spineDepth(z) - 3;
    m.joint = hinge(z);
    const w = i === 0 ? 36 : i === 7 ? 25 : 30;
    const segment = (a: number, t: number, d: number, full: number): Vertex => {
      const x = w * spow(Math.sin(a), 0.46);
      const h = 17 * spow(Math.cos(a), 0.61) - (5 * Math.abs(x)) / w;
      const size = full * spow(Math.sin(t * Math.PI), 0.29);
      return {
        p: [x * size, y + d - 14 * spow(Math.cos(t * Math.PI), 0.63), z + h * size],
        occlusion: 0.81 + 0.19 * Math.cos(t * Math.PI),
      };
    };
    m.ring("rubber", 18, 11, (a, t) => segment(a, t, 1, 1.17));
    m.ring("frame", 18, 11, (a, t) => segment(a, t, -9, 0.94));
    m.tube(
      "nickel",
      7,
      8,
      (t) => [w * 1.64 * (t - 0.5), y - 22, z - 10 * Math.abs(t - 0.5) + 7.5],
      2.8,
    );
    m.tube("ink", 6, 6, (t) => [28 * (t - 0.5), y - 23, z - 4], 4.7);
    m.tube("glow", 6, 5, (t) => [lerp(-10, i % 3 ? 2 : 10, t), y - 27, z - 4], 1.81);
    m.detail = true;
    for (const s of [-1, 1])
      m.stud("brass", [s * w * 0.71, y - 21, z - 5], [2.13, 2.8, 2.13], {}, 6);
    m.detail = false;
  }
  m.part = "wristscreen";
  m.joint = "foreL";
  const arm = armSpace(bind.foreL, -1, 0.44);
  m.ring(
    "frame",
    24,
    6,
    (a, t) => ({ p: arm((60 - 10 * t) * Math.sin(a), 150 + 60 * t, (61 - 9 * t) * Math.cos(a)) }),
    true,
  );
  const face = (u: number, t: number, r: number) => ({
    p: arm(52 - 6 * t + r, 155 + 50 * t, (u - 0.5) * 65),
  });
  m.patch("ink", 7, 7, (u, t) => face(u, t, 5));
  for (const t of [0.19, 0.88]) m.tube("trim", 5, 5, (u) => face(u, t, 6).p, 2.13);
  m.tube("glow", 6, 16, (u) => face(u, 0.5 + 0.21 * Math.sin(14 * u), 6).p, 2);
  m.part = "cables";
  for (const side of [-1, 1] as const) {
    const id = side === 1 ? "armR" : "armL";
    const at = armSpace(bind[id], side, 0.47);
    m.joint = id;
    for (const y of [55, 219])
      m.ring(
        "frame",
        28,
        6,
        (a, t) => ({
          p: at(Math.sin(a) * (y === 55 ? 66 : 52), y + t * 17, Math.cos(a) * (y === 55 ? 70 : 60)),
        }),
        side < 0,
      );
    for (const k of [-1, 0, 1]) {
      const path = (t: number): V =>
        at(
          lerp(63, 48, t) - 11 * k * k + 16 * Math.sin(t * Math.PI),
          66 + 162 * t,
          33 * k + 5 * Math.sin(t * 6),
        );
      m.tube(k === 1 ? "trim" : "rubber", 7, 19, path, 6.28);
      m.detail = true;
      for (const d of [0.04, 0.077, 0.85, 0.97])
        m.tube("nickel", 7, 3, (t) => path(d + 0.032 * t), 7.9);
      m.detail = false;
    }
  }
}
function jewellery(m: Sculpt) {
  m.part = "chain";
  m.joint = "chest";
  m.cast = false;
  const curve = (t: number): V => [129 * t, 143 - 66 * t * t, 1337 + 138 * t * t];
  // A dark cord carries the silhouette on the board. Individual links can
  // be seen against it as the camera closes in.
  m.tube("nickel", 7, 31, (t) => curve(2 * t - 1), 4.21);
  m.detail = true;
  for (let i = -14; i <= 14; i++) {
    const step = i * 0.067;
    const depth = i % 2 === 0;
    m.tube(
      "nickel",
      6,
      13,
      (t) => {
        const u = Math.sin(TAU * t) * 0.045,
          k = Math.cos(TAU * t) * 4.26;
        return add(curve(step + u), [0, depth ? k : 0.52 * k, depth ? 0.38 * k : k]);
      },
      2,
    );
  }
  m.detail = false;
  m.stud("frame", curve(0), [14, 7, 19]);
  m.stud("brass", add(curve(0), [0, 6, -1]), [10, 3, 15]);
  m.part = "studs";
  for (const s of [-1, 1]) {
    const at = (t: number): V => [s * (121 + 66 * t), 18, 1519 - t * 25];
    m.tube("frame", 10, 11, at, 11);
    m.tube("frame", 8, 9, (t) => add(at(t), [0, -8, -8]), 12);
    m.tube("nickel", 6, 10, (t) => add(at(t), [0, 10.4, 0]), 1.59);
    for (let i = 0; i < 4; i++) {
      const start = at(i / 3);
      m.stud("frame", add(start, [0, 1, 9]), [10.6, 10.6, 6]);
      m.stud("brass", add(start, [s, 3.6, 12]), [8.8, 9, 4.3]);
      m.tube(
        "nickel",
        8,
        7,
        (t) => add(start, [s * (4 + 5 * i) * t, 7 * t, 12 + t * (23 + 3 * i)]),
        (t) => 0.19 + (1 - t) * 8.1,
      );
    }
  }
}
function soles(m: Sculpt) {
  for (const side of [-1, 1] as const) {
    const key = side === 1 ? "footR" : "footL",
      f = bind[key];
    m.joint = key;
    const point = (a: number, h: number): V => {
      const x = 63 * spow(Math.sin(a), 0.65),
        y = 66 + 142 * spow(Math.cos(a), 0.59);
      return add(mul(f.o, 1000), add(mul(f.x, x), add(mul(f.y, y), mul(f.z, h - 80))));
    };
    m.part = "glowsoles";
    m.tube("glow", 6, 32, (t) => point(t * TAU, 17), 2);
    m.part = "platforms";
    m.ring("rubber", 32, 7, (a, t) => ({ p: point(a, 38 - t * 35) }));
    m.tube("frame", 6, 32, (t) => point(t * TAU, 28), 3.7);
  }
}
export function insignia(m: Sculpt) {
  m.cast = false;
  m.detail = false;
  service(m);
  implants(m);
  jewellery(m);
  soles(m);
}
