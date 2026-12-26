/** What is theirs, and what one of them might bring home. */
import type { Builder } from "../build";
import type { V3 } from "../view";
import {
  black,
  chrome,
  cloth,
  curve,
  enamel,
  glass,
  leather,
  lit,
  matt,
  mixed,
  plastic,
  rubber,
  rusty,
  shaded,
  steel,
  wood,
  type Kit,
  type Make,
} from "./kit";

/** Rope round and round something. */
function rope(b: Builder, x: number, y: number, z: number, r: number, h: number, color: string) {
  const n = Math.round(h / 0.022);
  for (let i = 0; i < n; i++)
    b.lathe(
      x,
      y,
      z + i * 0.022,
      [
        [r, 0],
        [r + 0.006, 0.006],
        [r + 0.006, 0.016],
        [r, 0.022],
      ],
      cloth(shaded(color, i % 2 ? 0.95 : 1.08)),
      14,
    );
}
const shelf = (
  b: Builder,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  color: string,
) => {
  b.box(x, y, z - 0.035, w, d, 0.02, wood("#6b4528"));
  b.cushion(x, y, z - 0.022, w * 0.97, d * 0.97, 0.035, cloth(color), 5);
};
const bowl = (b: Builder, x: number, k: Kit, food: string) => {
  b.lathe(
    x,
    0,
    0,
    [
      [0, 0.004],
      [0.095, 0],
      [0.105, 0.012],
      [0.088, 0.062],
      [0.08, 0.064],
      [0.066, 0.022],
      [0, 0.018],
    ],
    enamel(k.color),
    22,
  );
  b.drum(x, 0, 0.018, 0.074, 0.018, enamel(food), { soft: 0.004 });
};

export const PETS: Record<string, Make> = {
  bowls: (b, k) => {
    b.box(0, 0, 0, 0.47, 0.22, 0.006, rubber);
    b.at(0, 0, 0.006, () => {
      bowl(b, -0.11, k, "#5f9fb4");
      bowl(b, 0.11, k, "#7a4a2a");
      for (let i = 0; i < 26; i++) {
        const [a, r] = [i * 2.4, 0.06 * Math.sqrt(i / 26)];
        b.ball(
          0.11 + Math.cos(a) * r,
          Math.sin(a) * r,
          0.04 + (1 - i / 26) * 0.014,
          0.009,
          matt(i % 3 ? "#8a5630" : "#a3432c"),
          0.7,
        );
      }
    });
  },
  carton: (b, k) => {
    const side = matt(k.color);
    const inner = matt(shaded(k.color, 0.72));
    const [w, h, t] = [0.44, 0.27, 0.008];
    b.box(0, 0, 0, w, w, 0.01, inner);
    for (const s of [-1, 1]) {
      b.box((s * w) / 2, 0, 0, t, w, h, side, 0.002);
      b.box(0, (s * w) / 2, 0, w, t, h, side, 0.002);
      // Flaps, one each way.
      b.at((s * w) / 2, 0, h, () => b.box(s * 0.05, 0, 0, 0.1, w * 0.98, 0.006, side, 0.002), {
        roll: s * 38,
      });
      b.at(0, (s * w) / 2, h, () => b.box(0, s * 0.045, 0, w * 0.98, 0.09, 0.006, side, 0.002), {
        tip: s * -30,
      });
    }
    b.box(0, -w / 2 - 0.0055, 0.06, 0.16, 0.003, 0.1, matt(shaded(k.color, 0.6)), 0.001);
    b.box(0, -w / 2 - 0.006, 0, 0.05, 0.003, h, matt("#d8cba8"), 0.001);
    b.cushion(0, 0, 0.008, 0.38, 0.38, 0.03, cloth("#8d8673"), 4);
  },
  basket: (b, k) => {
    const [w, d] = [0.7, 0.46];
    const ring: V3[] = [];
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2 - Math.PI / 2;
      // Lower at the front, to step over.
      const low = Math.max(0, Math.cos(a + Math.PI / 2)) ** 3;
      const p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.75;
      ring.push([
        p(Math.cos(a)) * (w / 2 - 0.07),
        p(Math.sin(a)) * (d / 2 - 0.07),
        0.085 - low * 0.035,
      ]);
    }
    b.tube(ring, 0.07, cloth(k.color), { sides: 12, shut: true });
    b.tube(
      ring.map(([x, y, z]) => [x, y, z + 0.058] as V3),
      0.03,
      cloth(shaded(k.color, 1.15)),
      { sides: 8, shut: true },
    );
    b.cushion(0, 0, 0.01, w - 0.14, d - 0.12, 0.085, cloth(k.second), 3);
  },
  post: (b, k) => {
    b.box(0, 0, 0, 0.46, 0.46, 0.03, wood("#6b4528"));
    b.cushion(0, 0, 0.024, 0.45, 0.45, 0.02, cloth(k.color), 8);
    rope(b, 0, 0, 0.04, 0.05, 0.75, "#c9a870");
    shelf(b, 0, 0, 0.85, 0.36, 0.36, k.color);
    // Something to hit.
    b.tube(
      curve(
        [
          [0.15, -0.12, 0.82],
          [0.16, -0.13, 0.7],
          [0.15, -0.12, 0.62],
        ],
        false,
        4,
      ),
      0.003,
      black,
    );
    b.ball(0.15, -0.12, 0.6, 0.024, enamel("#ff3d7f"));
  },
  heatmat: (b, k) => {
    b.cushion(0, 0, 0, 0.72, 0.47, 0.02, leather(k.color), 9);
    const line: V3[] = [];
    for (let i = 0; i < 7; i++) {
      const x = -0.27 + i * 0.09;
      const e = i % 2 ? -1 : 1;
      line.push([x, -0.16 * e, 0.02], [x, 0.16 * e, 0.02]);
    }
    b.tube(line, 0.005, lit(k, 2.4), { sides: 6 });
    b.box(0.33, 0.19, 0.012, 0.05, 0.03, 0.014, black);
    b.tube(
      curve(
        [
          [0.35, 0.2, 0.012],
          [0.37, 0.24, 0.008],
        ],
        false,
        3,
      ),
      0.005,
      rubber,
    );
  },
  chaser: (b, k) => {
    b.drum(0, 0, 0, 0.1, 0.05, rubber);
    b.drum(0, 0, 0.05, 0.085, 0.1, plastic(k.color), { top: 0.07 });
    b.drum(0, 0, 0.15, 0.03, 0.03, chrome);
    b.at(0, 0, 0.215, () => {
      b.ball(0, 0, 0, 0.052, plastic(k.color));
      b.at(0, -0.044, -0.008, () => b.drum(0, 0, 0, 0.02, 0.022, chrome), { tip: 100 });
      b.ball(0, -0.066, -0.012, 0.012, lit(k, 6));
    });
  },
  tower: (b, k) => {
    const rug = k.color;
    b.box(0, 0, 0, 0.72, 0.47, 0.035, wood(k.second));
    b.cushion(0, 0, 0.028, 0.7, 0.45, 0.02, cloth(rug), 9);
    rope(b, -0.22, 0.1, 0.04, 0.042, 1.04, "#c9a870");
    rope(b, 0.22, 0.1, 0.04, 0.042, 0.52, "#c9a870");
    rope(b, 0.04, 0.14, 0.62, 0.042, 1.05, "#c9a870");
    shelf(b, 0.18, 0.02, 0.6, 0.34, 0.4, rug);
    shelf(b, -0.18, 0.02, 1.12, 0.34, 0.4, rug);
    b.box(0.04, 0.14, 0.565, 0.1, 0.1, 0.06, wood(k.second));
    // The top one has sides, and its name in lights.
    b.box(0, 0.02, 1.665, 0.44, 0.42, 0.02, wood(k.second));
    b.cushion(0, 0.02, 1.68, 0.42, 0.4, 0.045, cloth(shaded(rug, 1.1)), 5);
    const rim: V3[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.6;
      rim.push([p(Math.cos(a)) * 0.2, 0.02 + p(Math.sin(a)) * 0.19, 1.725]);
    }
    b.tube(rim, 0.022, cloth(rug), { sides: 8, shut: true });
    b.tube(
      [
        [-0.2, -0.195, 1.672],
        [0.2, -0.195, 1.672],
      ],
      0.007,
      lit(k, 4),
    );
    // A box to be in, halfway down.
    b.box(-0.2, 0.0, 0.05, 0.28, 0.36, 0.26, cloth(shaded(rug, 0.85)), 0.03);
    b.at(-0.2, -0.181, 0.18, () => b.drum(0, 0, 0, 0.085, 0.004, matt("#0b0c0f")), { tip: 90 });
    b.tube(
      [
        [0.3, -0.1, 0.57],
        [0.3, -0.1, 0.42],
      ],
      0.003,
      black,
    );
    b.ball(0.3, -0.1, 0.4, 0.026, lit(k, 3));
  },
  dock: (b, k) => {
    b.box(0, 0.02, 0, 0.7, 0.62, 0.035, steel("#5a626a"), 0.02);
    b.cushion(0, -0.02, 0.03, 0.56, 0.5, 0.035, rubber, 7);
    // A stripe of what it is made of, and the charging post at the back.
    for (const s of [-1, 1]) b.box(s * 0.325, 0.02, 0.034, 0.035, 0.58, 0.008, enamel(k.color));
    b.box(0, 0.3, 0.03, 0.34, 0.07, 0.15, enamel(k.color), 0.02);
    b.box(0, 0.262, 0.11, 0.2, 0.006, 0.02, lit(k, 5), 0.002);
    for (const s of [-1, 1])
      b.at(s * 0.06, 0.262, 0.07, () => b.drum(0, 0, 0, 0.012, 0.02, chrome), { tip: 90 });
    b.tube(
      curve(
        [
          [0.14, 0.33, 0.08],
          [0.24, 0.35, 0.03],
          [0.32, 0.34, 0.02],
        ],
        false,
        4,
      ),
      0.011,
      black,
    );
  },
  p_key: (b) => {
    stand(b);
    b.at(0, 0, 0.1, () => {
      b.box(0, 0, 0.02, 0.05, 0.016, 0.05, black, 0.008);
      b.box(0, -0.0085, 0.045, 0.02, 0.003, 0.012, { color: "#ff3b30", glow: 1.4 });
      b.box(0, 0, -0.05, 0.012, 0.004, 0.07, chrome);
      b.lathe(
        0,
        0,
        0.074,
        [
          [0.012, 0],
          [0.016, 0.003],
          [0.012, 0.006],
        ],
        chrome,
      );
    });
  },
  p_finger: (b) => {
    stand(b);
    b.drum(0, 0, 0.06, 0.012, 0.035, chrome);
    b.ball(0, 0, 0.097, 0.013, steel("#3b4046"));
    b.drum(0, 0, 0.1, 0.0115, 0.03, chrome);
    b.ball(0, 0, 0.132, 0.012, steel("#3b4046"));
    b.drum(0, 0, 0.134, 0.0105, 0.018, chrome, { top: 0.009 });
    b.ball(0, 0, 0.152, 0.0095, chrome);
    b.box(0, -0.0095, 0.138, 0.012, 0.003, 0.018, enamel("#c8452f"), 0.001);
    b.tube(
      curve(
        [
          [0.004, 0, 0.06],
          [0.02, 0, 0.05],
          [0.026, 0.004, 0.065],
        ],
        false,
        4,
      ),
      0.0022,
      enamel("#c8452f"),
    );
  },
  p_chip: (b) => {
    stand(b);
    b.at(
      0,
      0.004,
      0.125,
      () => {
        b.drum(0, 0, -0.006, 0.055, 0.012, enamel("#1f7a52"), { sides: 28 });
        for (let i = 0; i < 8; i++)
          b.at(
            0,
            0,
            0,
            () => b.box(0.048, 0, -0.0065, 0.016, 0.018, 0.013, enamel("#ece6d8"), 0.001),
            {
              spin: i * 45,
            },
          );
        b.drum(0, 0, -0.007, 0.03, 0.014, enamel("#d9b04a"));
      },
      { tip: 80 },
    );
  },
  p_drone: (b) => {
    b.at(
      0,
      0,
      0.05,
      () => {
        b.box(0, 0, 0, 0.07, 0.09, 0.03, rusty("#4a5058"), 0.01);
        b.ball(0, -0.048, 0.014, 0.012, { color: "#1a0c0e", gloss: 0.9 });
        for (const [x, y] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const) {
          b.tube(
            [
              [x * 0.03, y * 0.035, 0.015],
              [x * 0.075, y * 0.07, 0.02],
            ],
            0.005,
            black,
          );
          if (x + y < 2)
            b.at(
              x * 0.075,
              y * 0.07,
              0.024,
              () => b.box(0, 0, 0, 0.07, 0.009, 0.002, matt("#9aa0a6")),
              { spin: x * 40 + y * 25 },
            );
        }
        b.tube(
          curve(
            [
              [0.02, 0.05, 0.02],
              [0.04, 0.08, 0.04],
              [0.03, 0.09, 0.06],
            ],
            false,
            4,
          ),
          0.002,
          enamel("#c8452f"),
        );
      },
      { roll: 14, tip: -12, spin: 24 },
    );
    b.drum(0, 0, 0, 0.09, 0.035, wood("#3a2a20"));
  },
  p_tooth: (b) => {
    const gold = { color: "#e6b23a", gloss: 0.86, metal: 1 };
    b.drum(0, 0, 0, 0.055, 0.02, wood("#3a2a20"));
    b.drum(0, 0, 0.02, 0.045, 0.006, cloth("#7c2b36"));
    b.cushion(0, 0, 0.064, 0.05, 0.045, 0.045, gold, 3);
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [0, 1],
    ] as const)
      b.tube(
        [
          [x * 0.012, y * 0.01, 0.075],
          [x * 0.016, y * 0.012, 0.03],
        ],
        0.008,
        gold,
      );
    b.lathe(
      0,
      0,
      0.02,
      [
        [0.052, 0],
        [0.052, 0.09],
        [0.04, 0.115],
        [0, 0.125],
      ],
      glass(),
    );
  },
  p_charm: (b) => {
    stand(b);
    b.tube(
      curve(
        [
          [0, 0, 0.19],
          [0.012, 0, 0.17],
          [0, 0, 0.15],
        ],
        false,
        4,
      ),
      0.003,
      enamel("#c8452f"),
    );
    b.cushion(0, 0, 0.075, 0.07, 0.02, 0.08, cloth("#c8452f"), 5);
    b.box(0, -0.011, 0.09, 0.03, 0.002, 0.045, enamel("#e6b23a"), 0.001);
    for (const s of [-1, 1])
      b.tube(
        [
          [s * 0.006, 0, 0.075],
          [s * 0.012, 0, 0.045],
        ],
        0.0035,
        enamel("#e6b23a"),
      );
  },
};
/** Pinned up like something out of a museum. */
function stand(b: Builder) {
  b.box(0, 0, 0, 0.11, 0.08, 0.022, wood("#3a2a20"));
  b.tube(
    [
      [0, 0.012, 0.02],
      [0, 0.012, 0.075],
    ],
    0.003,
    steel("#8d959d"),
  );
  b.box(
    0,
    -0.041,
    0.005,
    0.04,
    0.002,
    0.01,
    { color: mixed("#e6b23a", "#ffffff", 0.2), metal: 0.8, gloss: 0.6 },
    0.0005,
  );
}
