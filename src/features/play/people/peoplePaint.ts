/** Colour for the drawn people.
 *
 * A sheet says how lit each pixel is and what it is made of, and never what colour that
 * is. So one drawing of somebody in coveralls is as many people as there are skins, hair
 * and cloth to go round. Pure, and shared with the tool that draws the sheets. */
import { FULL_LIGHT, MADE, MADE_STEP, type Made } from "./peopleSheet";

export type Rgb = readonly [number, number, number];
export type Colors = Partial<Record<Made, string>>;

export const hex = (color: string): Rgb => [
  parseInt(color.slice(1, 3), 16),
  parseInt(color.slice(3, 5), 16),
  parseInt(color.slice(5, 7), 16),
];

/** What anything is when nobody said otherwise. */
export const PLAIN: Record<Made, string> = {
  skin: "#c58f6c",
  hair: "#2c211d",
  top: "#4c5a70",
  inner: "#c9c4b8",
  bottom: "#3a4152",
  shoes: "#2b2623",
  leather: "#5b4433",
  trim: "#e0a63a",
  metal: "#a5afba",
  glow: "#6ff3ff",
  dark: "#1a1c24",
  white: "#e9e6de",
  extra: "#6d5140",
  lip: "#8f4c43",
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** For each material and each step of light, the colour it comes out: cool in the shade,
 * its own in full light and white where it shines. */
export function colorTable(colors: Colors): Uint8ClampedArray {
  const all = { ...PLAIN, ...colors };
  if (!colors.lip) {
    const [r, g, b] = hex(all.skin);
    all.lip = `#${[r * 0.74, g * 0.56, b * 0.56].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
  }
  const table = new Uint8ClampedArray(16 * 256 * 3);
  for (const [made, id] of Object.entries(MADE) as [Made, number][]) {
    const base = hex(all[made]);
    const soft = made === "skin" || made === "lip";
    for (let v = 0; v < 256; v++) {
      const light = v / 255 / FULL_LIGHT;
      for (let c = 0; c < 3; c++) {
        const own = base[c]!;
        // Shade is blue on cloth and red on skin, the way it is in the portraits.
        const cool = soft ? [1.06, 0.97, 0.97][c]! : [0.9, 0.98, 1.16][c]!;
        const shade = own * light * mix(cool, 1, Math.min(1, light));
        const shine = light > 1 ? Math.min(1, (light - 1) / (1 / FULL_LIGHT - 1)) : 0;
        table[(id * 256 + v) * 3 + c] = Math.round(
          // A light keeps its colour; anything else goes white where it shines.
          made === "glow"
            ? mix(own, 255, shine * 0.45)
            : mix(shade > own ? mix(own, shade, 0.5) : shade, 250, shine * 0.85),
        );
      }
    }
  }
  return table;
}

/** Give a lit sheet its colours, in place. `lit` is RGBA with the light in its red. */
export function colorIn(
  lit: Uint8ClampedArray,
  made: Uint8ClampedArray,
  table: Uint8ClampedArray,
): void {
  for (let i = 0; i < lit.length; i += 4) {
    if (!lit[i + 3]) continue;
    const at = (Math.round(made[i]! / MADE_STEP) * 256 + lit[i]!) * 3;
    lit[i] = table[at]!;
    lit[i + 1] = table[at + 1]!;
    lit[i + 2] = table[at + 2]!;
  }
}
