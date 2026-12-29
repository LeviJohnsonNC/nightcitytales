import { type Sculpt, type Vertex, lerp } from "./mesh";
import type { Cut } from "./patterns";
import { leather } from "./leather";
import { type Panel, clasp, inset, pipe } from "./seams";

type Surface = (a: number, drop: number, extra: number) => Vertex;

/** The same seam is visible from the front and behind at apartment
 * height. Draw the larger folds on both tiers. Small fasteners, studs
 * and parallel stitching stay in the close-up, in the same draw call. */
export function tailoring(m: Sculpt, cut: Cut, body: Surface) {
  const casts = m.cast;
  m.cast = false;
  for (const side of [-1, 1] as const) {
    const front = (a: number, d: number, h: number) => body(side * a, d, h);
    const back = (a: number, d: number, h: number) => body(side * (Math.PI - a), d, h);
    const long = cut === "duster";
    const work =
      cut === "worker" || cut === "field" || cut === "triage" || cut === "smock" || cut === "issue";
    const street = cut === "street" || cut === "hoodie" || cut === "salvage";
    const punk = cut === "outlaw" || cut === "splice" || cut === "racer";
    if (long || street || work || punk) {
      // Leave the centre of the back open to a spine, print or case.
      const yoke = (u: number, t: number, h: number) => {
        const a = lerp(0.42, 1.32, u);
        return back(a, lerp(long ? 110 : 79, 42, u) + t * (work ? 19 : 27), h + 4);
      };
      if (cut !== "street") {
        m.patch(
          "welt",
          12,
          5,
          (u, t) => ({
            ...yoke(u, t, Math.sin(t * Math.PI) * 3),
            uv: leather(-87 + 126 * u, 123 + 25 * t, 0.46, 0.07, 0.25),
          }),
          false,
          side > 0,
        );
        pipe(m, (t) => yoke(t, 0.87, 1.9), "rubber", 3.24, 14);
        pipe(m, (t) => yoke(0.095 + 0.82 * t, 0.82, 4.76), work ? "trim" : "lining", 2.84, 14);
        if (!m.room && (long || punk)) {
          for (const i of [0, 1, 2])
            pipe(m, (t) => yoke(0.07 + i * 0.065, t, 5.3), i === 0 ? "glow" : "nickel", 1.59, 5);
        }
      }
    }
    if (long || street || punk) {
      // Zipped pockets with a dark gusset under the coloured edge. Cut
      // downwards toward the belt, clear of the centre closure.
      const top = long ? 244 : punk ? 237 : 263;
      const slit: Panel = (u, t, h) => {
        const a = lerp(0.85, 0.495, t) + 0.179 * u + 0.057 * Math.sin(t * Math.PI);
        const d = lerp(top, long ? 401 : 387, t) + 14 * u;
        return {
          ...front(a, d, h + 4.5 + 3.2 * Math.sin(Math.PI * u)),
          uv: leather(-66 + u * 39, 116 + t * 136, 0.21, 0.082, 0.29),
        };
      };
      m.patch("welt", 6, 14, (u, t) => slit(u, t, 0), false, side < 0);
      pipe(m, (t) => slit(0.54, t, 1), "frame", 4.46, 15);
      pipe(m, (t) => slit(0.14, t, 1.3), long ? "brass" : punk ? "trim" : "lining", 2.8, 14);
      if (!m.room) {
        const zip = (t: number, h: number) => slit(0.56 + 0.15 * t, 0.045 + 0.34 * t, h);
        pipe(m, (t) => zip(t, 8), "rubber", 4.3, 7);
        pipe(m, (t) => zip(t, 10.3), long ? "brass" : "nickel", 3.11, 7);
        inset(m, zip(0.02, 10.2), "nickel", 5.4);
        if (street || punk) pipe(m, (t) => slit(0.09, 0.54 + t * 0.38, 3.4), "glow", 1.56, 9);
      }
    }
    if (long || work) {
      // A shoulder loop turns back under the collar and locks down
      // at the outside edge. No insignia or rank is implied by the cut.
      const loop: Panel = (u, t, h) => {
        const d = lerp(3, 86, t) - 5 * u;
        const a = lerp(0.994, 0.7, t) + 0.232 * u;
        return {
          ...front(a, d, 4 + h + 3.8 * Math.sin(t * Math.PI)),
          uv: leather(-59 + u * 42, 119 + t * 91, 0.29, 0.062, 0.31),
        };
      };
      m.patch("welt", 7, 10, (u, t) => loop(u, t, 0), false, side < 0);
      pipe(m, (t) => loop(0.11, t, 2.1), "frame", 2.82, 11);
      if (!m.room) {
        clasp(
          m,
          (u, t, h) => loop(u, 0.42 + 0.39 * t, h),
          side < 0,
          long ? "brass" : "frame",
          long ? "nickel" : "glow",
        );
      } else {
        pipe(m, (u) => loop(u, 0.69, 4.3), long ? "brass" : "trim", 5, 6);
      }
    }
    if (cut === "lapel" || cut === "host" || cut === "tailcoat" || cut === "cardigan") {
      // Narrow inside binding and an interrupted line of warm metal.
      const edge = (t: number, h: number) => front(0.56 * (1 - t) + 0.041, lerp(25, 298, t), 4 + h);
      pipe(m, (t) => edge(t, 1), "frame", 2.85, 21);
      if (!m.room) {
        pipe(m, (t) => edge(t, 3.83), "brass", 1.47, 24);
        for (const d of [0.122, 0.174])
          pipe(m, (t) => front(0.53 + t * 0.128, d * 272 + 32, 7), "nickel", 1.96, 6);
      }
    }
    if (cut === "clubber" || cut === "satin" || cut === "ribbed" || cut === "jersey") {
      // Reflective panel seams run from the armhole to the hip.
      const line = (t: number, h: number) =>
        front(0.89 + 0.132 * Math.sin(t * 5.62), lerp(161, 433, t), h + 2.7);
      pipe(m, (t) => line(t, 0), "rubber", 3.19, 22);
      pipe(m, (t) => line(0.035 + 0.92 * t, 2.85), "trim", 1.99, 21);
      if (!m.room)
        for (const i of [0, 1])
          pipe(
            m,
            (t) => line(0.68 + 0.11 * i + 0.077 * t, 4.78),
            cut === "ribbed" ? "nickel" : "glow",
            1.82,
            6,
          );
    }
  }
  m.cast = casts;
}
