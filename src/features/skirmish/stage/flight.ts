/** One clock for the projectile, the pan and the streak across the lens.
 * Advancing on the story clock keeps them together on long frames and
 * when a player holds Space halfway through a shot. */
import type Phaser from "phaser";
import type { Point } from "@/engine";
import { ease } from "./script";

export class Flight {
  t = 0;
  constructor(readonly ms: number) {}

  /** See the wrist kick first, then catch up to the round. */
  get pan() {
    const hold = Math.min(0.3, 58 / this.ms);
    return ease.both(Math.max(0, (this.t - hold) / (1 - hold)));
  }
  /** The round leaves the barrel before the camera moves. */
  get head() {
    return 0.9 * this.pan + 0.1 * this.t;
  }
}

/** Backlit jacket and the expanding, broken rings of air behind it.
 * Drawn along the real line, never past the place the round stopped. */
export function wake(
  g: Phaser.GameObjects.Graphics,
  from: Point,
  end: Point,
  flight: Flight,
  m: number,
  color: number,
  lean: boolean,
) {
  const dx = end.x - from.x,
    dy = end.y - from.y;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const x = dx / length,
    y = dy / length;
  const here = flight.head * length;
  const px = from.x + x * here,
    py = from.y + y * here;
  const flare = Math.min(1, here / (0.35 * m));
  const streak = (w: number, l: number, shade: number, alpha: number) => {
    const r = w * m,
      back = Math.min(here, l * m);
    g.fillStyle(shade, alpha * flare).fillTriangle(
      px - x * back,
      py - y * back,
      px - y * r,
      py + x * r,
      px + y * r,
      py - x * r,
    );
  };
  streak(0.1, 2.5, color, 0.17);
  streak(0.048, 1.6, color, 0.45);
  streak(0.019, 0.7, 0xfff5d4, 1);
  g.fillStyle(color, 0.17 * flare).fillCircle(px, py, 0.135 * m);
  g.fillStyle(0xffffed, flare).fillCircle(px, py, 0.042 * m);
  if (lean) return;

  // Leave each ripple where it was shed. The last one burns out
  // just as the next one comes off the nose.
  const spacing = 0.73 * m;
  const last = Math.floor(here / spacing);
  for (let i = Math.max(1, last - 2); i <= last; i++) {
    const distance = i * spacing;
    const age = (here - distance) / (3 * spacing);
    const r = (0.063 + 0.29 * Math.sqrt(age)) * m;
    const ox = from.x + x * distance,
      oy = from.y + y * distance;
    const turn = i * 2.28;
    g.lineStyle(0.014 * m, color, (1 - age) ** 2 * 0.78);
    g.beginPath();
    for (let k = 0; k <= 16; k++) {
      const angle = turn + k * 0.35;
      const across = Math.sin(angle) * r,
        along = Math.cos(angle) * r * 0.36;
      const u = ox + x * along - y * across,
        v = oy + y * along + x * across;
      if (k === 0 || k === 9) g.moveTo(u, v);
      else g.lineTo(u, v);
    }
    g.strokePath();
  }
}
