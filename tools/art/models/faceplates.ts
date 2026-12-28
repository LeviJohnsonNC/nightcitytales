import { add, mul, unit, type V } from "@/features/play/people/frames";
import { type Sculpt, lerp, smooth, TAU } from "./mesh";
import { drum, panel } from "./chassis";
import { spline } from "./weft";
import { helmetSurface } from "./ballistic";
import { hardhat } from "./millinery";

// The four masked fighters keep their issued helmets, shields and filters.
// Fit the hardware to their existing rails so the silhouette reads even
// when the light in the room makes their uniform colours look alike.
function gunner(m: Sculpt) {
  m.part = "helm-sight";
  const at = (y: number): V => [37, y, 1669];
  const cable = spline(
    [88, -15, 1688],
    [105, 18, 1679],
    [90, 88, 1672],
    [74, 117, 1677],
    [55, 127, 1679],
  );
  m.tube("rubber", 9, 19, cable, 6.2);
  m.tube("hatEdge", 6, 19, (t) => add(cable(t), [3, 0, 4.5]), 1.62);
  panel(m, "laminate", [75, 92, 1677], [24, 48, 25], 5, -4, -0.23);
  drum(m, "frame", at(99), at(131), 30, 33, 30);
  drum(m, "laminate", at(128), at(148), 34, 32, 27);
  drum(m, "hatEdge", at(146), at(149), 31, 31, 26);
  drum(m, "rubber", at(148), at(152), 28, 25, 25);
  m.ring(
    "prism",
    36,
    7,
    (a, t) => {
      const x = t * Math.sin(a),
        z = t * Math.cos(a);
      return {
        p: add(at(156 - 4 * t * t), [22 * x, 0, 22 * z]),
        normal: unit([0.4 * x, 1, 0.4 * z]),
        uv: [100 + 100 * x, 100 + 100 * z, 1, 0, 0],
      };
    },
    true,
  );
  panel(m, "frame", [36, 113, 1714], [22, 24, 38], 3);
  panel(m, "hatEdge", [36, 126, 1713], [11, 3, 17], 1.3);
  for (const s of [-1, 1])
    drum(m, "nickel", [37 + s * 27, 144, 1669], [37 + s * 27, 151, 1669], 2.14);
  // Grooves on the focusing ring and a pair of recessed fasteners.
  drum(m, "frame", at(134), at(137), 34, 34, 29);
  drum(m, "rubber", at(140), at(142), 33.5, 33.5, 29);
  if (!m.room)
    for (let i = 0; i < 17; i++) {
      const a = (i * TAU) / 17;
      const root = add(at(128), [Math.cos(a) * 33, 0, Math.sin(a) * 33]);
      m.tube("nickel", 4, 2, (t) => add(root, [0, t * 5, 0]), 0.71);
    }
  for (const s of [-1, 1])
    drum(m, "nickel", [s * 11 + 36, 124, 1712], [s * 11 + 36, 127, 1712], 2.8, 2.4, 6);
  const comm = spline([-95, -52, 1669], [-101, -61, 1698], [-104, -78, 1771], [-108, -98, 1829]);
  m.tube("frame", 8, 15, comm, (t) => lerp(5, 1.55, smooth(0.08, 0.49, t)));
  m.tube("hatEdge", 6, 3, (t) => comm(0.75 + t * 0.12), 2.3);
}

function breacher(m: Sculpt) {
  m.part = "helm-brow";
  // A laminated brow with two inset slits, swept into the ear cups.
  const brow = (u: number, t: number, h = 0) => {
    const a = lerp(-1.43, 1.43, u);
    const rise = 41 * Math.pow(Math.abs(2 * u - 1), 0.73);
    return helmetSurface(a, lerp(235, 396, t) - rise, 10 + 6 * t + h).p;
  };
  m.patch("laminate", 44, 11, (u, t) => ({ p: brow(u, t) }));
  for (const t of [0, 1]) m.tube("frame", 7, 46, (u) => brow(u, t), t ? 4.3 : 3.1);
  for (const s of [-1, 1]) {
    const line = (t: number) => 0.5 + s * (0.024 + 0.344 * t);
    m.tube("frame", 8, 16, (t) => brow(line(t), 0.21, 1.4), 4.3);
    m.tube("hatEdge", 7, 16, (t) => brow(line(t), 0.21, 3.82), 1.84);
    m.tube("ink", 8, 16, (t) => brow(line(t), 0.74, 1.3), 6.2);
    m.tube("led", 7, 18, (t) => brow(line(t), 0.74, 5.73), 2.18);
    const side = s === 1 ? 1 : 0;
    m.tube("frame", 7, 18, (t) => brow(side, t), 4.5);
    m.tube("frame", 6, 14, (t) => brow(line(0.84 + 0.104 * t), t), 2.18);
    m.tube("frame", 6, 14, (t) => brow(line(0.21 - 0.069 * t), t), 1.34);
    for (let k = 0; k < 3; k++) {
      m.tube(
        "hatEdge",
        6,
        8,
        (t) => brow(line(1.06 + 0.031 * t + k * 0.061), 0.22 + 0.35 * t, 2),
        1.9,
      );
    }
    for (const t of [0.045, 0.787, 0.971])
      m.stud("nickel", brow(line(t), 0.46, 2), [2.74, 2.74, 2.74], {}, 7);
    const flank = (u: number, t: number, offset = 0) =>
      helmetSurface(s * (0.33 + u * 1.15), lerp(556 - 122 * u, 774 - 163 * u, t), 7 + offset).p;
    m.patch("laminate", 19, 10, (u, t) => ({ p: flank(u, t) }), false, s < 0);
    m.tube("hatEdge", 7, 17, (u) => flank(u, 0.067, 2.6), 2.06);
    for (const t of [0.38, 0.57, 0.76]) {
      m.tube("rubber", 6, 10, (u) => flank(0.29 + 0.62 * u, t, 1.1), 3.8);
      m.tube("nickel", 5, 12, (u) => flank(0.29 + 0.62 * u, t - 0.056, 3.1), 1.17);
    }
    m.tube("frame", 7, 16, (t) => flank(0.017, t), 3.6);
    m.tube("frame", 7, 16, (t) => flank(0.99, t), 3.6);
    for (const t of [0.26, 0.77]) m.stud("nickel", flank(0.125, t, 1.2), [2.47, 2.47, 2.47], {}, 7);
    m.tube("frame", 7, 22, (u) => flank(u, 1), 3.8);
  }
}

// Small embossed fittings wrap to the steel, including the seam at
// which the smoked face shield hinges out of the way.
function workLight(m: Sculpt, heat: boolean) {
  drum(m, "frame", [0, 108, 1743], [0, 115, 1743], 16, 14, 17);
  drum(m, "ink", [0, 114, 1743], [0, 116, 1743], 11, 11, 17);
  for (const z of [-4, 0, 4])
    m.tube(
      z === 0 ? "led" : "hatEdge",
      6,
      3,
      (t) => [lerp(-8, 8, t), 117, 1743 + z],
      z === 0 ? 1.8 : 1.07,
    );
  for (const s of [-1, 1]) {
    for (const t of [0.69, 0.814]) {
      const bend = (u: number) => hardhat(s * lerp(0.57, 2.47, u), t, 2);
      m.tube("frame", 6, 23, bend, 2.24);
    }
    for (let k = 0; k < 3; k++)
      m.tube(
        heat ? "hatEdge" : "frame",
        6,
        9,
        (u) => hardhat(s * (0.78 + 0.124 * k + 0.133 * u), lerp(0.64, 0.85, u), 4.5),
        2.73,
      );
    for (const a of [0.623, 1.34, 1.92, 2.45])
      m.stud("nickel", hardhat(s * a, 0.75, 3), [2.77, 2.77, 2.77], {}, 7);
  }
}

function welding(m: Sculpt) {
  m.part = "helm-arc";
  workLight(m, false);
  // Hinged welding shutter, protective lens and a set of diagonal
  // hazard stripes. The jaw of the respirator extends below it.
  for (const s of [-1, 1]) {
    panel(m, "frame", [s * 85, 67, 1683], [16, 117, 31], 5, -29);
    drum(m, "laminate", [s * 75, 22, 1693], [s * 102, 22, 1693], 24, 20);
    drum(m, "rubber", [s * 101, 22, 1693], [s * 105, 22, 1693], 15, 14, 15);
    drum(m, "nickel", [s * 104, 22, 1693], [s * 109, 22, 1693], 10, 9, 6);
    drum(m, "ink", [s * 109, 22, 1693], [s * 110, 22, 1693], 5, 4, 6);
    panel(m, "laminate", [s * 92, 74, 1680], [7, 74, 19], 3, -19);
    panel(m, "hatEdge", [s * 95, 74, 1680], [3, 61, 5], 1, -16);
    panel(m, "laminate", [s * 82, 123, 1669], [16, 23, 62], 5);
  }
  panel(m, "laminate", [0, 122, 1677], [169, 29, 86], 11, 6);
  panel(m, "frame", [0, 137, 1681], [148, 12, 53], 6);
  panel(m, "rubber", [0, 145, 1681], [138, 8, 43], 3);
  m.patch("prism", 23, 7, (u, t) => ({
    p: [lerp(-62, 62, u), 150 + 3 * Math.sin(u * Math.PI), lerp(1696, 1666, t)],
    uv: [200 * u, 200 * t, 0, 0, 0],
  }));
  m.tube("led", 6, 18, (t) => [lerp(-55, 55, t), 151 + 3 * Math.sin(t * Math.PI), 1673], 1.79);
  panel(m, "frame", [0, 138, 1716], [128, 4, 6], 1);
  for (const side of [-1, 1]) {
    panel(m, "nickel", [side * 61, 148, 1681], [4, 6, 34], 2);
    for (let k = 0; k < 4; k++)
      panel(m, "hatEdge", [side * (45 - k * 3), 154, 1686], [1.4, 1.7, 6 - (k % 2) * 3], 0.6);
  }
  for (let i = -5; i <= 5; i++) panel(m, "frame", [i * 12, 137, 1645], [6, 3, 16], 1.37, 0, -0.49);
  for (const s of [-1, 1]) {
    panel(m, "hatEdge", [s * 72, 134, 1679], [6, 8, 32], 2);
    for (const z of [1647, 1708]) drum(m, "nickel", [s * 72, 132, z], [s * 72, 139, z], 3, 3, 6);
  }
}

function filters(m: Sculpt) {
  m.part = "helm-smoke";
  workLight(m, true);
  // Two heat shields stand clear of the vents. Recess the hose into a
  // swivelling elbow so it turns with the wearer.
  for (const s of [-1, 1]) {
    const axis = unit([s * 0.82, 0.76, 0.13]);
    const rise = unit([-s * 0.08, -0.08, 1]);
    const at = (d: number): V => add([s * 58, 72, 1607], mul(axis, d));
    drum(m, "frame", at(-9), at(33), 29, 35, 26);
    drum(m, "laminate", at(22), at(47), 36, 31, 28);
    drum(m, "hatEdge", at(30), at(35), 37, 36, 26);
    drum(m, "frame", at(37), at(42), 34.5, 34, 32);
    drum(m, "nickel", at(40), at(41), 34.8, 34.8, 32);
    drum(m, "rubber", at(46), at(53), 29, 26, 25);
    drum(m, "led", at(52), at(54), 22, 22, 22);
    drum(m, "ink", at(53), at(55), 18, 18, 21);
    for (let i = -2; i <= 2; i++) {
      const p = add(at(55), mul(rise, i * 5.2));
      const side: V = [s * (12 - Math.abs(i)), -13 + Math.abs(i), 0];
      m.tube("nickel", 6, 3, (t) => add(p, mul(side, t * 2 - 1)), 1.2);
    }
    const hose = spline(
      [s * 81, 89, 1602],
      [s * 106, 64, 1594],
      [s * 109, 4, 1583],
      [s * 88, -55, 1597],
      [s * 51, -78, 1640],
    );
    m.tube("rubber", 9, 31, hose, (t) => 11 + 1.1 * Math.sin(t * 83));
    for (let j = 0; j < 10; j++) {
      const t = j * 0.084 + 0.071;
      m.tube(j === 1 || j === 8 ? "hatEdge" : "frame", 8, 3, (u) => hose(t + 0.024 * u), 12.03);
    }
    panel(m, "laminate", [s * 86, -19, 1662], [30, 48, 84], 9, -12);
    drum(m, "frame", [s * 99, -19, 1666], [s * 104, -19, 1666], 22, 19, 18);
    drum(m, "hatEdge", [s * 103, -19, 1666], [s * 106, -19, 1666], 17, 16, 18);
    drum(m, "ink", [s * 105, -19, 1666], [s * 107, -19, 1666], 13, 13, 18);
    for (let i = -2; i <= 2; i++)
      panel(m, "nickel", [s * 108, -19 + i * 4, 1666], [2, 1.7, 13 - (i % 2) * 3], 0.52);
    panel(m, "frame", [s * 88, 11, 1664], [25, 25, 66], 6);
    for (let i = 0; i < 3; i++) panel(m, "led", [s * 88, 25, 1656 + 9 * i], [12, 4, 3], 1.4);
  }
}

export function faceplates(m: Sculpt) {
  m.joint = "head";
  gunner(m);
  breacher(m);
  welding(m);
  filters(m);
}
