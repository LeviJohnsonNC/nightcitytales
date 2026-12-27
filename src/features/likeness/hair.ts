import type { Likeness } from "@/engine/likeness";
import type { V } from "../play/people/frames";
import { Sculpt, tau } from "./sculpt";
import { cutHair, coiledHair, fallingHair, sweepHair } from "./locks";

export type HairDetail = "regular" | "locs" | "fringe" | "receding" | "swept";
/** Locks start under a fitted scalp. Separate ridges take the rim light.
 * Colour and streaks stay attached to the same locks around a full turn. */
export function hairOn(
  b: Sculpt,
  f: Likeness,
  surface: (angle: number, height: number) => V,
  covered = false,
  detail: HairDetail = "regular",
) {
  const style = f.hair;
  const span = { shorter: 0.72, standard: 1, longer: 1.28 }[f.length];
  if (style === "bald") return;
  // A longitudinal coordinate on each lock for combed highlights.
  // The scalp is shaded separately so a fade follows the hairline.
  const locks = () => b.flex(6, (_, u, t) => [u, t, 0]);
  locks();
  // Hair is tucked under head armor. Longer ends emerge at the nape.
  if (covered) {
    const braided = style === "braids";
    // Short tufts still show below the edge of a cap or helmet.
    for (const s of [1, -1])
      for (let k = 0; k < 10; k++) {
        const a = s * (1.09 + k * 0.215);
        const p = surface(a, 38),
          q = surface(a, 7);
        b.strand(
          "hair",
          [
            p,
            [q[0] * 1.04, q[1] * 1.04, 7],
            [q[0] * 1.05, q[1] * 1.02, -18 - Math.sin(k) * 4 - k * 5],
          ],
          [6, 9, 0.52],
          0.67,
          5,
        );
      }
    if (style === "bun") b.bead("hair", [0, -101, -5], [46, 36, 37], 13);
    if (!braided && !["ponytail", "long", "bob"].includes(style)) return;
    const n = style === "ponytail" ? 5 : braided ? 11 : 18;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * (style === "ponytail" ? 0.55 : 2.88);
      const x = Math.sin(a),
        y = Math.cos(a);
      const length = (style === "bob" ? 110 : style === "ponytail" ? 197 : 242) * span;
      const end: V = [x * 139, -y * 114 - 44, -length + Math.cos(i * 4) * 9];
      b.strand(
        f.accent && i % 4 === 1 ? "trim" : "hair",
        [
          [x * 77, -y * 83, 3],
          [x * 90, -y * 99, -46],
          [x * 112, -y * 102 - 22, -length * 0.67],
          end,
        ],
        [9, 15, braided ? 12 : 17, braided ? 9 : 1],
        1,
        8,
      );
      if (braided) b.bead("metal", end, [10, 11, 6]);
    }
    return;
  }
  const tint = (i: number) => (f.accent && i % 5 === 1 ? "trim" : "hair");
  const low = ["fade", "buzz", "mohawk", "undercut"].includes(style);
  const scalp = (a: number, t: number, lift: number): V => {
    const c = Math.cos(a);
    // Recede at the temples and feather the transition at the forehead.
    const temple = Math.exp(-(((Math.abs(Math.sin(a)) - 0.7) / 0.19) ** 2)) * Math.max(0, c);
    const h =
      Math.PI / 2 -
      t *
        (1.81 -
          0.72 * c +
          0.049 * Math.cos(3 * a) +
          0.015 * Math.sin(a * 8) +
          0.013 * Math.cos(25 * a) -
          0.14 * temple -
          (detail === "receding" ? 0.49 * Math.max(0, c) : 0));
    // Keep a constant offset from this particular skull. An ellipsoid
    // clips a broad brow and floats over the temples of a narrow face.
    const p = surface(a, 14 + 109.8 * Math.sin(h));
    return [
      p[0] + lift * Math.sin(a) * Math.cos(h),
      p[1] + lift * c * Math.cos(h),
      p[2] + lift * Math.sin(h),
    ];
  };
  const razor = style === "mohawk" || style === "undercut";
  b.flex(6, (_, u, t) => [u, t, low ? (razor ? 3 : 2) : 1]);
  b.sheet(low ? "bottom" : "hair", 64, 18, (u, v) => {
    // Turn the hairline back into the skull, including at the nape.
    const a = u * tau;
    if (v < 0.1) return scalp(a, v === 0 ? 1.003 : 1, v === 0 ? -6 : low ? 1.9 : 3);
    return scalp(a, (1 - v) * 1.09, low ? 3.2 : 5);
  });
  locks();
  if (style === "buzz") return;
  if (style === "afro" || style === "curls") {
    return coiledHair(b, scalp, tint, style === "afro", span);
  }
  if (style === "long" || style === "bob")
    return fallingHair(b, f, scalp, tint, span, detail === "fringe");
  if (style === "braids") {
    const locs = detail === "locs";
    const n = locs ? 21 : 15;
    for (let i = 0; i < n; i++) {
      const a = 0.83 + (i * (tau - 1.66)) / (n - 1);
      const x = Math.sin(a),
        y = Math.cos(a);
      const length = span * 224 + 16 * Math.sin(i * 2.45) + 24 * Math.min(0, y);
      const over = i === 0 || i === n - 1;
      const end: V = over
        ? [x * 130, 176, -length]
        : [x * (133 + 11 * Math.cos(7 * i)), y * 135 - 32, -length];
      const back: V = over ? [x * 109, 111, -55] : [x * 98, y * 114 - 12, -49];
      b.strand(
        tint(i),
        [scalp(a, 0.14, 3), scalp(a, 0.51, 13), [x * 96, y * 114 - 8, 23], back, end],
        [6, 14, 16, locs ? 12 : 9, locs ? 8 : 1],
        0.83,
        8,
        0.95,
      );
      if (locs) {
        if (i % 3 === 0)
          b.strand(
            "metal",
            [
              [end[0], end[1], end[2] + 19],
              [end[0], end[1], end[2] + 14],
            ],
            10,
            1,
            8,
          );
        continue;
      }
      {
        // Three interlocking ropes, running past the shoulders to a cuff.
        for (let lock = 0; lock < 3; lock++) {
          const strand: V[] = [];
          for (let j = 0; j <= 15; j++) {
            const t = j / 15,
              turn = (lock * tau) / 3 + t * tau * 2.8;
            strand.push([
              back[0] * (1 - t) + end[0] * t + 6 * Math.cos(turn),
              back[1] * (1 - t) + end[1] * t + 5 * Math.sin(turn),
              back[2] * (1 - t) + end[2] * t,
            ]);
          }
          b.strand(lock === 0 ? tint(i) : "hair", strand, 6, 1, 5, 0.7 + 0.14 * lock);
        }
        b.strand(
          "metal",
          [[end[0], end[1], end[2] + 8], end, [end[0], end[1], end[2] - 3]],
          [12, 12, 1],
          1,
          10,
        );
      }
    }
    for (const s of [1, -1]) {
      // Parallel feed-in braids and a pair of short metal cuffs
      // break up the smooth cap between the two longer face braids.
      for (let j = 0; j < 5; j++) {
        const x = 9 + j * 11;
        b.strand(
          tint(j + 3),
          [
            [s * x, 90 - j * 5, 62 - j * 1.2],
            [s * x, 79 - j * 4, 90 - j * 3.6],
            [s * (x - 2), 45, 123 - j * 6],
            [s * (x - 1), -12, 132 - j * 6],
            [s * (x - 3), -78 + j * 4, 100 - j * 3],
          ],
          [1.8, 5.7, 6, 5.5, 1.2],
          0.96,
          6,
          0.9,
        );
      }
      for (let j = 0; j < 4; j++) {
        const z = 59 - j * 3;
        b.strand(
          tint(j),
          [
            [0, 26, 124],
            [s * 26, 64, 103 + j * 2],
            [s * 61, 71, z],
            [s * 81, 60, -8],
            [s * (76 + j * 5), 47, -103 * Math.min(span, 1) + j * 6],
          ],
          [2, 9, 11, 7, 0.2],
        );
      }
      for (const z of [-83, -90]) {
        const along = (-55 - z) / Math.max(7, span * 223 - 55);
        b.bead("metal", [s * (81 + along * 16), 111 + along * 65, z], [14, 14, 3.1], 8);
      }
    }
    return;
  }
  if (style === "bun" || style === "ponytail") {
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24 + 0.07 * Math.sin(8.65 * i);
      b.strand(
        tint(i),
        [scalp(a, 1, 2), scalp(a, 0.69, 7), scalp(a, 0.45, 9), [0, -94, 91]],
        [2, 6, 7, 4],
      );
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        b.strand(
          i === 1 ? tint(i) : "hair",
          [
            scalp(s * 1.13, 0.8, 4),
            [s * (67 + 3 * i), 53 + 2 * i, 42],
            [s * (79 + 1.4 * i), 33 + i * 3, 6],
            [s * (74 + i * 2), 29 + 4 * i, -25 - i * 11],
          ],
          [2.8, 3, 2, 0.14],
          0.75,
          5,
        );
      }
    b.bead("metal", [0, -92, 88], [32, 23, 29]);
    if (style === "bun") {
      b.bead("hair", [0, -108, 116], [58, 48, 50], 18);
      for (let i = 0; i < 6; i++)
        b.strand(
          tint(i),
          Array.from({ length: 14 }, (_, j) => {
            const a = (tau * j) / 13,
              h = 0.52 * Math.sin(i);
            return [
              Math.sin(a) * 53,
              -108 + Math.cos(a) * 44,
              97 + 6 * i + h * Math.sin(a) * 33,
            ] as V;
          }),
          6,
        );
    } else
      for (let i = 0; i < 11; i++) {
        const x = 20 * Math.sin(i * 2.3);
        b.strand(
          tint(i),
          [
            [x * 0.5, -95, 93],
            [x, -133, 111],
            [x * 1.35, -161, 43],
            [x * 1.55, -170, -79],
            [x, -189, -162 * span + i * 4],
          ],
          [5, 14, 16, 14, 0.4],
        );
      }
    return;
  }
  if (style === "mohawk") {
    // A tight central fan of swept, overlapping blades. Slender
    // secondary locks catch the rim light between the main clumps.
    for (let row = -1; row <= 1; row++)
      for (let i = 0; i < 23; i++) {
        const t = i / 22;
        const a = -1.97 + t * 3.04 + 0.042 * row;
        const x = 17 * row + Math.sin(i * 1.93) * 6;
        const fall = 0.36 + 0.64 * Math.sin(Math.PI * t * 0.75);
        const reach = (row === 0 ? 73 : 47) * span * fall + ((i % 3) - 1) * 10;
        const point = (h: number, sweep: number, dx: number): V => [
          dx,
          -3 + Math.sin(a - sweep) * (102 + h),
          15 + Math.cos(a - sweep) * (111 + h),
        ];
        sweepHair(
          b,
          tint(i + row * 2),
          [
            point(-8, 0, x),
            point(10, 0.02, x * 1.14),
            point(reach * 0.65, 0.12, x * 0.89),
            point(reach, 0.3 + 0.04 * Math.cos(i), x * 0.6 + 10 * Math.sin(t * 3)),
          ],
          [6, 10, 7, 0.28],
          0.77,
          i + row * 5,
          row === 0 ? 2 : 1,
        );
      }
    return;
  }
  if (style === "spikes") {
    for (let i = 0; i < 87; i++) {
      const a = i * 2.39996,
        t = Math.sqrt(i / 87);
      sweepHair(
        b,
        tint(i),
        [
          scalp(a, t, 0),
          scalp(a, t, 16),
          scalp(a + 0.12 * Math.sin(i) + 0.11, t * 0.85, span * (31 + 12 * Math.sin(i))),
          scalp(a + 0.23 * Math.sin(i) + 0.24, t * 0.68, span * (43 + 24 * Math.sin(i))),
        ],
        [11, 12, 7, 0.14],
        0.72,
        i,
      );
    }
    return;
  }
  cutHair(b, style, scalp, tint, span, detail === "swept");
}
