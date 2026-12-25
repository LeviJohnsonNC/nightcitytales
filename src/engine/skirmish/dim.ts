/** Places with hardly any light in them, and what somebody throws into one. */
import { type Tile } from "../grid";
import { metresBetween } from "../battlefield";
import { centreOf } from "../grid";
import { SKIRMISH } from "./rules";
import type { Skirmish } from "./types";

/** Whether anybody would have trouble seeing across it. */
export function dimIn({ environment }: Skirmish["arena"]): boolean {
  const { outdoors, indoors } = environment ?? {};
  return outdoors
    ? outdoors.light === "dark" && outdoors.hour !== "day"
    : indoors?.light === "dark";
}
/** Whether a square is in the light of something lying there burning. */
export const flared = ({ flares }: Pick<Skirmish, "flares">, tile: Tile): boolean =>
  !!flares?.some(
    (f) => metresBetween(centreOf(f.tile), centreOf(tile)) <= SKIRMISH.items.flare.radius,
  );
