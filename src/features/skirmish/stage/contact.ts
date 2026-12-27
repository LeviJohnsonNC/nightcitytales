/** One bright edge on the frame of contact. The short exposure fades
 * through hit stop, while the physical spray and debris hang in the air. */
import type Phaser from "phaser";
import type { Point } from "@/engine";
import type { Spot } from "./effects";

export type Contact = {
  at: Spot;
  direction: Point;
  age: number;
  ms: number;
  size: number;
  color: number;
};

export function drawContact(
  g: Phaser.GameObjects.Graphics,
  centre: Point,
  contact: Contact,
  m: number,
  lean: boolean,
) {
  const { direction, size, color, age, ms } = contact;
  const t = age / ms;
  const axis = Math.atan2(direction.y, direction.x);
  const scale = size * m;
  const open = 1 - (1 - t) ** 4;
  const fade = (1 - t) ** 1.7;
  const { x, y } = centre;
  // A fast white cut on the axis of the strike, then thin fragments
  // continuing on past the point where it landed.
  const stroke = (angle: number, a: number, b: number, w: number, ink: number, alpha: number) => {
    const dx = scale * Math.cos(angle),
      dy = scale * Math.sin(angle);
    g.fillStyle(ink, alpha).fillTriangle(
      x + a * dx - w * dy,
      y + a * dy + w * dx,
      x + a * dx + w * dy,
      y + a * dy - w * dx,
      x + b * dx,
      y + b * dy,
    );
  };
  const light = Math.max(0, 1 - t * 2.7);
  if (light) {
    stroke(axis, 0, 1.1, 0.19 * light, color, 0.53 * light);
    stroke(axis + Math.PI, 0, 0.68, 0.046 * light, 0xfff8d2, light);
    g.fillStyle(color, light * 0.34).fillCircle(x, y, (0.12 + 0.18 * open) * scale);
    g.fillStyle(0xffffff, light).fillCircle(x, y, 0.096 * scale);
  }
  const n = lean ? 9 : 19;
  for (let i = 0; i < n; i++) {
    const toward = axis + (i % 4 ? Math.sin(i * 1.71) * 1.08 : i * 2.4);
    const reach = 0.5 + 0.46 * Math.cos(i * 5.7);
    const start = open * (i % 2 ? 0.92 : 0.59) * reach;
    const end = start + (0.26 + reach * 0.65) * (1 - open * 0.93);
    const width = (i % 3 ? 0.017 : 0.04) * (1 - t);
    stroke(toward, start, end, width * 2.4, color, fade * 0.27);
    stroke(toward, start, end, width, i % 3 ? 0xffebbc : color, fade);
  }
}
