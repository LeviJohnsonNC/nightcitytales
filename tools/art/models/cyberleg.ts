import { bind } from "@/features/likeness/models/hands";
import { add, mul, type V } from "@/features/play/people/frames";
import { bell, clamp, lerp, section, smooth, spow, TAU, type Sculpt, type Vertex } from "./mesh";
import { lowerLeg } from "./guards";

// Front and rear projections of the same artificial tibia. Centre the axle
// on the rig knee, even when its thigh and shin are moving in opposite arcs.
// Source row, height in mm, two radii, safe half width on the texture.
const scan = [
  [6, 623, 79, 93, 92],
  [28, 602, 91, 102, 94],
  [74, 574, 96, 106, 99],
  [116, 552, 83, 94, 89],
  [154, 531, 73, 86, 83],
  [211, 498, 81, 91, 86],
  [260, 475, 78, 87, 82],
  [319, 445, 70, 76, 79],
  [374, 416, 72, 76, 84],
  [442, 374, 76, 79, 83],
  [531, 331, 69, 74, 81],
  [620, 282, 60, 65, 67],
  [706, 226, 53, 54, 58],
  [778, 181, 44, 49, 53],
  [803, 163, 46, 48, 50],
  [829, 149, 36, 38, 43],
  [866, 127, 37, 42, 48],
  [913, 101, 48, 48, 58],
  [937, 87, 44, 45, 60],
];
type Side = 1 | -1;
function shin(m: Sculpt, side: Side) {
  const right = side === 1;
  m.joint = right ? "shinR" : "shinL";
  const wall = (a: number, row: number, h = 0): Vertex => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const z = section(scan, row, 1);
    const v = lowerLeg(side, a, z, 0);
    const x = section(scan, row, 2),
      y = section(scan, row, 3);
    const centre = lerp(161, 132, smooth(134, 644, z));
    const offset = section(
      [
        [95, 7],
        [148, 11],
        [267, 27],
        [373, 60],
        [475, 77],
        [534, 76],
        [622, 54],
      ],
      z,
      1,
    );
    const roller = 3.2 * Math.sin(row * 0.245) * smooth(76, 39, row);
    const bulge = 7 * bell(row - 233, 64) * bell(c - 1, 0.46);
    const u = section(scan, row, 4) * s;
    return {
      p: [
        side * (centre + spow(s, 0.93) * (x + h + roller)),
        offset + spow(c, 0.87) * (y + h + bulge + roller),
        z,
      ],
      joint: v.joint,
      uv: [212 - side * u, row, 613 + side * u, row, smooth(0.21, -0.21, c)],
      occlusion: 0.98 - 0.18 * bell(row - 121, 31) - 0.21 * bell(row - 837, 67),
    };
  };
  m.ring("titanium", 35, 52, (a, t) => wall(a, lerp(6, 932, t)), !right);
  // The padded mouth overlaps both the fatigues and the joint above it.
  m.ring("frame", 30, 8, (a, t) => wall(a, lerp(23, 45, t), lerp(-37, 1, t)), !right);
  for (const row of [31, 54, 113, 799]) {
    m.tube(
      "frame",
      6,
      37,
      (t) => wall(t * TAU, row, 1.7).p,
      2.65,
      (t) => ({ joint: wall(t * TAU, row).joint }),
    );
  }
  m.tube(
    "glow",
    7,
    17,
    (t) => wall(0, 221 + t * 44, 3.15).p,
    2.64,
    (t) => ({ joint: wall(0, 221 + t * 44).joint }),
  );
  for (const s of [-1, 1]) {
    const root = wall(s * Math.PI * 0.5, 212);
    const axis = (r: number, lift: number, t: number): V =>
      add(root.p, [s * side * lift, Math.sin(t * TAU) * r, Math.cos(t * TAU) * r]);
    // A machined wheel around the axle, sampled from the profile scan.
    m.ring(
      "titanium",
      26,
      9,
      (a, t) => {
        const r = lerp(42, 1, t);
        return {
          p: axis(r, 8 + 7 * bell(t - 0.23, 0.16), a / TAU),
          uv: [1098 - 1.396 * Math.sin(a) * r, 225 - 1.396 * Math.cos(a) * r],
          joint: root.joint,
        };
      },
      s * side > 0,
    );
    m.tube(
      "frame",
      7,
      27,
      (t) => axis(39, 4, t),
      4.95,
      () => ({ joint: root.joint }),
    );
    m.tube(
      "glow",
      6,
      24,
      (t) => axis(18, 13, t),
      1.63,
      () => ({ joint: root.joint }),
    );
    const line = (t: number, lift: number) => wall(Math.PI + s * 0.52, lerp(411, 810, t), lift);
    m.tube("frame", 9, 17, (t) => line(t, 2).p, 9.23);
    m.tube(
      "nickel",
      8,
      19,
      (t) => line(0.15 + t * 0.75, 7.8).p,
      (t) => 5.67 + 1.5 * smooth(0.61, 0.76, t),
    );
    m.tube("glow", 6, 9, (t) => wall(s * 0.57, 673 + 47 * t, 3).p, 1.86);
  }
}
const tread = [
  [890, 44, 48, -49, 54],
  [926, 54, 74, -62, 61],
  [950, 56, 97, -64, 65],
  [986, 58, 115, -69, 69],
  [1022, 59, 129, -75, 74],
  [1060, 59, 147, -76, 78],
  [1084, 62, 183, -74, 81],
  [1101, 64, 209, -76, 82],
  [1125, 67, 216, -77, 90],
  [1142, 68, 219, -78, 91],
  [1150, 71, 223, -79, 93],
  [1178, 71, 222, -79, 94],
  [1190, 70, 217, -77, 94],
];
function boot(m: Sculpt, side: Side) {
  const name = side > 0 ? "footR" : "footL",
    f = bind[name];
  const shin = side > 0 ? "shinR" : "shinL";
  m.joint = name;
  const inFoot = (x: number, y: number, z: number) =>
    add(mul(f.o, 1000), add(mul(f.x, x), add(mul(f.y, y), mul(f.z, z - 80))));
  const edge = (a: number, row: number, extra = 0): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const end = section(tread, row, 2),
      heel = section(tread, row, 3);
    const y = lerp(heel, end, 0.5 + 0.5 * spow(c, 0.78)) + extra * c;
    const x = spow(s, 0.78) * (section(tread, row, 1) + extra);
    const z = lerp(143, 3, (row - 890) / 300) + 6 * smooth(170, 220, y);
    const offset = section(tread, row, 4) * s * 0.91;
    const sideX = lerp(1193, 812, clamp((y + 74) / 283));
    return {
      p: inFoot(x, y, z),
      joint: [name, shin, smooth(1005, 891, row) * 0.56],
      uv: [
        c > 0 ? 213 - offset : 604 + offset,
        row,
        sideX,
        Math.max(row, 1069 - (-50 - y) * 0.59 - 3 * (end - y)),
        smooth(0.76, 0.29, Math.abs(c)),
      ],
      occlusion: 0.97 - 0.33 * bell(row - 897, 39) - 0.18 * bell(row - 1148, 10),
    };
  };
  m.ring("titanium", 40, 25, (a, t) => edge(a, lerp(890, 1186, t)));
  m.ring("rubber", 39, 4, (a, t) => {
    const { p } = edge(a, 1186);
    return { p: [lerp(p[0], 170 * side, t), lerp(p[1], 41, t), p[2] - 1] };
  });
  for (const row of [1045, 1144, 1182]) m.tube("ink", 6, 36, (t) => edge(t * TAU, row).p, 2.76);
  for (const sign of [-1, 1]) {
    m.tube("glow", 6, 9, (t) => edge(sign * (0.41 + t * 0.31), 1108, 3.1).p, 1.86);
    m.stud("frame", inFoot(sign * 48, 0, 106), [11, 24, 23], {}, 12);
    m.stud("nickel", inFoot(sign * 59, 0, 106), [4.15, 12, 12], {}, 9);
  }
  m.part = "skate" + (side > 0 ? "R" : "L");
  for (const y of [-34, 32, 97, 157]) {
    const p = inFoot(0, y, 20);
    m.stud("frame", p, [34, 33, 33], {}, 11);
    for (const s of [-1, 1]) m.stud("nickel", inFoot(s * 28, y, 20), [7, 17, 17], {}, 8);
  }
}
export function legs(m: Sculpt) {
  m.cast = true;
  m.detail = false;
  for (const s of [-1, 1] as const) {
    m.part = "leg" + (s === 1 ? "R" : "L");
    shin(m, s);
    boot(m, s);
    m.part = "thruster" + (s === 1 ? "R" : "L");
    m.joint = s === 1 ? "shinR" : "shinL";
    const base: V = [s * 153, -34, 339];
    const track = (t: number) => add(base, [s * 11 * t, -25 * t, -206 * t]);
    m.tube("frame", 17, 14, track, (t) => 38 - 12 * t);
    m.tube("nickel", 15, 8, (t) => track(0.63 + 0.34 * t), 32);
    m.tube("glow", 14, 5, (t) => track(0.94 + t * 0.052), 32.8);
  }
}
