import { chance } from "@/engine/outdoorScene";
import { TRAITS, type Likeness } from "@/engine/likeness";
import type { Look } from "@/features/skirmish/skirmishCast";

/** Unnamed people and legacy characters only. Preserve the written head,
 * palette and hair. Vary bone structure on independent channels of the
 * existing drawing seed. A dye, hat, weapon or uniform cannot reroll it. */
export function stranger(sitter: Look["sitter"], fallback: Likeness["age"]) {
  const seed = sitter?.seed ?? 0;
  const pick = <T>(what: string, choices: readonly T[]): T =>
    choices[Math.floor(chance(seed, what) * choices.length)]!;
  const age: Likeness["age"] = sitter
    ? sitter.old
      ? "weathered"
      : chance(seed, "cheeks") < 0.34
        ? "mature"
        : "smooth"
    : fallback;
  return {
    age,
    face: pick("jaw", TRAITS.face),
    nose: pick("bridge", TRAITS.nose),
    brow: pick("brow", TRAITS.brow),
    eyes: pick("eyes", TRAITS.eyes),
    iris: pick("iris", [
      "#895536",
      "#452d23",
      "#65765f",
      "#523830",
      "#965b30",
      "#6c8791",
      "#62432a",
      "#44342d",
    ]),
    freckles: chance(seed, "freckles") < 0.13,
  };
}
