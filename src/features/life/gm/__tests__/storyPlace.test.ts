/** Saying where they are going, on a big job. The first real play of one was refused at the
 * door of its last place, because the job said "the Union Chapel" and the map did not. */
import { describe, expect, it } from "vitest";
import { getPlace, resolveDestination } from "@/engine";
import { STORIES } from "@/engine/stories";
import { storyPlace } from "../storyAnswer";

type InStory = Parameters<typeof storyPlace>[0];
const placesOf = (story: (typeof STORIES)[number]) =>
  ({
    places: story.spots.map((s) => ({
      at: s.placeKey,
      names: [getPlace(s.placeKey)?.name ?? s.name, s.name, ...(s.room ? [s.room.name] : [])],
    })),
  }) as unknown as InStory;
const goes = (story: InStory, said: string) => resolveDestination(said) ?? storyPlace(story, said);
const opera = placesOf(STORIES.find((s) => s.id.includes("opera"))!);

describe("where a job goes", () => {
  it("can be named the way the job names it, in every story", () => {
    for (const story of STORIES)
      for (const spot of story.spots.filter((s) => s.name !== "Home")) {
        const said = `${story.id}: ${spot.name}`;
        expect(goes(placesOf(story), spot.name), said).toBe(spot.placeKey);
        if (spot.room) expect(goes(placesOf(story), spot.room.name), said).toBe(spot.placeKey);
      }
  });

  it("can be named the way a player names it", () => {
    const chapel = resolveDestination("Union Chapel Building");
    for (const said of ["Union Chapel", "the chapel", "The cellar of the Union Chapel"])
      expect(goes(opera, said), said).toBe(chapel);
    for (const said of ["the university", "Huntver's office"])
      expect(goes(opera, said), said).toBe(resolveDestination("Night City University"));
    expect(goes(opera, "Lucy's cube")).toBe(resolveDestination("University Cubes"));
  });

  it("does not guess, and leaves home alone", () => {
    for (const said of ["", "the moon", "home", "back home"])
      expect(storyPlace(placesOf(STORIES.at(-2)!), said), said).toBeUndefined();
    expect(storyPlace(undefined, "the chapel")).toBeUndefined();
  });
});
