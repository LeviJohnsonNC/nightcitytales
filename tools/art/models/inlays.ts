import { add, type V } from "@/features/play/people/frames";
import { scalp } from "./head";
import { spline } from "./weft";
import { type Sculpt, type Finish, lerp, smooth, bell } from "./mesh";

/** The thin temple terminal and the jaw brace are mounted on the
 * head itself. Leave the lips and the line of the brow free to move. */
export function inlays(m: Sculpt, surface = scalp) {
  m.joint = "head";
  m.cast = false;
  for (const part of ["temples", "jawBrace"] as const) {
    m.part = part;
    for (const sign of [-1, 1]) {
      const temple = part === "temples";
      // Coordinates run rearwards along each cheek and down the face.
      const fit = (u: number, t: number, h: number = 0): V => {
        const notch = 1 - smooth(0, 0.19, Math.min(t, 1 - t));
        const column = u + notch * (0.075 - 0.15 * u);
        const a = temple ? 1.036 + 0.418 * column + 0.065 * t : 0.035 + 1.393 * column;
        const pivot = smooth(0.5, 0.973, column);
        const top = temple
          ? 333 + 11 * column - 11 * bell(column - 0.83, 0.12)
          : 665 - 42 * column - 141 * pivot + 13 * bell(column - 0.32, 0.126);
        const bottom = temple
          ? 381 + 16 * column + 7 * bell(column - 0.31, 0.13)
          : 727 - 89 * column - 18 * pivot;
        const row = lerp(top, bottom, t);
        const p = surface(sign * a, row);
        const lift = temple ? 2.06 + h : 2.8 + 1.13 * (1 - t) + h;
        return add(p, [
          sign * Math.sin(a) * lift,
          Math.cos(a) * lift,
          -(temple ? 0 : 0.7 * t * lift),
        ]);
      };
      const strip = (
        mat: Finish,
        a: number,
        b: number,
        y: number,
        z: number,
        lift: number,
        curve: number,
      ) => {
        m.patch(
          mat,
          temple ? 12 : 19,
          7,
          (x, t) => ({
            p: fit(
              lerp(a, b, x),
              lerp(y, z, t),
              lift + curve * Math.sin(Math.PI * t) * Math.sin(Math.PI * x),
            ),
          }),
          false,
          sign < 0,
        );
      };
      const rail = (mat: Finish, a: number, b: number, t: number, h: number, r: number) =>
        m.tube(mat, 7, temple ? 9 : 21, (u) => fit(lerp(a, b, u), t, h), r);
      strip("rubber", 0, 1, 0, 1, -0.2, 0);
      for (const e of [0, 1] as const) {
        m.patch(
          "frame",
          temple ? 9 : 25,
          3,
          (u, t) => ({ p: fit(u, e, -0.27 - 5 * t) }),
          false,
          e === (sign < 0 ? 1 : 0),
        );
        m.patch(
          "frame",
          8,
          3,
          (u, t) => ({ p: fit(e, u, -0.28 - 5 * t) }),
          false,
          e === (sign < 0 ? 0 : 1),
        );
      }
      if (temple) {
        strip("frame", 0.022, 0.977, 0.065, 0.93, 0.39, 0.48);
        rail("nickel", 0.115, 0.919, 0.223, 0.875, 1.07);
        rail("ink", 0.262, 0.886, 0.55, 1.21, 1.64);
        rail("glow", 0.278, 0.572, 0.55, 2.56, 0.689);
        rail("brass", 0.623, 0.799, 0.55, 2.61, 0.77);
        for (const x of [0.119, 0.892]) {
          m.stud("nickel", fit(x, 0.582, 1.07), [1.98, 1.98, 1.98], {}, 9);
          m.stud("ink", fit(x, 0.582, 2.37), [1.07, 1.07, 1.07], {}, 8);
        }
      } else {
        for (const [first, last] of [
          [0.012, 0.296],
          [0.313, 0.599],
          [0.618, 0.835],
          [0.849, 0.993],
        ] as const) {
          strip("frame", first, last, 0.042, 0.941, 0.56, 1.13);
          strip("nickel", first + 0.009, last - 0.009, 0.59, 0.857, 1.38, 1.01);
        }
        rail("brass", 0.084, 0.541, 0.164, 1.4, 0.874);
        rail("ink", 0.192, 0.451, 0.378, 1.62, 1.72);
        rail("glow", 0.204, 0.439, 0.38, 2.91, 0.82);
        for (const slot of [0.651, 0.706, 0.76]) {
          m.tube("ink", 6, 6, (t) => fit(slot + 0.035 * t, 0.179 + 0.294 * t, 1.64), 1.19);
          m.tube(
            "nickel",
            6,
            6,
            (t) => fit(slot + 0.035 * t - 0.02, 0.179 + 0.294 * t, 1.91),
            0.49,
          );
        }
        for (const [x, y] of [
          [0.138, 0.45],
          [0.703, 0.39],
          [0.92, 0.31],
        ] as const) {
          const r = x > 0.9 ? 7.06 : 2.61;
          for (const [b, h, mat] of [
            [1, 2, "frame"],
            [0.8, 2.62, "nickel"],
            [0.61, 3.03, "ink"],
            [0.24, 3.55, "brass"],
          ] as const) {
            m.stud(mat, fit(x, y, h), [b * r * 0.42, b * r, b * r], {}, 13);
          }
        }
        // A stepped bearing proud of the side plate at the hinge.
        m.stud("nickel", fit(0.919, 0.321, 5.14), [1.36, 4.86, 4.86], {}, 12);
        m.stud("ink", fit(0.919, 0.321, 6.11), [1.27, 3.71, 3.71], {}, 12);
        m.stud("led", fit(0.919, 0.321, 7.29), [0.67, 1.66, 1.66], {}, 10);
      }
    }
  }

  // Issued radio boom on the officer's headset. Start at the outer
  // socket, route around the cheek and terminate just below the lip.
  m.part = "boom";
  const line = spline(
    [93, -14, 1640],
    [98, 6, 1624],
    [89, 38, 1611],
    [67, 75, 1601],
    [51, 92, 1602],
    [38, 98, 1605],
  );
  m.stud("frame", [95, -12, 1637], [7, 6, 7]);
  m.stud("nickel", [100, -12, 1637], [2.7, 4, 4]);
  m.tube("frame", 8, 28, line, (t) => 2.54 - 0.94 * smooth(0, 0.24, t));
  m.tube("nickel", 6, 22, (t) => add(line(t * 0.81 + 0.07), [0.78, 1.03, -0.17]), 0.6);
  m.tube("nickel", 10, 4, (t) => line(0.824 + 0.061 * t), 2.62);
  m.tube("glow", 10, 4, (t) => line(0.879 + 0.023 * t), 2.86);
  m.stud("frame", line(0.956), [10, 5.63, 5.61], {}, 16);
  for (const x of [39, 41, 43, 45, 47]) m.stud("ink", [x, 102.25, 1604], [0.58, 0.67, 2.49], {}, 8);

  m.cast = true;
}
