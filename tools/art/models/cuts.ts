import { add, mul, unit, type V } from "@/features/play/people/frames";
import { bell, smooth, lerp, TAU, type Sculpt, noise } from "./mesh";
import { cap, above, line, radial, ribbon, spline, globe, uv } from "./weft";
import { bun } from "./bun";
import { gather } from "./signatureHair";
import { braids } from "./braids";
import { pinned } from "./pinned";
import { sidepart } from "./sidepart";
import { coils } from "./coils";
import { waves, edge as babyHair } from "./waves";
import { lengths } from "./lengths";
import { mohawk, spikes, undercut } from "./swept";

function shortLine(a: number) {
  const c = Math.cos(a);
  const temple = 94 * smooth(0.89, 0.1, c) - 19 * smooth(0.02, -0.65, c);
  const nape = smooth(-0.23, -0.93, c);
  return (
    192 +
    temple +
    244 * nape +
    12 * bell(Math.sin(a), 0.27) +
    5 * Math.sin(a * 7) +
    3 * Math.sin(a * 13)
  );
}
function crew(m: Sculpt, kind: "crop" | "fade") {
  m.part = "hair-" + kind;
  const rand = noise(kind === "fade" ? 399 : 21);
  const close = kind === "fade";
  const edge = (a: number) =>
    close
      ? lerp(191, 115, Math.abs(Math.sin(a))) + 33 * (1 - Math.cos(a)) + 5 * Math.cos(a * 9)
      : shortLine(a);
  cap(m, "wave", close ? 5 : 6, edge, 0.27);
  babyHair(m, edge, close ? 279 : 118, Math.PI);
  // Comb the fade into the thicker wave with shorter, fine overlapping
  // tips. Leave the shaved tracks and the area above the ear visible.
  if (!m.room) {
    m.detail = true;
    const texture = noise(close ? 111 : 87);
    for (let i = 0; i < 165; i++) {
      const a = ((i + texture()) * TAU) / 165 - Math.PI;
      const drop = (close ? 21 : 14) * texture() + 3;
      const w = 0.17 + 0.86 * texture();
      const k = 0.06 + 0.18 * texture();
      const path = spline(
        above(a, edge(a) + drop, -0.6),
        above(a + k * 0.17, edge(a) - 1, 2.9),
        above(a + k * 0.51, edge(a) - 12, 6.1),
        above(a + k, edge(a) - 25, 4),
      );
      ribbon(m, path, radial(a), w, "wave", texture(), 0, 0.42, [0, 0, 0], 7);
    }
    m.detail = false;
  }
  // Short hair is combed across the skull. Let each tier overlap the
  // roots of the one below it, with a few counter-clockwise curls.
  for (let tier = 0; tier < 5; tier++) {
    const count = [47, 42, 34, 25, 13][tier]!;
    for (let i = 0; i < count; i++) {
      const a = ((i + rand() * 0.72) * TAU) / count;
      const u = tier / 5 + 0.17 * rand();
      const high = (close ? 6 : 8) + rand() * 7 + 7 * smooth(0.12, 0.91, Math.cos(a)) * (1 - u);
      const span = (0.39 + rand() * 0.57) * (rand() < 0.26 ? -1 : 1);
      const offset = rand() * TAU;
      const fall = (rand() - 0.27) * (close ? 55 : 85);
      const wave = rand() * 0.096;
      const angle = (t: number) => a + span * (t - 0.33) + wave * Math.sin(6.28 * t + offset);
      const row = (t: number) =>
        lerp(edge(angle(t)) - 13, 37, u) + fall * (t - 0.53) + 12 * Math.sin(9 * t + offset);
      const bend = (t: number): V => {
        const y = Math.max(28, row(t));
        const k = angle(t);
        const rise = high * Math.sin(Math.PI * t) ** 0.71 + 2.42 * Math.sin(7.3 * t + offset) - 2.7;
        return above(k, y, rise);
      };
      const knots = Array.from({ length: 7 }, (_, i) => bend(i / 6));
      const path = spline(...knots);
      const out = (t: number) => unit(add(radial(angle(t)), [0, 0, 0.4 + u * 1.74]));
      const w = 1.6 + rand() * (close ? 4.8 : 6.5);
      ribbon(
        m,
        path,
        out,
        w,
        "wave",
        rand(),
        i % 7 === 3 ? 0.81 : rand() * 0.13,
        0.71,
        [0, 0, high * 0.44],
        12,
      );
      if (i % 2 === 0) {
        m.detail = true;
        const dy = rand() * 9 - 4.5;
        const dx = rand() * 6 - 3;
        const loose = (t: number) =>
          add(path(t), mul(out(t), Math.sin(Math.PI * t) * (w * 0.81 + 2.57) + t * 1.75));
        ribbon(
          m,
          (t) => add(loose(t), [dx, dy, 1.4 * t]),
          out,
          0.11 + rand() * 0.23,
          "straight",
          rand(),
          i % 8 === 4 ? 0.86 : 0,
          0.59,
          [0, 0, high * 0.44],
          11,
        );
        m.detail = false;
      }
    }
  }
  if (close || m.room) return;
  // The area between the sideburns and the nape is taller. Weave
  // shorter locks in both directions through the exposed undercoat.
  for (let i = 0; i < 123; i++) {
    const a = lerp(1.31, 4.97, rand()),
      t = rand();
    const delta = (rand() < 0.59 ? 1 : -1) * lerp(0.14, 0.57, rand());
    const row = lerp(83, edge(a) - 14, t);
    const h = lerp(9, 14, rand());
    const path = spline(
      above(a, row, 1),
      above(a + delta * 0.24, row - 34, h),
      above(a + delta * 0.47, Math.min(edge(a + delta * 0.47) - 8, row + 22 * rand() - 10), h),
      above(a + delta, Math.min(edge(a + delta), row + 27), 0),
    );
    ribbon(
      m,
      path,
      radial(a),
      1.2 + rand() * 2.8,
      "wave",
      rand(),
      rand() * 0.43,
      0.67,
      [0, 0, 4],
      9,
    );
  }
}
function curls(m: Sculpt, afro = false) {
  const rand = noise(afro ? 743 : 1931);
  // Distribute clumps on the scalp instead of stacking a fringe of
  // identical rings. The shorter set is pushed up over one temple.
  m.part = afro ? "hair-afro" : "hair-curls";
  const edge = (a: number) => shortLine(a) - (afro ? 12 : 0) - 7 * bell(Math.cos(a) - 0.12, 0.38);
  cap(m, "coil", afro ? 23 : 14, edge);
  babyHair(m, edge, afro ? 227 : 199);
  // Delicate broken curls soften the outline where the temples taper.
  if (!m.room) {
    const twist = noise(31077);
    for (let i = 0; i < 84; i++) {
      const a = (twist() - 0.5) * 4.77;
      const dir = radial(a);
      const n: V = [dir[1], -dir[0], 0];
      const phase = twist() * TAU;
      const k = edge(a) + 19 * twist();
      const root = above(a, k, 1);
      const path = (t: number) => {
        const angle = phase + TAU * t * 1.57;
        const s = Math.sin(Math.PI * t) ** 0.54;
        const shift = 4.6 * Math.sin(angle) * s;
        return add(
          root,
          add(
            mul(dir, t * (afro ? 22 : 12) + 2 * s),
            add(mul(n, 5 * Math.cos(angle) * s), [0, 0, -4 + 16 * t + shift]),
          ),
        );
      };
      ribbon(m, path, dir, 0.12 + 0.48 * twist(), "coil", twist(), 0.12, 0.46, [0, 0, 1], 13);
    }
  }
  const count = afro ? 191 : 137;
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996 + rand() * 0.17;
    const u = (i + rand()) / count;
    const v = Math.sin(a),
      w = Math.cos(a);
    const top = 1 - smooth(0.1, 0.9, u);
    const at = lerp(26, edge(a), u);
    const dir = unit(add(radial(a), [0, 0, 1.51 * top + 2.1 * bell(u, 0.16)]));
    const axis: V = [w, -v, 0];
    const down: V = [v * dir[2], w * dir[2], -v * dir[0] - w * dir[1]];
    const hump = bell(v - 0.6, 0.69) * smooth(-0.34, 0.6, w);
    const lift = afro ? lerp(53, 22, u ** 1.4) + 4 * hump : lerp(21, 4, u) + hump * 12;
    const inset = 1 - smooth(0.77, 1, u);
    const d = lift + (rand() - 0.49) * (afro ? 19 : 11);
    const r = (afro ? 18 : 13.5) * lerp(1.19, 0.65, u ** 2) * lerp(0.75, 1.36, rand());
    const p = add(above(a, at, d), [top * (afro ? -6 : 9), -2, -(1 - inset) * 5]);
    const tone = rand() < 0.16 ? 0.64 : 0.04;
    // Keep a dark core under the curls. Give the outline to the
    // individual loops instead of ending each clump on a sphere.
    globe(
      m,
      p,
      [0.85 * r, 0.79 * r, 0.89 * r],
      "coil",
      tone,
      rand(),
      afro && !m.room ? 7 : 9,
      afro && !m.room ? 5 : 6,
    );
    const coils = afro ? 3 : 2;
    for (let j = 0; j < coils; j++) {
      const spin = rand() < 0.44 ? -1 : 1;
      const phase = rand() * TAU;
      const width = r * (afro ? 0.206 : 0.32) * (0.72 + rand() * 0.62);
      // The room keeps only one loop per cluster. Trace a complete,
      // readable curl with its eight segments instead of two triangles.
      const n = m.room ? 1.06 + 0.29 * rand() : (afro ? 1.72 : 1.32) + 0.68 * rand();
      const lane = (j / (coils - 1) - 0.5) * r * 0.93;
      const diameter = lerp(0.48, 0.94, rand()) * r;
      const path = (t: number): V => {
        const s = phase + (t + 0.033 * Math.sin(6.7 * t + phase)) * spin * n * TAU;
        const fade = Math.sin(Math.PI * t);
        const span = diameter * fade ** 0.4 * (0.97 + 0.19 * Math.sin(11 * t + phase));
        const xx = lane + Math.cos(s) * span;
        const yy = (t - 0.49) * r * 1.86 + Math.sin(s) * span * 0.77;
        const zz =
          r * (0.38 + fade * 0.74) +
          0.43 * span * Math.sin(s + 1) +
          2.6 * t * Math.cos(11 * t + phase);
        return add(p, add(mul(dir, zz), add(mul(axis, xx), mul(down, yy))));
      };
      m.detail = j !== 0;
      const fine = j === coils - 1;
      ribbon(
        m,
        path,
        dir,
        fine ? 0.31 : width,
        "coil",
        rand(),
        tone,
        0.64,
        [v * 2, w * 2, -3],
        fine || m.room ? 21 : 16,
      );
      if (j === 0 && !m.room) {
        m.detail = true;
        // A looser spiral crosses the main lock, picking up the rim.
        ribbon(
          m,
          (t) => {
            const lift = Math.sin(t * Math.PI);
            const angle = phase + t * spin * n * TAU;
            const loose = r * 0.45 * lift;
            return add(
              path(t),
              add(
                mul(axis, loose * Math.sin(1.1 * angle)),
                add(mul(dir, loose * 0.72), mul(down, loose * Math.cos(angle + 0.24))),
              ),
            );
          },
          dir,
          0.21 + 0.09 * Math.cos(phase),
          "coil",
          i * 0.271,
          tone,
          0.46,
          [v * 2, w * 2, -3],
          21,
        );
      }
    }
    m.detail = false;
  }
}
function ponytail(m: Sculpt) {
  const rand = noise(921);
  m.part = "hair-ponytail";
  gather(m, [0, -74, 1768], rand, "ponytail");
  // A broken sweep over the brow hides the edge of the gathered hair.
  // Leave one side longer on the looser ponytail.
  for (let i = 0; i < 62; i++) {
    const wide = i < 43;
    const s = wide ? 1 : -1;
    const u = (wide ? i + rand() : i - 43 + rand()) / (wide ? 43 : 19);
    const h = rand(),
      b = wide ? 28 + 12 * h : 2;
    const flick = 5 * Math.cos(u * 14);
    const path = spline(
      [-29, 51 - u * 56, 1750 + u * 16],
      [-21 + 11 * s, 79 - u * 51, 1759 + u * 16 + 8 * h],
      [s * (18 + 25 * u), 88 - 48 * u, 1747 - b * 0.33 + 29 * u + 6 * h + flick],
      [s * (45 + 14 * u), 84 - 43 * u, 1723 + 37 * u + 10 * h + flick - b * 0.7],
      [s * (61 + 15 * h), 57 - 19 * u, 1719 + 34 * u + 9 * h - b],
      [s * (78 + 5 * h), 38 - 19 * u, 1713 + 31 * u - b],
      [s * (78 + 7 * h), 26 - 36 * u, 1728 + u * 27 - b],
    );
    const fine = i % 4 < 2;
    const len = lerp(0.54, 1, rand());
    m.detail = fine;
    ribbon(
      m,
      (t) => path(t * len),
      (t) => unit([s * t, 1 - t, 0.67]),
      fine ? 0.11 + rand() * 0.27 : 1.4 + rand() * 4.3,
      "wave",
      rand(),
      i % 9 === 0 ? 0.76 : 0.06,
      0.52,
      [0, 1, -6],
      23,
      "strand",
      { combed: true },
    );
  }
  m.detail = false;
  const strand = noise(35798);
  for (let i = 0; i < 35; i++) {
    const u = strand(),
      h = strand(),
      s = i < 28 ? 1 : -1;
    const x = s * (47 + 22 * u);
    const guide = spline(
      [-32, 38, 1767],
      [s * 2, 77, 1762 + 18 * h],
      [s * (28 + 23 * u), 91 - u * 23, 1727 + 23 * h],
      [x, 91 - u * 33, 1704 + 14 * h],
      [x + s * 9, 90 - u * 39, 1671 + 32 * h],
      [x + s * 7, 77 - u * 32, 1651 + 31 * h],
    );
    const long = lerp(0.71, 0.982, strand());
    const fine = i % 4 > 0;
    m.detail = fine;
    ribbon(
      m,
      (t) => guide(t * long),
      (t) => unit([s * 0.61 * t, 0.87, 1.1 * (1 - t)]),
      fine ? 0.15 + strand() * 0.23 : 1.1 + strand() * 2.4,
      "wave",
      strand(),
      strand() * 0.12,
      0.56,
      [0, 2, -16],
      17,
    );
  }
  m.detail = false;
  for (const z of [0, 6, 10])
    m.tube(
      z < 6 ? "frame" : z === 6 ? "nickel" : "lining",
      21,
      4,
      (t) => [0, -67 - 4 * t - z, 1769 + 4 * t + z],
      22,
    );
  for (let i = 0; i < 78; i++) {
    const fine = i >= 39;
    m.detail = fine;
    const a = TAU * rand(),
      s = Math.sin(a),
      c = Math.cos(a);
    const amount = rand() * 0.44 + 0.59;
    const path = spline(
      [s * 12, -66, 1771 + c * 11],
      [s * 27, -113, 1789 + c * 26],
      [s * 39, -149 + c * 16, 1762 + c * 25],
      [s * 45, -165 + c * 36, 1658],
      [s * 47 - 23 + 9 * Math.cos(3 * a), -184 + c * 35, 1548],
      [s * 36 + 13 * Math.sin(a * 3), -178 + c * 30 - 13 * Math.sin(4 * a), 1417 - 102 * amount],
    );
    const scale = lerp(0.65, 1, rand());
    ribbon(
      m,
      (t) =>
        add(path(t * scale), [
          9 * t * Math.sin(11 * t + a * 3) + 13 * t * t * Math.cos(7 * t + a),
          6 * t * Math.sin(10 * t + a * 2) + 7.6 * t * t * Math.sin(a + 13 * t),
          0,
        ]),
      (t) => unit([s, c * t, c * (1 - t)]),
      fine ? 0.31 : 4.3 + 6.4 * rand(),
      "straight",
      rand(),
      i % 5 === 0 ? 0.7 : 0.05,
      0.57,
      [4 * scale, -28 * scale, -94 * scale],
      30,
      "strand",
      { combed: true },
    );
  }
  m.detail = false;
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
      ribbon(
        m,
        curve,
        [s, 1, 0],
        i === 1 ? 2.1 : 0.42,
        "straight",
        rand(),
        0.1,
        0.38,
        [s * 3, 2, -11],
        18,
      );
    }
}

function tuck(m: Sculpt) {
  // The shader tapers the short hair against the real temple and nape.
  // Keep only the ends that have enough volume to break the silhouette.
  const rnd = noise(73412);
  // Form short coils behind the ears. Their roots are inside the
  // hat. Each bend clears the shell only after it crosses the binding.
  m.part = "hat-curls";
  for (let i = 0; i < 54; i++) {
    const a = lerp(2.056, TAU - 2.056, (i + rnd()) / 54);
    const dir = radial(a);
    const side = radial(a + Math.PI / 2);
    const r = rnd(),
      phase = rnd() * TAU;
    const length = 61 + 33 * r;
    const reach = 4 + 6 * rnd();
    const turns = 2.19 + rnd();
    const start = above(a, 294, -13);
    const path = (t: number): V => {
      const phi = phase + TAU * t * turns;
      const bend = smooth(0.07, 0.55, t);
      const lift = bend * (reach + 6.3 * Math.sin(phi));
      const aside = (4 + 3 * r) * Math.cos(phi) * bend;
      const drift = 10 * smooth(0.05, 0.33, t) - 15 * t * t;
      return add(add(start, [0, 0, -t * length]), add(mul(dir, drift + lift), mul(side, aside)));
    };
    m.tube(
      "strand",
      7,
      Math.round(9 * turns),
      path,
      (t) => (3.2 + 1.9 * r) * (1 - 0.99 * smooth(0.71, 1, t)),
      (t, a) => ({
        uv: uv(
          "wave",
          0.24 + r * 0.38 + 0.069 * Math.sin(a),
          0.1 + t * 0.74,
          i % 11 === 1 ? 0.65 : 0,
          t * 0.84,
        ),
        occlusion: 0.61 + 0.34 * t + 0.05 * Math.cos(a + phase),
      }),
    );
  }
  // Only the long gathered ends move with the shoulders and the coat.
  m.part = "tieback";
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU;
    const s = Math.sin(a),
      c = Math.cos(a),
      r = rnd();
    const curve = spline(
      [s * 14, -83, 1674 + c * 8],
      [s * 17, -124, 1656 + c * 15],
      [s * 38, -158 + 14 * c, 1628 + 13 * c],
      [s * 47, -165 + 29 * c, 1562],
      [s * 49 + 13, -188 + 24 * c, 1476 + 51 * r],
    );
    ribbon(m, curve, radial(a), 7.3, "straight", r, i % 7 === 0 ? 0.94 : 0, 0.47, [2, -6, -32], 14);
  }
  // Hair tucked behind the ears falls just below the jaw in a bob.
  // The longer cut uses the same neckline and continues past the collar.
  for (const bob of [true, false]) {
    m.part = bob ? "hat-bob" : "hat-long";
    for (let i = 0; i < 42; i++) {
      const a = lerp(1.986, TAU - 1.986, (i + rnd()) / 42);
      const s = Math.sin(a),
        c = Math.cos(a),
        r = rnd();
      const z = bob ? 1562 + 31 * r : 1430 + 69 * r;
      const curve = spline(
        above(a, 288, -7),
        [81 * s, 94 * c - 8, 1650],
        [84 * s, 107 * c - 9, 1613 + 14 * r],
        [94 * s, 113 * c - 17, (z + 1620) * 0.5],
        [s * (bob ? 85 : 130), c * (bob ? 121 : 157) - 11, z],
      );
      ribbon(
        m,
        curve,
        radial(a),
        6.6 + r * 3,
        bob ? "straight" : "wave",
        r,
        i % 11 === 2 ? 0.83 : 0,
        0.51,
        [4 * s, -9, bob ? -18 : -54],
        14,
      );
    }
  }
}
export function cuts(m: Sculpt) {
  m.joint = "head";
  m.part = "hair-buzz";
  // The scalp supplies the close fade. Let fine, short fibres break
  // the silhouette without drawing a hard edge around the taper.
  const buzz = (a: number) => line(a) - 29 - 88 * smooth(0.08, -0.69, Math.cos(a));
  const rnd = noise(389);
  const many = m.room ? 68 : 452;
  for (let i = 0; i < many; i++) {
    const a = (rnd() - 0.5) * TAU;
    const row = lerp(37, buzz(a) - 24, rnd());
    const drift = rnd() * 0.05 - 0.008;
    const length = 1.2 + rnd() * 1.65;
    const comb = spline(
      above(a, row, -1.2),
      above(a + drift * 0.39, row - 3, length * 0.73),
      above(a + drift, row - 6, length),
    );
    ribbon(
      m,
      comb,
      radial(a),
      m.room ? 0.26 : 0.095 + 0.16 * rnd(),
      "coil",
      rnd(),
      0,
      0.32,
      [0, 0, 0],
      3,
      "nap",
    );
  }
  babyHair(m, (a) => buzz(a) - 13, 9133, 2.52);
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
    sidepart(m, full);
    coils(m, full);
    curls(m, full);
    if (full) bun(m);
    else ponytail(m);
  }
}
