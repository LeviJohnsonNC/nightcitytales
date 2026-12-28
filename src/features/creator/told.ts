/**
 * "Your story so far": one line for each answer, in the order they were given.
 *
 * It says what was answered and nothing that was not.
 */
import { HAIRCUTS, mannerOf, outfitOf, STAT_ORDER, type StatKey } from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { ageNow, faceNow, mannerNow, outfitNow, wayOf } from "./answers";
import { ROLE_NAME } from "./roleCards";
import { saidNow } from "./past";
import { ageSays, lineNow, unmarked } from "./readback";
import { answered, BUILT, type BuiltScene } from "./scenes";
import { WAYS } from "./ways";

export type Told = { page: BuiltScene; line: string };

/** The two they lead with and the one they hide. */
function numbersSay(state: ChargenState): string {
  const best = [...STAT_ORDER].sort((a, b) => state.stats[b]! - state.stats[a]!);
  const say = (stat: StatKey) => `${stat.toUpperCase()} ${state.stats[stat]}`;
  return `${say(best[0]!)} and ${say(best[1]!)} at the top, ${say(best.at(-1)!)} at the bottom.`;
}

/** Null for a line the player has struck out of their own story. */
function line(page: BuiltScene, state: ChargenState): string | null {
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
    case "numbers":
      return numbersSay(state);
    case "skills": {
      const said = saidNow(state).picked.map((s) => s.says[0]!.toLowerCase() + s.says.slice(1));
      return `They say it behind your back: ${said.join("; ")}.`;
    }
    case "from":
    case "people":
    case "night":
    case "want": {
      const own = lineNow(page, state);
      return own && unmarked(own);
    }
  }
}

export function toldSoFar(state: ChargenState, photographed: boolean): Told[] {
  return BUILT.filter((page) => answered(page, state, photographed)).flatMap((page) => {
    const words = line(page, state);
    return words ? [{ page, line: words }] : [];
  });
}
