import { sign, type Chrome } from "./chrome";
import type { Likeness } from "@/engine/likeness";
import type { V } from "../play/people/frames";
import type { Made } from "../play/people/peopleSheet";
import { Sculpt, tau } from "./sculpt";
import { hairOn, type HairDetail } from "./hair";
import { eyewear } from "./eyewear";
import { anatomy } from "./anatomy";

const bump = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const clamp = (x: number) => Math.max(0, Math.min(x, 1));
/** The brow, nose bridge, eyes, cheekbones, lips and marks all use the
 * same skin surface. A change to the jaw cannot leave a floating scar. */
export function sculptHead(f: Likeness, covered = false, chrome?: Chrome) {
  const b = new Sculpt();
  sculptFeatures(b, f, covered, chrome);
  return b.finish();
}

/** Both the saved player and prebuilt cast use these surfaces and expression
 * channels. Expose the attachment surface for glasses and fitted implants. */
export function sculptFeatures(
  b: Sculpt,
  f: Likeness,
  covered = false,
  chrome?: Chrome,
  detail: HairDetail = "regular",
) {
  const { length, width, rx, chin, front, on, wing, surface } = anatomy(b, f);
  const line = (mat: Made, coords: [number, number][], r: number | number[], lift = 1, open = 1) =>
    b.strand(
      mat,
      coords.map(([x, z]) => on(x, z, lift)),
      r,
      1,
      6,
      open,
    );
  const eyeH = { wide: 6.1, narrow: 3.6, almond: 4.8, hooded: 4.2 }[f.eyes];
  const brow = { natural: 3.15, arched: 2.9, heavy: 4.35, fine: 2.1 }[f.brow];
  for (const s of [-1, 1]) {
    // Helix, concha and lobe.
    const side = (76 + width) * s;
    b.bead("skin", [side, -7, -10], [13, 15, 29], 14, 0.94);
    b.bead("extra", [side + 5 * s, 5, -9], [7, 4, 16], 10, 0.65);
    b.strand(
      "skin",
      [
        [side, 4, -29],
        [side + 9 * s, 5, -6],
        [side + 8 * s, 3, 11],
        [side, 7, 10],
        [side - 3 * s, 7, 2],
      ],
      [2, 3, 4, 3, 1],
    );
    if (f.metal === "earrings" || f.metal === "both") {
      b.flex(5, ([, , z]) => [0, 0, Math.max(0, -z - 31)]);
      b.bead("metal", [side, 6, -31], [4, 4, 4]);
      b.strand(
        "metal",
        Array.from(
          { length: 13 },
          (_, i) =>
            [side + 8 * Math.cos((i * tau) / 12), 5, -41 + 11 * Math.sin((i * tau) / 12)] as V,
        ),
        1.55,
      );
    }
    b.flex(0);
    const implant = chrome?.sites.find((l) => l.site === "eye" && sign(l.side) === s);
    const audio = chrome?.sites.find((l) => l.site === "ear" && sign(l.side) === s);
    if (audio && !covered) {
      b.bead("dark", [side + 7 * s, -5, -9], [16, 21, 31], 16);
      b.bead("metal", [side + 10 * s, 1, -8], [15, 19, 25], 16);
      b.bead("dark", [side + 14 * s, 6, -8], [13, 15, 17], 16);
      b.bead("glow", [side + 16 * s, 10, -8], [12, 12, 13], 14);
      b.bead("dark", [side + 20 * s, 11, -8], [10, 9, 9], 14);
      b.strand(
        "metal",
        [
          [side + 9 * s, 6, -22],
          [side + 10 * s, 6, -45],
          [66 * s, 19, -61],
          [46 * s, 5, -80],
        ],
        3,
      );
      b.strand(
        "glow",
        [
          [side + 13 * s, 10, -26],
          [side + 11 * s, 11, -38],
          [70 * s, 21, -58],
        ],
        1.4,
      );
      line(
        "metal",
        [
          [side - 4 * s, 1],
          [s * 67, 4],
          [s * 61, 16],
        ],
        2.3,
        2,
      );
      if (audio.options.includes("sensor_array"))
        b.strand(
          "metal",
          [
            [side + 12 * s, 3, 4],
            [side + 17 * s, -7, 25],
            [side + 17 * s, -18, 55],
          ],
          [4, 3, 1],
        );
    }
    // Almond lids with the iris clipped to the eye opening.
    const eye = (t: number, h: number, offset = 0): V => {
      const x = s * (32 + 15 * t),
        edge = Math.max(0, 1 - t * t);
      const z = 1.6 * t + eyeH * h * edge ** 0.78 * (1 - 0.12 * t * h) + 0.42 * edge;
      return [x, front(x, z) + 1 + edge * (4.7 - 1.65 * h * h) + offset, z];
    };
    b.flex(2, ([x, , z]) => [0, -11, -z + (1.6 * (s * x - 32)) / 15 - 1.3]);
    b.sheet(implant ? "dark" : "inner", 16, 6, (u, v) => eye((u * 2 - 1) * s, v * 2 - 1), false);
    b.flex(2, ([x, , z]) => [1, -12, -z + (1.6 * (s * x - 32)) / 15 - 1.3]);
    for (const ring of implant ? [1, 0.9, 0.74, 0.57, 0.39] : [1, 0.84, 0.43]) {
      b.sheet(
        implant
          ? ring === 0.9
            ? "glow"
            : ring === 0.57
              ? "top"
              : ring === 1
                ? "metal"
                : "dark"
          : ring === 1 || ring < 0.5
            ? "dark"
            : f.optics === "natural" || chrome?.sites.some((l) => l.site === "eye")
              ? "top"
              : "glow",
        18,
        4,
        (u, v) => {
          const t = 0.394 * ring * v * Math.sin(u * tau) * s;
          const h =
            clamp(
              0.5 +
                (5.9 * ring * v * Math.cos(u * tau) - 1.6 * t + 0.06) /
                  (2 * eyeH * (1 - t * t) ** 0.78),
            ) *
              2 -
            1;
          return eye(t, h, 1.55 - ring);
        },
      );
    }
    b.bead("white", eye(0.12 * s, 0.35, 1.9), [0.94, 0.63, 0.95], 8);
    b.bead("white", eye(-0.17 * s, -0.35, 1.5), [0.53, 0.4, 0.53], 6);
    // Each lid folds down over the eyeball along its curved surface.
    // The iris and white tuck into the socket as the lids meet.
    for (const h of [1, -1]) {
      b.flex(1, ([x, , z]) => {
        const t = (x * s - 32) / 15;
        if (Math.abs(t) >= 1) return [0, 0, 0];
        const rim = eye(t, h, 0.9);
        const shut = eye(t, -0.27, 2.55);
        const weight = clamp(1 - ((z - rim[2]) * h) / 3.5);
        return [0, (shut[1] - rim[1]) * weight, (shut[2] - rim[2]) * weight];
      });
      b.sheet(
        implant ? "metal" : "skin",
        22,
        3,
        (u, v) => {
          const t = (u * 2 - 1) * s;
          const rim = eye(t, h, 1);
          const fold = h === 1 ? v : 1 - v;
          const z = rim[2] + h * fold * (h === 1 ? 5.6 : 4.2);
          const crease = h === 1 ? 0.43 : 0.25;
          return [
            rim[0],
            (rim[1] + 0.71) * (1 - fold) +
              (front(rim[0], z) - 0.4) * fold +
              crease * Math.sin(fold * tau * 0.77),
            z,
          ];
        },
        false,
        0.88,
      );
      // Translate the whole lash, including its upper edge, to the new lid.
      b.flex(1, ([x, , z]) => {
        const t = (x * s - 32) / 15;
        if (Math.abs(t) >= 1) return [0, 0, 0];
        const rim = eye(t, h, 0.9);
        const shut = eye(t, -0.27, 2.88);
        return [0, shut[1] - rim[1], shut[2] - rim[2] - (z - rim[2]) * 0.44];
      });
      const lash = h === 1 || f.makeup !== "none";
      b.strand(
        lash ? "dark" : "extra",
        [-1, -0.6, 0, 0.56, 1, 1.18].map((t) => eye(t, h, 0.9)),
        [0.25, 0.67, lash ? 1.1 : 0.58, lash && f.makeup !== "none" ? 1.92 : 0.86, 0.65, 0.05],
      );
    }
    b.flex(3);
    const lift = f.brow === "arched" ? 5.5 : f.brow === "heavy" ? -1.8 : 0;
    line(
      "bottom",
      [
        [12 * s, 12 + lift * 0.42],
        [22 * s, 14.8 + lift * 0.51],
        [41 * s, 18.7 + lift + s],
        [53 * s, 16 + lift * 0.8],
        [60 * s, 11],
      ],
      [1.5, brow, brow * 0.84, 1.7, 0.2],
      2,
    );
    // Split the brow at the inside corner and feather its upper edge.
    for (let j = 0; j < 8; j++) {
      const x = 12 + j * 3.1;
      const z = 12 + (x - 12) * 0.23 + lift * 0.67;
      line(
        "bottom",
        [
          [s * x, z - brow * 0.55],
          [s * (x + j * 0.59), z + brow * 0.44],
          [s * (x + j * 0.79 + 1.2), z + brow * 1.33],
        ],
        [0.2, 0.89, 0.08],
        2.1,
        0.85,
      );
    }
    b.flex(0);
    if (f.eyes !== "wide" || f.age !== "smooth")
      line(
        "extra",
        [
          [18 * s, 8],
          [31 * s, 11],
          [48 * s, 8],
        ],
        [0.2, f.eyes === "hooded" || f.age !== "smooth" ? 1 : 0.63, 0.15],
        0.7,
        0.7,
      );
    if (f.age !== "smooth") {
      line(
        "extra",
        [
          [21 * s, -11],
          [37 * s, -14],
          [50 * s, -8],
        ],
        [0.09, 0.79, 0.17],
        1,
        0.74,
      );
      line(
        "extra",
        [
          [18 * s, -40],
          [26 * s, -50],
          [33 * s, -68],
        ],
        [0.18, 0.63, 0.09],
        0.66,
        0.81,
      );
      if (f.age === "weathered")
        for (const z of [3, -3, -9])
          line(
            "extra",
            [
              [50 * s, 1],
              [62 * s, z],
              [66 * s, z + 1],
            ],
            [0.3, 0.69, 0.13],
            0.75,
            0.68,
          );
    }
    line(
      "extra",
      [
        [(wing - 7) * s, -39.8],
        [(wing - 2) * s, -37.6],
        [(wing + 2) * s, -37.2],
      ],
      [0.4, 1.6, 0.25],
      0.88,
      0.27,
    );
    if (f.freckles)
      for (let i = 1; i < 31; i++) {
        const p = on(
          s * (11 + 42 * (0.5 + 0.5 * Math.sin(31.3 * i * i + s))),
          -21 + 9 * Math.sin(i * 7.12 + s * 2) - 4 * Math.cos(i * i),
          0.52,
        );
        b.bead("extra", p, [i % 3 ? 0.63 : 1.04, 0.58, i % 3 ? 0.67 : 1.1], 6, 0.92);
      }
    if (implant) {
      line(
        "dark",
        [
          [49 * s, 11],
          [58 * s, 8],
          [61 * s, -5],
          [51 * s, -17],
          [32 * s, -18],
        ],
        3.5,
        1.6,
      );
      line(
        "metal",
        [
          [49 * s, 11],
          [58 * s, 8],
          [61 * s, -5],
          [51 * s, -17],
          [32 * s, -18],
        ],
        2,
        4,
      );
      line(
        "glow",
        [
          [52 * s, -16],
          [45 * s, -19],
          [33 * s, -19],
        ],
        1.5,
        5,
      );
      for (let j = 0; j < 3; j++)
        b.bead("glow", on((51 + 3 * j) * s, 14 - j * 2, 3.2), [1.2, 1.2, 1.2], 7);
      if (
        implant.options.includes("targeting_scope") ||
        implant.options.includes("cybereye_dartgun")
      ) {
        b.bead("metal", on(54 * s, 0, 4), [6, 6, 6]);
        b.bead("dark", on(54 * s, 0, 9), [4, 3, 4]);
        b.bead("glow", on(54 * s, 0, 11), [2, 2, 2]);
      }
    } else if (f.optics === "cybernetic" && !chrome?.sites.some((l) => l.site === "eye")) {
      line(
        "metal",
        [
          [49 * s, 9],
          [56 * s, 6],
          [57 * s, -5],
          [50 * s, -13],
          [41 * s, -14],
        ],
        2.1,
        2,
      );
      line(
        "glow",
        [
          [53 * s, -12],
          [46 * s, -16],
          [40 * s, -16],
        ],
        1.1,
        2.6,
      );
    }
  }
  if (f.optics === "mirrorshades") eyewear(b, "mirror");
  if (f.metal === "septum" || f.metal === "both")
    b.strand(
      "metal",
      Array.from({ length: 15 }, (_, i) => {
        const t = (i * tau) / 14;
        // The upper arc enters the septum. Measure from this nose
        // rather than floating at the tip of the widest preset.
        return [
          6.8 * Math.sin(t),
          front(0, -38) - 1.6 - 4.1 * Math.cos(t),
          -41 + 6.8 * Math.cos(t),
        ] as V;
      }),
      1.45,
    );
  b.flex(4);
  const lipZ = -60 - length * 0.32;
  for (const h of [-1, 1]) {
    b.sheet(
      "lip",
      26,
      5,
      (u, v) => {
        const t = 2 * u - 1;
        const z =
          lipZ +
          (t * t - 0.6) * 1.7 +
          0.75 * t +
          h *
            (1 - t * t) *
            (h === 1 ? 4.1 + 2.5 * bump(Math.abs(t) - 0.3, 0.22) : 6) *
            (h === 1 ? v : 1 - v);
        return on(t * 24, z, 0.61 + (1 - t * t) * (1.9 + Math.sin(v * 3.1) * 2.3));
      },
      false,
      h > 0 ? 0.68 : 1,
    );
  }
  line(
    "dark",
    [
      [-24, lipZ - 0.1],
      [-10, lipZ - 1.17],
      [0, lipZ - 0.73],
      [10, lipZ - 0.9],
      [24, lipZ + 1.3],
    ],
    [0.2, 0.57, 0.7, 0.57, 0.2],
    3.2,
  );
  b.flex(0);
  if (f.scar !== "none") {
    const path: [number, number][] =
      f.scar === "brow"
        ? [
            [-45, 37],
            [-39, 23],
            [-37, 16],
            [-32, 10],
          ]
        : [
            [52, -9],
            [43, -27],
            [40, -30],
            [31, -51],
          ];
    line("extra", path, [0.1, 2.1, 1.7, 0.1], f.scar === "brow" ? 6 : 1.4, 0.74);
  }
  if (chrome?.threading) {
    for (const s of [-1, 1]) {
      line(
        "metal",
        [
          [67 * s, -12],
          [59 * s, -26],
          [47 * s, -36],
          [45 * s, -53],
          [32 * s, -70],
        ],
        1.6,
        2,
      );
      line(
        "dark",
        [
          [62 * s, -22],
          [64 * s, -31],
          [48 * s, -43],
        ],
        1.15,
        1.8,
      );
    }
  }
  if (chrome?.tattoo) {
    for (const j of [0, 1, 2]) {
      line(
        "glow",
        [
          [-57 + j * 6, -25],
          [-50 + j * 6, -33],
          [-40 + j * 6, -34],
          [-34 + j * 6, -42],
        ],
        1.25,
        2.8,
      );
      b.bead("glow", on(-34 + j * 6, -42, 2.8), [1.7, 1.7, 1.7], 7);
    }
  }
  if (f.ink === "teardrop")
    b.strand("dark", [on(-44, -13), on(-44, -21), on(-44, -26)], [0.3, 3.5, 0.3]);
  if (f.ink === "circuit") {
    for (const k of [0, 5])
      line(
        "dark",
        [
          [-60 + k, 10],
          [-60 + k, -19],
          [-45 + k, -29],
          [-42 + k, -40],
        ],
        1.4,
        1.7,
      );
    b.bead("glow", on(-37, -40, 2), [2.6, 2, 2.6]);
  }
  if (f.beard === "full" || f.beard === "stubble" || f.beard === "goatee") {
    const full = f.beard === "full",
      half = f.beard === "goatee" ? 0.64 : 1.48;
    b.flex(6, (_, u, t) => [u, t, 5]);
    b.sheet(
      f.beard === "stubble" ? "leather" : "bottom",
      40,
      18,
      (u, v) => {
        const a = (2 * u - 1) * half;
        const edge = Math.abs(a) / half;
        const base = -chin + 1 + edge ** 3 * 44;
        const top =
          (full || f.beard === "stubble"
            ? -72 + 55 * edge ** 1.92 + 5 * bump(edge - 0.43, 0.08) + 3 * bump(edge, 0.11)
            : -73 + 16 * edge) +
          1.08 * Math.sin(52 * a) +
          1.85 * Math.cos(27 * a + 1.27);
        const z = base + v * (top - base);
        const x = rx(z) * Math.sin(a);
        const grow = (full ? 12 : f.beard === "goatee" ? 7 : 0) * (1 - edge ** 3) * (1 - v ** 2);
        return [x * (1 + grow / 150), front(x, z) + 1.3 + grow * 0.7, z - grow * (1 - v)];
      },
      false,
    );
    b.flex(0);
    if (full) {
      b.bead("bottom", [0, 54, -chin + 4], [33, 25, 16], 16);
      for (const s of [-1, 1]) {
        b.strand(
          "bottom",
          [
            [s * (72 + width), 9, -9],
            [s * (68 + width), 14, -34],
            [s * 60, 37, -67],
            [s * 40, 54, -90],
            [s * 9, 65, -chin + 2],
          ],
          [1.5, 5.5, 8.3, 13, 13],
          1.2,
          10,
        );
        for (let i = 0; i < 23; i++) {
          const t = i / 22;
          const x = s * (33 + t * 31);
          const z = -66 + Math.pow(t, 1.6) * 34 + 3 * Math.sin(i * 2.41);
          line(
            "bottom",
            [
              [x, z + 2.1],
              [x - s * 2, z - 7],
              [x - s * 6, z - 21],
            ],
            [0.3, 1.84, 0.15],
            2.7,
            0.83,
          );
        }
        for (let i = 0; i < 12; i++) {
          const x = s * (i * 2.7 + 1),
            z = -77 + Math.abs(x) * 0.22;
          line(
            "bottom",
            [
              [x, z],
              [x, z - 7],
              [x * 0.91, -98],
            ],
            [1, 3, 1],
            6,
            0.72 + (i % 3) * 0.1,
          );
        }
      }
    }
  }
  if (f.beard !== "none" && f.beard !== "stubble")
    for (const s of [-1, 1])
      line(
        "bottom",
        [
          [s * 0.3, -48],
          [s * 12, -49],
          [s * 22, -53],
          [s * 28, f.beard === "full" ? -68 : -62],
        ],
        [2.7, 5, 5, f.beard === "full" ? 2.5 : 0.7],
        4,
      );
  hairOn(
    b,
    chrome?.techhair && !f.accent ? { ...f, accent: chrome.color } : f,
    surface,
    covered,
    detail,
  );
  b.flex(0);
  return on;
}
