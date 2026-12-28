/**
 * "Your story so far": one line for each answer, in the order they were given.
 *
 * It says what was answered and nothing that was not.
 */
import { getCyberware, HAIRCUTS, mannerOf, outfitOf, STAT_ORDER, type StatKey } from "@/engine";
import { fixerShortName } from "@/features/chargen/interview";
import type { ChargenState } from "@/features/chargen/store";
import { ageNow, faceNow, mannerNow, outfitNow, wayOf } from "./answers";
import { ROLE_NAME } from "./roleCards";
import { saidNow } from "./past";
import { ageSays, lineNow, unmarked } from "./readback";
import { answered, SCENES, type SceneId } from "./scenes";
import { belongings, chromeNow, homeNow, shelfThingNow } from "./street";
import { WAYS } from "./ways";

export type Told = { page: SceneId; line: string };

/** The two they lead with and the one they hide. */
function numbersSay(state: ChargenState): string {
  const best = [...STAT_ORDER].sort((a, b) => state.stats[b]! - state.stats[a]!);
  const say = (stat: StatKey) => `${stat.toUpperCase()} ${state.stats[stat]}`;
  return `${say(best[0]!)} and ${say(best[1]!)} at the top, ${say(best.at(-1)!)} at the bottom.`;
}

const lower = (words: string) =>
  (/^[A-Z][a-z]/.test(words) ? words[0]!.toLowerCase() : words[0]) + words.slice(1);
const listed = (names: string[]) =>
  names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const MOST = 3;
/** What went in, the dearest first: nobody wants to hear about every plug. */
function chromeSays(state: ChargenState): string {
  const pieces = [...new Set(chromeNow(state).map((l) => l.itemId))]
    .map(getCyberware)
    .sort((a, b) => b.humanityLoss - a.humanityLoss || b.cost - a.cost);
  if (!pieces.length) return "You got out of the chair the way you got in.";
  const more = pieces.length - MOST;
  const names = pieces.slice(0, more > 0 ? MOST : pieces.length).map((c) => c.name);
  return `In the chair: ${listed(names)}${more > 0 ? `, and ${more} more` : ""}.`;
}

/** Null for a line the player has struck out of their own story. */
function line(page: SceneId, state: ChargenState): string | null {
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
    case "chrome":
      return chromeSays(state);
    case "carry": {
      const full = belongings(state).slots.flatMap((s) => (s.in ? [lower(s.in.name)] : []));
      return `You walk out with: ${full.length ? listed(full) : "nothing but your hands"}.`;
    }
    case "home": {
      const { name, place } = homeNow(state);
      return `${name} at ${place}. ${shelfThingNow(state)!.name} is on the shelf.`;
    }
    case "file":
      return null;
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
  return SCENES.map((s) => s.id)
    .filter((page) => answered(page, state, photographed))
    .flatMap((page) => {
      const words = line(page, state);
      return words ? [{ page, line: words }] : [];
    });
}
