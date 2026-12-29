import { add, sub, unit, type V } from "@/features/play/people/frames";
import { landmarks } from "./landmarks";
import type { Sitting } from "@/features/likeness/models/sittings";
import { bell, lerp, noise, smooth, type Sculpt, type Vertex } from "./mesh";

type Front = (x: number, row: number) => Vertex;

/** Visible arc of the globe between the two canthi. Measure each pair
 * of lids independently of the skin color or the wearer's eye treatment.
 * inner corner, outer corner, rise at centre, fall, outside tilt. */
const opening = {
  nia: [48, 149, 18.4, 10.8, 10.6],
  ren: [49, 151, 17.2, 10.1, 14],
  canyon: [48, 147, 13.5, 7.4, 6.7],
  kaia: [47, 149, 16.4, 9.9, 10.7],
} as const;

export function eyes(m: Sculpt, id: Sitting, front: Front, lash = 1) {
  const [inside, outside, top, bottom, slope] =
    id === "nia" || id === "canyon" || id === "ren" || id === "kaia"
      ? opening[id]
      : landmarks[id][8];
  const casts = m.cast;
  m.cast = false;
  for (const side of [-1, 1]) {
    const aperture = (u: number) => {
      const x = side * lerp(inside + 0.14, outside - 1.83, u);
      const arc = Math.sin(Math.PI * u) ** 0.79;
      const axis = 411.3 - slope * u + 1.9 * smooth(0.72, 1, u);
      const upper =
        axis - arc * (top + 1.52 - 0.34 * Math.cos(Math.PI * u) - 1.69 * smooth(14, 18, top));
      const lower = axis + arc * (bottom - 0.47 - 0.83 * Math.cos(Math.PI * u));
      return { x, arc, upper, lower };
    };
    // Same rest-space surface under the iris and both poses of the lid.
    // The pupil moves inside this fixed opening without carrying the lashes.
    m.patch(
      "cornea",
      32,
      11,
      (u, t) => {
        const { x, arc, upper, lower } = aperture(u);
        const row = lerp(upper, lower, t);
        const { p } = front(x, row);
        const h = arc * (0.29 + 0.6 * Math.sin(Math.PI * t));
        return {
          p: add(p, [0, 0.17 + h, 0]),
          normal: unit([(x - side * 97.5) * 0.027, 1, (402 - row) * 0.027]),
          uv: [447.5 - x, row, u * 256, t * 256, 0],
        };
      },
      false,
      side < 0,
    );

    // A rolled lower rim stands just in front of the cornea, then
    // returns into the cheek. Negative W distinguishes the fixed rim
    // from the moving upper lid without another draw or vertex field.
    m.patch(
      "lid",
      28,
      6,
      (u, t) => {
        const { x, arc, lower } = aperture(u);
        const row = lower + (t * 11.2 - 0.82) * arc;
        const p = front(x, row).p;
        const roll = 0.48 + 0.59 * bell(t - 0.24, 0.29) - 1.12 * smooth(0.32, 1, t);
        return {
          p: add(p, [0, roll * arc + 0.07, 0]),
          normal: unit([(x - side * 97.5) * 0.016, 1, 0.74 - 1.38 * smooth(0, 0.83, t)]),
          uv: [447.5 - x, row, u * 256, -1 - t * 256, arc],
          occlusion: 0.93 - 0.21 * (1 - arc),
        };
      },
      false,
      side < 0,
    );

    const lid = (u: number, t: number) => {
      const { x, arc, upper, lower } = aperture(u);
      const open = upper - arc * 18.3 * (1 - t);
      const closed = lerp(open, lower + 3.9 * arc, t * smooth(0.07, 0.65, t));
      const start = front(x, open).p;
      const end = front(x, closed).p;
      const p = add(start, [0, lerp(-0.87, 1.17, smooth(0.23, 0.86, t)) * arc - 0.11, 0]);
      const down = add(end, [0, lerp(-1.37, 1.64, smooth(0.15, 0.49, t)) * arc + 0.11, 0]);
      return { x, open, p, down, arc };
    };
    m.patch(
      "lid",
      32,
      15,
      (u, t) => {
        const { x, open, p, down, arc } = lid(u, t);
        return {
          p,
          normal: unit([(x - side * 97.5) * 0.016, 1, 0.22 - 0.65 * smooth(0.53, 1, t)]),
          uv: [447.5 - x, open, 447.5 - x, 260 + 35 * t, arc],
          flex: [8, ...sub(down, p)],
          occlusion: 0.88 - 0.12 * smooth(0.83, 1, t),
        };
      },
      false,
      side < 0,
    );

    if (m.room) continue;
    const random = noise(side === 1 ? 347 : 247);
    const length = id === "canyon" ? 1.92 : top < 16 ? 2.06 : 3.08;
    for (let i = 0; i < 49; i++) {
      const u = 0.056 + (0.91 * (i + random())) / 49;
      const { p, down } = lid(u, 1);
      const reach = lash * length * bell(u - 0.675, 0.53) * (0.49 + random() * 0.64);
      const splay = side * (2.41 * (u - 0.19) + 0.4 * random());
      const width = lash * (0.046 + random() * 0.052);
      m.patch("ink", 1, 4, (across, t) => {
        const dx = splay * lash * t + (across - 0.5) * 2 * width * (1 - t * 0.96);
        const start: V = add(p, [dx, reach * t + 0.06, reach * t * t * 0.9 - 0.08]);
        const end: V = add(down, [dx, 0.12 + reach * t * 0.71, -reach * t * 0.84]);
        return { p: start, flex: [8, ...sub(end, start)], occlusion: 0.79 + random() * 0.11 };
      });
    }
  }
  m.cast = casts;
}
