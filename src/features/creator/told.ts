/**
 * "Your story so far": one line for each answer, in the order they were given.
 *
 * It says what was answered and nothing that was not.
 */
import { HAIRCUTS, mannerOf, outfitOf } from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { ageNow, faceNow, mannerNow, outfitNow, wayOf } from "./answers";
import { ROLE_NAME } from "./roleCards";
import { answered, type BuiltScene } from "./scenes";
import { WAYS } from "./ways";

export type Told = { page: BuiltScene; line: string };

/** What an age has seen, from the other side of the table. */
export function ageSays(age: number): string {
  if (age < 25) return "young enough to think you're quick";
  if (age < 40) return "old enough to know a few names";
  if (age < 60) return "old enough to be a rumor";
  return "nobody gets this old by accident";
}

function line(page: BuiltScene, state: ChargenState): string {
  switch (page) {
    case "meet":
      return `You sat down with ${fixerShortName(state.castPlan!.picks.fixer!)}.`;
    case "who":
      return `They call you ${state.handle.trim()}. ${ageNow(state)}, ${ageSays(ageNow(state))}.`;
    case "role":
      return `You're ${/^[AEIOU]/.test(ROLE_NAME[state.roleId!]!) ? "an" : "a"} ${ROLE_NAME[state.roleId!]}, and you said so out loud.`;
    case "way": {
      const { id, name, pitch } = wayOf(state)!;
      return `${name}. ${WAYS[state.roleId!]?.[id]?.line ?? pitch}`;
    }
    case "look": {
      const cut = HAIRCUTS.find((c) => c.id === faceNow(state).hair)!.name.toLowerCase();
      const manner = mannerOf(mannerNow(state))!;
      return `${outfitOf(outfitNow(state))!.name}, ${cut === "bald" ? "no hair" : cut}. ${manner.says}`;
    }
  }
}

export function toldSoFar(state: ChargenState, photographed: boolean): Told[] {
  return (["meet", "who", "role", "way", "look"] as const)
    .filter((page) => answered(page, state, photographed))
    .map((page) => ({ page, line: line(page, state) }));
}
