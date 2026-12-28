/** The vest and its hard parts are built in the same space as the shirts.
 * Source measurements across both halves leave a safe gutter for mipmaps. */
import { webbing } from "./webbing";
import type { V } from "@/features/play/people/frames";
import { bell, clamp, lerp, section, smooth, spow, TAU, type Sculpt, type Vertex } from "./mesh";
import { hinge } from "./jackets";
import { clasp, pipe } from "./seams";
import { guards } from "./guards";

const fit = {
  vector: [477, 1332, 303, 331, 284, 12],
  aegis: [449, 1328, 309, 322, 268, 26],
  bunker: [483, 1290, 296, 313, 278, 21],
  kevlar: [477, 1332, 282, 323, 282, 5],
} as const;
type Pattern = keyof typeof fit;
const ridges = [
  // Drop, width, front, back
  [-35, 73, 52, 88],
  [-19, 98, 66, 95],
  [-6, 149, 86, 105],
  [17, 197, 104, 114],
  [42, 212, 121, 124],
  [91, 198, 131, 127],
  [132, 188, 138, 132],
  [192, 178, 131, 126],
  [238, 168, 116, 117],
  [308, 159, 112, 116],
  [366, 161, 111, 114],
  [398, 164, 118, 119],
  [458, 175, 128, 126],
  [489, 182, 136, 138],
  [497, 179, 135, 134],
];
function shell(m: Sculpt, model: Pattern) {
  const [front, back, top, mid, foot, ease] = fit[model];
  const hard = model === "aegis",
    flak = model === "bunker",
    soft = model === "kevlar";
  const drop = soft ? 481 : 491;
  const profile = (angle: number, d: number, lift = 0): Vertex => {
    const s = Math.sin(angle),
      c = Math.cos(angle);
    const flat = Math.abs(c);
    const pad = bell(d - 55, 87);
    const shoulder = smooth(-35, 28, d);
    const belt = bell(d - drop + 33, 24);
    const side = section(ridges, d, 1) + shoulder * (ease * 0.713 + 6.33 * belt);
    const along = spow(s, 0.83);
    const x = side * along;
    const chest = bell(d - 148, 85);
    const tummy = bell(d - 367, 104);
    const rise = flat * shoulder * ease;
    let adjust = 4 * pad + 4 * belt;
    if (c >= 0) {
      if (hard) {
        // Facets meet at the sternum and each abdominal row steps under
        // the one above, retaining its hard lower line as the torso turns.
        const edge = d - 162 + Math.abs(x) * 0.34;
        adjust += chest * (10 - 12 * bell(x, 17)) + 13 * bell(edge, 37);
        adjust += tummy * (1 - Math.cos((d + Math.abs(x) * 0.17) * 0.157)) * 3.28;
      } else if (flak) {
        const pouch = smooth(239, 272, d) * smooth(476, 435, d);
        adjust += pouch * (26 + 6 * Math.cos(x * 0.068)) * bell(x, 168);
        adjust += 23 * bell(x + 89, 25) * bell(d - 147, 58);
      } else if (soft) {
        adjust += 1.7 * Math.sin(d * 0.261);
      } else adjust += 10 * bell(d - 198 + Math.abs(x) * 0.52, 39);
    } else if (hard) {
      adjust += 14 * bell(x, 29) + 8 * bell(Math.abs(x) - 93, 27) * chest;
    } else adjust += 9 * bell(d - 57, 14);
    const y =
      -9 +
      spow(c, soft ? 0.795 : 0.647) * (section(ridges, d, c >= 0 ? 2 : 3) + adjust + rise + lift);
    const level = 1503 - d;
    const v = lerp(flak ? 132 : hard ? 74 : 104, 852, clamp((d - 2) / drop));
    const down = smooth(-28, 39, d);
    const width = lerp(
      98,
      section(
        [
          [0, top],
          [144, mid],
          [361, foot],
          [drop, foot + 6],
        ],
        d,
        1,
      ),
      down,
    );
    const across = s * width;
    return {
      p: [x + s * lift, y, level],
      joint: hinge(level),
      uv: [front - across, v, back + across, v - (flak ? 16 : 0), smooth(0.16, -0.16, c)],
      occlusion:
        1 - 0.19 * (1 - down) - 0.19 * smooth(0.74, 1, Math.abs(s)) - 0.122 * bell(d - 224, 8),
    };
  };
  m.part = "shell-" + model;
  m.joint = "chest";
  m.ring("vest", 64, 58, (a, t) => profile(a, lerp(-35, drop, t)));
  // Fitted neck seal and edge protection for the collar bones.
  const neck = (a: number, t: number, extra = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const frontDip = smooth(0.21, 1, c);
    const r =
      (flak ? 103 : hard ? 97 : 92) +
      extra +
      5.8 * bell(t - 0.112, 0.08) +
      3.9 * bell(t - 0.95, 0.11);
    const level = lerp((flak ? 1594 : 1573) - frontDip * (flak ? 47 : 33), 1483 - 24 * c * c, t);
    const v = lerp(flak ? 38 : 16, flak ? 194 : 115, t);
    return {
      p: [r * s, (r * 0.93 + 3) * c - 17, level],
      uv: [front - 127 * s, v, back + 129 * s, v, smooth(0.14, -0.14, c)],
      occlusion: 0.94 - 0.15 * frontDip * (1 - t),
    };
  };
  m.ring("guard", 49, 15, neck);
  m.ring(
    "rubber",
    44,
    5,
    (a, t) => {
      const p = neck(a, 0).p;
      return { p: [p[0] * (1 - 0.55 * t), p[1] * (1 - 0.55 * t), p[2] - 22 * t] };
    },
    true,
  );
  m.tube("frame", 7, 53, (t) => neck(t * TAU, 0.03, 1).p, 2.5);
  if (hard || flak) {
    for (const sign of [1, -1]) {
      m.tube("frame", 8, 14, (t) => neck(sign * (0.44 + 0.49 * t), 0.15, 4).p, 5.1);
      m.tube("signal", 6, 14, (t) => neck(sign * (0.48 + 0.368 * t), 0.15, 8).p, 1.81);
    }
  }
  m.ring("rubber", 53, 5, (a, t) => {
    const v = profile(a, drop);
    return {
      p: [v.p[0] * (1 - 0.33 * t), v.p[1] * (1 - 0.33 * t), v.p[2] + t * 28],
      joint: v.joint,
    };
  });
  // Edge of the cummerbund, reinforced dark webbing and side release tabs.
  m.tube(
    "ink",
    6,
    60,
    (t) => profile(t * TAU, drop - 1, 2.17).p,
    3,
    () => ({ joint: hinge(1503 - drop) }),
  );
  for (const side of [-1, 1]) {
    for (const d of soft ? [255, 297, 339, 381] : [295, 356]) {
      m.patch(
        "frame",
        15,
        6,
        (u, t) => {
          const a = side * lerp(0.93, 2.23, u);
          const v = profile(a, d + t * 21, 3 + 2.43 * Math.sin(t * Math.PI));
          return { p: v.p, joint: v.joint };
        },
        false,
        side < 0,
      );
      m.stud(
        "nickel",
        profile(side * 1.25, d + 12, 8).p,
        [5, 4, 8],
        { joint: hinge(1503 - d - 12) },
        7,
      );
    }
  }
  if (soft) {
    // Horizontal webbing follows the torso and cinches down at each
    // vertical bar tack. Leave the chest, insignia and buckles exposed.
    for (let i = 0; i < 3; i++) {
      const d = 233 + i * 53;
      const end = 0.94 + 0.055 * i;
      function row(u: number, t: number, offset = 0): Vertex {
        const trap = 34 * Math.abs(u - 0.5) ** 2;
        const lift =
          2.9 + Math.sin(Math.PI * t) * 1.74 - 4.5 * (1 - smooth(0, 0.07, Math.min(u, 1 - u)));
        const depth = lift + 2.75 * Math.sin(u * 7 * Math.PI) ** 2;
        const v = profile(lerp(-end, end, u), d + trap + 24 * t, depth + offset);
        return { ...v, uv: [t * 65, 682 * u], occlusion: 0.76 + 0.18 * t };
      }
      m.patch("webbing", 56, 7, row);
      for (let k = 1; k < 7; k++) {
        const at = (t: number, h = 0) => row(k / 7, t, h);
        m.tube(
          "ink",
          5,
          5,
          (t) => at(t).p,
          1.88,
          (t) => ({ joint: at(t).joint! }),
        );
        m.tube(
          "webbing",
          5,
          5,
          (t) => at(t, 1.96).p,
          0.98,
          (t) => ({ uv: [9, 45 * t], joint: at(t).joint! }),
        );
      }
      for (const x of [0.082, 0.918]) {
        const v = row(x, 0.5, 0.24);
        m.stud("rubber", v.p, [6.9, 4, 7.1], { joint: v.joint }, 9);
        m.stud(
          i === 0 ? "piping" : "nickel",
          row(x, 0.5, 3.93).p,
          [3.3, 2.4, 3.25],
          { joint: v.joint },
          8,
        );
      }
    }
    // The left retention tab threads under the two lower rows.
    const tab = (u: number, t: number): Vertex => {
      const r = profile(-0.63 + 0.093 * u, 268 + 106 * t, 4.5 + 2.8 * Math.sin(Math.PI * t));
      return { ...r, uv: [65 * u, t * 216] };
    };
    m.patch("webbing", 6, 14, tab);
    m.tube(
      "piping",
      6,
      8,
      (u) => tab(u, 0.416).p,
      1.84,
      (u) => ({ joint: tab(u, 0.416).joint! }),
    );
  } else if (hard) {
    m.tube("frame", 9, 18, (t) => profile(0, 111 + 66 * t, 5).p, 7.8);
    m.tube("signal", 7, 18, (t) => profile(0, 118 + 52 * t, 10.83).p, 3.27);
    m.detail = true;
    for (const side of [-1, 1])
      for (const [a, d] of [
        [0.75, 56],
        [0.7, 148],
        [0.41, 239],
        [0.93, 375],
      ] as const) {
        const v = profile(side * a, d, 3);
        m.stud("nickel", v.p, [4.3, 3.2, 4.3], { joint: v.joint }, 8);
      }
    m.detail = false;
  }
  // Low straps on the soft vest, a pressed catch on each of the rigid
  // shells. Leave the sternum, shoulder badge and diagonal sling free.
  const previous = m.cast;
  m.cast = false;
  for (const s of [-1, 1] as const) {
    const high = hard ? 52 : flak ? 82 : soft ? 104 : 67;
    const start = flak ? 0.56 : 0.49;
    const tape = (u: number, t: number, h: number) => {
      const a = s * (start + 0.24 * u + 0.21 * (1 - t));
      const d = lerp(1, high + 77, t) - u * (soft ? 6 : 15);
      const r = profile(a, d, 5 + h + 2.7 * Math.sin(Math.PI * u));
      return { ...r, uv: [u * 65, t * 278] as const };
    };
    m.patch("webbing", 9, 19, (u, t) => tape(u, t, 1), false, s < 0);
    pipe(m, (t) => tape(0.02, t, 1.9), "rubber", 2.73, 13);
    pipe(m, (t) => tape(0.98, t, 1.9), "rubber", 2.73, 13);
    const seat = (u: number, t: number, h: number) =>
      tape(lerp(-0.13, 1.13, u), 0.37 + 0.25 * t, h + 3.1);
    clasp(m, seat, s < 0, "frame", soft ? "nickel" : s < 0 ? "signal" : "piping");
    if (!soft) {
      // A highlight broken by two gaps, visible over the top of cover.
      for (const f of [0.05, 0.7, 0.84])
        pipe(m, (t) => tape(0.49, f + 0.076 * t, 3.7), "piping", 2.72, 6);
      const edge = (t: number, h: number) =>
        profile(
          s * (0.316 + 0.65 * t),
          (hard ? 215 : flak ? 266 : 244) - 73 * t + 18 * Math.sin(t * 3),
          h + 6,
        );
      pipe(m, (t) => edge(t, 1), "frame", 5.21, 19);
      pipe(m, (t) => edge(t, 5.39), "piping", 2.79, 19);
      pipe(m, (t) => edge(0.041 + 0.27 * t, 7.85), "signal", 1.92, 10);
    }
    // The segmented seam stops before the back-mounted spine or bag.
    const rear = (t: number, h: number) =>
      profile(s * (2.023 + t * 0.743), lerp(61, 183, t) - 27 * Math.sin(3 * t), h + 4);
    pipe(m, (t) => rear(t, 1), "frame", 5.54, 17);
    pipe(m, (t) => rear(t, 5), soft ? "nickel" : "piping", 2.81, 17);
    m.detail = true;
    for (const k of [0, 1, 2]) {
      pipe(m, (t) => tape(t, 0.227 + 0.041 * k, 2.4), "nickel", 1.64, 7);
      pipe(
        m,
        (t) => rear(0.676 + 0.111 * k + 0.05 * t, 6.18),
        k === 0 ? "nickel" : "signal",
        2.1,
        5,
      );
    }
    m.detail = false;
  }
  m.cast = previous;
  if (model === "vector") {
    // Additional chest rails on the medium jack only.
    m.part = "carrier";
    for (const sign of [-1, 1]) {
      const line = (t: number, x: number) => {
        const a = 0.12 + 0.73 * t;
        return profile(sign * a, 218 - 74 * t, 8 + x);
      };
      m.tube(
        "frame",
        10,
        25,
        (t) => line(t, 0).p,
        13,
        (t) => ({ joint: line(t, 0).joint }),
      );
      m.tube(
        "piping",
        8,
        24,
        (t) => line(t, 10).p,
        5,
        (t) => ({ joint: line(t, 0).joint }),
      );
      for (const t of [0.12, 0.31, 0.49, 0.67, 0.85])
        m.stud("nickel", line(t, 14).p, [4.1, 3.21, 4.2], { joint: line(t, 0).joint }, 7);
    }
  }
  webbing(m, model, profile);
}
function reinforcement(m: Sculpt) {
  m.joint = "chest";
  m.part = "shell-bodyweight";
  // External vertebrae and data jacks run with the wearer’s spine.
  for (let i = 0; i < 9; i++) {
    const d = 53 + i * 42,
      z = 1503 - d;
    const p: V = [0, -section(ridges, d, 3) - 9, z];
    m.stud("frame", p, [26, 16, 20], { joint: hinge(z) }, 9);
    m.stud("nickel", [0, p[1] - 11, z], [18, 8, 12], { joint: hinge(z) }, 8);
    m.stud("signal", [0, p[1] - 18, z], [4.11, 3.22, 9], { joint: hinge(z) }, 7);
  }
  m.part = "shell-leathers";
  // Protective stitching and zipper teeth at the throat.
  for (const side of [-1, 1]) {
    const zip = (t: number): V => [
      side * (83 + 22 * Math.sin(t * Math.PI)),
      96 - 25 * t,
      1409 + 92 * t,
    ];
    m.tube("frame", 7, 14, zip, 6);
    for (let i = 0; i < 5; i++) m.stud("piping", zip(0.07 + i * 0.19), [6.8, 7.31, 4.5], {}, 7);
  }
}
export function protection(m: Sculpt) {
  m.cast = true;
  m.detail = false;
  for (const name of Object.keys(fit) as Pattern[]) shell(m, name);
  reinforcement(m);
  guards(m);
}
