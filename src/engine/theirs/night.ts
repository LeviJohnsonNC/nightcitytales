/** What both of the friend's nights are written with. House rule. Whoever plays this game
 * should not read on. */
import type { Story, StoryEnding, StoryPerson } from "../stories/storyTypes";
import type { wordsFor } from "../tales/deal";
import type { GoodAt } from "../yourPeople";
import type { Own } from "./friends";

/** The friend, with the words for talking about them. */
export type Pal = ReturnType<typeof wordsFor> & {
  name: string;
  first: string;
  good: GoodAt;
  own: Own;
};
/** How the first of them came out, for the second to remember. */
export type Before = "home" | "bye" | "paid" | "gone" | null;
/** A night, in everything but its id and where it stands among the jobs. */
export type Night = Pick<
  Story,
  "title" | "offer" | "days" | "goal" | "turns" | "people" | "spots" | "steps" | "events" | "fights"
> & { endings: StoryEnding[]; quit: string };

/** What is put for whichever of the four things they are good at. */
export const good = <T>(as: GoodAt, all: Record<GoodAt, T>): T => all[as];

/** The friend in their own story: what is so between them and the player is the game's to say,
 * and how they are tonight is the story's. */
export const asThemselves = (
  pal: Pal,
  wants: string,
  front: StoryPerson["front"],
): StoryPerson => ({
  id: "pal",
  name: pal.name,
  card: "Your friend",
  is: `the player’s friend, whose night this is. As a rule ${pal.he} ${pal.own.tell}`,
  voice: "the way they have always talked to the player, only with less put on",
  wants,
  front,
  look: {},
  kind: "pistol",
  where: [{ spot: "with" }],
});
/** Whose whatever it is somebody was: "Teo’s sister". */
export function whose({ first, own }: Pal): string {
  const [, rest] = /^(?:her|his) (.+)$/.exec(own.one.was) ?? [];
  return rest ? `${first}’s ${rest}` : own.one.was.replace(/^./, (c) => c.toUpperCase());
}
