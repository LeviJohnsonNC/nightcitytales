/** What comes off somebody when the last of it lands. It is a picture and not a rule: the
 * engine has already said that they are down, and nothing reads this back. */
import type { Way } from "@/engine/skirmish";
import type { HeldKind } from "@/features/play/people/figureParts";
import type { Limb } from "../figures/gore";

export type Cause = {
  by: HeldKind | "turret" | "blast" | "car" | "hands";
  how?: Way;
  critical?: boolean;
  /** How far off it was. */
  metres?: number;
};
export type Torn = {
  /** What goes flying. */
  limbs: Limb[];
  /** There is no head left to fly. */
  burst: boolean;
};
type Any = () => number;
const NOTHING: Torn = { limbs: [], burst: false };
const ONE = ["armR", "armL", "legR", "legL"] as const;
const BIT = ["foreR", "foreL", "shinR", "shinL"] as const;

export function tornBy(cause: Cause, any: Any = Math.random): Torn {
  const one = <T>(of: readonly T[]) => of[Math.floor(any() * of.length)]!;
  const two = (): Limb[] => {
    const first = one(ONE);
    return [first, one(ONE.filter((l) => l !== first))];
  };
  const { by, how, critical, metres = 9 } = cause;
  switch (by) {
    case "hands":
      return NOTHING;
    case "blast":
      if (metres > 2.6) return { limbs: any() < 0.7 ? [one([...ONE, ...BIT])] : [], burst: false };
      // Hardly anything stays on anybody that near to it.
      return any() < 0.5
        ? { limbs: ["legs", one(["armR", "armL"])], burst: any() < 0.4 }
        : { limbs: [...two(), one(["armR", "armL"])], burst: any() < 0.3 };
    case "car":
      return any() < 0.4 ? { limbs: ["legs"], burst: false } : { limbs: two(), burst: false };
    case "claws":
      return any() < 0.4
        ? { limbs: ["head", ...(any() < 0.5 ? (["armR"] as const) : [])], burst: false }
        : any() < 0.55
          ? { limbs: ["legs"], burst: false }
          : { limbs: ["armR", "armL"], burst: false };
    case "sword":
    case "knife":
      return { limbs: [any() < 0.4 ? "head" : any() < 0.4 ? "legs" : "armL"], burst: false };
  }
  // What was in there boils.
  if (by === "zap") return { limbs: [], burst: any() < 0.7 };
  const big = by === "shotgun" || by === "sniper" || by === "launcher";
  if (how === "head") return { limbs: [], burst: big || !!critical || any() < 0.6 };
  if (how === "arm")
    return { limbs: [one(big ? ["armR", "armL"] : ["foreR", "foreL"])], burst: false };
  if (how === "leg")
    return { limbs: [one(big ? ["legR", "legL"] : ["shinR", "shinL"])], burst: false };
  if (by === "shotgun" && metres < 5) {
    if (metres < 2.7 && any() < 0.4) return { limbs: ["legs"], burst: false };
    return any() < 0.28 ? { limbs: [], burst: true } : { limbs: [one(ONE)], burst: false };
  }
  if (by === "sniper")
    return any() < 0.5 ? { limbs: [], burst: true } : { limbs: [one(ONE)], burst: false };
  const chance = critical ? 0.55 : by === "shotgun" || by === "gatling" ? 0.4 : 0.1;
  if (any() >= chance) return NOTHING;
  return any() < 0.4 ? { limbs: [], burst: true } : { limbs: [one(BIT)], burst: false };
}
