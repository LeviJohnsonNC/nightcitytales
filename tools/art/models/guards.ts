import { bind } from "@/features/likeness/models/hands";
import { trousers } from "./cargo";
import { armSpace, leatherSleeve } from "./arms";
import { sleeveCut } from "./sleeves";
import { leather } from "./leather";
import {
  type Sculpt,
  type Vertex,
  type Joint,
  type Finish,
  section,
  smooth,
  bell,
  lerp,
  spow,
  TAU,
} from "./mesh";

type Side = -1 | 1;
// Radius at cap, index down the arm, front arc, rear projection, thickness,
// origin and size of the panel on the corresponding garment photograph.
const pads = {
  contacts: [75, 66, -0.19, 3.12, 9, 202, 188, 142, 182],
  light: [88, 77, -0.44, 3.44, 9, 226, 242, 209, 159],
  medium: [96, 99, -0.62, 3.59, 13, 217, 242, 205, 193],
  heavy: [105, 106, -0.64, 3.71, 17, 133, 128, 232, 207],
  flak: [101, 136, -0.64, 3.64, 13, 217, 251, 212, 192],
  powered: [113, 115, -0.72, 3.79, 22, 133, 128, 232, 207],
} as const;
type Pad = keyof typeof pads;
/** Soft protection bends with the actual garment. In particular the
 * field sleeve blends from the upper arm into the clavicle. Copy that
 * weighting to every stitch, strap and snap so nothing pops out in aim. */
function softShoulder(m: Sculpt, side: Side, rider: boolean) {
  const arm = side > 0 ? "armR" : "armL";
  m.joint = arm;
  const sleeve = rider
    ? leatherSleeve(side, arm, side > 0 ? "foreR" : "foreL")
    : sleeveCut(side, "field").span;
  const point = (u: number, t: number, extra = 0): Vertex => {
    const arc = lerp(-0.36, 3.31, u);
    const crest = Math.sin(u * Math.PI);
    const edge = Math.min(u, 1 - u, t, 1 - t);
    // The leather jacket already carries a raised quilt. Bind a dark
    // leather strip below it. The Kevlar guards cover the entire cap.
    const d = rider
      ? lerp(43 + 24 * crest, 79 + 25 * crest, t)
      : lerp(-38 + 12 * (1 - crest), 96 + 13 * crest, t);
    const pad = rider ? 4.32 : 4.1 + 2.2 * Math.cos((u * 8 + 0.28 * t) * Math.PI);
    const v = sleeve(
      arc,
      d,
      extra + 1.48 + (rider ? 4.7 * (1 - t) : 1.1) + pad * smooth(0, 0.087, edge),
    );
    return {
      ...v,
      uv: rider
        ? leather((u - 0.5) * 174, 65 + t * 46, 0.18, 0.03, 0.32)
        : [1195 + 278 * u, 337 + 209 * t],
      occlusion: 0.79 + 0.17 * crest - 0.12 * bell(t - 0.05, 0.13),
    };
  };
  m.patch(rider ? "welt" : "guard", 30, rider ? 9 : 22, point, false, side < 0);
  const trace = (line: (s: number) => Vertex, finish: Finish, radius: number, n = 29) => {
    m.tube(
      finish,
      6,
      n,
      (u) => line(u).p,
      radius,
      (u) => ({ joint: line(u).joint! }),
    );
  };
  trace((u) => point(u, 0.04, 1.3), "rubber", 2.4);
  trace((u) => point(u, 0.95, 1.38), "frame", 2.14);
  for (const edge of [0, 1]) trace((t) => point(edge, t), "rubber", 1.76, 12);
  if (!rider) {
    m.patch(
      "webbing",
      26,
      6,
      (u, t) => {
        const v = point(u, 0.63 + t * 0.22, 2.54);
        return { ...v, uv: [65 * t, 579 * u], occlusion: 0.93 };
      },
      false,
      side < 0,
    );
    trace((t) => point(0.16 + t * 0.64, 0.765, 3.46), "piping", 1.85, 19);
  }
  m.detail = true;
  for (const u of [0.11, 0.51, 0.88]) {
    const t = rider ? 0.48 : 0.724;
    const v = point(u, t, rider ? 1.76 : 4.1);
    m.stud("ink", v.p, [6.2, 6.2, 6.2], { joint: v.joint }, 8);
    const snap = point(u, t, rider ? 6.14 : 8.83);
    m.stud(rider ? "brass" : "nickel", snap.p, [3.1, 3.1, 3.1], { joint: v.joint }, 8);
  }
  if (rider) trace((u) => point(u, 0.27, 1.21), "piping", 0.86);
  else
    for (let k = 0; k < 3; k++) {
      trace((t) => point(0.39 + 0.046 * k + 0.046 * t, 0.28 + 0.18 * t, 1.68), "piping", 2.36, 7);
    }
  m.detail = false;
}

function shoulder(m: Sculpt, side: Side, name: Pad) {
  const fore = side > 0 ? "armR" : "armL";
  const at = armSpace(bind[fore], side, 0.47);
  const [outer, length, from, to, thick, u0, v0, du, dv] = pads[name];
  const heavy = name === "heavy" || name === "flak" || name === "powered";
  const top = -(outer - 11);
  const plate = (u: number, t: number, offset = 0): Vertex => {
    const edge = smooth(0, 0.14, Math.min(u, 1 - u));
    const span = Math.sin(u * Math.PI);
    const theta = lerp(from, to, u);
    const s = Math.sin(theta),
      c = Math.cos(theta);
    const y = lerp(top - 7 + 7 * edge, length + 15 * span - 16 * (1 - edge), t);
    // A pitched roof on the top of the deltoid and a bevel at the lower lip.
    const bevel = bell(t - 0.88, 0.077) * 4.15 - bell(t - 1, 0.047) * 3.6;
    const hood = section(
      [
        [0, 0.031],
        [0.067, 0.49],
        [0.21, 0.847],
        [0.42, 1],
        [0.61, 0.98],
        [1, 0.89],
      ],
      t,
      1,
    );
    const radius = hood * (outer + offset - 6.4 * (1 - edge) + bevel + 3.12 * bell(u - 0.46, 0.19));
    const shift = lerp(-36, -1, smooth(0.0, 0.51, t)) + (heavy ? 15 : 6);
    const x = shift + spow(s, 0.877) * radius;
    const z = spow(c, 0.92) * radius * 1.116;
    const uvx = u0 + du * (0.075 + 0.85 * (0.5 - 0.5 * c));
    return {
      p: at(x, y, z),
      uv: [uvx, v0 + t * dv],
      occlusion: (0.79 + 0.21 * smooth(0.0, 0.18, t)) * (0.9 + 0.1 * edge),
    };
  };
  m.joint = fore;
  m.patch("guard", 28, 18, plate, false, side < 0);
  m.patch("rubber", 24, 7, (u, t) => plate(u, 1 - t * 0.26, -t * (thick + 19)), false, side < 0);
  for (const u of [0, 1]) {
    m.patch(
      "rubber",
      5,
      18,
      (x, t) => plate(u, t, -x * (thick + 19)),
      false,
      u === 0 ? side < 0 : side > 0,
    );
    m.tube("frame", 6, 25, (t) => plate(u, t, 1.32).p, 2.7);
  }
  const seam = (finish: Finish, start: number, end: number, t: number, r: number, lift: number) =>
    m.tube(finish, 6, 22, (u) => plate(lerp(start, end, u), t, lift).p, r);
  seam("frame", 0.0, 1, 0.946, 1, 2.16);
  seam("piping", 0.091, 0.877, 0.853, 3.82, 1);
  seam("ink", 0.05, 0.95, 0.826, 1.56, 3.7);
  if (name === "contacts" || heavy) {
    seam("frame", 0.18, 0.56, 0.64, 5.41, 4.3);
    seam("signal", 0.22, 0.48, 0.64, 2.37, 9.2);
  }
  if (heavy || name === "medium") {
    // Lower lame slides under the shoulder when raising a rifle.
    const extra = (u: number, t: number, h = 0): Vertex => {
      const a = lerp(-0.03, Math.PI + 0.13, u);
      const d = lerp(length - 26, length + 39 + (heavy ? 22 : 3), t) + 14 * Math.sin(a);
      const r = lerp(outer - 11, outer - 18, t) + h;
      return {
        p: at(5 + Math.sin(a) * r, d, Math.cos(a) * r * 1.086),
        uv: [u0 + du * u, v0 + dv * (0.47 + t * 0.52)],
        occlusion: 0.69 + 0.26 * t,
      };
    };
    m.patch("guard", 23, 10, extra, false, side < 0);
    m.tube("ink", 8, 19, (u) => extra(u, 0.95, 1).p, 4.83);
    m.tube("piping", 6, 19, (u) => extra(lerp(0.17, 0.82, u), 0.93, 5).p, 1.81);
  }
  m.detail = true;
  for (const t of [0.46, 0.77])
    for (const u of [0.076, 0.91]) {
      const p = plate(u, t, 3).p;
      m.stud("nickel", p, [3.1, 3.1, 3.1], {}, 7);
    }
  m.detail = false;
}

// Work in the original knee's coordinate system. The patella straddles
// the hinge while the greave follows the lower leg, including in a crouch.
const leg = [
  [635, 132, 57, 88, 95],
  [588, 138, 69, 83, 90],
  [532, 144, 77, 84, 87],
  [465, 147, 70, 82, 87],
  [410, 150, 61, 87, 91],
  [351, 154, 50, 83, 84],
  [286, 158, 40, 75, 79],
  [225, 160, 35, 63, 68],
  [167, 160, 27, 59, 57],
  [102, 161, 24, 60, 55],
].reverse();
export function lowerLeg(side: Side, a: number, z: number, add: number): Vertex {
  const s = Math.sin(a),
    c = Math.cos(a);
  const x = section(leg, z, 1),
    y = section(leg, z, 2);
  const w = section(leg, z, 3),
    depth = section(leg, z, 4);
  const joint: Joint = [
    side === 1 ? "thighR" : "thighL",
    side === 1 ? "shinR" : "shinL",
    smooth(601, 435, z),
  ];
  return {
    p: [side * (x + spow(s, 0.88) * (w + add)), y + spow(c, 0.79) * (depth + add), z],
    joint,
  };
}
function patella(m: Sculpt, side: Side) {
  const shell = (u: number, t: number, h = 0): Vertex => {
    const a = lerp(-1.16, 1.16, u);
    const extent = 1 - smooth(0.29, 0.488, Math.abs(u - 0.5));
    const z = lerp(577 + extent * 39, 465 - extent * 41, t) + 9 * Math.sin(a);
    const edge = smooth(0.0, 0.16, Math.min(t, 1 - t, u, 1 - u));
    const offset = 14 + 16 * edge + 5 * bell(t - 0.32, 0.138) + h;
    return {
      ...lowerLeg(side, a, z, offset),
      uv: [176 + u * 193, 144 + 204 * t],
      occlusion: 0.78 + 0.21 * edge,
    };
  };
  m.part = "knees";
  m.patch("guard", 22, 17, shell, false, side < 0);
  for (const top of [0, 1]) {
    const rim = (u: number, t: number) => shell(u, top + (top ? -1 : 1) * t * 0.08, -27 * t);
    m.patch("rubber", 17, 4, rim, false, top === 0 ? side > 0 : side < 0);
    m.tube(
      "frame",
      7,
      19,
      (t) => rim(t, 0).p,
      4,
      (t) => ({ joint: rim(t, 0).joint }),
    );
  }
  for (const u of [0, 1])
    m.patch("rubber", 5, 18, (x, t) => shell(u, t, -x * 22), false, u === 0 ? side < 0 : side > 0);
  for (const z of [470, 565]) {
    m.ring(
      "frame",
      27,
      6,
      (a, t) => lowerLeg(side, a, z - t * 27, 9 + 2.3 * Math.sin(t * Math.PI)),
      side < 0,
    );
  }
  const stripe = (t: number) => shell(0.19 + 0.62 * t, 0.36, 2);
  m.tube(
    "piping",
    6,
    20,
    (t) => stripe(t).p,
    2.88,
    (t) => ({ joint: stripe(t).joint }),
  );
}

/** Three overlapping plates float on a webbing cradle at the front of
 * the thigh. Keep the outer hip clear for a sidearm or sheath. The short
 * lower edge leaves the existing kneecap free to fold on a crouch. */
function tasset(m: Sculpt, side: Side) {
  m.part = "tasset" + (side > 0 ? "R" : "L");
  m.joint = side > 0 ? "thighR" : "thighL";
  const thigh = (a: number, z: number, lift: number) => {
    const t = (906 - z) / 262;
    const x = 104 + 26 * t + (104 - 15 * t + lift) * spow(Math.sin(a), 0.9);
    const y = 12 + 42 * t + (124 - 29 * t + lift) * spow(Math.cos(a), 0.87);
    return [side * x, y, z] as const;
  };
  // Lay the webbing over the actual asymmetric folds. Bury the
  // inside edge in the inseam so crossed legs never share a band.
  for (const row of [570, 627]) {
    const strap = (u: number, t: number, h = 0): Vertex => {
      const a = (u - 0.25) * TAU;
      const y = row + 17 * t - 5 * Math.sin(a);
      const v = trousers(side, u, y);
      const d = h + 5 + 2.11 * Math.sin(Math.PI * t);
      const x = Math.max(26, Math.abs(v.p[0]) + Math.sin(a) * d);
      return { ...v, p: [side * x, v.p[1] + Math.cos(a) * d, v.p[2]], uv: [64 * t, a * 97] };
    };
    m.patch("webbing", 35, 6, strap, true, side < 0);
    const clip = (t: number) => {
      const u = 0.519 + 0.041 * spow(Math.cos(TAU * t), 0.36);
      const v = 0.5 + 0.59 * spow(Math.sin(TAU * t), 0.36);
      return strap(u, v, 4);
    };
    m.tube(
      "frame",
      6,
      22,
      (t) => clip(t).p,
      5.21,
      (t) => ({ joint: clip(t).joint }),
    );
    m.detail = true;
    m.tube(
      "nickel",
      5,
      5,
      (t) => strap(0.512, t, 6.25).p,
      3.18,
      (t) => ({ joint: strap(0.512, t).joint }),
    );
    m.detail = false;
  }
  for (let i = 0; i < 3; i++) {
    const plate = (u: number, t: number, lift = 0): Vertex => {
      const x = 2 * u - 1;
      const outside = smooth(0.63, 0.99, Math.abs(x));
      const bevel = smooth(0, 0.125, Math.min(u, t, 1 - u, 1 - t));
      const a = 0.39 + x * (0.76 - 0.045 * i - 0.066 * outside);
      const z = 888 - i * 72 - 81 * t - 12 * x + outside * (t - 0.5) * 36;
      const rise = 14 + bevel * 11 + bell(x + 0.34, 0.146) * 5.3 + 11 * t + lift;
      return {
        p: thigh(a, z, rise),
        uv: [152 + u * 227, 339 + i * 93 + 92 * t],
        occlusion: 0.76 + 0.24 * bevel - 0.12 * bell(t - 0.077, 0.052),
      };
    };
    m.patch("guard", 17, 9, plate, false, side < 0);
    for (const end of [0, 1]) {
      m.patch("frame", 14, 3, (u, t) => plate(u, end, -31 * t), false, side > 0 !== !!end);
      m.patch("rubber", 3, 9, (u, t) => plate(end, t, -31 * u), false, side < 0 !== !!end);
    }
    m.tube("ink", 6, 15, (s) => plate(s, 1, 1).p, 3.17);
    m.detail = true;
    for (const u of [0.118, 0.879]) {
      m.stud("frame", plate(u, 0.74, 1.84).p, [5.83, 4.91, 5.87], {}, 8);
      m.stud("nickel", plate(u, 0.74, 5.27).p, [3.47, 3.66, 3.41], {}, 7);
    }
    m.detail = false;
    if (i === 0) {
      // Paired service chevrons repeat the enamel of the shoulder.
      for (const d of [0.31, 0.382, 0.454]) {
        m.patch(
          "piping",
          4,
          6,
          (u, t) => plate(d + 0.038 * u + 0.084 * t, 0.26 + 0.43 * t, 2.12),
          false,
          side < 0,
        );
      }
    }
  }
}

function servo(m: Sculpt, side: Side) {
  m.part = "servo";
  m.joint = side > 0 ? "shinR" : "shinL";
  const shin = (u: number, t: number, lift = 0): Vertex => {
    const a = lerp(-1.44, 1.44, u);
    const z = lerp(458 - 24 * Math.cos(a), 196 - 44 * Math.cos(a), t);
    const l = 14 + 21 * bell(a, 0.24) + 7 * bell(t - 0.19, 0.124) - 6 * bell(t - 0.98, 0.09) + lift;
    return { ...lowerLeg(side, a, z, l), uv: [138 + 208 * u, 66 + 288 * t], joint: m.joint };
  };
  m.patch("guard", 23, 19, shin, false, side < 0);
  for (const x of [0.03, 0.5, 0.97])
    m.tube(x === 0.5 ? "nickel" : "frame", 7, 23, (t) => shin(x, t, 3).p, x === 0.5 ? 2.41 : 5.2);
  for (const t of [0.19, 0.96]) m.tube("frame", 7, 27, (u) => shin(u, t, 2).p, 4.44);
  for (const z of [365, 237])
    m.ring("frame", 28, 5, (a, t) => lowerLeg(side, a, z - 24 * t, 10), side < 0);
  m.joint = side > 0 ? "foreR" : "foreL";
  const point = armSpace(bind[m.joint], side, 0.44);
  const vambrace = (u: number, t: number, extra = 0): Vertex => {
    const a = lerp(-0.82, 3.71, u);
    const d = lerp(39 + 19 * Math.cos(a), 206 - 12 * Math.cos(a), t);
    const r = 76 - 25 * t + 9 * bell(t - 0.44, 0.32) + extra;
    return {
      p: point(Math.sin(a) * r, d, Math.cos(a) * r * 1.03),
      uv: [147 + 198 * u, 146 + 181 * t],
    };
  };
  m.patch("guard", 26, 14, vambrace, false, side < 0);
  for (const t of [0.085, 0.91]) m.tube("frame", 7, 27, (u) => vambrace(u, t).p, 5.1);
  m.tube("signal", 6, 14, (t) => vambrace(0.469, 0.16 + t * 0.67, 1.31).p, 1.97);
}
export function guards(m: Sculpt) {
  m.cast = true;
  for (const rider of [true, false]) {
    m.part = rider ? "pad-welt" : "pad-strap";
    for (const side of [-1, 1] as const) softShoulder(m, side, rider);
  }
  for (const pad of Object.keys(pads) as Pad[]) {
    m.part = "pad-" + pad;
    for (const side of [-1, 1] as const) shoulder(m, side, pad);
  }
  for (const side of [-1, 1] as const) patella(m, side);
  for (const side of [-1, 1] as const) servo(m, side);
  for (const side of [-1, 1] as const) tasset(m, side);
}
