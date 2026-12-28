import { bonesOf, REST } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { at, mul } from "@/features/play/people/frames";
import { Sculpt, lerp, spow, smooth, type Finish } from "./mesh";
import { point as p } from "./rifle";

type Local = typeof p;
const tau = 2 * Math.PI;
function hilt(m: Sculpt, a: number, b: number, kind: "blade" | "bat") {
  m.tube(
    "panel",
    20,
    18,
    (t) => p(0, lerp(a, b, t), 0),
    18,
    (t, k) => ({ uv: [136 + t * 485, 660 + 108 * Math.cos(k)] }),
  );
  // Crossing braid with a gap to the leather at each turn.
  const turns = Math.round((b - a) / 28);
  for (const s of [-1, 1]) {
    m.tube(
      s === 1 ? "ink" : "frame",
      7,
      turns * 14,
      (t) => {
        const theta = s * (t * turns * tau);
        return p(18 * Math.sin(theta), lerp(a, b, t), 18 * Math.cos(theta));
      },
      3.5,
    );
  }
  m.tube("brass", 17, 4, (t) => p(0, lerp(a - 3, a + 7, t), 0), 21);
  m.stud("frame", p(0, a - 5, 0), [21, 12, 21]);
  if (kind === "blade") {
    m.ring("prop", 26, 8, (k, t) => ({
      p: p(31 * spow(Math.sin(k), 0.63), b + 18 * t - 5, 42 * spow(Math.cos(k), 0.7)),
      uv: [132 + 185 * t, 151 + 42 * Math.cos(k)],
    }));
    for (const y of [b - 5, b + 14])
      m.patch("frame", 8, 12, (u, v) => ({ p: p(28 * (2 * u - 1), y, 39 * (2 * v - 1)) }));
    m.tube("brass", 19, 3, (t) => p(0, b + 11 + 11 * t, 0), 18);
  }
}
function edge(
  m: Sculpt,
  point: Local,
  begin: number,
  end: number,
  curve: number,
  half: number,
  short = false,
) {
  const rise = (t: number) => curve * t * t;
  const width = (t: number) =>
    half * (1 - 0.24 * t) * (1 - 0.99 * smooth(short ? 0.63 : 0.901, 1, t));
  for (const side of [-1, 1]) {
    // Two polished facets meet along the spine of the blade.
    const stripe = (finish: Finish, lo: number, hi: number, left: number, right: number) => {
      m.patch(
        finish,
        28,
        6,
        (t, v) => ({
          p: point(
            side * lerp(left, right, v) * (1 - 0.9 * smooth(0.93, 1, t)),
            lerp(begin, end, t),
            rise(t) + width(t) * lerp(lo, hi, v),
          ),
          uv: [905 + 265 * t, 89 + 73 * v],
        }),
        false,
        side < 0,
      );
    };
    stripe("nickel", -1, -0.49, 0.4, 4.6);
    stripe("frame", -0.49, -0.25, 4.6, 6);
    stripe("prop", -0.25, 0.61, 6, 3);
    stripe("nickel", 0.61, 1, 3, 0.4);
    m.tube(
      "glow",
      7,
      20,
      (t) => {
        const f = t * 0.912;
        return point(side * 6.4, lerp(begin, end, f), rise(f) - width(f) * 0.243);
      },
      2.4,
    );
    for (const u of [0.02, 0.077, 0.137])
      m.tube(
        "brass",
        6,
        5,
        (t) => point(side * 5.6, lerp(begin, end, u) - t * 8, half * 0.72 * t + rise(u)),
        1.25,
      );
  }
}
export function blades(m: Sculpt) {
  m.joint = "grip";
  m.cast = true;
  for (const short of [false, true]) {
    const guard = short ? 53 : 76;
    const end = short ? 310 : 778;
    m.part = short ? "held-knife" : "held-sword";
    hilt(m, short ? -68 : -145, guard, "blade");
    edge(m, p, guard + 13, end, short ? 6 : 48, short ? 26 : 20, short);
    m.part = short ? "held-knifesheath" : "held-scabbard";
    hilt(m, short ? -68 : -145, guard, "blade");
    m.ring("prop", 24, 19, (a, t) => ({
      p: p(
        20 * spow(Math.sin(a), 0.59),
        lerp(guard + 15, end + 22, t),
        32 * spow(Math.cos(a), 0.63),
      ),
      uv: [904 + 257 * t, 130 + 34 * Math.cos(a)],
    }));
    for (const y of [guard + 18, guard + 47, end - 7]) {
      m.ring("prop", 20, 4, (a, t) => ({
        p: p(23 * spow(Math.sin(a), 0.64), y + 23 * t, 36 * spow(Math.cos(a), 0.6)),
        uv: [131 + 124 * t, 158 + 41 * Math.cos(a)],
      }));
    }
    m.stud("frame", p(0, end + 21, 0), [21, 15, 33]);
    for (const side of [-1, 1])
      m.tube("glow", 6, 8, (t) => p(side * 20, lerp(guard + 73, end - 19, t), -11), 1.6);
  }
  m.part = "held-club";
  hilt(m, -78, 97, "bat");
  const shaft = (t: number) => 17 + 19 * smooth(0.04, 0.68, t);
  m.ring("prop", 22, 20, (a, t) => ({
    p: p(Math.sin(a) * shaft(t), 97 + t * 472, Math.cos(a) * shaft(t)),
    uv: [389 + 487 * t, 132 + 41 * Math.cos(a)],
  }));
  for (const t of [0.08, 0.2, 0.84, 0.94])
    m.tube(t > 0.5 ? "brass" : "frame", 20, 4, (q) => p(0, 97 + t * 472 + q * 9, 0), shaft(t) + 2);
  for (const s of [-1, 1])
    m.tube("glow", 6, 10, (t) => p(s * shaft(0.31 + t * 0.416), 243 + t * 196, 0), 1.8);
  m.stud("frame", p(0, 568, 0), [36, 22, 36]);
  m.part = "held-bow";
  for (const side of [1, -1]) {
    // Recurved limbs carry the colour of their owner's optics.
    const limb = (t: number) => 302 + 34 * Math.sin(Math.PI * t) - 82 * t * t;
    m.tube(
      "prop",
      16,
      25,
      (t) => p(0, limb(t), side * t * 385),
      (t) => 22 - t * 12,
      (t, a) => ({ uv: [390 + 470 * t, 130 + 39 * Math.cos(a)] }),
    );
    for (const s of [-1, 1]) {
      m.tube("glow", 7, 18, (t) => p(s * 9, limb(t) + 17 - 14 * t, side * t * 367), 2.4);
      m.tube("frame", 7, 12, (t) => p(s * 9, 245 + t * 49, side * (385 - 260 * t)), 2.6);
    }
    m.stud("frame", p(0, 225, side * 384), [17, 30, 31]);
    m.stud("brass", p(0, 224, side * 384), [19, 19, 19]);
    m.tube("rubber", 6, 4, (t) => p(0, 206 * t, side * 385 * t), 2.4);
  }
  m.tube("nickel", 8, 10, (t) => p(0, 609 * t, 0), 4.1);
  m.tube(
    "frame",
    10,
    5,
    (t) => p(0, 570 + t * 55, 0),
    (t) => 15 - 14 * t,
  );
  m.tube("glow", 6, 6, (t) => p(0, 39 + 78 * t, 5), 2.8);
  m.part = "held-claws";
  const bind = bonesOf(skeleton(REST, { woman: false, build: 1 }));
  for (const hand of ["handR", "handL"] as const) {
    m.joint = hand;
    const local: Local = (x, y, z) =>
      mul(at(bind[hand], [x * 0.001, y * 0.001, (z + 70) * 0.001]), 1000);
    m.tube(
      "prop",
      16,
      10,
      (t) => local(0, -208 + 211 * t, -14),
      21,
      (t, a) => ({ uv: [899 + 268 * t, 130 + 35 * Math.cos(a)] }),
    );
    m.stud("frame", local(0, -10, -5), [31, 40, 34]);
    m.stud("brass", local(0, -11, -5), [33, 22, 22]);
    m.stud("glow", local(0, -11, -5), [34, 11, 11]);
    edge(m, local, 9, 620, -37, 31);
  }
}
