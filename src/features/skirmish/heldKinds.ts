import { bladeOf, gunOf, type BladeId, type GunId, type Gun } from "@/engine/skirmish";
import type { HeldKind } from "../play/people/figureParts";

/** What a gun is drawn as, for the ones that are not drawn as what they are. */
const DRAWN: Partial<Record<Gun["kind"], HeldKind>> = { scream: "zap", spit: "pistol" };
export const kindOf = (id: GunId): HeldKind => {
  const { kind } = gunOf(id);
  return DRAWN[kind] ?? (kind as HeldKind);
};
/** What a blade is drawn as. There is nothing to draw in a fist. */
/** Edges that are in nobody's hand: in a mouth, in a boot, and wound up inside an arm. */
const WORN: ReadonlySet<BladeId> = new Set(["vampyres", "talon", "snake"]);
export const kindOfBlade = (id: BladeId): HeldKind | null => {
  const { kind } = bladeOf(id);
  return kind === "fists" || WORN.has(id) ? null : kind;
};
