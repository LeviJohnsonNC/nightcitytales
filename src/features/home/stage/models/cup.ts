import type { Spot } from "@/engine/homeRoom";
import { Builder } from "../build";
import type { Live } from "../painter";
import { placed } from "../view";
import { curve, enamel, matt } from "./kit";

export const COLORS = ["#ff3d7f", "#35e0ff", "#ffb02e", "#5dff9b"] as const;

export const cupMesh = (color = "#e8e1d1", empty = false) => {
  const b = new Builder();
  b.lathe(
    0,
    0,
    -0.045,
    [
      [0, 0],
      [0.034, 0],
      [0.038, 0.09],
      [0.034, 0.088],
      [0.03, 0.012],
      [0, 0.012],
    ],
    enamel(color),
    16,
  );
  if (!empty) b.drum(0, 0, 0.026, 0.033, 0.004, matt("#3a2418"), { sides: 16 });
  b.tube(
    curve(
      [
        [0.036, 0, 0.025],
        [0.066, 0, 0.012],
        [0.062, 0, -0.022],
        [0.036, 0, -0.03],
      ],
      false,
      4,
    ),
    0.006,
    enamel(color),
  );
  return b.done();
};
export function drawMug(live: Live, mug: Spot & { color: number; z: number }) {
  const color = COLORS[mug.color];
  live.mesh(`prop/empty/${color}`, () => cupMesh(color, true), placed(mug.x, mug.y, mug.z, 0.25));
}
