/** What the furniture is made out of, and what every model is handed. */
import type { Good, Hex } from "@/engine/homeRoom";
import type { Builder, Pattern, Rect, Skin } from "../build";
import { mixed, shaded } from "../build";
import type { V3 } from "../view";

export type Kit = {
  good: Good;
  /** What it is, what else it is, and what it shines. */
  color: Hex;
  second: Hex;
  glow: Hex;
  on: boolean;
  /** Where the sleeper lies, in bed coordinates. */
  sleeper?: Good["lie"];
  /** A picture on the sheet, so many pixels across and high. */
  picture: (name: string, color: Hex, w: number, h: number, words?: string, kind?: number) => Rect;
  /** What is written on it, and which of its shapes it is. */
  words: string;
  kind: number;
  /** Every weapon they own, dearest first. */
  arms: readonly string[];
  /** Something that is on: drawn moving, over the top. */
  screen: (corners: readonly [V3, V3, V3, V3], bright?: number) => void;
};
export type Make = (b: Builder, k: Kit) => void;

export const cloth = (color: string): Skin => ({ color, gloss: 0.08, pattern: "cloth" });
export const leather = (color: string): Skin => ({ color, gloss: 0.42, pattern: "leather" });
export const wood = (color: string, way: "woodX" | "woodY" | "woodZ" = "woodX"): Skin => ({
  color,
  gloss: 0.42,
  pattern: way satisfies Pattern,
});
export const steel = (color: string, gloss = 0.62): Skin => ({
  color,
  gloss,
  metal: 0.85,
  pattern: "brushed",
});
export const chrome: Skin = { color: "#c9d2da", gloss: 0.88, metal: 1 };
export const enamel = (color: string): Skin => ({ color, gloss: 0.72 });
export const plastic = (color: string): Skin => ({ color, gloss: 0.5 });
export const matt = (color: string): Skin => ({ color, gloss: 0.14 });
export const rusty = (color: string): Skin => ({ color, gloss: 0.4, metal: 0.4, pattern: "rust" });
export const black = plastic("#15171b");
export const rubber = matt("#141518");
export const clay = (color: string): Skin => ({ color, gloss: 0.22, pattern: "leather" });
export const glass = (color = "#bcd6da", clear = 0.2): Skin => ({ color, gloss: 0.92, clear });
/** Something alight, or the same thing when it is off. */
export const lit = (k: Pick<Kit, "glow" | "on">, power = 5): Skin =>
  k.on
    ? { color: mixed(k.glow, "#ffffff", 0.12), gloss: 0.4, glow: power }
    : { color: mixed(k.glow, "#3a3d42", 0.72), gloss: 0.7 };
export { mixed, shaded };

/** Four legs, this far in from the edges. */
export const legs = (
  b: Builder,
  w: number,
  d: number,
  h: number,
  skin: Skin,
  { thick = 0.045, inset = 0.03, round = false } = {},
) => {
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const [x, y] = [sx * (w / 2 - inset - thick / 2), sy * (d / 2 - inset - thick / 2)];
      if (round) b.drum(x, y, 0, thick * 0.32, h, skin, { top: thick / 2, sides: 10 });
      else b.box(x, y, 0, thick, thick, h, skin);
    }
};
/** Points along a smooth line through these, for bending pipe. */
export function curve(points: readonly V3[], shut = false, fine = 5): V3[] {
  const n = points.length;
  const at = (i: number) =>
    shut ? points[(i + n) % n]! : points[Math.max(0, Math.min(n - 1, i))]!;
  const out: V3[] = [];
  for (let i = 0; i < (shut ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < fine; k++) {
      const t = k / fine;
      out.push(
        [0, 1, 2].map((a) => {
          const [a0, a1, a2, a3] = [p0[a as 0], p1[a as 0], p2[a as 0], p3[a as 0]];
          return (
            0.5 *
            (2 * a1 +
              (a2 - a0) * t +
              (2 * a0 - 5 * a1 + 4 * a2 - a3) * t * t +
              (3 * a1 - a0 - 3 * a2 + a3) * t ** 3)
          );
        }) as unknown as V3,
      );
    }
  }
  if (!shut) out.push(points[n - 1]!);
  return out;
}
/** Bent glass on a wall: a line of points across and up it, a hand's breadth off. */
export const neon = (
  b: Builder,
  k: Kit,
  points: readonly (readonly [number, number])[],
  { shut = false, r = 0.011, glow = k.glow, smooth = true } = {},
) => {
  const flat = points.map(([x, z]): V3 => [x, -0.02, z]);
  b.tube(smooth ? curve(flat, shut, 6) : flat, r, lit({ glow, on: k.on }, 6.5), { sides: 6, shut });
};
export const some = (n: number) => {
  const v = Math.sin(n * 78.233 + 4.7) * 43758.5453;
  return v - Math.floor(v);
};
