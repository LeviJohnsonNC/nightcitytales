/** Lamps, and signs somebody has taken down from outside somewhere. */
import type { V3 } from "../view";
import type { Builder } from "../build";
import { HOME_TALL } from "@/engine/homeRoom";
import {
  black,
  chrome,
  curve,
  enamel,
  glass,
  lit,
  matt,
  neon,
  shaded,
  some,
  steel,
  type Make,
} from "./kit";

const flex = (b: Builder, down: number, skin = black) => {
  b.tube(
    [
      [0, 0, HOME_TALL],
      [0, 0, down],
    ],
    0.006,
    skin,
    { sides: 5 },
  );
  b.drum(0, 0, HOME_TALL - 0.03, 0.045, 0.03, skin, { sides: 14 });
};
/** What holds a neon sign off the wall: a frame, and its box of tricks. */
const backing = (b: Builder, w: number, h: number) => {
  for (const z of [-h * 0.28, h * 0.24])
    b.tube(
      [
        [-w * 0.44, 0.02, z],
        [w * 0.44, 0.02, z],
      ],
      0.006,
      black,
      { sides: 5 },
    );
  for (const x of [-w * 0.36, w * 0.36]) b.box(x, 0.028, -h * 0.34, 0.02, 0.03, h * 0.66, black);
  b.box(w * 0.3, 0.02, -h * 0.47, 0.14, 0.05, 0.07, black);
  b.tube(
    curve(
      [
        [w * 0.36, 0.03, -h * 0.44],
        [w * 0.44, 0.035, -h * 0.6],
        [w * 0.4, 0.035, -h * 0.9],
      ],
      false,
      4,
    ),
    0.005,
    black,
    { sides: 4 },
  );
};

export const SHINING: Record<string, Make> = {
  bulb(b, k) {
    flex(b, 2.14);
    const socket = steel("#ac8141");
    b.drum(0, 0, 2.07, 0.033, 0.08, socket, { sides: 12 });
    // A wire guard with a shade made from a stamped steel cap.
    b.lathe(
      0,
      0,
      2.055,
      [
        [0, 0],
        [0.119, 0],
        [0.119, 0.01],
        [0.063, 0.05],
        [0.042, 0.05],
        [0.035, 0.067],
        [0, 0.067],
      ],
      steel("#42424c"),
      16,
    );
    b.drum(0, 0, 2.05, 0.119, 0.009, socket, { sides: 16 });
    for (let i = 0; i < 5; i++) {
      const point = (r: number, z: number): V3 => [
        r * Math.cos(i * 1.2566),
        r * Math.sin(i * 1.2566),
        z,
      ];
      b.tube(
        [point(0.084, 2.052), point(0.072, 1.942), point(0.032, 1.916), point(0, 1.916)],
        0.0035,
        black,
        { sides: 4 },
      );
    }
    b.drum(0, 0, 1.911, 0.039, 0.008, socket, { sides: 10 });
    b.lathe(
      0,
      0,
      1.94,
      [
        [0, 0],
        [0.03, 0.006],
        [0.047, 0.04],
        [0.04, 0.08],
        [0.02, 0.12],
        [0.02, 0.14],
      ],
      lit(k, 7),
      16,
    );
  },
  paper(b, k) {
    flex(b, 2.2);
    const skin = k.on ? { ...lit(k, 1.9), color: shadedPaper(k.color, k.glow) } : matt(k.color);
    b.ball(0, 0, 1.95, 0.235, skin, 0.94);
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.062,
        r = Math.sqrt(Math.max(0, 1 - (z / 0.222) ** 2)) * 0.2365;
      b.lathe(
        0,
        0,
        1.95 + z,
        [
          [r, -0.002],
          [r + 0.0015, 0],
          [r, 0.002],
        ],
        matt(shaded(k.color, 0.7)),
        26,
      );
    }
    for (const z of [-0.222, 0.215]) b.drum(0, 0, 1.95 + z, 0.055, 0.008, black, { sides: 14 });
  },
  dome(b, k) {
    flex(b, 1.96);
    b.drum(0, 0, 1.9, 0.03, 0.07, chrome, { sides: 12 });
    b.lathe(
      0,
      0,
      1.68,
      [
        [0.235, 0],
        [0.24, 0.012],
        [0.2, 0.09],
        [0.12, 0.17],
        [0.05, 0.21],
        [0.03, 0.23],
      ],
      enamel(k.color),
      28,
    );
    b.lathe(
      0,
      0,
      1.68,
      [
        [0.03, 0.22],
        [0.115, 0.16],
        [0.195, 0.085],
        [0.235, 0],
      ],
      { color: "#f3ead6", gloss: 0.4, glow: k.on ? 0.9 : 0 },
      28,
    );
    b.ball(0, 0, 1.75, 0.05, lit(k, 7));
  },
  floorlamp(b, k) {
    b.drum(0, 0, 0, 0.15, 0.022, steel("#4a5058"), { sides: 26 });
    b.drum(0, 0, 0.02, 0.012, 1.3, steel("#8d7a4a"), { sides: 10 });
    const skin = k.on ? { ...lit(k, 1.7), color: shadedPaper(k.color, k.glow) } : matt(k.color);
    b.lathe(
      0,
      0,
      1.26,
      [
        [0.215, 0],
        [0.155, 0.31],
      ],
      skin,
      26,
    );
    b.lathe(
      0,
      0,
      1.26,
      [
        [0.15, 0.31],
        [0.21, 0],
      ],
      skin,
      26,
    );
    for (const [r, z] of [
      [0.216, 1.26],
      [0.156, 1.565],
    ] as const)
      b.lathe(
        0,
        0,
        z,
        [
          [r - 0.004, 0],
          [r + 0.003, 0.002],
          [r + 0.003, 0.012],
          [r - 0.004, 0.014],
        ],
        matt(shaded(k.color, 0.6)),
        26,
      );
    b.ball(0, 0, 1.4, 0.045, lit(k, 7));
    b.tube(
      [
        [0.03, 0.02, 1.3],
        [0.03, 0.02, 1.16],
      ],
      0.003,
      chrome,
      { sides: 4 },
    );
  },
  desklamp(b, k) {
    b.drum(0, 0.05, 0, 0.075, 0.018, enamel(k.color));
    b.tube(
      [
        [0, 0.05, 0.01],
        [0, 0.11, 0.2],
      ],
      0.007,
      chrome,
    );
    b.tube(
      [
        [0, 0.11, 0.2],
        [0, -0.04, 0.38],
      ],
      0.007,
      chrome,
    );
    b.ball(0, 0.11, 0.2, 0.014, black);
    b.at(
      0,
      -0.05,
      0.385,
      () => {
        b.lathe(
          0,
          0,
          -0.1,
          [
            [0.075, 0],
            [0.078, 0.008],
            [0.045, 0.07],
            [0.02, 0.1],
            [0, 0.1],
          ],
          enamel(k.color),
          18,
        );
        b.lathe(
          0,
          0,
          -0.1,
          [
            [0, 0.075],
            [0.04, 0.06],
            [0.074, 0],
          ],
          { color: "#f3ead6", gloss: 0.3, glow: k.on ? 1.4 : 0 },
          18,
        );
        b.ball(0, 0, -0.06, 0.024, lit(k, 7));
      },
      { tip: -26 },
    );
  },
  lava(b, k) {
    b.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [0.065, 0],
        [0.068, 0.01],
        [0.045, 0.1],
        [0.05, 0.11],
      ],
      steel(k.color),
      20,
    );
    b.lathe(
      0,
      0,
      0.11,
      [
        [0.05, 0],
        [0.057, 0.05],
        [0.045, 0.16],
        [0.032, 0.21],
      ],
      { ...glass(k.glow, 0.5), glow: k.on ? 1.1 : 0 },
      20,
    );
    for (const [z, r, x] of [
      [0.14, 0.036, 0],
      [0.2, 0.024, 0.008],
      [0.245, 0.028, -0.006],
      [0.295, 0.014, 0.004],
    ] as const)
      b.ball(x, 0, z, r, lit(k, 4.5), 1.25);
    b.lathe(
      0,
      0,
      0.32,
      [
        [0.033, 0],
        [0.036, 0.006],
        [0.02, 0.08],
        [0, 0.085],
      ],
      steel(k.color),
      20,
    );
  },
  tubes(b, k) {
    for (const [x, tilt, long, pink] of [
      [-0.09, 5, 1.62, 0],
      [0.1, -7, 1.46, 1],
    ] as const)
      b.at(
        x,
        0.02,
        0.02,
        () => {
          const one = pink ? { ...k, glow: "#ff3d7f" as const } : k;
          b.box(0, 0.035, 0, 0.05, 0.025, long, enamel("#d8d2c4"), 0.006);
          b.tube(
            [
              [0, 0, 0.05],
              [0, 0, long - 0.05],
            ],
            0.017,
            lit(k.glow === "#ff3d7f" && pink ? { ...one, glow: "#35e0ff" } : one, 6.5),
          );
          for (const z of [0.02, long - 0.06]) b.box(0, 0.006, z, 0.045, 0.045, 0.045, black);
        },
        { tip: -5, roll: tilt },
      );
    b.tube(
      curve(
        [
          [-0.09, 0.03, 0.03],
          [0.02, -0.08, 0.008],
          [0.16, -0.02, 0.008],
          [0.24, 0.08, 0.008],
        ],
        false,
        5,
      ),
      0.006,
      black,
      { sides: 5 },
    );
  },
  strings(b, k) {
    const dips: V3[] = [];
    for (let i = 0; i <= 4; i++) {
      const x = -0.98 + i * 0.49;
      dips.push([x, 0.02, 0.15]);
      if (i < 4) dips.push([x + 0.245, 0, -0.06]);
      b.box(x, 0.04, 0.13, 0.016, 0.02, 0.04, chrome);
    }
    const line = curve(dips, false, 6);
    b.tube(line, 0.004, black, { sides: 4 });
    line.forEach(([x, y, z], i) => {
      if (i % 3 !== 1) return;
      b.drum(x, y, z - 0.03, 0.008, 0.025, black, { sides: 6 });
      b.ball(x, y - 0.004, z - 0.045, 0.02, lit(k, 6), 1.25);
    });
  },
  sign_cat(b, k) {
    backing(b, 0.86, 0.72);
    neon(
      b,
      k,
      [
        [-0.3, 0.2],
        [-0.25, 0.36],
        [-0.12, 0.24],
        [0.02, 0.24],
        [0.13, 0.36],
        [0.19, 0.2],
        [0.16, 0.05],
        [-0.05, -0.04],
        [-0.27, 0.05],
      ],
      { shut: true },
    );
    const other = k.glow === "#ffb02e" ? "#ff3d7f" : "#ffb02e";
    for (const x of [-0.16, 0.05])
      neon(
        b,
        k,
        [
          [x - 0.035, 0.15],
          [x, 0.19],
          [x + 0.035, 0.15],
        ],
        { glow: other, r: 0.009 },
      );
    neon(
      b,
      k,
      [
        [-0.075, 0.08],
        [-0.055, 0.055],
        [-0.035, 0.08],
      ],
      { glow: other, r: 0.009 },
    );
    neon(b, k, [
      [-0.22, 0.0],
      [-0.3, -0.18],
      [-0.26, -0.33],
      [0.1, -0.34],
      [0.26, -0.28],
      [0.3, -0.1],
      [0.42, 0.02],
      [0.38, 0.14],
      [0.31, 0.1],
    ]);
    for (const s of [-1, 1])
      for (const z of [0.09, 0.04])
        neon(
          b,
          k,
          [
            [-0.055 + s * 0.13, z],
            [-0.055 + s * 0.31, z + (z - 0.065) * 1.4],
          ],
          { glow: "#35e0ff", r: 0.006, smooth: false },
        );
  },
  sign_ramen(b, k) {
    backing(b, 0.86, 0.8);
    neon(b, k, [
      [-0.38, 0.0],
      [-0.33, -0.17],
      [-0.18, -0.32],
      [0.18, -0.32],
      [0.33, -0.17],
      [0.38, 0.0],
    ]);
    neon(
      b,
      k,
      [
        [-0.4, 0.02],
        [0.4, 0.02],
      ],
      { smooth: false },
    );
    neon(
      b,
      k,
      [
        [-0.14, -0.35],
        [0.14, -0.35],
      ],
      { smooth: false },
    );
    const warm = k.glow === "#ffb02e" ? "#fff0d8" : "#ffb02e";
    for (let i = 0; i < 3; i++)
      neon(
        b,
        k,
        [
          [-0.26 + i * 0.13, 0.05],
          [-0.2 + i * 0.13, 0.12],
          [-0.13 + i * 0.13, 0.05],
        ],
        { glow: warm, r: 0.009 },
      );
    neon(
      b,
      k,
      [
        [0.1, 0.06],
        [0.38, 0.4],
      ],
      { glow: "#ff4a3a", r: 0.009, smooth: false },
    );
    neon(
      b,
      k,
      [
        [0.17, 0.06],
        [0.44, 0.35],
      ],
      { glow: "#ff4a3a", r: 0.009, smooth: false },
    );
    for (const x of [-0.24, -0.09, 0.05])
      neon(
        b,
        k,
        [
          [x, 0.18],
          [x + 0.035, 0.24],
          [x - 0.02, 0.3],
          [x + 0.02, 0.38],
        ],
        { glow: "#35e0ff", r: 0.007 },
      );
  },
  sign_bolt(b, k) {
    backing(b, 0.66, 0.8);
    neon(
      b,
      k,
      [
        [-0.13, -0.14],
        [-0.24, -0.06],
        [-0.29, 0.14],
        [-0.2, 0.34],
        [0, 0.41],
        [0.2, 0.34],
        [0.29, 0.14],
        [0.24, -0.06],
        [0.13, -0.14],
        [0.12, -0.27],
        [-0.12, -0.27],
      ],
      { shut: true },
    );
    const other = k.glow === "#35e0ff" ? "#ff3d7f" : "#35e0ff";
    for (const s of [-1, 1])
      neon(
        b,
        k,
        [
          [s * 0.06, 0.08],
          [s * 0.12, 0.17],
          [s * 0.2, 0.12],
          [s * 0.18, 0.02],
          [s * 0.09, 0.01],
        ],
        { shut: true, glow: other },
      );
    neon(
      b,
      k,
      [
        [0, -0.02],
        [-0.035, -0.08],
        [0.035, -0.08],
      ],
      { shut: true, glow: other, r: 0.008, smooth: false },
    );
    for (const x of [-0.06, 0, 0.06])
      neon(
        b,
        k,
        [
          [x, -0.17],
          [x, -0.26],
        ],
        { r: 0.008, smooth: false },
      );
    neon(
      b,
      k,
      [
        [-0.34, -0.3],
        [0.34, -0.42],
      ],
      { glow: "#fff0d8", smooth: false },
    );
    neon(
      b,
      k,
      [
        [0.34, -0.3],
        [-0.34, -0.42],
      ],
      { glow: "#fff0d8", smooth: false },
    );
  },
  discoball(b, k) {
    flex(b, 2.26, chrome);
    const rows = 11;
    for (let r = 0; r < rows; r++) {
      const a0 = (r / rows) * Math.PI - Math.PI / 2,
        a1 = ((r + 0.94) / rows) * Math.PI - Math.PI / 2;
      const n = Math.max(4, Math.round(Math.cos((a0 + a1) / 2) * 24));
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [(i / n) * Math.PI * 2, ((i + 0.94) / n) * Math.PI * 2];
        const p = (a: number, t: number): V3 => [
          Math.cos(a) * Math.cos(t) * 0.2,
          Math.cos(a) * Math.sin(t) * 0.2,
          2.06 + Math.sin(a) * 0.2,
        ];
        const hue = some(r * 31 + i);
        b.card([p(a0, t0), p(a0, t1), p(a1, t1), p(a1, t0)], {
          color: hue > 0.8 && k.on ? k.glow : "#dfe6ec",
          gloss: 0.95,
          metal: 1,
          glow: k.on && hue > 0.72 ? 1.6 : 0,
        });
      }
    }
    b.ball(0, 0, 2.06, 0.192, black);
    b.drum(0, 0, 2.25, 0.03, 0.03, chrome, { sides: 10 });
  },
};
/** Paper with a lamp behind it is mostly the color of the lamp. */
function shadedPaper(paper: string, glow: string) {
  const n = (h: string, i: number) => Number.parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(((n(paper, i) * 0.55 + 115) * (n(glow, i) * 0.8 + 51)) / 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
