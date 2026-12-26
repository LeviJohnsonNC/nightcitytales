/** How a moving figure takes the light, and what color each thing it is made of is. The
 * same materials the drawn people have (`people/peopleSheet.ts`), said to a shader. */
import type { FigurePart } from "@/features/play/people/figureParts";
import { MADE, type Made } from "@/features/play/people/peopleSheet";
import { hex, PLAIN, type Colors } from "@/features/play/people/peoplePaint";

/** How bright its shine is, how tight, how much light of its own, and whether it is a lamp. */
const SHINE: Record<Made, readonly [number, number, number, number]> = {
  skin: [0.26, 14, 0.12, 0],
  hair: [0.5, 22, 0, 0],
  top: [0.16, 10, 0, 0],
  inner: [0.12, 8, 0, 0],
  bottom: [0.12, 8, 0, 0],
  shoes: [0.32, 20, 0, 0],
  leather: [0.62, 22, 0, 0],
  trim: [0.25, 12, 0, 0],
  metal: [1.15, 30, 0, 0],
  glow: [0, 1, 0, 1],
  dark: [0.7, 28, 0, 0],
  white: [0.3, 14, 0.04, 0],
  extra: [0.2, 12, 0, 0],
  lip: [0.35, 16, 0.08, 0],
};
export const MATERIALS = 16;
export const shineTable = () => {
  const out = new Float32Array(MATERIALS * 4);
  for (const [name, id] of Object.entries(MADE) as [Made, number][]) out.set(SHINE[name], id * 4);
  return out;
};
/** Straight color, 0 to 1. */
export function colorsOf(colors: Colors): Float32Array {
  const all = { ...PLAIN, ...colors };
  const out = new Float32Array(MATERIALS * 3);
  for (const [name, id] of Object.entries(MADE) as [Made, number][])
    out.set(
      hex(all[name]).map((c) => c / 255),
      id * 3,
    );
  if (!colors.lip) {
    const [r, g, b] = hex(all.skin);
    out.set([(r / 255) * 0.74, (g / 255) * 0.56, (b / 255) * 0.56], MADE.lip * 3);
  }
  return out;
}

// Only these body meshes put the top colour on hard plates. Sleeves use
// inner cloth. A weapon painted the same colour keeps its own finish.
export const PLATED = new Set<FigurePart>([
  "body-merc-m",
  "body-merc-w",
  "body-hauler-m",
  "body-breacher-m",
  "body-cop-m",
  "body-cop-w",
]);
