import { add, bell, ease, joint, spot, type Light, type Surface, type Vec } from "./stage";

// Continue an adjacent painted material into the patch uncovered by
// a moving part. Work in the sitting's coordinates, once at setup.
export function patch(
  box: [number, number, number, number],
  sample: (x: number, y: number) => [u: number, v: number, coverage: number, light?: number],
): NonNullable<Surface["underpaint"]> {
  return (target, source, width) => {
    const [x0, y0, x1, y1] = box;
    for (let j = y0 * 2; j < 2 * y1; j++)
      for (let i = x0 * 2; i < 2 * x1; i++) {
        const [u, v, a, brightness = 1] = sample(i / 2, j / 2);
        if (a <= 0) continue;
        const col = Math.floor(u * 2),
          row = Math.floor(v * 2),
          dx = u * 2 - col,
          dy = v * 2 - row;
        const from = (row * width + col) * 3,
          to = (j * width + i) * 3;
        for (let c = 0; c < 3; c++) {
          const p = from + c,
            q = p + width * 3;
          const paint =
            (source[p] * (1 - dx) + source[p + 3] * dx) * (1 - dy) +
            (source[q] * (1 - dx) + source[q + 3] * dx) * dy;
          target[to + c] = Math.min(255, target[to + c] * (1 - a) + paint * brightness * a);
        }
      }
  };
}

// An anticipatory movement and its return have different durations. Outside
// the two limits the pose is at rest, including on the first and last frame.
export const beat = (t: number, start: number, peak: number, end: number) =>
  ease(start, peak, t) * ease(end, peak, t);

// A practical reflected by the edge of a curved surface. The specular
// highlight is much narrower than the light falling on the fabric below it.
export const neon = (side: number, phase: number, width: number): Light => {
  const wash = bell(phase, width);
  const filament = bell(phase, width * 0.21);
  return side > 0
    ? [wash * 29 + 49 * filament, 3 * wash + 21 * filament, 17 * wash + 28 * filament]
    : [2 * wash + 19 * filament, 21 * wash + 37 * filament, 30 * wash + 52 * filament];
};

export function localMotion(
  surface: Surface,
  pose: (time: number) => (point: Vec, posed: Vec) => Vec,
): Surface {
  return {
    ...surface,
    rig(t) {
      const frame = surface.rig(t),
        adjust = pose(t);
      return {
        ...frame,
        move: (p) => adjust(p, frame.move?.(p) ?? p),
      };
    },
  };
}

// Keep the arches and the upper folds together. Lift tapers before the
// eye so a blink still meets the stationary lower lid.
export function brow(
  surface: Surface,
  x: number,
  y: number,
  half: number,
  lift: (t: number) => number,
) {
  return localMotion(surface, (t) => {
    const amount = lift(t);
    return ([u, v], q) => {
      const pull =
        bell(u - x, half * 1.1) *
        bell(v - y, half * 0.66) *
        ease(y + half * 0.74, y + half * 0.2, v);
      return add(q, [0, -amount, 0.22 * amount], pull);
    };
  });
}

// Only on an existing optical implant. The aperture is in eye space,
// under the lids. Preserve the original white catchlight above the blades.
export function optic(
  layer: Surface,
  x: number,
  y: number,
  radius: number,
  delay = 0,
  rate = 1,
): Surface {
  return {
    ...layer,
    rig(time) {
      const pose = layer.rig(time);
      const t = (time - delay) * rate;
      // The glint enters and clears the lens. Outside the cue the iris
      // must be identical, including when this sitting repeats.
      const pass = ease(0, 0.2, t) * ease(1.27, 0.76, t);
      const stop = pass * (bell(t - 0.49, 0.15) - 0.25 * bell(t - 0.81, 0.14));
      return {
        ...pose,
        detail(pixels, w) {
          const r = radius * 2;
          for (let j = -r; j <= r; j++)
            for (let i = -r; i <= r; i++) {
              const u = i / r,
                v = (j / r) * 1.24;
              const a = Math.atan2(v, u) + 0.26 * stop;
              const d = Math.hypot(u, v) * Math.cos(Math.asin(Math.sin(a * 4)) / 4);
              if (d > 1) continue;
              const hole = 0.34 - 0.17 * stop;
              const rim = bell(d - hole - 0.08, 0.086);
              const blades =
                (1 - ease(hole, hole + 0.07, d)) * (1 - spot(u, v, -0.3, -0.25, 0.17, 0.16));
              const sheen =
                pass * bell(u + 0.72 - 1.16 * ease(0.21, 0.71, t), 0.08) * bell(d - 0.67, 0.27);
              const k = (Math.round(y * 2 + j) * w + Math.round(x * 2 + i)) * 3;
              for (let c = 0; c < 3; c++) {
                const pigment = pixels[k + c];
                const light = [16, 34, 45][c] * rim + [35, 36, 42][c] * sheen;
                pixels[k + c] = Math.max(0, Math.min(255, pigment * (1 - 0.68 * blades) + light));
              }
            }
          pose.detail?.(pixels, w);
        },
      };
    },
  };
}

// The earlobe follows the head. A pendant hangs from that moving point
// with a small trailing arc instead of tilting with the skull.
export function pendant(
  layer: Surface,
  anchor: Vec,
  span: number,
  radius: number,
  swing: (t: number) => number,
): Surface {
  const [cx, cy] = anchor;
  return localMotion(layer, (t) => {
    const pivot = layer.rig(t).move!(anchor);
    const delta = add(pivot, anchor, -1);
    const hinge = joint(anchor, [0, 0, swing(t)]);
    return (p, q) => {
      if (p[1] < cy || p[1] > cy + span || Math.abs(p[0] - cx) > radius) return q;
      const end = hinge([p[0], p[1], anchor[2]]);
      const weight = ease(cy, cy + 3, p[1]);
      return [
        q[0] + (end[0] + delta[0] - q[0]) * weight,
        q[1] + (end[1] + delta[1] - q[1]) * weight,
        q[2],
      ];
    };
  });
}
