/** Every story, held to being one that can be played: nothing in it names something that
 * is not there, nothing can get stuck, and however badly it goes there is always somewhere
 * to go next. Reads no plot out loud, so a failure here spoils as little as it can. */
import { describe, expect, it } from "vitest";
import { getMission, nextStory, peopleHere, stepsHere, STORIES, storyNow, whereIs } from "@/engine";
import { isWellMade, namesOnlyWhatIsThere, playedAtRandom } from "./storyChecks";

describe.each(STORIES.map((s) => [s.id, s] as const))("%s", (_, story) => {
  it("names nothing that is not there", () => namesOnlyWhatIsThere(story));
  it("uses every id once, and has an ordinary last case for everybody", () => isWellMade(story));

  it("gets through six hundred campaigns of doing whatever comes to hand", () => {
    const { ended, seenSteps, seenEvents } = playedAtRandom(story, 600);
    // Everything written can be come across, and no one ending is where it all goes.
    const missed = (all: { id: string }[], seen: Set<string>) =>
      all.map((x) => x.id).filter((id) => !seen.has(id));
    expect(missed(story.steps, seenSteps)).toEqual([]);
    expect(missed(story.events, seenEvents)).toEqual([]);
    if (process.env["SEE_ENDS"]) console.log(story.id, Object.fromEntries(ended));
    for (const n of ended.values()) expect(n).toBeLessThan(300);
    expect(ended.size).toBeGreaterThan(3);
  }, 20_000);

  it("can be told nothing from somewhere that has nothing to do with it", () => {
    const now = storyNow(story, [{ missionId: story.id, day: 1 }], 1);
    expect(stepsHere(story, now, { placeKey: "nowhere" })).toEqual([]);
    expect(peopleHere(story, now, { placeKey: "nowhere" })).toEqual({ here: [], phone: [] });
    expect(story.people.filter((p) => whereIs(p, now) === "with")).toEqual([]);
  });

  it("is a job like any other to the rest of the game", () => {
    const mission = getMission(story.id);
    expect(mission.story).toBe(story.id);
    expect(mission.reward?.eurobucksPerHead).toBe(story.pays);
    expect(mission.offer?.placeKey).toBeTruthy();
  });
});

it("is offered once, and only to somebody with a job or two behind them", () => {
  const first = STORIES[0]!;
  const ready = { jobs: first.from.jobs, reputation: first.from.reputation };
  expect(nextStory(ready, [])?.id).toBe(first.id);
  expect(nextStory({ ...ready, jobs: 0 }, [])).toBeNull();
  // Nor again to somebody who had it the way it used to be told.
  expect(nextStory(ready, [first.was!])).toBeNull();
  expect(
    nextStory(
      ready,
      STORIES.map((s) => s.id),
    ),
  ).toBeNull();
});
