import { add, type V } from "@/features/play/people/frames";
import { Sculpt, type Vertex, lerp, TAU, spow, bell, smooth } from "./mesh";
import { spline } from "./weft";
import { ballistic } from "./ballistic";
import { jaw } from "./jaw";
import { eyewear } from "./eyewear";
import { millinery } from "./millinery";

function earpiece(m: Sculpt, side: number, chunky: boolean) {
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
function optics(m: Sculpt, id: "goggles" | "glasses") {
  m.part = id;
  const magnify = id === "goggles";
  for (const side of [-1, 1]) {
    const edge = (a: number, r: number): V => {
      const k = magnify ? 0.69 : 0.88;
      const x = 37 + spow(Math.sin(a), k) * (magnify ? 31 : 27) * r;
      const y = spow(Math.cos(a), k) * (magnify ? 30 : 21) * r;
      return [side * x, (magnify ? 126 : 106) - x * x * 0.0048 + 1.4 * Math.cos(a), 1665 + y];
    };
    const ring = (r: number) => (t: number) => edge(TAU * t, r);
    earpiece(m, side, magnify);
    if (magnify) {
      m.ring(
        "faceglass",
        32,
        7,
        (a, t) => {
          const p = edge(a, t);
          return {
            p: add(p, [0, (1 - t) * 5, 0]),
            uv: [315 + 74 * Math.sin(a) * t, 403 + 52 * Math.cos(a) * t],
          };
        },
        side < 0,
      );
      m.ring(
        "frame",
        29,
        7,
        (a, t) => ({
          p: add(edge(a, 1 + 0.059 * Math.sin(t * Math.PI)), [0, -t * 29, 0]),
        }),
        side < 0,
      );
      m.tube("rubber", 7, 37, ring(1.03), 4.3);
      m.tube("nickel", 6, 34, ring(0.904), 2.3);
      m.tube("led", 6, 20, (t) => edge(lerp(2.74, 4.48, t), 0.78), 1.46);
    } else {
      m.tube("frame", 8, 42, ring(1), 1.84);
      m.tube("nickel", 6, 24, (t) => edge(t * 2.21, 1), 0.84);
      m.stud("nickel", [side * 64, 87, 1668], [5, 3, 3]);
      m.tube("led", 5, 9, (t) => edge(1.01 + t * 0.51, 0.915), 0.52);
    }
  }
  m.tube(
    "frame",
    6,
    17,
    (t) => [lerp(-13, 13, t), magnify ? 125 : 107, 1664 + 5 * Math.sin(Math.PI * t)],
    magnify ? 6.1 : 1.98,
  );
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
  m.patch("canvas", 38, 18, (u, v) => {
    const a = lerp(-1.47, 1.47, u),
      c = Math.cos(a);
    const edge = c * bell(a, 0.27);
    const top = 1652 + 2 * c + 2 * edge;
    const bottom = 1601 - 56 * c;
    const r = 111 + 7 * Math.cos(v * 3.2) + 1.87 * Math.sin(7 * v * Math.PI);
    return {
      p: [72 * Math.sin(a), c * r + 4 * edge, lerp(top, bottom, v)],
      uv: [1193 + 157 * u, 378 + 75 * v],
    };
  });
  for (const side of [-1, 1]) {
    const ear = spline(
      [side * 63, 67, 1651],
      [side * 76, -5, 1669],
      [side * 80, -21, 1634],
      [side * 66, 61, 1575],
    );
    m.tube("rubber", 6, 16, ear, 2.26);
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
  millinery(m);
  hood(m);
  sanitary(m);
  m.cast = false;
  eyepatch(m);
  for (const kind of ["goggles", "glasses"] as const) optics(m, kind);
  display(m);
  eyewear(m);
  jaw(m);
  m.cast = true;
}
