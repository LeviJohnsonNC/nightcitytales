import type { Bearing } from "@/features/skirmish/figures/bearing";

/** A guest can borrow a manner without borrowing its performance.
 * The creator and all three wardrobe layers provide a measured front
 * even with no inventory. The stock models use their own fittings. */
export function roleAtRest(p: Bearing) {
  if (
    p.role !== "netrunner" &&
    p.injury !== "arm" &&
    p.offset === undefined &&
    ((p.presence === "personal" && p.front !== undefined) || p.presence === p.role)
  )
    return p.role;
  return undefined;
}
