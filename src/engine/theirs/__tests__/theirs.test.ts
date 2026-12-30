/** The nights that are about somebody the player knows, held to what every big job is held to:
 * for everybody who could have one, whatever they are good at and whatever is going on in it. Reads none
 * of it out loud. */
import { describe, expect, it } from "vitest";
import {
  getMission,
  isOpenJob,
  isTheirs,
  nightDocs,
  nightFixers,
  nightFlames,
  nightFoes,
  nightFriends,
  nightLandlords,
  nightsWith,
  ownOf,
  readTheirId,
  storyOf,
  theirId,
  theirStory,
  whoseNight,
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

const EVERY = [
  ...nightFriends.flatMap((name) => ([1, 2] as const).map((n) => [name, n] as const)),
  ...[...nightFixers, ...nightDocs, ...nightLandlords, ...nightFlames, ...nightFoes].map(
    (name) => [name, 1] as const,
  ),
];
describe.each(EVERY)("%s, %i", (name, night) => {
  const all = some(night, name, 20);

  it("names nothing that is not there, and is well made", () => {
    const known = new Set(all.flatMap((s) => [...everyFlag(s)]));
    for (const story of all) {
      namesOnlyWhatIsThere(story, known);
      isWellMade(story);
      // Whoever wants the player dead asks them there, and comes along with nobody.
      expect(story.brings).toBe(nightFoes.includes(name) ? undefined : "their_friend");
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
});

it("is a job like any other to the rest of the game, and nobody is paid for it", () => {
  for (const story of some(1, nightFriends[0]!, 4)) {
    const mission = getMission(story.id);
    expect(isOpenJob(mission)).toBe(true);
    expect(storyOf(story.id)).toEqual(story);
    expect(story.pays).toBe(0);
  }
});

it("knows whose it is, how many they have, and what they would give the player", () => {
  const all = [
    nightFriends,
    nightFixers,
    nightDocs,
    nightLandlords,
    nightFlames,
    nightFoes,
  ] as const;
  for (const [i, role] of (
    ["friend", "fixer", "ripperdoc", "landlord", "old_flame", "enemy"] as const
  ).entries()) {
    expect(all[i]!.length).toBe(6);
    for (const name of all[i]!) {
      expect(whoseNight(name)).toBe(role);
      expect(nightsWith(name)).toBe(role === "friend" ? 2 : 1);
      expect(ownOf(name)!.gift).toBeTruthy();
    }
  }
  expect([whoseNight("Nobody"), nightsWith("Nobody"), ownOf("Nobody")]).toEqual([null, 0, null]);
});

it("is where that one works, when it is told, and nowhere it cannot be", () => {
  const at = (name: string, place?: string) => {
    const friend = { key: "k", name, good: "trigger" as const };
    const id = theirId({ night: 1, seed: 7, tier: 0, friend, ...(place && { at: place }) });
    return theirStory(id)!.spots.find((s) => s.id === "home")!.placeKey;
  };
  for (const name of [...nightFixers, ...nightDocs, ...nightLandlords]) {
    expect(at(name, "w9")).toBe("w9");
    expect(at(name, "nowhere")).toBe(at(name));
  }
  // Two halves of it are never in one place.
  for (const name of nightDocs) {
    const own = ownOf(name) as { away: { placeKey: string } };
    expect(at(name, own.away.placeKey)).toBe(at(name));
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
