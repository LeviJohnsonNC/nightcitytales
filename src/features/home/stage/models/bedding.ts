/** A coverlet under its own weight. A single stitched surface, with the
 * hanging edges sewn to it, so a fold still has a silhouette at bed level. */
import type { Builder } from "../build";
import { cross, unit, type V3 } from "../view";
import { cloth, mixed, shaded } from "./kit";

const delta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function coverlet(
  b: Builder,
  width: number,
  foot: number,
  head: number,
  top: number,
  color: string,
  rough = false,
) {
  const across = width < 1 ? 18 : 24;
  const down = 24;
  const cotton = cloth(color);
  const trim = cloth(mixed(color, rough ? "#dc8744" : "#efe8db", rough ? 0.85 : 0.71));
  const hem = cloth(shaded(color, 0.62));
  const stagger = rough ? 1 : 0.37;
  function surface(i: number, j: number): V3 {
    const u = i / across,
      v = j / down;
    const arc = Math.sin(3.14 * u);
    const widthFall = Math.pow(Math.abs(2 * u - 1), 14);
    const footFall = (1 - v) ** 15;
    const x =
      width * (u - 0.5) +
      stagger * (0.032 * Math.sin(v * 6.1 + u * 0.7) + 0.008 * Math.sin(v * 24));
    const y =
      foot +
      (head - foot) * v +
      stagger * (0.075 * (u - 0.48) + 0.043 * Math.sin(5 * u + 1.5 * v) + 0.013 * Math.sin(18 * u));
    // A pair of diagonal folds, the trough behind a rolled cuff and
    // a little extra weight along the free edges.
    const bunch =
      stagger *
      (0.021 * Math.sin(v * 19 + u * 6) +
        0.012 * Math.cos(u * 22 - v * 7) +
        0.014 * Math.cos(v * 31 - u * 7));
    const cuff = 0.06 * Math.exp(-(((v - 0.932) / 0.061) ** 2));
    const z =
      top + 0.062 + arc * 0.012 + bunch + cuff - Math.max(0.106 * widthFall, 0.091 * footFall);
    return [x, y, z];
  }
  let previous: number[] = [];
  for (let j = 0; j <= down; j++) {
    const row: number[] = [];
    const skin = j === 2 || j === 21 ? trim : j === 1 || j === 20 ? hem : cotton;
    for (let i = 0; i <= across; i++) {
      const n = unit(
        cross(
          delta(surface(i + 0.4, j), surface(i - 0.4, j)),
          delta(surface(i, j + 0.4), surface(i, j - 0.4)),
        ),
      );
      row.push(b.corner(surface(i, j), n, skin));
      if (i && j) b.quad(previous[i - 1]!, previous[i]!, row[i]!, row[i - 1]!);
    }
    previous = row;
  }
  const seam = (from: V3, to: V3) => {
    const bottom = ([x, y, z]: V3): V3 => [x * 0.976, y, Math.min(z - 0.036, top - 0.005)];
    b.card([bottom(from), bottom(to), to, from], hem);
  };
  for (let i = 0; i < across; i++) {
    seam(surface(i, 0), surface(i + 1, 0));
    seam(surface(i + 1, down), surface(i, down));
  }
  for (let j = 0; j < down; j++) {
    seam(surface(across, j), surface(across, j + 1));
    seam(surface(0, j + 1), surface(0, j));
  }
  for (const j of [2, 21])
    b.tube(
      Array.from({ length: across + 1 }, (_, i) => surface(i, j)),
      0.004,
      trim,
      { sides: 4 },
    );
}
