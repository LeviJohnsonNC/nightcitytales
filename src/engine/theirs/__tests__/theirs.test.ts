/** The nights that are about the player's friend, held to what every big job is held to: for
 * every friend there is, whatever they are good at and whatever is going on in it. Reads none
 * of it out loud. */
import { describe, expect, it } from "vitest";
import {
  getMission,
  isOpenJob,
  isTheirs,
  nightFriends,
  readTheirId,
  storyOf,
  theirId,
  theirStory,
  type Story,
  type TheirSeed,
} from "@/engine";
import {
  everyFlag,
  isWellMade,
  namesOnlyWhatIsThere,
  playedAtRandom,
} from "../../stories/__tests__/storyChecks";

const GOOD = ["trigger", "bruiser", "sawbones", "wirehead"] as const;
const BEFORE = [null, "home", "bye", "paid", "gone"] as const;
/** Several of them for one friend, every thing they could be good at among them. */
const some = (night: 1 | 2, name: string, most: number): Story[] =>
  Array.from({ length: most }, (_, n) =>
    theirId({
      night,
      seed: Math.imul(n + 1, 2654435761) >>> 0,
      tier: (n % 3) as TheirSeed["tier"],
      friend: { key: "their_friend", name, good: GOOD[n % 4]! },
      ...(night === 2 && { before: BEFORE[n % 5]! }),
    }),
  ).map((id) => theirStory(id)!);

describe.each(nightFriends.flatMap((name) => ([1, 2] as const).map((n) => [name, n] as const)))(
  "%s, %i",
  (name, night) => {
    const all = some(night, name, 20);

    it("names nothing that is not there, and is well made", () => {
      const known = new Set(all.flatMap((s) => [...everyFlag(s)]));
      for (const story of all) {
        namesOnlyWhatIsThere(story, known);
        isWellMade(story);
        expect(story.brings).toBe("their_friend");
        expect(new Set(story.spots.map((s) => s.placeKey)).size).toBe(story.spots.length);
        expect(new Set(story.people.map((p) => p.id)).size).toBe(story.people.length);
        const firsts = story.people.map((p) => p.name.split(" ")[0]).filter((n) => n !== "The");
        expect(new Set(firsts).size, firsts.join()).toBe(firsts.length);
        const words = JSON.stringify(story);
        expect(words).not.toMatch(/undefined|\[object|NaN|\$\{|—| {2}/);
        // In every line that is read to somebody, a quotation is shut that was opened.
        for (const said of words.match(/"(?:[^"\\]|\\.)*"/g)!)
          expect(said.split("“").length, said).toBe(said.split("”").length);
      }
    });

    it("can be played to an end every way there is, and none of it is out of reach", () => {
      const there = new Set<string>();
      const seen = new Set<string>();
      const ends = new Set<string>();
      for (const [n, story] of all.entries()) {
        const { ended, seenSteps, seenEvents } = playedAtRandom(story, 60, n * 60);
        for (const id of [...seenSteps, ...seenEvents]) seen.add(id);
        for (const { id } of [...story.steps, ...story.events]) there.add(id);
        for (const id of ended.keys()) ends.add(id);
        if (process.env["SEE_ENDS"])
          console.log(story.id.slice(0, 18), JSON.stringify(Object.fromEntries(ended)));
        expect(ended.size, story.id).toBeGreaterThan(2);
        expect(Math.max(...ended.values()), story.id).toBeLessThan(45);
      }
      expect([...there].filter((id) => !seen.has(id))).toEqual([]);
      // Dropping it is the player's to say, and never comes of anything else.
      const could = all[0]!.endings.map((e) => e.id).filter((id) => id !== all[0]!.quit);
      expect(could.filter((id) => !ends.has(id))).toEqual([]);
    }, 30_000);
  },
);

it("is a job like any other to the rest of the game, and nobody is paid for it", () => {
  for (const story of some(1, nightFriends[0]!, 4)) {
    const mission = getMission(story.id);
    expect(isOpenJob(mission)).toBe(true);
    expect(storyOf(story.id)).toEqual(story);
    expect(story.pays).toBe(0);
  }
});

it("carries everything about itself in its id, and nothing else is one", () => {
  const seed: TheirSeed = {
    night: 2,
    seed: 0xdeadbeef,
    tier: 1,
    friend: { key: "a_friend", name: nightFriends[0]!, good: "sawbones" },
    before: "gone",
  };
  expect(readTheirId(theirId(seed))).toEqual(seed);
  expect(theirId(seed)).toMatch(/^[A-Za-z0-9_.-]+$/);
  for (const id of ["theirs-1", "tale-nights-00000001-0", "", null])
    expect(isTheirs(id)).toBe(false);
  expect(isTheirs(theirId({ ...seed, friend: { ...seed.friend, name: "Nobody" } }))).toBe(false);
});
