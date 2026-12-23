/** How each material takes the light: how bright its shine is, how tight, how rough it is. */
import { MADE, type Made } from "@/features/play/people/peopleSheet";
import type { Gloss } from "./sdf";

const LIKE: Record<Made, ReturnType<Gloss>> = {
  skin: { spec: 0.22, tight: 14, grain: 0.03, lift: 0.14 },
  hair: { spec: 0.4, tight: 22, grain: 0.12 },
  top: { spec: 0.1, tight: 8, grain: 0.08 },
  inner: { spec: 0.1, tight: 8, grain: 0.06 },
  bottom: { spec: 0.08, tight: 8, grain: 0.08 },
  shoes: { spec: 0.2, tight: 20, grain: 0.04 },
  leather: { spec: 0.5, tight: 24, grain: 0.05 },
  trim: { spec: 0.2, tight: 12, grain: 0.05 },
  metal: { spec: 1, tight: 34, grain: 0.02 },
  glow: { spec: 0, tight: 1, grain: 0, glow: true },
  dark: { spec: 0.6, tight: 30, grain: 0.02 },
  white: { spec: 0.15, tight: 10, grain: 0.03 },
  extra: { spec: 0.15, tight: 10, grain: 0.06 },
  lip: { spec: 0.3, tight: 16, grain: 0, lift: 0.1 },
};
const byId: ReturnType<Gloss>[] = [];
for (const [name, id] of Object.entries(MADE) as [Made, number][]) byId[id] = LIKE[name];
export const gloss: Gloss = (made) => byId[made] ?? LIKE.top;
