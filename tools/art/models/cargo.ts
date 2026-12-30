import type { Bone } from "@/features/play/people/bones";
import { CUFF_FLEX } from "@/features/likeness/models/format";
import { footwear, shaftAxis, SHAFT_HEIGHT } from "./footwear";
import { add, mul, sub, type V } from "@/features/play/people/frames";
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
// The ankle and the shin point in different directions. Keep the last
// folds of a tucked leg centred on the boot opening as they gather and
// turn inward. On low shoes or trainers use the longer, untucked hem.
function tuck(v: Vertex, side: Side, u: number, row: number, drop = 90): Vertex {
  if (row <= 767) return v;
  const a = TAU * u;
  const s = -Math.cos(a),
    c = Math.sin(a);
  const width = smooth(822, 854, row);
  const collect = bell(row - 832 + 4 * c, 6.2);
  const h = SHAFT_HEIGHT + z(row) - z(847) + 3.9 * collect;
  const r = lerp(61, 36, width) + 7.7 * collect;
  const target = add(shaftAxis(side, h), [s * side * r, c * r * 1.15, 0]);
  const t = smooth(767, 846, row);
  const loose = smooth(768, 863, row);
  const hem = add(v.p, [0, -0.18 * loose * drop, -drop * loose]);
  const gathered = sub(add(v.p, mul(sub(target, v.p), t)), hem);
  return { ...v, p: hem, flex: [CUFF_FLEX, ...gathered] };
}
/** The two sides share the fly and rise. Only at the inseam do the two
 * halves close into their own tubes, allowing a long stride without gaps. */
export function trousers(side: Side, t: number, y: number, cargo = true): Vertex {
  const s = -Math.cos(TAU * t),
    c = Math.sin(TAU * t);
  const split = smooth(495, 562, y);
  const x = section(cut, y, 1),
    d = section(cut, y, 2),
    rx = section(cut, y, 3),
    ry = section(cut, y, 4);
  // A shallow fan pulls out of each pocket. Continue the ridges
  // behind the bent knee and let them die on the front stretch panel.
  const pinched = y + side * 5.7 + 11 * s * s + 2.7 * c;
  const ridges = (at: number, slope: number, spread: number) => {
    const q = pinched - at - s * slope;
    return bell(q, spread) - 0.78 * bell(q - 1.12 * spread, spread * 0.59);
  };
  const fan = 4.7 * ridges(492, 8, 8) + 6.4 * ridges(521, -17, 9) + 5.2 * ridges(550, 21, 11);
  const knee =
    (5.9 * ridges(668, 13, 10) + 7.5 * ridges(687, -13, 9) + 5.6 * ridges(720, 11, 8)) *
    (0.7 - 0.36 * c);
  const fold = bell(y - 706, 37) * (0.84 - 0.46 * c) + 0.97 * bell(y - 816, 31);
  const surface =
    1.5 * Math.sin(5.7 * t * TAU + 0.057 * y + side) + 1.4 * Math.cos(7 * t * TAU - 0.049 * y);
  const ripple =
    fold *
    (5.5 * Math.sin(0.233 * y - s * 3.14 + side * 1.52) +
      3.2 * Math.cos(0.409 * y + 2 * c) +
      4.7 * Math.sin(0.141 * y + 1.6 * s + 0.8 * side));
  const gather = 3.8 * bell(y - 841 + 6 * c, 3.7) - 2.1 * bell(y - 848 + 6 * c, 3.1);
  const distortion =
    (surface + ripple + gather + knee + fan * smooth(-0.24, 0.54, c)) *
    smooth(439, 492, y) *
    smooth(-1, -0.56, s);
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
  const surfacePoint: Vertex = {
    p: [side * width, depth, z(y) + 0.4 * distortion],
    joint: weight(side, y, smooth(0.55, 1, -s)),
    uv: [302 - project(1), y, 791 + project(3), Math.min(y, 855), smooth(0.068, -0.068, reach)],
    occlusion:
      1 -
      0.18 * smooth(-0.4, -0.97, s) * split -
      0.11 * bell(y - 538, 50) * bell(s - 0.88, 0.32) -
      0.22 * smooth(476, 436, y),
  };
  return cargo ? tuck(surfacePoint, side, t, y) : surfacePoint;
}
/** The slashed hip pocket has a raised lip and a recessed opening.
 * It can receive the relaxed hand without changing hand geometry. */
function hipPocket(
  m: Sculpt,
  side: Side,
  tail?: (u: number, t: number) => Vertex,
  finish: "denim" | "carbon" | "dress" | "cloth" = "cloth",
) {
  const leather = finish === "carbon";
  const rim = (u: number, t: number) => {
    const at = lerp(0.167, leather ? 0.421 : 0.462, u);
    const row = lerp(449, 512, u) + t * (66 - 29 * u);
    const panel = tail ? tail(at, (row - 425) / 438) : trousers(side, at, row);
    const fold = Math.sin(Math.PI * u) ** 0.56;
    const lift = (1 - t ** 0.64) * fold;
    const amount = 8;
    const stretch = (leather ? 38 : 35) * lift;
    return {
      ...panel,
      flex: [9, side * stretch * 0.87, stretch * 0.78, -stretch * 0.14],
      p: add(panel.p, [side * amount * lift * 0.87, amount * lift * 0.78, 3 * lift]),
      occlusion: (panel.occlusion ?? 1) - 0.14 * bell(t - 0.14, 0.045),
    } satisfies Vertex;
  };
  m.patch(finish, 26, 12, rim, false, side < 0);
  if (leather) {
    // Give the zip and pull the same pocket opening and thigh weights.
    const tape = (u: number, v: number) => {
      const edge = rim(0.036 + 0.921 * u, 0.014 + 0.092 * v);
      const lift = 3.82 + 1.74 * Math.sin(Math.PI * v);
      return {
        ...edge,
        p: add(edge.p, [side * lift, 0.75 * lift, 0.6]),
        uv: [(v - 0.5) * 10, 164 * u],
      } satisfies Vertex;
    };
    m.patch("zipper", 22, 5, tape, false, side < 0);
    const pull = (v: number) => {
      const base = tape(0.077 + 0.14 * v, 0.49);
      return {
        ...base,
        p: add(base.p, [3 * side, 3 + v, 0]),
        uv: [v * 26, 0, 0, 0, 0.69] as const,
      };
    };
    const top = pull(0);
    m.stud(
      "brushed",
      top.p,
      [4.8, 4.1, 5.1],
      { joint: top.joint, flex: top.flex, uv: [0, 0, 0, 0, 0.74] },
      7,
    );
    m.tube(
      "brushed",
      6,
      5,
      (t) => pull(t).p,
      2.43,
      (t) => {
        const q = pull(t);
        return { joint: q.joint, flex: q.flex, uv: q.uv };
      },
    );
  }
  for (const t of [0, 0.111]) {
    m.tube(
      "rubber",
      7,
      28,
      (u) => rim(u, t).p,
      t === 0 ? (leather ? 2.45 : 3.9) : 1.8,
      (u) => {
        const v = rim(u, t);
        return { joint: v.joint, flex: v.flex };
      },
    );
  }
  // The inside of the opening falls behind the lip. Leave enough room
  // below the seam for fingers to pass under the zipper.
  m.patch(
    "rubber",
    24,
    5,
    (u, t) => {
      const upper = rim(u, 0);
      return {
        p: add(upper.p, [-side * t * 12, -t * 9, -t * 18]),
        joint: upper.joint,
        flex: [
          9,
          upper.flex[1] * (1 - t),
          upper.flex[2] * (1 - t),
          upper.flex[3] - t * upper.flex[2],
        ],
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
// Register the chevron and stretch panels to the knee, then let the
// longer calf projection take up the remaining material. Keep enough
// distance from both silhouettes for filtered samples on the inside leg.
const streetScan = [
  [20, 0, 149],
  [94, 0, 169],
  [174, 0, 188],
  [238, 0, 197],
  [302, 5, 198],
  [373, 27, 194],
  [414, 38, 190],
  [525, 61, 183],
  [623, 77, 175],
  [719, 89, 184],
  [820, 93, 192],
  [940, 107, 187],
  [1060, 112, 181],
  [1164, 116, 178],
  [1222, 122, 173],
];
const register = [
  [425, 23, 23],
  [471, 121, 128],
  [555, 294, 295],
  [625, 407, 428],
  [688, 496, 558],
  [728, 566, 643],
  [766, 671, 748],
  [810, 928, 929],
  [863, 1221, 1221],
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
    m.part = "satchel" + id;
    satchel(m, side);
    footwear(m, side);
    for (const style of ["pressed", "plain", "slim"]) {
      m.part = style;
      const formal = style === "pressed",
        snug = style === "slim";
      // The riding cuff clears a high-top by about 50 mm. Denim falls
      // slightly lower. Both taper inside the taller combat boot.
      const length = formal ? 952 : snug ? 898 : 907;
      const finish = formal ? "dress" : snug ? "carbon" : "denim";
      const scan = formal ? legScan : streetScan;
      const pattern = (u: number, t: number): Vertex => {
        const y = lerp(425, length, t),
          row = lerp(425, 863, t);
        const v = trousers(side, u, row, false);
        const [x, depth] = v.p;
        const by = v.uv![4] ?? 0;
        const original = formal ? lerp(23, 1221, t) : section(register, row, snug ? 2 : 1);
        // Leave the fly, zip and knee ribs in place. Only displace
        // the soft folds where the leg would otherwise mirror its twin.
        const asymmetry =
          side *
          Math.sin(u * TAU) *
          Math.sin(u * TAU * 2 + 0.88 * side) *
          (16 * bell(row - 503, 51) + 19 * bell(row - 766, 25) + 23 * bell(row - 816, 27));
        const pixel = original + (formal ? 0 : asymmetry);
        const inside = section(scan, pixel, 1),
          outside = section(scan, pixel, 2);
        const projected = lerp(
          Math.sin(Math.PI * u),
          0.5 - 0.5 * Math.cos(u * TAU),
          smooth(213, 388, pixel),
        );
        // Roll the plate around the cylinder, leaving more pixels at
        // grazing angles. Orthographic projection alone flattens the
        // zipper pull and smears the last stitch across the entire hip.
        const circumference = 1 - Math.abs(2 * u - 1);
        const across = formal ? projected : lerp(projected, circumference, 0.68);
        const px = side * lerp(inside, outside, across);
        const split = smooth(505, 607, row);
        const calf = smooth(714, 820, row);
        const axis = section(cut, row, 1);
        const offset = section(cut, row, 2);
        const fold = formal ? 0.15 : 0.04;
        const press = bell(u - 0.245, 0.026) - bell(u - 0.755, 0.026);
        const straight = smooth(537, 738, row);
        const taper = snug ? 0.829 : formal ? 0.88 + 0.236 * calf : 0.91;
        const x1 = lerp(
          x,
          side * (axis - section(cut, row, 3) * Math.cos(TAU * u)),
          straight * fold * 4,
        );
        const leg = lerp(x1, axis * side, split * (1 - taper));
        const p = lerp(depth, offset, split * (1 - taper));
        const fall = lerp(z(row), z(y), smooth(719, 867, row));
        const ankle = formal ? smooth(782, 850, row) : 0;
        return tuck(
          {
            ...v,
            p: [
              lerp(leg, side * (166 - 66 * Math.cos(TAU * u)), ankle),
              lerp(p, 12 + Math.sin(TAU * u) * 79, ankle) + (formal ? press * 6 * split : 0),
              fall,
            ],
            uv: [338 - px, pixel, 921 + px, pixel, by],
          },
          side,
          u,
          row,
          formal ? 0 : snug ? 43 : 32,
        );
      };
      const knee = (695 - 425) / (863 - 425);
      m.patch(finish, 32, 37, (u, t) => pattern(u, t * knee), false, side < 0);
      hipPocket(m, side, pattern, finish);
      // Follow the same blend weights as the underlying cut. The welt
      // covers the join between the front and back projections.
      const welt = (start: number, end: number) => {
        if (formal) return;
        const edge = (t: number) => pattern(0.5, lerp(start, end, t));
        m.cast = false;
        m.tube(
          "webbing",
          5,
          Math.ceil((end - start) * 60),
          (t) => edge(t).p,
          snug ? 1.91 : 2.45,
          (t) => {
            const { joint, flex, p } = edge(t);
            return { joint, ...(flex && { flex }), uv: [7, p[2]] };
          },
        );
        m.cast = true;
      };
      welt((512 - 425) / 438, knee);
      m.part = "calf-" + style + id;
      m.patch(finish, 32, 23, (u, t) => pattern(u, lerp(knee, 1, t)), false, side < 0);
      welt(knee, 0.96);
    }
  }
}
