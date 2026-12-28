import { add, type V } from "@/features/play/people/frames";
import { Sculpt, type Vertex, lerp, TAU, spow, bell, smooth } from "./mesh";
import { spline } from "./weft";
import { ballistic } from "./ballistic";
import { faceplates } from "./faceplates";
import { jaw } from "./jaw";
import { eyewear } from "./eyewear";
import { goggles } from "./optics";
import { millinery } from "./millinery";

function earpiece(m: Sculpt, side: number, chunky = false) {
  const arm = spline(
    [side * 71, 84, 1669],
    [side * 74, 42, 1672],
    [side * 77, 8, 1672],
    [side * 78, -18, 1668],
    [side * 73, -38, 1651],
  );
  m.tube("frame", 7, 16, arm, chunky ? 9 : 2.45);
  m.tube(
    chunky ? "led" : "nickel",
    5,
    11,
    (t) => add(arm(t * 0.57), [side * (chunky ? 9 : 2.43), 0, 0]),
    chunky ? 1.69 : 0.74,
  );
}
/** A stitched pad and a slender angled strap. The strap passes above
 * the brow on the sighted side, clear of the eye and under the hair. */
function eyepatch(m: Sculpt) {
  m.part = "patch";
  const edge = (a: number, r: number): V => {
    const c = Math.cos(a);
    const span = 24 + 4 * c;
    const x = 36 + span * r * spow(Math.sin(a), 0.91);
    const z = 1666 + 20 * r * spow(c, 0.82) - 0.068 * (x - 36);
    return [x, 105 - 0.0059 * x * x + 2.7 * (1 - r * r), z];
  };
  m.ring("pilot", 41, 9, (a, t) => ({
    p: edge(a, t),
    uv: [1298 + 114 * Math.sin(a) * t, 448 + 92 * Math.cos(a) * t],
  }));
  m.tube("rubber", 7, 41, (t) => edge(TAU * t, 1), 2.44);
  m.tube("frame", 6, 41, (t) => edge(TAU * t, 0.89), 0.71);
  m.tube(
    "rubber",
    8,
    51,
    spline(
      edge(0.89, 1),
      [69, 57, 1682],
      [76, 23, 1688],
      [76, -21, 1694],
      [53, -76, 1709],
      [0, -109, 1717],
      [-56, -76, 1721],
      [-73, -17, 1718],
      [-69, 33, 1713],
      [-54, 70, 1708],
      [-25, 95, 1697],
      [3, 104, 1686],
      edge(-0.97, 0.99),
    ),
    2.47,
  );
  for (const a of [0.96, -0.94]) {
    const p = edge(a, 0.83);
    m.stud("brass", add(p, [0, 1.5, 0]), [2.06, 1.4, 2.06], {}, 7);
    m.stud("rubber", add(p, [0, 2.61, 0]), [0.95, 0.68, 0.94], {}, 6);
  }
}
function glasses(m: Sculpt) {
  m.part = "glasses";
  for (const side of [-1, 1]) {
    const edge = (a: number, r: number): V => {
      const k = 0.88;
      const x = 37 + spow(Math.sin(a), k) * 27 * r;
      const y = spow(Math.cos(a), k) * 21 * r;
      return [side * x, 106 - x * x * 0.0048 + 1.4 * Math.cos(a), 1665 + y];
    };
    const ring = (r: number) => (t: number) => edge(TAU * t, r);
    earpiece(m, side);
    m.tube("frame", 8, 42, ring(1), 1.84);
    m.tube("nickel", 6, 24, (t) => edge(t * 2.21, 1), 0.84);
    m.stud("nickel", [side * 64, 87, 1668], [5, 3, 3]);
    m.tube("led", 5, 9, (t) => edge(1.01 + t * 0.51, 0.915), 0.52);
  }
  m.tube("frame", 6, 17, (t) => [lerp(-13, 13, t), 107, 1664 + 5 * Math.sin(Math.PI * t)], 1.98);
}
function display(m: Sculpt) {
  m.part = "screen";
  const lens = (a: number, t: number): Vertex => {
    const s = spow(Math.sin(a), 0.76),
      c = Math.cos(a);
    const y = lerp(1689, 1647, t) + 5 * s * s + 9 * t * bell(s, 0.27);
    return {
      p: [s * 83, Math.pow(Math.max(c, 0), 0.68) * 109 + 7, y],
      uv: [442 + s * 203, 351 + 77 * t],
    };
  };
  m.patch("faceglass", 42, 8, (u, t) => lens(lerp(-1.48, 1.48, u), t));
  for (const at of [0, 1]) m.tube("frame", 7, 42, (u) => lens(lerp(-1.48, 1.48, u), at).p, 3.73);
  for (const side of [-1, 1]) {
    earpiece(m, side, true);
    const trace = (t: number) => lens(side * lerp(0.046, 1.37, t), 0.33).p;
    m.tube("led", 6, 21, (t) => add(trace(t), [side * 0.84, 1, 0]), 1.71);
    m.stud("frame", [side * 82, 18, 1668], [8, 17, 25]);
    m.stud("led", [side * 89, 16, 1665], [4, 11, 2]);
  }
}
function sanitary(m: Sculpt) {
  m.part = "scrubMask";
  // Cup the fabric over the nose and return under the chin. Gather
  // each pleat as it approaches the elastic sewn beside the cheeks.
  const cloth = (a: number, t: number, h = 0): Vertex => {
    const c = Math.cos(a),
      s = Math.sin(a);
    const bridge = bell(a, 0.31);
    const top = 1652 - 6 * c + 12 * bridge;
    const bottom = 1588 - 45 * c;
    const darts = 2.39 * Math.sin(21 * t + 1.47 * c) + 1.31 * Math.cos(42 * t + 3 * c);
    const pleat = darts * bell(t - 0.52, 0.38) * smooth(0.16, 0.8, c);
    const tuck = smooth(0.836, 1.006, t);
    const reach = 108 + 6 * bridge + 6 * bell(t - 0.33, 0.32) + pleat - 42 * tuck;
    const r = 72.5 - 12.87 * tuck + 2.51 * Math.cos(2.7 * t);
    return {
      p: [(r + h) * s, c * (reach + h) + 3 + tuck, lerp(top, bottom, t) - 0.56 * c * pleat],
      uv: [(a + 1.5) * 89, t * 94, 0.12, 0, 0],
      occlusion: 0.89 + 0.041 * pleat - 0.27 * smooth(0.69, 1, t),
    };
  };
  m.patch("twill", 47, 49, (u, t) => cloth((u - 0.5) * 2.55, t));
  for (const t of [0.01, 0.988]) {
    m.tube(
      "twill",
      7,
      47,
      (u) => cloth((u - 0.5) * 2.55, t).p,
      2.34,
      (u, a) => ({ uv: [u * 217, a * 2, 0.51, 0, 0] }),
    );
  }
  for (const s of [-1, 1]) {
    const seam = (u: number, t: number, h = 0) => cloth(s * (1.27 - 0.153 * u), t, h).p;
    const ear = spline(
      seam(0.36, 0.074),
      [s * 78, 5, 1666],
      [s * 74, -14, 1670],
      [s * 73, -32, 1651],
      [s * 76, -19, 1626],
      seam(0.32, 0.884),
    );
    m.tube("rubber", 6, 22, ear, 2.05);
    m.patch(
      "twill",
      7,
      21,
      (u, t) => ({ p: seam(u, t, 1.27), uv: [u * 16, t * 64, 0.71, 0, 0] }),
      false,
      s === 1,
    );
    m.tube("hatEdge", 5, 9, (u) => seam(0.5, 0.11 + 0.31 * u, 2.52), 1.48);
    m.tube("nickel", 6, 9, (u) => cloth(s * 0.35 * u, 0.046, 1.4).p, 1.28);
  }
  // One short pulse printed over the filter, in the color of Mercy's kit.
  const marks: [number, number][] = [
    [0.38, 0.46],
    [0.58, 0.46],
    [0.63, 0.357],
    [0.695, 0.581],
    [0.76, 0.451],
    [0.96, 0.451],
  ];
  for (let k = 1; k < marks.length; k++) {
    const [a, t] = marks[k - 1]!,
      [b, v] = marks[k]!;
    m.tube("hatEdge", 5, 7, (u) => cloth(lerp(a, b, u), lerp(t, v, u), 2.6).p, 1.32);
  }
}
function hood(m: Sculpt) {
  m.part = "hood";
  const opening = (a: number, t: number) => {
    const s = Math.sin(a),
      c = Math.cos(a);
    const edge = Math.cos(t * Math.PI);
    const fold = 5 * Math.cos(4 * a + 2 * t) + 6 * Math.sin(t * 17 - a * 4);
    const rx = 110 + 26 * t + fold;
    const z = 1805 - 313 * t + 6 * c - 19 * smooth(0.19, 0.45, t) * smooth(0.44, 1, c);
    const r = Math.sqrt(Math.max(0.001, 1 - Math.pow(smooth(0.33, 0, t), 2.8)));
    const front = 142 + 13 * edge;
    const reach = c > 0 ? front : 149 + fold;
    return [r * rx * s, -17 + r * reach * c + 19 * (1 - r), z] as V;
  };
  const rim = (u: number, t: number) => {
    const a = 0.89 * Math.pow(smooth(0.173, 0.322, t) * smooth(0.92, 0.606, t), 0.44) + 0.012;
    return opening(lerp(a, TAU - a, u), t);
  };
  m.patch("hat", 65, 32, (u, t) => ({
    p: rim(u, t),
    uv: [1314 + 117 * Math.cos(TAU * u), 268 + 401 * t],
  }));
  for (const side of [0, 1]) {
    m.tube("rubber", 7, 35, (t) => rim(side, t), 8.29);
    m.tube("hatEdge", 6, 35, (t) => add(rim(side, t), [side === 0 ? 4 : -4, 6, 1]), 3.1);
  }
  // Deep black inner hem around the face.
  m.patch(
    "pilot",
    47,
    11,
    (u, t) => {
      const p = rim(u, t);
      return { p: [p[0] * 0.954, p[1] * 0.923, p[2] - 6], uv: [1244, 496] };
    },
    false,
    true,
  );
}
export function headgear(m: Sculpt) {
  ballistic(m);
  faceplates(m);
  millinery(m);
  hood(m);
  sanitary(m);
  m.cast = false;
  eyepatch(m);
  glasses(m);
  goggles(m);
  goggles(m, true);
  display(m);
  eyewear(m);
  jaw(m);
  m.cast = true;
}
