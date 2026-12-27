import type { V } from "../play/people/frames";
import type { Made } from "../play/people/peopleSheet";
import { Sculpt, tau } from "./sculpt";

export type Eyewear = "shades" | "glasses" | "patch" | "optics" | "mirror" | "smart";
const round = (x: number, power: number) => Math.sign(x) * Math.abs(x) ** power;

/** Set the bridge clear of the nose. The temples turn back into the hair
 * immediately above the pinna. The curved lens has a narrow, harder rim. */
export function eyewear(b: Sculpt, kind: Eyewear) {
  const patch = kind === "patch",
    mirror = kind === "mirror",
    optics = kind === "optics";
  const clear = kind === "glasses" || kind === "smart";
  for (const s of [-1, 1]) {
    if (patch && s < 0) continue;
    const slim = kind === "shades";
    const span = optics ? 28 : slim ? 30 : 32,
      high = patch ? 25 : optics ? 26 : slim ? 15 : 18;
    const lens = (a: number, r: number, d = 0): V => {
      const u = round(Math.sin(a), patch || optics ? 0.91 : 0.7) * r,
        v = round(Math.cos(a), slim ? 0.89 : 0.75) * r;
      const x = (patch ? 31 : 36) + s * span * (u + 0.115 * u * v);
      return [
        x * s,
        111 - (x - 12) ** 2 * (optics ? 0.0026 : 0.0045) + d - 4 * r * r,
        v * high - 2 + (x - 25) * (patch ? 0.16 : 0.106),
      ];
    };
    const rim = (m: Made, r: number, w: number, d: number) => {
      b.sheet(m, 24, 6, (u, v) => {
        const a = u * tau,
          angle = -v * tau;
        return lens(a, r + (w * Math.cos(angle)) / high, d + w * Math.sin(angle));
      });
    };
    if (!clear)
      b.sheet(mirror ? "metal" : "dark", 24, 7, (u, v) => lens(tau * u, v, 1), true, 0.88);
    rim(patch ? "leather" : "dark", 1, patch ? 3.9 : 2.5, 0);
    rim(patch ? "metal" : clear ? "dark" : "metal", 1.03, clear ? 1.1 : 0.94, 2.4);
    if (!patch) {
      const p = lens((s * Math.PI) / 2, 0.99);
      b.bead("metal", p, [6, 5, 3.5], 7);
      b.strand(
        "dark",
        [p, [s * 75, 67, 9], [s * 82, 40, 8], [s * 81, 2, 7], [s * 79, -18, 1]],
        [3.7, 4.6, 3.4, 2, 1.4],
      );
      b.strand(
        "metal",
        [
          [s * 73, 88, 6],
          [s * 78, 70, 9],
          [s * 81, 50, 9],
        ],
        [1.6, 2.3, 1.3],
        0.8,
      );
    }
    if (mirror || kind === "smart" || optics || kind === "shades") {
      const path = Array.from({ length: 9 }, (_, i) => lens((i / 8 - 0.5) * 2, 0.86, 1.9));
      b.strand(clear ? "glow" : "metal", path, 0.67, 0.72, 4);
      const edge = lens(s * 0.9, 0.91, 3);
      b.bead("glow", edge, [2.4, 1.1, 1], 6);
    }
    if (optics || patch) {
      rim("metal", 0.72, 1.4, 2.4);
      const p = lens(0, 0.001, 3);
      b.bead("metal", p, [10, 5, 10], 10);
      b.bead("dark", [p[0], p[1] + 3, p[2]], [8, 4, 8], 9);
      b.bead("glow", [p[0], p[1] + 6.5, p[2]], [3, 2, 3], 7);
    }
  }
  if (patch) {
    b.strand(
      "dark",
      [
        [3, 103, 6],
        [-14, 95, 23],
        [-51, 74, 39],
        [-81, 22, 39],
        [-75, -66, 31],
      ],
      5,
      0.7,
    );
    b.strand(
      "dark",
      [
        [56, 95, 7],
        [69, 71, 14],
        [79, 34, 13],
        [81, -26, 11],
        [65, -74, 2],
      ],
      5,
      0.7,
    );
  } else {
    b.strand(
      "metal",
      [
        [-10, 109, 6],
        [0, 111, 9],
        [10, 109, 6],
      ],
      1.87,
    );
    b.strand(
      "dark",
      [
        [-8, 108, 0],
        [0, 110, 3],
        [8, 108, 0],
      ],
      1.8,
    );
  }
}
