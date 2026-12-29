import { add, cross, mul, unit, sub, type V } from "@/features/play/people/frames";
import { braids, rope } from "./braids";
import { type Sculpt, noise, TAU, lerp, smooth } from "./mesh";
import { line, radial, spline, above } from "./weft";

type Curve = (t: number) => V;
type Scalp = (a: number, row: number) => V;

function flyaway(m: Sculpt, path: Curve, out: V, width: number, dye: number, rows: number) {
  const span = unit(cross(out, sub(path(1), path(0))));
  m.patch("roots", 1, rows, (u, t) => ({
    p: add(path(t), mul(span, (u - 0.5) * width * (0.31 + 0.69 * Math.sin(Math.PI * t)))),
    normal: out,
    uv: [u, t, 256 * dye, -1, 0],
  }));
}

function edges(m: Sculpt, surface: Scalp) {
  const roll = noise(98262);
  // The first row takes hair from a pie-shaped parting under the braid.
  // A few finer hairs start well below it, following the same skull.
  for (const sign of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const centre = sign * lerp(-0.04, 1.7, (i + 0.5) / 8);
      const root = (u: number, t: number, depth: number, loose: number) => {
        const a = centre + u * (0.115 - 0.042 * t) + sign * 0.065 * t * t;
        const y = line(a) + lerp(15 + loose, -71, t) + 2.41 * Math.sin(34 * a + t * 3);
        const p = surface(a, y);
        const dir = unit([Math.sin(a), Math.cos(a), 0.18 + 0.27 * t]);
        const h = lerp(-0.386, 1.61, smooth(0, 0.32, t)) + 2.34 * t * t - 0.25 * u * u;
        return add(p, mul(dir, h + depth));
      };
      const out = unit(add(radial(centre), [0, 0, 0.28]));
      m.patch("roots", 11, 12, (u, t) => ({
        p: root(2 * u - 1, t, 0, 0),
        normal: out,
        uv: [u, t, 0, -2, 0],
      }));
      if (m.room) continue;
      for (let j = 0; j < 31; j++) {
        const u = roll() * 2 - 1;
        const fine = j % 3 === 1;
        const tail = fine ? 6 + roll() * 18 : roll() * 8;
        const depth = 0.27 + roll() * 0.39;
        const bend = roll() * 0.44 + 0.18;
        const path = (t: number) => {
          const k = fine ? 0.18 + 0.75 * t : t;
          return root(
            u * (1 - k * 0.63) -
              sign * bend * (Math.sin(k * 6.1) + (fine ? 1.07 : 0.36) * Math.cos(3 * k)),
            k,
            depth - 0.71 * (1 - smooth(0, 0.21, t)) + (fine ? 0.215 : 1.08) * Math.sin(t * 3.12),
            tail,
          );
        };
        flyaway(m, path, out, (fine ? 0.16 : 0.31) + 0.24 * roll(), 0.025 + 0.35 * roll(), 8);
      }
      for (let j = 0; j < 11; j++) {
        // A few short sweeps cross the hairline tangentially. Both ends
        // tuck under the first row instead of stopping in mid-air.
        const start = centre + sign * (0.046 + roll() * 0.13);
        const reach = 0.127 + 0.164 * roll();
        const length = 7.9 + roll() * 18.4;
        const skew = 0.35 * roll() - 0.17;
        const bend = 0.052 * roll();
        const path = (u: number) => {
          const arc = Math.sin(Math.PI * (u + skew * Math.sin(Math.PI * u)));
          const a = start - sign * (reach * u - bend * arc);
          const y = lerp(line(a), line(centre), 0.52) + arc * (length + 11) - 8.1;
          return add(surface(a, y), mul(radial(a), -0.31 + 0.89 * Math.sin(Math.PI * u)));
        };
        flyaway(m, path, out, 0.215 + 0.219 * roll(), 0.03 + 0.274 * roll(), 11);
      }
      for (let j = 0; j < 9; j++) {
        const u = roll() * 1.91 - 0.97;
        const start = root(u, 0.52, 0.19, 0);
        const a = centre + roll() * 0.27;
        const p = above(a, 167 - 69 * roll(), 9.9 + 8 * roll());
        const end = above(centre, 107, 1.13);
        const path = spline(start, add(p, [-sign * 1.2, 3, -6]), p, end);
        flyaway(m, path, out, 0.18 + roll() * 0.294, 0.336 + roll() * 0.55, 12);
      }
    }
}

// Add a second, looser arc of plaits over the tie. Keep negative space
// between the lengths, especially when seen from behind on the stairs.
export function tiedHair(m: Sculpt, surface: Scalp) {
  braids(m, true);
  edges(m, surface);
  const roll = noise(1307);
  for (let j = 0; j < 9; j++) {
    const a = (j - 4) * 0.421;
    const x = Math.sin(a),
      z = Math.cos(a);
    const end = 1420 + 76 * roll();
    const path = spline(
      [x * 23, -92, 1761 + z * 11],
      [x * 53, -129, 1791 + z * 39 + 4 * Math.sin(12 * a)],
      [x * 62, -172, 1764 + z * 37],
      [x * 71, -193 - 27 * z, 1704 + z * 8 + roll() * 26],
      [x * 86, -209 - 33 * z, 1572 + roll() * 36],
      [x * 92 + 16 * Math.sin(3 * a), -216 - 27 * z, end],
    );
    const streak = j === 3 || j === 6 ? 0.616 : 0.042;
    rope(
      m,
      path,
      7.32 + roll() * 2.24,
      20.6 + roll() * 3.52,
      TAU * roll(),
      true,
      streak,
      j % 2 ? null : 0.54 + 0.196 * roll(),
    );
    if (m.room) continue;
    const out = unit([x, -0.65, z]);
    for (let i = 0; i < 33; i++) {
      const t = 0.078 + 0.276 * roll();
      const n = unit([x + 0.7 * roll() - 0.35, -roll(), z + 0.42 * roll()]);
      const length = 0.032 + 0.086 * roll();
      const spread = 4.1 + roll() * 11.4;
      const curve = (u: number) =>
        add(path(t + length * u), mul(n, 5.7 + Math.sin(u * Math.PI) * spread));
      flyaway(m, curve, out, 0.26 + 0.27 * roll(), 0.642 + 0.349 * roll(), 9);
    }
  }
}
