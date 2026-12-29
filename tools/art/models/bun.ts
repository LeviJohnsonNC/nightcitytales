import { add, mul, unit, type V } from "@/features/play/people/frames";
import { TAU, bell, noise, lerp, smooth, type Sculpt } from "./mesh";
import { gather, bunLine } from "./signatureHair";
import { above, globe, ribbon } from "./weft";

// A relaxed cubic strand bends through a bank of guides without
// forming elbows at every change of direction. Repeat each end guide
// to hold the part and tuck the last segment inside the binding.
function comb(...guides: V[]) {
  const knots = [guides[0]!, ...guides, guides[guides.length - 1]!];
  return (t: number): V => {
    const u = t * (knots.length - 3);
    const i = Math.min(knots.length - 4, Math.floor(u));
    const s = u - i,
      r = 1 - s;
    const from = add(mul(knots[i]!, r ** 3), mul(knots[i + 1]!, 4 - 6 * s * s + 3 * s ** 3));
    const to = add(mul(knots[i + 2]!, 4 - 6 * r * r + 3 * r ** 3), mul(knots[i + 3]!, s ** 3));
    return mul(add(from, to), 1 / 6);
  };
}

// Short lifted locks follow the temple back to the tie. These bridge
// the swept front and gathered back without covering the undercut.
function temples(m: Sculpt, side: number, random: () => number) {
  const count = 23;
  for (let i = 0; i < count; i++) {
    const a = side * (0.04 + ((i + random() * 0.8) * 1.77) / count);
    const drift = 0.22 * random();
    const root = bunLine(a) + 6 * random();
    const turn = smooth(0.04, 1.91, Math.abs(a));
    const arc = side * (1.97 - Math.abs(a)) * 0.56;
    const rear = (t: number) => a + arc * t;
    const lift = 7 + 9 * random();
    const path = comb(
      above(a, root + 1, -4.2),
      above(a + side * 0.025, root - 13, -0.2),
      above(rear(0.14 + drift * 0.18), root - 30, lift * 0.53),
      above(rear(0.41 + drift * 0.36), root - 49, lift + 2),
      above(rear(0.81 + drift * 0.43), root - 77, lift + 2.7),
      [side * (76 - 8 * turn), 30 - 84 * turn, 1742 + lift - 16 * turn],
      [side * (74 - 23 * turn), -26 - 52 * turn, 1757 + lift - 7 * turn],
      [side * 36, -72, 1773],
      [side * 14, -83, 1771],
    );
    ribbon(
      m,
      path,
      (t) => unit([side, Math.cos(a) - 1.28 * t, 0.2 + 0.71 * t]),
      (t) => (3.28 + drift * 7) * smooth(0.07, 0.37, t) * Math.sin(Math.PI * t) ** 0.65 + 0.025,
      "straight",
      random(),
      i % 9 === 7 ? 0.41 : 0,
      0.46,
      [0, 0, 0],
      m.room ? 25 : 29,
    );
  }
}

// Pull the roots up from a shallow, off-centre part. A few centimetres
// from the front they fold over, dip and tuck into the gathered hair.
// Neighbouring locks share the large wave but cross at the crests.
function sweep(m: Sculpt, side: number, random: () => number) {
  const locks = side > 0 ? 33 : 27;
  for (let i = 0; i < locks * 2; i++) {
    const fine = i >= locks;
    m.detail = fine;
    const u = ((i % locks) + random() * 0.92) / locks;
    const crest = Math.sin(u * Math.PI);
    const high = smooth(0.57, 1, u);
    const sway = Math.sin(u * 14.6 + side * 0.67);
    const group = Math.cos(u * 17 + side * 1.28);
    const wind = random() * 6 - 2;
    const loft = fine ? 3 + 5 * random() : 0;
    const lift = 5 * sway + wind + loft;
    const part = -5 + 5 * sway - high * 17;
    const roll = (side > 0 ? 0.83 : 0.37) * smooth(0.14, 0.95, u);
    const x = (v: number) => -4 + side * (side > 0 ? 1.04 : 0.93) * v;
    const rise = 58 * u + 7 * crest + (side > 0 ? 1 : -1);
    const back = 53 * u * u;
    const curl = Math.sin(26 * u + side * 0.7) + 0.42 * wind;
    const bank = 0.7 * lift + 2.8 * group;
    const low = 1 - smooth(0.08, 0.57, u);
    const curve = comb(
      [part - side * (0.7 + 3 * u), 76 - back * 0.94, 1733 + 47 * u],
      [part + side * (0.4 + 2 * crest), 92 - back + wind * 0.5, 1734 + rise * 0.83 + lift * 0.31],
      [
        x(18 + 8 * group - 23 * high + 2 * curl - 14 * roll),
        100 - back + lift * 0.92 + 2 * curl + 6 * roll,
        1745 + rise + lift + 4 * group + 8 * roll,
      ],
      [
        x(34 + 9 * sway - 18 * high - 19 * roll),
        96 - back + 5 * group + wind + loft + 7 * roll,
        1745 + rise + lift + 2 * curl + 9 * roll,
      ],
      [
        x(48 + 8 * group - 22 * high - 8 * roll),
        84 - back - 7 * sway + loft + wind + 7 * roll,
        1736 + rise + lift - 2.4 * curl + 4 * roll,
      ],
      [
        x(66 + 7 * group - 22 * high + wind),
        62 - back - 9 * sway + 1.41 * loft + 5 * roll,
        1727 + rise * 0.97 + lift - 5 * group - 3.8 * curl,
      ],
      [
        x(77 + lift - 27 * high),
        38 - back - 7 * sway + bank * 0.71,
        1731 + rise * 0.9 + lift - 3 * group + 1.8 * curl,
      ],
      [
        x(81 + wind + loft - 19 * u + 5 * sway),
        2 - 52 * u,
        1739 + rise * 0.81 + 2.2 * lift + 8 * group,
      ],
      [x(75 + 4 * group - 19 * u + loft), -25 - 39 * u + lift, 1751 + rise * 0.64 + lift],
      [x(59 - 18 * u), -55 - 19 * u, 1758 + 32 * u + lift],
      [x(23 - 11 * u), -83, 1773],
    );
    const width = 3.64 + 2.3 * random();
    const phase = 19 * u + side * 1.62 + wind;
    ribbon(
      m,
      (t) => {
        const bank = Math.sin(phase + 7.3 * t);
        const turn = Math.cos(phase - 8.6 * t);
        const wave = (fine ? 7.1 : 4.8) * Math.sin(t * Math.PI);
        return add(curve(t), [
          side * wave * turn,
          wave * bank + 2 * low * Math.cos(11 * t + curl),
          wave * (bank + 0.73 * turn) - low * 3.4,
        ]);
      },
      (t) =>
        unit([side * smooth(0.16, 0.66, t) * (0.98 - 0.28 * u), 1 - 1.53 * t, 0.23 + u + 0.43 * t]),
      fine
        ? 0.127 + 0.293 * random()
        : (t) => width * (0.013 + 0.95 * Math.sin(Math.PI * t) ** 0.64),
      "straight",
      random(),
      i % 8 === 4 ? 0.74 : 0.018,
      0.32,
      [0, 0, 0],
      m.room ? 31 : 36,
      "strand",
      { combed: i % 3 !== 0 },
    );
  }
  m.detail = false;
  brokenWaves(m, side);
  // A loose S curl and fine split ends can swing in front of the ear.
  for (let i = 0; i < 22; i++) {
    const r = random();
    const length = (side > 0 ? 1603 : 1615) + 25 * r + 9 * Math.sin(i);
    const end = side * (62 + 11.6 * r);
    const roll = 6 * random() + 3 * r;
    const tail = 9.4 * Math.cos(i * 2.4);
    const curve = comb(
      [side * 39, 74, 1742],
      [side * (49 + roll), 72 + 5 * r, 1723],
      [side * (49 + roll), 76 + 7 * r, 1707],
      [side * (52 + roll + tail * 0.24), 77 + roll * 0.74, 1689 + 7 * r],
      [side * (64 + roll + 0.12 * tail), 74 + 9 * r, 1668 + 6 * r],
      [side * (68 + roll + tail * 0.24), 68 + 8 * r, 1641 + 8 * r],
      [end + side * (2 + 0.65 * tail), 66 + roll, length + 12],
      [end - side * (9 - 8 * r + 0.58 * tail), 68 + roll, length - 5],
    );
    m.detail = i > 2;
    ribbon(
      m,
      curve,
      [side, 0.84, 0],
      i < 3 ? 1.17 + 0.66 * r : 0.113 + 0.217 * r,
      "straight",
      random(),
      0.14,
      0.47,
      [side * 4, 6, -14],
      m.room ? 29 : 33,
    );
  }
  m.detail = false;
}

// Shorter hairs escape the larger waves at the part and curl back
// through the next clump. Keep them out of the room shadow map.
function brokenWaves(m: Sculpt, side: number) {
  const strand = noise(side > 0 ? 1863 : 7661);
  const cast = m.cast;
  m.cast = false;
  for (let i = 0; i < 51; i++) {
    const u = ((i % 13) + strand()) / 13;
    const fine = i >= 11;
    m.detail = fine;
    if (fine && m.room) continue;
    const loft = strand() * 5;
    const bank = Math.sin(u * 13 - 1);
    const turn = Math.cos(u * 15 + side);
    const dip = Math.sin(u * 16 + side);
    const dy = u * u * 53;
    const dz = u * 65 + 2.2 * loft;
    const wide = side > 0 ? 1 : 0.95;
    const path = comb(
      [side * (u * 10 - 2), 79 - dy, 1732 + u * 51],
      [side * (2 + 7 * dip), 95 - dy, 1741 + dz + 3 * turn],
      [side * (23 + 10 * bank - 11 * u), 104 - dy + 5 * turn, 1748 + dz + 3 * dip],
      [side * (44 + 11 * turn - 13 * u), 97 - dy + 2.1 * loft, 1737 + dz - 3 * turn],
      [side * (67 - 14 * u + 4 * bank) * wide, 79 - dy + 4 * turn, 1719 + dz - 6 * bank],
      [side * (76 - 11 * u + 7 * dip + 2 * loft) * wide, 58 - dy, 1728 + dz + 13 * dip],
      [side * (85 + loft - 17 * u + 9 * dip), 19 - dy, 1732 + dz * 0.73 + 16 * dip],
      [side * (78 - 20 * u + 4 * bank), -22 - dy * 0.53, 1753 + dz * 0.5 + 7 * bank],
      [side * 39, -64, 1771],
    );
    ribbon(
      m,
      path,
      (t) => unit([side * smooth(0.19, 0.65, t), 1 - 1.23 * t, 0.36 + 0.6 * u]),
      fine ? 0.087 + strand() * 0.257 : 0.86 + 1.34 * strand(),
      "straight",
      strand(),
      0,
      0.37,
      [0, 0, 0],
      m.room ? 25 : 29,
    );
  }
  m.detail = false;
  m.cast = cast;
}

function hairstick(m: Sculpt, side: number) {
  const axis = unit([-side, 0.117, -0.699]);
  const at = (d: number): V => add([side * 82, -68, 1829 + side * 2], mul(axis, d));
  m.tube(
    "brushed",
    12,
    6,
    (t) => at(154 * t),
    (t) => 2.64 - 1.31 * t,
    (t) => ({ uv: [t * 154, 0, 0, 0, 0.48] }),
  );
  m.tube("frame", 11, 6, (t) => at(17 * t), 3.37);
  m.stud("brushed", at(0), [6, 6, 6], { uv: [0, 0, 0, 0, 0.87] }, 14);
  m.tube("nickel", 12, 4, (t) => at(-1.5 + 1.4 * t), 6.1);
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
  for (const side of [-1, 1]) {
    temples(m, side, random);
    sweep(m, side, random);
  }
  // Overlapping twists wrap around a compact centre, entering and
  // leaving through the tie. Pull a few ends away from the contour.
  const centre: V = [3, -98, 1794];
  globe(m, centre, [38, 33, 37], "straight", 0.08, random(), 30, 22);
  for (let i = 0; i < 130; i++) {
    const fine = i >= 39;
    m.detail = fine;
    const phase = ((i + random() * 0.61) * TAU) / 39;
    const lift = (fine ? 4 + 13 * random() : 0) + 5 * random();
    const height = 45 + 3.8 * Math.sin(phase * 5) + 0.5 * lift;
    const angle = (t: number) =>
      phase +
      3.74 * t +
      (fine ? 0.14 * Math.sin(phase * 7 + t * 17) : 0) +
      0.25 * Math.sin(8.33 * t + phase * 3) +
      0.12 * Math.sin(14.7 * t + phase);
    const width = 49 + 7.2 * Math.sin(phase * 6) + lift;
    const at = (t: number): V => {
      const a = angle(t);
      const r = Math.sin(t * Math.PI) ** 0.74 * width;
      return add(centre, [
        Math.cos(a) * r * 1.03 + 7.8 * Math.cos(6.3 * t),
        Math.sin(a) * r * 0.95 + 9 * t + 9 * Math.sin(6.3 * t),
        height * Math.cos(Math.PI * t) -
          3 +
          Math.sin(Math.PI * t) * (7.2 * Math.sin(a * 2 + phase) + lift * 0.26 * Math.cos(a * 5)),
      ]);
    };
    const out = (t: number): V => unit([Math.cos(angle(t)), Math.sin(angle(t)), 1.3 - 2.6 * t]);
    ribbon(
      m,
      at,
      out,
      fine ? 0.146 + 0.246 * random() : lerp(4.46, 7.26, random()),
      "straight",
      random(),
      i % 10 === 4 ? 0.81 : 0.016,
      0.48,
      [0, -1, 2],
      m.room ? 27 : 32,
    );
  }
  m.detail = false;
  for (const side of [-1, 1]) hairstick(m, side);
}
