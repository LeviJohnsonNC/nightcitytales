/** What a plot hands over: a story in everything but the parts every one of them shares, and
 * where the rest of the mix takes hold of it (`complications.ts`). */
import type { Case, Story, StoryEnding, StoryPerson } from "../stories/storyTypes";
import type { Crew, Deal, Person } from "./deal";

export type Tale = Pick<
  Story,
  "title" | "days" | "goal" | "turns" | "people" | "spots" | "steps" | "events" | "fights"
> & {
  offer: Omit<Story["offer"], "client" | "clientOrg"> & { client: Person; org: string };
  endings: StoryEnding[];
  /** Whoever is against them in it. */
  crew: Crew;
  /** It is under way once any of these is so, which is when anything else may turn up. */
  mid: string[];
  /** The fights it comes to in the end. */
  main: string[];
  /** Something somebody who has been around could tell them, for old times' sake. */
  gift: { asks: string; says: string; note: string; sets: string[] };
  /** What becomes of it if nobody sees to it, for whoever took money to look away. */
  left: string;
  /** Draws that later scenes must reuse, even after reloading a saved seed. */
  details?: { walker?: string; hotel?: string; hearing?: string; part?: "arm" | "hand" };
};

/** One of these for each thing that could be true in it. */
export type Plot = {
  id: string;
  /** What could be behind it. Which one it is is drawn with everything else. */
  truths: readonly string[];
  tell(deal: Deal, truth: string): Tale;
};

/** The one of these that goes with what is true. */
export const by = <T>(truth: string, all: Record<string, T>): T => {
  if (!(truth in all)) throw new Error(`Nothing written for "${truth}".`);
  return all[truth]!;
};
/** Only what is there. */
export const those = <T>(...list: (T | false | null | undefined)[]): T[] =>
  list.filter((x): x is T => !!x);

/** Where somebody is, which is not the same whatever is true. */
export type Where = StoryPerson["where"];
type Pay = StoryEnding["pay"][number];
export const share = (part: number, says: string): Pay[] => [{ share: part, says }];
export const nothing = share(0, "Nobody paid for that.");
export const is = (text: string, when?: Case<unknown>["when"]) => ({
  is: text,
  ...(when && { when }),
});
