import { add, mul, unit, type V } from "@/features/play/people/frames";
import { TAU, type Sculpt, type Finish, lerp } from "./mesh";
import { skin } from "./head";
import { spline } from "./weft";
type Way = readonly (readonly [number, number])[];

/** Machined optic rails, seams and audio sockets. Each item follows
 * the same moving surface as the tissue beneath it. */
export function ports(m: Sculpt, surface = skin, cut?: "ren" | "canyon") {
  m.joint = "head";
  m.cast = false;
  for (const side of [-1, 1]) {
    const id = side > 0 ? "R" : "L";
    const at = (x: number, y: number, h: number): V => {
      const p = surface(side * x, y, true).p;
      return add(p, mul(unit([(side * x) / 162, 0.82, 0]), h));
    };
    const trace = (coords: Way, metal: Finish, r: number, h: number) => {
      for (let i = 1; i < coords.length; i++) {
        const [x, y] = coords[i - 1]!,
          [u, v] = coords[i]!;
        m.tube(metal, 6, 9, (t) => at(lerp(x, u, t), lerp(y, v, t), h), r);
      }
    };
    m.part = "optic" + id;
    const way: Way = [
      [155, 365],
      [178, 379],
      [183, 418],
      [152, 451],
      [113, 456],
    ];
    trace(way, "ink", 1.46, 0.25);
    trace(way, "nickel", 0.83, 1.16);
    trace(
      [
        [152, 451],
        [128, 454],
      ],
      "optic",
      0.62,
      1.98,
    );
    for (const [x, y] of [way[0]!, way[2]!, way[4]!]) {
      m.stud("frame", at(x, y, 1), [2.42, 2.32, 2.45], {}, 9);
      m.stud("brass", at(x, y, 2.7), [1.34, 1.42, 1.57], {}, 9);
      m.stud("optic", at(x, y, 3.9), [0.64, 0.73, 0.74], {}, 7);
    }
    m.part = "eye" + id;
    const lower: Way = [
      [183, 416],
      [184, 440],
      [145, 472],
      [107, 475],
    ];
    trace(lower, "ink", 1.9, 0.53);
    trace(lower, "frame", 1.35, 1.84);
    trace(
      [
        [137, 473],
        [119, 474],
      ],
      "glow",
      0.91,
      2.53,
    );
    for (const i of [0, 1, 2]) {
      m.stud("nickel", at(152 + i * 7, 355 - i * 4, 2.1), [1.8, 1.7, 1.9], {}, 7);
      m.stud("glow", at(152 + i * 7, 355 - i * 4, 3.5), [0.88, 0.8, 0.9], {}, 7);
    }
    m.part = "scope" + id;
    for (const [r, h, material] of [
      [7.6, 2, "frame"],
      [6.3, 5.5, "nickel"],
      [4.85, 7.5, "ink"],
      [2.65, 9, "glow"],
    ] as const)
      m.stud(material, at(178, 400, h), [r * 0.9, r, r], {}, 12);

    m.part = "seams";
    const stud = (x: number, row: number, size: number, metal: Finish, centre: Finish) => {
      m.stud("ink", at(x, row, 0.36), [size, size, size], {}, 10);
      m.stud(metal, at(x, row, 0.85 * size), [size * 0.76, size * 0.72, size * 0.74], {}, 10);
      m.stud(centre, at(x, row, 1.43 * size), [size * 0.36, size * 0.36, size * 0.36], {}, 8);
    };
    if (cut === "ren") {
      // An inlaid wing on each cheek bone. The lower trace runs farther
      // on her left and finishes in a single sapphire on the bevel.
      const route: Way = [
        [189, 411],
        [177, 440],
        [142, 465],
        [112, 468],
      ];
      trace(route, "ink", 1.54, 0.29);
      trace(route, "brass", 0.81, 1.19);
      const tip = side < 0 ? 131 : 154;
      const lower: Way = [
        [184, 442],
        [159, 464],
        [tip, side < 0 ? 504 : 478],
      ];
      trace(lower, "ink", 1.15, 0.23);
      trace(lower, "nickel", 0.55, 1.05);
      trace(
        [
          [148, 461],
          [124, 467],
        ],
        "glow",
        0.68,
        1.94,
      );
      stud(176, 440, 2.38, "brass", "frame");
      stud(tip, side < 0 ? 504 : 478, 1.86, "nickel", "glow");
    } else if (cut === "canyon") {
      // He wears a cut down left rail on the cheek with the scar.
      // The bevel on the other side drops to a locking pin on the jaw.
      const route: Way =
        side > 0
          ? [
              [188, 421],
              [183, 456],
              [164, 489],
              [166, 523],
            ]
          : [
              [188, 415],
              [181, 454],
              [137, 488],
              [123, 525],
              [107, 533],
            ];
      trace(route, "ink", 2.21, 0.37);
      trace(route, "frame", 1.57, 1.55);
      trace(route, "nickel", 0.76, 2.63);
      trace(
        [
          [177, 447],
          [178, 464],
          [162, 480],
        ],
        "brass",
        1.21,
        0.96,
      );
      trace(
        [
          [186, 435],
          [182, 457],
        ],
        "glow",
        1.04,
        3.13,
      );
      stud(183, 456, 3.4, "brass", "ink");
      const [x, y] = route.at(-1)!;
      stud(x, y, 2.5, "nickel", "frame");
    } else {
      const seam: Way = [
        [187, 450],
        [177, 482],
        [136, 519],
        [130, 551],
        [95, 605],
      ];
      trace(seam, "ink", 1.14, 0.27);
      trace(seam, "nickel", 0.63, 1.22);
      trace(
        [
          [184, 486],
          [151, 524],
          [147, 559],
        ],
        "brass",
        0.72,
        0.94,
      );
    }
    if (side < 0) {
      m.part = "tattoo";
      for (const i of [0, 1, 2]) {
        const x = 167 - 17 * i,
          y = 477 + 4 * i;
        trace(
          [
            [x, y],
            [x - 16, y + 18],
            [x - 38, y + 22],
            [x - 54, y + 41],
          ],
          "glow",
          0.94,
          0.82,
        );
        m.stud("glow", at(x - 54, y + 41, 0.76), [1.56, 1.49, 1.51], {}, 8);
      }
    }
    m.part = "ear" + id;
    const out = (x: number, y: number, z: number): V => [side * x, y, 1666 + z];
    m.stud("frame", out(74, -21, -16), [19, 25, 34], {}, 19);
    for (const [r, h, material] of [
      [25, 80, "nickel"],
      [23, 85, "frame"],
      [18, 90, "glow"],
      [16, 93, "frame"],
      [12, 95, "brass"],
      [9.4, 97, "ink"],
    ] as const) {
      m.tube(
        material,
        23,
        4,
        (t) => out(h + 3 * t, -18, -13),
        (t) => r - 2 * t * t,
      );
      m.stud(material, out(h + 2, -18, -13), [2.1, r - 1, r - 1]);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      m.stud(
        "nickel",
        out(94, -18 + 20 * Math.cos(a), -13 + 20 * Math.sin(a)),
        [1.1, 1.7, 1.66],
        {},
        9,
      );
    }
    const cable = spline(out(86, -9, -19), out(78, -3, -51), out(58, 9, -69), out(40, 22, -79));
    m.tube("frame", 9, 16, cable, 3.7);
    m.tube("glow", 7, 15, (t) => add(cable(t), [2.42 * side, 2.66, 0]), 0.85);
    m.part = "array" + id;
    m.tube(
      "nickel",
      9,
      8,
      (t) => out(93, -28 - 21 * t, 7 + 51 * t),
      (t) => 3.49 - 2.4 * t,
    );
    m.stud("glow", out(93, -49, 58), [1.71, 1.72, 2.9]);
  }
  m.cast = true;
}
