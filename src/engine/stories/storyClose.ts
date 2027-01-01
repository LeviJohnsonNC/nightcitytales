/** What the end of a story comes to: who paid what, what became of everybody, whose number
 * the player keeps and what is left hanging over them. Pure. */
import type { JobClosing } from "../openJob";
import type { PersonLook } from "../personLook";
import { allOf, firstOf, payFor, type StoryNow } from "./storyNow";
import type { Story, StoryEnding, StoryPerson } from "./storyTypes";

/** Somebody the player still knows when it is over, and by how much that has changed. */
export type StoryKeeps = {
  id: string;
  name: string;
  by: number;
  is: string;
  look: PersonLook;
  /** Where they are to be found, which is where the player met them. */
  at: string;
};
export type StoryLeft = {
  key: string;
  title: string;
  summary: string;
  who?: string;
  days: number;
};
export type StoryNews = { headline: string; deck: string };
/** What a story's receipt keeps of how it ended. */
export type StoryEnd = {
  id: string;
  title: string;
  after: string[];
  news?: StoryNews;
  /** It was somebody's own night, and the player was there for it. */
  there?: true;
  /** Whoever came along went home, and nobody died who had not come at them. */
  home?: true;
};
export type StoryClosing = StoryEnd & {
  keeps: StoryKeeps[];
  leaves: StoryLeft[];
  /** Only a companion who saw this job through earns the shared memory. */
  beside?: string;
};

const homeOf = (story: Story, person: StoryPerson): string => {
  const spot = [...person.where].reverse().find((w) => w.spot !== "with")?.spot;
  return (story.spots.find((s) => s.id === spot) ?? story.spots[0]!).placeKey;
};

export function closeStory(
  story: Story,
  now: StoryNow,
  ending: StoryEnding,
  agreed: number,
): JobClosing & { story: StoryClosing; pays: number } {
  const pay = payFor(ending, now, agreed);
  const alive = (id: string | undefined) => !id || !now.flags.has(`${id}.dead`);
  const news = firstOf(ending.news ?? [], now);
  return {
    summary: ending.over,
    payment: pay.says,
    pays: pay.amount,
    brokerStanding: ending.broker,
    story: {
      id: ending.id,
      title: ending.title,
      ...(ending.there && { there: true as const }),
      after: allOf(ending.after, now).map((a) => a.is),
      ...(news && { news: { headline: news.headline, deck: news.deck } }),
      keeps: allOf(ending.keeps ?? [], now).flatMap(({ who, by, is }) => {
        const person = story.people.find((p) => p.id === who);
        if (!person || !alive(who)) return [];
        return [
          { id: who, name: person.name, by, is, look: person.look, at: homeOf(story, person) },
        ];
      }),
      leaves: allOf(ending.leaves ?? [], now)
        .filter(({ who }) => alive(who))
        .map(({ key, title, summary, who, days }) => ({
          key,
          title,
          summary,
          days,
          ...(who && { who }),
        })),
    },
  };
}
