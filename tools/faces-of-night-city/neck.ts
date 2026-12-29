import { ease, type Surface, type Take, type Vec } from "./stage";

type Neck = [centre: number, jaw: number, collar: number, eyeSpan: number];
export type SupportedTake = Take & { neck: Neck };

/**
 * The jaw can slide over the throat. The top of the neck follows the
 * skull, but the base stays in the moving collar. Measure the turn at
 * two points under the ears, in the shoulder frame. Sampling the face's
 * depth at every texel below the chin used to drag the outline of the
 * skull down through the painted tendons and jewellery.
 */
export function supported(take: Take, neck: Neck): SupportedTake {
  const [centre, jaw, collar, width] = neck;
  const layers = take.surfaces.slice();
  const i = layers.findIndex((s) => s.name === "head");
  if (i < 1 || collar <= jaw || width <= 0)
    throw new Error("Missing head, shoulders or neck landmarks for " + take.source);
  const skull = layers[i]!;
  const body = layers[i - 1]!;
  const span = collar - jaw;
  const half = width * 0.34;
  const top = jaw - 0.14 * width;
  const pin = (s: Surface, x: number): Vec => [x, top, s.depth(x, top)];
  const left = centre - half,
    right = centre + half;
  const l = pin(skull, left),
    r = pin(skull, right);
  const a = pin(body, left),
    b = pin(body, right);
  layers[i - 1] = {
    ...body,
    rig(t) {
      const chest = body.rig(t);
      const face = skull.rig(t).move!;
      const seat = chest.move!;
      const p = face(l),
        q = face(r),
        u = seat(a),
        v = seat(b);
      // Let the jaw pass in front of the collar on a deep nod. At this
      // scale a sideways bend has more travel than axial compression.
      const dx = span * 0.17 * Math.tanh((p[0] + q[0] - u[0] - v[0]) / (0.38 * span));
      const dy = span * 0.075 * Math.tanh((p[1] + q[1] - u[1] - v[1]) / (0.18 * span));
      const roll = 0.052 * Math.tanh((q[1] - p[1] - v[1] + u[1]) / (0.16 * half));
      return {
        ...chest,
        move(point) {
          const [x, y] = point;
          const posed = seat(point);
          if (y >= collar) return posed;
          const side = x - centre;
          const follow = ease(collar, top, y) * ease(1.22 * width, 0.48 * width, Math.abs(side));
          if (!follow) return posed;
          return [
            posed[0] + follow * dx,
            posed[1] + follow * (dy + roll * half * Math.tanh(side / half)),
            posed[2],
          ];
        },
      };
    },
  };
  return { ...take, neck, surfaces: layers };
}
