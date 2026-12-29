import type { Point } from "@/engine";
import type { SoleContact } from "./people/lightReach";

/** Presentation only: invertible orthographic camera; canonical positions stay in metres. */
export function battlefieldProjection(width: number, height: number) {
  const scale = Math.min(
    900 / ((width + height) * Math.cos(Math.PI / 6)),
    480 / ((width + height) / 2),
  );
  const a = Math.cos(Math.PI / 6) * scale;
  const b = scale / 2;
  const origin = { x: 550 - ((width + height) * a) / 2, y: 340 - ((width - height) * b) / 2 };
  return {
    pixelsPerMetre: scale,
    project: (p: Point): Point => ({
      x: origin.x + (p.x + p.y) * a,
      y: origin.y + (p.x - p.y) * b,
    }),
    // Project both axes of a boot at the board angle. The long and
    // short axes on screen are the principal axes of that ellipse.
    // Keep one soft stamp per boot, including when it points at camera.
    soleEllipse: ({ ux, uy, length, radius }: SoleContact) => {
      const along = ux + uy,
        across = ux - uy;
      const l2 = length * length,
        r2 = radius * radius;
      const xx = a * a * (l2 * along * along + r2 * across * across);
      const yy = b * b * (l2 * across * across + r2 * along * along);
      const twiceXY = 2 * a * b * (l2 - r2) * along * across;
      const spread = Math.hypot(xx - yy, twiceXY);
      return {
        angle: Math.atan2(twiceXY, xx - yy) / 2,
        width: Math.sqrt(2 * (xx + yy + spread)),
        height: Math.sqrt(2 * Math.max(0, xx + yy - spread)),
      };
    },
    unproject: (p: Point): Point => ({
      x: ((p.x - origin.x) / a + (p.y - origin.y) / b) / 2,
      y: ((p.x - origin.x) / a - (p.y - origin.y) / b) / 2,
    }),
  };
}
