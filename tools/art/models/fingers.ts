import type { Bone } from "@/features/play/people/bones";
import { add, sub, mul, unit, cross, mix, dot, type V } from "@/features/play/people/frames";
import { type Vertex, type Tex, Sculpt, lerp, smooth, spow, clamp, bell, section } from "./mesh";
import { knuckleBands } from "@/features/likeness/models/digits";

type Point = (x: number, y: number, z: number) => V;

// Integral of the joint's smoothstep. A point beyond the knuckle travels
// the full distance of that link. Inside the knuckle, share the bend over
// several rings to keep the outside rounded and the inside folded.
function afterJoint(t: number, [from, to]: readonly [number, number]) {
  const x = clamp((t - from) / (to - from));
  return Math.max(0, t - to) + (to - from) * x ** 3 * (1 - 0.5 * x);
}

export function fingers(
  m: Sculpt,
  side: 1 | -1,
  hand: Bone,
  p: Point,
  down: V,
  metal: boolean,
  gloves = false,
) {
  m.joint = hand;
  const matte = metal ? "frame" : "skin";
  const layer = metal ? "alloy" : gloves ? "glove" : "skin";
  const palm = [
    // mm, width, depth, UV row and the two sides of the hand.
    [-31, 0.58, 0.74, 438, 175, 22, 577, 25, 960, 22, 1331, 24],
    [-24, 16, 22, 451, 176, 42, 577, 44, 960, 42, 1331, 44],
    [-16, 22, 28, 466, 177, 56, 577, 60, 961, 55, 1331, 54],
    [1, 26.6, 32, 493, 178, 60, 575, 61, 957, 57, 1331, 51],
    [22, 26, 38, 545, 181, 63, 576, 68, 958, 56, 1333, 58],
    [42, 24, 44, 598, 188, 86, 568, 91, 957, 72, 1332, 75],
    [61, 21, 43, 651, 180, 84, 562, 80, 959, 81, 1331, 80],
    [78, 19, 41, 691, 180, 82, 568, 82, 963, 82, 1332, 81],
    [87, 14, 38, 709, 179, 82, 567, 82, 965, 81, 1334, 81],
    [92, 2, 30, 716, 181, 78, 565, 77, 963, 75, 1333, 76],
  ];
  const skin = !metal && !gloves;
  // The palm ends on a loop just behind the knuckles. Divide each
  // side into four finger widths and a half width at either end. The
  // shorter sides of two neighbouring finger loops touch each other.
  // Keep these counts integral after the room mesh reduction.
  const digitSides = m.room ? 20 : 16; // 8 or 16
  const knuckle = [
    [0, 0, 42.7],
    [0.1, 14.4, 38.7],
    [0.2, 18.7, 30.9],
    [0.3, 19.9, 20.6],
    [0.4, 21.7, 10.3],
    [0.5, 20.7, 0],
  ];
  const sectionAt = (a: number, y: number): V => {
    const c = spow(Math.cos(a), 0.72),
      s = spow(Math.sin(a), 0.81);
    const z = c * section(palm, y, 2);
    const dorsal = smooth(0.23, 0.92, s);
    const tendonZ = z / (0.68 + 0.32 * smooth(-8, 52, y));
    const tendons = (1.19 + 1.63 * Math.cos((tendonZ - 9.7) * 0.305)) * bell(y - 41, 29);
    const heel = bell(z - 16, 15) * bell(y - 27, 18);
    const valley = bell(z + 2, 12) * bell(y - 47, 16);
    const x =
      s * (section(palm, y, 1) - (skin ? 2.1 : 0.1)) +
      dorsal * tendons -
      smooth(-0.24, -0.82, s) * (6.3 * heel - 4.8 * valley);
    if (!skin) return [x, y, z];
    const k = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI;
    const w = Math.min(k, 1 - k);
    const f = smooth(34, 63, y);
    const across = section(knuckle, w, 2) * (k > 0.5 ? -1 : 1);
    const thick =
      0.87 * section(knuckle, w, 1) * Math.sign(s) +
      dorsal * 1.21 * Math.cos((across - 10.3) * 0.305);
    return [lerp(x, thick, f), y, lerp(z, across, f)];
  };
  // Smooth the saddle between the thumb and first metacarpal. The two
  // surfaces share the same field here, before the thumb lifts away.
  const saddle = (point: V, n: V, amount: number) => {
    const [x, y, z] = point;
    const w = amount * bell(y - 42, 24) * smooth(16, 32, z) * smooth(16, 6, x);
    const here = sub(point, [-13, 47, 36]);
    const slope = unit([-0.44, 0.77, 0.53]);
    const radial = sub(here, mul(slope, dot(here, slope)));
    const around = unit([x * 0.082, -0.16, z * 0.029]);
    const together = unit(mix(around, unit(radial), smooth(30, 54, z - 0.22 * x)));
    return unit(mix(n, unit(sub(p(...together), p(0, 0, 0))), w));
  };
  const palmPoint = (a: number, y: number): Vertex => {
    const [x, , z] = sectionAt(a, y);
    const c = z / section(palm, y, 2);
    const s = spow(Math.sin(a), 0.81);
    const col = metal ? 8 : 4;
    const row = section(palm, y, 3);
    const outer = section(palm, y, col) + section(palm, y, col + 1) * c * side;
    const inside = section(palm, y, col + 2) - section(palm, y, col + 3) * c * side;
    const point: Vertex = {
      p: p(x, y, z),
      joint: [side > 0 ? "foreR" : "foreL", hand, smooth(-37, 9, y)],
      uv: [outer, row, inside, row + (17 * (y + 31)) / 123, smooth(0.39, -0.28, s)],
      occlusion:
        0.99 -
        0.24 * smooth(-0.25, -0.87, s) -
        0.27 * bell(y + 3, 10) -
        0.08 * bell(z - 17, 13) * bell(y - 34, 12),
    };
    if (skin && y === 63) {
      const tangent = sub(p(...sectionAt(a + 0.001, y)), p(...sectionAt(a - 0.001, y)));
      point.normal = mul(unit(cross(tangent, down)), side);
    }
    if (skin && z > 16 && y > 0 && y < 63) {
      const tangent = sub(p(...sectionAt(a + 0.001, y)), p(...sectionAt(a - 0.001, y)));
      const along = sub(p(...sectionAt(a, y + 0.01)), p(...sectionAt(a, y - 0.01)));
      point.normal = saddle(
        [x, y, z],
        mul(unit(cross(tangent, along)), side),
        0.88 * smooth(62, 53, y),
      );
    }
    return point;
  };
  m.ring(
    layer,
    skin ? digitSides * 2.5 : 26,
    skin ? 21 : 18,
    (a, t) => palmPoint(a, lerp(-31, skin ? 63 : 92, t)),
    side < 0,
  );
  // Unroll half a loop onto the back of the hand, the opposite half
  // onto the palm. The outer two fingers turn around its curved edges.
  const root = (index: number, a: number) => {
    const sector = (4 * Math.abs(a)) / Math.PI;
    const across = clamp(sector, index ? 1 : 0, index < 3 ? 3 : 4);
    const angle = ((a < 0 ? -1 : 1) * (2 * index + across) * Math.PI) / 10;
    const [x, , z] = sectionAt(angle, 63);
    const web = 1 - Math.abs(across - sector);
    return { angle, web, x: x * web, z };
  };
  if (gloves || metal) {
    for (const d of [-30, -10, 10, 30]) {
      const h = 22.7 - 0.005 * d * d;
      m.ring(
        "rubber",
        12,
        5,
        (a, t) => ({
          p: p(
            h - 12 * bell(t, 0.126) - 16 * bell(t - 1, 0.134) + 8 * Math.sin(a),
            49 + 31 * t,
            d + Math.cos(a) * 10,
          ),
        }),
        side < 0,
      );
      if (!m.room) {
        m.patch(
          "brushed",
          8,
          6,
          (u, t) => {
            const x = 2 * u - 1;
            return {
              p: p(
                h + 6.7 + 3 * Math.sin(Math.PI * t) - 2 * x * x,
                54 + 20 * t,
                d + x * (7 + 1.5 * Math.sin(Math.PI * t)),
              ),
              uv: [740 + 36 * u, 336 + 25 * t, 0, 0, (metal ? 0.581 : 0.17) + 0.15 * x * x],
            };
          },
          false,
          side > 0,
        );
        m.tube(metal ? "glow" : "rubber", 5, 4, (t) => p(h + 9.72, 66, d + (t - 0.5) * 8), 1.07);
        m.tube("frame", 5, 6, (t) => p(h + 1.74, 22 + 29 * t, d * (0.81 + 0.17 * t)), 2.03);
      }
    }
  }
  if (gloves) {
    m.ring(
      "rubber",
      21,
      5,
      (a, t) => ({ p: p(32 * Math.sin(a), -12 + t * 27, 37.5 * Math.cos(a)) }),
      side < 0,
    );
    m.tube("trim", 5, 5, (t) => p(31, 4, -14 + 28 * t), 2.46);
  }
  // Oppose the thumb across the index finger when bare-knuckle fighting.
  // Turn each circumference as well as its centre, to keep a round pad.
  const thumb = (t: number, curled = false): V => {
    if (!curled) {
      const path = [
        [0, -3, 19, 10],
        [0.23, -8, 35, 24],
        [0.44, -16, 54, 40],
        [0.62, -21, 73, 49],
        [0.77, -24, 87, 53],
        [1, -22, 110, 53],
      ];
      return [section(path, t, 1), section(path, t, 2), section(path, t, 3)];
    }
    const path = [
      [0, -4, 16, 14],
      [0.22, -15, 33, 32],
      [0.42, -30, 51, 43],
      [0.59, -43, 66, 45],
      [0.76, -52, 79, 34],
      [1, -53, 88, 12],
    ];
    return [section(path, t, 1), section(path, t, 2), section(path, t, 3)];
  };
  const pad = (t: number, a: number, curled: boolean, lift = 0): V => {
    const dir = unit(
      sub(thumb(Math.min(1, t + 0.001), curled), thumb(Math.max(0, t - 0.001), curled)),
    );
    const x = unit(cross(dir, [0, 0, 1])),
      z = cross(x, dir);
    const tip = Math.sqrt(1 - 0.9999 * clamp((t - 0.9) / 0.1) ** 2);
    const base =
      20.1 -
      11 * smooth(0.26, 0.91, t) +
      1.26 * bell(t - 0.703, 0.065) +
      0.64 * bell(t - 0.878, 0.068) -
      0.72 * bell(t - 0.603, 0.069);
    const r = (base + (skin ? 0 : 1)) * tip + lift;
    return add(
      thumb(t, curled),
      add(mul(x, spow(Math.sin(a), 0.87) * r), mul(z, spow(Math.cos(a), 0.86) * r * 0.944)),
    );
  };
  // The source nail lies on the end of the flattened hand map. A
  // round finger tapers there, smearing that little highlight across
  // the pad. Wrap it on the back of the last phalanx instead.
  const bare = skin && !m.room;
  const nail = (axis: number, surface: (t: number, a: number, lift: number) => Vertex) => {
    if (!bare) return;
    m.patch(
      "nail",
      9,
      7,
      (u, v) => {
        const x = 2 * u - 1;
        const t = lerp(0.776 + 0.041 * x * x, 0.945 - 0.021 * x ** 4, v);
        const a = axis + 0.631 * x * (0.84 + 0.14 * Math.sin(v * Math.PI));
        const lift = 0.394 + 0.331 * (1 - x * x) + 0.16 * v;
        return { ...surface(t, a, lift), uv: [100 * u, 100 * v, 248 + x * 8, 907 + 14 * v, 0] };
      },
      false,
      side < 0,
    );
  };
  const thumbPoint = (t: number, a: number, lift = 0): Vertex => {
    const padAt = (dt: number, da: number) => p(...pad(t + dt, a + da, false, lift));
    const start = padAt(0, 0);
    const frame: Vertex = {
      p: start,
      flex: [11, ...sub(p(...pad(t, a, true, lift)), start)],
      curl: [t * 40, 0],
    };
    if (skin && t > 0.05 && t < 0.61) {
      const radial = sub(padAt(0, 0.005), padAt(0, -0.005));
      const along = sub(padAt(0.005, 0), padAt(-0.005, 0));
      frame.normal = saddle(
        pad(t, a, false, lift),
        mul(unit(cross(radial, along)), side),
        smooth(0.61, 0.37, t),
      );
    }
    return frame;
  };
  nail(0.64, thumbPoint);
  m.ring(
    layer,
    skin ? 16 : 13,
    skin ? 29 : 19,
    (a, t) => {
      return {
        ...thumbPoint(t, a),
        uv: metal
          ? [881 - 81 * t + Math.cos(a) * 9, 579 + t * 180]
          : [246 + (bare ? 63 : 72) * t + Math.cos(a) * 6, 579 + t * (bare ? 151 : 187)],
        occlusion:
          0.95 -
          (metal || gloves ? 0.21 : 0.046) * bell(t - 0.44, 0.048) -
          0.114 * bell(t - 0.28, 0.118),
      };
    },
    side < 0,
  );
  if (metal) {
    for (const [t, r, material] of [
      [0.39, 15.6, "frame"],
      [0.74, 12.6, "rubber"],
    ] as const) {
      const pos = p(...thumb(t));
      m.stud(material, pos, [r, r, r], {
        flex: [11, ...sub(p(...thumb(t, true)), pos)],
        curl: [t * 40, 0],
      });
    }
    m.tube("glow", 7, 4, (t) => p(27.2, 28 + t * 18, 0), 1.28);
  }
  for (let i = 0; i < 4; i++) {
    const shift = (1.5 - i) * 20.6;
    const digit = (
      metal
        ? [
            [896, 879, 1298, 938],
            [944, 939, 1347, 964],
            [993, 991, 1401, 941],
            [1035, 1037, 1249, 884],
          ]
        : [
            [244, 250, 492, 930],
            [196, 199, 552, 959],
            [149, 147, 604, 936],
            [108, 100, 653, 874],
          ]
    )[i]!;
    // The index and middle lead the hand. Each successive knuckle is
    // set a little lower towards the heel, especially on the little finger.
    const length = [102, 107, 100, 87][i]!;
    const scale = [1, 1.028, 0.94, 0.82][i]!;
    const knuckle = [2.9, 4.1, 2.7, 0.3][i]!;
    const fingerPoint = (t: number, a: number, lift = 0): Vertex => {
      const s = Math.sin(a),
        c = Math.cos(a);
      const hinge = bell(t - 0.193, 0.09),
        pip = bell(t - 0.542, 0.05),
        dip = bell(t - 0.774, 0.043);
      const crease =
        0.76 * bell(t - 0.49, 0.033) +
        0.46 * bell(t - 0.614, 0.032) +
        0.57 * bell(t - 0.734, 0.024);
      const tip = Math.sqrt(1 - 0.9999 * clamp((t - 0.918) / 0.082) ** 2);
      const callus =
        0.93 * bell(t - 0.354, 0.099) +
        0.57 * bell(t - 0.671, 0.061) +
        0.96 * bell(t - 0.886, 0.063);
      const joint = 1.6 * hinge + 1.08 * pip + 0.51 * dip;
      const radius = scale * (10.8 - 2.51 * t + joint - 0.51 * crease) + (skin ? 0 : 0.92);
      const pad =
        radius + (skin ? 2.49 * hinge + smooth(0, -1, s) * (callus - crease) : 0.85 * hinge);
      const across = spow(c, metal ? 0.63 : 0.86) * (radius + lift) * tip;
      const high = spow(s, metal ? 0.65 : 0.864) * (pad + lift) * tip;
      const z = shift * (1 - 0.025 * t);
      const x = knuckle * smooth(0, 0.21, t) - 1.27 * smooth(0.45, 1, t);
      const web = skin ? smooth(0.032, 0.303, t) : 1;
      const base = root(i, a);
      const center = lerp(base.x, x + high, web);
      const width = lerp(base.z, z + across, web);
      const at = (k: number) => length * afterJoint(t, knuckleBands[k]!);
      const first = at(0),
        second = at(1),
        third = at(2);
      const spread = [5, 0.56, -1.53, -5.05][i]! * smooth(0.151, 0.856, t);
      return {
        p: p(center, 63 + t * length, width),
        joint: [hand, hand, t],
        flex: [(side > 0 ? 0 : 4) + i, first - second, second - third, third],
        curl: [high * smooth(0.018, 0.186, t), spread],
      };
    };
    nail(Math.PI * 0.5, fingerPoint);
    const segment = (metalBand: boolean, from: number, to: number, n: number) => {
      m.ring(
        metalBand ? matte : layer,
        skin ? digitSides : 10,
        n,
        (a, u) => {
          const t = lerp(from, to, u);
          const row = lerp(metal ? 667 : 635, digit[3]! - (bare ? 32 : 0), t);
          const spread =
            (i === 3 ? 10.4 : 13.3) * Math.cos(a) * (1 - 0.75 * smooth(0.92, 1, t)) * side;
          const texture: Tex = [
            lerp(digit[0]!, digit[1]!, t) + spread,
            row,
            digit[2]! - spread,
            lerp(706, digit[3]!, t),
            smooth(0.38, -0.38, Math.sin(a)),
          ];
          const point = fingerPoint(t, a);
          point.uv = texture;
          point.occlusion =
            1 -
            0.12 * bell(t - 0.512, 0.031) -
            0.085 * bell(t - 0.764, 0.026) -
            (skin ? 0.051 : 0.104) * bell(t - 0.288, 0.071) -
            (skin ? 0.203 : 0.264) * smooth(0.64, 0.994, Math.abs(Math.cos(a))) -
            0.088 * smooth(0, -1, Math.sin(a));
          if (skin && t < 0.32) {
            const join = root(i, a);
            const palm = palmPoint(join.angle, 63);
            const f = smooth(0, 0.32, t);
            if (t === 0 && join.web > 0.99 && palm.normal) point.normal = palm.normal;
            const channel = (k: number) => lerp(palm.uv![k]!, texture[k]!, f);
            point.uv = [channel(0), channel(1), channel(2), channel(3), channel(4)];
            point.occlusion = lerp(palm.occlusion! * (0.55 + 0.45 * join.web), point.occlusion, f);
          }
          return point;
        },
        side < 0,
      );
    };
    if (metal) {
      segment(true, 0, 0.238, 4);
      segment(false, 0.238, 0.491, 4);
      segment(true, 0.491, 0.593, 3);
      segment(false, 0.593, 0.74, 3);
      segment(true, 0.74, 0.8, 2);
      segment(false, 0.8, 1, 4);
    } else segment(false, 0, 1, skin ? 30 : 23);
    // Low profile articulated pads, carried by the exact same joint
    // lengths as the underlying finger so they cannot slide on a fist.
    if (!m.room && !skin) {
      for (const [at, length] of [
        [0.359, 0.166],
        [0.672, 0.105],
      ] as const)
        m.patch(
          metal ? "frame" : "rubber",
          7,
          4,
          (u, v) => {
            const a = Math.PI * 0.5 + (u - 0.5) * 1.83;
            const t = at + (v - 0.5) * length;
            return fingerPoint(t, a, 1.5 + 0.7 * Math.sin(v * Math.PI));
          },
          false,
          side < 0,
        );
      if (metal)
        m.patch(
          "brushed",
          7,
          4,
          (u, v) => ({
            ...fingerPoint(0.333 + v * 0.048, Math.PI * 0.5 + (u - 0.5) * 1.01, 2.74),
            uv: [703 + u * 41, 335 + v * 15, 0, 0, 0.48],
          }),
          false,
          side < 0,
        );
    }
  }
}
