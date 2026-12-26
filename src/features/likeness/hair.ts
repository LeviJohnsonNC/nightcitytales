import type { Likeness } from "@/engine/likeness";
import type { V } from "../play/people/frames";
import { Sculpt, tau } from "./sculpt";

/** Locks start under a fitted scalp. Separate ridges take the rim light.
 * Colour and streaks stay attached to the same locks around a full turn. */
export function hairOn(b: Sculpt, f: Likeness, covered = false) {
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
          0.14 * temple);
    return [
      (85 + lift) * Math.sin(a) * Math.cos(h),
      -6 + (105 + lift) * c * Math.cos(h),
      14 + (112 + lift) * Math.sin(h),
    ];
  };
  const razor = style === "mohawk" || style === "undercut";
  b.flex(6, (_, u, t) => [u, t, low ? (razor ? 3 : 2) : 1]);
  b.sheet(low ? "bottom" : "hair", 64, 18, (u, v) => {
    // Turn the hairline back into the skull, including at the nape.
    const a = u * tau;
    if (v < 0.1) return scalp(a, v === 0 ? 1.003 : 1, v === 0 ? -13 : low ? 0 : 2);
    return scalp(a, (1 - v) * 1.09, low ? 2 : 5);
  });
  locks();
  if (style === "buzz") return;
  if (style === "afro" || style === "curls") {
    const big = style === "afro";
    const curls = big ? 114 : 123;
    for (let i = 0; i < curls; i++) {
      const a = i * 2.39996;
      const r = (big ? 29 : 15) * (1 + 0.16 * Math.cos(i * 42));
      const c = scalp(a, Math.sqrt(i / curls) * (big ? 0.94 : 0.96), r * (big ? 1.42 : 0.92));
      b.bead(tint(i * 7), c, [r, r, r * 1.1], 8, 0.71 + 0.18 * Math.sin(i) ** 2);
      const twist: V[] = [];
      for (let j = 0; j <= 5; j++) {
        const q = i + 1.16 * j;
        twist.push([c[0] + r * Math.cos(q), c[1] + r * Math.sin(q), c[2] + r * (j / 3 - 0.45)]);
      }
      b.strand(tint(i), twist, [r * 0.22, r * 0.33, r * 0.38, r * 0.34, r * 0.28, 0.4], 1, 5);
    }
    return;
  }
  if (style === "long" || style === "bob" || style === "braids") {
    const braid = style === "braids",
      bob = style === "bob";
    const n = braid ? 15 : 32;
    for (let i = 0; i < n; i++) {
      const a = 0.83 + (i * (tau - 1.66)) / (n - 1);
      const x = Math.sin(a),
        y = Math.cos(a);
      const length =
        span * (bob ? 84 : braid ? 223 : 268) +
        (bob ? 4 : 16) * Math.sin(i * 2.45) +
        (bob ? 32 * y + 13 * x : 24 * Math.min(0, y));
      const over = !bob && (i === 0 || i === n - 1);
      const end: V = over
        ? [x * 130, 176, -length]
        : [x * (bob ? 87 : 142), y * (bob ? 111 : 124) - 8, -length];
      const back: V = over ? [x * 109, 111, -55] : [x * 98, y * 114 - 12, -49];
      b.strand(
        tint(i),
        [scalp(a, 0.14, 3), scalp(a, 0.51, 13), [x * 96, y * 114 - 8, 23], back, end],
        [6, 14, 16, braid ? 9 : 16, bob ? 4 : 1],
        0.83,
        8,
        0.95,
      );
      if (braid) {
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
    // The part is slightly off centre. A short side is tucked back,
    // the opposite fringe sweeps around the brow, leaving the eye clear.
    if (bob || style === "long") {
      for (let j = 0; j < 12; j++) {
        const t = j / 11;
        b.strand(
          tint(j),
          [
            [-40 + t * 24, 8, 116],
            [-38 + 16 * t, 56, 106 + 9 * t],
            [-18 + 48 * t, 88, 88 - 23 * t],
            [17 + 42 * t, 96 - 12 * t, 64 - 36 * t],
            [51 + 21 * t, 84 - 5 * t, 34 - 62 * t],
            [75 + 10 * t, 64 + 13 * t, 2 - 112 * t * span],
          ],
          [3, 10, 12, 11, 7, 0.3],
          0.77,
          7,
          0.82 + 0.16 * t,
        );
      }
      for (let j = 0; j < 5; j++) {
        b.strand(
          tint(j + 2),
          [
            [-35, 20, 115],
            [-45 - j * 3, 58, 85],
            [-61 - j * 4, 73 - j * 4, 54],
            [-79 - j * 3, 57 - j * 6, 17],
            [-84, 16, -52 - j * 6],
          ],
          [5, 10, 8, 6, 0.4],
          0.85,
          7,
        );
      }
    } else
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
      const a = (tau * i) / 24;
      b.strand(
        tint(i),
        [scalp(a, 1, 2), scalp(a, 0.69, 7), scalp(a, 0.45, 9), [0, -94, 91]],
        [2, 6, 7, 4],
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
        b.strand(
          tint(i + row * 2),
          [
            point(-8, 0, x),
            point(10, 0.02, x * 1.14),
            point(reach * 0.65, 0.12, x * 0.89),
            point(reach, 0.3 + 0.04 * Math.cos(i), x * 0.6 + 10 * Math.sin(t * 3)),
          ],
          [6, 10, 7, 0.28],
          0.77,
          7,
          0.83 + 0.05 * (i % 4),
        );
      }
    return;
  }
  if (style === "spikes") {
    for (let i = 0; i < 61; i++) {
      const a = i * 2.39996,
        t = Math.sqrt(i / 61);
      b.strand(
        tint(i),
        [
          scalp(a, t, 0),
          scalp(a, t, 16),
          scalp(a + 0.18 * Math.sin(i) + 0.14, t * 0.8, span * (47 + 19 * Math.sin(i))),
        ],
        [13, 15, 0.4],
      );
    }
    return;
  }
  const sweep = style === "undercut";
  // A controlled break in the hairline rather than a straight helmet rim.
  if (style !== "fade")
    for (let j = 0; j < 9; j++) {
      const t = j / 8;
      b.strand(
        tint(j),
        [
          [-43, 19, 103],
          [-49 + 53 * t, 54, 108 + 11 * t],
          [9 + 36 * t, 93 - t * 6, 84 - 18 * t],
          [48 + 24 * t, 85 - 18 * t, 56 - 41 * t],
          [63 + 14 * t, 61 + 9 * t, (sweep ? -34 : 20) + 46 * (1 - t)],
        ],
        [3, 10, 11, 7, 0.1],
        0.72,
      );
    }
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const volume = (style === "fade" ? -5 : 15) + Math.sin(t * 3) * (style === "fade" ? 9 : 13);
    b.strand(
      tint(i),
      [
        scalp(-1.4 + 2.3 * t, 0.88, 0),
        scalp(-0.98 + 1.65 * t, 0.64, volume),
        scalp(0.1 + t, 0.34, volume),
        scalp(1.19 + t, 0.63, volume * 0.85),
        sweep ? [88, 73 - 90 * t, -38 + t * 99] : scalp(1.5 + 1.5 * t, 0.9, 9),
      ],
      [5, 12, 16, 13, 0.5],
      0.8,
      8,
      0.86 + (i % 3) * 0.07,
    );
  }
}
