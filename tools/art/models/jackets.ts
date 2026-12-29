import { tailoring } from "./tailoring";
import { webbing } from "./webbing";
import { saddle, tags, zip } from "./yoke";
import { sleeveless, upperBody } from "./armhole";
import { pressed } from "./pressed";
import { type V } from "@/features/play/people/frames";
import { type Cut, patterns } from "./patterns";
import {
  type Vertex,
  type Joint,
  Sculpt,
  lerp,
  smooth,
  section,
  bell,
  spow,
  TAU,
  clamp,
} from "./mesh";
import { sleeves } from "./sleeves";
import { crewNeck, streetCollar, sweater, workCollar } from "./necklines";

// Millimetres below the shoulder line, half-width, front and back depth.
// Waist closes into the trouser rise. The lapels have their own seam allowance.
const body = [
  [-29, 66, 58, 63],
  [-16, 101, 68, 78],
  [0, 151, 82, 99],
  [21, 197, 97, 113],
  [42, 215, 103, 121],
  [82, 204, 118, 128],
  [136, 193, 129, 132],
  [176, 187, 129, 131],
  [222, 178, 123, 129],
  [303, 159, 116, 119],
  [369, 160, 111, 115],
  [428, 167, 123, 121],
  [482, 185, 138, 140],
  [537, 206, 151, 151],
  [603, 215, 155, 155],
];
export const hinge = (z: number): Joint => ["chest", "pelvis", smooth(1350, 974, z)];
function frontSeam(cut: Cut, d: number) {
  switch (cut) {
    case "formal":
    case "lapel":
    case "racer":
    case "host":
    case "tailcoat":
      return Math.max(0, 99 - (d - 36) * 0.35);
    case "street":
      return 0.21 * d - 64;
    case "hoodie":
      return Math.max(18, 100 - 0.46 * d);
    default:
      return 0;
  }
}
export const point = (cut: Cut, a: number, d: number, extra = 0): Vertex => {
  const g = patterns[cut];
  const s = Math.sin(a),
    c = Math.cos(a),
    front = c > 0;
  const b = g.fullness;
  const lapel = ["formal", "tailcoat", "racer", "lapel", "host"].includes(cut),
    loose = cut === "hoodie";
  const tank = !g.arm;
  const armour = cut === "field" || cut === "shell";
  const base = 1503 - g.base;
  const closeness = smooth(-15, 50, d) * smooth(base + 12, base - 17, d);
  const billow = loose ? 1.25 : lapel ? 0.19 : armour ? 0.22 : 0.78;
  const weave =
    (Math.sin(0.081 * d - 3 * c - a * 4.0) * 4.3 + Math.sin(0.124 * d - 5 * s) * 2.1) *
    bell(d - 341, 91) *
    billow;
  const hem =
    (b > 0 ? 10 : 3) * bell(d - base + 63, 17) - 5 * bell(d - base + 55, 4) - 8 * bell(d - base, 5);
  const hood = loose && c < 0.08 ? smooth(0.08, -0.4, c) * bell(d - 42, 92) * 48 : 0;
  const bare = tank && d < 232 ? upperBody(a, d, extra) : null;
  const seat = bare ? smooth(232, 174, d) : 0;
  const x = lerp(
    spow(s, 0.93) * (section(body, d, 1) + b * closeness + weave + hem + extra),
    bare?.[0] ?? 0,
    seat,
  );
  const seam = frontSeam(cut, d);
  let press = 0;
  if (front) {
    const gap = (lapel || loose ? Math.abs(x) : x) - seam;
    if (lapel || loose) press = bell(gap - 2, 11) * 7 - 5 * smooth(3, -8, gap);
    else if (cut === "street") press = bell(gap - 4, 6) * 4.5 - 2 * bell(gap + 7, 4);
    if (cut === "field") press = (6 * bell(d - 128, 57) + bell(d - 345, 59) * 15) * bell(x, 125);
    if (cut === "ribbed") press = bell(d - 129, 41) * bell(x, 29) * 4;
  }
  const radius =
    section(body, d, front ? 2 : 3) + b * closeness + weave + hem + hood + press + extra;
  const depth = lerp(
    spow(c, armour ? 0.65 : 0.79) * radius - 9,
    (bare?.[1] ?? 0) + press * smooth(0.76, 0.99, c),
    seat,
  );
  const drop = lapel ? 8 * bell(x, 45) * smooth(466, 562, d) * clamp(c) : 0;
  const z = 1503 - d + drop;
  const neck = smooth(90, -24, d);
  const uvX = section(
    [
      [0, g.span[0]],
      [148, g.span[1]],
      [337, g.span[2]],
      [base, g.span[3]],
    ],
    d,
    1,
  );
  const uvY = lerp(g.shoulder, g.hem, clamp((d - 20) / (base - 20)));
  const u = spow(s, 0.965) * lerp(uvX, Math.min(91, g.span[0]), smooth(55, -18, d));
  // Keep the fibre direction through the shoulder. Each row of the neck
  // opening needs real height on the garment, even above the front yoke.
  const turtleneck = cut === "field" || cut === "shell" || cut === "worker";
  const start = turtleneck ? g.shoulder - 51 : g.chin + 13;
  // The opening above the front panel is filled by the real neck.
  const v =
    cut === "ribbed" || cut === "jersey"
      ? lerp(105, g.hem, clamp((d + 25) / (base + 25))) - 31 * s * s * neck
      : lerp(uvY, start, smooth(42, -33, d)) + (turtleneck ? 7 : 17) * s * s * neck;
  const shadow =
    1 - 0.23 * smooth(0.72, 0.99, Math.abs(s)) - 0.16 * neck - 0.07 * bell(d - base + 55, 6);
  return {
    p: [x, depth, z],
    joint: hinge(z),
    uv: [g.centre - u, v, 1331 + u, Math.max(v - 20 * neck, 42), smooth(0.115, -0.115, c)],
    occlusion: shadow,
  };
};

// Follow the back of the coat, including its folds. A single mounting
// line is enough for the close-fitting layers carrying external chrome.
export const spineDepth = (z: number) => point("street", Math.PI, 1503 - z).p[1];

function collar(m: Sculpt, cut: Cut) {
  if (cut === "formal") return;
  if (cut === "ribbed" || cut === "jersey")
    return crewNeck(m, (a, d, h) => point(cut, a, d, h), cut === "ribbed");
  if (cut === "street") return streetCollar(m);
  if (cut === "worker" || cut === "outlaw") return workCollar(m, cut === "outlaw");
  if (cut === "duster") return sweater(m, 1558);
  const g = patterns[cut];
  const high = cut === "pulse";
  const hoodie = cut === "hoodie";
  const neck = (a: number, t: number, extra = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const front = smooth(0, 1, c);
    const dip = hoodie ? 63 : high ? 40 : 15;
    const top = g.top + 6 - front * dip;
    const edge = 2 * bell(t - 0.12, 0.06) - (high || hoodie ? 13 : 6) * bell(t, 0.075);
    const size = high ? 112 : hoodie ? 134 : 78;
    const r = lerp(size + edge, high ? 109 : 88, smooth(0.37, 1, t)) + extra;
    const z = lerp(top, 1469 - 20 * c * c, t);
    const u = s * (r - 4) * 1.38;
    const y = lerp(g.chin + 8, g.shoulder - 6, t) - s * s * 3;
    return {
      p: [s * r, c * (r * 0.91 + 8 + extra) - 16, z],
      uv: [g.centre - u, y, 1331 + u, lerp(14, g.shoulder + 51, t), smooth(0.13, -0.14, c)],
      occlusion: 0.93 - 0.27 * bell(t, 0.083) - 0.19 * front * (1 - t),
    };
  };
  m.joint = "chest";
  const turtleneck = ["field", "shell", "worker", "clubber", "splice"].includes(cut);
  m.ring(turtleneck ? "rubber" : "sleeve", 46, 12, (a, t) => neck(a, t));
  if (turtleneck) {
    m.tube("frame", 6, 48, (t) => neck(t * TAU, 0.146, 2).p, 1.92);
    m.tube("rubber", 6, 48, (t) => neck(t * TAU, 0.27, 2).p, 2.36);
    m.tube("lining", 6, 48, (t) => neck(t * TAU, 0.055, 1).p, 1.95);
    m.detail = true;
    // Clasps either side of the zip, fastened through the rolled edge.
    for (const side of [-1, 1]) {
      const at = (t: number) => neck(side * (0.43 + t * 0.21), 0.176, 3).p;
      m.tube("frame", 6, 6, at, 3.05);
      m.tube("trim", 5, 6, (t) => neck(side * (0.45 + t * 0.17), 0.165, 6).p, 1.36);
    }
    m.detail = false;
  }
  // The rolled lip and the shadowed interior of the opening are both
  // visible when the camera comes down from above.
  m.ring(
    "rubber",
    40,
    4,
    (a, t) => {
      const p = neck(a, 0).p;
      return { p: [p[0] * (1 - 0.58 * t), p[1] * (1 - 0.58 * t), p[2] - 39 * t] };
    },
    true,
  );
  if (high) {
    for (const side of [-1, 1]) {
      const path = (t: number) => neck(side * (0.45 + 0.18 * (1 - t)), 0.057 + 0.6 * t, 5).p;
      m.tube("frame", 7, 17, path, 6.6);
      m.tube(
        "glow",
        7,
        17,
        (t) => {
          const [x, y, z] = path(t);
          return [x, y + 4.8, z];
        },
        2.87,
      );
    }
  }
  if (hoodie) {
    const hood = (a: number, t: number): Vertex => {
      const s = Math.sin(a),
        c = Math.cos(a);
      const r = 117 + 40 * Math.sin(Math.PI * t) - 17 * c;
      const z = lerp(1571, 1430 + 40 * c, t) + 10 * Math.cos(6 * a) * t;
      return {
        p: [s * r, c * (r * 0.95) - 15, z],
        uv: [444 - 216 * s, 43 + 120 * t, 1331 + 184 * s, 18 + 239 * t, smooth(0.15, -0.15, c)],
      };
    };
    m.patch("sleeve", 48, 17, (u, t) => hood(lerp(0.72 + 1.25 * t, TAU - 0.72 - 1.25 * t, u), t));
    m.tube("rubber", 6, 52, (t) => hood(lerp(0.72, TAU - 0.72, t), 0).p, 3);
  }
}
export function jackets(m: Sculpt) {
  for (const name of Object.keys(patterns)) {
    const cut = name as Cut;
    const g = patterns[cut],
      end = 1503 - g.base;
    m.cast = true;
    m.detail = false;
    m.part = "coat-" + cut;
    m.joint = "chest";
    if (!g.arm) sleeveless(m, cut, end, (a, d, h) => point(cut, a, d, h));
    else m.ring("fabric", 58, 39, (a, t) => point(cut, a, lerp(-29, end, t)));
    // Recessed hem closes into the trousers, even on a deep lunge.
    m.ring("rubber", 46, 3, (a, t) => {
      const v = point(cut, a, end);
      return {
        p: [v.p[0] * (1 - t * 0.36), v.p[1] * (1 - 0.36 * t), v.p[2] + t * 16],
        joint: "pelvis",
      };
    });
    collar(m, cut);
    tailoring(m, cut, (a, d, h) => point(cut, a, d, h));
    if (cut === "ribbed") {
      tags(m, (a, d, h) => point(cut, a, d, h));
    }
    if (cut === "street") {
      saddle(m, (a, d, h) => point(cut, a, d, h));
      zip(m, (a, d, h) => point(cut, a, d, h));
    }
    m.detail = true;
    m.tube(
      "rubber",
      5,
      58,
      (t) => point(cut, t * TAU, end - 2, 1).p,
      1.48,
      () => ({ joint: "pelvis" }),
    );
    if (cut === "formal" || cut === "street") {
      // A welt at the meeting of the two folded panels.
      for (const side of cut === "street" ? [1] : [-1, 1]) {
        const path = (t: number): V => {
          const d = lerp(25, cut === "street" ? end - 58 : 305, t);
          const r = section(body, d, 1) + g.fullness;
          const x = frontSeam(cut, d) * side;
          return point(cut, Math.asin(clamp(x / r, -0.96, 0.96)), d, 2).p;
        };
        m.tube("ink", 6, 32, path, 1.85, (t) => ({ joint: hinge(path(t)[2]) }));
      }
    }
    m.detail = false;
    webbing(m, cut, (a, d, h) => point(cut, a, d, h));
  }
  m.cast = true;
  m.detail = false;
  m.part = "collar-formal";
  pressed(m);
  sleeves(m);
}
