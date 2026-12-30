/** The nights that are about somebody the player knows, as stories (`engine/stories`).
 *
 * Each is written by hand for whichever of the six a player has: two for the friend
 * (`firstNight.ts`, `secondNight.ts`), and one each for the fixer, the ripperdoc, the landlord
 * and the old flame (`fixerNight.ts`, `docNight.ts`, `landlordNight.ts`, `flameNight.ts`), and
 * one for whoever wants the player dead (`foeNight.ts`, `foes.ts`), which nobody comes along on, out of
 * what there is behind that one (`friends.ts`, `fixers.ts`, `docs.ts`, `landlords.ts`,
 * `flames.ts`). What is really going on in
 * it, and who else is in it, are drawn from the number in its id, which also carries whose it is,
 * where they work and how the last one came out, so nothing is stored but that. Whoever it is
 * brings it, comes along on it, and is somebody in it. House rule. Pure. */
import { getPlace } from "../geography";
import { stableKey } from "../mission";
import type { Story } from "../stories/storyTypes";
import { named, packed, unpacked } from "../tales";
import { dealer, wordsFor, type TaleTier } from "../tales/deal";
import { calledBy, type GoodAt } from "../yourPeople";
import { THEIR_NIGHTS } from "../closer";
import { foeArms } from "../feud";
import { DOC_TRUTHS, docNight } from "./docNight";
import { docOf, nightDocs } from "./docs";
import { FIRST_TRUTHS, firstNight } from "./firstNight";
import { FIXER_TRUTHS, fixerNight } from "./fixerNight";
import { fixerOf, nightFixers } from "./fixers";
import { FLAME_TRUTHS, flameNight } from "./flameNight";
import { flameOf, nightFlames } from "./flames";
import { FOE_TRUTHS, foeNight } from "./foeNight";
import { foeOf, nightFoes } from "./foes";
import { nightFriends, ownOf as friendOf } from "./friends";
import { LANDLORD_TRUTHS, landlordNight } from "./landlordNight";
import { landlordOf, nightLandlords } from "./landlords";
import type { Before, Night, NightRole } from "./night";
import { SECOND_TRUTHS, secondNight } from "./secondNight";

export { nightDocs, nightFixers, nightFlames, nightFoes, nightFriends, nightLandlords };
/** Who somebody would be to the player, for having a night of their own. */
export const whoseNight = (name: string): NightRole | null =>
  friendOf(name)
    ? "friend"
    : fixerOf(name)
      ? "fixer"
      : docOf(name)
        ? "ripperdoc"
        : landlordOf(name)
          ? "landlord"
          : flameOf(name)
            ? "old_flame"
            : foeOf(name)
              ? "enemy"
              : null;
/** How many of them somebody has. */
export function nightsWith(name: string): number {
  const role = whoseNight(name);
  return role ? THEIR_NIGHTS.each[role] : 0;
}
/** What there is behind somebody, whichever of the six they are. */
export const ownOf = (name: string) =>
  friendOf(name) ??
  fixerOf(name) ??
  docOf(name) ??
  landlordOf(name) ??
  flameOf(name) ??
  foeOf(name);
export type { Before };

export type TheirSeed = {
  /** The first of them, or the second. */
  night: 1 | 2;
  seed: number;
  tier: TaleTier;
  /** Whoever it is about. */
  friend: { key: string; name: string; good: GoodAt };
  /** How the first came out. */
  before?: Before;
  /** Where this one works, when it is not where they would be found by default. */
  at?: string;
};

export const THEIRS_PREFIX = "theirs-";
const SHAPE = /^theirs-([12])-([0-9a-f]{8})-([012])-([A-Za-z0-9_.]+)$/;
const GOOD: readonly GoodAt[] = ["trigger", "bruiser", "sawbones", "wirehead"];
const BEFORE = ["home", "bye", "paid", "gone"] as const;

export const theirId = ({ night, seed, tier, friend, before, at }: TheirSeed): string =>
  `${THEIRS_PREFIX}${night}-${(seed >>> 0).toString(16).padStart(8, "0")}-${tier}-${packed([
    friend.key,
    friend.name,
    friend.good,
    before ?? 0,
    ...(at ? [at] : []),
  ])}`;

/** The other way about. Null for anything that is not one of these. */
export function readTheirId(id: string | null | undefined): TheirSeed | null {
  const [, night, seed, tier, rest] = SHAPE.exec(id ?? "") ?? [];
  const about = rest && unpacked(rest);
  if (!Array.isArray(about)) return null;
  const [key, name, good, before, at] = about as unknown[];
  if (typeof key !== "string" || typeof name !== "string" || !key || !ownOf(name)) return null;
  return {
    night: night === "2" ? 2 : 1,
    seed: parseInt(seed!, 16) >>> 0,
    tier: Number(tier) as TaleTier,
    friend: { key, name, good: GOOD.find((g) => g === good) ?? "trigger" },
    before: BEFORE.find((b) => b === before) ?? null,
    ...(typeof at === "string" && getPlace(at) && { at }),
  };
}
export const isTheirs = (id: string | null | undefined): boolean => !!readTheirId(id);

function told(id: string, from: TheirSeed): Story {
  const { night, seed, tier, friend, before = null, at } = from;
  const { name, good } = friend;
  /** Them, with what is behind them, at wherever it is that this one works. */
  const as = <
    O extends {
      gender: "male" | "female";
      home: { placeKey: string };
      away?: { placeKey: string };
    },
  >(
    own: O,
  ) => ({
    ...wordsFor(own.gender),
    ...{ name, good, first: calledBy(name) },
    own: at && at !== own.away?.placeKey ? { ...own, home: { ...own.home, placeKey: at } } : own,
  });
  const deal = (n: number): Night => {
    const d = dealer(n, tier);
    const [doc, fixer] = [docOf(name), fixerOf(name)];
    const [landlord, flame] = [landlordOf(name), flameOf(name)];
    const foe = foeOf(name);
    if (foe) return foeNight(d, as(foe), d.pick(FOE_TRUTHS), foeArms(name));
    if (landlord) return landlordNight(d, as(landlord), d.pick(LANDLORD_TRUTHS));
    if (flame) return flameNight(d, as(flame), d.pick(FLAME_TRUTHS));
    if (doc) return docNight(d, as(doc), d.pick(DOC_TRUTHS));
    if (fixer) return fixerNight(d, as(fixer), d.pick(FIXER_TRUTHS));
    const pal = as(friendOf(name)!);
    return night === 1
      ? firstNight(d, pal, d.pick(FIRST_TRUTHS))
      : secondNight(d, pal, d.pick(SECOND_TRUTHS), before);
  };
  const own = ownOf(name)!;
  // Nobody dealt into it has a name that somebody who belongs in it has already.
  const taken = [calledBy(name), own.one.first, own.near.name];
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
  const story: Story = {
    ...made,
    id,
    pays: 0,
    from: { jobs: 0, reputation: 0 },
    ...(!foeOf(name) && { brings: "pal" }),
  };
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
