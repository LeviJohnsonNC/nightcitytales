import type { FrameStyle } from "@/engine/homeRoom";
import { Builder, type Rect } from "./build";
import { matt, steel, wood } from "./models/kit";

export const PRINT_WIDTH = 0.98;
export const PRINT_HEIGHT = 0.72;

export function printMesh(style: FrameStyle, uv: Rect) {
  const b = new Builder();
  const trim =
    style === "brass" ? steel("#ecc285") : style === "graphite" ? matt("#30303d") : wood("#8b4933");
  const w = PRINT_WIDTH,
    h = PRINT_HEIGHT;
  b.box(0, 0, -h / 2, w, 0.055, h, trim, 0.014);
  b.box(0, -0.029, -h / 2 + 0.043, w - 0.088, 0.012, h - 0.09, matt("#fff7ed"));
  const x = 0.417,
    z = 0.278,
    y = -0.037;
  b.card(
    [
      [-x, y, -z],
      [x, y, -z],
      [x, y, z],
      [-x, y, z],
    ],
    { color: "#ffffff", gloss: 0.08, pattern: "picture" },
    uv,
  );
  for (const s of [-1, 1]) b.ball(s * 0.452, -0.031, -0.32, 0.008, steel("#d2a16f"));
  return b.done();
}
