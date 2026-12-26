/** Close views of club gear. The paint and its little light mask share
 * the same projection, including the end facing the camera at 90 degrees. */
import { panel } from "./furnitureFinish";
import type { FurnitureKit } from "./roomFurniture";
import { mix, veil, type PlaceLook } from "./placeLook";

export type Equipment = "speaker" | "dj" | "server";
export function stageHardware(
  { ctx: c, point: at, rotation }: FurnitureKit,
  kind: Equipment,
  look: PlaceLook | undefined,
  damaged: boolean,
  lit = false,
) {
  const [hot, cold] = look?.stage ?? [look?.glow ?? "#57eddb", look?.light ?? "#f78b44"];
  const steel = "#92a0b0",
    black = "#0c0d17";
  const face = (x: number, y: number, w: number, z: number, h: number, paint: () => void) =>
    panel(c, at(x, y, z + h), at(x + w, y, z + h), at(x, y, z), paint);
  const side = (x: number, y: number, d: number, z: number, h: number, paint: () => void) =>
    panel(c, at(x, y, z + h), at(x, y + d, z + h), at(x, y, z), paint);
  const top = (x: number, y: number, w: number, d: number, z: number, paint: () => void) =>
    panel(c, at(x, y + d, z), at(x + w, y + d, z), at(x, y, z), paint);
  const box = (x: number, y: number, w: number, h: number, ink: string | CanvasGradient) => {
    c.fillStyle = ink;
    c.fillRect(x, y, w, h);
  };
  const ring = (
    x: number,
    y: number,
    r: number,
    w: number,
    color: string,
    start = 0,
    arc = 2 * Math.PI,
  ) => {
    c.beginPath();
    c.arc(x, y, r, start, start + arc);
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  };
  const wire = (ink: string, weight: number, points: number[]) => {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
    c.lineWidth = weight;
    c.strokeStyle = ink;
    c.stroke();
  };
  const led = (ink: string) =>
    lit ? veil(ink, damaged ? 0.46 : 0.84) : mix(ink, black, look?.stage ? 0.74 : 0.23);
  const port = (x: number, y: number, w: number, h: number) => {
    box(x - 0.012, y - 0.012, w + 0.024, h + 0.024, "#8290a15c");
    box(x, y, w, h, "#030410");
    box(x + 0.02, y + h * 0.62, w - 0.04, 0.019, "#76798b");
    box(x + 0.02, y + h * 0.71, w - 0.04, 0.032, "#212334");
  };
  const cleats = () => {
    for (const x of [0.02, 0.86])
      for (const y of [0.025, 0.91]) {
        box(x, y, 0.12, 0.063, "#667786");
        box(x, y, 0.12, 0.018, "#bfc7c9");
        box(x + 0.041, y + 0.02, 0.028, 0.027, black);
      }
  };
  if (kind === "speaker") {
    face(0.262, 0.39, 1.47, 1, 78, () => {
      if (!lit) {
        for (const x of [0.025, 0.852]) {
          box(x, 0.05, 0.115, 0.91, "#191827b5");
          for (let j = 0; j < 22; j++) box(x, 0.073 + j * 0.04, 0.105, 0.019, "#08080e");
        }
        cleats();
      }
      for (const [i, y] of [0.258, 0.739].entries()) {
        if (damaged && i === 0) {
          if (!lit) {
            ring(0.5, y, 0.16, 0.061, "#060710");
            wire("#9b8279", 0.016, [0.32, 0.146, 0.5, 0.31, 0.61, 0.196, 0.69, 0.315]);
          }
          continue;
        }
        if (!lit) {
          ring(0.5, y, 0.233, 0.025, "#5c5f75");
          ring(0.5, y, 0.21, 0.02, "#0a0a14");
          ring(0.5, y, 0.177, 0.009, "#d0c0e145");
          ring(0.5, y, 0.061, 0.013, "#f7bfd064", 0.3, 2.2);
          for (let m = 0; m < 12; m++) ring(0.5, y, 0.231, 0.016, black, m * 0.524, 0.092);
        }
        for (const start of [0.1, 3.25]) {
          ring(0.5, y, 0.206, lit ? 0.033 : 0.019, led(i ? hot : cold), start, 1.77);
          ring(0.5, y, 0.206, 0.008, lit ? "#fff4d9ae" : "#a19eac57", start + 0.24, 0.57);
        }
      }
    });
    if (!lit) {
      side(rotation ? 0.247 : 1.749, 0.41, 1.18, 1, 78, () => {
        box(0.038, 0.06, 0.924, 0.866, "#04061161");
        for (const x of [0.071, 0.878]) box(x, 0.067, 0.027, 0.844, "#8791a445");
        for (const y of [0.21, 0.57]) port(0.28, y, 0.43, 0.179);
        box(0.339, 0.805, 0.308, 0.067, "#d3c7a8");
        for (let i = 0; i < 6; i++)
          box(0.35 + i * 0.04, 0.814, 0.014 + (i % 2) * 0.012, 0.048, black);
        cleats();
      });
      top(0.255, 0.4, 1.49, 1.2, 80, () => {
        cleats();
        port(0.33, 0.28, 0.34, 0.26);
        for (let i = 0; i < 6; i++) box(0.28, 0.652 + 0.033 * i, 0.447, 0.019, black);
        box(0.15, 0.66, 0.084, 0.112, mix(hot, "#fbc174", 0.48));
      });
    }
  } else if (kind === "dj") {
    top(0.205, 0.353, 1.59, 1.191, 45.2, () => {
      if (!lit) {
        box(0.005, 0.008, 0.99, 0.984, "#121624");
        box(0.014, 0.018, 0.97, 0.026, "#b4c8d4");
        for (const x of [0.015, 0.579]) box(x, 0.052, 0.406, 0.913, "#24293a");
      }
      for (const [n, x] of [0.221, 0.78].entries()) {
        const tint = n ? hot : cold;
        if (!lit) {
          ring(x, 0.48, 0.157, 0.103, "#040715");
          ring(x, 0.48, 0.142, 0.017, "#707a92");
          ring(x, 0.48, 0.103, 0.031, "#393849");
          ring(x, 0.48, 0.048, 0.087, "#111221");
          for (let j = 0; j < 14; j++) ring(x, 0.48, 0.174, 0.014, "#d1dfdfb0", j * 0.449, 0.18);
          box(x - 0.18, 0.08, 0.36, 0.131, black);
        }
        if (n && damaged) continue;
        ring(x, 0.48, 0.183, 0.02, led(tint), 0.13, 4.76);
        ring(x, 0.48, 0.049, 0.019, led(mix(tint, "#fff9cc", 0.56)));
        for (let j = 0; j < 18; j++) {
          const h = 0.025 + 0.081 * Math.abs(Math.sin(j * 7.381 + n) * Math.cos(j * 0.257));
          box(x - 0.17 + j * 0.019, 0.139 - h * 0.5, 0.012, h, led(j % 3 ? tint : "#cafff4"));
        }
        for (let j = 0; j < 5; j++)
          box(x - 0.168 + j * 0.071, 0.791, 0.055, 0.091, led(j % 2 ? cold : hot));
      }
      for (let j = 0; j < 3; j++) {
        const x = 0.437 + j * 0.052;
        if (!lit) {
          box(x, 0.394, 0.027, 0.449, black);
          box(x - 0.009, 0.47 + j * 0.103, 0.049, 0.046, steel);
        }
        for (let i = 0; i < 6 - j; i++)
          box(x, 0.316 - i * 0.044, 0.031, 0.031, led(i === 5 ? hot : cold));
      }
    });
    if (!lit)
      face(0.202, 0.346, 1.595, 38, 7, () => {
        box(0, 0.11, 1, 0.78, black);
        for (let i = 0; i < 10; i++)
          box(0.049 + i * 0.072, 0.322, 0.036, 0.31, i % 2 ? steel : hot);
      });
  } else {
    if (!lit) {
      top(0.15, 0.25, 1.7, 1.5, 92, () => {
        box(0.082, 0.12, 0.84, 0.76, "#0a0b1bd1");
        for (const x of [0.316, 0.685]) {
          ring(x, 0.5, 0.153, 0.037, "#63657a");
          for (let i = 0; i < 5; i++) ring(x, 0.5, 0.03 + i * 0.022, 0.009, "#383d52");
        }
        cleats();
      });
      side(rotation ? 0.15 : 1.85, 0.25, 1.5, 0, 92, () => {
        box(0.04, 0.035, 0.92, 0.93, "#080918ac");
        for (let i = 0; i < 18; i++) box(0.22, 0.121 + 0.043 * i, 0.64, 0.019, "#7f8ca052");
        for (let i = 0; i < 3; i++) {
          const x = 0.122 + i * 0.086;
          const path = [
            x,
            0.01,
            x,
            0.31,
            x + 0.24,
            0.48,
            x + 0.24,
            0.72,
            x - 0.04,
            0.89,
            x - 0.04,
            1.03,
          ];
          wire(black, 0.059, path);
          wire([hot, steel, "#c1894d"][i]!, 0.024, path);
        }
        cleats();
      });
    }
    face(0.203, 0.221, 1.594, 3, 86, () => {
      for (let j = 0; j < 8; j++) {
        if (damaged && (j === 3 || j === 5 || j === 7)) continue;
        box(0.097, 0.082 + j * 0.115, 0.037, 0.021, led(j % 3 ? cold : hot));
        box(0.86, 0.082 + j * 0.115, 0.033, 0.021, led(hot));
      }
    });
  }
}
