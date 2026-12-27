import { eyewear } from "@/features/likeness/eyewear";
import type { Head } from "../figure";
import { type V, Form, sideList, sin, cos, tau } from "./form";

type On = (x: number, z: number, lift?: number) => V;
/** Permanent accessories on the authored cast. Player chrome comes from
 * the current campaign installation list and stays a separate layer. */
export function implants(b: Form, { chrome, face, hat }: Head, on: On) {
  if (face === "glasses" || face === "shades" || face === "patch" || face === "optics")
    eyewear(b, face);
  if (face === "goggles") {
    b.rings(
      "leather",
      [
        [54, 92, 115],
        [87, 87, 112],
      ],
      32,
      undefined,
      0.83,
    );
    b.line("inner", 28, (t) => [92 * sin(tau * t), 113 * cos(tau * t), 58], 4);
    for (const s of sideList) {
      const x = 38 * s;
      b.plate("dark", [x, 106, 73], [37, 24, 26], 13);
      b.plate("metal", [x, 123, 73], [35, 12, 23], 10);
      b.plate("inner", [x, 134, 75], [29, 5, 17], 5);
      b.plate("glow", [x, 138, 75], [23, 4, 12], 4);
      for (const i of [-1, 0, 1]) b.plate("white", [x + 8 * i, 142, 78], [2, 1, 5], 1);
    }
  }
  if (face === "respirator" || face === "mask") {
    const med = face === "mask";
    const half = (u: number, v: number, d = 0): V => {
      const a = (u - 0.5) * 2.51;
      const z = -105 + v * 78 + 14 * Math.cos(a * 1.82) + 7 * sin(a) * sin(a);
      return [(72 + 14 * v + d) * sin(a), 14 + (96 + 18 * v + d) * cos(a), z];
    };
    b.sheet(med ? "extra" : "inner", 18, 9, (u, v) => half(u, v), false);
    b.line(med ? "white" : "dark", 18, (u) => half(u, 1), 4.7);
    for (const s of sideList)
      b.strand(
        med ? "white" : "leather",
        [
          [s * 75, 48, -44],
          [s * 81, 14, 8],
          [s * 84, -16, 10],
          [s * 77, -9, -21],
          [s * 61, 49, -72],
        ],
        med ? 1.7 : 6.5,
      );
    if (med) {
      for (const k of [1, 2, 3])
        b.line("white", 18, (u) => half(u, 0.18 * k + 0.21, 2), 2, 5, 0.71);
    } else {
      const depth = hat === "helmet" ? 139 : 123;
      b.plate("dark", [0, depth, -55], [36, 26, 38], 16);
      for (let j = -2; j <= 2; j++)
        b.plate("metal", [0, depth + 25, -56 + 9 * j], [22 - 3 * Math.abs(j), 3, 2], 2);
      for (const s of sideList) {
        b.plate("inner", [s * 57, depth - 24, -73], [32, 40, 29], 14);
        b.plate("metal", [s * 57, depth + 4, -73], [27, 15, 26], 11);
        b.plate("dark", [s * 57, depth + 17, -73], [21, 6, 21], 7);
        b.plate("glow", [s * 57, depth + 22, -72], [9, 3, 2], 2);
      }
    }
  }
  for (const s of sideList) {
    const trace = (points: [number, number][], lift = 2.8) =>
      points.map(([x, z]) => on(s * x, z, lift));
    if (chrome === "jaw") {
      // Conform the replacement mandible to both cheek planes.
      const plate = (u: number, v: number, r = 0): V => {
        const x = (u * 2 - 1) * (48 + 16 * v);
        const z = -110 + v * 34 + Math.abs(x) * 0.48;
        return on(x, z, 8 + r);
      };
      if (s === 1) {
        b.sheet("dark", 26, 6, (u, v) => plate(u, v, 2), false);
        b.sheet("metal", 26, 5, (u, v) => plate(u, 0.09 + 0.8 * v, 5), false);
        b.line("inner", 16, (u) => plate(0.09 + 0.82 * u, 0.6, 6), 3.7);
        b.line("glow", 8, (u) => plate(0.39 + 0.22 * u, 0.31, 6), 2.25);
      }
      b.pipe("dark", [[s * 75, 6, -20], on(61 * s, -48, 6), on(44 * s, -76, 4)], [11, 10, 9]);
      b.bead("metal", on(60 * s, -45, 12), [11, 6, 13], 9);
      b.bead("inner", on(60 * s, -45, 16), [7, 5, 8], 8);
    }
    if (chrome === "seams") {
      const path: [number, number][] = [
        [63, 4],
        [61, -9],
        [46, -24],
        [44, -31],
        [29, -45],
      ];
      b.pipe("dark", trace(path, 2.1), [3.1, 3.1, 2.2, 1.9, 0.5], 6);
      b.pipe("metal", trace(path, 4.1), [1.7, 1.6, 1.25, 1, 0.2], 6);
      b.pipe(
        "glow",
        trace(
          [
            [53, -18],
            [47, -24],
            [46, -28],
          ],
          5,
        ),
        1.45,
      );
      b.bead("metal", on(61 * s, -8, 4), [3.8, 4, 5], 7);
    }
    if (chrome === "temple" || chrome === "antenna") {
      const temple = chrome === "temple";
      // Fitted outside the ear and under a swept side or fringe.
      const x = s * (temple ? 85 : 92);
      b.plate("dark", [x, -3, 3], [12, 29, 26], 9);
      b.plate("metal", [x + s * 9, 3, 5], [8, 22, 18], 6);
      b.plate("inner", [x + s * 16, 3, 8], [3, 18, 12], 2);
      b.plate("glow", [x + s * 19, 5, 10], [1, 12, 2.5], 1);
      b.pipe(
        "dark",
        [[x, 19, 11], on(66 * s, 8, 34), on(59 * s, 8, 5), on(51 * s, 9, 3)],
        [6, 5, 3.6, 1.2],
        7,
      );
      b.pipe(
        temple ? "metal" : "trim",
        [[x, 21, 12], on(67 * s, 8, 35), on(60 * s, 8, 7)],
        [3.1, 2.8, 1.4],
      );
      if (temple) {
        b.line("metal", 6, (t) => on(s * (57 + 7 * t), -4 - 16 * t, 3.4), 1.5);
        for (let j = 0; j < 2; j++)
          b.bead(j ? "glow" : "dark", on(s * (52 + j * 4), -4, 2), [1.6, 2, 1.4], 6);
      } else if (s === 1) {
        b.pipe(
          "dark",
          [
            [x, -11, 4],
            [x + 8, -21, 24],
            [x + 10, -34, 56],
          ],
          [7, 6, 4],
        );
        b.pipe(
          "metal",
          [
            [x + 10, -32, 42],
            [x + 15, -39, 84],
            [x + 22, -50, 158],
          ],
          [3, 2.7, 1.7],
        );
        b.bead("glow", [x + 22, -50, 158], [4.5, 5, 6], 8);
      }
    }
  }
}
