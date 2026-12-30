/** What all of these nights are written with. House rule. Whoever plays this game
 * should not read on. */
import type { Story, StoryEnding, StoryPerson } from "../stories/storyTypes";
import type { wordsFor } from "../tales/deal";
import type { GoodAt } from "../yourPeople";
import type { Own } from "./friends";

/** Whoever’s night it is, with the words for talking about them and what is behind them. */
export type Pal<O = Own> = ReturnType<typeof wordsFor> & {
  name: string;
  first: string;
  good: GoodAt;
  own: O;
};
/** Who that is to the player. */
export type NightRole = "friend" | "fixer" | "ripperdoc" | "landlord" | "old_flame" | "enemy";
export const WHO: Record<NightRole, string> = {
  friend: "friend",
  fixer: "fixer, and a friend by now",
  ripperdoc: "ripperdoc, and a friend by now",
  landlord: "landlord, and a friend by now",
  old_flame: "old flame, and a friend by now, with nothing starting up again between them",
  enemy:
    "enemy, who has been trying to have them killed, and has asked them here because there is nobody else to ask",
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

/** Somebody in their own story: what is so between them and the player is the game's to say,
 * and how they are tonight is the story's. */
export const asThemselves = (
  pal: Pal<{ tell: string }>,
  wants: string,
  front: StoryPerson["front"],
  role: NightRole = "friend",
): StoryPerson => ({
  id: "pal",
  name: pal.name,
  card: `Your ${role.replace("_", " ")}`,
  is: `the player’s ${WHO[role]}, whose night this is. As a rule ${pal.he} ${pal.own.tell}`,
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
