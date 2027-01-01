/** Every story, held to being one that can be played: nothing in it names something that
 * is not there, nothing can get stuck, and however badly it goes there is always somewhere
 * to go next. Reads no plot out loud, so a failure here spoils as little as it can. */
import { describe, expect, it } from "vitest";
import { getMission, nextStory, peopleHere, stepsHere, STORIES, storyNow, whereIs } from "@/engine";
import cast from "@/data/cast/cast-content.json";
import { isWellMade, namesOnlyWhatIsThere, playedAtRandom } from "./storyChecks";

describe.each(STORIES.map((s) => [s.id, s] as const))("%s", (_, story) => {
  it("has a concise objective beside every full brief", () => {
    for (const goal of story.goal) {
      expect(goal.short?.trim()).toBeTruthy();
      expect(goal.short!.length).toBeLessThanOrEqual(44);
    }
  });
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

  it("buries nobody afterwards who was only beaten", () => {
    // Winning a fight is not killing whoever was in it. Only their being dead is.
    const graves = story.endings
      .flatMap((e) => e.after)
      .filter(({ is, when }) => when && /\bthey buried\b/i.test(is));
    for (const { is, when } of graves)
      expect([...(when!.all ?? []), ...(when!.any ?? [])].join(), is).toContain(".dead");
  });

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

it("shares no name with anybody the player may already know", () => {
  // Two people called the same thing in one scene, and nobody can tell who was meant.
  const words = (name: string) => name.match(/\p{Lu}[\p{L}’'-]{2,}/gu) ?? [];
  const known = new Set(
    (JSON.stringify(cast).match(/"\p{Lu}[^"\\]*"/gu) ?? [])
      .map((n) => n.slice(1, -1))
      .filter((n) => n.split(" ").length === 2)
      .flatMap(words),
  );
  expect(known.size).toBeGreaterThan(30);
  const clash = STORIES.flatMap((s) => s.people)
    .filter((p) => words(p.name).some((w) => known.has(w)))
    .map((p) => p.name);
  expect(clash).toEqual([]);
});
