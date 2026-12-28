import { add, mul, unit, type V } from "@/features/play/people/frames";
import { lerp, TAU, type Sculpt, noise } from "./mesh";
import { cap, above, line, radial, ribbon, spline, globe } from "./weft";
import { braids } from "./braids";
import { pinned } from "./pinned";
import { coils } from "./coils";
import { waves } from "./waves";
import { lengths } from "./lengths";
import { mohawk, spikes, undercut } from "./swept";

function crew(m: Sculpt, kind: "crop" | "fade") {
  m.part = "hair-" + kind;
  const rand = noise(kind === "fade" ? 399 : 21);
  const close = kind === "fade";
  const edge = (a: number) =>
    close ? lerp(173, 104, Math.abs(Math.sin(a))) + 31 * (1 - Math.cos(a)) : line(a) - 21;
  cap(m, "wave", close ? 6 : 9, edge, 0.27);
  const count = close ? 59 : 76;
  for (let i = 0; i < 206; i++) {
    const fine = i >= count;
    m.detail = fine;
    const t = ((i % count) + rand()) / count;
    const a = t * TAU + rand() * 0.22;
    const rise = close ? 7 + rand() * 12 : 15 + rand() * 8;
    const start = lerp(46, Math.max(61, edge(a) - 10), rand());
    const drift = (0.18 + 0.29 * rand()) * (rand() < 0.5 ? -1 : 1);
    const curve = spline(
      above(a, start, -3),
      above(a + drift * 0.43, start - 36, rise * 0.71),
      above(a + drift * 0.7, Math.max(28, start - 57), rise),
      add(above(a + drift, start + 19, rise * 0.37), [2, 2, 0]),
    );
    const axis = unit(add(radial(a), [0, 0, 1.16]));
    const w = fine ? 0.18 + 0.52 * rand() : 5.1 + rand() * 10;
    ribbon(
      m,
      curve,
      axis,
      w,
      "straight",
      rand(),
      i % 10 === 0 ? 0.99 : rand() * 0.14,
      0.72,
      [0, 0, rise * 0.54],
      13,
    );
  }
  m.detail = false;
}
function curls(m: Sculpt, afro = false) {
  const rand = noise(afro ? 743 : 1931);
  m.part = afro ? "hair-afro" : "hair-curls";
  const front = afro ? 20 : 12;
  cap(m, "coil", front, (a) => line(a) + 12);
  // Nest smaller tight coils between the larger lobes. Stage and insert
  // retain the same outline. Tiny flyaways only need to survive a close-up.
  for (let tier = 0; tier < 5; tier++) {
    const count = 5 + tier * 4;
    for (let i = 0; i < count; i++) {
      const a = TAU * ((i + 0.33 * tier) / count);
      const t = tier / 5 + rand() * 0.098;
      const at = lerp(29, line(a), t);
      const p = above(a, at, afro ? 34 + rand() * 18 : 13 + rand() * 11);
      const r = (afro ? 30 : 21) * (0.88 + rand() * 0.27) * lerp(1, 0.73, t ** 3);
      const tone = rand() > 0.78 ? 0.48 : 0.03;
      globe(m, p, [r, r * 0.88, r], "coil", tone, rand(), 13, 8);
      if (!m.room) {
        const dir = radial(a);
        for (let j = 0; j < 2; j++) {
          const q = add(p, mul(unit(add(dir, [0, 0, 1 - t])), r * 0.83));
          const offset = TAU * rand(),
            spin = TAU * (1.4 + rand());
          const curve = (u: number): V => {
            const k = u * spin + offset;
            return add(q, [Math.cos(k) * r * 0.47, Math.sin(k) * r * 0.45, (0.67 - u) * r * 1.43]);
          };
          ribbon(m, curve, dir, j ? 0.42 : 2.16, "straight", rand(), tone, 0.66, [0, 0, -3], 18);
        }
      }
    }
  }
}
function tie(m: Sculpt, bun: boolean) {
  const rand = noise(bun ? 9227 : 921);
  m.part = bun ? "hair-bun" : "hair-ponytail";
  const roots = (a: number) =>
    line(a) + 12 * Math.sin(3 * a + 0.2) + 7 * Math.cos(9 * a - 0.82) - 7 * Math.cos(a);
  cap(m, "straight", 5, roots);
  // Tension lines converge at a single fastening behind the crown.
  const at: V = [0, -74, 1768];
  const groups = 68;
  for (let i = 0; i < 167; i++) {
    const fine = i >= groups;
    m.detail = fine;
    const a = TAU * (((i % groups) + rand() * 0.85) / groups);
    const c = Math.cos(a);
    const x = Math.sin(a);
    const path = spline(
      above(a, roots(a) + (fine ? 24 : 11) * rand(), -2.7),
      above(a - 0.05, lerp(115, roots(a), 0.65), 3 + rand() * 3),
      above(a - 0.089, lerp(67, 192, (1 - c) * 0.5), 6 + 6 * rand()),
      [x * 54 - 3, -42, 1752 + 24 * c],
      [x * 19, -66, 1775 + 11 * c],
      at,
    );
    ribbon(
      m,
      path,
      unit([x, c, 0.83]),
      fine ? 0.18 + rand() * 0.61 : 2.95 + rand() * 4.1,
      "straight",
      rand(),
      i % 9 === 0 ? 0.79 : 0,
      0.45,
    );
  }
  m.detail = false;
  for (const z of [0, 6, 10])
    m.tube(z < 6 ? "frame" : "brass", 21, 4, (t) => [0, -67 - 4 * t - z, 1769 + 4 * t + z], 22);
  if (bun) {
    const knot: V = [0, -103, 1796];
    globe(m, knot, [49, 45, 46], "wave", 0.13, rand(), 27, 18);
    for (let i = 0; i < 32; i++) {
      const a = (TAU * i) / 32;
      const curve = (t: number): V => {
        const k = a + t * 3.33;
        const radius = Math.sin(t * Math.PI) * (47 + 3 * Math.sin(5 * a));
        return add(knot, [Math.cos(k) * radius, Math.sin(k) * radius, 46 * Math.cos(t * Math.PI)]);
      };
      ribbon(
        m,
        curve,
        (t) => unit([Math.cos(a + t * 3.33), Math.sin(a + t * 3.33), 0.58]),
        6,
        "straight",
        rand(),
        i % 6 === 0 ? 0.94 : 0,
        0.63,
      );
    }
    // Crossed metal hairsticks.
    for (const s of [-1, 1]) {
      m.tube("nickel", 8, 5, (t) => [s * (68 - 125 * t), -98 + 16 * t, 1838 - 91 * t], 1.85);
      m.stud("brass", [s * 68, -98, 1838], [4.1, 4.1, 6]);
    }
  } else {
    for (let i = 0; i < 62; i++) {
      const fine = i > 31;
      m.detail = fine;
      const a = TAU * rand(),
        s = Math.sin(a),
        c = Math.cos(a);
      const amount = rand() * 0.44 + 0.59;
      const path = spline(
        [s * 12, -66, 1771 + c * 11],
        [s * 27, -113, 1789 + c * 26],
        [s * 39, -149 + c * 16, 1762 + c * 25],
        [s * 43, -162 + c * 36, 1658],
        [s * 41 - 23, -182 + c * 35, 1548],
        [s * 35, -199 + c * 28, 1417 - 102 * amount],
      );
      const scale = lerp(0.63, 1, rand());
      ribbon(
        m,
        (t) => path(t * scale),
        [s, c, 0],
        fine ? 0.31 : 9 + 8 * rand(),
        "straight",
        rand(),
        i % 5 === 0 ? 0.7 : 0.05,
        0.83,
        [4, -28, -94],
        21,
      );
    }
    m.detail = false;
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const end = (s > 0 ? 1618 : 1637) + rand() * 36;
      const side = 65 + rand() * 6;
      const curve = spline(
        above(s * 1.02, 202, 3),
        [s * side, 61 + s * 6, 1694],
        [s * (side + 4.2), 49 + 4 * rand(), 1660],
        [s * (side + 5), 49 + 6 * rand(), end + 6],
        [s * (side + 6), 57 + 6 * rand(), end],
      );
      ribbon(m, curve, [s, 1, 0], i === 1 ? 2.5 : 0.61, "straight", rand(), 0.1);
    }
}

function tuck(m: Sculpt) {
  m.part = "tucked";
  // The occiput and temples remain visible below a short hat. Separate
  // this layer from the crown so it never projects through a cap.
  cap(m, "straight", 3, (a) => line(a) + 17);
  const rnd = noise(73412);
  for (const tail of [false, true]) {
    if (tail) m.part = "tieback";
    for (let i = 0; i < (tail ? 36 : 53); i++) {
      const a = tail ? rnd() * TAU : lerp(1.05, TAU - 1.05, rnd());
      const delta = (rnd() - 0.5) * 0.17;
      const s = Math.sin(a),
        c = Math.cos(a),
        r = rnd();
      const curve = tail
        ? spline(
            [s * 14, -94, 1694],
            [s * 24, -136 + r * 13, 1683],
            [s * 38, -164 + 14 * c, 1632],
            [s * 47, -162 + 29 * c, 1562],
            [s * 49 + 13, -188 + 24 * c, 1476 + 51 * r],
          )
        : spline(
            above(a, 213, -3),
            above(a + delta, 297, 4),
            above(a + delta * 1.7, line(a) - 12, 7),
            above(a + delta * 2, line(a) + r * 68, 2),
          );
      ribbon(
        m,
        curve,
        radial(a),
        tail ? 7.3 : 4,
        "straight",
        r,
        i % 7 === 0 ? 0.94 : 0,
        0.47,
        tail ? [2, -6, -32] : [0, 0, 0],
        11,
      );
    }
  }
}
export function cuts(m: Sculpt) {
  m.joint = "head";
  m.part = "hair-buzz";
  cap(m, "coil", 2.28, (a) => line(a) - 28, 0, "nap");
  tuck(m);
  lengths(m);
  lengths(m, true);
  braids(m);
  mohawk(m);
  undercut(m);
  spikes(m);
  pinned(m);
  for (const style of ["tousled", "swept", "fall"] as const) waves(m, style);
  crew(m, "crop");
  crew(m, "fade");
  for (const full of [false, true]) {
    coils(m, full);
    curls(m, full);
    tie(m, full);
  }
}
