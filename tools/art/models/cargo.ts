import { REST, bonesOf, type Bone } from "@/features/play/people/bones";
import { skeleton } from "@/features/play/people/skeleton";
import { add, mul, type V } from "@/features/play/people/frames";
import {
  Sculpt,
  section,
  lerp,
  clamp,
  smooth,
  spow,
  TAU,
  bell,
  type Joint,
  type Vertex,
} from "./mesh";

type Side = 1 | -1;
const bind = bonesOf(skeleton(REST, { woman: false, build: 1 }));
// Row on the clothing plate, distance from the centre, fore/aft, two
// garment radii, thigh centre and half-width on the front view.
const cut = [
  [428, 80, -3, 80, 111, 44, 43],
  [450, 84, -2, 84, 119, 46, 44],
  [476, 91, -5, 91, 130, 49, 48],
  [501, 96, 0, 96, 136, 51, 51],
  [525, 99, 4, 99, 134, 54, 54],
  [550, 103, 13, 103, 127, 55, 55],
  [562, 106, 17, 106, 121, 56, 55],
  [587, 112, 24, 99, 114, 61, 53],
  [612, 117, 35, 93, 105, 66, 50],
  [648, 126, 50, 90, 97, 75, 48],
  [671, 132, 57, 84, 94, 78, 45],
  [697, 138, 68, 80, 90, 85, 41],
  [716, 143, 75, 79, 82, 89, 39],
  [732, 144, 78, 80, 82, 92, 40],
  [749, 147, 70, 82, 86, 95, 42],
  [774, 149, 62, 84, 86, 97, 43],
  [801, 153, 54, 78, 81, 101, 40],
  [824, 156, 47, 80, 81, 103, 40],
  [839, 158, 41, 73, 74, 105, 36],
  [850, 159, 38, 64, 62, 107, 32],
  [855, 159, 36, 49, 53, 108, 28],
  [867, 160, 32, 46, 46, 108, 26],
];
// Stay on cloth at the silhouette of each differently bent knee. Each
// row supplies the nearest and furthest clear sample in each projection.
const safe = [
  [440, 0, 85, 0, 86],
  [483, 0, 94, 0, 96],
  [525, 0, 102, 0, 99],
  [555, 0, 106, 0, 110],
  [568, 7, 106, 8, 110],
  [592, 15, 109, 17, 114],
  [624, 25, 112, 29, 116],
  [649, 34, 115, 34, 119],
  [678, 45, 115, 44, 121],
  [701, 50, 124, 51, 121],
  [721, 53, 122, 56, 124],
  [746, 58, 133, 59, 129],
  [775, 64, 137, 65, 132],
  [803, 66, 136, 74, 132],
  [827, 72, 136, 77, 134],
  [844, 78, 133, 82, 134],
  [854, 86, 129, 86, 135],
  [871, 91, 119, 92, 130],
];
const z = (row: number) => 1.816 * (1007 - row);
function weight(side: Side, y: number, inside: number): Joint {
  const [top, lower] = side > 0 ? (["thighR", "shinR"] as const) : (["thighL", "shinL"] as const);
  return y > 634
    ? [top, lower, smooth(676, 767, y)]
    : ["pelvis", top, smooth(lerp(457, 562, inside), lerp(574, 625, inside), y)];
}
/** The two sides share the fly and rise. Only at the inseam do the two
 * halves close into their own tubes, allowing a long stride without gaps. */
function trousers(side: Side, t: number, y: number): Vertex {
  const s = -Math.cos(TAU * t),
    c = Math.sin(TAU * t);
  const split = smooth(495, 562, y);
  const x = section(cut, y, 1),
    d = section(cut, y, 2),
    rx = section(cut, y, 3),
    ry = section(cut, y, 4);
  const fold = bell(y - 706, 37) + 0.81 * bell(y - 816, 28) + 0.5 * bell(y - 533, 16);
  const surface =
    1.5 * Math.sin(5.7 * t * TAU + 0.057 * y + side) + 1.4 * Math.cos(7 * t * TAU - 0.049 * y);
  const ripple =
    fold *
    (5.5 * Math.sin(0.233 * y - s * 3.14 + side * 1.52) +
      3.2 * Math.cos(0.409 * y + 2 * c) +
      4.7 * Math.sin(0.141 * y + 1.6 * s + 0.8 * side));
  const gather = 3.8 * bell(y - 841 + 6 * c, 3.7) - 2.1 * bell(y - 848 + 6 * c, 3.1);
  const distortion = (surface + ripple + gather) * smooth(439, 492, y) * smooth(-1, -0.56, s);
  const radius = lerp((x + rx) * Math.sin(Math.PI * t), x + s * rx, split);
  const reach = lerp(Math.cos(t * Math.PI), spow(c, 0.85), split);
  const fox = section(cut, y, 5),
    half = section(cut, y, 6);
  const lateral = lerp((fox + half) * Math.sin(Math.PI * t), fox + s * half, split);
  const width = radius + distortion * s;
  const depth = d + (ry + distortion) * reach;
  const project = (i: number) => {
    const a = section(safe, y, i),
      b = section(safe, y, i + 1);
    return (
      side * lerp(a, b, clamp((lateral - (fox - half) * split) / lerp(fox + half, 2 * half, split)))
    );
  };
  return {
    p: [side * width, depth, z(y) + 0.4 * distortion],
    joint: weight(side, y, smooth(0.55, 1, -s)),
    uv: [302 - project(1), y, 791 + project(3), Math.min(y, 855), smooth(0.068, -0.068, reach)],
    occlusion:
      1 -
      0.18 * smooth(-0.4, -0.97, s) * split -
      0.11 * bell(y - 538, 50) * bell(s - 0.88, 0.32) -
      0.22 * smooth(476, 436, y),
  };
}
/** The slashed hip pocket has a raised lip and a recessed opening.
 * It can receive the relaxed hand without changing hand geometry. */
function hipPocket(m: Sculpt, side: Side) {
  const rim = (u: number, t: number): Vertex => {
    const at = lerp(0.248, 0.535, u);
    const row = lerp(449, 512, u) + t * (66 - 29 * u);
    const panel = trousers(side, at, row);
    const fold = Math.sin(Math.PI * u) ** 0.56;
    const lift = (1 - t ** 0.64) * fold;
    const amount = 8;
    const stretch = side > 0 ? 23 * lift : 0;
    return {
      ...panel,
      flex: [9, stretch * 0.87, stretch * 0.78, 0],
      p: add(panel.p, [side * amount * lift * 0.87, amount * lift * 0.78, 3 * lift]),
      occlusion: (panel.occlusion ?? 1) - 0.14 * bell(t - 0.14, 0.045),
    };
  };
  m.patch("cloth", 26, 12, rim, false, side < 0);
  for (const t of [0, 0.111]) {
    m.tube(
      "rubber",
      7,
      28,
      (u) => rim(u, t).p,
      t === 0 ? 3.9 : 1.8,
      (u) => {
        const v = rim(u, t);
        return { joint: v.joint!, flex: v.flex! };
      },
    );
  }
  m.patch(
    "rubber",
    24,
    5,
    (u, t) => {
      const upper = rim(u, 0);
      return {
        p: add(upper.p, [-side * t * 12, -t * 9, t * 1.5]),
        joint: upper.joint!,
        flex: [9, upper.flex![1] * (1 - t), upper.flex![2] * (1 - t), 0],
      };
    },
    false,
    side > 0,
  );
}
function satchel(m: Sculpt, side: Side) {
  const joint: Bone = side > 0 ? "thighR" : "thighL";
  m.joint = joint;
  // Both pockets, flap and keeper are surfaces with depth, bevels and a
  // common attachment to the thigh. They travel as one with the leg.
  const pouch = (u: number, v: number, top: boolean): Vertex => {
    const q = u * 2 - 1;
    const y = lerp(top ? 529 : 531, top ? 565 : 644, v) + 3 * q + (side === 1 ? 6 : 0);
    const bevel = 1 - smooth(0.75, 1, Math.abs(q));
    const r = smooth(0, 0.13, v) * smooth(1, 0.88, v);
    const x = section(cut, y, 1),
      d = section(cut, y, 2);
    const w = section(cut, y, 3) + 19 + bevel * 8 + r * 5 - (1 - r) * 9;
    const yaw = lerp(0.47, 2.33, u);
    const reach = w + (top ? 9 : 0);
    const px = x + Math.sin(yaw) * reach,
      py = d + Math.cos(yaw) * (reach + 9) - 7;
    const row = top ? lerp(375, 584, v) : lerp(386, 982, v);
    return {
      p: [side * px, py, z(y)],
      uv: [lerp(top ? 878 : 844, top ? 1373 : 1396, u), row],
      occlusion: 0.87 + 0.13 * bevel - 0.18 * bell(v - 0.33, 0.04) * Number(!top),
    };
  };
  for (const lid of [false, true]) {
    m.patch("panel", 20, 15, (u, t) => pouch(u, t, lid), false, side < 0);
    const bridge = (u: number, t: number, edge: number) => {
      const a = pouch(u, t, lid);
      const back = lid
        ? pouch(u, t * 0.29, false)
        : trousers(side, lerp(0.33, 0.605, u), lerp(530, 644, t));
      return add(mul(a.p, 1 - edge), mul(back.p, edge));
    };
    for (const edge of [0, 1]) {
      m.patch(
        "rubber",
        5,
        12,
        (u, t) => ({ p: bridge(edge, t, u) }),
        false,
        side < 0 !== (edge === 1),
      );
      m.patch(
        "rubber",
        18,
        4,
        (u, t) => ({ p: bridge(u, edge, t) }),
        false,
        side > 0 !== (edge === 1),
      );
    }
  }
  for (const v of [0.174, 0.81]) {
    const p = pouch(v, 0.78, true).p;
    m.stud("frame", p, [4.5, 5, 4]);
  }
  // The webbing below the patch runs under the bag and around the leg.
  m.patch(
    "hide",
    32,
    6,
    (u, t) => {
      const angle = u * TAU - Math.PI / 2;
      const y = lerp(598, 615, t) + 7 * Math.cos(angle);
      const start = trousers(side, u, y);
      return {
        ...start,
        p: add(start.p, [side * 5 * Math.sin(angle), 6 * Math.cos(angle), 0]),
        uv: [734 + 37 * Math.cos(angle), 604 + t * 11 + 12 * Math.cos(angle)],
      };
    },
    false,
    side < 0,
  );
  const sling = (u: number, t: number): Vertex => {
    const y = lerp(447, 650, t);
    const relative = lerp(23, 94, smooth(-0.16, 0.68, t));
    const x = relative + (u - 0.5) * 13;
    const mid = section(cut, y, 5),
      w = section(cut, y, 6);
    const f = clamp((x - mid) / w, -0.86, 0.87);
    const parameter = 0.25 + Math.asin(f) / TAU;
    const a = trousers(side, parameter, y);
    const px =
      side > 0 ? lerp(276, 229, smooth(-0.08, 0.64, t)) : lerp(326, 385, smooth(-0.07, 0.64, t));
    return { ...a, p: [side * x * 1.836, a.p[1] + 7, a.p[2]], uv: [px + (u - 0.5) * 13, y] };
  };
  m.patch("hide", 6, 24, sling, false, side < 0);
  const buckle = (t: number) => {
    const a = t * TAU;
    return add(
      sling(0.5 + 0.6 * spow(Math.cos(a), 0.4), 0.5 + 0.044 * spow(Math.sin(a), 0.4)).p,
      [0, 5, 0],
    );
  };
  m.tube("frame", 7, 35, buckle, 3.8);
  if (side === -1) {
    m.patch(
      "hide",
      6,
      10,
      (u, t) => {
        const base = sling(u, 0.518 + t * 0.33);
        return { p: add(base.p, [1 - t * 4, 11 + 8 * t, 0]), uv: [381 + 11 * u, 557 + t * 57] };
      },
      false,
      true,
    );
  }
}
const boot = [
  // row, width, instep, heel, front texture centre and half-width
  [847, 48, 52, -45, 193, 22],
  [854, 57, 68, -55, 193, 26],
  [861, 61, 73, -56, 192, 27],
  [873, 61, 74, -57, 192, 27],
  [883, 56, 74, -58, 192, 25],
  [909, 53, 74, -60, 192, 24],
  [924, 54, 88, -63, 191, 25],
  [935, 56, 114, -68, 189, 26],
  [945, 59, 151, -72, 187, 28],
  [951, 63, 183, -74, 184, 29],
  [958, 66, 206, -76, 178, 31],
  [967, 68, 214, -77, 174, 31],
  [981, 68, 219, -78, 172, 31],
  [986, 69, 218, -78, 172, 31],
  [990, 71, 223, -80, 171, 33],
  [998, 71, 224, -80, 171, 33],
  [1005, 68, 221, -78, 171, 32],
];
function shoes(m: Sculpt, side: Side, dress = false) {
  const name = side > 0 ? "footR" : "footL";
  const f = bind[name];
  m.joint = name;
  const place = (x: number, y: number, h: number): V =>
    add(mul(f.o, 1000), add(mul(f.x, x), add(mul(f.y, y), mul(f.z, h - 80))));
  const wall = (a: number, row: number, extra = 0): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const instep = section(boot, row, 2),
      heel = section(boot, row, 3);
    const depth = lerp(heel, instep * 0.928, 0.5 + 0.5 * spow(c, 0.77)) + extra * c;
    const toe = smooth(930, 971, row);
    const x =
      spow(s, 0.78 - 0.08 * toe) *
      (section(boot, row, 1) * 0.835 + extra) *
      (1 - 0.08 * toe * bell(depth - 61, 41));
    const shift = section(boot, row, 4);
    const front = side > 0 ? shift : 604 - shift;
    const rear = side > 0 ? 673 : 911;
    const y = clamp(row, 859, 1000);
    const upper = 1 - smooth(892, 943, row);
    const blend = 1 - smooth(0.37, 0.91, Math.abs(c));
    const lift = smooth(170, 221, depth) * 6;
    return {
      p: place(
        x * (dress ? 0.91 : 1),
        depth,
        z(dress ? lerp(934, 1005, (row - 847) / 158) : row) + lift,
      ),
      joint: [name, side > 0 ? "shinR" : "shinL", upper * (0.76 + 0.24 * smooth(936, 851, row))],
      uv: [
        c > 0 ? front - x * 0.448 : rear + x * 0.411,
        y,
        clamp(1280 - depth * 0.52, 1167, 1314),
        y,
        blend,
      ],
      occlusion: 0.81 - 0.21 * bell(row - 855, 14) - 0.16 * bell(row - 988, 1.84),
    };
  };
  // Close the ankle to the shin even at the limit of a forward lunge.
  m.ring("rubber", 24, 9, (a, t) => wall(a, 847 - 16 * t, -4 * t));
  m.ring(dress ? "shoe" : "hide", 48, dress ? 22 : 38, (a, t) => wall(a, lerp(847, 988, t)));
  m.ring("rubber", 48, 7, (a, t) => wall(a, lerp(987, 1005, t)));
  for (const y of [858, 877, 956, 987, 991]) {
    m.tube(
      "rubber",
      6,
      46,
      (t) => wall(t * TAU, y, 1).p,
      y === 987 ? 3.6 : 1.77,
      (t) => ({ joint: wall(t * TAU, y).joint! }),
    );
  }
  // Heavy sole, raised at the toe, with a distinct heel and tread.
  m.ring("rubber", 48, 2, (a, t) => {
    const p = wall(a, 1005).p;
    const base = place(0, 32, 2);
    return { p: add(mul(base, t * 0.999), mul(p, 1 - t * 0.999)) };
  });
  if (dress) {
    // Slim trousers finish higher than the pressed suit. Cover that interval
    // on the shin, not the foot, so it stays closed through a deep lunge.
    m.joint = side > 0 ? "shinR" : "shinL";
    m.ring("rubber", 26, 12, (a, t) => {
      const r = 44 + 4 * t + 1.4 * Math.cos(t * 24);
      return { p: place(Math.sin(a) * r, Math.cos(a) * 1.13 * r, lerp(z(835), z(953), t)) };
    });
    return;
  }
  for (const y of [-59, -31, -3, 55, 83, 111, 139, 167, 195]) {
    const half = y > 188 ? 34 : y < 0 ? 46 : 51;
    m.ring("rubber", 12, 4, (a, t) => ({
      p: place(half * spow(Math.sin(a), 0.38), y + spow(Math.cos(a), 0.38) * 9, (1 - t) * 7),
    }));
  }
  for (let i = 0; i < 7; i++) {
    const y = 868 + i * 12.5;
    for (const s of [-1, 1]) {
      const a = wall(s * 0.59, y, 2);
      m.stud("frame", a.p, [5.1, 4.8, 5.1], { joint: a.joint! }, 8);
      if (i === 6) continue;
      const cord = (t: number) =>
        wall(s * lerp(0.57, -0.57, t), y + 12.5 * t, 3.3 + (s > 0 ? 1.6 : 0));
      m.tube(
        "rubber",
        5,
        9,
        (t) => cord(t).p,
        2.22,
        (t) => ({ joint: cord(t).joint! }),
      );
    }
  }
}
// Pixel parade of the matching crease, thigh and cuff in the formal plate.
// Stop inside the edge to leave room for mip filtering on the board.
const legScan = [
  [21, 0, 153],
  [92, 0, 168],
  [238, 0, 196],
  [296, 6, 197],
  [409, 35, 190],
  [538, 56, 185],
  [686, 82, 177],
  [819, 89, 191],
  [967, 102, 182],
  [1222, 113, 175],
];
export function cargo(m: Sculpt) {
  for (const side of [-1, 1] as const) {
    const id = side > 0 ? "R" : "L";
    // Independent lower legs allow a fitted prosthesis to replace only
    // its own calf and boot. Both halves meet exactly on the same row.
    m.part = "pants";
    m.patch("cloth", 52, 57, (u, t) => trousers(side, u, lerp(431, 695, t)), false, side < 0);
    m.part = "calf-cargo" + id;
    m.patch("cloth", 52, 37, (u, t) => trousers(side, u, lerp(695, 867, t)), false, side < 0);
    m.part = "pants";
    hipPocket(m, side);
    m.part = "satchel";
    satchel(m, side);
    m.part = "boots" + id;
    shoes(m, side);
    m.part = "shoes" + id;
    shoes(m, side, true);
    for (const style of ["pressed", "plain", "slim"]) {
      m.part = style;
      const formal = style === "pressed",
        snug = style === "slim";
      const length = formal ? 952 : 875;
      const pattern = (u: number, t: number): Vertex => {
        const y = lerp(425, length, t),
          row = lerp(425, 863, t);
        const v = trousers(side, u, row);
        const [x, depth] = v.p;
        const by = v.uv![4] ?? 0;
        const pixel = lerp(23, 1221, t);
        const inside = section(legScan, pixel, 1),
          outside = section(legScan, pixel, 2);
        const across = lerp(
          Math.sin(Math.PI * u),
          0.5 - 0.5 * Math.cos(u * TAU),
          smooth(213, 388, pixel),
        );
        const px = side * lerp(inside, outside, across);
        const split = smooth(505, 607, row);
        const calf = smooth(714, 820, row);
        const axis = section(cut, row, 1);
        const offset = section(cut, row, 2);
        const fold = formal ? 0.15 : 0.04;
        const press = bell(u - 0.245, 0.026) - bell(u - 0.755, 0.026);
        const straight = smooth(537, 738, row);
        const taper = snug ? 0.78 : formal ? 0.88 + 0.236 * calf : 0.91;
        const x1 = lerp(
          x,
          side * (axis - section(cut, row, 3) * Math.cos(TAU * u)),
          straight * fold * 4,
        );
        const leg = lerp(x1, axis * side, split * (1 - taper));
        const p = lerp(depth, offset, split * (1 - taper));
        const fall = lerp(z(row), z(y), smooth(719, 867, row));
        const ankle = formal ? smooth(782, 850, row) : 0;
        return {
          ...v,
          p: [
            lerp(leg, side * (166 - 66 * Math.cos(TAU * u)), ankle),
            lerp(p, 12 + Math.sin(TAU * u) * 79, ankle) + (formal ? press * 6 * split : 0),
            fall,
          ],
          uv: [338 - px, pixel, 921 + px, pixel, by],
        };
      };
      const knee = (695 - 425) / (863 - 425);
      m.patch("dress", 32, 37, (u, t) => pattern(u, t * knee), false, side < 0);
      m.part = "calf-" + style + id;
      m.patch("dress", 32, 23, (u, t) => pattern(u, lerp(knee, 1, t)), false, side < 0);
    }
  }
}
