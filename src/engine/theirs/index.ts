/** The nights that are about the player's friend, as stories (`engine/stories`).
 *
 * One is written by hand (`firstNight.ts`, `secondNight.ts`) for whichever of the friends a
 * player has, out of what there is behind that one (`friends.ts`). What is really going on in
 * it, and who else is in it, are drawn from the number in its id, which also carries the friend
 * and how the last one came out, so nothing is stored but that. The friend brings it, comes
 * along on it, and is somebody in it. House rule. Pure. */
import { stableKey } from "../mission";
import type { Story } from "../stories/storyTypes";
import { named, packed, unpacked } from "../tales";
import { dealer, wordsFor, type TaleTier } from "../tales/deal";
import { calledBy, type GoodAt } from "../yourPeople";
import { FIRST_TRUTHS, firstNight } from "./firstNight";
import { nightFriends, ownOf } from "./friends";
import type { Before } from "./night";
import { SECOND_TRUTHS, secondNight } from "./secondNight";

export { nightFriends, ownOf };
export type { Before };

export type TheirSeed = {
  /** The first of them, or the second. */
  night: 1 | 2;
  seed: number;
  tier: TaleTier;
  friend: { key: string; name: string; good: GoodAt };
  /** How the first came out. */
  before?: Before;
};

export const THEIRS_PREFIX = "theirs-";
const SHAPE = /^theirs-([12])-([0-9a-f]{8})-([012])-([A-Za-z0-9_.]+)$/;
const GOOD: readonly GoodAt[] = ["trigger", "bruiser", "sawbones", "wirehead"];
const BEFORE = ["home", "bye", "paid", "gone"] as const;

export const theirId = ({ night, seed, tier, friend, before }: TheirSeed): string =>
  `${THEIRS_PREFIX}${night}-${(seed >>> 0).toString(16).padStart(8, "0")}-${tier}-${packed([
    friend.key,
    friend.name,
    friend.good,
    before ?? 0,
  ])}`;

/** The other way about. Null for anything that is not one of these. */
export function readTheirId(id: string | null | undefined): TheirSeed | null {
  const [, night, seed, tier, rest] = SHAPE.exec(id ?? "") ?? [];
  const about = rest && unpacked(rest);
  if (!Array.isArray(about)) return null;
  const [key, name, good, before] = about as unknown[];
  if (typeof key !== "string" || typeof name !== "string" || !key || !ownOf(name)) return null;
  return {
    night: night === "2" ? 2 : 1,
    seed: parseInt(seed!, 16) >>> 0,
    tier: Number(tier) as TaleTier,
    friend: { key, name, good: GOOD.find((g) => g === good) ?? "trigger" },
    before: BEFORE.find((b) => b === before) ?? null,
  };
}
export const isTheirs = (id: string | null | undefined): boolean => !!readTheirId(id);

function told(id: string, from: TheirSeed): Story {
  const { night, seed, tier, friend, before = null } = from;
  const own = ownOf(friend.name)!;
  const pal = {
    ...wordsFor(own.gender),
    name: friend.name,
    first: calledBy(friend.name),
    good: friend.good,
    own,
  };
  const deal = (n: number) => {
    const d = dealer(n, tier);
    return night === 1
      ? firstNight(d, pal, d.pick(FIRST_TRUTHS))
      : secondNight(d, pal, d.pick(SECOND_TRUTHS), before);
  };
  // Nobody dealt into it has a name that somebody who belongs in it has already.
  const taken = [pal.first, own.one.first, own.near.name];
  const clash = (n: ReturnType<typeof deal>) =>
    n.people.some(
      (p) => !["pal", "one", "near"].includes(p.id) && taken.includes(p.name.split(" ")[0]!),
    );
  let made = deal(seed);
  for (let n = 1; clash(made) && n < 9; n++) made = deal(seed + n);
  const known = (person: Story["people"][number]) =>
    person.id === "pal"
      ? friend.key
      : person.name.startsWith("The ")
        ? `${id.slice(0, 17).replace(/[^a-z0-9]+/g, "_")}_${stableKey(person.name)}`
        : `met_${stableKey(person.name)}`;
  const story: Story = { ...made, id, pays: 0, from: { jobs: 0, reputation: 0 }, brings: "pal" };
  return named(story, new Map(story.people.map((p) => [p.id, known(p)])));
}

const kept = new Map<string, Story>();
/** The whole of one, from its id. Null for an id that is not one of these. */
export function theirStory(id: string): Story | null {
  const had = kept.get(id);
  if (had) return had;
  const from = readTheirId(id);
  if (!from) return null;
  const story = told(id, from);
  if (kept.size > 200) kept.clear();
  kept.set(id, story);
  return story;
}
