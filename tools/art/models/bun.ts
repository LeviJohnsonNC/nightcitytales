import { add, mul, unit, type V } from "@/features/play/people/frames";
import { TAU, noise, lerp, smooth, type Sculpt } from "./mesh";
import { gather } from "./signatureHair";
import { globe, ribbon, spline } from "./weft";

// Lay the two banks of hair back from a slightly off-centre part.
// Each wave crosses the forehead, dips at the temple and turns inward
// into the binding. The crown and the free ends stay on the head rig.
function sweep(m: Sculpt, side: number, random: () => number) {
  const span = side > 0 ? 1 : 0.82;
  const locks = side > 0 ? 29 : 26;
  for (let i = 0; i < locks * 2; i++) {
    const fine = i >= locks;
    m.detail = fine;
    const u = ((i % locks) + random() * 0.88) / locks;
    const crest = Math.sin(u * Math.PI);
    const peak = random() * 2.9 + (fine ? 4.6 : 0);
    const wave = 3.67 * Math.sin(u * 17 + side * 0.6) + peak;
    const wind = random() * 4 + (fine ? 3 : 0);
    const top = smooth(0.68, 1, u);
    const part = -5 + 3.8 * Math.sin(u * 6) - 12 * top;
    const curl = Math.sin(19 * u + side * 1.2);
    const bend = 4.1 * curl + 0.85 * wind;
    const offset = wind + 3.8 * Math.sin(19 * u + 1.2);
    const crown = 6 * crest + 4 * top;
    const x = (v: number) => -5 + side * span * v;
    const lift = 6 * Math.sin(Math.PI * u * 1.46) + 3 * side;
    const curve = spline(
      [part - side * (3.3 + 11 * u), 85 - 48 * u * u, 1726 + 62 * u],
      [
        part + side * (2 + 7 * u) + 0.5 * curl,
        92 - 51 * u * u + 0.81 * wave,
        1731 + 64 * u + wave * 0.47 + crown,
      ],
      [
        x(16 + 2.8 * crest - 16 * top + 0.72 * bend),
        94 - 63 * u * u + offset,
        1740 + 61 * u + lift + wave + crown,
      ],
      [
        x(34 - 18 * top + 0.9 * bend),
        92 - 64 * u * u + offset,
        1738 + 66 * u + lift + wave * 0.75 + 3 * crest,
      ],
      [x(54 - 19 * top + bend), 80 - 72 * u * u + wind + 2.9 * curl, 1726 + 66 * u + wave + wind],
      [
        x(72 - 24 * top + 0.75 * bend),
        55 - 67 * u * u + 1.47 * wave,
        1725 + 63 * u - 3.2 * crest + wind - 3 * curl,
      ],
      [x(83 - 24 * top + wave), 30 - 50 * u - 18 * top, 1730 + 53 * u + wave + wind + 4 * curl],
      [x(85 - 23 * u + 0.83 * offset), 5 - 53 * u, 1742 + 43 * u + 0.97 * wave + lift],
      [x(74 - 24 * u + wind), -30 - 34 * u - wave, 1752 + 36 * u + offset],
      [x(51 - 22 * u), -60 - 16 * u, 1760 + 20 * u + wave],
      [x(18 - 11 * u), -83, 1772],
    );
    const width = 3.58 + 2.67 * random();
    const outward = (t: number): V =>
      unit([
        side * smooth(0.1, 0.68, t) * (0.98 - 0.48 * u),
        0.95 - 1.55 * t,
        0.22 + 0.92 * u + 0.43 * t,
      ]);
    ribbon(
      m,
      (t) => {
        const p = curve(t);
        const loft = Math.sin(t * Math.PI) * (fine ? 3.7 : 0.93);
        const a = 19 * t + 13.3 * u;
        return add(p, [
          side * loft * Math.cos(a),
          loft * (0.56 + Math.sin(a)),
          loft * Math.sin(a - 0.21),
        ]);
      },
      outward,
      fine ? 0.12 + 0.21 * random() : (t) => width * (0.035 + 0.97 * Math.sin(Math.PI * t) ** 0.52),
      "straight",
      random(),
      i % 8 === 4 ? 0.74 : 0.018,
      0.44,
      [0, 0, -1],
      m.room ? 28 : 36,
    );
  }
  m.detail = false;
  // A loose S curl and fine split ends can swing in front of the ear.
  for (let i = 0; i < 27; i++) {
    const r = random();
    const length = side > 0 ? 1614 + 17 * r : 1623 + 16 * r;
    const end = side * (66 + 10 * r);
    const roll = 8.8 * random();
    const curve = spline(
      [side * 39, 74, 1742],
      [side * (49 + roll), 72 + 5 * r, 1723],
      [side * (51 + roll), 75 + 6 * r, 1707],
      [side * (54 + roll), 75 + roll * 0.64, 1689 + 7 * r],
      [side * (61 + roll), 71 + 4 * r, 1670 + 7 * r],
      [side * (66 + roll), 66 + 5 * r, 1653 + 8 * r],
      [end + side * 1.28, 64 + roll, length + 11],
      [end - side * (3 - 4 * r), 69 + roll, length - 4],
    );
    m.detail = i > 2;
    ribbon(
      m,
      curve,
      [side, 0.84, 0],
      i < 3 ? 1.63 + 0.91 * r : 0.119 + 0.206 * r,
      "straight",
      random(),
      0.14,
      0.47,
      [side * 4, 5, -13],
      21,
    );
  }
  m.detail = false;
}

function hairstick(m: Sculpt, side: number) {
  const axis = unit([-side, 0.117, -0.699]);
  const at = (d: number): V => add([side * 74, -68, 1828 + side * 2], mul(axis, d));
  m.tube(
    "brushed",
    12,
    6,
    (t) => at(154 * t),
    (t) => 2.64 - 1.31 * t,
    (t) => ({ uv: [t * 154, 0, 0, 0, 0.48] }),
  );
  m.tube("frame", 11, 6, (t) => at(17 * t), 3.37);
  m.stud("brushed", at(0), [5.73, 5.73, 5.73], { uv: [0, 0, 0, 0, 0.63] });
  for (const d of [3.4, 7.2, 14.6, 16.8]) {
    m.detail = d === 7.2 || d === 16.8;
    m.tube(
      d === 3.4 ? "frame" : "nickel",
      12,
      4,
      (t) => at(d + 1.48 * t),
      (t) => 3.46 + 0.77 * Math.sin(t * Math.PI),
    );
  }
  m.detail = false;
}

export function bun(m: Sculpt) {
  const random = noise(9227);
  m.part = "hair-bun";
  gather(m, [0, -76, 1771], random, "bun");
  for (const side of [-1, 1]) sweep(m, side, random);
  // Overlapping twists wrap around a compact centre, entering and
  // leaving through the tie. Pull a few ends away from the contour.
  const centre: V = [0, -98, 1794];
  globe(m, centre, [44, 37, 40], "straight", 0.08, random(), 30, 22);
  for (let i = 0; i < 115; i++) {
    const fine = i >= 39;
    m.detail = fine;
    const phase = ((i + random() * 0.61) * TAU) / 39;
    const lift = (fine ? 2 + 13 * random() : 0) + 5 * random();
    const height = 47 + 4 * Math.sin(phase * 5) + 0.59 * lift;
    const angle = (t: number) =>
      phase +
      2.05 * t +
      (fine ? 0.14 * Math.sin(phase * 7 + t * 17) : 0) +
      0.21 * Math.sin(7 * t + phase * 3) +
      0.093 * Math.sin(13 * t + phase);
    const width = 48 + 4.2 * Math.sin(phase * 6) + lift;
    const at = (t: number): V => {
      const a = angle(t);
      const r = Math.sin(t * Math.PI) ** 0.77 * width;
      return add(centre, [
        Math.cos(a) * r,
        Math.sin(a) * r * 0.89 + 9 * t,
        height * Math.cos(Math.PI * t) - 3 + 3.2 * Math.sin(a * 2) + lift * 0.33 * Math.cos(a * 5),
      ]);
    };
    const out = (t: number): V => unit([Math.cos(angle(t)), Math.sin(angle(t)), 1.3 - 2.6 * t]);
    ribbon(
      m,
      at,
      out,
      fine ? 0.115 + 0.22 * random() : lerp(5.8, 8.3, random()),
      "straight",
      random(),
      i % 10 === 4 ? 0.81 : 0.016,
      0.48,
      [0, -1, 2],
      m.room ? 18 : 23,
    );
  }
  m.detail = false;
  for (const side of [-1, 1]) hairstick(m, side);
}
