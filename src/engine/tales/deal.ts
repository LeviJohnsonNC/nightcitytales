/** What a job the game puts together by itself is dealt: people, places, whoever is against it.
 *
 * Everything is drawn from the job's own number, so the same job always comes out the same.
 * The words all of it is made of are `tales.json` and the plots. No clock, no Math.random. */
import data from "@/data/missions/tales.json";
import { seededRng } from "../dice";
import { travelMinutes } from "../geography";
import type { MadeUpRoom } from "../indoors";
import type { FighterKind } from "../lifeFight";
import type { PersonLook } from "../personLook";
import type { Case, StoryPerson } from "../stories/storyTypes";

export type PlaceKind = keyof typeof data.places;
export type CrewId = keyof typeof data.crews;
/** How big a job it is: 0 is street work, 2 is what somebody with a name gets, and 3 is what
 * nobody else will take. */
export type TaleTier = 0 | 1 | 2 | 3;
/** For what comes in three sizes: nobody's own trouble is the hardest there is. */
export const atMost2 = (tier: TaleTier) => Math.min(2, tier) as 0 | 1 | 2;

type Asks = {
  as: NonNullable<PersonLook["as"]>;
  gender?: "male" | "female";
  old?: true;
  hair?: PersonLook["hair"];
  /** Whose family they are, and so whose name they have. */
  of?: Person;
};
/** Somebody in it, by the part they play, with the words for talking about them. */
export type Person = {
  id: string;
  name: string;
  first: string;
  he: string;
  him: string;
  his: string;
  He: string;
  His: string;
  man: "man" | "woman";
  self: "himself" | "herself";
  look: PersonLook;
  /** The rest of them, with how they talk and what they are like filled in. */
  plays(
    part: Pick<StoryPerson, "card" | "is" | "wants" | "front" | "where" | "phone"> & {
      kind?: FighterKind;
      /** What they are like to work on. */
      nerve?: keyof typeof NERVE;
    },
  ): StoryPerson;
};
export type Crew = {
  id: CrewId;
  name: string;
  Name: string;
  one: string;
  how: string;
  faction?: string;
  /** Whoever does the talking, and the ones behind them. */
  boss: Person;
  /** All of them by id, whoever does the talking first. */
  ids: string[];
  /** Everybody in it, in the same places. */
  people(where: StoryPerson["where"], wants: string, front: string): StoryPerson[];
};

const NERVE = {
  soft: { stat: 4, level: 3 },
  usual: { stat: 5, level: 4 },
  hard: { stat: 6, level: 6 },
};
const capital = (text: string) => text.slice(0, 1).toUpperCase() + text.slice(1);
const COLORS = [
  "black",
  "gray",
  "white",
  "brown",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
] as const;
const HAIRS = ["short", "long", "tied", "big", "hat"] as const;
const DYES = ["black", "brown", "blond", "red", "white", "blue", "green", "purple"] as const;

/** The words for talking about somebody. */
export const wordsFor = (gender: "male" | "female") =>
  gender === "female"
    ? {
        he: "she",
        him: "her",
        his: "her",
        He: "She",
        His: "Her",
        man: "woman" as const,
        self: "herself" as const,
      }
    : {
        he: "he",
        him: "him",
        his: "his",
        He: "He",
        His: "His",
        man: "man" as const,
        self: "himself" as const,
      };

export type Deal = ReturnType<typeof dealer>;

export function dealer(
  seed: number,
  tier: TaleTier,
  /** Somebody the player has already crossed, who is against them if this could be them. */
  foe?: string,
) {
  const rng = seededRng(seed >>> 0);
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
  /** One of these that nobody else in it has. */
  const bag = <T>(list: readonly T[]) => {
    let left = [...list];
    return () => {
      if (!left.length) left = [...list];
      return left.splice(Math.floor(rng() * left.length), 1)[0]!;
    };
  };
  const men = bag(data.strangers.men);
  const women = bag(data.strangers.women);
  const surname = bag(data.strangers.names);
  const manner = bag(data.manners);
  const muscle = bag(data.muscle);
  const color = bag(COLORS);
  const hair = bag(HAIRS);
  const dye = bag(DYES);
  const used: string[] = [];

  const who = (id: string, asks: Asks): Person => {
    const woman = asks.gender ? asks.gender === "female" : rng() < 0.5;
    const first = woman ? women() : men();
    const { voice, habit } = manner();
    const look: PersonLook = {
      as: asks.as,
      gender: woman ? "female" : "male",
      hair: asks.hair ?? hair(),
      color: color(),
      dye: asks.old ? "gray" : dye(),
      ...(asks.old && { old: true as const }),
    };
    const words = wordsFor(woman ? "female" : "male");
    const name = `${first} ${asks.of?.name.split(" ").at(-1) ?? surname()}`;
    return {
      id,
      name,
      first,
      ...words,
      look,
      plays: ({ nerve = "usual", is, kind = "fists", ...part }) => ({
        id,
        name,
        voice,
        look,
        kind,
        resist: NERVE[nerve],
        ...part,
        is: `${is.replace(/\.$/, "")}. ${first} ${habit}`,
      }),
    };
  };

  /** Somewhere of this kind: near the rest of it, and nowhere it has already been. */
  const place = (kind: PlaceKind): string => {
    const free = (data.places[kind] as string[]).filter((key) => !used.includes(key));
    const from = used[0];
    const near = from
      ? [...free].sort((a, b) => travelMinutes(from, a) - travelMinutes(from, b)).slice(0, 4)
      : free;
    const key = pick(near.length ? near : (data.places[kind] as string[]));
    used.push(key);
    return key;
  };

  const crew = (from: readonly CrewId[], id = "crew"): Crew => {
    const drawn = pick(from);
    const theirs = from.find((c) => foe && (data.crews[c] as { faction?: string }).faction === foe);
    const kind = theirs ?? drawn;
    const c = data.crews[kind] as (typeof data.crews)["kestrel"] & { faction?: string };
    const boss = who(`${id}.1`, { as: c.looks[0] as Asks["as"] });
    const kinds = c.kinds as FighterKind[];
    const rest = [1, 2].map((i) => ({ ...muscle(), id: `${id}.${i + 1}`, as: c.looks[i]! }));
    // Whoever leads them is better the bigger the job. A lone player only ever meets one such.
    const lead: FighterKind =
      tier >= 2 ? "solo" : tier === 1 ? "enforcer" : kinds[0] === "enforcer" ? "smg" : kinds[0]!;
    const armed = (i: number): FighterKind => (kinds[i] === "enforcer" ? "smg" : kinds[i]!);
    return {
      id: kind,
      name: c.name,
      Name: capital(c.name),
      one: c.one,
      how: c.how,
      ...(c.faction && { faction: c.faction }),
      boss,
      ids: [boss.id, ...rest.map((r) => r.id)],
      people: (where, wants, front) => [
        boss.plays({
          card: `Speaks for ${c.name}`,
          is: `${c.one}, and the one the others look at before they do anything`,
          wants,
          front: [{ is: front }],
          kind: lead,
          nerve: tier ? "hard" : "usual",
          where,
        }),
        ...rest.map((r, i): StoryPerson => ({
          id: r.id,
          name: r.name,
          card: `With ${c.name}`,
          is: `${c.one}, who ${r.is}`,
          voice: "leaves the talking to whoever leads them",
          wants: `whatever ${boss.first} wants`,
          front: [{ is: "Watches the player’s hands." }],
          look: { ...(r.look as PersonLook), as: r.as as Asks["as"] },
          kind: armed(i + 1),
          where,
        })),
      ],
    };
  };

  /** A room by a place that no map has, with what this one is like drawn for it. */
  const room = (
    name: string,
    kind: MadeUpRoom["kind"],
    things: MadeUpRoom["things"],
    set: Partial<MadeUpRoom> = {},
  ): MadeUpRoom =>
    ({
      name,
      kind,
      things,
      light: pick(["lamps", "neon", "lamps"] as const),
      walls: pick(["plaster", "panel", "brick", "concrete", "tile"] as const),
      color: pick(["green", "blue", "red", "brown", "yellow", "purple", "white"] as const),
      state: pick(["worn", "worn", "kept", "filthy"] as const),
      ...set,
    }) as MadeUpRoom;

  return {
    tier,
    rng,
    pick,
    chance: (p: number) => rng() < p,
    who,
    place,
    /** Somewhere that is in it already. */
    taken: (...keys: string[]) => void used.push(...keys),
    crew,
    room,
    pays: pick(data.pays[tier]!),
  };
}

/** Everybody in a crew, as one side of a fight. */
export const everybody = (crew: Pick<Crew, "ids">): Case<{ who: string }>[] =>
  crew.ids.map((who) => ({ who }));
