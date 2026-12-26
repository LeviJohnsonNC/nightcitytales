/** Every good in the catalogue, as something to look at. */
import { goodOf, GOODS, type Good, type Hex, type Item } from "@/engine/homeRoom";
import { Builder, type Mesh } from "../build";
import type { V3 } from "../view";
import type { Kit, Make } from "./kit";
import { EARNED } from "./earned";
import { GRAND } from "./grand";
import { GROWING } from "./growing";
import { HAVING } from "./having";
import { PETS } from "./pets";
import { RESTING } from "./resting";
import { RACK } from "./guns";
import { ROLLING } from "./rolling";
import { SHINING } from "./shining";
import { STORING } from "./storing";
import { TRADES } from "./trades";

const MAKES: Record<string, Make> = {
  ...RESTING,
  ...STORING,
  ...SHINING,
  ...HAVING,
  ...GRAND,
  ...ROLLING,
  ...GROWING,
  ...EARNED,
  ...TRADES,
  ...RACK,
  ...PETS,
};
export const modelled = (good: string) => Object.hasOwn(MAKES, good);
export type ScreenOn = { corners: readonly [V3, V3, V3, V3]; bright: number };
export type Model = { mesh: Mesh; screens: ScreenOn[] };
export type Look = Pick<Item, "good" | "color" | "second" | "glow" | "on" | "mark"> & {
  /** What they own, on something that shows it. */
  arms?: readonly string[];
};
export const lookKey = (l: Look) =>
  [l.good, l.color, l.second, l.glow, l.on ? 1 : 0, l.mark?.kind, l.mark?.words, l.arms].join("/");
export type Colorful = { color: Hex; second: Hex; glow: Hex };
export function colorsFor(good: Good, l: Pick<Item, "color" | "second" | "glow">): Colorful {
  return {
    color: good.colors[l.color] ?? good.colors[0]!,
    second: good.second?.[l.second] ?? "#6b4528",
    glow: good.glow?.[l.glow] ?? "#fff0d8",
  };
}
export function modelOf(look: Look, picture: Kit["picture"]): Model {
  const good = goodOf(look.good)!;
  const b = new Builder();
  const screens: ScreenOn[] = [];
  const kit: Kit = {
    good,
    ...colorsFor(good, look),
    on: look.on,
    words: look.mark?.words ?? "",
    kind: look.mark?.kind ?? 0,
    arms: look.arms ?? [],
    picture,
    screen: (corners, bright = 1) => screens.push({ corners, bright }),
  };
  MAKES[good.id]!(b, kit);
  return { mesh: b.done(), screens };
}
export const UNMADE = GOODS.filter((g) => !modelled(g.id)).map((g) => g.id);
